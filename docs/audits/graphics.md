# Can the reader verify what the figure shows?

Graphics and model evidence review · 14 December 2026 · baseline `ec570221f883d91f4a06708aa400d19d687c77ad`

**Keep the course architecture and make the evidence inspectable.** A reader can follow a piece of code from its spelling to the actual embedding row, compare two consecutive layers, predict the memory cost of a longer prompt and check the calculation. The course then switches explicitly to a small simulated distribution to teach sampling. The simulation says nothing about what the checkpoint would have answered.

## Review plan and acceptance criteria

| Phase | Raw input and method | What would invalidate the result |
| --- | --- | --- |
| Inventory | Join MDX references, registry bodies, all hidden steps, rendered HTML, diagrams, labs, sky, WebGL stage and generated social images. Separate a figure ID from its many rendered states. | A missing lesson, missing figure, unresolved translation, broken route or blank state. |
| Diagnose | Build the unchanged tree. Load fonts and switch every radio in Chromium with scripts off, in English and Portuguese at 320 and 1,280 CSS pixels. Compare bounding boxes, content widths, outer heights and screenshots. | Any overlapping marks or ticks, clipped row, inaccessible step, or figure moving the next paragraph on a step change. |
| Verify the reference | Operate the [live Atlas](https://sashasaw.github.io/qwen-atlas/), read its pinned viewer, data and recording code, compare with the upstream configurations and a second [interactive explainer](https://arxiv.org/abs/2408.04619). | Reusing another model's trace, treating a learned weight as a contextual activation, or attributing the simulation to an inference run. |
| Build | Fix the five shared figure types. Connect the home example, the layer inspector and the sampling lesson to shared numbers. Keep the course usable without a graphics processor or a network call. | Extra WebGL contexts, browser-side model fetches, a new dependency for static evidence, or loss of the no-script explanation. |
| Challenge | Repeat the original sweep, inject a collision, try keyboard boundaries, invalid input and recovery, review recordings and run browser, content, size and privacy gates. | A known defect escaping the check, a false pass from a missing graphic, or a result that cannot be reconciled with the data. |
| Test learning separately | Use [the proposed bilingual study](graphics-learning-evidence.md) to score delayed transfer on a new problem. | A student can replay the steps but cannot explain the cutoff or predict what doubles. |

## What changed across the course

The registry has 272 figures in 238 of 239 lessons per language. Of these, 217 have multiple steps. Their **652 frames per language** comprise 405 flows, 82 execution traces, 83 breakdowns, 12 matrices and 70 plots. A frame counts under its actual type. A figure can change type between steps.

| Observation on the same rendered corpus | Before | After | Change |
| --- | ---: | ---: | --- |
| Intersecting chart label pairs | 64 across 12 figure IDs | 0 | Lettered points with the full localised name and coordinates directly below. Axis titles and log scales are explicit. |
| Flow rows wider than their available space | 60 across 17 figure IDs | 0 | A connected reading path with wrapping labels and stacked details at narrow widths. |
| Maximum initial lesson CSS reported by the bundle gate | 71.1 KB | 68.3 KB | Shared figure rules. Limit 72 KB. |
| Maximum initial route JavaScript | 51.8 KB | 52.7 KB | Layer selection on the explorer. Limit 150 KB. |

The first two rows count occurrences across frames, languages and viewports. One underlying defect can appear more than once. A pair counted when the horizontal and vertical intersections each exceeded 1 CSS pixel. Row overflow required a gap above 2 pixels. These thresholds tolerate browser rounding. The test measures boxes, so two curves can still be hard to distinguish. The [W3C complex image guidance](https://www.w3.org/WAI/tutorials/images/complex/) informs the keyed text and underlying tables. The [reflow criterion](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) informs the 320-pixel pass.

- **Flow and trace** readers see the purpose first, the action in order and an explicit text cue on rows in focus. Step titles and the active diagram type follow the selected frame. The type could change in 21 figures.
- **Breakdowns** show a proportional bar only when a weight is supplied. Fifteen unweighted frames previously implied full bars. **Matrices** use one colour range across steps, distinguish a masked cell from a numeric zero and retain real table headers.
- **Plots** retain series patterns and values for screen readers. In the roofline example, compare the ridge and prefill points, previously printed through each other. On small screens the key takes extra vertical space. That is the cost of keeping exact coordinates legible.
- **Lesson corrections** distinguish 248,320 output rows from 248,077 mapped tokenizer IDs, a per-token rate from a total bill, and the first prediction from prefill from the next 499 one-token passes in a 500-token example. Lesson 7.4 asks readers which token crosses 80% before revealing the cutoff.

The same sweep covered 1,116 route-width combinations, 1,088 figure instances and **2,608 frame layouts**. Initial-frame contact sheets covered all 272 IDs in English on desktop and Portuguese on mobile. Full-size inspection focused on representative plots, controls, the 3D sky, two camera angles, the model inspector and the lab. The 558 generated social cards decoded at 1,200 × 630 and the logo at 512 × 512. This verifies rendering and image integrity. A subject expert still needs to sign off on the factual meaning of individual diagrams.

## What transfers from Qwen Atlas

[Atlas at the reviewed revision](https://github.com/SashaSaw/qwen-atlas/blob/098cb61d423f445f92eb80ba372864996890b622/README.md) uses four bundled recordings and a separate optional recorder. Its [recording protocol](https://github.com/SashaSaw/qwen-atlas/blob/098cb61d423f445f92eb80ba372864996890b622/docs/recording.md) identifies a [4-bit MLX conversion](https://huggingface.co/mlx-community/Qwen4-35B-A3B-4bit/tree/8f55c0174eea7d6ee46ccaefdc1b59b219800209). Its [Qwen4 model](https://huggingface.co/Qwen/Qwen4-35B-A3B) has 40 decoder layers and routed experts. The course uses [Qwen3.8-27B](https://huggingface.co/Qwen/Qwen3.8-27B/blob/1d4bf0f2ff6012fd82039f2fa52739d0dd7c60c0/config.json), with 64 text layers and dense feed-forward blocks. The comparison is about how to inspect a model. The reference recordings were neither imported nor independently rerun.

| Atlas mechanism | Decision in this course | Reason and reconsideration point |
| --- | --- | --- |
| [Open one layer within the full stack](https://github.com/SashaSaw/qwen-atlas/blob/098cb61d423f445f92eb80ba372864996890b622/src/unfold.js) | Draw the whole stack in SVG. Selecting a sheet lifts it, leaves its neighbours in view and updates the layer explanation. Use the slider or large buttons on a phone. | The order of layers and state types is discrete. The existing Three.js scene handles spatial exploration. Add depth only if a learner task requires occlusion or camera motion. |
| [Inspect data behind the drawing](https://github.com/SashaSaw/qwen-atlas/blob/098cb61d423f445f92eb80ba372864996890b622/src/model.js) | Display real token IDs and the same eight coordinates from each of five learned embeddings, with signed bars on a shared scale and a numerical disclosure. | A value at layer zero can be verified by byte offset. A hidden state at layer four requires a recording with prompt, template, revision, precision and runtime documented. |
| [Orthographic camera, WebGL and Canvas paths](https://github.com/SashaSaw/qwen-atlas/blob/098cb61d423f445f92eb80ba372864996890b622/src/scene.js) | Keep the existing lazy Three.js stage and poster. Native HTML supplies the layer comparison and sequence controls without JavaScript. | A second renderer adds a second representation to keep aligned. No performance claim about the two engines follows from this comparison. |
| [Three.js 0.187.0, fflate 0.8.3 and esbuild](https://github.com/SashaSaw/qwen-atlas/blob/098cb61d423f445f92eb80ba372864996890b622/package.json) in a [standalone viewer](https://github.com/SashaSaw/qwen-atlas/blob/098cb61d423f445f92eb80ba372864996890b622/scripts/build.mjs) | Keep Astro 7.4.13 and Three.js 0.185.1. Add no runtime dependency or model download. | The displayed sample is 40 numbers. Consider a separate, optional compressed trace only after showing that a recorded intermediate state resolves a specific misconception. |

The [Transformer Explainer paper](https://arxiv.org/abs/2408.04619) and [demonstration](https://poloclub.github.io/transformer-explainer/) also connect a full model view to local operations. Neither the number of interactions nor a reference project's popularity measures learning. The [research memo](graphics-learning-evidence.md) distinguishes the effects studied in controlled experiments from the proposed test here.

## Reproduce the evidence

These are optional maintainer checks. The built site serves all data locally. No learner input is sent anywhere. To repeat them, use the pinned artifact URLs below from a development environment with network access.

### Plain text to IDs

Save the following as a private Python script and run it with `uv run --no-project`. It verifies the [tokenizer](https://huggingface.co/Qwen/Qwen3.8-27B/blob/1d4bf0f2ff6012fd82039f2fa52739d0dd7c60c0/tokenizer.json) digest before decoding. A chat template or extra special tokens would change the input.

```python
# /// script
# dependencies = ["tokenizers==0.22.2"]
# ///
import hashlib
from urllib.request import urlopen
from tokenizers import Tokenizer
url = 'https://huggingface.co/Qwen/Qwen3.8-27B/resolve/1d4bf0f2ff6012fd82039f2fa52739d0dd7c60c0/tokenizer.json'
with urlopen(url, timeout=30) as response:
    raw = response.read(12_809_321)
assert hashlib.sha256(raw).hexdigest() == '0997f410c57a1f4e53b09e4be8f4a172d90edd9564368fb0847030937229b9f3'
t = Tokenizer.from_str(raw.decode())
assert t.get_vocab_size() == 248077
for prompt in ['def fib(n): return', 'The beekeeper makes', 'A apicultora faz',
               'The capital of France is', 'A capital da França é', 'def fib(n): return n']:
    ids = t.encode(prompt, add_special_tokens=False).ids
    assert t.decode(ids) == prompt
    print(ids, [t.decode([i]) for i in ids])
```

The code example yields `[727, 15336, 1393, 1590, 460]`. The continuation `" n"` is ID 307. The two beekeeper prompts and the two capitals match [the stored constants](../../src/lib/model-facts.ts). The tokeniser maps 243 fewer IDs than the number of output rows. This difference alone gives no guarantee about how any particular runtime masks scores.

### IDs to learned coordinates

Run the following as Node module input from the repository root using `node --experimental-strip-types --input-type=module`. It uses curl with bounded requests. Check the [tensor index](https://huggingface.co/Qwen/Qwen3.8-27B/blob/1d4bf0f2ff6012fd82039f2fa52739d0dd7c60c0/model.safetensors.index.json) and [safetensors specification](https://github.com/huggingface/safetensors#format) if offsets change.

```js
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { CODE_EMBEDDINGS, QWEN_REVISION, QWEN } from './src/lib/model-facts.ts'
const base = 'https://huggingface.co/Qwen/Qwen3.8-27B/resolve/' + QWEN_REVISION + '/'
const name = 'model.language_model.embed_tokens.weight'
const curl = (...args) => execFileSync('curl', ['-fsSL', '--retry', '2', ...args])
const config = JSON.parse(curl(base + 'config.json')).text_config
assert.equal(config.hidden_size, QWEN.hiddenSize.value)
assert.equal(config.vocab_size, QWEN.vocabSize.value)
assert.deepEqual(config.layer_types, Array.from({ length: 64 }, (_, i) =>
  (i + 1) % 4 ? 'linear_attention' : 'full_attention'))
const shard = JSON.parse(curl(base + 'model.safetensors.index.json')).weight_map[name]
function read(start, count) {
  const buf = curl('--range', start + '-' + (start + count - 1), '--max-filesize', String(count), base + shard)
  assert.equal(buf.length, count)
  return buf
}
const length = Number(read(0, 8).readBigUInt64LE())
const tensor = JSON.parse(read(8, length))[name]
assert.equal(tensor.dtype, 'BF16')
assert.deepEqual(tensor.shape, [248320, 5120])
for (const { id, values } of CODE_EMBEDDINGS) {
  const start = 8 + length + tensor.data_offsets[0] + id * tensor.shape[1] * 2
  const data = read(start, 16)
  const decoded = Array.from({ length: 8 }, (_, i) => {
    const f = Buffer.alloc(4)
    f.writeUInt16LE(data.readUInt16LE(2 * i), 2)
    return Number(f.readFloatLE().toFixed(6))
  })
  assert.deepEqual(decoded, values)
}
console.log(shard, length, 'header bytes. Verified layer order and 40 coordinates.')
```

The first eight bytes specify a 144-byte JSON header. The embedding data starts at byte 152 of shard 3. Each BF16 row spans 10,240 bytes. Row 727 starts at byte 7,444,632. Its first coordinate rounds to −0.006653. The original extraction read whole rows. A second read covering only the first 16 bytes per row reproduced all 40 rounded coordinates. These are static input weights. Eight coordinates cannot establish similarity or semantic meaning.

### Layers to memory

Open `/explore/#qwen-layers` or `/pt-br/explore/#qwen-layers`. Compare layers 3 and 4. Each group of four has three recurrent layers and one full-attention layer. The [configuration](https://huggingface.co/Qwen/Qwen3.8-27B/blob/1d4bf0f2ff6012fd82039f2fa52739d0dd7c60c0/config.json) fixes the order. The [course arithmetic](../../src/lib/lab-math.ts) uses a reference precision for each state.

- For one sequence, 48 recurrent layers × 48 heads × 128 × 128 values × 4 bytes = 144 MiB. An update changes the contents at fixed size.
- Each full-attention layer appends 4 KV heads × 256 values × 2 for keys and values × 2 bytes = 4 KiB per token. Across 16 layers that is 64 KiB per token. See the [cache explanation](https://huggingface.co/docs/transformers/en/cache_explanation).
- At 1,024 tokens, the two states use 144 + 64 = 208 MiB. Doubling the prompt increases the total to 272 MiB. At 2,304 tokens they tie at 144 MiB each. The bar shows shares and the labels give absolute sizes. Weight storage, convolution state, allocation policy and other runtime costs are excluded.

## Verification and limits

Run the following after installing the project's locked dependencies and Playwright engines.

```sh
pnpm build
pnpm content:figures
pnpm graphics:check
pnpm render:check
pnpm render:check --self-test
pnpm verify:learning
pnpm a11y:contrast
pnpm budget
```

The [new Chromium check](../../scripts/graphics-check.mjs) matches actual figure IDs to each source lesson, inspects every panel with scripts off, then exercises all 64 layers and five context choices in both languages. It checks the rendered ID colour on the actual ground. During development, light mode inherited a foreground that yielded only 1.10∶1 even though the palette gate passed. Explicit night ink brought it to 17.06∶1. A duplicate plot mark deliberately inserted in a disposable roofline page was flagged as an overlap. The unchanged page passed.

The wider render suite checks all 558 index routes at 320 pixels across Chromium, Firefox and WebKit. The individual hidden-step inspection runs in Chromium. For manual review, rotate the stage, try a keyboard-only pass, disable JavaScript and switch to 2,304 tokens. Type `abc` in lesson 7.4, then restore `0.7` in English or `0,7` in Portuguese. Expect blank results on invalid input and a 56.6% leading share on recovery with the default code preset.

**Five-year recommendation.** Keep each explanation tied to a reproducible input, a visible state change and an independent counterexample. Replace the checkpoint only when the samples, layer order, cache arithmetic and translated claims can be rechecked together. The next investment should be a delayed transfer study. If learners still think total memory doubles, test an absolute-size comparison beside the proportion bar before commissioning more animation.
