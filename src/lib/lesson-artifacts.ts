/**
 * Extracts embedded visual artifact metadata directly from a lesson's MDX body
 * and resolves every entry against the real figure registry.
 *
 * Single source of truth for both the top-of-lesson Notion-style Artifact Jump
 * Strip (`Lesson.astro`) and per-lesson artifact indicators on track pages
 * (`TrackListing.astro`). Nothing here can drift from the real corpus.
 */
import { getFigure } from '~/lib/figures'
import type { FigureKind } from '~/lib/figures/types'
import type { Locale } from '~/lib/i18n'

export interface LessonArtifactRef {
  readonly id: string
  readonly anchor: string
  readonly kind: FigureKind
  readonly title: string
  readonly frameCount: number
}

const FIGURE_TAG = /<Figure\s+id="([^"]+)"\s*\/>/gu

export function lessonArtifacts(body: string | undefined, locale: Locale): LessonArtifactRef[] {
  if (!body) return []
  const seen = new Set<string>()
  const out: LessonArtifactRef[] = []
  for (const match of body.matchAll(FIGURE_TAG)) {
    const id = match[1]
    if (!id || seen.has(id)) continue
    seen.add(id)
    const figure = getFigure(id)
    if (!figure) continue
    const frameCount = figure.steps ? figure.steps.length : 1
    const kind: FigureKind = figure.steps?.[0]?.body.kind ?? figure.body?.kind ?? 'flow'
    out.push({
      id,
      anchor: `fig-${id}`,
      kind,
      title: figure.title[locale],
      frameCount,
    })
  }
  return out
}

const isDataKind = (kind: FigureKind): boolean => kind === 'plot' || kind === 'grid'

export function lessonNeedsDataFigureCss(body: string | undefined): boolean {
  if (!body) return false
  for (const match of body.matchAll(FIGURE_TAG)) {
    const id = match[1]
    if (!id) continue
    const figure = getFigure(id)
    if (!figure) continue
    if (figure.body && isDataKind(figure.body.kind)) return true
    if (figure.steps?.some((step) => isDataKind(step.body.kind))) return true
  }
  return false
}
