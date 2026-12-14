# State-machine models

Five TLA+ models of browser state checked by [EveryState](https://everystate.dev) (`everystate`) and connected directly to the shipped TypeScript reducers. Four models include differential `.bug.cfg` controls that put a known bug back and must fail with an invariant or action-property counterexample; every TypeScript reducer is also checked for runtime trace conformance against its TLA+ spec via `everystate conform`.

Run everything in seconds:

```bash
pnpm models:check
```

Or run `everystate` directly on an individual model:

```bash
everystate -workers auto -config docs/models/SearchMachine.small.cfg docs/models/SearchMachine.tla
everystate -workers auto -config docs/models/LessonCompletion.cfg docs/models/LessonCompletion.tla
everystate -workers auto -config docs/models/WebGLStage.cfg docs/models/WebGLStage.tla
everystate -workers auto -config docs/models/ExplorerUI.cfg docs/models/ExplorerUI.tla
everystate -workers auto -config docs/models/ThemeMachine.cfg docs/models/ThemeMachine.tla
```

## `SearchMachine.tla`

The search dialog: `src/lib/machines/search-machine.ts` (the reducer) composed with `src/lib/search-client.ts`, with keystrokes, debounce timers, Pagefind module loads, and asynchronous query completions or failures interleaving in any order.

- **Invariants:** `NoNestedDispatch`, `QueryIsCurrent`, `ListMatchesStatus`, `ReadyHasModule`, `LoadingIsInFlight`, `OneLoadAtATime`.
- **Liveness:** `SearchSettles` (`st.qk = "searching" ~> st.qk # "searching"`).
- **Result:** `SearchMachine.small.cfg` (`MaxSeq 3`, `MaxAttempt 2`): 4,873 distinct states, depth 14, PASS. Plus live TS trace conformance (`everystate conform`).

## `LessonCompletion.tla`

The completion record (`ldd:complete:<locale>:<id>`) under Speculation Rules prerendering (`src/lib/machines/learning-machine.ts` + `src/lib/learning-client.ts`) with another tab concurrently modifying `localStorage`.

- **Properties:** `NoWriteWhilePrerendering`, `SettledIsConsistent`, `NeverWithdrawnWhileValid`, `ActivationSettles`.
- **`LessonCompletion.cfg` (`MODE = "fixed"`):** 292 distinct states, depth 10, PASS.
- **`LessonCompletion.bug.cfg` (`MODE = "racy"`):** negative control — fails `NeverWithdrawnWhileValid` (RC 13).

## `WebGLStage.tla`

Lazy-loaded Three.js WebGL stage lifecycle (`src/lib/machines/webgl-stage-machine.ts` + `src/lib/machines/stage-driver.ts`) across Home/Tracks (`sky-client.ts`) and Anatomy (`explorer-client.ts`).

- **Properties:** `TypeOK`, `NeverMountHidden` (closed `<details>` / `0×0` containers wait in `ready`), `MountedMatchesPhase`, `PoisonedImpliesInterrupted`, `NoSilentError`, `DisposedTerminal`.
- **`WebGLStage.cfg` (`MODE = "fixed"`):** 162 distinct states, depth 7, PASS (verified with both `webgl-lifecycle` and `webgl-canceled-nav` TS traces).
- **`WebGLStage.bug.cfg` (`MODE = "bug"`):** negative control where `navigateerror` omits clearing `leaving` — fails `NoSilentError` (RC 12).

## `ExplorerUI.tla`

Anatomy explorer port selection, isolation constraint, and 64-layer Qwen3.8-27B layer/context selector (`src/lib/machines/explorer-ui-machine.ts`).

- **Properties:** `TypeOK`, `IsolateRequiresPort` (`isolated => selectedPortId # "none"`), `LayerKindRatio` (3 recurrent DeltaNet layers + 1 full-attention layer per 4-layer block).
- **`ExplorerUI.cfg` (`MODE = "fixed"`):** 350 distinct states, depth 6, PASS (plus TS trace conformance).
- **`ExplorerUI.bug.cfg` (`MODE = "bug"`):** negative control leaving `isolated = TRUE` when clearing port selection — fails `IsolateRequiresPort` (RC 12).

## `ThemeMachine.tla`

Theme choice (`light` | `auto` | `dark`), storage error reporting, and `<meta name="color-scheme">` state (`src/lib/machines/theme-machine.ts` + `src/lib/theme-client.ts`).

- **Properties:** `TypeOK`, `NoWriteOnLoad` (never rewrites storage while prerendering/loading corrupt values), `MetaConsistency`, `EffectiveThemeConsistency`.
- **`ThemeMachine.cfg` (`MODE = "fixed"`):** 12 distinct states, depth 3, PASS (plus TS trace conformance).
- **`ThemeMachine.bug.cfg` (`MODE = "bug"`):** negative control auto-rewriting corrupt storage on load — fails `NoWriteOnLoad` (RC 12).

What the models do not cover: concrete DOM focus rings, real timer durations, CSS layout shifts, and browser-specific prerender heuristics. Those are covered by `pnpm verify:learning`, `pnpm graphics:check`, `pnpm render:check`, and `scripts/layout-shift-check.mjs`.
