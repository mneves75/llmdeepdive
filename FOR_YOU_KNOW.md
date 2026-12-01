# llmdeepdive, explained from the inside

Think of the site as two machines bolted together: a publishing system and a
learning instrument.

Astro is the publishing press. It reads bilingual lesson and track files from
`src/content/`, checks that English and pt-BR stay in lockstep, then prints 560
static HTML pages (558 indexable routes — 239 bilingual lessons across 35 tracks,
plus track indexes, roadmap, explorer, and about pages — plus 2 localized 404s).
Those pages are deliberately identical for every visitor: no account data or
learner prose is baked into HTML. `src/pages/` chooses a route, `src/layouts/`
supplies the shared frame, and `src/components/` supplies the interactive pieces
(including 271 zero-JS animated bilingual figures styled from
`src/styles/figure.css`).

The learning instrument runs inside the browser. Search downloads Pagefind only
when opened. Theme and lesson progress use local storage. A teach-back is like a
private notebook locked in the learner’s desk: the text never leaves the device.
The quiz stores only whether the answer set was correct. That split—static course
outside, private practice inside—is the most important ownership boundary.

## The visual map

`src/styles/tokens.css` is the legend for the whole atlas: a white plate by day,
a neutral near-black night plate in dark mode, chart blue for links, a crimson
reticle for "you are here", and four spectral pigments for the tiers. `global.css` establishes
reading and focus behavior. `DESIGN.md` explains when each token earns its place.

The curriculum is a star chart (`src/lib/sky.ts`): every lesson a star, every
track a constellation joined in course order, one deterministic layout shared
by the home chart, each track page, each lesson's "you are here" plate and the
3D sky. Because a lesson's star keeps the same view-transition name on the
track page and in the lesson, opening a lesson flies its constellation into
the lesson header — pure CSS. Lesson pages add the track's syllabus and a step
list, so a learner always knows where they are and what comes next.
The Anatomy Explorer starts with one incomplete sentence. Step through its token IDs,
compare the final token in two contexts, then read a next-token distribution.
All four steps work without JavaScript. Below them, the component selector and
evidence drawer connect the example to the optional Three.js Signal Observatory.

## Why the explorer has two layers

WebGL is impressive but unreliable as a prerequisite. Some browsers expose no
GPU context; some fail a dynamic chunk; motion preferences vary. So the explorer
ships a real SVG poster, component facts, five analysis lenses, and keyboard-safe
controls in HTML first. Only when its canvas approaches the viewport and WebGL
passes detection does `src/lib/explorer-client.ts` import the Three.js stage.

One subtle bug came from measuring marker size while that canvas was still
hidden. A hidden canvas is zero pixels tall; pretending it was one pixel made a
32-pixel marker enormous enough to cover the whole specimen. The fix is pleasingly
strict: zero means “not measured,” so markers stay hidden until `ResizeObserver`
reports a real size. `tests/marker-scale.test.mjs` locks that rule down.

The mature specimen is still procedural rather than a heavy downloaded model.
Since 0.9 the art direction is an armillary instrument, built as native
geometry at runtime rather than shipped as an asset: porcelain embedding and
LM-head plates, ink-enamel decks with engraved dials on one steel axis,
attention as arcs that thicken with the attention weight, and one gold FFN
core. Porcelain side meridians make the two residual additions legible, a
token climbs the axis every 12 seconds, and a bilingual instrument key names
each major layer. Every one of the
12 library components owns a numbered port; components such as the KV cache or
quantization isolate the physical mechanism they modify instead of pretending
to be separate slabs.
`tests/transformer-scene.test.mjs` locks that coverage and material hierarchy
down.

A later attempt to reconstruct the specimen *from* that reference image, scored
by silhouette overlap, is the most instructive failure in this repo. The score
refused to improve, and the reason was not the model: the reference is drawn as
a near-parallel column while the scoring harness rendered through a 35° lens, so
the render tapered with depth and the two could never agree. Three rounds of
real geometry edits chased a broken ruler. Worse, one of those edits added a
*third* residual bypass because the picture looked better with it — a decoder
block has exactly two, so an illustration briefly taught an architecture that
does not exist. And because every round was scored in a bespoke harness with its
own camera and no floor, nobody noticed that the re-proportioned model had grown
past the stage envelope and was sinking through the ground at `/explore/`.

Three rules came out of it. A concept render is intent, not a contract. When a
picture and the architecture disagree in a teaching product, the architecture
wins. And the thing you verify has to be the thing you ship: `envelope.ts` now
publishes the box the fixed camera and floor are tuned for, and a test fails if
the instrument outgrows it.

Browser QA also caught an accessibility trap in the annotation live region: a
list element was being replaced with raw text, producing invalid list markup.
The text equivalent now uses a neutral live-region container, and the rendered
HTML regression test prevents the old structure from returning.

## One model, all the way down

The course used to explain mechanisms in the abstract: *a* transformer, *a* KV
cache. It now explains all of them through one real, downloadable model,
Qwen3.8-27B, and the choice was not cosmetic. That model is interesting
precisely because it is *not* the textbook picture. Its 64 layers are arranged
as sixteen repeats of "three Gated DeltaNet layers, then one attention layer",
so only sixteen layers build a KV cache at all.

That single fact carries the spine of the whole course. At the model's native
262,144-token context, those sixteen attention layers hold about 16 GiB of cache
for a *single* conversation, while all forty-eight DeltaNet layers together hold
roughly 144 MiB in the reference float32 path — and that matrix state does not grow
no matter how long the conversation gets. Two orders of magnitude, in the opposite direction from
everyone's intuition, which says the forty-eight recurrent layers must be where
the memory went. The course walks you into that wrong guess deliberately, then
corrects it.

Two tracks were added past inference, because "how does it work" stops being the
interesting question once you have to run the thing. Track 8 covers the software
that serves it — PyTorch, Transformers, vLLM, SGLang, TensorRT-LLM, llama.cpp,
Ollama, MLX, Modular MAX — and ends in a bake-off. Track 9 covers the silicon
underneath, from NVIDIA and AMD to Apple, Qualcomm and Cerebras, and ends by
pricing the same workload three ways.

Tracks 11 to 13 go one level closer to the machine on your desk. Track 11 is
the Mac Studio Ultra and MLX: what 1.2 TB/s and up to 512 GB actually buy, how
MLX evaluates and compiles, how to convert and fine-tune with mlx-lm, how to
serve an API from a Mac, and what clustering Macs over Thunderbolt 5 can and
cannot do. Track 12 is NVIDIA's DGX Spark and DGX Station plus CUDA itself,
from threads and warps to a tiled Tensor Core kernel and the driver/toolkit
stack. Track 13 opens llama.cpp: the ggml graph and its backends, making your
own GGUF, running `llama-server` for real traffic, benchmarking honestly, and
speculative decoding and RPC. The software is pinned (MLX 0.32.3, mlx-lm
0.32.0, mlx-serve v26.10.1, llama.cpp b11380), because flags change from one
release to the next. Every command the hardware here could run was run against
those pins. CUDA code needs an NVIDIA machine, so it was checked against
NVIDIA's own guides instead, and the kernel lessons say plainly that their
listings were not run on a GPU.

The discipline that made 212 documents agree with each other is worth copying: a
single fact sheet, verified against the model's own `config.json`, and a rule
that no lesson may state a number that is not on it. The model has no published
technical report, so the course never claims a training-token count, a data mix
or a knowledge cutoff — and says plainly that those are not public. Where a
number *is* derived, exactly one lesson owns the derivation: 7.2 owns the
KV arithmetic, 9.3 owns the memory budget, and everyone else cites them. That
rule exists because four writers working in parallel once produced three
different memory budgets for the same 80 GB card.

## Labs, and a gate that was lying by omission

The home page had advertised "Lab — real numbers, computed live" as one of the
five steps of a lesson since launch. The schema existed, the depth rail counted
a lab section, the no-JavaScript fallback copy existed — and not one lesson had
a lab. The product was promising something it did not ship.

Two now exist. Lesson 9.3 has a memory-budget calculator, and its defaults
reproduce the lesson's own worked example exactly, so the page cannot contradict
itself. Push the context to 262,144 and concurrent sequences fall from ten to
one; switch the weights to 4-bit hoping to fix it and you only reach three,
because the cache — not the weights — is what binds. Lesson 9.10 has the cost
capstone, where the break-even between renting GPUs and paying per token moves
under your hands. Both render their answers on the server, so a reader with
JavaScript disabled gets a worked example rather than an apology.

Building them exposed something uncomfortable. The bundle-budget gate measured
only scripts loaded with `src`, and Astro inlines small ones straight into the
HTML — so every inline script on the site had been invisible to the budget it
was supposed to be governed by. Fixing it moved the worst route from 20.9 KB to
26.4 KB: the same pages, finally measured honestly. The same gate matched routes
by substring, and `lessons/x` sits inside `pt-br/lessons/x`, so each lab was
charged twice. A gate you have never watched fail is not a gate; both failure
modes were forced before the fix was trusted.

## Pitfalls worth remembering

- Do not personalize the generated HTML. All learner state belongs in the
  browser; there is no server-side learner state.
- Do not import Three.js eagerly. The static reading experience is the product;
  3D is enhancement.
- Do not let the two languages drift. The build intentionally fails instead of
  silently falling back to English.
- After switching branches, an old Astro dev server can serve stale scoped CSS.
  A fresh production build and preview is the trustworthy visual check.
- A correct `main` branch does not update Cloudflare by itself. Staging once
  kept serving an older explorer whose CTA still linked to `/lessons/`; verify
  the deployed version and click through to the lesson after every publish.
- CI is part of the artifact: actions and build tools are pinned, secrets are
  scanned across full history, and the generated CSP is checked against every
  inline script and style. A check mentioned only in prose protects nothing.
- Cartographic decoration must explain a relationship. If a contour, marker, or
  layer carries no information, remove it.
- A bare `$` before a digit is not a dollar sign to the Markdown pipeline. It
  opens an inline formula, and `$0.45 … $3.20` was quietly swallowed into
  garbled maths. Prices are written `USD 0.45`. Only the rendered HTML showed
  it; no gate did.
- Green gates prove format, not truth. Every content check passed while one
  lesson printed an equation that did not typecheck dimensionally and three
  lessons disagreed about the same GPU's memory. Facts need a reader with fresh
  context, not another script.
- A link checker cannot tell a dead link from a bot-block. Publisher DOIs return
  403 to scripts and open fine in a browser; re-check before "fixing" a citation.
- Never ship a control that cannot work. Both labs briefly had a
  no-JavaScript "Recompute" button, on prerendered pages that never read a query
  string — it would have reloaded the same numbers forever.

## External systems reference

The Kimi K3 example points to
[Kimi K3 in C](https://github.com/FareedKhan-dev/kimi-k3-in-c), a separate C99
CPU inference engine. It brings selected MXFP4 experts and dense trunk layers
from disk into a bounded working set, like reading books at a small desk while
keeping the library on shelves. A smaller desk does not shrink the library or
make fetching books free. Lesson 7.12 explains that storage/RAM tradeoff in both
languages and links the upstream measurements at a fixed revision. The engine
and model remain external to the site.
