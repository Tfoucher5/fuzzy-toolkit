<h1 align="center">fuzzy-toolkit</h1>

<p align="center"><strong>Close enough is a match.</strong><br>
Fuzzy string matching for JavaScript and TypeScript: typos, accents, word order, numbers in words and noise are handled for you, from 10 kB with zero dependencies.<br>
<sub>Formerly <a href="https://www.npmjs.com/package/guess-rater">guess-rater</a>. A drop-in replacement for <code>string-similarity</code> and Fuse.js.</sub></p>

<p align="center">
<a href="https://www.npmjs.com/package/fuzzy-toolkit"><img alt="npm version" src="https://img.shields.io/npm/v/fuzzy-toolkit?logo=npm&color=4338ca"></a>
<a href="https://www.npmjs.com/package/fuzzy-toolkit"><img alt="npm downloads" src="https://img.shields.io/npm/dm/fuzzy-toolkit?color=4338ca"></a>
<a href="https://bundlejs.com/?q=fuzzy-toolkit"><img alt="min+gzip size" src="https://img.shields.io/bundlejs/size/fuzzy-toolkit"></a>
<a href="./package.json"><img alt="zero dependencies" src="https://img.shields.io/badge/dependencies-0-brightgreen"></a>
<br>
<a href="https://github.com/Tfoucher5/fuzzy-toolkit/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/Tfoucher5/fuzzy-toolkit/ci.yml?branch=master&label=CI"></a>
<a href="https://scorecard.dev/viewer/?uri=github.com/Tfoucher5/fuzzy-toolkit"><img alt="OpenSSF Scorecard" src="https://api.scorecard.dev/projects/github.com/Tfoucher5/fuzzy-toolkit/badge"></a>
<a href="https://www.bestpractices.dev/projects/17145"><img alt="OpenSSF Best Practices" src="https://www.bestpractices.dev/projects/17145/badge"></a>
<a href="./LICENSE"><img alt="license: MIT" src="https://img.shields.io/badge/license-MIT-green.svg"></a>
</p>

<p align="center">
<a href="https://tfoucher5.github.io/fuzzy-toolkit/"><strong>Documentation</strong></a> ·
<a href="https://tfoucher5.github.io/fuzzy-toolkit/guide/getting-started">Getting started</a> ·
<a href="https://tfoucher5.github.io/fuzzy-toolkit/playground">Playground</a> ·
<a href="https://tfoucher5.github.io/fuzzy-toolkit/api/">API</a> ·
<a href="https://tfoucher5.github.io/fuzzy-toolkit/guide/benchmarks">Benchmarks</a> ·
<a href="https://tfoucher5.github.io/fuzzy-toolkit/guide/coming-from">Coming from another library</a>
</p>

---

```sh
npm install fuzzy-toolkit
```

<p align="center"><img src="https://raw.githubusercontent.com/Tfoucher5/fuzzy-toolkit/master/.github/demo.gif" width="760" alt="Typing 'iphnoe pro', 'samsng galxy' and 'plasytation 5' in a search box: .includes() finds nothing, fuzzy-toolkit finds iPhone 15 Pro, Samsung Galaxy S24 and PlayStation 5 as you type"></p>

```ts
import { search, closest, dedupe, mapFields, check } from 'fuzzy-toolkit'

search('iphnoe pro', products, { preset: 'search' })   // [{ item: 'iPhone 15 Pro', score: 85.81 }]
closest('pyhton', ['python', 'java', 'php'])?.item      // 'python'
dedupe(['Acme Inc.', 'ACME inc', 'Globex'])            // ['Acme Inc.', 'Globex']
mapFields(['E-mail Address', 'First_Name', 'tel'], ['email', 'firstName', 'phone']).mapping
// { First_Name: 'firstName', tel: 'phone', 'E-mail Address': 'email' }
check('bohemian rapsody', 'Bohemian Rhapsody')         // { verdict: 'correct', score: 94.12 }
```

Scores go from 0 to 100, and the default threshold is 80. AI agents get the same functions as tools with `npx fuzzy-toolkit mcp`.

> **Built by everyone, for every situation.** Anyone can propose anything: a new algorithm, a language, a preset for your data, an adapter for your framework or runtime, a speed-up. A one-line idea is enough to start. The only rules: zero runtime dependencies, it runs everywhere, and existing results never change by surprise.
> [Propose something](https://github.com/Tfoucher5/fuzzy-toolkit/issues/new/choose) · [Good first issues](https://github.com/Tfoucher5/fuzzy-toolkit/issues?q=is%3Aopen+label%3A%22good+first+issue%22) · [How to contribute](CONTRIBUTING.md)

## Why fuzzy-toolkit

- **One function per job.** Grade answers (`check`), search as you type (`createIndex`), suggest corrections (`closest`), spot names in a message (`find`, `findAll`), clean data (`dedupe`, `standardize`, `join`, and field by field with weights: `dedupeRecords`, `joinRecords`), map CSV headers to your schema (`mapFields`), pick options from labelled examples (`tune`), merge fuzzy and vector search results (`mergeRankings`), repair what a model returned (`repair`), show what was misspelled (`diff`).
- **Finds more, waits less.** On song titles with typos it finds more than Fuse.js, 13 times faster ([benchmarks](https://tfoucher5.github.io/fuzzy-toolkit/guide/benchmarks)).
- **Right by default.** On 3,000 simulated blind-test guesses, 97.6% of right answers were accepted and 0% of wrong ones.
- **Speaks 6 languages.** Numbers in words, articles and sounds in English, French, Spanish, German, Italian and Dutch, plus your own packs.
- **Small and typed.** 10 to 14 kB (min+gzip) for the usual imports, no dependencies, ESM and CommonJS, Node 18+, Bun, Deno and every browser. Every option autocompletes.
- **More than a library.** React, Vue and Svelte helpers, a Web Worker for huge lists, a command line tool for CSV files, and an MCP server for AI agents.

## See it work

**"Did you mean?"** for commands, tags or product names: `closest(input, commands)`.

<p align="center"><img src="https://raw.githubusercontent.com/Tfoucher5/fuzzy-toolkit/master/.github/demo-didyoumean.gif" width="760" alt="A command line answers mistyped commands pubilsh, instal, udpate and serach with Did you mean publish, install, update and search"></p>

**Clean a list** with typos, accents, case and punctuation: `group(data)` shows what goes together, `dedupe(data)` keeps one of each.

<p align="center"><img src="https://raw.githubusercontent.com/Tfoucher5/fuzzy-toolkit/master/.github/demo-dedupe.gif" width="760" alt="Ten artist names such as Beyoncé, beyonce and BEYONCE are colored by group, then dedupe keeps five: Beyoncé, Taylor Swift, The Weeknd, Daft Punk, Adele"></p>

**Map CSV headers to your schema**, synonyms included: `mapFields(csvHeaders, schema)`.

<p align="center"><img src="https://raw.githubusercontent.com/Tfoucher5/fuzzy-toolkit/master/.github/demo-mapfields.gif" width="760" alt="CSV headers E-mail Address, First_Name, Last Name, Phone #, Zip and DOB are linked to email, firstName, lastName, phoneNumber, postalCode and birthDate"></p>

## Coming from `string-similarity`

[`string-similarity`](https://www.npmjs.com/package/string-similarity) is no longer maintained. Change the import, nothing else: same functions, same results, faster.

```js
const stringSimilarity = require('fuzzy-toolkit/string-similarity')
```

## Coming from Fuse.js

Change the import, keep the code: `fuzzy-toolkit/fuse` has the Fuse.js API (`new Fuse(list, options).search(query)`), with fuzzy-toolkit doing the matching. On song titles typed with a typo, the same code finds 80 % of them instead of 65 %, 15 times faster. [What differs](https://tfoucher5.github.io/fuzzy-toolkit/api/#fuse-js-compatibility).

```js
import Fuse from 'fuzzy-toolkit/fuse'
```

## Learn more

| | |
| --- | --- |
| [Getting started](https://tfoucher5.github.io/fuzzy-toolkit/guide/getting-started) | Install, first match, objects and options |
| [Recipes](https://tfoucher5.github.io/fuzzy-toolkit/recipes/quiz) | Quizzes, search boxes, "did you mean", data cleaning, command line, AI agents |
| [Languages and presets](https://tfoucher5.github.io/fuzzy-toolkit/guide/extensions) | Add a language or a preset for your kind of data |
| [API reference](https://tfoucher5.github.io/fuzzy-toolkit/api/) | Every function and option |
| [Upgrading from v1](https://tfoucher5.github.io/fuzzy-toolkit/guide/migration) | Formerly **guess-rater**: what changed |

## FAQ

**What can replace `string-similarity`?**
`fuzzy-toolkit/string-similarity`: same `compareTwoStrings` and `findBestMatch`, same results, 2 to 4 times faster.

**fuzzy-toolkit or Fuse.js?**
fuzzy-toolkit finds more results with typos and is faster with a reusable index, and it also grades answers, dedupes, joins lists and finds names in a text. Scores go from 0 to 100, higher is closer.

**Does it work with AI assistants?**
Yes. `npx fuzzy-toolkit mcp` gives agents the tools, and `npx fuzzy-toolkit ai-setup` teaches your project's assistants the API. You can browse the MCP server's tools and try it online on [Glama](https://glama.ai/mcp/servers/Tfoucher5/fuzzy-toolkit).

[![fuzzy-toolkit MCP server – quality and maintenance score on Glama](https://glama.ai/mcp/servers/Tfoucher5/fuzzy-toolkit/badges/score.svg)](https://glama.ai/mcp/servers/Tfoucher5/fuzzy-toolkit)

## Contributing

fuzzy-toolkit aims to be the fuzzy matching toolkit for everyone: any language, any kind of data, any environment. That only works if people bring what they need, so **every kind of proposal is welcome**:

- **Algorithms and metrics**: a new distance, a better score for some kind of text.
- **Languages**: numbers in words, articles and sounds for your language. `npx fuzzy-toolkit new-pack language pt` starts the package.
- **Presets and extensions** for your data (addresses, product codes, medicine...). `npx fuzzy-toolkit new-pack preset <name>` starts it.
- **Adapters and integrations** for a framework, a runtime, a database, a tool.
- **Speed and size**: faster code, smaller bundles.
- **Wrong results**, docs, recipes, examples.

The fast way in: a small fix can go straight to a pull request; for anything else, open an [idea or proposal](https://github.com/Tfoucher5/fuzzy-toolkit/issues/new/choose), even rough, and you'll get an answer on how to land it. A language pack or a preset can also live as your own npm package, with no approval needed. The [Wanted list](https://tfoucher5.github.io/fuzzy-toolkit/extensions#wanted) and the [good first issues](https://github.com/Tfoucher5/fuzzy-toolkit/issues?q=is%3Aopen+label%3A%22good+first+issue%22) show what people asked for. English or French, both are fine. See [CONTRIBUTING.md](CONTRIBUTING.md).

Everyone who contributed is on the [Contributors page](https://tfoucher5.github.io/fuzzy-toolkit/contributors).

If fuzzy-toolkit saves you time, you can [support it on Ko-fi](https://ko-fi.com/theofoucher) or leave a star.

## License

MIT
