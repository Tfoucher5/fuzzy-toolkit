# Contributing to fuzzy-toolkit

Thanks for helping! fuzzy-toolkit wants to be the fuzzy matching toolkit for
everyone: any language, any kind of data, any environment (Node, browsers,
Bun, Deno, workers, edge runtimes, AI agents...). That only works if people
bring what they need, so **anyone can propose anything**: a new algorithm, a
language, a preset, an adapter for a framework or runtime, a speed-up, a
recipe. You can write issues and pull requests in English or French.

## Propose anything

There is no idea too small or too far from what exists today. If it helps
someone match text, it has a place here. Three rules keep the package
usable by everyone, and every proposal is shaped to fit them:

1. **Zero runtime dependencies.** Whatever ships to users is written in the
   repository. Dev tools are fine.
2. **Runs everywhere.** Node 18+, browsers, ESM and CommonJS, Windows.
3. **Existing results never change by surprise.** Apps set thresholds on
   scores. A new behavior comes as an option people turn on; it can become
   the default only in a major version (see [Versioning](#versioning)).

A proposal that changes today's results is still welcome: it lands as an
option now, and is considered as a default for the next major.

## The fast path

| You have... | Do this |
| --- | --- |
| A typo, a broken link, a small fix | Open a pull request directly. No issue needed. |
| An idea, even rough | Open an [idea or proposal](https://github.com/Tfoucher5/fuzzy-toolkit/issues/new/choose) issue. One line is enough; you'll get an answer on how to land it. |
| A language pack or a preset | Start it with `npx fuzzy-toolkit new-pack language <code>` or `new-pack preset <name>`. Publish it on npm yourself (no approval needed), or propose it for the core. |
| A bigger change in the core | Open an issue first and wait for a go, so your time isn't spent on a direction that can't merge. |
| Some time and no idea | Pick a [good first issue](https://github.com/Tfoucher5/fuzzy-toolkit/issues?q=is%3Aopen+label%3A%22good+first+issue%22) or a [help wanted](https://github.com/Tfoucher5/fuzzy-toolkit/issues?q=is%3Aopen+label%3A%22help+wanted%22) one, and comment that you take it. |

## Ways to help

- **Report a wrong result.** Two texts that should match and don't (or the
  reverse) are the most useful bug reports. Use the "Wrong result" template.
- **Add a language.** Numbers in words, articles, stop words and phonetic
  rules for your language. See [Languages and presets](https://tfoucher5.github.io/fuzzy-toolkit/guide/extensions),
  and test it with `assertLanguage()` from `fuzzy-toolkit/testing`. The
  [coverage table](https://tfoucher5.github.io/fuzzy-toolkit/guide/extensions#what-each-pack-reads)
  shows what each built-in pack reads and what is missing; after changing a
  pack, update it with `npm run languages:coverage`.
  Open a "Language request" issue first if you want help or want to avoid
  duplicate work.
  `npx fuzzy-toolkit new-pack language <code>` writes a package to start from,
  with its test.
- **Share a preset.** `npx fuzzy-toolkit new-pack preset <name>` writes the
  package. Publish it on npm as `fuzzy-toolkit-preset-<name>` with
  the keyword `fuzzy-toolkit-plugin`. Presets of general interest can also
  be proposed for the core with the "Preset proposal" template.
- **Add an algorithm or a metric.** A new distance, a better score for
  some kind of text (codes, names, addresses...). Land it as a new function
  or an opt-in option, with a benchmark in `bench/` showing what it gains.
- **Bring it to your environment.** An adapter or a recipe for a framework,
  a runtime, a database or a tool (like the existing React, Vue, Svelte,
  Web Worker and MCP helpers). Adapters stay optional imports, so nobody
  pays for what they don't use.
- **Make it faster or smaller.** Same results, less time or fewer bytes.
  `npm run bench` and `npm run size` show the difference; the golden tests
  prove results didn't move.
- **Propose a feature.** Missing an option, a function, a metric, an
  integration? Open an "Idea or proposal" issue, or start a
  [discussion](https://github.com/Tfoucher5/fuzzy-toolkit/discussions) if the
  idea is still rough. Say what you're trying to do; a solution is optional.
  For a big change, wait for a go before writing the code.
- **Improve the docs**, in `docs/`.
- Issues labelled `good first issue` are a good place to start, and
  `help wanted` ones are open to anyone.

## Setup

Node 18 or later.

```sh
git clone https://github.com/<you>/fuzzy-toolkit && cd fuzzy-toolkit
npm install
npm test
```

## Project layout

| Path | What's there |
| --- | --- |
| `src/distance.ts`, `src/metrics.ts` | Raw algorithms (Levenshtein, Damerau, Jaro, Dice...). |
| `src/normalize.ts`, `src/numbers.ts`, `src/phonetic.ts` | Text cleanup, numbers in words, sounds-alike keys. |
| `src/lang/` | Language packs (`en`, `fr`, `es`, `de`, `it`). |
| `src/testing.ts` | `fuzzy-toolkit/testing`, the kit to test a pack or a preset. |
| `src/presets.ts`, `src/core.ts`, `src/define.ts` | Presets and the extension API. |
| `src/engine.ts` | Scoring (`smart` and the other algorithms). |
| `src/matcher.ts` | The public API: `compare`, `check`, `search`, `createIndex`... |
| `tests/` | `node:test` tests, run on the build (`dist/`). `tests/types.ts` checks types. |
| `tests/golden/` | Golden results: scores that must not change by accident. |
| `bench/` | Speed and accuracy benchmarks. |
| `docs/` | The documentation site (VitePress). |

## Before opening a pull request

```sh
npm run typecheck   # types, including tests/types.ts
npm test            # build + all tests, golden results included
npm run size:check  # bundle size budgets
npm run coverage    # Node 22.8+: at least 95% of lines, 90% of branches
```

CI runs these on Node 18 to 24, plus `npm run bench:check` (accuracy on real
data) and the docs build. You don't need to run the benchmark locally unless
you change scoring.

### When a result changes

Scores are the product: users set thresholds on them. So any change in a
score must be a decision, never an accident.

- `npm test` fails if a score in `tests/golden/` changed. If the change is
  intended, run `npm run golden:update`, and explain in the pull request
  which results move and why. Reviewers will read the diff of
  `tests/golden/results.json`.
- `npm run bench:check` fails if accuracy on real data got worse than
  `bench/baseline.json`. After an intended improvement, run
  `npm run bench:baseline` and commit the new baseline.
- `npm run size:check` fails if an import grows past its budget in
  `scripts/size-budget.json`. Raise the budget in the same PR if the feature
  is worth it, and say so.

### Pull request checklist

1. One topic per pull request; small is good.
2. Tests for what you add or fix (`tests/*.test.mjs`).
3. An entry under **Unreleased** in `docs/guide/changelog.md`, written for
   users of the package.
4. Docs updated if you changed the API (`README.md`, `docs/`, `llms.txt`).
5. No runtime dependencies: fuzzy-toolkit has none and stays that way.

## Style

- TypeScript, strict. Public functions get a JSDoc comment with an `@example`.
- Plain, short names and comments. Explain *why*, not *what*.
- Performance matters: compile once (regular expressions, tables) and reuse.
  Run `npm run bench` before and after a change to hot code.
- Error messages start with `[fuzzy-toolkit]` and say how to fix the problem.

## Versioning

fuzzy-toolkit follows [semantic versioning](https://semver.org):

- **Major**: an API is removed or renamed, or an option's default changes.
- **Minor**: new features, and any change in scores (with a "Changed
  results" note in the changelog, since thresholds may need a look).
- **Patch**: bug fixes that don't move scores, docs, performance with
  identical results.

Language packs and presets carry an `apiVersion`. It only changes with a
major version of the extension API, and old packs get a clear error.

## Releases

See [RELEASING.md](RELEASING.md). Only maintainers publish.

## Code of conduct

Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).
Security issues: see [SECURITY.md](SECURITY.md), don't open a public issue.
