import type { Lens } from './explorer-data'
import type { Locale } from './i18n'
import type { ExplorerUIEvent, ExplorerUIState } from './machines/explorer-ui-machine'
import { driveWebGLStage } from './machines/stage-driver'
import { readDisplayFont, readPalette, type ScenePalette } from './three/palette'
import { isWebGLAvailable } from './three/webgl'
import { floatingCalloutLeft } from './callout-placement'
import { TapGesture } from './tap-gesture'

export interface ExplorerComponentSpec {
  id: string
  name: string
  system: string
  tagline: string
  summary: string
  facts: [string, string, string, string]
  lenses: Record<Lens, string>
}

export interface ExplorerStageHost {
  root: HTMLElement
  canvas: HTMLCanvasElement
  components: readonly ExplorerComponentSpec[]
  locale: Locale
  getUIState: () => ExplorerUIState
  dispatchUI: (event: ExplorerUIEvent, syncStage?: boolean) => void
  syncDetailPanel: (id: string) => void
  setStageControlsEnabled: (enabled: boolean) => void
}

export interface ExplorerStageHandle {
  syncStage: (ui: ExplorerUIState) => void
  dispose: () => void
}

type Cleanup = () => void

const PIN_MIN_WIDTH = 640
const LEADER_RISE = 26
const LEADER_RUN = 22
const EDGE = 8

interface LoadedExplorerModules {
  stageMod: typeof import('./three/stage')
  markersMod: typeof import('./three/markers')
  transformerMod: typeof import('./three/scenes/transformer')
  palette: ScenePalette
  font: string
}

export function mountExplorerStage(host: ExplorerStageHost): ExplorerStageHandle {
  const { root, canvas, components, locale, getUIState, dispatchUI, syncDetailPanel, setStageControlsEnabled } = host
  const clearedAnnotation = locale === 'pt-br'
    ? 'Nenhuma porta selecionada. Use as setas para percorrer as portas.'
    : 'No port selected. Use the arrow keys to move between ports.'
  const q = <T extends HTMLElement>(sel: string) => root.querySelector<T>(sel)
  const poster = q('[data-poster]')
  const noWebgl = q('[data-nowebgl]')
  const callout = q('[data-callout]')
  const calloutLabel = q('[data-callout-label]')
  const calloutDetail = q('[data-callout-detail]')
  const annotations = q('#specimen-annotations')
  const field = q('.stage__field') ?? root
  const wrap = q('.stage__canvas-wrap')
  const key = q('[data-layer-key]')
  const keyItems = [...(key?.querySelectorAll<HTMLElement>('[data-layer-anchor]') ?? [])]
  const leaderMap = new Map<string, SVGPathElement>()
  for (const path of root.querySelectorAll<SVGPathElement>('[data-leader]')) {
    const id = path.dataset.leader
    if (id) leaderMap.set(id, path)
  }
  const leader = (id: string): SVGPathElement | null => leaderMap.get(id) ?? null
  const selectLeader = leader('select')
  const isolateBtn = q<HTMLButtonElement>('[data-tool="isolate"]')
  const resetBtn = q<HTMLButtonElement>('[data-tool="reset"]')
  const rotate = q<HTMLInputElement>('[data-tool="motion"]')

  interface MountedBundle { remeasure: () => void; syncStage: (ui: ExplorerUIState) => void }
  let activeBundle: MountedBundle | null = null

  const on = (target: EventTarget | null, type: string, handler: EventListener, list: Cleanup[]): void => {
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
    const component = components.find((item) => item.id === spec.id)
    const label = component?.name ?? spec.label
    const detail = component?.tagline ?? spec.detail
    calloutLabel.textContent = label
    calloutDetail.textContent = detail
    callout.hidden = false
    activeBundle?.remeasure()
    if (annotations) annotations.textContent = `${label}. ${detail}`
  }

  const restorePoster = (): void => {
    activeBundle = null
    setStageControlsEnabled(false)
    if (poster) poster.hidden = false
    canvas.hidden = true
  }

  const driver = driveWebGLStage<LoadedExplorerModules>({
    observeTarget: wrap ?? canvas,
    sizeTarget: wrap ?? canvas,
    canvas,
    isWebGLAvailable,
    initialPaused: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    observerOptions: { rootMargin: '0px', threshold: 0.01 },
    loadModules: async () => {
      const [stageMod, markersMod, transformerMod] = await Promise.all([
        import('./three/stage'),
        import('./three/markers'),
        import('./three/scenes/transformer'),
      ])
      return { stageMod, markersMod, transformerMod, palette: readPalette(field), font: readDisplayFont(field) }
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
        let stageWidth = canvas.clientWidth
        let stageHeight = canvas.clientHeight
        let labelsDirty = true
        const lastCam = new Float64Array(16)
        const lastKeyTransform = keyItems.map(() => '')
        const lastKeyLeader = keyItems.map(() => '')
        let lastCalloutTransform = ''
        let lastCalloutBehind = ''
        let lastSelectLeader = ''
        const keyRows = keyItems.map((item, index) => ({
          item,
          index,
          anchor: item.dataset.layerAnchor ?? '',
          leaderPath: leader(item.dataset.layerAnchor ?? ''),
          edgeX: 0,
          edgeY: 0,
        }))

        const measureLabels = (): void => {
          if (callout && !callout.hidden) {
            calloutSize = { width: callout.offsetWidth, height: callout.offsetHeight }
          }
          keySizes = keyItems.map((item) => ({ width: item.offsetWidth, height: item.offsetHeight }))
          labelsDirty = true
        }

        function pinKey(pinned: boolean): void {
          if (!key) return
          key.hidden = !pinned
          labelsDirty = true
          if (pinned) return
          for (let i = 0; i < keyItems.length; i += 1) {
            const item = keyItems[i]!
            item.style.transform = ''
            lastKeyTransform[i] = ''
            leader(item.dataset.layerAnchor ?? '')?.setAttribute('d', '')
            lastKeyLeader[i] = ''
          }
        }

        stage.onResize = (w, h) => {
          stageWidth = w
          stageHeight = h
          markers?.setViewport(h)
          pinKey(w >= PIN_MIN_WIDTH)
          measureLabels()
        }
        markers.setViewport(stageHeight)

        const activeStage = stage
        const activeMarkers = markers
        const cameraChanged = (): boolean => {
          const e = activeStage.camera.matrixWorld.elements
          let changed = false
          for (let i = 0; i < 16; i += 1) {
            if (lastCam[i] !== e[i]) {
              lastCam[i] = e[i]!
              changed = true
            }
          }
          return changed
        }
        const positionLabels = (force: boolean): void => {
          const width = stageWidth
          const height = stageHeight
          if (!(width > 0 && height > 0)) return
          const camMoved = cameraChanged()
          if (!force && !labelsDirty && !camMoved) return
          labelsDirty = false

          if (key && !key.hidden) {
            let floor = EDGE
            for (const row of keyRows) {
              const edge = deckSilhouette(activeStage.camera, row.anchor, width, height)
              row.edgeX = edge.x
              row.edgeY = edge.y
            }
            keyRows.sort((left, right) => left.edgeY - right.edgeY)
            for (const row of keyRows) {
              const size = keySizes[row.index] ?? { width: 0, height: 0 }
              const top = Math.max(floor, Math.min(row.edgeY - size.height / 2, height - size.height - EDGE))
              floor = top + size.height + 4
              const x = Math.max(EDGE, Math.min(row.edgeX - 36 - size.width, width * 0.3 - size.width))
              const tf = `translate3d(${x.toFixed(1)}px, ${top.toFixed(1)}px, 0)`
              if (lastKeyTransform[row.index] !== tf) {
                row.item.style.transform = tf
                lastKeyTransform[row.index] = tf
              }
              const from = x + size.width + 4
              const y = top + size.height / 2
              const d = row.edgeX - from > 6
                ? `M${from.toFixed(1)} ${y.toFixed(1)}H${(row.edgeX - 10).toFixed(1)}L${row.edgeX.toFixed(1)} ${row.edgeY.toFixed(1)}`
                : ''
              if (lastKeyLeader[row.index] !== d) {
                row.leaderPath?.setAttribute('d', d)
                lastKeyLeader[row.index] = d
              }
            }
          }

          if (!callout || callout.hidden || !activeMarkers.selected) {
            if (lastSelectLeader !== '') {
              selectLeader?.setAttribute('d', '')
              lastSelectLeader = ''
            }
            return
          }
          const pos = activeMarkers.screenPosition(activeMarkers.selected, width, height)
          if (!pos) return
          const behindStr = String(pos.behind)
          if (lastCalloutBehind !== behindStr) {
            callout.dataset.behind = behindStr
            lastCalloutBehind = behindStr
          }
          const dock = (): void => {
            const left = pos.x < width / 2 ? width - calloutSize.width - EDGE : EDGE
            const tf = `translate3d(${left.toFixed(1)}px, ${EDGE}px, 0)`
            if (lastCalloutTransform !== tf) {
              callout.style.transform = tf
              lastCalloutTransform = tf
            }
            const fromX = left + calloutSize.width / 2
            const fromY = EDGE + calloutSize.height
            const d = `M${fromX.toFixed(1)} ${fromY.toFixed(1)}L${pos.x.toFixed(1)} ${(pos.y - 12).toFixed(1)}`
            if (lastSelectLeader !== d) {
              selectLeader?.setAttribute('d', d)
              lastSelectLeader = d
            }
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
          const tf = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`
          if (lastCalloutTransform !== tf) {
            callout.style.transform = tf
            lastCalloutTransform = tf
          }
          const startX = pos.x + outward * 13
          const startY = pos.y - 9
          const d = `M${startX.toFixed(1)} ${startY.toFixed(1)}L${elbowX.toFixed(1)} ${elbowY.toFixed(1)}H${(outward > 0 ? left : left + calloutSize.width).toFixed(1)}`
          if (lastSelectLeader !== d) {
            selectLeader?.setAttribute('d', d)
            lastSelectLeader = d
          }
        }

        const originalUpdate = scene.update.bind(scene)
        scene.update = (ctx, dt) => {
          const a = originalUpdate(ctx, dt)
          const b = activeMarkers.update(dt)
          positionLabels(b)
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
          labelsDirty = true
          activeStage.invalidate()
        }

        const selectPort = (spec: { id: string; label: string; detail: string } | null): void => {
          dispatchUI({
            type: 'SELECT_PORT',
            id: spec?.id ?? null,
            isComponent: spec ? components.some((item) => item.id === spec.id) : false,
          })
        }

        const tap = new TapGesture()
        const onEv = <E extends Event>(target: EventTarget | null, type: string, fn: (ev: E) => void) =>
          on(target, type, fn as EventListener, mountCleanups)
        onEv<PointerEvent>(canvas, 'pointermove', (ev) => {
          tap.move(ev.pointerId, ev.clientX, ev.clientY)
          if (ev.pointerType !== 'mouse') return
          const rect = canvas.getBoundingClientRect()
          canvas.toggleAttribute('data-over-port', activeMarkers.pick(ev.clientX - rect.left, ev.clientY - rect.top, rect.width, rect.height) !== null)
        })
        onEv<PointerEvent>(canvas, 'pointerdown', (ev) => tap.down(ev.pointerId, ev.clientX, ev.clientY))
        onEv<PointerEvent>(canvas, 'pointerup', (ev) => {
          if (!tap.up(ev.pointerId, ev.clientX, ev.clientY)) return
          const rect = canvas.getBoundingClientRect()
          selectPort(activeMarkers.pick(ev.clientX - rect.left, ev.clientY - rect.top, rect.width, rect.height))
        })
        onEv<PointerEvent>(canvas, 'pointercancel', (ev) => tap.cancel(ev.pointerId))
        onEv<KeyboardEvent>(canvas, 'keydown', (ev) => {
          if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') { ev.preventDefault(); selectPort(activeMarkers.cycle(1)) }
          else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') { ev.preventDefault(); selectPort(activeMarkers.cycle(-1)) }
          else if (ev.key === 'Escape') selectPort(null)
        })
        canvas.tabIndex = 0
        canvas.setAttribute('role', 'application')
        canvas.setAttribute('aria-describedby', 'specimen-annotations')
        canvas.setAttribute('aria-label', locale === 'pt-br'
          ? 'Bloco transformer em 3D. Use as setas para percorrer as portas e Escape para fechar.'
          : 'Transformer block in 3D. Use the arrow keys to move between ports and Escape to close.')
        onEv(isolateBtn, 'click', () => dispatchUI({ type: 'TOGGLE_ISOLATE' }))
        onEv(resetBtn, 'click', () => {
          activeStage.controls.reset()
          dispatchUI({ type: 'RESET', defaultComponentId: components[0]?.id ?? getUIState().componentId })
        })
        if (rotate) {
          rotate.checked = activeStage.motion
          onEv(rotate, 'change', () => {
            activeStage.setMotion(rotate.checked)
            driver.setMotionPaused(!rotate.checked)
          })
          activeStage.onMotionChange = (motion) => {
            rotate.checked = motion
            driver.setMotionPaused(!motion)
          }
        }

        const uiNow = getUIState()
        activeBundle = { remeasure: measureLabels, syncStage }
        pinKey(stageWidth >= PIN_MIN_WIDTH)
        measureLabels()
        syncDetailPanel(uiNow.componentId)
        syncStage(uiNow)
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

  return {
    syncStage: (ui) => activeBundle?.syncStage(ui),
    dispose: () => driver.dispose(),
  }
}
