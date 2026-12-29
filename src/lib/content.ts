import { getCollection, type CollectionEntry } from 'astro:content'
import { localePath, type Locale } from '~/lib/i18n'

/** The four depths, in descent order. The content schema and the card strata read this. */
export const TIERS = ['foundations', 'core', 'advanced', 'frontier'] as const
export type Tier = (typeof TIERS)[number]

/** The course's three parts: how a model works, building agent systems, and AI engineering in production. Each is a band of the sky. */
export const PARTS = ['models', 'agents', 'engineering'] as const
export type Part = (typeof PARTS)[number]

export type TrackData = {
  id: string
  order: number
  title: string
  summary: string
  tier: Tier
  part: Part
  locale: Locale
}

export type QuizItem = {
  question: string
  options: string[]
  correctIndex: number
  explanation: string
}

export type Citation = {
  title: string
  authors: string
  year: number
  url: string
}

export type LessonData = {
  id: string
  track: string
  order: number
  title: string
  summary: string
  tier: Tier
  locale: Locale
  prerequisites: string[]
  unlocks: string[]
  analogy: string
  teachBack: { prompt: string; modelAnswer: string }
  quiz: QuizItem[]
  lab?: { id: string; kind: 'canvas' | 'webgl' | 'calculator'; budgetKb: number }
  citations?: Citation[]
  citationsNotRequired?: string
  updated: Date
}

export type LessonEntry = Omit<CollectionEntry<'lessons'>, 'data'> & { data: LessonData }
export type TrackEntry = Omit<CollectionEntry<'tracks'>, 'data'> & { data: TrackData }

export function lessonPath(locale: Locale, lesson: LessonEntry): string {
  return localePath(locale, `/lessons/${lesson.data.track}/${lesson.data.id}/`)
}

export function trackPath(locale: Locale, trackId: string): string {
  return localePath(locale, `/tracks/${trackId}/`)
}

/** The track a lesson belongs to, from the same locale's tracks; a dangling id fails the build. */
export function trackOf(lesson: LessonEntry, tracks: readonly TrackEntry[]): TrackEntry {
  const track = tracks.find((candidate) => candidate.data.id === lesson.data.track)
  if (!track) throw new Error(`${lesson.data.locale}/${lesson.data.id}: no track "${lesson.data.track}"`)
  return track
}

export function sortLessons(
  lessons: readonly LessonEntry[],
  tracks: readonly TrackEntry[],
): LessonEntry[] {
  const trackOrder = new Map(tracks.map((track) => [track.data.id, track.data.order]))
  return lessons.toSorted((left, right) => {
    const byTrack = (trackOrder.get(left.data.track) ?? Number.MAX_SAFE_INTEGER)
      - (trackOrder.get(right.data.track) ?? Number.MAX_SAFE_INTEGER)
    return byTrack || left.data.order - right.data.order || left.data.id.localeCompare(right.data.id)
  })
}

export async function getLocaleCorpus(locale: Locale): Promise<{ tracks: TrackEntry[]; lessons: LessonEntry[] }> {
  const [allTracks, allLessons] = await Promise.all([getCollection('tracks'), getCollection('lessons')])
  const tracks = (allTracks as TrackEntry[])
    .filter((track) => track.data.locale === locale)
    .toSorted((left, right) => left.data.order - right.data.order)
  const lessons = (allLessons as LessonEntry[]).filter((lesson) => lesson.data.locale === locale)
  return { tracks, lessons }
}

export async function getLocaleCounts(locale: Locale): Promise<{ trackCount: number; lessonCount: number }> {
  const { tracks, lessons } = await getLocaleCorpus(locale)
  return { trackCount: tracks.length, lessonCount: lessons.length }
}

export async function getTrackStaticPaths(locale: Locale) {
  const { tracks, lessons } = await getLocaleCorpus(locale)
  return tracks.map((track, index) => ({
    params: { track: track.data.id },
    props: { track, lessons: lessons.filter((lesson) => lesson.data.track === track.data.id), nextTrack: tracks[index + 1] },
  }))
}

export async function getLessonStaticPaths(locale: Locale) {
  const { tracks, lessons } = await getLocaleCorpus(locale)
  const ordered = sortLessons(lessons, tracks)
  return ordered.map((lesson, index) => ({
    params: { slug: `${lesson.data.track}/${lesson.data.id}` },
    props: {
      lesson,
      track: trackOf(lesson, tracks),
      trackLessons: ordered.filter((candidate) => candidate.data.track === lesson.data.track),
      previous: index > 0 ? ordered[index - 1] : undefined,
      next: index + 1 < ordered.length ? ordered[index + 1] : undefined,
      prerequisites: ordered.filter((candidate) => lesson.data.prerequisites.includes(candidate.data.id)),
    },
  }))
}

export const SHORT_READ_MINUTES = 5
const WORDS_PER_MINUTE = 200
const readingMinutesCache = new WeakMap<LessonEntry, number>()

/**
 * Minutes to read a lesson's teaching text, rounded up: the MDX body plus the
 * analogy. Derived from the corpus at build time, identical for every visitor.
 * Markup, maths source and component calls are not words a reader reads.
 */
export function readingMinutes(lesson: LessonEntry): number {
  const cached = readingMinutesCache.get(lesson)
  if (cached !== undefined) return cached
  const text = `${lesson.body ?? ''} ${lesson.data.analogy}`
    .replace(/\$\$[\s\S]*?\$\$/gu, ' ')
    .replace(/<[^>]+>/gu, ' ')
    .replace(/^:::.*$/gmu, ' ')
    .replace(/[#*_`>|[\]()]/gu, ' ')
  const words = text.split(/\s+/u).filter((word) => /\p{L}/u.test(word)).length
  const minutes = Math.max(1, Math.ceil(words / WORDS_PER_MINUTE))
  readingMinutesCache.set(lesson, minutes)
  return minutes
}
