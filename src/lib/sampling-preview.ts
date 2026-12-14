export function mountSamplingPreview(): void {
  const preview = document.querySelector('[data-sampling-preview]')
  const control = preview?.querySelector<HTMLElement>('[data-preview-control]')
  const input = control?.querySelector('input')
  const output = control?.querySelector('output')
  const rows = [...(preview?.querySelectorAll<HTMLElement>('[data-preview-row]') ?? [])].map((row) => ({
    style: row.style,
    token: row.querySelector('dt')?.textContent ?? '',
    value: row.querySelector('[data-preview-probability]'),
  }))
  if (!control || !input || !output) return

  const logits = (control.dataset.logits ?? '').split(',').map(Number).filter(Number.isFinite)
  if (logits.length === 0) return

  const locale = document.documentElement.lang
  const number = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 })

  const update = (): void => {
    const t = input.valueAsNumber
    if (!Number.isFinite(t) || t <= 0) return
    const scaled = logits.map((l) => l / t)
    const maxZ = Math.max(...scaled)
    const exps = scaled.map((z) => Math.exp(z - maxZ))
    const sum = exps.reduce((acc, v) => acc + v, 0)
    if (!(sum > 0)) return
    const probs = exps.map((e) => e / sum)
    output.value = number.format(t)
    const leadIdx = probs.reduce((best, p, i) => (p > (probs[best] ?? -1) ? i : best), 0)
    const leadToken = rows[leadIdx]?.token
    const leadProb = probs[leadIdx]
    input.setAttribute(
      'aria-valuetext',
      leadToken && leadProb !== undefined ? `${output.value} · ${leadToken}: ${percent.format(leadProb)}` : output.value,
    )
    probs.forEach((p, i) => {
      const row = rows[i]
      row?.style.setProperty('--probability', String(p))
      if (row?.value) row.value.textContent = percent.format(p)
    })
  }

  input.addEventListener('input', update)
  update()
  control.dataset.ready = ''
}
