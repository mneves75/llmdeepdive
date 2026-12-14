/**
 * Explicit pointer-tap state machine.
 * Distinguishes a stationary single-finger tap from an orbit drag or multi-finger pinch.
 */

/** Maximum pointer travel in pixels that still qualifies as a tap. */
export const TAP_SLOP = 6

export type TapPhase = 'idle' | 'tracking' | 'cancelled'

export interface TapState {
  readonly phase: TapPhase
  readonly primaryId: number | null
  readonly startX: number
  readonly startY: number
  readonly activeIds: readonly number[]
}

export type TapEvent =
  | { readonly type: 'DOWN'; readonly pointer: number; readonly x: number; readonly y: number }
  | { readonly type: 'MOVE'; readonly pointer: number; readonly x: number; readonly y: number }
  | { readonly type: 'UP'; readonly pointer: number; readonly x: number; readonly y: number }
  | { readonly type: 'CANCEL'; readonly pointer: number }

export function initialTapState(): TapState {
  return { phase: 'idle', primaryId: null, startX: 0, startY: 0, activeIds: [] }
}

export function transitionTap(
  state: TapState,
  event: TapEvent,
): { readonly state: TapState; readonly tap: boolean } {
  const without = (id: number): readonly number[] => state.activeIds.filter((item) => item !== id)

  switch (event.type) {
    case 'DOWN': {
      const nextActive = state.activeIds.includes(event.pointer)
        ? state.activeIds
        : [...state.activeIds, event.pointer]
      if (state.phase === 'idle' && nextActive.length === 1) {
        return {
          state: {
            phase: 'tracking',
            primaryId: event.pointer,
            startX: event.x,
            startY: event.y,
            activeIds: nextActive,
          },
          tap: false,
        }
      }
      return {
        state: { ...state, phase: 'cancelled', activeIds: nextActive },
        tap: false,
      }
    }

    case 'MOVE': {
      if (state.phase !== 'tracking' || event.pointer !== state.primaryId) {
        return { state, tap: false }
      }
      if (Math.hypot(event.x - state.startX, event.y - state.startY) > TAP_SLOP) {
        return { state: { ...state, phase: 'cancelled' }, tap: false }
      }
      return { state, tap: false }
    }

    case 'UP': {
      const remaining = without(event.pointer)
      const isTap =
        state.phase === 'tracking' &&
        event.pointer === state.primaryId &&
        remaining.length === 0 &&
        Math.hypot(event.x - state.startX, event.y - state.startY) <= TAP_SLOP
      if (remaining.length === 0) {
        return { state: initialTapState(), tap: isTap }
      }
      return { state: { ...state, phase: 'cancelled', activeIds: remaining }, tap: false }
    }

    case 'CANCEL': {
      const remaining = without(event.pointer)
      if (remaining.length === 0) {
        return { state: initialTapState(), tap: false }
      }
      return { state: { ...state, phase: 'cancelled', activeIds: remaining }, tap: false }
    }
  }
}

export class TapGesture {
  private state = initialTapState()

  down(pointer: number, x: number, y: number): void {
    this.state = transitionTap(this.state, { type: 'DOWN', pointer, x, y }).state
  }

  move(pointer: number, x: number, y: number): void {
    this.state = transitionTap(this.state, { type: 'MOVE', pointer, x, y }).state
  }

  /** True when this release completes a tap. */
  up(pointer: number, x: number, y: number): boolean {
    const next = transitionTap(this.state, { type: 'UP', pointer, x, y })
    this.state = next.state
    return next.tap
  }

  cancel(pointer: number): void {
    this.state = transitionTap(this.state, { type: 'CANCEL', pointer }).state
  }
}
