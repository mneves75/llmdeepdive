import { costComparison, labFormatters } from '../lab-math.ts'
import { runLab } from '../lab-runtime.ts'

const NAMES = ['inM', 'outM', 'priceIn', 'priceOut', 'gpuHour', 'tps'] as const
const BLANK = { managed: '—', rented: '—', gpus: '—', util: '—', verdict: '' }

export function mount(form: HTMLFormElement): void {
  runLab(form, 'cost-per-token', NAMES, BLANK, (locale, ds) => {
    const { whole, oneDecimal } = labFormatters(locale)
    const validation = ds('validation')
    const verdicts = ds('verdict')
    return ([inM, outM, priceIn, priceOut, gpuHour, tps]) => {
      const comparison = costComparison({ inM, outM, priceIn, priceOut, gpuHour, tps })
      if (!comparison) return { out: BLANK, invalid: validation.overflow ?? '' }
      return {
        out: {
          managed: `USD ${whole.format(comparison.managed)}`,
          rented: `USD ${whole.format(comparison.rented)}`,
          gpus: whole.format(comparison.gpus),
          util: `${oneDecimal.format(comparison.utilisation)}%`,
          verdict: verdicts[comparison.verdict] ?? '',
        },
      }
    }
  })
}
