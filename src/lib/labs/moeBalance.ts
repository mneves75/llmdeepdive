import { showLabOutputs } from '../lab-form.ts'
import { moeBalance } from '../moe-math.ts'
import { mountLab, outDataset, readControls } from '../lab-runtime.ts'

export function mount(form: HTMLFormElement): void {
  if (form.dataset.lab && form.dataset.lab !== 'moe-balance') return
  mountLab(form, (locale) => {
    const invalid = outDataset(form, 'validation').invalid ?? ''
    const statusDs = outDataset(form, 'status')
    const twoDecimals = new Intl.NumberFormat(locale === 'pt-br' ? 'pt-BR' : 'en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
    const setBar = (name: string, share: number): void =>
      form.querySelector<HTMLElement>(`[data-out="${name}"]`)?.style.setProperty('--share', share.toFixed(4))

    return () => {
      const vals = readControls(form, ['skew', 'rate', 'steps'], locale)
      const experts = form.querySelectorAll<HTMLElement>('[data-out^="before-"]').length
      if (!vals) {
        const blank: Record<string, string> = { 'max-before': '—', 'max-after': '—', best: '—', status: '' }
        for (let expert = 0; expert < experts; expert += 1) {
          blank[`before-${expert}`] = '—'
          blank[`after-${expert}`] = '—'
          setBar(`bar-before-${expert}`, 0)
          setBar(`bar-after-${expert}`, 0)
        }
        showLabOutputs(form, blank, invalid)
        return
      }
      const [skew, rate, steps] = vals as [number, number, number]
      const tokens = 64
      const run = moeBalance({ experts, tokens, skew, rate, steps })
      const values: Record<string, string> = {
        'max-before': twoDecimals.format(run.maxVioBefore),
        'max-after': twoDecimals.format(run.maxVioAfter),
        best: twoDecimals.format(run.best.maxVio),
        status: statusDs[run.best.maxVio < 0.1 ? 'converged' : 'oscillating'] ?? '',
      }
      for (let expert = 0; expert < experts; expert += 1) {
        const before = run.before[expert] ?? 0
        const after = run.after[expert] ?? 0
        values[`before-${expert}`] = String(before)
        values[`after-${expert}`] = String(after)
        setBar(`bar-before-${expert}`, before / tokens)
        setBar(`bar-after-${expert}`, after / tokens)
      }
      showLabOutputs(form, values, '')
    }
  })
}
