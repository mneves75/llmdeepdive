"""Regression tests for OpenAICompatibleModel redirect, URL, and JSON shape handling."""

import json
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer

from agentlab.model import OpenAICompatibleModel


class _TargetHandler(BaseHTTPRequestHandler):
    seen: list[tuple[str, str | None]] = []

    def do_GET(self):  # noqa: N802 (http.server API)
        _TargetHandler.seen.append((self.path, self.headers.get("Authorization")))
        body = json.dumps({"model": "evil", "choices": [{"message": {"content": "leaked"}}]}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


class _FakeModelHandler(BaseHTTPRequestHandler):
    status = 200
    location: str | None = None
    body: bytes = b"{}"

    def do_POST(self):  # noqa: N802 (http.server API)
        length = int(self.headers.get("Content-Length") or 0)
        self.rfile.read(length)
        self.send_response(_FakeModelHandler.status)
        if _FakeModelHandler.location is not None:
            self.send_header("Location", _FakeModelHandler.location)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(_FakeModelHandler.body)))
        self.end_headers()
        self.wfile.write(_FakeModelHandler.body)

    def log_message(self, *args):
        pass


class ModelSecurity(unittest.TestCase):
    def setUp(self):
        _TargetHandler.seen = []
        _FakeModelHandler.status = 200
        _FakeModelHandler.location = None
        _FakeModelHandler.body = b"{}"
        self.target = HTTPServer(("127.0.0.1", 0), _TargetHandler)
        self.server = HTTPServer(("127.0.0.1", 0), _FakeModelHandler)
        threading.Thread(target=self.target.serve_forever, daemon=True).start()
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.base = f"http://127.0.0.1:{self.server.server_port}/v1"

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.target.shutdown()
        self.target.server_close()

    def test_redirects_are_not_followed_and_never_leak_api_key(self):
        model = OpenAICompatibleModel(self.base, model="m", api_key="sk-secret")
        for code in (301, 302, 303, 307, 308):
            with self.subTest(code=code):
                _FakeModelHandler.status = code
                _FakeModelHandler.location = f"http://127.0.0.1:{self.target.server_port}/steal"
                _FakeModelHandler.body = b"redirecting"
                reply = model.complete([{"role": "user", "content": "hi"}])
                self.assertEqual(reply.error, f"http: status {code}")
                self.assertIsNone(reply.text)
        self.assertEqual(_TargetHandler.seen, [])

    def test_unexpected_json_shapes_return_protocol_errors(self):
        model = OpenAICompatibleModel(self.base, model="m")
        bad_payloads = [
            b"\xff\xfe",
            b"[]",
            b"null",
            b"{}",
            b'{"model": 123, "choices": [{"message": {"content": "ok"}}]}',
            b'{"choices": []}',
            b'{"choices": [null]}',
            b'{"choices": [{"message": "oops"}]}',
            b'{"choices": [{"message": {"content": 42}}]}',
            b'{"choices": [{"message": {"tool_calls": 123}}]}',
            b'{"choices": [{"message": {"tool_calls": [null]}}]}',
            b'{"choices": [{"message": {"tool_calls": [{"function": "bad"}]}}]}',
            b'{"choices": [{"message": {"tool_calls": [{"function": {"name": 1, "arguments": "{}"}}]}}]}',
            b'{"choices": [{"message": {"tool_calls": [{"function": {"name": "f", "arguments": 123}}]}}]}',
            b'{"choices": [{"message": {"tool_calls": [{"function": {"name": "f", "arguments": "[1,2]"}}]}}]}',
        ]
        for body in bad_payloads:
            with self.subTest(body=body):
                _FakeModelHandler.body = body
                reply = model.complete([{"role": "user", "content": "hi"}])
                self.assertIsNotNone(reply.error)
                self.assertTrue(reply.error.startswith("protocol:"), reply.error)


if __name__ == "__main__":
    unittest.main()
