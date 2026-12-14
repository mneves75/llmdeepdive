import { contextBudget, labFormatters } from '../lab-math.ts'
import { runLab } from '../lab-runtime.ts'

const NAMES = ['window', 'reserveOutput', 'instructions', 'tools', 'chunks', 'chunkTokens', 'history'] as const
const BLANK = { limit: '—', used: '—', over: '—', history: '—', verdict: '' }

export function mount(form: HTMLFormElement): void {
  runLab(form, 'context-budget', NAMES, BLANK, (locale, ds) => {
    const { whole } = labFormatters(locale)
    const messages = ds('validation')
    const verdicts = ds('verdict')
    return ([windowSize, reserveOutput, instructions, tools, chunks, chunkTokens, history]) => {
      if (windowSize <= reserveOutput) {
        return { out: BLANK, invalid: messages.invalidReserve ?? '', mark: ['reserveOutput', 'window'] }
      }
      const result = contextBudget({ window: windowSize, reserveOutput, instructions, tools, chunks, chunkTokens, history })
      const verdict = result.verdict === 'fixedOver' ? verdicts.fixedOver : result.verdict === 'over' ? verdicts.over : verdicts.fits
      return {
        out: {
          limit: whole.format(result.inputLimit),
          used: whole.format(result.used),
          over: whole.format(result.over),
          history: whole.format(result.historyLimit),
          verdict: verdict ?? '',
        },
      }
    }
  })
}
