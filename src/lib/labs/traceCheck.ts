import { checkTrace, fillTemplate, TRACE_POLICY } from '../lab-math.ts'
import { mountLab } from '../lab-runtime.ts'

export function mount(form: HTMLFormElement): void {
  if (form.dataset.lab && form.dataset.lab !== 'trace-check') return
  const preset = form.elements.namedItem('preset')
  const trace = form.elements.namedItem('trace')
  const verdict = form.querySelector<HTMLElement>('[data-out="verdict"]')
  const list = form.querySelector<HTMLUListElement>('[data-out-list="violations"]')
  if (!(preset instanceof HTMLSelectElement) || !(trace instanceof HTMLTextAreaElement) || !verdict || !list) return
  const messages = list.dataset

  preset.addEventListener('change', () => {
    trace.value = preset.value.split(' ').join('\n')
  })

  mountLab(form, () => () => {
    const actions = trace.value.split('\n').map((line) => line.trim().slice(0, 64)).filter(Boolean).slice(0, 64)
    const { violations } = checkTrace(actions, TRACE_POLICY)
    verdict.textContent = (violations.length === 0 ? verdict.dataset.pass : verdict.dataset.fail) ?? ''
    list.replaceChildren(
      ...violations.map((violation) => {
        const item = document.createElement('li')
        item.textContent =
          violation.kind === 'missing'
            ? fillTemplate(messages.missing, { action: violation.action })
            : violation.kind === 'order'
              ? violation.voidedAt !== undefined && violation.beforeAt !== undefined
                ? fillTemplate(messages.orderVoided, {
                    at: String(violation.at + 1),
                    before: violation.before,
                    after: violation.after,
                    cause: actions[violation.voidedAt] ?? '',
                    voidedAt: String(violation.voidedAt + 1),
                    beforeAt: String(violation.beforeAt + 1),
                  })
                : fillTemplate(messages.order, {
                    at: String(violation.at + 1),
                    before: violation.before,
                    after: violation.after,
                  })
              : fillTemplate(messages[violation.kind], { at: String(violation.at + 1), action: violation.action })
        return item
      }),
    )
  })
}
