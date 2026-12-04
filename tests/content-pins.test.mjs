/**
 * A track cites one upstream revision per repository.
 *
 * Tracks 11–13 teach flags and APIs that change between releases, so every
 * lesson in a track links the same pinned tag (llama.cpp b11380, MLX v0.32.3,
 * mlx-lm v0.32.0, mlx-serve v26.10.1, TensorFold v1.2.1). Moving the pin in one
 * lesson and not its neighbours would leave a track teaching two versions at
 * once, with every other gate green.
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { objectArrayField, splitFrontmatter } from '../scripts/content-utils.mjs'

const LESSONS = 'src/content/lessons'
const REPO_NAMES = 'ggml-org\\/llama\\.cpp|ml-explore\\/mlx-lm|ml-explore\\/mlx|ddalcu\\/mlx-serve|ashhart\\/TensorFold|jundot\\/omlx|pytorch\\/pytorch|Anemll\\/anemll-forge|Anemll\\/tb4-rdma-enabler'
const PINNED = new RegExp(`https?:\\/\\/github\\.com\\/(${REPO_NAMES})\\/(?:blob|tree|releases\\/tag)\\/([^/"\\s)]+)`, 'giu')
const BARE_OR_FLOATING = new RegExp(`https?:\\/\\/github\\.com\\/(${REPO_NAMES})(?![\\w.-])(?:\\/(?:blob|tree)\\/(?:main|master|HEAD|RDMA-tp2|RDMA)\\b|(?!\\/(?:blob|tree|releases\\/tag|discussions|issues|pull)\\/))`, 'giu')

const EXPECTED_PINS = new Map([
  ['ggml-org/llama.cpp', 'b11380'],
  ['ml-explore/mlx', 'v0.32.3'],
  ['ml-explore/mlx-lm', 'v0.32.0'],
  ['ddalcu/mlx-serve', 'v26.10.1'],
  ['ashhart/tensorfold', 'v1.2.1'],
  ['jundot/omlx', 'v0.8.5'],
  ['pytorch/pytorch', 'v2.15.0'],
  ['anemll/anemll-forge', '1f6005666a5e2a7b0e147d9613431319aa2edb08'],
  ['anemll/tb4-rdma-enabler', 'be00b1a206daf846893e8f00d252b82a99a16baf'],
])

const GLOBAL_PIN_REPOS = [
  'ashhart/tensorfold',
  'jundot/omlx',
  'pytorch/pytorch',
  'anemll/anemll-forge',
  'anemll/tb4-rdma-enabler',
]

const STRICT_PIN_TRACKS = new Set([
  '11-mac-studio-ultra-and-mlx',
  '12-dgx-and-cuda',
  '13-llama-cpp-in-depth',
])

/** Revisions cited per repository (case-normalized) in one text. */
function revisionsByRepo(text) {
  const found = new Map()
  for (const [, rawRepo, revision] of text.matchAll(PINNED)) {
    const repo = rawRepo.toLowerCase()
    const revisions = found.get(repo) ?? new Set()
    revisions.add(revision)
    found.set(repo, revisions)
  }
  return found
}

/** Bare repository URLs or floating branch refs (main/master/HEAD) in one text. */
function unpinnedRepoUrls(text) {
  return [...text.matchAll(BARE_OR_FLOATING)].map((match) => match[0])
}

/** Track id → all its lesson text, both locales together. */
function trackTexts() {
  const texts = new Map()
  for (const locale of readdirSync(LESSONS)) {
    for (const track of readdirSync(join(LESSONS, locale))) {
      const dir = join(LESSONS, locale, track)
      const body = readdirSync(dir).map((file) => readFileSync(join(dir, file), 'utf8')).join('\n')
      texts.set(track, (texts.get(track) ?? '') + body)
    }
  }
  return texts
}

test('every track cites one revision of each upstream repository', () => {
  const mixed = []
  for (const [track, text] of trackTexts()) {
    for (const [repo, revisions] of revisionsByRepo(text)) {
      if (revisions.size > 1) mixed.push(`${track}: ${repo} at ${[...revisions].join(', ')}`)
    }
  }
  assert.deepEqual(mixed, [])
})

test('tracks 11–13 and Home.astro cite only the expected immutable tags and never bare or floating repo URLs', () => {
  const violations = []
  for (const [track, text] of trackTexts()) {
    if (STRICT_PIN_TRACKS.has(track)) {
      for (const bad of unpinnedRepoUrls(text)) violations.push(`${track}: unpinned URL ${bad}`)
      for (const [repo, revisions] of revisionsByRepo(text)) {
        const expected = EXPECTED_PINS.get(repo)
        for (const rev of revisions) {
          if (rev !== expected) violations.push(`${track}: ${repo} at ${rev} (expected ${expected})`)
        }
      }
    }
    // TensorFold and Anemll repos are pinned everywhere they appear (including tracks 7 and 9).
    for (const globalRepo of GLOBAL_PIN_REPOS) {
      const revs = revisionsByRepo(text).get(globalRepo)
      if (revs) {
        for (const rev of revs) {
          if (rev !== EXPECTED_PINS.get(globalRepo)) violations.push(`${track}: ${globalRepo} at ${rev} (expected ${EXPECTED_PINS.get(globalRepo)})`)
        }
      }
      for (const bad of unpinnedRepoUrls(text).filter((url) => url.toLowerCase().includes(globalRepo))) {
        violations.push(`${track}: unpinned ${globalRepo} URL ${bad}`)
      }
    }
  }

  for (const surface of ['src/components/Home.astro', 'README.md']) {
    const body = readFileSync(surface, 'utf8')
    for (const requiredRepo of ['ashhart/tensorfold', 'jundot/omlx', 'anemll/anemll-forge']) {
      const revs = revisionsByRepo(body).get(requiredRepo) ?? new Set()
      if (!revs.has(EXPECTED_PINS.get(requiredRepo)) || revs.size !== 1) {
        violations.push(`${surface}: expected ${requiredRepo}@${EXPECTED_PINS.get(requiredRepo)}, got ${[...revs].join(', ') || 'none'}`)
      }
      for (const bad of unpinnedRepoUrls(body).filter((url) => url.toLowerCase().includes(requiredRepo))) {
        violations.push(`${surface}: unpinned ${requiredRepo} URL ${bad}`)
      }
    }
  }
  assert.deepEqual(violations, [])
})

test('lesson 11.6 pins both Anemll repos, couples 96K metrics to labels, and avoids quiz length cues', () => {
  for (const locale of ['en', 'pt-br']) {
    const file = `src/content/lessons/${locale}/11-mac-studio-ultra-and-mlx/11.6-two-mac-tp2-rdma-and-gpu-ane-hybrid.mdx`
    const l116 = readFileSync(file, 'utf8')
    const { frontmatter, body } = splitFrontmatter(file)
    const revs = revisionsByRepo(l116)
    for (const requiredRepo of ['anemll/anemll-forge', 'anemll/tb4-rdma-enabler']) {
      const cited = revs.get(requiredRepo) ?? new Set()
      assert.deepEqual([...cited], [EXPECTED_PINS.get(requiredRepo)], `${locale} 11.6 must pin ${requiredRepo}`)
    }
    assert.match(l116, /M6/u, `${locale} 11.6 must attribute hardware to M6 Mac minis`)
    assert.match(l116, /Forge C1/u, `${locale} 11.6 must name the Forge C1 quantized coding-adapter build`)
    assert.match(l116, /TN3205/u, `${locale} 11.6 must cite Apple TN3205 Thunderbolt 5 RDMA support`)
    assert.match(l116, /1[.,]70/u, `${locale} 11.6 must report the 1.70x idle Thunderbolt socket slowdown`)
    // Verify 96K metric-to-label coupling in BOTH frontmatter (teachBack/quiz) and body prose.
    assert.match(frontmatter, /1[.,]69[×x]?\s*(?:token-weighted|ponderado)|(?:token-weighted|ponderado)[^.\n]{0,80}1[.,]69/iu, `${locale} 11.6 frontmatter must couple 1.69x with token-weighted decode`)
    assert.match(frontmatter, /1[.,]96[×x]?\s*(?:per-task\s+)?(?:geometric mean|média geométrica)|(?:geometric mean|média geométrica)[^.\n]{0,140}1[.,]96/iu, `${locale} 11.6 frontmatter must couple 1.96x with geometric mean`)
    assert.match(body, /59[.,]36[^.\n]{0,60}35[.,]18[^.\n]{0,30}1[.,]69/iu, `${locale} 11.6 body must couple 59.36 / 35.18 with 1.69x`)
    assert.match(body, /(?:geometric mean|média geométrica)[^.\n]{0,160}1[.,]96/iu, `${locale} 11.6 body must couple geometric mean with 1.96x`)
    assert.doesNotMatch(body, /59[.,]36[^.\n]{0,60}35[.,]18[^.\n]{0,30}1[.,]96/iu, `${locale} 11.6 body must not swap 1.96x into the token-weighted ratio`)
    assert.doesNotMatch(body, /(?:geometric mean|média geométrica)[^.\n]{0,160}1[.,]69/iu, `${locale} 11.6 body must not swap 1.69x into the geometric mean`)

    const quiz = objectArrayField(frontmatter, 'quiz', file) ?? []
    assert.equal(quiz.length, 3)
    const shortestCount = quiz.filter((q) => {
      const lens = q.options.map((o) => String(o).length)
      return lens.every((len, idx) => idx === q.correctIndex || len > lens[q.correctIndex])
    }).length
    const longestCount = quiz.filter((q) => {
      const lens = q.options.map((o) => String(o).length)
      return lens.every((len, idx) => idx === q.correctIndex || len < lens[q.correctIndex])
    }).length
    assert.ok(shortestCount <= 1, `${locale} 11.6 quiz has uniquely shortest correct answer in ${shortestCount}/3 items`)
    assert.ok(longestCount <= 1, `${locale} 11.6 quiz has uniquely longest correct answer in ${longestCount}/3 items`)
  }
})

test('201.4 tok/s 8-stream Qwen3.8-27B benchmark is attributed to 64 GB M5 Pro (--parallel 8), not M5 Ultra', () => {
  const home = readFileSync('src/components/Home.astro', 'utf8')
  assert.match(home, /TENSORFOLD_BENCHMARKS/u, 'Home.astro must read TensorFold benchmark strings from model-facts.ts')
  for (const locale of ['en', 'pt-br']) {
    const l115 = readFileSync(`src/content/lessons/${locale}/11-mac-studio-ultra-and-mlx/11.5-clustering-macs-mlx-distributed.mdx`, 'utf8')
    assert.match(l115, /M5 Pro/u, `${locale} 11.5 must attribute 201.4/201,4 tok/s to M5 Pro`)
    assert.match(l115, /--parallel 8/u, `${locale} 11.5 must name --parallel 8 for 8-stream concurrency`)
    assert.doesNotMatch(l115, /M5 Ultra[^.]*201[.,]4\s*tok\/s/u, `${locale} 11.5 must not attribute 201.4 tok/s to M5 Ultra`)
    const l114 = readFileSync(`src/content/lessons/${locale}/11-mac-studio-ultra-and-mlx/11.4-serving-from-a-mac-mlx-lm-server-and-mlx-serve.mdx`, 'utf8')
    assert.match(l114, /--parallel/u, `${locale} 11.4 must distinguish --parallel from --max-inflight`)
  }
})

test('oMLX v0.8.5 benchmarks attribute M3 Ultra MPS, M5 Ultra MLX decode, and 64 GB M5 Pro Inkling 2 KV separately', () => {
  const fig11 = readFileSync('src/lib/figures/11-mac-studio-ultra-and-mlx.ts', 'utf8')
  const facts = readFileSync('src/lib/model-facts.ts', 'utf8')
  assert.match(facts, /beforePeakGb:\s*57\.1,\s*\n\s*afterPeakGb:\s*41\.4,/u, 'OMLX_BENCHMARKS must hold Inkling 2 57.1 -> 41.4 GB')
  assert.match(fig11, /M3 Ultra 512 GB, batch 1, 8K prompt/u, 't11-omlx-dual-engine must bind MPS batch-1 validation to M3 Ultra 512 GB')
  assert.match(fig11, /M5 Ultra MLX speculative decode: before vs v0\.8\.5/u, 't11-omlx-dual-engine must bind MLX speculative decode table to M5 Ultra')
  assert.match(fig11, /Inkling-2-Mini-oQ4e-mtp · four ~245K sessions on 64 GB M5 Pro/u, 't11-omlx-dual-engine must bind affine8 KV to 64 GB M5 Pro')
  assert.match(fig11, /aborted at 59\.2 GB \(59\.0 GB limit\)/u, 't11-omlx-dual-engine must bind 59.2 GB aborts against 59.0 GB limit in Frame 3')
  assert.match(fig11, /ContextCopy/u, 't11-omlx-dual-engine must attribute DeepSeek V4.1 rewrite gain to ContextCopy')
  assert.doesNotMatch(fig11, /aggregate throughput|vazão agregada|batched MTP gains|ganhos de MTP em lote/iu, 't11-omlx-dual-engine must not assert unconfirmed GLM cause or aggregate metric')

  for (const locale of ['en', 'pt-br']) {
    const l114 = readFileSync(`src/content/lessons/${locale}/11-mac-studio-ultra-and-mlx/11.4-serving-from-a-mac-mlx-lm-server-and-mlx-serve.mdx`, 'utf8')
    const revs = revisionsByRepo(l114)
    assert.deepEqual([...(revs.get('jundot/omlx') ?? [])], ['v0.8.5'], `${locale} 11.4 must pin jundot/omlx@v0.8.5`)
    assert.deepEqual([...(revs.get('pytorch/pytorch') ?? [])], ['v2.15.0'], `${locale} 11.4 must pin pytorch/pytorch@v2.15.0`)
    assert.match(l114, /Settings > Integrations > Transformers/u, `${locale} 11.4 must include the exact Transformers integration setting path`)
    assert.match(l114, /ERNIE 5\.5 Flash Preview/u, `${locale} 11.4 must cover ERNIE 5.5 Flash Preview direct FP4\/FP8 loading`)
    assert.match(l114, /#5844[^\n]{0,80}\*\*M3 Ultra(?: de)? 512 GB\*\*[^\n]{0,160}0[.,]58–0[.,]63×/u, `${locale} 11.4 must bind #5844 0.58-0.63x MPS validation to M3 Ultra 512 GB`)
    assert.match(l114, /\*\*M5 Ultra\*\*[^\n]{0,260}Qwen3\.6[^\n]{0,80}Qwen3\.8-27B[^\n]{0,260}ContextCopy[^\n]{0,260}GLM-5\.3-Flash/u, `${locale} 11.4 must bind MLX decode speedups and ContextCopy to M5 Ultra`)
    assert.match(l114, /float32/u, `${locale} 11.4 must describe affine8 as 8-bit integer codes with one float32 scale per token-head vector`)
    assert.match(l114, /#5755[^\n]{0,60}\*\*(?:64 GB M5 Pro|M5 Pro de 64 GB)\*\*[^\n]{0,160}Inkling-2-Mini-oQ4e-mtp[^\n]{0,160}hard watermark/u, `${locale} 11.4 must bind #5755 Inkling-2-Mini-oQ4e-mtp and hard watermark to 64 GB M5 Pro`)
    assert.match(l114, /<Figure id="t11-omlx-dual-engine" \/>/u, `${locale} 11.4 must embed t11-omlx-dual-engine`)
  }
})

test('the pin reader sees a mixed pin, lowercase repo names, ignores lookalike hosts, and catches unpinned URLs (control)', () => {
  const text = 'https://github.com/ggml-org/llama.cpp/blob/b11380/tools/server/README.md and https://github.com/ggml-org/llama.cpp/tree/b11381/docs and https://github.com/anemll/anemll-forge/blob/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/paper.md'
  assert.deepEqual([...revisionsByRepo(text).get('ggml-org/llama.cpp')], ['b11380', 'b11381'])
  assert.deepEqual([...revisionsByRepo(text).get('anemll/anemll-forge')], ['aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'])
  const lookalike = 'https://evil-github.com/Anemll/anemll-forge/blob/1f6005666a5e2a7b0e147d9613431319aa2edb08/docs/papers/tp2-two-mac/paper.md'
  assert.equal(revisionsByRepo(lookalike).size, 0)
  const unpinned = 'See https://github.com/ashhart/TensorFold and https://github.com/ashhart/tensorfold/blob/main/README.md and https://github.com/anemll/anemll-forge/tree/RDMA-tp2/docs/papers/tp2-two-mac'
  assert.equal(unpinnedRepoUrls(unpinned).length, 3)
})
