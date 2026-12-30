#!/usr/bin/env node
/**
 * render:check — what the built site looks like in real browser engines.
 *
 * Every other gate reads source or HTML. Two shipped defects were invisible to
 * all of them and only a rendered page showed them: 0.6.3 lifted every inline
 * formula off its text line (an inline-block scroll container takes its
 * baseline from its bottom edge), and removing that rule made twelve routes
 * scroll sideways at 320px. This serves `dist/` locally and, in Chromium,
 * WebKit and Firefox, checks every route at a 320px viewport for horizontal
 * overflow, duplicate ids, uncaught page errors and scroll wrappers whose
 * region semantics disagree with whether they overflow, then checks that inline
 * maths sits exactly where unstyled maths would. On /explore/ it leaves the
 * page while the 3D stage is still loading, which must not be reported as a
 * failure, and breaks the stage chunk, which must be. Figure motion must replay
 * on every step change within 1.5s, end fully opaque, follow the page on a
 * single-panel grid, and stay off under reduced motion and in print. A closed
 * select must show every option label whole at 320px.
 *
 * The site uses system fonts only, so layout depends on what a visitor has
 * installed: CI's Linux fonts overflowed a pt-BR heading that condensed Avenir
 * on macOS never did. Chromium therefore makes a second pass with every font
 * token forced to a wide sans (Verdana, or DejaVu Sans, its Linux equivalent),
 * so the same fallback fragility fails on any machine.
 *
 * `--self-test` injects each defect on purpose and requires the gate to fail:
 * a check never seen red is not a check. `RENDER_BROWSERS=chromium` narrows
 * the engines for a quick local run.
 */
import { relative, sep } from 'node:path'
import { chromium, firefox, webkit } from 'playwright'
import { DIST_ROOT, walkFiles } from './content-utils.mjs'
import { serveDist } from './serve-dist.mjs'

const ENGINES = { chromium, webkit, firefox }
const BASELINE_ROUTES = [
  '/lessons/0-orientation-and-foundations/0.5-matrix-multiplication-transformation/',
  '/pt-br/lessons/7-inference-and-efficiency/7.7-flashattention-and-io-awareness/',
]
const selfTest = process.argv.includes('--self-test')

function routes() {
  return walkFiles(DIST_ROOT, new Set(['.html']))
    .filter((file) => file.endsWith(`${sep}index.html`))
    .map((file) => '/' + relative(DIST_ROOT, file).split(sep).slice(0, -1).map((part) => part + '/').join(''))
    .sort()
}

const settle = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
// With JavaScript disabled no animation frame ever fires, so settle() would
// wait forever there. Forcing layout is enough: radio :checked styles and
// scrollLeft apply synchronously.
const reflow = (page) => page.evaluate(() => void document.documentElement.getBoundingClientRect())
// addStyleTag waits for the style's load event, which no script can observe
// with JavaScript disabled; append the element directly instead.
const injectStyle = (page, css) => page.evaluate((text) => {
  const style = document.createElement('style')
  style.textContent = text
  document.head.append(style)
}, css)

async function layoutFailures(page) {
  return page.evaluate(() => {
    const failures = []
    const root = document.documentElement
    if (root.scrollWidth > root.clientWidth) failures.push(`page overflows horizontally by ${root.scrollWidth - root.clientWidth}px`)
    const ids = [...document.querySelectorAll('[id]')].map((element) => element.id)
    const duplicates = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))]
    if (duplicates.length) failures.push(`duplicate ids: ${duplicates.slice(0, 5).join(', ')}`)
    const wrong = [...document.querySelectorAll('.katex, .table-scroll')]
      .filter((region) => (region.scrollWidth > region.clientWidth + 1) !== (region.getAttribute('role') === 'region'))
    if (wrong.length) failures.push(`${wrong.length} scroll wrapper(s) with region semantics that disagree with their overflow`)
    // Text an accessible name or a sentence is made of: rendered (checkVisibility
    // keeps visually-hidden text and drops display:none) and not aria-hidden.
    const textNodes = (root) => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      const nodes = []
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const parent = node.parentElement
        if (node.textContent.trim() && parent?.checkVisibility() && !parent.closest('[aria-hidden="true"]')) nodes.push(node)
      }
      return nodes
    }
    // WCAG 4.1.2: a narrow layout once hid the syllabus button's only text and
    // left an unnamed icon. Charts are aria-hidden duplicates of the lesson
    // lists, so their links are outside the accessibility tree and need no name.
    const shown = (element) => {
      if (!element.checkVisibility({ visibilityProperty: true }) || element.closest('[aria-hidden="true"], [inert]')) return false
      // Some WebKit builds retain layout boxes in a closed details panel.
      // Only the first summary and its descendants are exposed.
      for (let panel = element.closest('details:not([open])'); panel; panel = panel.parentElement?.closest('details:not([open])')) {
        if (!panel.querySelector(':scope > summary')?.contains(element)) return false
      }
      return element.getClientRects().length > 0
    }
    const nameOf = (element) =>
      (element.getAttribute('aria-label') ??
        (element.getAttribute('aria-labelledby') ?? '').split(/\s+/u).map((id) => document.getElementById(id)?.textContent ?? '').join(' ')).trim() ||
      textNodes(element).map((node) => node.textContent).join('').trim() ||
      [...element.querySelectorAll('img[alt]')].filter((image) => !image.closest('[aria-hidden="true"]')).map((image) => image.alt).join(' ').trim() ||
      (element.getAttribute('title') ?? '').trim()
    for (const element of [...document.querySelectorAll('button, a[href], [role="button"]')].filter((control) => shown(control) && !nameOf(control))) {
      failures.push(`unnamed control: ${element.outerHTML.slice(0, 80)}`)
    }
    // WCAG 1.4.1: a link inside running text must not differ by colour alone.
    // Tailwind's preflight sets `text-decoration: inherit`, which removed every
    // underline site-wide while the global rule still styled its colour. The
    // sentence is the link's inline formatting context: climb inline wrappers
    // (<em>, <span>) to the block that holds it, then look for other text there.
    const blockOf = (node) => {
      let element = node.nodeType === Node.TEXT_NODE ? node.parentElement : node
      while (element && getComputedStyle(element).display === 'inline') element = element.parentElement
      return element
    }
    const inText = (link) => {
      const block = blockOf(link)
      return block !== null && textNodes(block).some((node) => !link.contains(node) && blockOf(node) === block)
    }
    const unmarked = [...document.querySelectorAll('main a[href]')]
      .filter((link) => shown(link) && getComputedStyle(link).display === 'inline' && !getComputedStyle(link).textDecorationLine.includes('underline') && inText(link))
    for (const link of unmarked.slice(0, 5)) failures.push(`link in running text without an underline: ${link.textContent.trim().slice(0, 30)}`)
    // A closed <select> shows its option in a box that does not wrap and has
    // no overflow of its own: a label wider than the box is cut silently, with
    // the page still fitting 320px. Lab labels clipped like that in 0.19.
    // Measure each option in a probe carrying the select's font against the
    // box minus padding (the custom arrow sits inside the end padding).
    const probe = document.createElement('span')
    probe.style.cssText = 'position: absolute; visibility: hidden; white-space: pre; inset-block-start: 0; inset-inline-start: 0'
    document.body.append(probe)
    for (const select of [...document.querySelectorAll('select')].filter((control) => shown(control) && !control.multiple && control.size <= 1)) {
      const style = getComputedStyle(select)
      for (const property of ['fontFamily', 'fontSize', 'fontStyle', 'fontWeight', 'fontStretch', 'letterSpacing', 'fontVariantNumeric', 'fontFeatureSettings']) probe.style[property] = style[property]
      const box = select.clientWidth - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight)
      for (const option of select.options) {
        probe.textContent = option.text
        const width = probe.getBoundingClientRect().width
        if (width > box + 0.5) failures.push(`select option clipped (${Math.round(width)}px in ${Math.round(box)}px): ${option.text.slice(0, 40)}`)
      }
    }
    probe.remove()
    return failures
  })
}

// Compares every inline formula's position with the position it has once the
// lesson's inline-maths rule is neutralised. Any baseline shift moves the
// formula and every line after it, so a single pixel is a real regression.
async function baselineFailures(page) {
  return page.evaluate(() => {
    const formulas = [...document.querySelectorAll('.prose .katex:not(.math-scroll)')]
    if (formulas.length === 0) return ['no inline formulas found to measure']
    const bottoms = () => formulas.map((formula) => formula.querySelector('math')?.getBoundingClientRect().bottom ?? Number.NaN)
    const styled = bottoms()
    const neutral = document.createElement('style')
    neutral.textContent = '.prose .katex:not(.math-scroll) { display: inline !important; overflow: visible !important; max-inline-size: none !important; }'
    document.head.append(neutral)
    const unstyled = bottoms()
    neutral.remove()
    const shift = Math.max(...styled.map((value, index) => Math.abs(value - (unstyled[index] ?? Number.NaN))))
    return Number.isFinite(shift) && shift <= 0.5 ? [] : [`inline maths moves ${shift.toFixed(1)}px off the unstyled baseline`]
  })
}

// Leaving /explore/ while its three.js chunks are in flight is not a stage
// failure, but WebKit and Firefox reject the import when navigation cancels
// the chunks, and 0.6.6 logged "[explorer] 3D stage failed to start" for it.
// The destination is held back two seconds, so the old page stays alive long
// after the cancellation, as it does on a slow network; the visitor then comes
// back and the stage must boot. The other half keeps the fix
// honest: a chunk that really fails must be reported and restore the poster.
// An engine without WebGL shows the no-WebGL notice instead of loading the
// stage, and is reported as not covered rather than passed.
const STAGE_CHUNK = /\/_astro\/stage\.[^/]+\.js$/
const EXPLORER_STAGE_CHUNK = /\/_astro\/explorer-stage\.[^/]+\.js$/
const explorerEngines = []
const explorerRestoreUncovered = []
const stageHidden = (page) => page.evaluate(() => document.querySelector('[data-stage-canvas]')?.hidden)
const stageBoots = (page, timeout = 15_000) => page
  .waitForFunction(() => document.querySelector('[data-stage-canvas]')?.hidden === false, null, { timeout })
  .then(() => true, () => false)

async function openExplorer(browser, base, handleChunk, chunkPattern = STAGE_CHUNK) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const logged = []
  const pageErrors = []
  page.on('console', (message) => {
    if (message.type() === 'error' && message.text().startsWith('[explorer]')) logged.push(message.text())
  })
  page.on('pageerror', (error) => { pageErrors.push(error.message) })
  await page.route(chunkPattern, handleChunk)
  const requested = page.waitForRequest(chunkPattern, { timeout: 15_000 }).then(() => 'loading', () => 'neither')
  await page.goto(base + '/explore/', { waitUntil: 'load' })
  // On phones, the worked example precedes the lazy-loaded instrument.
  await page.locator('[data-stage-canvas]').evaluate((canvas) => canvas.parentElement.scrollIntoView({ block: 'center' }))
  const noWebgl = page.waitForSelector('[data-nowebgl]:not([hidden])', { timeout: 15_000 }).then(() => 'no-webgl', () => 'neither')
  return { page, logged, pageErrors, outcome: await Promise.race([requested, noWebgl]) }
}

async function explorerFailures(browser, name, base) {
  const failures = []
  // The chunk is held until the click and then aborted, which is what WebKit
  // and Firefox do themselves; Chromium would keep a held request pending
  // forever, which no real network does.
  const { promise: released, resolve: release } = Promise.withResolvers()
  const left = await openExplorer(browser, base, async (route) => {
    await released
    await route.abort('aborted').catch(() => {})
  })
  try {
    if (left.outcome === 'no-webgl') return { covered: false, failures }
    if (left.outcome !== 'loading') return { covered: true, failures: [`${name} /explore/: the stage neither loaded nor showed the no-WebGL notice`] }
    const { page } = left
    if (selfTest) await page.evaluate(() => { const canvas = document.querySelector('[data-stage-canvas]'); if (canvas) canvas.hidden = false })
    if ((await stageHidden(page)) !== true) failures.push(`${name} /explore/: the stage was not still loading at the click, so leaving mid-boot went untested`)
    await page.route('**/lessons/**', async (route) => {
      if (route.request().resourceType() === 'document') await new Promise((resolve) => setTimeout(resolve, 2000))
      await route.continue().catch(() => {})
    })
    if (selfTest) await page.evaluate(() => console.error('[explorer] injected on leave'))
    const cta = page.locator('[data-detail-cta]').first()
    const href = await cta.getAttribute('href')
    const arrived = page.waitForURL((url) => url.pathname === href, { timeout: 15_000 })
    await cta.click()
    release()
    await arrived
    await page.waitForTimeout(1000)
    await page.unroute(STAGE_CHUNK)
    const { promise: heldBack, resolve: releaseBack } = Promise.withResolvers()
    if (selfTest) {
      await page.route(STAGE_CHUNK, async (route) => {
        await heldBack
        await route.abort('aborted').catch(() => {})
      })
    }
    try {
      await page.goBack({ waitUntil: 'load' })
      // Scroll restoration may return below the stage, which loads only in view.
      await page.locator('[data-stage-canvas]').evaluate((canvas) => canvas.parentElement?.scrollIntoView({ block: 'center' }))
      // In self-test mode STAGE_CHUNK stays held until cleanup so all engines deterministically fail to boot.
      const booted = await stageBoots(page, selfTest ? 100 : 15_000)
      await page.waitForTimeout(1500)
      if (left.pageErrors.length) failures.push(`${name} /explore/: leaving mid-boot threw a page error: ${left.pageErrors[0]}`)
      if (left.logged.length) failures.push(`${name} /explore/: leaving mid-boot reported a stage failure: ${left.logged[0]}`)
      if (!booted) failures.push(`${name} /explore/: coming back after leaving mid-boot did not boot the stage`)
    } finally {
      await page.unroute(STAGE_CHUNK).catch(() => {})
      releaseBack()
    }
  } finally {
    release()
    await left.page.close()
  }

  // A back/forward-cache restore of a page left mid-boot. Playwright's engines
  // reload on back instead, so the restore is replayed in place: the page is
  // marked as navigating, the chunk is cancelled, and a persisted `pageshow`
  // must reload into a document that boots, because Chromium and WebKit never
  // retry a module import that failed once in the same document.
  const { promise: cancelled, resolve: cancel } = Promise.withResolvers()
  const restored = await openExplorer(browser, base, async (route) => {
    await cancelled
    await route.abort('aborted').catch(() => {})
  })
  try {
    const { page } = restored
    await page.evaluate(() => {
      const leave = Object.assign(new Event('navigate'), { destination: { sameDocument: false }, downloadRequest: null })
      window.navigation?.dispatchEvent(leave)
    })
    if (selfTest) await page.evaluate(() => console.error('[explorer] injected on restore'))
    const failed = page.waitForEvent('requestfailed', { predicate: (request) => STAGE_CHUNK.test(request.url()) })
    cancel()
    await failed
    await page.unroute(STAGE_CHUNK)
    await page.waitForTimeout(300)
    let refetched = false
    page.on('request', (request) => { if (STAGE_CHUNK.test(request.url())) refetched = true })
    const reloaded = page.waitForEvent('load', { timeout: 10_000 }).then(() => true, () => false)
    if (!selfTest) {
      await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))).catch(() => {})
    }
    const didReload = await reloaded
    const booted = didReload && (await stageBoots(page))
    if (name === 'webkit' && didReload && !refetched) {
      // WebKit keeps a failed module across a reload, even a plain one after a
      // genuine server error, so no page can recover it there. Not a pass, and
      // only WebKit: Chromium and Firefox refetch, so there it stays a failure.
      explorerRestoreUncovered.push(name)
    } else {
      if (restored.pageErrors.length) failures.push(`${name} /explore/: a restore after leaving mid-boot threw a page error: ${restored.pageErrors[0]}`)
      if (restored.logged.length) failures.push(`${name} /explore/: a restore after leaving mid-boot reported a stage failure: ${restored.logged[0]}`)
      if (!booted) failures.push(`${name} /explore/: a back/forward-cache restore after leaving mid-boot did not boot the stage`)
    }
  } finally {
    cancel()
    await restored.page.close()
  }

  const broken = await openExplorer(browser, base, (route) => (selfTest ? route.continue() : route.abort()))
  try {
    const { page } = broken
    const noticed = await page.waitForSelector('[data-nowebgl]:not([hidden])', { timeout: 10_000 }).then(() => true, () => false)
    const posterBack = await page.evaluate(() => document.querySelector('[data-poster]')?.hidden === false)
    if (broken.pageErrors.length) failures.push(`${name} /explore/: a failed stage import threw a page error: ${broken.pageErrors[0]}`)
    if (!noticed || !posterBack || (await stageHidden(page)) !== true || broken.logged.length === 0) {
      failures.push(`${name} /explore/: a failed stage import was not reported with the poster restored`)
    }
  } finally {
    await broken.page.close()
  }

  // Stage-1 dynamic import (`explorer-stage`) leaving mid-boot must neither
  // emit an uncaught pageerror nor log a false `[explorer]` failure, while
  // genuine stage-loader network failures must still surface the fallback UI.
  const { promise: loaderReleased, resolve: releaseLoader } = Promise.withResolvers()
  const loaderLeft = await openExplorer(
    browser,
    base,
    async (route) => {
      await loaderReleased
      await route.abort('aborted').catch(() => {})
    },
    EXPLORER_STAGE_CHUNK,
  )
  try {
    if (loaderLeft.outcome !== 'loading') {
      failures.push(`${name} /explore/: the stage-loader chunk did not start loading before click`)
    } else {
      const { page } = loaderLeft
      await page.route('**/lessons/**', async (route) => {
        if (route.request().resourceType() === 'document') await new Promise((resolve) => setTimeout(resolve, 2000))
        await route.continue().catch(() => {})
      })
      if (selfTest) await page.evaluate(() => setTimeout(() => { throw new Error('injected stage-loader pageerror') }))
      const cta = page.locator('[data-detail-cta]').first()
      const href = await cta.getAttribute('href')
      const arrived = page.waitForURL((url) => url.pathname === href, { timeout: 15_000 })
      await cta.click()
      releaseLoader()
      await arrived
      await page.waitForTimeout(1000)
      await page.unroute(EXPLORER_STAGE_CHUNK)
      if (!selfTest) {
        await page.goBack({ waitUntil: 'load' })
        await page.locator('[data-stage-canvas]').evaluate((canvas) => canvas.parentElement?.scrollIntoView({ block: 'center' }))
        const booted = await stageBoots(page, 15_000)
        await page.waitForTimeout(500)
        if (!booted) failures.push(`${name} /explore/: coming back after leaving during stage-loader import did not boot the stage`)
      }
      if (loaderLeft.pageErrors.length) failures.push(`${name} /explore/: leaving during stage-loader import threw a page error: ${loaderLeft.pageErrors[0]}`)
      if (loaderLeft.logged.length) failures.push(`${name} /explore/: leaving during stage-loader import reported a stage failure: ${loaderLeft.logged[0]}`)
    }
  } finally {
    releaseLoader()
    await loaderLeft.page.close()
  }

  const loaderBroken = await openExplorer(
    browser,
    base,
    (route) => (selfTest ? route.continue() : route.abort()),
    EXPLORER_STAGE_CHUNK,
  )
  try {
    const { page } = loaderBroken
    const noticed = await page.waitForSelector('[data-nowebgl]:not([hidden])', { timeout: selfTest ? 1500 : 10_000 }).then(() => true, () => false)
    const posterBack = await page.evaluate(() => document.querySelector('[data-poster]')?.hidden === false)
    if (loaderBroken.pageErrors.length) failures.push(`${name} /explore/: a failed stage-loader import threw a page error: ${loaderBroken.pageErrors[0]}`)
    if (!noticed || !posterBack || (await stageHidden(page)) !== true || loaderBroken.logged.length === 0) {
      failures.push(`${name} /explore/: a failed stage-loader import was not reported with the poster restored`)
    }
  } finally {
    await loaderBroken.page.close()
  }
  return { covered: true, failures }
}

const WIDE_FONTS = ":root { --font-display: Verdana, 'DejaVu Sans', sans-serif !important; --font-body: Verdana, 'DejaVu Sans', sans-serif !important; --font-ui: Verdana, 'DejaVu Sans', sans-serif !important; }"

async function mechanicsAndStripFailures(browser, name, base) {
  const failures = []
  const context = await browser.newContext({ viewport: { width: 320, height: 740 }, javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    for (const route of ['/', '/pt-br/']) {
      await page.goto(base + route, { waitUntil: 'load' })
      if (selfTest && route === '/') {
        await injectStyle(page, '.mechanics__panel { visibility: visible !important; opacity: 1 !important; }')
      }
      await reflow(page)
      const ids = ['mechanics-decode', 'mechanics-reuse', 'mechanics-cluster']
      for (let expectedIdx = 0; expectedIdx < ids.length; expectedIdx++) {
        if (expectedIdx > 0) {
          await page.locator(`#${ids[expectedIdx]}-label`).click()
          await reflow(page)
        }
        const state = await page.evaluate(() => {
          const panels = [...document.querySelectorAll('.mechanics__panel')]
          return panels.map((panel) => {
            const style = getComputedStyle(panel)
            return style.display !== 'none' && style.visibility !== 'hidden' && panel.getClientRects().length > 0
          })
        })
        const expected = ids.map((_, idx) => idx === expectedIdx)
        if (JSON.stringify(state) !== JSON.stringify(expected)) {
          failures.push(`${name} ${route} @no-js: mechanics stage ${expectedIdx + 1} visible panels ${JSON.stringify(state)} !== ${JSON.stringify(expected)}`)
          break
        }
      }
      // Keyboard operation and focus ring on the active radio's label.
      await page.locator('#mechanics-decode').focus()
      await page.keyboard.press('ArrowRight')
      await reflow(page)
      const kbState = await page.evaluate(() => {
        const reuse = document.getElementById('mechanics-reuse')
        const label = document.getElementById('mechanics-reuse-label')
        return {
          checked: reuse instanceof HTMLInputElement && reuse.checked,
          outlineStyle: label ? getComputedStyle(label).outlineStyle : 'none',
        }
      })
      if (!kbState.checked) {
        failures.push(`${name} ${route} @no-js: ArrowRight from #mechanics-decode did not select #mechanics-reuse`)
      }
    }

    // Narrow-screen horizontal strips (.steps ol on lessons, .index__list on /explore/)
    // must reach their final item cleanly when scrolled to the end at 320px.
    const stripChecks = [
      [BASELINE_ROUTES[0], '.steps ol'],
      ['/explore/', '.index__list'],
    ]
    for (const [route, selector] of stripChecks) {
      await page.goto(base + route, { waitUntil: 'load' })
      if (selfTest && route === '/explore/') {
        await injectStyle(page, '.index__list > :last-child { margin-inline-end: -200px !important; }')
      }
      await reflow(page)
      const reached = await page.evaluate((sel) => {
        const scroller = document.querySelector(sel)
        const last = scroller?.lastElementChild
        if (!scroller || !last) return false
        scroller.scrollLeft = scroller.scrollWidth
        const sRect = scroller.getBoundingClientRect()
        const lRect = last.getBoundingClientRect()
        return lRect.right <= sRect.right + 1.5 && lRect.left >= sRect.left - 1.5
      }, selector)
      if (!reached) {
        failures.push(`${name} ${route}: strip ${selector} did not reach its final item cleanly at 320px`)
      }
    }
  } finally {
    await context.close()
  }
  return failures
}

async function checkEngine(name, base, allRoutes, wideFonts = false) {
  const browser = await ENGINES[name].launch()
  const label = wideFonts ? `${name}+wide-fonts` : name
  const failures = []
  try {
    const concurrency = process.env.CI ? 3 : (name === 'chromium' ? 6 : 4)
    const workerCount = Math.min(concurrency, Math.max(1, allRoutes.length))
    let nextIndex = 0
    await Promise.all(
      Array.from({ length: workerCount }, async () => {
        const page = await browser.newPage({ viewport: { width: 320, height: 740 } })
        const errors = []
        page.on('pageerror', (error) => errors.push(error.message))
        try {
          while (nextIndex < allRoutes.length) {
            const route = allRoutes[nextIndex++]
            if (!route) break
            errors.length = 0
            await page.goto(base + route, { waitUntil: 'load' })
            if (wideFonts) await page.addStyleTag({ content: WIDE_FONTS })
            if (selfTest && route === allRoutes[0]) {
              await page.evaluate(() => {
                const wide = document.createElement('span')
                wide.style.cssText = 'display: inline-block; inline-size: 2000px; block-size: 1px'
                document.querySelector('main')?.prepend(wide)
                // Each planted control and link must be reported on its own.
                const planted = document.createElement('div')
                planted.innerHTML = [
                  '<details><summary>Closed example</summary><button data-planted="closed-panel"><svg></svg></button></details>',
                  '<details open><summary>Open example</summary><button data-planted="open-panel"><svg></svg></button></details>',
                  '<button data-planted="icon"><svg width="16" height="16" aria-hidden="true"></svg></button>',
                  '<button data-planted="hidden-glyph"><span aria-hidden="true">×</span></button>',
                  '<p>Read <a href="#" style="text-decoration: none">planted direct link</a> first.</p>',
                  '<p>Read <em><a href="#" style="text-decoration: none">planted wrapped link</a></em> first.</p>',
                  '<select aria-label="Planted" style="inline-size: 6rem"><option>planted option label far too long to fit</option></select>',
                ].join('')
                document.querySelector('main')?.append(planted)
              })
            }
            await settle(page)
            for (const failure of [...await layoutFailures(page), ...errors.map((message) => `uncaught error: ${message}`)]) {
              failures.push(`${label} ${route}: ${failure}`)
            }
          }
        } finally {
          await page.close()
        }
      }),
    )
    if (wideFonts) return failures
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    try {
      for (const route of BASELINE_ROUTES) {
        await page.goto(base + route, { waitUntil: 'load' })
        if (selfTest) await page.addStyleTag({ content: '.lesson .katex:not(.math-scroll) { display: inline-block !important; baseline-source: auto !important; overflow-x: auto !important; }' })
        await settle(page)
        for (const failure of await baselineFailures(page)) failures.push(`${name} ${route} @1280: ${failure}`)
      }
    } finally {
      await page.close()
    }
    const explorer = await explorerFailures(browser, name, base)
    failures.push(...explorer.failures)
    if (explorer.covered) explorerEngines.push(name)
    failures.push(...await mechanicsAndStripFailures(browser, name, base))
    failures.push(...await learningStudioFailures(browser, name, base))
    failures.push(...await figureMotionFailures(browser, name, base))
  } finally {
    await browser.close()
  }
  return failures
}

// Figure motion. A stepped figure replays a short animation on the document
// clock whenever a step is picked; a single-panel grid fades its rows in on a
// view timeline. Two defects here were invisible to every other gate: print
// captured a first frame at opacity 0, and grid rows bound by view() to their
// own scroll box sat at half opacity for good.
const MOTION_ROUTES = {
  flow: '/lessons/1-text-to-tensors/1.3-bpe-step-by-step/',
  stack: '/pt-br/lessons/7-inference-and-efficiency/7.2-the-kv-cache/',
  grid: '/lessons/4-transformer/4.4-causal-masking/',
  plot: '/lessons/0-orientation-and-foundations/0.3-probability-you-need/',
  trace: '/lessons/0-orientation-and-foundations/0.1-what-is-a-language-model/',
  singleGrid: '/lessons/27-retrieval-and-hybrid-search/27.5-bm25-hybrid-search-and-rrf/',
}
const MOTION_DEFECTS = {
  flow: '.fig-flow__step { animation: none !important; }',
  stack: '.fig-stack__bar { animation-duration: 3s !important; }',
  grid: '.fig-grid tbody tr { opacity: 0.5 !important; }',
  plot: '.fig-plot__svg { animation: none !important; }',
  trace: '.fig-trace__row[data-changed] { animation: none !important; } .figure__frame[data-kind="trace"]:has(.figure__radio:nth-of-type(2):checked) { padding-bottom: 80px !important; }',
  singleGrid: '.fig-grid tbody tr { animation-timeline: view() !important; }',
  reduced: '@media (prefers-reduced-motion: reduce) { .fig-flow__step { animation: fig-step 1s both !important; } }',
  print: '@media print { .fig-flow__step { animation: fig-step 1s both !important; } .figure .figure__frame .figure__panel:nth-child(2) { display: none !important; } }',
}
const STAGE = '.fig-flow__step, .fig-grid tbody tr, .fig-stack__bar, .fig-plot__svg, .fig-trace__row[data-changed]'
const MAX_STEP_MOTION_MS = 1500
const scrollLinkedEngines = []

function readStage(frame, selector) {
  const shown = [...frame.querySelectorAll('.figure__panel')].filter((panel) => {
    const style = getComputedStyle(panel)
    return style.display !== 'none' && style.visibility !== 'hidden'
  })
  const stage = shown.flatMap((panel) => [...panel.querySelectorAll(selector)])
  const animations = stage.flatMap((element) => element.getAnimations())
  return {
    running: animations.filter((animation) => animation.playState === 'running' && animation.timeline === document.timeline).length,
    longest: Math.max(0, ...animations.map((animation) => Number(animation.effect?.getComputedTiming().endTime) || 0)),
    faded: stage.filter((element) => getComputedStyle(element).opacity !== '1').length,
  }
}

const allAnimations = (page) => page.evaluate((selector) => [...document.querySelectorAll(selector)].flatMap((element) => element.getAnimations()).length, STAGE)

async function figureMotionFailures(browser, name, base) {
  const failures = []
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  try {
    for (const kind of ['flow', 'stack', 'grid', 'plot', 'trace']) {
      const route = MOTION_ROUTES[kind]
      await page.goto(base + route, { waitUntil: 'load' })
      if (selfTest) await injectStyle(page, MOTION_DEFECTS[kind])
      const frame = page.locator('.figure__frame[data-stepped]').filter({ has: page.locator(`.fig-${kind}`) }).first()
      await frame.scrollIntoViewIfNeeded()
      const height = await frame.evaluate((element) => element.getBoundingClientRect().height)
      await frame.locator('.figure__step-label').nth(1).click()
      const played = await frame.evaluate(readStage, STAGE)
      if (played.running === 0) failures.push(`${name} ${route}: a stepped ${kind} did not replay on a step change`)
      if (played.longest > MAX_STEP_MOTION_MS) failures.push(`${name} ${route}: stepped ${kind} motion lasts ${Math.round(played.longest)}ms, over ${MAX_STEP_MOTION_MS}ms`)
      await page.waitForTimeout(Math.min(played.longest, 3000) + 250)
      const settled = await frame.evaluate(readStage, STAGE)
      if (settled.faded) failures.push(`${name} ${route}: a stepped ${kind} ended with ${settled.faded} element(s) not fully opaque`)
      const steppedHeight = await frame.evaluate((element) => element.getBoundingClientRect().height)
      if (Math.abs(steppedHeight - height) > 0.5) failures.push(`${name} ${route}: a stepped ${kind} changed height by ${(steppedHeight - height).toFixed(1)}px`)
      // Clicking the already-selected step must not retrigger motion.
      await frame.locator('.figure__step-label').nth(1).click()
      const reclicked = await frame.evaluate(readStage, STAGE)
      if (reclicked.running > 0) failures.push(`${name} ${route}: re-clicking active step in ${kind} retriggered motion`)
      if (kind === 'trace') {
        const nextBtn = frame.locator('.figure__panel:visible label.figure__pager-btn--next[for]')
        await nextBtn.focus()
        if (await nextBtn.getAttribute('role') !== 'button' || await nextBtn.getAttribute('tabindex') !== '0') {
          failures.push(`${name} ${route}: filmstrip Next control is not keyboard-operable`)
        } else {
          await nextBtn.press('Enter')
          if (!await frame.locator('.figure__radio').nth(2).isChecked()) {
            failures.push(`${name} ${route}: filmstrip Next Enter did not advance to step 3`)
          } else {
            const focusedInPanel = await frame.evaluate((el) => Boolean(document.activeElement && el.querySelector('.figure__panel:nth-child(3)')?.contains(document.activeElement)))
            if (!focusedInPanel) failures.push(`${name} ${route}: filmstrip Next Enter did not transfer focus into step 3`)
            const prevBtn = frame.locator('.figure__panel:nth-child(3) label.figure__pager-btn:not(.figure__pager-btn--next)[for]')
            await prevBtn.focus()
            await prevBtn.press('Space')
            if (!await frame.locator('.figure__radio').nth(1).isChecked()) {
              failures.push(`${name} ${route}: filmstrip Previous Space did not return to step 2`)
            }
          }
        }
      }
    }

    const route = MOTION_ROUTES.singleGrid
    await page.goto(base + route, { waitUntil: 'load' })
    if (await page.evaluate(() => CSS.supports('animation-timeline', 'view()'))) scrollLinkedEngines.push(name)
    if (selfTest) await injectStyle(page, MOTION_DEFECTS.singleGrid)
    const grid = page.locator('.figure__frame:not([data-stepped])').filter({ has: page.locator('.fig-grid') }).first()
    await grid.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await page.waitForTimeout(300)
    await settle(page)
    const faded = await grid.evaluate((element) => [...element.querySelectorAll('.fig-grid tbody tr')].filter((row) => getComputedStyle(row).opacity !== '1').length)
    if (faded) failures.push(`${name} ${route}: a single-panel grid in view has ${faded} row(s) not fully opaque`)
  } catch (error) {
    failures.push(`${name} figure motion: ${error.message}`)
  } finally {
    await page.close()
  }

  const reduced = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' })
  try {
    await reduced.goto(base + MOTION_ROUTES.flow, { waitUntil: 'load' })
    if (selfTest) await injectStyle(reduced, MOTION_DEFECTS.reduced)
    await reduced.locator('.figure__frame[data-stepped] .figure__step-label').nth(1).click()
    const count = await allAnimations(reduced)
    if (count) failures.push(`${name} ${MOTION_ROUTES.flow} @reduced-motion: figure animations run (${count})`)
  } catch (error) {
    failures.push(`${name} figure motion @reduced-motion: ${error.message}`)
  } finally {
    await reduced.close()
  }

  const print = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  try {
    await print.emulateMedia({ media: 'print' })
    await print.goto(base + MOTION_ROUTES.flow, { waitUntil: 'load' })
    if (selfTest) await injectStyle(print, MOTION_DEFECTS.print)
    await settle(print)
    const count = await allAnimations(print)
    if (count) failures.push(`${name} ${MOTION_ROUTES.flow} @print: figure animations run (${count})`)
    const hidden = await print.evaluate(() => [...document.querySelectorAll('.figure__panel')].filter((panel) => {
      const style = getComputedStyle(panel)
      return style.display === 'none' || style.visibility === 'hidden'
    }).length)
    if (hidden) failures.push(`${name} ${MOTION_ROUTES.flow} @print: steps hidden (${hidden})`)
    await print.goto(base + MOTION_ROUTES.plot, { waitUntil: 'load' })
    await settle(print)
    const hiddenTables = await print.evaluate(() => [...document.querySelectorAll('.fig-plot__data table')].filter((table) => table.getBoundingClientRect().height === 0).length)
    if (hiddenTables) failures.push(`${name} ${MOTION_ROUTES.plot} @print: plot data tables hidden (${hiddenTables})`)
  } catch (error) {
    failures.push(`${name} figure motion @print: ${error.message}`)
  } finally {
    await print.close()
  }
  return failures
}

async function checkLessonFilters(page) {
  const rows = page.locator('.listing__lessons li:visible')
  const all = await rows.evaluateAll((items) => items.map((item) => ({
    id: item.dataset.k,
    minutes: Number.parseInt(item.querySelector('.listing__minutes').lastChild.textContent, 10),
    lab: !!item.querySelector('a[href$="#lab-heading"]'),
  })))
  for (const [filter, expected] of [
    ['short', all.filter((lesson) => lesson.minutes <= 5)],
    ['labs', all.filter((lesson) => lesson.lab)],
    ['all', all],
  ]) {
    const control = page.locator(`#lesson-filter label:has(input[value="${filter}"])`)
    await control.click()
    const count = Number(await control.locator('[data-numeric]').textContent())
    const visible = await rows.evaluateAll((items) => items.map((item) => item.dataset.k))
    if (!count || count !== expected.length || visible.join() !== expected.map((item) => item.id).join()) {
      throw new Error(`${filter}: expected ${expected.length} lessons in order, showed ${visible.length}, labeled ${count}`)
    }
  }
}

async function learningStudioFailures(browser, name, base) {
  const failures = []
  const delayed = await browser.newPage()
  const { promise: held, resolve: resumeScripts } = Promise.withResolvers()
  try {
    await delayed.route('**/_astro/*.js', async (route) => {
      await held
      await route.continue().catch(() => {})
    })
    const requested = delayed.waitForRequest('**/_astro/*.js')
    await delayed.goto(base + '/explore/', { waitUntil: 'commit' })
    await requested
    await delayed.waitForFunction(() => document.readyState !== 'loading')
    const link = delayed.locator('a[data-component]').nth(4)
    await link.focus()
    if (!await link.evaluate((el) => el === document.activeElement)) throw new Error('static link did not receive focus')
    const component = await link.getAttribute('data-component')
    resumeScripts()
    const upgraded = delayed.locator(`button[data-component="${component}"]:focus`)
    await upgraded.waitFor({ timeout: 15_000 })
    await delayed.keyboard.press('Space')
    if (await upgraded.getAttribute('aria-current') !== 'true') throw new Error('focused port did not activate')
  } catch (error) {
    failures.push(`${name} /explore/: keyboard focus during enhancement: ${error.message}`)
  } finally {
    resumeScripts()
    await delayed.close()
  }
  const viewport = { width: 390, height: 844 }
  for (const prefix of ['', '/pt-br']) {
    const page = await browser.newPage({ viewport, reducedMotion: 'reduce' })
    try {
      await page.goto(`${base}${prefix}/`)
      if (await page.locator('.course-count').isVisible()) throw new Error('course count is visible before any lesson is completed')
      const topLink = page.locator('footer a[href="#site-start"]')
      await topLink.focus()
      await topLink.press('Enter')
      await page.waitForFunction(() => document.activeElement === document.body && window.scrollY < 2)
      const indexModule = /\/pagefind\/pagefind\.js(?:\?|$)/u
      const fragments = /\.pf_fragment$/u
      const failRequest = (route) => route.abort()
      const searchInput = page.locator('[data-search-input]')
      const searchResults = page.locator('[data-search-results] a')
      const unavailable = prefix ? 'A busca está indisponível. Tente novamente.' : 'Search is unavailable. Try again.'
      const waitForSearchStatus = (message) => page.waitForFunction(
        (text) => document.querySelector('[data-search-status]')?.textContent === text,
        message,
      )
      await page.route(indexModule, failRequest)
      await page.locator('[data-search-open]').click()
      await waitForSearchStatus(unavailable)
      await page.unroute(indexModule, failRequest)
      await searchInput.fill('token')
      await searchResults.first().waitFor()
      await page.route(fragments, failRequest)
      await searchInput.fill(prefix ? 'atenção' : 'attention')
      await waitForSearchStatus(unavailable)
      if (await searchResults.count()) throw new Error('failed search keeps results from the previous query')
      await page.unroute(fragments, failRequest)
      await searchInput.press('Enter')
      await searchResults.first().waitFor()
      await searchInput.fill('zzqvx')
      await waitForSearchStatus(prefix ? 'Nada encontrado.' : 'No results.')
      await page.keyboard.press('Escape')
      if (!await page.locator('[data-search-open]').evaluate((button) => document.activeElement === button)) throw new Error('closing search did not return focus')
      for (const size of [{ width: 568, height: 320 }, { width: 320, height: 256 }]) {
        await page.setViewportSize(size)
        await page.locator('[data-search-open]').click()
        await page.locator('[data-search-input]').fill(prefix ? 'atenção' : 'attention')
        for (const [index, key] of ['Enter', 'ArrowDown'].entries()) {
          await page.keyboard.press(key)
          await page.locator('[data-search-results] a:focus').waitFor()
          await settle(page)
          const visible = await page.locator('[data-search-results] a').nth(index).evaluate((result) => {
            const title = result.querySelector('.search__title')?.getBoundingClientRect()
            const region = result.closest('[data-search-results]')?.getBoundingClientRect()
            return result === document.activeElement && title && region &&
              title.top >= region.top - 1 && title.bottom <= region.bottom + 1
          })
          if (!visible) throw new Error(`search result title clipped after ${key} at ${size.width}×${size.height}`)
        }
        await page.keyboard.press('Escape')
      }
      await page.setViewportSize(viewport)
      const experiment = page.locator('[data-sampling-preview]')
      const lead = experiment.locator('[data-preview-probability]').first()
      const cold = await lead.textContent()
      const slider = experiment.getByRole('slider')
      await slider.press('End')
      const warm = await lead.textContent()
      if (!cold || !warm || Number.parseFloat(cold) <= Number.parseFloat(warm)) throw new Error('warmer temperature must flatten the distribution')
      if (!(await slider.getAttribute('aria-valuetext'))?.includes(warm)) throw new Error('temperature control did not announce the changed probability')
      await slider.press('Home')
      if (await lead.textContent() !== cold) throw new Error('temperature did not restore the worked example')
      const home = `${base}${prefix}/`
      const paths = page.locator('[data-study-path]')
      const destinations = await paths.evaluateAll((links) => links.map((link) => link.getAttribute('href')))
      if (destinations.length !== 3 || new Set(destinations).size !== 3) throw new Error('expected three distinct study paths')
      await experiment.getByRole('link').click()
      await page.locator('[data-lab-id="token-sampling"]').waitFor()
      if (!page.url().endsWith('#lab-heading')) throw new Error('sampling link did not open the lab section')
      // The lab is server-rendered. Its visit is recorded by a deferred module.
      await page.waitForLoadState('load')
      const labPath = new URL(page.url()).pathname
      await page.goto(home)
      await page.locator('[data-continue-link]').click()
      await page.locator('[data-lesson-progress]').waitFor()
      if (new URL(page.url()).pathname !== labPath) throw new Error('continue did not reopen the last lesson')
      for (const [index, href] of destinations.entries()) {
        if (!href?.startsWith(`${prefix}/tracks/`)) throw new Error(`unlocalized track: ${href}`)
        await page.goto(home)
        await paths.nth(index).click()
        await page.locator('#track-outline').waitFor()
        if (new URL(page.url()).pathname !== href) throw new Error(`path opened the wrong track: ${href}`)
        await page.locator('.track__actions a.button').click()
        await page.locator('[data-lesson-progress]').waitFor()
        await page.locator('[data-lesson-steps] a[href="#concept-heading"]').click()
        if (!page.url().endsWith('#concept-heading')) throw new Error('lesson outline failed to jump to the concept')
        if (index === 0) {
          for (const heading of ['#analogy-heading', '#sources-heading', '#analogy-heading', '#concept-heading', '#sources-heading']) {
            await page.locator(`[data-rail-link][href="${heading}"]`).press('Enter')
            await page.locator(`[data-rail-link][href="${heading}"][aria-current="true"]`).waitFor()
          }
          await topLink.press('Enter')
          await page.waitForFunction(() => window.scrollY < 2 && !document.querySelector('[data-rail-link][aria-current]'))
        }
      }
      await page.goto(`${base}${prefix}/tracks/`)
      const lastLesson = await page.locator('[data-continue-link]').getAttribute('href')
      if (!lastLesson?.startsWith(`${prefix}/lessons/`)) throw new Error('missing last lesson on the tracks index')
      await page.locator('.tracks__jump a[href="#part-engineering"]').click()
      if (!page.url().endsWith('#part-engineering')) throw new Error('track index did not jump to engineering')
      await page.locator('.tracks__sky summary').click()
      if (await page.locator('.tracks__sky').getAttribute('open') === null) throw new Error('course map did not open')
      await page.goto(`${base}${prefix}/roadmap/`)
      if (await page.locator('[data-continue-link]').getAttribute('href') !== lastLesson) throw new Error('roadmap resumed a different lesson')
      await page.locator('[data-roadmap-start]').first().click()
      await page.locator('[data-lesson-progress]').waitFor()
      await page.goto(`${base}${prefix}/explore/`)
      const journey = page.locator('[data-token-journey]')
      const steps = journey.getByRole('radio')
      if (await steps.count() !== 4 || !await steps.first().isChecked()) throw new Error('token journey did not start at the prompt')
      const visibleStep = journey.locator('[data-token-step]:visible')
      for (const [index, stage] of ['prompt', 'tokens', 'context', 'output'].entries()) {
        if (index > 0) await steps.nth(index - 1).press('ArrowRight')
        await visibleStep.and(journey.locator(`[data-token-step="${stage}"]`)).waitFor()
        if (await visibleStep.count() !== 1) throw new Error(`token journey did not show just the ${stage} stage`)
        if (await visibleStep.locator('[data-token-motion]').first().evaluate((element) => getComputedStyle(element).animationName) !== 'none') {
          throw new Error('token journey animated under reduced motion')
        }
      }
      const probabilities = await visibleStep.locator('[data-token-probability]').allTextContents()
      if (probabilities.length !== 4 || probabilities.reduce((sum, text) => sum + Number.parseInt(text, 10), 0) !== 100) {
        throw new Error('token journey did not show a complete next-token probability distribution')
      }
      await steps.last().press('ArrowLeft')
      await visibleStep.and(journey.locator('[data-token-step="context"]')).waitFor()
      await page.locator('a[href="#transformer-components"]').click()
      if (!page.url().endsWith('#transformer-components')) throw new Error('explorer did not jump to the component index')
    } catch (error) {
      failures.push(`${name} ${prefix || '/'} learning studio: ${error.message}`)
    } finally {
      await page.close()
    }
  }
  const fallback = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 320, height: 740 } })
  try {
    await fallback.goto(base + '/pt-br/')
    const experiment = fallback.locator('[data-sampling-preview]')
    if (!await experiment.locator('[data-preview-probability]').first().isVisible()) throw new Error('missing worked example')
    if (await experiment.getByRole('slider').isVisible()) throw new Error('inert slider is visible')
    await experiment.locator('summary').click()
    if (!await experiment.locator('details p').isVisible()) throw new Error('explanation did not open')
    await fallback.goto(base + '/pt-br/explore/')
    if (await fallback.locator('[data-stage-canvas]').isVisible()) throw new Error('canvas covers the static poster without JavaScript')
    const journey = fallback.locator('[data-token-journey]')
    const panels = journey.locator('[data-token-step]:visible')
    for (const stage of ['prompt', 'tokens', 'context', 'output']) {
      await journey.locator(`label[for="token-step-${stage}"]`).click()
      await panels.and(journey.locator(`[data-token-step="${stage}"]`)).waitFor()
      if (await panels.count() !== 1) throw new Error(`token journey did not show just the ${stage} stage`)
      const width = await fallback.evaluate(() => document.documentElement.scrollWidth)
      if (width > 320) throw new Error(`token journey overflows at the ${stage} stage`)
    }
    for (const prefix of ['', '/pt-br']) {
      await fallback.goto(base + prefix + '/tracks/')
      await checkLessonFilters(fallback)
      await fallback.locator('.listing__lab').first().click()
      await fallback.locator('[data-lab-id] #lab-heading').waitFor()
      if (!fallback.url().endsWith('#lab-heading')) throw new Error('lab shortcut missed the lab section')
      await fallback.goto(base + prefix + '/explore/')
      const links = fallback.locator('#transformer-components a[href]')
      if (await links.count() !== 12) throw new Error('static component index is incomplete')
      const lesson = links.nth(4)
      const href = await lesson.getAttribute('href')
      await Promise.all([fallback.waitForURL((url) => url.pathname === href), lesson.press('Enter')])
      if (new URL(fallback.url()).pathname !== href || !href?.startsWith(prefix + '/lessons/')) {
        throw new Error('static component index failed to open the localized lesson')
      }
    }
  } catch (error) {
    failures.push(`${name} /pt-br/ learning studio without JavaScript: ${error.message}`)
  } finally {
    await fallback.close()
  }
  return failures
}

const server = await serveDist()
try {
  const base = `http://127.0.0.1:${server.address().port}`
  const engines = (process.env.RENDER_BROWSERS ?? 'chromium,webkit,firefox').split(',').map((engine) => engine.trim()).filter(Boolean)
  const unknown = engines.filter((engine) => !(engine in ENGINES))
  if (unknown.length) throw new Error('unknown engine(s): ' + unknown.join(', '))
  const allRoutes = routes()
  if (allRoutes.length === 0) throw new Error('dist/ has no routes; run pnpm build first')
  for (const route of [...BASELINE_ROUTES, ...Object.values(MOTION_ROUTES)]) if (!allRoutes.includes(route)) throw new Error('fixed route missing from dist/: ' + route)
  const checked = selfTest ? allRoutes.slice(0, 1) : allRoutes

  const failures = []
  const tasks = engines.map((engine) => checkEngine(engine, base, checked))
  if (engines.includes('chromium')) tasks.push(checkEngine('chromium', base, checked, true))
  for (const batch of await Promise.all(tasks)) failures.push(...batch)
  const order = (list) => engines.filter((engine) => list.includes(engine))
  // An explorer check that ran nowhere would pass vacuously.
  if (explorerEngines.length === 0) failures.push('explorer: no engine had WebGL, so the stage lifecycle went unchecked')
  const explorerNote = `explorer lifecycle in ${order(explorerEngines).join(', ') || 'no engine'}` +
    (explorerRestoreUncovered.length ? ` (restore replay not coverable in ${order(explorerRestoreUncovered).join(', ')}: a reload keeps the failed module)` : '') +
    `; scroll-linked figure motion in ${order(scrollLinkedEngines).join(', ') || 'no engine'}`

  if (selfTest) {
    const expected = engines.flatMap((engine) => [
      `${engine} ${checked[0]}: page overflows`,
      `${engine} ${checked[0]}: unnamed control: <button data-planted="icon"`,
      `${engine} ${checked[0]}: unnamed control: <button data-planted="open-panel"`,
      `${engine} ${checked[0]}: unnamed control: <button data-planted="hidden-glyph"`,
      `${engine} ${checked[0]}: link in running text without an underline: planted direct link`,
      `${engine} ${checked[0]}: link in running text without an underline: planted wrapped link`,
      `${engine} ${checked[0]}: select option clipped`,
      ...(engine === 'chromium' ? [`chromium+wide-fonts ${checked[0]}: page overflows`] : []),
      ...BASELINE_ROUTES.map((route) => `${engine} ${route} @1280: inline maths moves`),
      `${engine} / @no-js: mechanics stage 1 visible panels`,
      `${engine} /explore/: strip .index__list did not reach its final item cleanly at 320px`,
      `${engine} ${MOTION_ROUTES.flow}: a stepped flow did not replay on a step change`,
      `${engine} ${MOTION_ROUTES.stack}: stepped stack motion lasts`,
      `${engine} ${MOTION_ROUTES.grid}: a stepped grid ended with`,
      `${engine} ${MOTION_ROUTES.trace}: a stepped trace did not replay on a step change`,
      `${engine} ${MOTION_ROUTES.trace}: a stepped trace changed height`,
      ...(scrollLinkedEngines.includes(engine) ? [`${engine} ${MOTION_ROUTES.singleGrid}: a single-panel grid in view has`] : []),
      `${engine} ${MOTION_ROUTES.flow} @reduced-motion: figure animations run`,
      `${engine} ${MOTION_ROUTES.flow} @print: figure animations run`,
      `${engine} ${MOTION_ROUTES.flow} @print: steps hidden`,
      ...(explorerEngines.includes(engine)
        ? [
            `${engine} /explore/: the stage was not still loading at the click`,
            `${engine} /explore/: leaving mid-boot reported`,
            `${engine} /explore/: coming back after leaving mid-boot did not boot`,
            `${engine} /explore/: a restore after leaving mid-boot reported`,
            `${engine} /explore/: a back/forward-cache restore after leaving mid-boot did not boot`,
            `${engine} /explore/: a failed stage import was not reported`,
            `${engine} /explore/: leaving during stage-loader import threw a page error:`,
            `${engine} /explore/: a failed stage-loader import was not reported`,
          ]
        : []),
    ])
    const missed = expected.filter((prefix) => !failures.some((failure) => failure.startsWith(prefix)))
    const falsePositives = failures.filter((failure) => failure.includes('unnamed control: <button data-planted="closed-panel"'))
    if (missed.length || falsePositives.length) {
      console.error('render:check SELF-TEST FAIL — injected defects went undetected:')
      for (const miss of missed) console.error('- ' + miss)
      for (const falsePositive of falsePositives) console.error('- hidden control incorrectly reported: ' + falsePositive)
      process.exitCode = 1
    } else {
      console.log(`render:check SELF-TEST PASS — every injected defect was caught in ${engines.join(', ')} (${explorerNote})`)
    }
  } else if (failures.length) {
    console.error(`render:check FAIL — ${failures.length} issue(s)`)
    for (const failure of failures) console.error('- ' + failure)
    process.exitCode = 1
  } else {
    console.log(`render:check PASS — ${allRoutes.length} routes at 320px and ${BASELINE_ROUTES.length} inline-maths baselines in ${engines.join(', ')}${engines.includes('chromium') ? ', plus a wide-font pass' : ''}; ${explorerNote}`)
  }
} catch (error) {
  console.error('render:check FAIL — ' + (error instanceof Error ? error.message : String(error)))
  if (process.env.RENDER_CHECK_STACK && error instanceof Error) console.error(error.stack)
  process.exitCode = 1
} finally {
  server.close()
}
