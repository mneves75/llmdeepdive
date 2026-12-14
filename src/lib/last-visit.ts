import {
  isComplete,
  type DatasetElement,
  type ProgressLocale,
  type ReadableStorage,
} from './progress-core.ts'

export interface LastVisit {
  id: string
  /** Site path of the lesson, always this locale's own lesson route. */
  path: string
  title: string
  /** Course position, e.g. "4.2". */
  position: string
}

export const lastVisitKey = (locale: ProgressLocale): string => `ldd:last:${locale}`

const ID = /^\d+\.\d+-[a-z0-9]+(?:-[a-z0-9]+)*$/u
const POSITION = /^\d+\.\d+$/u
const MAX_TITLE = 160

function lessonPathPattern(locale: ProgressLocale): RegExp {
  const prefix = locale === 'pt-br' ? '/pt-br' : ''
  return new RegExp(`^${prefix}/lessons/\\d+-[a-z0-9-]+/\\d+\\.\\d+-[a-z0-9-]+/$`, 'u')
}

export function parseLastVisit(raw: string | null, locale: ProgressLocale): LastVisit | null {
  if (!raw) return null
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return null
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  const id = 'id' in value ? value.id : undefined
  const path = 'path' in value ? value.path : undefined
  const title = 'title' in value ? value.title : undefined
  const position = 'position' in value ? value.position : undefined
  if (typeof id !== 'string' || !ID.test(id)) return null
  if (typeof path !== 'string' || !lessonPathPattern(locale).test(path)) return null
  if (typeof title !== 'string' || title.trim() === '' || title.length > MAX_TITLE) return null
  if (typeof position !== 'string' || !POSITION.test(position)) return null
  return { id, path, title, position }
}

export interface MiniSvgTarget {
  querySelectorAll(selector: string): Iterable<{ remove(): void }>
  appendChild(node: unknown): void
}

export interface MiniCircleStub {
  dataset: Record<string, string | undefined>
  setAttribute(name: string, value: string): void
}

export interface MiniFigureElement extends DatasetElement {
  style: { getPropertyValue(name: string): string }
  querySelector(selector: string): unknown
}

/** Stamps filled `<circle data-complete="true">` onto `--mini` SVGs for completed lessons. */
export function markMiniConstellations(
  figures: Iterable<MiniFigureElement>,
  storage: ReadableStorage,
  locale: ProgressLocale,
  createCircle: () => MiniCircleStub = () => document.createElementNS('http://www.w3.org/2000/svg', 'circle'),
): void {
  for (const figure of figures) {
    const ids = (figure.dataset.m ?? '').split(' ').filter(Boolean)
    if (ids.length === 0) continue
    const svg = figure.querySelector('.constellation__lines') as MiniSvgTarget | null
    const path = figure.querySelector('.constellation__path') as { getAttribute(name: string): string | null } | null
    if (!svg || !path) continue
    for (const prior of [...svg.querySelectorAll('circle[data-complete="true"]')]) prior.remove()
    const done = ids.map((id) => isComplete(storage, locale, id))
    if (!done.some(Boolean)) continue
    const coords = (path.getAttribute('d') ?? '').replace(/^M/u, '').trim().split(/\s+/u)
    const line = Number.parseFloat(figure.style.getPropertyValue('--line')) || 0.6
    const r = (5.1 * line).toFixed(2)
    for (let i = 0; i < done.length; i += 1) {
      if (!done[i]) continue
      const cx = coords[i * 2]
      const cy = coords[i * 2 + 1]
      if (!cx || !cy) continue
      const circle = createCircle()
      circle.dataset.complete = 'true'
      circle.setAttribute('cx', cx)
      circle.setAttribute('cy', cy)
      circle.setAttribute('r', r)
      svg.appendChild(circle)
    }
  }
}
