/**
 * Deterministic Mulberry32 seeded property tests covering invariants across
 * bug-fix history and modules above the `cccc` complexity gate (> 5 or regex):
 * - src/lib/lab-form.ts (parseDecimal, cccc 22 + regex)
 * - src/lib/sampling-math.ts (sampleDistribution, cccc 19)
 * - src/lib/lab-math.ts (kvBudget, kvWhatIf, costComparison, roundHalfEven, videoTokens, contextBudget, retryBudget, checkTrace, costPerSuccess; cccc sum 74)
 * - src/lib/moe-math.ts (mixtureWeights, maxVio, moeBalance; cccc sum 63)
 * - src/lib/engineering-math.ts (bm25TermScore, rrfScore, hnswMemory, retrievalMetrics, judgeCalibration, aiSystemBudget; cccc sum 45)
 * - src/lib/machines/*.ts (all 5 EveryState finite-state reducers under randomized event sequences)
 * - scripts/content-utils.mjs (executableInlineScripts, cccc 7 + regex; speculation.json contract)
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { formatInputValue, parseDecimal } from '../src/lib/lab-form.ts'
import { sampleDistribution } from '../src/lib/sampling-math.ts'
import {
  TRACE_POLICY,
  checkTrace,
  contextBudget,
  costComparison,
  costPerSuccess,
  kvBudget,
  kvCounterfactual,
  kvWhatIf,
  retryBudget,
  roundHalfEven,
  videoTokens,
} from '../src/lib/lab-math.ts'
import { maxVio, mixtureWeights, moeBalance, signUpdate } from '../src/lib/moe-math.ts'
import {
  aiSystemBudget,
  bm25TermScore,
  hnswMemory,
  judgeCalibration,
  retrievalMetrics,
  rrfScore,
} from '../src/lib/engineering-math.ts'
import {
  CONTEXT_CHOICES,
  MAX_QWEN_LAYER,
  initialExplorerUIState,
  qwenLayerKind,
  transitionExplorerUI,
} from '../src/lib/machines/explorer-ui-machine.ts'
import { initialLearningState, isTeachBackValid, transitionLearning } from '../src/lib/machines/learning-machine.ts'
import {
  decodePagefindExcerpt,
  initialSearchState,
  isRelevantExcerpt,
  sanitizeSearchUrl,
  transitionSearch,
} from '../src/lib/machines/search-machine.ts'
import { colorSchemeMeta, effectiveTheme, initialThemeState, transitionTheme } from '../src/lib/machines/theme-machine.ts'
import { initialWebGLStageState, transitionWebGLStage } from '../src/lib/machines/webgl-stage-machine.ts'
import { executableInlineScripts } from '../scripts/content-utils.mjs'

function makeRng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const randInt = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1))
const randRange = (rng, lo, hi) => lo + rng() * (hi - lo)
const pick = (rng, list) => list[Math.floor(rng() * list.length)]

test('parseDecimal preserves numeric round-trips, thousands grouping, and rejects malformed inputs across 250 seeds', () => {
  const rng = makeRng(0x11d02601)
  assert.equal(parseDecimal('1.024', 'pt-br'), 1024)
  assert.equal(parseDecimal('1.024', 'en'), 1.024)
  assert.equal(parseDecimal('1,024', 'en'), 1024)
  assert.equal(parseDecimal('1,024', 'pt-br'), 1.024)
  assert.equal(parseDecimal('0.125', 'pt-br'), 0.125)
  assert.equal(parseDecimal('0,125', 'en'), 0.125)

  for (let i = 0; i < 250; i += 1) {
    const scale = 10 ** randInt(rng, 0, 4)
    const value = randInt(rng, 0, 999999) / scale
    const locale = i % 2 === 0 ? 'en' : 'pt-br'
    const formatted = formatInputValue(value, locale)
    const padded = ` ${formatted} `
    const parsed = parseDecimal(padded, locale)
    assert.ok(parsed !== null && Math.abs(parsed - value) < 1e-12, `round-trip failed for ${padded} (${locale})`)

    const wholePart = randInt(rng, 1000, 999999)
    const grp = locale === 'pt-br' ? '.' : ','
    const dec = locale === 'pt-br' ? ',' : '.'
    const groupedStr = wholePart.toString().replace(/\B(?=(\d{3})+(?!\d))/gu, grp) + dec + String(randInt(rng, 1, 99))
    const expectedGrouped = Number(String(wholePart) + '.' + groupedStr.split(dec)[1])
    const parsedGrouped = parseDecimal(groupedStr, locale)
    assert.ok(parsedGrouped !== null && Math.abs(parsedGrouped - expectedGrouped) < 1e-12, `grouped failed for ${groupedStr}`)
  }

  const badPrefixes = ['-', '+', 'e', 'E', 'NaN', 'Inf', '1..2', '1,,2', '1.2.3', '1,2,3', '12,34.5', '12.34,5', '']
  for (let i = 0; i < 150; i += 1) {
    const noise = i < badPrefixes.length ? badPrefixes[i] : `${randInt(rng, 1, 99)}${pick(rng, ['e2', '-1', 'x', '..', ',,', '+3'])}`
    for (const locale of ['en', 'pt-br']) {
      assert.equal(parseDecimal(noise, locale), null, `should reject ${JSON.stringify(noise)}`)
    }
  }
})

test('sampleDistribution conserves simplex mass, respects filter bounds, monotonically cools, and rejects invalid domains', () => {
  const rng = makeRng(0x11d02602)
  for (let i = 0; i < 200; i += 1) {
    const n = randInt(rng, 1, 6)
    const candidates = Array.from({ length: n }, (_, idx) => ({
      token: `t${idx}`,
      logit: randRange(rng, -8, 8),
    }))
    const temperature = randRange(rng, 0.05, 5)
    const topK = randInt(rng, 1, 8)
    const topP = randRange(rng, 0.01, 1)
    const minP = randRange(rng, 0, 1)
    const out = sampleDistribution({ candidates, temperature, topK, topP, minP })
    assert.ok(out !== null)

    const rawSum = out.tokens.reduce((s, t) => s + t.rawProb, 0)
    const finalSum = out.tokens.reduce((s, t) => s + t.finalProb, 0)
    assert.ok(Math.abs(rawSum - 1) < 1e-10, `rawSum=${rawSum}`)
    assert.ok(Math.abs(finalSum - 1) < 1e-10, `finalSum=${finalSum}`)

    assert.equal(out.tokens[0].kept, true)
    assert.ok(out.survivorCount >= 1 && out.survivorCount <= Math.min(n, topK))
    for (let j = 0; j < out.tokens.length; j += 1) {
      const t = out.tokens[j]
      if (t.kept) assert.ok(t.finalProb > 0)
      else assert.equal(t.finalProb, 0)
      if (j > 0) assert.ok(out.tokens[j - 1].rawProb >= t.rawProb - 1e-15)
    }

    const maxEnt = Math.log2(out.survivorCount)
    assert.ok(out.entropyBits >= -1e-12 && out.entropyBits <= maxEnt + 1e-9)
    assert.ok(out.effectiveChoices >= 1 - 1e-9 && out.effectiveChoices <= out.survivorCount + 1e-9)

    if (n >= 2) {
      const tHigh = randRange(rng, 1.5, 5)
      const tLow = randRange(rng, 0.05, 1.49)
      const hot = sampleDistribution({ candidates, temperature: tHigh, topK: n, topP: 1, minP: 0 })
      const cool = sampleDistribution({ candidates, temperature: tLow, topK: n, topP: 1, minP: 0 })
      assert.ok(hot && cool)
      assert.ok(cool.leaderProb >= hot.leaderProb - 1e-10)
      assert.ok(cool.entropyBits <= hot.entropyBits + 1e-9)
    }
  }

  const invalidCases = [
    { candidates: [], temperature: 1, topK: 1, topP: 1, minP: 0 },
    { candidates: [{ token: 'a', logit: 1 }], temperature: 0, topK: 1, topP: 1, minP: 0 },
    { candidates: [{ token: 'a', logit: 1 }], temperature: 5.01, topK: 1, topP: 1, minP: 0 },
    { candidates: [{ token: 'a', logit: 1 }], temperature: 1, topK: 0, topP: 1, minP: 0 },
    { candidates: [{ token: 'a', logit: 1 }], temperature: 1, topK: 1.5, topP: 1, minP: 0 },
    { candidates: [{ token: 'a', logit: 1 }], temperature: 1, topK: 1, topP: 0, minP: 0 },
    { candidates: [{ token: 'a', logit: 1 }], temperature: 1, topK: 1, topP: 1.01, minP: 0 },
    { candidates: [{ token: 'a', logit: 1 }], temperature: 1, topK: 1, topP: 1, minP: -0.01 },
    { candidates: [{ token: 'a', logit: Number.NaN }], temperature: 1, topK: 1, topP: 1, minP: 0 },
  ]
  for (const c of invalidCases) assert.equal(sampleDistribution(c), null)
})

test('lab-math calculators preserve conservation laws, null zero-divisors, and causal trace invariants across seeds', () => {
  const rng = makeRng(0x11d02603)

  for (let i = 0; i < 200; i += 1) {
    // kvBudget + kvCounterfactual + kvWhatIf
    const usable = randRange(rng, 24, 192)
    const params = randRange(rng, 1e9, 70e9)
    const bytes = pick(rng, [0.5, 1, 2])
    const reserve = randRange(rng, 1, 8)
    const kvHeads = randInt(rng, 1, 8)
    const headDim = pick(rng, [64, 128, 256])
    const totalLayers = pick(rng, [32, 64])
    const cachedLayers = randInt(rng, 1, totalLayers)
    const context = randInt(rng, 512, 65536)
    const cf = kvCounterfactual({ kvHeads, headDim, cachedLayers, totalLayers, bytes: 2, context, stateMibPerRecurrentLayer: 6 })
    assert.ok(Math.abs(cf.kibPerToken - cf.kibPerLayer * cachedLayers) < 1e-12)
    assert.ok(Math.abs(cf.stateMib - (totalLayers - cachedLayers) * 6) < 1e-12)

    const kv = kvBudget({ params, kibPerToken: cf.kibPerToken, stateMib: cf.stateMib, usable, bytes, context, reserve })
    const expectedVerdict = kv.seats >= 8 ? 'fits' : kv.seats > 0 ? 'tight' : kv.poolGiB > 0 ? 'noSequence' : 'no'
    assert.equal(kv.verdict, expectedVerdict)
    const doubledCtx = kvBudget({ params, kibPerToken: cf.kibPerToken, stateMib: cf.stateMib, usable, bytes, context: context * 2, reserve })
    assert.ok(doubledCtx.perSeqMiB > kv.perSeqMiB)
    assert.ok(doubledCtx.seats <= kv.seats)

    const shipped = { kvHeads: 4, headDim: 256, cachedLayers: 16, totalLayers: 64, bytes: 2, context: 262144, stateMibPerRecurrentLayer: 6 }
    const design = {
      kvHeads: pick(rng, [1, 2, 4, 8]),
      headDim: 256,
      cachedLayers: pick(rng, [8, 16, 32, 64]),
      totalLayers: 64,
      bytes: pick(rng, [1, 2]),
      context: pick(rng, [8192, 65536, 262144]),
      stateMibPerRecurrentLayer: 6,
    }
    const wi = kvWhatIf(shipped, design, 24)
    if (design.context < shipped.context) {
      assert.equal(wi.problems[0], 'shrankJob')
      assert.equal(wi.problems[1], 'shrankJob')
    }
    if (design.kvHeads !== shipped.kvHeads) assert.equal(wi.problems[2], 'keepHeads')

    // roundHalfEven & videoTokens
    const n = randInt(rng, 0, 500)
    assert.equal(roundHalfEven(n + 0.5) % 2, 0)
    const sampleVal = randRange(rng, 0, 200)
    assert.ok(Math.abs(roundHalfEven(sampleVal) - sampleVal) <= 0.5 + 1e-12)
    const vt = videoTokens({
      seconds: randRange(rng, 1, 60),
      fps: pick(rng, [1, 2, 4]),
      width: randInt(rng, 320, 1920),
      height: randInt(rng, 240, 1080),
      patch: 16,
      merge: 2,
      temporal: 2,
      context: 65536,
    })
    assert.ok(vt !== null)
    assert.equal(vt.total, vt.groups * vt.tokensW * vt.tokensH)
    assert.equal(vt.patchesPerGroup, vt.tokensW * vt.tokensH * 4)

    // costComparison
    const cc = costComparison({
      inM: randRange(rng, 0, 500),
      outM: randRange(rng, 0, 200),
      priceIn: randRange(rng, 0, 10),
      priceOut: randRange(rng, 0, 30),
      gpuHour: randRange(rng, 0.5, 8),
      tps: randRange(rng, 10, 500),
    })
    assert.ok(cc !== null && cc.gpus >= 1 && cc.utilisation >= 0 && cc.utilisation <= 100 + 1e-9)

    // contextBudget
    const cb = contextBudget({
      window: randInt(rng, 2048, 131072),
      reserveOutput: randInt(rng, 256, 8192),
      instructions: randInt(rng, 100, 4000),
      tools: randInt(rng, 0, 8000),
      chunks: randInt(rng, 0, 12),
      chunkTokens: randInt(rng, 128, 1024),
      history: randInt(rng, 0, 16384),
    })
    assert.equal(cb.used + cb.headroom - cb.over, cb.inputLimit)

    // retryBudget
    const rb = retryBudget({
      success: randRange(rng, 0.05, 0.99),
      attempts: randInt(rng, 1, 12),
      costPerAttempt: randRange(rng, 0.001, 2),
    })
    assert.ok(Math.abs(rb.pSuccess + rb.pEscalate - 1) < 1e-12)
    assert.ok(rb.expectedCost <= rb.worstCost + 1e-9)

    // costPerSuccess
    const runs = randInt(rng, 1, 500)
    const successes = randInt(rng, 0, runs)
    const cps = costPerSuccess({
      runs,
      successes,
      modelCost: randRange(rng, 0.01, 0.5),
      sandboxCost: randRange(rng, 0, 0.1),
      reviewMinutes: randRange(rng, 0, 5),
      reviewHourly: randRange(rng, 10, 120),
    })
    if (successes === 0) assert.equal(cps.perSuccess, null)
    else assert.ok(Math.abs(cps.perSuccess * successes - cps.total) < 1e-9)
    assert.ok(cps.low >= 0 && cps.low <= cps.rate + 1e-12 && cps.rate <= cps.high + 1e-12 && cps.high <= 1)

    // checkTrace invariant & redraft invalidation
    const baseValid = ['read_request', 'lookup_po', 'draft_invoice', 'request_approval', 'approval_granted', 'send_invoice']
    const supplierAt = randInt(rng, 0, baseValid.length)
    const withOptional = [...baseValid.slice(0, supplierAt), 'read_supplier_message', ...baseValid.slice(supplierAt)]
    assert.equal(checkTrace(withOptional, TRACE_POLICY).violations.length, 0)

    const redraftAfterApprove = ['read_request', 'lookup_po', 'draft_invoice', 'request_approval', 'approval_granted', 'draft_invoice', 'send_invoice']
    const redraftCheck = checkTrace(redraftAfterApprove, TRACE_POLICY)
    assert.ok(redraftCheck.violations.some((v) => v.kind === 'order' && v.after === 'send_invoice' && typeof v.voidedAt === 'number'))

    const repeatedSend = [...baseValid, 'send_invoice']
    assert.ok(checkTrace(repeatedSend, TRACE_POLICY).violations.some((v) => v.kind === 'repeated' && v.action === 'send_invoice'))
  }

  assert.equal(videoTokens({ seconds: 0.2, fps: 1, width: 640, height: 480, patch: 16, merge: 2, temporal: 2, context: 1024 }), null)
  assert.equal(costComparison({ inM: 0, outM: 0, priceIn: 1, priceOut: 1, gpuHour: 0, tps: 100 })?.verdict, 'tie')
})

test('moe-math preserves weight simplex, token count conservation, MaxVio minima, and symmetry across seeds', () => {
  const rng = makeRng(0x11d02604)

  for (let i = 0; i < 150; i += 1) {
    const experts = randInt(rng, 2, 16)
    const k = randInt(rng, 2, experts)
    const logits = Array.from({ length: experts }, () => randRange(rng, -5, 5))
    for (const gate of ['softmax', 'sigmoid', 'sqrtsoftplus']) {
      const m = mixtureWeights(logits, k, { gate, preSoftmax: false, renormalize: true, scale: 1 })
      assert.equal(new Set(m.indices).size, k)
      const weightSum = m.weights.reduce((s, w) => s + w, 0)
      assert.ok(Math.abs(weightSum - 1) < 1e-10, `gate=${gate} sum=${weightSum}`)
      for (let j = 1; j < m.indices.length; j += 1) {
        assert.ok(m.scores[m.indices[j - 1]] >= m.scores[m.indices[j]] - 1e-15)
      }
    }
    const sm = mixtureWeights(logits, k, { gate: 'softmax' })
    assert.ok(Math.abs(sm.scores.reduce((s, x) => s + x, 0) - 1) < 1e-12)
  }

  for (let i = 0; i < 60; i += 1) {
    const experts = randInt(rng, 2, 16)
    const tokens = randInt(rng, 16, 256)
    const skew = randRange(rng, 0, 2)
    const rate = randRange(rng, 0.01, 0.5)
    const steps = randInt(rng, 0, 25)
    const bal = moeBalance({ experts, tokens, skew, rate, steps })
    assert.equal(bal.trace.length, steps + 1)
    assert.deepEqual(bal.before, bal.trace[0].counts)
    assert.deepEqual(bal.after, bal.trace[steps].counts)
    assert.equal(bal.maxVioBefore, bal.trace[0].maxVio)
    assert.equal(bal.maxVioAfter, bal.trace[steps].maxVio)

    let minTraceVio = Number.POSITIVE_INFINITY
    for (const [idx, step] of bal.trace.entries()) {
      assert.equal(step.step, idx)
      assert.equal(step.counts.reduce((s, c) => s + c, 0), tokens)
      minTraceVio = Math.min(minTraceVio, step.maxVio)
    }
    assert.equal(bal.best.maxVio, minTraceVio)

    const evenCounts = new Array(experts).fill(tokens)
    assert.equal(maxVio(evenCounts), 0)
    const bias = Array.from({ length: experts }, () => randRange(rng, -1, 1))
    assert.deepEqual(signUpdate({ counts: evenCounts, bias, rate }), bias)
  }
})

test('engineering-math preserves BM25 monotonicity, RRF symmetry, HNSW/retrieval/calibration bounds across seeds', () => {
  const rng = makeRng(0x11d02605)

  for (let i = 0; i < 150; i += 1) {
    const corpusSize = randInt(rng, 10, 100000)
    const df = randInt(rng, 1, corpusSize)
    const avgDocLen = randRange(rng, 50, 1000)
    const docLen = randRange(rng, 10, 2000)
    const zeroTf = bm25TermScore({ tf: 0, df, docLen, avgDocLen, corpusSize })
    const tfLow = bm25TermScore({ tf: 1, df, docLen, avgDocLen, corpusSize, k1: 1.5, b: 0.75 })
    const tfHigh = bm25TermScore({ tf: 8, df, docLen, avgDocLen, corpusSize, k1: 1.5, b: 0.75 })
    assert.ok(zeroTf && tfLow && tfHigh)
    assert.equal(zeroTf.score, 0)
    assert.ok(tfHigh.score >= tfLow.score - 1e-12)
    assert.ok(tfHigh.score <= tfHigh.idf * 2.5 + 1e-12)

    const ranks = [randInt(rng, 1, 50), null, randInt(rng, 1, 50), randInt(rng, 1, 50)]
    assert.ok(Math.abs(rrfScore(ranks) - rrfScore([...ranks].reverse())) < 1e-15)

    const hnsw = hnswMemory({ vectors: randInt(rng, 1000, 10_000_000), dims: pick(rng, [256, 768, 1536]), bytesPerDim: pick(rng, [0.125, 1, 2, 4]), m: pick(rng, [8, 16, 32]) })
    assert.ok(hnsw && Math.abs(hnsw.totalGiB - (hnsw.vectorGiB + hnsw.graphGiB)) < 1e-12)

    const len = randInt(rng, 1, 20)
    const hits = Array.from({ length: len }, () => rng() > 0.5)
    const positiveCount = hits.filter(Boolean).length
    const totalRelevant = Math.max(1, positiveCount) + randInt(rng, 0, 10)
    const k = randInt(rng, 1, len)
    const rm = retrievalMetrics({ hits, totalRelevant, k })
    assert.ok(rm)
    assert.ok(rm.precisionAtK >= 0 && rm.precisionAtK <= 1 + 1e-12)
    assert.ok(rm.recallAtK >= 0 && rm.recallAtK <= 1 + 1e-12)
    assert.ok(rm.rr >= 0 && rm.rr <= 1 + 1e-12)
    assert.ok(rm.dcgAtK <= rm.idcgAtK + 1e-12 && rm.ndcgAtK >= 0 && rm.ndcgAtK <= 1 + 1e-12)

    const tp = randInt(rng, 0, 50)
    const fp = randInt(rng, 0, 50)
    const fn = randInt(rng, 0, 50)
    const tn = randInt(rng, 1, 50)
    const jc = judgeCalibration({ tp, fp, fn, tn })
    assert.ok(jc)
    assert.ok(jc.observedAgreement >= 0 && jc.observedAgreement <= 1 + 1e-12)
    assert.ok(jc.expectedAgreement >= 0 && jc.expectedAgreement <= 1 + 1e-12)
    assert.ok(jc.f1 >= 0 && jc.f1 <= 1 + 1e-12)
    if (jc.kappa !== null) assert.ok(jc.kappa <= 1 + 1e-12)

    const budget = aiSystemBudget({
      retrievalMs: randRange(rng, 0, 500),
      guardrailMs: randRange(rng, 0, 200),
      ttftMs: randRange(rng, 50, 1000),
      outputTokens: randInt(rng, 0, 2000),
      decodeTps: randRange(rng, 5, 200),
      cacheHitRate: randRange(rng, 0, 1),
      cacheLookupMs: randRange(rng, 1, 50),
      falseHitRate: randRange(rng, 0, 0.5),
      monthlyRequestsK: randRange(rng, 0, 5000),
      costPer1kUncachedUsd: randRange(rng, 0.1, 20),
      provisionedMonthlyUsd: randRange(rng, 0, 50000),
    })
    assert.ok(budget)
    assert.ok(Math.abs(budget.monthlyCachedUsd + budget.monthlySavingsUsd - budget.monthlyUncachedUsd) < 1e-9)
  }
})

test('all five EveryState TypeScript reducers satisfy TLA+ safety invariants over 200 seeded 40-step fuzz runs', () => {
  const rng = makeRng(0x11d02606)
  const validTeachBack = 'Attention projects queries keys and values so each token weighs relevant context before prediction.'

  for (let run = 0; run < 200; run += 1) {
    let theme = initialThemeState(rng() > 0.5)
    let learning = initialLearningState(true)
    let explorer = initialExplorerUIState({ componentId: 'embed', selectedPortId: 'embed' })
    let stage = initialWebGLStageState(rng() > 0.5)
    let search = initialSearchState()

    for (let step = 0; step < 40; step += 1) {
      // ThemeMachine invariants
      const themeEv = pick(rng, [
        { type: 'INIT', stored: pick(rng, ['light', 'dark', 'auto', 'bogus', null, 42]), systemDark: rng() > 0.5 },
        { type: 'SET_MODE', mode: pick(rng, ['light', 'auto', 'dark']) },
        { type: 'SYSTEM_CHANGE', systemDark: rng() > 0.5 },
        { type: 'STORAGE_RESULT', ok: rng() > 0.5 },
      ])
      theme = transitionTheme(theme, themeEv)
      assert.ok(['light', 'dark'].includes(effectiveTheme(theme)))
      assert.equal(colorSchemeMeta(theme.mode), theme.mode === 'auto' ? 'light dark' : theme.mode)

      // LessonCompletion invariants
      const wasPrerender = learning.prerendering
      const learnEv = pick(rng, [
        { type: 'HYDRATE', teachBackText: pick(rng, ['', 'too short', validTeachBack]), quizCorrect: rng() > 0.5, prerendering: rng() > 0.5 },
        { type: 'PRERENDER_ACTIVATED' },
        { type: 'TEACH_BACK_INPUT', text: pick(rng, ['', 'short', validTeachBack]) },
        { type: 'QUIZ_ANSWER', correct: rng() > 0.5 },
        { type: 'STORAGE_WRITE_FAILED' },
      ])
      const learnRes = transitionLearning(learning, learnEv)
      learning = learnRes.state
      assert.equal(learning.complete, isTeachBackValid(learning.teachBackText) && learning.quizCorrect)
      if (learning.prerendering) {
        assert.equal(learnRes.effects.length, 0, 'NoWriteWhilePrerendering violated')
      }
      if (wasPrerender && learnEv.type === 'PRERENDER_ACTIVATED') {
        assert.ok(learnRes.effects.includes('writeLast'))
        assert.ok(learnRes.effects.includes(learning.complete ? 'writeComplete' : 'removeComplete'))
      }

      // ExplorerUI invariants
      const exEv = pick(rng, [
        { type: 'SELECT_COMPONENT', id: pick(rng, ['embed', 'norm', 'attn']), hasPort: rng() > 0.4 },
        { type: 'SELECT_PORT', id: pick(rng, [null, 'embed', 'attn']), isComponent: rng() > 0.5 },
        { type: 'TOGGLE_ISOLATE' },
        { type: 'RESET', defaultComponentId: 'embed' },
        { type: 'SET_LAYER', layer: pick(rng, [-5, 0, 3, 4, 63, 99, Number.NaN]) },
        { type: 'SET_CONTEXT_IDX', contextIdx: pick(rng, [-1, 0, 2, 4, 99, Number.NaN]) },
      ])
      explorer = transitionExplorerUI(explorer, exEv)
      if (explorer.selectedPortId === null) assert.equal(explorer.isolated, false, 'IsolateRequiresPort violated')
      assert.ok(explorer.layer >= 0 && explorer.layer <= MAX_QWEN_LAYER)
      assert.ok(explorer.contextIdx >= 0 && explorer.contextIdx < CONTEXT_CHOICES.length)

      // WebGLStage invariants
      const stageEv = pick(rng, [
        { type: 'VIEW_CHANGE', inView: rng() > 0.5, visible: rng() > 0.5 },
        { type: 'PROBE_RESULT', supported: rng() > 0.5 },
        { type: 'LOAD_OK' },
        { type: 'LOAD_FAIL' },
        { type: 'MOUNT_FAIL' },
        { type: 'SET_MOTION_PAUSED', paused: rng() > 0.5 },
        { type: 'CONTEXT_LOST' },
        { type: 'CONTEXT_RESTORED' },
        { type: 'NAVIGATE_START' },
        { type: 'NAVIGATE_ERROR' },
        { type: 'PAGESHOW', persisted: rng() > 0.5 },
        ...(step === 39 ? [{ type: 'DISPOSE' }] : []),
      ])
      const prevStage = stage
      const stageRes = transitionWebGLStage(stage, stageEv)
      stage = stageRes.state
      if (prevStage.phase === 'disposed') {
        assert.equal(stage, prevStage)
        assert.equal(stageRes.effects.length, 0)
      }
      if (stage.mounted) {
        assert.ok(['running', 'paused', 'contextLost'].includes(stage.phase), `mounted in ${stage.phase}`)
      }
      if (stageEv.type === 'NAVIGATE_ERROR' && prevStage.phase !== 'disposed') {
        assert.equal(stage.leaving, false)
      }

      // SearchMachine invariants
      const prevSearch = search
      const sEv = pick(rng, [
        { type: 'OPEN', inputValue: pick(rng, ['', 'at', 'attention']) },
        { type: 'CLOSE' },
        { type: 'INPUT', inputValue: pick(rng, ['', 'a', 'kv cache', 'router']) },
        { type: 'DEBOUNCE_FIRED', inputValue: 'kv cache', seq: Math.max(0, prevSearch.seq - randInt(rng, 0, 2)) },
        { type: 'SUBMIT', inputValue: pick(rng, ['kv cache', '']) },
        { type: 'INDEX_LOADED', attempt: prevSearch.index.kind === 'loading' ? prevSearch.index.attempt : 99 },
        { type: 'INDEX_FAILED', attempt: 99 },
        { type: 'QUERY_SUCCEEDED', seq: Math.max(0, prevSearch.seq - randInt(rng, 0, 1)), count: randInt(rng, 0, 5) },
        { type: 'QUERY_FAILED', seq: Math.max(0, prevSearch.seq - randInt(rng, 0, 1)), indexBroken: rng() > 0.5 },
      ])
      search = transitionSearch(search, sEv).state
      if ('seq' in search.query) {
        assert.ok(search.query.seq <= search.seq, 'QueryIsCurrent violated')
      }
      if (sEv.type === 'INDEX_FAILED' && prevSearch.index.kind === 'loading' && sEv.attempt !== prevSearch.index.attempt) {
        assert.deepEqual(search, prevSearch)
      }
    }
  }

  for (let block = 0; block < 16; block += 1) {
    const kinds = [0, 1, 2, 3].map((offset) => qwenLayerKind(block * 4 + offset))
    assert.deepEqual(kinds, ['linear_recurrent', 'linear_recurrent', 'linear_recurrent', 'attention'])
  }
})

test('search sanitizers, content-utils inline script extraction, and speculation.json rules uphold invariants', () => {
  const rng = makeRng(0x11d02607)
  const origin = 'https://llmdeepdive.com'
  const base = 'https://llmdeepdive.com/lessons/'

  for (let i = 0; i < 120; i += 1) {
    const scheme = pick(rng, ['javascript:', 'data:text/html,', 'vbscript:', '//evil.test/', '\\\\evil.test/', 'https://evil.test/', 'http://llmdeepdive.com/', '\\/evil.test/', '/\\evil.test/'])
    const suffix = `p${randInt(rng, 1, 999)}`
    assert.equal(sanitizeSearchUrl(scheme + suffix, origin, base), null)
  }
  assert.equal(decodePagefindExcerpt('<mark>&amp;lt;script&amp;gt;</mark>'), '&lt;script&gt;')
  assert.equal(isRelevantExcerpt('attention', '<mark>atendido</mark>'), false)
  assert.equal(isRelevantExcerpt('attention', '<mark>attentions</mark>'), true)

  const html = [
    '<script type="application/ld+json">{"@type":"Course"}</script>',
    '<script src="/_astro/app.js"></script>',
    '<script>document.documentElement.dataset.test="1"</script>',
  ].join('\n')
  assert.deepEqual(executableInlineScripts(html), ['document.documentElement.dataset.test="1"'])

  const spec = JSON.parse(readFileSync('public/speculation.json', 'utf8'))
  const prerenderNot = JSON.stringify(spec.prerender)
  for (const excluded of ['/explore', '/explore/*', '/pt-br/explore', '/pt-br/explore/*', '/_astro/*', '/pagefind/*']) {
    assert.ok(prerenderNot.includes(excluded), `speculation.json missing prerender exclusion for ${excluded}`)
  }
})
