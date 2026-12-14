# ADR 0002 — A self-hosted display face, linked CSS and JS, class scoping

- **Status:** Partially superseded (`0.26.0`, 2026-12-14 — runtime webfont removed; linked CSS/JS & class scoping retained)
- **Date:** 2026-10-03
- **Supersedes:** the "zero-network-font" rule in DESIGN.md and MEMORY.md (0.1–0.8)

## Context

The 0.9 redesign replaced the Abyssal Core Atlas with a printed star atlas
whose motion vocabulary leans on the display face's **width axis**: the hero
headline unfolds from condensed to its set width, buttons and the next-lesson
title widen on hover, and track names are set wide and tracked. No system
face offers a width axis, and the system stack had a documented cost of its
own: layout depended on the visitor's installed fonts, and a wide-font sweep
once found 109 routes overflowing 320px under Linux's fallback.

Two budgets constrained the redesign:

- **CSP line.** Cloudflare drops a `_headers` line over 2,000 characters, and
  Astro inlined every small component `<style>` and `<script>` as a distinct
  block, each adding a hash (~110 and ~55 characters). The 0.8 build carried 7
  script and 8 style hashes in a 1,585-character line: room for roughly two
  more styles.
- **Render-blocking CSS per route,** gated at 72 KB by `bundle-budget.mjs`.
  The first redesign build measured 87.5 KB on a lesson route.

## Decision

1. **Display face: Deep Dive Sans, an instanced weight-variable subset of Mona Sans (`wght` 400–860),
   self-hosted** in `src/assets/fonts/deep-dive-sans.woff2` (reproducibly built
   from `@fontsource-variable/mona-sans` by `scripts/subset-font.mjs` covering
   every EN + pt-BR display/UI glyph plus `kern,liga,tnum`). The derivative
   uses a distinct family name and ships the [SIL Open Font License](../../public/licenses/deep-dive-sans.txt).
   In 0.24 this replaced the stock two-axis `wdth` file (98,124 B) with a
   25,460 B file (-74.1% font transfer on every route, zero `latin-ext`/`vietnamese` rules),
   paired with regular and bold metric-adjusted local fallbacks. Preloaded
   with `crossorigin`. Body text and data use system stacks. Headings and UI
   labels use `font-display: optional` so a cold slow connection keeps the
   fallback after first paint. The preloaded face can render when available
   before the first paint of a later navigation. Same origin, so
   `font-src 'self'` already covers it and nothing reaches a third party.
2. **Social cards use the static Mona Sans cuts** (`@fontsource/mona-sans`
   woff — satori does not read woff2), with Roboto's math subset kept for √ and
   ≈. Roboto Condensed is removed.
3. **No inline component CSS or JS:** `build.inlineStylesheets: 'never'` and
   `vite.build.assetsInlineLimit: 0`. Every component stylesheet and processed
   script is a hashed file. Result: 2 inline script hashes (the theme pre-paint
   and Pagefind's loader, both `is:inline` on purpose), 1 style hash (the
   cross-document view-transition opt-in, inline so Chromium sees it when it
   reveals the incoming page), and a **559-character** CSP line.
4. **`scopedStyleStrategy: 'class'`.** Same specificity as the attribute
   strategy (a class and an attribute both count 0,1,0), ten fewer characters
   on every scoped selector and element.
5. **Markdown-rendered prose and the calculator labs** are styled by plain
   stylesheets imported from `Lesson.astro` (`src/styles/prose.css`,
   `src/styles/lab.css`) rather than three scoped lab copies and `:global()`
   rules on every lesson route.

Together, 3–5 took the worst lesson route from 87.5 KB to 67.2 KB of
render-blocking CSS, under the unchanged 72 KB budget.

## 0.26.0 Addendum — Zero-network display stack & tightened budgets

In `0.26.0`, wire-byte hillclimbing removed `Deep Dive Sans` (`src/assets/fonts/deep-dive-sans.woff2`, `scripts/subset-font.mjs`, and `public/licenses/deep-dive-sans.txt`) completely, bringing runtime webfont network transfer to **`0 B`**. Display headings and UI labels now resolve to zero-network system stacks in `src/styles/tokens.css` (`'Avenir Next', 'Segoe UI', system-ui, -apple-system, sans-serif`) with `font-variant-numeric: tabular-nums` on dynamic counters so first paint never waits for or swaps a font (`0.000000` cold and interactive CLS). Decisions 2–5 above remain active: build-time satori PNG social cards still embed `@fontsource/mona-sans` and `@fontsource/roboto`, component CSS/JS stay externalized (keeping the CSP line well under 1,900 chars), and `scripts/bundle-budget.mjs` now gates per-route budgets at **`13 KB` initial JS** and **`70 KB` render-blocking CSS** (~64.6 KB CSS / ~10.3 KB JS worst route).

## Consequences

- The fallback face renders when the font arrives late or fails, so
  `render:check`'s wide-font sweep (Verdana / DejaVu Sans forced) stays.
- A future inline `<style>` or `<script>` is a reviewed change:
  `tests/rendered-html.test.mjs` pins 2 scripts and 1 style.
- Elements created by script still carry no scope class: style them with
  `:global()` under a scoped parent, as before.
- Tests and scripts must match class **tokens**, never an exact `class="…"`
  value: Astro appends `astro-…` to every scoped element's class list.
