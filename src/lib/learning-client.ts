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

const VALID_SAMPLE = 'a '.repeat(45).trim()

function isCompletionDetail(value: unknown): value is CompletionDetail {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Record<string, unknown>
  return typeof record.lessonKey === 'string' && typeof record.valid === 'boolean'
}

const storeGet = (storage: Storage, key: string): string | null => {
  try {
    return storage.getItem(key)
  } catch {
    return null
  }
}

const storeSet = (storage: Storage, key: string, value: string): boolean => {
  try {
    storage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

const isPrerendering = (doc: Document): boolean =>
  (doc as Document & { prerendering?: boolean }).prerendering === true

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

    const msgs = root.dataset.m?.split('|')
    const [saveErrMsg, metMsg, draftMsg, clearErrMsg] = [
      msgs?.[0] ?? 'Could not save your explanation in this browser. The lesson will not be marked complete.',
      msgs?.[1] ?? 'Your explanation met both requirements and was saved.',
      msgs?.[2] ?? 'Draft saved in this browser.',
      msgs?.[3] ?? 'Could not clear the saved answer in this browser.',
    ]
    const storageKey = `ldd:teach-back:${lessonKey}`
    const waiting = statusText.textContent ?? ''
    let persisted = true
    textarea.value = storeGet(storage, storageKey) ?? ''

    const render = (): void => {
      const value = textarea.value
      const { teachBackValid } = transitionLearning(initialLearningState(false), { type: 'TEACH_BACK_INPUT', text: value }).state
      if (count) {
        count.textContent = (count.dataset.template ?? '')
          .replace('{c}', String(Math.min(value.trim().length, MIN_TEACH_BACK_CHARS)))
          .replace('{w}', String(Math.min(countWords(value), MIN_TEACH_BACK_WORDS)))
        count.dataset.met = String(teachBackValid)
      }
      const valid = teachBackValid && persisted
      root.dataset.complete = String(valid)
      root.dataset.saveError = String(!persisted)
      const message = !persisted ? saveErrMsg : teachBackValid ? metMsg : value.trim() === '' ? waiting : draftMsg
      if (statusText.textContent !== message) statusText.textContent = message
      doc.dispatchEvent(new CustomEvt('ldd:teach-back', { detail: { lessonKey, valid } }))
    }
    textarea.addEventListener('input', () => { persisted = storeSet(storage, storageKey, textarea.value); render() })
    if (clear) {
      clear.hidden = false
      clear.addEventListener('click', () => {
        try { storage.removeItem(storageKey) }
        catch { root.dataset.saveError = 'true'; statusText.textContent = clearErrMsg; return }
        textarea.value = ''; persisted = true; render(); textarea.focus()
      })
    }
    if (isPrerendering(doc)) {
      doc.addEventListener('prerenderingchange', () => { persisted = true; textarea.value = storeGet(storage, storageKey) ?? ''; render() }, { once: true })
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

    const msgs = root.dataset.m?.split('|')
    const copy = [
      msgs?.[0] ?? 'Correct',
      msgs?.[1] ?? 'Not yet — reread and try again',
      msgs?.[2] ?? 'Answer every question before checking.',
      msgs?.[3] ?? '{n} of {m} correct. Look again at the questions marked “Not yet”.',
      msgs?.[4] ?? 'All answers are correct.',
      msgs?.[5] ?? 'Correct, but this device could not save it. The lesson will not be marked complete.',
    ] as const

    let parsed: unknown
    try {
      parsed = JSON.parse(encodedAnswers)
    } catch {
      continue
    }
    if (!Array.isArray(parsed) || !parsed.every((value) => typeof value === 'number')) continue
    const correctAnswers: number[] = parsed
    const fieldsets = [...root.querySelectorAll<HTMLFieldSetElement>('fieldset')]

    const syncExplanations = (): void => {
      const passedBefore = storeGet(storage, `ldd:quiz:${lessonKey}`) === 'true'
      for (const fieldset of fieldsets) {
        const explanation = fieldset.querySelector<HTMLDetailsElement>('[data-explanation]')
        if (explanation) explanation.hidden = !passedBefore
      }
    }
    syncExplanations()
    if (isPrerendering(doc)) doc.addEventListener('prerenderingchange', syncExplanations, { once: true })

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
        const base = root.dataset.missing ?? copy[2]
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
        if (verdict) verdict.textContent = right ? (root.dataset.right ?? copy[0]) : (root.dataset.wrong ?? copy[1])
        const explanation = fieldset.querySelector<HTMLDetailsElement>('[data-explanation]')
        if (explanation && right) explanation.hidden = false
      })
      const correct = selected.length === correctAnswers.length && rightCount === correctAnswers.length
      const persisted = storeSet(storage, `ldd:quiz:${lessonKey}`, String(correct))
      const valid = correct && persisted
      root.dataset.complete = String(valid)
      status.textContent = !correct
        ? (root.dataset.summary ?? copy[3]).replace('{n}', String(rightCount)).replace('{m}', String(correctAnswers.length))
        : persisted
          ? (root.dataset.passed ?? copy[4])
          : (root.dataset.unsaved ?? copy[5])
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

  const defaultScrollLabel =
    doc.documentElement?.lang === 'pt-BR' ? 'Fórmula matemática, rolável' : 'Mathematical formula, scrollable'

  const scrollRegions = doc.querySelectorAll<HTMLElement>('.katex, .table-scroll, .fig-scroll')
  if (scrollRegions.length > 0 && typeof ResizeObs !== 'undefined') {
    const observer = new ResizeObs((entries) => {
      const measurements: Array<{
        region: HTMLElement
        overflows: boolean
        hasRole: boolean
        hasTabindex: boolean
        ariaLabel: string | null
      }> = []
      for (const entry of entries) {
        const region = entry.target as HTMLElement | null
        if (!region || typeof region.getAttribute !== 'function') continue
        measurements.push({
          region,
          overflows: region.scrollWidth > region.clientWidth + 1,
          hasRole: region.getAttribute('role') === 'region',
          hasTabindex: region.getAttribute('tabindex') !== null,
          ariaLabel: region.getAttribute('aria-label'),
        })
      }
      for (const { region, overflows, hasRole, hasTabindex, ariaLabel } of measurements) {
        const label = (region.dataset.scrollLabel ??= ariaLabel ?? defaultScrollLabel)
        if (overflows) {
          if (!hasRole) region.setAttribute('role', 'region')
          if (!hasTabindex) region.setAttribute('tabindex', '0')
          if (ariaLabel !== label) region.setAttribute('aria-label', label)
        } else {
          if (hasRole) region.removeAttribute('role')
          if (hasTabindex) region.removeAttribute('tabindex')
          if (ariaLabel !== null) region.removeAttribute('aria-label')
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
      const nextSel = btn.classList.contains('figure__pager-btn--next') ? '.figure__pager-btn--next' : ':not(.figure__pager-btn--next)'
      const preferred =
        nextPanel?.querySelector<HTMLElement>(`label.figure__pager-btn${nextSel}[for]`) ??
        nextPanel?.querySelector<HTMLElement>('label.figure__pager-btn[for]')
      ;(preferred ?? target).focus()
    })
  }

  const syllabusDrawer = doc.querySelectorAll<HTMLElement>('#syllabus')[0]
  if (syllabusDrawer && win?.matchMedia) {
    const wide = win.matchMedia('(min-width: 80rem)')
    wide.addEventListener('change', () => {
      if (wide.matches && syllabusDrawer.matches(':popover-open')) syllabusDrawer.hidePopover()
    })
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
    let scrollPadding = 0
    const readScrollPadding = (): void => {
      scrollPadding = typeof getComputedStyle === 'function'
        ? (Number.parseFloat(getComputedStyle(doc.documentElement).scrollPaddingTop) || 0)
        : 0
    }
    const syncRail = (): void => {
      frame = 0
      const page = doc.documentElement
      const atEnd = win.scrollY > 0 && win.scrollY + win.innerHeight >= page.scrollHeight - 1
      const line = atEnd ? win.innerHeight : scrollPadding + 2
      const next = sections.findLast(({ heading }) => heading.getBoundingClientRect().top <= line)?.link
      if (next === current) return
      const canScrollRail = rail.scrollWidth > rail.clientWidth + 1
      const scrollLeft = canScrollRail ? (next ? next.offsetLeft - rail.clientWidth / 3 : 0) : 0
      const shouldScroll = canScrollRail && (!rail.contains(doc.activeElement) || doc.activeElement === next)
      current?.removeAttribute('aria-current')
      current = next
      current?.setAttribute('aria-current', 'true')
      if (shouldScroll) rail.scrollTo({ left: scrollLeft })
    }
    const schedule = (): void => {
      if (!frame) frame = win.requestAnimationFrame(syncRail)
    }
    const onResize = (): void => {
      readScrollPadding()
      schedule()
    }
    readScrollPadding()
    win.addEventListener('scroll', schedule, { passive: true })
    win.addEventListener('resize', onResize, { passive: true })
    schedule()
  }

  for (const root of doc.querySelectorAll<HTMLElement>('[data-lesson-progress]')) {
    const lessonKey = root.dataset.lessonKey
    const status = root.querySelector<HTMLElement>('.completion')
    if (!lessonKey || !status) continue
    const locale = lessonKey.split(':')[0] ?? 'en'

    const readQuiz = (): boolean => (storage ? storeGet(storage, `ldd:quiz:${lessonKey}`) === 'true' : false)
    const readTeachBackDom = (): string =>
      root.querySelector<HTMLElement>('[data-teach-back]')?.dataset.complete === 'true' ? VALID_SAMPLE : ''

    let state = initialLearningState(isPrerendering(doc))

    const applyEffects = (event: LearningEvent): void => {
      const next = transitionLearning(state, event)
      state = next.state
      for (const effect of next.effects) {
        if (effect === 'writeLast' && storage) {
          storeSet(storage, `ldd:last:${locale}`, JSON.stringify({
            id: root.dataset.lessonId, path: root.dataset.lessonPath, title: root.dataset.lessonTitle, position: root.dataset.lessonPosition,
          }))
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

    const hydrateAll = (prerendering: boolean): void => {
      applyEffects({ type: 'HYDRATE', teachBackText: readTeachBackDom(), quizCorrect: readQuiz(), prerendering })
    }

    hydrateAll(isPrerendering(doc))

    const listen = (name: string, map: (valid: boolean) => LearningEvent): void => {
      doc.addEventListener(name, (event) => {
        if (!CustomEvt || !(event instanceof CustomEvt) || !isCompletionDetail(event.detail) || event.detail.lessonKey !== lessonKey) return
        applyEffects(map(event.detail.valid))
      })
    }
    listen('ldd:teach-back', (valid) => ({ type: 'TEACH_BACK_INPUT', text: valid ? VALID_SAMPLE : '' }))
    listen('ldd:quiz', (valid) => ({ type: 'QUIZ_ANSWER', correct: valid }))

    if (state.prerendering) {
      doc.addEventListener('prerenderingchange', () => hydrateAll(false), { once: true })
    }
  }
}
