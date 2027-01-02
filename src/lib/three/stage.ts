import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { SKY_PERIOD_S } from './clock'
import { disposeSubtree } from './dispose'
import { STAGE_FLOOR_Y } from './envelope'
import { FIELD_PALETTE, type ScenePalette } from './palette'

/**
 * A single long-lived WebGL stage that scenes are swapped into.
 *
 * The alternative — one renderer per visualisation — fails at this site's scale:
 * browsers cap concurrent WebGL contexts (commonly cited as 8–16, though we
 * found no authoritative number) and silently evict the oldest, so a page with
 * several labs starts blanking canvases with no error. One context, reused, has
 * no such ceiling.
 *
 * Rendering is strictly on demand: `requestAnimationFrame` only runs while the
 * stage is visible on screen and something is moving, damping, busy, or dirty.
 * Once settled (or paused, off-screen, or in a background tab), no animation
 * frames are scheduled at all — an idle scene costs zero CPU and zero wakeups.
 */

export interface StageOptions {
  canvas: HTMLCanvasElement
  /** Vertical field of view in degrees. */
  fov?: number
  /** Orbit distance clamp. */
  minDistance?: number
  maxDistance?: number
  /** Token colours for the floor chart and lights; defaults to the field edition. */
  palette?: ScenePalette
}

export interface SceneModule {
  /** Build geometry into `root`. Called once when the module is mounted. */
  build(ctx: SceneContext): void
  /** Per-frame update. Return true to request another frame. */
  update?(ctx: SceneContext, dt: number): boolean
  /** Release anything not parented to `root` (root is disposed for you). */
  dispose?(): void
}

export interface SceneContext {
  root: THREE.Group
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  /** Keep drawing for `seconds`; use for any animation that is not per-frame. */
  busy(seconds: number): void
  /** Request exactly one more frame. */
  invalidate(): void
  /** Ambient animation is allowed: false under reduced motion or when paused. */
  motion: boolean
}

const AUTOROTATE_RESUME_MS = 3000
/**
 * One full turn of the instrument per half sky period (90 s). OrbitControls
 * turns `2π / 60 * speed` radians per second when it is given the frame time.
 */
const AUTOROTATE_SPEED = 60 / (SKY_PERIOD_S / 2)

export class Stage {
  readonly renderer: THREE.WebGLRenderer
  readonly scene: THREE.Scene
  readonly camera: THREE.PerspectiveCamera
  readonly controls: OrbitControls
  readonly root = new THREE.Group()

  /**
   * Called with the canvas' CSS size whenever it changes. Anything that sizes
   * itself in pixels — screen-space markers, DOM overlays — must hang off this
   * rather than `window.resize`: the canvas is a grid item and changes size on
   * layout shifts, container queries and font loads that never resize the
   * window, and a screen-space scale computed once is wrong forever after.
   */
  onResize: ((width: number, height: number) => void) | null = null

  /** Called when a system reduced-motion change resets the motion default. */
  onMotionChange: ((motion: boolean) => void) | null = null

  private readonly canvas: HTMLCanvasElement
  private readonly palette: ScenePalette
  private readonly timer = new THREE.Timer()
  private readonly env: THREE.Texture
  private readonly resizeObserver: ResizeObserver
  private readonly intersectionObserver: IntersectionObserver
  private readonly onVisibility = (): void => {
    this.pageVisible = document.visibilityState === 'visible'
    if (!this.pageVisible) this.stopLoop()
    else this.invalidate()
  }
  private readonly motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
  private readonly onMotionPreference = (): void => { this.applyMotionPreference(); this.onMotionChange?.(this.motionWanted) }
  private module: SceneModule | null = null
  private frame = 0
  private dirty = true
  private busyUntil = 0
  private onScreen = true
  private pageVisible = true
  private interactionUntil = 0
  private inUpdate = false
  private resumeTimer: ReturnType<typeof setTimeout> | undefined
  private motionWanted: boolean
  private disposed = false

  constructor(opts: StageOptions) {
    this.canvas = opts.canvas
    this.palette = opts.palette ?? FIELD_PALETTE
    // Reduced motion disables idle rotation and the token flow by default. The
    // reference project we studied handled reduced motion only for CSS
    // keyframes, leaving its model spinning forever — the single most
    // motion-intense thing on the page.
    this.motionWanted = !this.motionQuery.matches

    const lowPower =
      window.matchMedia('(max-width: 780px)').matches || (navigator.hardwareConcurrency ?? 8) < 6

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: !lowPower, stencil: false, alpha: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, lowPower ? 1.5 : 2))
    // Neutral, not ACES, so enamel pigments keep their token fidelity.
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.toneMappingExposure = 1
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.shadowMap.enabled = false

    this.scene = new THREE.Scene()
    this.scene.add(this.root)
    this.camera = new THREE.PerspectiveCamera(opts.fov ?? 39, 1, 0.1, 100)
    this.camera.position.set(3.72, 1.22, 5.95)

    this.controls = new OrbitControls(this.camera, this.canvas)
    Object.assign(this.controls, {
      dampingFactor: 0.055, enablePan: false, minDistance: opts.minDistance ?? 4.4, maxDistance: opts.maxDistance ?? 11,
      autoRotateSpeed: AUTOROTATE_SPEED, maxPolarAngle: Math.PI * 0.53,
    })
    this.controls.target.set(0, -0.28, 0)
    this.controls.update()
    this.controls.addEventListener('start', () => {
      this.interactionUntil = performance.now() + AUTOROTATE_RESUME_MS
      this.clearResumeTimer()
      this.invalidate()
    })
    this.controls.addEventListener('change', () => {
      if (!this.inUpdate) this.invalidate()
    })
    this.controls.addEventListener('end', () => {
      this.interactionUntil = performance.now() + AUTOROTATE_RESUME_MS
      this.scheduleResume()
      this.invalidate()
    })

    this.env = this.buildEnvironment()
    this.scene.environment = this.env
    this.addLighting()
    this.addChartFloor()

    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(this.canvas)
    this.intersectionObserver = new IntersectionObserver(([entry]) => {
      this.onScreen = entry?.isIntersecting ?? false
      if (!this.onScreen) this.stopLoop()
      else this.invalidate()
    }, { rootMargin: '120px' })
    this.intersectionObserver.observe(this.canvas)

    document.addEventListener('visibilitychange', this.onVisibility)
    this.motionQuery.addEventListener('change', this.onMotionPreference)
    this.applyMotionPreference()
    this.resize()
  }

  private buildEnvironment(): THREE.Texture {
    const w = 64
    const h = 32
    const data = new Uint8Array(w * h * 4)
    const night = new THREE.Color(this.palette.plate)
    const sky = new THREE.Color(this.palette.ink)
    for (let y = 0; y < h; y += 1) {
      const v = y / (h - 1)
      for (let x = 0; x < w; x += 1) {
        const u = x / w
        const softbox = Math.exp(-(((v - 0.12) / 0.09) ** 2)) * Math.exp(-(((u - 0.3) / 0.16) ** 2))
        const strip = Math.exp(-(((u - 0.78) / 0.025) ** 2)) * (v > 0.15 && v < 0.6 ? 1 : 0)
        const horizon = Math.exp(-(((v - 0.5) / 0.08) ** 2)) * 0.18
        const light = Math.min(1, softbox * 1.6 + strip * 0.9)
        const i = (y * w + x) * 4
        data[i] = Math.round(255 * Math.min(1, night.r * 1.6 + sky.r * horizon + light))
        data[i + 1] = Math.round(255 * Math.min(1, night.g * 1.6 + sky.g * horizon + light))
        data[i + 2] = Math.round(255 * Math.min(1, night.b * 1.6 + sky.b * horizon + light))
        data[i + 3] = 255
      }
    }
    const tex = new THREE.DataTexture(data, w, h)
    tex.mapping = THREE.EquirectangularReflectionMapping
    tex.colorSpace = THREE.SRGBColorSpace
    tex.needsUpdate = true
    const pmrem = new THREE.PMREMGenerator(this.renderer)
    const env = pmrem.fromEquirectangular(tex).texture
    pmrem.dispose()
    tex.dispose()
    return env
  }

  private addLighting(): void {
    const dirs: Array<[number, number, [number, number, number]]> = [
      [0xffffff, 1.9, [3.5, 6.5, 5.5]],
      [this.palette.ink, 0.45, [-5, 1.5, 2.5]],
      [0xffffff, 0.8, [-2, 3, -6]],
    ]
    for (const [color, intensity, pos] of dirs) {
      const light = new THREE.DirectionalLight(color, intensity)
      light.position.set(...pos)
      this.scene.add(light)
    }
    this.scene.add(new THREE.HemisphereLight(this.palette.ink, this.palette.plate, 0.35))
  }

  /**
   * The instrument stands on a star chart: a polar graticule in chart blue,
   * fading toward its edge, with a soft contact shadow under the foot.
   */
  private addChartFloor(): void {
    const size = 1024
    const c = document.createElement('canvas')
    c.width = c.height = size
    const ctx = c.getContext('2d')
    if (!ctx) return
    const centre = size / 2
    const accent = new THREE.Color(this.palette.grid)
    const rgb = `${Math.round(accent.r * 255)} ${Math.round(accent.g * 255)} ${Math.round(accent.b * 255)}`
    const fade = (radius: number): number => Math.max(0, 1 - (radius / centre) ** 2.2)
    for (let ring = 1; ring <= 9; ring += 1) {
      const radius = (ring / 9) * centre
      ctx.strokeStyle = `rgb(${rgb} / ${0.5 * fade(radius)})`
      ctx.lineWidth = ring % 3 === 0 ? 2.4 : 1.3
      ctx.beginPath()
      ctx.arc(centre, centre, radius, 0, Math.PI * 2)
      ctx.stroke()
    }
    const innerR = centre * 0.12
    const spokeGrad = ctx.createRadialGradient(centre, centre, innerR, centre, centre, centre)
    for (let s = 0; s <= 5; s += 1) {
      const u = s / 5
      const r = innerR + (centre - innerR) * u
      spokeGrad.addColorStop(u, `rgb(${rgb} / ${(0.42 * fade(r)).toFixed(4)})`)
    }
    ctx.strokeStyle = spokeGrad
    for (const [major, width] of [[true, 2], [false, 1.1]] as const) {
      ctx.lineWidth = width
      ctx.beginPath()
      for (let line = 0; line < 24; line += 1) {
        if ((line % 6 === 0) !== major) continue
        const a = (line / 24) * Math.PI * 2
        const cos = Math.cos(a)
        const sin = Math.sin(a)
        ctx.moveTo(centre + cos * innerR, centre + sin * innerR)
        ctx.lineTo(centre + cos * centre, centre + sin * centre)
      }
      ctx.stroke()
    }
    const shadow = ctx.createRadialGradient(centre, centre, 0, centre, centre, centre * 0.2)
    shadow.addColorStop(0, 'rgb(0 0 0 / 0.55)')
    shadow.addColorStop(1, 'rgb(0 0 0 / 0)')
    ctx.fillStyle = shadow
    ctx.fillRect(0, 0, size, size)

    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy()
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(9, 9),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }),
    )
    floor.rotation.x = -Math.PI / 2
    floor.position.y = STAGE_FLOOR_Y
    floor.name = '__chart-floor'
    this.scene.add(floor)
  }

  mount(module: SceneModule): void { this.unmount(); this.module = module; module.build(this.context()); this.invalidate() }
  unmount(): void { this.module?.dispose?.(); this.module = null; disposeSubtree(this.root); this.root.clear(); this.invalidate() }
  private context(): SceneContext {
    return { root: this.root, scene: this.scene, camera: this.camera, busy: (s) => this.busy(s), invalidate: () => this.invalidate(), motion: this.motionWanted }
  }
  invalidate(): void { this.dirty = true; this.schedule(true) }
  busy(seconds: number): void { this.busyUntil = Math.max(this.busyUntil, performance.now() + seconds * 1000); this.dirty = true; this.schedule(true) }
  setMotion(on: boolean): void {
    this.motionWanted = on
    if (!on) this.clearResumeTimer()
    else if (performance.now() < this.interactionUntil) this.scheduleResume()
    this.invalidate()
  }
  get motion(): boolean { return this.motionWanted }
  private clearResumeTimer(): void {
    if (this.resumeTimer !== undefined) {
      clearTimeout(this.resumeTimer)
      this.resumeTimer = undefined
    }
  }
  private scheduleResume(): void {
    this.clearResumeTimer()
    if (!this.motionWanted || this.disposed) return
    const delay = Math.max(0, this.interactionUntil - performance.now())
    this.resumeTimer = setTimeout(() => {
      this.resumeTimer = undefined
      this.invalidate()
    }, delay)
  }
  private stopLoop(): void {
    if (this.frame) {
      cancelAnimationFrame(this.frame)
      this.frame = 0
    }
  }
  private schedule(waking: boolean): void {
    if (this.disposed || this.frame || !this.onScreen || !this.pageVisible) return
    if (waking) this.timer.update(performance.now())
    this.frame = requestAnimationFrame(this.animate)
  }
  private applyMotionPreference(): void {
    const reduced = this.motionQuery.matches
    this.motionWanted = !reduced
    this.controls.enableDamping = !reduced
    if (reduced) this.clearResumeTimer()
    this.invalidate()
  }
  private applyAutoRotate(now: number): void { this.controls.autoRotate = this.motionWanted && now >= this.interactionUntil }
  private resize(): void {
    const w = this.canvas.clientWidth; const h = this.canvas.clientHeight
    if (w === 0 || h === 0) return
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix()
    this.onResize?.(w, h); this.invalidate()
  }
  private readonly animate = (now = performance.now()): void => {
    this.frame = 0
    if (this.disposed || !this.onScreen || !this.pageVisible) return
    this.applyAutoRotate(now)
    const dt = Math.min(Math.max(this.timer.update(now).getDelta(), 0), 0.1)
    this.inUpdate = true
    const controlsChanged = this.controls.update(dt)
    this.inUpdate = false
    const moduleWants = this.module?.update?.(this.context(), dt) ?? false
    const busy = now < this.busyUntil
    if (this.dirty || controlsChanged || moduleWants || busy) {
      this.dirty = false
      this.renderer.render(this.scene, this.camera)
    }
    if (controlsChanged || moduleWants || busy || this.controls.autoRotate || this.dirty) {
      this.schedule(false)
    }
  }
  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.stopLoop()
    this.clearResumeTimer()
    document.removeEventListener('visibilitychange', this.onVisibility)
    this.motionQuery.removeEventListener('change', this.onMotionPreference)
    this.resizeObserver.disconnect(); this.intersectionObserver.disconnect(); this.timer.dispose(); this.unmount()
    disposeSubtree(this.scene); this.env.dispose(); this.controls.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss()
  }
}
