/**
 * Assertions against the real build output in `dist/`.
 *
 * These exist because the reference project we studied shipped a test file that
 * tested a *different* application — inherited from its starter template and
 * guaranteed to fail. Every assertion here is about this site, and every one
 * would catch a real regression.
 *
 * Run after `pnpm build`.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { ratio, token } from '../scripts/palette-tokens.mjs'

const DIST = 'dist'

function pages() {
  const out = []
  const walk = (dir) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry)
      if (statSync(full).isDirectory()) walk(full)
      else if (entry === 'index.html') {
        const rel = relative(DIST, full).split(sep).slice(0, -1).join('/')
        out.push({ route: rel ? `/${rel}/` : '/', html: readFileSync(full, 'utf8'), file: full })
      }
    }
  }
  walk(DIST)
  return out
}

/**
 * Cloudflare drops a `_headers` line over 2,000 characters (Workers → Platform
 * → Limits → Static Assets: "_headers characters per line: 2,000"). The CSP is
 * one line and it GROWS with the build: gen-headers.mjs appends a sha256 per
 * distinct inline script (~55 chars) and per distinct inline style (~110, since
 * style hashes are emitted into both style-src and style-src-elem).
 *
 * Nothing else notices. The hash assertions below check each hash is *present*,
 * never that the line still fits, so going over ships the site with no CSP at
 * all while every local gate stays green.
 *
 * The 1,900 ceiling leaves ~100 characters of margin below Cloudflare's limit
 * so this fails in CI rather than in production.
 */
const CSP_LINE_MAX = 1900
const EXPECTED_INLINE_SCRIPTS = 1
const EXPECTED_INLINE_STYLES = 1

test('the Pagefind entry lists its languages in a fixed order', () => {
  // Pagefind writes them in hash-map order, so an unchanged commit rebuilt
  // failed verify:live's byte comparison on this one file.
  const entry = JSON.parse(readFileSync(join(DIST, 'pagefind', 'pagefind-entry.json'), 'utf8'))
  const languages = Object.keys(entry.languages)
  assert.deepEqual(languages, [...languages].sort())
})

test('every _headers line and rule count stays inside Cloudflare Static Assets limits', () => {
  const headers = readFileSync(join(DIST, '_headers'), 'utf8')
  const lines = headers.split('\n')
  const line = lines.find((l) => l.includes('Content-Security-Policy:'))
  assert.ok(line, 'dist/_headers is missing Content-Security-Policy')
  for (const [idx, l] of lines.entries()) {
    assert.ok(
      l.length <= CSP_LINE_MAX,
      `dist/_headers line ${idx + 1} is ${l.length} chars, over the ${CSP_LINE_MAX} ceiling (Cloudflare drops lines over 2,000).`,
    )
  }
  const rules = lines.filter((l) => l.length > 0 && !l.startsWith('#') && !l.startsWith(' '))
  assert.ok(rules.length <= 90, `dist/_headers has ${rules.length} rules; Cloudflare allows at most 100`)
  assert.match(headers, /^  Speculation-Rules: "\/speculation\.json"$/m)
  // `! Header` removes only what an earlier rule added: /* must come first.
  assert.equal(rules[0], '/*', `the first _headers rule is ${rules[0]}`)
  // The rule set belongs on documents only: every response that is not HTML
  // detaches it, by folder or by its own path.
  const looseFiles = []
  const walkLoose = (dir) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry)
      const rel = '/' + relative(DIST, full).split(sep).join('/')
      if (['/_astro', '/pagefind', '/og'].includes(rel)) continue
      if (statSync(full).isDirectory()) walkLoose(full)
      else if (!entry.endsWith('.html') && rel !== '/_headers') looseFiles.push(rel)
    }
  }
  walkLoose(DIST)
  assert.ok(looseFiles.includes('/robots.txt') && looseFiles.includes('/speculation.json'), `walk found ${looseFiles.join(', ')}`)
  for (const path of ['/_astro/*', '/pagefind/*', '/og/*', ...looseFiles]) {
    assert.match(headers, new RegExp(`^${path.replace(/[*/.]/gu, '\\$&')}\\n(?: {2}.*\\n)*? {2}! Speculation-Rules$`, 'mu'), `${path} must detach Speculation-Rules`)
  }
  assert.match(headers, /^\/speculation\.json\n(?: {2}.*\n)*? {2}Content-Type: application\/speculationrules\+json$/mu)
  const spec = JSON.parse(readFileSync(join(DIST, 'speculation.json'), 'utf8'))
  assert.ok(Array.isArray(spec.prefetch) && Array.isArray(spec.prerender))
  // The explorer owns a WebGL stage and a 3D import; a hover must never
  // start one in a hidden page, in either locale.
  const prerenderRules = JSON.stringify(spec.prerender)
  for (const path of ['/explore', '/explore/*', '/pt-br/explore', '/pt-br/explore/*']) {
    assert.ok(prerenderRules.includes(`{"not":{"href_matches":"${path}"}}`), `prerender must exclude ${path}`)
  }
})

// docs/models/LessonCompletion.tla assumes this order: on activation the
// teach-back hydrates before the lesson re-reads it.
test('lesson pages run TeachBack and LessonQuiz before the Lesson layout script', () => {
  const lesson = readFileSync(join(DIST, 'lessons/4-transformer/4.1-attention-is-all-you-need-in-context/index.html'), 'utf8')
  const order = [...lesson.matchAll(/<script type="module" src="\/_astro\/(\w+)\.astro_astro_type_script/gu)].map((m) => m[1])
  const at = (name) => order.indexOf(name)
  assert.ok(at('TeachBack') >= 0 && at('LessonQuiz') >= 0 && at('Lesson') >= 0, order.join(', '))
  assert.ok(at('TeachBack') < at('Lesson') && at('LessonQuiz') < at('Lesson'), order.join(', '))
})

test('generated headers enforce the security policy for built HTML', () => {
  const headers = readFileSync(join(DIST, '_headers'), 'utf8')
  const csp = headers.match(/^  Content-Security-Policy: (.+)$/m)?.[1]
  assert.ok(csp, 'dist/_headers is missing Content-Security-Policy')

  const directives = new Map(
    csp.split('; ').map((directive) => {
      const [name, ...values] = directive.split(' ')
      return [name, values]
    }),
  )
  assert.deepEqual(directives.get('default-src'), ["'none'"])
  assert.deepEqual(directives.get('base-uri'), ["'none'"])
  assert.deepEqual(directives.get('form-action'), ["'none'"])
  assert.deepEqual(directives.get('frame-ancestors'), ["'none'"])

  const scriptSources = directives.get('script-src') ?? []
  assert.equal(scriptSources.includes("'unsafe-eval'"), false)
  assert.equal(scriptSources.includes("'unsafe-inline'"), false)

  // gen-headers.mjs trusts every inline script and style it finds in dist/, so
  // a new one is authorised silently. Pinning the counts makes each addition a
  // reviewed edit here — and a reminder that each costs CSP line budget.
  const hashCount = (name) => (directives.get(name) ?? []).filter((source) => source.startsWith("'sha256-")).length
  assert.equal(hashCount('script-src'), EXPECTED_INLINE_SCRIPTS, 'inline script count changed; review the new script, then update EXPECTED_INLINE_SCRIPTS')
  assert.equal(hashCount('style-src-elem'), EXPECTED_INLINE_STYLES, 'inline style count changed; review the new style, then update EXPECTED_INLINE_STYLES')

  for (const name of [
    'Strict-Transport-Security',
    'X-Content-Type-Options',
    'Referrer-Policy',
    'Permissions-Policy',
    'Cross-Origin-Opener-Policy',
    'X-Frame-Options',
  ]) {
    assert.match(headers, new RegExp(`^  ${name}: .+$`, 'm'), `${name} is missing`)
  }

  const htmlFiles = []
  const walk = (dir) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry)
      if (statSync(full).isDirectory()) walk(full)
      else if (entry.endsWith('.html')) htmlFiles.push(full)
    }
  }
  walk(DIST)

  // Scripts must exist (the theme pre-paint is inline on purpose); styles need
  // not, since every component stylesheet is linked (astro.config.mjs).
  const hashes = (tag, sourcePattern, required) => {
    const values = new Set()
    for (const file of htmlFiles) {
      const html = readFileSync(file, 'utf8')
      for (const match of html.matchAll(sourcePattern)) {
        const body = match[1]
        if (!body?.trim()) continue
        values.add(`'sha256-${createHash('sha256').update(body).digest('base64')}'`)
      }
    }
    if (required) assert.ok(values.size > 0, `build contains no inline ${tag}`)
    return values
  }

  // JSON-LD data blocks never execute, so CSP does not govern them (see seo.test.mjs).
  for (const hash of hashes('scripts', /<script(?![^>]*\bsrc=)(?![^>]*\btype=["']?application\/ld\+json)[^>]*>([\s\S]*?)<\/script>/g, true)) {
    assert.ok(scriptSources.includes(hash), `script-src is missing ${hash}`)
  }
  const styleSources = directives.get('style-src') ?? []
  assert.equal(styleSources.includes("'unsafe-inline'"), false)
  for (const hash of hashes('styles', /<style[^>]*>([\s\S]*?)<\/style>/g, false)) {
    assert.ok(styleSources.includes(hash), `style-src is missing ${hash}`)
  }
})

test('every page declares a page marker', () => {
  for (const p of pages()) {
    assert.match(
      p.html,
      /data-page-marker="[^"]+"/,
      `${p.route} has no data-page-marker; the perf bench cannot verify it rendered`,
    )
  }
})

test('page markers are unique across routes', () => {
  // A marker shared between pages cannot prove a page rendered — a global
  // footer string once let skeleton-only pages pass a benchmark.
  const seen = new Map()
  for (const p of pages()) {
    const marker = p.html.match(/data-page-marker="([^"]+)"/)?.[1]
    if (!marker) continue
    assert.equal(
      seen.has(marker),
      false,
      `marker "${marker}" is used by both ${seen.get(marker)} and ${p.route}`,
    )
    seen.set(marker, p.route)
  }
})

test('theme script is inline, synchronous, and precedes the first stylesheet', () => {
  // This ordering is the entire defence against a flash of the wrong theme.
  for (const p of pages()) {
    const scriptIdx = p.html.indexOf('ldd-theme')
    assert.notEqual(scriptIdx, -1, `${p.route} is missing the theme script`)

    const styleIdx = p.html.indexOf('<link rel="stylesheet"')
    if (styleIdx !== -1) {
      assert.ok(
        scriptIdx < styleIdx,
        `${p.route}: theme script must come before the first stylesheet`,
      )
    }

    const tag = p.html.slice(0, scriptIdx).lastIndexOf('<script')
    const openTag = p.html.slice(tag, p.html.indexOf('>', tag))
    assert.doesNotMatch(
      openTag,
      /\b(defer|async)\b/,
      `${p.route}: theme script must not be deferred or async`,
    )
  }
})

test('every page tells the browser both editions exist before any stylesheet', () => {
  // Without it the browser paints a white canvas, and white form controls and
  // scrollbars, until tokens.css arrives; a reader in the field edition sees
  // the flash. `color-scheme` on :root (the theme toggle) still overrides it.
  for (const p of pages()) {
    const meta = p.html.indexOf('<meta name="color-scheme" content="light dark"')
    assert.notEqual(meta, -1, `${p.route} has no color-scheme meta`)
    const styleIdx = p.html.indexOf('<link rel="stylesheet"')
    if (styleIdx !== -1) assert.ok(meta < styleIdx, `${p.route}: color-scheme meta must precede the first stylesheet`)
  }
})

/**
 * Until 0.11 a code block was white in the field edition: Shiki wrote the
 * light theme as inline `color` and `background-color` and the dark theme as
 * custom properties nothing read. Every gate was green, because both halves
 * are valid HTML.
 */
test('a code block carries both editions as custom properties, never as inline colours', () => {
  let blocks = 0
  for (const p of pages()) {
    for (const [tag] of p.html.matchAll(/<pre class="astro-code[^>]*>/gu)) {
      blocks += 1
      const style = /style="([^"]*)"/u.exec(tag)?.[1] ?? ''
      assert.doesNotMatch(style, /(?:^|;)\s*(?:background-)?color\s*:/u, `${p.route}: a code block sets an inline colour, which no stylesheet can switch`)
      for (const name of ['--shiki-light', '--shiki-dark', '--shiki-light-bg']) assert.ok(style.includes(`${name}:`), `${p.route}: a code block is missing ${name}`)
    }
    assert.doesNotMatch(p.html, /<span style="color:#/u, `${p.route}: a code token sets an inline colour`)
  }
  assert.ok(blocks > 50, `expected the corpus's code blocks, found ${blocks}`)
})

test('the stylesheet switches code blocks with light-dark()', () => {
  const css = readdirSync(join(DIST, '_astro')).filter((name) => name.endsWith('.css')).map((name) => readFileSync(join(DIST, '_astro', name), 'utf8')).join('\n')
  assert.match(css, /light-dark\(var\(--shiki-light\),\s*var\(--shiki-dark\)\)/u)
  assert.match(css, /light-dark\(var\(--shiki-light-bg\),\s*var\(--plate-raised\)\)/u)
})

// The desk edition draws code on the theme's own ground (prose.css).
// github-light's #e36209 was 3.49:1 on white; github-light-high-contrast holds.
test('every desk-edition code token colour holds 4.5:1 on its code ground', () => {
  const colours = new Set()
  const grounds = new Set()
  for (const p of pages()) {
    for (const [, hex] of p.html.matchAll(/--shiki-light:(#[0-9a-fA-F]{6})\b/gu)) colours.add(hex)
    for (const [, hex] of p.html.matchAll(/--shiki-light-bg:(#[0-9a-fA-F]{6})\b/gu)) grounds.add(hex)
  }
  assert.ok(colours.size > 3, 'expected several token colours')
  assert.equal(grounds.size, 1, 'expected one desk code ground')
  const [ground] = grounds
  assert.deepEqual([...colours].filter((hex) => ratio(hex, ground) < 4.5).map((hex) => `${hex} ${ratio(hex, ground).toFixed(2)}:1`), [])
})

test('every field-edition code token colour holds 4.5:1 on the raised plate', () => {
  const colours = new Set()
  for (const p of pages()) {
    for (const [, hex] of p.html.matchAll(/--shiki-dark:(#[0-9a-fA-F]{6})\b/gu)) colours.add(hex)
  }
  assert.ok(colours.size > 3, 'expected several token colours')
  const ground = token('plate-raised').dark
  assert.deepEqual([...colours].filter((hex) => ratio(hex, ground) < 4.5).map((hex) => `${hex} ${ratio(hex, ground).toFixed(2)}:1`), [])
})

test('pt-BR pages declare pt-BR, English pages declare en', () => {
  for (const p of pages()) {
    const lang = p.html.match(/<html lang="([^"]+)"/)?.[1]
    const expected = p.route.startsWith('/pt-br/') ? 'pt-BR' : 'en'
    assert.equal(lang, expected, `${p.route} declares lang="${lang}", expected "${expected}"`)
  }
})

test('no page ships an unresolved template placeholder', () => {
  for (const p of pages()) {
    // Whole-node matches only: a loose 'undefined</' also flags legitimate prose
    // such as the quiz option "Always undefined".
    //
    // 'NaN' is deliberately NOT checked. This course teaches loss spikes and
    // divergence, so ">NaN<" is real subject matter in track 5 — the check
    // cannot distinguish a failed render from a lesson about failed training,
    // and a test that cries wolf gets disabled rather than heeded.
    // Code blocks are source the lesson quotes: a Python f-string writes a
    // literal brace as `{{`, which is the code, not a failed render.
    const rendered = p.html.replace(/<pre[\s>][\s\S]*?<\/pre>/gu, '')
    for (const bad of ['{{', '>undefined<', '[object Object]']) {
      assert.equal(
        rendered.includes(bad),
        false,
        `${p.route} contains "${bad}" — a value failed to render`,
      )
    }
  }
})

test('three.js is not in any eagerly-loaded page bundle', () => {
  // The whole performance argument depends on the 3D chunk being fetched only
  // when a canvas approaches the viewport.
  for (const p of pages()) {
    const eager = [...p.html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1])
    for (const src of eager) {
      const file = join(DIST, src.replace(/^\//, ''))
      if (!existsSync(file)) continue
      const js = readFileSync(file, 'utf8')
      assert.equal(
        js.includes('WebGLRenderer'),
        false,
        `${p.route}: ${src} is loaded eagerly and contains WebGLRenderer`,
      )
    }
  }
})

test('explorer annotation live regions accept dynamic text without invalid list markup', () => {
  for (const route of ['/explore/', '/pt-br/explore/']) {
    const page = pages().find((candidate) => candidate.route === route)
    assert.ok(page, `${route} was not built`)
    assert.match(
      page.html,
      /<div[^>]+id="specimen-annotations"/,
      `${route}: dynamic annotation text needs a neutral live-region container`,
    )
    assert.doesNotMatch(
      page.html,
      /<ul[^>]+id="specimen-annotations"/,
      `${route}: setting textContent on a list creates an invalid direct text child`,
    )
  }
})

/**
 * Every lesson's visible date must be the date its frontmatter states.
 *
 * `updated: coerce.date()` turns `2026-08-19` into UTC midnight, and formatting
 * that with `toLocaleDateString(locale)` renders it in the BUILD MACHINE's
 * timezone. Built from São Paulo (UTC-3) every one of the 212 lesson pages
 * showed the previous day, in both locales, while the `datetime` attribute
 * beside it stayed correct — so the page contradicted itself and no gate looked.
 *
 * The second failure is worse than the cosmetic one: the emitted HTML depended
 * on where it was built, so CI in UTC and a maintainer's laptop produced
 * different bytes for the same commit. A site whose whole performance argument
 * is byte-identical static assets cannot have a build that is a function of the
 * builder's clock.
 *
 * Asserting the rendered text against the `datetime` attribute pins the visible
 * bug, but only where the build machine is west of UTC. A CI runner in UTC
 * renders the same string with or without the fix, so that assertion alone
 * would go green on the very configuration most likely to run it. The source
 * assertion below is what makes the guard hold everywhere: it pins the
 * mechanism rather than one machine's output.
 */
test('the lesson date formatter is pinned to UTC rather than the build machine', () => {
  const layout = readFileSync(join('src', 'layouts', 'Lesson.astro'), 'utf8')
  const render = layout.split('\n').find((line) => line.includes('<time datetime='))
  assert.ok(render, 'Lesson.astro no longer renders the updated date in a recognisable <time>')
  assert.match(
    render,
    /toLocaleDateString\([^)]*timeZone:\s*'UTC'/,
    'the visible lesson date must be formatted with timeZone: UTC — without it the ' +
      'rendered day depends on where the site was built, and a UTC CI runner cannot detect that',
  )
})
test('a lesson renders the date its frontmatter states, independent of build timezone', () => {
  const lessons = pages().filter((p) => p.route.includes('/lessons/'))
  assert.ok(lessons.length > 100, `expected the lesson corpus, found ${lessons.length} pages`)

  for (const page of lessons) {
    const match = page.html.match(/<time datetime="([^"]+)"[^>]*>([^<]+)<\/time>/)
    assert.ok(match, `${page.route}: no <time> element carrying the updated date`)

    const [, iso, shown] = match

    // Compare the whole rendered string, not a bag of digits. A membership
    // check passes on a date whose day equals its month — 2026-08-08 shifted
    // back to 08-07 still offers an 8 (from the month) and the year — so it
    // would wave through exactly the bug it exists to catch, on any lesson
    // unlucky enough to carry such a date.
    const locale = page.route.startsWith('/pt-br/') ? 'pt-br' : 'en'
    const expected = new Date(iso).toLocaleDateString(locale, { timeZone: 'UTC' })

    assert.equal(
      shown,
      expected,
      `${page.route}: shows "${shown}" but ${iso.slice(0, 10)} in UTC is "${expected}" — ` +
        'format the date in UTC, not in the build machine’s zone',
    )
  }
})

// From 0.14 the course has two parts. The home catalog and the tracks index
// group every track under its part's heading, in course order, so a reader
// sees where model internals end and agent systems begin.
test('home and tracks index list every track under its part, in order', () => {
  const parts = {}
  for (const locale of ['en', 'pt-br']) {
    const dir = join('src/content/tracks', locale)
    for (const name of readdirSync(dir)) {
      const track = JSON.parse(readFileSync(join(dir, name), 'utf8'))
      ;(parts[locale] ??= {})[track.id] = track
    }
  }
  for (const [route, locale] of [['/', 'en'], ['/tracks/', 'en'], ['/pt-br/', 'pt-br'], ['/pt-br/tracks/', 'pt-br']]) {
    const html = pages().find((page) => page.route === route)?.html ?? ''
    const main = html.slice(0, html.indexOf('</main>'))
    const sections = main.split(/data-part="/u).slice(1).map((chunk) => [null, chunk.slice(0, chunk.indexOf('"')), chunk])
    const order = Object.values(parts[locale]).sort((a, b) => a.order - b.order)
    const expectedParts = [...new Set(order.map((track) => track.part))]
    assert.deepEqual(sections.map((match) => match[1]), expectedParts, `${route}: one section per part, in order`)
    for (const [, part, body] of sections) {
      const listed = [...body.matchAll(/href="(?:\/pt-br)?\/tracks\/([^/"]+)\/"/gu)].map((match) => match[1])
      const expected = order.filter((track) => track.part === part).map((track) => track.id)
      assert.deepEqual([...new Set(listed)], expected, `${route}: ${part} lists its tracks in order`)
    }
  }
})

// RFC 9116: security.txt needs Contact and an Expires under a year away. An
// expired file tells researchers the contact may be dead, so this fails in
// time to renew it.
test('security.txt publishes a contact and has not expired', () => {
  const text = readFileSync(join(DIST, '.well-known', 'security.txt'), 'utf8')
  assert.match(text, /^Contact: mailto:contato@mvneves\.dev$/mu)
  const expires = Date.parse(text.match(/^Expires: (\S+)$/mu)?.[1] ?? '')
  const days = (expires - Date.now()) / 86_400_000
  assert.ok(days > 0 && days <= 366, `security.txt Expires is ${Math.round(days)} days away`)
  // RFC 9116 wants UTF-8, and the asset server sends .txt without a charset.
  const headers = readFileSync(join(DIST, '_headers'), 'utf8')
  assert.match(headers, /^\/\.well-known\/security\.txt\n(?: {2}.*\n)*? {2}Content-Type: text\/plain; charset=utf-8$/mu)
})

// A lab's worked default must pass its own input rules, or the browser blanks
// the lab on load. 25.2 shipped data-integer="false" on decimal fields: the
// attribute is present, so every cost was rejected before anyone typed.
test('every lab input ships a default its own rules accept', async () => {
  const { parseDecimal } = await import('../src/lib/lab-form.ts')
  let checked = 0
  for (const page of pages()) {
    if (!page.html.includes('class="lab')) continue
    const locale = page.route.startsWith('/pt-br/') ? 'pt-br' : 'en'
    for (const [tag] of page.html.matchAll(/<input\b[^>]*\bdata-min="[^"]*"[^>]*>/gu)) {
      const attr = (name) => tag.match(new RegExp(`\\s${name}(?:="([^"]*)")?(?=[\\s>/])`, 'u'))
      const value = parseDecimal(attr('value')?.[1] ?? '', locale)
      const label = `${page.route} input ${attr('name')?.[1]}`
      assert.notEqual(value, null, `${label}: default does not parse`)
      assert.ok(value >= Number(attr('data-min')?.[1]) && value <= Number(attr('data-max')?.[1] ?? Infinity), `${label}: default ${value} outside its bounds`)
      if (attr('data-integer')) assert.ok(Number.isInteger(value), `${label}: default ${value} is not a whole number but the field requires one`)
      checked += 1
    }
  }
  assert.ok(checked > 20, `only ${checked} lab inputs found`)
})
