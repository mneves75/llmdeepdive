import { markCompleted, showProgressCounts, type ProgressLocale } from './progress-core'

export const pageLocale = (): ProgressLocale => (document.documentElement.lang === 'pt-BR' ? 'pt-br' : 'en')

export function readStorage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function subscribeProgress(apply: (store: Storage) => void): void {
  const run = (): void => {
    const store = readStorage()
    if (store) apply(store)
  }
  run()
  document.addEventListener('ldd:progress', run)
  document.addEventListener('prerenderingchange', run)
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) run()
  })
}

/** Lightweight progress pass for lessons (stars and syllabus counts only). */
export function mountLessonProgress(): void {
  const locale = pageLocale()
  subscribeProgress((store) => {
    markCompleted(document.querySelectorAll<HTMLElement | SVGElement>('[data-lesson-key],[data-k]'), store, locale)
    showProgressCounts(document.querySelectorAll<HTMLElement>('[data-course-progress]'), store, locale)
  })
}
