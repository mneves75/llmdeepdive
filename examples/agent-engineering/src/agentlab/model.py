"""Model adapters.

``ScriptedModel`` replays fixed replies so every exercise runs offline and
deterministically. Evidence produced with it is ``fixture-tested`` only.
``OpenAICompatibleModel`` talks to any server that implements the
``/v1/chat/completions`` shape (llama-server, mlx-lm's server, a hosted
provider) for the live trials of track 23; evidence from it is
``live-model-tested`` and records the model name the server reported, which
is the server's claim, not proof of the weights behind it.

Every failure comes back as ``ModelReply.error`` with a class prefix
(``transport:``, ``http:``, ``protocol:``), so a caller can classify it as
track 24 teaches instead of catching whatever the network library raises.
"""

from __future__ import annotations

import json
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass, field
from typing import Protocol

# A reply larger than this is refused rather than read into memory.
MAX_REPLY_BYTES = 4 * 1024 * 1024


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    """Fail closed on HTTP redirects instead of leaking Authorization or reading redirect bodies."""

    def http_error_302(self, req, fp, code, msg, headers):  # noqa: N802 (urllib API)
        raise urllib.error.HTTPError(req.full_url, code, msg, headers, fp)

    http_error_301 = http_error_303 = http_error_307 = http_error_308 = http_error_302


_OPENER = urllib.request.build_opener(_NoRedirect())


def _parse_reply(raw: bytes) -> ModelReply:
    try:
        payload = json.loads(raw)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return ModelReply(error="protocol: reply is not JSON")
    if not isinstance(payload, dict):
        return ModelReply(error="protocol: reply must be a JSON object")
    served_by = payload.get("model")
    if served_by is not None and not isinstance(served_by, str):
        return ModelReply(error="protocol: model must be a string")
    choices = payload.get("choices")
    if not isinstance(choices, list) or not choices or not isinstance(choices[0], dict):
        return ModelReply(error="protocol: choices must be a non-empty list of objects", served_by=served_by)
    message = choices[0].get("message")
    if not isinstance(message, dict):
        return ModelReply(error="protocol: message must be an object", served_by=served_by)
    calls = message.get("tool_calls")
    if calls is None:
        calls = []
    elif not isinstance(calls, list):
        return ModelReply(error="protocol: tool_calls must be a list", served_by=served_by)
    if not calls:
        content = message.get("content")
        if content is not None and not isinstance(content, str):
            return ModelReply(error="protocol: message content must be a string", served_by=served_by)
        return ModelReply(text=content, served_by=served_by)
    if len(calls) > 1:
        # Silently running the first of several calls would drop the others.
        return ModelReply(error=f"protocol: {len(calls)} tool calls in one reply; this adapter handles one", served_by=served_by)
    call = calls[0]
    if not isinstance(call, dict):
        return ModelReply(error="protocol: tool call must be an object", served_by=served_by)
    function = call.get("function")
    if not isinstance(function, dict):
        return ModelReply(error="protocol: tool call function must be an object", served_by=served_by)
    name = function.get("name")
    if name is not None and not isinstance(name, str):
        return ModelReply(error="protocol: tool name must be a string", served_by=served_by)
    raw_args = function.get("arguments")
    if raw_args is None:
        raw_args = "{}"
    if not isinstance(raw_args, str):
        return ModelReply(error="protocol: tool arguments must be a JSON string", served_by=served_by)
    try:
        arguments = json.loads(raw_args or "{}")
    except json.JSONDecodeError as error:
        return ModelReply(error=f"protocol: tool arguments are not valid JSON: {error.msg}", served_by=served_by)
    if not isinstance(arguments, dict):
        return ModelReply(error="protocol: tool arguments must be a JSON object", served_by=served_by)
    return ModelReply(tool_call={"name": name, "arguments": arguments}, served_by=served_by)


@dataclass(frozen=True)
class ModelReply:
    text: str | None = None
    tool_call: dict | None = None
    error: str | None = None
    served_by: str | None = None


class Model(Protocol):
    def complete(self, messages: list[dict], tools: list[dict] | None = None) -> ModelReply: ...


class ScriptExhausted(RuntimeError):
    """The run asked for more model calls than the script provides."""


@dataclass
class ScriptedModel:
    replies: list[ModelReply]
    calls: list[list[dict]] = field(default_factory=list)

    def complete(self, messages: list[dict], tools: list[dict] | None = None) -> ModelReply:
        self.calls.append(messages)
        if len(self.calls) > len(self.replies):
            # A silent default reply would hide a loop that never terminates.
            raise ScriptExhausted(f"call {len(self.calls)} but the script has {len(self.replies)} replies")
        return self.replies[len(self.calls) - 1]


@dataclass
class OpenAICompatibleModel:
    base_url: str
    model: str
    # repr=False: a key must never reach a trace, a log or an assertion message.
    api_key: str | None = field(default=None, repr=False)
    timeout_s: float = 60.0

    def __post_init__(self) -> None:
        parts = urllib.parse.urlsplit(self.base_url)
        if parts.scheme not in ("http", "https") or not parts.netloc:
            raise ValueError("base_url must be an http or https URL with a host")

    def complete(self, messages: list[dict], tools: list[dict] | None = None) -> ModelReply:
        body: dict = {"model": self.model, "messages": messages}
        if tools:
            body["tools"] = tools
        headers = {"Content-Type": "application/json"}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        request = urllib.request.Request(f"{self.base_url.rstrip('/')}/chat/completions", data=json.dumps(body).encode(), headers=headers)
        try:
            with _OPENER.open(request, timeout=self.timeout_s) as response:
                raw = response.read(MAX_REPLY_BYTES + 1)
        except urllib.error.HTTPError as error:
            error.close()
            return ModelReply(error=f"http: status {error.code}")
        except (urllib.error.URLError, TimeoutError, OSError) as error:
            return ModelReply(error=f"transport: {type(error).__name__}")
        if len(raw) > MAX_REPLY_BYTES:
            return ModelReply(error=f"protocol: reply larger than {MAX_REPLY_BYTES} bytes")
        return _parse_reply(raw)
