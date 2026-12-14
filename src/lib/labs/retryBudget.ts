import { labFormatters, retryBudget, twoDecimals, usdFormatter } from '../lab-math.ts'
import { runLab } from '../lab-runtime.ts'

const NAMES = ['success', 'attempts', 'cost'] as const
const BLANK = { success: '—', escalate: '—', expected: '—', expectedCost: '—', worst: '—' }

export function mount(form: HTMLFormElement): void {
  runLab(form, 'retry-budget', NAMES, BLANK, (locale) => {
    const { oneDecimal } = labFormatters(locale)
    const usd = usdFormatter(locale, 4)
    const decimals = twoDecimals(locale)
    return ([success, attempts, cost]) => {
      const result = retryBudget({ success, attempts, costPerAttempt: cost })
      return {
        out: {
          success: `${oneDecimal.format(result.pSuccess * 100)}%`,
          escalate: `${oneDecimal.format(result.pEscalate * 100)}%`,
          expected: decimals.format(result.expectedAttempts),
          expectedCost: usd(result.expectedCost),
          worst: usd(result.worstCost),
        },
      }
    }
  })
}
