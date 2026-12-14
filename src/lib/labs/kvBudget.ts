import { kvBudget, labFormatters } from '../lab-math.ts'
import { runLab } from '../lab-runtime.ts'

const NAMES = ['usable', 'bytes', 'context', 'reserve'] as const
const BLANK = { weights: '—', pool: '—', perseq: '—', seats: '—', verdict: '' }

export function mount(form: HTMLFormElement): void {
  const facts = {
    params: Number(form.dataset.params),
    kibPerToken: Number(form.dataset.kibPerToken),
    stateMib: Number(form.dataset.stateMib),
  }
  if (!Object.values(facts).every(Number.isFinite)) return
  runLab(form, 'kv-budget', NAMES, BLANK, (locale, ds) => {
    const { whole, oneDecimal } = labFormatters(locale)
    const verdicts = ds('verdict')
    return ([usable, bytes, context, reserve]) => {
      const budget = kvBudget({ ...facts, usable, bytes, context, reserve })
      return {
        out: {
          weights: `${oneDecimal.format(budget.weightsGiB)} GiB`,
          pool: `${oneDecimal.format(budget.poolGiB)} GiB`,
          perseq: `${whole.format(budget.perSeqMiB)} MiB`,
          seats: whole.format(budget.seats),
          verdict: verdicts[budget.verdict] ?? '',
        },
      }
    }
  })
}
