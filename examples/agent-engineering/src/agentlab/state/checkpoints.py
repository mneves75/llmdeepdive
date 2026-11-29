"""Lesson 14.3: durable checkpoints with compare-and-swap, plus the outbox table.

One SQLite file holds two tables. ``run_state`` keeps the latest committed
``RunState`` per run as JSON, with a ``version`` column. ``outbox`` keeps the
external effects a step decided on. ``save`` writes both in one transaction,
so after a crash either the new state and its effects exist, or neither does.
"""

from __future__ import annotations

import sqlite3
from collections.abc import Iterable
from pathlib import Path

from pydantic import ValidationError

from agentlab.domain import InvoiceDraft, RunState

SCHEMA = """
CREATE TABLE IF NOT EXISTS run_state (
    run_id    TEXT PRIMARY KEY,
    tenant_id TEXT NOT NULL,
    version   INTEGER NOT NULL,
    body      TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS outbox (
    idempotency_key TEXT PRIMARY KEY,
    run_id          TEXT NOT NULL,
    tenant_id       TEXT NOT NULL DEFAULT '',
    payload         TEXT NOT NULL,
    status          TEXT NOT NULL CHECK (status IN ('pending', 'reconciling', 'done')),
    result          TEXT
);
"""

Effect = tuple[str, InvoiceDraft]

OUTBOX_TRANSITIONS: dict[str, frozenset[str]] = {
    "pending": frozenset({"reconciling", "done"}),
    "reconciling": frozenset({"pending", "done"}),
    "done": frozenset(),
}


class StaleWrite(RuntimeError):
    """Someone committed a newer version since this writer read the run."""


class CheckpointStore:
    def __init__(self, path: str | Path) -> None:
        # Autocommit mode: every transaction below is opened and closed explicitly.
        self._db = sqlite3.connect(path, isolation_level=None)
        self._db.executescript(SCHEMA)

    def close(self) -> None:
        self._db.close()

    def load(self, run_id: str, tenant_id: str | None = None) -> RunState | None:
        """The last committed state, or None. An unknown schema raises instead of being guessed."""
        if tenant_id is None:
            row = self._db.execute("SELECT tenant_id, body FROM run_state WHERE run_id = ?", (run_id,)).fetchone()
        else:
            row = self._db.execute(
                "SELECT tenant_id, body FROM run_state WHERE run_id = ? AND tenant_id = ?",
                (run_id, tenant_id),
            ).fetchone()
        if row is None:
            return None
        row_tenant, body = row
        try:
            state = RunState.model_validate_json(body)
        except ValidationError as error:
            raise ValueError(f"stored state for {run_id} does not match schema version 1") from error
        if state.principal.tenant_id != row_tenant or (tenant_id is not None and state.principal.tenant_id != tenant_id):
            raise PermissionError(f"stored tenant mismatch for {run_id}")
        return state

    def save(self, state: RunState, expected_version: int, effects: Iterable[Effect] = ()) -> RunState:
        """Commit ``state`` as version ``expected_version + 1``, with its effects, or raise ``StaleWrite``.

        The ``WHERE version = ?`` clause is the compare-and-swap: the update
        matches a row only if nobody committed since this writer read it.
        """
        new = RunState.model_validate({**state.model_dump(), "version": expected_version + 1})
        tenant_id = new.principal.tenant_id
        self._db.execute("BEGIN IMMEDIATE")
        try:
            if expected_version == 0:
                cursor = self._db.execute(
                    "INSERT INTO run_state (run_id, tenant_id, version, body) VALUES (?, ?, 1, ?) ON CONFLICT (run_id) DO NOTHING",
                    (new.run_id, tenant_id, new.model_dump_json()),
                )
            else:
                cursor = self._db.execute(
                    "UPDATE run_state SET version = ?, body = ? WHERE run_id = ? AND tenant_id = ? AND version = ?",
                    (new.version, new.model_dump_json(), new.run_id, tenant_id, expected_version),
                )
            if cursor.rowcount != 1:
                existing = self._db.execute("SELECT tenant_id FROM run_state WHERE run_id = ?", (new.run_id,)).fetchone()
                if existing is not None and existing[0] != tenant_id:
                    raise PermissionError(f"{new.run_id} belongs to another tenant")
                raise StaleWrite(f"{new.run_id} is no longer at version {expected_version}")
            for key, draft in effects:
                if draft.tenant_id != tenant_id:
                    raise PermissionError(f"{key} belongs to {draft.tenant_id}, expected {tenant_id}")
                self._db.execute(
                    "INSERT INTO outbox (idempotency_key, run_id, tenant_id, payload, status) VALUES (?, ?, ?, ?, 'pending')",
                    (key, new.run_id, tenant_id, draft.model_dump_json()),
                )
            self._db.execute("COMMIT")
        except BaseException:
            self._db.execute("ROLLBACK")
            raise
        return new

    def outbox(self, status: str, tenant_id: str | None = None) -> list[Effect]:
        if tenant_id is None:
            rows = self._db.execute(
                "SELECT idempotency_key, payload FROM outbox WHERE status = ? ORDER BY idempotency_key",
                (status,),
            ).fetchall()
        else:
            rows = self._db.execute(
                "SELECT idempotency_key, payload FROM outbox WHERE status = ? AND tenant_id = ? ORDER BY idempotency_key",
                (status, tenant_id),
            ).fetchall()
        return [(key, InvoiceDraft.model_validate_json(payload)) for key, payload in rows]

    def outbox_result(self, key: str, tenant_id: str | None = None) -> tuple[str, str | None] | None:
        if tenant_id is None:
            row = self._db.execute(
                "SELECT status, result FROM outbox WHERE idempotency_key = ?",
                (key,),
            ).fetchone()
        else:
            row = self._db.execute(
                "SELECT status, result FROM outbox WHERE idempotency_key = ? AND tenant_id = ?",
                (key, tenant_id),
            ).fetchone()
        return (row[0], row[1]) if row is not None else None

    def mark(
        self,
        key: str,
        status: str,
        result: str | None = None,
        *,
        tenant_id: str | None = None,
        expected_status: str | None = None,
    ) -> None:
        if status not in OUTBOX_TRANSITIONS:
            raise ValueError(f"invalid outbox status: {status!r}")
        self._db.execute("BEGIN IMMEDIATE")
        try:
            row = self._db.execute(
                "SELECT status, tenant_id FROM outbox WHERE idempotency_key = ?",
                (key,),
            ).fetchone()
            if row is None:
                raise StaleWrite(f"unknown outbox key: {key}")
            current_status, row_tenant = row
            if tenant_id is not None and row_tenant != tenant_id:
                raise PermissionError(f"{key} belongs to another tenant")
            if expected_status is not None and current_status != expected_status:
                raise StaleWrite(f"{key} is {current_status}, expected {expected_status}")
            if status not in OUTBOX_TRANSITIONS[current_status]:
                raise StaleWrite(f"cannot move outbox row {key} from {current_status} to {status}")
            cursor = self._db.execute(
                "UPDATE outbox SET status = ?, result = ? WHERE idempotency_key = ? AND status = ?",
                (status, result, key, current_status),
            )
            if cursor.rowcount != 1:
                raise StaleWrite(f"{key} changed concurrently")
            self._db.execute("COMMIT")
        except BaseException:
            self._db.execute("ROLLBACK")
            raise
