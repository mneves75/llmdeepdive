/**
 * Explicit UI state machine for the Anatomy explorer detail/port selection,
 * isolate toggle, and the 64-layer Qwen3.8-27B layer/context selector.
 */

export const MAX_QWEN_LAYER = 63
export const CONTEXT_CHOICES = [1024, 2048, 2304, 8192, 262144] as const
export type LayerKind = 'linear_recurrent' | 'attention'

export interface ExplorerUIState {
  readonly componentId: string
  readonly selectedPortId: string | null
  readonly isolated: boolean
  readonly layer: number
  readonly contextIdx: number
}

export type ExplorerUIEvent =
  | { readonly type: 'SELECT_COMPONENT'; readonly id: string; readonly hasPort: boolean }
  | { readonly type: 'SELECT_PORT'; readonly id: string | null; readonly isComponent: boolean }
  | { readonly type: 'TOGGLE_ISOLATE' }
  | { readonly type: 'RESET'; readonly defaultComponentId: string }
  | { readonly type: 'SET_LAYER'; readonly layer: number }
  | { readonly type: 'SET_CONTEXT_IDX'; readonly contextIdx: number }

export function qwenLayerKind(layer: number): LayerKind {
  // Qwen3.8-27B alternates 3 Gated DeltaNet recurrent layers + 1 full-attention layer (4:1 ratio).
  return ((layer % 4) + 4) % 4 === 3 ? 'attention' : 'linear_recurrent'
}

export interface InitialExplorerUIOptions {
  readonly componentId?: string
  readonly selectedPortId?: string | null
  readonly layer?: number
  readonly contextIdx?: number
}

export function initialExplorerUIState(options: InitialExplorerUIOptions = {}): ExplorerUIState {
  const layer = options.layer ?? 2
  const contextIdx = options.contextIdx ?? 0
  return {
    componentId: options.componentId ?? '',
    selectedPortId: options.selectedPortId ?? null,
    isolated: false,
    layer: Math.max(0, Math.min(MAX_QWEN_LAYER, Math.trunc(layer))),
    contextIdx: Math.max(0, Math.min(CONTEXT_CHOICES.length - 1, Math.trunc(contextIdx))),
  }
}

export function transitionExplorerUI(
  state: ExplorerUIState,
  event: ExplorerUIEvent,
): ExplorerUIState {
  switch (event.type) {
    case 'SELECT_COMPONENT': {
      const selectedPortId = event.hasPort ? event.id : null
      return {
        ...state,
        componentId: event.id,
        selectedPortId,
        isolated: selectedPortId !== null ? state.isolated : false,
      }
    }

    case 'SELECT_PORT': {
      const isolated = event.id !== null ? state.isolated : false
      return {
        ...state,
        componentId: event.id !== null && event.isComponent ? event.id : state.componentId,
        selectedPortId: event.id,
        isolated,
      }
    }

    case 'TOGGLE_ISOLATE': {
      if (state.selectedPortId === null) return state
      return {
        ...state,
        isolated: !state.isolated,
      }
    }

    case 'RESET':
      return {
        ...state,
        componentId: event.defaultComponentId,
        selectedPortId: event.defaultComponentId || null,
        isolated: false,
      }

    case 'SET_LAYER': {
      const clamped = Number.isFinite(event.layer)
        ? Math.max(0, Math.min(MAX_QWEN_LAYER, Math.round(event.layer)))
        : state.layer
      return clamped === state.layer ? state : { ...state, layer: clamped }
    }

    case 'SET_CONTEXT_IDX': {
      const clamped = Number.isFinite(event.contextIdx)
        ? Math.max(0, Math.min(CONTEXT_CHOICES.length - 1, Math.round(event.contextIdx)))
        : state.contextIdx
      return clamped === state.contextIdx ? state : { ...state, contextIdx: clamped }
    }
  }
}
