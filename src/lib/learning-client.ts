import {
  MIN_TEACH_BACK_CHARS,
  MIN_TEACH_BACK_WORDS,
  countWords,
  initialLearningState,
  transitionLearning,
  type LearningEvent,
} from './machines/learning-machine.ts'

export interface LearningDomEnv {
  document?: Document
  localStorage?: Storage
  CustomEvent?: typeof CustomEvent
  ResizeObserver?: typeof ResizeObserver
  requestAnimationFrame?: typeof requestAnimationFrame
  window?: Window
}

interface CompletionDetail {
  lessonKey: string
  valid: boolean
}

function isCompletionDetail(value: unknown): value is CompletionDetail {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Record<string, unknown>
  return typeof record.lessonKey === 'string' && typeof record.valid === 'boolean'
}

export function mountTeachBack(env: LearningDomEnv = {}): void {
  const doc = env.document ?? document
  const storage = env.localStorage ?? (typeof localStorage === 'undefined' ? undefined : localStorage)
  const CustomEvt = env.CustomEvent ?? CustomEvent
  if (!storage) return

  for (const root of doc.querySelectorAll<HTMLElement>('[data-teach-back]')) {
    const lessonKey = root.dataset.checkKey
    const textarea = root.querySelector<HTMLTextAreaElement>('textarea')
    const statusText = root.querySelector<HTMLElement>('[data-status-text]')
    const clear = root.querySelector<HTMLButtonElement>('[data-teach-back-clear]')
    const count = root.querySelector<HTMLElement>('[data-count]')
    if (!lessonKey || !textarea || !statusText) continue

    const isPt = root.closest('[lang="pt-BR"]') !== null
    const storageKey = `ldd:teach-back:${lessonKey}`
    const waiting = statusText.textContent ?? ''
    let persisted = true

    const readSaved = (): string => {
      try {
        return storage.getItem(storageKey) ?? ''
      } catch {
        return ''
      }
    }

    textarea.value = readSaved()

    const render = (): void => {
      const value = textarea.value
      const characters = value.trim().length
      const words = countWords(value)
      const state = transitionLearning(initialLearningState(false), {
        type: 'TEACH_BACK_INPUT',
        text: value,
      }).state
      const meetsRequirement = state.teachBackValid

      if (count) {
        count.textContent = (count.dataset.template ?? '')
          .replace('{c}', String(Math.min(characters, MIN_TEACH_BACK_CHARS)))
          .replace('{w}', String(Math.min(words, MIN_TEACH_BACK_WORDS)))
        count.dataset.met = String(meetsRequirement)
      }

      const valid = meetsRequirement && persisted
      root.dataset.complete = String(valid)
      root.dataset.saveError = String(!persisted)

      const message = !persisted
        ? isPt
          ? 'Não foi possível salvar sua explicação neste navegador. A aula não será marcada como concluída.'
          : 'Could not save your explanation in this browser. The lesson will not be marked complete.'
        : meetsRequirement
          ? isPt
            ? 'Sua explicação atingiu o mínimo e foi salva.'
            : 'Your explanation met both requirements and was saved.'
          : value.trim() === ''
            ? waiting
            : isPt
              ? 'Rascunho salvo neste navegador.'
              : 'Draft saved in this browser.'
      if (statusText.textContent !== message) statusText.textContent = message
      doc.dispatchEvent(new CustomEvt('ldd:teach-back', { detail: { lessonKey, valid } }))
    }

    textarea.addEventListener('input', () => {
      try {
        storage.setItem(storageKey, textarea.value)
        persisted = true
      } catch {
        persisted = false
      }
      render()
    })

    if (clear) {
      clear.hidden = false
      clear.addEventListener('click', () => {
        try {
          storage.removeItem(storageKey)
        } catch {
          root.dataset.saveError = 'true'
          statusText.textContent = isPt
            ? 'Não foi possível apagar a resposta salva neste navegador.'
            : 'Could not clear the saved answer in this browser.'
          return
        }
        textarea.value = ''
        persisted = true
        render()
        textarea.focus()
      })
    }

    const hydrate = (): void => {
      persisted = true
      textarea.value = readSaved()
      render()
    }
    if ((doc as Document & { prerendering?: boolean }).prerendering === true) {
      doc.addEventListener('prerenderingchange', hydrate, { once: true })
    }
    render()
  }
}

export function mountLessonQuiz(env: LearningDomEnv = {}): void {
  const doc = env.document ?? document
  const storage = env.localStorage ?? (typeof localStorage === 'undefined' ? undefined : localStorage)
  const CustomEvt = env.CustomEvent ?? CustomEvent
  const raf = env.requestAnimationFrame ?? globalThis.requestAnimationFrame
  if (!storage) return

  for (const root of doc.querySelectorAll<HTMLElement>('[data-lesson-quiz]')) {
    const lessonKey = root.dataset.checkKey
    const encodedAnswers = root.dataset.correct
    const button = root.querySelector<HTMLButtonElement>('[data-quiz-check]')
    const status = root.querySelector<HTMLElement>('[role="status"]')
    if (!lessonKey || !encodedAnswers || !button || !status) continue

    const parsed: unknown = JSON.parse(encodedAnswers)
    if (!Array.isArray(parsed) || !parsed.every((value) => typeof value === 'number')) continue
    const correctAnswers: number[] = parsed
    const fieldsets = [...root.querySelectorAll<HTMLFieldSetElement>('fieldset')]

    let passedBefore = false
    const syncExplanations = (): void => {
      try {
        passedBefore = storage.getItem(`ldd:quiz:${lessonKey}`) === 'true'
      } catch {
        passedBefore = false
      }
      for (const fieldset of fieldsets) {
        const explanation = fieldset.querySelector<HTMLDetailsElement>('[data-explanation]')
        if (explanation) explanation.hidden = !passedBefore
      }
    }
    syncExplanations()
    if ((doc as Document & { prerendering?: boolean }).prerendering === true) {
      doc.addEventListener('prerenderingchange', syncExplanations, { once: true })
    }

    for (const fieldset of fieldsets) {
      for (const input of fieldset.querySelectorAll<HTMLInputElement>('input')) {
        input.addEventListener('change', () => {
          delete fieldset.dataset.result
          const verdict = fieldset.querySelector<HTMLElement>('[data-verdict]')
          if (verdict) verdict.textContent = ''
          status.textContent = ''
        })
      }
    }

    button.addEventListener('click', () => {
      const selected = fieldsets.map((fieldset) => {
        const checked = fieldset.querySelector<HTMLInputElement>('input:checked')
        return checked ? Number(checked.value) : -1
      })
      if (selected.includes(-1)) {
        const missingIndex = selected.indexOf(-1)
        const base = root.dataset.missing ?? ''
        status.textContent = ''
        if (typeof raf === 'function') raf(() => { status.textContent = base })
        else status.textContent = base
        fieldsets[missingIndex]?.querySelector<HTMLInputElement>('input[type="radio"]')?.focus()
        return
      }
      let rightCount = 0
      fieldsets.forEach((fieldset, index) => {
        const right = selected[index] === correctAnswers[index]
        if (right) rightCount += 1
        fieldset.dataset.result = right ? 'right' : 'wrong'
        const verdict = fieldset.querySelector<HTMLElement>('[data-verdict]')
        if (verdict) verdict.textContent = (right ? root.dataset.right : root.dataset.wrong) ?? ''
        const explanation = fieldset.querySelector<HTMLDetailsElement>('[data-explanation]')
        if (explanation && right) {
          explanation.hidden = false
          explanation.open = true
        }
      })
      const correct = selected.length === correctAnswers.length && rightCount === correctAnswers.length
      let persisted = false
      try {
        storage.setItem(`ldd:quiz:${lessonKey}`, String(correct))
        persisted = true
      } catch {
        persisted = false
      }
      const valid = correct && persisted
      root.dataset.complete = String(valid)
      status.textContent = !correct
        ? (root.dataset.summary ?? '').replace('{n}', String(rightCount)).replace('{m}', String(correctAnswers.length))
        : (persisted ? root.dataset.passed : root.dataset.unsaved) ?? ''
      doc.dispatchEvent(new CustomEvt('ldd:quiz', { detail: { lessonKey, valid } }))
    })
  }
}

export function mountLesson(env: LearningDomEnv = {}): void {
  const doc = env.document ?? document
  const storage = env.localStorage ?? (typeof localStorage === 'undefined' ? undefined : localStorage)
  const CustomEvt = env.CustomEvent ?? (typeof CustomEvent === 'undefined' ? undefined : CustomEvent)
  const ResizeObs = env.ResizeObserver ?? (typeof ResizeObserver === 'undefined' ? undefined : ResizeObserver)
  const win = env.window ?? (typeof window === 'undefined' ? undefined : window)

  const syncScrollRegion = (region: HTMLElement): void => {
    region.dataset.scrollLabel ??=
      region.getAttribute('aria-label') ??
      (doc.documentElement?.lang === 'pt-BR' ? 'Fórmula matemática, rolável' : 'Mathematical formula, scrollable')
    if (region.scrollWidth > region.clientWidth + 1) {
      region.setAttribute('role', 'region')
      region.setAttribute('tabindex', '0')
      region.setAttribute('aria-label', region.dataset.scrollLabel)
    } else {
      region.removeAttribute('role')
      region.removeAttribute('tabindex')
      region.removeAttribute('aria-label')
    }
  }

  const scrollRegions = doc.querySelectorAll<HTMLElement>('.katex, .table-scroll, .fig-scroll')
  if (scrollRegions.length > 0 && typeof ResizeObs !== 'undefined') {
    const observer = new ResizeObs((entries) => {
      for (const entry of entries) {
        if (entry.target && typeof (entry.target as HTMLElement).getAttribute === 'function') {
          syncScrollRegion(entry.target as HTMLElement)
        }
      }
    })
    for (const region of scrollRegions) observer.observe(region)
  }

  for (const btn of doc.querySelectorAll<HTMLLabelElement>('label.figure__pager-btn[for]')) {
    btn.tabIndex = 0
    btn.setAttribute('role', 'button')
    btn.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return
      event.preventDefault()
      const target = doc.getElementById(btn.htmlFor)
      if (!(target instanceof HTMLInputElement)) return
      target.checked = true
      const frame = btn.closest<HTMLElement>('.figure__frame')
      const radios = frame ? [...frame.querySelectorAll<HTMLInputElement>('.figure__radio')] : []
      const nextPanel = frame?.querySelectorAll<HTMLElement>('.figure__panel')[radios.indexOf(target)]
      const preferred = btn.classList.contains('figure__pager-btn--next')
        ? (nextPanel?.querySelector<HTMLElement>('label.figure__pager-btn--next[for]') ??
          nextPanel?.querySelector<HTMLElement>('label.figure__pager-btn[for]'))
        : (nextPanel?.querySelector<HTMLElement>('label.figure__pager-btn:not(.figure__pager-btn--next)[for]') ??
          nextPanel?.querySelector<HTMLElement>('label.figure__pager-btn[for]'))
      ;(preferred ?? target).focus()
    })
  }

  const syllabusDrawer = doc.querySelectorAll<HTMLElement>('#syllabus')[0]
  if (syllabusDrawer && win?.matchMedia) {
    const wide = win.matchMedia('(min-width: 80rem)')
    const closeOnWide = (): void => {
      if (wide.matches && syllabusDrawer.matches(':popover-open')) syllabusDrawer.hidePopover()
    }
    wide.addEventListener('change', closeOnWide)
  }

  const railLinks = [...doc.querySelectorAll<HTMLAnchorElement>('[data-rail-link]')]
  const rail = railLinks[0]?.closest<HTMLOListElement>('[data-lesson-steps] ol')
  if (rail && win) {
    const sections = railLinks.flatMap((link) => {
      const heading = doc.getElementById(link.hash.slice(1))
      return heading ? [{ link, heading }] : []
    })
    let current: HTMLAnchorElement | undefined
    let frame = 0
    const syncRail = (): void => {
      frame = 0
      const page = doc.documentElement
      const atEnd = win.scrollY > 0 && win.scrollY + win.innerHeight >= page.scrollHeight - 1
      const offset = Number.parseFloat(getComputedStyle(page).scrollPaddingTop) || 0
      const line = atEnd ? win.innerHeight : offset + 2
      const next = sections.findLast(({ heading }) => heading.getBoundingClientRect().top <= line)?.link
      if (next === current) return
      current?.removeAttribute('aria-current')
      current = next
      current?.setAttribute('aria-current', 'true')
      if (rail.scrollWidth > rail.clientWidth + 1 && (!rail.contains(doc.activeElement) || doc.activeElement === current)) {
        rail.scrollTo({ left: current ? current.offsetLeft - rail.clientWidth / 3 : 0 })
      }
    }
    const schedule = (): void => {
      if (!frame) frame = win.requestAnimationFrame(syncRail)
    }
    win.addEventListener('scroll', schedule, { passive: true })
    win.addEventListener('resize', schedule)
    schedule()
  }

  for (const root of doc.querySelectorAll<HTMLElement>('[data-lesson-progress]')) {
    const lessonKey = root.dataset.lessonKey
    const status = root.querySelector<HTMLElement>('.completion')
    if (!lessonKey || !status) continue
    const locale = lessonKey.split(':')[0] ?? 'en'

    const isPrerendering = (): boolean =>
      (doc as Document & { prerendering?: boolean }).prerendering === true

    const readQuiz = (): boolean => {
      try {
        return storage?.getItem(`ldd:quiz:${lessonKey}`) === 'true'
      } catch {
        return false
      }
    }

    const readTeachBackDom = (): string =>
      root.querySelector<HTMLElement>('[data-teach-back]')?.dataset.complete === 'true'
        ? 'a '.repeat(45).trim()
        : ''

    let state = initialLearningState(isPrerendering())

    const applyEffects = (event: LearningEvent): void => {
      const next = transitionLearning(state, event)
      state = next.state
      for (const effect of next.effects) {
        if (effect === 'writeLast') {
          try {
            storage?.setItem(
              `ldd:last:${locale}`,
              JSON.stringify({
                id: root.dataset.lessonId,
                path: root.dataset.lessonPath,
                title: root.dataset.lessonTitle,
                position: root.dataset.lessonPosition,
              }),
            )
          } catch {
            // Storage blocked: lesson still updates UI state without persistence.
          }
        } else if (effect === 'writeComplete' || effect === 'removeComplete') {
          try {
            if (!storage) throw new Error('Storage unavailable')
            if (effect === 'writeComplete') storage.setItem(`ldd:complete:${lessonKey}`, 'true')
            else storage.removeItem(`ldd:complete:${lessonKey}`)
          } catch {
            state = transitionLearning(state, { type: 'STORAGE_WRITE_FAILED' }).state
          }
        }
      }

      root.dataset.complete = String(state.complete)
      const message = (state.complete ? status.dataset.completeText : status.dataset.incomplete) ?? ''
      const text = status.querySelector<HTMLElement>('[data-completion-text]')
      if (text && text.textContent !== message) text.textContent = message
      if (CustomEvt) doc.dispatchEvent(new CustomEvt('ldd:progress'))
    }

    applyEffects({
      type: 'HYDRATE',
      teachBackText: readTeachBackDom(),
      quizCorrect: readQuiz(),
      prerendering: isPrerendering(),
    })

    doc.addEventListener('ldd:teach-back', (event) => {
      if (!CustomEvt || !(event instanceof CustomEvt) || !isCompletionDetail(event.detail) || event.detail.lessonKey !== lessonKey) return
      applyEffects({
        type: 'TEACH_BACK_INPUT',
        text: event.detail.valid ? 'a '.repeat(45).trim() : '',
      })
    })
    doc.addEventListener('ldd:quiz', (event) => {
      if (!CustomEvt || !(event instanceof CustomEvt) || !isCompletionDetail(event.detail) || event.detail.lessonKey !== lessonKey) return
      applyEffects({ type: 'QUIZ_ANSWER', correct: event.detail.valid })
    })

    if (state.prerendering) {
      doc.addEventListener(
        'prerenderingchange',
        () => {
          applyEffects({
            type: 'HYDRATE',
            teachBackText: readTeachBackDom(),
            quizCorrect: readQuiz(),
            prerendering: false,
          })
        },
        { once: true },
      )
    }
  }
}
