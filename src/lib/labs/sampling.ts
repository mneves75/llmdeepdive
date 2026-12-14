import { showLabOutputs } from '../lab-form.ts'
import { SAMPLING_PRESETS, sampleDistribution, type TokenCandidate } from '../sampling-math.ts'
import { mountLab, outDataset, readControls } from '../lab-runtime.ts'

function parseCandidates(raw: string | undefined): TokenCandidate[] {
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((r): r is [string, number] => Array.isArray(r) && typeof r[0] === 'string' && typeof r[1] === 'number' && Number.isFinite(r[1]))
      .map(([token, logit]) => ({ token, logit }))
  } catch {
    return []
  }
}

const BLANK = { leader: '—', survivors: '—', entropy: '—', choices: '—' }

export function mount(form: HTMLFormElement): void {
  if (form.dataset.lab && form.dataset.lab !== 'token-sampling') return
  mountLab(form, (locale) => {
    const tag = locale === 'pt-br' ? 'pt-BR' : 'en-US'
    const pct = new Intl.NumberFormat(tag, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    const two = new Intl.NumberFormat(tag, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    const one = new Intl.NumberFormat(tag, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    const invalid = outDataset(form, 'validation').invalid ?? ''
    const promptEl = form.querySelector<HTMLElement>('[data-out="prompt"]')
    const cutLabel = form.querySelector<HTMLTableElement>('[data-sampling-table]')?.dataset.cut ?? 'cut'
    const select = form.querySelector<HTMLSelectElement>('select[name="preset"]')
    const cell = (row: ParentNode, attr: string, text: string): void => {
      const el = row.querySelector<HTMLElement>(attr)
      if (el) el.textContent = text
    }

    return () => {
      const option = select?.selectedOptions?.[0] ?? select?.options?.[0]
      const preset = SAMPLING_PRESETS.find((item) => item.id === (select?.value ?? option?.value))
      if (promptEl) {
        const prompt = option?.dataset.prompt ?? preset?.prompt[locale]
        if (prompt !== undefined) promptEl.textContent = prompt
      }
      const candidates = option?.dataset.candidates ? parseCandidates(option.dataset.candidates) : (preset?.candidates ?? [])
      const vals = readControls(form, ['temperature', 'topK', 'topP', 'minP'], locale)
      if (!vals || candidates.length === 0) {
        showLabOutputs(form, BLANK, invalid)
        for (const tr of form.querySelectorAll<HTMLTableRowElement>('tr[data-row]')) {
          cell(tr, '[data-col="raw"]', '—')
          cell(tr, '[data-col="final"]', '—')
          tr.querySelector<HTMLElement>('[data-bar="raw"]')?.style.setProperty('--share', '0')
          tr.querySelector<HTMLElement>('[data-bar="final"]')?.style.setProperty('--share', '0')
        }
        return
      }
      const [temperature, topK, topP, minP] = vals as [number, number, number, number]
      const result = sampleDistribution({ candidates, temperature, topK, topP, minP })
      if (!result) return showLabOutputs(form, BLANK, invalid)

      showLabOutputs(form, {
        leader: `${pct.format(result.leaderProb * 100)}%`,
        survivors: `${result.survivorCount} / ${result.tokens.length}`,
        entropy: two.format(result.entropyBits),
        choices: two.format(result.effectiveChoices),
      }, '')

      result.tokens.forEach((row, index) => {
        const tr = form.querySelector<HTMLTableRowElement>(`tr[data-row="${index}"]`)
        if (!tr) return
        cell(tr, '[data-col="token"]', row.token)
        cell(tr, '[data-col="logit"]', one.format(row.logit))
        cell(tr, '[data-col="raw"]', `${pct.format(row.rawProb * 100)}%`)
        cell(tr, '[data-col="final"]', row.kept ? `${pct.format(row.finalProb * 100)}%` : cutLabel)
        tr.querySelector<HTMLElement>('[data-bar="raw"]')?.style.setProperty('--share', row.rawProb.toFixed(4))
        tr.querySelector<HTMLElement>('[data-bar="final"]')?.style.setProperty('--share', row.finalProb.toFixed(4))
      })
    }
  })
}
