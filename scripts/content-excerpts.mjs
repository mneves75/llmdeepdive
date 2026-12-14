#!/usr/bin/env node
/**
 * Every code block that names a file in the examples project must match it.
 *
 * A fenced block whose first line is `# file: examples/agent-engineering/<path>`
 * (or `// file: …`) claims to quote that file; every line after the header
 * must appear in the file verbatim and contiguously. The examples suites run
 * the file, so the gate is what ties a lesson's code to code a test runs.
 */
import { existsSync, readFileSync } from 'node:fs'
import { relative, resolve, sep } from 'node:path'
import { displayPath, formatOutcome, isDirectRun, printOutcome, readLessons } from './content-utils.mjs'

const FENCE = /^```[^\n]*\n([\s\S]*?)^```/gmu
const HEADER = /^(?:#|\/\/) file: (\S+)\s*$/u

export function runContentExcerpts(options = {}) {
  const repoRoot = resolve(options.repoRoot ?? process.env.LLMDEEPDIVE_REPO_ROOT ?? '.')
  const projects = [
    resolve(repoRoot, 'examples/agent-engineering'),
    resolve(repoRoot, 'examples/qwen-local-lab'),
  ]
  const isInsideProject = (file) => projects.some((project) => {
    const inside = relative(project, file)
    return !inside.startsWith('..') && !inside.split(sep).includes('..') && resolve(project, inside) === file
  })

  try {
    const failures = []
    let checked = 0
    const lessons = options.lessons ?? readLessons(options.contentRoot)
    for (const lesson of lessons) {
      for (const match of lesson.body.matchAll(FENCE)) {
        const lines = (match[1] ?? '').replace(/\n$/u, '').split('\n')
        const header = lines[0]?.match(HEADER)
        if (!header) continue
        checked += 1
        const path = header[1] ?? ''
        const file = resolve(repoRoot, path)
      if (!isInsideProject(file)) {
        failures.push(displayPath(lesson.file) + ': excerpt path ' + path + ' is outside examples/agent-engineering or examples/qwen-local-lab')
        continue
      }
      if (!existsSync(file)) {
        failures.push(displayPath(lesson.file) + ': excerpt file ' + path + ' does not exist')
        continue
      }
      const excerpt = lines.slice(1)
      if (excerpt.length === 0 || !readFileSync(file, 'utf8').includes(excerpt.join('\n'))) {
        failures.push(displayPath(lesson.file) + ': excerpt of ' + path + ' does not match the file (lines must be verbatim and contiguous)')
      }
    }
  }
    return formatOutcome('content:excerpts', failures, checked + ' code excerpts match the examples project')
  } catch (error) {
    return { status: 1, stdout: '', stderr: 'content:excerpts FAIL — ' + (error instanceof Error ? error.message : String(error)), failures: [] }
  }
}

if (isDirectRun(import.meta.url)) {
  const outcome = runContentExcerpts()
  if (printOutcome(outcome) !== 0) process.exitCode = 1
}
