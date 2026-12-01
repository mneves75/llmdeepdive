/**
 * Verifies the lesson artifact extractor and built-HTML execution trace
 * contract (`trace` primitive, filmstrip pager, top-of-lesson jump strip).
 *
 * `src/lib/lesson-artifacts.ts` carries cognitive score 10 (`cccc`) and a
 * regular expression over MDX bodies, so its edge cases are pinned here.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const DIST = 'dist'

test('lesson 0.1 renders both the top artifact jump strip and the 4-frame execution trace', () => {
  for (const [locale, route] of [
    ['en', 'lessons/0-orientation-and-foundations/0.1-what-is-a-language-model/index.html'],
    ['pt-br', 'pt-br/lessons/0-orientation-and-foundations/0.1-what-is-a-language-model/index.html'],
  ]) {
    const html = readFileSync(join(DIST, route), 'utf8')
    assert.match(html, /class="lesson-artifacts"[^>]*data-pagefind-ignore/u, `${locale}: artifact jump strip must be excluded from Pagefind`)
    assert.match(html, /href="#fig-exec-next-token-forward"/u, `${locale}: jump strip must link directly to the execution trace`)
    assert.match(html, /<figure[^>]*id="fig-exec-next-token-forward"/u, `${locale}: figure must carry matching anchor id`)
    assert.match(html, /data-kind="trace"/u, `${locale}: trace frame must declare data-kind="trace"`)
    assert.match(html, /class="fig-trace__subgoal"/u, `${locale}: trace frame must render Margulieux subgoal header`)
    assert.match(html, /class="figure__filmstrip"[^>]*data-pagefind-ignore/u, `${locale}: stepped figure must render zero-JS filmstrip controls excluded from Pagefind`)
    assert.match(html, /class="figure__pager-btn figure__pager-btn--next"/u, `${locale}: filmstrip must render Next frame label control`)
  }
})

test('every lesson figure id in the built site is unique on its page', () => {
  for (const route of [
    'lessons/0-orientation-and-foundations/0.1-what-is-a-language-model/index.html',
    'lessons/7-inference-and-efficiency/7.4-sampling/index.html',
    'lessons/26-llm-apis-and-structured-outputs/26.1-stateless-apis-and-conversation-state/index.html',
    'lessons/34-a-model-in-your-browser/34.1-what-runs-where/index.html',
  ]) {
    const html = readFileSync(join(DIST, route), 'utf8')
    const ids = [...html.matchAll(/<figure[^>]*\bid="(fig-[^"]+)"/gu)].map((m) => m[1])
    assert.ok(ids.length >= 2, `${route}: expected at least 2 figures, got ${ids.length}`)
    assert.equal(new Set(ids).size, ids.length, `${route}: duplicate figure anchor ids ${ids.join(', ')}`)
  }
})

test('track pages surface visual artifact badges for lessons with execution traces and labs', () => {
  const trackHtml = readFileSync(join(DIST, 'tracks/7-inference-and-efficiency/index.html'), 'utf8')
  assert.match(trackHtml, /listing__badge--trace/u, 'track 7 must surface execution trace badge')
  assert.match(trackHtml, /listing__badge--lab/u, 'track 7 must surface interactive lab badge')
})
