/**
 * Explicit finite state machine and pure helpers for the Search dialog.
 *
 * Replaces ad-hoc mutable booleans (`pagefind`, `loading`, `loads`, `seq`,
 * `lastRendered`, `pending`) with a discriminated-union reducer whose
 * transitions reject stale async responses structurally.
 */

export type IndexState =
  | { readonly kind: 'unloaded'; readonly attempts: number }
  | { readonly kind: 'loading'; readonly attempt: number }
  | { readonly kind: 'ready'; readonly attempts: number }
  | { readonly kind: 'unavailable'; readonly attempts: number }

export type QueryState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'debouncing'; readonly query: string; readonly seq: number }
  | { readonly kind: 'searching'; readonly query: string; readonly seq: number }
  | { readonly kind: 'results'; readonly query: string; readonly seq: number; readonly count: number }
  | { readonly kind: 'empty'; readonly query: string; readonly seq: number }
  | { readonly kind: 'error'; readonly query: string; readonly seq: number }

export interface SearchState {
  readonly open: boolean
  readonly index: IndexState
  readonly query: QueryState
  readonly seq: number
}

export type SearchEvent =
  | { readonly type: 'OPEN'; readonly inputValue: string }
  | { readonly type: 'CLOSE' }
  | { readonly type: 'INPUT'; readonly inputValue: string }
  | { readonly type: 'DEBOUNCE_FIRED'; readonly inputValue: string; readonly seq: number }
  | { readonly type: 'SUBMIT'; readonly inputValue: string }
  | { readonly type: 'INDEX_LOADED'; readonly attempt: number }
  | { readonly type: 'INDEX_FAILED'; readonly attempt: number }
  | { readonly type: 'QUERY_SUCCEEDED'; readonly seq: number; readonly count: number }
  | { readonly type: 'QUERY_FAILED'; readonly seq: number; readonly indexBroken: boolean }

export type SearchEffect =
  | { readonly type: 'LOAD_INDEX'; readonly attempt: number }
  | { readonly type: 'SCHEDULE_DEBOUNCE'; readonly query: string; readonly seq: number }
  | { readonly type: 'CANCEL_DEBOUNCE' }
  | { readonly type: 'RUN_QUERY'; readonly query: string; readonly seq: number }
  | { readonly type: 'FOCUS_FIRST_RESULT' }
  | { readonly type: 'CLEAR_RESULTS' }

export interface SearchTransition {
  readonly state: SearchState
  readonly effects: readonly SearchEffect[]
}

export function initialSearchState(): SearchState {
  return {
    open: false,
    index: { kind: 'unloaded', attempts: 0 },
    query: { kind: 'idle' },
    seq: 0,
  }
}

function startLoadIfNeeded(index: IndexState): { index: IndexState; loadEffect?: SearchEffect } {
  if (index.kind === 'ready' || index.kind === 'loading') return { index }
  const attempt = index.attempts + 1
  return {
    index: { kind: 'loading', attempt },
    loadEffect: { type: 'LOAD_INDEX', attempt },
  }
}

export function transitionSearch(state: SearchState, event: SearchEvent): SearchTransition {
  switch (event.type) {
    case 'OPEN': {
      const trimmed = event.inputValue.trim()
      const effects: SearchEffect[] = []
      const { index, loadEffect } = startLoadIfNeeded(state.index)
      if (loadEffect) effects.push(loadEffect)

      if (state.index.kind !== 'ready' && trimmed.length >= 2) {
        const seq = state.seq + 1
        effects.push({ type: 'CLEAR_RESULTS' }, { type: 'RUN_QUERY', query: event.inputValue, seq })
        return {
          state: { open: true, index, query: { kind: 'searching', query: trimmed, seq }, seq },
          effects,
        }
      }
      return { state: { ...state, open: true, index }, effects }
    }

    // A pending keystroke still settles after close, so reopening shows it.
    case 'CLOSE':
      return { state: { ...state, open: false }, effects: [] }

    case 'INPUT': {
      const seq = state.seq + 1
      const trimmed = event.inputValue.trim()
      return {
        state: {
          ...state,
          seq,
          query: { kind: 'debouncing', query: trimmed, seq },
        },
        effects: [
          { type: 'CANCEL_DEBOUNCE' },
          { type: 'CLEAR_RESULTS' },
          { type: 'SCHEDULE_DEBOUNCE', query: event.inputValue, seq },
        ],
      }
    }

    case 'DEBOUNCE_FIRED': {
      if (event.seq !== state.seq) return { state, effects: [] }
      const trimmed = event.inputValue.trim()
      if (trimmed.length < 2) {
        return {
          state: { ...state, query: { kind: 'idle' } },
          effects: [{ type: 'CLEAR_RESULTS' }],
        }
      }
      const effects: SearchEffect[] = [{ type: 'CLEAR_RESULTS' }]
      const { index, loadEffect } = startLoadIfNeeded(state.index)
      if (loadEffect) effects.push(loadEffect)
      effects.push({ type: 'RUN_QUERY', query: event.inputValue, seq: event.seq })
      return {
        state: { ...state, index, query: { kind: 'searching', query: trimmed, seq: event.seq } },
        effects,
      }
    }

    case 'SUBMIT': {
      const trimmed = event.inputValue.trim()
      // Already rendered and settled for this exact query: focus the first result directly.
      if (
        (state.query.kind === 'results' || state.query.kind === 'empty') &&
        state.query.query === trimmed
      ) {
        return {
          state,
          effects: state.query.kind === 'results' ? [{ type: 'CANCEL_DEBOUNCE' }, { type: 'FOCUS_FIRST_RESULT' }] : [{ type: 'CANCEL_DEBOUNCE' }],
        }
      }
      const seq = state.seq + 1
      if (trimmed.length < 2) {
        return {
          state: { ...state, seq, query: { kind: 'idle' } },
          effects: [{ type: 'CANCEL_DEBOUNCE' }, { type: 'CLEAR_RESULTS' }],
        }
      }
      const effects: SearchEffect[] = [{ type: 'CANCEL_DEBOUNCE' }, { type: 'CLEAR_RESULTS' }]
      const { index, loadEffect } = startLoadIfNeeded(state.index)
      if (loadEffect) effects.push(loadEffect)
      effects.push({ type: 'RUN_QUERY', query: event.inputValue, seq })
      return {
        state: { ...state, seq, index, query: { kind: 'searching', query: trimmed, seq } },
        effects,
      }
    }

    case 'INDEX_LOADED': {
      if (state.index.kind !== 'loading' || state.index.attempt !== event.attempt) {
        return { state, effects: [] }
      }
      return {
        state: { ...state, index: { kind: 'ready', attempts: event.attempt } },
        effects: [],
      }
    }

    case 'INDEX_FAILED': {
      if (state.index.kind !== 'loading' || state.index.attempt !== event.attempt) {
        return { state, effects: [] }
      }
      const query: QueryState =
        state.query.kind === 'searching'
          ? { kind: 'error', query: state.query.query, seq: state.query.seq }
          : state.query
      return {
        state: { ...state, index: { kind: 'unavailable', attempts: event.attempt }, query },
        effects: [],
      }
    }

    case 'QUERY_SUCCEEDED': {
      if (event.seq !== state.seq || state.query.kind !== 'searching') {
        return { state, effects: [] }
      }
      const query: QueryState =
        event.count > 0
          ? { kind: 'results', query: state.query.query, seq: event.seq, count: event.count }
          : { kind: 'empty', query: state.query.query, seq: event.seq }
      return { state: { ...state, query }, effects: [] }
    }

    case 'QUERY_FAILED': {
      const attempts = state.index.kind === 'loading' ? state.index.attempt : state.index.attempts
      const index: IndexState = event.indexBroken
        ? { kind: 'unavailable', attempts }
        : state.index
      if (event.seq !== state.seq) return { state: { ...state, index }, effects: [] }
      const query: QueryState =
        state.query.kind === 'searching'
          ? { kind: 'error', query: state.query.query, seq: event.seq }
          : state.query
      return { state: { ...state, index, query }, effects: [] }
    }
  }
}

/** Accent-folded lowercase alphanumeric token. */
export function foldSearchTerm(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '')
}

/**
 * Keep a Pagefind result only when at least one highlighted word begins with
 * the first 3 folded characters of a query term, rejecting short-prefix noise
 * (e.g. "zzqvx" matching a 1-letter formula symbol "z").
 */
export function isRelevantExcerpt(query: string, excerptHtml: string): boolean {
  const stems = query.split(/\s+/u).map(foldSearchTerm).filter(Boolean).map((term) => term.slice(0, 3))
  if (stems.length === 0) return true
  for (const [, word] of excerptHtml.matchAll(/<mark>(.*?)<\/mark>/gu)) {
    const folded = foldSearchTerm(word ?? '')
    if (folded !== '' && stems.some((stem) => folded.startsWith(stem))) return true
  }
  return false
}

/**
 * Strip HTML tags from a Pagefind excerpt and decode the entities it emits.
 * `&amp;` is decoded LAST so `&amp;lt;` stays `&lt;` (never double-unescaped).
 */
export function decodePagefindExcerpt(excerptHtml: string): string {
  return excerptHtml
    .replace(/<[^>]*>/gu, '')
    .replace(/&lt;/gu, '<')
    .replace(/&gt;/gu, '>')
    .replace(/&quot;/gu, '"')
    .replace(/&#39;/gu, "'")
    .replace(/&amp;/gu, '&')
}

/**
 * Validate a Pagefind result URL before assigning `a.href`: reject empty values,
 * protocol-relative paths (`//`, `\\`, `\/`, `/\`), cross-origin URLs, and
 * malformed strings.
 */
export function sanitizeSearchUrl(raw: unknown, origin: string, baseHref: string): string | null {
  const text = typeof raw === 'string' ? raw.trim() : ''
  if (!text || /^[/\\]{2}/u.test(text)) return null
  let resolved: URL
  try {
    resolved = new URL(text, baseHref)
  } catch {
    return null
  }
  if ((resolved.protocol !== 'http:' && resolved.protocol !== 'https:') || resolved.origin !== origin || resolved.pathname.startsWith('//')) return null
  return resolved.href
}
