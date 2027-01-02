# Changelog

All notable changes to this project are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.28.1] — 2027-01-02

Root-cause performance audit across the static build pipeline, 3D Signal Observatory (`/explore/`), 3D curriculum sky, lesson runtime, and critical CSS delivery.

### Changed

- **Parallel static build & OG card pipeline (`astro.config.mjs`, `scripts/build-astro.mjs`, `src/lib/og-render.ts`, `scripts/link-integrity.mjs`):** Enabled multi-core Astro static route concurrency (`min(16, max(4, availableParallelism()))`), launched `astro build` through a cross-platform Node wrapper setting `UV_THREADPOOL_SIZE=16`, tuned `sharp` indexed PNG encoding (`compressionLevel: 6, palette: true, effort: 1, dither: 0`) for flat vector cards, and cached parsed HTML IDs per target file in `link-integrity.mjs`. Warm `pnpm build` dropped from `39.37s` to `19.85s` (static generation for 560 HTML pages and 559 OG cards from `27.94s` to `5.35s`) while remaining 100% byte-deterministic across all 1,823 built files.
- **Demand-driven `/explore/` 3D stage & zero-alloc render loop (`src/lib/three/stage.ts`, `src/lib/explorer-stage.ts`, `src/lib/three/scenes/transformer.ts`, `src/lib/three/markers.ts`, `src/lib/three/palette.ts`, `src/lib/three/dispose.ts`):** Stopped `requestAnimationFrame` completely when the stage is paused, off-screen, or hidden (reducing paused 1.5s steady state from 61 rAFs / 366 DOM mutations / 61 layouts to 0 DOM mutations and 0 layouts), cached leader elements, viewport size, and deck placements, replaced per-frame signal/trail allocations with a ring buffer and precomputed meridian lengths, deduplicated identical 1024×1024 engraved dial canvases (7 → 4) and shared repeated geometries, batched polar floor spokes into 2 radial-gradient strokes (from 576), lazy-created selected marker textures, batched CSS token probes into a single style flush, and explicitly disposed `InstancedMesh` buffers and shared resources once.
- **Compositor-driven 3D curriculum sky (`src/lib/three/scenes/sky.ts`, `src/lib/sky-client.ts`, `src/styles/sky-chart.css`):** Replaced per-frame `left`/`top` CSS custom-property label positioning with compositor `transform: translate3d(...)`, updated `LineSegmentsGeometry` position and dash-distance buffers in place without recreating GPU VBOs, removed the 30 fps throttle cap and stale `lastTime` clock drift, fired zero-duration poster handoff via microtask and `transitionend`, and ensured full teardown on explicit disposal or first-frame error.
- **Lesson runtime, search DOM commits & critical CSS (`src/lib/learning-client.ts`, `src/lib/search-client.ts`, `src/components/ContinueLesson.astro`, `src/styles/global.css`):** Batched scroll-region `ResizeObserver` reads before writes, cached `scroll-padding-top` in the lesson section rail, committed search results in a single `replaceChildren(...items)` call, and folded `ContinueLesson`'s seven CSS rules into `global.css` to remove one render-blocking stylesheet request (`-504 B` to `-627 B` cold transfer) on `/`, `/pt-br/`, `/tracks/`, and `/roadmap/` while maintaining `0.000000` CLS.
- **Dependencies (`package.json`, `pnpm-workspace.yaml`):** Removed unused dev dependency `@fontsource-variable/mona-sans` and updated the dev-only `miniflare>ws` override to `8.23.4`.

## [0.28.0] — 2026-12-30

### Added

- Compare the three study paths on the home page. Each map shows the number of tracks and lessons, with a direct link to the first lesson and its estimated reading time.
- Filter [Learning tracks](https://llmdeepdive.com/tracks/) by readings of up to five minutes or by interactive labs. Both filters work without JavaScript, and the lab links jump straight to the exercise.
- Resume the last lesson in the current language from the tracks index and roadmap. The browser keeps English and Brazilian Portuguese progress separate.

### Changed

- Clarified cache pricing, model availability and retention examples in the engineering lessons in both languages.
- Updated `parse5` and the build-time SVG optimizer's selector dependencies, including `domutils` 4.1.2 and `css-what` 8.1.0.
- Staging now explicitly declares empty routes and cron schedules.

## [0.27.0] — 2026-12-19

Single-pass Decisions APIs (Gemini Decision 2) across structured outputs, reranking, retrieval routing and LLM judges, in English and Portuguese.

### Added

- **Decisions API section in Lesson `26.3` (EN + pt-BR):** Covers one shared multimodal input of up to 262,144 tokens (questions included), 1 to 1,000 independent `noul`, `choice` and `score` questions, 0 output tokens, the 120–170 ms latency Google reports, USD 0.10 per million input tokens with the shared input billed once per request, and the limits: no text generation, field extraction or tool arguments, alphabetical `choice` key sorting, and HTTP `400` on safety blocks.
- **Zero-JS bilingual figure `26-3-constrained-vs-decisions`:** Two-frame stepped flow comparing constrained decoding with a Decisions API, bringing the course to **273 zero-JS animated figures across 238/239 lessons**.
- **Applied coverage in Lessons `28.3`, `28.4` and `29.3` (EN + pt-BR):** Decision rerankers with a new comparison-table row, single-pass routers with a confidence threshold and fallback, and probability judges that still need held-out Cohen's kappa against human labels and a generative judge or a person for written failure notes.

### Changed

- **Dependencies and edge config:** Upgraded `astro` to `7.5.2` and `wrangler` to `4.176.0`, and moved `wrangler.jsonc` `compatibility_date` to `2026-12-19`.

## [0.26.1] — 2026-12-14

Hotfix for live `/explore/` mid-navigation dynamic import rejections in WebKit and Firefox, lazy runtime hardening, `render:check` Stage-1 regression coverage, and edge Bot Management alignment.

### Fixed

- **Mid-navigation dynamic import rejections (`src/lib/explorer-client.ts`, `src/lib/base-runtime.ts`, `src/lib/core-runtime.ts`):** Added `.catch()` handlers and Navigation API (`navigate` / `navigateerror` + persisted `pageshow`) cancellation guards on `explorer-client.ts`'s lazy `import('./explorer-stage')` (preventing unhandled `pageerror` rejections when leaving `/explore/` while chunks are in flight and showing `[data-nowebgl]` fallback + poster restoration on genuine failures), guarded the lazy `sampling-preview` / `sky-client` imports in `base-runtime.ts`, and deduplicated/guarded hover-warm vs click `search-entry` loads in `core-runtime.ts`.
- **Quiz answer parse resilience (`src/lib/learning-client.ts`):** Wrapped build-time `data-correct` `JSON.parse` in `try/catch` so a malformed attribute skips cleanly instead of interrupting later quiz mounts.
- **Regression harness (`scripts/render-check.mjs`):** Extended `openExplorer` and `explorerFailures` (and `--self-test`) with `pageerror` tracking and Stage-1 `explorer-stage` mid-navigation and genuine-failure checks across Chromium, WebKit, and Firefox.
- **Cloudflare Bot Management alignment (`docs/agents/reference.md`):** Documented keeping Cloudflare zone `enable_js: false` alongside `auto_install: false` RUM so the edge never injects challenge-platform inline scripts into byte-identical HTML.

## [0.26.0] — 2026-12-14

Site-wide graphics and Qwen3.8-27B fidelity overhaul, wire-byte hillclimb (`> 50%` cold-load transfer reduction), zero load and interaction CLS (`0.000000`), formal EveryState TLA+ state machines with seeded property tests, unified labs/LOC consolidation, tightened JS/CSS budgets, and dependency upgrades.

### Added

- **Interactive 64-layer Qwen3.8-27B explorer (`src/components/explorer/LayerMap.astro`) & real embeddings:** Added a selectable 64-layer map (4:1 ratio of Gated DeltaNet recurrent layers to full attention) with five sequence lengths working with JavaScript on or off, replaced illustrative home embeddings with 40 verified checkpoint coordinates on a common scale, and documented evidence and learning-experiment design in `docs/audits/graphics.md` and `docs/audits/graphics-learning-evidence.md`.
- **Formal EveryState TLA+ state machines & seeded property tests (`src/lib/machines/`, `docs/models/`, `tests/invariants-property.test.mjs`, `docs/audits/invariants-and-proofs.md`):** Extracted explicit reducers for Theme, LessonCompletion, WebGLStage, ExplorerUI, and Search; verified all 5 TLA+ specs, 4 differential `.bug.cfg` negative controls, and 6 TS conformance traces under `everystate 0.4.12` (`pnpm models:check`); and added deterministic Mulberry32 seeded property tests covering bug history and modules above the `cccc` complexity gate (`366` tests pass in `< 1s`).
- **Automated figure & CLS verification (`scripts/graphics-check.mjs`, `scripts/layout-shift-interactions.mjs`, `docs/audits/layout-shifts.md`, `docs/audits/ui-sdk-review.md`):** Added CI checks covering all 272 graphics across `2,608` rendered frames in both locales and extended Slow-3G CLS probes across `1,120` returning loads, `1,120` `--fresh` loads, and `64` interactive flows.

### Changed

- **Graphics & lesson accuracy overhaul:** Eliminated all `64` chart-label collisions and `60` overflowing flow steps across 272 zero-JS figures, shared matrix color scales across stepped frames, removed unweighted bars from conceptual stacks, improved light-mode token contrast, and clarified in Lessons `7.1` and `7.4` the distinction between `248,320` output rows and `248,077` mapped token IDs (`src/lib/model-facts.ts`).
- **Wire-byte hillclimb & bundle budgets (`docs/audits/hillclimb-decision.tsv`, `scripts/bundle-budget.mjs`):** Cut static Brotli-11 and Chrome cold-load transfer by `-50.6%` to `-84.9%` across all 8 flagship routes (`/` `34,452 B`, `/explore/` `28,084 B`, lesson median `28,394 B` br11), dropped webfont network transfer to `0 B` via system display stacks (partially superseding `docs/adr/0002-display-face-and-css-delivery.md`), lazy-loaded Search, SkyChart, SamplingPreview, and Explorer 3D behind `threshold: 0.25`, unified all 12 interactive labs on `LabShell.astro`, deduplicated mirror routes/CSS/Three.js modules (`15,152` exec LOC), and tightened route budgets to **`13 KB` initial JS** and **`70 KB` render-blocking CSS**.
- **Zero load and interaction CLS (`0.000000`):** Fixed quiz explanation expansion shifts (`0.853257` -> `0.000000`) by reserving collapsed spacing without forcing `open = true`, reserved fixed block tracks and `tabular-nums` in Anatomy Explorer port switching (`0.003885` -> `0.000000`) and LayerMap, and standardized `@media (scripting: enabled/none)` fallbacks. Evaluated `@ui-sdk/core@0.1.0-beta.25` empirically (`199.9 KB` min / `64.5 KB` br11 for four primitives vs `13 KB` JS budget and zero-JS baseline) and kept zero-JS native HTML/CSS controls.
- **Dependencies, verification speed & Edge config:** Upgraded key dependencies (`astro@7.5.1`, `three@0.187.0`, `typescript@6.0.3`, `wrangler@4.173.1`, `katex@0.19.1`, `sharp@0.35.6`, `satori@0.65.0`, `flashwright`), sped up `test`, `graphics:check`, and `render:check`, updated `wrangler.jsonc` `compatibility_date` to `2026-12-14`, renewed `public/.well-known/security.txt` `Expires` to `2027-12-01T00:00:00.000Z`, and modernized core web APIs (`.toSorted()`, `Error` `{ cause }`, `Promise.withResolvers()`).

## [0.25.0] — 2026-12-04

oMLX `v0.8.5` (introducing the `v0.8.5rc1` Transformers-on-PyTorch-MPS engine, M5 Ultra MLX decode speedups, direct FP4/FP8 ERNIE 5.5 Flash Preview loading, and Inkling 2 8-bit `affine8` KV cache) across Track 11, Track 7, Track 8, `Home.astro`, and the figure registry.

### Added

- **Single numeric source of truth (`OMLX_BENCHMARKS` in `src/lib/model-facts.ts`) and zero-JS bilingual figure (`t11-omlx-dual-engine` in `src/lib/figures/11-mac-studio-ultra-and-mlx.ts`):** Added a 3-frame stepped figure (day-0 Transformers on PyTorch `2.15.0` MPS + shared hot/SSD prefix cache, M5 Ultra MLX speculative decode table, and 64 GB M5 Pro Inkling 2 `affine8` 8-bit KV cache dropping four ~245K sessions from `57.1 GB` to `41.4 GB`), bringing the corpus to **272 zero-JS animated figures across 238/239 lessons**.
- **Bilingual oMLX `v0.8.5` serving walkthrough in Lesson `11.4` (`11.4-serving-from-a-mac-mlx-lm-server-and-mlx-serve`, EN + pt-BR):** Covers day-0 Hugging Face `transformers` (`5.25`) execution on PyTorch `2.15.0` MPS (`Settings > Integrations > Transformers` → `Model Settings > Advanced`, official release weights with no conversion, chat/image/embeddings/rerank/SSD cache, PR `#5844` M3 Ultra batch-1 tradeoff vs native MLX), M5 Ultra MLX speculative decode gains (`Qwen3.6-35B-A3B` + DFlash/MTP, `Qwen3.8-27B` + MTP, `DeepSeek V4.1 Flash` file rewrite, `GLM-5.3-Flash` 4 concurrent requests), direct FP4/FP8 loading for `ERNIE 5.5 Flash Preview` (plus `Trust Remote Code` security warning), and in-place 8-bit `affine8` KV cache on Inkling 2 (PR `#5755`).

### Changed

- **Cross-site references, pins, and docs:** Added oMLX `v0.8.5` cross-references to Lessons `7.5` and `8.9` (EN + pt-BR, `updated: "2026-12-04"`), added pinned `jundot/omlx@v0.8.5` to `Home.astro` Systems references, extended `tests/content-pins.test.mjs` to enforce global `jundot/omlx@v0.8.5` and `pytorch/pytorch@v2.15.0` pins plus hardware attribution checks, bumped `wrangler.jsonc` `compatibility_date` to `2026-12-04`, and updated `README.md`, `AGENTS.md`, `CLAUDE.md`, `PRODUCT.md`, `FOR_YOU_KNOW.md`, `MEMORY.md`, `progress.md`, and the Track 11 figure ledger.

## [0.24.0] — 2026-12-01

### Added

- Twenty bilingual worked traces show the intermediate states of model, agent, and production AI workflows. The lesson index links directly to figures and labs.

### Changed

- A course-specific Mona Sans subset lowers the initial font transfer. The audit records estimated Brotli sizes and measured HTTP transfer separately.
- Progress, figure steps, calculator feedback, and explorer controls reserve stable space during loading and interaction. Catalog thumbnails align to the start of each row as its text arrives.

### Security

- Pinned the development-only WebSocket dependency under Miniflare to the patched version.

## [0.23.0] — 2026-11-30

Two-Mac TP2 over RDMA & GPU+ANE hybrid curriculum release (`Anemll/anemll-forge` @ `1f600566`), three new zero-JS figures, cross-site updates, adversarial review fixes, and full four-layer security audit remediation.

### Added

- **Bilingual Lesson 11.6 (`11.6-two-mac-tp2-rdma-and-gpu-ane-hybrid`, EN + pt-BR):** Complete engineering case study of the MIT-licensed ANEMLL Forge TP2 paper (`Anemll/anemll-forge` @ `1f6005666a5e2a7b0e147d9613431319aa2edb08`), bringing the curriculum to **239 lessons per locale (478 MDX files across 35 tracks)** and **560 static HTML pages (558 indexable routes)**. Covers TP2 vs `DUAL_PEER`/`PP2`/`TP2_VERIFY`, shared 170 GB/s M6 memory bus (156 GPU / 121 ANE / 164 GB/s combined), the 1.70× idle Thunderbolt TCP socket ANE slowdown and C network helper isolation (`tp2_rdma_helper`), 1,024-wide online Hadamard block alignment forcing uneven 8,192 / 9,216 target FFN sharding vs balanced 8,704 / 8,704 draft sharding, matched 27 Nov prefill (2.00–2.28×) and decode (1.81–2.21× thinking-off 2K–64K; 1.79–2.20× thinking-on 2K–32K) scaling, the 96K aggregation trap (`1.69×` token-weighted vs `1.96×` per-task geometric mean when `MT-Bench 3` emitted 10.7× as many tokens on two Macs), the 28 Nov 5-layer draft-model placement study (ANE per-call start-up latency 0.20–0.27 ms vs GPU TP2 4.72–4.95 ms vs DP2 dual-ANE 3.74 ms/block), true 96K unified-memory accounting (`phys_footprint`, wired ANE, `mmap` page cache), operational failure modes (Core AI compiler eviction at ~28 GiB free with ~50 GiB cutoff, per-binary caches, no exFAT `mmap`, single failure domain), Apple TN3205 Thunderbolt 5 RDMA support vs side-loaded TB4 kext security caveats (`Anemll/tb4-rdma-enabler` @ `be00b1a206daf846893e8f00d252b82a99a16baf`), and Appendix B output-agreement / KL comparators.
- **Single numeric source of truth (`ANEMLL_TP2` in `src/lib/model-facts.ts`) & 3 new zero-JS figures (`src/lib/figures/11-mac-studio-ultra-and-mlx.ts`):** Added `t11-tp2-hybrid-pipeline`, `t11-tp2-matched-scaling` (with curve points, marks, and captions derived directly from `ANEMLL_TP2` rows), and `t11-tp2-draft-placement`, bringing the corpus to **251 zero-JS animated bilingual figures across 238/239 lessons** (`100%` triage-ledger coverage in `docs/plans/0.19-pictures-and-the-browser-lab/ledger/11-mac-studio-ultra-and-mlx.md`).
- **Four-layer security audit report (`docs/audits/2026-11-30-security-audit.md`):** Audited Website/Astro/CSP/scripts (0 confirmed), CI/CD & supply chain (0 confirmed), `examples/qwen-local-lab/` (0 confirmed), and `examples/agent-engineering/` (4 confirmed: 1 Medium, 3 Low — all fixed and regression-tested).

### Changed

- **Cross-site curriculum & pin integration:** Updated Track 11 metadata (`11-mac-studio-ultra-and-mlx.json` EN/pt-BR), cross-references in lessons `7.5`, `9.6`, `9.9`, and `11.5` (including `unlocks` on `11.5`), `Home.astro` (Systems references line + pinned `Anemll/anemll-forge@1f600566...`), and documentation (`README.md`, `AGENTS.md`, `CLAUDE.md`, `PRODUCT.md`, `FOR_YOU_KNOW.md`, `MEMORY.md`, `progress.md`, `tests.json`).
- **Hardened pin, quiz-balance, and order tests (`tests/content-pins.test.mjs`, `tests/agent-engineering-acceptance.test.mjs`):** Added case-normalized GitHub repo pin matching, required both pinned Anemll repos in each locale of `11.6`, coupled `1.69×`/`1.96×` assertions to their metric labels, asserted `11.6` quiz length balance (`<= 1/3` uniquely shortest/longest), and enforced exact frontmatter `order` matching and contiguity across tracks 0–13 in both locales.

### Security

- **Fixed all 4 confirmed findings in `examples/agent-engineering/`:**
  - `security/privilege.py` (Medium — ReDoS / quadratic scan): Replaced `O(N^2)` `_scan_balanced` with linear `O(N)` `_match_delimiters` + `_strip_range` (25,000 unmatched `[` completes in `< 0.04s`).
  - `sandbox/interpreter.py` (Low — parent symlink swap TOCTOU): Kept `out_fd` open in `try...finally` and opened artifact files relative to `dir_fd=out_fd` via `os.open(..., O_RDONLY|O_NOFOLLOW|O_NONBLOCK)`. Added `tests/test_sandbox_interpreter_security.py`.
  - `tools/client.py` (Low — unbounded timeout/notification DoS): Enforced monotonic total deadline in `request()` and `subscribe_to_tool_changes()`, bounded `notifications` list (`MAX_NOTIFICATIONS = 256`), bounded `poll()`, validated `"error"`/`"params"` dict types, and handled `"id"`/`"error"` responses during subscription startup. Added `tests/test_tools_client_security.py`.
  - `security/privilege.py` (Low — JSON-escaped secret redaction bypass): Replaced `json.dumps` substring check in `CredentialBroker.call()` with recursive `_scrub_secret()` so secrets containing `"`, `\`, or non-ASCII characters are reliably redacted. Extended `tests/test_security_privilege.py` and synced affected `# file:` lesson excerpts in `16.4` and `17.4` (`314/314` verbatim).

## [0.22.0] — 2026-11-29

Verified E-E-A-T entity graph enrichment, ecosystem links, `certifi` upgrade, and Cloudflare `301` trailing-slash canonicalization.

### Added

- **Verified author background, social `sameAs` & ecosystem section on `/about/` and `/pt-br/about/`:** Enriched `AboutPage.astro` and `src/lib/seo.ts` (`Person` + `Organization` JSON-LD) with primary-source author background from `mvneves.dev`, verified `sameAs` profiles (`mvneves.dev`, GitHub `@mneves75`, LinkedIn `/in/mvneves`, X `@mneves75`, `conhecendoia.com.br`), public peer recommendations link (`mvneves.dev/recommendations/`), and a dedicated **Community, courses & AI engineering advisory** section linking to `conhecendoia.com.br`, `openclawclubbrasil.com.br`, and direct contact channels.

### Changed

- **Dependency maintenance (`examples/agent-engineering/uv.lock`):** Upgraded `certifi` (`2026.10.18` → `2026.11.20`), superseding Dependabot PR #18.
- **Cloudflare edge canonicalization (zone redirect rule):** Added a permanent `301` trailing-slash Redirect Rule for HTML routes on `llmdeepdive.com` (replacing the `307` default from `auto-trailing-slash`, while keeping static assets, `/_astro/*`, `/pagefind/*`, `/og/*`, `/.well-known/*`, and `/cdn-cgi/*` untouched and preserving static-only `wrangler.jsonc`).

## [0.21.1] — 2026-11-29

Dependency security updates and regression test follow-up to `0.21.0`.

### Security

- **Dependabot alerts #43 and #50 (`examples/agent-engineering/uv.lock`):** Upgraded `langgraph` (`1.2.12` → `1.2.14`) and `langgraph-checkpoint-sqlite` (`3.1.1` → `3.1.2`), verified `DEFAULT_RECURSION_LIMIT == 10007` and updated lesson `14.5` (EN + pt-BR) and framework suite headers to match the pinned versions.

### Fixed

- **Browser download concurrency regression test:** Added `test_concurrent_file_at_destination_survives_rejection_and_collision` in `examples/agent-engineering/tests_browser/test_gui_download.py` exercising `download_report`'s staged `TemporaryDirectory` + `O_CREAT|O_EXCL` write against the live Playwright portal.
- **Follow-up hardening record from `0.21.0`:** Documented the four verifier-driven fixes landed before `v0.21.0` shipped (`drill.py` tenant-scoped outbox delivery, `workflow.py` strict `TOTAL_EXPR`/single-`=` invoice parsing, `model.py` `UnicodeDecodeError` protocol error handling, and `browser.py` `O_CREAT|O_EXCL` staging).

## [0.21.0] — 2026-11-29

Senior SEO & E-E-A-T hardening, 2026+ progressive UI polish, and remediation of all 28 confirmed findings from a six-phase coverage-led source security audit.

### Added

- **Bilingual About, authorship & structural privacy pages (`/about/` and `/pt-br/about/`):** Document course scope across all three parts, human authorship (`Marcus Neves` linking to `mvneves.dev` and `github.com/mneves75`), primary-source editorial standards, zero-tracking local-only privacy architecture, MIT license, and contact (`contato@mvneves.dev`). Linked from the global footer, omitted from sitemap `<lastmod>` until they carry their own content date, with generated `1200×630` OG cards and `AboutPage` + `Person` JSON-LD.
- **Audit reports under `docs/audits/`:** Complete Senior SEO Consultant Audit (Stages 0–9), live AI visibility browser benchmark (`2026-11-29-seo-ai-visibility-audit.md`), and six-phase source security audit summary (`2026-11-29-security-audit.md`).

### Fixed

- **SEO, E-E-A-T & internal mesh:**
  - Upgraded lesson JSON-LD `Article.author` from `Organization` to `Person` (`Marcus Neves`, `@id`, `url`, `sameAs`) with `Organization` as `publisher` + `founder` link, and added visible author attribution in `Lesson.astro`.
  - Fixed 6 broken internal language-switcher links on `/404.html` and `/pt-br/404.html` (`Base.astro` now points `noindex` pages to the other locale's home instead of `/404`).
  - Added `/roadmap/` and home links to `NotFound.astro`, populated static fallback text in all 72 `<a data-continue-link>` elements (`Home.astro`, `TrackPage.astro`), added unique contextual `<main>` links to `/explore/` and `/roadmap/` from `TracksIndex.astro` and `TrackPage.astro`, updated stale meta descriptions on `/`, `/pt-br/`, `/tracks/`, and `/pt-br/tracks/` to cover all three parts, replaced `<h2 id="search-title">` in `<header>` with `<p class="search__heading">` across all pages, and tightened 10 over-600px lesson `<title>`s.
- **Core Web Vitals, accessibility & WebKit focus:**
  - Cut `/explore/` desktop CLS by 98% (`0.03466` → `0.00067`) by keeping `.stage__key` out of grid row collapse when WebGL toggles `[data-pinned]`.
  - Added scroll-driven horizontal fade affordance hints (`@property --fade-start`/`--fade-end` + longhand `animation-timeline: scroll(self inline)` + `scroll-padding-inline`) to mobile lesson `.steps ol` and explorer `.index__list`, plus `interpolate-size: allow-keywords` progressive enhancement in `global.css`.
  - Removed redundant role words from `<nav aria-label>` in `Base.astro` and `Lesson.astro`.
  - Fixed macOS WebKit search Escape focus return (`search-client.ts` falls back to `opener` when clicking the search button leaves `document.activeElement === document.body`).
- **Security audit remediation (all 28 confirmed findings in `examples/agent-engineering/` + defense-in-depth hardening):**
  - **7 High:** `sandbox/egress.py` rejects multicast/deprecated/SIIT/IPv4-compatible/site-local/NAT64-embedded non-public IPs; `model.py` and `multiagent/a2a.py` block HTTP redirects (preventing cross-origin `Authorization: Bearer` leakage, `file://`/`ftp://` SSRF, and unbounded 3xx body reads); `state/checkpoints.py` + `approval/store.py` enforce `tenant_id` isolation in SQL; `gui/browser.py` enforces `origin_of(page.url) == portal_origin` (`PermissionError`) before `vault.release()`; `approval/temporal.py` enforces `workflow.now() >= expires_at` in `check_decision()` and before `submit_invoice`; `repair/evaluate.py` rejects test-file patches and fail-open zero-test runs.
  - **18 Medium & 3 Low:** Fixed `repair/patch.py` `changed_lines()` `++`/`--` prefix bypass, `repair/budget.py` negative/non-finite deltas + `BEGIN IMMEDIATE` authoritative reads, `repair/feedback.py` non-zero `exit_code`, `sandbox/interpreter.py` `chmod('out', 0)` crash via `O_DIRECTORY|O_NOFOLLOW`, `model.py` malformed JSON shape crashes, `memory/records.py` `promote()` origin laundering, `security/privilege.py` balanced-bracket/reference-link/protocol-relative Markdown bypass with recursion depth cap, `state/checkpoints.py` `mark()` CAS/transition guard + `state/outbox.py` concurrent `StaleWrite` handling, `state/workflow.py` ambiguous invoice & currency checks, `state/transitions.py` exhausted step-budget check, `state/frameworks.py` fail-closed LangGraph routing, `resilience/drill.py` bounded SHA-256 tenant-scoped `run_id` + `po_id` containment, `multiagent/a2a.py` negative/non-int `Content-Length` + tuple task ownership, `multiagent/team.py` `run_python`/`report.json` type validation, `gui/portal.py` negative `Content-Length`, `gui/report.py` `Decimal('Infinity')` + `csv.Error`, `gui/browser.py` remote-safe download size check + cleanup, and `gui/trace.py` + `capstone/analysis.py` dict-key scrubbing & single-pass nonempty secret regex. Synced all affected lesson excerpts (`content:excerpts`: 314/314).
  - **Website & tooling hardening:** `search-machine.ts` enforces `http:`/`https:` protocol (blocking `blob:` same-origin URLs), `progress.ts` and `scripts/targets.mjs` use `Object.hasOwn`, `scripts/serve-dist.mjs` returns 400 on malformed percent-encoding, `wrangler.jsonc` explicitly sets `workers_dev: false` and `preview_urls: false` at top-level and `env.production` (`compatibility_date: 2026-11-29`), and `examples/qwen-local-lab/scripts/{build,serve}.py` verify exact vendor byte length and `index_pages` file checks.
- **`verify:live` no longer fails production on the zone's own speculation rules.** Cloudflare Speed Brain adds `Speculation-Rules: "/cdn-cgi/speculation"` to production responses that arrive without one, including the non-HTML files the build detaches. The 0.20.0 check failed on `robots.txt` for any header, so the first production run of 0.20.0 was red even though the build's detach rules worked: all nine non-HTML paths probed carried Speed Brain's value, never ours. The check now fails only when the header list includes the build's own value (`"/speculation.json"`), and prints any other value as a note. Its `--self-test` demands that rule set and still catches the defect; production passes with all 33 injected defects caught. `dist/` is unchanged.

## [0.20.0] — 2026-11-29

Faster pages and faster CI, with no visual change. Every number below was
measured on the release build or against production 0.19.0 on 2026-11-29.

### Added

- **Same-site navigations are prefetched and prerendered (Speculation Rules):**
  - The `/*` header rule sends `Speculation-Rules: "/speculation.json"`; `/_astro/*`, `/pagefind/*`, `/og/*` and every other non-HTML file in `dist/` (each by its own rule, found by walking the build) detach it, and the rule set is served as `application/speculationrules+json`. Using a header, not an inline `<script type="speculationrules">`, costs no CSP hash.
  - Prefetch and prerender run at `moderate` eagerness, on hover or pointer-down. Prerender excludes `/explore/` (three.js) and non-page URLs.
  - A prerendered page writes nothing to `localStorage` until it is shown, so hovering a link never records a visit. The sky waits for activation before it probes WebGL. The theme control no longer deletes an unrecognised stored value on load; every reader already treats one as "auto".
  - Proved in real Chromium without DevTools attached, which disables prerendering:
    - the lesson was fetched with `Sec-Purpose: prefetch;prerender` and booted with `document.prerendering`;
    - storage was unchanged 4 s into the prerender;
    - a click activated it (`activationStart` ≈ 11.97 s);
    - the completion survived and the visit was recorded.
  - A control build with the unguarded 0.19 behaviour wrote `ldd:last:en` while hidden and failed the check. On the home page, three.js was fetched only after activation.
  - `pnpm verify:live` now checks the served `Speculation-Rules` header on HTML, that `robots.txt` does not carry the build's rule set, and the rule set's media type. Its `--self-test` plants all three defects (33 on production, up from 30).
- **TLA+ models of the two implicit state machines** (`docs/models/`, checked with the TLC from the tlaplus `v1.8.0` release asset, build `2.0 2026-11-28`, rev `40a7882`):
  - `LessonCompletion.tla`: completion across prerender, activation, reloads and a second tab. Results by mode:

    | Mode | Result |
    |---|---|
    | Shipped (`fixed`) | holds, 292 distinct states |
    | Guard on `document.prerendering` (`racy`) | violates `NeverWithdrawnWhileValid` |
    | No guard (`unguarded`) | violates `NoWriteWhilePrerendering` |

  - `SearchMachine.tla`: the search dialog's query, debounce, load and result ordering. It holds at full bounds (273,705 distinct states, depth 22). 5 of 6 planted mutations are caught; the sixth is redundant because the interpreter already drops stale results.

### Fixed

- **A prerendered lesson could withdraw a completion another tab had just recorded.** TLC found it. Under a `document.prerendering` guard, the teach-back's activation event reaches the lesson first, which then syncs against a stale quiz answer. `Lesson.astro` now gates its writes on its own activation flag. The counterexample is a unit test, with mutation controls for both the racy guard and the missing guard.
- **Search Escape returns focus in the same keypress.** Before, focus came back only from the queued close event, which WebKit could lose to the next keystroke. Status no longer flickers to the hint while a query debounces, and a query that breaks the index drops the cached module.
- **The home page no longer shifts while it loads.** In Chromium, production 0.19.0 sums to about 0.032 of layout shift at 1280 px in three runs of three (the hero and the sampling experiment move when its slider appears), and up to 0.003 at 320 px in one run of three (the masthead actions); this build logs no shift in any of six runs. The rendered experiment is pixel-identical to production at 1280 and 320 px, with JavaScript on and off.

### Changed

- **Search is a cached module instead of inline script on every page:**
  - Every HTML page is about 9.9 KB smaller uncompressed and about 2.9 KB smaller in Brotli. The lesson 4.1 page went from 13,769 to 10,883 bytes (Brotli 11), −21 %.
  - The search module is 8,023 bytes (2,454 in Brotli), served once with `immutable` caching.
  - The CSP line went from 559 to 505 characters, now with one inline script hash and one inline style hash.
  - The search state lives in an explicit reducer (`SearchMachine`), the one the TLA+ model describes.
- **CI builds once and runs the browser gates in parallel:**
  - A `build` job uploads `dist/`.
  - A `verify` job runs the source and dist gates.
  - A five-job `browsers` matrix runs `render:check` and its `--self-test`, each split into Chromium and WebKit + Firefox, plus `verify:learning`. Firefox has no WebGL on the hosted runner, so it never runs alone.
  - On the last 0.19 main run those browser gates ran in series for about 7 minutes (258 s + 111 s + 52 s).
  - The duplicate `content:parity` step is gone, because the build already runs it.
- **Build-time checks do less repeated work.** `content:parity` parses each lesson once, corpus lookups are memoised, and the learning-state check and bench tests run their scenarios concurrently. `gen-headers.mjs` reads each HTML file once and checks every `_headers` line against the 1,900-character ceiling and the rule count against 90.

### Security

- **`pnpm audit` reports no known vulnerabilities** (0.19.0 had 4 low and 4 moderate, all on build or editor paths). Astro moves from 7.3.8 to 7.4.13 (GHSA-mh32-jxcr-mh9f, GHSA-r3h5-4585-7x3w), and `@astrojs/markdown-remark` to 7.3.10. Overrides pin `katex` 0.18.10 under `rehype-katex` (GHSA-238p-pmpm-9mq7), `smol-toml` ≥ 1.8.1 and `fast-uri` ≥ 3.1.9. Astro 7.4 needs Node ≥ 22.23.4, so `engines` says so and CI runs Node 22.23.5, the current 22.x LTS security release.

### Not shipped

- **Early Hints.** Only Cloudflare's Pages documentation says `_headers` `Link` preloads become a 103; the Workers Static Assets headers page does not mention Early Hints (read 2026-11-29).

## [0.19.0] — 2026-11-26

### Added

- **Track 34 — A Model in Your Browser (`34-a-model-in-your-browser`, 8 bilingual lessons = 16 MDX files, 10 zero-JS figures) and [`examples/qwen-local-lab/`](examples/qwen-local-lab/):**
  - Teaches running Qwen3-0.6B completely inside a single browser tab (`34.1` architecture & privacy boundary, `34.2` GGUF format & 639.45 MB arithmetic, `34.3` WebAssembly vs WebGPU feature routing, `34.4` streaming incremental SHA-256 verification without a duplicate model buffer, `34.5` chat templates, 2,048-token context fitting, sampling differences & prefix-cache reuse, `34.6` CSP, fetch guard & 3-second stop-to-terminate fallback, `34.7` single-file 15.66 MB base64 packaging, `34.8` honest measurement).
  - Single numeric source of truth in `src/lib/browser-lab-facts.ts` (structurally separate from Qwen3.8-27B in `src/lib/model-facts.ts`). Every quoted code block is checked verbatim by `pnpm content:excerpts` (314 excerpts total across both example projects).
  - Hardened `examples/qwen-local-lab/`: `scripts/fetch_vendor.py` reproduces all vendored engines (`@wllama/wllama@2.3.7` + 1-line worker base-URL patch, `@mlc-ai/web-llm@0.2.89`, `hash-wasm@4.13.0`) from npm with pinned SHA-512 tarball integrity, strict safe archive extraction, exact patch-application count, and pinned SHA-256 output verification; `src/inference-worker.js` streams full SHA-256 over downloaded and cached 639.45 MB GGUF files via `hash-wasm` and pins + SHA-256-verifies the 6.56 MB WebGPU `model_lib` WASM before `blob:` handoff; `scripts/build.py` emits matching hashed CSP in `dist/_headers` and `<meta>`. Wired into CI as the `lab` job (12 Node worker tests + 9 Python build/fetch/server tests).
  - Real-browser verification on Apple M5 Pro (64 GiB, macOS 27.3, Chromium `156.0.8078.4`, 2026-11-26): CPU 4-thread WASM cold load 40.93 s, warm Cache API re-hash 1.89 s (0 HTTP requests), 43.7–52.1 tok/s decode, 0.65 s -> 0.44 s TTFT via prefix cache; Metal-3 WebGPU (`shader-f16`) cold load 26.87 s, warm reload 1.22 s, 133.7 tok/s warm-shader decode, 0.18 s TTFT; 0 CSP violations, 0 console/page errors.
- **208 new zero-JS animated bilingual figures (248 figures across 237 of 238 lessons, 35 tracks):**
  - Expanded from 40 lessons with figures in 0.18.0 to 237 of 238 lessons (`0.8` intentionally kept prose-only after the Track 0 pilot kill criterion fired).
  - Every lesson in all 35 tracks triaged in `docs/plans/0.19-pictures-and-the-browser-lab/ledger/` (`keep|clarify|restructure|rewrite`, obstacle removed, figure replacing prose, facts checked).
  - `scripts/content-figures.mjs` enforces 100% triage-ledger coverage across all 238 lessons with no exemption list, cross-checks `none` rows against actual `<Figure>` tags, and checks all 12 lab IDs against collisions, backed by a negative-control unit test.
- **Lesson 7.6 — a KV-cache what-if lab and a table across attention families (owner scope addition, 2026-11-26):**
  - The `kv-whatif` lab (the site's 12th) combines four design axes at once — KV heads (24, 4 or 1), how many of the 64 layers run attention (64, 16 or 8), cache precision (2 or 1 bytes) and context — and judges three design problems, telling a smaller design apart from a shorter job. Its arithmetic is `kvCounterfactual`/`kvWhatIf` in `src/lib/lab-math.ts`; its server-rendered defaults reproduce lesson 7.2's 4 KiB per layer, 64 KiB per token, 16 GiB per sequence and 144 MiB of DeltaNet state in both locales, and track 7's sharing-spectrum figure now calls the same function.
  - A table of KV cache per token for seven models (GPT-2 XL, Phi-4, GLM-4.5, DeepSeek-V3, Qwen3.8-27B, Qwen3.5-397B-A17B, Nemotron 3 Nano 30B-A3B), each row read from its `config.json` at a pinned Hugging Face revision that its last column links (`KV_PEER_CONFIGS` and `QWEN_CONFIG` in `src/lib/model-facts.ts`) and normalised to 2 bytes per cached number. Every row agrees with Sebastian Raschka's LLM Architecture Gallery at `660cc18` (Apache-2.0), cited in both locales. `tests/kv-content.test.mjs` holds every cell in both locales, the row arithmetic, the revision links and the citations.
- **Zero-JS figure motion contract & real-engine verification:**
  - Time-based replay inside stepped figures (`<= 1.5 s`, no loop, clicking the active step replays nothing), scroll-linked entrances on single panels (`@supports (animation-timeline: view())` with named `--fig-rows` timeline for grids), instant end state under `prefers-reduced-motion: reduce`, pure-CSS print expansion (`@media print` revealing all panels and plot `<details>` data tables with zero JavaScript), and forced-colors distinctions.
  - Extended `scripts/render-check.mjs` and its `--self-test` across all four figure kinds (`flow`, `stack`, `grid`, `plot`) plus active-step re-click, reduced motion, print panels and plot tables, and forced colors in Chromium, WebKit, and Firefox.

### Changed

- **First-year university student reader contract across all 35 tracks (238 lessons per locale = 476 MDX files):**
  - Updated `docs/WRITING.md`, `PRODUCT.md`, and every lesson across tracks 0–34 so new terms (including computing terms) are glossed or linked at first use, code blocks are preceded by plain-words introductions, and process/structure passages are carried by figures rather than repeated in prose. All 35 tracks underwent independent fresh-context cross-model fact checks.
- **CSS delivery & figure styling:**
  - Extracted `Figure.astro` and `FigureBody.astro` BEM styles into `src/styles/figure.css` (same pattern as `prose.css` and `lab.css`), eliminating duplicated Astro scope classes and bringing worst-route render-blocking CSS to **70.0 KB** (under the 72 KB budget; CSP remains 559 chars <= 1,900 with pinned `2` inline script + `1` inline style hashes). The 7.6 lab's layout rules in `lab.css` then took the worst route to **70.4 KB**.
- **Lab select labels fit a 320 px screen:** a closed `<select>` cuts a label wider than its box, silently, with the page still fitting. The 7.6 `kv-whatif` options, the 7.4 sampling presets (in production since 0.18.0) and the 23.2 trajectory presets (since 0.14.0) now say the same thing in fewer words, and `pnpm render:check` fails any visible select option wider than its box in Chromium, WebKit, Firefox and the wide-font pass; its `--self-test` plants a clipped option.
- **Lab input handling:** `readLabControl` (`src/lib/lab-form.ts`) treats a select with no option chosen as invalid; the browser reads it as `''`, which `Number()` turned into 0, so a lab computed on zero heads instead of blanking its results.
  - Stripped duplicate leading step numbers (`1. `, `2. `) in `Figure.astro` stepped tabs so the `01`/`02` counter never doubles up, and raised `.figure` list/caption specificity against `.prose`.
- **Frontend accessibility & UI polish (Wave 5 & 6):**
  - Restored focus deterministically on `<dialog>` search close, hardened `LessonQuiz.astro` and `Lesson.astro` DOM guards, prevented `Pagefind` from indexing stepped labels and non-default panels, and verified desktop (1440 px) and mobile (390 px) layouts in both Desk and Field editions plus two angles of the 3D Explorer.
- **Corpus scale & roadmap:**
  - Site now serves **35 tracks / 238 lessons per locale (476 MDX files, 556 built HTML pages)**; `/roadmap/` links Track 34 lessons in Level 16.
- **Readability metrics (reported, not accepted on; text measurements only — no learners were tested):**

| Corpus slice | EN words | EN words/sentence | EN Flesch–Kincaid grade | pt-BR words | pt-BR words/sentence | pt-BR Flesch–Kincaid grade |
|---|---:|---:|---:|---:|---:|---:|
| Baseline `0.18.0` (`c7148f3`, 230 lessons) | 260,439 | 18.24 | 9.60 | 284,680 | 19.87 | 14.45 |
| `0.19.0` same 230 lessons (excl. Track 34) | 279,351 | 20.61 | 10.61 | 305,650 | 22.48 | 15.65 |
| `0.19.0` full corpus (238 lessons incl. Track 34) | 287,657 | 20.80 | 10.69 | 314,726 | 22.69 | 15.72 |

  *(Inline definitions and plain-words code introductions added ~18.9k English words across the 230 existing lessons and slightly lengthened average sentences because technical terms are glossed in-sentence.)*

## [0.18.0] — 2026-11-21

### Changed

- The anatomy explorer opens with a hands-on example. Follow the same phrase through tokenization, context and next-token probabilities before inspecting the model in 3D.
- Both language editions now open with a next-token prediction experiment. Adjusting temperature changes the probabilities, and the example links to the full sampling lab.
- Learners can enter the course by goal, expand the curriculum map on demand, jump to a lesson section, and open the first lesson of each roadmap level directly.
- Redesigned the course shell, curriculum, roadmap, reading view, labs, assessments, anatomy explorer, search, 404s and sharing cards across both languages. The temperature diagram shows probability changes through branch weight, the section navigator follows the reader, and selecting a model port updates its evidence panel. Motion respects the system preference.
- Search distinguishes an unavailable index from an empty result. Quizzes distinguish skipped questions from wrong answers, and wide inline equations can be scrolled with the keyboard.

### Changed

- **Lesson 5.2** now carries a published pipeline a reader can audit: FineWeb's 15 trillion tokens from 96 Common Crawl snapshots, its documented filtering and deduplication ablations, and the 1.3-trillion-token FineWeb-Edu subset, set against Qwen3.8-27B's undisclosed mixture.
- **Lesson 7.12** gains a second bilingual case study: colibri v2.2.0's `coli setup`, which measures RAM and card bandwidth before recommending a model, and the release's own CUDA/Vulkan table on one RTX PRO 4000, which shows a tenfold prefill change between builds and a backend ranking that reversed.

### Added

- **`pnpm verify:learning`**, a real-engine check of the lesson-completion record. 120 record cases per engine in Chromium and WebKit (eight teach-back states around both floors × quiz true/false/absent × no action or one of four actions), plus the two producers driven through their own controls: the teach-back textarea at each floor, and the quiz Check button with the documented answers and with one wrong. It seeds storage before any script runs and asserts the record against the input state alone — present only while the quiz is right and the teach-back passes 80 characters and 15 words, never withdrawn by a reload. Wired into CI after the browser install.
- The check was proven to fail before it was trusted. Five mutations, each rebuilt and reverted, broke it: `teachBackValid || quizValid` (118 cases), seeding `teachBackValid = false` (18, the returning-learner reload among them), dropping the 15-word floor (20, both producer cases between the floors), forcing every quiz answer correct (2), and removing the quiz's completion event (2, the record left absent after a real correct click).

### Changed

- `scripts/render-check.mjs` now shares its dist server through `scripts/serve-dist.mjs`, so a second real-engine check serves the same bytes including the 404 page.

## [0.17.1] — 2026-11-21

### Changed

- Removed redundant website tests and assertions in the website and Python suites. The pruning ledger in `progress.md` names the checks that still cover each behavior.
- Documented the cognitive complexity rule for adding tests. `tests.json` records the baseline and candidate results.

## [0.17.0] — 2026-11-21

### Added

- **Part 3 — AI Engineering in Production (tracks 26–33, 40 bilingual lessons = 80 MDX files):**
  - Track 26 (`26-llm-apis-and-structured-outputs`): stateless APIs, SSE streaming & cancellation, constrained decoding & JSON Schema, async concurrency/rate limits, prompt hierarchy & prefix caching.
  - Track 27 (`27-retrieval-and-hybrid-search`): PDF layout parsing, chunking arithmetic & parent-child boundaries, dense & Matryoshka embeddings, HNSW vector indexes & quantization memory math, Okapi BM25 & Reciprocal Rank Fusion.
  - Track 28 (`28-production-rag-architectures`): RAG vs long context vs fine-tuning economics, baseline RAG & context assembly, cross-encoder & ColBERT reranking, query transformation & routing, grounding citations, abstention & GraphRAG.
  - Track 29 (`29-llm-and-rag-evaluations`): open-coded error analysis, Recall@k / Precision@k / RR / MRR / NDCG@k + generation faithfulness, LLM-as-a-judge & Cohen’s kappa calibration, benchmark contamination, offline-to-online eval flywheels.
  - Track 30 (`30-rag-security-privacy-and-governance`): pre-filtered tenant ACL isolation, corpus poisoning & indirect injection, PII redaction & zero-data-retention boundaries, tiered guardrails & latency budgets, AI governance mapping (OWASP LLM Top 10, NIST AI 600-1, EU AI Act Regulation 2024/1689 + Digital Omnibus Annex III / Annex I / Article 50).
  - Track 31 (`31-ai-system-design-and-caching`): end-to-end latency & tail budgets, exact / KV-prefix / semantic caching & key partitioning, model routing cascades & gateways, unit economics at scale, production system design case studies.
  - Track 32 (`32-llmops-and-managed-platforms`): coupled versioning & release manifests, OpenTelemetry GenAI observability, shadow/canary rollouts & silent-regression rollbacks, API vs managed cloud vs self-hosted economics, enterprise tenancy, residency & portability.
  - Track 33 (`33-multimodal-voice-and-system-defense`): visual document RAG (ColPali), continuous image/video diffusion, Flow Matching & discrete masked/block text diffusion (D3PM, MDLM), neural audio codecs / Whisper STT / streaming TTS, realtime voice agents & barge-in under 500 ms, S-LoRA multi-adapter serving & architecture defense.
- **Three interactive labs** (server-rendered defaults, locale-aware decimal parsing, zero third-party requests, bringing the site to 11 labs):
  - `token-sampling` (lesson 7.4, `src/lib/sampling-math.ts`): interactive next-token Temperature, Top-K, Top-P (nucleus), and Min-P probability visualizer with entropy and effective-choices (`2^H`) readouts across factual, code, and creative logit presets.
  - `rag-eval` (lesson 29.2, `src/lib/engineering-math.ts`): interactive Recall@k, Precision@k, single-query Reciprocal Rank (RR), and NDCG@k calculator.
  - `ai-system-budget` (lesson 31.1, `src/lib/engineering-math.ts`): interactive latency budget (post-TTFT decode for `outputTokens - 1`), semantic-cache false-hit risk per 10k requests, and PAYG vs provisioned monthly economics.
- **Home 5-stage LLM forward-pass pipeline:** zero-JS interactive walkthrough (`Tokenization → Embeddings → Attention & FFN → Sampling → Generation & tools`) on `/` and `/pt-br/` linking directly to lessons 1.2, 1.5, 4.2, 7.4, 15.1, and `/explore/`.
- **Twelve zero-JS bilingual figures** across tracks 26–33 (`src/lib/figures/26..33.ts`) derived directly from `src/lib/engineering-math.ts`.
- **Bilingual `/roadmap/` and `/pt-br/roadmap/`:** 16 progressive levels covering all 34 tracks, a 6-stage 100-day accelerated path, a portfolio proof rubric, 5 project blueprints, and 4 production defense drills, with CSS-only tab switching, native `<details>` animations (`interpolate-size: allow-keywords` + `transition-behavior: allow-discrete`), build-time lesson ID verification, and device-local completion progress.

### Changed

- **Three-part Star Atlas:** extended `PARTS` to `['models', 'agents', 'engineering']`, stacking the three bands (`1000 × 1800`) in both the 2D SVG atlas and 3D WebGL dome across **34 tracks and 230 lessons per locale (460 MDX files)**.
- **Documentation & tooling:** `CLAUDE.md` imports `AGENTS.md`; `.claude/settings.json` adds edit/deploy guards and a Stop verification hook.

### Fixed

- **3D Signal Observatory & Explorer:** neutral graphite enamel and neutral lighting in `transformer.ts` and `stage.ts`, clean WebGL context release in `webgl.ts`, non-overlapping floating callout placement (`callout-placement.ts`), and still-pointer tap detection (`tap-gesture.ts`).
- **Search, Quiz, TeachBack & Syllabus UX:** Search flushes pending debounce and awaits the active query before focusing the first result on Enter, decodes HTML entities safely, and separates `transition-behavior: allow-discrete` from `transition` shorthand; Syllabus uses `100dvw` and `scrollbar-gutter: stable`; LessonQuiz preserves completion on empty re-checks; TeachBack deduplicates live-region announcements; FigureBody adds `reversed` on `'up'` stacks and `position: relative` on `.fig-scroll` so `.visually-hidden` labels in masked grid cells cannot widen 320px viewports.
- **Responsive typography & masthead:** narrow-screen masthead nav wraps cleanly at 320px under wide fallback fonts; Home hero removes decorative `01/02/03` tab badges, fixes ambient motion pause on `.mechanics__pulse`, and restores spacing around systems-reference links; TensorFold benchmark claims in lessons 11.4 and 11.5 carry explicit provenance notes.

## [0.16.0] — 2026-11-06

### Added

- **Mixture of experts, five lessons per locale across tracks 4, 5 and 7.**
  `4.18` builds the stored-versus-active budget on Qwen3.8-27B's published
  shape — 64 experts of 2,176 at top-8 store 2,139,095,040 parameters per layer
  and run 267,386,880, so the model would hold 146.8B at the same 27B active —
  and compares softmax, sigmoid and sqrt(softplus) on one token's logits
  (0.711/0.289, 0.506/0.494, 0.530/0.470). `5.14` works the auxiliary-loss trap:
  with flat probabilities the loss reads 1 for a load of `[32,32,0,0,0,0,0,0]`,
  whose MaxVio is 3. `5.15` covers upcycling, Muon against AdamW for a rarely
  routed expert, multi-token prediction and the three quiet failures. `5.16`
  prices the all-to-all at 80 KiB per token per layer and 10 GiB per
  2,048-token forward. `7.14` serves the result: 293.6 GB in bf16, 88.3 GB with
  the routed experts at 4 bits, while a decoded token's reads fall only from
  54 GB to 28.4 GB.
- **`moe-balance` lab:** the loss-free balancing loop on a frozen router, in
  both locales. It server-renders its defaults, shows token counts rather than a
  loss, and reproduces the lesson's overshoot (MaxVio 4.125 → 0.125 at step 39,
  0.5 at step 40).
- **`src/lib/moe-math.ts`:** one implementation of mixture weights, MaxVio, the
  Switch auxiliary loss, the sign update, the parameter budget and dispatch
  bytes. 21 arithmetic tests pin it, and `tests/moe-content.test.mjs` fails if a
  lesson stops quoting the values it computes.
- **Figures:** stored versus active parameters, the router's weights under three
  gates, MaxVio over update steps, upcycling slices, dispatch bytes from one copy
  to ten gigabytes, and serving memory against per-token reads.
- **`MOE` derived facts** in `model-facts.ts`, with the arithmetic in each note.

### Changed

- Corpus: **190 lessons per locale** across the same 26 tracks (380 MDX files).
  The acceptance test, `README.md`, `AGENTS.md` and `PRODUCT.md` carry the new
  counts; no existing lesson id, order or URL changed.

### Notes

- Source: *The Ultimate MoE Training Handbook* (Hugging Face Space, revision
  `ef70726`, read 2026-11-06). The Space declares no licence, so nothing is
  reproduced: facts and measurements are cited, prose and figures are the
  course's own. Flags quoted in the lessons were checked against Megatron-LM at
  `d6316eb45`, the commit the handbook pins.
- The 146.8B model is a **counterfactual** on Qwen3.8-27B's published config,
  not a model that exists; the lessons say so where the numbers appear.

## [0.15.0] — 2026-11-02

### Added

- **Home inference mechanics observatory plate (`Home.astro`):** a three-stage,
  zero-JavaScript interactive plate (parallel speculative decoding with DFlash2,
  retained prefix caching with deterministic context compaction, and paired
  two-node Thunderbolt 5 serving with admission and loop guards) in English and
  Brazilian Portuguese. Step switching uses native radio inputs and sibling
  selectors; SVG plates draw geometry and motion pulses only while HTML holds
  every string so pt-BR wraps cleanly at 320px.
- **TensorFold (`ashhart/TensorFold`, pinned at `v1.2.1`) across Tracks 7, 11,
  and 12:** Lesson 7.5 covers external block-diffusion drafting
  (`z-lab/Qwen3.8-27B-DFlash2`) and 128-stream Metal shared-lane verification
  against `--no-drafts`; Lesson 11.4 adds `tensorfold serve` alongside
  `mlx_lm.server` and `mlx-serve` (loopback default `127.0.0.1:8080`,
  `cached_tokens`, `--compact-at`, `--thinking-budget`, `--loop-guard`); Lesson
  11.5 adds paired two-Mac Thunderbolt 5 and MCDMA serving (`--speed-up` /
  `--exlr8`) verified stream-for-stream against solo runs; Lesson 12.5 adds
  native CUDA 13 (`libcuda.so.1`, driver R580+ startup check) serving on DGX
  Spark GB10. `tests/content-pins.test.mjs` enforces a single pinned
  `ashhart/TensorFold` revision per track.

### Fixed

- Scroll-driven `.arrive` rows in `src/styles/global.css` start at 0.85 opacity
  without blur and complete within `entry 0% cover 18%`, eliminating the
  half-faded (`~0.54` opacity) resting state at the bottom of the viewport.
- Narrow-screen lesson step strip (`.steps ol` in `Lesson.astro`) and explorer
  port strip (`.index__list` in `Explorer.astro`) add trailing scroll padding
  and tighter column sizing so labels at 390px and 320px do not clip against the
  edge fade mask.
- Resolved all `impeccable detect` design-system drift warnings across
  `Home.astro`, `SkyChart.astro`, `Lesson.astro`, `global.css`, and `DESIGN.md`.

### Security

- **astro 7.2.8 → 7.3.8, `@astrojs/mdx` 7.0.5 → 7.0.8, `katex` 0.18.10, and
  overrides for `http-cache-semantics` (`^4.3.0`), `undici` (`^7.30.1`), and
  `zod` (`^4.6.6`):** clears all high-severity build-time advisories so
  `pnpm audit --audit-level=high` exits 0 without `auditConfig.ignoreGhsas`.
- `/.well-known/security.txt` is served with
  `Content-Type: text/plain; charset=utf-8` (RFC 9116), asserted in
  `tests/rendered-html.test.mjs`, and `.gitignore` covers `.cloudflare/` and
  `.dev.vars*`.

## [0.14.0] — 2026-10-18

The course gains a second part: twelve tracks on building agent systems, with
a runnable project built across all of them. The existing lessons were
repaired where an independent review found them wrong, and their quizzes no
longer give the answer away by its length.

### Added

- **Tracks 14–25, *Building agent systems*, 60 lessons in English and
  Portuguese:** agent architecture and durable state, tool contracts and MCP,
  security and trust boundaries, sandboxed execution, computer use and GUI
  automation, memory and context, human approval and durable pauses, bounded
  self-correction, multi-agent systems and A2A, trajectory evaluation and CI,
  resilience and graceful degradation, and a capstone. Plan and frozen
  decisions: `docs/plans/agent-engineering/`, `docs/specs/agent-engineering/`.
- **`examples/agent-engineering/`**, a uv-managed Python project: one
  fictional purchasing assistant on synthetic data, a package per track, and
  core, framework (LangGraph 1.2.12, Temporal 1.34.0), browser (Playwright
  1.63.0) and Postgres suites. CI's new `examples` job runs all four. No suite
  needs an API key, a model or a paid service. The Firecracker microVM
  exercise and live Slack, Teams and E2B calls are labelled as not run by CI.
- `pnpm content:excerpts`: a lesson code block headed
  `# file: examples/agent-engineering/…` must match that file verbatim, so
  quoted code cannot drift from the code the tests run.
- Four calculator labs: context budget (19.3), repair-loop budget (21.4),
  trajectory checker (23.2) and cost per successful task (25.2), each
  server-rendering the lesson's worked example.
- `content:parity` also fails a track with no lessons, and the privacy gate
  allows fixture addresses only at the reserved `.invalid` TLD.
- `SECURITY.md` and `/.well-known/security.txt` (RFC 9116) publish how to
  report a vulnerability; a test fails before the file's `Expires` date lapses.

### Changed

- The course has two parts. The star chart lays each part out as its own
  band in one plate, so 26 tracks fit without a second WebGL context; the
  home catalog and the tracks index group tracks under their part, and the
  home hero keeps its copy in view beside the taller chart.
- Each band of the chart names its part in its top-left corner, linking to
  that part in the tracks index.
- Labs mark the field that is wrong (fractions in whole-number inputs, a
  window below its reserve, more successes than runs) and open with a
  visible lead; the trajectory checker explains a voided approval and lists
  its policy above the input.
- Light-theme code blocks use `github-light-high-contrast`, so every token
  passes 4.5:1 on white; a test measures them.
- Track page titles name the course only when the title still fits a search
  result line, as lesson titles already did.
- `content:parity` fails a locale where the correct quiz option is uniquely
  the longest in more than 20% of items or uniquely the shortest in more than
  35%, or any track over half in either direction, and requires a track of
  ten or more items to put the correct option at a unique length extreme at
  least a tenth of the time, so striking both extremes is no strategy either.
  Before this release the correct option was
  uniquely the longest in 314 of 352 English items (89%).
- **Every quiz in tracks 0–13 was repaired** under the assessment-repair
  procedure (`docs/WRITING.md`), which now also allows tightening a correct
  option that carried its own explanation. Logs per lane are in
  `docs/specs/agent-engineering/repairs/`.

### Fixed

Remaining findings of the 2026-10-18 lesson review, each with its source or
counterexample in the repair logs. Among them:

- 0.13.1's AdamW fix wrote 540 GB, the double count it was meant to remove;
  the illustrative recipe is 16 bytes per parameter, 432 GB, now owned by 5.7.
- Four pending source checks were wrong in the lessons: DeltaNet sequence
  parallelism needs a rank-to-rank state handoff (5.8); a group with equal
  rewards still gets a KL gradient unless β = 0 (6.8); FlashAttention's
  memory traffic stays quadratic in sequence length although its extra
  memory is linear (7.7); Gated DeltaNet forms a masked chunk-local
  query–key matrix during training (4.15, 4.16).
- TensorRT-LLM's engine backend was removed in July 2026 from v1.3.0rc21, not
  August, and the stable 1.2 releases still include it (7.11, 8.6, 9.4).
- 4.6's "no learned position table" now applies to the text decoder only: the
  checkpoint has `model.visual.pos_embed.weight`.
- 11.4's streaming-timing code no longer raises on single-chunk, multi-token
  or usage-less responses.
- The KV-budget and cost-per-token labs say what their 4-bit and throughput
  inputs do not establish.
- Independent fact reviews of the new tracks, on a different model from the
  writers, found and fixed: a red-team corpus that could not see the policy
  gate's allowlist removed (a ninth attack now does), a Slack adapter that
  crashed on a 5,000-digit timestamp instead of answering 401, and a
  calibration table that described a judge no test built. Every finding is in
  `docs/specs/agent-engineering/fact-review/`.
- The teach-back box lets long identifiers wrap, which widened a 320px page.
- A handoff note published in 0.13.0 with a machine-local path was removed;
  the privacy gate allows only the reserved `.invalid` TLD for fixture
  addresses.

## [0.13.1] — 2026-10-18

Second pass of wave-0 factual repairs to existing lessons, both locales.

## [0.13.0] — 2026-10-18

Agent-engineering curriculum plan (tracks 14-25) documented under `docs/plans/agent-engineering/`. Wave 0 factual repairs applied to existing lessons (F01, F02, F04, F11, F13, F20, F21, F28, F30, F40 and others) in both locales. Assessment-repair procedure added to `docs/WRITING.md`. Pilot lessons and new tracks deferred pending the sky-layout redesign for more than 14 tracks.

## [0.12.0] — 2026-10-14

Every lesson, in both languages, was reviewed for a reader who can program
but has never studied machine learning, and rewritten where that reader
would get lost. What a lesson claims did not change; how it explains did.

### Changed

- **All 125 lessons in English and Portuguese were revised** against a new
  standard, [`docs/WRITING.md`](docs/WRITING.md): define each new term where
  it first appears, show a small worked case before the general formula, one
  claim per sentence, and headings that name the question each part answers.
  Every lesson has a recorded verdict and the obstacle it removed
  (`docs/specs/feynman-rewrite/ledger/`): 69 clarified, 56 restructured.
- Lessons now have headings (125 of 125, up from 16), which also fill the
  "In this lesson" step list, and the first mention of another lesson links
  to it (1,252 links, up from none).
- English sentences average 18.1 words (from 20.0) and the longest paragraph
  in a lesson averages 115 words (from 147); pt-BR 19.7 (from 22.1) and 128
  (from 163). Lessons grew by about a fifth, mostly definitions and worked
  examples. These are measurements of the text, not of learning: no reader
  was tested.
- Teach-back model answers, the explanation a learner compares their own
  with, average 16.6 words per sentence in English (from 26.2) and 18.6 in
  Portuguese, with every number and condition kept.
- Track summaries and the explorer's component summaries say what each part
  does in plain words.
- Portuguese prose calls a lesson an *aula*, as the interface always did,
  instead of *lição*.

### Fixed

Each track had an adversarial fact pass on a second model that compared
every changed lesson with the previous release. Besides overstatements the
rewrite introduced and the pass caught, it found errors that were already
published; all are listed with their sources in
`docs/specs/feynman-rewrite/fact-fixes.md`. Among them:

- Qwen3.8-27B's model card dates the Qwen3.8 family announcement (August
  2026), not the 27B checkpoint's release; five lessons said otherwise.
- 5.11's batch-doubling story contradicted its own numbers (doubling halfway
  gives p = 0.75, not 0.5), and the run does reach the first half of the
  cosine decay.
- 5.7 divided the whole model into 16 units of 1.7 billion parameters;
  9.7 divided a 16 GB artifact where the course's is 17.1 GB (5.7×, not
  5.3×).
- Causal attention includes the token itself (4.1, 5.1); beam search returns
  the best candidate it found, not the global optimum (3.4); the card says
  only that the model was trained with multi-token prediction (7.5).
- Thirteen quiz items had a question, answer or distractor that was wrong or not
  uniquely right (2.4, 2.9, 3.3, 5.7, 5.9, 5.10, 6.8, 6.10, 7.13, 8.1, 8.4,
  8.10, 9.5); no answer position moved.
- 9.10 no longer calls itself the end of the course; tracks 10–13 follow it.
- 5.9 cited a PyTorch blog URL that returns 404; it now cites the live one.
- Lesson lists sized their column from their widest item, so a long formula
  inside a list item pushed the page sideways on a 320px screen (4.2's new
  worked example by 92px; 7.7 by 1px in Firefox). Prose lists now use
  `minmax(0, 1fr)`, the single-column rule AGENTS.md already states.
- Two high-severity advisories published after 0.11.1, both build-time
  only: sharp 0.35.5 and source-map-js 1.2.2. Every social card rebuilds
  byte-identical.

### Added

- `docs/WRITING.md`: how lessons are written and reviewed, referenced from
  AGENTS.md, README and CONTRIBUTING.
- `content:parity` fails pt-BR prose that says *lição* (Sutton's essay keeps
  its name, *a lição amarga*), treats "aula 1.5" as a lesson reference rather
  than a decimal, and now also checks quiz questions, which a YAML list item
  had kept out of both the vocabulary and the decimal checks.

## [0.11.1] — 2026-10-05

### Fixed

- Link previews show the current social card. X, WhatsApp, LinkedIn and Slack
  keep a preview image by its URL, and 0.11.0 redrew every card without moving
  one, so a link shared on X still showed the previous card. Each page's `og:image`
  now ends in `?v=` and the first eight hex digits of its PNG's SHA-256, so the
  address changes whenever the picture does. A post already published keeps the
  card it was published with. The new address reaches a platform when it next
  reads the page; until then it shows the preview it stored, as X did for the
  home page on the day of the release.

## [0.11.0] — 2026-10-05

The dark theme is rebuilt on a neutral ground. The light theme is unchanged,
except that its dark surfaces (footer, explorer stage, analogy, closing plate)
follow the same neutral night.

### Changed

- **The night has no hue.** Dark grounds, inks, rules and field borders were
  navy (OKLCH chroma 0.03 to 0.07); they are now neutral greys at chroma 0,
  designed in OKLCH and published as hex. The page ground is `#121212`
  (lightness 0.18), raised surfaces `#1c1c1c`, the night plate `#0a0a0a`, and
  body text `#e8e8e8` at 15.29:1. Neither end reaches black or white. Chart
  blue, the reticle, the tier pigments and the verdicts keep their colours and
  are now the only hue on a dark surface. `DESIGN.md` records the ramp and the
  new rule.
- The selected-answer and current-lesson ground (`accent-soft`) drops from a
  saturated navy to `#20283d`.
- Social cards and the favicon use the same neutral night plate. Every card
  image changes.
- Code blocks use `github-dark-default` in the dark theme, set on the raised
  plate.

### Fixed

- **Code blocks were white in the dark theme.** The highlighter wrote the
  light theme as inline colours and the dark theme as custom properties no
  stylesheet read. Both themes are now custom properties, and `prose.css`
  picks one with `light-dark()`, so a block follows the theme toggle and the
  system setting.
- Three hairlines and the syllabus backdrop were hard-coded blue tints outside
  the tokens; they now use `rule`, `rule-strong` and `night`.
- The 3D instrument kept a second copy of the dark palette; it now uses the
  one fallback palette.

### Added

- `<meta name="color-scheme" content="light dark">` on every page, so the
  browser paints the right canvas and controls before the stylesheet arrives.
- `pnpm a11y:contrast` also fails a dark ground or ink above chroma 0.01, a
  lightness step smaller than 0.03 between sunken, plate and raised surfaces,
  and a ground or ink that reaches black or white. It reported 19 failures on
  the 0.10.0 palette.
- Tests: every copy of a dark colour (3D fallback palette, port markers,
  social cards, favicon) equals its token; no code block carries an inline
  colour; every dark code-token colour holds 4.5:1 on the raised plate.

### Known

- The light code theme's `#e36209` is 3.49:1 on white, below 4.5:1. It
  predates this release and is not changed here.

## [0.10.0] — 2026-10-04

Three hands-on tracks about running models on the machines people actually
buy: a Mac Studio Ultra with MLX, an NVIDIA DGX machine with CUDA, and
llama.cpp on either. The course now has 125 lessons per language across 14
tracks.

### Added

- **Track 11, Mac Studio Ultra & MLX** (pt-BR “Mac Studio Ultra e MLX”), five
  lessons: what the M5 Ultra's 1.2 TB/s and 96–512 GB buy (11.1 owns the
  bandwidth quotients, about 70 tok/s on the pinned 17.1 GB artifact as a
  planning heuristic); MLX evaluation, `mx.compile`, streams, custom Metal
  kernels and memory limits; mlx-lm conversion, quantization recipes, LoRA and
  prompt caching; serving with `mlx_lm.server` and ddalcu/mlx-serve (which binds
  all interfaces by default); and clustering Macs with `mx.distributed` over
  Thunderbolt 5.
- **Track 12, DGX & CUDA** (“DGX e CUDA”), five lessons: the DGX Spark
  (128 GB at 273 GB/s, strong at prefill, bandwidth-bound at decode); the DGX
  Station's 252 GB of HBM3e beside 496 GB of LPDDR5X, and why “coherent” is
  not “uniform”; the CUDA programming model; a tiled and a WMMA Tensor Core
  kernel read against the roofline; and the driver, toolkit and library stack
  that gets vLLM, TensorRT-LLM and llama.cpp running on an aarch64 Blackwell
  box.
- **Track 13, llama.cpp in Depth** (“llama.cpp a fundo”), five lessons: ggml
  graphs, backends and MoE expert offload; making a GGUF with an importance
  matrix and judging it with KL divergence; `llama-server` slots, cache types,
  prompt reuse, keys and metrics; honest `llama-bench` comparisons; and
  speculative decoding and RPC.
- The software these tracks teach is pinned: MLX 0.32.3, mlx-lm 0.32.0,
  mlx-serve v26.10.1 and llama.cpp b11380. The MLX and llama.cpp commands in
  the lessons were run on those versions on Apple silicon, except the steps
  that need several machines or a system setting (clustering, RDMA, the GPU
  wired-memory sysctl), which the lessons mark as not run. The CUDA listings
  need an NVIDIA GPU and say they were not run. Each track was fact-checked against its
  primary sources by a separate reviewer before release, and every finding was
  fixed. A new test fails a track that cites two revisions of one upstream
  repository.
- Lessons 7.5, 7.13, 8.7, 8.9, 9.4 and 9.6 now unlock the new lessons that
  build on them.

### Fixed

- Lesson 9.6 called 800 GB/s the figure for Apple's “Ultra-class” parts. It is
  the M3 Ultra's (Apple, March 2025); the lesson now says so, cites it, and
  points to 11.1 for the M5 Ultra. Its 192 GB example is now the M3 Ultra's
  256 GB.
- With fourteen constellations, the first and last names on the home and
  tracks charts ran up to 9px past the plate at 580–720px, and two pt-BR names
  overlapped at 580–640px (already at 600px in 0.9.1). The plate now keeps a
  wider side margin, so edge names stay 100 chart units inside it, and names
  show from a 38rem chart (numbers only below it). On a 320px phone the
  number-only labels keep apart, so every track number stays a separate tap
  target.
- Quiz options that quote long identifiers, such as
  `max_recommended_working_set_size`, now wrap instead of widening a 320px
  page; `render:check` caught three lessons overflowing by 37–137px.

## [0.9.1] — 2026-10-03

A search pass from a live audit. Google already indexes the site (home, tracks, explorer and lessons in both languages); the crawl of all 248 sitemap URLs found every page returning 200 with one H1, a self-referencing canonical, reciprocal language alternates, a unique description, no `noindex` and no orphan. These are the gaps it did find.

### Fixed

- Search snippets showed TeX source. KaTeX attaches each formula's source as an invisible MathML `<annotation>`, and Google indexed it: lesson 4.3's result read "d k \sqrt{d_k}". 0.9.0 served 2,086 of them across 182 pages; the build now drops them from lesson Markdown and from teach-back model answers, and `tests/seo.test.mjs` fails any page that carries one. Formulas render as before. Pagefind's exclusion for annotations went with them.
- 54 descriptions (25 lesson summaries and 2 track summaries in each language) ended in the same "X — and Y" twist. They are now plain sentences with the same facts, and the 50 changed lessons are dated 2026-10-04. `tests/seo.test.mjs` fails a description with " — and " or " — e ".
- Lesson 0.1 closed its paragraph on understanding with a sentence that taught nothing ("Holding both halves at once is a better foundation than mysticism or dismissal."); it is gone in both languages, found by the independent release check.
- Links in running text had no underline, so they differed from their sentence by colour alone (WCAG 1.4.1). Tailwind's preflight removes text decoration, and the site's link rule set the underline's colour without restoring it. Source citations, lesson cross-references, prerequisite links and the home page's systems reference are underlined again.
- On screens narrower than 58rem the lesson's syllabus button showed only an icon and had no accessible name (WCAG 4.1.2), on all 220 lessons. It is now named "Track lessons" ("Aulas da trilha"), the text it shows on wider screens.
- `http://www.llmdeepdive.com` reached the apex in two redirects (to `https://www`, then to the apex). The zone's redirect now matches the `www` host on either scheme and answers with one 301, path and query preserved.

### Added

- `pnpm render:check` fails, on every route in Chromium, WebKit and Firefox, any visible control without an accessible name and any inline link in running text without an underline. Its self-test plants both defects and requires them to be caught.

## [0.9.0] — 2026-10-03

The whole frontend is redrawn as a printed star atlas, the lessons become a
course player, and a new track teaches how models learn from video.

### Added

- **Track 10, Video & World Models** (pt-BR “Vídeo e modelos de mundo”), four
  lessons in each language: how video models turn frames into tokens (with
  Qwen3-VL's technical report as the reference system), JEPA and predicting
  representations instead of pixels, V-JEPA 2 and 2.1 as world models that
  plan, and VL-JEPA predicting meaning instead of tokens. Six figures and a
  video-token calculator lab whose defaults reproduce the lesson's worked
  clip. Every number was checked against its primary source by a separate
  reviewer before release; none of it is a claim about Qwen3.8-27B. The
  course now has 110 lessons per language across 11 tracks.
- **A syllabus beside every lesson**: the whole track in order, with reading
  time, a star per lesson that fills when you complete it on this device, and
  the current lesson marked. A sticky sidebar on wide screens, a drawer (one
  `popover`, no script) elsewhere.
- **A step list** for the lesson's loop (concept, analogy, lab, teach-back,
  quiz, sources) that marks the section being read and fills as you read; a
  reading gauge across the top of the page.
- **Continue where you left off** on the home page and every track page, and
  a course-wide count of completed lessons in the header. Both are read from
  this browser after the page renders and ship hidden, so every visitor still
  receives the same HTML; the stored record is validated before it becomes a
  link.
- **Reading time** for every lesson and every track, derived from the corpus.
- **The curriculum as a star chart.** Every lesson is a star, every track a
  constellation joined in course order; larger stars are the lessons more
  lessons build on. The home page and the tracks index draw the whole sky;
  each track page draws its constellation; each lesson shows its place in it.
- `docs/adr/0002`: the display face and how CSS and JS are delivered.
- A 23-second launch video, `brag-output/brag.mp4` (poster `brag.jpg`, post text `share-copy.txt`). Every scene after the opening line is the built site itself, driven by script; `brag-output/work/` holds the scripts that rebuild it from `dist/`, and `brag-plan.md` the storyboard, measurements and rebuild steps.

### Changed

- **New visual system** (DESIGN.md): two editions of one atlas, a white plate
  by day and a night plate in dark mode; tier colours follow stellar spectral
  classes (the frontier tier is brown-dwarf magenta); the home chart prints its
  key; state is a drawn mark, never colour alone; a crimson reticle marks
  where you are and is the focus ring.
- **Motion**, all CSS and all off under reduced motion: opening a lesson from
  its track flies the constellation into the lesson's plate and the track
  title into the breadcrumb (cross-document view transitions); the home
  headline unfolds along the display face's width axis; constellations draw
  themselves in course order; a comet runs the course route on the home chart,
  with a pause control.
- **The anatomy explorer is rebuilt** as an armillary instrument: porcelain
  and ink-enamel plates on one axis, attention as arcs that thicken with the
  attention weight, one gold feed-forward core, and a token that steps up the
  block every 12 seconds, pausing at each layer, with copies riding the two
  residual bypasses. The page is redrawn in the new system; every component
  keeps its numbered port and lesson link.
- **The home and tracks charts lift into 3D** where WebGL is available: the
  same chart, read from the page's own SVG, curves onto a slowly turning sky.
  three.js loads only after the page is idle; scrolling is never captured, and
  it stops off screen, when paused and under reduced motion.
- **Lesson figures assemble as they scroll into view**: a flow's stages arrive
  in reading order, a stack's bars grow to their share, a plot's curves draw
  left to right. Complete and still wherever scroll-driven animation is
  unavailable or motion is reduced.
- **The 404 pages are a gap in the chart**: an empty patch of the atlas, a
  reticle that sweeps three times and settles, and the three routes back.
- **Display face: Mona Sans**, self-hosted and preloaded (98 KB, Latin only on
  a given page); body text keeps system fonts. Social cards are redrawn in
  the same face and system.
- **Lesson titles stay exactly the page's `<h1>`**; the lesson position moved
  beside it. Lesson section headings no longer carry “01/05” numbers: the step
  list shows the order.
- **No inline CSS or JS from components**: the CSP header line fell from 1,585
  to 559 characters (2 inline script hashes, 1 style hash: the view-transition
  opt-in, inline because Chromium otherwise aborted most page-to-page
  transitions before the stylesheet arrived). Component styles
  are scoped by class. The worst lesson route ships 67 KB of render-blocking
  CSS against the unchanged 72 KB budget.
- Lab input borders now meet 3:1 contrast against the lab plate (they used a
  2:1 rule).
- The live-release canary reads the version from a `data-site-version` hook.
- Refresh the Cloudflare compatibility date to 2026-10-02 for the verified
  staging and production deployment.

### Fixed

- Update build-tool dependencies to patched undici 7.29.1 and fast-uri 3.1.8.
  The dependency audit previously reported two high-severity advisories in
  undici; these packages are not part of the static site's browser bundle.
- CI verifies the authored pull-request head instead of GitHub's temporary
  merge commit, whose account metadata could fail the full-history privacy
  scan. The scanner and its email allowlist remain unchanged.

### Security

- `pnpm audit` ignores exactly one advisory, GHSA-ch52-4w7c-c8xp
  (http-cache-semantics ≤4.2.0), with the reason in `pnpm-workspace.yaml`: the
  advisory's patched 4.2.1 is not published, and the package reaches this
  build only through Astro's cache for remote images, which the site does not
  use. The audit still fails on any other high-severity finding.

## [0.8.1] — 2026-09-25

### Fixed

- Portuguese lessons called a course track "track" 49 times across 35 lessons ("da track 7", "nesta track") while the interface, breadcrumbs and cards say "trilha". Since 0.8.0 lesson summaries are the descriptions search engines show, so the English word also reached pt-BR search snippets. The prose now says "trilha", and each changed lesson's date moved to 2026-09-25.
- `pnpm content:parity` (part of every build) now fails when pt-BR lesson prose says "track"; code spans such as `--track` are not prose and stay legal.

## [0.8.0] — 2026-09-25

Search and share metadata for every page, generated from the corpus. No new pages: Google's guide to its AI search features says pages made for query variations mainly to manipulate results violate its scaled content abuse policy, so the work went into the 238 pages that already teach something.

### Added

- Every page describes itself in one JSON-LD graph. The home pages carry `WebSite` and `Organization`, which Google reads for the site name; every other page carries a `BreadcrumbList`; every lesson adds an `Article` with its headline, summary, last-updated date, track, language, tier, licence and the sources it cites. The `Article` names no image, because Google asks for images relevant to the article rather than logos or captions, and the social card is both; it stays the page's link-preview image. Only types Google supports for such pages are used: no `Course` (Google's course list is for instructor-led courses with a roster of students), no `FAQPage` (Google retired FAQ results in May 2026) and no quiz markup. The graph adds about 2.3 KB to a page (at most 3.2 KB).
- Every page has its own 1200×630 social card at `/og/<page>.png`, showing its headline, its place in the course (track, lesson, tier) and, for lessons and tracks, the four tiers with its own lit. Cards are drawn at build time from the same data as the page, with fonts bundled into the build (Roboto Condensed, plus Roboto's maths subset for the √ in lesson 4.3), so a rebuild produces the same bytes. A character no bundled font covers fails the build instead of rendering blank. Link previews use the large-image card (`summary_large_image`), and pages allow large image previews in search (`max-image-preview:large`).
- `<lastmod>` for 236 of the 238 sitemap URLs, taken from each lesson's `updated` date. A track page takes its newest lesson; a home page and the track index take the newest lesson in their language; the explorer has no content date and gets none.
- `/llms.txt`, an [llmstxt.org](https://llmstxt.org/)-shaped index of every track and lesson in both languages. Google Search does not read it, so it is served with `X-Robots-Tag: noindex` and never competes with the pages it lists.
- `tests/seo.test.mjs` checks all of this against the build: complete metadata on every page, a built 1200×630 card for every `og:image`, JSON-LD that matches the visible page, sitemap dates equal to lesson dates, and every `llms.txt` link resolving. Planted defects for each check were caught before release.

### Changed

- Titles name their subject. A lesson title gains its track when the whole title still fits 60 characters ("MLX · Building & Serving Stacks — llmdeepdive"; 28 of 212 lessons); longer titles already carry their subject. The home, track index, track and explorer titles now say "LLM" and fit in 60 characters ("How LLMs actually work: free bilingual course — llmdeepdive", "The Transformer · LLM course — llmdeepdive"). The pt-BR home title, description, footer and cards say "gratuito" rather than "livre", because in Brazil a "curso livre" usually means a non-accredited course rather than a free one, and the home description says "trilhas" instead of "tracks".
- The favicon is the header's mark, a cyan ring and crosshair on the abyss ground. The cream "L" tile it replaces predated the redesign. The organisation logo in the structured data is drawn from it at 512px.
- Pages also declare `og:site_name` and `og:locale:alternate`; lessons are `og:type` `article` with `article:modified_time` and `article:section`.

### Fixed

- Lesson dates were stale. v0.6.2 and v0.6.3 revised summaries, quiz answers and model answers in 211 lessons on 2026-09-13 but moved only 12 of their `updated` dates, and v0.6.4 corrected two pt-BR citations on 2026-09-15 without moving theirs, so 199 lessons still showed an August date. Each lesson is now dated by its last content change in the Git history (201 dates moved), and `tests/content-dates.test.mjs` fails when a commit changes a lesson without advancing its date. The date is what the sitemap, `dateModified` and `article:modified_time` now publish, so it has to be true.
- The 404 pages declared a canonical URL and language alternates pointing at `/404` addresses that do not exist. They are now `noindex` and declare neither, and carry no card or structured data.

### Security

- `fflate`, reached only through `satori` at build time, is overridden to 0.7.5 for GHSA-px8p-9vwx-vf98, so `pnpm audit` stays clean at every level.
- JSON-LD blocks are data, which browsers never run and CSP does not govern. The header generator, the CSP test and the JavaScript budget now skip them; hashing them would have added one CSP hash per page and pushed the policy line past Cloudflare's limit in a single build. The line stays at 1,585 characters with seven script hashes.

## [0.7.0] — 2026-09-23

A design review of every surface (two independent assessments, detector and three-engine browser evidence) and the fixes it called for.

### Fixed

- Search results were unreadable: every title ran into its excerpt as one paragraph, and the dialog sat pinned to the left edge. Results are built by script, so they carry no Astro scope attribute and none of their styles ever applied; Tailwind's preflight had also removed the dialog's centring. Both are restated, and the rule is in `AGENTS.md`.
- Search excerpts no longer start with "Skip to content" or carry quiz answers, dates, prerequisites or raw TeX. Pagefind now indexes `<main>` only, without lesson chrome, answers or TeX source, and a result is shown only when a highlighted word begins like a query term: Pagefind's fallback to shorter query prefixes had made nonsense queries return lessons through one-letter formula symbols.
- Portuguese track pages labelled every track in English ("FOUNDATIONS · 8 aulas"). Tier names now come from one shared table, and the pt-BR home and lesson copy says "trilhas" and "explicação" instead of "tracks" and "teach-back".
- Lessons and tracks were numbered three different ways (slug `1.3-bpe-step-by-step` in the rail, "02" on the home map, "02.03" on track pages). Every surface now shows the position from the id: track 1, lesson 1.3.
- The home page's primary action sat on the bottom edge of a 1440×900 screen; the hero now sizes by viewport height too.
- WCAG fixes: field borders and the teach-back focus ring reach 3:1 (they measured about 2.1:1 and 1.6:1); header links, summaries and track rows are 44px tall and the theme switch 42px, all well above WCAG's 24px minimum; the search close control is 44px and its name includes its visible "Esc"; the lesson status no longer re-announces itself on load; a focused element is never hidden under sticky chrome.

### Changed

- The quiz tells you which answers are wrong ("Not yet — reread and try again") in words and colour, and each explanation stays hidden until its question is answered right, then opens by itself, so a lesson is completed by answering rather than by reading ahead. A quiz you passed before keeps its explanations. Without JavaScript the explanations stay readable, since nothing can be checked there.
- Track pages mark the lessons you finished and count them per track. The lesson page records completion in this browser only; the HTML every visitor receives is unchanged.
- The home hero's cutaway is now the curriculum itself: four strata, one per tier, each linking to its first track with its track range and lesson count, instead of four decorative labels and five markers that matched nothing.
- On phones the header scrolls away, so a lesson's section strip is the only sticky chrome (the two together took 22% of an 844px screen); the strip keeps the current section in view, and the language switch moved into the nav row instead of disappearing.
- The lesson rail marks the section being read (a small observer in the lesson script), and its rule fills as you read where scroll-driven animation is supported. Pages cross-fade under a fixed header in browsers with cross-document view transitions. The gauge and the cross-fade are CSS only and off under reduced motion.
- The teach-back shows progress toward its 80-character, 15-word rule.
- The search button shows `/` as its shortcut, which works on every keyboard; ⌘K and Ctrl+K still open search. The home hero drops its row of headline numbers, which the strata now carry. The explorer's annotation callout uses the design system's callout shadow.
- Icons are one authored inline-SVG set instead of Unicode glyphs; eyebrow labels above headings are gone, with lesson part numbers (`01/05`) inside their headings; callouts use a tinted outline instead of a side stripe; the 404 page and track headers follow the design system; lesson titles are capped at the documented headline size.
- `pnpm a11y:contrast` also gates non-text contrast (field borders and the focus ring at 3:1 on every surface).
- One more inline script hash (the track-page progress reader): seven in total, and the CSP line is at 1,585 of the 1,900-character budget.

## [0.6.8] — 2026-09-23

### Fixed

- The build is reproducible again. Pagefind wrote the two search languages in a different order from one build to the next, so rebuilding the released commit made `pnpm verify:live` report `pagefind/pagefind-entry.json` as not matching production. `finalize-dist.mjs` now sorts them; three consecutive builds are byte-identical, and a test fails if the order is unsorted.

### Added

- `pnpm verify:live` requests the home page with browser headers and requires it byte-identical to `dist/`, naming the Web Analytics beacon if the zone injected it. Cloudflare injects scripts only into browser-like requests, so the existing byte check could not see them; the self-test covers the new check. Web Analytics stays disabled for this site: the course promises no tracking, and allowing a third-party script origin would give up that promise.

## [0.6.7] — 2026-09-23

### Fixed

- Following "View lesson" while the 3D explorer is still loading no longer logs "3D stage failed to start". WebKit and Firefox cancel the explorer's code the moment navigation starts, and that was reported as a failure; the Navigation API's `navigate` event (Chrome 102, Firefox 147, Safari 26.2) now marks the page as leaving first. A failure that really happens is still reported and restores the poster. No `beforeunload` listener is used, so the page stays in Firefox's back/forward cache and iOS Safari is covered too.
- A page restored from the back/forward cache after being left mid-load reloads itself, as it would had the browser not cached it, so the 3D view loads again; before, it stayed a poster, because Chromium never retries a module import that failed once in the same page. The restore is replayed in Chromium and Firefox with a synthetic persisted `pageshow`, because Playwright's engines reload on back instead of restoring from the cache; a real cache restore has not been observed. Playwright's WebKit keeps a failed module even across a plain reload, so there the explorer may still stay a poster until the next visit.

### Added

- `pnpm render:check` covers the explorer lifecycle in every engine with WebGL: leaving while the 3D view is still loading (with the next page held back two seconds) must stay silent, coming back must load the 3D view, a replayed back/forward-cache restore must restart it (in Chromium and Firefox; Playwright's WebKit cannot load a failed module again even after a reload, so the check reports that case as not covered rather than passed), and a broken 3D chunk must be reported with the poster restored. On the 0.6.6 build it fails the leave case in WebKit and Firefox and the restore case in all three engines.
- `pnpm verify:live --target staging|production` proves a deployment: every built file byte-identical on the target, the generated CSP, Brotli, localized 404 pages, the `www` redirect on production, and a real explorer → lesson click in Chromium, WebKit and Firefox (a 200 response with the lesson's own article, so a 404 page cannot pass) at the current version with no page error, CSP violation or explorer error. `--self-test` gives each check a wrong expectation or an injected violation and requires every one to be caught.

### Changed

- `bench` and `verify:live` share one target list (`scripts/targets.mjs`).

## [0.6.6] — 2026-09-23

### Security

- `devalue` (reached through `astro`) moves from 5.9.0 to 5.9.4 for GHSA-9rgm-9g3h-6x36, a denial of service on malformed input. It runs only at build time here, but `pnpm audit` now reports no vulnerability at any level.

### Changed

- `AGENTS.md` keeps its rules and drops the release history already recorded here and in `MEMORY.md`, plus a `pnpm --filter` command this single-package repo cannot use; `CLAUDE.md` points to its package-management section instead of copying it. The stated CSP headroom is corrected to roughly six scripts or three styles, which is what the 1,900-character budget leaves.

## [0.6.5] — 2026-09-15

### Added

- Teach-back answers can be cleared with "Clear my answer". The prose exists only in this browser, so this is the only place a learner on a shared profile can remove it; a failure to clear is reported rather than hidden.
- `pnpm render:check` loads every route in Chromium, WebKit and Firefox and fails on horizontal overflow at 320px, duplicate ids, uncaught page errors, scroll regions whose semantics disagree with their overflow, and inline formulas that leave the text baseline. Chromium repeats the sweep with a wide system font, because the site's layout depends on the fonts a visitor has installed. Its `--self-test` injects each defect and must fail. CI runs both.

### Fixed

- Inline formulas sit exactly on the text baseline in Firefox too. The first render-check run found 0.6.4's `inline-flex` formulas 1.3px low there; engines with `baseline-source` now use `inline-block` with `baseline-source: first`, and WebKit keeps `inline-flex`.

- Pages no longer scroll sideways on phones whose system fonts are wider than condensed Avenir. CI's Linux fonts pushed the pt-BR "Trilhas de aprendizagem" title 40px past a 320px screen; a wide-font sweep then found the same fragility on 109 routes. Headings may now break an over-long word, the curriculum titles hyphenate ("APREN-DIZAGEM"), single-column home sections no longer size themselves to their longest word, and long API names in citation titles and prose links wrap.

### Changed

- Both calculators compute through one shared module (`src/lib/lab-math.ts`) for the server-rendered example and the live update, and share input handling (`src/lib/lab-form.ts`); verdict copy reaches the browser through `data-*`, so the scripts carry no duplicated text.

### Security

- `pnpm-workspace.yaml` states the one-day `minimumReleaseAge` explicitly.
- The rendered-site test pins the number of inline script and style hashes, because the header generator trusts every inline block it finds; a new one is now a reviewed change.

## [0.6.4] — 2026-09-15

### Fixed

- Inline formulas sit on the text line again. 0.6.3 made every inline formula an `inline-block` scroll container, which lifted each one above the baseline like a superscript and loosened line spacing across every lesson with maths; they now scroll as `inline-flex`, which keeps the baseline, so long formulas still stay within a phone screen.
- Matrices render with column gaps. The CSS reset had removed MathML's cell padding, so `[2 0; 0 1/2]` read as "01/2".
- Calculators accept "1,5" and "1.5" on any browser. Inputs no longer rely on `type="number"`, which Chrome parses in the browser's language and Safari rewrites. An invalid input now clears every result instead of leaving the last answer beside the error; the error is announced, and an overflow says so instead of blaming valid inputs.
- A lesson no longer claims completion when the quiz result could not be saved, and loading a lesson no longer writes an empty teach-back answer or reports it as saved.
- Model answers containing `$$` no longer render empty formulas, and a malformed formula fails the build instead of shipping an error.
- The theme control treats an unrecognised stored value as "auto" and clears it, reports when the browser cannot save the choice, and follows a change made in another tab.
- The explorer reacts when reduced motion is switched on or off while it is open. Its motion control, now labelled "Animate", pauses both rotation and the token flow, and reduced motion also removes drag inertia.
- Short equations and tables that fit are no longer announced as scrollable regions or placed in the tab order; wide ones keep those semantics.
- Search announces "8 results" rather than a bare number.

### Changed

- Content parity now also compares each lesson's order, tier, prerequisites, unlocks, lab, citation policy, cited sources and quiz option counts across languages, and each track's id, order and tier.
- Track metadata is JSON only; the unused YAML track format is no longer accepted, so every track the site loads is also checked for parity.
- pt-BR citations list "contribuidores" consistently.

### Security

- The build fails when the Content-Security-Policy line exceeds its 1,900-character budget, so a deploy can no longer ship a policy Cloudflare would silently drop. The search script no longer uses per-locale inline data, reducing inline script hashes from nine to six and the policy line from 1,693 to 1,531 characters.
- Removed the obsolete `interest-cohort` Permissions-Policy feature, which browsers report as unrecognised.
- CI checkout no longer leaves the job token on disk for later steps.

## [0.6.3] — 2026-09-13

### Fixed

- Wide formulas, long headings and tensor names now stay within narrow screens; plot labels remain readable in mobile Safari, and the 3D explorer keeps its dimensions after resizing.
- Teach-back answers render native MathML, report storage failures honestly, and complete a lesson only after the answer is saved and the quiz passes.
- Calculators validate empty, negative and out-of-range inputs, accept continuous numeric values, localize their output, and explain when the memory pool cannot fit one sequence.
- Search keyboard navigation wraps correctly; explorer keyboard navigation starts at the correct end, and 3D controls remain disabled until rendering is available.
- Bilingual training-cost calculations, Transformers and MLX examples, quantization comparisons and explorer explanations now agree with their cited sources.
- Navigation language labels, curriculum counts and social-card metadata now describe the content accurately.
- Benchmark confirmation requests retain HTTP and page-identity failures; privacy diagnostics identify violations without printing the private values.

### Changed

- Contributor instructions include every content and privacy gate, and the assistant contract requires checking rendered output after meaningful visual changes.

## [0.6.2] — 2026-09-13

### Added

- Lesson 7.12 now includes a bilingual Kimi K3 in C case study, with pinned sources explaining weight streaming, process RSS, storage requirements and the limits of upstream performance measurements.
- Content gates now parse bilingual MDX to keep mathematical notation identical across locales, catch high-confidence pt-BR number-format drift, and reject quiz answer keys that collapse onto one position.

### Fixed

- A fresh-source review of all 212 lessons corrected technical, arithmetic and translation defects across every track. The Qwen3.8-27B deployment campaign is now taught as protocol-bound evidence: template semantics, reasoning budget, realized context, correctness canaries, runtime and harness all travel with a benchmark number.
- The Gated DeltaNet matrix-state budget is 144 MiB per sequence in the current Transformers reference float32 path, not a universal 72 MiB. Lesson 7.2, lesson 9.3, the shared fact sheet and the interactive memory lab now agree.
- The memory lab now recalculates on both `input` and `change`, so selecting a different context updates its per-sequence cost and concurrency in real use.
- The pinned Q4_K_M text artifact is now reported at its exact 17,106,773,984-byte size (17.1 GB / 15.93 GiB), MI300X capacity uses the runtime-reported roughly 192 GiB pool, and checkpoint/file-size throughput quotients are labeled as planning heuristics rather than hard roofline bounds.
- Lesson 8.8 now configures Ollama's supported presence penalty explicitly in both languages and keeps its teach-back answer consistent with the Modelfile.
- The contributor guide uses the current Kimi reference, and the Markdown ADR now documents nested unified plugins and MathML-only output.
- The privacy gate recognizes the exact public GitHub service addresses used in Dependabot commit metadata, while still rejecting other addresses and lookalike domains.

### Changed

- The home page, explorer and project documentation now use [Kimi K3 in C](https://github.com/FareedKhan-dev/kimi-k3-in-c) as the external Kimi K3 systems reference.
- Quiz choices were redistributed in both locales without changing their grading semantics, removing the site-wide correct-position shortcut.
- Cloudflare's compatibility date is now 2026-09-13.

### Security

- Updated Astro, Wrangler and affected transitive dependencies to clear the build toolchain's critical, high and moderate dependency advisories.
- Removed obsolete package release-age exceptions; the updated dependencies satisfy the default age policy.

## [0.6.1] — 2026-08-19

### Fixed

- **Lesson 7.13's graded frontmatter still argued the position 0.6.0 corrected.**
  Rewriting the body left the teach-back opening "The name carries five fields"
  against a body that now says a free-text repository id carries clues rather
  than fields; left a quiz asking why quantizing leaves prompt processing
  "roughly unchanged" when the shipped table shows it slipping from 923 to 709
  tokens per second; and left another quiz explanation pairing Llama-3.1-8B's
  4.8944 bpw with "a 27-billion-parameter model" in one sentence — the exact
  conflation the lesson's own note warns against. Frontmatter is graded content;
  it has to move with the prose.
- The 0.6.0 changelog entry described the throughput figure as showing "prefill
  stays flat", which is the claim 0.6.0 corrected before shipping.
- The date regression test compared a bag of digits, so it would have passed a
  lesson whose day equals its month (2026-08-08 rendered as 08-07 still offers
  an 8 from the month). It compares the whole rendered string against the same
  UTC formatting now; reverting the fix trips two assertions instead of one.

## [0.6.0] — 2026-08-19

### Added

- **Lesson 7.13, "Choosing and judging a community quant".** The course taught
  every mechanism behind a Hub quantization and none of the vocabulary printed
  on one. The new lesson reads a repository name for the clues it may carry, introduces
  **bpw** as the name for the effective rate lesson 7.9 already computed,
  explains why it is fractional (metadata is counted in, and mixed recipes
  assign different widths per layer), separates importance-matrix calibration
  from the IQ formats, and closes with the procedure for comparing two artifacts
  on your own machine.
- **Two figures on 7.13**, and `LLAMA_CPP_QUANT_BENCH` in `model-facts.ts` to
  feed them. The plot carries llama.cpp's whole published Llama-3.1-8B table —
  explicitly not Qwen3.8-27B numbers — and it is deliberately the *whole* table,
  because an earlier four-row version happened to be monotonic and made the
  figure argue a law the full data denies. What it actually shows: every
  quantized build decodes two to three times faster than F16 (lesson 7.3's
  memory-bound decode, measured), prompt processing never improves and in fact
  slips from 923 to 709 tokens per second, and below about 8 bits size stops
  predicting speed entirely — `Q2_K_S` at 2.97 bpw is the fastest artifact in
  the table, beating every 4-bit build.
- Chat templates as **separately distributed, swappable artifacts** in 8.2,
  plus tool calling as a format the template renders and the harness parses.
- `mlx-community`, mlx-lm's mixed recipes and `--target-bpw` in 8.9; the IQ
  family and the imatrix-versus-IQ distinction in 8.7.

- **`pnpm privacy` — a gate for what a public repo leaks that is not a secret.**
  The full-history Gitleaks scan passed on every commit while an absolute home
  path, a third party's email address and an account-specific deploy subdomain
  sat in tracked files. None is a credential, so none was in scope for it. The
  new check scans tracked file contents *and* commit metadata — author,
  committer, subject, body — because a name in a commit's author field is
  exactly as public as one in a file and no file-level scan can see it.

  Two design choices worth stating. Email addresses are **allowlisted**, not
  denylisted: only an allowlist catches the address nobody thought to forbid,
  which is the failure mode that actually occurred. And the shipped rules
  describe **shapes, not names** — a gate that hardcoded the names it forbids
  would publish that list to everyone who clones the repo, which is the leak it
  exists to prevent. Names are injected through `PRIVATE_REFS_NAMES`; when it is
  unset the check warns rather than passing quietly, because a rule that
  silently did not run is worse than one that is absent.

### Fixed

- **Every lesson on the site showed a date one day early.** `coerce.date()`
  reads frontmatter as UTC midnight and `toLocaleDateString(locale)` rendered it
  in the *build machine's* zone, so all 212 pages were off by one from São Paulo
  — and the emitted HTML depended on where it was built, which a byte-identical
  static site cannot afford. Formatting is pinned to UTC, with a regression test
  that pins the mechanism rather than one machine's output.
- **A corpus-wide review pass corrected more than thirty verified defects
  across all ten tracks**, in both locales. The largest classes: the `q_proj` 6144 regression
  had survived in 0.4, 4.13, 7.6 and a 4.11 quiz explanation (the weight is
  5120→12288, split per head); five arithmetic errors (finite-difference cost
  in 2.5, `1.1^64` in 2.8, an epsilon ratio in 2.8, a softmax in 3.5, a
  rematerialization figure in 5.10); bf16's ULP stated as `2^-8` throughout 5.9
  when bfloat16 has seven explicit fraction bits; a claimed 100 GB saving from
  mixed precision that does not exist, since pure fp32 AdamW costs the same 16
  bytes per parameter; a dimensionally invalid matrix composition in 2.2; three
  statements about Qwen3.8-27B's training corpus and post-training that the
  model card does not support; 7.11 re-deriving the memory budget 9.3 owns using
  the very subtraction 9.3 stages as the classic error; and a roofline claim in
  9.2 whose frontmatter and quiz contradicted the lesson body.
- A missing decision table and a dropped cross-reference in pt-BR (7.11, 0.6).

### Changed

- `compatibility_date` moved to 2026-08-19, the date this deploy was actually
  tested against the live edge.

## [0.5.0] — 2026-08-19

Initial public release.

### Added

- **The course.** 105 lessons in each of English and Brazilian Portuguese —
  210 in total — across tracks 0–9, from *what is a parameter?* through
  efficient inference, the serving stacks that run a model (PyTorch,
  Transformers, `torch.compile` and CUDA graphs, vLLM, SGLang, TensorRT-LLM,
  llama.cpp/GGUF, Ollama, MLX, Modular MAX and Mojo, managed endpoints) and the
  silicon underneath (memory bandwidth versus FLOPs, the roofline, NVIDIA
  Hopper/Blackwell, AMD ROCm, Apple unified memory, Qualcomm Hexagon, Cerebras
  wafer scale, interconnects, cost per token). Every lesson runs
  concept → analogy → optional lab → teach-back → quiz, and completes only when
  the teach-back is substantive *and* the quiz is right.
- **One real model carries the whole course.** Every mechanism is worked through
  Qwen3.8-27B. Its layout — 64 layers as 16 × (3 Gated DeltaNet → 1 Gated
  Attention) — is the course's central contrast: only 16 layers build a KV
  cache, so 16 GiB of cache stands against what was then estimated as roughly 72 MiB of constant recurrent
  state at the native 262,144-token context. The KV arithmetic is derived once
  in 7.2 and the memory budget once in 9.3; every other lesson references them.
  `src/lib/model-facts.ts` holds those numbers as a typed module with per-value
  provenance, so no lesson invents its own.
- **A figure system with zero JavaScript.** Authors write `<Figure id="…" />` in
  MDX with no import, and one registry entry serves both locales, so bilingual
  parity is structural — a missing pt-BR label is a *type* error. Four
  primitives cover the recurring shapes: `flow` and `stack` render as real
  `<ol>`s, `grid` as a real `<table>` with row and column headers (a masked
  attention matrix *is* a table, which deletes a primitive's worth of ARIA), and
  `plot` as inline SVG with every string kept in HTML. Stepped figures switch
  with native radio inputs and sibling selectors: zero JavaScript, zero CSP
  hashes, zero bundle budget, keyboard operation free.
- **Labs that compute real numbers.** 9.3 carries a memory-budget calculator
  (usable memory, weight precision, context length and runtime reserve in;
  weights, KV pool, per-sequence cost and concurrent sequences out) whose
  defaults reproduce the lesson's worked example exactly. 9.10 carries the
  capstone cost comparison, where the break-even between a managed endpoint and
  rented GPUs moves with volume, price and throughput. Both server-render their
  defaults, so a reader without JavaScript gets a worked example rather than an
  apology, and both are localized.
- **The Signal Observatory** — an accessible Three.js explorer built as a
  machined instrument assembly: four collared posts, a stepped plinth, per-deck
  corner sockets, a central signal rail with a node at every layer, ceramic
  logit banks and an amber compute core, with bilingual layer labels and a
  selectable port for each of the 12 library components. Geometry is procedural,
  so the explorer costs tens of kilobytes rather than the tens of megabytes a
  GLB would. `src/lib/three/envelope.ts` publishes the stage envelope
  (`FIT_SIZE`, `STAGE_FLOOR_Y`) the fixed camera, fog and floor are tuned for,
  with a regression test asserting the built instrument fits it.
- **Local-only progress and Pagefind search.** No accounts, no server, no
  tracking: every page is byte-identical for every visitor and nothing a learner
  writes leaves the browser.
- **The gate set.** EN/pt-BR lesson parity, no stubs, a resolvable prerequisite
  graph, citations present or a reason given, every referenced asset and figure
  id resolving in both locales, internal-link integrity across `dist/`, palette
  contrast, a per-route JS budget and a per-route 72 KB CSS budget, a `_headers`
  CSP line asserted under 1,900 characters, and `pnpm audit --audit-level=high`.
  CI runs all of it plus a full-history Gitleaks scan.
- `scripts/finalize-dist.mjs` emits a literal `404.html` for every non-default
  locale, so Cloudflare's `not_found_handling` walk resolves one instead of
  falling back to English.
- `public/robots.txt` pointing at the sitemap index, and
  `Cross-Origin-Resource-Policy: same-site`.

### Changed

- **Math renders as MathML only.** `rehype-katex` defaults to
  `output: 'htmlAndMathml'`, which emits a MathML tree *and* an HTML tree and
  relies on `katex.min.css` to hide one. That stylesheet was never imported, so
  every formula rendered twice — 340 display blocks and 817 inline spans across
  91 lessons. MathML is native in every current browser, needs no stylesheet and
  no font download, and is the representation a screen reader wants. Importing
  KaTeX's CSS instead would have cost ~23 KB of render-blocking CSS plus
  self-hosted fonts to fix a bug that has a free fix.
- **The 187 callouts per locale are visible.** They had always emitted a
  semantic `<aside role="note">`, but the only CSS was `border-radius`, so the
  course's main rhythm device read as ordinary body prose. Each kind now carries
  its encoded pigment and an eyebrow label.
- Comparison tables render, with `rehypeTableScroll` wrapping each in a
  focusable, labelled scroll region so a wide table never makes the page scroll
  sideways on a phone.
- The lesson rail derives its links *and* every section number from one
  `sections` array, and lesson bodies can carry `##` subheadings.
- Lesson and track counts are computed from the collections rather than written
  as literals in five places that drifted whenever a lesson landed.

### Fixed

- **The query projection is 5120 → 12288, and it is gated.** Six lessons said
  5120 → 6144. These are *gated* attention layers with the gate fused into the
  same matrix: `config.json` sets `attn_output_gate: true`, and
  `Qwen3_5Attention` subclasses `Qwen3NextAttention` unchanged, whose `q_proj`
  is `nn.Linear(hidden, heads * head_dim * 2)`. The split is **per head,
  interleaved** — the tensor is viewed as 24 heads of 512 and each head's last
  axis is cut into 256 query + 256 gate, not one 6144-row query block followed
  by one 6144-row gate block, and that distinction decides whether a checkpoint
  conversion is correct. The gate activation is **sigmoid**, applied in the
  attention forward (`output_gate_type: "swish"` belongs to the Gated DeltaNet
  path), and `o_proj` receives the **gated attention output**, which merely
  shares the 6144 width. Corrected in 4.2, 4.5, 4.11, 4.14, 5.9, 5.10 and 8.1
  across both locales, including quiz answers and the activation-memory
  arithmetic that depended on it.
- Lesson 4.14's tensor names now match the real checkpoint index, which nests
  the text stack under `model.language_model.` and the vision tower under
  `model.visual.`, with `lm_head.weight` at the top level — and its advice to
  grep `model.layers.` was itself wrong, because `language_model.layers.` ends
  with that exact substring.
- Lesson 3.6 printed a delta rule that did not conform to its own state
  convention: the state is read with a transpose, so the retrieval and the
  rank-1 update had to be transposed too. The wrong form also survived in the
  teach-back model answer, in both locales.
- A bare `$` before a digit is parsed by `remark-math` as the start of an inline
  formula, so pricing written as `$0.45` was swallowed into garbled KaTeX.
  Prices are written `USD 0.45`. Caught by comparing rendered HTML, not by any
  gate.
- Numeric corrections across the corpus: 7.2's claim that a 64 GiB-per-sequence
  estimate overflows a 192 GB accelerator at two users (54 + 2 × 68.72 GB fits;
  three do not) and its calling 16 GiB "a quarter" of an 80 GB card (21.5%);
  9.3's usable-capacity reasoning, which used a decimal-to-binary conversion
  yielding a different figure than the one stated; 9.2 describing a 32×
  improvement as tenfold; 8.4, 8.12 and 9.3 giving three different KV-pool
  figures for the same 80 GB card, with 8.12 omitting the per-sequence Gated
  DeltaNet state its own quiz flags as an error; 4.3 dividing by `√16` in prose
  while deriving `√256` three paragraphs above; 4.16 calling a 227× contrast
  "nearly three orders of magnitude"; 4.15 describing what was then estimated as a 1.5 MiB per-layer state
  as "a few megabytes". 5.10's activation estimate is explicitly scoped to a
  uniform full-attention model — applying a full-attention layer's cost to all
  64 layers of a 3:1 hybrid was never sound.
- Unsourced claims removed: a "within days of release" quantization timeline and
  a "first serious attempt" superlative that Halide, TVM, XLA and Triton
  predate. Comparisons to Jamba and Granite-H carry a citation.
- **pt-BR number localisation was internally inconsistent** — one comma meaning
  thousands in one sentence and decimals two sentences later. pt-BR prose now
  groups thousands with a period and marks decimals with a comma; math stays
  international, except prose inside `\text{…}`, which is translated. Roughly
  200 further editorial corrections (false friends, agreement, regency,
  terminology consistency), plus a pre-existing drift where 3.5's pt-BR edition
  carried one fewer inline-math expression than its English twin.
- The explorer showed **three** residual bypass routes. A decoder block has
  exactly two, each starting at the input of the sub-layer it skips; the third
  existed only to match a concept render and taught an architecture that does
  not exist. A test pins the route set. Deck geometry was likewise
  re-proportioned to fit the stage envelope after a revision that matched a
  render's proportions sank the plinth through the floor.
- The cost lab priced a workload beyond one GPU's capacity as a single rented
  GPU, so it could call USD 1,825 the cheaper option for work that machine
  cannot do in a month; it now scales the fleet and reports GPU count and fleet
  utilisation. Its legend also promised three options and rendered two, and
  reported the rented GPU as cheaper when both costs were zero.
- The bundle budget counts inline `<script>` bytes. Astro inlines small scripts,
  and the gate only walked `<script src>` graphs, so inline JS was invisible to
  both the route budget and the per-lab budget. It also matched route paths by
  substring, and the English route `lessons/<track>/<id>` is a substring of the
  Portuguese one, so every lab was charged twice; paths are compared for
  equality.
- Both labs offered a no-JavaScript "Recompute" button that could never
  recompute: the page is prerendered and never reads the submitted query. The
  static worked example stands on its own; the buttons are gone.
- Dead documentation links: `docs.modular.com/max` 307-redirects to
  `max.modular.com`, and `nvidia.com/en-us/data-center/technologies/` returns
  404.

### Security

- Citation URLs are restricted to `http(s)`. `z.string().url()` accepts
  `javascript:`, `data:` and `vbscript:`, and the value is rendered straight
  into an `<a href>`. The CSP blocks execution, so this is defence in depth
  rather than a closed hole, but a schema that accepts a script URI is one
  review lapse from shipping one.
- `worker-src` does not allow `blob:`. Pagefind loads its worker from a path,
  verified by exercising search under the generated policy; `blob:` was unearned
  surface for turning a script foothold into arbitrary worker code.
- The search dialog accepts site-relative result URLs only, so a poisoned index
  cannot produce a `javascript:` or off-site `href`.
- `Permissions-Policy` denies `browsing-topics`.
- Unreferenced Pagefind UI bundles — hundreds of KB of unused JavaScript
  containing `innerHTML` sinks — are pruned from `dist/` instead of being
  uploaded on every deploy.
- `nanoid` is held at `^3.3.18` (GHSA-2v37-7h3g-55p8: a custom generator with
  size zero loops indefinitely). It reaches the project only through postcss
  under vite, so it is build-time and never shipped, but
  `pnpm audit --audit-level=high` is a CI gate.
