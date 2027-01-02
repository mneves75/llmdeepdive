import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { SceneContext, SceneModule } from '../stage'
import type { MarkerSpec } from '../markers'
import { FIELD_PALETTE, type ScenePalette } from '../palette.ts'

/**
 * The Signal Observatory: one decoder block built as a fine instrument.
 *
 * An armillary stack on a single axis. The token enters as a ceramic tile on
 * the embedding plate, rises up the axis through every deck, and leaves
 * through the crown — input at the bottom, output at the top, always. Each
 * deck is an enamel plate engraved like a chart, carrying its mechanism:
 *
 *  - attention is a small celestial dome; the query token is one star on it
 *    and its attention to earlier tokens is drawn as great-circle arcs, line
 *    weight following the attention weight;
 *  - the feed-forward network is the one warm core, a gold enamel sphere in
 *    an armillary cage of vanes;
 *  - normalisation decks are calibration hoops; residual adds are junction
 *    hoops whose spokes meet at the axis;
 *  - the two residual bypasses are side meridians, and a copy of the signal
 *    rides each one, arriving at its add at the same moment as the token.
 *
 * Everything is procedural, so the instrument is a few KB of arithmetic
 * rather than a downloaded model, and every number below is checked against
 * the stage envelope by `tests/transformer-scene.test.mjs`.
 */

export interface Deck {
  id: string
  label: string
  /** Thickness of the plate or hoop. */
  plate: number
  /** Height of the mechanism standing on the plate. */
  rise: number
}

export const DECKS: readonly Deck[] = [
  { id: 'embedding', label: 'Token + positional embedding', plate: 0.09, rise: 0.07 },
  { id: 'norm-1', label: 'RMSNorm', plate: 0.03, rise: 0 },
  { id: 'attention', label: 'Multi-head self-attention', plate: 0.07, rise: 0.44 },
  { id: 'residual-1', label: 'Residual add', plate: 0.03, rise: 0 },
  { id: 'norm-2', label: 'RMSNorm', plate: 0.03, rise: 0 },
  { id: 'ffn', label: 'Feed-forward network', plate: 0.07, rise: 0.32 },
  { id: 'residual-2', label: 'Residual add', plate: 0.03, rise: 0 },
  { id: 'lm-head', label: 'LM head + sampler', plate: 0.07, rise: 0.27 },
]

/** Radius of every plate and hoop; ports sit just outside it. */
export const RIM_RADIUS = 1
/** Opacity of everything an isolated selection is not. */
export const DIM_OPACITY = 0.12
/**
 * One token journey, bottom to top. A whole fraction of the shared ambient
 * clock (`SKY_PERIOD_S` = 180 s) so every loop on the site stays in phase.
 */
export const JOURNEY_SECONDS = 12

/** Underside of the plinth; the stem below it stands on the chart floor. */
/** How far enamel moves from the plate toward the ink: grey enough to read on the night stage. */
export const ENAMEL_LIFT = 0.16
const BASE_Y = -1.94
const FOOT_Y = -2.08
const PLINTH_H = 0.14
const PLINTH_R = 1.22
const PLINTH_GAP = 0.17
const DECK_GAP = 0.2
const CROWN_GAP = 0.12
const CROWN_H = 0.16
const MERIDIAN_BULGE = 0.4
/** Both bypasses run up one side meridian, at this azimuth (radians). */
const MERIDIAN_AZIMUTH = (-30 * Math.PI) / 180
/** The initial camera looks at the instrument from this azimuth (radians, +x toward +z). */
export const FRONT_AZIMUTH = (58 * Math.PI) / 180
const FRONT = FRONT_AZIMUTH
const DOME_RADIUS = 0.6

export interface DeckPlacement {
  /** Centre of the plate. */
  y: number
  plate: number
  rise: number
  /** Top of the mechanism. */
  top: number
}

let deckLayoutCache: Map<string, DeckPlacement> | null = null
let spanRingsCache: ReadonlyArray<[number, number]> | null = null
const _side = new THREE.Vector3()
const _point = new THREE.Vector3()

function cachedLayout(): Map<string, DeckPlacement> {
  if (deckLayoutCache) return deckLayoutCache
  const out = new Map<string, DeckPlacement>()
  let cursor = BASE_Y + PLINTH_H + PLINTH_GAP
  for (const deck of DECKS) {
    const top = cursor + deck.plate + deck.rise
    out.set(deck.id, { y: cursor + deck.plate / 2, plate: deck.plate, rise: deck.rise, top })
    cursor = top + DECK_GAP
  }
  deckLayoutCache = out
  return out
}

/** Plate centre and extent of every deck, bottom to top. */
export function deckLayout(): Map<string, DeckPlacement> {
  const out = new Map<string, DeckPlacement>()
  for (const [id, entry] of cachedLayout()) out.set(id, { ...entry })
  return out
}

function spanRings(): ReadonlyArray<[number, number]> {
  if (spanRingsCache) return spanRingsCache
  const rings: Array<[number, number]> = [[BASE_Y + PLINTH_H / 2, PLINTH_R]]
  for (const deck of cachedLayout().values()) rings.push([deck.y, PORT_RADIUS + PORT_CLEARANCE])
  spanRingsCache = rings
  return rings
}

const placement = (layout: Map<string, DeckPlacement>, id: string): DeckPlacement =>
  layout.get(id) ?? { y: 0, plate: 0, rise: 0, top: 0 }

const plateTop = (deck: DeckPlacement): number => deck.y + deck.plate / 2

function crownY(layout: Map<string, DeckPlacement>): number {
  return placement(layout, 'lm-head').top + CROWN_GAP + CROWN_H / 2
}

const radial = (radius: number, angle: number, y: number): THREE.Vector3 =>
  new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius)

// ---- Ports ------------------------------------------------------------------

/**
 * One numbered port per library component, in the library's own order (the
 * rail prints the same numbers). Angles are degrees from +x toward +z; the
 * camera starts at 58°, so ports cluster on the side that faces it.
 */
const PORTS: ReadonlyArray<{ id: string; deck: string; angle: number; label: string; detail: string; target?: readonly string[] }> = [
  { id: 'tokenizer', deck: 'embedding', angle: 100, label: 'Tokenizer', detail: 'Text is split into the units that enter the model.' },
  { id: 'embedding', deck: 'embedding', angle: 58, label: 'Embedding', detail: 'Tokens become vectors. Meaning starts as geometry here.' },
  { id: 'positional', deck: 'embedding', angle: 16, label: 'Position', detail: 'Order is encoded before attention routes information.' },
  { id: 'norm', deck: 'norm-1', angle: 80, label: 'Normalisation', detail: 'RMSNorm keeps activation scale stable through the stack.', target: ['norm-1', 'norm-2'] },
  { id: 'attention', deck: 'attention', angle: 40, label: 'Self-attention', detail: 'Every position reads every earlier position.' },
  { id: 'kv-cache', deck: 'attention', angle: 98, label: 'KV cache', detail: 'Past keys and values are kept beside attention.' },
  { id: 'residual', deck: 'residual-1', angle: 12, label: 'Residual stream', detail: 'The highway each block reads from and writes back into.', target: ['residual-1', 'residual-2'] },
  { id: 'ffn', deck: 'ffn', angle: 44, label: 'Feed-forward', detail: 'Most of the parameters; where most knowledge is stored.' },
  { id: 'moe-router', deck: 'ffn', angle: 100, label: 'MoE router', detail: 'A sparse gate picks which experts process each token.' },
  { id: 'quantization', deck: 'ffn', angle: 4, label: 'Quantisation', detail: 'Fewer bits per weight, across every learned mechanism.' },
  { id: 'lm-head', deck: 'lm-head', angle: 44, label: 'LM head', detail: 'Back to vocabulary space: one logit per token.' },
  { id: 'sampler', deck: 'lm-head', angle: 100, label: 'Sampler', detail: 'A decoding policy chooses one token from the logits.' },
]
const PORT_RADIUS = RIM_RADIUS + 0.04
const PORT_CLEARANCE = 0.14
export function transformerMarkers(): MarkerSpec[] {
  const layout = cachedLayout()
  return PORTS.map(({ id, deck, angle, label, detail }) => {
    const p = radial(PORT_RADIUS, (angle * Math.PI) / 180, placement(layout, deck).y)
    return { id, label, detail, position: [p.x, p.y, p.z] }
  })
}
const ISOLATE_TARGET = new Map(PORTS.map((p) => [p.id, p.target ?? [p.deck]]))
export const isolationTargets = (id: string): readonly string[] => ISOLATE_TARGET.get(id) ?? [id]

// ---- Attention: a celestial dome --------------------------------------------

/** Directions on the unit hemisphere (azimuth, elevation in degrees). */
const KEY_STARS: ReadonlyArray<{ azimuth: number; elevation: number; weight: number }> = [
  { azimuth: 210, elevation: 24, weight: 0.36 },
  { azimuth: 268, elevation: 44, weight: 0.24 },
  { azimuth: 330, elevation: 22, weight: 0.17 },
  { azimuth: 12, elevation: 50, weight: 0.13 },
  { azimuth: 130, elevation: 30, weight: 0.1 },
]
const QUERY_STAR = { azimuth: 70, elevation: 58 }

const domeDirection = (azimuth: number, elevation: number): THREE.Vector3 => {
  const a = (azimuth * Math.PI) / 180
  const e = (elevation * Math.PI) / 180
  return new THREE.Vector3(Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a))
}

/** The dome is flattened to fit its deck; directions are scaled after slerp. */
function domePoint(direction: THREE.Vector3, base: number, height: number): THREE.Vector3 {
  return new THREE.Vector3(direction.x * DOME_RADIUS, base + direction.y * height, direction.z * DOME_RADIUS)
}

/** A great-circle arc between two dome stars, sampled on the flattened dome. */
function greatCircle(from: THREE.Vector3, to: THREE.Vector3, base: number, height: number, steps = 40): THREE.Vector3[] {
  const a = new THREE.Quaternion()
  const b = new THREE.Quaternion().setFromUnitVectors(from, to)
  const out: THREE.Vector3[] = []
  for (let step = 0; step <= steps; step += 1) {
    const q = a.clone().slerp(b, step / steps)
    out.push(domePoint(from.clone().applyQuaternion(q), base, height))
  }
  return out
}

// ---- The token journey --------------------------------------------------------

export interface SignalPoint { x: number; y: number; z: number }

export interface SignalState {
  main: SignalPoint
  /** The residual copy on its bypass, when one is travelling. */
  twin: SignalPoint | null
  /** Which residual add the copy is heading for. */
  bypass: 'residual-1' | 'residual-2' | null
  /** The deck the token last reached. */
  deck: string
  /** 0..1 visibility of the token (it fades in at the input, out past the crown). */
  presence: number
  /** 0..1 progress of the attention read, while it happens. */
  attention: number
  /** 0..1 heat of the FFN core. */
  core: number
  /** 0..1 brightness of the sampled logit. */
  sample: number
}

interface Waypoint {
  deck: string
  y: number
  /** Seconds to travel here from the previous waypoint. */
  travel: number
  /** Seconds to rest here. */
  dwell: number
}

interface Journey {
  start: THREE.Vector3
  waypoints: Waypoint[]
  /** Arrival time at each waypoint, and departure time. */
  arrive: number[]
  depart: number[]
  exitY: number
  meridians: Record<'residual-1' | 'residual-2', THREE.Vector3[]>
  meridianLengths: Record<'residual-1' | 'residual-2', Float64Array>
}

const smoother = (t: number): number => {
  const x = Math.min(Math.max(t, 0), 1)
  return x * x * x * (x * (x * 6 - 15) + 10)
}

function cumulativeLengths(points: readonly THREE.Vector3[]): Float64Array {
  const lengths = new Float64Array(points.length)
  for (let i = 1; i < points.length; i += 1) {
    lengths[i] = lengths[i - 1]! + points[i - 1]!.distanceTo(points[i]!)
  }
  return lengths
}

function alongInto(points: readonly THREE.Vector3[], lengths: Float64Array, t: number, out: SignalPoint): void {
  const last = points.length - 1
  const target = Math.min(Math.max(t, 0), 1) * (lengths[last] ?? 0)
  let lo = 1
  let hi = last
  while (lo < hi) {
    const mid = (lo + hi) >>> 1
    if (lengths[mid]! < target) lo = mid + 1
    else hi = mid
  }
  const a = points[lo - 1]!
  const b = points[lo]!
  const prev = lengths[lo - 1]!
  const span = lengths[lo]! - prev || 1
  const u = (target - prev) / span
  out.x = a.x + (b.x - a.x) * u
  out.y = a.y + (b.y - a.y) * u
  out.z = a.z + (b.z - a.z) * u
}

function meridian(y0: number, y1: number, steps = 48): THREE.Vector3[] {
  const points: THREE.Vector3[] = []
  for (let s = 0; s <= 8; s += 1) points.push(radial((RIM_RADIUS * s) / 8, MERIDIAN_AZIMUTH, y0))
  for (let s = 1; s < steps; s += 1) {
    const u = s / steps
    points.push(radial(RIM_RADIUS + MERIDIAN_BULGE * Math.sin(Math.PI * u), MERIDIAN_AZIMUTH, y0 + (y1 - y0) * u))
  }
  for (let s = 8; s >= 0; s -= 1) points.push(radial((RIM_RADIUS * s) / 8, MERIDIAN_AZIMUTH, y1))
  return points
}

let journeyCache: Journey | null = null
function journey(): Journey {
  if (journeyCache) return journeyCache
  const layout = cachedLayout()
  const embedding = placement(layout, 'embedding')
  const ffn = placement(layout, 'ffn')
  const tileY = plateTop(embedding) + 0.035
  const yOf = (id: string) => placement(layout, id).y
  const waypoints: Waypoint[] = [
    { deck: 'embedding', y: tileY, travel: 0.9, dwell: 0.35 },
    { deck: 'norm-1', y: yOf('norm-1'), travel: 0.55, dwell: 0.15 },
    { deck: 'attention', y: yOf('attention'), travel: 0.55, dwell: 0.2 },
    { deck: 'residual-1', y: yOf('residual-1'), travel: 1.9, dwell: 0.35 },
    { deck: 'norm-2', y: yOf('norm-2'), travel: 0.5, dwell: 0.15 },
    { deck: 'ffn', y: plateTop(ffn) + 0.16, travel: 0.7, dwell: 0.6 },
    { deck: 'residual-2', y: yOf('residual-2'), travel: 0.6, dwell: 0.35 },
    { deck: 'lm-head', y: plateTop(placement(layout, 'lm-head')) + 0.02, travel: 0.7, dwell: 0.8 },
  ]
  const arrive: number[] = []
  const depart: number[] = []
  let clock = 0
  for (const point of waypoints) { arrive.push((clock += point.travel)); depart.push((clock += point.dwell)) }
  const r1 = meridian(tileY - 0.02, yOf('residual-1'))
  const r2 = meridian(yOf('residual-1'), yOf('residual-2'))
  journeyCache = {
    start: radial(0.62, FRONT, tileY), waypoints, arrive, depart, exitY: crownY(layout) + CROWN_H / 2 + 0.12,
    meridians: { 'residual-1': r1, 'residual-2': r2 },
    meridianLengths: { 'residual-1': cumulativeLengths(r1), 'residual-2': cumulativeLengths(r2) },
  }
  return journeyCache
}

export function bypassPaths(): Record<'residual-1' | 'residual-2', SignalPoint[]> {
  const { meridians } = journey()
  const plain = (pts: readonly THREE.Vector3[]): SignalPoint[] => pts.map(({ x, y, z }) => ({ x, y, z }))
  return { 'residual-1': plain(meridians['residual-1']), 'residual-2': plain(meridians['residual-2']) }
}

function sampleSignal(seconds: number, state: SignalState, twinBuf: SignalPoint): SignalState {
  const path = journey()
  const t = ((seconds % JOURNEY_SECONDS) + JOURNEY_SECONDS) % JOURNEY_SECONDS
  const { waypoints, arrive, depart } = path
  const last = waypoints.length - 1
  const exitStart = depart[last] ?? 0
  const exitEnd = exitStart + 0.9
  const fadeEnd = exitEnd + 0.5
  state.twin = null
  state.bypass = null
  state.deck = 'embedding'
  state.presence = 1
  state.attention = 0
  state.core = 0
  state.sample = 0
  const firstArrive = arrive[0] ?? 0
  if (t < firstArrive) {
    const u = smoother(t / firstArrive)
    const inv = 1 - u
    state.main.x = path.start.x * inv
    state.main.y = path.start.y
    state.main.z = path.start.z * inv
    state.presence = Math.min(1, t / 0.35)
  } else if (t >= exitStart) {
    const u = smoother((t - exitStart) / (exitEnd - exitStart))
    const fromY = waypoints[last]?.y ?? 0
    state.main.x = 0
    state.main.y = fromY + (path.exitY - fromY) * u
    state.main.z = 0
    state.deck = 'lm-head'
    state.presence = t < exitEnd ? 1 : Math.max(0, 1 - (t - exitEnd) / (fadeEnd - exitEnd))
  } else {
    let i = 0
    while (i < last && t >= (arrive[i + 1] ?? Infinity)) i += 1
    const here = waypoints[i]!; const leave = depart[i] ?? 0; const next = waypoints[i + 1]
    state.deck = here.deck
    const u = t >= leave && next ? smoother((t - leave) / ((arrive[i + 1] ?? leave) - leave)) : 0
    state.main.x = 0
    state.main.y = here.y + (next ? (next.y - here.y) * u : 0)
    state.main.z = 0
  }
  const r1From = depart[0] ?? 0
  const r1To = arrive[3] ?? 0
  const r2From = depart[3] ?? 0
  const r2To = arrive[6] ?? 0
  if (t > r1From && t < r1To) {
    alongInto(path.meridians['residual-1'], path.meridianLengths['residual-1'], smoother((t - r1From) / (r1To - r1From)), twinBuf)
    state.twin = twinBuf
    state.bypass = 'residual-1'
  } else if (t > r2From && t < r2To) {
    alongInto(path.meridians['residual-2'], path.meridianLengths['residual-2'], smoother((t - r2From) / (r2To - r2From)), twinBuf)
    state.twin = twinBuf
    state.bypass = 'residual-2'
  }
  const aFrom = depart[2] ?? 0
  const aTo = arrive[3] ?? 0
  if (t > aFrom && t < aTo) state.attention = (t - aFrom) / (aTo - aFrom)
  const coreY = waypoints[5]?.y ?? 0
  state.core = Math.exp(-(((state.main.y - coreY) / 0.18) ** 2))
  const sFrom = arrive[last] ?? 0
  if (t > sFrom - 0.2) state.sample = Math.min(1, (t - (sFrom - 0.2)) / 0.3) * Math.max(0, 1 - Math.max(0, t - exitEnd) / 0.5)
  return state
}

export function signalAt(seconds: number): SignalState {
  return sampleSignal(
    seconds,
    { main: { x: 0, y: 0, z: 0 }, twin: null, bypass: null, deck: 'embedding', presence: 1, attention: 0, core: 0, sample: 0 },
    { x: 0, y: 0, z: 0 },
  )
}

// ---- Materials ----------------------------------------------------------------

interface Materials {
  porcelain: THREE.MeshPhysicalMaterial
  enamel: THREE.MeshPhysicalMaterial
  steel: THREE.MeshStandardMaterial
  warm: THREE.MeshPhysicalMaterial
  star: THREE.MeshBasicMaterial
  engraving: THREE.LineBasicMaterial
  faint: THREE.LineBasicMaterial
}

function materials(palette: ScenePalette): Materials {
  const enamelColor = new THREE.Color(palette.plate).lerp(new THREE.Color(palette.ink), ENAMEL_LIFT)
  const phys = (p: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(p)
  const line = (color: number, opacity: number) => new THREE.LineBasicMaterial({ color, transparent: true, opacity, toneMapped: false })
  return {
    porcelain: phys({ name: 'porcelain', color: palette.ink, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 0.7 }),
    enamel: phys({ name: 'enamel', color: enamelColor, roughness: 0.55, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.45 }),
    steel: new THREE.MeshStandardMaterial({ name: 'steel', color: palette.inkMuted, roughness: 0.26, metalness: 1, envMapIntensity: 1.1 }),
    warm: phys({ name: 'warm-core', color: palette.tierCore, emissive: palette.tierCore, emissiveIntensity: 0.22, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, userData: { warm: true } }),
    star: new THREE.MeshBasicMaterial({ name: 'star', color: palette.ink, toneMapped: false }),
    engraving: line(palette.accent, 0.55),
    faint: line(palette.grid, 0.32),
  }
}

/** An engraved face: canvas texture for a plate's top surface (null in Node). */
function engraving(size: number, draw: (ctx: CanvasRenderingContext2D, size: number) => void): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  draw(ctx, size)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

const css = (hex: number, alpha = 1): string => {
  const color = new THREE.Color(hex)
  return `rgb(${Math.round(color.r * 255)} ${Math.round(color.g * 255)} ${Math.round(color.b * 255)} / ${alpha})`
}

function addMesh<G extends THREE.BufferGeometry, M extends THREE.Material>(
  parent: THREE.Object3D,
  geometry: G,
  material: M,
  name: string,
  opts: { y?: number; pos?: THREE.Vector3; rx?: number; ry?: number; rz?: number; rot?: [number, number, number] } = {},
): THREE.Mesh<G, M> {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.name = name
  if (opts.pos) mesh.position.copy(opts.pos)
  if (opts.y !== undefined) mesh.position.y = opts.y
  if (opts.rot) mesh.rotation.set(...opts.rot)
  if (opts.rx !== undefined) mesh.rotation.x = opts.rx
  if (opts.ry !== undefined) mesh.rotation.y = opts.ry
  if (opts.rz !== undefined) mesh.rotation.z = opts.rz
  parent.add(mesh)
  return mesh
}

function addSpokes(parent: THREE.Object3D, count: number, radius: number, length: number, tube: number, y: number, offset: number, mat: THREE.Material): void {
  const geom = new THREE.CylinderGeometry(tube, tube, length, 6)
  for (let i = 0; i < count; i += 1) {
    const angle = offset + (i / count) * Math.PI * 2
    addMesh(parent, geom, mat, '', {
      pos: radial(radius, angle, y), ry: -angle, rz: Math.PI / 2,
    })
  }
}

/** Concentric rings and a degree scale, like the rim of a planisphere. */
function drawDial(ctx: CanvasRenderingContext2D, size: number, ink: string, base: string, ticks: number): void {
  const c = size / 2
  const seg = (a: number, r0: number, r1: number, lw: number) => {
    ctx.lineWidth = lw
    ctx.beginPath()
    ctx.moveTo(c + Math.cos(a) * r0 * c, c + Math.sin(a) * r0 * c)
    ctx.lineTo(c + Math.cos(a) * r1 * c, c + Math.sin(a) * r1 * c)
    ctx.stroke()
  }
  ctx.fillStyle = base
  ctx.fillRect(0, 0, size, size)
  ctx.strokeStyle = ink
  ctx.lineCap = 'butt'
  for (const [radius, width] of [[0.985, 3], [0.94, 1.5], [0.7, 1.2], [0.42, 1.2], [0.14, 1.5]] as const) {
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.arc(c, c, radius * c, 0, Math.PI * 2)
    ctx.stroke()
  }
  for (let tick = 0; tick < ticks; tick += 1) {
    const major = tick % (ticks / 12) === 0
    seg((tick / ticks) * Math.PI * 2, major ? 0.86 : 0.905, 0.94, major ? 2.4 : 1.2)
  }
  for (let line = 0; line < 12; line += 1) seg((line / 12) * Math.PI * 2, 0.16, 0.7, 1)
}

/**
 * Screen position, in CSS pixels, of a deck's left silhouette as `camera` sees
 * it: where a label in the left margin should point its leader.
 */
export function deckSilhouette(camera: THREE.Camera, deckId: string, width: number, height: number): { x: number; y: number } {
  _side.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize()
  _point.set(0, placement(cachedLayout(), deckId).y, 0)
    .addScaledVector(_side, -(RIM_RADIUS + 0.05))
    .project(camera)
  return { x: ((_point.x + 1) / 2) * width, y: ((1 - _point.y) / 2) * height }
}

/**
 * Horizontal screen span, in CSS pixels, of the whole instrument as `camera`
 * sees it, port badges included: a floating label placed outside it covers
 * no port. Every deck and the plinth are sampled on both sides, because the
 * nearest deck is the widest on screen under perspective.
 */
export function instrumentSpan(camera: THREE.Camera, width: number): { left: number; right: number } {
  _side.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize()
  let left = Number.POSITIVE_INFINITY
  let right = Number.NEGATIVE_INFINITY
  for (const [y, radius] of spanRings()) {
    for (const sign of [-1, 1]) {
      _point.set(0, y, 0).addScaledVector(_side, sign * radius).project(camera)
      const x = ((_point.x + 1) / 2) * width
      left = Math.min(left, x)
      right = Math.max(right, x)
    }
  }
  return { left, right }
}

// ---- The scene ------------------------------------------------------------------

export class TransformerScene implements SceneModule {
  private readonly palette: ScenePalette
  private partGroups = new Map<string, THREE.Object3D[]>()
  private signal: THREE.Group | null = null
  private head: THREE.Mesh | null = null
  private trail: THREE.InstancedMesh | null = null
  private twin: THREE.Mesh | null = null
  private pulses: Array<{ mesh: THREE.Mesh; segments: number }> = []
  private core: THREE.MeshPhysicalMaterial | null = null
  private sampled: THREE.MeshPhysicalMaterial | null = null
  private queryStar: THREE.Mesh | null = null
  private textures = new Map<string, THREE.CanvasTexture>()
  private readonly historyRing = new Float32Array(TRAIL * 2 * 3)
  private historyHead = 0
  private historyCount = 0
  private readonly trailMatrix = new THREE.Matrix4()
  private readonly trailPos = new THREE.Vector3()
  private readonly scratchSignal: SignalState = {
    main: { x: 0, y: 0, z: 0 }, twin: null, bypass: null, deck: 'embedding', presence: 1, attention: 0, core: 0, sample: 0,
  }
  private readonly scratchTwin: SignalPoint = { x: 0, y: 0, z: 0 }
  private time: number

  // Written out rather than as a parameter property: that is TypeScript-only
  // syntax, and Node strips types to load this file in the tests.
  constructor(palette: ScenePalette = FIELD_PALETTE) {
    this.palette = palette
    // Start in phase with the shared clock rather than at the same frame for everyone.
    this.time = (performance.now() / 1000) % JOURNEY_SECONDS
  }

  build(ctx: SceneContext): void {
    const layout = cachedLayout()
    // Materials are per assembly, never shared across them: isolation fades
    // one assembly's materials, and a shared steel would fade every deck.
    const m = (): Materials => materials(this.palette)

    for (const deck of DECKS) {
      const at = placement(layout, deck.id)
      const group = new THREE.Group()
      group.name = `assembly:${deck.id}`
      group.position.y = at.y
      this.buildDeck(group, deck, at, m())
      ctx.root.add(group)
      this.partGroups.set(deck.id, [group])
    }

    this.buildBypasses(ctx, m)
    this.buildFrame(ctx, layout, m())
    this.buildSignal(ctx, m())
    this.applyMotion(ctx.motion)
  }

  // ---- decks ----

  private plate(group: THREE.Group, at: DeckPlacement, material: THREE.Material, name: string, face: THREE.Texture | null): void {
    addMesh(group, new THREE.CylinderGeometry(RIM_RADIUS, RIM_RADIUS, at.plate, 96, 1), material, name)
    if (face) {
      addMesh(
        group,
        new THREE.CircleGeometry(RIM_RADIUS * 0.985, 96),
        new THREE.MeshBasicMaterial({ map: face, transparent: true, depthWrite: false, toneMapped: false }),
        `${name}:engraving`,
        { y: at.plate / 2 + 0.0015, rx: -Math.PI / 2 },
      )
    }
  }

  private engraved(ink: number, alpha: number, ticks: number): THREE.CanvasTexture | null {
    const key = `${ink}:${alpha}:${ticks}`
    const cached = this.textures.get(key)
    if (cached) return cached
    const texture = engraving(1024, (ctx, size) => drawDial(ctx, size, css(ink, alpha), 'rgb(0 0 0 / 0)', ticks))
    if (texture) this.textures.set(key, texture)
    return texture
  }

  private hoop(group: THREE.Group, name: string, tube: number, m: Materials, spokes: number, collar: number): void {
    addMesh(group, new THREE.TorusGeometry(RIM_RADIUS, tube, 10, 128), m.steel, `${name}:hoop`, { rx: Math.PI / 2 })
    addSpokes(group, spokes, RIM_RADIUS / 2, RIM_RADIUS, tube * 0.45, 0, MERIDIAN_AZIMUTH, m.steel)
    addMesh(group, new THREE.TorusGeometry(0.075, collar, 10, 32), m.steel, name, { rx: Math.PI / 2 })
  }

  private buildDeck(group: THREE.Group, deck: Deck, at: DeckPlacement, m: Materials): void {
    const top = at.plate / 2
    switch (deck.id) {
      case 'embedding': {
        this.plate(group, at, m.porcelain, 'embedding-plate', this.engraved(this.palette.plate, 0.5, 72))
        const tileGeom = new RoundedBoxGeometry(0.2, 0.06, 0.13, 2, 0.02)
        for (let index = 0; index < 8; index += 1) {
          const angle = FRONT + (index / 8) * Math.PI * 2
          addMesh(group, tileGeom, index === 0 ? m.porcelain : m.enamel, `token-tile:${index + 1}`, {
            pos: radial(0.62, angle, top + 0.03), ry: -angle,
          })
        }
        break
      }
      case 'norm-1':
      case 'norm-2': {
        this.hoop(group, `calibration-ring:${deck.id}`, 0.011, m, 3, 0.012)
        addMesh(
          group,
          new THREE.RingGeometry(RIM_RADIUS * 0.86, RIM_RADIUS * 0.995, 128, 1),
          new THREE.MeshBasicMaterial({ map: this.engraved(this.palette.accent, 0.9, 144), color: this.palette.accent, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }),
          `calibration-scale:${deck.id}`,
          { rx: -Math.PI / 2 },
        )
        break
      }
      case 'residual-1':
      case 'residual-2':
        this.hoop(group, `junction:${deck.id}`, 0.017, m, 4, 0.022)
        break
      case 'attention':
        this.plate(group, at, m.enamel, 'attention-plate', this.engraved(this.palette.accent, 0.26, 72))
        this.buildDome(group, top, deck.rise - 0.02, m)
        break
      case 'ffn':
        this.plate(group, at, m.enamel, 'ffn-plate', this.engraved(this.palette.accent, 0.26, 72))
        this.buildCore(group, top, m)
        break
      case 'lm-head':
        this.plate(group, at, m.porcelain, 'lm-head-plate', this.engraved(this.palette.plate, 0.5, 72))
        this.buildLogits(group, top, deck.rise, m)
        break
    }
  }

  private buildDome(group: THREE.Group, base: number, height: number, m: Materials): void {
    const wire: THREE.Vector3[] = []
    for (const elevation of [0, 30, 60]) {
      for (let s = 0; s < 96; s += 1) {
        wire.push(domePoint(domeDirection((s / 96) * 360, elevation), base, height), domePoint(domeDirection(((s + 1) / 96) * 360, elevation), base, height))
      }
    }
    for (let line = 0; line < 8; line += 1) {
      for (let s = 0; s < 24; s += 1) {
        wire.push(domePoint(domeDirection(line * 45, (s / 24) * 90), base, height), domePoint(domeDirection(line * 45, ((s + 1) / 24) * 90), base, height))
      }
    }
    const dome = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wire), m.faint)
    dome.name = 'attention-dome'
    group.add(dome)

    const query = domeDirection(QUERY_STAR.azimuth, QUERY_STAR.elevation)
    this.queryStar = addMesh(group, new THREE.SphereGeometry(0.042, 20, 12), m.star, 'query-star', { pos: domePoint(query, base, height) })

    for (const [index, key] of KEY_STARS.entries()) {
      const direction = domeDirection(key.azimuth, key.elevation)
      addMesh(group, new THREE.SphereGeometry(0.018 + key.weight * 0.05, 16, 10), m.star, `key-star:${index + 1}`, { pos: domePoint(direction, base, height) })
      const curve = new THREE.CatmullRomCurve3(greatCircle(query, direction, base, height))
      const segments = 48
      addMesh(
        group,
        new THREE.TubeGeometry(curve, segments, 0.005 + key.weight * 0.016, 6, false),
        new THREE.MeshBasicMaterial({ color: this.palette.accent, transparent: true, opacity: 0.35 + key.weight * 1.4, toneMapped: false }),
        `attention-arc:${index + 1}`,
      )
      const pulse = addMesh(
        group,
        new THREE.TubeGeometry(curve, segments, 0.008 + key.weight * 0.014, 6, false),
        new THREE.MeshBasicMaterial({ color: this.palette.ink, transparent: true, opacity: 0.9, toneMapped: false }),
        `attention-pulse:${index + 1}`,
      )
      pulse.visible = false
      this.pulses.push({ mesh: pulse, segments })
    }
  }

  private buildCore(group: THREE.Group, base: number, m: Materials): void {
    const coreY = base + 0.16
    addMesh(group, new THREE.SphereGeometry(0.17, 48, 32), m.warm, 'compute-core', { y: coreY })
    this.core = m.warm
    const hoopGeom = new THREE.TorusGeometry(0.25, 0.006, 8, 96)
    for (const [index, tilt] of [0.6, -0.6].entries()) {
      addMesh(group, hoopGeom, m.steel, `core-hoop:${index + 1}`, {
        y: coreY, rot: [Math.PI / 2 + tilt, 0, tilt * 0.6],
      })
    }
    const vaneGeoms = [
      new RoundedBoxGeometry(0.46, 0.2, 0.026, 1, 0.008),
      new RoundedBoxGeometry(0.46, 0.26, 0.026, 1, 0.008),
    ] as const
    for (let vane = 0; vane < 16; vane += 1) {
      const angle = (vane / 16) * Math.PI * 2 + Math.PI / 16
      const height = 0.2 + (vane % 2) * 0.06
      addMesh(group, vaneGeoms[vane % 2]!, m.enamel, `compute-vane:${vane + 1}`, {
        pos: radial(0.64, angle, base + height / 2), ry: -angle,
      })
    }
  }

  private buildLogits(group: THREE.Group, base: number, rise: number, m: Materials): void {
    const count = 28
    const logits = Array.from({ length: count }, (_, index) => Math.sin(index * 2.399) * 1.6 + Math.cos(index * 0.7) * 0.9)
    const winner = 5
    logits[winner] = 3.4
    const weights = logits.map((value) => Math.exp(value / 2.2))
    const peak = Math.max(...weights)
    const sampled = m.porcelain.clone()
    sampled.name = 'sampled-logit'
    sampled.emissive = new THREE.Color(this.palette.ink)
    sampled.emissiveIntensity = 0
    this.sampled = sampled
    for (let index = 0; index < count; index += 1) {
      const angle = FRONT + (index / count) * Math.PI * 2 - (winner / count) * Math.PI * 2
      const height = 0.04 + (rise - 0.05) * ((weights[index] ?? 0) / peak)
      addMesh(group, new RoundedBoxGeometry(0.045, height, 0.075, 1, 0.012), index === winner ? sampled : m.enamel, index === winner ? 'sampled-logit' : `logit-bank:${index + 1}`, {
        pos: radial(0.8, angle, base + height / 2), ry: -angle,
      })
    }
  }

  // ---- bypasses ----

  /**
   * The residual bypasses, as side meridians. A decoder block has exactly two,
   * and each starts at the input of the sub-layer it skips: the block input
   * around norm-1 + attention, and the first add around norm-2 + FFN. There is
   * no third: one existed briefly to match a concept render and taught an
   * architecture that does not exist.
   */
  private buildBypasses(ctx: SceneContext, m: () => Materials): void {
    const path = journey()
    for (const id of ['residual-1', 'residual-2'] as const) {
      const curve = new THREE.CatmullRomCurve3(path.meridians[id], false, 'centripetal')
      // Porcelain, not steel: the residual stream is the one path a reader must
      // be able to follow by eye from either side.
      const route = new THREE.Mesh(new THREE.TubeGeometry(curve, 160, 0.016, 10, false), m().porcelain)
      route.name = `bypass:${id}`
      ctx.root.add(route)
      this.partGroups.get(id)?.push(route)
    }
  }

  // ---- frame ----

  private buildFrame(ctx: SceneContext, layout: Map<string, DeckPlacement>, m: Materials): void {
    const frame = new THREE.Group()
    frame.name = 'assembly:frame'
    const crown = crownY(layout)
    const railBottom = BASE_Y + PLINTH_H

    addMesh(frame, new THREE.CylinderGeometry(0.42, 0.46, 0.035, 64), m.steel, 'instrument-foot', { y: FOOT_Y + 0.0175 })
    addMesh(frame, new THREE.CylinderGeometry(0.05, 0.07, BASE_Y - FOOT_Y, 24), m.steel, 'instrument-stem', { y: (BASE_Y + FOOT_Y) / 2 })
    addMesh(frame, new THREE.CylinderGeometry(PLINTH_R, PLINTH_R, PLINTH_H, 128), m.enamel, 'instrument-plinth', { y: BASE_Y + PLINTH_H / 2 })
    addMesh(frame, new THREE.TorusGeometry(PLINTH_R, 0.018, 10, 160), m.steel, 'instrument-bezel', { y: railBottom, rx: Math.PI / 2 })
    const face = this.engraved(this.palette.accent, 0.5, 360)
    if (face) {
      addMesh(
        frame,
        new THREE.CircleGeometry(PLINTH_R * 0.99, 128),
        new THREE.MeshBasicMaterial({ map: face, transparent: true, depthWrite: false, toneMapped: false }),
        'instrument-dial',
        { y: railBottom + 0.0015, rx: -Math.PI / 2 },
      )
    }
    addMesh(frame, new THREE.CylinderGeometry(0.013, 0.013, crown - railBottom, 12), m.steel, 'central-signal-rail', { y: (crown + railBottom) / 2 })
    addMesh(frame, new THREE.TorusGeometry(0.16, 0.022, 12, 64), m.steel, 'instrument-crown', { y: crown, rx: Math.PI / 2 })
    addMesh(frame, new THREE.TorusGeometry(0.1, 0.008, 8, 48), m.porcelain, 'crown-aperture', { y: crown + CROWN_H / 2 - 0.02, rx: Math.PI / 2 })
    const struts = new THREE.Group()
    addSpokes(struts, 3, 0.08, 0.16, 0.006, crown, 0, m.steel)
    frame.add(struts)

    const ys = DECKS.map((deck) => placement(layout, deck.id))
    const chevronGeom = new THREE.ConeGeometry(0.034, 0.06, 20)
    for (let index = 0; index < ys.length - 1; index += 1) {
      const below = ys[index] as DeckPlacement
      const above = ys[index + 1] as DeckPlacement
      addMesh(frame, chevronGeom, m.porcelain, `direction-chevron:${index + 1}`, {
        y: (below.top + (above.y - above.plate / 2)) / 2,
      })
    }

    const path = journey()
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([path.start, new THREE.Vector3(0, path.start.y, 0), new THREE.Vector3(0, path.exitY, 0)]),
      new THREE.LineDashedMaterial({ color: this.palette.accent, dashSize: 0.05, gapSize: 0.035, transparent: true, opacity: 0.7, toneMapped: false }),
    )
    line.computeLineDistances()
    line.name = '__signal-path'
    frame.add(line)
    ctx.root.add(frame)
    this.partGroups.set('__frame', [frame])
  }

  // ---- the token ----

  private buildSignal(ctx: SceneContext, m: Materials): void {
    const signal = new THREE.Group()
    signal.name = '__signal'
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.048, 24, 14), new THREE.MeshBasicMaterial({ color: this.palette.ink, transparent: true, toneMapped: false }))
    head.name = 'signal-head'
    head.renderOrder = 2
    addMesh(head, new THREE.TorusGeometry(0.1, 0.006, 6, 64), new THREE.MeshBasicMaterial({ color: this.palette.accent, transparent: true, opacity: 0.8, toneMapped: false }), '', { rx: Math.PI / 2 })
    const trail = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 10, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, toneMapped: false }), TRAIL)
    trail.name = 'signal-trail'
    trail.frustumCulled = false
    const plate = new THREE.Color(this.palette.plate)
    const accent = new THREE.Color(this.palette.accent)
    for (let index = 0; index < TRAIL; index += 1) trail.setColorAt(index, accent.clone().lerp(plate, index / TRAIL))
    const twin = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 10), m.star)
    twin.name = 'signal-twin'
    signal.add(head, trail, twin)
    ctx.root.add(signal)
    this.signal = signal; this.head = head; this.trail = trail; this.twin = twin
    this.partGroups.set('__signal', [signal])
    this.place(sampleSignal(this.time, this.scratchSignal, this.scratchTwin))
  }

  private place(state: SignalState): void {
    if (!this.head || !this.trail || !this.twin) return
    this.head.position.set(state.main.x, state.main.y, state.main.z)
    ;(this.head.material as THREE.MeshBasicMaterial).opacity = state.presence
    this.head.scale.setScalar(0.4 + 0.6 * state.presence)
    const cap = TRAIL * 2
    const writeOff = this.historyHead * 3
    this.historyRing[writeOff] = state.main.x
    this.historyRing[writeOff + 1] = state.main.y
    this.historyRing[writeOff + 2] = state.main.z
    this.historyHead = (this.historyHead + 1) % cap
    if (this.historyCount < cap) this.historyCount += 1
    for (let index = 0; index < TRAIL; index += 1) {
      const age = Math.min(index * 2, this.historyCount - 1)
      const slot = (this.historyHead - 1 - age + cap) % cap
      const off = slot * 3
      this.trailPos.set(this.historyRing[off]!, this.historyRing[off + 1]!, this.historyRing[off + 2]!)
      const scale = (1 - index / TRAIL) * state.presence
      this.trail.setMatrixAt(index, this.trailMatrix.makeScale(scale, scale, scale).setPosition(this.trailPos))
    }
    this.trail.instanceMatrix.needsUpdate = true
    this.twin.visible = state.twin !== null
    if (state.twin) this.twin.position.set(state.twin.x, state.twin.y, state.twin.z)
    for (const { mesh, segments } of this.pulses) {
      mesh.visible = state.attention > 0
      if (!mesh.visible) continue
      const perSegment = (mesh.geometry.index?.count ?? 0) / segments
      const head = Math.floor(smoother(state.attention) * segments)
      const start = Math.max(0, head - 10)
      mesh.geometry.setDrawRange(start * perSegment, (Math.min(segments, head) - start) * perSegment)
    }
    if (this.queryStar) this.queryStar.scale.setScalar(1 + 0.5 * Math.sin(Math.PI * state.attention))
    if (this.core) this.core.emissiveIntensity = 0.22 + 0.9 * state.core
    if (this.sampled) this.sampled.emissiveIntensity = 0.85 * state.sample
  }

  private applyMotion(motion: boolean): void {
    if (this.signal) this.signal.visible = motion
    if (motion) return
    for (const { mesh } of this.pulses) mesh.visible = false
    if (this.queryStar) this.queryStar.scale.setScalar(1)
    if (this.core) this.core.emissiveIntensity = 0.22
    if (this.sampled) this.sampled.emissiveIntensity = 0
    this.historyCount = 0
    this.historyHead = 0
  }

  update(ctx: SceneContext, dt: number): boolean {
    if (!this.signal) return false
    this.applyMotion(ctx.motion)
    if (!ctx.motion) return false
    this.time = (this.time + dt) % JOURNEY_SECONDS
    this.place(sampleSignal(this.time, this.scratchSignal, this.scratchTwin))
    return true
  }

  isolate(id: string | null): void {
    const targets = id === null ? null : new Set(isolationTargets(id))
    for (const [owner, objects] of this.partGroups) {
      const dim = targets !== null && !targets.has(owner)
      for (const object of objects) object.traverse((part) => {
        const material = (part as THREE.Mesh).material
        if (!material) return
        for (const mat of Array.isArray(material) ? material : [material]) {
          const baseOpacity = (mat.userData.baseOpacity as number | undefined) ?? mat.opacity
          const baseTransparent = (mat.userData.baseTransparent as boolean | undefined) ?? mat.transparent
          mat.userData.baseOpacity = baseOpacity
          mat.userData.baseTransparent = baseTransparent
          mat.transparent = baseTransparent || dim
          mat.opacity = dim ? DIM_OPACITY : baseOpacity
          mat.needsUpdate = true
        }
      })
    }
  }

  dispose(): void {
    // Every engraved texture is owned by materials mounted under ctx.root and
    // disposed once by disposeSubtree(root) in Stage.unmount().
    this.textures.clear()
    this.partGroups.clear()
    this.pulses = []
    this.signal = this.head = this.trail = this.twin = this.core = this.sampled = this.queryStar = null
    this.historyCount = 0
    this.historyHead = 0
  }
}

const TRAIL = 14
