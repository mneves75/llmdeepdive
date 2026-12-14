/**
 * The curriculum sky: every lesson a star, every track a constellation.
 *
 * One deterministic layout feeds every chart on the site — the home chart, a
 * track's constellation, the "you are here" plate in a lesson header, and the
 * 3D sky that replaces the home chart when WebGL is available (it reads the
 * server-rendered SVG, so it cannot disagree with it).
 *
 * Nothing here is random at build time. Positions come from a hash of the
 * lesson id, so both locales draw the identical sky and a rebuild is
 * byte-identical. Adding a lesson moves only its own constellation.
 *
 * What the drawing encodes (and nothing else):
 * - a constellation's stars are its lessons, joined in course order;
 * - a star's size is its in-degree in the prerequisite graph — the lessons
 *   other lessons stand on are the bright ones;
 * - a star's pigment is its tier (spectral class, hot to cool with depth);
 * - constellations sit left to right in track order, alternating above and
 *   below the course's ecliptic; within one, lessons run as a serpentine;
 * - each part of the course (how models work, then building agent systems) is
 *   its own band with its own ecliptic, the second below the first, so one
 *   chart still holds the whole course and a page keeps one WebGL context.
 */

export const SKY_WIDTH = 1000
/** One part's band. A sky is as tall as its bands plus the gaps between them. */
export const BAND_HEIGHT = 560
/** Clear sky between bands: the lower names of one band and the upper names of the next, as number-only names on a phone (~90 units tall), must not meet. */
const BAND_GAP = 60
/** A part's name sits this far in from its band's top-left corner, clear of the neatline's 9-unit ticks. */
export const PART_LABEL_INSET = 10

export interface SkyTrackInput {
  id: string
  order: number
  tier: string
  title: string
  /** The part of the course; each part is one band of the sky, in order of its first track. */
  part: string
}

export interface SkyLessonInput {
  id: string
  track: string
  order: number
  prerequisites: readonly string[]
}

export interface SkyStar {
  id: string
  track: string
  tier: string
  x: number
  y: number
  /** Drawn radius in sky units. */
  r: number
  /** How many lessons list this one as a prerequisite. */
  inDegree: number
}

export interface SkyConstellation {
  id: string
  order: number
  tier: string
  title: string
  part: string
  /** Stars in course order. */
  stars: SkyStar[]
  /** Consecutive pairs, in course order. */
  lines: Array<[SkyStar, SkyStar]>
  box: { x: number; y: number; width: number; height: number }
  /** Where the name plate hangs (above or below the figure, away from neighbours). */
  label: { x: number; y: number; anchor: 'above' | 'below' }
}

export interface SkyBand {
  part: string
  /** The band's top edge in sky units. */
  top: number
}

export interface Sky {
  width: number
  height: number
  /** One per part, top to bottom. */
  bands: SkyBand[]
  constellations: SkyConstellation[]
  stars: SkyStar[]
}

/** FNV-1a, 32-bit. Stable across engines; good enough to scatter a walk. */
function hash(text: string): number {
  let value = 0x811c9dc5
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index)
    value = Math.imul(value, 0x01000193)
  }
  return value >>> 0
}

/** A value in [0, 1) derived from a key and a salt. */
function unit(key: string, salt: string): number {
  return hash(`${salt}:${key}`) / 0x1_0000_0000
}

const round = Math.round
const round1 = (value: number): number => Math.round(value * 10) / 10

const MIN_RADIUS = 2.2
const MAX_RADIUS = 6
const MAX_DEGREE_FOR_SCALE = 6
/** How far every other name in a row steps outward, in sky units: more than a two-line name is tall at 1280px (Chromium), with room for the dome compressing it near the top corners. */
const LABEL_STAGGER = 68
/** Air between any star and the plate's neatline, in sky units. */
const PLATE_MARGIN = 16
/** Half the widest name, in sky units, where names are shown (a chart of 38rem or more): ~174 wide at 602px, ~192 at 545px. A first or last figure stays this far from the edge so its centred name does too. */
const NAME_HALF_WIDTH = 100

export function buildSky(tracks: readonly SkyTrackInput[], lessons: readonly SkyLessonInput[]): Sky {
  // A track whose lessons have not landed yet has no figure to draw.
  const withLessons = new Set(lessons.map((lesson) => lesson.track))
  const ordered = [...tracks].filter((track) => withLessons.has(track.id)).sort((left, right) => left.order - right.order)
  const parts = [...new Set(ordered.map((track) => track.part))]
  const inDegree = new Map<string, number>()
  for (const lesson of lessons) {
    for (const prerequisite of lesson.prerequisites) inDegree.set(prerequisite, (inDegree.get(prerequisite) ?? 0) + 1)
  }
  const constellations = parts.flatMap((part, band) => layoutBand(
    ordered.filter((track) => track.part === part),
    lessons,
    inDegree,
    band * (BAND_HEIGHT + BAND_GAP),
  ))
  const height = Math.max(parts.length, 1) * BAND_HEIGHT + Math.max(parts.length - 1, 0) * BAND_GAP
  const bands = parts.map((part, band) => ({ part, top: band * (BAND_HEIGHT + BAND_GAP) }))
  return { width: SKY_WIDTH, height, bands, constellations, stars: constellations.flatMap((item) => item.stars) }
}

/** One band: the layout every chart used before the course had parts, shifted down by `bandTop`. */
function layoutBand(
  ordered: readonly SkyTrackInput[],
  lessons: readonly SkyLessonInput[],
  inDegree: ReadonlyMap<string, number>,
  bandTop: number,
): SkyConstellation[] {
  const count = Math.max(ordered.length, 1)

  // Wide enough that the first and last columns sit about NAME_HALF_WIDTH in
  // from the edge, so edge names stay on the plate without being pulled onto
  // a neighbour.
  const marginX = 70
  const cell = (SKY_WIDTH - marginX * 2) / count
  const constellations = ordered.map((track, index): SkyConstellation => {
    const trackLessons = lessons
      .filter((lesson) => lesson.track === track.id)
      .sort((left, right) => left.order - right.order)

    // Two staggered rows along the course's ecliptic: even tracks above, odd
    // below, so each figure can be wider than one column without touching a
    // neighbour, and names sit on the outer side of their row.
    const centerX = marginX + cell * (index + 0.5)
    const high = index % 2 === 0
    const centerY = bandTop + BAND_HEIGHT * (high ? 0.33 : 0.67) + Math.sin(index * 1.7) * 14
    const width = cell * 1.65
    const height = BAND_HEIGHT * 0.24

    // A serpentine with seeded jitter: lessons run left to right, step down,
    // run back. Every figure stays landscape and compact, reads in course
    // order, and still looks drawn by hand rather than gridded.
    const columns = Math.max(2, Math.ceil(Math.sqrt(trackLessons.length * 1.8)))
    const raw = trackLessons.map((lesson, step) => {
      const row = Math.floor(step / columns)
      const along = step % columns
      const column = row % 2 === 0 ? along : columns - 1 - along
      return {
        lesson,
        x: column + (unit(lesson.id, 'jitter-x') - 0.5) * 0.75,
        y: row * 1.15 + (unit(lesson.id, 'jitter-y') - 0.5) * 0.75,
      }
    })

    const xs = raw.map((point) => point.x)
    const ys = raw.map((point) => point.y)
    const minX = Math.min(...xs, 0)
    const maxX = Math.max(...xs, 0)
    const minY = Math.min(...ys, 0)
    const maxY = Math.max(...ys, 0)
    const spanX = Math.max(maxX - minX, 1)
    const spanY = Math.max(maxY - minY, 1)
    // Small tracks stay small: a four-lesson track is a small figure, not one
    // stretched across its whole column.
    const scale = Math.min(width / spanX, height / spanY, 22 + trackLessons.length * 3)
    // Keep the figure off the plate's neatline, and far enough in that the
    // name centred over it stays on the plate: shift it inward if its column
    // sits at the edge of the chart.
    const halfWidth = (spanX * scale) / 2 + MAX_RADIUS
    const inset = Math.max(PLATE_MARGIN + halfWidth, NAME_HALF_WIDTH)
    const clampedX = Math.min(Math.max(centerX, inset), SKY_WIDTH - inset)
    const offsetX = clampedX - ((minX + maxX) / 2) * scale
    const offsetY = centerY - ((minY + maxY) / 2) * scale

    const stars = raw.map(({ lesson, x, y }): SkyStar => {
      const degree = inDegree.get(lesson.id) ?? 0
      const r = MIN_RADIUS + (Math.min(degree, MAX_DEGREE_FOR_SCALE) / MAX_DEGREE_FOR_SCALE) * (MAX_RADIUS - MIN_RADIUS)
      return {
        id: lesson.id,
        track: track.id,
        tier: track.tier,
        x: round(offsetX + x * scale),
        y: round(offsetY + y * scale),
        r: round1(r),
        inDegree: degree,
      }
    })

    const left = Math.min(...stars.map((star) => star.x))
    const right = Math.max(...stars.map((star) => star.x))
    const top = Math.min(...stars.map((star) => star.y))
    const bottom = Math.max(...stars.map((star) => star.y))
    const box = { x: round(left), y: round(top), width: round(right - left), height: round(bottom - top) }
    // The vertical line is set below, once every figure in the row is known.
    // A seeded figure is not symmetric about its column, so the name is held
    // inside the plate as well; at the bound it still hangs over its figure.
    const labelX = Math.min(Math.max((left + right) / 2, NAME_HALF_WIDTH), SKY_WIDTH - NAME_HALF_WIDTH)
    const label = { x: round(labelX), y: high ? top : bottom, anchor: high ? 'above' as const : 'below' as const }

    return {
      id: track.id,
      order: track.order,
      tier: track.tier,
      title: track.title,
      part: track.part,
      stars,
      lines: stars.slice(1).map((star, step): [SkyStar, SkyStar] => [stars[step] as SkyStar, star]),
      box,
      label,
    }
  })

  // Names sit on two lines per row, measured from the row's outermost figure,
  // so a staggered name never lands level with its neighbour however tall the
  // figures between them are.
  const highTop = Math.min(...constellations.filter((item) => item.label.anchor === 'above').map((item) => item.box.y))
  const lowBottom = Math.max(...constellations.filter((item) => item.label.anchor === 'below').map((item) => item.box.y + item.box.height))
  for (const [index, constellation] of constellations.entries()) {
    const stagger = Math.floor(index / 2) % 2 === 1 ? LABEL_STAGGER : 0
    constellation.label.y = constellation.label.anchor === 'above'
      ? round(highTop - 22 - stagger)
      : round(lowBottom + 24 + stagger)
  }
  return constellations
}

/** A viewBox that frames one constellation with room for its markers. */
export function constellationViewBox(constellation: SkyConstellation, padding = 18): string {
  const { box } = constellation
  const width = Math.max(box.width, 60) + padding * 2
  const height = Math.max(box.height, 40) + padding * 2
  const x = box.x + box.width / 2 - width / 2
  const y = box.y + box.height / 2 - height / 2
  return `${round(x)} ${round(y)} ${round(width)} ${round(height)}`
}

/** SVG path data for a constellation's lines, in course order (omits redundant `L`). */
export function constellationPath(constellation: SkyConstellation): string {
  return constellation.stars.map((star, index) => `${index === 0 ? 'M' : ''}${star.x} ${star.y}`).join(' ')
}

/** Total path length, for stroke draw-on animation (`pathLength` normalises it, this sizes the dash). */
export function pathLength(constellation: SkyConstellation): number {
  let total = 0
  for (const [from, to] of constellation.lines) total += Math.hypot(to.x - from.x, to.y - from.y)
  return round(total)
}
