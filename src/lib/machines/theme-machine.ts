/**
 * Explicit theme state machine backing ThemeToggle and the <meta name="color-scheme">
 * / data-theme DOM attributes, verified against docs/models/ThemeMachine.tla.
 */

export type ThemeChoice = 'light' | 'auto' | 'dark'
export type EffectiveTheme = 'light' | 'dark'
export type ColorSchemeMeta = 'light dark' | 'light' | 'dark'

export interface ThemeState {
  readonly mode: ThemeChoice
  readonly systemDark: boolean
  readonly saveFailed: boolean
}

export type ThemeEvent =
  | { readonly type: 'INIT'; readonly stored: unknown; readonly systemDark: boolean }
  | { readonly type: 'SET_MODE'; readonly mode: ThemeChoice }
  | { readonly type: 'SYSTEM_CHANGE'; readonly systemDark: boolean }
  | { readonly type: 'STORAGE_RESULT'; readonly ok: boolean }

export function normalizeThemeChoice(value: unknown): ThemeChoice {
  return value === 'light' || value === 'dark' ? value : 'auto'
}

export function effectiveTheme(state: ThemeState): EffectiveTheme {
  if (state.mode === 'light' || state.mode === 'dark') return state.mode
  return state.systemDark ? 'dark' : 'light'
}

export function colorSchemeMeta(mode: ThemeChoice): ColorSchemeMeta {
  return mode === 'auto' ? 'light dark' : mode
}

export function initialThemeState(systemDark = false): ThemeState {
  return {
    mode: 'auto',
    systemDark,
    saveFailed: false,
  }
}

export function transitionTheme(state: ThemeState, event: ThemeEvent): ThemeState {
  switch (event.type) {
    case 'INIT':
      return {
        mode: normalizeThemeChoice(event.stored),
        systemDark: event.systemDark,
        saveFailed: false,
      }
    case 'SET_MODE':
      return {
        ...state,
        mode: event.mode,
        saveFailed: false,
      }
    case 'SYSTEM_CHANGE':
      return state.systemDark === event.systemDark
        ? state
        : { ...state, systemDark: event.systemDark }
    case 'STORAGE_RESULT':
      return {
        ...state,
        saveFailed: !event.ok,
      }
  }
}
