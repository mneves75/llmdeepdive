# 0.21.0 progress

Audit reports:
- `docs/audits/2026-11-29-seo-ai-visibility-audit.md`
- `docs/audits/2026-11-29-security-audit.md`

Test status: `tests.json`.

## Done

- **Phase 1 (Baseline & Audits):** Verified `main` == `origin/main` (`a38caa3`), created `feat/seo-security-modernization-0.21`. Completed deterministic 556-page SEO crawl, live HTTP/redirect/header probes, real Chromium desktop/mobile CWV & raw-vs-JS DOM diff, and real-browser AI visibility benchmark (Gemini 0/8 mentions; ChatGPT/Claude blocked by Cloudflare/Turnstile; Perplexity blocked by login wall — none bypassed).
- **Phase 2 (Six-Phase `security-audit`, `standard` profile, budget 40):** Ran 4 recon + 8 Wave 1 hunters + Wave 1 critic (`needs_wave2`) + 3 Wave 2 hunters + distinct Final critic (`clean`, 11 units, 119 reviewed paths, 0 unresolved) + 4 independent Phase 3 verifiers. Validated `findings.json` (28 confirmed findings in `examples/agent-engineering/`: 7 High, 18 Medium, 3 Low; 0 confirmed vulnerabilities on deployed website or `qwen-local-lab`) and `coverage-ledger.json` via official skill validators.
- **Phase 3 (SEO, E-E-A-T & 2026+ UI Polish):** Added bilingual `/about/` + `/pt-br/about/` (`AboutPage` + `Person` JSON-LD), author attribution on lessons, fixed 6 broken 404 language links, filled all 72 empty `data-continue-link` anchors, strengthened `<main>` inlinks to `/explore/` and `/roadmap/`, updated 4 stale meta descriptions, replaced `<h2 id="search-title">` with `<p class="search__heading">`, tightened 10 over-600px lesson titles, reduced `/explore/` desktop CLS 98% (`0.03466` → `0.00067`), added scroll-driven fade hints (`@property` + longhand `animation-timeline: scroll(self inline)`), added `interpolate-size: allow-keywords`, removed redundant `<nav aria-label>` role words, and fixed macOS WebKit search Escape focus return. Visually verified desktop/mobile screenshots (Desk & Field) and `/explore/` from 2 angles.
- **Phase 4 (Security Fixes, Hardening & Pruning):** Fixed all 28 confirmed security findings across `examples/agent-engineering/`, synced all affected lesson excerpts (`314/314`), hardened `search-machine.ts`, `progress.ts`, `scripts/{serve-dist,targets}.mjs`, `wrangler.jsonc`, and `examples/qwen-local-lab/scripts/{build,serve}.py`, and pruned `test_empty_netloc_is_rejected` under `mneves-prune-tests` + `cccc`.
- **Phase 5 (Cross-Model Review & Refinements):** Ran independent `gpt-6.2-sol` (high) code review and applied all 6 technical refinements (`drill.py` bounded SHA-256 `run_id`, `outbox.py` concurrent `StaleWrite` handling, `privilege.py` recursion depth cap, `checkpoints.py` + `approval/store.py` SQL `tenant_id` filtering, `browser.py` remote Playwright `download.path()` guard, `tests/seo.test.mjs` asserting `/about/` omits sitemap `<lastmod>`).
- **Phase 6 (Release Prep):** Bumped `package.json` to `0.21.0`, `wrangler.jsonc` `compatibility_date` to `2026-11-29`, updated `AGENTS.md`, `README.md`, `CHANGELOG.md`, `MEMORY.md`, `SECURITY.md`, `tests.json`, and `progress.md`.
