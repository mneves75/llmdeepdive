import {
  initialWebGLStageState,
  transitionWebGLStage,
  type WebGLStageEffect,
  type WebGLStageEvent,
} from './webgl-stage-machine.ts'

export interface StageControllerHandle {
  pause?: () => void
  resume?: () => void
  dispose: () => void
}

export interface StageDriverOptions<TModules> {
  observeTarget: Element
  sizeTarget?: Element
  canvas: HTMLCanvasElement
  isWebGLAvailable: () => boolean
  loadModules: () => Promise<TModules>
  mount: (modules: TModules, paused: boolean) => StageControllerHandle | null
  onRestorePoster: () => void
  onNoWebgl: () => void
  onError: (error: unknown) => void
  initialPaused?: boolean
  observerOptions?: IntersectionObserverInit
}

export interface StageDriver {
  setMotionPaused: (paused: boolean) => void
  dispose: () => void
}

function isPrerendering(): boolean {
  return (document as Document & { prerendering?: boolean }).prerendering === true
}

function elementVisible(element: Element): boolean {
  if (isPrerendering()) return false
  if (element.closest('details:not([open])')) return false
  const rect = element.getBoundingClientRect()
  return rect.width > 0 && rect.height > 0
}

export function driveWebGLStage<TModules>(opts: StageDriverOptions<TModules>): StageDriver {
  const sizeTarget = opts.sizeTarget ?? opts.observeTarget
  let state = initialWebGLStageState(Boolean(opts.initialPaused))
  let inView = false
  let loadedModules: TModules | null = null
  let handle: StageControllerHandle | null = null
  let lastError: unknown = null
  const cleanups: Array<() => void> = []

  const on = (target: EventTarget | null, type: string, listener: EventListener): void => {
    if (!target) return
    target.addEventListener(type, listener)
    cleanups.push(() => target.removeEventListener(type, listener))
  }

  const runEffect = (effect: WebGLStageEffect): void => {
    switch (effect) {
      case 'probe': {
        const supported = opts.isWebGLAvailable()
        if (!supported) dispatch({ type: 'PROBE_RESULT', supported: false })
        else dispatch({ type: 'PROBE_RESULT', supported: true })
        break
      }
      case 'startLoad': {
        opts
          .loadModules()
          .then((modules) => {
            loadedModules = modules
            dispatch({ type: 'LOAD_OK' })
          })
          .catch((error: unknown) => {
            lastError = error
            dispatch({ type: 'LOAD_FAIL' })
          })
        break
      }
      case 'mount': {
        if (!loadedModules || handle) break
        try {
          handle = opts.mount(loadedModules, state.motionPaused)
        } catch (error: unknown) {
          loadedModules = null
          lastError = error
          dispatch({ type: 'MOUNT_FAIL' })
        }
        break
      }
      case 'pauseRender':
        handle?.pause?.()
        break
      case 'resumeRender':
        handle?.resume?.()
        break
      case 'showNoWebgl':
        opts.onNoWebgl()
        break
      case 'restorePoster':
        opts.onRestorePoster()
        break
      case 'reportError':
        opts.onError(lastError)
        break
      case 'reloadPage':
        location.reload()
        break
      case 'disposeStage':
        handle?.dispose()
        handle = null
        loadedModules = null
        break
    }
  }

  const queue: WebGLStageEvent[] = []
  let flushing = false
  const dispatch = (event: WebGLStageEvent): void => {
    queue.push(event)
    if (flushing) return
    flushing = true
    try {
      while (queue.length > 0) {
        const current = queue.shift()!
        const next = transitionWebGLStage(state, current)
        state = next.state
        for (const effect of next.effects) runEffect(effect)
      }
    } finally {
      flushing = false
    }
  }

  const syncView = (): void => {
    dispatch({ type: 'VIEW_CHANGE', inView, visible: elementVisible(sizeTarget) })
  }

  if (isPrerendering()) {
    document.addEventListener('prerenderingchange', syncView, { once: true })
    cleanups.push(() => document.removeEventListener('prerenderingchange', syncView))
  }

  const io = new IntersectionObserver(
    (entries) => {
      inView = entries.some((entry) => entry.isIntersecting)
      syncView()
    },
    opts.observerOptions ?? { rootMargin: '200px' },
  )
  io.observe(opts.observeTarget)
  cleanups.push(() => io.disconnect())

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => syncView())
    ro.observe(sizeTarget)
    cleanups.push(() => ro.disconnect())
  }

  const details = sizeTarget.closest('details')
  if (details) on(details, 'toggle', syncView)

  const navigation = (window as Window & { navigation?: EventTarget }).navigation ?? null
  interface NavigateEventFields {
    destination: { sameDocument: boolean }
    downloadRequest: unknown
  }
  on(navigation, 'navigate', (event) => {
    const { destination, downloadRequest } = event as unknown as NavigateEventFields
    if (!destination.sameDocument && downloadRequest === null) dispatch({ type: 'NAVIGATE_START' })
  })
  on(navigation, 'navigateerror', () => dispatch({ type: 'NAVIGATE_ERROR' }))
  on(window, 'pageshow', (event) => {
    dispatch({ type: 'PAGESHOW', persisted: (event as PageTransitionEvent).persisted })
  })
  on(opts.canvas, 'webglcontextlost', (event) => {
    event.preventDefault()
    dispatch({ type: 'CONTEXT_LOST' })
  })
  on(opts.canvas, 'webglcontextrestored', () => dispatch({ type: 'CONTEXT_RESTORED' }))

  return {
    setMotionPaused: (paused: boolean) => dispatch({ type: 'SET_MOTION_PAUSED', paused }),
    dispose: () => {
      while (cleanups.length) cleanups.pop()?.()
      dispatch({ type: 'DISPOSE' })
    },
  }
}
