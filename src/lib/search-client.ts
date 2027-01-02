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

const SVG_NS = 'http://www.w3.org/2000/svg'

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | boolean> = {},
  ...children: Array<Node | string>
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) {
    if (v === false) continue
    const val = v === true ? '' : v
    if (k === 'class') node.className = val
    else if (k === 'href' && tag === 'a') (node as HTMLAnchorElement).href = val
    else if (typeof node.setAttribute === 'function') node.setAttribute(k, val)
  }
  if (children.length === 1 && typeof children[0] === 'string') node.textContent = children[0]
  else node.append(...children)
  return node
}

function makeIcon(paths: Array<{ tag: 'circle' | 'path'; attrs: Record<string, string> }>, size: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg')
  const base: Record<string, string> = {
    class: 'icon', width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
    'stroke-width': '1.75', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false',
  }
  for (const [k, v] of Object.entries(base)) svg.setAttribute(k, v)
  for (const spec of paths) {
    const node = document.createElementNS(SVG_NS, spec.tag)
    for (const [k, v] of Object.entries(spec.attrs)) node.setAttribute(k, v)
    svg.append(node)
  }
  return svg
}

interface SearchCopy {
  empty: string
  searching: string
  unavailable: string
  hint: string
  countOne: string
  countOther: string
  ui: readonly [string, string, string, string, string, string]
}

const SEARCH_COPY: Record<'en' | 'pt-br', SearchCopy> = {
  en: {
    empty: 'No results.',
    searching: 'Searching…',
    unavailable: 'Search is unavailable. Try again.',
    hint: 'Enter at least two characters.',
    countOne: '1 result',
    countOther: '{n} results',
    ui: ['Search lessons', 'Search lessons, concepts…', 'Close (Esc)', 'Results', 'Navigate', 'Select'],
  },
  'pt-br': {
    empty: 'Nada encontrado.',
    searching: 'Buscando…',
    unavailable: 'A busca está indisponível. Tente novamente.',
    hint: 'Digite pelo menos dois caracteres.',
    countOne: '1 resultado',
    countOther: '{n} resultados',
    ui: ['Buscar nas aulas', 'Buscar aulas, conceitos…', 'Fechar (Esc)', 'Resultados', 'Percorrer', 'Selecionar'],
  },
}

function ensureSearchDom(dialog: HTMLDialogElement, copy: SearchCopy): void {
  if (document.querySelector('[data-search-input]')) return
  const [label, placeholder, closeLabel, resultsLabel, navLabel, selectLabel] = copy.ui
  const header = el('header', { class: 'search__header' },
    el('p', { id: 'search-title', class: 'search__heading' }, label),
    el('button', { type: 'button', class: 'search__close', 'data-search-close': '', 'aria-label': closeLabel },
      makeIcon([{ tag: 'path', attrs: { d: 'M6 6l12 12M18 6 6 18' } }], '1.15rem')))
  const searchInput = el('input', {
    type: 'search', class: 'search__input', 'data-search-input': '',
    placeholder, 'aria-label': label, autocomplete: 'off', spellcheck: 'false',
  })
  const form = el('form', { method: 'dialog', class: 'search__field' },
    makeIcon([{ tag: 'circle', attrs: { cx: '10.5', cy: '10.5', r: '6' } }, { tag: 'path', attrs: { d: 'm15 15 5 5' } }], '1.4rem'),
    searchInput)
  const status = el('p', { class: 'search__status', 'data-search-status': '', role: 'status', 'aria-live': 'polite' }, dialog.dataset.hint ?? copy.hint)
  const list = el('ul', { class: 'search__results', 'data-search-results': '', 'aria-label': resultsLabel })
  const makeKeys = (keys: string[], text: string) => el('span', {}, ...keys.flatMap((k) => [el('kbd', {}, k), ' ']), text)
  const footer = el('footer', { class: 'search__keys', 'aria-hidden': 'true' }, makeKeys(['↑', '↓'], navLabel), makeKeys(['Enter'], selectLabel))
  dialog.append(header, form, status, list, footer)
}

export function mountSearch(options: SearchMountOptions = {}): () => void {
  const dialog = document.querySelector<HTMLDialogElement>('[data-search-dialog]')
  if (!dialog) return () => {}
  const copy = (typeof document !== 'undefined' && document.documentElement?.lang === 'pt-BR') ? SEARCH_COPY['pt-br'] : SEARCH_COPY.en
  ensureSearchDom(dialog, copy)
  const input = document.querySelector<HTMLInputElement>('[data-search-input]')
  const list = document.querySelector<HTMLUListElement>('[data-search-results]')
  const status = document.querySelector<HTMLElement>('[data-search-status]')
  if (!input || !list || !status) return () => {}

  const opener = document.querySelector<HTMLElement>('[data-search-open]')
  const loadModule = options.loadModule ?? defaultLoadModule
  const debounceMs = options.debounceMs ?? 120

  const emptyText = dialog.dataset.empty ?? copy.empty
  const hintText = dialog.dataset.hint ?? copy.hint
  const searchingText = dialog.dataset.searching ?? copy.searching
  const unavailableText = dialog.dataset.unavailable ?? copy.unavailable
  const countText = (count: number): string =>
    count === 1
      ? (dialog.dataset.countOne ?? copy.countOne)
      : (dialog.dataset.countOther ?? copy.countOther).replace('{n}', String(count))

  let state: SearchState = initialSearchState()
  let pagefind: PagefindModule | null = null
  let indexPromise: Promise<PagefindModule | null> | null = null
  let debounceTimer: ReturnType<typeof setTimeout> | undefined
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
        clearTimeout(debounceTimer)
        debounceTimer = undefined
        break

      case 'CLEAR_RESULTS':
        list.replaceChildren()
        break

      case 'FOCUS_FIRST_RESULT':
        pendingSubmitQuery = null
        list.querySelector<HTMLAnchorElement>('a')?.focus()
        break

      case 'SCHEDULE_DEBOUNCE':
        debounceTimer = setTimeout(() => {
          debounceTimer = undefined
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
    const items: HTMLLIElement[] = []
    for (const r of results) {
      const href = sanitizeSearchUrl(r.url, location.origin, location.href)
      if (!href) continue
      items.push(el('li', {}, el('a', { href },
        el('span', { class: 'search__title' }, r.meta?.title ?? String(r.url)),
        el('span', { class: 'search__excerpt' }, decodePagefindExcerpt(r.excerpt)))))
    }
    list.replaceChildren(...items)
    const count = items.length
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

  if (typeof HTMLDialogElement === 'undefined' || !('closedBy' in HTMLDialogElement.prototype)) {
    dialog.addEventListener('click', (ev: MouseEvent) => {
      const box = dialog.getBoundingClientRect()
      const outside = ev.clientX < box.left || ev.clientX > box.right || ev.clientY < box.top || ev.clientY > box.bottom
      if (outside) dialog.close()
    })
  }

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

  return open
}
