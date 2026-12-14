# UI SDK (`@ui-sdk/core`) Benchmark & Architecture Review

Evaluated `@ui-sdk/core@0.1.0-beta.25` (zero runtime dependencies, 70+ subpath exports) in an isolated temporary workspace against the course's native HTML/CSS/TypeScript primitives and bundle budgets (`13 KB` uncompressed initial JS, `<= 29–38 KB` Brotli-11 cold-load per route, zero-JS progressive enhancement).

## Isolated Bundle Measurement

Measured with `esbuild --bundle --minify --format=esm --platform=browser` and Brotli quality 11 (`nodejs zlib`):

| Import | Key exports | Minified JS | Brotli-11 JS | Equivalent in `llmdeepdive.com` |
|---|---|---:|---:|---|
| `@ui-sdk/core` (full) | 118 runtime helpers | 234,529 B | 76,686 B | All UI primitives combined |
| `@ui-sdk/core/dialog` | `dialog`, `alertDialog`, `createDialogController` | 128,411 B | 42,835 B | Native `<dialog closedby="any">` + `search-client.ts` |
| `@ui-sdk/core/popover` | `popover`, `createPopoverController` | 136,825 B | 45,590 B | Native `<nav popover>` + `popovertarget` (**0 B JS**) |
| `@ui-sdk/core/tabs` | `tabs`, `createTabsController` | 45,894 B | 16,261 B | Native radio inputs + CSS `:checked` (**0 B JS**) |
| `@ui-sdk/core/slider` | `slider`, `createSliderController` | 41,320 B | 14,721 B | Native `<input type="range">` + tiny listener |
| `@ui-sdk/core/accordion` | `accordion`, `createAccordionController` | 36,664 B | 13,159 B | Native `<details>` + CSS `::details-content` (**0 B JS**) |
| `@ui-sdk/core/select` | `select`, `createSelectController` | 178,388 B | 58,479 B | Native `<select>` in `LabShell` (**0 B custom JS**) |
| 4 primitives combined (`dialog`, `popover`, `tabs`, `slider`) | — | 199,866 B | 64,459 B | Exceeds entire `/explore/` cold-load (`29,743` B br11) by 2.2x |

## Verdict: **Do not adopt at runtime**

1. **Violates our wire-byte budget by an order of magnitude:** Importing even the 4 core primitives we use (`dialog` + `popover` + `tabs` + `slider`) adds `199.9 KB` minified (`64.5 KB` Brotli-11) — **15.0x** our entire uncompressed per-route initial JS limit (`13.0 KB`) and more than double the total cold-load transfer of `/explore/` (`29,743` B including HTML, CSS, and JS).
2. **Breaks zero-JS progressive enhancement:** Our `Syllabus`, `Figure` steppers, `RoadmapPage` view switcher, `LayerMap` context budgets, and `TokenJourney` all work with `javaScriptEnabled: false` using native `<nav popover>`, `<details>`, `.visually-hidden` radio controls, and `<label for=...>`. Replacing them with imperative JS controllers would fail our zero-JS rendering checks (`graphics:check` runs 478 lessons + `#qwen-layers` with JS disabled).
3. **Unstable beta dependency:** `@ui-sdk/core` is currently pre-1.0 (`0.1.0-beta.25`). Per `AGENTS.md`, we prefer zero-dependency native Web Platform APIs (`<dialog closedby>`, Popover API, `<details>`/`::details-content`, `<input type="range">`, CSS `:checked`) paired with framework-free pure TypeScript EveryState reducers (`src/lib/machines/*`) verified by formal specs.

## What we apply from its architecture

- Keep UI state transitions in pure TypeScript reducer modules (`src/lib/machines/*`) decoupled from DOM adapters (`search-client.ts`, `explorer-client.ts`, `learning-client.ts`, `layer-map-client.ts`, `lab-runtime.ts`).
- Preserve explicit focus return (`Search` Escape handling), live region announcements (`#specimen-annotations`, `.quiz-status`), `tabular-nums` alignment on all live counters, and reserved layout tracks so dynamic state changes cause `0` layout shift.
