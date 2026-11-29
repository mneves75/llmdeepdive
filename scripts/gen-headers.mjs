#!/usr/bin/env node
/**
 * Generates `dist/_headers` after a build.
 *
 * Two problems it solves:
 *
 * 1. **No security headers.** Workers Static Assets sends none by default.
 * 2. **`Cache-Control: public, max-age=0, must-revalidate` on everything.**
 *    That default is right for HTML (content changes without the URL changing)
 *    and wrong for content-hashed bundles, where it costs a revalidation
 *    round-trip on every visit for a file that can never change.
 *
 * The CSP is built from **hashes of the actual inline scripts in the output**,
 * not `'unsafe-inline'`. Hashes are recomputed here on every build, so editing
 * an inline script cannot silently break the policy or tempt anyone to loosen it.
 *
 * Header rules in `_headers` are APPENDED, not overridden — a later block does
 * not replace an inherited value. `! Cache-Control` explicitly clears the
 * inherited one before a sub-path sets its own.
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { createHash } from 'node:crypto'
import { executableInlineScripts } from './content-utils.mjs'

const DIST = 'dist'

function htmlFiles(dir, acc = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    if (statSync(full).isDirectory()) htmlFiles(full, acc)
    else if (entry.endsWith('.html')) acc.push(full)
  }
  return acc
}

const files = htmlFiles(DIST)
const htmlContents = files.map((file) => readFileSync(file, 'utf8'))

/**
 * sha256-base64 of every executable inline <script> body found in the build.
 * JSON-LD data blocks are excluded; see `executableInlineScripts`.
 */
function inlineScriptHashes() {
  const hashes = new Set()
  for (const html of htmlContents) {
    for (const body of executableInlineScripts(html)) {
      hashes.add(`'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`)
    }
  }
  return [...hashes].sort()
}

/** Inline styles come from Astro's scoped <style> blocks. */
function inlineStyleHashes() {
  const hashes = new Set()
  for (const html of htmlContents) {
    for (const m of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
      const body = m[1]
      if (body === undefined || body.trim() === '') continue
      hashes.add(`'sha256-${createHash('sha256').update(body, 'utf8').digest('base64')}'`)
    }
  }
  return [...hashes].sort()
}

const scriptHashes = inlineScriptHashes()
const styleHashes = inlineStyleHashes()

const csp = [
  "default-src 'none'",
  // 'wasm-unsafe-eval' is required for Pagefind: instantiating a WebAssembly
  // module is blocked by default, and without it search fails silently with
  // "Failed to load the Pagefind WASM" — verified in a real browser.
  //
  // This is deliberately NOT 'unsafe-eval'. The narrow keyword permits
  // WebAssembly compilation only; eval() of JavaScript strings stays blocked,
  // which is the property that actually matters for XSS.
  `script-src 'self' 'wasm-unsafe-eval' ${scriptHashes.join(' ')}`,
  // Astro emits scoped <style> blocks per page. Hashing them keeps
  // 'unsafe-inline' out of the policy.
  `style-src 'self' ${styleHashes.join(' ')}`,
  // `style-src-attr` governs `style="..."` ATTRIBUTES specifically. It must be
  // 'unsafe-inline' because KaTeX lays out every equation with inline styles
  // (height, margin-right, top on hundreds of spans per page) — a hash-based
  // policy cannot cover them, since CSP hashes do not apply to attributes.
  //
  // The residual risk is small and bounded: style attributes cannot execute
  // script in any current browser, and the classic CSS exfiltration channels
  // are already closed above by `default-src 'none'`, `img-src 'self' data:`
  // and `connect-src 'self'`. Crucially this does NOT loosen `style-src`, so
  // injected <style> blocks and external stylesheets remain blocked.
  "style-src-attr 'unsafe-inline'",
  // Astro's scoped styles and KaTeX ship as real stylesheets; element-level
  // <style> blocks stay hash-pinned via style-src-elem.
  `style-src-elem 'self' ${styleHashes.join(' ')}`,
  "img-src 'self' data:",
  "font-src 'self'",
  // Pagefind fetches its index and WASM from the same origin.
  "connect-src 'self'",
  // Same-origin only. Pagefind's worker is loaded from a path, not a Blob URL,
  // and `blob:` here is the standard way an attacker turns a script foothold
  // into arbitrary worker code — unearned surface for a capability nothing uses.
  "worker-src 'self'",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
  'upgrade-insecure-requests',
].join('; ')

// Extra headers for files served at their own path. Comments travel with them.
const FILE_HEADERS = {
  '/speculation.json': [
    '# Browsers ignore a rule set served with any other MIME type.',
    '  ! Content-Type',
    '  Content-Type: application/speculationrules+json',
    '  ! Cache-Control',
    '  Cache-Control: public, max-age=3600',
  ],
  '/favicon.svg': ['  ! Cache-Control', '  Cache-Control: public, max-age=604800'],
  '/llms.txt': [
    '# An index for agents, not a destination: keep it out of search results. The',
    '# asset server sends .txt without a charset, and this file is half Portuguese.',
    '  X-Robots-Tag: noindex',
    '  ! Content-Type',
    '  Content-Type: text/plain; charset=utf-8',
  ],
  '/.well-known/security.txt': [
    '# RFC 9116 wants security.txt as UTF-8 too.',
    '  ! Content-Type',
    '  Content-Type: text/plain; charset=utf-8',
  ],
}

// Every other non-HTML file gets a rule of its own that detaches the rule set,
// so Speculation-Rules reaches documents only. The list comes from dist/, so a
// file added to public/ cannot keep the header by omission.
function looseFiles(dir, acc = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry)
    const path = '/' + relative(DIST, full).split(sep).join('/')
    if (path === '/_astro' || path === '/pagefind' || path === '/og') continue
    if (statSync(full).isDirectory()) looseFiles(full, acc)
    else if (!entry.endsWith('.html') && path !== '/_headers') acc.push(path)
  }
  return acc
}

const loose = looseFiles(DIST).sort()
const unknown = Object.keys(FILE_HEADERS).filter((path) => !loose.includes(path))
if (unknown.length > 0) {
  console.error(`gen-headers FAIL — header rules for files the build no longer emits: ${unknown.join(', ')}`)
  process.exit(1)
}
const fileRules = loose
  .map((path) => {
    const lines = FILE_HEADERS[path] ?? []
    const comments = lines.filter((line) => line.startsWith('#'))
    const headers = lines.filter((line) => !line.startsWith('#'))
    return [...comments, path, ...headers, '  ! Speculation-Rules'].join('\n') + '\n'
  })
  .join('\n')

const out = `# Generated by scripts/gen-headers.mjs — do not edit by hand.
# Rules APPEND rather than override; use "! Header" to clear an inherited value.

/*
  Content-Security-Policy: ${csp}
  Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: geolocation=(), microphone=(), camera=(), payment=(), usb=(), browsing-topics=()
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Resource-Policy: same-site
  X-Frame-Options: DENY
  Speculation-Rules: "/speculation.json"

# Content-hashed filenames can never change meaning, so revalidating them is
# pure waste. Clear the inherited value first, then set the immutable one.
# Speculation rules mean something only on a document, so the high-volume
# asset paths drop the header.
/_astro/*
  ! Cache-Control
  Cache-Control: public, max-age=31536000, immutable
  ! Speculation-Rules

/pagefind/*
  ! Cache-Control
  Cache-Control: public, max-age=604800
  ! Speculation-Rules

# A card URL carries ?v=<hash of the PNG>, so a redrawn card is a new URL.
/og/*
  ! Cache-Control
  Cache-Control: public, max-age=604800
  ! Speculation-Rules

${fileRules}`

// Cloudflare Workers Static Assets _headers limits:
// - 2,000 characters per line (exceeding drops the line silently)
// - 100 header rules total
// Fail the build with headroom instead of relying on a test deploy never runs.
const LINE_MAX = 1900
const RULE_MAX = 90
const lines = out.split('\n')
const overLine = lines.find((line) => line.length > LINE_MAX)
if (overLine) {
  console.error(`gen-headers FAIL — line is ${overLine.length} chars; the budget is ${LINE_MAX} (Cloudflare drops lines over 2,000)`)
  process.exit(1)
}
const ruleCount = lines.filter((line) => line.length > 0 && !line.startsWith('#') && !line.startsWith(' ')).length
if (ruleCount > RULE_MAX) {
  console.error(`gen-headers FAIL — ${ruleCount} header rules; the budget is ${RULE_MAX} (Cloudflare limit is 100)`)
  process.exit(1)
}

writeFileSync(join(DIST, '_headers'), out)
console.log(
  `_headers written · ${scriptHashes.length} inline script hash(es), ` +
    `${styleHashes.length} inline style hash(es), ${ruleCount} rule(s)`,
)
