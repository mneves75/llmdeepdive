# Full-Stack Security Audit Report — `llmdeepdive.com` (`v0.23.0`)

- **Date:** 2026-11-30
- **Repository:** `mneves75/llmdeepdive`
- **Scope:** All 4 architectural layers following the v0.21.0–v0.22.0 security remediation and the v0.23.0 ANEMLL Forge TP2 site-wide update.
- **Methodology:** Four parallel read-only coverage auditors (Layer 1 Website/Astro/CSP/Client JS/Scripts, Layer 2 CI/CD & Supply Chain, Layer 3 `examples/qwen-local-lab/`, Layer 4 `examples/agent-engineering/`), followed by direct remediation, excerpt sync, and regression tests.

## Summary by Layer

| Layer | Scope | Confirmed Findings | Status |
|---|---|---:|---|
| **Layer 1 — Website & Build** | `src/`, `public/`, `astro.config.mjs`, `wrangler.jsonc`, `scripts/*.mjs` | **0** | Clean (zero `innerHTML`/`eval`, JSON-LD `<` escaped, strict same-origin Pagefind URL guard, 505-char hash-pinned CSP with 1 inline script + 1 inline style hash, Static Assets only with 0 bindings) |
| **Layer 2 — CI/CD & Supply Chain** | `.github/workflows/ci.yml`, `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `uv.lock`, `vendor/lock.json`, `security.txt` | **0** | Clean (all 7 actions SHA-pinned, `persist-credentials: false`, `contents: read`, `gitleaks` SHA-256 verified, 699 pnpm `sha512` resolutions, 53 PyPI `sha256` packages, RFC 9116 `security.txt` valid through `2027-04-19`, 0 open Dependabot alerts) |
| **Layer 3 — `examples/qwen-local-lab/`** | `src/{app,inference-worker}.js`, `src/ui.html`, `scripts/{build,fetch_vendor,serve}.py`, `vendor/` | **0** | Clean (tarball `sha512` + output `sha256` verified before extraction/embedding, streaming `hash-wasm` SHA-256 on GGUF and `model_lib` WASM `blob:` handoff, `.textContent`-only rendering, strict CSP without `'unsafe-inline'`, 9/9 Python + 12/12 Node tests pass) |
| **Layer 4 — `examples/agent-engineering/`** | All modules under `src/agentlab/` (`approval`, `capstone`, `evals`, `gui`, `memory`, `multiagent`, `repair`, `resilience`, `sandbox`, `security`, `state`, `tools`) | **4** (1 Medium, 3 Low) | **All 4 remediated & regression-tested** (0 SQL injection, SSRF/DNS-rebinding, approval-binding, or principal-spoofing bypasses) |

## Confirmed Findings & Remediations (Layer 4 — `examples/agent-engineering/`)

### SEC-2026-1130-01 [Medium] — Quadratic `O(N^2)` CPU DoS in `render_untrusted()`
- **Location:** `examples/agent-engineering/src/agentlab/security/privilege.py` (`_scan_balanced`, `_strip_markdown_links`, `render_untrusted`)
- **Trust Boundary:** Untrusted external messages / model replies (up to `MAX_REPLY_BYTES = 4 MiB`) rendered for reviewer display.
- **Root Cause & Repro:** Unclosed opening brackets (`"[" * N`) caused `_strip_markdown_links` to invoke `_scan_balanced` to the end of the string on every index (`n=8,000` took `3.44 s`; `n=50,000` timed out past `13 s`).
- **Fix:** Replaced repeated forward scanning with a single linear `O(N)` stack pass (`_match_delimiters`) and index-bounded `_strip_range`, visiting every character at most once.
- **Regression Test:** `tests/test_security_privilege.py::SafeRendering::test_unclosed_brackets_scale_linearly` (`25,000` unclosed `[` completes in `< 1.0 s`).

### SEC-2026-1130-02 [Low/Medium] — Parent-Directory Symlink TOCTOU Race in `collect_artifacts()`
- **Location:** `examples/agent-engineering/src/agentlab/sandbox/interpreter.py` (`collect_artifacts`)
- **Trust Boundary:** Host controller collecting untrusted guest outputs from `workdir / "out"`.
- **Root Cause:** `out_fd` was opened with `O_DIRECTORY | O_NOFOLLOW`, listed, and closed *before* opening each child with `os.open(out / name, ...)`, leaving a window where swapping `out` for a symlink could redirect child opens outside the workspace.
- **Fix:** Kept `out_fd` open in a `try ... finally: os.close(out_fd)` block across the collection loop and opened every artifact via `os.open(name, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=out_fd)`. Synced the `# file:` excerpt in lesson `17.4` (EN + pt-BR).
- **Regression Test:** `tests/test_sandbox_interpreter_security.py::CollectArtifactsDirFdRace::test_parent_directory_swap_after_listdir_reads_original_directory_only`.

### SEC-2026-1130-03 [Low] — Unbounded Notification Loop, Memory Growth & Malformed Error Crash in `McpClient`
- **Location:** `examples/agent-engineering/src/agentlab/tools/client.py` (`McpClient.request`, `_on_notification`, `poll`, `subscribe_to_tool_changes`)
- **Trust Boundary:** Untrusted stdio MCP server sending JSON-RPC frames to the host client.
- **Root Cause:** `request()` and `subscribe_to_tool_changes()` reset the timeout on every notification while appending unboundedly to `self.notifications`; non-dict `"error"` or `"params"` triggered unhandled `AttributeError`.
- **Fix:** Added a monotonic total deadline across both loops, bounded `self.notifications` (`MAX_NOTIFICATIONS = 256`, failing closed with `ProtocolViolation`) and `poll()` iterations, handled `"id"`/`"error"` frames during subscription startup, and validated dict shapes on `"error"` and `"params"`.
- **Regression Tests:** `tests/test_tools_client_security.py` (3 tests covering notification flood, malformed non-dict error, and malformed non-dict notification params).

### SEC-2026-1130-04 [Low] — JSON-Escaping Bypass in `CredentialBroker.call()` Secret Redaction
- **Location:** `examples/agent-engineering/src/agentlab/security/privilege.py` (`CredentialBroker.call`)
- **Trust Boundary:** Outbound service reply returned to the model context vs. `CredentialBroker.secret`.
- **Root Cause:** Substring-matching raw `self.secret` against `json.dumps(reply)` missed secrets containing characters escaped by JSON serialization (`"`, `\`, control characters, or non-ASCII).
- **Fix:** Replaced JSON string matching with recursive `_scrub_secret(reply, self.secret)` over Python strings, lists, and dict keys/values directly. Synced the `# file:` excerpt in lesson `16.4` (EN + pt-BR).
- **Regression Test:** `tests/test_security_privilege.py::Broker::test_secret_with_json_escaped_characters_is_still_redacted`.

## Verification Evidence
- `node scripts/content-excerpts.mjs`: **314/314** excerpts match verbatim.
- `examples/agent-engineering`: core tests (`tests/`), `tests_frameworks` (7/7), `tests_browser` (35/35), plus `test_security_privilege`, `test_tools_client_security`, `test_sandbox_interpreter_security` all PASS.
- `examples/qwen-local-lab`: Python `unittest` (9/9) + Node `worker.test.cjs` (12/12) PASS.
- Website: `gitleaks` (0 leaks), `node scripts/private-refs.mjs` (0 leaks), full `tests/` suite (352/352) + CSP / budget gates PASS.
- Independent verification refinements (`gpt-6.2-sol`, high): fixed `_match_delimiters` unrelated `<` handling via linear `_next_closing_angle`, prevented dict-key collapse in `_scrub_secret`, cancelled pending subscription IDs on `RequestTimeout` and bounded `StdioTransport._lines` (`MAX_STDIO_QUEUE = 1024`) in `tools/client.py`, and moved `os.fstat(fd)` before `os.fdopen` in `collect_artifacts` so ordinary subdirectories are rejected cleanly instead of raising `IsADirectoryError` (`17.4` excerpts synced, `314/314` PASS).
