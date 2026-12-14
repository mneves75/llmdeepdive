import type { Lens } from './explorer-data'
import type { Locale } from './i18n'
import {
  initialExplorerUIState,
  transitionExplorerUI,
  type ExplorerUIEvent,
  type ExplorerUIState,
} from './machines/explorer-ui-machine'
import type { ExplorerComponentSpec, ExplorerStageHandle } from './explorer-stage'

type Cleanup = () => void

function isStringArray4(v: unknown): v is [string, string, string, string] {
  return Array.isArray(v) && v.length === 4 && v.every((x) => typeof x === 'string')
}

function isLenses(v: unknown): v is Record<Lens, string> {
  if (typeof v !== 'object' || v === null) return false
  const rec = v as Record<string, unknown>
  return (['math', 'compare', 'animation', 'failure', 'context'] as const).every((k) => typeof rec[k] === 'string')
}

function parseComponents(raw: string | undefined): ExplorerComponentSpec[] {
  if (!raw) return []
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return []
  }
  if (!Array.isArray(parsed)) return []
  const out: ExplorerComponentSpec[] = []
  for (const item of parsed) {
    if (typeof item !== 'object' || item === null) continue
    const rec = item as Record<string, unknown>
    if (
      typeof rec.id === 'string' &&
      typeof rec.name === 'string' &&
      typeof rec.system === 'string' &&
      typeof rec.tagline === 'string' &&
      typeof rec.summary === 'string' &&
      isStringArray4(rec.facts) &&
      isLenses(rec.lenses)
    ) {
      out.push({
        id: rec.id,
        name: rec.name,
        system: rec.system,
        tagline: rec.tagline,
        summary: rec.summary,
        facts: rec.facts,
        lenses: rec.lenses,
      })
    }
  }
  return out
}

/**
 * Lightweight Anatomy Explorer controller: handles component panel selection
 * eagerly while deferring WebGL stage setup and Three.js bundles behind view
 * intersection or stage interaction.
 */
export function mountExplorer(root: HTMLElement): Cleanup {
  const components = parseComponents(root.dataset.components)
  const locale = (root.dataset.locale ?? 'en') as Locale
  const canvas = root.querySelector<HTMLCanvasElement>('[data-stage-canvas]')
  const wrap = root.querySelector<HTMLElement>('.stage__canvas-wrap')
  const poster = root.querySelector<HTMLElement>('[data-poster]')
  const noWebgl = root.querySelector<HTMLElement>('[data-nowebgl]')
  const isolateBtn = root.querySelector<HTMLButtonElement>('[data-tool="isolate"]')
  const resetBtn = root.querySelector<HTMLButtonElement>('[data-tool="reset"]')
  const rotate = root.querySelector<HTMLInputElement>('[data-tool="motion"]')

  const setStageControlsEnabled = (enabled: boolean): void => {
    if (isolateBtn) isolateBtn.disabled = !enabled
    if (resetBtn) resetBtn.disabled = !enabled
    if (rotate) rotate.disabled = !enabled
  }
  setStageControlsEnabled(false)

  const initialComponentId =
    root.querySelector<HTMLElement>('[data-component][aria-current="true"]')?.dataset.component ??
    components[0]?.id ??
    ''
  let uiState: ExplorerUIState = initialExplorerUIState({
    componentId: initialComponentId,
    selectedPortId: initialComponentId || null,
  })

  const cleanups: Cleanup[] = []
  let stageHandle: ExplorerStageHandle | null = null
  let loadedMount: (typeof import('./explorer-stage'))['mountExplorerStage'] | null = null
  let stageRequested = false
  let stageSeen = false
  let leaving = false
  let poisoned = false
  let disposed = false

  const syncDetailPanel = (id: string): void => {
    const c = components.find((item) => item.id === id)
    if (!c) return
    const set = (sel: string, value: string): void => {
      const el = root.querySelector<HTMLElement>(sel)
      if (el) el.textContent = value
    }
    set('[data-detail-port]', String(components.indexOf(c) + 1))
    set('[data-detail-system]', c.system)
    set('[data-detail-name]', c.name)
    set('[data-detail-tagline]', c.tagline)
    set('[data-detail-summary]', c.summary)
    set('[data-fact-params]', c.facts[0])
    set('[data-fact-cost]', c.facts[1])
    set('[data-fact-introduced]', c.facts[2])
    set('[data-fact-variants]', c.facts[3])
    for (const lens of root.querySelectorAll<HTMLElement>('[data-lens]')) {
      const lensKey = lens.dataset.lens as Lens | undefined
      if (lensKey) lens.textContent = c.lenses[lensKey]
    }
    const cta = root.querySelector<HTMLAnchorElement>('[data-detail-cta]')
    const href = root.querySelector<HTMLElement>(`[data-component="${id}"]`)?.dataset.lessonHref
    if (cta && href) cta.href = href
    for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-component]')) {
      btn.setAttribute('aria-current', btn.dataset.component === id ? 'true' : 'false')
    }
  }

  const dispatchUI = (event: ExplorerUIEvent, syncStage = true): void => {
    const prevComponent = uiState.componentId
    uiState = transitionExplorerUI(uiState, event)
    if (uiState.componentId !== prevComponent || event.type === 'RESET') {
      syncDetailPanel(uiState.componentId)
    }
    if (syncStage) stageHandle?.syncStage(uiState)
  }

  for (const link of root.querySelectorAll<HTMLAnchorElement>('a[data-component]')) {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = link.className
    button.dataset.component = link.dataset.component
    button.dataset.lessonHref = link.pathname
    button.setAttribute('aria-current', String(link.dataset.component === uiState.componentId))
    const wasFocused = document.activeElement === link
    button.append(...link.childNodes)
    link.replaceWith(button)
    if (wasFocused) button.focus({ preventScroll: true })
  }
  for (const btn of root.querySelectorAll<HTMLButtonElement>('button[data-component]')) {
    const onClick = (): void => {
      const id = btn.dataset.component ?? ''
      if (!components.some((item) => item.id === id)) return
      dispatchUI({ type: 'SELECT_COMPONENT', id, hasPort: true })
    }
    btn.addEventListener('click', onClick)
    cleanups.push(() => btn.removeEventListener('click', onClick))
  }

  if (canvas) {
    const target = wrap ?? canvas
    const triggerCleanups: Cleanup[] = []
    let io: IntersectionObserver | null = null
    const mountLoadedStage = (): void => {
      if (disposed || leaving || stageHandle || !loadedMount) return
      stageHandle = loadedMount({
        root,
        canvas,
        components,
        locale,
        getUIState: () => uiState,
        dispatchUI,
        syncDetailPanel,
        setStageControlsEnabled,
      })
    }
    const bootStage = (): void => {
      stageSeen = true
      if (stageRequested || disposed || leaving) return
      stageRequested = true
      io?.disconnect()
      while (triggerCleanups.length) triggerCleanups.pop()?.()
      void import('./explorer-stage')
        .then(({ mountExplorerStage }) => {
          if (disposed) return
          loadedMount = mountExplorerStage
          mountLoadedStage()
        })
        .catch((error: unknown) => {
          if (disposed) return
          if (leaving) {
            poisoned = true
            return
          }
          setStageControlsEnabled(false)
          if (poster) poster.hidden = false
          canvas.hidden = true
          if (noWebgl) noWebgl.hidden = false
          console.error('[explorer] 3D stage failed to start:', error)
        })
    }

    const navigation = (window as Window & { navigation?: EventTarget }).navigation ?? null
    interface NavigateEventFields {
      destination: { sameDocument: boolean }
      downloadRequest: unknown
    }
    const onNavigate = (event: Event): void => {
      const { destination, downloadRequest } = event as unknown as NavigateEventFields
      if (!destination.sameDocument && downloadRequest === null) leaving = true
    }
    const onNavigateError = (): void => {
      leaving = false
      mountLoadedStage()
      if (stageSeen && !stageRequested) bootStage()
    }
    const onPageshow = (event: PageTransitionEvent): void => {
      leaving = false
      if (event.persisted && poisoned) {
        location.reload()
        return
      }
      mountLoadedStage()
      if (stageSeen && !stageRequested) bootStage()
    }
    navigation?.addEventListener('navigate', onNavigate)
    navigation?.addEventListener('navigateerror', onNavigateError)
    window.addEventListener('pageshow', onPageshow)
    cleanups.push(() => {
      navigation?.removeEventListener('navigate', onNavigate)
      navigation?.removeEventListener('navigateerror', onNavigateError)
      window.removeEventListener('pageshow', onPageshow)
    })

    for (const el of [target, isolateBtn, resetBtn, rotate]) {
      if (!el) continue
      el.addEventListener('pointerdown', bootStage, { once: true })
      el.addEventListener('click', bootStage, { once: true })
      triggerCleanups.push(() => {
        el.removeEventListener('pointerdown', bootStage)
        el.removeEventListener('click', bootStage)
      })
    }

    if (typeof IntersectionObserver === 'undefined') {
      bootStage()
    } else {
      io = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) bootStage()
        },
        { rootMargin: '0px', threshold: 0.25 },
      )
      io.observe(target)
      cleanups.push(() => io?.disconnect())
    }
    cleanups.push(() => {
      while (triggerCleanups.length) triggerCleanups.pop()?.()
    })
  }

  return () => {
    disposed = true
    stageHandle?.dispose()
    stageHandle = null
    loadedMount = null
    for (const fn of cleanups.splice(0)) fn()
  }
}
