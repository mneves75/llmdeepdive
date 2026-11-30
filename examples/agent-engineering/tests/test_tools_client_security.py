"""Security regressions for McpClient notification bounds and malformed replies."""

from __future__ import annotations

import json
import unittest

from agentlab.tools.client import McpClient, ProtocolViolation, RequestTimeout
from agentlab.tools.server import SUBSCRIPTION_KEY


class _FloodTransport:
    def __init__(self, messages: list[str]) -> None:
        self._messages = list(messages)
        self.sent: list[str] = []

    def send(self, line: str) -> None:
        self.sent.append(line)

    def receive(self, timeout: float) -> str:
        if not self._messages:
            raise RequestTimeout("empty")
        return self._messages.pop(0)


class McpClientHardening(unittest.TestCase):
    def test_notification_flood_raises_protocol_violation(self):
        flood = [json.dumps({"jsonrpc": "2.0", "method": "notifications/noise", "params": {}}) for _ in range(10)]
        client = McpClient(_FloodTransport(flood), timeout_s=1.0, max_notifications=4)
        with self.assertRaises(ProtocolViolation):
            client.request("server/discover")

    def test_malformed_non_dict_error_raises_protocol_violation(self):
        client = McpClient(_FloodTransport([json.dumps({"jsonrpc": "2.0", "id": 1, "error": "boom"})]), timeout_s=1.0)
        with self.assertRaises(ProtocolViolation):
            client.request("server/discover")

    def test_malformed_non_dict_notification_params_raises_protocol_violation(self):
        client = McpClient(_FloodTransport([json.dumps({"jsonrpc": "2.0", "method": "notifications/tools/list_changed", "params": ["bad"]})]), timeout_s=1.0)
        with self.assertRaises(ProtocolViolation):
            client.poll()

    def test_subscription_timeout_drops_stale_subscription_and_ignores_late_reply(self):
        transport = _FloodTransport([])
        client = McpClient(transport, timeout_s=0.05)
        with self.assertRaises(RequestTimeout):
            client.subscribe_to_tool_changes()
        # A list_changed notification for the timed-out subscription id (1) must not mark the catalog stale.
        transport._messages.append(
            json.dumps(
                {
                    "jsonrpc": "2.0",
                    "method": "notifications/tools/list_changed",
                    "params": {"_meta": {SUBSCRIPTION_KEY: 1}},
                }
            )
        )
        client.poll()
        self.assertFalse(client.catalog.stale)
        # A late response for timed-out id 1 is ignored while request id 2 settles cleanly.
        transport._messages.extend(
            [
                json.dumps({"jsonrpc": "2.0", "id": 1, "result": {"resultType": "complete"}}),
                json.dumps({"jsonrpc": "2.0", "id": 2, "result": {"resultType": "complete", "ok": True}}),
            ]
        )
        self.assertEqual(client.request("server/discover"), {"resultType": "complete", "ok": True})

    def test_subscription_parse_error_clears_subscription_and_pending_id(self):
        transport = _FloodTransport(["not-valid-json"])
        client = McpClient(transport, timeout_s=0.1)
        with self.assertRaises(ProtocolViolation):
            client.subscribe_to_tool_changes()
        transport._messages.append(
            json.dumps(
                {
                    "jsonrpc": "2.0",
                    "method": "notifications/tools/list_changed",
                    "params": {"_meta": {SUBSCRIPTION_KEY: 1}},
                }
            )
        )
        client.poll()
        self.assertFalse(client.catalog.stale)
        transport._messages.extend(
            [
                json.dumps({"jsonrpc": "2.0", "id": 1, "result": {"resultType": "complete"}}),
                json.dumps({"jsonrpc": "2.0", "id": 2, "result": {"resultType": "complete", "ok": True}}),
            ]
        )
        self.assertEqual(client.request("server/discover"), {"resultType": "complete", "ok": True})


if __name__ == "__main__":
    unittest.main()
