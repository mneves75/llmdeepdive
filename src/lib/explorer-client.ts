import { COMPONENTS, factText, lensText, type Lens } from './explorer-data'
import type { Locale } from './i18n'
import {
  initialExplorerUIState,
  transitionExplorerUI,
  type ExplorerUIEvent,
  type ExplorerUIState,
} from './machines/explorer-ui-machine'
import { driveWebGLStage } from './machines/stage-driver'
import { readDisplayFont, readPalette, type ScenePalette } from './three/palette'
import { isWebGLAvailable } from './three/webgl'
import { floatingCalloutLeft } from './callout-placement'
import { TapGesture } from './tap-gesture'

/**
 * Client wiring for the Anatomy Explorer.
 *
 * Driven by two explicit state machines:
 * - `driveWebGLStage` (`webgl-stage-machine.ts`) for lazy Three.js loading,
 *   visibility gating, navigation-abort recovery, and poster fallback.
 * - `transitionExplorerUI` (`explorer-ui-machine.ts`) for component/port
 *   selection and isolate constraints.
 */

type Cleanup = () => void

interface StageBundle {
  stage: import('./three/stage').Stage
  markers: import('./three/markers').MarkerLayer
  scene: import('./three/scenes/transformer').TransformerScene
  remeasure: () => void
  syncStage: (ui: ExplorerUIState) => void
}

/** Below this stage width labels dock instead of floating beside the model. */
const PIN_MIN_WIDTH = 640
const LEADER_RISE = 26
const LEADER_RUN = 22
const EDGE = 8

/** Waits for the display face so port numerals are not baked in a fallback. */
async function fontReady(font: string): Promise<void> {
  if (!('fonts' in document)) return
  const { promise, resolve } = Promise.withResolvers<void>()
  const timer = setTimeout(resolve, 1200)
  document.fonts.load(`700 64px ${font}`).then(
    () => {
      clearTimeout(timer)
      resolve()
    },
    () => {
      clearTimeout(timer)
      resolve()
    },
  )
  await promise
}

export function mountExplorer(root: HTMLElement): Cleanup {
  const locale = (root.dataset.locale ?? 'en') as Locale
  const clearedAnnotation = locale === 'pt-br'
    ? 'Nenhuma porta selecionada. Use as setas para percorrer as portas.'
    : 'No port selected. Use the arrow keys to move between ports.'
  const canvas = root.querySelector<HTMLCanvasElement>('[data-stage-canvas]')
  const poster = root.querySelector<HTMLElement>('[data-poster]')
  const noWebgl = root.querySelector<HTMLElement>('[data-nowebgl]')
  const callout = root.querySelector<HTMLElement>('[data-callout]')
  const calloutLabel = root.querySelector<HTMLElement>('[data-callout-label]')
  const calloutDetail = root.querySelector<HTMLElement>('[data-callout-detail]')
  const annotations = root.querySelector<HTMLElement>('#specimen-annotations')
  const field = root.querySelector<HTMLElement>('.stage__field') ?? root
  const wrap = root.querySelector<HTMLElement>('.stage__canvas-wrap')
  const key = root.querySelector<HTMLElement>('[data-layer-key]')
  const keyItems = [...(key?.querySelectorAll<HTMLElement>('[data-layer-anchor]') ?? [])]
  const leader = (id: string): SVGPathElement | null => root.querySelector<SVGPathElement>(`[data-leader="${id}"]`)
  const selectLeader = leader('select')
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
    COMPONENTS[0]?.id ??
    ''
  let uiState = initialExplorerUIState({
    componentId: initialComponentId,
    selectedPortId: initialComponentId || null,
  })

  const cleanups: Cleanup[] = []
  let activeBundle: StageBundle | null = null

  const on = <K extends keyof HTMLElementEventMap>(
    target: EventTarget | null,
    type: K | string,
    handler: EventListenerOrEventListenerObject,
    list: Cleanup[] = cleanups,
  ): void => {
    if (!target) return
    target.addEventListener(type, handler)
    list.push(() => target.removeEventListener(type, handler))
  }

  function showCallout(spec: { id: string; label: string; detail: string } | null): void {
    if (!callout || !calloutLabel || !calloutDetail) return
    if (!spec) {
      callout.hidden = true
      selectLeader?.setAttribute('d', '')
      if (annotations) annotations.textContent = clearedAnnotation
      return
    }
    const component = COMPONENTS.find((item) => item.id === spec.id)
    const label = component?.name[locale] ?? spec.label
    const detail = component?.tagline[locale] ?? spec.detail
    calloutLabel.textContent = label
    calloutDetail.textContent = detail
    callout.hidden = false
    activeBundle?.remeasure()
    if (annotations) annotations.textContent = `${label}. ${detail}`
  }

  const syncDetailPanel = (id: string): void => {
    const c = COMPONENTS.find((item) => item.id === id)
    if (!c) return

    const set = (sel: string, value: string): void => {
      const el = root.querySelector<HTMLElement>(sel)
      if (el) el.textContent = value
    }
    set('[data-detail-port]', String(COMPONENTS.indexOf(c) + 1))
    set('[data-detail-system]', c.system[locale])
    set('[data-detail-name]', c.name[locale])
    set('[data-detail-tagline]', c.tagline[locale])
    set('[data-detail-summary]', c.summary[locale])
    set('[data-fact-params]', factText(c, 'params', locale))
    set('[data-fact-cost]', factText(c, 'cost', locale))
    set('[data-fact-introduced]', factText(c, 'introduced', locale))
    set('[data-fact-variants]', factText(c, 'variants', locale))
    for (const lens of root.querySelectorAll<HTMLElement>('[data-lens]')) {
      const lensKey = lens.dataset.lens as Lens | undefined
      if (lensKey) lens.textContent = lensText(c, lensKey, locale)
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
    if (syncStage) activeBundle?.syncStage(uiState)
  }

  // Upgrade index links to panel buttons once selection logic is ready.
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
    on(btn, 'click', () => {
      const id = btn.dataset.component ?? ''
      if (!COMPONENTS.some((item) => item.id === id)) return
      dispatchUI({ type: 'SELECT_COMPONENT', id, hasPort: true })
    })
  }

  if (!canvas) {
    return () => {
      for (const fn of cleanups.splice(0)) fn()
    }
  }

  const restorePoster = (): void => {
    activeBundle = null
    setStageControlsEnabled(false)
    if (poster) poster.hidden = false
    canvas.hidden = true
  }

  interface LoadedExplorerModules {
    stageMod: typeof import('./three/stage')
    markersMod: typeof import('./three/markers')
    transformerMod: typeof import('./three/scenes/transformer')
    palette: ScenePalette
    font: string
  }

  const driver = driveWebGLStage<LoadedExplorerModules>({
    observeTarget: wrap ?? canvas,
    sizeTarget: wrap ?? canvas,
    canvas,
    isWebGLAvailable,
    initialPaused: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    loadModules: async () => {
      const [stageMod, markersMod, transformerMod] = await Promise.all([
        import('./three/stage'),
        import('./three/markers'),
        import('./three/scenes/transformer'),
      ])
      const palette = readPalette(field)
      const font = readDisplayFont(field)
      await fontReady(font)
      return { stageMod, markersMod, transformerMod, palette, font }
    },
    mount: ({ stageMod, markersMod, transformerMod, palette, font }) => {
      const { Stage } = stageMod
      const { MarkerLayer } = markersMod
      const { TransformerScene, transformerMarkers, deckSilhouette, instrumentSpan } = transformerMod

      if (poster) poster.hidden = true
      canvas.hidden = false

      const mountCleanups: Cleanup[] = []
      let stage: import('./three/stage').Stage | null = null
      let markers: import('./three/markers').MarkerLayer | null = null

      try {
        stage = new Stage({ canvas, palette })
        const scene = new TransformerScene(palette)
        stage.mount(scene)

        const hex = (value: number): string => `#${value.toString(16).padStart(6, '0')}`
        markers = new MarkerLayer(stage.camera, {
          porcelain: hex(palette.ink),
          ink: hex(palette.plate),
          reticle: hex(palette.reticle),
          font,
        })
        markers.set(transformerMarkers())
        stage.scene.add(markers.group)

        let calloutSize = { width: 0, height: 0 }
        let keySizes = keyItems.map(() => ({ width: 0, height: 0 }))
        const measureLabels = (): void => {
          if (callout && !callout.hidden) {
            calloutSize = { width: callout.offsetWidth, height: callout.offsetHeight }
          }
          keySizes = keyItems.map((item) => ({ width: item.offsetWidth, height: item.offsetHeight }))
        }

        function pinKey(pinned: boolean): void {
          if (!key) return
          key.hidden = !pinned
          if (pinned) return
          for (const item of keyItems) item.style.transform = ''
          for (const item of keyItems) leader(item.dataset.layerAnchor ?? '')?.setAttribute('d', '')
        }

        stage.onResize = (_w, h) => {
          markers?.setViewport(h)
          pinKey(canvas.clientWidth >= PIN_MIN_WIDTH)
          measureLabels()
        }
        markers.setViewport(canvas.clientHeight)

        const activeStage = stage
        const activeMarkers = markers
        const positionLabels = (): void => {
          const width = canvas.clientWidth
          const height = canvas.clientHeight
          if (!(width > 0 && height > 0)) return

          if (key && !key.hidden) {
            let floor = EDGE
            const rows = keyItems
              .map((item, index) => ({
                item,
                index,
                edge: deckSilhouette(activeStage.camera, item.dataset.layerAnchor ?? '', width, height),
              }))
              .toSorted((left, right) => left.edge.y - right.edge.y)
            for (const { item, index, edge } of rows) {
              const size = keySizes[index] ?? { width: 0, height: 0 }
              const top = Math.max(floor, Math.min(edge.y - size.height / 2, height - size.height - EDGE))
              floor = top + size.height + 4
              const x = Math.max(EDGE, Math.min(edge.x - 36 - size.width, width * 0.3 - size.width))
              item.style.transform = `translate3d(${x.toFixed(1)}px, ${top.toFixed(1)}px, 0)`
              const from = x + size.width + 4
              const y = top + size.height / 2
              leader(item.dataset.layerAnchor ?? '')?.setAttribute(
                'd',
                edge.x - from > 6
                  ? `M${from.toFixed(1)} ${y.toFixed(1)}H${(edge.x - 10).toFixed(1)}L${edge.x.toFixed(1)} ${edge.y.toFixed(1)}`
                  : '',
              )
            }
          }

          if (!callout || callout.hidden || !activeMarkers.selected) return
          const pos = activeMarkers.screenPosition(activeMarkers.selected, width, height)
          if (!pos) return
          callout.dataset.behind = String(pos.behind)
          const dock = (): void => {
            const left = pos.x < width / 2 ? width - calloutSize.width - EDGE : EDGE
            callout.style.transform = `translate3d(${left.toFixed(1)}px, ${EDGE}px, 0)`
            const fromX = left + calloutSize.width / 2
            const fromY = EDGE + calloutSize.height
            selectLeader?.setAttribute('d', `M${fromX.toFixed(1)} ${fromY.toFixed(1)}L${pos.x.toFixed(1)} ${(pos.y - 12).toFixed(1)}`)
          }
          if (width < PIN_MIN_WIDTH) {
            dock()
            return
          }
          const outward = (key && !key.hidden) || pos.x >= width / 2 ? 1 : -1
          const elbowX = pos.x + outward * LEADER_RUN
          const elbowY = pos.y - LEADER_RISE
          const left = floatingCalloutLeft({
            outward,
            elbowX,
            span: instrumentSpan(activeStage.camera, width),
            run: LEADER_RUN,
            cardWidth: calloutSize.width,
            stageWidth: width,
            edge: EDGE,
          })
          if (left === null) {
            dock()
            return
          }
          const top = Math.max(EDGE, Math.min(elbowY - calloutSize.height / 2, height - calloutSize.height - EDGE))
          callout.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`
          const startX = pos.x + outward * 13
          const startY = pos.y - 9
          selectLeader?.setAttribute(
            'd',
            `M${startX.toFixed(1)} ${startY.toFixed(1)}L${elbowX.toFixed(1)} ${elbowY.toFixed(1)}H${(outward > 0 ? left : left + calloutSize.width).toFixed(1)}`,
          )
        }

        const originalUpdate = scene.update.bind(scene)
        scene.update = (ctx, dt) => {
          const a = originalUpdate(ctx, dt)
          const b = activeMarkers.update(dt)
          positionLabels()
          return a || b
        }

        const syncStage = (nextUI: ExplorerUIState): void => {
          const spec = nextUI.selectedPortId
            ? (activeMarkers.specs.find((item) => item.id === nextUI.selectedPortId) ?? null)
            : null
          activeMarkers.select(spec?.id ?? null)
          showCallout(spec)
          scene.isolate(nextUI.isolated && spec ? spec.id : null)
          isolateBtn?.setAttribute('aria-pressed', String(Boolean(nextUI.isolated && spec)))
          activeStage.invalidate()
        }

        const selectPort = (spec: { id: string; label: string; detail: string } | null): void => {
          dispatchUI({
            type: 'SELECT_PORT',
            id: spec?.id ?? null,
            isComponent: spec ? COMPONENTS.some((item) => item.id === spec.id) : false,
          })
        }

        const onPointerMove = (ev: PointerEvent): void => {
          if (ev.pointerType !== 'mouse') return
          const rect = canvas.getBoundingClientRect()
          const hit = activeMarkers.pick(ev.clientX - rect.left, ev.clientY - rect.top, rect.width, rect.height)
          canvas.toggleAttribute('data-over-port', hit !== null)
        }
        on(canvas, 'pointermove', onPointerMove as EventListener, mountCleanups)

        const tap = new TapGesture()
        const onPointerUp = (ev: PointerEvent): void => {
          if (!tap.up(ev.pointerId, ev.clientX, ev.clientY)) return
          const rect = canvas.getBoundingClientRect()
          selectPort(activeMarkers.pick(ev.clientX - rect.left, ev.clientY - rect.top, rect.width, rect.height))
        }
        on(canvas, 'pointerdown', ((ev: PointerEvent) => tap.down(ev.pointerId, ev.clientX, ev.clientY)) as EventListener, mountCleanups)
        on(canvas, 'pointermove', ((ev: PointerEvent) => tap.move(ev.pointerId, ev.clientX, ev.clientY)) as EventListener, mountCleanups)
        on(canvas, 'pointerup', onPointerUp as EventListener, mountCleanups)
        on(canvas, 'pointercancel', ((ev: PointerEvent) => tap.cancel(ev.pointerId)) as EventListener, mountCleanups)

        const onKeyDown = (ev: KeyboardEvent): void => {
          if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') {
            ev.preventDefault()
            selectPort(activeMarkers.cycle(1))
          } else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') {
            ev.preventDefault()
            selectPort(activeMarkers.cycle(-1))
          } else if (ev.key === 'Escape') {
            selectPort(null)
          }
        }
        on(canvas, 'keydown', onKeyDown as EventListener, mountCleanups)
        canvas.tabIndex = 0
        canvas.setAttribute('role', 'application')
        canvas.setAttribute('aria-describedby', 'specimen-annotations')
        canvas.setAttribute(
          'aria-label',
          locale === 'pt-br'
            ? 'Bloco transformer em 3D. Use as setas para percorrer as portas e Escape para fechar.'
            : 'Transformer block in 3D. Use the arrow keys to move between ports and Escape to close.',
        )

        on(
          isolateBtn,
          'click',
          () => {
            dispatchUI({ type: 'TOGGLE_ISOLATE' })
          },
          mountCleanups,
        )

        on(
          resetBtn,
          'click',
          () => {
            activeStage.controls.reset()
            dispatchUI({ type: 'RESET', defaultComponentId: COMPONENTS[0]?.id ?? uiState.componentId })
          },
          mountCleanups,
        )

        if (rotate) {
          rotate.checked = activeStage.motion
          on(
            rotate,
            'change',
            () => {
              activeStage.setMotion(rotate.checked)
              driver.setMotionPaused(!rotate.checked)
            },
            mountCleanups,
          )
          activeStage.onMotionChange = (motion) => {
            rotate.checked = motion
            driver.setMotionPaused(!motion)
          }
        }

        activeBundle = { stage: activeStage, markers: activeMarkers, scene, remeasure: measureLabels, syncStage }
        pinKey(canvas.clientWidth >= PIN_MIN_WIDTH)
        measureLabels()
        syncDetailPanel(uiState.componentId)
        syncStage(uiState)
        setStageControlsEnabled(true)

        return {
          dispose: () => {
            while (mountCleanups.length) mountCleanups.pop()?.()
            setStageControlsEnabled(false)
            pinKey(false)
            activeBundle = null
            activeMarkers.dispose()
            activeStage.dispose()
          },
        }
      } catch (error) {
        while (mountCleanups.length) mountCleanups.pop()?.()
        activeBundle = null
        markers?.dispose()
        stage?.dispose()
        throw error
      }
    },
    onRestorePoster: restorePoster,
    onNoWebgl: () => {
      if (noWebgl) noWebgl.hidden = false
    },
    onError: (err) => {
      console.error('[explorer] 3D stage failed to start:', err)
      if (noWebgl) noWebgl.hidden = false
    },
  })

  cleanups.push(() => driver.dispose())

  return () => {
    for (const fn of cleanups.splice(0)) fn()
  }
}
