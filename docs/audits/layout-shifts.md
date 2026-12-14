# Layout Shift (CLS) Audit & Remediation

Measured in Chromium under throttled slow-3G conditions (`latency: 400 ms`, `downloadThroughput: 50 KB/s`, `uploadThroughput: 25 KB/s`, `cacheDisabled: true`) at `390×844` mobile and `1440×900` desktop across both locales (`en`, `pt-br`) via `scripts/layout-shift-check.mjs` and `scripts/layout-shift-interactions.mjs`.

## Before (`B0`) vs After (`P4`)

| Sweep | Scope | Before (`B0`) Max CLS | After (`P4`) Max CLS | Notes |
|---|---|---:|---:|---|
| Returning learner cold load | 560 routes × 2 widths (1,120 loads) | `0.000000` | **`0.000000`** | `0` shifts across all 1,120 loads |
| First-visit (`--fresh`) cold load | 560 routes × 2 widths (1,120 loads) | — | **`0.000000`** | `0` shifts across all 1,120 loads |
| Main interactive flows | 16 flows × 2 locales × 2 widths (64 runs) | **`0.853257`** | **`0.000000`** | Eliminated quiz, explorer, and completion shifts |

### Breakdown of Fixed Baseline (`B0`) Interactive Shifts

1. **Quiz check & completion (`0.853257` `/pt-br` 390px, `0.745831` `/en` 390px, `0.079995` desktop):**
   - **Root cause:** `src/styles/global.css` forced `[hidden] { display: none !important }` on `<details data-explanation hidden>`, and `src/lib/learning-client.ts` both un-hid and auto-opened (`explanation.open = true`) every answered explanation on Check. Inserting expanded `<details>` shoved subsequent quiz fieldsets, `.lesson-nav`, `.sources`, and `.colophon` downward; additionally, completing the lesson changed `.completion > span` from a 2-line prompt at 390px (`45.66px`) to a 1-line completion message (`25.27px`), shifting text inside the flex row (`0.000172` CLS).
   - **Fix:** Exempted `[data-explanation]` from global `[hidden] { display: none !important }`; kept `.quiz details[data-explanation][hidden]` collapsed (`display: block; visibility: hidden; pointer-events: none`) under `@media (scripting: enabled)` while hiding `[hidden]` under `@media (scripting: none)`; updated `learning-client.ts` to reveal `<details data-explanation>` on a right answer without auto-forcing `open = true`; and set `.completion > span { display: flex; align-items: center; min-block-size: 2lh; }` in `src/styles/lesson.css`.

2. **Anatomy Explorer port selection (`0.003885` `/en` 1440px, `0.003786` `/pt-br` 1440px):**
   - **Root cause:** Switching between the 12 components changed the line counts of `.detail__name`, `.detail__system`, `.detail__tagline`, `.detail__summary`, and the first two grid rows inside `.detail__facts`, shifting `.detail__facts > div`, `.detail__facts-title`, and `.lenses` on selection.
   - **Fix:** Measured maximum rendered heights across all 12 components in both locales at `320px`, `390px`, `900px`, `1280px`, and `1440px`, then reserved explicit minimum block tracks in `src/styles/explorer.css` (`min-block-size` on `.detail__name`, `.detail__system`, `.detail__tagline`, `.detail__summary`, and `grid-template-rows: minmax(11.5rem, auto) minmax(8.25rem, auto)` on `.detail__facts`) plus `font-variant-numeric: tabular-nums` on `.detail__port` and `.detail__facts dd`.

3. **Qwen3.8-27B 64-layer Map (`#qwen-layers`) hydration & controls:**
   - **Root cause protection:** Under `@media (scripting: enabled)`, both `[data-mode]` panels sit inside `<div class="modes">` (`grid-area: 1 / 1`), `[data-mode="kv"]` stays invisible until hydrated, `.selector[hidden]` and `.current[hidden]` reserve their full tracks via `visibility: hidden`, `<small>` hints inside `.modes` stay hidden cleanly, and `@media (scripting: none)` preserves both stacked modes and `0` visible sliders (`scripts/graphics-check.mjs`). All layer stepping, slider dragging, and context budget switches measure `0.000000` CLS.

4. **Extended interaction suite & tabular numerals:**
   - Added `theme toggle`, `kv-budget edit`, multi-port `explorer ports` (`[3, 7, 10, 0]`), and `qwen layers and contexts` (buttons, slider, all 5 context radios) to `scripts/layout-shift-interactions.mjs`.
   - Verified `tabular-nums` / `data-numeric` on dynamic counters in `SamplingPreview`, `LayerMap`, `Explorer`, `LabShell`, `TeachBack`, and `Home`.

## Reproducible Verification

```bash
pnpm build
node scripts/layout-shift-check.mjs --interactions   # 64 runs: max CLS 0.000000
node scripts/layout-shift-check.mjs                  # 1,120 returning loads: max CLS 0.000000
node scripts/layout-shift-check.mjs --fresh          # 1,120 fresh loads: max CLS 0.000000
```
