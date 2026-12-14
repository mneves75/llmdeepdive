/**
 * Core browser-local completion helpers used across all routes.
 *
 * Kept separate from `last-visit.ts` so lesson pages do not download Home/Track
 * continue-link validation or mini-constellation logic.
 */

export type ProgressLocale = 'en' | 'pt-br'

export interface ReadableStorage {
  getItem(key: string): string | null
}

export interface EnumerableStorage extends ReadableStorage {
  readonly length: number
  key(index: number): string | null
}

export const completeKey = (locale: ProgressLocale, lessonId: string): string => `ldd:complete:${locale}:${lessonId}`

export function isComplete(storage: ReadableStorage, locale: ProgressLocale, lessonId: string): boolean {
  try {
    return storage.getItem(completeKey(locale, lessonId)) === 'true'
  } catch {
    return false
  }
}

export function countComplete(storage: ReadableStorage, locale: ProgressLocale, lessonIds: readonly string[]): number {
  return lessonIds.reduce((total, id) => total + (isComplete(storage, locale, id) ? 1 : 0), 0)
}

/** "{n} of {m}" → "3 of 110". Unknown slots stay as written. */
export function fillTemplate(template: string, values: Readonly<Record<string, number | string>>): string {
  return template.replace(/\{([a-z]+)\}/gu, (slot, name: string) => (Object.hasOwn(values, name) ? String(values[name]) : slot))
}

/** Counts every completed lesson in one locale directly from storage keys. */
export function countStoredComplete(storage: EnumerableStorage, locale: ProgressLocale): number {
  const prefix = completeKey(locale, '')
  try {
    let total = 0
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index)
      if (key?.startsWith(prefix) && storage.getItem(key) === 'true') total += 1
    }
    return total
  } catch {
    return 0
  }
}

export interface DoneSpanStub {
  className: string
  dataset: Record<string, string | undefined>
  textContent: string | null
}

export interface DatasetElement {
  dataset: Record<string, string | undefined>
  closest?(selector: string): CountScopeElement | null
}

export interface CountScopeElement extends DatasetElement {
  querySelector?(selector: string): DatasetElement | null
  querySelectorAll?(selector: string): Iterable<DatasetElement>
}

export interface MarkableElement extends DatasetElement {
  querySelector?(selector: string): { remove(): void; textContent: string | null } | null
  appendChild?(node: unknown): void
}

export interface CountElement extends DatasetElement {
  hidden: boolean | string
  textContent: string | null
  style: { setProperty(name: string, value: string): void }
  querySelector(selector: string): { textContent: string | null } | null
}

/** Stamps `data-complete="true"` and an accessible completion label when done. */
export function markCompleted(
  elements: Iterable<MarkableElement>,
  storage: ReadableStorage,
  fallbackLocale?: ProgressLocale,
  createDoneSpan: () => DoneSpanStub = () => document.createElement('span'),
): void {
  for (const element of elements) {
    const raw = element.dataset.lessonKey
    let keyLocale: string | undefined
    let id: string | undefined
    if (raw) {
      ;[keyLocale, id] = raw.split(':')
    } else if (fallbackLocale && (element.dataset.star || element.dataset.k)) {
      keyLocale = fallbackLocale
      id = element.dataset.star ?? element.dataset.k
    }
    if ((keyLocale !== 'en' && keyLocale !== 'pt-br') || !id) continue
    if (isComplete(storage, keyLocale, id)) {
      element.dataset.complete = 'true'
      const label = element.closest?.('[data-done-label]')?.dataset.doneLabel
      if (label && element.appendChild && !element.querySelector?.('[data-done-mark]')) {
        const span = createDoneSpan()
        span.className = 'visually-hidden'
        span.dataset.doneMark = 'true'
        span.textContent = label
        element.appendChild(span)
      }
    } else {
      delete element.dataset.complete
      element.querySelector?.('[data-done-mark]')?.remove()
    }
  }
}

function deriveLessonIds(element: CountElement): string {
  const scope = element.closest?.('.catalog__row, .listing__track, .level, .stage, [data-syllabus]')
  if (!scope) return ''
  const mini = scope.querySelector?.('[data-m]')
  if (mini?.dataset.m) return mini.dataset.m
  const items = scope.querySelectorAll?.('[data-k]') ?? []
  return [...items].map((item) => item.dataset.k).filter(Boolean).join(' ')
}

export function showProgressCounts(elements: Iterable<CountElement>, storage: EnumerableStorage, locale: ProgressLocale): void {
  for (const element of elements) {
    const rawIds = element.dataset.lessonIds ?? deriveLessonIds(element)
    const ids = rawIds.split(' ').filter(Boolean)
    const total = ids.length > 0 ? ids.length : Number(element.dataset.total ?? 0)
    const done = ids.length > 0 ? countComplete(storage, locale, ids) : Math.min(countStoredComplete(storage, locale), total)
    const output = element.querySelector('[data-count]') ?? element
    const tpl = element.dataset.template ?? element.closest?.('[data-progress-tpl]')?.dataset.progressTpl ?? '{n}/{m}'
    output.textContent = fillTemplate(tpl, { n: done, m: total })
    element.style.setProperty('--share', String(total > 0 ? done / total : 0))
    element.hidden = done === 0
  }
}
