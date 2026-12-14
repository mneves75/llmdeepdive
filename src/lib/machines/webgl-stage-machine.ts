/**
 * Explicit lifecycle state machine for lazy-loaded Three.js WebGL stages
 * (`sky-client.ts` on Home/Tracks and `explorer-client.ts` on Anatomy).
 *
 * Replaces ad-hoc boolean flags (`torndown`, `leaving`, `interrupted`) so that:
 * - hidden or zero-sized containers (such as a closed `<details>`) wait in
 *   `ready` instead of constructing a 0x0 WebGL canvas,
 * - cancelling a navigation (`navigateerror`) always clears `leaving` so later
 *   real import failures are never masked, and
 * - disposed stages never mutate DOM or leak a WebGL context.
 */

export type StagePhase =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'running'
  | 'paused'
  | 'contextLost'
  | 'interrupted'
  | 'fallback'
  | 'disposed'

export interface WebGLStageState {
  readonly phase: StagePhase
  readonly supported: boolean | null
  readonly inView: boolean
  readonly visible: boolean
  readonly motionPaused: boolean
  readonly leaving: boolean
  readonly poisoned: boolean
  readonly mounted: boolean
  readonly reportedError: boolean
}

export type WebGLStageEvent =
  | { readonly type: 'VIEW_CHANGE'; readonly inView: boolean; readonly visible: boolean }
  | { readonly type: 'PROBE_RESULT'; readonly supported: boolean }
  | { readonly type: 'LOAD_OK' }
  | { readonly type: 'LOAD_FAIL' }
  | { readonly type: 'MOUNT_FAIL' }
  | { readonly type: 'SET_MOTION_PAUSED'; readonly paused: boolean }
  | { readonly type: 'CONTEXT_LOST' }
  | { readonly type: 'CONTEXT_RESTORED' }
  | { readonly type: 'NAVIGATE_START' }
  | { readonly type: 'NAVIGATE_ERROR' }
  | { readonly type: 'PAGESHOW'; readonly persisted: boolean }
  | { readonly type: 'DISPOSE' }

export type WebGLStageEffect =
  | 'probe'
  | 'startLoad'
  | 'mount'
  | 'pauseRender'
  | 'resumeRender'
  | 'showNoWebgl'
  | 'restorePoster'
  | 'reportError'
  | 'reloadPage'
  | 'disposeStage'

export interface WebGLStageTransition {
  readonly state: WebGLStageState
  readonly effects: readonly WebGLStageEffect[]
}

export function initialWebGLStageState(motionPaused = false): WebGLStageState {
  return {
    phase: 'idle',
    supported: null,
    inView: false,
    visible: false,
    motionPaused,
    leaving: false,
    poisoned: false,
    mounted: false,
    reportedError: false,
  }
}

export function transitionWebGLStage(
  state: WebGLStageState,
  event: WebGLStageEvent,
): WebGLStageTransition {
  if (state.phase === 'disposed') {
    return { state, effects: [] }
  }

  switch (event.type) {
    case 'DISPOSE': {
      const effects: WebGLStageEffect[] = state.mounted || state.phase === 'loading' ? ['disposeStage'] : []
      return {
        state: {
          ...state,
          phase: 'disposed',
          leaving: false,
          mounted: false,
        },
        effects,
      }
    }

    case 'NAVIGATE_START':
      return {
        state: { ...state, leaving: true },
        effects: [],
      }

    case 'NAVIGATE_ERROR':
      return {
        state: { ...state, leaving: false },
        effects: [],
      }

    case 'PAGESHOW': {
      const nextBase: WebGLStageState = { ...state, leaving: false }
      if (event.persisted && state.poisoned) {
        return { state: nextBase, effects: ['reloadPage'] }
      }
      return { state: nextBase, effects: [] }
    }

    case 'PROBE_RESULT': {
      if (state.phase !== 'idle' || state.supported !== null) {
        return { state, effects: [] }
      }
      if (!event.supported) {
        return {
          state: { ...state, phase: 'fallback', supported: false },
          effects: ['showNoWebgl'],
        }
      }
      if (state.inView && state.visible && !state.leaving) {
        return {
          state: { ...state, phase: 'loading', supported: true },
          effects: ['startLoad'],
        }
      }
      return {
        state: { ...state, supported: true },
        effects: [],
      }
    }

    case 'VIEW_CHANGE': {
      const nextBase: WebGLStageState = {
        ...state,
        inView: event.inView,
        visible: event.visible,
      }
      if (state.phase === 'idle') {
        if (!event.inView || !event.visible || state.leaving) {
          return { state: nextBase, effects: [] }
        }
        if (state.supported === null) {
          return { state: nextBase, effects: ['probe'] }
        }
        if (!state.supported) {
          return {
            state: { ...nextBase, phase: 'fallback' },
            effects: ['showNoWebgl'],
          }
        }
        return {
          state: { ...nextBase, phase: 'loading' },
          effects: ['startLoad'],
        }
      }
      if (state.phase === 'ready') {
        if (!event.visible) return { state: nextBase, effects: [] }
        const phase = state.motionPaused ? 'paused' : 'running'
        return {
          state: { ...nextBase, phase, mounted: true },
          effects: state.motionPaused ? ['mount', 'pauseRender'] : ['mount'],
        }
      }
      if (state.phase === 'running' && !event.visible) {
        return {
          state: { ...nextBase, phase: 'paused' },
          effects: ['pauseRender'],
        }
      }
      if (state.phase === 'paused' && event.visible && event.inView && !state.motionPaused) {
        return {
          state: { ...nextBase, phase: 'running' },
          effects: ['resumeRender'],
        }
      }
      return { state: nextBase, effects: [] }
    }

    case 'LOAD_OK': {
      if (state.phase !== 'loading') {
        return { state, effects: [] }
      }
      if (!state.visible) {
        return {
          state: { ...state, phase: 'ready' },
          effects: [],
        }
      }
      const phase = state.motionPaused ? 'paused' : 'running'
      return {
        state: { ...state, phase, mounted: true },
        effects: state.motionPaused ? ['mount', 'pauseRender'] : ['mount'],
      }
    }

    case 'LOAD_FAIL': {
      if (state.phase !== 'loading') {
        return { state, effects: [] }
      }
      if (state.leaving) {
        return {
          state: { ...state, phase: 'interrupted', poisoned: true },
          effects: ['restorePoster'],
        }
      }
      return {
        state: { ...state, phase: 'fallback', reportedError: true },
        effects: ['restorePoster', 'reportError'],
      }
    }

    case 'MOUNT_FAIL': {
      if (!state.mounted) {
        return { state, effects: [] }
      }
      if (state.leaving) {
        return {
          state: { ...state, phase: 'interrupted', mounted: false, poisoned: true },
          effects: ['restorePoster'],
        }
      }
      return {
        state: { ...state, phase: 'fallback', mounted: false, reportedError: true },
        effects: ['restorePoster', 'reportError'],
      }
    }

    case 'SET_MOTION_PAUSED': {
      const nextBase: WebGLStageState = { ...state, motionPaused: event.paused }
      if (state.phase === 'running' && event.paused) {
        return {
          state: { ...nextBase, phase: 'paused' },
          effects: ['pauseRender'],
        }
      }
      if (state.phase === 'paused' && !event.paused && state.visible && state.inView) {
        return {
          state: { ...nextBase, phase: 'running' },
          effects: ['resumeRender'],
        }
      }
      return { state: nextBase, effects: [] }
    }

    case 'CONTEXT_LOST':
      if (!state.mounted) return { state, effects: [] }
      return {
        state: { ...state, phase: 'contextLost' },
        effects: ['pauseRender'],
      }

    case 'CONTEXT_RESTORED':
      if (state.phase !== 'contextLost' || !state.mounted) return { state, effects: [] }
      if (state.visible && !state.motionPaused) {
        return {
          state: { ...state, phase: 'running' },
          effects: ['resumeRender'],
        }
      }
      return {
        state: { ...state, phase: 'paused' },
        effects: [],
      }
  }
}
