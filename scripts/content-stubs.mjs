#!/usr/bin/env node
import { displayPath, formatOutcome, isDirectRun, printOutcome, readLessons, wordCount } from './content-utils.mjs'

const STUB_PATTERN = /\b(TODO|TBD|FIXME|Lorem)\b/gu
const MINIMUM_WORDS = 400

export function runContentStubs(options = {}) {
  try {
    const lessons = options.lessons ?? readLessons(options.contentRoot)
  const failures = []
  for (const lesson of lessons) {
    const markers = [...lesson.source.matchAll(STUB_PATTERN)].map((match) => match[0]).filter(Boolean)
    if (markers.length) {
      failures.push(displayPath(lesson.file) + ': stub marker(s): ' + [...new Set(markers)].join(', '))
    }
    const count = wordCount(lesson.body)
    if (count < MINIMUM_WORDS) {
      failures.push(displayPath(lesson.file) + ': body has ' + count + ' words; minimum is ' + MINIMUM_WORDS)
    }
  }
    return formatOutcome('content:stubs', failures, lessons.length + ' lessons contain no stub markers and each has at least ' + MINIMUM_WORDS + ' words')
  } catch (error) {
    return { status: 1, stdout: '', stderr: 'content:stubs FAIL — ' + (error instanceof Error ? error.message : String(error)), failures: [] }
  }
}

if (isDirectRun(import.meta.url)) {
  const outcome = runContentStubs()
  if (printOutcome(outcome) !== 0) process.exitCode = 1
}
