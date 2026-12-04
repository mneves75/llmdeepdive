# AGENTS.md — llmdeepdive.com

How to work in this repo. Read before non-trivial changes. `CLAUDE.md` points here.

## What this is

A free, open-source, bilingual (EN + pt-BR) interactive course on large language
models in three parts: how a model works, from what a parameter is through
efficient inference (tracks 0–13), how to build agent systems around one
(tracks 14–25), and AI engineering in production — APIs, hybrid RAG, evals,
governance, caching, LLMOps, multimodal/voice systems, and running a model
completely inside a browser tab (tracks 26–34, backed by `examples/qwen-local-lab/`),
plus a bilingual `/roadmap/` wayfinding route. Static site on Cloudflare Workers, MIT licensed.

## Commands

```bash
pnpm install
pnpm dev                 # astro dev
pnpm build               # static output to dist/
pnpm typecheck           # astro check, 0 errors required
pnpm lint                # ast-grep scan; no-explicit-any is error-severity
pnpm test                # node --test tests/
pnpm content:parity      # EN/pt-BR lesson + track parity, incl. structural metadata
pnpm content:stubs       # no TODO/TBD/Lorem, word floor
pnpm content:graph       # prerequisite ids resolve, no cycles
pnpm content:citations   # citations present or reason given
pnpm content:assets      # every referenced asset exists
pnpm content:figures     # every <Figure id> resolves; both locales; labels differ;
                         #   100% triage-ledger coverage across all 35 tracks (no exemptions)
pnpm content:excerpts    # every `# file: examples/...` code block matches that file verbatim
pnpm links               # every internal link in dist/ resolves (runs in build)
pnpm a11y:contrast       # palette stays above accessible contrast ratios; dark grounds
                         #   and inks stay neutral, with a visible lightness ladder
pnpm render:check        # every route in Chromium, WebKit, Firefox: 320px overflow,
                         #   duplicate ids, page errors, scroll regions, unnamed controls,
                         #   select options clipped in their closed box,
                         #   un-underlined links in running text, inline-maths baseline,
                         #   explorer leave-mid-boot and failed-import handling
                         #   (needs `pnpm build` and `pnpm exec playwright install`)
pnpm verify:learning     # the lesson-completion record in Chromium and WebKit: present
                         #   only while quiz and teach-back both pass, and never
                         #   withdrawn by a reload (needs `pnpm build`)
pnpm budget              # per-route JS budget
pnpm privacy             # no machine path, account subdomain or unknown email
                         #   (+ PRIVATE_REFS_NAMES for client/tooling names)
pnpm audit --audit-level=high
pnpm bench --target staging --iter 20   # needs BENCH_STAGING_URL, or --base <url>
pnpm deploy:staging
pnpm verify:live --target staging       # what the edge serves == dist/; --self-test must catch every injected defect
```

`--target staging` reads its URL from `BENCH_STAGING_URL` because the staging
Worker has `workers_dev: false` and no route, so it has no public URL. `production` and
`local` are fixed; `--base <url>` overrides any of them.

## Verification

Verify your work after each meaningful change, and fix what you find before
finishing. A visual change is proven only by looking at it: browser screenshots
of the rendered page, the 3D scene from more than one angle, and video playback
for anything that moves. After a fix, look again. Report anything you could
not verify.

Before adding a test for code, measure the target with [`cccc`](https://github.com/moznion/cccc)
using `cccc --no-cache --min 0 <path>`. Use the cognitive score. Add a test
only if the score is above 5 or the tested code contains a regular expression.
Keep existing tests that protect distinct behavior. When pruning, record the
baseline and identify the retained check or why the old one cannot catch a
regression. Record unsupported files and parse errors as measurement gaps.

## Working in parallel

Concurrent content sessions must **not** each run `pnpm build` — several running
at once collide on `dist/`. Give each session a disjoint set of track
directories, and run the build once at the end. That disjoint-directory rule is
also why the figure registry is split per track (see **Figures**).

## Engineering principles

These override convenience. When one conflicts with "just make it work", these win.

- **Do not preserve backward compatibility.** Remove obsolete paths outright.
  No compatibility layers, no fallbacks, no migration shims kept "just in case".
- **Choose the simplest implementation that fully meets the current
  requirements.** No speculative abstraction, configuration or indirection for
  needs nobody has yet.
- **Grow the system in layers.** Start from the smallest version that works end
  to end, then add each capability on top of something that already works.
  Never trade a working product for unfinished complexity.
- **Keep components modular with clearly separated concerns.**
- **Prefer established, well-maintained libraries** where they reduce total
  complexity or improve reliability. Do not reimplement common functionality
  without a stated reason.
- **Use the dependencies already here before adding or hand-rolling.** Do not
  assume a library lacks a capability — check its docs and types first. (The
  search dialog is a `<dialog>` element precisely because focus trapping,
  Escape and background inertness come free from the platform.)
- **Make architectural decisions for the long term.** Do not accept a stopgap
  that only works for now and is meant to be replaced later.

## Non-negotiable invariants

**1. No HTML is ever personalised.** Every page is byte-identical for every
visitor. Progress lives in `localStorage` and nowhere else. This is what makes
the whole site edge-cacheable and the performance target reachable. A change
that makes HTML vary per visitor is a regression, not an optimisation.

**2. Nothing a learner writes leaves the browser.** There is no server to send
it to. Adding one to store progress or teach-back prose would break the
product's privacy boundary.

**3. A missing translation fails the build.** Astro i18n `fallback` is
deliberately unset — `fallbackType: 'rewrite'` would silently serve English at a
pt-BR URL. `content-parity.mjs` is the gate.

**4. Three.js is never on the critical path.** Dynamic `import()` behind an
`IntersectionObserver`, after a WebGL feature check, with a real `.catch()`.
Poster renders first; WebGL replaces it. One long-lived `Stage`, never one
renderer per lab.

The explorer opens with a four-step token walkthrough. Keep its native controls
operable without JavaScript and label the vocabulary, vectors and distribution
as illustrative in both locales. Below it, the **Signal Observatory** contract applies: every component
in `COMPONENTS` has a selectable 3D port, an evidence-drawer state and a valid
lesson link. The specimen keeps visible input→output direction and bilingual
layer identity. Since 0.9 it is an armillary instrument on one steel axis:
porcelain embedding and LM-head plates, ink-enamel decks with engraved
dials, attention as a dome whose query–key arcs thicken with the attention
weight, one warm gold FFN core (`--tier-core`), calibration hoops for norms
and porcelain side meridians for the two residual bypasses; the selected port
carries the crimson reticle. Colours come from the CSS tokens
(`src/lib/three/palette.ts` reads them, re-read on theme change); motion runs
on the shared clock (`src/lib/three/clock.ts`, the 180 s sky period). Do not
restore rainbow slabs. Keep the model procedural unless a real interaction
requirement justifies a downloaded asset. Update
`tests/transformer-scene.test.mjs` when that mapping or geometry changes, then
verify `/explore/` in a real desktop and mobile browser.

The home and tracks-index charts lift onto a 3D sky (`src/lib/sky-client.ts`,
`src/lib/three/scenes/sky.ts`) built from the server-rendered SVG itself, so
the two cannot disagree. Same rules as the explorer: dynamic import only after
an IntersectionObserver, a WebGL check, page load and idle; a real `.catch()`
that leaves the poster; no wheel or touch-scroll capture; stopped offscreen,
when hidden, when paused (`[data-motion-toggle]`) and under reduced motion.
It owns its own renderer — one WebGL context per page, never two. The chart has one band per course
*part* (the track field `part`: `models`, `agents`, then `engineering`), each laid out as the
whole sky once was, stacked vertically in one SVG (`1000 × 1800` for three parts); that is how 35 tracks fit
without a second chart or a second context. A track with no lessons yet draws
nothing. `tests/sky-layout.test.mjs` runs every geometry check against the
published corpus and the full planned catalog in
`docs/specs/agent-engineering/inventory.json`. Its contract
(poster-identical first frame, no three.js in the boot module, every point in
view over the sway) is `tests/sky-scene.test.mjs`; the 2D layout it lifts is
`tests/sky-layout.test.mjs`.

**Leaving mid-load is not a failure.** WebKit and Firefox reject the three.js
import the moment navigation starts, so `explorer-client.ts` marks the page as
leaving on the Navigation API's `navigate` event — never `beforeunload`, which
iOS Safari does not fire and which keeps a page out of Firefox's
back/forward cache. A page restored from that cache after such a cancellation
reloads: Chromium never retries a failed module import in the same document,
and Playwright's WebKit does not even after a reload. `render:check` covers all
of this in three engines except that WebKit restore, which it reports as not
covered.

Two rules the geometry has already broken once each:

- **The scene must fit the stage envelope.** Nothing auto-frames the model —
  camera, fov, fog and floor are fixed constants. `src/lib/three/envelope.ts`
  publishes `FIT_SIZE` and `STAGE_FLOOR_Y`; a scene that outgrows them does not
  merely sit off-centre, it sinks through the floor and clips the canvas at
  whatever size the author happened to be looking at. The regression test
  asserts both. A review harness with its own camera and no floor will not
  catch this — only `/explore/` will.
- **A concept render is proportion and material intent, not a contract.** It has
  no obligation to be architecturally true, and matching its silhouette once put
  a *third* residual bypass into the model; a decoder block has exactly two.
  When the picture and the architecture disagree, the architecture wins — this
  is a teaching product. Silhouette-similarity scores against a generated
  reference are not a gate; the tests and `/explore/` are.

**5. No `any`.** `unknown` plus a type guard. `ast-grep scan` (`pnpm lint`) fails CI; no commit hook is installed.

**6. The CSP lives on one `_headers` line with a hard 2,000-character limit.**
Cloudflare *drops* a `_headers` line above 2,000 characters, and the site then
serves **no CSP at all** — silently, with every local gate green. The line is at
505 characters since 0.20: `build.inlineStylesheets: 'never'` and
`vite.build.assetsInlineLimit: 0` (astro.config.mjs) make every component
stylesheet and processed script a hashed file, so only one `is:inline`
script (theme pre-paint) and one `is:inline` style are hashed; the Pagefind
loader became part of the bundled search module in 0.20. That style is the cross-document view-transition opt-in, and it must
stay inline and first in `<head>`: Chromium reads the incoming page's opt-in
when it reveals it, and with the rule only in the linked stylesheet most
navigations aborted ("ViewTransition opt-in disabled"; measured 0–2 of 8,
8/8 inline). `tests/course-player.test.mjs` asserts it. `gen-headers.mjs` would
append a sha256 per distinct inline `<script>` (~55 chars) and per distinct
inline `<style>` (~110, in both `style-src` and `style-src-elem`); see
`docs/adr/0002`.

Three rules follow, and they are why the figure system ships zero JavaScript:

- **Never `define:vars` on a `<style>` or a `<script>`.** It emits one inline
  block per distinct value set, one hash each, and destroys the policy. Pass
  values as `style="--x: 42"` attributes; `style-src-attr 'unsafe-inline'`
  permits them.
- **A component's `<script>` must be data-free and byte-identical everywhere**,
  reading parameters from `data-*`, so one bundled file serves every route.
  An `is:inline` script is a classic script sharing one global lexical scope
  with every other one, so wrap its body in a block.
- A static scoped `<style>` in an `.astro` file costs **zero** hashes — it is
  linked from `_astro/*.css`. Per-route render-blocking CSS is budgeted at
  72 KB by `bundle-budget.mjs` (worst lesson route ~67 KB in 0.9). Lesson prose
  and the calculator labs are plain stylesheets imported by `Lesson.astro`
  (`src/styles/prose.css`, `src/styles/lab.css`), not scoped copies.

`gen-headers.mjs` fails the build when the line exceeds 1,900, so
`pnpm deploy:*` after `pnpm build` cannot ship a dropped policy;
`tests/rendered-html.test.mjs` asserts the same ceiling and pins the number of
inline script and style hashes, because `gen-headers.mjs` trusts whatever
inline code it finds — a new inline block must be a reviewed change there.

## Frontend rules that have failed silently

- **An element a script creates carries no Astro scope class**, so a scoped
  selector never matches it. Style runtime-built markup with `:global()` under a
  scoped parent (`.search__results :global(a)`). Search results shipped as one
  unstyled run-on paragraph because of this, with every gate green.
- **Tailwind's preflight zeroes a `<dialog>`'s user-agent `margin: auto`**, so
  a modal pins to the left edge unless its margin is restated.
- **Tailwind's preflight also removes every link underline** (`text-decoration:
  inherit`). Until 0.9.1 the global `a` rule styled the underline's colour while
  no underline was drawn, so links in running text differed by colour alone
  (WCAG 1.4.1). `global.css` restates `text-decoration-line: underline`; a link
  that is a control rather than part of a sentence opts out with
  `text-decoration: none`. `render:check` fails an inline link in running text
  without an underline, and any visible control without an accessible name.
- **A dark colour lives in `tokens.css` and is neutral.** Field-edition
  grounds and inks have OKLCH chroma 0 (DESIGN.md, "The Night Has No Hue");
  `a11y:contrast` fails a tinted one. Four places cannot read a token and copy
  it instead: `FIELD_PALETTE`, the marker default style, `og-render.ts` and
  `favicon.svg`. `tests/palette-sync.test.mjs` keeps them equal. Tokens stay
  six-digit hex inside `light-dark()`: the 3D palette reader parses computed
  `rgb()`, and a computed `oklch()` would silently fall back to the field
  palette in both editions.
- **Shiki's dual themes need `defaultColor: false`.** With the default, the
  light theme is inline `color`/`background-color` and the dark one sits in
  custom properties nothing reads: code blocks stayed white in the field
  edition through 0.10 with every gate green. `prose.css` picks the edition
  with `light-dark()`.
- **Pagefind indexes `<main>` minus `excludeSelectors`** (`astro.config.mjs`).
  Anything new that is chrome rather than teaching — status lines, answers,
  navigation — belongs in that list, or it leaks into every search excerpt.
- **Completion is written once.** The lesson page owns the rule (teach-back
  and quiz) and records `ldd:complete:<locale>:<id>`; track pages only read
  that key. Nothing else re-derives completion.
- **The masthead stops being sticky below 50rem**; a lesson's step strip is
  then the only sticky chrome, and `scroll-padding-top` follows it so focus is
  never hidden (WCAG 2.4.11). Change both together.
- **No kicker above a heading, and no Unicode glyph as an icon.** A label may
  precede a heading only when it carries data the heading does not (a track or
  lesson position numeral, the explorer's instrument labels). A lesson's `<h1>`
  is exactly its title — the Article headline repeats it (`seo.test.mjs`) — so
  the position numeral sits outside it, `aria-hidden`, with the crumb carrying
  it for assistive tech. Icons come from `src/components/Icon.astro` and marks
  are drawn (`.star-mark`, `.reticle`); an arrow inside a text label (“Next
  lesson →”) is type, not an icon. No monospace eyebrow labels and no
  numbered section labels (`01/02`) unless the sequence is data.
- **Astro scopes with a class** (`scopedStyleStrategy: 'class'`), so tests and
  scripts match class *tokens*, never an exact `class="…"` value: every scoped
  element carries an extra `astro-…` class.
- **View-transition names must be unique per page**, or the browser skips the
  whole transition. A lesson's star (`star-4-2`), its track's chart
  (`chart-4`) and the track title (`track-title-4`) share names across the
  track page, the home/index catalogs and the lesson, which is what makes the
  constellation fly into the lesson plate. `tests/course-player.test.mjs`
  checks uniqueness on every page; names in CSS (`masthead`, `syllabus`,
  `lesson-steps`) appear once per page by construction.
- **A closed `popover` is only `display: none`.** The syllabus is one
  `<nav popover>`: a drawer (light dismiss, Escape, focus return for free)
  below 80rem, shown in place as a sticky sidebar above it by overriding that
  style. Preflight zeroes the popover's `margin`/`inset`; restate them.
- **Progress is applied after render by `progress-client.ts`**, reading
  `ldd:complete:<locale>:<id>` and `ldd:last:<locale>` (the continue link,
  validated as untrusted input by `parseLastVisit`). Everything it fills ships
  `hidden`; the HTML stays identical for every visitor.
- **Anchor offsets have one source: `scroll-padding-top` on the root.** A
  `scroll-margin-top` on a heading adds to it, and every jump lands a header
  too low (measured at ~107px instead of ~16px while both were set).

## Performance: read this before touching the bench

`scripts/bench.mjs` reports **two** numbers and they mean different things:

- **server** — observed latency minus a measured TCP-handshake RTT. What the
  site controls. This is what the gate is on (< 50 ms p95).
- **wire** — what the measuring machine actually saw, including ~40 ms of
  São Paulo→edge physics that no optimisation can remove.

Quoting the wire number as "the site is slow" or the server number as "what
users experience" are both wrong. The report prints both for that reason.

Four countermeasures are baked in because benchmarks here have lied before:
`--iter` is floored at 16 (a p95 over 5 samples is just the maximum); every
route asserts its **own** unique `data-page-marker` and duplicates are a hard
error (a shared footer string once passed pages serving only a skeleton);
`loadavg` is recorded per run; and deltas under ~5% are noise on a loaded
machine, not wins.

`--self-test` forces an impossible budget and **requires** every route to fail.
A gate never seen red is not a gate. Run it after changing the harness.

## Cloudflare

**Static assets only. There is no Worker script and no binding of any kind** —
`wrangler deploy --dry-run` should report assets and `No bindings found`. An
HTML request therefore never starts an isolate, which is the entire performance
argument. Do not add `main` or bindings to `wrangler.jsonc`.

- `compatibility_date` is the date the config was actually tested, not an old
  pinned example. Keep it current when you touch the deploy.
- Named environments do **not** inherit `assets` or anything else. Every `env.*`
  re-declares the whole block or staging goes up broken and silent.
- `wrangler deploy` exits 0 with empty output in non-TTY. **Never trust its
  stdout.** Verify with `wrangler versions list` plus `pnpm verify:live`.
- `pnpm verify:live --target staging|production` is the release proof: every
  `dist/` file byte-identical on the target (the home page also when requested
  with browser headers, which is the only way to see an edge-injected script),
  the generated CSP, Brotli, localized 404s, the `www` redirect on production,
  and the real explorer
  canary in three engines — open `/explore/`, follow the server-rendered
  `[data-detail-cta]` “View lesson” link, and require the track-qualified
  lesson at the current version. A green local link gate does not prove that
  the newest asset version reached the live Worker.
- **Playwright screenshots trip the CSP in WebKit.** `page.screenshot()`
  injects a caret-hiding `<style>`, and WebKit logs "Refused to apply a
  stylesheet" for it. That is the policy working, not a site defect; checks
  that watch the console must not take screenshots.
- Run wrangler and vite under Node, never Bun — wrangler hangs silently after
  its first API call under Bun.
- Smart Placement stays off: static assets already serve from the nearest
  location, and there is no Worker to place.
- **Same-site navigations are prefetched and prerendered by Speculation
  Rules** (since 0.20): `gen-headers.mjs` adds `Speculation-Rules:
  "/speculation.json"` to `/*`, detaches it from `/_astro/*`, `/pagefind/*`
  and `/og/*`, and serves `public/speculation.json` as
  `application/speculationrules+json` (a browser ignores any other type).
  Both run at `moderate` eagerness (hover or pointer-down); prerender
  excludes `/explore/` (three.js) and non-page URLs. A header, not an inline
  `<script type="speculationrules">`, because that would cost a CSP hash.
  `verify:live` checks the header and the media type on the target.
  The header belongs on documents only: `gen-headers.mjs` detaches it from
  every non-HTML file it finds in `dist/`, and `verify:live` checks
  `robots.txt` on the target.
- **The zone's Speed Brain adds a rule set of its own.** On production a
  response without a `Speculation-Rules` header gets `"/cdn-cgi/speculation"`
  (conservative prefetch): all nine non-HTML paths probed on 2026-11-29
  carried it, and none carried ours. Staging on `workers.dev` is off the zone
  and never shows it. Cloudflare documents that an origin header is never
  overridden, so HTML keeps ours. The header applies a rule set only to a
  Document its response creates (HTML §7.6.3): fetched as a subresource, the
  file ignores it; opened directly, the browser may fetch Speed Brain's rules,
  but a text, XML or SVG file has no links for them to prefetch.
  `verify:live` therefore fails only when `robots.txt`'s header list includes
  the build's own value, and prints any other value as a note. Production
  0.20.0 first failed the stricter check, which counted any header. Speed
  Brain is an owner zone setting, left on as of 2026-11-29.
- **A prerendered page writes nothing until it is shown.** Hovering a link must
  not record a visit or touch completion. The teach-back and the quiz write
  only on input, and the theme toggle never writes on load (a corrupt value
  stays and reads as "auto" everywhere); a script that writes on load checks
  `document.prerendering` and finishes on `prerenderingchange`.
  `Lesson.astro` gates its writes on its own activation
  flag, because the teach-back's activation event reaches it first
  (`docs/models/LessonCompletion.tla`, and the unit test named after its
  counterexample). The sky waits for activation before it probes WebGL.
  A new script that writes storage follows the same rule.
- **No Early Hints.** Only Cloudflare's Pages documentation says `_headers`
  `Link` preloads become a 103; the Workers Static Assets headers page never
  mentions Early Hints (read 2026-11-29). No `Link` header is sent until a
  live request shows a 103 from this Worker.
- **`! Header` removes only what an earlier rule added**, so the `/*` rule
  stays first in `_headers` and each detach follows it.
- Asset limits: 100,000 files per version, 25 MiB each. The build emits ~1,815
  files, 559 of them PNGs (a social card per indexable page plus the logo).
- `not_found_handling: "404-page"` needs a real `404.html` to resolve to.
  `src/pages/404.astro` and `src/pages/pt-br/404.astro` are it; without them
  every bad URL returns a zero-byte body, which is how it shipped once already.
- **The not-found walk matches a literal `404.html`, and `html_handling:
  "auto-trailing-slash"` hides one.** The walk climbs from the requested path
  (`/pt-br/x/404.html` → `/pt-br/404.html` → `/404.html`), but that mode
  307-redirects `/file.html` to `/file`, and a sibling `404/index.html` claims
  `/pt-br/404/` and shadows the literal name. `finalize-dist.mjs` therefore
  emits `<locale>/404.html` **and deletes the directory form**. Both halves are
  load-bearing; with only the copy, pt-BR still served the English page. No
  local gate can see this — the asset router decides it, so the only proof is a
  live request for a missing pt-BR URL.
- **Never set `Cache-Control: no-transform` on HTML.** It does stop Cloudflare
  rewriting the payload at the edge, which is tempting as a way to block
  injected third-party scripts — and it disables the CDN's Brotli/gzip on those
  responses at the same time, because the directive forbids every intermediary
  from transforming the body and Cloudflare is one. Uncompressed HTML is a far
  worse regression than the thing it fixes.
- **The zone can inject script the build never emitted.** Cloudflare Web
  Analytics with automatic setup adds `static.cloudflareinsights.com/beacon.min.js`
  at the edge, for browser requests only — invisible to `curl` without a browser
  `User-Agent` and `Accept`, and absent from `dist/`. The hash-pinned CSP blocks
  it, so it collects nothing and logs a violation in every visitor's console.
  The fix is `auto_install: false` on the RUM site, not a CSP allowlist: a
  third-party script origin would cost the property that makes the privacy
  claim structural. RUM for this site is set to **Disable** (confirmed
  2026-09-15), and the ruleset stays off on purpose: do not add
  `static.cloudflareinsights.com` to the CSP. `pnpm verify:live` fails if the
  edge injects anything into the home page, so run it after any zone change.
- **Pagefind's language order is not stable between builds.**
  `finalize-dist.mjs` sorts `pagefind-entry.json`'s languages; without that, a
  rebuilt `dist/` for the released commit does not match production byte for
  byte.
- **The zone's `google-site-verification` TXT record keeps Search Console
  verified.** The site is a Search Console Domain property (added 2026-09-26,
  sitemap `sitemap-index.xml` submitted and processed). Deleting or editing
  that apex TXT record unverifies the property silently. Bing is not
  registered: its Google sign-in failed with `oauth_failure`, and it reads the
  sitemap from `robots.txt` until someone adds the site there.
- **`www` redirects to the apex in the zone, not in this repo.** A Single
  Redirect matching host `www.llmdeepdive.com` on both http and https (301 to
  `https://llmdeepdive.com` plus the path, query string preserved; widened from
  the earlier `https://www.*` wildcard on 2026-10-03) runs before the Worker. Keep `www.llmdeepdive.com` as a custom domain in
  `wrangler.jsonc` anyway: it provides the DNS record and certificate the
  redirect needs. A byte-comparison canary against `www` now follows one
  redirect.

**`/.well-known/security.txt` expires.** RFC 9116 requires an `Expires` under a
year away; `tests/rendered-html.test.mjs` fails once it is past or more than a
year out. Renew the date in `public/.well-known/security.txt` when it does.
`SECURITY.md` holds the disclosure policy and the leaked-credential runbook.

## Static-only architecture

There is no API, no database and no server-side state. This is a decision, not
an omission.

The consequence worth keeping: **the privacy promise is structural.** Teach-back
prose and quiz results cannot reach a server because there is no server.

## Search metadata

`src/lib/seo.ts` owns titles, social-card data and JSON-LD; pages and the card
endpoint both build from it. `Base.astro` refuses an indexable page without
`imageAlt` and `structuredData` (a type error), and a `noindex` page (the 404s)
gets no canonical, alternates, card or JSON-LD. `tests/seo.test.mjs` asserts the
whole contract against `dist/`.

- **No page exists only for search.** Google's guide to its AI search
  features says pages made for query variations mainly to manipulate results
  violate its scaled content abuse policy (its doorway-abuse policy covers the
  same pattern). A new route needs teaching content of its own; metadata work
  goes into the pages that already have it.
- **Only structured-data types Google supports for this kind of page.**
  `WebSite` + `Organization` on the home pages, `BreadcrumbList` on every other
  page, `AboutPage` + `Person` on `/about/` and `/pt-br/about/`, `Article` (with
  `Person` author) on lessons. No `Course` (Google's course list requires
  instructor-led courses with a roster of students, and a mismatch risks a
  manual action), no `FAQPage` (retired 7 May 2026), no quiz or Q&A markup.
  Never state a date the corpus does not hold: the Article has no
  `datePublished` (a citation's publication year is the source's own date).
  The Article has no `image` either: Google asks for images "relevant to the
  article, rather than logos or captions", and the social card is both.
- **JSON-LD is a data block, not a script.** Browsers never run it and CSP does
  not govern it, so `gen-headers.mjs`, `bundle-budget.mjs` and the CSP test skip
  `type="application/ld+json"`. Hashing it would add one CSP hash per page and
  blow the 2,000-character line in one build. `serializeJsonLd` escapes `<`.
- **Social cards are `/og/<page path>.png`**, drawn by
  `src/pages/og/[...slug].png.ts` with satori (text to paths, bundled fonts) and
  sharp. Never render card text as SVG `<text>` through the system's fonts: the
  PNG would depend on the build machine and break byte-identical rebuilds. A
  glyph no bundled font covers fails the build; add a font subset in
  `og-render.ts`, never a silent fallback.
- **`og:image` is `/og/<page path>.png?v=<hash>`**, the first eight hex digits
  of that PNG's SHA-256, stamped by `finalize-dist.mjs`. X, WhatsApp, LinkedIn
  and Slack cache a preview image by its URL for a week or more, so a card
  redrawn at an unchanged URL keeps showing the old picture: 0.11.0 redrew all
  284 cards and X went on showing the previous ones. Never write a card URL without
  the version, and never derive the version from anything but the built file.
- **A stale preview is not a site defect until the crawler has read the page
  again.** The version reaches a platform only when it fetches the HTML, and X
  answers from a stored preview without asking the site. On 2026-10-05, after
  0.11.1, X still showed the home card from its crawl of 2026-10-01, and the
  edge had logged no X request for `/` since before the release; WhatsApp
  fetched the page and the card in the minute the link was shared and showed
  the current one. Check this before changing code: Cloudflare's
  `events.httpRequests` dataset (`cf analytics sql post` with the zone scope)
  lists every crawler request. A real X fetch has `userAgent` `Twitterbot/1.0`
  and `verifiedBotCategory` `Page Preview`; a `curl` that borrows the agent has
  an empty category. If X has not asked for the page since the release,
  production is not the cause and no deploy changes what X shows. X's current
  documentation (`docs.x.com`) has no page on cards, so when it refreshes a
  stored preview is not known here. X stores the preview per shared address:
  the same day `/?v=0.11.1` drew the current card, and the edge logged X's read
  in the second the link was pasted. The site ignores query strings, so that
  address is the same page, and it is the way to share a link before X
  refreshes the plain one.
- **Sitemap `<lastmod>` comes from lesson frontmatter** (`scripts/sitemap-lastmod.mjs`),
  never from the build clock; a page with no content date gets none.
- **Changing a lesson means moving its `updated` date.** The date is visible
  and published as `lastmod`, `dateModified` and `article:modified_time`.
  `tests/content-dates.test.mjs` compares it with the last commit that changed
  the file (a date-only commit does not count) and needs full Git history.
  Before it existed, 199 revised lessons kept an August date for weeks.
- **Lesson titles gain their track only when the whole title fits 60
  characters; every other title is written to fit it.** Titles must stay
  unique within a locale.
- **Summaries are the descriptions search results show**, so they are plain
  sentences. 0.9.1 rewrote 54 that ended in the same "X — and Y" twist;
  `tests/seo.test.mjs` fails a description containing " — and " or " — e ".
  An appositive dash is ordinary punctuation and stays legal.
- **No TeX reaches the HTML.** KaTeX attaches each formula's source as a MathML
  `<annotation>`; browsers never show it, but Google indexed it (lesson 4.3's
  snippet read "d k \sqrt{d_k}"). `math-annotation.mjs` drops it from Markdown
  and `learning-model-answer.ts` from model answers; `tests/seo.test.mjs`
  fails any built page that carries one.
- `/llms.txt` keeps the llmstxt.org shape (one H1, a blockquote, H2 sections of
  link lists only; Lighthouse's agentic-browsing audit fails anything else) and
  is served `noindex`. Google Search does not read it: do not claim a ranking effect.

## Content

Lessons: `src/content/lessons/{en,pt-br}/<track>/<id>.mdx`. Schema in
`src/content.config.ts` (Astro 7 path, Zod 4).

**How lessons are written lives in `docs/WRITING.md`**: the reader is a junior
developer, every new term is defined where it first appears, a worked case
comes before the general formula, and a rewrite never changes what a lesson
claims. Read it before writing or revising prose.

Every lesson is **concept → analogy → optional lab → teach-back → quiz**. A
lesson completes only when the teach-back is ≥80 characters and ≥15 words *and*
the quiz is answered correctly. `pnpm verify:learning` drives the built lesson
page in Chromium and WebKit to check that rule and that a reload never
withdraws a recorded completion; the unit suite fakes the script ordering that
makes the reload case real.

**Quiz answers must not be guessable by length.** `content:parity` fails a
locale where the correct option is uniquely the longest in more than 20% of
items or uniquely the shortest in more than 35%, and any track over half in
either direction; it also fails a track whose answer positions repeat. The
gate is a floor: changing an existing option is an *assessment repair*
(`docs/WRITING.md`), reviewed on another model, because a swapped option
once left an answer key pointing at a wrong answer with every gate green.

Markdown runs on the **unified** pipeline, pinned over Astro 7's Sätteri default
— see `docs/adr/0001`. Math, callouts (`:::note`, `:::insight`, `:::warning`,
`:::caveat`), heading anchors and Shiki all work; verify against emitted HTML if
you change the pipeline.

**Math is MathML only — do not restore KaTeX's default output.** `rehype-katex`
defaults to `htmlAndMathml`, which emits two parallel renderings and relies on
`katex.min.css` to hide one. That stylesheet is not imported here, so the
default renders every formula *twice* — invisible to every gate, because both
halves are valid HTML. `output: 'mathml'` renders natively, needs no
stylesheet and no font download (formulas render in system maths fonts), and is what a
screen reader reads. Importing the CSS instead would cost ~23 KB
render-blocking plus font files.

Two MathML layout traps, both shipped once and both invisible to every gate:

- **An inline formula that scrolls must keep its content baseline.** An
  inline-block scroll container takes its baseline from its bottom edge
  (CSS 2.1 §10.8.1), which lifts every inline formula into a superscript.
  Removing the overflow instead makes six lessons scroll sideways at 320px,
  because MathML never wraps. `Lesson.astro` uses `inline-block` +
  `baseline-source: first` where supported (Chromium, Firefox) and
  `inline-flex` otherwise (WebKit); `inline-flex` alone is 1.3px low in
  Firefox. No single display value is exact in all three engines.
- **Tailwind's preflight zeroes MathML padding.** MathML Core ignores KaTeX's
  `columnspacing`, so `global.css` restores `mtd`/`mfrac` user-agent padding;
  without it a matrix `[2 0; 0 1/2]` reads "01/2".

`pnpm render:check` guards both traps in three engines, and its
`--self-test` injects each defect and requires the gate to fail.

**Layout still depends on the visitor's fonts.** Headings use the self-hosted
Deep Dive Sans (ADR 0002), with local fallbacks when the font is unavailable
at first paint. Body text is a system stack: a heading sized for condensed Avenir
on macOS once overflowed a 320px screen under Linux's wider fallback, and a
wide-font sweep found 109 such routes. Headings carry `overflow-wrap: break-word`, uppercase display
titles add `hyphens: auto`, a single-column grid is `minmax(0, 1fr)` rather
than `1fr`, and long identifiers in links wrap. `render:check` repeats the
Chromium sweep with Verdana / DejaVu Sans forced, so this fails on any machine.

`.math-scroll` and `.table-scroll` wrappers ship as named, focusable regions
for no-JS readers; `Lesson.astro` strips those semantics from any wrapper that
does not actually overflow, so short equations are not landmarks or tab stops.

## Figures

Authors write `<Figure id="…" />` in MDX **with no import** —
`src/pages/**/lessons/[...slug].astro` supplies the component via
`<Content components={{ Figure }} />`, and MDX throws at build time naming the
component if that wiring is lost.

One registry entry serves both locales, so the MDX call is byte-identical in
`en` and `pt-br` and a missing translation is a **type** error, not a gate
failure. Definitions live in `src/lib/figures/<track>.ts` — one file per track,
matching the disjoint-directory rule concurrent content work already follows,
because a single registry file would conflict across every session at once.

Four primitives, and the rule that picks the medium is per-*content*, not
per-kind: **SVG draws geometry, HTML holds every string.** pt-BR runs 15–25%
longer than English and SVG `<text>` does not wrap, so a label in an `<svg>` is
a clipped label.

- `flow`, `stack` → real `<ol>`s. They are ordered lists; no ARIA needed.
- `grid` → a real `<table>` with `<th scope>`. A masked attention matrix *is* a
  table, and screen readers already navigate one announcing both headers.
- `plot` → inline SVG for the curve; ticks, axis titles and a `<details>` data
  table in HTML. A one-line alt cannot convey a curve.

Stepped figures use native `<input type="radio">` plus sibling selectors: zero
JavaScript, zero CSP hashes, zero bundle budget, keyboard operation free. The
input is `.visually-hidden` and **never** `display: none`, which would remove it
from the tab order; the focus ring moves to the visible label.

Two cascade traps, both already hit: `.prose ol` (`src/styles/prose.css`) has
specificity (0,1,1), and a single-class figure selector can lose to it, which
once rendered every flow as a prose list. Figure list roots double their
class, and prose.css excludes `figure` lists explicitly. And `.prose` sets its
own reading size, so figures set their own sizes explicitly.

Numbers about the course model come from `src/lib/model-facts.ts` and nowhere
else. Track 10's figures describe other systems (Qwen3-VL, the JEPA papers):
their numbers live in `src/lib/figures/10-video-and-world-models.ts` with a
source comment beside each, and the 10.1 plot calls the same `videoTokens`
function as the lab.

`pnpm content:figures` resolves every referenced id against the real registry
and the real corpus, requires both locales to reference the same figures, and
flags a pt-BR label identical to its English twin unless it is notation or a
term AGENTS.md keeps in English. It cannot judge whether a figure is *true* —
that still needs a reader.

pt-BR is a real translation, not machine output. Industry-standard English terms
(*embedding*, *attention*, *fine-tuning*) stay English inside Portuguese prose.
Course structure does not: a track is a *trilha* and a lesson an *aula* in
pt-BR prose, as in the interface, and `content:parity` fails on "track" or
"lição" outside code spans.

**Numbers are localised, notation is not.** pt-BR prose groups thousands with a
period and marks decimals with a comma (`262.144`, `1,5 MiB`); EN prose keeps the
EN convention. Inside `$…$` and `$$…$$` nothing is localised — math is
byte-identical across locales — *except* prose inside `\text{…}`, which is
translated. Two independent reviews found the same defect when this drifted: one
comma meaning thousands in a sentence and decimals two sentences later.

**Never write a bare `$` before a digit.** `remark-math` parses it as the start
of an inline formula and swallows the sentence into garbled KaTeX. Prices are
written `USD 0.45`. This shipped once and was caught only by comparing rendered
HTML, not by any gate.

**Qwen3.8-27B is the course's running worked example.** Every number about it
comes from the model card and its `config.json`; the model has **no technical
report**, so training-token counts, dataset composition, cutoff and training
compute must never be stated. The KV-cache arithmetic is derived once in lesson
7.2, the serving memory budget once in 9.3 and the training-state budget
(16 bytes per parameter under the illustrative AdamW recipe) once in 5.7; every other lesson references them rather
than re-deriving, because four parallel writers produced three different budgets
for the same card before this rule existed.

When you touch a number about this model, check whether another lesson owns it;
when you describe how it was made, check that the model card actually says so.

**Not every number in `model-facts.ts` is a Qwen number.** `LLAMA_CPP_QUANT_BENCH`
holds llama.cpp's published Llama-3.1-8B quantization measurements, used by
lesson 7.13's figures. They live there for the same reason everything else does —
one owner, visible provenance — but no lesson, caption or label may present them
as describing the course model. Bits per weight is model-dependent: 8.7's ~4.7 bpw
for a 16 GB Qwen build and the 4.8944 measured on Llama-3.1-8B are both correct.

Comparison tables are supported: GFM tables render, and `rehypeTableScroll`
(`src/lib/markdown/tables.mjs`) wraps each one in a focusable, labelled,
horizontally scrollable region so a wide table never makes the page scroll.

**Labs are real, and they are measured.** A lesson declares
`lab: { id, kind, budgetKb }`; `Lesson.astro` renders the component matching the
id from `src/components/labs/`. A lab **server-renders its defaults**, so a
reader without JavaScript gets a worked example, not an apology — and those
defaults must reproduce the lesson's own worked numbers, or the page contradicts
itself. Do not add a no-JS submit button: pages are prerendered and never read a
query string, so the control would lie. `pnpm budget` enforces the declared
`budgetKb` and also counts **inline** script bytes: since 0.9 Astro emits
every processed script as a file (`assetsInlineLimit: 0`), but an inline one
would otherwise be invisible to every budget.

Lab arithmetic lives in `src/lib/lab-math.ts` and input handling in
`src/lib/lab-form.ts`; the server-rendered defaults and the browser both call
them, so they cannot disagree. Verdict copy reaches the script through
`data-*`. Lab inputs are `type="text"` with `inputmode="decimal"`, never
`type="number"`: Chrome reads a number input in
the browser's UI language and Safari rewrites a typed comma, so "1,5" on a
pt-BR page is not reliably 1.5. An invalid input blanks every result rather
than leaving the last valid answer beside it.

## Agent-engineering tracks and the examples project

Tracks 14–25 teach building agent systems; their plan is
`docs/plans/agent-engineering/plan.md` and the frozen decisions (inventory,
pins, writer contract, labs) are `docs/specs/agent-engineering/`. Their
exercises live in `examples/agent-engineering/`, a uv project that never
enters the website's package manifest:

```bash
cd examples/agent-engineering
uv sync --frozen --all-groups
uv run --frozen python -m unittest discover -s tests            # core, offline
uv run --frozen python -m unittest discover -s tests_frameworks # LangGraph, Temporal
uv run --frozen python -m unittest discover -s tests_browser    # Playwright portal
uv run --frozen python -m unittest discover -s tests_postgres   # needs AGENTLAB_PG_DSN
```

CI's `examples` job runs all four (Postgres as a service container). Rules
that keep the lessons true:

- **A lesson may call code runnable only if a test runs it.** A block that
  quotes the project starts with `# file: examples/agent-engineering/<path>`
  and `content:excerpts` fails unless the rest appears in that file verbatim.
  Anything else (Firecracker on KVM, live Slack or Teams calls, E2B) says in
  the prose that the course's CI does not run it.
- **Evidence has four kinds and they never merge**: source-reviewed,
  fixture-tested, live-model-tested, environment-tested (the project README).
  A scripted-model pass is not a claim about a real model.
- **Identity comes from the trusted runtime**, never from model output: the
  records in `agentlab/domain.py` are strict and take a `Principal` from the
  controller. Times are timezone-aware.
- New lessons' `unlocks` are the exact inverse of new lessons' prerequisites;
  existing lessons' frontmatter does not gain forward unlocks.
- Postgres tests create and drop their own `agentlab_test_*` database and
  roles; they never touch another database.

## External systems reference

The published corpus is tracks 0–34 (239 lessons per locale across three parts,
with 272 zero-JS animated figures styled from `src/styles/figure.css`); documentation
must describe that shipped scope exactly. Part 3 (tracks 26–34, AI engineering
in production) keeps its derived math for tracks 26–33 in `src/lib/engineering-math.ts`, pinned
against both locales and the two Part 3 labs (`rag-eval`, `ai-system-budget`) by
`tests/engineering-math.test.mjs` and `tests/engineering-content.test.mjs`; Track 34
(`34-a-model-in-your-browser`, 8 bilingual lessons) keeps its single numeric source of
truth for Qwen3-0.6B and `examples/qwen-local-lab/` in `src/lib/browser-lab-facts.ts`
(structurally separate from `src/lib/model-facts.ts`), with CI's `lab` job rebuilding
vendored engines via `fetch_vendor.py`, building `dist/index.html`, and running its Node
and Python test suites; the next-token `token-sampling` lab in lesson 7.4 is backed by `src/lib/sampling-math.ts`
and `tests/sampling-math.test.mjs`; the Part 3 plan and frozen inventory live in
`docs/plans/ai-engineering-roadmap/`. Tracks 7 and 11–13 (Inference and
Efficiency, Mac Studio Ultra and MLX, DGX and CUDA, llama.cpp in depth) pin
their software: MLX `v0.32.3`, mlx-lm `v0.32.0`, ddalcu/mlx-serve `v26.10.1`,
ashhart/TensorFold `v1.2.1`, jundot/omlx `v0.8.5`, PyTorch `v2.15.0`, and llama.cpp `b11380`. Re-read
a flag at the pinned tag before changing it, and move the pin in every lesson
of the track at once (`tests/content-pins.test.mjs` fails a track that cites
two revisions of one repository). Lesson 11.1 owns the M5 Ultra bandwidth
quotients, 12.1 the DGX Spark's and 12.2 the DGX Station's; the rest reference
them. Hardware figures there are vendor claims read on 2026-10-03, labelled as
such.

Track 10 (video and world models)
cites Qwen3-VL's technical report for video tokenisation and the JEPA papers
(I-JEPA, V-JEPA, V-JEPA 2, V-JEPA 2.1, VL-JEPA) directly; none of it is a claim
about Qwen3.8-27B.

Mixture of experts lives in lessons 4.18 (router and expert budget), 5.14
(balancing), 5.15 (upcycling and stability), 5.16 (expert parallelism) and 7.14
(serving). Their source is *The Ultimate MoE Training Handbook*
(`huggingface.co/spaces/huggingface/moe-blogpost`, revision `ef70726`, read
2026-11-06). **It has no licence**: cite its facts and measurements, never copy
its prose or figures. Every number in those lessons is either a `MOE` derived
fact, a `moe-math` result, or a cited measurement, and
`tests/moe-content.test.mjs` checks the prose of 4.18, 5.16 and 7.14 against
the module, in both locales. Flags were
checked against Megatron-LM at `d6316eb45`, the handbook's pin; teach the
mechanism and name the flag as a dated example, never the reverse. The prose
itself is checked for copying by `pnpm content:overlap`, which needs a local
copy of the chapters (`HANDBOOK_DIR=… pnpm content:overlap`) because the source
cannot be vendored; it scans for shared 12-word sequences and ignores YAML
frontmatter, where citation titles must stay verbatim. The page the Space serves
is an iframe shell, so the readable text lives at
`huggingface-moe-blogpost.hf.space`.

The Kimi K3 implementation reference is
[Kimi K3 in C](https://github.com/FareedKhan-dev/kimi-k3-in-c). For the streaming
mechanism, read upstream `docs/ARCHITECTURE.md`, `src/io/k3_trunk.c` and
`src/cache/k3_cache.c`; for measurements, read `docs/data/README.md` and its
linked logs. Lesson 7.12 owns the bilingual case study. Cite a fixed upstream
revision and distinguish process RSS, checkpoint storage and generation speed;
memory budgets measured on a server are not laptop benchmarks.

The two-Mac RDMA TP2 GPU+ANE hybrid reference is
[ANEMLL Forge TP2](https://github.com/Anemll/anemll-forge/blob/1f6005666a5e2a7b0e147d9613431319aa2edb08/docs/papers/tp2-two-mac/paper.md)
(MIT license, pinned at `Anemll/anemll-forge@1f6005666a5e2a7b0e147d9613431319aa2edb08`
and `Anemll/tb4-rdma-enabler@be00b1a206daf846893e8f00d252b82a99a16baf`, enforced
globally by `tests/content-pins.test.mjs`). Lesson 11.6 owns the bilingual case
study and `ANEMLL_TP2` in `src/lib/model-facts.ts` owns its verified numbers.
Always keep Forge C1 (quantized coding-adapter-merged Qwen3.8-27B on two
170 GB/s M6 Mac minis with side-loaded TB4 RDMA vs Apple TN3205 TB5 RDMA)
separate from unmerged base Qwen3.8-27B, M5 Ultra estimates, and TensorFold
benchmarks, and keep the 27 Nov matched run separate from the 28 Nov served
build and draft-placement study.

The dual-engine Apple Silicon serving reference is
[oMLX](https://github.com/jundot/omlx/releases/tag/v0.8.5) (`Apache-2.0`, pinned
at `jundot/omlx@v0.8.5` alongside `pytorch/pytorch@v2.15.0`, enforced globally
by `tests/content-pins.test.mjs`). Lesson 11.4 owns the bilingual walkthrough
(with cross-references in lessons 7.5 and 8.9) and `OMLX_BENCHMARKS` in
`src/lib/model-facts.ts` owns its verified numbers, driving figure
`t11-omlx-dual-engine`. Keep the three hardware regimes separate: M3 Ultra 512 GB
BF16 batch-1 MPS comparison (`#5844`), M5 Ultra MLX speculative decode gains,
and 64 GB M5 Pro Inkling 2 `affine8` KV-cache memory measurements (`#5755`).

## Docs

`MEMORY.md` (curated state) + `FOR_YOU_KNOW.md` (plain-language explainer) +
`PRODUCT.md` (product facts) + `DESIGN.md` (visual system) + `docs/WRITING.md`
(lesson voice). Read `MEMORY.md` when opening the repo; `DESIGN.md` before
visual work, `PRODUCT.md` before product copy and `docs/WRITING.md` before
lesson prose.

## Package management

- **Use pnpm exclusively.** Never use `npm install`, `yarn`, or `bun install` — they ignore `pnpm-lock.yaml` and create duplicate physical copies of every dependency.
- Setup / CI: `pnpm install --frozen-lockfile`
- Add dependency: `pnpm add <pkg>` · dev: `pnpm add -D <pkg>`
- Run scripts: `pnpm <script>`
- `node_modules/` is disposable: hardlinked views into the shared pnpm store. Deleting it is always safe; reinstall is fast and offline. Never commit or edit it.
- `pnpm-lock.yaml` is the source of truth: commit it, never hand-edit.
