import {
  decodePagefindExcerpt,
  initialSearchState,
  isRelevantExcerpt,
  sanitizeSearchUrl,
  transitionSearch,
  type SearchEffect,
  type SearchEvent,
  type SearchState,
} from './machines/search-machine.ts'

interface PagefindResultData {
  url: unknown
  excerpt: string
  meta?: { title?: string }
}

interface PagefindModule {
  options(opts: { baseUrl: string }): Promise<void>
  search(query: string): Promise<{ results: Array<{ data(): Promise<PagefindResultData> }> }>
}

export interface SearchMountOptions {
  loadModule?: (url: string) => Promise<PagefindModule>
  debounceMs?: number
}

const defaultLoadModule = (url: string): Promise<PagefindModule> =>
  import(/* @vite-ignore */ url) as Promise<PagefindModule>

export function mountSearch(options: SearchMountOptions = {}): void {
  const dialog = document.querySelector<HTMLDialogElement>('[data-search-dialog]')
  const input = document.querySelector<HTMLInputElement>('[data-search-input]')
  const list = document.querySelector<HTMLUListElement>('[data-search-results]')
  const status = document.querySelector<HTMLElement>('[data-search-status]')
  if (!dialog || !input || !list || !status) return

  const opener = document.querySelector<HTMLElement>('[data-search-open]')
  const loadModule = options.loadModule ?? defaultLoadModule
  const debounceMs = options.debounceMs ?? 120

  const emptyText = dialog.dataset.empty ?? ''
  const hintText = dialog.dataset.hint ?? ''
  const searchingText = dialog.dataset.searching ?? ''
  const unavailableText = dialog.dataset.unavailable ?? ''
  const countText = (count: number): string =>
    count === 1
      ? (dialog.dataset.countOne ?? String(count))
      : (dialog.dataset.countOther ?? '{n}').replace('{n}', String(count))

  let state: SearchState = initialSearchState()
  let pagefind: PagefindModule | null = null
  let indexPromise: Promise<PagefindModule | null> | null = null
  let debounceTimer = 0
  let returnFocus: HTMLElement | null = null
  let restoredFocus = false
  let pendingSubmitQuery: string | null = null

  const renderStatus = (): void => {
    // A keystroke clears the list but leaves the last status standing until
    // the debounce settles on what the query now is.
    if (state.query.kind === 'debouncing') return
    if (state.query.kind === 'searching') status.textContent = searchingText
    else if (state.query.kind === 'error') status.textContent = unavailableText
    else if (state.query.kind === 'empty') status.textContent = emptyText
    else if (state.query.kind === 'results') status.textContent = countText(state.query.count)
    else if (state.index.kind === 'unavailable') status.textContent = unavailableText
    else status.textContent = hintText
  }

  const dispatch = (event: SearchEvent): void => {
    const next = transitionSearch(state, event)
    state = next.state
    renderStatus()
    for (const effect of next.effects) runEffect(effect)
  }

  const runEffect = (effect: SearchEffect): void => {
    switch (effect.type) {
      case 'CANCEL_DEBOUNCE':
        window.clearTimeout(debounceTimer)
        debounceTimer = 0
        break

      case 'CLEAR_RESULTS':
        list.replaceChildren()
        break

      case 'FOCUS_FIRST_RESULT':
        pendingSubmitQuery = null
        list.querySelector<HTMLAnchorElement>('a')?.focus()
        break

      case 'SCHEDULE_DEBOUNCE':
        debounceTimer = window.setTimeout(() => {
          debounceTimer = 0
          dispatch({ type: 'DEBOUNCE_FIRED', inputValue: input.value, seq: effect.seq })
        }, debounceMs)
        break

      case 'LOAD_INDEX': {
        const indexUrl = effect.attempt === 1 ? '/pagefind/pagefind.js' : `/pagefind/pagefind.js?retry=${effect.attempt - 1}`
        indexPromise = loadModule(indexUrl)
          .then(async (mod) => {
            await mod.options({ baseUrl: '/' })
            pagefind = mod
            dispatch({ type: 'INDEX_LOADED', attempt: effect.attempt })
            return mod
          })
          .catch((err: unknown) => {
            console.error('[search] index unavailable:', err)
            pagefind = null
            indexPromise = null
            dispatch({ type: 'INDEX_FAILED', attempt: effect.attempt })
            return null
          })
        break
      }

      case 'RUN_QUERY':
        void executeQuery(effect.query, effect.seq)
        break
    }
  }

  const executeQuery = async (query: string, seq: number): Promise<void> => {
    const pf = pagefind ?? (indexPromise ? await indexPromise : null)
    if (seq !== state.seq) return
    if (!pf) {
      dispatch({ type: 'QUERY_FAILED', seq, indexBroken: false })
      return
    }
    let loaded: PagefindResultData[]
    try {
      const search = await pf.search(query)
      if (seq !== state.seq) return
      loaded = await Promise.all(search.results.slice(0, 12).map((r) => r.data()))
    } catch (err: unknown) {
      console.error('[search] query failed:', err)
      // Only the instance that failed is discarded; a newer load may already
      // have replaced it.
      const indexBroken = pagefind === pf
      if (indexBroken) {
        pagefind = null
        indexPromise = null
      }
      dispatch({ type: 'QUERY_FAILED', seq, indexBroken })
      return
    }
    if (seq !== state.seq) return

    const results = loaded.filter((r) => isRelevantExcerpt(query, r.excerpt)).slice(0, 8)
    list.replaceChildren()
    for (const r of results) {
      const href = sanitizeSearchUrl(r.url, location.origin, location.href)
      if (!href) continue
      const li = document.createElement('li')
      const a = document.createElement('a')
      a.href = href
      const title = document.createElement('span')
      title.className = 'search__title'
      title.textContent = r.meta?.title ?? String(r.url)
      const excerpt = document.createElement('span')
      excerpt.className = 'search__excerpt'
      excerpt.textContent = decodePagefindExcerpt(r.excerpt)
      a.append(title, excerpt)
      li.append(a)
      list.append(li)
    }
    const count = list.children.length
    dispatch({ type: 'QUERY_SUCCEEDED', seq, count })
    if (count > 0 && pendingSubmitQuery !== null && (input.value ?? '').trim() === pendingSubmitQuery) {
      pendingSubmitQuery = null
      list.querySelector<HTMLAnchorElement>('a')?.focus()
    }
  }

  const open = (): void => {
    if (!dialog.open) {
      const active = document.activeElement
      returnFocus = active instanceof HTMLElement && active !== document.body ? active : opener
      restoredFocus = false
      dialog.showModal()
    }
    dispatch({ type: 'OPEN', inputValue: input.value ?? '' })
    input.focus()
  }

  const restoreFocus = (): void => {
    if (restoredFocus) return
    restoredFocus = true
    const target = returnFocus?.isConnected ? returnFocus : opener
    returnFocus = null
    target?.focus()
  }

  opener?.addEventListener('click', open)

  document.addEventListener('keydown', (ev: KeyboardEvent) => {
    const typing =
      ev.target instanceof HTMLElement &&
      (ev.target.tagName === 'INPUT' ||
        ev.target.tagName === 'TEXTAREA' ||
        ev.target.isContentEditable)
    if ((ev.key === 'k' && (ev.metaKey || ev.ctrlKey)) || (ev.key === '/' && !typing)) {
      ev.preventDefault()
      open()
    }
  })

  input.addEventListener('input', () => {
    pendingSubmitQuery = null
    dispatch({ type: 'INPUT', inputValue: input.value ?? '' })
  })

  dialog.querySelector('form')?.addEventListener('submit', (ev: Event) => {
    ev.preventDefault()
    // Enter flushes a pending query, then focuses the first result only if the
    // field still holds that query; settled results are focused at once.
    pendingSubmitQuery = (input.value ?? '').trim()
    dispatch({ type: 'SUBMIT', inputValue: input.value ?? '' })
  })

  dialog.querySelector('[data-search-close]')?.addEventListener('click', () => {
    dialog.close()
    restoreFocus()
  })

  dialog.addEventListener('click', (ev: MouseEvent) => {
    const box = dialog.getBoundingClientRect()
    const outside = ev.clientX < box.left || ev.clientX > box.right || ev.clientY < box.top || ev.clientY > box.bottom
    if (outside) dialog.close()
  })

  dialog.addEventListener('close', () => {
    dispatch({ type: 'CLOSE' })
    restoreFocus()
  })

  list.addEventListener('focusin', (ev: Event) => {
    const link = ev.target
    if (!(link instanceof HTMLAnchorElement)) return
    requestAnimationFrame(() => {
      if (document.activeElement !== link) return
      const region = list.getBoundingClientRect()
      const row = link.getBoundingClientRect()
      const title = link.querySelector('.search__title')?.getBoundingClientRect()
      if (row.top < region.top || (title && title.bottom > region.bottom)) {
        list.scrollTop += row.top - region.top
      }
    })
  })

  dialog.addEventListener('keydown', (ev: KeyboardEvent) => {
    if (ev.key === 'Escape') {
      ev.preventDefault()
      dialog.close()
      // The close event is queued; restore focus now so the keypress that
      // closed the dialog is also the one that returns the reader.
      restoreFocus()
      return
    }
    if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return
    const links = [...list.querySelectorAll<HTMLAnchorElement>('a')]
    if (links.length === 0) return
    ev.preventDefault()
    const idx = links.indexOf(document.activeElement as HTMLAnchorElement)
    const next =
      ev.key === 'ArrowDown'
        ? links[idx < 0 ? 0 : (idx + 1) % links.length]
        : links[idx < 0 ? links.length - 1 : (idx - 1 + links.length) % links.length]
    next?.focus()
  })
}

if (typeof document !== 'undefined') mountSearch()
