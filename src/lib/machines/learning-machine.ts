/**
 * Explicit completion state machine shared by TeachBack, LessonQuiz, and the
 * Lesson shell, matching docs/models/LessonCompletion.tla (`MODE = "fixed"`).
 *
 * Keeps both completion floors exact (80 chars AND 15 words on teach-back +
 * right quiz answer) and blocks all storage writes during speculative prerender.
 */

export const MIN_TEACH_BACK_CHARS = 80
export const MIN_TEACH_BACK_WORDS = 15

export interface LearningState {
  readonly prerendering: boolean
  readonly teachBackText: string
  readonly teachBackValid: boolean
  readonly quizCorrect: boolean
  readonly complete: boolean
  readonly persistedComplete: boolean | null
}

export type LearningEvent =
  | {
      readonly type: 'HYDRATE'
      readonly teachBackText: string
      readonly quizCorrect: boolean
      readonly prerendering: boolean
    }
  | { readonly type: 'PRERENDER_ACTIVATED' }
  | { readonly type: 'TEACH_BACK_INPUT'; readonly text: string }
  | { readonly type: 'QUIZ_ANSWER'; readonly correct: boolean }
  | { readonly type: 'STORAGE_WRITE_FAILED' }

export type LearningEffect =
  | 'writeTeachBack'
  | 'removeTeachBack'
  | 'writeQuiz'
  | 'writeComplete'
  | 'removeComplete'
  | 'writeLast'

export interface LearningTransition {
  readonly state: LearningState
  readonly effects: readonly LearningEffect[]
}

export function countWords(text: string): number {
  const trimmed = text.trim()
  return trimmed === '' ? 0 : trimmed.split(/\s+/u).length
}

export function isTeachBackValid(text: string): boolean {
  return text.trim().length >= MIN_TEACH_BACK_CHARS && countWords(text) >= MIN_TEACH_BACK_WORDS
}

export function initialLearningState(prerendering = false): LearningState {
  return {
    prerendering,
    teachBackText: '',
    teachBackValid: false,
    quizCorrect: false,
    complete: false,
    persistedComplete: null,
  }
}

export function transitionLearning(
  state: LearningState,
  event: LearningEvent,
): LearningTransition {
  switch (event.type) {
    case 'HYDRATE': {
      const teachBackValid = isTeachBackValid(event.teachBackText)
      const complete = teachBackValid && event.quizCorrect
      const effects: LearningEffect[] = []
      if (!event.prerendering) {
        effects.push('writeLast', complete ? 'writeComplete' : 'removeComplete')
      }
      return {
        state: {
          prerendering: event.prerendering,
          teachBackText: event.teachBackText,
          teachBackValid,
          quizCorrect: event.quizCorrect,
          complete,
          persistedComplete: event.prerendering ? state.persistedComplete : complete,
        },
        effects,
      }
    }

    case 'PRERENDER_ACTIVATED': {
      if (!state.prerendering) return { state, effects: [] }
      return {
        state: {
          ...state,
          prerendering: false,
          persistedComplete: state.complete,
        },
        effects: ['writeLast', state.complete ? 'writeComplete' : 'removeComplete'],
      }
    }

    case 'TEACH_BACK_INPUT': {
      const teachBackValid = isTeachBackValid(event.text)
      const complete = teachBackValid && state.quizCorrect
      const trimmed = event.text.trim()
      const effects: LearningEffect[] = []
      if (!state.prerendering) {
        effects.push(trimmed ? 'writeTeachBack' : 'removeTeachBack')
        effects.push(complete ? 'writeComplete' : 'removeComplete')
      }
      return {
        state: {
          ...state,
          teachBackText: event.text,
          teachBackValid,
          complete,
          persistedComplete: state.prerendering ? state.persistedComplete : complete,
        },
        effects,
      }
    }

    case 'QUIZ_ANSWER': {
      const complete = state.teachBackValid && event.correct
      const effects: LearningEffect[] = []
      if (!state.prerendering) {
        effects.push('writeQuiz')
        effects.push(complete ? 'writeComplete' : 'removeComplete')
      }
      return {
        state: {
          ...state,
          quizCorrect: event.correct,
          complete,
          persistedComplete: state.prerendering ? state.persistedComplete : complete,
        },
        effects,
      }
    }

    case 'STORAGE_WRITE_FAILED':
      return {
        state: { ...state, persistedComplete: null },
        effects: [],
      }
  }
}
