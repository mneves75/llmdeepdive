import { markLabControl, readLabControl, showLabOutputs, type NumberLocale } from './lab-form.ts'

const activeMounts = new WeakSet<HTMLFormElement>()

export function mountLab(form: HTMLFormElement, setup: (locale: NumberLocale) => () => void): void {
  if (activeMounts.has(form)) return
  activeMounts.add(form)
  const locale: NumberLocale = form.closest('[lang="pt-BR"]') !== null ? 'pt-br' : 'en'
  const update = setup(locale)
  form.addEventListener('input', update)
  form.addEventListener('change', update)
  update()
}

export function readControls(form: HTMLFormElement, names: readonly string[], locale: NumberLocale): number[] | null {
  const values = names.map((name) => readLabControl(form, name, locale))
  return values.every((value): value is number => value != null) ? values : null
}

export function outDataset(form: HTMLFormElement, outName: string): DOMStringMap {
  return form.querySelector<HTMLElement>(`[data-out="${outName}"]`)?.dataset ?? {}
}

export function runLab<const N extends readonly string[]>(
  form: HTMLFormElement,
  id: string,
  names: N,
  blank: Record<string, string>,
  compute: (
    locale: NumberLocale,
    ds: (name: string) => DOMStringMap,
  ) => (values: { [K in keyof N]: number }) => { out: Record<string, string>; invalid?: string; mark?: N[number][] } | null,
): void {
  if (form.dataset.lab && form.dataset.lab !== id) return
  mountLab(form, (locale) => {
    const ds = (name: string): DOMStringMap => outDataset(form, name)
    const invalid = ds('validation').invalid ?? ''
    const evaluate = compute(locale, ds)
    return () => {
      const values = readControls(form, names, locale)
      if (!values) {
        showLabOutputs(form, blank, invalid)
        return
      }
      const res = evaluate(values as unknown as { [K in keyof N]: number })
      if (!res || res.invalid !== undefined) {
        for (const name of res?.mark ?? []) markLabControl(form, String(name))
        showLabOutputs(form, blank, res?.invalid ?? invalid)
        return
      }
      showLabOutputs(form, res.out, '')
    }
  })
}
