# 0.24.0 — Visual Execution Artifacts & Notion-Grade Editorial Studio

Owner strategy (2026-12-01): re-evaluate the entire 35-track, 239-lesson bilingual course around a **concise text + visual execution artifacts** model — learning visually like a **motion graphic in article format**, straight to the point without lecture bloat, elevated with **Notion-grade editorial design** and grounded in empirical instructional research rather than assumptions.

---

## Baseline (measured from raw repository state on `v0.23.0`)

| Metric | Measured baseline |
|---|---|
| Bilingual corpus | 35 tracks · 239 lessons per locale (478 MDX files) |
| Total prose (EN, excluding code fences) | 298,720 words (avg 1,250 · median 1,210 · p90 1,522 · max 2,766) |
| Lessons with only 1 figure | 226 / 239 (94.6%); 11 have 2, 1 has 3, 1 has 0 |
| Figures total / stepped vs single-panel | 251 total · 196 stepped (78%) · 55 static single-panel (22%) |
| Figure primitives available | 4 (`flow` 169, `plot` 38, `stack` 36, `grid` 8) · **0 live execution-trace artifacts** |
| Longest unbroken prose runs (no figure/code/callout) | Track 7 (1,334 w), Track 10 (1,227 w), Track 11 (1,118 w), Track 13 (1,077 w), Track 6 (1,056 w), Track 24 (1,002 w) |
| Worst per-route render-blocking CSS | **71.5 KB / 72.0 KB** (`0.5 KB` headroom — `Figure.*.css` 43.4 KB + `Base.*.css` 26.7 KB + `ConstellationChart.*.css` 3.0 KB) |
| CSP `_headers` line | 505 chars / 1,900 limit · 1 inline script hash · 1 inline style hash |
| Unit tests | 352 / 352 passing |

---

## The four deeper questions (before rewriting anything)

### 1. What would a top practitioner do here that wasn't asked?

A principal learning designer (Distill.pub / Bartosz Ciechanowski / Notion editorial systems caliber) would **refuse** to merely shorten paragraphs or slap decorative motion on 239 pages. They would solve four structural defects first:

1. **Build a first-class AI Execution Trace primitive (`trace`) — not more box-row flowcharts.** Currently 67% of all figures are `flow` (a row of text boxes). A learner watching how an AI *executes* needs to see real state frames: the input prompt, tokenized stream, probability bars, JSON tool-call contract, guard refusal, prefix-cache hit, or RRF fusion score — with **only the mutated lane spotlighted per frame** (Mayer's Signalling + Segmenting principles) and a **functional subgoal header** on every frame (Margulieux & Catrambone's subgoal-labeled worked examples).
2. **Give every stepped figure zero-JS filmstrip controls and a Notion-grade Artifact Studio frame.** Today's steppers have flat top tabs and no frame progression affordance (`01 / 04`, `← Previous` / `Next frame →`, progress rail). Pure HTML `<label for="fig-id-N">` controls inside each panel turn every stepped figure (196 existing + 20 new = 216+ multi-frame motion artifacts across all 35 tracks) into a learner-paced motion storyboard with **0 bytes of JavaScript** and **0 CSP hashes**.
3. **Add a scan-first Notion-style Artifact Jump Strip at the top of every lesson (all 478 pages) and artifact badges on every track index.** A visual learner who wants to go *"direto ao ponto, sem enrolação"* currently hits 400–900 words of prose before seeing their first visual. Deriving an automatic, zero-drift **"Visual artifacts in this lesson"** jump bar from the real MDX `<Figure>` tags + `lab` frontmatter lets any learner jump straight to every visual artifact and interactive lab in 1 click, then read only the prose they need.
4. **Recover CSS budget headroom *before* shipping new design primitives.** Lesson 0.1 sits at `71.5 KB / 72.0 KB` because Astro appends scoped `.astro-xxxxxxxx` classes to 122 selectors inside `Lesson.astro`. Extracting `Lesson.astro`'s stylesheet to plain `src/styles/lesson.css` (the exact pattern `prose.css`, `lab.css`, and `figure.css` already follow) reclaims kilobytes of real headroom so the upgraded Artifact Studio and `trace` primitive stay comfortably below the 72 KB ceiling.

### 2. What is the rawest material they would start from?

Not summaries or opinions about the course, but the raw artifacts themselves:
- All 478 lesson MDX bodies (`src/content/lessons/{en,pt-br}/`) measured directly for unbroken prose spans, figure counts, and lab distribution.
- The actual figure renderer and data schema (`src/lib/figures/types.ts`, `src/components/Figure.astro`, `src/components/FigureBody.astro`, `src/styles/figure.css`).
- The built CSS chunks in `dist/_astro/` (`71.5 KB` worst route) and CSP header rules (`dist/_headers`, `scripts/gen-headers.mjs`).
- Verified numerical sources of truth (`src/lib/model-facts.ts`, `src/lib/sampling-math.ts`, `src/lib/engineering-math.ts`, `src/lib/browser-lab-facts.ts`) so zero numbers are invented in any execution trace.
- Primary empirical studies on multimedia learning, segmenting, worked examples, and subgoal labeling.

### 3. Which specific methods and tools?

- **Cognitive Theory of Multimedia Learning (CTML) & Cognitive Load Theory (CLT):**
  - *Segmenting Principle* — Rey et al. (2019), *Educational Psychology Review* 31(2), 389–419 (meta-analysis of 56 studies, 88 comparisons): learner-paced segmented multimedia yields small-to-medium positive gains ($d \approx 0.40$) for both retention and transfer while lowering subjective cognitive load — and crucially benefits **high-prior-knowledge** learners even more on retention (preventing the expertise-reversal penalty for technical readers while helping non-technical learners).
  - *Instructional Animation Scope* — Höffler & Leutner (2007), *Learning and Instruction* 17, 722–738 (26 studies, 76 comparisons): animation outperforms static diagrams specifically when **the change between states** is the concept being taught. Therefore `trace` animates `data-changed="true"` rows on step change (`<= 1.5 s`, non-looping, instant end state under `prefers-reduced-motion: reduce`).
  - *Subgoal-Labeled Worked Examples* — Margulieux, Guzdial & Catrambone (2012–2019); Renkl (2014): attaching concise context-independent **subgoal labels** to multi-step technical traces yields $d \approx 0.20\text{–}0.50$ transfer gains and sharply reduces drop-off among novices.
  - *Split-Attention & Redundancy Reduction* — Sweller (1988, 2019); Mayer (2021): placing state data, proportional bars, and causal notes inside one unified HTML frame eliminates eye-ping-pong between diagram and prose.
- **Notion Editorial System Mechanics:** calm neutral surfaces (`--plate` / `--plate-raised` / `--night` with OKLCH chroma 0), disciplined 4-weight typographic hierarchy, hairline rules, structured modular artifact cards, scan-first property/jump strips, and progressive disclosure without UI clutter.
- **Zero-JS CSS State Machine:** native `<input type="radio">` + `<label for="...">` filmstrip navigation + CSS `data-changed` transitions + `@media print` full-frame expansion + `forced-colors` high-contrast borders.
- **Automated Verification & Adversarial Interrogation:** `pnpm build`, `typecheck`, `lint`, `test`, all 8 content gates, `a11y:contrast`, `budget`, three-engine `render:check` + `--self-test` (extended to cover `trace` motion and defect injection!), `verify:learning`, Playwright desktop/mobile light/dark visual inspection, fresh-context adversarial `interrogate` review, `mneves-security` deploy gate, and `verify:live`.

### 4. What, other than you or me, would show the result is right?

1. **Automated mechanical proof:**
   - Every new `trace` artifact resolves bilingually, passes `content:figures` (no untranslated EN copy in pt-BR, no lab-id collision), `content:parity`, `content:excerpts`, `content-pins`, `content-dates`, `seo`, `a11y:contrast`, and stays under the `72 KB` CSS and `1,900`-char CSP ceilings.
   - `render:check` in **Chromium, WebKit, and Firefox** proves that `trace` replays bounded motion (`<= 1.5 s`) on step change, settles at `opacity: 1`, does not retrigger on active-step click, stops under `prefers-reduced-motion: reduce`, expands every frame in `@media print`, and causes zero `320px` horizontal overflow — and `--self-test` proves injected `trace` defects actually fail the gate.
   - `verify:live --target production` proves every file in `dist/` is byte-identical on Cloudflare's edge with matching CSP, Brotli, localized 404s, and zero console errors.
2. **Independent adversarial proof:**
   - A fresh-context adversary (`interrogate` on an independent model) tries to break the build, CSS, accessibility, bilingual parity, and factual alignment of the new traces; only zero unresolved verified findings clears release.
   - `mneves-security` deploy gate audits the exact final Git tree hash.
3. **Honest empirical boundary (what still cannot be proven here):**
   - Because Invariant 2 forbids telemetry, accounts, and tracking, **actual human comprehension gain, completion lift, and non-technical learner retention remain unmeasured design hypotheses** until tested in moderated think-aloud sessions or A/B cohorts outside this static site.

---

## First-principles check: evidence, falsification, and residual failure

- **Evidence that supports the direction:** Rey et al. (2019) on segmented learner-paced frames; Höffler & Leutner (2007) on state-change animation; Margulieux et al. on subgoal-labeled execution traces; real repo baseline showing 94.6% single-figure lessons, 0 execution traces, and 1,000+ word unbroken prose stretches.
- **What would falsify this approach:**
  - If visual artifacts duplicate surrounding paragraphs instead of carrying distinct concrete state transitions (Redundancy Effect — increases extraneous load).
  - If `trace` rows overflow or wrap illegibly on `320px` phones or under wide fallback fonts (Verdana / DejaVu Sans).
  - If adding Notion-grade chrome pushes lesson CSS past `72 KB`, adds JS/CSP hashes, or leaks chrome text into Pagefind search snippets.
  - If real non-technical readers in user testing still fail to explain the mechanism back after stepping through a `trace` without reading the prose.
- **Meaningful failure that remains after v0.24.0:**
  - 20 keystone lessons across all 3 parts receive bespoke multi-frame `trace` execution artifacts in v0.24.0, while all 239 lessons receive the upgraded Notion Artifact Jump Strip and all 196+ stepped figures receive zero-JS filmstrip controls. The remaining ~219 lessons still carry their existing `flow`/`stack`/`grid`/`plot` figures and long-form prose; converting additional static figures to `trace` and trimming long unbroken prose runs in Tracks 5, 10, 12, 13, 17–20, 24, 30–34 remains a clean, track-by-track Wave 2 continuation (enabled by the new primitive and audit ledger without touching platform code again).

## Five years out (2031 retrospective)

Looking back from 2031 at what survives vs. what ages poorly:
- **What endures:** Typed, declarative, bilingual execution-trace data (`src/lib/figures/*.ts`) rendered as plain semantic HTML + CSS with zero JS dependencies. Models, APIs, and frameworks will turn over three times by 2031; declarative HTML traces with pinned factual sources update in minutes and still render identically in any browser or screen reader.
- **What we deliberately rejected:** Recorded MP4/Lottie motion videos (untranslatable, unsearchable, inaccessible, blocked by strict CSP, obsolete the moment a model fact changes) and heavy client-side React/GSAP scrollytelling (breaks static-first performance, bloats JS budget, and empirical literature shows learner-paced steppers beat continuous scroll-scrubbing on transfer tasks).
- **What we would do even earlier if starting from scratch:** Author every lesson *artifact-first* (design the 3–4 execution frames and subgoals first, then write only the connective prose the frames cannot carry), and separate "reference depth" into native `<details>` disclosures so novices and experts traverse the same URL at different speeds.

---

## Decisions

| Decision | Chosen | Strongest rejected alternative | Why |
|---|---|---|---|
| Motion-article execution primitive | New zero-JS `trace` kind in `src/lib/figures/types.ts` + `FigureBody.astro` with `subgoal`, typed lanes, proportional `meter` bars, and `changed` delta spotlighting | Client-side interactive JS simulator or MP4/Lottie videos | Zero JS, zero CSP hashes, 100% bilingual HTML wrapping, searchable by Pagefind, printable, and aligned with Rey (2019) + Margulieux subgoal traces |
| Filmstrip step navigation | Native `<label for="fig-<id>-<n>">` Prev/Next buttons + frame counter (`01 / 04`) inside stepped panels (`data-pagefind-ignore`) | JS carousel controls or scroll-jacked scrollytelling | Zero JS, native radio focus/keyboard state, avoids scrollytelling split-attention penalty |
| Scan-first lesson UX | Automatic Notion-style **"Visual artifacts in this lesson"** jump bar (`src/lib/lesson-artifacts.ts` + `Lesson.astro`) deep-linking `#fig-<id>` and `#lab-heading`, plus visual artifact indicators on `TrackListing.astro` | Hand-maintained TL;DR frontmatter field on 478 files | Zero drift (derived from real MDX figures + labs), immediate upgrade to all 478 lesson pages, respects existing `content.config.ts` contract |
| CSS budget headroom | Extract `Lesson.astro`'s `<style>` into plain `src/styles/lesson.css` (same pattern as `prose.css`, `lab.css`, `figure.css`) | Raise the 72 KB budget ceiling | Eliminates ~122 duplicated Astro scope classes, recovers real bytes for visitors, keeps the 72 KB discipline intact |
| Content scope | 20 flagship bilingual `trace` execution artifacts spanning all 3 parts (Models, Agents, Production AI Engineering) + 35-track quantitative audit ledger | Automated bulk LLM rewrite of all 478 lessons | Preserves 100% factual integrity, citations, owned numbers, and quiz calibration while proving the new format end-to-end across the entire curriculum spine |

---

## Frozen acceptance criteria

1. **Zero-JS `trace` primitive & Notion Artifact Studio:** `trace` renders semantic HTML (`<ol class="fig-trace">`) with optional `subgoal`, typed `role`, tabular values, proportional `meter` bars, and `changed` delta animation; all stepped figures ship zero-JS Prev/Next filmstrip controls and frame counters; `figure.css` respects `prefers-reduced-motion`, `forced-colors`, and `@media print`.
2. **All 478 lesson pages upgraded:** every lesson with figures or a lab renders a clean, `data-pagefind-ignore` Notion-style Artifact Jump Strip at the top linking directly to each `#fig-<id>` and `#lab-heading`; every `<Figure>` carries a unique `id="fig-<id>"`.
3. **Track listings surface visual artifacts:** `TrackListing.astro` (`detail === 'full'`) displays factual artifact/lab indicators derived from `src/lib/lesson-artifacts.ts`.
4. **20 flagship bilingual `trace` artifacts live across Parts 1, 2, and 3:** registered in `src/lib/figures/<track>.ts`, embedded identically in EN and pt-BR MDX, `updated` dates bumped to `2026-12-01`, triage ledgers updated, zero invented numbers, zero `content:figures` / `content:parity` / `content-pins` / `content-dates` / `moe-content` / `kv-content` / `engineering-content` regressions.
5. **Budgets & invariants strictly held:** worst route CSS `<= 72 KB`, initial JS `<= 150 KB`, CSP line `<= 1,900` chars with `1` inline script hash and `1` inline style hash, `a11y:contrast` green, zero personalisation in HTML.
6. **Three-engine browser & self-test proof:** `render:check` (extended with `trace` motion + `trace` self-test defect injection) passes in Chromium, WebKit, and Firefox; `verify:learning` passes in Chromium and WebKit; desktop (`1440px`) and mobile (`390px`) screenshots in light and dark editions visually inspected and verified clean.
7. **Independent adversarial review & security gate:** fresh-context `interrogate` review returns zero unresolved verified findings; `mneves-security` deploy gate returns `PASS` on the exact final tree hash.
8. **Release & live proof:** version `0.24.0`, all docs updated, merged to `main`, tagged `v0.24.0`, verified live on production via `pnpm verify:live --target production`, staging confirmed idle (`0` crons, `0` bindings, `workers_dev: false`, `preview_urls: false`), workspace cleaned up.
