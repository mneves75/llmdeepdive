import { mountCoreRuntime } from './core-runtime'
import { mountLessonProgress } from './progress-client'
import { mountLesson, mountLessonQuiz, mountTeachBack } from './learning-client'

mountCoreRuntime()
mountLessonProgress()
// Keep LessonCompletion.tla ordering: teach-back and quiz hydrate before lesson completion recalculates.
mountTeachBack()
mountLessonQuiz()
mountLesson()

const labForm = document.querySelector<HTMLFormElement>('form[data-lab]')
if (labForm) {
  let started = false
  const cleanups: Array<() => void> = []
  let io: IntersectionObserver | null = null
  const boot = (): void => {
    if (started) return
    started = true
    io?.disconnect()
    while (cleanups.length) cleanups.pop()?.()
    void import('./lab-loader')
      .then((m) => m.mountLabLoader(labForm))
      .catch((error: unknown) => {
        started = false
        console.error('[lab] module failed to load:', error)
      })
  }
  for (const type of ['focusin', 'pointerdown', 'input', 'change'] as const) {
    labForm.addEventListener(type, boot, { once: true })
    cleanups.push(() => labForm.removeEventListener(type, boot))
  }
  if (location.hash === '#lab-heading' || typeof IntersectionObserver === 'undefined') {
    boot()
  } else {
    io = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) boot() }, { rootMargin: '200px' })
    io.observe(labForm)
  }
}
