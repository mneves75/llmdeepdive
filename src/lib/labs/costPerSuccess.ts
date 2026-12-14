import { costPerSuccess, labFormatters, rateWithInterval, usdFormatter } from '../lab-math.ts'
import { runLab } from '../lab-runtime.ts'

const NAMES = ['runs', 'successes', 'modelCost', 'sandboxCost', 'reviewMinutes', 'reviewHourly'] as const
const BLANK = { perRun: '—', total: '—', perSuccess: '—', rate: '—' }

export function mount(form: HTMLFormElement): void {
  runLab(form, 'cost-per-success', NAMES, BLANK, (locale, ds) => {
    const { whole } = labFormatters(locale)
    const usd = usdFormatter(locale, 3)
    const messages = ds('validation')
    const none = ds('perSuccess').none ?? ''
    return ([runs, successes, modelCost, sandboxCost, reviewMinutes, reviewHourly]) => {
      if (successes > runs) return { out: BLANK, invalid: messages.invalidSuccesses ?? '', mark: ['successes'] }
      const result = costPerSuccess({ runs, successes, modelCost, sandboxCost, reviewMinutes, reviewHourly })
      return {
        out: {
          perRun: usd(result.costPerRun),
          total: usd(result.total),
          perSuccess: result.perSuccess === null ? none : usd(result.perSuccess),
          rate: rateWithInterval(whole, result),
        },
      }
    }
  })
}
