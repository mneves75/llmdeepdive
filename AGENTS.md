# AGENTS.md — llmdeepdive.com

How to work in this repo. Read before non-trivial changes. `CLAUDE.md` points here; detailed architecture, edge, metadata, and external system contracts live in [docs/agents/reference.md](docs/agents/reference.md).

## What this is

A free, open-source, bilingual (EN + pt-BR) interactive course on large language models in three parts: how a model works (tracks 0–13), agent systems (tracks 14–25), and AI engineering in production including in-browser models (tracks 26–34, backed by `examples/qwen-local-lab/`), plus `/roadmap/` (239 lessons per locale, 273 zero-JS figures). Static site on Cloudflare Workers, MIT licensed.

## Commands

```bash
pnpm install --frozen-lockfile
pnpm dev                 # astro dev
pnpm build               # static output to dist/
pnpm typecheck           # astro check --minimumSeverity error, 0 errors required
pnpm lint                # ast-grep scan; no-explicit-any is error-severity
pnpm models:check        # EveryState TLA+ specs, bug controls & TS reducer conformance
pnpm test                # node --experimental-strip-types --test "tests/**/*.test.mjs"
pnpm content:parity      # EN/pt-BR lesson + track parity, incl. structural metadata
pnpm content:stubs       # no TODO/TBD/Lorem, word floor
pnpm content:graph       # prerequisite ids resolve, no cycles
pnpm content:citations   # citations present or reason given
pnpm content:assets      # every referenced asset exists
pnpm content:figures     # every <Figure id> resolves; both locales; labels differ; 100% triage-ledger coverage
pnpm content:excerpts    # every `# file: examples/...` code block matches that file verbatim
pnpm links               # every internal link in dist/ resolves (runs in build)
pnpm a11y:contrast       # accessible contrast ratios; neutral dark grounds/inks
pnpm graphics:check      # 2,616 desktop/mobile rendered figure frames & LayerMap
pnpm render:check        # Chromium/WebKit/Firefox checks (needs `pnpm build` + Playwright browsers)
pnpm verify:learning     # lesson-completion record in Chromium and WebKit (needs `pnpm build`)
pnpm budget              # per-route 13 KB initial JS / 70 KB CSS budget
pnpm privacy             # no machine path, account subdomain or unknown email
pnpm audit --audit-level=high
pnpm bench --target staging --iter 20   # needs BENCH_STAGING_URL, or --base <url>
pnpm deploy:staging
pnpm verify:live --target staging       # what edge serves == dist/; run --self-test after harness changes
```

`--target staging` reads its URL from `BENCH_STAGING_URL` (staging has `workers_dev: false` and no public route). `production` and `local` are fixed; `--base <url>` overrides any of them.

For `examples/agent-engineering/` (`uv` project): see [docs/agents/reference.md](docs/agents/reference.md#agent-engineering-tracks--examples-project).

## Package management

- **Use `pnpm` exclusively.** Never use `npm install`, `yarn`, or `bun install`.
- Setup / CI: `pnpm install --frozen-lockfile` · Add: `pnpm add [-D] <pkg>` · Run: `pnpm <script>`.
- Commit `pnpm-lock.yaml`, never hand-edit it; never commit or edit `node_modules/`.

## Verification & parallel work

- Visual changes require inspecting rendered desktop/mobile screenshots (and multi-angle 3D / video playback for motion).
- **Test-addition gate:** measure target complexity first with `cccc --no-cache --min 0 <path>`. Add a test only if cognitive score > 5 or the code contains a regex. When pruning tests, record the baseline and identify the retained check or why the old one cannot catch a regression.
- **Parallel sessions:** concurrent content sessions must **not** run `pnpm build` (they collide on `dist/`). Give each session disjoint track directories and run `pnpm build` once at the end.
- **Benchmarks (`scripts/bench.mjs`):** distinguish **server** latency (observed minus TCP RTT, gated < 50 ms p95) from **wire** latency (~40 ms São Paulo→edge). Run `--self-test` after modifying the harness.

## Engineering principles

- **No backward compatibility:** remove obsolete paths outright (no shims, fallbacks, or migration layers).
- **Simplest implementation that meets current requirements:** no speculative abstractions or indirection.
- **Grow in layers:** smallest working end-to-end version first; never trade a working product for unfinished complexity.
- **Modular separation of concerns; prefer existing dependencies** (check docs/types before hand-rolling — e.g. native `<dialog>`, `<nav popover>`); make long-term architectural choices rather than stopgaps.

## Non-negotiable invariants

1. **No HTML is ever personalised.** Every page is byte-identical; learner progress lives only in `localStorage` (`ldd:complete:<locale>:<id>`, `ldd:last:<locale>`), applied after render by `progress-client.ts`.
2. **Nothing a learner writes leaves the browser.** Static-only site: no API, no DB, no server-side state (structural privacy promise). Client UI state lives in explicit reducers under `src/lib/machines/`, backed by TLA+ models in `docs/models/`.
3. **A missing translation fails the build.** Astro i18n `fallback` is deliberately unset; `pnpm content:parity` gates parity.
4. **Three.js is never on the critical path.** Dynamic `import()` behind `IntersectionObserver`, WebGL check, and `.catch()`. Poster renders first; one `Stage` / WebGL context per page. Cancel cleanly via Navigation API `navigate` (never `beforeunload`). Signal Observatory (`COMPONENTS` ports/drawer/links) and 3D Sky geometry/envelope rules are in [docs/agents/reference.md](docs/agents/reference.md#signal-observatory--3d-sky-contracts).
5. **No `any`.** Use `unknown` + type guards (`pnpm lint` runs `ast-grep scan` and fails CI).
6. **CSP lives on one `_headers` line under 2,000 chars (`gen-headers.mjs` fails at 1,900).** Cloudflare silently drops lines > 2,000 chars. Never use `define:vars` on `<style>`/`<script>`; keep `<script>` data-free reading `data-*`; keep the cross-document view-transition opt-in `<style>` inline and first in `<head>`.

## Content, bilingual & figure rules

- Study paths derive their counts and entry lessons from the localized corpus. Keep the five-minute filter tied to `SHORT_READ_MINUTES` and `readingMinutes` in `src/lib/content.ts`. Filtering must preserve the complete lesson list for progress counts and work without JavaScript.
- Use `ContinueLesson.astro` on the home page, tracks index and roadmap. Show guidance until the browser validates a last lesson for the current locale. Lab shortcuts target `#lab-heading` on the localized lesson.

- Lessons live at `src/content/lessons/{en,pt-br}/<track>/<id>.mdx`; voice and authoring rules live in `docs/WRITING.md`. Structure: **concept → analogy → optional lab → teach-back (≥80 chars & ≥15 words) → quiz**.
- **pt-BR translation & shared English terms:** write real Portuguese, not machine translation. Keep industry-standard English terms in English inside Portuguese prose (`scripts/content-figures.mjs` `SHARED_TERMS`: `embedding`, `attention`, `fine-tuning`, `softmax`, `token`, `query`, `key`, `value`, `prefill`, `decode`, `cache`, `transformer`, `batch`, `prompt`). Course structure terms translate: *track* → *trilha*, *lesson* → *aula* (`content:parity` fails on `"track"` or `"lição"` outside code spans).
- **Numbers & prices:** localise numbers in prose (`262.144`, `1,5 MiB` in pt-BR), never inside `$…$`/`$$…$$` (except `\text{…}`). **Never write a bare `$` before a digit** — `remark-math` parses it as math; write `USD 0.45`.
- **Figures (`<Figure id="…" />`):** use in MDX with no import (`src/lib/figures/<track>.ts`). **SVG draws geometry, HTML holds every string** (pt-BR is 15–25% longer and SVG `<text>` does not wrap). Run `pnpm content:figures` to verify registry resolution, locale parity, and triage-ledger coverage; a human reader pass is still required for factual accuracy.
- **Math:** `rehype-katex` with `output: 'mathml'` only (never import KaTeX CSS, never emit `<annotation>` TeX in HTML).
- **Single numeric sources of truth:** Qwen3.8-27B in `src/lib/model-facts.ts` (has no technical report — never invent training-token counts, dataset composition, cutoff, or compute; keep `LLAMA_CPP_QUANT_BENCH` distinct from Qwen); Part 3 in `src/lib/engineering-math.ts`; Track 34 Qwen3-0.6B in `src/lib/browser-lab-facts.ts`; lesson 7.4 in `src/lib/sampling-math.ts`.
- **Labs:** `lab: { id, kind, budgetKb }`; server-render defaults matching the lesson's worked numbers via `src/lib/lab-math.ts` + `src/lib/lab-form.ts`; use `type="text" inputmode="decimal"` (never `type="number"`).

## Cloudflare & release essentials

- **Static assets only:** no `main` Worker script or bindings in `wrangler.jsonc`; every `env.*` must re-declare the full block (`assets` is not inherited); Smart Placement stays off.
- Run `wrangler` and `vite` under Node, never Bun. Keep staging isolated with empty routes and crons. After live verification, confirm that its `workers.dev` endpoint and preview URLs are disabled.
- `wrangler deploy` exits 0 with empty stdout in non-TTY: verify via `wrangler versions list` + `pnpm verify:live --target staging|production`.
- Keep `src/pages/404.astro` + `src/pages/pt-br/404.astro` and `finalize-dist.mjs` literal `<locale>/404.html` handling; never set `Cache-Control: no-transform` on HTML; keep Cloudflare RUM disabled (`auto_install: false`).
- Full Cloudflare, Speculation Rules, Speed Brain, SEO/JSON-LD/OG cards, and External Systems details (Kimi K3 in C, TensorFold, oMLX, ANEMLL Forge TP2, MoE handbook, pinned versions) live in [docs/agents/reference.md](docs/agents/reference.md).

## Docs

Read `MEMORY.md` when opening the repo (the newest entry under Current Direction, then Project Environment, Durable Decisions and Known Pitfalls; older Current Direction entries are release history to search when a past decision matters), `DESIGN.md` before visual work, `PRODUCT.md` before product copy, `docs/WRITING.md` before lesson prose, `SECURITY.md` for disclosure/credential runbooks, and [docs/agents/reference.md](docs/agents/reference.md) for deep technical contracts.
