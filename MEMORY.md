# Project Memory

## Current Direction

- **2027-01-02, 0.28.1: root-cause & hot-path optimization audit.** Parallelized Astro static generation (`build.concurrency` + portable `scripts/build-astro.mjs` setting `UV_THREADPOOL_SIZE=16`) and tuned `og-render.ts` sharp PNG encoding (`effort: 1, dither: 0, compressionLevel: 6`), cutting warm `pnpm build` from `39.37s` to `19.85s` (static route generation `27.94s` → `5.35s`, 100% byte-deterministic across all 1,823 files). Made `Stage` strictly demand-driven (0 DOM mutations and 0 layouts while paused; `-83%` DOM mutations, `-91%` layouts, `-80%` script time while active), deduplicated 3D engraved dials (`7 → 4`) and shared geometries with single-pass `InstancedMesh` disposal, moved 3D sky labels to compositor `transform: translate3d(...)` and in-place `LineSegmentsGeometry` GPU buffer updates (`0` layouts/frame during lift and sway, removing the 30 fps throttle cap), folded `ContinueLesson` CSS into `global.css` (`-1` render-blocking request on `/`, `/tracks/`, `/roadmap/`), removed unused `@fontsource-variable/mona-sans`, and pinned `miniflare>ws` to `8.23.4`.

- **2026-12-30, 0.28.0: choosing and resuming a lesson.** The three home-page maps link to the first track and its first lesson. The tracks index uses native radio buttons and CSS for short readings and labs. The five-minute threshold yields 21 English readings and 12 in Portuguese in this corpus. Each language has 12 direct lab links. The home page, tracks index and roadmap share the browser-local resume link.

- **2026-12-19, 0.27.0: single-pass Decisions APIs (Gemini Decision 2) in Lessons `26.3`, `28.3`, `28.4` and `29.3`.**
  - Added bilingual sections and the zero-JS figure `26-3-constrained-vs-decisions` (**273 total figures across 238/239 lessons**, 2,616 rendered frames in `pnpm graphics:check`). `26.3` owns the Decisions API facts (limits, price, latency, question types); the other three lessons link to it. Facts come from Google's Decisions API docs and the 2026-12-15 announcement; latency is Google's own figure, not a measurement made here.
  - Upgraded `astro@7.5.2` and `wrangler@4.176.0`; `compatibility_date` is `2026-12-19`.
  - `pnpm privacy` scans `git log --all`, so local tool checkpoint refs (`refs/t3/*`) in a clone can fail it on author emails even when the branch is clean. CI clones do not carry those refs.

- **2026-12-14, 0.26.1: mid-navigation dynamic-import guard, lazy runtime & quiz parse hardening, and Stage-1 `render:check` regression coverage.**
  - Fixed live WebKit/Firefox `pageerror` caught by `0.26.0` `verify:live --target production` when clicking `[data-detail-cta]` on `/explore/` while `explorer-stage` (and its static `./three/palette` import) was still downloading: added Navigation API `navigate`/`navigateerror` + persisted `pageshow` + `.catch()` fallback (`[data-nowebgl]`, poster restored) to `src/lib/explorer-client.ts` (preserving `10.3 KB` initial JS budget), guarded `void import(...)` in `src/lib/base-runtime.ts` and deduplicated/guarded `src/lib/core-runtime.ts`, wrapped `learning-client.ts` `JSON.parse(encodedAnswers)` in `try/catch`, extended `scripts/render-check.mjs` + `--self-test` to fail red on Stage-1 `pageerror`/broken loader in all three engines, and documented Cloudflare `enable_js: false` in `docs/agents/reference.md`.

- **2026-12-14, 0.26.0: site-wide graphics & Qwen fidelity overhaul, `>50%` wire-byte hillclimb, zero CLS, EveryState TLA+ formalization & seeded property tests.**
  - Audited all 272 zero-JS figures across 2,608 rendered frames (`scripts/graphics-check.mjs`), eliminating `64` chart-label collisions and `60` overflowing flow steps, sharing matrix color scales, removing unweighted stack bars, building interactive 64-layer `LayerMap.astro` (with zero-JS CSS fallback), wiring 40 verified Qwen3.8-27B checkpoint embeddings into `Home.astro`, and clarifying `248,320` output rows vs `248,077` mapped token IDs in `7.1`/`7.4` (`docs/audits/graphics.md`, `docs/audits/graphics-learning-evidence.md`).
  - Hillclimbed wire transfer `-50.6%` to `-84.9%` across all 8 key routes (`/` `34,452 B`, `/explore/` `28,084 B`, lesson median `28,394 B` br11; `docs/audits/hillclimb-decision.tsv`), dropped runtime webfonts (`0 B` transfer; partially superseding ADR 0002), unified all 12 labs on `LabShell.astro`, deduplicated routes/CSS/Three.js modules (`15,152` exec LOC), and tightened budgets to **`13 KB` initial JS** / **`70 KB` render-blocking CSS**.
  - Verified five EveryState `0.4.12` TLA+ specs (`SearchMachine`, `LessonCompletion`, `WebGLStage`, `ExplorerUI`, `ThemeMachine`), 4 differential `.bug.cfg` negative controls, and 6 TS conformance traces (`pnpm models:check`); added deterministic Mulberry32 seeded property tests (`tests/invariants-property.test.mjs`, `docs/audits/invariants-and-proofs.md`; `366` tests pass in `< 1s`).
  - Reached **`0.000000` max CLS** across `1,120` returning loads, `1,120` `--fresh` loads, and `64` interactive runs under Slow-3G (`docs/audits/layout-shifts.md`), evaluated `@ui-sdk/core@0.1.0-beta.25` empirically (`199.9 KB` min / `64.5 KB` br11 for 4 primitives vs zero-JS native controls; `docs/audits/ui-sdk-review.md`), and upgraded deps (`astro@7.5.1`, `three@0.187.0`, `typescript@6.0.3`, `wrangler@4.173.1`, `katex@0.19.1`, `sharp@0.35.6`, `satori@0.65.0`, `flashwright`).

- **2026-12-04, 0.25.0: oMLX `v0.8.5` dual-engine Transformers on PyTorch `2.15.0` MPS, M5 Ultra MLX decode gains, ERNIE 5.5 Flash Preview, and Inkling 2 8-bit `affine8` KV cache.**
  - Added `OMLX_BENCHMARKS` in `src/lib/model-facts.ts`, zero-JS bilingual figure `t11-omlx-dual-engine` in `src/lib/figures/11-mac-studio-ultra-and-mlx.ts` (**272 total figures across 238/239 lessons**), bilingual `oMLX v0.8.5` section in Lesson `11.4` plus cross-references in `7.5` and `8.9`, and pinned `jundot/omlx@v0.8.5` in `Home.astro` and `README.md`. Extended `tests/content-pins.test.mjs` to enforce global `jundot/omlx@v0.8.5` and `pytorch/pytorch@v2.15.0` pins and keep M3 Ultra MPS, M5 Ultra MLX, and 64 GB M5 Pro KV regimes separate.

- **2026-11-30, 0.23.0: ANEMLL Forge TP2 over RDMA + GPU/ANE hybrid (`11.6`), 3 new zero-JS figures, adversarial review fixes, and 4-layer security audit remediation.**
  - Added bilingual Lesson `11.6-two-mac-tp2-rdma-and-gpu-ane-hybrid` (EN + pt-BR), `ANEMLL_TP2` facts in `src/lib/model-facts.ts`, and 3 derived zero-JS figures (`t11-tp2-hybrid-pipeline`, `t11-tp2-matched-scaling`, `t11-tp2-draft-placement`), bringing the course to **239 lessons per locale (478 MDX files across 35 tracks)**, **251 figures across 238/239 lessons**, and **560 static HTML pages (558 indexable routes)**. Cross-referenced from `7.5`, `9.6`, `9.9`, `11.5`, and `Home.astro`, with immutable commit pins (`Anemll/anemll-forge@1f600566...` and `Anemll/tb4-rdma-enabler@be00b1a2...`) enforced case-insensitively in `tests/content-pins.test.mjs`.
  - Ran a fresh adversarial review (`gpt-6.2-sol`, high) and fixed all 10 reproducible findings (rebalanced 6 quiz items in `11.6`, qualified 8-token vs 16-token RDMA payload/wait and link time vs worker wait, separated 2K–32K thinking-on from 2K–64K thinking-off, corrected 96K aggregation & Appendix B KL comparators, fixed DFlash 2 proposer/target roles & dual ANE overlaps & Unix-socket isolation, restored Table 7/17 operational bounds, derived plot marks/captions from `ANEMLL_TP2`, glossed TCP/FP8/INT8 on first use, synced doc counts, hardened pin and order tests).
  - Completed a fresh 4-layer security audit (`docs/audits/2026-11-30-security-audit.md`): 0 confirmed issues on Website/Astro, CI/CD, and `qwen-local-lab`; 4 confirmed issues (1 Medium, 3 Low) in `examples/agent-engineering/` (`privilege.py` quadratic scan -> O(N) stack matcher; `interpreter.py` symlink TOCTOU -> `dir_fd=out_fd`; `tools/client.py` deadline/notification/dict bounds; `privilege.py` recursive `_scrub_secret`), all fixed, regression-tested under `cccc`, and excerpt-synced in `16.4` and `17.4` (`314/314`).

- **2026-11-29, 0.22.0: Verified E-E-A-T entity graph enrichment, ecosystem links, `certifi` upgrade, and Cloudflare `301` trailing-slash canonicalization.**
  - Enriched `/about/` and `/pt-br/about/` plus `Person`/`Organization` JSON-LD with verified primary-source bio (`mvneves.dev`), `sameAs` profiles, public peer recommendations, and community/advisory channels (`conhecendoia.com.br`, `openclawclubbrasil.com.br`); upgraded `certifi` (`2026.10.18` → `2026.11.20`); configured the Cloudflare zone `301` trailing-slash Redirect Rule (`c8ec554003de41dabd17bd0167ab4a73`).

- **2026-11-29, 0.21.0: SEO/E-E-A-T foundation, 2026+ progressive UI polish, and 28-finding security audit remediation.**
  - Added bilingual `/about/` and `/pt-br/about/` (authorship `Marcus Neves`, primary-source editorial policy, zero-tracking local-only privacy, MIT license, `contato@mvneves.dev`), `Person` JSON-LD on lessons, visible author attribution, contextual `<main>` links to `/explore/` and `/roadmap/`, non-empty fallback text in all 72 `data-continue-link` anchors, fixed 6 broken 404 language links, replaced `<h2 id="search-title">` with `<p class="search__heading">`, updated stale meta descriptions across home/tracks, and shortened 10 over-600px lesson titles (`27.1` pt-BR kept frozen per `engineering-content.test.mjs`).
  - Cut `/explore/` desktop CLS 98% (`0.03466` → `0.00067`), added scroll-driven fade hints (`@property --fade-start`/`--fade-end` + longhand `animation-timeline: scroll(self inline)`) to mobile `.steps ol` and `.index__list`, added `interpolate-size: allow-keywords`, removed redundant role words from `<nav aria-label>`, and fixed macOS WebKit search Escape focus return (`search-client.ts`).
  - Completed a six-phase coverage-led `security-audit` (`standard` profile, 11 coverage units across 2 waves, 119 paths, distinct clean final critic): 0 confirmed vulnerabilities on the deployed website or `qwen-local-lab`; 28 confirmed findings (7 High, 18 Medium, 3 Low) in `examples/agent-engineering/` — all 28 fixed, regression-tested (guided by `cccc`), excerpt-synced (`314/314`), and cross-model reviewed (`gpt-6.2-sol`, high, 6 review refinements applied). Build: 558 pages (556 indexable), worst CSS `71.5 KB <= 72 KB`, CSP 505 chars (1 inline script + 1 inline style hash).

- **2026-11-29, 0.20.0: faster pages and CI, no visual change.**
  - Same-site links are prefetched and prerendered by a `Speculation-Rules` header (`public/speculation.json`, moderate eagerness, `/explore/` excluded).
  - A prerendered page writes no storage until shown. `Lesson.astro` keeps its own activation flag, because TLC (`docs/models/LessonCompletion.tla`) found the `document.prerendering` guard could withdraw another tab's completion.
  - Search became a cached module behind an explicit reducer (`docs/models/SearchMachine.tla`), so each page is ~2.9 KB lighter in Brotli and the CSP line is 505 characters.
  - The home sampling slider no longer shifts the page.
  - CI builds once and fans the browser gates out to five jobs.
  - No Early Hints: Workers Static Assets does not document them.
  - Real-browser prerender checks need Chromium with no DevTools session attached (any CDP attach reports `PrerenderingDisabledByDevTools`).
  - The home sky sits inside the closed "Explore the map" `<details>` and boots only once that is opened.

- **2026-11-26, 0.19.0: pictures for every lesson, first-year reader pass across all 35 tracks, and Track 34 (`examples/qwen-local-lab/`).**
  Triaged all 238 lessons per locale (476 MDX files across 35 tracks) under the first-year university student reader contract (`docs/WRITING.md`), adding 208 new zero-JS animated bilingual figures (**248 figures across 237 of 238 lessons**; `0.8` stayed prose-only after the Wave 2 pilot kill criterion). `scripts/content-figures.mjs` enforces 100% triage-ledger coverage across all 35 track ledgers (`docs/plans/0.19-pictures-and-the-browser-lab/ledger/`) with no exemption list. Extracted figure BEM styles to `src/styles/figure.css` (keeping worst-route CSS at 70.0 KB <= 72 KB and CSP at 559 chars with 2 inline script + 1 inline style hashes). Added Track 34 (`34-a-model-in-your-browser`, 8 bilingual lessons, 10 figures, facts in `src/lib/browser-lab-facts.ts`) backed by `examples/qwen-local-lab/` (reproducible npm vendor fetch + SHA-512/SHA-256 verification, streaming `hash-wasm` SHA-256 on downloaded & cached 639.45 MB GGUF, pinned SHA-256 `model_lib` WASM `blob:` handoff, hashed CSP, CI `lab` job, real-browser verified on Apple M5 Pro Chromium 156 in CPU 4-thread WASM and Metal-3 WebGPU). Every track underwent an independent cross-model fact check, followed by two-axis `code-review`, `security-audit` (0 confirmed/candidate vulnerabilities), and fresh-context independent verification. Owner scope addition the same day: lesson 7.6's `kv-whatif` lab (the 12th; its defaults reproduce 7.2 through `kvCounterfactual`) and a table of KV per token across attention families whose peer rows live in `KV_PEER_CONFIGS` (configs at pinned revisions, 2 bytes per number); worst-route CSS is now 70.4 KB.

- **2026-11-21, 0.17.1: test suite maintenance.** The contributor policy uses
  `cccc` for the threshold on new tests. The suite keeps unique behavior
  checks. `progress.md` records why each removed check was redundant or
  incapable of observing a regression, and `tests.json` records the runs.

- **2026-11-21, 0.17.0: Part 3 — AI Engineering in Production (tracks 26–33, 40 bilingual lessons), `/roadmap/`, three new labs (`token-sampling`, `rag-eval`, `ai-system-budget`), Home 5-stage pipeline, discrete text diffusion, and frontend/3D fixes.**
  Added 8 tracks (40 lessons per locale = 80 MDX files) covering LLM APIs, hybrid BM25 + HNSW + RRF search, production RAG, evaluations (`rag-eval` lab), RAG security/governance (OWASP LLM Top 10, NIST AI 600-1, EU AI Act + Digital Omnibus), latency/caching (`ai-system-budget` lab), LLMOps, and multimodal/voice/system defense (including discrete masked and block text diffusion in 33.2). Pure math lives in `src/lib/engineering-math.ts` and `src/lib/sampling-math.ts`, pinned against prose, 12 zero-JS figures, and `[data-out]` lab elements by `tests/engineering-math.test.mjs`, `tests/engineering-content.test.mjs`, and `tests/sampling-math.test.mjs`. Added interactive next-token `token-sampling` lab to lesson 7.4 and a zero-JS 5-stage LLM forward-pass pipeline to `Home.astro`. Extended the Star Atlas sky and 3D dome to 3 parts (`1000 × 1800`) across **34 tracks / 230 lessons per locale (460 MDX files)**. Added bilingual `/roadmap/` and `/pt-br/roadmap/` linking all 34 tracks across 16 levels, a 100-day path, portfolio rubric/blueprints, and defense drills. Folded neutral graphite 3D enamel, WebGL context release, Search submit-race + same-origin path guard, `.fig-scroll` `position: relative` containment, and modern CSS polish.

- **2026-11-06, 0.16.0: mixture of experts, five lessons per locale.**
  `4.18` (router, expert budget, layer placement), `5.14` (load balancing),
  `5.15` (upcycling, Muon, MTP, quiet failures), `5.16` (expert parallelism) and
  `7.14` (serving). Source: *The Ultimate MoE Training Handbook*, Space revision
  `ef70726`, read 2026-11-06. **It has no licence**, so the corpus cites its facts
  and measurements and reproduces none of its prose or figures. Every number the
  lessons quote is produced by `src/lib/moe-math.ts` (21 arithmetic tests) and
  `tests/moe-content.test.mjs` fails when a lesson stops quoting the module; the
  `MOE` block in `model-facts.ts` owns the 146.8B/27B counterfactual. New
  `moe-balance` lab: the sign-update loop on a frozen router, server-rendered in
  both locales. Corpus is now **190 lessons per locale, 380 MDX files**; no
  existing id, order or URL moved. Started from `origin/main` (`0060c7f`) in
  `.scratch/wt-moe`; the uncommitted 0.15.1 advisor work in the main checkout was
  left untouched and is not part of this release.

- **2026-11-02, 0.15.0: home inference mechanics observatory plate and TensorFold (`v1.2.1`) coverage.**
  Added a three-stage, zero-JavaScript interactive inference mechanics plate on
  `/` and `/pt-br/` (`Home.astro`: parallel speculative decoding with DFlash2,
  retained prefix caching with deterministic context compaction, and paired
  two-node Thunderbolt 5 serving with admission/loop guards) using native radio
  inputs, HTML labels, and geometry-only SVG plates. Added bilingual coverage of
  `ashhart/TensorFold` (`v1.2.1`, enforced per track by `tests/content-pins.test.mjs`)
  in lessons 7.5, 11.4, 11.5, and 12.5. Fixed the `.arrive` scroll-driven
  opacity floor (`0.85` opacity, `entry 0% cover 18%`), narrow-screen scroll
  padding on `.steps ol` and `.index__list`, and all `impeccable detect`
  design-system warnings.

- **2026-10-19, 0.14.0 live: agent-engineering tracks 14–25.** PR #16, merge
  `1a6fde5` (tree `29f5beb`); `v0.14.0-beta1` staging version `1faea6f5`,
  `v0.14.0` production version `98d8456f`; `verify:live` PASS on both (1,394
  files byte-identical, three engines); security gate PASS on that tree (first
  gated release; record in `.scratch/security-gate/`). Plan items from the gate:
  smol-toml/katex/http-cache-semantics build-time advisories and a `_headers`
  charset rule for `/.well-known/security.txt`. The staging and production bench
  both miss the 50 ms p95 budget from this (loaded) machine, production on the
  unchanged 0.13.1 too, so the miss is environmental, not this release.
  Earlier notes on this release:
  26 tracks / 185 lessons per locale in two parts; one sky chart with a band
  per part; `examples/agent-engineering/` (uv, Pydantic core + frameworks,
  browser, postgres suites; CI `examples` job); four agent labs; quiz length
  gate (≤20% uniquely longest, ≤35% shortest, ≤50% per track) and every quiz in
  0–13 repaired; `content:excerpts` ties quoted code to the project. Each
  wave had an independent fact review on another model (Codex quota was
  exhausted until 2026-10-24, so all reviews ran on Fable 5.1); findings and
  fixes in `docs/specs/agent-engineering/fact-review/` and `repairs/`. Not
  done and stated in the lessons: learner pilot, live-model trials, a KVM
  microVM run, real Slack/Teams/E2B calls. Spec: `docs/specs/agent-engineering/spec.md`.

- **2026-10-18, 0.13.0 / 0.13.1 live: agent-engineering plan and wave-0 repairs.**
  The plan, lesson review and coverage ledger live under
  `docs/plans/agent-engineering/`. 0.13.0 and 0.13.1 shipped wave-0 factual
  repairs to existing lessons and the assessment-repair procedure in
  `docs/WRITING.md`. No agent track shipped in 0.13.x (an earlier version of
  this entry said tracks 14–16 and pilot lessons were added; they were not).
  The 0.14 work found one 0.13 repair wrong: F07 wrote a 540 GB AdamW budget,
  the double count it was meant to remove (432 GB is right).

- **2026-10-14, 0.12.0 live: every lesson reviewed for a junior developer.**
  All 250 lesson files (tracks 0–13, EN and pt-BR) were rewritten to explain
  more plainly without changing what they claim; the voice contract is
  `docs/WRITING.md`, the plan and frozen acceptance criteria are in
  `docs/specs/feynman-rewrite/plan.md`, one verdict per lesson in its
  `ledger/`, and every fact fix with its source in `fact-fixes.md`. pt-BR
  prose says *aula*; `content:parity` fails *lição* (except *a lição
  amarga*). Shipped as PR #13 (merge `e1aa18d`) plus PR #15 (merge
  `baca722`), which put the worked case before the formula in 2.2 and 5.11,
  plainer wording in 7.8, and recorded the roofline caption fix. Tags:
  `v0.12.0-beta1` (`756c306`, never deployed), `v0.12.0-beta2` (`e1aa18d`,
  staging), `v0.12.0-beta3` (`baca722`, staging version `0375e686`),
  `v0.12.0` (`baca722`, production version `7c7ab70a`). `verify:live` PASS on
  staging and production (939 files byte-identical, three engines). An
  independent verification on another model failed the first round (three
  findings, all fixed in PR #15); the fresh full reverify passed criteria 1–4
  and confirmed the fixes, and production `verify:live` closed criterion 5.
  The readability numbers in the CHANGELOG are text measurements; no learner
  was tested. `pnpm privacy` still fails in the main checkout because of
  local-only `refs/t3/…` checkpoint refs; run it in a clean clone.

- **2026-10-05, after 0.11.1: X still showed an old home card. Nothing was
  deployed, because production was already right.** The owner's X composer
  showed the 0.8.1 card for `https://llmdeepdive.com/` (navy, Roboto
  Condensed, "10 tracks · 106 lessons"; live from 2026-09-25 to 10-03) while
  WhatsApp showed the current one. Edge analytics (`events.httpRequests`,
  verified `Page Preview` Twitterbot only): X read `/` and `/og/index.png` on
  10-01 at 09:04 UTC and again on 10-05 at 04:42 UTC, with 0.11.0 live and the
  card URL still unversioned, then made no request for `/` up to 14:39 UTC.
  0.11.1 reached production no earlier than 06:20 UTC (its merge commit), so X
  has not yet seen a versioned card URL. WhatsApp read both files at 14:29:16
  UTC, the minute the owner shared the link. X kept the 10-01 picture through
  its 10-05 read; whether that read was for the same shared address is not
  known. The owner then pasted `https://llmdeepdive.com/?v=0.11.1` into the
  composer (same bytes, canonical `/`): X read `/` and `/og/index.png` at
  15:24:26 UTC and drew the current card. So X stores a preview per shared
  address, and the plain address keeps its stored one until X reads it again,
  on a schedule X no longer documents. Untested: whether `http://` and `www`,
  which 301 to the apex and which X had never requested, count as new
  addresses.
- **0.11.1 deployed on 2026-10-05 from `ca0c416`** (PR #12, CI passed on
  `335f17f`; the merge tree equals the candidate's), tagged `v0.11.1-beta1`
  (staging `c0e86ed8`) and `v0.11.1` (production `2edf76ea`). `verify:live`
  passed on both. The owner reported X still showing the old blue card after
  0.11.0: production served the new PNG, and the working theory was that X
  keeps a preview image by its URL, which had not changed (not confirmed: see
  the entry above). Every `og:image` now carries `?v=` plus the first 8
  hex of the PNG's SHA-256, stamped in `scripts/finalize-dist.mjs`. Live
  check as `Twitterbot`: home serves `/og/index.png?v=4737648a`, 200, hash
  matches. Posts already published keep their old card.
- **0.11.0 deployed on 2026-10-05 (about 01:13 -03; 04:13 UTC) from `190cac8`**
  (PR #11, CI passed on `d332000`; the merge tree equals the candidate's),
  tagged `v0.11.0-beta1` (staging `811f19ff`) and `v0.11.0` (production
  `6ddbe615`, apex and www). `verify:live` passed on both (934 files
  byte-identical, CSP, Brotli, www redirect, explorer → lesson in three
  engines). The owner asked to redo the dark theme because "the blue
  background is horrible". Field-edition grounds, inks, rules and field
  borders are now neutral (OKLCH chroma 0, published as hex: plate `#121212`,
  raised `#1c1c1c`, night `#0a0a0a`, ink `#e8e8e8`); the night plate in the
  desk edition, the social cards and the favicon follow. Code blocks had been
  white in the field edition since dual themes were added (Shiki inline
  colours); `defaultColor: false` plus `light-dark()` in `prose.css` fixes it.
  `a11y:contrast` now holds chroma, the lightness ladder and the black/white
  ends (19 failures on the 0.10.0 palette). The 3D instrument keeps its
  chart-blue enamel and lights on purpose; the owner may ask to neutralise it.
  An independent verifier (fresh context, another model, browser only) passed
  6 of 10 frozen criteria and failed 4 on things this release did not change;
  the owner approved production knowing that. Open, all older than 0.11.0:
  the desk code theme's `#e36209` is 3.49:1 on white; rows mid-arrival sit at
  about 0.54 opacity while they enter the viewport; the lesson step strip and
  explorer library clip their last label at 390px (scrollable, masked). The
  next-lesson and next-track links carry a deliberate 5% tier wash.
  `pnpm privacy` fails in a checkout that holds harness checkpoint refs
  (`git log --all` reads them); run it in a clean clone.
- **0.10.0 deployed on 2026-10-04 (about 04:25 -03; 07:25 UTC) from `ccd362f`**
  (PR #10 merged without waiting for CI, on the owner's instruction; CI had
  passed on the release branch at `fba4823` and `c2465b5`), tagged
  `v0.10.0-beta1`..`beta6` (staging, last `6daf2378` from `07b24d1`) and
  `v0.10.0` (production `150d0968`, apex and www). `verify:live` passed on
  production (934 files byte-identical, CSP, Brotli, www redirect, explorer →
  lesson in three engines); self-test 30/30. An independent verifier
  (gpt-6.1-sol through Codex, fresh context) took six rounds against staging on
  7 criteria frozen from the owner's request plus an 8th, "mobile safe", added
  by the owner mid-release; the owner's "fix until 100% satisfied" overrode the
  skill's one-reverify cap. Rounds 1–5 each failed on real defects: a 1 MB
  per-token claim in 13.5 (round 1); `__syncthreads` and exited threads in 12.4,
  and chart names sliding past the plate during their entrance (round 2); a
  still-transparent pt-BR name taking a neighbour's tap at 720px (round 3); a
  two-target claim in 12.3's model answer (round 4); and an ungrammatical pt-BR
  quiz line in 13.1, introduced by the builder's own correction note (round 5).
  Round 6 passed all 8. Mid-release, `node_modules/` and `dist/` vanished from
  the tree with tracked files intact; cause not found (not the peer session, not
  devtrim). Reinstalled, rebuilt, gates green.
- **0.10.0 adds tracks 11–13** (Mac Studio Ultra & MLX, DGX & CUDA, llama.cpp in
  Depth; 15 lessons per language, 125 per language in all). The owner asked for
  "MAC ULTRA / DGX / CUDA / MLX / MLX-SERVE / LLAMA.CPP tracks / lessons"; the
  default taken was three tracks pairing hardware with its own stack, because
  six one-topic tracks would be thin and mlx-serve alone is not a track.
  "mlx-serve" is ddalcu/mlx-serve (the popular Zig server), taught beside
  first-party `mlx_lm.server`; the unrelated raspoli/mlx-serve is named once.
  Pins: MLX 0.32.3, mlx-lm 0.32.0, mlx-serve v26.10.1, llama.cpp b11380
  (`tests/content-pins.test.mjs` keeps one pin per repository per track). One
  writer per track, then a separate fact-checker per track against primary
  sources: 13 findings on track 12, 16 on track 13 and 10 on track 11 (four
  high: Apple's clustering footnote does name its test, MLX's memory limit is
  min(1.5x recommended, 95% of RAM), Apple does say M5 Ultra fuses two M5 Max
  chips, re-quantizing a 16-bit LoRA fuse loses the adapter), all fixed. Facts
  worth keeping: Thunderbolt 5 is 80 Gb/s symmetric (120 only with Bandwidth
  Boost, Intel 2023), so 11.5 plans with 10 GB/s; llama.cpp's RPC binary is
  `ggml-rpc-server`, `-md` drafts only with `--spec-type draft-simple`, and `-c`
  splits across slots only with an explicit `-np`; mlx-serve binds 0.0.0.0 by
  default against its own SECURITY.md. `render:check` caught quiz options with
  long identifiers widening 320px pages (fixed in the quiz CSS), and the
  14-column sky pushed edge names off the plate (fixed in `sky.ts`, names from
  38rem).

- **0.9.1 deployed on 2026-10-03 (23:06 -03; 02:06 UTC on 10-04) from `6167fc0`** (PRs #4–#6, CI passed),
  tagged `v0.9.1-beta4` (staging version `0e4c0854`) and `v0.9.1` (production
  `c37ddfee`, apex and www). `verify:live` passed on both (822 files
  byte-identical, CSP, Brotli, www redirect, explorer → lesson in three
  engines); self-test 30/30 on production. `v0.9.1-beta1` was pushed by mistake
  on `1c372ee` (0.9.0), never deployed, and deleted on 2026-10-03; beta2 (`c2c3fbe`) and beta3
  (`963795e`) were earlier verified staging attempts. Review trail: two-axis
  code review (4 judgement calls fixed), an independent Codex code review (2 P2 false negatives
  in the new render:check gates, fixed, rerun clean), and an independent
  GPT-6 verifier against staging on 20 criteria frozen from the owner's
  checklist: round 1 FAIL on one filler sentence in lesson 0.1 (removed) with
  WebKit blocked by its sandbox (`Abort trap: 6`; round 2 drove a WebKit
  `launchServer` started outside it), round 2 PASS. Dependabot's six undici
  alerts stayed open after the fix (last updated 10:46 UTC on 10-03); GitHub's
  own dependency graph resolved undici 7.29.1, the first patched version, so
  they were dismissed as inaccurate with that evidence on 2026-10-03.
- **0.9.1 is a search and accessibility pass from a live audit.** Google
  already indexed the site (a `site:` query on 2026-10-03 showed home, tracks,
  explorer and lessons in both languages, with a stale favicon and pre-0.8.0
  titles). Fixed: 2,086 TeX `<annotation>`s on 182 pages that Google read as
  snippet text; 54 descriptions with the "X — and Y" hook; link underlines that
  Tailwind's preflight had removed (WCAG 1.4.1); the unnamed narrow-screen
  syllabus button (WCAG 4.1.2); and the 2-hop `http://www` redirect (zone rule,
  applied 2026-10-03 with the owner's approval; the previous rule is
  `https://www.*` → `https://${1}`). Rejected with reasons: FAQ markup (Google
  stopped showing FAQ results on 7 May 2026), descriptions cut to 160
  characters (Google documents no limit), translating the five pt-BR titles
  that keep English terms, and a third crumb row on track pages. Search
  Console's page-indexing report was not read: the browser profile's Google
  account has no access to the property.

- **0.9.0 redraws the frontend as a printed star atlas and adds track 10.**
  Deployed on 2026-10-03 from `98deb54` (PR #3, CI passed), tagged
  `v0.9.0-beta1` (staging version `c3ad1ae5`) and `v0.9.0` (production
  `f7e8b406`, apex and www). `verify:live` passed on both (822 files
  byte-identical, CSP, Brotli, www redirect, explorer → lesson in three
  engines); its self-test caught 29/29 on staging and 30/30 on production. On
  the real edge the inline view-transition opt-in survives the CSP: 8/8
  transitions, zero CSP violations, with an injected-script control refused.
  Staging bench: 248/248 routes under the 50 ms server p95 (one first-pass
  spike, 86.3 ms, cleared at 11.1 ms; control 10.0 ms). Independent
  verification by a different model took three rounds; round 3 passed 7 of 8
  criteria, and criterion 5 failed only on the literal wording of a clause the
  builder wrote ("no lesson attributes video capability to Qwen3.8-27B"),
  which the model's own card contradicts — lessons 4.17 and 10.1 are right.
  The curriculum is a sky (`src/lib/sky.ts`, one deterministic layout for the
  home chart, track pages, lesson plates and the 3D sky); lessons became a
  course player (syllabus popover/sidebar, step list, reading gauge, continue
  link, reading time); motion is CSS view transitions + scroll-driven
  animation, off under reduced motion. Track 10 (video tokens, JEPA, V-JEPA 2
  and 2.1, VL-JEPA) was written by one agent and fact-checked by another,
  fresh-context, against the papers: three real findings (Qwen3-VL's released
  pixel budget caps a video near 12,288 tokens; VL-JEPA's 2.85x came from
  offline clustering, not an online detector; a misquote) were fixed in both
  locales before release. CSS delivery changed (ADR 0002): no inline component
  CSS/JS (CSP line 1,585 → 559, the one inline style being the view-transition opt-in), class scoping, prose and lab styles as plain
  stylesheets, which took the worst lesson route from 87.5 KB to ~67 KB.
  The independent verifier (a different model, three rounds) found two more
  that every gate passed: the CSS minifier folded `animation` +
  `animation-timeline` into `animation: … view()`, which Chromium rejects,
  dropping all eleven scroll-driven animations (now longhands, tested against
  the built CSS); and under reduced motion the global `transition-duration`
  rule turned each 3D token read into the start of a colour transition, so
  every colour read as the first token (blank sky, black explorer).
  Traps found on the way: cross-document view transitions aborted on most
  navigations ("ViewTransition opt-in disabled") while the opt-in lived in the
  linked stylesheet — single-shot probes said "yes" by luck; an 8-trial rate
  measure (0–2/8 → 8/8 inline) found and proved it; a `pathLength="1"` dash with
  `vector-effect: non-scaling-stroke` draws only part of a scaled path in
  Chromium; a view-transition name with no partner on the next page just fades
  out over the content; an animated reticle at 2.2x scale widened the page at
  320px until its container clipped it locally.

- **0.8.1 finishes the pt-BR vocabulary.** Deployed on 2026-09-25 from
  `9cce022`, tagged `v0.8.1-beta1` (staging version `e4e33939`) and `v0.8.1`
  (production `33174f97`, apex and www); `verify:live` passed on both. Lesson
  prose said "track" 49 times in 35 pt-BR lessons while the interface says
  "trilha", and since 0.8.0 summaries are search snippets. `content:parity`
  now fails on "track" in pt-BR prose (code spans exempt).

- **0.8.0 is the search-metadata release.** Deployed on 2026-09-25 from
  `079bbf5`, tagged `v0.8.0-beta1` (staging version `a3097289`, from
  `47932f5`), `v0.8.0-beta2` (staging `8564935d`) and `v0.8.0` (production
  `652f29cd`, apex and www). `verify:live` passed on both (768 files
  byte-identical, explorer → lesson in chromium/webkit/firefox, www redirect)
  and its production self-test caught 30/30; CI passed. Every page now has one
  JSON-LD graph, a per-page 1200×630 card (satori + sharp, bundled Roboto
  fonts, byte-identical across rebuilds), sitemap `lastmod` from lesson dates
  and `/llms.txt` (served `noindex`); no new HTML route, deliberately (scaled
  content abuse). Rejected with reasons: `Course` markup (Google requires
  instructor-led courses with a roster), FAQ (retired 7 May 2026), Markdown
  twins (Google Search does not use them; figures would not survive the
  conversion) and IndexNow automation (Google does not take part; Bing already
  reads the sitemap).
  The review sweep's most valuable catch was content, not code: 199 lessons
  revised on 2026-09-13 still showed August dates, and the release was about
  to publish them as `lastmod`/`dateModified`; dates now come from Git, guarded
  by `tests/content-dates.test.mjs`. An independent AI review found the Article
  claiming the logo-and-caption card as its image (against Google's Article
  docs) and merge resolutions invisible to that date guard; both fixed. The
  privacy gate caught a fixture email and a forbidden tooling name in two local
  commit bodies before push; the commits were reworded. The independent
  verification (a different model, fresh context, judging the staging site)
  failed round 1 on one frozen clause, which Google's own Article docs
  disprove, and passed round 2.

- **0.7.0 is the design-review release.** Deployed on 2026-09-23 from
  `3406b2e`, tagged `v0.7.0-beta1` (staging version `2b0f0bcb`) and `v0.7.0`
  (production version `706c9bac`, 100%, apex and www). `verify:live` passed on
  both (528 files byte-identical, explorer → lesson in chromium/webkit/firefox,
  www redirect on production); its self-test caught 29/29 on staging and 30/30
  on production. A live smoke under the enforced CSP (search, quiz, track
  progress) was clean in Chromium and WebKit on both. Two independent
  assessments (design review 24/40; detector + browser evidence) found the
  headline defect: search results had been unstyled on production since the
  redesign, because script-built nodes carry no Astro scope attribute, and the
  dialog was pinned left by preflight. Also fixed: English tier labels on pt-BR
  pages, three numbering schemes, a bypassable quiz gate, invisible progress,
  field borders below 3:1. `render:check` earned itself twice during the work
  (a visually-hidden span stretched to 320px; flex headings that cannot break
  under wide fonts). The Codex verifier (gpt-6-sol) needed four rounds: header
  wordmark 38px against a 44px claim; explanations revealed but collapsed;
  nonsense queries matching one-letter formula tokens via Pagefind's
  shorter-prefix fallback; then excerpts with holes when maths was dropped from
  the index — resolved by keeping MathML text and filtering results whose
  highlights do not begin like a query term. The user's instruction to fix
  until satisfied overrode the skill's one-round cap. Local search checks under
  load average ~300 dropped fetches ("Failed to fetch"); retries were clean.

- **0.6.8 makes the build reproducible and guards edge injection.** Deployed
  on 2026-09-23 from `cf15238`, tagged `v0.6.8-beta1` (staging version
  `53133015`) and `v0.6.8` (production version `49e18209`, custom domains
  only); `verify:live --target production` passed (534 files byte-identical,
  explorer → lesson in chromium/webkit/firefox) and its self-test caught 30/30. Pagefind wrote its languages in
  hash-map order, so rebuilding 0.6.7 failed `verify:live` on
  `pagefind-entry.json` against production; `finalize-dist.mjs` sorts them
  and three builds are byte-identical. `verify:live` now compares the home
  page fetched with browser headers (caught a planted beacon locally; self-test
  30/30 on production, 29/29 on staging). A request to allow the Web Analytics
  beacon in the CSP was declined: the no-tracking rule below wins. Mobile
  WebKit (iPhone emulation) leaving `/explore/` at 0–3 s is silent on 0.6.7
  production and 0.6.8 staging; a planted-violation control was caught.

- **0.6.7 stops the explorer reporting a failure when the visitor leaves
  mid-load, and makes release proof a command.** Deployed on 2026-09-23 from
  `d149f97`, tagged `v0.6.7-beta1` (staging version `20bb41ae`) and `v0.6.7`
  (production version `9e04ee8a`), both at 100%. `pnpm verify:live` passed on
  both: 534 files byte-identical, CSP, Brotli, 404s, www redirect, and the
  explorer → lesson canary in Chromium, WebKit and Firefox; its self-test
  caught 28/29 injected defects. On 0.6.6 production the same canary caught
  the WebKit bug. CI passed; the explorer check ran in Chromium and WebKit
  there, because CI's Firefox has no WebGL.
  Diagnosis: WebKit and Firefox reject the three.js import when navigation
  *starts* (the next page was held 2 s and they still did), so `pagehide`
  and a deferred report both fail; `navigate` (Navigation API, Chrome 102,
  Firefox 147, Safari 26.2) is the signal, and `beforeunload` is ruled out
  (iOS Safari skips it; Firefox drops the page from its back/forward cache).
  A cache restore after an interrupted load reloads, because Chromium never
  retries a failed module import in the same document; Playwright's WebKit
  does not refetch even after a plain reload, so that one case is reported as
  not covered. The "refused stylesheet" was Playwright's screenshot style
  hitting the CSP, not the site.
  Review trail: two Standards/Spec reviews and two Codex verifications. The
  second verification still failed on two items: the canary accepted a 404
  lesson, and the changelog overclaimed restore coverage. Both were fixed and
  proven by the self-test and a live run, without a third round.

- **0.6.6 is a security and instruction-surface release.** Deployed on
  2026-09-23 from `b6dbb2f`, tagged `v0.6.6-beta1` (staging version
  `7fc85dac`) and `v0.6.6` (production version `c9e1e50b`), both at 100%.
  `devalue` 5.9.0 → 5.9.4 closes GHSA-9rgm-9g3h-6x36 (build-time only), so
  `pnpm audit` is clean at every level; `AGENTS.md` lost its release history
  but no rule. All 534 files are byte-identical on staging and the apex (a
  0.6.5 control mismatched on exactly the 240 HTML pages); www 301s to the
  apex; CSP (1,504 characters), Brotli, localized 404s match; no edge beacon.
  All 16 local gates passed, including `render:check` in three engines and its
  self-test; CI passed. A source-only security review found no confirmed
  vulnerability. The Codex verifier's second round still failed on a
  dropped "video playback" clause; it was restored without a third round.
  Its open WebKit item closed in 0.6.7 (above).

- **0.6.5 made rendered layout a gate.** Deployed on 2026-09-15 from
  `76879c2`, tagged `v0.6.5-beta1` (staging version `ec056a3e`) and `v0.6.5`
  (production version `832d44da`), both at 100%. All 534 files are
  byte-identical on staging, apex and www; CSP, Brotli and localized 404s match;
  live flows (explorer→lesson, teach-back save and clear, search, calculator,
  theme) ran with no CSP violation or page error. CI passed with 105 tests and
  the new `pnpm render:check` in Chromium, WebKit and Firefox.
  The gate earned itself twice before release: its first local run found 0.6.4's
  `inline-flex` formulas 1.3px low in Firefox (fixed with `baseline-source`
  where supported), and its first CI run found the pt-BR tracks title 40px past
  a 320px screen under Linux fonts, which a wide-font sweep widened to 109
  fragile routes. No staging benchmark was run: machine load average was ~750,
  and the release changed only static assets.
  Also in 0.6.5: a teach-back clear control, shared calculator math for server
  render and browser, pinned inline hash counts, explicit pnpm
  `minimumReleaseAge`. The 0.6.4 docs commit that leaked a private tooling name
  was rewritten out of `main` with an authorised force-push; GitHub may keep the
  orphaned objects reachable by SHA until its own garbage collection.
  The beacon injection and the `www` → apex redirect were then fixed in the
  zone dashboard the same day (see the zone entry below).

- **0.6.4 closes the 0.6.3 review with fixes the green gates had missed.**
  Deployed on 2026-09-15 from `8eb2a68`, tagged `v0.6.4-beta1` for staging and
  `v0.6.4` for production. Staging version `17ee2007` and production version
  `8a9d1a08` are active at 100%. All 534 output files are byte-identical on
  staging, the apex and www. The CSP value (1,504 characters in a 1,531-character
  line) matches the build, and Brotli and localized 404s work. CI passed with 102
  tests. A Standards/Spec review, a source-only security audit (no confirmed
  vulnerability; the fork-PR secret lead is rejected because the repo is public)
  and two independent automated review passes fed the release. Both P2 findings were
  fixed: `0.125` parsed as 125 in pt-BR, and YAML tracks bypassed parity (tracks
  are now JSON only).
  The review's most important catch was visual. 0.6.3 made inline KaTeX an
  `inline-block` scroll container, which lifted every inline formula off the
  baseline. Removing the overflow instead made 12 routes scroll sideways at
  320px; `inline-flex` keeps both properties, measured in Chromium and WebKit.
  Firefox was not available locally.
  A real-browser sweep of all 238 routes at 320px found no overflow, no
  duplicate IDs and no mis-set scroll regions (326 wrappers). Checks confirmed
  that reduced motion stops the explorer live (identical frames), and the
  explorer→lesson canary passed on staging and production. The staging bench ran at
  load average ~300 from other local work: 235/238 routes under the 50 ms
  server p95. The three confirmed routes measured the same as the immutable
  control asset in an interleaved check, so the overage is machine load.

- **0.6.3 closes the end-to-end review with verified rendering and interactions.**
  Deployed on 2026-09-13 from `99c14d8`, tagged `v0.6.3-beta1` for staging
  and `v0.6.3` for production. Staging version `696b2d5b` and production
  version `bfa69e5b` are active at 100%. All 531 public output files match the
  same artifact on staging, apex and www; localized 404s, Brotli and the
  1,666-character CSP value (1,693-character generated line) were verified.
  CI passed all 88 tests and every documented gate. A real Chromium sweep
  covered all 238 routes at 320px and 1440px: 476 rendered checks with no
  overflow, duplicate IDs, invalid default numeric inputs or missing structure.
  Chrome and iPhone Safari checks exercised explorer-to-lesson navigation;
  Chrome also verified search, quiz completion, saved-answer reload, storage
  failure, calculators, no-JS/no-WebGL fallback and initial reduced motion.
  The plot was inspected in mobile Safari and the 3D model from multiple angles.
  All 238 staging routes passed 20-request performance checks after two initial
  spikes cleared at 25.7 ms and 23.3 ms server p95. The immutable control was
  16.5 ms; the worst first-pass server p95 was 63.2 ms, after subtracting the
  measured 36.1 ms RTT. The impossible-budget self-test also passed.
  Its three bounded follow-ups (theme preference hardening, live reduced
  motion, structural bilingual parity) closed in 0.6.4.

- **0.6.2 combines the corpus corrections with the Kimi K3 in C reference.**
  Lesson 7.12 now explains streamed inference in both languages. The release
  also corrects Ollama's presence-penalty example and updates Astro, Wrangler
  and affected transitive dependencies to clear the dependency audit.
  Deployed on 2026-09-13 from `3c26b05`, tagged `v0.6.2-beta2` for staging
  and `v0.6.2` for production. Both environments serve the same artifact;
  production version `f15ad327` is active at 100% on the apex and www domains.
  CI passed all 70 tests and the dependency audit. Live desktop and mobile
  explorer-to-lesson flows, bilingual Kimi content, localized 404s, Brotli and
  the 1,666-character CSP were verified. All 238 staging routes passed the
  server-p95 gate; two initial spikes cleared on confirmation, with separate
  20-request exact-content checks. The worst final server p95 was 34.9 ms.
  CI also exposed public GitHub service addresses in a fetched Dependabot
  branch; the privacy gate now allows only those exact addresses and tests
  that other addresses and lookalike domains still fail.

- **The 2026-08-20 review audited all 212 lessons and made benchmark identity a
  first-class teaching rule.** Qwen3.8-27B results now carry their template,
  reasoning policy, output budget, runtime, quantization, KV policy, speculative
  decoder, harness and workload. The BlackwellBoy campaign is used as bounded
  deployment evidence, never as a universal model score. Quiz answer positions
  are distributed and parity-checked, while a parser-backed gate protects math
  notation and pt-BR number localization.
- **The reference DeltaNet state is 144 MiB per sequence in float32, not 72 MiB
  universally.** The official config selects float32 state and the current
  Transformers reference path materializes 48 x 128 x 128 matrices in that
  dtype across 48 DeltaNet layers. Lesson 7.2 owns the derivation; lesson 9.3
  owns the resulting memory budget. Other runtimes may choose another state
  dtype or layout and must be measured.

- **0.6.0 added lesson 7.13 and then found the corpus was wrong in thirty-odd
  places.** The lesson closes a real gap — the course taught every mechanism
  behind a Hub quantization and none of the vocabulary printed on one (`bpw`,
  `imatrix`, IQ formats, `mlx-community`, mixed recipes and `--target-bpw`) — but
  the more valuable output was the review sweep it triggered. Nine fresh-context
  readers over all ten tracks in both locales found: the `q_proj` 6144 regression
  still alive in four places; five arithmetic errors including a finite-difference
  cost off by a factor of a thousand; bf16's ULP stated as `2^-8` throughout 5.9;
  a 100 GB mixed-precision saving that does not exist; a dimensionally invalid
  matrix composition; three forbidden training claims; an ownership violation in
  7.11; and a roofline lesson whose frontmatter contradicted its own body.
  **Every content gate was green the whole time.**
- **A site-wide date bug shipped in 0.5.0 and no gate could see it.**
  `toLocaleDateString(locale)` formatted a UTC-midnight frontmatter date in the
  build machine's zone, so all 212 pages read one day early from São Paulo — and
  the HTML depended on where it was built. Found by opening the page, not by any
  check. Fixed with `timeZone: 'UTC'`, guarded by a test that asserts the
  *mechanism* rather than the rendered string, because a UTC CI runner produces
  the correct output with the bug still present.

- **0.5.1 corrected the course's most-repeated architectural number.** Six
  lessons said `q_proj` maps 5120 → 6144. These are *gated* attention layers:
  `attn_output_gate: true`, and `Qwen3_5Attention` subclasses
  `Qwen3NextAttention` unchanged, whose `q_proj` is
  `nn.Linear(hidden, heads*head_dim*2)` — so the weight is 5120 → **12288**,
  split **per head** into 256 query + 256 gate, with **sigmoid** applied to the
  attention output just before `o_proj`. Lesson 4.14's tensor names were wrong
  too (`model.language_model.` / `model.visual.` prefixes).

- **0.5.0 gave the course a visual layer, and fixed a site-wide math bug.**
  Lesson bodies had zero visuals across 105 lessons and ~160,000 words. There is
  now a figure system (`<Figure id>` in MDX with no import, one bilingual
  registry entry per figure, four primitives, CSS-only steppers, zero
  JavaScript) with the first six figures on 1.3, 4.2, 4.4, 7.2, 9.2 and 9.3.
  The 187 callouts per locale are styled — they had only a `border-radius` and
  read as body prose. And `rehype-katex` was emitting BOTH its HTML and MathML
  renderings while `katex.min.css` was never imported, so every formula on the
  live site rendered twice; the pipeline is now MathML-only.

- **0.3.0 rebuilt the course around Qwen3.8-27B** and added tracks 8 (serving
  stacks: PyTorch, Transformers, vLLM, SGLang, TensorRT-LLM, llama.cpp, Ollama,
  MLX, Modular MAX, managed endpoints) and 9 (hardware: NVIDIA, AMD, Apple,
  Qualcomm, Cerebras, roofline, memory budgets, cost per token). 105 lessons per
  locale across 10 tracks at that release.
- The Abyssal Core Atlas redesign is **merged into `main`**, together with the
  explorer-link, 404 and gate work. `design/reimagine-all-pages` is where it was
  developed and is fully contained in `main`.
- Visual system since 0.9: **the printed star atlas** (desk/field editions),
  documented in `DESIGN.md`; the Abyssal Core Atlas (0.1–0.8) is retired.
- Explorer expression: **Signal Observatory** — a procedural instrument with
  bilingual layer labels, explicit input→output flow and selectable ports for
  all 12 library components. 0.9 rebuilt it as an armillary instrument
  (porcelain and ink-enamel plates, a gold FFN core, attention arcs weighted by
  attention) on the star-atlas tokens, with a token that steps up the axis
  every 12 s; the graphite/smoked-glass version (0.1–0.8) is retired.
- **Fitting the model to a concept render is closed, not adopted.** Chasing a
  reference silhouette cost real accuracy — it added a third residual bypass,
  and a decoder block has exactly two — and the residual gap turned out to be a
  lens mismatch rather than a geometry defect. A concept render is proportion
  and material intent, not a contract; see the invariant in `AGENTS.md`. The
  binding constraint is the stage envelope in `src/lib/three/envelope.ts`,
  asserted by `tests/transformer-scene.test.mjs`.
- **0.2.0 was deployed to production** (version `44082f2b`, 100%), tagged `v0.2.0`,
  with `v0.2.0-beta1..3` marking the staging rounds. Verified on the live site,
  not from the deploy's stdout.
- **The analytics beacon and the `www` host are resolved in the zone, not the
  repo.** On 2026-09-15 Web Analytics RUM for `llmdeepdive.com` was set to
  **Disable** (Web Analytics → Manage site), so the edge no longer injects
  `cloudflareinsights`; and a zone Single Redirect, "Redirect www.llmdeepdive.com
  to apex" (`https://www.*` → `https://${1}`, 301, query string preserved), now
  runs before the Worker. Both were verified live. Keep the `www` custom domain
  in `wrangler.jsonc`: it supplies the DNS record and certificate the redirect
  needs, which is why the dashboard warns that `www` has no proxied DNS record.
  Re-check both after any zone change — the beacon check needs browser headers:

  ```bash
  curl -s https://llmdeepdive.com/ \
    -H 'User-Agent: Mozilla/5.0' -H 'Accept: text/html' | grep -c cloudflareinsights   # 0
  curl -sI https://www.llmdeepdive.com/x?y=1 | grep -i '^location'   # https://llmdeepdive.com/x?y=1
  ```
- Product facts and non-visual constraints are captured separately in
  `PRODUCT.md`.
- The only canonical public site is `https://llmdeepdive.com/`.

## Project Environment

- Web-only Astro 7 static site: no iOS/Android app, Metro, API, database or
  Worker bindings. Cloudflare serves `dist/` as static assets.
- Use pnpm 11.17 with Node >=22.23.4; CI runs Node 22.23.5. Build with `pnpm build`
  and validate production output with `pnpm preview` in a real browser.

## Durable Decisions

- **The CSP is one `_headers` line with a hard length limit.**
  Cloudflare drops a line over 2,000 chars and the site then serves no CSP at
  all, silently, with every local gate green.
  `gen-headers.mjs` fails the build over 1,900 and `tests/rendered-html.test.mjs`
  asserts the same. Each distinct inline `<style>` costs
  ~110 chars (hashed into both `style-src` and `style-src-elem`), each inline
  `<script>` ~55. This is why the figure system ships zero JavaScript and never
  uses `define:vars` on a style block.
- **A figure is data, not markup.** One registry entry per figure serves both
  locales, so bilingual parity is a type error rather than a gate failure, and
  every number traces to `src/lib/model-facts.ts`. Figure ids may not contain a
  lab id — `bundle-budget.mjs` bills labs by substring match across `dist/`.

- **One model carries the whole course.** Qwen3.8-27B is the running worked
  example. Its numbers live in a fact sheet verified against the model's own
  `config.json`; nothing about it may be asserted from memory. It has **no
  technical report**, so training tokens, data mix, cutoff and compute are never
  stated.
- **Each derivation has exactly one owner.** Lesson 7.2 owns the KV-cache
  arithmetic, 9.3 owns the memory budget. Four parallel writers once produced
  three different budgets for the same 80 GB card; referencing beats re-deriving.
- **The Observatory shows the baseline, not the specimen.** The 3D scene models
  a uniform decoder block. Qwen3.8-27B uses that block once every four layers,
  and a fixed callout in 4.11/4.15/4.16/7.2/7.6 says so. No lesson claims the
  scene depicts the course model.
- **The site is static-only.** It deploys as assets with no Worker script or
  bindings. Progress and learner prose remain in the browser; adding a server
  would break that privacy boundary.
- **The Kimi K3 systems reference is external.**
  [Kimi K3 in C](https://github.com/FareedKhan-dev/kimi-k3-in-c) replaces Colibrì
  as the reference on the home page and in the explorer. Lesson 7.12 explains
  expert/trunk streaming and the distinction between process RSS, disk capacity
  and generation speed in both locales, using upstream revision `ac1584a`.
  The engine and checkpoint remain external; measurement guidance is in
  `docs/agents/reference.md` under **External Systems Reference**.
- **A review sweep is worth more than another gate.** 0.6.0's nine fresh-context
  readers found thirty-odd real defects — wrong arithmetic, a wrong float format,
  forbidden claims, an ownership violation — across a corpus where every gate was
  green. Gates prove format. Only a reader with fresh context proves truth, and
  the cheapest version is one reader per track, reporting findings rather than
  editing, with every finding re-verified against a primary source before a fix.
- **Green gates are not evidence of a working feature.** All ten gates passed
  while 21 of the explorer's 26 lesson links 404'd. Any feature whose
  correctness depends on a value matching something else (a lesson id, a route,
  an anchor) needs a gate that resolves it against the real artefact.
- **Explorer lesson hrefs are resolved at build time** from the content
  collection, not constructed in the browser from a bare id. A lesson URL needs
  its track segment, which only the corpus knows.
- **Release security belongs in CI.** Third-party actions and build tools are
  pinned, Gitleaks scans full history, dependency audit blocks high-severity
  findings, and the rendered-site test independently verifies CSP hashes.

- Use the star chart and the instrument to encode real curriculum, model, and
  evidence relationships; graticules and stars are never wallpaper.
- Preserve static byte-identical HTML. Headings and body text use system font
  stacks (`src/styles/tokens.css`), whose metrics vary by machine, so keep the
  forced wide-font render sweep.
- Core explorer content is server-rendered. Three.js remains an optional, lazy
  enhancement behind WebGL detection.
- English and pt-BR surfaces are equivalent, including technical fact values.

## Known Pitfalls

- **I deferred a correct review finding because I could not verify it, and the
  primary source was one fetch away.** A code review said the query projection
  was 12288, not 6144. The plan recorded it "unresolved" on the grounds that the
  model could not be inspected — but `config.json` and the reference
  implementation are both public and fetchable, and they settled it in two
  requests. The working fact sheet had even flagged those shapes as *derived*,
  with "spot-check safetensors index before quoting shapes". **When a finding is
  about a published artefact, go and read the artefact.**
- **Correcting one number is never one edit.** Changing 6144 → 12288 rippled
  through six lessons in two locales: prose, display math, quiz options, quiz
  explanations, teach-back model answers, a safetensors listing, and an
  activation-memory chain (29,700 → 35,800 → totals → KiB → GiB → "eighteen"
  spelled out in words). Nine review rounds were needed to find them all; a
  `grep` for the digits missed the spelled-out forms.

- **Astro scopes component CSS with `:where()`, which adds ZERO specificity.**
  `.prose :global(ol)` at (0,1,1) silently beat a figure's own `.fig-flow`
  (0,1,0) and rendered every flow diagram as a vertical prose list. Figure list
  roots double their class. Related: `display: revert` rolls back to the
  user-agent origin (block), NOT to a lower-specificity author rule — the first
  fix for this did nothing.
- **A green build says nothing about whether a figure is visible.**
  `.figure__panel { display: none }` applied unconditionally while the rules
  that restore it only exist when a figure has steps. Every single-panel figure
  had correct markup, correct geometry and correct path data, and rendered
  nothing. Only opening the page found it.
- **Set a budget from a measurement, never a guess.** The CSS budget was first
  written at 40 KB against a real 58.9 KB, failing all 210 routes on its first
  run.
- **A review finding is a hypothesis.** The plan asserted the `/explore/` poster
  was broken in light mode; the stage is `var(--abyss)`, dark in both themes, so
  "fixing" its hex to `var(--accent)` (light-mode `#007687` on `#061a2b`) would
  have introduced the bug it claimed to remove.

- **A bare `$` before a digit becomes inline math.** `remark-math` swallowed
  `$0.45 … $3.20` into garbled KaTeX and no gate noticed; only rendered HTML did.
  Write `USD 0.45`.
- **Green gates prove format, not truth.** Every content gate passed over a
  dimensionally invalid equation, a 32× gain called "tenfold", and three
  conflicting memory budgets. Prose correctness needs an independent reader with
  fresh context, not another gate.
- **Publisher DOIs return 403 to scripts** while resolving fine in a browser.
  Check with a browser user agent before "fixing" a citation as dead.
- **`>=` is not a pin.** `nanoid: '>=3.3.18'` resolved to a major bump that
  postcss does not expect; use `^3.3.18`.

- A dev server that survives a branch switch can retain stale Astro scoped CSS
  while serving fresh markup. Validate branch-wide visual changes with a fresh
  production build and preview.
- **A route that exists as a directory is not a page.** `existsSync('dist/lessons/')`
  is true because the folder holds track subfolders, while `/lessons/` serves
  nothing. The first draft of the link gate passed for exactly this reason.
- **The benchmark's tail is mostly this machine.** Nine routes reported over the
  50ms budget; an interleaved A/B against nine passing routes gave p95 64.6 vs
  63.3 ms, and an immutable hashed asset showed the same tail. Confirm an
  over-budget route before believing it, and check the control asset first.
- **Do not run an automated agent session and hand edits in this repo at the
  same time.** A concurrent session repeatedly reset the tree to HEAD and
  stashed in-flight work; recovery was `git show 'stash@{0}:<path>' > <path>`
  file by file.
- Three.js sprites must not derive screen-space scale from a hidden, zero-height
  canvas. Wait for a real canvas measurement and respond to container resize.
- A component selector without a corresponding marker silently breaks the
  explorer's choose→inspect contract. Keep marker coverage asserted against the
  full library, including mechanism aliases such as KV cache→attention.
- A merged fix is not a deployed fix. Compare Wrangler's live version before
  and after staging deploys, then exercise the CTA in a cache-busted browser.
- A documented gate is not a CI gate until the workflow calls it. Graph,
  citation and contrast checks were documented but omitted until 0.1.
- **Some behaviour belongs to the edge, not the build, and no local gate can
  reach it.** Two shipped in 0.2.0 and only a live request found them: the
  locale `404.html` was shadowed by its own directory form under
  `auto-trailing-slash`, and the zone injects an analytics beacon that exists
  in no build artefact. Both are written up under Cloudflare in `AGENTS.md`.
  When a change's outcome is decided by the asset router or the zone, the
  staging canary *is* the test — treat a green build as saying nothing.
- **Cache-busting is part of the canary.** The first post-deploy header check
  read a cached edge response and reported a fix as missing that was actually
  live. Every canary request carries a unique query string.
