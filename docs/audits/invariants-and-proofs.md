# Invariants, Bug-History Mapping, and Formal Proofs (`0.26.0`)

This audit maps bugs fixed across `llmdeepdive.com` history to explicit or newly formalized invariants, verifies interactive client state transitions exhaustively in TLA+ (`everystate`), and adds deterministic seeded property tests (`tests/invariants-property.test.mjs`) for functions above the `cccc` cognitive complexity gate (`> 5` or regex).

## 1. Mined bug-fix history -> invariants

| Commit / Bug class | Root failure | Invariant enforced | Verification |
| --- | --- | --- | --- |
| Safari/pt-BR decimal parsing (`lab-form.ts`) | `type="number"` rewrote comma/dot separators across browser locales; thousands separators collided | Locale decides ambiguous `1.024` / `1,024`; signs, exponents, and malformed groups always return `null` | `parseDecimal` (`cccc` 22, regex) seeded round-trip & fuzz in `tests/invariants-property.test.mjs` |
| Search Escape focus & stale async races (`search-machine.ts`) | Mutable `loading`/`seq` booleans let stale Pagefind responses overwrite newer queries or accept unsafe URLs | Strict `seq` monotonicity (`query.seq <= state.seq`), attempt matching, same-origin `http(s)`-only `sanitizeSearchUrl`, no `&amp;` double-unescaping | `SearchMachine.tla` (4,873 states, depth 14) + `everystate conform` + seeded fuzz in `tests/invariants-property.test.mjs` |
| Prerender storage writes & invalid lab inputs (`learning-machine.ts`, `sampling-math.ts`, `lab-math.ts`) | Speculation Rules prerender wrote completion keys or blank/out-of-range inputs left stale outputs | Zero storage writes while `prerendering === true`; invalid calculator domains return `null`; completion equals valid teach-back (`>= 80` chars, `>= 15` words) + right answer | `LessonCompletion.tla` (292 states + `.bug.cfg` negative control RC 13) + seeded `sampleDistribution` / `lab-math` property tests |
| Cancelled-nav WebGL lock & hidden `0x0` mounts (`webgl-stage-machine.ts`) | `leaving` stayed `true` on `navigateerror` and hidden `<details>` mounted a `0x0` canvas | `NAVIGATE_ERROR` clears `leaving`; hidden containers pause in `ready` with `mounted === false`; `disposed` is terminal | `WebGLStage.tla` (162 states + `.bug.cfg` negative control RC 12) + seeded fuzz |
| Explorer isolation & 64-layer Qwen schedule (`explorer-ui-machine.ts`) | Clearing port selection could leave `isolated === true` | `selectedPortId === null => isolated === false`; Qwen3.8-27B 4:1 ratio holds (`3` `linear_recurrent` + `1` `attention` per 4-layer block) | `ExplorerUI.tla` (350 states + `.bug.cfg` negative control RC 12) + `LayerKindRatio` check |
| Theme storage corruption on load (`theme-machine.ts`) | Loading corrupt `localStorage` values could trigger storage rewrites during prerender | `INIT` normalizes to `'auto'` with zero writes; `<meta name="color-scheme">` and effective theme stay consistent | `ThemeMachine.tla` (12 states + `.bug.cfg` negative control RC 12) + seeded fuzz |
| Video snapped frame & KV / retry / zero-success math (`lab-math.ts`, `moe-math.ts`) | `Math.round` disagreed on half-even snaps, `0` successes risked `Infinity`, `no` vs `noSequence` collapsed | Banker's rounding (`roundHalfEven`), `perSuccess: null` at `0` successes, token/probability conservation | `lab-math` + `moe-math` (`moeBalance` token conservation & minimum `MaxVio` tracking) + `engineering-math` property tests |
| Cloudflare `_headers` CSP line overflow & Speculation Rules (`gen-headers.mjs`, `public/speculation.json`) | Inline JSON-LD hashes risked overflowing Cloudflare's 2,000-char header line limit; `/explore/` WebGL prerender risked context churn | `executableInlineScripts` excludes `application/ld+json` and external scripts; `_headers` lines stay `<= 1,900` chars; `speculation.json` excludes `/explore*` | `executableInlineScripts` + `speculation.json` checks in `tests/invariants-property.test.mjs`; `dist/_headers` checks in `tests/rendered-html.test.mjs` |

## 2. Complex modules (`cccc --no-cache --min 6`)

`cccc --no-cache --min 0` across the pure math, parser, state machine, and content helper modules (`12` files, `155` functions, total cognitive complexity `566`):

- `src/lib/machines/webgl-stage-machine.ts` (`sum=75`: `transitionWebGLStage:75`) — TLA+ + seeded property fuzz
- `src/lib/machines/search-machine.ts` (`sum=59`: `transitionSearch:44`, `sanitizeSearchUrl:7`, `isRelevantExcerpt:6`) — TLA+ + seeded property fuzz
- `src/lib/machines/learning-machine.ts` (`sum=34`: `transitionLearning:32`) — TLA+ + seeded property fuzz
- `src/lib/machines/explorer-ui-machine.ts` (`sum=26`: `transitionExplorerUI:21`) — TLA+ + seeded property fuzz
- `src/lib/machines/theme-machine.ts` (`sum=9`: `transitionTheme:3`) — TLA+ + seeded property fuzz (kept beside peer machines)
- `src/lib/lab-form.ts` (`sum=47`: `parseDecimal:22`, `readLabControl:16`) — seeded round-trip & malformed-input property test
- `src/lib/sampling-math.ts` (`sum=30`: `sampleDistribution:19`) — seeded simplex, truncation, temperature monotonicity & null-domain test
- `src/lib/lab-math.ts` (`sum=74`: `checkTrace:21`, `kvWhatIf:13`, `costComparison:8`, `kvBudget:6`) — seeded conservation & causality test
- `src/lib/moe-math.ts` (`sum=63`: `moeBalance:18`, `mixtureWeights:9`, `auxLoss:7`) — seeded simplex, token-conservation & `MaxVio` test
- `src/lib/engineering-math.ts` (`sum=45`: `aiSystemBudget:14`, `retrievalMetrics:10`, `judgeCalibration:6`, `rrfScore:6`, `bm25TermScore:5`) — seeded monotonicity, symmetry & bounds test
- `scripts/content-utils.mjs` (`sum=81`: `objectArrayField:15`, `parseScalar:12`, `executableInlineScripts:7`, `objectField:7`, `sectionLines:6`) — `executableInlineScripts` property test + existing `content-checkers.test.mjs`

## 3. Formal verification (`everystate`) vs seeded bounds

1. **Exhaustive model checking + differential `.bug.cfg` controls (`pnpm models:check`)**: checks finite abstractions (`MaxSeq 3`, `MaxAttempt 2` for `SearchMachine`; finite string/boolean projections for the other four machines) and executes deterministic TypeScript reducer traces through `everystate conform`.
2. **Remaining bounds**: unbounded inputs (arbitrary floats, arbitrary URL/decimal strings, large `steps` in `moeBalance`) are outside finite-state model checking and covered up to IEEE-754 double precision via deterministic Mulberry32 seeds (`tests/invariants-property.test.mjs`) with zero DOM timers; real DOM timing, prerendering, and font metrics remain gated by `pnpm verify:learning`, `pnpm graphics:check`, and `pnpm render:check`.
