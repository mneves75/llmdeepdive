import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { mountLesson, mountLessonQuiz, mountTeachBack } from '../src/lib/learning-client.ts'
import { mountThemeToggle } from '../src/lib/theme-client.ts'

test('component scripts delegate to exported typed mount helpers', () => {
  const cases = [
    ['src/lib/lesson-runtime.ts', 'mountTeachBack'],
    ['src/lib/lesson-runtime.ts', 'mountLessonQuiz'],
    ['src/lib/lesson-runtime.ts', 'mountLesson'],
    ['src/lib/core-runtime.ts', 'mountThemeToggle'],
  ]
  for (const [relativePath, symbol] of cases) {
    const source = readFileSync(new URL(`../${relativePath}`, import.meta.url), 'utf8')
    assert.ok(source.includes(symbol), `expected ${relativePath} to invoke ${symbol}`)
  }
})

function teachBackHarness({ savedAnswer = '', setItem, removeItem }) {
  const statusText = { textContent: 'Waiting for your explanation.' }
  const listeners = new Map()
  const textarea = {
    value: '',
    focused: false,
    focus() { this.focused = true },
    addEventListener: (type, listener) => listeners.set(type, listener),
  }
  const clear = {
    hidden: true,
    addEventListener: (type, listener) => listeners.set(`clear:${type}`, listener),
  }
  const root = {
    dataset: { checkKey: 'en:lesson' },
    querySelector: (selector) => ({
      textarea,
      '[data-status-text]': statusText,
      '[data-teach-back-clear]': clear,
    })[selector] ?? null,
    closest: () => null,
  }
  const events = []
  const writes = []
  const document = {
    querySelectorAll: () => [root],
    dispatchEvent: (event) => events.push(event),
  }
  class CustomEvent {
    constructor(type, init) {
      this.type = type
      this.detail = init.detail
    }
  }

  mountTeachBack({
    CustomEvent,
    document,
    localStorage: {
      getItem: () => savedAnswer,
      setItem: (key, value) => {
        writes.push([key, value])
        setItem?.()
      },
      removeItem: (key) => {
        removeItem?.()
        writes.push([key, null])
      },
    },
  })
  return { clear, events, listeners, root, statusText, textarea, writes }
}

const LONG_ANSWER = 'These sixteen words make the response long enough to satisfy both learning requirements before persistence is attempted.'

test('teach-back does not report completion when local persistence fails', () => {
  const harness = teachBackHarness({ savedAnswer: LONG_ANSWER, setItem: () => { throw new Error('quota exceeded') } })
  harness.textarea.value = LONG_ANSWER + ' More.'
  harness.listeners.get('input')()

  assert.match(harness.statusText.textContent, /could not save/iu)
  assert.equal(harness.root.dataset.complete, 'false')
  assert.equal(harness.root.dataset.saveError, 'true')
  assert.deepEqual(harness.events.at(-1)?.detail, { lessonKey: 'en:lesson', valid: false })
})

test('teach-back loads a saved answer without writing or claiming a new save', () => {
  const stored = teachBackHarness({ savedAnswer: LONG_ANSWER })
  assert.deepEqual(stored.writes, [])
  assert.equal(stored.root.dataset.complete, 'true')
  assert.deepEqual(stored.events.at(-1)?.detail, { lessonKey: 'en:lesson', valid: true })

  const empty = teachBackHarness({ setItem: () => { throw new Error('blocked') } })
  assert.deepEqual(empty.writes, [])
  assert.equal(empty.statusText.textContent, 'Waiting for your explanation.')
  assert.equal(empty.root.dataset.saveError, 'false')
})

test('clearing the teach-back removes the stored answer and resets completion', () => {
  const harness = teachBackHarness({ savedAnswer: LONG_ANSWER })
  assert.equal(harness.clear.hidden, false)
  assert.equal(harness.root.dataset.complete, 'true')

  harness.listeners.get('clear:click')()

  assert.deepEqual(harness.writes, [['ldd:teach-back:en:lesson', null]])
  assert.equal(harness.textarea.value, '')
  assert.equal(harness.textarea.focused, true)
  assert.equal(harness.root.dataset.complete, 'false')
  assert.equal(harness.statusText.textContent, 'Waiting for your explanation.')
  assert.deepEqual(harness.events.at(-1)?.detail, { lessonKey: 'en:lesson', valid: false })
})

test('a teach-back answer that cannot be cleared stays visible and says so', () => {
  const harness = teachBackHarness({ savedAnswer: LONG_ANSWER, removeItem: () => { throw new Error('blocked') } })
  harness.listeners.get('clear:click')()
  assert.equal(harness.textarea.value, LONG_ANSWER)
  assert.equal(harness.root.dataset.saveError, 'true')
  assert.match(harness.statusText.textContent, /could not clear/iu)
})

function quizHarness({ answers, correct, stored = null, setItem }) {
  const listeners = new Map()
  const status = { textContent: '' }
  const fieldsets = answers.map((answer) => {
    const explanation = { hidden: false }
    const verdict = { textContent: '' }
    const inputs = [{ addEventListener: () => {} }]
    return {
      dataset: {},
      explanation,
      verdict,
      querySelector: (selector) => ({
        'input:checked': answer === null ? null : { value: String(answer) },
        '[data-explanation]': explanation,
        '[data-verdict]': verdict,
      })[selector] ?? null,
      querySelectorAll: () => inputs,
    }
  })
  const root = {
    dataset: {
      checkKey: 'en:lesson',
      correct: JSON.stringify(correct),
      right: 'Correct',
      wrong: 'Not yet',
      missing: 'Answer every question before checking.',
      summary: '{n} of {m} correct.',
      passed: 'Correct.',
      unsaved: 'Correct, but this device could not save it.',
    },
    querySelector: (selector) => selector === '[data-quiz-check]'
      ? { addEventListener: (type, listener) => listeners.set(type, listener) }
      : selector === '[role="status"]'
        ? status
        : null,
    querySelectorAll: () => fieldsets,
    closest: () => null,
  }
  const events = []
  const writes = []
  class CustomEvent {
    constructor(type, init) {
      this.type = type
      this.detail = init.detail
    }
  }

  mountLessonQuiz({
    CustomEvent,
    document: { querySelectorAll: () => [root], dispatchEvent: (event) => events.push(event) },
    localStorage: {
      getItem: () => stored,
      setItem: (key, value) => {
        setItem?.()
        writes.push([key, value])
      },
    },
  })
  return { check: () => listeners.get('click')(), events, fieldsets, root, status, writes }
}

test('a correct quiz that cannot be saved does not complete the lesson', () => {
  const quiz = quizHarness({ answers: [0, 2], correct: [0, 2], setItem: () => { throw new Error('blocked') } })
  quiz.check()

  assert.equal(quiz.root.dataset.complete, 'false')
  assert.match(quiz.status.textContent, /could not save/iu)
  assert.deepEqual(quiz.events.at(-1)?.detail, { lessonKey: 'en:lesson', valid: false })
})

test('checking an incomplete quiz asks for the missing answers without grading or revoking progress', () => {
  for (const answers of [[null, null], [0, null]]) {
    const quiz = quizHarness({ answers, correct: [0, 2], stored: 'true' })
    quiz.check()

    assert.deepEqual(quiz.writes, [])
    assert.deepEqual(quiz.events, [])
    assert.deepEqual(quiz.fieldsets.map((f) => f.verdict.textContent), ['', ''])
    assert.equal(quiz.status.textContent, 'Answer every question before checking.')
  }
})

test('quiz explanations stay hidden until their own question is answered right', () => {
  const quiz = quizHarness({ answers: [0, 1], correct: [0, 2] })
  assert.deepEqual(quiz.fieldsets.map((f) => f.explanation.hidden), [true, true])

  quiz.check()

  assert.deepEqual(quiz.fieldsets.map((f) => f.dataset.result), ['right', 'wrong'])
  assert.deepEqual(quiz.fieldsets.map((f) => f.verdict.textContent), ['Correct', 'Not yet'])
  assert.deepEqual(quiz.fieldsets.map((f) => f.explanation.hidden), [false, true])
  assert.deepEqual(quiz.fieldsets.map((f) => f.explanation.open === true), [false, false])
  assert.equal(quiz.status.textContent, '1 of 2 correct.')
  assert.equal(quiz.root.dataset.complete, 'false')
  assert.deepEqual(quiz.writes, [['ldd:quiz:en:lesson', 'false']])
})

test('a quiz passed before keeps its explanations open', () => {
  const quiz = quizHarness({ answers: [null, null], correct: [0, 2], stored: 'true' })
  assert.deepEqual(quiz.fieldsets.map((f) => f.explanation.hidden), [false, false])
})

test('the lesson records completion for track pages and withdraws it', () => {
  const listeners = new Map()
  const writes = []
  const statusText = { textContent: 'Complete the teach-back and answer the quiz correctly to finish this lesson.' }
  const completion = {
    dataset: { incomplete: 'Complete the teach-back and answer the quiz correctly to finish this lesson.', completeText: 'Lesson completed on this device.' },
    querySelector: (selector) => selector === '[data-completion-text]' ? statusText : null,
  }
  const root = {
    dataset: { lessonKey: 'en:lesson', lessonPath: '/lessons/4-transformer/4.2-self-attention/', lessonTitle: 'Self-attention', lessonPosition: '4.2', lessonId: '4.2-self-attention' },
    querySelector: (selector) => selector === '.completion'
      ? completion
      : selector === '[data-teach-back]'
        ? { dataset: { complete: 'true' } }
        : null,
  }
  const document = {
    documentElement: { lang: 'en' },
    querySelectorAll: (selector) => selector === '[data-lesson-progress]' ? [root] : [],
    addEventListener: (type, listener) => listeners.set(type, listener),
    dispatchEvent: (event) => dispatched.push(event.type),
  }
  const dispatched = []
  class CustomEvent {
    constructor(type, init) {
      this.type = type
      this.detail = init?.detail
    }
  }
  mountLesson({
    CustomEvent,
    ResizeObserver: class {},
    document,
    localStorage: {
      getItem: () => 'true',
      setItem: (key, value) => writes.push([key, value]),
      removeItem: (key) => writes.push([key, null]),
    },
  })

  assert.equal(root.dataset.complete, 'true')
  assert.deepEqual(writes.at(-1), ['ldd:complete:en:lesson', 'true'])
  // Opening a lesson records it as the place to continue from, in this locale.
  assert.deepEqual(writes.find(([key]) => key === 'ldd:last:en'), ['ldd:last:en', JSON.stringify({ id: '4.2-self-attention', path: '/lessons/4-transformer/4.2-self-attention/', title: 'Self-attention', position: '4.2' })])
  // Every change is announced so stars and counts on the page update live.
  assert.ok(dispatched.includes('ldd:progress'))
  assert.match(statusText.textContent, /completed on this device/iu)

  listeners.get('ldd:quiz')(Object.assign(new CustomEvent('ldd:quiz', { detail: { lessonKey: 'en:lesson', valid: false } })))
  assert.equal(root.dataset.complete, 'false')
  assert.deepEqual(writes.at(-1), ['ldd:complete:en:lesson', null])
})

// docs/models/LessonCompletion.tla, MODE "racy": the counterexample TLC found.
test('a prerendered lesson writes nothing until it is opened, then never withdraws a completion another tab made', () => {
  const listeners = new Map()
  const store = new Map([['ldd:teach-back:en:lesson', 'x'], ['ldd:quiz:en:lesson', 'false']])
  const writes = []
  const statusText = { textContent: '' }
  const completion = { dataset: { incomplete: 'Not yet', completeText: 'Done' }, querySelector: () => statusText }
  const teachBack = { dataset: { complete: 'true' } }
  const root = {
    dataset: { lessonKey: 'en:lesson', lessonPath: '/lessons/4-transformer/4.2-self-attention/', lessonTitle: 'Self-attention', lessonPosition: '4.2', lessonId: '4.2-self-attention' },
    querySelector: (selector) => selector === '.completion' ? completion : selector === '[data-teach-back]' ? teachBack : null,
  }
  const document = {
    prerendering: true,
    documentElement: { lang: 'en' },
    querySelectorAll: (selector) => selector === '[data-lesson-progress]' ? [root] : [],
    addEventListener: (type, listener) => listeners.set(type, listener),
    dispatchEvent: () => {},
  }
  class CustomEvent {
    constructor(type, init) { this.type = type; this.detail = init?.detail }
  }
  mountLesson({
    CustomEvent,
    ResizeObserver: class {},
    document,
    localStorage: {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => { writes.push([key, value]); store.set(key, value) },
      removeItem: (key) => { writes.push([key, null]); store.delete(key) },
    },
  })
  assert.deepEqual(writes, [], 'a hover must not record a visit or a completion')

  // While the page waits unseen, another tab answers the quiz and completes it.
  store.set('ldd:quiz:en:lesson', 'true')
  store.set('ldd:complete:en:lesson', 'true')

  // Activation runs listeners in script order: TeachBack's hydrate dispatches
  // its event first, then the lesson's own prerenderingchange listener.
  document.prerendering = false
  listeners.get('ldd:teach-back')(new CustomEvent('ldd:teach-back', { detail: { lessonKey: 'en:lesson', valid: true } }))
  assert.equal(store.get('ldd:complete:en:lesson'), 'true', 'the stale quiz value must not withdraw the completion')
  listeners.get('prerenderingchange')()

  assert.ok(!writes.some(([key, value]) => key === 'ldd:complete:en:lesson' && value === null), JSON.stringify(writes))
  assert.equal(store.get('ldd:complete:en:lesson'), 'true')
  assert.ok(store.has('ldd:last:en'), 'opening the page records the visit')
  assert.equal(root.dataset.complete, 'true')
})

import { mountSearch } from '../src/lib/search-client.ts'

/**
 * A DOM just deep enough for the search client: the list renders real result
 * anchors through `createElement`, timers are real, and Pagefind is a fake
 * module handed in through `loadModule`.
 */
async function searchHarness({ results = [] } = {}) {
  class FakeHTMLElement {}
  const listeners = new Map()
  const frames = []
  const document = {
    activeElement: null,
    querySelector: () => null,
    addEventListener: () => {},
  }
  class Focusable extends FakeHTMLElement {
    focus() { document.activeElement = this }
  }
  class FakeAnchor extends Focusable {
    rowBounds = { top: 100, bottom: 140 }
    titleBounds = { top: 108, bottom: 130 }
    href = ''
    getBoundingClientRect() { return this.rowBounds }
    querySelector(selector) {
      return selector === '.search__title' ? { getBoundingClientRect: () => this.titleBounds } : null
    }
    append() {}
    focus() {
      super.focus()
      listeners.get('list:focusin')?.({ target: this })
    }
  }
  document.createElement = (tag) => tag === 'a'
    ? new FakeAnchor()
    : { className: '', textContent: '', children: [], append(...kids) { this.children.push(...kids) } }
  const listenerOn = (prefix) => ({ addEventListener: (type, listener) => listeners.set(`${prefix}:${type}`, listener) })
  const input = new Focusable()
  input.value = ''
  input.addEventListener = (type, listener) => listeners.set(`input:${type}`, listener)
  const links = Array.from({ length: 8 }, () => new FakeAnchor())
  const list = {
    ...listenerOn('list'),
    scrollTop: 100,
    rows: links.map((a) => ({ children: [a] })),
    get children() { return this.rows },
    anchors() { return this.rows.map((row) => row.children[0]) },
    replaceChildren(...rows) { this.rows = [...rows] },
    append(row) { this.rows.push(row) },
    getBoundingClientRect: () => ({ top: 100, bottom: 200 }),
    querySelectorAll() { return this.anchors() },
    querySelector() { return this.anchors()[0] ?? null },
  }
  const status = { textContent: '' }
  const dialog = {
    dataset: { empty: 'No results.', hint: 'Type to search', searching: 'Searching', countOne: '1 result', countOther: '{n} results' },
    open: false,
    addEventListener: (type, listener) => listeners.set(type, listener),
    querySelector: (selector) => ({ form: listenerOn('form'), '[data-search-close]': listenerOn('close') })[selector] ?? null,
    showModal() { this.open = true },
    // The platform queues `close`; a test fires it through listeners.get('close').
    close() { this.open = false },
  }
  const opener = new Focusable()
  opener.addEventListener = (type, listener) => listeners.set(`opener:${type}`, listener)
  document.querySelector = (selector) => ({
    '[data-search-dialog]': dialog,
    '[data-search-input]': input,
    '[data-search-results]': list,
    '[data-search-status]': status,
    '[data-search-open]': opener,
  })[selector] ?? null

  const prev = {
    HTMLElement: globalThis.HTMLElement,
    HTMLAnchorElement: globalThis.HTMLAnchorElement,
    document: globalThis.document,
    location: globalThis.location,
    requestAnimationFrame: globalThis.requestAnimationFrame,
    window: globalThis.window,
  }
  Object.assign(globalThis, {
    HTMLElement: FakeHTMLElement,
    HTMLAnchorElement: FakeAnchor,
    document,
    location: { href: 'https://example.test/', origin: 'https://example.test' },
    requestAnimationFrame: (callback) => frames.push(callback),
    window: { clearTimeout, setTimeout },
  })
  const cleanup = () => {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete globalThis[k]
      else globalThis[k] = v
    }
  }
  const pagefind = {
    options: async () => {},
    search: async () => ({ results: results.map((data) => ({ data: async () => data })) }),
  }
  mountSearch({ loadModule: async () => pagefind, debounceMs: 0 })
  const settle = () => new Promise((resolve) => setTimeout(resolve, 5))
  return { listeners, document, input, links, list, dialog, opener, status, frames, cleanup, settle }
}

test('ArrowUp from the search input focuses the last result', async () => {
  const { listeners, document, input, links, cleanup } = await searchHarness()
  try {
    document.activeElement = input
    let prevented = false
    listeners.get('keydown')({ key: 'ArrowUp', preventDefault: () => { prevented = true } })

    assert.equal(prevented, true)
    assert.equal(document.activeElement, links.at(-1))
  } finally {
    cleanup()
  }
})

test('Enter in the search field moves to the first result and keeps the dialog open', async () => {
  const results = [
    { url: '/lessons/4-attention/4-2-scaled-dot-product/', excerpt: 'how <mark>attention</mark> weighs', meta: { title: 'Attention' } },
    { url: '//evil.test/x', excerpt: '<mark>attention</mark>', meta: { title: 'Elsewhere' } },
  ]
  const { listeners, document, input, list, dialog, opener, status, cleanup, settle } = await searchHarness({ results })
  try {
    opener.focus()
    listeners.get('opener:click')()
    assert.equal(dialog.open, true)
    assert.equal(document.activeElement, input)

    input.value = 'attention'
    listeners.get('input:input')()
    await settle()
    assert.equal(status.textContent, '1 result', 'the protocol-relative result is dropped')
    const [first] = list.anchors()
    assert.equal(first.href, 'https://example.test/lessons/4-attention/4-2-scaled-dot-product/')

    const submit = listeners.get('form:submit')
    assert.ok(submit, 'Enter must be handled before the dialog form can submit')
    let prevented = false
    submit({ preventDefault: () => { prevented = true } })
    assert.equal(prevented, true)
    assert.equal(dialog.open, true)
    assert.equal(document.activeElement, first)

    listeners.get('close:click')()
    assert.equal(dialog.open, false)
    assert.equal(document.activeElement, opener)
  } finally {
    cleanup()
  }
})

test('Escape returns focus in the same keypress, before the queued close event', async () => {
  const { listeners, document, input, dialog, opener, cleanup } = await searchHarness()
  try {
    opener.focus()
    listeners.get('opener:click')()
    assert.equal(document.activeElement, input)
    listeners.get('keydown')({ key: 'Escape', preventDefault: () => {} })
    assert.equal(dialog.open, false)
    assert.equal(document.activeElement, opener)
    input.focus()
    listeners.get('close')()
    assert.equal(document.activeElement, input, 'the queued close event must not move focus a second time')
  } finally {
    cleanup()
  }
})

test('typing leaves the status standing until the debounce settles', async () => {
  const { listeners, input, status, cleanup, settle } = await searchHarness()
  try {
    listeners.get('opener:click')()
    await settle()
    assert.equal(status.textContent, 'Type to search')
    input.value = 'at'
    listeners.get('input:input')()
    await settle()
    assert.equal(status.textContent, 'No results.')
    input.value = 'a'
    listeners.get('input:input')()
    assert.equal(status.textContent, 'No results.', 'a keystroke alone does not rewrite the status')
    await settle()
    assert.equal(status.textContent, 'Type to search')
  } finally {
    cleanup()
  }
})

test('the search result title returns into view after native focus scrolling', async () => {
  const { frames, input, links, list, cleanup } = await searchHarness()
  try {
    const result = links[1]
    result.focus()
    result.rowBounds = { top: 80, bottom: 260 }
    result.titleBounds = { top: 88, bottom: 112 }
    assert.equal(list.scrollTop, 100)
    frames.shift()()
    assert.equal(list.scrollTop, 80)

    result.focus()
    result.rowBounds = { top: 180, bottom: 360 }
    result.titleBounds = { top: 188, bottom: 212 }
    frames.shift()()
    assert.equal(list.scrollTop, 160)

    result.focus()
    input.focus()
    frames.shift()()
    assert.equal(list.scrollTop, 160)
  } finally {
    cleanup()
  }
})

test('scroll wrappers are named focusable regions only while they overflow', () => {
  class FakeHTMLElement {
    constructor(scrollWidth, clientWidth) {
      this.scrollWidth = scrollWidth
      this.clientWidth = clientWidth
      this.dataset = {}
      this.attributes = new Map([['role', 'region'], ['tabindex', '0'], ['aria-label', 'Formula, scrollable']])
    }
    getAttribute(name) { return this.attributes.get(name) ?? null }
    setAttribute(name, value) { this.attributes.set(name, value) }
    removeAttribute(name) { this.attributes.delete(name) }
  }
  const wide = new FakeHTMLElement(900, 320)
  const narrow = new FakeHTMLElement(200, 320)
  let notify
  class ResizeObserver {
    constructor(callback) { notify = callback }
    observe() {}
  }
  const document = {
    querySelectorAll: (selector) => selector === '.katex, .table-scroll, .fig-scroll' ? [wide, narrow] : [],
    addEventListener: () => {},
  }

  mountLesson({ HTMLElement: FakeHTMLElement, ResizeObserver, document })
  notify([{ target: wide }, { target: narrow }])

  assert.equal(wide.getAttribute('role'), 'region')
  assert.equal(wide.getAttribute('tabindex'), '0')
  assert.equal(narrow.getAttribute('role'), null)
  assert.equal(narrow.getAttribute('tabindex'), null)
  assert.equal(narrow.getAttribute('aria-label'), null)

  narrow.clientWidth = 120
  notify([{ target: narrow }])
  assert.equal(narrow.getAttribute('role'), 'region')
  assert.equal(narrow.getAttribute('aria-label'), 'Formula, scrollable')
})

function themeHarness({ stored, setItem }) {
  const listeners = new Map()
  const inputs = ['light', 'auto', 'dark'].map((value) => ({
    value,
    checked: value === 'auto',
    addEventListener: (type, listener) => listeners.set(`${value}:${type}`, listener),
  }))
  const status = { textContent: '', dataset: { message: 'Could not save the theme.' } }
  const attributes = new Map()
  const group = {
    dataset: {},
    querySelectorAll: () => inputs,
    querySelector: () => status,
    removeAttribute: (name) => attributes.delete(name),
    set title(value) { attributes.set('title', value) },
  }
  const root = { dataset: {} }
  const store = new Map(stored === undefined ? [] : [['ldd-theme', stored]])
  const removed = []
  const windowListeners = new Map()
  mountThemeToggle({
    document: { documentElement: root, querySelectorAll: () => [group] },
    localStorage: {
      getItem: (key) => store.get(key) ?? null,
      setItem: (key, value) => { setItem?.(); store.set(key, value) },
      removeItem: (key) => { removed.push(key); store.delete(key) },
    },
    window: {
      addEventListener: (type, listener) => windowListeners.set(type, listener),
      matchMedia: () => ({ matches: true }),
    },
  })
  return { attributes, group, inputs, listeners, removed, root, status, store, windowListeners }
}

// Loading the page writes nothing, so a prerendered page cannot either: every
// reader (pre-paint, this script, the storage event) maps the value to auto.
test('a corrupt stored theme falls back to auto without a write on load', () => {
  const theme = themeHarness({ stored: 'purple' })
  assert.deepEqual(theme.removed, [])
  assert.equal(theme.store.get('ldd-theme'), 'purple')
  assert.equal(theme.root.dataset.theme, undefined)
  assert.deepEqual(theme.inputs.map((input) => input.checked), [false, true, false])
})

test('a theme that cannot be saved still applies and says so', () => {
  const theme = themeHarness({ setItem: () => { throw new Error('blocked') } })
  const dark = theme.inputs[2]
  dark.checked = true
  theme.listeners.get('dark:change')()
  assert.equal(theme.root.dataset.theme, 'dark')
  assert.equal(theme.group.dataset.saveError, 'true')
  assert.equal(theme.status.textContent, 'Could not save the theme.')
  assert.equal(theme.attributes.get('title'), 'Could not save the theme.')
})

test('a theme chosen in another tab is reflected here', () => {
  const theme = themeHarness({ stored: 'light' })
  assert.equal(theme.root.dataset.theme, 'light')
  theme.windowListeners.get('storage')({ key: 'ldd-theme', newValue: 'dark' })
  assert.equal(theme.root.dataset.theme, 'dark')
  assert.deepEqual(theme.inputs.map((input) => input.checked), [false, false, true])
  theme.windowListeners.get('storage')({ key: null, newValue: null })
  assert.equal(theme.root.dataset.theme, undefined)
})

// Track pages, the syllabus, the home catalog and the header count all read
// completion through progress.ts; the lesson page is the only writer.
test('track pages mark only lessons this browser completed', async () => {
  const { markCompleted, showProgressCounts } = await import('../src/lib/progress.ts')
  const rows = ['en:a', 'en:b', 'en:c'].map((key) => ({ dataset: { lessonKey: key } }))
  const output = { textContent: '' }
  const progress = { hidden: true, dataset: { lessonIds: 'a b c', template: '{n} of {m} completed on this device' }, style: { setProperty() {} }, querySelector: () => output }
  const done = new Set(['ldd:complete:en:a', 'ldd:complete:en:c'])
  const storage = { length: 0, key: () => null, getItem: (key) => done.has(key) ? 'true' : null }

  markCompleted(rows, storage)
  showProgressCounts([progress], storage, 'en')

  assert.deepEqual(rows.map((r) => r.dataset.complete), ['true', undefined, 'true'])
  assert.equal(progress.hidden, false)
  assert.equal(output.textContent, '2 of 3 completed on this device')
})

test('track pages stay unmarked when storage is unreadable', async () => {
  const { markCompleted, showProgressCounts } = await import('../src/lib/progress.ts')
  const rows = [{ dataset: { lessonKey: 'en:a' } }]
  const progress = { hidden: true, dataset: { lessonIds: 'a', template: '{n} of {m}' }, style: { setProperty() {} }, querySelector: () => null, textContent: '' }
  const storage = { get length() { throw new Error('blocked') }, key: () => null, getItem: () => { throw new Error('blocked') } }
  markCompleted(rows, storage)
  showProgressCounts([progress], storage, 'en')
  assert.equal(rows[0].dataset.complete, undefined)
  assert.equal(progress.hidden, true)
})

test('mini constellation figures stamp circles only for completed lessons', async () => {
  const { markMiniConstellations } = await import('../src/lib/progress.ts')
  const appended = []
  let removed = 0
  const stale = { remove: () => { removed += 1 } }
  const svg = {
    querySelectorAll: () => [stale],
    appendChild: (node) => appended.push(node),
  }
  const figure = {
    dataset: { m: '0.1 0.2 0.3' },
    style: { getPropertyValue: (name) => (name === '--line' ? '0.5' : '') },
    querySelector: (sel) => (sel === '.constellation__lines' ? svg : { getAttribute: () => 'M10 20 30 40 50 60' }),
  }
  const done = new Set(['ldd:complete:en:0.2'])
  const storage = { getItem: (k) => (done.has(k) ? 'true' : null) }
  markMiniConstellations([figure], storage, 'en', () => {
    const attrs = {}
    return { dataset: {}, setAttribute: (k, v) => { attrs[k] = v }, attrs }
  })
  assert.equal(removed, 1)
  assert.equal(appended.length, 1)
  assert.equal(appended[0].dataset.complete, 'true')
  assert.deepEqual(appended[0].attrs, { cx: '30', cy: '40', r: '2.55' })
})

test('markCompleted injects accessible done note from ancestor data-done-label and honors data-progress-tpl', async () => {
  const { markCompleted, showProgressCounts } = await import('../src/lib/progress.ts')
  const ancestor = { dataset: { doneLabel: 'Completed on this device', progressTpl: ' · {n} of {m} complete' } }
  const appended = []
  let removed = 0
  const rowA = {
    dataset: { k: 'a' },
    closest: (sel) => (sel === '[data-done-label]' ? ancestor : null),
    querySelector: () => null,
    appendChild: (node) => appended.push(node),
  }
  const staleMark = { remove: () => { removed += 1 }, textContent: '' }
  const rowB = {
    dataset: { k: 'b', complete: 'true' },
    closest: (sel) => (sel === '[data-done-label]' ? ancestor : null),
    querySelector: (sel) => (sel === '[data-done-mark]' ? staleMark : null),
    appendChild: () => {},
  }
  const done = new Set(['ldd:complete:en:a'])
  const storage = { length: 0, key: () => null, getItem: (k) => (done.has(k) ? 'true' : null) }
  markCompleted([rowA, rowB], storage, 'en', () => ({ className: '', dataset: {}, textContent: null }))
  assert.equal(appended.length, 1)
  assert.equal(appended[0].className, 'visually-hidden')
  assert.equal(appended[0].dataset.doneMark, 'true')
  assert.equal(appended[0].textContent, 'Completed on this device')
  assert.equal(rowB.dataset.complete, undefined)
  assert.equal(removed, 1)

  const output = { textContent: '' }
  const progress = {
    hidden: true,
    dataset: { lessonIds: 'a b' },
    style: { setProperty() {} },
    closest: (sel) => (sel === '[data-progress-tpl]' ? ancestor : null),
    querySelector: () => output,
  }
  showProgressCounts([progress], storage, 'en')
  assert.equal(progress.hidden, false)
  assert.equal(output.textContent, ' · 1 of 2 complete')

  const outputScoped = { textContent: '' }
  const scopeContainer = {
    dataset: { progressTpl: '{n}/{m}' },
    querySelector: (sel) => (sel === '[data-m]' ? { dataset: { m: 'a b' } } : null),
    querySelectorAll: () => [],
  }
  const scopedProgress = {
    hidden: true,
    dataset: {},
    style: { setProperty() {} },
    closest: (sel) => (sel.includes('.catalog__row') || sel === '[data-progress-tpl]' ? scopeContainer : null),
    querySelector: () => outputScoped,
  }
  showProgressCounts([scopedProgress], storage, 'en')
  assert.equal(scopedProgress.hidden, false)
  assert.equal(outputScoped.textContent, '1/2')
})
