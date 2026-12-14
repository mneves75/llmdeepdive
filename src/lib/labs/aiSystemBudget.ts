import { aiSystemBudget } from '../engineering-math.ts'
import { labFormatters } from '../lab-math.ts'
import { runLab } from '../lab-runtime.ts'

const NAMES = [
  'retrievalMs', 'guardrailMs', 'ttftMs', 'outputTokens', 'decodeTps',
  'cacheHitPct', 'cacheLookupMs', 'falseHitPct', 'monthlyRequestsK',
  'costPer1kUncachedUsd', 'provisionedMonthlyUsd',
] as const
const BLANK = { uncached: '—', effective: '—', falseHits: '—', monthlyPayg: '—', monthlySaved: '—', verdict: '' }

export function mount(form: HTMLFormElement): void {
  runLab(form, 'ai-system-budget', NAMES, BLANK, (locale, ds) => {
    const { whole, oneDecimal } = labFormatters(locale)
    const usd = (value: number): string => `USD ${whole.format(value)}`
    const verdicts = ds('verdict')
    return ([retrievalMs, guardrailMs, ttftMs, outputTokens, decodeTps, cacheHitPct, cacheLookupMs, falseHitPct, monthlyRequestsK, costPer1kUncachedUsd, provisionedMonthlyUsd]) => {
      const result = aiSystemBudget({
        retrievalMs, guardrailMs, ttftMs, outputTokens, decodeTps,
        cacheHitRate: cacheHitPct / 100, cacheLookupMs, falseHitRate: falseHitPct / 100,
        monthlyRequestsK, costPer1kUncachedUsd, provisionedMonthlyUsd,
      })
      return result ? {
        out: {
          uncached: `${whole.format(result.uncachedLatencyMs)} ms`,
          effective: `${whole.format(result.effectiveLatencyMs)} ms`,
          falseHits: oneDecimal.format(result.falseHitsPer10k),
          monthlyPayg: usd(result.monthlyCachedUsd),
          monthlySaved: usd(result.monthlySavingsUsd),
          verdict: verdicts[result.provisionedVerdict] ?? '',
        },
      } : null
    }
  })
}
