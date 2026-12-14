import { fillTemplate, kvWhatIf, labFormatters, upToOneDecimal, upToThreeDecimals } from '../lab-math.ts'
import { runLab } from '../lab-runtime.ts'

const NAMES = ['kvHeads', 'cachedLayers', 'bytes', 'context'] as const
const BLANK = { perLayer: '—', perToken: '—', perSequence: '—', against: '—', state: '—', verdict: '', p1: '', p2: '', p3: '' }

export function mount(form: HTMLFormElement): void {
  const facts = form.dataset
  const shipped = {
    kvHeads: Number(facts.kvHeads),
    headDim: Number(facts.headDim),
    cachedLayers: Number(facts.cachedLayers),
    totalLayers: Number(facts.totalLayers),
    bytes: Number(facts.bytes),
    context: Number(facts.context),
    stateMibPerRecurrentLayer: Number(facts.stateMib),
  }
  const queryHeads = Number(facts.queryHeads)
  if (![...Object.values(shipped), queryHeads].every(Number.isFinite)) return

  runLab(form, 'kv-whatif', NAMES, BLANK, (locale, ds) => {
    const { whole } = labFormatters(locale)
    const kib = upToOneDecimal(locale)
    const gib = upToThreeDecimals(locale)
    const verdicts = ds('verdict')
    const against = ds('against')
    const problems = ['p1', 'p2', 'p3'].map((name) => ({ name, copy: ds(name) }))
    return ([kvHeads, cachedLayers, bytes, context]) => {
      const lab = kvWhatIf(shipped, { ...shipped, kvHeads, cachedLayers, bytes, context }, queryHeads)
      const perSequence = gib.format(lab.result.gibPerSequence)
      const statuses = Object.fromEntries(problems.map(({ name, copy }, i) => [name, fillTemplate(copy[lab.problems[i] ?? 'notYet'], { gib: perSequence })]))
      return {
        out: {
          perLayer: `${kib.format(lab.result.kibPerLayer)} KiB`,
          perToken: `${kib.format(lab.result.kibPerToken)} KiB`,
          perSequence: `${perSequence} GiB`,
          against: fillTemplate(against[lab.against.direction], { n: kib.format(lab.against.factor) }),
          state: `${whole.format(lab.result.stateMib)} MiB`,
          verdict: lab.changes.map((change) => verdicts[change] ?? '').join(' '),
          ...statuses,
        },
      }
    }
  })
}
