# Contributing

Thanks for considering it. This is a course as much as a codebase, so there are
two very different ways to help.

## Translations (the most useful contribution)

Every lesson exists in English and Brazilian Portuguese. A missing translation
**fails the build** by design, so translation work is never optional debt.

If you translate a lesson: keep industry-standard English terms (*embedding*,
*attention*, *fine-tuning*) as-is inside Portuguese prose — that is how the
field is actually spoken in Brazil. Translate the explanation, not the jargon.
Correct accents and diacritics are required.

## Writing and rewriting lessons

Read [`docs/WRITING.md`](docs/WRITING.md) first. Lessons are written for a
first-year university student in any field: define each new term where it first appears, show a small
worked case before the general formula, and never change what a lesson
claims while making it clearer. In Portuguese, a lesson is an *aula* and a
track a *trilha*; `pnpm content:parity` fails "lição" and "track" in prose.

## Content corrections

If a claim is wrong, open an issue with the primary source. Citations matter
more than prose here: every empirical claim carries a paper and a year, or an
explicit statement of why none is needed.

The external implementation reference for the Kimi K3 2.8T systems case is
[Kimi K3 in C](https://github.com/FareedKhan-dev/kimi-k3-in-c). If you change a claim derived
from it, cite the upstream revision and measurement.

## Code

```bash
pnpm install && pnpm build && pnpm typecheck && pnpm lint && pnpm test
```

All must pass, plus the content checks (`pnpm content:parity`, `pnpm content:stubs`,
`pnpm content:graph`, `pnpm content:citations`, `pnpm content:assets`,
`pnpm content:figures`), `pnpm a11y:contrast`, `pnpm budget`, `pnpm privacy`,
`pnpm audit --audit-level=high` and `pnpm render:check` (after
`pnpm exec playwright install chromium webkit firefox`). CI runs these plus a
full-history Gitleaks scan.

Read `AGENTS.md` before non-trivial changes. The invariants there are load-bearing:
no personalised HTML, no teach-back text leaving the browser, no Three.js on the
critical path, no `any`.

Explorer changes must keep all library components mapped to selectable 3D ports
and equivalent EN/pt-BR states. Run `node --test tests/transformer-scene.test.mjs`
and verify `/explore/` at desktop and mobile widths before submitting them.

## Licence

By contributing you agree your work is MIT licensed. If you add an asset, add
its source and licence to `NOTICE.md` in the same commit.
