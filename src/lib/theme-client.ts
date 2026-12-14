import {
  colorSchemeMeta,
  initialThemeState,
  normalizeThemeChoice,
  transitionTheme,
  type ThemeChoice,
  type ThemeEvent,
  type ThemeState,
} from './machines/theme-machine.ts'

const STORAGE_KEY = 'ldd-theme'

export interface ThemeDomEnv {
  document?: Document
  localStorage?: Storage
  window?: Window
}

export function mountThemeToggle(env: ThemeDomEnv = {}): () => void {
  const doc = env.document ?? document
  const storage = env.localStorage ?? localStorage
  const win = env.window ?? window

  const root = doc.documentElement
  const groups = [...doc.querySelectorAll<HTMLElement>('[data-theme-toggle]')]

  const readStored = (): string | null => {
    try {
      return storage.getItem(STORAGE_KEY)
    } catch {
      return null
    }
  }

  const persistChoice = (choice: ThemeChoice): boolean => {
    try {
      if (choice === 'auto') storage.removeItem(STORAGE_KEY)
      else storage.setItem(STORAGE_KEY, choice)
      return true
    } catch {
      return false
    }
  }

  let state: ThemeState = initialThemeState(
    Boolean(win.matchMedia?.('(prefers-color-scheme: dark)').matches),
  )

  const dispatch = (event: ThemeEvent): void => {
    state = transitionTheme(state, event)
  }

  const reflect = (): void => {
    if (state.mode === 'auto') delete root.dataset.theme
    else root.dataset.theme = state.mode

    const meta = doc.querySelector?.<HTMLMetaElement>('meta[name="color-scheme"]')
    if (meta) meta.setAttribute('content', colorSchemeMeta(state.mode))

    for (const group of groups) {
      group.dataset.saveError = String(state.saveFailed)
      for (const input of group.querySelectorAll<HTMLInputElement>('input[name="ldd-theme"]')) {
        input.checked = input.value === state.mode
      }
      const status = group.querySelector<HTMLElement>('[data-theme-status]')
      const message = state.saveFailed ? (status?.dataset.message ?? '') : ''
      if (status) status.textContent = message
      if (message) group.title = message
      else group.removeAttribute('title')
    }
  }

  dispatch({
    type: 'INIT',
    stored: readStored(),
    systemDark: Boolean(win.matchMedia?.('(prefers-color-scheme: dark)').matches),
  })
  reflect()

  const cleanups: Array<() => void> = []

  for (const group of groups) {
    for (const input of group.querySelectorAll<HTMLInputElement>('input[name="ldd-theme"]')) {
      const onChange = (): void => {
        if (!input.checked) return
        const mode = normalizeThemeChoice(input.value)
        const commit = (): void => {
          dispatch({ type: 'SET_MODE', mode })
          dispatch({ type: 'STORAGE_RESULT', ok: persistChoice(mode) })
          reflect()
        }
        if (
          'startViewTransition' in doc &&
          typeof doc.startViewTransition === 'function' &&
          !win.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        ) {
          doc.startViewTransition(commit)
        } else {
          commit()
        }
      }
      input.addEventListener('change', onChange)
      cleanups.push(() => input.removeEventListener('change', onChange))
    }
  }

  const onStorage = (event: StorageEvent): void => {
    if (event.key !== STORAGE_KEY && event.key !== null) return
    dispatch({
      type: 'INIT',
      stored: event.newValue,
      systemDark: Boolean(win.matchMedia?.('(prefers-color-scheme: dark)').matches),
    })
    reflect()
  }
  win.addEventListener('storage', onStorage as EventListener)
  cleanups.push(() => win.removeEventListener('storage', onStorage as EventListener))

  return () => {
    while (cleanups.length) cleanups.pop()?.()
  }
}
