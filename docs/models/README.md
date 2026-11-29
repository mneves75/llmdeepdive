# State-machine models

Two TLA+ models of browser state that the unit tests can only sample. Each
models the shipped code and is checked by TLC; each has a control that puts a
known bug back and must make TLC fail. A model with no failing control proves
nothing about its own invariants.

Run (Java 17+, [`tla2tools.jar`](https://github.com/tlaplus/tlaplus/releases) from the `v1.8.0` release, whose manifest reads `Implementation-Version: 2.0 2026-11-28`, rev `40a7882`):

```bash
java -XX:+UseParallelGC -cp tla2tools.jar tlc2.TLC -workers auto -config SearchMachine.small.cfg SearchMachine.tla
java -XX:+UseParallelGC -cp tla2tools.jar tlc2.TLC -workers auto -config LessonCompletion.cfg LessonCompletion.tla
```

## `SearchMachine.tla`

The search dialog: `src/lib/search-machine.ts` (the reducer) plus the effect
interpreter in `src/lib/search-client.ts`, with the browser free to fire the
debounce, finish or fail the Pagefind import, and resolve or throw a query in
any order.

Invariants: no event is dispatched while another is being reduced; only the
newest query may render; the result list matches the status line; `ready`
holds a module; `loading` has an import in flight; at most one import runs.
Liveness: a search that starts always settles.

`SearchMachine.small.cfg` (MaxSeq 3, MaxAttempt 2): no error, 4,873 distinct
states, depth 14, in seconds. `SearchMachine.cfg` (MaxSeq 5, MaxAttempt 3): no
error, 273,705 distinct states, depth 22, about half an hour. Controls, each one
substitution in the model, run on the small bounds:

| Control | Result |
| --- | --- |
| submit skips the index load | fails `NoNestedDispatch` |
| open skips the index load | fails `NoNestedDispatch` |
| a stale result renders | fails `ListMatchesStatus` |
| the debounce ignores its sequence number | fails `QueryIsCurrent` (opening does not cancel the timer) |
| every query failure discards the index (0.19) | fails `OneLoadAtATime`: two imports at once |
| the reducer ignores the success sequence | **not caught**: the interpreter already drops a stale result before dispatch, so the reducer's check is redundant |

## `LessonCompletion.tla`

The completion record (`ldd:complete:<locale>:<id>`) when a lesson is
prerendered by the Speculation Rules (hover) and opened later (click), with
another tab free to change the same storage keys meanwhile. Script order is
TeachBack, LessonQuiz, Lesson; `tests/rendered-html.test.mjs` pins it.

Properties: hovering never writes storage; a settled visible page agrees with
storage and has recorded the visit; a completion is removed only when its
halves stopped passing; an opened page settles.

| `MODE` | What it is | Result |
| --- | --- | --- |
| `fixed` | shipped: Lesson writes only after its own activation handler | no error, 292 distinct states |
| `racy` | writes gated on `document.prerendering` | fails `NeverWithdrawnWhileValid`: the teach-back's activation event syncs against a quiz value read before another tab passed it, and withdraws the completion |
| `unguarded` | 0.19, no prerender guard | fails `NoWriteWhilePrerendering` |

The `racy` counterexample is a unit test in `tests/learning-ui.test.mjs`
("a prerendered lesson writes nothing until it is opened…").

What the models do not cover: the DOM, real timers, storage quota errors, and
the browser's own prerender heuristics. Those are `pnpm verify:learning` and
`pnpm render:check`.
