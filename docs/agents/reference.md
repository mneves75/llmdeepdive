# AGENTS Reference — llmdeepdive.com

Detailed architecture contracts, domain invariants, Cloudflare edge mechanics, and external systems references behind root [AGENTS.md](../../AGENTS.md), which stays compact.

---

## Signal Observatory & 3D Sky Contracts

### Explorer & Signal Observatory (`Invariant 4`)

- Three.js is never on the critical path: dynamic `import()` behind an `IntersectionObserver`, after a WebGL feature check, with a real `.catch()`. Poster renders first; WebGL replaces it. One long-lived `Stage`, never one renderer per lab.
- The explorer opens with a four-step token walkthrough. Keep its native controls operable without JavaScript. Token IDs come from the pinned Qwen tokenizer on plain text. Label contextual vectors and probabilities as illustrative in both locales. The home embedding bars use actual checkpoint coordinates on a common scale. See the [measurement procedure](../audits/graphics.md).
- The layer inspector reads architecture and cache arithmetic from `model-facts.ts` and `lab-math.ts`. Keep both memory explanations and the five sequence lengths available without JavaScript. Only enable the layer slider once the inspector is ready.
- Below it, the **Signal Observatory** contract applies: every component in `COMPONENTS` has a selectable 3D port, an evidence-drawer state and a valid lesson link. The specimen keeps visible input→output direction and bilingual layer identity.
- Since 0.9 it is an armillary instrument on one steel axis: porcelain embedding and LM-head plates, ink-enamel decks with engraved dials, attention as a dome whose query–key arcs thicken with the attention weight, one warm gold FFN core (`--tier-core`), calibration hoops for norms and porcelain side meridians for the two residual bypasses; the selected port carries the crimson reticle.
- Colours come from CSS tokens (`src/lib/three/palette.ts` reads them, re-read on theme change); motion runs on the shared clock (`src/lib/three/clock.ts`, the 180 s sky period). Do not restore rainbow slabs. Keep the model procedural unless a real interaction requirement justifies a downloaded asset.
- Update `tests/transformer-scene.test.mjs` when that mapping or geometry changes, then verify `/explore/` in a real desktop and mobile browser.

### Home & Tracks-Index 3D Sky

- The home and tracks-index charts lift onto a 3D sky (`src/lib/sky-client.ts`, `src/lib/three/scenes/sky.ts`) built from the server-rendered SVG itself, so the two cannot disagree.
- Same rules as the explorer: dynamic import only after an `IntersectionObserver`, a WebGL check, page load and idle; a real `.catch()` that leaves the poster; no wheel or touch-scroll capture; stopped offscreen, when hidden, when paused (`[data-motion-toggle]`) and under reduced motion.
- It owns its own renderer — one WebGL context per page, never two.
- The chart has one band per course *part* (the track field `part`: `models`, `agents`, then `engineering`), each laid out as the whole sky once was, stacked vertically in one SVG (`1000 × 1800` for three parts); that is how 35 tracks fit without a second chart or a second context. A track with no lessons yet draws nothing.
- `tests/sky-layout.test.mjs` runs every geometry check against the published corpus and the full planned catalog in `docs/specs/agent-engineering/inventory.json`. Its contract (poster-identical first frame, no three.js in the boot module, every point in view over the sway) is `tests/sky-scene.test.mjs`; the 2D layout it lifts is `tests/sky-layout.test.mjs`.

### Leaving Mid-Load & Geometry Traps

- **Leaving mid-load is not a failure.** WebKit and Firefox reject module imports the moment cross-document navigation starts, so both the outer `import('./explorer-stage')` in `explorer-client.ts` (as well as `base-runtime.ts`/`core-runtime.ts` lazy imports) and the inner Three.js stage chunks in `stage-driver.ts` guard their promises against cancellation, marking the explorer as leaving on the Navigation API's `navigate` event (clearing on `navigateerror`) — never `beforeunload`, which iOS Safari does not fire and which keeps a page out of Firefox's back/forward cache. A page restored from that cache after such a cancellation reloads: Chromium never retries a failed module import in the same document, and Playwright's WebKit does not even after a reload. `render:check` verifies both Stage-1 (`explorer-stage`) and Stage-2 (`stage`) cancellation/failure paths and asserts zero uncaught `pageerror`s in three engines except that WebKit restore, which it reports as not covered.
- **The scene must fit the stage envelope.** Nothing auto-frames the model — camera, fov, fog and floor are fixed constants. `src/lib/three/envelope.ts` publishes `FIT_SIZE` and `STAGE_FLOOR_Y`; a scene that outgrows them does not merely sit off-centre, it sinks through the floor and clips the canvas at whatever size the author happened to be looking at. The regression test asserts both. A review harness with its own camera and no floor will not catch this — only `/explore/` will.
- **A concept render is proportion and material intent, not a contract.** It has no obligation to be architecturally true, and matching its silhouette once put a *third* residual bypass into the model; a decoder block has exactly two. When the picture and the architecture disagree, the architecture wins — this is a teaching product. Silhouette-similarity scores against a generated reference are not a gate; the tests and `/explore/` are.

---

## CSP & Asset Inlining Details (`Invariant 6`)

- Cloudflare *drops* a `_headers` line above 2,000 characters, and the site then serves **no CSP at all** — silently, with every local gate green.
- The line is at 505 characters since 0.20: `build.inlineStylesheets: 'never'` and `vite.build.assetsInlineLimit: 0` (`astro.config.mjs`) make every component stylesheet and processed script a hashed file, so only one `is:inline` script (theme pre-paint) and one `is:inline` style are hashed; the Pagefind loader became part of the bundled search module in 0.20.
- That inline style is the cross-document view-transition opt-in, and it must stay inline and first in `<head>`: Chromium reads the incoming page's opt-in when it reveals it, and with the rule only in the linked stylesheet most navigations aborted (`ViewTransition opt-in disabled`; measured 0–2 of 8 vs 8/8 inline). `tests/course-player.test.mjs` asserts it.
- `gen-headers.mjs` appends a sha256 per distinct inline `<script>` (~55 chars) and per distinct inline `<style>` (~110, in both `style-src` and `style-src-elem`); see `docs/adr/0002`.
- Three rules keep the figure system at zero JavaScript:
  - **Never `define:vars` on a `<style>` or a `<script>`.** It emits one inline block per distinct value set, one hash each, and destroys the policy. Pass values as `style="--x: 42"` attributes; `style-src-attr 'unsafe-inline'` permits them.
  - **A component's `<script>` must be data-free and byte-identical everywhere**, reading parameters from `data-*`, so one bundled file serves every route. An `is:inline` script is a classic script sharing one global lexical scope with every other one, so wrap its body in a block.
  - A static scoped `<style>` in an `.astro` file costs **zero** hashes — it is linked from `_astro/*.css`. Per-route render-blocking CSS is budgeted at **70 KB** (and initial JS at **13 KB**) by `bundle-budget.mjs` (worst `/explore/` ~10.3 KB JS, worst lesson route ~64.6 KB CSS in 0.26.x). Lesson prose and the calculator labs are plain stylesheets imported by `Lesson.astro` (`src/styles/prose.css`, `src/styles/lab.css`), not scoped copies.
- `gen-headers.mjs` fails the build when the line exceeds 1,900, so `pnpm deploy:*` after `pnpm build` cannot ship a dropped policy; `tests/rendered-html.test.mjs` asserts the same ceiling and pins the number of inline script and style hashes, because `gen-headers.mjs` trusts whatever inline code it finds — a new inline block must be a reviewed change there.

---

## Frontend Rules That Have Failed Silently

- **An element a script creates carries no Astro scope class**, so a scoped selector never matches it. Style runtime-built markup with `:global()` under a scoped parent (`.search__results :global(a)`). Search results shipped as one unstyled run-on paragraph because of this, with every gate green.
- **The minimal reset (`src/styles/global.css`, replacing Tailwind preflight in `0.26.0`) preserves `<dialog>` centering and restores `<a ...>` underlines:** restate `margin: auto` on modals when resetting spacing, and keep `text-decoration-line: underline` on inline text links (opting controls out explicitly with `text-decoration: none`) so links in running prose do not rely on color alone (WCAG 1.4.1). `render:check` fails an inline link in running text without an underline, and any visible control without an accessible name.
- **A dark colour lives in `tokens.css` and is neutral.** Field-edition grounds and inks have OKLCH chroma 0 (`DESIGN.md`, "The Night Has No Hue"); `a11y:contrast` fails a tinted one. Four places cannot read a token and copy it instead: `FIELD_PALETTE`, the marker default style, `og-render.ts` and `favicon.svg`. `tests/palette-sync.test.mjs` keeps them equal. Tokens stay six-digit hex inside `light-dark()`: the 3D palette reader parses computed `rgb()`, and a computed `oklch()` would silently fall back to the field palette in both editions.
- **Shiki's dual themes need `defaultColor: false`.** With the default, the light theme is inline `color`/`background-color` and the dark one sits in custom properties nothing reads: code blocks stayed white in the field edition through 0.10 with every gate green. `prose.css` picks the edition with `light-dark()`.
- **Pagefind indexes `<main>` minus `excludeSelectors`** (`astro.config.mjs`). Anything new that is chrome rather than teaching — status lines, answers, navigation — belongs in that list, or it leaks into every search excerpt.
- **Completion is written once.** The lesson page owns the rule (teach-back and quiz) and records `ldd:complete:<locale>:<id>`; track pages only read that key. Nothing else re-derives completion.
- **The masthead stops being sticky below 50rem**; a lesson's step strip is then the only sticky chrome, and `scroll-padding-top` follows it so focus is never hidden (WCAG 2.4.11). Change both together.
- **No kicker above a heading, and no Unicode glyph as an icon.** A label may precede a heading only when it carries data the heading does not (a track or lesson position numeral, the explorer's instrument labels). A lesson's `<h1>` is exactly its title — the Article headline repeats it (`seo.test.mjs`) — so the position numeral sits outside it, `aria-hidden`, with the crumb carrying it for assistive tech. Icons come from `src/components/Icon.astro` and marks are drawn (`.star-mark`, `.reticle`); an arrow inside a text label (“Next lesson →”) is type, not an icon. No monospace eyebrow labels and no numbered section labels (`01/02`) unless the sequence is data.
- **Astro scopes with a class** (`scopedStyleStrategy: 'class'`), so tests and scripts match class *tokens*, never an exact `class="…"` value: every scoped element carries an extra `astro-…` class.
- **View-transition names must be unique per page**, or the browser skips the whole transition. A lesson's star (`star-4-2`), its track's chart (`chart-4`) and the track title (`track-title-4`) share names across the track page, the home/index catalogs and the lesson, which is what makes the constellation fly into the lesson plate. `tests/course-player.test.mjs` checks uniqueness on every page; names in CSS (`masthead`, `syllabus`, `lesson-steps`) appear once per page by construction.
- **A closed `popover` is only `display: none`.** The syllabus is one `<nav popover>`: a drawer (light dismiss, Escape, focus return for free) below 80rem, shown in place as a sticky sidebar above it by overriding that style. Keep `margin`/`inset` explicitly declared so reset styles never clip it.
- **Progress is applied after render by `progress-client.ts`**, reading `ldd:complete:<locale>:<id>` and `ldd:last:<locale>` (the continue link, validated as untrusted input by `parseLastVisit`). Everything it fills ships `hidden`; the HTML stays identical for every visitor.
- **Anchor offsets have one source: `scroll-padding-top` on the root.** A `scroll-margin-top` on a heading adds to it, and every jump lands a header too low (measured at ~107px instead of ~16px while both were set).

---

## Performance Bench Details

`scripts/bench.mjs` reports **two** numbers and they mean different things:

- **server** — observed latency minus a measured TCP-handshake RTT. What the site controls. This is what the gate is on (< 50 ms p95).
- **wire** — what the measuring machine actually saw, including ~40 ms of São Paulo→edge physics that no optimisation can remove.

Quoting the wire number as "the site is slow" or the server number as "what users experience" are both wrong.

Four countermeasures are baked in:
1. `--iter` is floored at 16 (a p95 over 5 samples is just the maximum).
2. Every route asserts its **own** unique `data-page-marker` and duplicates are a hard error (a shared footer string once passed pages serving only a skeleton).
3. `loadavg` is recorded per run.
4. Deltas under ~5% are noise on a loaded machine, not wins.

`--self-test` forces an impossible budget and **requires** every route to fail. A gate never seen red is not a gate. Run it after changing the harness.

---

## Cloudflare Edge, Speculation Rules & Zone Settings

- **Static assets only. There is no Worker script and no binding of any kind** — `wrangler deploy --dry-run` should report assets and `No bindings found`. An HTML request therefore never starts an isolate. Do not add `main` or bindings to `wrangler.jsonc`.
- `compatibility_date` is the date the config was actually tested, not an old pinned example. Keep it current when you touch the deploy.
- Named environments do **not** inherit `assets` or anything else. Every `env.*` re-declares the whole block or staging goes up broken and silent.
- `wrangler deploy` exits 0 with empty output in non-TTY. **Never trust its stdout.** Verify with `wrangler versions list` plus `pnpm verify:live`.
- `pnpm verify:live --target staging|production` is the release proof: every `dist/` file byte-identical on the target (the home page also when requested with browser headers, which is the only way to see an edge-injected script), the generated CSP, Brotli, localized 404s, the `www` redirect on production, and the real explorer canary in three engines — open `/explore/`, follow the server-rendered `[data-detail-cta]` “View lesson” link, and require the track-qualified lesson at the current version. A green local link gate does not prove that the newest asset version reached the live Worker.
- **Playwright screenshots trip the CSP in WebKit.** `page.screenshot()` injects a caret-hiding `<style>`, and WebKit logs `"Refused to apply a stylesheet"` for it. That is the policy working, not a site defect; checks that watch the console must not take screenshots.
- Run `wrangler` and `vite` under Node, never Bun — `wrangler` hangs silently after its first API call under Bun.
- Smart Placement stays off: static assets already serve from the nearest location, and there is no Worker to place.
- **Same-site navigations are prefetched and prerendered by Speculation Rules** (since 0.20): `gen-headers.mjs` adds `Speculation-Rules: "/speculation.json"` to `/*`, detaches it from `/_astro/*`, `/pagefind/*` and `/og/*`, and serves `public/speculation.json` as `application/speculationrules+json` (a browser ignores any other type). Both run at `moderate` eagerness (hover or pointer-down); prerender excludes `/explore/` (three.js) and non-page URLs. A header, not an inline `<script type="speculationrules">`, because that would cost a CSP hash. `verify:live` checks the header and the media type on the target. The header belongs on documents only: `gen-headers.mjs` detaches it from every non-HTML file it finds in `dist/`, and `verify:live` checks `robots.txt` on the target.
- **The zone's Speed Brain adds a rule set of its own.** On production a response without a `Speculation-Rules` header gets `"/cdn-cgi/speculation"` (conservative prefetch): all nine non-HTML paths probed on 2026-11-29 carried it, and none carried ours. Staging on `workers.dev` is off the zone and never shows it. Cloudflare documents that an origin header is never overridden, so HTML keeps ours. The header applies a rule set only to a Document its response creates (HTML §7.6.3): fetched as a subresource, the file ignores it; opened directly, the browser may fetch Speed Brain's rules, but a text, XML or SVG file has no links for them to prefetch. `verify:live` therefore fails only when `robots.txt`'s header list includes the build's own value, and prints any other value as a note. Production 0.20.0 first failed the stricter check, which counted any header. Speed Brain is an owner zone setting, left on as of 2026-11-29.
- **A prerendered page writes nothing until it is shown.** Hovering a link must not record a visit or touch completion. The teach-back and the quiz write only on input, and the theme toggle never writes on load (a corrupt value stays and reads as `"auto"` everywhere); a script that writes on load checks `document.prerendering` and finishes on `prerenderingchange`. `Lesson.astro` gates its writes on its own activation flag, because the teach-back's activation event reaches it first (`docs/models/LessonCompletion.tla`, and the unit test named after its counterexample). The sky waits for activation before it probes WebGL. A new script that writes storage follows the same rule.
- **No Early Hints.** Only Cloudflare's Pages documentation says `_headers` `Link` preloads become a 103; the Workers Static Assets headers page never mentions Early Hints (read 2026-11-29). No `Link` header is sent until a live request shows a 103 from this Worker.
- **`! Header` removes only what an earlier rule added**, so the `/*` rule stays first in `_headers` and each detach follows it.
- Asset limits: 100,000 files per version, 25 MiB each. The build emits ~1,815 files, 559 of them PNGs (a social card per indexable page plus the logo).
- `not_found_handling: "404-page"` needs a real `404.html` to resolve to. `src/pages/404.astro` and `src/pages/pt-br/404.astro` are it; without them every bad URL returns a zero-byte body, which is how it shipped once already.
- **The not-found walk matches a literal `404.html`, and `html_handling: "auto-trailing-slash"` hides one.** The walk climbs from the requested path (`/pt-br/x/404.html` → `/pt-br/404.html` → `/404.html`), but that mode 307-redirects `/file.html` to `/file`, and a sibling `404/index.html` claims `/pt-br/404/` and shadows the literal name. `finalize-dist.mjs` therefore emits `<locale>/404.html` **and deletes the directory form**. Both halves are load-bearing; with only the copy, pt-BR still served the English page. No local gate can see this — the asset router decides it, so the only proof is a live request for a missing pt-BR URL.
- **Never set `Cache-Control: no-transform` on HTML.** It stops Cloudflare rewriting the payload at the edge, and disables CDN Brotli/gzip on those responses at the same time. Uncompressed HTML is a far worse regression.
- **The zone can inject script the build never emitted.** Cloudflare Web Analytics with automatic setup adds `static.cloudflareinsights.com/beacon.min.js` at the edge, and Bot Management **JavaScript Detections** (`enable_js: true`, independent of `fight_mode`) injects an inline `/cdn-cgi/challenge-platform/scripts/jsd/main.js` shim on browser requests — both invisible to `curl` without browser headers and absent from `dist/`. The hash-pinned CSP blocks them, breaking byte-identical home delivery and logging console violations. Keep both RUM (`auto_install: false`) and Bot Management JS Detections (`enable_js: false`) disabled on the zone rather than loosening CSP, and verify via `pnpm verify:live` after any zone change.
- **Pagefind's language order is not stable between builds.** `finalize-dist.mjs` sorts `pagefind-entry.json`'s languages; without that, a rebuilt `dist/` for the released commit does not match production byte for byte.
- **The zone's `google-site-verification` TXT record keeps Search Console verified.** The site is a Search Console Domain property (added 2026-09-26, sitemap `sitemap-index.xml` submitted and processed). Deleting or editing that apex TXT record unverifies the property silently. Bing is not registered: its Google sign-in failed with `oauth_failure`, and it reads the sitemap from `robots.txt` until someone adds the site there.
- **`www` redirects to the apex in the zone, not in this repo.** A Single Redirect matching host `www.llmdeepdive.com` on both http and https (301 to `https://llmdeepdive.com` plus the path, query string preserved; widened from the earlier `https://www.*` wildcard on 2026-10-03) runs before the Worker. Keep `www.llmdeepdive.com` as a custom domain in `wrangler.jsonc` anyway: it provides the DNS record and certificate the redirect needs. A byte-comparison canary against `www` now follows one redirect.
- **`/.well-known/security.txt` expires.** RFC 9116 requires an `Expires` under a year away; `tests/rendered-html.test.mjs` fails once it is past or more than a year out. Renew the date in `public/.well-known/security.txt` when it does. `SECURITY.md` holds the disclosure policy and the leaked-credential runbook.

---

## Static-Only Architecture & Search Metadata

There is no API, no database and no server-side state. The consequence worth keeping: **the privacy promise is structural.** Teach-back prose and quiz results cannot reach a server because there is no server.

`src/lib/seo.ts` owns titles, social-card data and JSON-LD; pages and the card endpoint both build from it. `Base.astro` refuses an indexable page without `imageAlt` and `structuredData` (a type error), and a `noindex` page (the 404s) gets no canonical, alternates, card or JSON-LD. `tests/seo.test.mjs` asserts the whole contract against `dist/`.

- **No page exists only for search.** Google's guide to its AI search features says pages made for query variations mainly to manipulate results violate its scaled content abuse policy (its doorway-abuse policy covers the same pattern). A new route needs teaching content of its own; metadata work goes into the pages that already have it.
- **Only structured-data types Google supports for this kind of page.** `WebSite` + `Organization` on the home pages, `BreadcrumbList` on every other page, `AboutPage` + `Person` on `/about/` and `/pt-br/about/`, `Article` (with `Person` author) on lessons. No `Course` (Google's course list requires instructor-led courses with a roster of students, and a mismatch risks a manual action), no `FAQPage` (retired 7 May 2026), no quiz or Q&A markup. Never state a date the corpus does not hold: the Article has no `datePublished` (a citation's publication year is the source's own date). The Article has no `image` either: Google asks for images `"relevant to the article, rather than logos or captions"`, and the social card is both.
- **JSON-LD is a data block, not a script.** Browsers never run it and CSP does not govern it, so `gen-headers.mjs`, `bundle-budget.mjs` and the CSP test skip `type="application/ld+json"`. Hashing it would add one CSP hash per page and blow the 2,000-character line in one build. `serializeJsonLd` escapes `<`.
- **Social cards are `/og/<page path>.png`**, drawn by `src/pages/og/[...slug].png.ts` with satori (text to paths, bundled fonts) and sharp. Never render card text as SVG `<text>` through the system's fonts: the PNG would depend on the build machine and break byte-identical rebuilds. A glyph no bundled font covers fails the build; add a font subset in `og-render.ts`, never a silent fallback.
- **`og:image` is `/og/<page path>.png?v=<hash>`**, the first eight hex digits of that PNG's SHA-256, stamped by `finalize-dist.mjs`. X, WhatsApp, LinkedIn and Slack cache a preview image by its URL for a week or more, so never write a card URL without the version, and never derive the version from anything but the built file.
- **A stale preview is not a site defect until the crawler has read the page again.** The version reaches a platform only when it fetches the HTML, and X answers from a stored preview without asking the site. Check this before changing code: Cloudflare's `events.httpRequests` dataset (`cf analytics sql post` with the zone scope) lists every crawler request. A real X fetch has `userAgent` `Twitterbot/1.0` and `verifiedBotCategory` `Page Preview`; a `curl` that borrows the agent has an empty category. If X has not asked for the page since the release, production is not the cause and no deploy changes what X shows. X's current documentation (`docs.x.com`) has no page on cards, so when it refreshes a stored preview is not known here. X stores the preview per shared address (`/?v=0.11.1` drew the current card on 2026-10-05; the site ignores query strings, so that is a workaround to share a link before X refreshes the plain one).
- **Sitemap `<lastmod>` comes from lesson frontmatter** (`scripts/sitemap-lastmod.mjs`), never from the build clock; a page with no content date gets none.
- **Changing a lesson means moving its `updated` date.** The date is visible and published as `lastmod`, `dateModified` and `article:modified_time`. `tests/content-dates.test.mjs` compares it with the last commit that changed the file (a date-only commit does not count) and needs full Git history.
- **Lesson titles gain their track only when the whole title fits 60 characters; every other title is written to fit it.** Titles must stay unique within a locale.
- **Summaries are the descriptions search results show**, so they are plain sentences. `tests/seo.test.mjs` fails a description containing `" — and "` or `" — e "`. An appositive dash is ordinary punctuation and stays legal.
- **No TeX reaches the HTML.** KaTeX attaches each formula's source as a MathML `<annotation>`; browsers never show it, but Google indexed it (lesson 4.3's snippet read `"d k \sqrt{d_k}"`). `math-annotation.mjs` drops it from Markdown and `learning-model-answer.ts` from model answers; `tests/seo.test.mjs` fails any built page that carries one.
- `/llms.txt` keeps the llmstxt.org shape (one H1, a blockquote, H2 sections of link lists only; Lighthouse's agentic-browsing audit fails anything else) and is served `noindex`. Google Search does not read it: do not claim a ranking effect.

---

## Content, Assessments, MathML & Layout Traps

- Lessons: `src/content/lessons/{en,pt-br}/<track>/<id>.mdx`. Schema in `src/content.config.ts` (Astro 7 path, Zod 4).
- **How lessons are written lives in `docs/WRITING.md`**: the reader is a first-year university student in any field who has never written a program, every new term is defined where it first appears, a worked case comes before the general formula, and a rewrite never changes what a lesson claims. Read it before writing or revising prose.
- Every lesson is **concept → analogy → optional lab → teach-back → quiz**. A lesson completes only when the teach-back is ≥80 characters and ≥15 words *and* the quiz is answered correctly. `pnpm verify:learning` drives the built lesson page in Chromium and WebKit to check that rule and that a reload never withdraws a recorded completion; the unit suite fakes the script ordering that makes the reload case real.
- **Quiz answers must not be guessable by length.** `content:parity` fails a locale where the correct option is uniquely the longest in more than 20% of items or uniquely the shortest in more than 35%, and any track over half in either direction; it also fails a track whose answer positions repeat. Changing an existing option is an *assessment repair* (`docs/WRITING.md`), reviewed on another model, because a swapped option once left an answer key pointing at a wrong answer with every gate green.
- Markdown runs on the **unified** pipeline, pinned over Astro 7's Sätteri default — see `docs/adr/0001`. Math, callouts (`:::note`, `:::insight`, `:::warning`, `:::caveat`), heading anchors and Shiki all work; verify against emitted HTML if you change the pipeline.
- **Math is MathML only — do not restore KaTeX's default output.** `rehype-katex` defaults to `htmlAndMathml`, which emits two parallel renderings and relies on `katex.min.css` to hide one. That stylesheet is not imported here, so the default renders every formula *twice* — invisible to every gate. `output: 'mathml'` renders natively, needs no stylesheet and no font download (formulas render in system maths fonts), and is what a screen reader reads. Importing the CSS instead would cost ~23 KB render-blocking plus font files.
- Two MathML layout traps, both shipped once and both invisible to every gate:
  - **An inline formula that scrolls must keep its content baseline.** An `inline-block` scroll container takes its baseline from its bottom edge (CSS 2.1 §10.8.1), which lifts every inline formula into a superscript. Removing the overflow instead makes six lessons scroll sideways at 320px, because MathML never wraps. `Lesson.astro` uses `inline-block` + `baseline-source: first` where supported (Chromium, Firefox) and `inline-flex` otherwise (WebKit); `inline-flex` alone is 1.3px low in Firefox. No single display value is exact in all three engines.
  - **Reset rules zero MathML cell padding if omitted.** MathML Core ignores KaTeX's `columnspacing`, so `global.css` restores `mtd`/`mfrac` user-agent padding; without it a matrix `[2 0; 0 1/2]` reads `"01/2"`.
  - `pnpm render:check` guards both traps in three engines, and its `--self-test` injects each defect and requires the gate to fail.
- **Layout still depends on the visitor's fonts.** Since `0.26.0`, display headings and body prose use zero-network system font stacks (`src/styles/tokens.css`, partially superseding ADR 0002) with `font-variant-numeric: tabular-nums` on dynamic counters so first paint never blocks or shifts. Because system metrics still vary (e.g., condensed Avenir on macOS vs Linux DejaVu Sans / Verdana), headings carry `overflow-wrap: break-word`, uppercase display titles add `hyphens: auto`, single-column grids use `minmax(0, 1fr)`, and long identifiers in links wrap. `render:check` repeats the Chromium sweep with Verdana / DejaVu Sans forced, so this fails on any machine.
- `.math-scroll` and `.table-scroll` wrappers ship as named, focusable regions for no-JS readers; `Lesson.astro` strips those semantics from any wrapper that does not actually overflow, so short equations are not landmarks or tab stops.

---

## Figures, Numbers, Model Facts & Labs

### Figures & Primitives

- Authors write `<Figure id="…" />` in MDX **with no import** — `src/pages/**/lessons/[...slug].astro` supplies the component via `<Content components={{ Figure }} />`, and MDX throws at build time naming the component if that wiring is lost.
- One registry entry serves both locales, so the MDX call is byte-identical in `en` and `pt-br` and a missing translation is a **type** error, not a gate failure. Definitions live in `src/lib/figures/<track>.ts` — one file per track, matching the disjoint-directory rule concurrent content work already follows.
- Five primitives follow one rule. **SVG draws geometry, HTML holds every string.** pt-BR runs 15–25% longer than English and SVG `<text>` does not wrap, so a label in an `<svg>` is a clipped label.
  - `flow`, `stack` → real `<ol>`s. They are ordered lists; no ARIA needed.
  - `trace` → ordered changes with visible focus labels. Only quantitative rows get meters.
  - `grid` → a real `<table>` with `<th scope>`. A masked attention matrix *is* a table, and screen readers already navigate one announcing both headers.
  - `plot` → inline SVG for the curve. Keep ticks, axis titles, keyed coordinates and a `<details>` data table in HTML.
- Run `pnpm graphics:check` after building. It exercises the rendered panels in Chromium, including steps hidden by default, and checks the bilingual home and layer inspector.
- Stepped figures use native `<input type="radio">` plus sibling selectors: zero JavaScript, zero CSP hashes, zero bundle budget, keyboard operation free. The input is `.visually-hidden` and **never** `display: none`, which would remove it from the tab order; the focus ring moves to the visible label.
- Two cascade traps, both already hit: `.prose ol` (`src/styles/prose.css`) has specificity `(0,1,1)`, and a single-class figure selector can lose to it, which once rendered every flow as a prose list. Figure list roots double their class, and `prose.css` excludes `figure` lists explicitly. And `.prose` sets its own reading size, so figures set their own sizes explicitly.
- Numbers about the course model come from `src/lib/model-facts.ts` and nowhere else. Track 10's figures describe other systems (Qwen3-VL, the JEPA papers): their numbers live in `src/lib/figures/10-video-and-world-models.ts` with a source comment beside each, and the 10.1 plot calls the same `videoTokens` function as the lab.
- `pnpm content:figures` (`scripts/content-figures.mjs`) resolves every referenced id against the real registry and the real corpus, requires both locales to reference the same figures, and flags a pt-BR label identical to its English twin unless it is notation or a term kept in English (`SHARED_TERMS` in `scripts/content-figures.mjs`: `embedding`, `attention`, `fine-tuning`, `softmax`, `token`, `query`, `key`, `value`, `prefill`, `decode`, `cache`, `transformer`, `batch`, `prompt`). It cannot judge whether a figure is *true* — that still needs a reader.

### Translation, Numbers & Course Model Facts

- pt-BR is a real translation, not machine output. Industry-standard English terms (*embedding*, *attention*, *fine-tuning*, etc.) stay English inside Portuguese prose. Course structure does not: a track is a *trilha* and a lesson an *aula* in pt-BR prose, as in the interface, and `content:parity` fails on `"track"` or `"lição"` outside code spans.
- **Numbers are localised, notation is not.** pt-BR prose groups thousands with a period and marks decimals with a comma (`262.144`, `1,5 MiB`); EN prose keeps the EN convention. Inside `$…$` and `$$…$$` nothing is localised — math is byte-identical across locales — *except* prose inside `\text{…}`, which is translated.
- **Never write a bare `$` before a digit.** `remark-math` parses it as the start of an inline formula and swallows the sentence into garbled KaTeX. Prices are written `USD 0.45`.
- **Qwen3.8-27B is the course's running worked example.** Every number about it comes from the model card and its `config.json`; the model has **no technical report**, so training-token counts, dataset composition, cutoff and training compute must never be stated. The KV-cache arithmetic is derived once in lesson 7.2, the serving memory budget once in 9.3 and the training-state budget (16 bytes per parameter under the illustrative AdamW recipe) once in 5.7; every other lesson references them rather than re-deriving. When touching a number about this model, check whether another lesson owns it; when describing how it was made, check that the model card actually says so.
- **Not every number in `model-facts.ts` is a Qwen number.** `LLAMA_CPP_QUANT_BENCH` holds llama.cpp's published Llama-3.1-8B quantization measurements, used by lesson 7.13's figures. No lesson, caption or label may present them as describing the course model. Bits per weight is model-dependent: 8.7's ~4.7 bpw for a 16 GB Qwen build and the 4.8944 measured on Llama-3.1-8B are both correct.
- Comparison tables are supported: GFM tables render, and `rehypeTableScroll` (`src/lib/markdown/tables.mjs`) wraps each one in a focusable, labelled, horizontally scrollable region so a wide table never makes the page scroll.

### Labs

- **Labs are real, and they are measured.** A lesson declares `lab: { id, kind, budgetKb }`; `Lesson.astro` renders the component matching the id from `src/components/labs/`.
- A lab **server-renders its defaults**, so a reader without JavaScript gets a worked example, not an apology — and those defaults must reproduce the lesson's own worked numbers, or the page contradicts itself. Do not add a no-JS submit button: pages are prerendered and never read a query string, so the control would lie.
- `pnpm budget` enforces the declared `budgetKb` and also counts **inline** script bytes.
- Lab arithmetic lives in `src/lib/lab-math.ts` and input handling in `src/lib/lab-form.ts`; the server-rendered defaults and the browser both call them, so they cannot disagree. Verdict copy reaches the script through `data-*`.
- Lab inputs are `type="text"` with `inputmode="decimal"`, never `type="number"`: Chrome reads a number input in the browser's UI language and Safari rewrites a typed comma, so `"1,5"` on a pt-BR page is not reliably `1.5`. An invalid input blanks every result rather than leaving the last valid answer beside it.

---

## Agent-Engineering Tracks & Examples Project

Tracks 14–25 teach building agent systems; their plan is `docs/plans/agent-engineering/plan.md` and the frozen decisions (inventory, pins, writer contract, labs) are `docs/specs/agent-engineering/`. Their exercises live in `examples/agent-engineering/`, a `uv` project that never enters the website's package manifest:

```bash
cd examples/agent-engineering
uv sync --frozen --all-groups
uv run --frozen python -m unittest discover -s tests            # core, offline
uv run --frozen python -m unittest discover -s tests_frameworks # LangGraph, Temporal
uv run --frozen python -m unittest discover -s tests_browser    # Playwright portal
uv run --frozen python -m unittest discover -s tests_postgres   # needs AGENTLAB_PG_DSN
```

CI's `examples` job runs all four (Postgres as a service container). Rules that keep the lessons true:

- **A lesson may call code runnable only if a test runs it.** A block that quotes the project starts with `# file: examples/agent-engineering/<path>` and `content:excerpts` fails unless the rest appears in that file verbatim. Anything else (Firecracker on KVM, live Slack or Teams calls, E2B) says in the prose that the course's CI does not run it.
- **Evidence has four kinds and they never merge**: source-reviewed, fixture-tested, live-model-tested, environment-tested (the project README). A scripted-model pass is not a claim about a real model.
- **Identity comes from the trusted runtime**, never from model output: the records in `agentlab/domain.py` are strict and take a `Principal` from the controller. Times are timezone-aware.
- New lessons' `unlocks` are the exact inverse of new lessons' prerequisites; existing lessons' frontmatter does not gain forward unlocks.
- Postgres tests create and drop their own `agentlab_test_*` database and roles; they never touch another database.

---

## External Systems Reference

- **Published corpus scope:** tracks 0–34 (239 lessons per locale across three parts, with 273 zero-JS animated figures styled from `src/styles/figure.css`); documentation must describe that shipped scope exactly.
- **Part 3 (tracks 26–34, AI engineering in production):** derived math for tracks 26–33 lives in `src/lib/engineering-math.ts`, pinned against both locales and the two Part 3 labs (`rag-eval`, `ai-system-budget`) by `tests/engineering-math.test.mjs` and `tests/engineering-content.test.mjs`.
- **Track 34 (`34-a-model-in-your-browser`, 8 bilingual lessons):** single numeric source of truth for Qwen3-0.6B and `examples/qwen-local-lab/` lives in `src/lib/browser-lab-facts.ts` (structurally separate from `src/lib/model-facts.ts`), with CI's `lab` job rebuilding vendored engines via `fetch_vendor.py`, building `dist/index.html`, and running its Node and Python test suites. The Part 3 plan and frozen inventory live in `docs/plans/ai-engineering-roadmap/`.
- **Next-token `token-sampling` lab (lesson 7.4):** backed by `src/lib/sampling-math.ts` and `tests/sampling-math.test.mjs`.
- **Tracks 7 and 11–13 pinned software:** MLX `v0.32.3`, mlx-lm `v0.32.0`, `ddalcu/mlx-serve` `v26.10.1`, `ashhart/TensorFold` `v1.2.1`, `jundot/omlx` `v0.8.5`, PyTorch `v2.15.0`, and `llama.cpp` `b11380`. Re-read a flag at the pinned tag before changing it, and move the pin in every lesson of the track at once (`tests/content-pins.test.mjs` fails a track that cites two revisions of one repository). Lesson 11.1 owns the M5 Ultra bandwidth quotients, 12.1 the DGX Spark's and 12.2 the DGX Station's; the rest reference them. Hardware figures there are vendor claims read on 2026-10-03, labelled as such.
- **Track 10 (video and world models):** cites Qwen3-VL's technical report for video tokenisation and the JEPA papers (I-JEPA, V-JEPA, V-JEPA 2, V-JEPA 2.1, VL-JEPA) directly; none of it is a claim about Qwen3.8-27B.
- **Mixture of Experts (lessons 4.18, 5.14, 5.15, 5.16, 7.14):** source is *The Ultimate MoE Training Handbook* (`huggingface.co/spaces/huggingface/moe-blogpost`, revision `ef70726`, read 2026-11-06). **It has no licence**: cite its facts and measurements, never copy its prose or figures. Every number in those lessons is either a `MOE` derived fact, a `moe-math` result, or a cited measurement, and `tests/moe-content.test.mjs` checks the prose of 4.18, 5.16 and 7.14 against the module, in both locales. Flags were checked against Megatron-LM at `d6316eb45`, the handbook's pin; teach the mechanism and name the flag as a dated example, never the reverse. The prose itself is checked for copying by `pnpm content:overlap`, which needs a local copy of the chapters (`HANDBOOK_DIR=… pnpm content:overlap`) because the source cannot be vendored; it scans for shared 12-word sequences and ignores YAML frontmatter, where citation titles must stay verbatim. The page the Space serves is an iframe shell, so the readable text lives at `huggingface-moe-blogpost.hf.space`.
- **Kimi K3 in C (lesson 7.12):** [FareedKhan-dev/kimi-k3-in-c](https://github.com/FareedKhan-dev/kimi-k3-in-c). For the streaming mechanism, read upstream `docs/ARCHITECTURE.md`, `src/io/k3_trunk.c` and `src/cache/k3_cache.c`; for measurements, read `docs/data/README.md` and its linked logs. Cite a fixed upstream revision and distinguish process RSS, checkpoint storage and generation speed; memory budgets measured on a server are not laptop benchmarks.
- **ANEMLL Forge TP2 (lesson 11.6):** [ANEMLL Forge TP2](https://github.com/Anemll/anemll-forge/blob/1f6005666a5e2a7b0e147d9613431319aa2edb08/docs/papers/tp2-two-mac/paper.md) (`MIT`, pinned at `Anemll/anemll-forge@1f6005666a5e2a7b0e147d9613431319aa2edb08` and `Anemll/tb4-rdma-enabler@be00b1a206daf846893e8f00d252b82a99a16baf`, enforced globally by `tests/content-pins.test.mjs`). `ANEMLL_TP2` in `src/lib/model-facts.ts` owns its verified numbers. Keep Forge C1 (quantized coding-adapter-merged Qwen3.8-27B on two 170 GB/s M6 Mac minis with side-loaded TB4 RDMA vs Apple TN3205 TB5 RDMA) separate from unmerged base Qwen3.8-27B, M5 Ultra estimates, and TensorFold benchmarks, and keep the 27 Nov matched run separate from the 28 Nov served build and draft-placement study.
- **oMLX dual-engine Apple Silicon serving (lesson 11.4, cross-referenced in 7.5 and 8.9):** [jundot/omlx v0.8.5](https://github.com/jundot/omlx/releases/tag/v0.8.5) (`Apache-2.0`, pinned at `jundot/omlx@v0.8.5` alongside `pytorch/pytorch@v2.15.0`, enforced globally by `tests/content-pins.test.mjs`). `OMLX_BENCHMARKS` in `src/lib/model-facts.ts` owns its verified numbers, driving figure `t11-omlx-dual-engine`. Keep the three hardware regimes separate: M3 Ultra 512 GB BF16 batch-1 MPS comparison (`#5844`), M5 Ultra MLX speculative decode gains, and 64 GB M5 Pro Inkling 2 `affine8` KV-cache memory measurements (`#5755`).
