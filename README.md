# [llmdeepdive.com](https://llmdeepdive.com/)

A free, open-source, bilingual course on how large language models actually
work — from *what is a parameter?* through efficient inference — and on how to
build agent systems around them that hold up: durable state, tool protocols,
security, isolation, memory, human approval, evaluation and recovery.

**English and Brazilian Portuguese. No accounts, no paywall, no tracking.**

---

## Why this exists

Most LLM explainers stop at the analogy. This one keeps going: every empirical
claim carries a paper and a year, every lab computes real numbers rather than
mocking them up, and the places where the field's public numbers *don't*
reconcile are stated as such instead of being smoothed over.

The pedagogy is Feynman's, applied literally. Each lesson runs:

1. **Concept** — the actual mechanism
2. **Analogy** — the same idea in plain language
3. **Lab** — hands-on, computing real values
4. **Teach-back** — you explain it, then compare against a model answer
5. **Quiz** — with an explanation of *why* the answer is right

Lessons are written for a first-year university student in any field (no
programming assumed, school maths only): every new term is defined where it
first appears, a worked case with small numbers comes before the general
formula, every code block is preceded by a plain-words line, headings name the
question each part answers, and the first mention of another lesson links to it.
The depth stays: the maths and the numbers are all there, after the example
rather than instead of it. [`docs/WRITING.md`](docs/WRITING.md) is the standard
every lesson is written and reviewed against.

A lesson counts as complete only when your teach-back is substantive **and**
the quiz is right. Clicking "reveal" is not learning: each explanation opens
only once you have answered its question correctly, and a wrong check tells
you which questions to look at again. Finished lessons are marked on the track
pages — read from your browser, so the pages themselves stay identical for
everyone and nothing is sent anywhere.

## Choose a starting point

The [home page](https://llmdeepdive.com/#study-paths) compares three paths.
Choose a map to explore its first track, or open the lesson below it to start reading.

| Goal | Tracks | Lessons | First lesson |
| --- | ---: | ---: | --- |
| Understand models | 14 | 131 | 0.1 · What is a language model, really? |
| Build agents | 12 | 60 | 14.1 · When a Workflow Needs an Agent |
| Run AI systems | 9 | 48 | 26.1 · Stateless LLM APIs & Conversation State |

On [Learning tracks](https://llmdeepdive.com/tracks/), choose **5 min or less**
for a short reading or **Interactive labs** to jump directly to an exercise.
Both filters work without JavaScript. Reading times exclude exercises and vary
by language. Choose **All lessons** to see the full syllabus again.

With local storage enabled, the home page, tracks index and
[roadmap](https://llmdeepdive.com/roadmap/) offer a link back to the last
lesson you opened in that language on this device.

## Figures

Diagrams are data, not pictures. A lesson writes `<Figure id="…" />` and one
registry entry serves both languages, so a missing Portuguese label is a type
error rather than something a reviewer has to notice. Nothing is rasterized:
every figure is HTML and inline SVG, so it responds to light and dark, scales
with your browser's text size, is selectable and searchable, and costs no
JavaScript at all — the step-through figures switch with plain radio inputs, so
they work with the keyboard and would work with scripting disabled.

Every number in a figure comes from the same fact sheet the prose does. A figure
that disagreed with its own lesson would be worse than no figure.

## The Anatomy Explorer

Follow one short phrase through tokenization, context and next-token prediction.
The walkthrough uses an illustrative vocabulary and probabilities and works with
the keyboard or touch, including when JavaScript is disabled.

Below it, rotate and inspect one decoder block built as an armillary instrument on a single axis.
Porcelain embedding and LM-head plates, ink-enamel decks with engraved dials,
attention drawn as arcs that thicken with the attention weight, one gold
feed-forward core and porcelain side meridians for the two residual bypasses
make the architecture read as a scientific instrument rather than a stack of
coloured boxes; every 12 seconds a token climbs the axis, pausing at each layer.
Twelve numbered ports keep every library component selectable. With JavaScript
disabled, the component index links directly to the corresponding lessons. Each opens through five lenses:
maths, architectural differences, a token's journey, **how it fails**, and
where it sits in the stack.

It doubles as the course map: clicking a component takes you to the lessons
that teach it. Those destinations are resolved against the real bilingual
lesson corpus during the build, so a stale or incomplete lesson id cannot ship.

The live explorer is available at
[`llmdeepdive.com/explore/`](https://llmdeepdive.com/explore/).

## Stack

| | |
|---|---|
| Astro 7 (`output: 'static'`) | no adapter — `dist/` is served directly |
| Cloudflare Workers Static Assets | static assets only; no Worker script or bindings |
| Minimal CSS reset + hand-written tokens | `light-dark()` theming; "Auto" needs zero JavaScript |
| System display & reading stacks | zero webfont network transfer (`docs/adr/0002` superseded) |
| CSS view transitions + scroll-driven animation | the motion layer; no script, off under reduced motion |
| Three.js 0.187 (`WebGLRenderer`) | one long-lived stage, procedural geometry, lazy-loaded |
| Pagefind | per-language index, fetched on first keystroke |
| satori + sharp | build-time social cards; static Mona Sans cuts bundled into the build |

Geometry, labels and signal paths are generated in code, not shipped as a model:
the whole 3D explorer costs tens of kilobytes rather than the tens of megabytes
a GLB-based one would.

## Search and sharing

Every indexable page carries a canonical URL, English/Portuguese alternates, a
sitemap entry (corpus-dated where lesson or track dates apply), one JSON-LD graph (`WebSite`, `Organization`,
`AboutPage`, `Person`, `BreadcrumbList`, `Article`, depending on the page) and its own 1200×630 social card, all built
from the same content collections as the page. `/llms.txt` indexes every lesson
in both languages for agents. Formulas ship as MathML without their TeX source,
so search snippets quote the sentence, not the markup. The contract, and the structured-data types this
site deliberately does not use, are in `AGENTS.md` under **Search metadata**.

## Current scale

478 lessons live (239 English, 239 Portuguese) across 35 tracks in three parts,
with 273 zero-JS animated figures (238 of 239 lessons) and full parity enforced
by the build. Part one, tracks 0–13, is how a model
works. Tracks 0–7 carry the model from first principles
to efficient inference; track 8 covers the serving stacks that run it (PyTorch,
Transformers, vLLM, SGLang, TensorRT-LLM, llama.cpp, Ollama, MLX, Modular MAX)
and track 9 the silicon underneath (NVIDIA, AMD, Apple, Qualcomm, Cerebras).
Every mechanism is worked through one real model, Qwen3.8-27B. Track 10 steps
beyond text: how video models turn frames into tokens (with Qwen3-VL as the
reference system) and the JEPA family of world models (I-JEPA, V-JEPA 2 and
2.1, VL-JEPA), read from the papers themselves.

Tracks 11–13 are hands-on: the Mac Studio
Ultra with MLX, mlx-lm and MLX serving (`mlx_lm.server`, mlx-serve, TensorFold, oMLX); NVIDIA's
DGX Spark and DGX Station with the CUDA programming model and stack; and
llama.cpp in depth (ggml backends, making a GGUF, `llama-server`, `llama-bench`,
speculative decoding and RPC). Every command was run against a pinned release
where the hardware allowed; CUDA code is checked against NVIDIA's guides.

Part two, tracks 14–25, is building agent systems: when a workflow needs an
agent, durable state and replay, tool contracts and a bounded raw MCP
implementation, security and trust boundaries, sandboxed execution, computer
use against a synthetic legacy portal, memory and context, human approval and
durable pauses, bounded self-correction, multi-agent systems and A2A,
trajectory evaluation, resilience, and a capstone. One fictional purchasing
assistant is built across all twelve tracks in
[`examples/agent-engineering/`](examples/agent-engineering/), a Python project
whose tests CI runs on every change: every code block a lesson calls runnable
is checked against that project by `pnpm content:excerpts`. nothing there needs an API key, a model or a paid service; commands that need
KVM, a Slack workspace or a cloud account are labelled as not run by CI.

Part three, tracks 26–34, is AI engineering in production: stateless APIs, SSE
streaming and constrained structured outputs, document ingestion and hybrid
BM25 + HNSW + RRF search, production RAG architectures, retrieval and judge
evaluation (`rag-eval` lab), RAG tenant security and EU AI Act / OWASP / NIST
governance, end-to-end latency budgets and multi-layer caching (`ai-system-budget`
lab), LLMOps and managed-vs-self-hosted economics, multimodal/voice/system
defense (including discrete masked and block text diffusion in lesson 33.2),
and Track 34 — running Qwen3-0.6B completely inside one browser tab with
[`examples/qwen-local-lab/`](examples/qwen-local-lab/), whose reproducible npm
vendor rebuild, single-file build, and worker/Python tests run in CI.
Lesson 7.6 adds a `kv-whatif` lab that combines four KV-cache design axes (KV heads,
attention layers, cache precision and context) and a table of KV cache per token for
seven models, each row read from its pinned `config.json`.
Lesson 7.4 adds an interactive next-token `token-sampling` lab (temperature, top-k,
top-p and min-p), the home page adds a zero-JS 5-stage forward-pass pipeline
walkthrough, and a bilingual [`/roadmap/`](https://llmdeepdive.com/roadmap/)
maps all 35 tracks into 16 progressive levels, a 100-day accelerated path,
portfolio blueprints, and production defense drills.

Each lesson is a course player: the track's syllabus with reading times and
completion stars, a step list for the lesson's loop, a reading gauge, and a
"continue where you left off" link on the home and track pages. All progress
is read from the browser after render; every visitor gets the same HTML.

## Systems reference

The Kimi K3 case is grounded in
[Kimi K3 in C](https://github.com/FareedKhan-dev/kimi-k3-in-c), an external C99
CPU inference engine that loads native MXFP4 experts on demand and streams the
dense trunk within a configurable memory budget. Lesson 7.12 explains the
storage/RAM tradeoff with revision-pinned architecture and measurement sources.
The engine and checkpoint remain external to the site; a low process RSS does
not remove their disk requirements or establish interactive speed on a laptop.

The native Metal and CUDA 13 serving case studies in lessons 7.5, 11.4, 11.5,
and 12.5 reference [TensorFold](https://github.com/ashhart/TensorFold/tree/v1.2.1)
(`v1.2.1`), an Apache-2.0 Zig inference engine covering external DFlash2
speculative decoding verified against `--no-drafts`, retained prefix caching and
deterministic context compaction (`--compact-at`), paired two-Mac Thunderbolt 5
and MCDMA serving (`--speed-up`), and admission/loop guards (`--thinking-budget`,
`--loop-guard`).

Lesson 11.4 (with cross-references in lessons 7.5 and 8.9) adds
[oMLX](https://github.com/jundot/omlx/releases/tag/v0.8.5) (`v0.8.5`, Apache-2.0,
carrying the `v0.8.5rc1` updates plus Qwen4 MoE), a menu-bar and CLI Apple Silicon
inference server combining native MLX continuous batching and two-tier RAM + SSD
prefix caching with an experimental day-0 Hugging Face Transformers engine on
[PyTorch 2.15.0](https://github.com/pytorch/pytorch/releases/tag/v2.15.0) MPS
(`Settings > Integrations > Transformers`), M5 Ultra MLX speculative decode
speedups across Qwen3.6, Qwen3.8-27B, DeepSeek V4.1 Flash, and GLM-5.3-Flash,
direct FP4/FP8 loading for ERNIE 5.5 Flash Preview, and in-place 8-bit `affine8`
KV cache quantization for Inkling 2 (`41.4 GB` vs `57.1 GB` across four ~245K
sessions on a 64 GB M5 Pro).

Lesson 11.6 (with cross-references in lessons 7.5, 9.6, 9.9, and 11.5) adds the
MIT-licensed [ANEMLL Forge TP2](https://github.com/Anemll/anemll-forge/blob/1f6005666a5e2a7b0e147d9613431319aa2edb08/docs/papers/tp2-two-mac/paper.md)
case study (`1f600566`): splitting quantized Forge C1 Qwen3.8-27B across two
Apple M6 Mac minis (170 GB/s each) over RDMA with a GPU+ANE hybrid runtime,
covering shared-bus limits, process isolation against the 1.7× idle Thunderbolt
socket slowdown, Hadamard block alignment, draft-model placement, and unified
memory accounting.

## Develop

```bash
pnpm install
pnpm dev
```

Full local gate:

```bash
pnpm build && pnpm typecheck && pnpm lint && pnpm models:check && pnpm test
pnpm content:parity && pnpm content:stubs && pnpm content:graph
pnpm content:citations && pnpm content:assets && pnpm content:figures
pnpm a11y:contrast && pnpm budget && pnpm privacy && pnpm audit --audit-level=high
pnpm exec playwright install chromium webkit firefox && pnpm render:check
pnpm graphics:check && pnpm verify:learning
```

The [graphics audit](docs/audits/graphics.md) explains how to reproduce the model samples and exercise every figure step in both languages; [invariants and proofs](docs/audits/invariants-and-proofs.md), [layout shifts](docs/audits/layout-shifts.md), and the [UI-SDK evaluation](docs/audits/ui-sdk-review.md) document the formal models, property tests, zero-CLS verification, and native-primitive trade-offs. CI runs the same checks plus a full-history Gitleaks scan.

Before adding a test, measure the target with
[`cccc`](https://github.com/moznion/cccc), using `cccc --no-cache --min 0 <path>`.
New tests cover code with cognitive complexity above 5 or code that contains a
regular expression. See `AGENTS.md` for the existing-test policy and
`progress.md` and `tests.json` for the pruning evidence.

`pnpm privacy` is the other half of that scan. Gitleaks looks for credentials;
this looks for the things a public repo leaks that are *not* secrets — an
absolute path from someone's machine, an account-specific deploy subdomain, an
email address that is not the project contact — across both tracked files and
commit metadata, because a name in a commit's author field is exactly as public
as one in a file.

Those rules describe shapes, not names, deliberately: a gate that hardcoded the
names it forbids would publish that list to everyone who clones the repo. To
also forbid specific client, project or tooling names, set
`PRIVATE_REFS_NAMES` — a comma-separated list — in your shell and as a CI
secret. When it is unset the check says so rather than passing quietly. Keep
that list to distinctive names: entries that are also ordinary English words
will match the prose and the gate will be turned off rather than fixed.

### Staging resources

This checkout deploys static assets only: `wrangler.jsonc` has no Worker script, D1 binding,
cron or queue consumer. The former `llmdeepdive-staging` D1 was an unused resource for this
architecture and is intentionally absent after the 2026-10-26 cleanup. Keep its archive only
for separately authorized recovery; a static release must not recreate it or add a database.
There is no staging D1 UUID to replace and no database migration step. Confirm the deploy
dry-run still reports assets with no bindings. Run the `mneves-security` deploy gate on the
exact release commit before any deployment; the existing live checks remain required.

Staging deploys with `pnpm deploy:staging`. Its default configuration has no
routes, schedules or public previews. For a release, use a temporary endpoint
on the staging Worker, set `BENCH_STAGING_URL` and confirm the active version
with Wrangler. Check what the edge serves with the commands below. After
production verification, disable the temporary endpoint and confirm that
preview URLs and schedules remain off.

```bash
pnpm verify:live --target staging      # needs BENCH_STAGING_URL, or --base <url>
pnpm verify:live --target production
pnpm verify:live --target staging --self-test   # must catch every injected defect
```

It requires every `dist/` file byte-identical on the target, the generated CSP,
the `Speculation-Rules` header and the rule set's media type,
Brotli, the localized 404 pages, the `www` redirect on production, and a real
click from the explorer's “View lesson” to a rendered lesson in Chromium,
WebKit and Firefox at the current version, with no page error, CSP violation or
explorer error.

## Performance

The gate is **server p95 < 50 ms** on every route, measured against the deployed
edge. `scripts/bench.mjs` reports server time and wire time separately, because
conflating them is how a benchmark starts lying:

```bash
# Staging has workers_dev: false by default; supply a temporary staging host when benchmarking staging.
export BENCH_STAGING_URL="https://staging.example.com"
pnpm bench --target staging --iter 20
pnpm bench --target staging --self-test   # exits 0 only when every route fails the injected budget
```

`--self-test` forces an impossible budget and requires every route to fail. A
gate that has never been seen red is not a gate.

## Contributing

Translations are the most valuable contribution — a missing one fails the build
by design. See [CONTRIBUTING.md](./CONTRIBUTING.md), and read
[AGENTS.md](./AGENTS.md) before non-trivial changes.

## Licence

[MIT](./LICENSE). Asset provenance in [NOTICE.md](./NOTICE.md).
