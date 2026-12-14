#!/usr/bin/env node
/**
 * Exhaustive model checking, differential negative controls, and runtime
 * TypeScript trace conformance verification using EveryState (`everystate`).
 *
 * Run via: `pnpm models:check` (requires `node --experimental-strip-types`).
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { initialWebGLStageState, transitionWebGLStage } from '../src/lib/machines/webgl-stage-machine.ts'
import { initialExplorerUIState, transitionExplorerUI } from '../src/lib/machines/explorer-ui-machine.ts'
import { initialThemeState, transitionTheme } from '../src/lib/machines/theme-machine.ts'
import { initialLearningState, transitionLearning } from '../src/lib/machines/learning-machine.ts'
import { initialSearchState, transitionSearch } from '../src/lib/machines/search-machine.ts'

const MODELS_DIR = resolve('docs/models')

function findEverystate() {
  const candidates = [
    process.env.EVERYSTATE_BIN,
    'everystate',
    '/opt/homebrew/bin/everystate',
    '/usr/local/bin/everystate',
  ].filter(Boolean)

  for (const bin of candidates) {
    if (bin.includes('/') && !existsSync(bin)) continue
    const probe = spawnSync(bin, ['--version'], { encoding: 'utf8' })
    if (probe.status === 0) return { bin, version: probe.stdout.trim() }
  }
  throw new Error(
    'everystate CLI not found (set EVERYSTATE_BIN or install everystate on PATH / /opt/homebrew/bin/everystate)',
  )
}

function runEverystate(bin, args, expectedCodes = [0]) {
  const res = spawnSync(bin, args, { encoding: 'utf8' })
  if (!expectedCodes.includes(res.status ?? -1)) {
    throw new Error(
      `everystate ${args.join(' ')} exited ${res.status} (expected ${expectedCodes.join('/')})\n${res.stdout}\n${res.stderr}`,
    )
  }
  return res
}

function writeTrace(dir, name, rows) {
  const path = join(dir, `${name}.jsonl`)
  writeFileSync(path, rows.map((row) => JSON.stringify(row)).join('\n') + '\n', 'utf8')
  return path
}

function traceWebGLStage() {
  let state = initialWebGLStageState(false)
  const snap = (action, params) => ({
    ...(action ? { action } : {}),
    ...(params ? { params } : {}),
    state: {
      phase: state.phase,
      supported: state.supported === null ? 'null' : String(state.supported),
      inView: state.inView,
      visible: state.visible,
      motionPaused: state.motionPaused,
      leaving: state.leaving,
      poisoned: state.poisoned,
      mounted: state.mounted,
      reportedError: state.reportedError,
    },
  })
  const rows = [snap()]
  const step = (action, event, params) => {
    state = transitionWebGLStage(state, event).state
    rows.push(snap(action, params))
  }

  // Real sequence: enter viewport -> probe supported -> load while hidden in closed <details> ->
  // reveal <details> -> pause -> resume -> start nav -> cancel nav -> lose context -> restore -> dispose.
  step('ViewChange', { type: 'VIEW_CHANGE', inView: true, visible: true }, [true, true])
  step('ProbeResult', { type: 'PROBE_RESULT', supported: true }, ['true'])
  step('ViewChange', { type: 'VIEW_CHANGE', inView: true, visible: false }, [true, false])
  step('LoadOk', { type: 'LOAD_OK' })
  assert.equal(state.phase, 'ready')
  assert.equal(state.mounted, false)
  step('ViewChange', { type: 'VIEW_CHANGE', inView: true, visible: true }, [true, true])
  assert.equal(state.phase, 'running')
  assert.equal(state.mounted, true)
  step('SetMotionPaused', { type: 'SET_MOTION_PAUSED', paused: true }, [true])
  assert.equal(state.phase, 'paused')
  step('SetMotionPaused', { type: 'SET_MOTION_PAUSED', paused: false }, [false])
  assert.equal(state.phase, 'running')
  step('NavigateStart', { type: 'NAVIGATE_START' })
  step('NavigateError', { type: 'NAVIGATE_ERROR' })
  assert.equal(state.leaving, false)
  step('ContextLost', { type: 'CONTEXT_LOST' })
  assert.equal(state.phase, 'contextLost')
  step('ContextRestored', { type: 'CONTEXT_RESTORED' })
  assert.equal(state.phase, 'running')
  step('Dispose', { type: 'DISPOSE' })
  assert.equal(state.phase, 'disposed')
  return rows
}

function traceWebGLFailureAfterCanceledNav() {
  let state = initialWebGLStageState(false)
  const snap = (action, params) => ({
    ...(action ? { action } : {}),
    ...(params ? { params } : {}),
    state: {
      phase: state.phase,
      supported: state.supported === null ? 'null' : String(state.supported),
      inView: state.inView,
      visible: state.visible,
      leaving: state.leaving,
      mounted: state.mounted,
      reportedError: state.reportedError,
    },
  })
  const rows = [snap()]
  const step = (action, event, params) => {
    state = transitionWebGLStage(state, event).state
    rows.push(snap(action, params))
  }
  step('NavigateStart', { type: 'NAVIGATE_START' })
  step('NavigateError', { type: 'NAVIGATE_ERROR' })
  step('ViewChange', { type: 'VIEW_CHANGE', inView: true, visible: true }, [true, true])
  step('ProbeResult', { type: 'PROBE_RESULT', supported: true }, ['true'])
  step('LoadFail', { type: 'LOAD_FAIL' })
  assert.equal(state.phase, 'fallback')
  assert.equal(state.reportedError, true)
  return rows
}

function traceExplorerUI() {
  let state = initialExplorerUIState({ componentId: 'c1', selectedPortId: 'c1', layer: 2, contextIdx: 0 })
  const snap = (action, params) => ({
    ...(action ? { action } : {}),
    ...(params ? { params } : {}),
    state: {
      componentId: state.componentId,
      selectedPortId: state.selectedPortId ?? 'none',
      isolated: state.isolated,
      layer: state.layer,
      contextIdx: state.contextIdx,
    },
  })
  const rows = [snap()]
  const step = (action, event, params) => {
    state = transitionExplorerUI(state, event)
    rows.push(snap(action, params))
  }
  step('ToggleIsolate', { type: 'TOGGLE_ISOLATE' })
  assert.equal(state.isolated, true)
  step('SelectPort', { type: 'SELECT_PORT', id: null, isComponent: false }, ['none', false])
  assert.equal(state.isolated, false)
  step('ToggleIsolate', { type: 'TOGGLE_ISOLATE' })
  assert.equal(state.isolated, false)
  step('SelectComponent', { type: 'SELECT_COMPONENT', id: 'c2', hasPort: true }, ['c2', true])
  step('ToggleIsolate', { type: 'TOGGLE_ISOLATE' })
  step('SetLayer', { type: 'SET_LAYER', layer: 3 }, [3])
  step('SetLayer', { type: 'SET_LAYER', layer: 64 }, [64])
  assert.equal(state.layer, 63)
  step('SetContextIdx', { type: 'SET_CONTEXT_IDX', contextIdx: 5 }, [5])
  assert.equal(state.contextIdx, 4)
  step('Reset', { type: 'RESET', defaultComponentId: 'c1' })
  assert.equal(state.isolated, false)
  return rows
}

function traceThemeMachine() {
  let state = initialThemeState(false)
  const snap = (action, params) => ({
    ...(action ? { action } : {}),
    ...(params ? { params } : {}),
    state: {
      mode: state.mode,
      systemDark: state.systemDark,
      saveFailed: state.saveFailed,
      wroteOnLoad: false,
    },
  })
  const rows = [snap()]
  const step = (action, event, params) => {
    state = transitionTheme(state, event)
    rows.push(snap(action, params))
  }
  step('HandleInit', { type: 'INIT', stored: 'purple', systemDark: true }, ['corrupt', true])
  assert.equal(state.mode, 'auto')
  step('SetMode', { type: 'SET_MODE', mode: 'dark' }, ['dark'])
  step('StorageResult', { type: 'STORAGE_RESULT', ok: false }, [false])
  assert.equal(state.saveFailed, true)
  step('SetMode', { type: 'SET_MODE', mode: 'light' }, ['light'])
  step('StorageResult', { type: 'STORAGE_RESULT', ok: true }, [true])
  step('SystemChange', { type: 'SYSTEM_CHANGE', systemDark: false }, [false])
  return rows
}

function traceSearchMachine() {
  let state = initialSearchState()
  let input = ''
  let timer = 0
  let listSeq = 0
  let pf = 0
  let ip = 0
  const mapSt = () => ({
    open: state.open,
    ik: state.index.kind,
    ia: state.index.kind === 'loading' ? state.index.attempt : state.index.attempts,
    qk: state.query.kind,
    qt: 'query' in state.query ? state.query.query : '',
    qs: 'seq' in state.query ? state.query.seq : 0,
    seq: state.seq,
  })
  const snap = (action, params) => ({
    ...(action ? { action } : {}),
    ...(params ? { params } : {}),
    state: { st: mapSt(), input, timer, listSeq, pf, ip, syncFail: false },
  })
  const apply = (action, event, params) => {
    const res = transitionSearch(state, event)
    state = res.state
    for (const eff of res.effects) {
      if (eff.type === 'CANCEL_DEBOUNCE') timer = 0
      else if (eff.type === 'SCHEDULE_DEBOUNCE') timer = eff.seq
      else if (eff.type === 'CLEAR_RESULTS') listSeq = 0
      else if (eff.type === 'LOAD_INDEX') ip = eff.attempt
    }
    rows.push(snap(action, params))
  }
  const rows = [snap()]
  apply('UserOpen', { type: 'OPEN', inputValue: input })
  input = 'ab'
  apply('UserType', { type: 'INPUT', inputValue: 'ab' }, ['ab'])
  const fireSeq = timer
  timer = 0
  apply('DebounceFire', { type: 'DEBOUNCE_FIRED', inputValue: input, seq: fireSeq })
  pf = 1
  apply('LoadOk', { type: 'INDEX_LOADED', attempt: 1 }, [1])
  rows.push({ action: 'Browser' })
  listSeq = fireSeq
  apply('Browser', { type: 'QUERY_SUCCEEDED', seq: fireSeq, count: 1 })
  apply('UserSubmit', { type: 'SUBMIT', inputValue: input })
  apply('UserClose', { type: 'CLOSE' })
  assert.equal(state.open, false)
  assert.equal(state.query.kind, 'results')
  return rows
}

function traceLearningCompletion() {
  const LONG = 'These sixteen words make the response long enough to satisfy both learning requirements right now.'
  let sTB = true
  let sQuiz = false
  let sComplete = false
  let sLast = false
  let prerendering = true
  let lesson = initialLearningState(true)
  let tbDs = false
  let otherTab = 0

  const snap = (action, pc, params) => ({
    ...(action ? { action } : {}),
    ...(params ? { params } : {}),
    state: {
      sTB,
      sQuiz,
      sComplete,
      sLast,
      prerendering,
      pc,
      tbDs,
      lTB: lesson.teachBackValid,
      lQuiz: lesson.quizCorrect,
      active: !lesson.prerendering,
      prerenderWrite: false,
      otherTab,
    },
  })
  const rows = [snap(undefined, 'bootTB')]

  // BootTB
  tbDs = sTB
  rows.push(snap('BootTB', 'bootLesson'))
  // BootLesson (while prerendering: stores nothing)
  lesson = transitionLearning(lesson, {
    type: 'HYDRATE',
    teachBackText: tbDs ? LONG : '',
    quizCorrect: sQuiz,
    prerendering,
  }).state
  rows.push(snap('BootLesson', 'idle'))

  // Another tab solves the quiz while this tab is still prerendered.
  sQuiz = true
  sComplete = sTB && sQuiz
  otherTab += 1
  rows.push(snap('OtherTab', 'idle', [true, true]))

  // Reader clicks to activate.
  prerendering = false
  rows.push(snap('Activate', 'actTB'))

  // TeachBack prerenderingchange event fires before Lesson's own listener;
  // Lesson is still inactive so `removeComplete` is suppressed.
  tbDs = sTB
  const tbRes = transitionLearning(lesson, { type: 'TEACH_BACK_INPUT', text: LONG })
  lesson = tbRes.state
  assert.equal(tbRes.effects.length, 0)
  rows.push(snap('ActTB', 'actLesson'))

  // Lesson prerenderingchange listener activates and reads latest quiz state.
  const actRes = transitionLearning(lesson, {
    type: 'HYDRATE',
    teachBackText: LONG,
    quizCorrect: sQuiz,
    prerendering: false,
  })
  lesson = actRes.state
  sLast = actRes.effects.includes('writeLast')
  sComplete = lesson.complete
  assert.equal(sComplete, true)
  rows.push(snap('ActLesson', 'idle'))

  // Learner types too-short teach-back -> completion cleanly withdrawn.
  sTB = false
  tbDs = false
  const editRes = transitionLearning(lesson, { type: 'TEACH_BACK_INPUT', text: 'short' })
  lesson = editRes.state
  sComplete = lesson.complete
  assert.equal(sComplete, false)
  rows.push(snap('TypeTB', 'idle', [false]))

  return rows
}

const { bin, version } = findEverystate()
const passingSpecs = [
  ['LessonCompletion.tla', 'LessonCompletion.cfg'],
  ['SearchMachine.tla', 'SearchMachine.small.cfg'],
  ['WebGLStage.tla', 'WebGLStage.cfg'],
  ['ExplorerUI.tla', 'ExplorerUI.cfg'],
  ['ThemeMachine.tla', 'ThemeMachine.cfg'],
]
const negativeControls = [
  ['LessonCompletion.tla', 'LessonCompletion.bug.cfg'],
  ['WebGLStage.tla', 'WebGLStage.bug.cfg'],
  ['ExplorerUI.tla', 'ExplorerUI.bug.cfg'],
  ['ThemeMachine.tla', 'ThemeMachine.bug.cfg'],
]

for (const [spec, cfg] of passingSpecs) {
  runEverystate(bin, ['-workers', 'auto', '-config', join(MODELS_DIR, cfg), join(MODELS_DIR, spec)], [0])
}
for (const [spec, cfg] of negativeControls) {
  runEverystate(bin, ['-workers', 'auto', '-config', join(MODELS_DIR, cfg), join(MODELS_DIR, spec)], [12, 13])
}

const traceDir = mkdtempSync(join(tmpdir(), 'ldd-traces-'))
try {
  const conformanceCases = [
    ['WebGLStage.tla', 'WebGLStage.cfg', 'webgl-lifecycle', traceWebGLStage()],
    ['WebGLStage.tla', 'WebGLStage.cfg', 'webgl-canceled-nav', traceWebGLFailureAfterCanceledNav()],
    ['ExplorerUI.tla', 'ExplorerUI.cfg', 'explorer-ui', traceExplorerUI()],
    ['ThemeMachine.tla', 'ThemeMachine.cfg', 'theme', traceThemeMachine()],
    ['LessonCompletion.tla', 'LessonCompletion.cfg', 'lesson-completion', traceLearningCompletion()],
    ['SearchMachine.tla', 'SearchMachine.small.cfg', 'search', traceSearchMachine()],
  ]
  for (const [spec, cfg, name, rows] of conformanceCases) {
    const traceFile = writeTrace(traceDir, name, rows)
    runEverystate(
      bin,
      ['conform', '-config', join(MODELS_DIR, cfg), '-trace', traceFile, join(MODELS_DIR, spec)],
      [0],
    )
  }
} finally {
  rmSync(traceDir, { recursive: true, force: true })
}

console.log(
  `models:check PASS — ${version}: ${passingSpecs.length} specs verified, ${negativeControls.length} bug controls rejected, 6 TS reducer traces conformed`,
)
