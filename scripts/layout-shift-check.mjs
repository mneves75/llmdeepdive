/**
 * Audit every built page in Chromium at two widths, under a cold, slow
 * connection. JSON on stdout retains the elements and rectangles of each
 * reported shift, including shifts flagged as following an input.
 */
import { relative, sep } from 'node:path'
import { chromium } from 'playwright'
import { DIST_ROOT, walkFiles } from './content-utils.mjs'
import { measureMainFlows } from './layout-shift-interactions.mjs'
import { serveDist } from './serve-dist.mjs'

const network = { offline: false, latency: 400, downloadThroughput: 50 * 1024, uploadThroughput: 25 * 1024 }
const viewports = [{ width: 390, height: 844 }, { width: 1440, height: 900 }]
const args = process.argv.slice(2)
const interactive = args.includes('--interactions')
const fresh = args.includes('--fresh')
const requested = args.filter((arg) => arg !== '--interactions' && arg !== '--fresh')
if (interactive && (fresh || requested.length)) throw new Error('--interactions runs the returning-learner flows in both locales and widths')
const routes = walkFiles(DIST_ROOT, new Set(['.html'])).map((file) => {
  const path = '/' + relative(DIST_ROOT, file).split(sep).join('/')
  return path.replace(/index\.html$/u, '')
}).filter((path) => !requested.length || requested.includes(path))
if (routes.length === 0 || requested.some((path) => !routes.includes(path))) throw new Error('Expected built HTML pages for all requested routes')

function init() {
  const describe = (node) => {
    if (!node) return null
    if (!(node instanceof Element)) return node.parentElement?.tagName.toLowerCase() ?? node.nodeName
    const id = node.id ? '#' + node.id : ''
    const classes = [...node.classList].filter((token) => !token.startsWith('astro-')).slice(0, 3)
    const parent = node.parentElement?.classList[0]
    return (parent ? '.' + parent + ' > ' : '') + node.tagName.toLowerCase() + id + (classes.length ? '.' + classes.join('.') : '')
  }
  const rect = ({ x, y, width, height }) => [x, y, width, height]
  if (!PerformanceObserver.supportedEntryTypes.includes('layout-shift')) throw new Error('Layout Instability API unavailable')
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      window.layoutShifts.push({
        time: entry.startTime,
        value: entry.value,
        recentInput: entry.hadRecentInput,
        sources: entry.sources.map((source) => ({
          node: describe(source.node), from: rect(source.previousRect), to: rect(source.currentRect),
        })),
      })
    }
  }).observe({ type: 'layout-shift', buffered: true })
  window.layoutShifts = []
}

function seedProgress() {
  const prefix = location.pathname.startsWith('/pt-br/') ? '/pt-br' : ''
  const locale = prefix ? 'pt-br' : 'en'
  for (const id of ['0.1-what-is-a-language-model', '7.3-prefill-vs-decode-two-different-machines', '7.4-sampling']) {
    localStorage.setItem('ldd:complete:' + locale + ':' + id, 'true')
  }
  localStorage.setItem('ldd:last:' + locale, JSON.stringify({
    id: '7.4-sampling',
    path: prefix + '/lessons/7-inference-and-efficiency/7.4-sampling/',
    title: prefix ? 'Decodificação e amostragem' : 'Decoding and sampling',
    position: '7.4',
  }))
}

function cls(entries) {
  let best = 0
  let sum = 0
  let start = -Infinity
  let previous = -Infinity
  for (const { time, value, recentInput } of entries) {
    if (recentInput) continue
    if (time - previous >= 1000 || time - start >= 5000) {
      start = time
      sum = 0
    }
    sum += value
    previous = time
    best = Math.max(best, sum)
  }
  return best
}

const server = await serveDist()
let browser
try {
  const base = 'http://127.0.0.1:' + server.address().port
  browser = await chromium.launch()
  const pending = interactive
    ? viewports.flatMap((viewport) => ['', '/pt-br'].map((prefix) => ({ viewport, prefix })))
    : viewports.flatMap((viewport) => routes.map((route) => ({ viewport, route })))
  const total = pending.length
  let completed = 0
  const results = await Promise.all(Array.from({ length: Math.min(8, total) }, async () => {
    const context = await browser.newContext({ serviceWorkers: 'block' })
    try {
      await context.addInitScript(init)
      await context.addInitScript(fresh ? () => localStorage.clear() : seedProgress)
      const page = await context.newPage()
      const cdp = await context.newCDPSession(page)
      await cdp.send('Network.enable')
      await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
      await cdp.send('Network.emulateNetworkConditionsByRule', {
        offline: false,
        matchedNetworkConditions: [{ urlPattern: '', latency: network.latency,
          downloadThroughput: network.downloadThroughput, uploadThroughput: network.uploadThroughput }],
      })
      const results = []
      for (let run = pending.shift(); run; run = pending.shift()) {
        const { route, viewport, prefix } = run
        await page.setViewportSize(viewport)
        if (interactive) {
          try {
            await measureMainFlows(page, base, prefix, viewport.width, results)
          } catch (error) {
            results.push({ prefix, width: viewport.width, error: error.message })
          }
          continue
        }
        const response = await page.goto(base + route, { waitUntil: 'networkidle', timeout: 45_000 })
        if (response?.status() !== 200) throw new Error(route + ': unexpected HTTP ' + response?.status())
        const entries = await page.evaluate(async () => {
          await document.fonts.ready
          await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
          if (!Array.isArray(window.layoutShifts)) throw new Error('No layout shift observer')
          return window.layoutShifts
        })
        results.push({ route, width: viewport.width, cls: cls(entries), entries })
        completed += 1
        if (completed % 100 === 0) {
          console.error(`Layout shift audit: ${completed}/${total} completed`)
        }
      }
      return results
    } finally {
      await context.close()
    }
  }))
  const metadata = { chromium: browser.version(), network, cacheDisabled: true, viewports, profile: fresh ? 'first visit' : 'returning learner' }
  const records = results.flat()
  if (interactive) {
    console.log(JSON.stringify({ ...metadata, interactions: records }, null, 2))
    for (const { error, prefix, width } of records) {
      if (error) {
        console.error(`${prefix || 'en'} @${width}: ${error}`)
        process.exitCode = 1
      }
    }
  } else {
    const loads = records.sort((a, b) => a.width - b.width || a.route.localeCompare(b.route))
    console.log(JSON.stringify({ ...metadata, loads }, null, 2))
    for (const { width } of viewports) {
      const atWidth = loads.filter((load) => load.width === width)
      console.error(`${width}px: ${atWidth.length} loads, ${atWidth.filter(({ cls }) => cls > 0).length} with a shift, max CLS ${Math.max(...atWidth.map(({ cls }) => cls)).toFixed(6)}`)
    }
  }
} finally {
  await browser?.close()
  server.close()
}
