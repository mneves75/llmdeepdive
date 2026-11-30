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


def _scrub_secret(value: JsonValue, secret: str) -> JsonValue:
    """Recursively replace ``secret`` in strings and dict keys without JSON-escaping gaps or key collisions."""
    if not secret:
        return value
    if isinstance(value, str):
        return value.replace(secret, "[redacted]")
    if isinstance(value, list):
        return [_scrub_secret(item, secret) for item in value]
    if isinstance(value, dict):
        scrubbed: dict[str, JsonValue] = {}
        for key, val in value.items():
            new_key = key.replace(secret, "[redacted]")
            if new_key in scrubbed:
                suffix = 2
                while f"{new_key}_{suffix}" in scrubbed:
                    suffix += 1
                new_key = f"{new_key}_{suffix}"
            scrubbed[new_key] = _scrub_secret(val, secret)
        return scrubbed
    return value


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
        # A service that echoes the header (in a debug field or an error) must not leak it onward.
        return _scrub_secret(reply, self.secret)


REF_DEF = re.compile(r"^[ \t]{0,3}\[(?:\\.|[^\]\\\n])+\]:[ \t]*(?:\n[ \t]*)?\S[^\n]*", re.MULTILINE)
BARE_URL = re.compile(r"(?:\b[a-zA-Z][a-zA-Z0-9+.-]+:|(?<![A-Za-z0-9:/])//|\bwww\.)\S+", re.IGNORECASE)


def _next_closing_angle(text: str) -> list[int]:
    """For each index, store the next unescaped ``>`` followed by ``)`` on the same line, or -1."""
    n = len(text)
    escaped = [False] * n
    i = 0
    while i < n:
        if text[i] == "\\" and i + 1 < n:
            escaped[i + 1] = True
            i += 2
            continue
        i += 1
    next_gt = [-1] * n
    last_gt = -1
    seen_rparen = False
    for i in range(n - 1, -1, -1):
        ch = text[i]
        if ch in ("\n", "\r"):
            last_gt = -1
            seen_rparen = False
        elif not escaped[i]:
            if ch == ")":
                seen_rparen = True
            elif ch == ">" and seen_rparen:
                last_gt = i
        next_gt[i] = last_gt
    return next_gt


def _match_delimiters(text: str, open_ch: str, close_ch: str, *, allow_angle: bool = False) -> dict[int, int]:
    """Precompute matching delimiter indices in one linear pass, avoiding O(N^2) rescans."""
    matches: dict[int, int] = {}
    stack: list[int] = []
    next_gt = _next_closing_angle(text) if allow_angle else []
    after_link_open = False
    i = 0
    while i < len(text):
        ch = text[i]
        if ch == "\\":
            after_link_open = False
            i += 2
            continue
        if allow_angle and after_link_open and ch == "<":
            after_link_open = False
            close_gt = next_gt[i]
            if close_gt != -1:
                i = close_gt + 1
                continue
        if ch == open_ch:
            stack.append(i)
            after_link_open = allow_angle and i > 0 and text[i - 1] == "]"
        elif ch == close_ch and stack:
            matches[stack.pop()] = i
            after_link_open = False
        elif ch not in (" ", "\t"):
            after_link_open = False
        i += 1
    return matches


_MAX_MARKDOWN_DEPTH = 32
_INERT_LINK_CHARS = re.compile(r"[!\[\]()]")


def _strip_range(
    text: str,
    start: int,
    end: int,
    brackets: dict[int, int],
    parens: dict[int, int],
    depth: int,
) -> str:
    if depth >= _MAX_MARKDOWN_DEPTH:
        return _INERT_LINK_CHARS.sub(" ", text[start:end])
    out: list[str] = []
    i = start
    while i < end:
        bracket = i + 1 if text.startswith("![", i) and i + 1 < end else i if text[i] == "[" else -1
        if bracket != -1:
            end_label = brackets.get(bracket)
            if end_label is not None and end_label + 1 < end:
                nxt = text[end_label + 1]
                end_target = (
                    parens.get(end_label + 1)
                    if nxt == "("
                    else brackets.get(end_label + 1)
                    if nxt == "["
                    else None
                )
                if end_target is not None and end_target < end:
                    label = _strip_range(text, bracket + 1, end_label, brackets, parens, depth + 1)
                    out.append(f"{label} [link removed]")
                    i = end_target + 1
                    continue
        out.append(text[i])
        i += 1
    return "".join(out)


def _strip_markdown_links(text: str) -> str:
    """Strip inline and reference-style Markdown links/images in linear O(N) time."""
    brackets = _match_delimiters(text, "[", "]")
    parens = _match_delimiters(text, "(", ")", allow_angle=True)
    return _strip_range(text, 0, len(text), brackets, parens, 0)


def render_untrusted(text: str) -> str:
    """Return HTML-safe text with every link and image target removed.

    Escaping stops markup; removing targets stops a reviewer's browser from
    fetching an attacker's URL, which could carry data in its query string.
    """
    text = _strip_markdown_links(text)
    text = REF_DEF.sub("[link removed]", text)
    return html.escape(BARE_URL.sub("[link removed]", text))
