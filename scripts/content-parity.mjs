#!/usr/bin/env node
import { relative, resolve, sep } from 'node:path'
import { bilingualContentFailures } from './content-locale.mjs'
import { readFileSync } from 'node:fs'
import { displayPath, formatOutcome, hasField, isDirectRun, objectArrayField, objectField, printOutcome, readLessons, scalarField, stringArrayField, stringField, walkFiles } from './content-utils.mjs'

const TRACK_EXTENSIONS = new Set(['.json'])

// Fields that describe a lesson's place in the course rather than its prose.
// They must be identical across locales: a translated `order`, `tier` or
// prerequisite silently reorders the curriculum or breaks unlocks in one
// language only. `updated` is deliberately absent — a locale may be revised on
// its own date — and citation titles and authors are translated prose.
const STRUCTURAL_SCALARS = ['order', 'tier']
const STRUCTURAL_ARRAYS = ['prerequisites', 'unlocks']
const STRUCTURAL_TRACK_FIELDS = ['id', 'order', 'tier', 'part']

// A learner who always picks the longest option, or the shortest, should not
// pass. When the review of 2026-10-18 counted, the correct option was uniquely
// the longest in ~89% of items; random placement among four options gives
// ~25% each way. Longest is capped below chance because the habit it guards
// against is the one this corpus had; shortest only at chance-plus-margin,
// because tightening a long correct answer is how a repair can overshoot.
// A track of ten or more items must place the correct option at a unique
// length extreme at least this often, or "never pick an extreme" works.
const LENGTH_CUE_FLOOR = 0.1
const LENGTH_CUE_CAPS = {
  longest: { corpus: 0.2, track: 0.5 },
  shortest: { corpus: 0.35, track: 0.5 },
}

function correctIsUniquely(direction, options, correctIndex) {
  const lengths = options.map((option) => String(option).length)
  const correct = lengths[correctIndex]
  return lengths.every((length, index) => index === correctIndex || (direction === 'longest' ? length < correct : length > correct))
}

function same(left, right) {
  return JSON.stringify(left) === JSON.stringify(right)
}

function citationSources(lesson) {
  return (objectArrayField(lesson.frontmatter, 'citations', lesson.file) ?? []).map((citation) => ({ url: citation.url, year: citation.year }))
}

function structuralLessonFailures(id, en, pt) {
  const failures = []
  for (const field of STRUCTURAL_SCALARS) {
    const enValue = scalarField(en.frontmatter, field, en.file)
    const ptValue = scalarField(pt.frontmatter, field, pt.file)
    if (!same(enValue, ptValue)) failures.push('Lesson "' + id + '" ' + field + ' is ' + JSON.stringify(enValue) + ' in en but ' + JSON.stringify(ptValue) + ' in pt-br')
  }
  for (const field of STRUCTURAL_ARRAYS) {
    if (!same(stringArrayField(en.frontmatter, field, en.file), stringArrayField(pt.frontmatter, field, pt.file))) {
      failures.push('Lesson "' + id + '" has different ' + field + ' across locales')
    }
  }
  if (!same(objectField(en.frontmatter, 'lab', en.file), objectField(pt.frontmatter, 'lab', pt.file))) {
    failures.push('Lesson "' + id + '" declares a different lab across locales')
  }
  if (hasField(en.frontmatter, 'citationsNotRequired') !== hasField(pt.frontmatter, 'citationsNotRequired')) {
    failures.push('Lesson "' + id + '" uses a different citation policy across locales')
  }
  if (!same(citationSources(en), citationSources(pt))) {
    failures.push('Lesson "' + id + '" cites different sources (url/year, in order) across locales')
  }
  const enQuizzes = objectArrayField(en.frontmatter, 'quiz', en.file) ?? []
  const ptQuizzes = objectArrayField(pt.frontmatter, 'quiz', pt.file) ?? []
  for (let index = 0; index < Math.min(enQuizzes.length, ptQuizzes.length); index += 1) {
    const enOptions = enQuizzes[index]?.options
    const ptOptions = ptQuizzes[index]?.options
    if (Array.isArray(enOptions) && Array.isArray(ptOptions) && enOptions.length !== ptOptions.length) {
      failures.push('Lesson "' + id + '" quiz ' + (index + 1) + ' has ' + enOptions.length + ' option(s) in en but ' + ptOptions.length + ' in pt-br')
    }
  }
  return failures
}

function readTrack(file) {
  try {
    const value = JSON.parse(readFileSync(file, 'utf8'))
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
  } catch (error) {
    throw new Error(displayPath(file) + ': invalid JSON: ' + (error instanceof Error ? error.message : String(error)), { cause: error })
  }
}

export function runContentParity(options = {}) {
  try {
    const contentRoot = resolve(options.contentRoot ?? process.env.LLMDEEPDIVE_CONTENT_ROOT ?? 'src/content')
    const tracksRoot = resolve(contentRoot, 'tracks')
    const lessons = options.lessons ?? readLessons(contentRoot)
  const failures = []
  const byLocale = new Map([['en', new Map()], ['pt-br', new Map()]])
  const quizPositions = new Map([['en', new Map()], ['pt-br', new Map()]])
  const lengthCues = new Map([['en', new Map()], ['pt-br', new Map()]])

  for (const lesson of lessons) {
    if (!byLocale.has(lesson.locale)) {
      failures.push(displayPath(lesson.file) + ': unsupported locale directory "' + lesson.locale + '"')
      continue
    }
    if (!lesson.id) {
      failures.push(displayPath(lesson.file) + ': missing non-empty frontmatter id')
      continue
    }
    const declaredLocale = lesson.frontmatter.match(/^locale:\s*"([^"]+)"$/mu)?.[1]
    if (declaredLocale !== lesson.locale) {
      failures.push(displayPath(lesson.file) + ': frontmatter locale "' + (declaredLocale ?? 'missing') + '" does not match directory "' + lesson.locale + '"')
    }
    const localeEntries = byLocale.get(lesson.locale)
    if (localeEntries?.has(lesson.id)) {
      failures.push(displayPath(lesson.file) + ': duplicate lesson id "' + lesson.id + '" in ' + lesson.locale)
    } else {
      localeEntries?.set(lesson.id, lesson)
    }
  }

  const english = byLocale.get('en') ?? new Map()
  const portuguese = byLocale.get('pt-br') ?? new Map()
  const missingInPortuguese = [...english.keys()].filter((id) => !portuguese.has(id)).sort()
  const missingInEnglish = [...portuguese.keys()].filter((id) => !english.has(id)).sort()
  if (missingInPortuguese.length) failures.push('Missing in pt-br: ' + missingInPortuguese.join(', '))
  if (missingInEnglish.length) failures.push('Missing in en: ' + missingInEnglish.join(', '))

  // Body shape must match across locales. A paragraph-level edit that replaces
  // text up to the next blank line silently deletes adjacent list items, and no
  // existing gate sees it: the frontmatter matches, the prose is translated, and
  // both files still build. Counting headings and top-level list items catches
  // the loss without pretending to compare wording.
  const shapeOf = (lesson) => ({
    headings: (lesson.body.match(/^## /gmu) ?? []).length,
    comments: (lesson.body.match(/^:::\w+/gmu) ?? []).length,
    bullets: (lesson.body.match(/^- /gmu) ?? []).length,
  })
  for (const [id, en] of english) {
    const pt = portuguese.get(id)
    if (!pt) continue
    const enShape = shapeOf(en)
    const ptShape = shapeOf(pt)
    for (const key of ['headings', 'comments', 'bullets']) {
      if (enShape[key] !== ptShape[key]) {
        failures.push('Lesson "' + id + '" has ' + enShape[key] + ' ' + key + ' in en but ' + ptShape[key] + ' in pt-br')
      }
    }
  }

  const trackFiles = walkFiles(tracksRoot, TRACK_EXTENSIONS)
  if (trackFiles.length === 0) throw new Error(displayPath(tracksRoot) + ' contains no track files')
  const tracksByLocale = new Map([['en', new Map()], ['pt-br', new Map()]])
  for (const file of trackFiles) {
    const parts = relative(tracksRoot, file).split(sep)
    const trackLocale = parts.shift() ?? ''
    const key = parts.join('/').replace(/\.json$/u, '')
    const localeEntries = tracksByLocale.get(trackLocale)
    if (!localeEntries) {
      failures.push(displayPath(file) + ': unsupported track locale directory "' + trackLocale + '"')
    } else if (localeEntries.has(key)) {
      failures.push(displayPath(file) + ': duplicate track key "' + key + '" in ' + trackLocale)
    } else {
      localeEntries.set(key, file)
    }
  }
  const englishTracks = tracksByLocale.get('en') ?? new Map()
  const portugueseTracks = tracksByLocale.get('pt-br') ?? new Map()
  const tracksMissingInPortuguese = [...englishTracks.keys()].filter((key) => !portugueseTracks.has(key)).sort()
  const tracksMissingInEnglish = [...portugueseTracks.keys()].filter((key) => !englishTracks.has(key)).sort()
  for (const [trackLocale, tracks] of tracksByLocale) {
    for (const [key, file] of tracks) {
      const track = readTrack(file)
      if (track.id !== undefined && track.id !== key) failures.push(displayPath(file) + ': track id "' + track.id + '" does not match its file name')
      if (track.locale !== undefined && track.locale !== trackLocale) failures.push(displayPath(file) + ': track locale "' + track.locale + '" does not match directory "' + trackLocale + '"')
    }
  }
  for (const [key, enFile] of englishTracks) {
    const ptFile = portugueseTracks.get(key)
    if (!ptFile) continue
    const enTrack = readTrack(enFile)
    const ptTrack = readTrack(ptFile)
    for (const field of STRUCTURAL_TRACK_FIELDS) {
      if (!same(enTrack[field], ptTrack[field])) {
        failures.push('Track "' + key + '" ' + field + ' is ' + JSON.stringify(enTrack[field]) + ' in en but ' + JSON.stringify(ptTrack[field]) + ' in pt-br')
      }
    }
  }
  if (tracksMissingInPortuguese.length) failures.push('Tracks missing in pt-br: ' + tracksMissingInPortuguese.join(', '))
  if (tracksMissingInEnglish.length) failures.push('Tracks missing in en: ' + tracksMissingInEnglish.join(', '))

  // The sky draws nothing for a track without lessons, so a track JSON that
  // lands alone would vanish from the chart while the catalogs still list it.
  for (const [trackLocale, tracks] of tracksByLocale) {
    const used = new Set([...(byLocale.get(trackLocale) ?? new Map()).values()].map((lesson) => stringField(lesson.frontmatter, 'track', lesson.file)))
    for (const key of tracks.keys()) if (!used.has(key)) failures.push('track "' + key + '" has no lessons in ' + trackLocale)
  }

  for (const [lessonLocale, localeLessons] of byLocale) {
    const localeTracks = tracksByLocale.get(lessonLocale) ?? new Map()
    for (const lesson of localeLessons.values()) {
      const track = stringField(lesson.frontmatter, 'track', lesson.file)
      if (!track) failures.push(displayPath(lesson.file) + ': missing non-empty frontmatter track')
      else if (!localeTracks.has(track)) {
        failures.push(displayPath(lesson.file) + ': track "' + track + '" does not resolve in ' + lessonLocale)
      }
      const quizzes = objectArrayField(lesson.frontmatter, 'quiz', lesson.file) ?? []
      const localeQuizPositions = quizPositions.get(lessonLocale)
      const trackPositions = (track && localeQuizPositions?.get(track)) ?? new Map()
      if (track && localeQuizPositions) localeQuizPositions.set(track, trackPositions)
      for (const [quizIndex, quiz] of quizzes.entries()) {
        const options = quiz.options
        const correctIndex = quiz.correctIndex
        if (!Array.isArray(options) || options.length < 2) {
          failures.push(displayPath(lesson.file) + ': quiz ' + (quizIndex + 1) + ' needs at least two options')
          continue
        }
        if (!Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= options.length) {
          failures.push(displayPath(lesson.file) + ': quiz ' + (quizIndex + 1) + ' has invalid correctIndex')
          continue
        }
        const ordinalPositions = trackPositions.get(quizIndex) ?? []
        trackPositions.set(quizIndex, ordinalPositions)
        ordinalPositions.push(correctIndex)
        const localeCues = lengthCues.get(lessonLocale)
        if (track && localeCues) {
          const counts = localeCues.get(track) ?? { items: 0, longest: 0, shortest: 0 }
          localeCues.set(track, counts)
          counts.items += 1
          if (correctIsUniquely('longest', options, correctIndex)) counts.longest += 1
          if (correctIsUniquely('shortest', options, correctIndex)) counts.shortest += 1
        }
      }
    }
  }
  for (const id of english.keys()) {
    const enLesson = english.get(id)
    const ptLesson = portuguese.get(id)
    if (!enLesson || !ptLesson) continue
    const enTrack = stringField(enLesson.frontmatter, 'track', enLesson.file)
    const ptTrack = stringField(ptLesson.frontmatter, 'track', ptLesson.file)
    if (enTrack !== ptTrack) {
      failures.push('Lesson "' + id + '" is in track "' + enTrack + '" for en but "' + ptTrack + '" for pt-br')
    }
    const enQuizzes = objectArrayField(enLesson.frontmatter, 'quiz', enLesson.file) ?? []
    const ptQuizzes = objectArrayField(ptLesson.frontmatter, 'quiz', ptLesson.file) ?? []
    if (enQuizzes.length !== ptQuizzes.length) {
      failures.push('Lesson "' + id + '" has ' + enQuizzes.length + ' quiz item(s) in en but ' + ptQuizzes.length + ' in pt-br')
    }
    const comparableQuizzes = Math.min(enQuizzes.length, ptQuizzes.length)
    for (let index = 0; index < comparableQuizzes; index += 1) {
      if (enQuizzes[index]?.correctIndex !== ptQuizzes[index]?.correctIndex) {
        failures.push('Lesson "' + id + '" quiz ' + (index + 1) + ' has different correctIndex values across locales')
      }
    }
    failures.push(...structuralLessonFailures(id, enLesson, ptLesson))
    for (const failure of bilingualContentFailures(enLesson, ptLesson)) {
      failures.push(displayPath(ptLesson.file) + ': ' + failure)
    }
  }

  for (const [locale, tracks] of quizPositions) {
    for (const [track, positionsByOrdinal] of tracks) {
      for (const [quizIndex, positions] of positionsByOrdinal) {
        if (positions.length < 4) continue
        const counts = new Map()
        for (const position of positions) counts.set(position, (counts.get(position) ?? 0) + 1)
        const largestBucket = Math.max(...counts.values())
        if (counts.size < 3 || largestBucket > Math.ceil(positions.length / 2)) {
          failures.push(locale + ' track "' + track + '" quiz ' + (quizIndex + 1) + ' has predictable answer positions: ' + positions.join(','))
        }
      }
    }
  }

  const cueSummary = []
  for (const [locale, tracks] of lengthCues) {
    // The opposite habit: strike both extremes when the answer never sits at one.
    for (const [track, counts] of tracks) {
      if (counts.items >= 10 && counts.longest + counts.shortest < counts.items * LENGTH_CUE_FLOOR) {
        failures.push(locale + ' track "' + track + '": the correct option is never the uniquely longest or shortest in ' + (counts.longest + counts.shortest === 0 ? counts.items : 'all but ' + (counts.longest + counts.shortest) + ' of ' + counts.items) + ' quiz items (floor ' + LENGTH_CUE_FLOOR * 100 + '%)')
      }
    }
    for (const [direction, caps] of Object.entries(LENGTH_CUE_CAPS)) {
      let items = 0
      let cued = 0
      for (const [track, counts] of tracks) {
        items += counts.items
        cued += counts[direction]
        if (counts[direction] > counts.items * caps.track) {
          failures.push(locale + ' track "' + track + '": the correct option is uniquely the ' + direction + ' in ' + counts[direction] + ' of ' + counts.items + ' quiz items (cap ' + caps.track * 100 + '%)')
        }
      }
      if (items > 0 && cued > items * caps.corpus) {
        failures.push(locale + ': the correct option is uniquely the ' + direction + ' in ' + cued + ' of ' + items + ' quiz items (cap ' + caps.corpus * 100 + '%)')
      }
      cueSummary.push(locale + ' ' + direction + ' ' + cued + '/' + items)
    }
  }

    return formatOutcome(
      'content:parity',
      failures,
      'en: ' + english.size + ' lessons/' + englishTracks.size + ' tracks; pt-br: '
        + portuguese.size + ' lessons/' + portugueseTracks.size + ' tracks; correct option uniquely ' + cueSummary.join(', '),
    )
  } catch (error) {
    return { status: 1, stdout: '', stderr: 'content:parity FAIL — ' + (error instanceof Error ? error.message : String(error)), failures: [] }
  }
}

if (isDirectRun(import.meta.url)) {
  const outcome = runContentParity()
  if (printOutcome(outcome) !== 0) process.exitCode = 1
}
