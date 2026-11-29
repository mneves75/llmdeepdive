"""Lesson 16.4: least privilege for each agent, secrets it never sees, and safe rendering.

- ``ROLE_GRANTS``: each role holds only the tools its job needs. The gate in
  ``agentlab.security.gate`` refuses anything outside the caller's grant.
- ``ExtractedInvoice``: the only shape the mail reader can hand on. A field the
  attacker would like to set has no slot to land in.
- ``CredentialBroker``: attaches a secret to an allowlisted outbound call, so
  the secret never enters the model's context or a tool result.
- ``render_untrusted``: shows outside text to a person as inert text.
"""

from __future__ import annotations

import html
import json
import re
from collections.abc import Callable
from dataclasses import dataclass, field
from decimal import Decimal

from pydantic import Field, JsonValue

from agentlab.domain import Record

ROLE_GRANTS: dict[str, frozenset[str]] = {
    "mail_reader": frozenset({"lookup_po"}),
    "invoice_drafter": frozenset({"lookup_po", "create_invoice_draft"}),
    "records_clerk": frozenset({"lookup_po", "write_purchase_record"}),
}


class ExtractedInvoice(Record):
    """What the mail reader may report about a message: two fields, nothing else."""

    po_id: str = Field(pattern=r"^PO-\d{4}$")
    total: Decimal = Field(gt=0, max_digits=12, decimal_places=2)


Transport = Callable[[str, dict[str, str], dict], JsonValue]


@dataclass
class CredentialBroker:
    """Holds one secret and the only destinations it may be sent to."""

    routes: dict[str, str]  # tool name -> fixed URL; the model cannot choose the destination
    secret: str = field(repr=False)
    transport: Transport = field(repr=False)

    def call(self, tool: str, arguments: dict) -> JsonValue:
        url = self.routes.get(tool)
        if url is None:
            raise PermissionError(f"no credential route for {tool}")
        reply = self.transport(url, {"Authorization": f"Bearer {self.secret}"}, arguments)
        text = json.dumps(reply)
        # A service that echoes the header (in a debug field or an error) must not leak it onward.
        return json.loads(text.replace(self.secret, "[redacted]")) if self.secret in text else reply


REF_DEF = re.compile(r"^[ \t]{0,3}\[(?:\\.|[^\]\\\n])+\]:[ \t]*(?:\n[ \t]*)?\S[^\n]*", re.MULTILINE)
BARE_URL = re.compile(r"(?:\b[a-zA-Z][a-zA-Z0-9+.-]+:|(?<![A-Za-z0-9:/])//|\bwww\.)\S+", re.IGNORECASE)


def _scan_balanced(text: str, start: int, open_ch: str, close_ch: str, *, allow_angle: bool = False) -> int | None:
    """Return index of matching ``close_ch`` for ``open_ch`` at ``start``, respecting escapes and nesting."""
    depth, in_angle, i = 0, False, start
    while i < len(text):
        ch = text[i]
        if ch == "\\":
            i += 2
            continue
        if allow_angle and ch == "<" and not in_angle:
            in_angle = True
        elif allow_angle and ch == ">" and in_angle:
            in_angle = False
        elif not in_angle:
            if ch == open_ch:
                depth += 1
            elif ch == close_ch:
                depth -= 1
                if depth == 0:
                    return i
        i += 1
    return None


_MAX_MARKDOWN_DEPTH = 32
_INERT_LINK_CHARS = re.compile(r"[!\[\]()]")


def _strip_markdown_links(text: str, _depth: int = 0) -> str:
    """Strip inline and reference-style Markdown links/images, keeping their label text."""
    if _depth >= _MAX_MARKDOWN_DEPTH:
        return _INERT_LINK_CHARS.sub(" ", text)
    out: list[str] = []
    i = 0
    while i < len(text):
        bracket = i + 1 if text.startswith("![", i) else i if text[i] == "[" else -1
        if bracket != -1:
            end_label = _scan_balanced(text, bracket, "[", "]")
            if end_label is not None and end_label + 1 < len(text):
                nxt = text[end_label + 1]
                end_target = (
                    _scan_balanced(text, end_label + 1, "(", ")", allow_angle=True)
                    if nxt == "("
                    else _scan_balanced(text, end_label + 1, "[", "]")
                    if nxt == "["
                    else None
                )
                if end_target is not None:
                    label = _strip_markdown_links(text[bracket + 1 : end_label], _depth + 1)
                    out.append(f"{label} [link removed]")
                    i = end_target + 1
                    continue
        out.append(text[i])
        i += 1
    return "".join(out)


def render_untrusted(text: str) -> str:
    """Return HTML-safe text with every link and image target removed.

    Escaping stops markup; removing targets stops a reviewer's browser from
    fetching an attacker's URL, which could carry data in its query string.
    """
    text = _strip_markdown_links(text)
    text = REF_DEF.sub("[link removed]", text)
    return html.escape(BARE_URL.sub("[link removed]", text))
