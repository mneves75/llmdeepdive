# Writing lessons

How lesson prose is written here, in both languages. AGENTS.md and
`docs/agents/reference.md` own the mechanical rules (numbers, notation, pins,
figures, dates); this file owns the voice. Read all three before writing or
revising a lesson.

## The reader

Write for a first-year university student in any field: law, nursing,
history or design as much as computer science. They read well, use a
computer and a phone every day, and remember school maths (fractions,
percentages, powers of ten, a little algebra). They have never written a
program or studied machine learning, and they get lost the moment a
sentence leans on a word nobody has explained yet. That includes computing
words (array, function, server, API, GPU, cache, bandwidth) as much as
machine-learning ones.

The course also serves developers and practitioners, so explaining better never means
cutting the mechanism, the maths or the numbers. A lesson gets easier to
*follow*, never shallower. Research on worked examples backs both halves:
novices learn a procedure faster from a solved case than from the general
rule, and experts are slowed by explanation they no longer need. So the
general rule still follows the example, in full, under a heading an
experienced reader can jump to.

## The Feynman test

Before a passage ships, ask: could the reader explain this to a colleague
tomorrow, in their own words, without the page in front of them? When the
answer is no, one of these tools usually fixes it. They are tools, not a
template: use the ones the passage needs, and a lesson that already passes
keeps its prose.

- **Say why first.** Open with the question the lesson answers and why a
  developer would care, in plain words, before any notation.
- **Define a new term where it first appears.** "Softmax, a function that
  turns a list of scores into positive weights that add up to 1, ..." A term
  an earlier lesson defined gets a few words of reminder and a link to that
  lesson, not a second definition. Spell out an acronym on its first use in
  each lesson, unless that first use already links the lesson that defines it.
- **Draw a process instead of describing it.** When a passage walks
  through a process or a structure, make it a figure and delete the
  sentences the figure now carries: a picture that repeats its paragraph
  doubles the reading, it does not halve it. A process with stages is a
  stepped figure the reader advances. Motion shows only what changes from
  one step to the next. A figure that replaces no passage is decoration;
  leave it out.
- **Say what code does before showing it.** One or two plain sentences
  before a code block say what it does and why it is there, so a reader
  who skips the code loses no step of the argument. An identifier used in
  prose gets a few words of gloss at first use.
- **Concrete before abstract.** Show a small worked case with numbers, then
  the general formula. After a formula that is not self-evident, say what it
  does and when it holds, not each symbol in turn.
- **One claim per sentence, without cutting the reasoning.** Split a
  sentence that carries two separate claims. Keep "because" and "so"
  together when splitting would hide the cause.
- **One topic per paragraph,** opened by a sentence that says what the
  paragraph is about. A paragraph over about 150 words is usually two.
- **Use what the reader already knows** (recipes, filing cabinets, notebooks,
  checklists, maps) when a mechanism really works like it, and say where the
  comparison stops. Computing and systems ideas the reader may not know yet
  (arrays, lookups, caches, batching, bandwidth, latency) get defined like any
  other term.
- **Headings follow the ideas.** In a long lesson, `##` headings name what
  each part answers, so readers can navigate and experts can skip ahead. The
  lesson's step list shows six at most. Never number them.
- **Keep caveats and conditions.** An assumption ("if the components are
  independent"), a limit or a caveat is part of the claim. Plainer wording
  keeps it.

## Words to avoid

- Expert shorthand nobody defined: "fails quietly", "load-bearing", "the
  regime", "falls out of", "for free", "trivially", "obviously", "simply".
- Hype and filler: "crucial", "powerful", "game-changing", "it is worth
  noting", "in essence".
- AI-sounding patterns: "it's not X, it's Y" reveals, "no X, no Y, no Z"
  lists, sentences that trail into one comma clause after another, and a
  closing recap that only repeats the lesson.
- "This" or "it" opening a sentence when the previous sentence held two
  candidates.

## What a rewrite keeps

A rewrite changes how a lesson explains, never what it claims.

- Every number, unit and model fact stays, and so does the lesson that owns
  it (AGENTS.md, "Content"). A new worked example uses small made-up numbers
  or points to the owning lesson; it never re-derives an owned number and
  never states a Qwen3.8-27B fact the model card does not.
- Every formula (`$…$`, `$$…$$`) stays byte for byte unless it is wrong, and
  a new formula appears identically in both locales.
- Every `<Figure id="…" />`, code block, link and lesson reference stays.
  Tracks 11–13 add no command or flag that was not read at the pinned tag.
  A lab lesson's worked numbers keep matching the lab's defaults.
- Frontmatter keeps `id`, `track`, `order`, `title`, `tier`,
  `prerequisites`, `unlocks`, `lab`, `citations`, and every quiz's `options`
  and `correctIndex`. The summary, analogy, teach-back, and quiz questions
  and explanations may be reworded. A summary never contains " — and " or
  " — e " (`tests/seo.test.mjs`).

A fact that looks wrong is reported with its primary source, not silently
rewritten. `updated` moves to the date of the commit that changes the lesson.

## Assessment repair (narrow exception to the voice rule)

The quiz `options` and `correctIndex` are protected during voice rewrites, but a
reviewed assessment repair may change distractors when the intended correct
concept is preserved. This is a separate workstream from prose rewrites and
must be recorded as such.

Rules for an assessment repair:

- The correct concept and the intended correct answer do not change.
  Distractors are rewritten to be plausible and comparable in detail. The
  correct option may be tightened when it carries its own explanation (a
  "because" clause that belongs in `explanation`), provided its claim, number
  and conditions stay the same.
- Do not mechanically pad wrong answers or impose a universal character
  ratio. A distractor is acceptable when a learner could reasonably choose it
  for a stated reason.
- Bilingual option ordering and intent stay aligned: the same distractor
  occupies the same position in both locales, and the same misconception is
  tested in both.
- Every changed item records evidence: the lesson id, the question, the old
  and new option text, the reason, and the reviewer. Store this in the commit
  message or a review note, never silently.
- Indices are not shuffled merely to improve statistics. If an index changes,
  the reason is a corrected mapping, not a cosmetic one.
- Add at least one changed-scenario, trace-reading, or numerical-reasoning item
  per lesson where appropriate, rather than only recognition questions.
- Run `pnpm content:parity`, `pnpm content:stubs`, and the affected tests
  after any assessment repair. `content:parity` fails a locale where the
  correct option is uniquely the longest in more than 20% of items or uniquely
  the shortest in more than 35%, or a track over half in either direction; treat that as a floor, not a target, because
  passing it says nothing about whether the distractors teach.

## Portuguese

pt-BR is written, not translated word by word: the same explanation, examples
and figures, in natural Brazilian Portuguese with correct accents. Field terms
stay in English (*embedding*, *attention*, *fine-tuning*) and get a short
Portuguese gloss at first use. Course structure uses the interface's words:
*trilha* and *aula*, never *track* or *lição* (`content:parity` fails both;
Sutton's essay keeps its Portuguese name, *a lição amarga*).
Numbers follow AGENTS.md: `262.144`, `1,5 MiB` in prose; notation is never
localised, so a formula keeps `4.0` and `8{,}192` in both languages while
the sentence around it says `4,0` and `8.192`.
