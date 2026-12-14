#!/usr/bin/env node
/**
 * wire-bench — measure raw bytes, Brotli-11 bytes, real HTTP transferSize in
 * Chromium (cold load, cache disabled), and executable source LOC.
 *
 * Used to record baseline B0 and verify every hillclimb experiment in
 * docs/audits/hillclimb-decision.tsv. Run after `pnpm build`.
 */
import { createServer } from 'node:http'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, extname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import zlib from 'node:zlib'
import { chromium } from 'playwright'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const DIST = join(ROOT, 'dist')
const SRC = join(ROOT, 'src')

const STATIC_ONLY = process.argv.includes('--static-only')
const JSON_OUT = process.argv.includes('--json')

const KEY_ROUTES = [
  '/',
  '/pt-br/',
  '/explore/',
  '/pt-br/explore/',
  '/tracks/',
  '/roadmap/',
  '/lessons/0-orientation-and-foundations/0.1-what-is-a-language-model/',
  '/lessons/7-inference-and-efficiency/7.4-sampling/',
]

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
}

const COMPRESSIBLE = new Set(['.html', '.css', '.js', '.mjs', '.json', '.svg', '.txt', '.xml'])

function walkFiles(dir) {
  const out = []
  if (!existsSync(dir)) return out
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walkFiles(full))
    else if (entry.isFile()) out.push(full)
  }
  return out
}

const brCache = new Map()
function sizesFor(filePath) {
  const cached = brCache.get(filePath)
  if (cached) return cached
  const rawBuf = readFileSync(filePath)
  const ext = extname(filePath)
  const brBuf = COMPRESSIBLE.has(ext)
    ? zlib.brotliCompressSync(rawBuf, {
        params: {
          [zlib.constants.BROTLI_PARAM_QUALITY]: 11,
          [zlib.constants.BROTLI_PARAM_SIZE_HINT]: rawBuf.length,
        },
      })
    : rawBuf
  const result = { raw: rawBuf.length, br11: brBuf.length, rawBuf, brBuf, compressible: COMPRESSIBLE.has(ext) }
  brCache.set(filePath, result)
  return result
}

function distFileForUrl(urlPath) {
  const clean = urlPath.split('?')[0].split('#')[0]
  if (clean.endsWith('/')) return join(DIST, clean.slice(1), 'index.html')
  const direct = join(DIST, clean.slice(1))
  if (existsSync(direct) && statSync(direct).isFile()) return direct
  const asIndex = join(DIST, clean.slice(1), 'index.html')
  if (existsSync(asIndex) && statSync(asIndex).isFile()) return asIndex
  return direct
}

function parseAttr(tag, name) {
  const re = new RegExp(`(?:^|\\s)${name}=(["'])([^"']+)\\1`, 'i')
  return tag.match(re)?.[2] ?? null
}

function parseCssUrls(cssText, cssUrlPath) {
  const urls = []
  for (const match of cssText.matchAll(/url\((["']?)([^)"']+)\1\)/g)) {
    const ref = match[2]
    if (!ref || ref.startsWith('data:') || ref.startsWith('http')) continue
    const resolved = ref.startsWith('/') ? ref : posixJoin(dirname(cssUrlPath), ref)
    urls.push(resolved)
  }
  return urls
}

function posixJoin(base, rel) {
  return new URL(rel, `https://local.test${base.endsWith('/') ? base : `${base}/`}`).pathname
}

function parseStaticJsImports(jsText, jsUrlPath) {
  const imports = []
  const staticImportRe = /(?:import|export)\s*(?:[^;'"{}]*\s+from\s*)?(["'])(\.{1,2}\/[^"']+\.m?js)\1/g
  for (const match of jsText.matchAll(staticImportRe)) {
    const rel = match[2]
    if (!rel) continue
    imports.push(posixJoin(dirname(jsUrlPath), rel))
  }
  return imports
}

function routeClosure(route) {
  const htmlPath = distFileForUrl(route)
  const html = readFileSync(htmlPath, 'utf8')
  const seen = new Set()
  const queue = []

  const pushAsset = (url) => {
    if (!url || !url.startsWith('/')) return
    const clean = url.split('?')[0].split('#')[0]
    if (!seen.has(clean)) {
      seen.add(clean)
      queue.push(clean)
    }
  }

  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = match[0]
    const rel = (parseAttr(tag, 'rel') ?? '').toLowerCase()
    const href = parseAttr(tag, 'href')
    if (!href) continue
    if (rel === 'stylesheet' || rel === 'preload' || rel === 'modulepreload' || rel === 'icon') {
      pushAsset(href)
    }
  }

  for (const match of html.matchAll(/<script\b[^>]*>/gi)) {
    const tag = match[0]
    const type = (parseAttr(tag, 'type') ?? '').toLowerCase()
    const src = parseAttr(tag, 'src')
    if (src && (type === 'module' || type === '' || type === 'text/javascript')) {
      pushAsset(src)
    }
  }

  while (queue.length > 0) {
    const assetUrl = queue.shift()
    const file = distFileForUrl(assetUrl)
    if (!existsSync(file)) continue
    const ext = extname(file)
    if (ext === '.css') {
      for (const nextUrl of parseCssUrls(readFileSync(file, 'utf8'), assetUrl)) pushAsset(nextUrl)
    } else if (ext === '.js' || ext === '.mjs') {
      for (const nextUrl of parseStaticJsImports(readFileSync(file, 'utf8'), assetUrl)) pushAsset(nextUrl)
    }
  }

  const totals = {
    route,
    requests: 1 + seen.size,
    htmlRaw: sizesFor(htmlPath).raw,
    htmlBr11: sizesFor(htmlPath).br11,
    cssRaw: 0,
    cssBr11: 0,
    jsRaw: 0,
    jsBr11: 0,
    fontRaw: 0,
    fontBr11: 0,
    otherRaw: 0,
    otherBr11: 0,
    totalRaw: sizesFor(htmlPath).raw,
    totalBr11: sizesFor(htmlPath).br11,
  }

  for (const assetUrl of seen) {
    const file = distFileForUrl(assetUrl)
    if (!existsSync(file)) continue
    const { raw, br11 } = sizesFor(file)
    const ext = extname(file)
    totals.totalRaw += raw
    totals.totalBr11 += br11
    if (ext === '.css') {
      totals.cssRaw += raw
      totals.cssBr11 += br11
    } else if (ext === '.js' || ext === '.mjs') {
      totals.jsRaw += raw
      totals.jsBr11 += br11
    } else if (ext === '.woff2') {
      totals.fontRaw += raw
      totals.fontBr11 += br11
    } else {
      totals.otherRaw += raw
      totals.otherBr11 += br11
    }
  }

  return totals
}

function quantile(sorted, q) {
  if (sorted.length === 0) return 0
  const idx = Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * q))
  return sorted[idx]
}

function measureLoc() {
  const codeExts = new Set(['.ts', '.astro', '.css', '.mjs', '.js'])
  const dataPathRe = /(?:^|\/)(?:figures\/|.*-data\.ts$|model-facts\.ts$|roadmap-data\.ts$|browser-lab-facts\.ts$)/u
  let totalNonBlank = 0
  let executableNonBlank = 0
  let dataNonBlank = 0

  for (const file of walkFiles(SRC)) {
    const ext = extname(file)
    if (!codeExts.has(ext)) continue
    const rel = relative(SRC, file).replace(/\\/gu, '/')
    const lines = readFileSync(file, 'utf8')
      .split(/\r?\n/u)
      .filter((line) => {
        const trimmed = line.trim()
        return trimmed !== '' && !trimmed.startsWith('//')
      }).length
    totalNonBlank += lines
    if (dataPathRe.test(rel)) dataNonBlank += lines
    else executableNonBlank += lines
  }

  return { totalNonBlank, executableNonBlank, dataNonBlank }
}

async function serveBrotliDist() {
  const server = createServer((req, res) => {
    const reqUrl = (req.url ?? '/').split('?')[0]
    let file = distFileForUrl(reqUrl)
    if (!existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404)
      res.end('Not found')
      return
    }
    const ext = extname(file)
    const mime = MIME_TYPES[ext] ?? 'application/octet-stream'
    const accept = String(req.headers['accept-encoding'] ?? '')
    const info = sizesFor(file)
    const headers = {
      'Content-Type': mime,
      'Cache-Control': 'no-store',
    }
    if (info.compressible && accept.includes('br')) {
      headers['Content-Encoding'] = 'br'
      res.writeHead(200, headers)
      res.end(info.brBuf)
    } else {
      res.writeHead(200, headers)
      res.end(info.rawBuf)
    }
  })

  await new Promise((resolveListen) => server.listen(0, '127.0.0.1', resolveListen))
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('failed to bind bench server')
  return {
    origin: `http://127.0.0.1:${address.port}`,
    close: () => new Promise((resolveClose) => server.close(resolveClose)),
  }
}

async function measureChromiumColdLoads(routes) {
  const { origin, close } = await serveBrotliDist()
  const browser = await chromium.launch()
  const results = []
  try {
    for (const route of routes) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
      const page = await context.newPage()
      await page.goto(`${origin}${route}`, { waitUntil: 'load' })
      // Allow immediate idle fetches (e.g. eager module requests) to settle without touching interactive controls
      await page.waitForTimeout(150)
      const metrics = await page.evaluate(() => {
        const nav = performance.getEntriesByType('navigation')[0]
        const resources = performance.getEntriesByType('resource')
        let transfer = nav ? nav.transferSize : 0
        let encoded = nav ? nav.encodedBodySize : 0
        let decoded = nav ? nav.decodedBodySize : 0
        for (const r of resources) {
          transfer += r.transferSize
          encoded += r.encodedBodySize
          decoded += r.decodedBodySize
        }
        return {
          requests: 1 + resources.length,
          transferBytes: Math.round(transfer),
          encodedBytes: Math.round(encoded),
          decodedBytes: Math.round(decoded),
          dclMs: nav ? Math.round(nav.domContentLoadedEventEnd) : 0,
          loadMs: nav ? Math.round(nav.loadEventEnd) : 0,
        }
      })
      results.push({ route, ...metrics })
      await context.close()
    }
  } finally {
    await browser.close()
    await close()
  }
  return results
}

function buildStaticSummary() {
  const allHtml = walkFiles(DIST).filter((f) => extname(f) === '.html')
  let totalHtmlRaw = 0
  let totalHtmlBr11 = 0
  for (const file of allHtml) {
    const s = sizesFor(file)
    totalHtmlRaw += s.raw
    totalHtmlBr11 += s.br11
  }

  const astroDir = join(DIST, '_astro')
  const astroTotals = { cssRaw: 0, cssBr11: 0, jsRaw: 0, jsBr11: 0, fontRaw: 0, fontBr11: 0 }
  for (const file of walkFiles(astroDir)) {
    const ext = extname(file)
    const s = sizesFor(file)
    if (ext === '.css') {
      astroTotals.cssRaw += s.raw
      astroTotals.cssBr11 += s.br11
    } else if (ext === '.js' || ext === '.mjs') {
      astroTotals.jsRaw += s.raw
      astroTotals.jsBr11 += s.br11
    } else if (ext === '.woff2') {
      astroTotals.fontRaw += s.raw
      astroTotals.fontBr11 += s.br11
    }
  }

  const keyClosures = KEY_ROUTES.map(routeClosure)
  const lessonRoutes = allHtml
    .map((file) => `/${relative(DIST, file).replace(/\\/gu, '/').replace(/index\.html$/u, '')}`)
    .filter((route) => route.startsWith('/lessons/') || route.startsWith('/pt-br/lessons/'))
  const lessonClosures = lessonRoutes.map(routeClosure)
  const sortedBr11 = lessonClosures.map((c) => c.totalBr11).sort((a, b) => a - b)
  const sortedRaw = lessonClosures.map((c) => c.totalRaw).sort((a, b) => a - b)

  return {
    htmlCount: allHtml.length,
    totalHtmlRaw,
    totalHtmlBr11,
    astroTotals,
    keyClosures,
    lessons: {
      count: lessonClosures.length,
      medianRaw: quantile(sortedRaw, 0.5),
      p95Raw: quantile(sortedRaw, 0.95),
      medianBr11: quantile(sortedBr11, 0.5),
      p95Br11: quantile(sortedBr11, 0.95),
    },
    loc: measureLoc(),
  }
}

async function main() {
  if (!existsSync(DIST)) {
    console.error('dist/ does not exist. Run pnpm build first.')
    process.exit(1)
  }
  const summary = buildStaticSummary()
  const browser = STATIC_ONLY ? [] : await measureChromiumColdLoads(KEY_ROUTES)
  const report = { ...summary, chromiumColdLoad: browser }

  if (JSON_OUT) {
    console.log(JSON.stringify(report, null, 2))
    return
  }

  console.log(`wire-bench (${summary.htmlCount} HTML pages, LOC exec=${summary.loc.executableNonBlank} / data=${summary.loc.dataNonBlank} / total=${summary.loc.totalNonBlank})`)
  console.log(`  dist HTML total: raw=${summary.totalHtmlRaw} B, br11=${summary.totalHtmlBr11} B`)
  console.log(
    `  dist _astro total: css raw=${summary.astroTotals.cssRaw}/br11=${summary.astroTotals.cssBr11}, js raw=${summary.astroTotals.jsRaw}/br11=${summary.astroTotals.jsBr11}, font=${summary.astroTotals.fontRaw} B`,
  )
  console.log(
    `  lessons (${summary.lessons.count}): median raw=${summary.lessons.medianRaw} br11=${summary.lessons.medianBr11}, p95 raw=${summary.lessons.p95Raw} br11=${summary.lessons.p95Br11}`,
  )
  console.log('\nStatic closures (raw / br11 B):')
  for (const c of summary.keyClosures) {
    console.log(
      `  ${c.route.padEnd(60)} reqs=${String(c.requests).padStart(2)} total=${String(c.totalRaw).padStart(6)}/${String(c.totalBr11).padStart(5)} (html=${c.htmlBr11} css=${c.cssBr11} js=${c.jsBr11} font=${c.fontBr11})`,
    )
  }
  if (browser.length > 0) {
    console.log('\nChromium cold load (Brotli HTTP/1.1, cache disabled):')
    for (const b of browser) {
      console.log(
        `  ${b.route.padEnd(60)} reqs=${String(b.requests).padStart(2)} transfer=${String(b.transferBytes).padStart(6)} B encoded=${String(b.encodedBytes).padStart(6)} B decoded=${String(b.decodedBytes).padStart(6)} B dcl=${b.dclMs}ms load=${b.loadMs}ms`,
      )
    }
  }
}

await main()
