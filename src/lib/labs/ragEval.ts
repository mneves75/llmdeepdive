import { retrievalMetrics } from '../engineering-math.ts'
import { runLab } from '../lab-runtime.ts'

const NAMES = ['k', 'totalRelevant'] as const
const BLANK = { recall: '—', precision: '—', rr: '—', ndcg: '—' }

export function mount(form: HTMLFormElement): void {
  runLab(form, 'rag-eval', NAMES, BLANK, (locale, ds) => {
    const tag = locale === 'pt-br' ? 'pt-BR' : 'en-US'
    const pct = new Intl.NumberFormat(tag, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    const three = new Intl.NumberFormat(tag, { minimumFractionDigits: 3, maximumFractionDigits: 3 })
    const messages = ds('validation')
    return ([k, totalRelevant]) => {
      const hits = [...form.querySelectorAll<HTMLInputElement>('input[type="checkbox"][name^="rank-"]')].map((box) => box.checked)
      if (totalRelevant < hits.filter(Boolean).length) {
        return { out: BLANK, invalid: messages.invalidHits ?? '', mark: ['totalRelevant'] }
      }
      const result = retrievalMetrics({ hits, totalRelevant, k })
      return result ? {
        out: {
          recall: `${pct.format(result.recallAtK * 100)}%`,
          precision: `${pct.format(result.precisionAtK * 100)}%`,
          rr: three.format(result.rr),
          ndcg: three.format(result.ndcgAtK),
        },
      } : null
    }
  })
}
