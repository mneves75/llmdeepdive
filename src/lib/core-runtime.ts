import { mountThemeToggle } from './theme-client'

/** Shared theme toggle and lazy Search opener across Base and Lesson shells. */
export function mountCoreRuntime(): void {
  mountThemeToggle()

  const opener = document.querySelector<HTMLElement>('[data-search-open]')
  if (!opener) return

  let searchMounted = false
  let pendingOpen = false
  let inFlight: Promise<void> | null = null
  const loadSearch = (openNow: boolean): void => {
    if (searchMounted) return
    if (openNow) pendingOpen = true
    if (inFlight) return
    inFlight = import('./search-entry')
      .then(async (m) => {
        const open = await m.ensureSearch(false)
        searchMounted = true
        if (pendingOpen) {
          pendingOpen = false
          open()
        }
      })
      .catch(() => {
        pendingOpen = false
      })
      .finally(() => {
        inFlight = null
      })
  }
  const warm = (): void => loadSearch(false)
  opener.addEventListener('pointerenter', warm, { once: true })
  opener.addEventListener('focusin', warm, { once: true })
  opener.addEventListener('click', (ev) => {
    if (searchMounted) return
    ev.preventDefault()
    loadSearch(true)
  })
  document.addEventListener('keydown', (ev: KeyboardEvent) => {
    if (searchMounted) return
    const typing =
      ev.target instanceof HTMLElement &&
      (ev.target.tagName === 'INPUT' || ev.target.tagName === 'TEXTAREA' || ev.target.isContentEditable)
    if ((ev.key === 'k' && (ev.metaKey || ev.ctrlKey)) || (ev.key === '/' && !typing)) {
      ev.preventDefault()
      loadSearch(true)
    }
  })
}
