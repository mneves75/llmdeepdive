#!/usr/bin/env node
/**
 * Generates `src/assets/fonts/deep-dive-sans.woff2` from the installed
 * `@fontsource-variable/mona-sans` weight-only variable font:
 *
 * 1. Restricts the `wght` axis to `400:860` (every weight token in tokens.css).
 * 2. Subsets to the exact EN + pt-BR + UI typography/arrows/math glyph set,
 *    preserving kerning, ligatures, and tabular numerals (`kern,liga,tnum`).
 * 3. Renames the modified font for OFL compliance. The original copyright
 *    and license are shipped in `public/licenses/deep-dive-sans.txt`.
 *
 * Result: ~25 KB woff2 vs 98,124 B stock `mona-sans-latin-wdth-normal.woff2`
 * (-75% font transfer on every route, with zero `latin-ext`/`vietnamese` rules).
 *
 * Requires `uvx` (fonttools + brotli). Run after upgrading `@fontsource-variable/mona-sans`.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

const SOURCE = resolve('node_modules/@fontsource-variable/mona-sans/files/mona-sans-latin-wght-normal.woff2')
const OUTPUT = resolve('src/assets/fonts/deep-dive-sans.woff2')
const FONT_TOOLS = ['--from', 'fonttools==4.69.1', '--with', 'brotli==1.2.1']

// Complete EN + pt-BR display/UI range (verified against all 558 built routes):
// - Basic Latin U+0020-007E
// - NBSP, ordinals, ±, ², ³, µ, ·, ¹, º, ½, ×, ÷, and full Portuguese accented Latin-1
// - Dashes, curly quotes, bullet, ellipsis, arrows, minus, √, ∞, ≈, ≤, ≥
const UNICODES = [
  'U+0020-007E',
  'U+00A0',
  'U+00AA',
  'U+00B1-00B3',
  'U+00B5',
  'U+00B7',
  'U+00B9-00BA',
  'U+00BD',
  'U+00C0-00C3',
  'U+00C7',
  'U+00C9-00CA',
  'U+00CD',
  'U+00D3-00D5',
  'U+00D7',
  'U+00DA',
  'U+00E0-00E3',
  'U+00E7',
  'U+00E9-00EA',
  'U+00ED',
  'U+00F3-00F5',
  'U+00F7',
  'U+00FA',
  'U+2013-2014',
  'U+2018-2019',
  'U+201C-201D',
  'U+2022',
  'U+2026',
  'U+2190-2193',
  'U+2197',
  'U+2212',
  'U+221A',
  'U+221E',
  'U+2248',
  'U+2264-2265',
].join(',')

const work = mkdtempSync(join(tmpdir(), 'ldd-font-'))
try {
  const instanced = join(work, 'mona-instanced.woff2')
  const subset = join(work, 'subset.woff2')
  mkdirSync(dirname(OUTPUT), { recursive: true })
  execFileSync('uvx', [
    ...FONT_TOOLS,
    'fonttools', 'varLib.instancer',
    SOURCE,
    'wght=400:860',
    '-o', instanced,
  ], { stdio: 'inherit' })
  execFileSync('uvx', [
    ...FONT_TOOLS,
    'pyftsubset',
    instanced,
    `--output-file=${subset}`,
    '--flavor=woff2',
    `--unicodes=${UNICODES}`,
    '--layout-features=kern,liga,tnum',
    '--no-hinting',
    '--desubroutinize',
  ], { stdio: 'inherit' })
  execFileSync('uvx', [
    ...FONT_TOOLS, 'python', '-c', String.raw`
import sys
from fontTools.ttLib import TTFont

with TTFont(sys.argv[1], recalcTimestamp=False) as font, TTFont(sys.argv[2]) as source:
    font['head'].modified = source['head'].modified
    for record in font['name'].names:
        if record.nameID in {1, 3, 4, 6, 16, 18, 21, 25}:
            value = record.toUnicode()
            record.string = value.replace('Mona Sans', 'Deep Dive Sans').replace('MonaSans', 'DeepDiveSans')
    font.save(sys.argv[3])
`, subset, SOURCE, OUTPUT,
  ], { stdio: 'inherit' })
  const srcBytes = statSync(SOURCE).size
  const outBytes = statSync(OUTPUT).size
  console.log(`subset-font PASS — ${OUTPUT} (${outBytes.toLocaleString('en-US')} B vs ${srcBytes.toLocaleString('en-US')} B wght source)`)
} finally {
  rmSync(work, { recursive: true, force: true })
}
