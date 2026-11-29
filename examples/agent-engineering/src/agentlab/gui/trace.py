"""Lesson 18.3: a trace of every browser action that never holds a secret.

Traces get copied into bug reports, dashboards and evaluation sets, so a
password written once into a trace is a password published. ``record`` scrubs
every string in an event against the run's secrets before the event exists,
which also catches a secret that leaks through a field nobody marked as
secret, such as a URL.
"""

from __future__ import annotations

import json
import re
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import datetime

from pydantic import JsonValue

from agentlab.domain import ExecutionEvent


def scrub(value: JsonValue, secrets: tuple[str, ...]) -> JsonValue:
    """Replace every secret inside strings, lists and dicts with ``[secret]``."""
    nonempty = sorted({secret for secret in secrets if secret}, key=len, reverse=True)
    if not nonempty:
        return value
    pattern = re.compile("|".join(re.escape(secret) for secret in nonempty))

    def _scrub(item: JsonValue) -> JsonValue:
        if isinstance(item, str):
            return pattern.sub("[secret]", item)
        if isinstance(item, list):
            return [_scrub(element) for element in item]
        if isinstance(item, dict):
            return {(_scrub(key) if isinstance(key, str) else key): _scrub(val) for key, val in item.items()}
        return item

    return _scrub(value)


@dataclass
class Trace:
    run_id: str
    secrets: tuple[str, ...] = field(repr=False)
    clock: Callable[[], datetime] = field(repr=False)
    events: list[ExecutionEvent] = field(default_factory=list)

    def record(self, kind: str, **data: JsonValue) -> None:
        clean = {scrub(key, self.secrets): scrub(value, self.secrets) for key, value in data.items()}
        self.events.append(ExecutionEvent(run_id=self.run_id, seq=len(self.events), kind=kind, at=self.clock(), data=clean))

    def text(self) -> str:
        return json.dumps([event.model_dump(mode="json") for event in self.events])
