#!/usr/bin/env node
/**
 * content-check — single-pass runner executing all seven content gates without
 * re-reading and parsing the 478-lesson corpus seven separate times.
 */
import { isDirectRun, printOutcome, readLessons } from './content-utils.mjs'
import { runAssetsExist } from './assets-exist.mjs'
import { runContentCitations } from './content-citations.mjs'
import { runContentExcerpts } from './content-excerpts.mjs'
import { runContentFigures } from './content-figures.mjs'
import { runContentGraph } from './content-graph.mjs'
import { runContentParity } from './content-parity.mjs'
import { runContentStubs } from './content-stubs.mjs'

export function runAllContentChecks(options = {}) {
  const lessons = options.lessons ?? readLessons(options.contentRoot)
  const opts = { ...options, lessons }
  const results = [
    runContentParity(opts),
    runContentStubs(opts),
    runContentGraph(opts),
    runContentCitations(opts),
    runAssetsExist(opts),
    runContentFigures(opts),
    runContentExcerpts(opts),
  ]
  for (const outcome of results) printOutcome(outcome)
  return results.every((outcome) => outcome.status === 0) ? 0 : 1
}

if (isDirectRun(import.meta.url)) {
  process.exitCode = runAllContentChecks()
}
