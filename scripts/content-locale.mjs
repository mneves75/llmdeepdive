import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkMdx from 'remark-mdx'
import remarkMath from 'remark-math'
import { visit } from 'unist-util-visit'

const parser = unified().use(remarkParse).use(remarkMdx).use(remarkMath)
const DOTTED_NUMBER = /(?<![\p{L}\p{N}_])(\d+(?:\.\d+)+)(?![\p{L}\p{N}_])/gu
const THOUSANDS = /^\d{1,3}(?:\.\d{3})+$/u
const REFERENCE_OR_VERSION = /(?:seção|capítulo|trilha|versão|version|release|apache|cuda|python|node|astro|pnpm|vllm|sglang)\s*$/iu
const COURSE_REFERENCE = /(?<!\p{L})(?:liç(?:ão|ões)|aulas?)[^\n;:]*$/iu
const PARAMETER_NOTATION = /(?:temperature|top_p|top_k|gpu_memory_utilization|epsilon|alpha|beta)\s*$/iu
const FRONTMATTER_PROSE = /^\s*(?:-\s+)?(?:title|summary|analogy|prompt|modelAnswer|question|options|explanation):\s*(.*)$/u

/**
 * Math must remain byte-identical between locales except for prose inside
 * balanced \text{...} commands. The brace-aware scan avoids treating a nested
 * command as the end of the translated span.
 */
export function normalizeMathText(value) {
  let output = ''
  let cursor = 0

  while (cursor < value.length) {
    const start = value.indexOf('\\text{', cursor)
    if (start === -1) return output + value.slice(cursor)

    let depth = 1
    let position = start + '\\text{'.length
    while (position < value.length && depth > 0) {
      const character = value[position]
      if (character === '\\') {
        position += 2
        continue
      }
      if (character === '{') depth += 1
      else if (character === '}') depth -= 1
      position += 1
    }

    // Let a malformed expression fail through the normal comparison/build path.
    if (depth !== 0) return output + value.slice(cursor)
    output += value.slice(cursor, start) + '\\text{<translated>}'
    cursor = position
  }

  return output
}

function extractLessonContent(lesson) {
  const math = []
  const segments = []
  visit(parser.parse(lesson.body), (node) => {
    if (node.type === 'math' || node.type === 'inlineMath') {
      math.push({
        kind: node.type,
        raw: node.value,
        normalized: normalizeMathText(node.value),
      })
    } else if (node.type === 'text') {
      segments.push(node.value)
    }
  })
  for (const line of lesson.frontmatter.split(/\r?\n/u)) {
    const match = line.match(FRONTMATTER_PROSE)
    if (match?.[1]) segments.push(match[1].replace(/`[^`]*`/gu, ''))
  }
  return { math, segments }
}

function dottedNumberFailures(segments, math) {
  const failures = []
  const mathLiterals = new Set(
    math.flatMap((entry) => [...entry.raw.matchAll(DOTTED_NUMBER)].map((match) => match[1])),
  )

  for (const segment of segments) {
    for (const match of segment.matchAll(DOTTED_NUMBER)) {
      const literal = match[1]
      const prefix = segment.slice(0, match.index)
      if (REFERENCE_OR_VERSION.test(prefix)) continue
      if (COURSE_REFERENCE.test(prefix)) continue
      if (PARAMETER_NOTATION.test(prefix)) continue
      if (THOUSANDS.test(literal) && !mathLiterals.has(literal)) continue
      if (!mathLiterals.has(literal)) continue
      failures.push(
        `pt-br prose uses decimal point "${literal}" instead of a comma in "${segment.trim()}"`,
      )
    }
  }

  return [...new Set(failures)]
}

/**
 * The pt-BR interface names a course track "trilha" (tier tables, track pages,
 * breadcrumbs, social cards). Prose saying "track" put an English word into the
 * lesson summaries that search engines show as pt-BR snippets. Code spans are
 * not prose, so `--track` stays legal.
 */
const ENGLISH_TRACK = /\btracks?\b/iu
/**
 * Likewise a lesson is an "aula" in the interface (step list, navigation,
 * search, "Começar pela aula 0.1"); prose saying "lição" named the same thing
 * two ways on one page. `\b` is ASCII-only, so the boundary is spelled out.
 * "A lição amarga" is the Portuguese name of Sutton's essay, not a lesson.
 */
const PT_FORBIDDEN_LESSON_WORD = /(?<![\p{L}\p{N}])liç(?:ão|ões)(?![\p{L}\p{N}])(?!\s+amarga)/iu

function courseVocabularyFailures(segments) {
  const failures = []
  for (const segment of segments) {
    const quoted = segment.trim().slice(0, 120)
    if (ENGLISH_TRACK.test(segment)) failures.push(`pt-br prose says "track" where the course says "trilha": "${quoted}"`)
    if (PT_FORBIDDEN_LESSON_WORD.test(segment)) failures.push(`pt-br prose says "lição" where the course says "aula": "${quoted}"`)
  }
  return [...new Set(failures)]
}

/**
 * Returns only high-confidence bilingual failures. Ambiguous dotted numbers are
 * left to the reader rather than turning this gate into a noisy heuristic.
 */
export function bilingualContentFailures(english, portuguese) {
  const failures = []
  let enMath
  let ptContent
  try {
    enMath = extractLessonContent(english).math
    ptContent = extractLessonContent(portuguese)
  } catch (error) {
    return [
      `cannot parse bilingual MDX for lesson "${english.id}": ${error instanceof Error ? error.message : String(error)}`,
    ]
  }
  const ptMath = ptContent.math

  if (enMath.length !== ptMath.length) {
    failures.push(
      `lesson "${english.id}" has ${enMath.length} math span(s) in en but ${ptMath.length} in pt-br`,
    )
  }

  const comparable = Math.min(enMath.length, ptMath.length)
  for (let index = 0; index < comparable; index += 1) {
    const en = enMath[index]
    const pt = ptMath[index]
    if (en.kind === pt.kind && en.normalized === pt.normalized) continue
    failures.push(
      `lesson "${english.id}" math span ${index + 1} differs outside translated \\text{...}: ` +
        `en=${JSON.stringify(en.raw)} pt-br=${JSON.stringify(pt.raw)}`,
    )
  }

  failures.push(...[...dottedNumberFailures(ptContent.segments, ptMath), ...courseVocabularyFailures(ptContent.segments)].map(
    (failure) => `lesson "${english.id}": ${failure}`,
  ))
  return failures
}
