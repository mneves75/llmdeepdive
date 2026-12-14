import { markCompleted, showProgressCounts, type ProgressLocale } from './progress-core'
import { lastVisitKey, markMiniConstellations, parseLastVisit } from './last-visit'
import { pageLocale, subscribeProgress } from './progress-client'

function showContinue(store: Storage, locale: ProgressLocale): void {
  let raw: string | null = null
  try {
    raw = store.getItem(lastVisitKey(locale))
  } catch {
    raw = null
  }
  const visit = parseLastVisit(raw, locale)
  for (const slot of document.querySelectorAll<HTMLElement>('[data-continue]')) {
    if (!visit || visit.path === window.location.pathname) {
      slot.hidden = true
      continue
    }
    const link = slot.querySelector<HTMLAnchorElement>('[data-continue-link]')
    if (!link) continue
    link.href = visit.path
    const title = slot.querySelector<HTMLElement>('[data-continue-title]')
    const position = slot.querySelector<HTMLElement>('[data-continue-position]')
    if (title) title.textContent = visit.title
    if (position) position.textContent = visit.position
    slot.hidden = false
  }
}

/** Full progress pass for Home, Tracks, Roadmap, and Explore routes. */
export function mountProgress(): void {
  const locale = pageLocale()
  subscribeProgress((store) => {
    markCompleted(document.querySelectorAll<HTMLElement | SVGElement>('[data-lesson-key],[data-star],[data-k]'), store, locale)
    markMiniConstellations(document.querySelectorAll<HTMLElement>('[data-m]'), store, locale)
    showProgressCounts(document.querySelectorAll<HTMLElement>('[data-course-progress]'), store, locale)
    showContinue(store, locale)
  })
}
