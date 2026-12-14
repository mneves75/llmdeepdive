import searchCssUrl from '../styles/search.css?url'
import { ensureStylesheet } from './lazy-css.ts'
import { mountSearch } from './search-client.ts'

let openFn: (() => void) | null = null
let pending: Promise<() => void> | null = null

export function ensureSearch(openNow = false): Promise<() => void> {
  if (!pending) {
    pending = (async () => {
      await ensureStylesheet(searchCssUrl)
      openFn = mountSearch()
      return openFn
    })()
  }
  return pending.then((open) => {
    if (openNow) open()
    return open
  })
}

export { mountSearch }
