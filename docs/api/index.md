---
title: "API reference"
description: "Every fuzzy-toolkit function with its signature and examples: similarity, search, createIndex, closest, dedupe, join, check, find, highlight, diff, mapFields, repair, raw metrics, Fuse.js and string-similarity compatibility."
---

# API reference

All functions are named exports of `fuzzy-toolkit`. Options are described in [Options](/guide/options).

## similarity

```ts
similarity(a: string, b: string, options?: MatchOptions): number
```

Score from 0 to 100.

## isMatch

```ts
isMatch(a: string, b: string, thresholdOrOptions?: number | MatchOptions): boolean
```

`true` when `similarity(a, b) >= threshold`. A number is a shortcut for `{ threshold }`.

## compare

```ts
compare(a: string, b: string, options?: MatchOptions): Comparison
```

```ts
interface Comparison {
  score: number
  match: boolean
  threshold: number
  algorithm: Algorithm
  a: string // normalized
  b: string // normalized
  scores: { characters?: number; wordOrder?: number; spaces?: number; partial?: number; ... }
}
```

## check

```ts
check(guess: string, answers: string | readonly string[], options?: CheckOptions): CheckResult
```

```ts
interface CheckResult {
  verdict: 'correct' | 'close' | 'wrong'
  correct: boolean
  close: boolean
  score: number
  answer: string | undefined // the closest accepted answer
}
```

`CheckOptions` adds `closeThreshold` (default `threshold - 15`). See [Quizzes](/recipes/quiz).

## checkAll

```ts
checkAll<K extends string>(guess: string, answers: Record<K, string | readonly string[]>, options?: CheckOptions): MultiCheckResult<K>
```

Finds each part of the answer anywhere in the guess, typos included.

```ts
checkAll('bohemian rapsody de queen', { title: 'Bohemian Rhapsody', artist: 'Queen' })
// { correct: true, found: ['title', 'artist'], missing: [], parts: { title: CheckResult, artist: CheckResult } }
```

`correct` is true when every part is found. See [Quizzes](/recipes/quiz#title-and-artist-in-one-guess).

## join

```ts
join<L, R>(left: readonly L[], right: readonly R[], options?: JoinOptions<L, R>): JoinRow<L, R>[]
```

One row per left item, in order: `{ item, index, match }`, where `match` is the best right item as a `Match<R>`, or `undefined`. Options: `left` and `right` say where the text is (required for objects), `unique: true` uses each right item at most once, `blockBy` (*since 2.11.0*) only looks among right items sharing a key with the left one (see [dedupe / group](#dedupe-group)). See [Cleaning data](/recipes/data-cleaning#match-two-lists).

## closest

```ts
closest<T>(query: string, items: readonly T[], options?: ListOptions<T>): Match<T> | undefined
```

## search

```ts
search<T>(query: string, items: readonly T[], options?: ListOptions<T>): Match<T>[]
```

Items reaching the threshold, best first; ties keep the original order.

```ts
interface Match<T> {
  item: T       // the original item
  score: number
  index: number // position in the original list
  text: string  // the text that produced the score
}
```

`ListOptions<T>` adds:

- `limit`: maximum number of results (default `Infinity`).
- `keys`: where the text of an object is. A property name, an array of names, or `(item) => string | string[]`. Required when items are not strings; only properties holding text are accepted. A name can carry a weight: `['title', { name: 'artist', weight: 0.8 }]` makes artist matches score 80 % of their value. Nested properties are dotted paths (`'artist.name'`); arrays along the path are read item by item (`'tags.label'` on `{ tags: [{ label: 'rock' }] }`).
- `includeMatches`: adds `key` (the property that matched, when `keys` names properties) and `ranges` (the parts of `text` matching the query, as `[start, end]`) to each result.

```ts
search('zeppelin', songs, { keys: ['title', 'artist.name'], partial: true, includeMatches: true })[0]
// { item, score: 80.36, index: 1, text: 'Led Zeppelin', key: 'artist.name', ranges: [[4, 12]] }
```

## find

```ts
find(text: string, query: string, options?: MatchOptions): Found[]
```

Fuzzy occurrences of `query` inside a longer text, in reading order, with positions in the original text.

```ts
interface Found {
  text: string  // as written in the original text
  start: number
  end: number   // text === original.slice(start, end)
  score: number
}

find("je crois que c'est bohemian rapsody", 'Bohemian Rhapsody')
// [{ text: 'bohemian rapsody', start: 19, end: 35, score: 94.12 }]
```

## findAll

*Since 2.8.0.*

```ts
findAll<T>(text: string, items: readonly T[], options?: MatchOptions & { keys? }): FoundItem<T>[]
// FoundItem: Found & { item: T; index: number; key?: string }
```

Which items of a list are mentioned in a text, typos included, with where, in reading order. Each part of the text goes to one item: the set of parts that covers the most text, weighted by score, so a longer name wins over its parts. For objects, `keys` says where their names are, aliases included.

```ts
findAll('2 iphone 15 et un macbok air svp', ['iPhone 15', 'MacBook Air', 'iPad'])
// [{ item: 'iPhone 15', index: 0, text: 'iphone 15', start: 2, end: 11, score: 100 },
//  { item: 'MacBook Air', index: 1, text: 'macbok air', start: 18, end: 28, score: 90.91 }]
```

## highlight

```ts
highlight(text: string, query: string, options?: MatchOptions): Segment[]
```

Splits `text` into `{ text, match }` pieces. Whole matches and word prefixes are marked, typos included. Joining the pieces gives the original text back.

```ts
highlight('Stairway to Heaven - Led Zeppelin', 'zep stair')
// [{ text: 'Stair', match: true }, { text: 'way to Heaven - Led ', match: false },
//  { text: 'Zep', match: true }, { text: 'pelin', match: false }]
```

Already have the `ranges` of a result (`includeMatches`, `findAll`)? `segments(text, ranges)` cuts the text the same way, ready to render *(since 2.9.0)*:

```ts
segments('Bohemian Rhapsody', [[0, 5]]) // [{ text: 'Bohem', match: true }, { text: 'ian Rhapsody', match: false }]
```

## dedupe / group

```ts
dedupe<T>(items: readonly T[], options?: GroupOptions<T>): T[]
group<T>(items: readonly T[], options?: GroupOptions<T>): T[][]
```

The first item of each group is kept. `method: 'fingerprint'` groups by [fingerprint](#fingerprint), instantly.

With several `keys`, two items are near-duplicates as soon as any two of their texts match, even from different keys. For records, add `everyKey: true` (*since 2.10.0*): each key filled on both sides must match the same key of the other item, and empty values never match.

```ts
const contacts = [
  { name: 'Jean Dupont', city: 'Paris', email: '' },
  { name: 'Société Générale', city: 'Paris', email: '' },
  { name: 'jean dupond', city: 'paris', email: '' },
]
dedupe(contacts, { keys: ['name', 'city'] }).length                  // 1: the shared city is enough
dedupe(contacts, { keys: ['name', 'city'], everyKey: true }).length  // 2
dedupe(contacts, { keys: 'email', everyKey: true }).length           // 3: empty emails are not duplicates
```

For large lists, `blockBy` (*since 2.11.0*) only compares items that share a key: `(item) => item.zip`, or several keys `(item) => [item.zip, item.phone]` (sharing one is enough). Items in different blocks are never grouped, and an item without a key (`undefined`, `null`, `''`) stays alone, so pick a key that duplicates always share. It works with `everyKey`, `method: 'fingerprint'`, [`standardize`](#standardize) and [`join`](#join).

```ts
dedupe(customers, { keys: 'name', blockBy: (c) => c.zip }) // 20,000 rows in a fraction of a second
```

## Records: compareRecords, groupRecords, dedupeRecords, joinRecords

*Since 2.11.0.*

```ts
compareRecords<A, B>(a: A, b: B, options: RecordOptions): RecordComparison
groupRecords<T>(items: readonly T[], options: RecordOptions<T>): T[][]
dedupeRecords<T>(items: readonly T[], options: RecordOptions<T>): T[]
joinRecords<L, R>(left: readonly L[], right: readonly R[], options: RecordOptions & { unique?: boolean }): RecordJoinRow<L, R>[]
```

Record linkage: two records are compared field by field, each field with its own options and weight, and the field scores are combined into one score, their weighted average. Use it to dedupe customers or contacts, or to join two exports where no single column is enough.

- `fields`: names (`['name', 'city']`), or each name with its weight (`{ name: 3, city: 1 }`) or its own options: `weight` (default 1), `minScore` (0 to 100: the records never match when this field, filled on both sides, scores lower), `get` (reads the field; default: the property, a dotted path reads nested ones) and any [match option](/guide/options) (`algorithm`, `preset`, `ignoreWords`, `exactNumbers`...).
- Match options at the top apply to every field; a field's own options win.
- `threshold`: minimum record score, default 80.
- A field empty on one side (`undefined`, `null`, `''`) is left out of the score. A field holding an array matches on its best value.
- `blockBy` (for large lists): only records sharing a key are compared, for example `(r) => r.zip`, or several keys `(r) => [r.zip, r.phone]`. A record without a key is compared with nothing.

`compareRecords` shows each field's score, to understand and tune a match. `groupRecords` puts each record in the group whose first record it matches best; `dedupeRecords` keeps the first record of each group. `joinRecords` returns, for each left record, the best right record with its score and field scores; with `unique: true`, a right record goes to one left record at most.

```ts
const options = {
  fields: {
    name: { weight: 3, ignoreWords: ['sarl', 'sas', 'inc'] },
    address: { weight: 2, exactNumbers: true },
    zip: { weight: 0, minScore: 100 }, // must be the same, counts for nothing else
  },
  blockBy: (c) => c.zip,
}
compareRecords(
  { name: 'SARL Dupont', address: '12 rue de la Paix', zip: '75002' },
  { name: 'Dupont SAS', address: '12 r de la paix', zip: '75002' },
  options,
)
// { score: 95.3, match: true, threshold: 80, fields: { name: { score: 100, ... }, address: { score: 88.24, ... }, ... }, failed: [], missing: [] }
// With '14 rue de la paix' instead, the address scores 0 (exactNumbers) and the record 60: no match.

dedupeRecords(customers, options)
joinRecords(orders, customers, { ...options, unique: true })
// [{ item: order, index: 0, match: { item: customer, index: 4, score: 95.3, fields: { name: 100, address: 88.24, zip: 100 } } }, ...]
```

Unlike `dedupe(items, { keys, everyKey: true })`, which needs every field to match on its own, record functions weigh the fields: a typo in the name can be made up for by an identical address.

## tune

*Since 2.11.0.*

```ts
tune(pairs: readonly LabelledPair[], options?: TuneOptions): TuneResult
```

Picks the options and threshold that best separate your examples: pairs of texts labelled as matching (`true`) or not (`false`), as `[a, b, match]` or `{ a, b, match }`. It tries a few configurations (`partial`, `phonetic`, `acronyms`, `exactNumbers`, word order, spaces, the other algorithms), then combinations of the best ones, finds the best threshold for each, and returns the best with its precision, recall, F1, accuracy and the pairs it still gets wrong. 30 to 100 real pairs, with both kinds, are a good start; more is better.

- Options you pass (`ignoreWords`, `languages`, a `preset`...) are kept in every configuration.
- `candidates`: your own configurations to try, instead of the default ones. `[{}]` only picks a threshold.
- `goal`: `'f1'` (default, balances both errors), `'precision'` (few wrong matches) or `'recall'` (few missed matches).

```ts
const { options, f1, falsePositives, falseNegatives } = tune([
  ['Jean Dupont', 'Dupont Jean', true],
  ['IBM', 'International Business Machines', true],
  ['Apollo 11', 'Apollo 13', false],
  ['Marie Curie', 'Pierre Curie', false],
  // ...
])
options // { acronyms: true, exactNumbers: true, threshold: 73.33 }
isMatch(a, b, options)
```

The threshold sits halfway between the lowest matching score and the next one down, to leave a margin. Check `falsePositives` and `falseNegatives`: they often show a label to fix, or an `ignoreWords` to add.

## mergeRankings

*Since 2.11.0.*

```ts
mergeRankings<T>(lists: readonly (readonly unknown[])[], options?: MergeRankingsOptions<T>): MergedItem<T>[]
```

Merges ranked lists, best first, into one with Reciprocal Rank Fusion (RRF): an item scores `weight / (k + rank)` in each list it appears in. For hybrid search: combine `search` results with full-text or embedding (vector) results without making their scores comparable. A list can hold items or results with an `item` property (what `search` returns).

- `key`: what identifies an item across lists (default: the item itself).
- `weights`: importance of each list, default 1 each.
- `k`: default 60; higher gives lower-ranked items more say.
- `limit`: maximum number of results.

```ts
const fuzzy = search(query, products, { keys: ['name'], preset: 'search' })
const semantic = await vectorStore.query(query) // [{ item, score }], best first
mergeRankings([fuzzy, semantic], { key: (p) => p.id, limit: 10 })
// [{ item, score: 0.0325, ranks: [2, 1] }, { item, score: 0.0164, ranks: [1, null] }, ...]
```

## standardize

*Since 2.9.0.*

```ts
standardize(values: readonly string[], options?: GroupOptions): string[]
```

Replaces each value by the most common spelling among its near-duplicates (the first one seen on a tie), in a new array of the same length: a spreadsheet column cleaned in one call, like "cluster and merge" in OpenRefine. The groups are those of [`group`](#dedupe-group), with the same options.

```ts
standardize(['Paris', 'paris', 'Pariss', 'Lyon', 'Paris', 'lyon '])
// ['Paris', 'Paris', 'Paris', 'Lyon', 'Paris', 'Lyon']

standardize(companies, { ignoreWords: ['inc', 'ltd'] }) // "ACME Inc", "Acme" and "acme inc." become one spelling
```

## mapFields

*Since 2.8.0.*

```ts
mapFields(from: readonly string[], to: readonly string[], options?: MapFieldsOptions): FieldMapping
// MapFieldsOptions: { threshold?: number (default 70); synonyms?: Record<string, string[]> }
// FieldMapping: { mapping: Record<string, string>; matches: { from, to, score }[]; unmatched: string[]; missing: string[] }
```

Pairs field names with the fields of a schema, each at most once, best scores first: CSV headers with your columns, a form with your model, the keys an AI or an API returned with the ones you expect. It reads camelCase, snake_case, kebab-case and `#` (number), and knows common synonyms in English, French and Spanish: zip and postal code, dob and date of birth, qty and quantity, tel and phone, prénom and first name...

```ts
mapFields(['First Name', 'E-mail', 'Zip', 'Phone #', 'DOB'], ['firstName', 'email', 'postalCode', 'phoneNumber', 'dateOfBirth']).mapping
// { 'First Name': 'firstName', 'E-mail': 'email', Zip: 'postalCode', 'Phone #': 'phoneNumber', DOB: 'dateOfBirth' }

// Rename the keys of a row (or of an AI's JSON output) to your schema
const { mapping, unmatched, missing } = mapFields(Object.keys(row), ['sku', 'name', 'price'], { synonyms: { sku: ['ref', 'item code'] } })
const clean = Object.fromEntries(Object.entries(row).flatMap(([k, v]) => (k in mapping ? [[mapping[k], v]] : [])))
```

## repair

*Since 2.8.0.*

```ts
repair<T>(value: unknown, schema: JsonSchema, options?: RepairOptions): RepairResult<T>
// RepairOptions: { threshold?: number (enum values, default 70); keyThreshold?: number (property names, default 70); synonyms? }
// RepairResult: { value: T; changes: { path, kind: 'key' | 'value' | 'type' | 'removed', from, to }[]; unresolved: { path, reason }[] }
```

Repairs a value against the JSON Schema it should follow, typically what a model returned: property names matched to the schema's (with [`mapFields`](#mapfields)), enum values corrected, numbers and booleans written as text converted, a single item wrapped in an array, and properties removed where `additionalProperties` is `false`. It reads `type`, `properties`, `required`, `additionalProperties`, `items` and `enum`, at any depth. The input is never changed: you get a repaired copy, what was changed, and what could not be repaired, to ask the model again only when needed.

```ts
const schema = {
  type: 'object',
  properties: { email: { type: 'string' }, priority: { enum: ['low', 'medium', 'high'] }, age: { type: 'integer' } },
  required: ['email', 'title'],
}
const { value, changes, unresolved } = repair({ 'Email Address': 'ada@x.io', Priority: 'hight', age: '36' }, schema)
// value      { email: 'ada@x.io', priority: 'high', age: 36 }
// changes    [{ path: 'Email Address', kind: 'key', from: 'Email Address', to: 'email' }, ...]
// unresolved [{ path: 'title', reason: 'required, missing' }]
```

## diff

```ts
diff(from: string, to: string, options?: { caseSensitive?: boolean; accentSensitive?: boolean }): Change[]
// Change: { text: string; type: 'same' | 'added' | 'removed' }
```

Character by character, what turns `from` into `to`. Case and accents are ignored by default, and `same` pieces are written as in `to`. Ideal to show a player what they misspelled.

```ts
diff('bohemian rapsody', 'Bohemian Rhapsody')
// [{ text: 'Bohemian R', type: 'same' }, { text: 'h', type: 'added' }, { text: 'apsody', type: 'same' }]

diff('beyonsay', 'Beyoncé')
// [{ text: 'Beyon', type: 'same' }, { text: 'say', type: 'removed' }, { text: 'cé', type: 'added' }]
```

## normalize

```ts
normalize(text: string, options?: NormalizeOptions): string
```

```ts
normalize('  Saint-Étienne !! ')                              // 'saint etienne'
normalize('Hey Jude - Remastered 2015', { strip: ['version'] }) // 'hey jude'
```

## createMatcher

```ts
createMatcher(options?: MatchOptions): Matcher
```

A matcher has `similarity`, `isMatch`, `compare`, `check`, `closest`, `search`, `find`, `highlight`, `dedupe`, `group`, `normalize` and `index`, all using its options. List methods accept `keys`, `limit` and `threshold` per call; `check` accepts `threshold` and `closeThreshold`. `matcher.options` holds the resolved options (read-only).

## createIndex

```ts
createIndex<T>(items: readonly T[], options?: ListOptions<T>): Index<T>
```

```ts
interface Index<T> {
  readonly size: number
  readonly items: readonly T[]
  search(query: string, options?: { limit?: number; threshold?: number }): Match<T>[]
  closest(query: string, options?: { threshold?: number }): Match<T> | undefined
  add(...items: T[]): void
  remove(itemOrPredicate: T | ((item: T, index: number) => boolean)): number
  refresh(predicate: (item: T, index: number) => boolean): number
}
```

The index keeps its own list: your array is never modified. When your data changes, update the index instead of rebuilding it; only the changed items are processed.

```ts
const index = createIndex(songs, { keys: ['title', 'artist'], preset: 'search' })

index.add({ id: 99, title: 'Flowers', artist: 'Miley Cyrus' }) // one or several items
index.remove((song) => song.id === 42)                         // returns how many were removed
song.title = 'Bohemian Rhapsody (Live)'
index.refresh((s) => s === song)                               // re-read items changed in place
```

`Match.index` is the position in `index.items`, which follows these changes.

## loadIndex

```ts
loadIndex<T>(items: readonly T[], saved: SavedIndex, options?: ListOptions<T>): Index<T>
```

`JSON.stringify(index)` (or `index.toJSON()`) saves the normalized texts and the options. `loadIndex()` rebuilds the index from it without normalizing again, about 2.5 times faster. Pass the same items in the same order and the same options; otherwise it throws.

```ts
// build step
writeFileSync('cities.index.json', JSON.stringify(createIndex(cities, { preset: 'search' })))
// app
const index = loadIndex(cities, await (await fetch('/cities.index.json')).json(), { preset: 'search' })
```

## fingerprint

```ts
fingerprint(text: string, options?: NormalizeOptions & { preset?: Preset }): string
```

The words of the normalized text, once each, sorted: `fingerprint('Doe, John') === fingerprint('john DOE')`. `group(items, { method: 'fingerprint' })` and `dedupe(items, { method: 'fingerprint' })` group by it: no typo tolerance, but instant on any size of list.

## React

```tsx
import { useFuzzySearch, Highlight } from 'fuzzy-toolkit/react'

function Search({ songs }) {
  const [query, setQuery] = useState('')
  const results = useFuzzySearch(songs, query, { keys: ['title', 'artist'], limit: 20 })
  return (
    <>
      <input value={query} onChange={(e) => setQuery(e.target.value)} />
      <ul>{results.map((r) => <li key={r.index}><Highlight text={r.text} ranges={r.ranges} /></li>)}</ul>
    </>
  )
}
```

`useFuzzySearch(items, query, options)` uses the `search` preset by default, indexes the list once (again only when `items` or the options change) and returns results with `ranges`. An empty query returns every item (`whenEmpty: 'none'` returns nothing). `<Highlight text ranges as?>` wraps matching parts in `<mark>` (or `as`).

## Vue

*Since 2.8.0.*

```vue
<script setup>
import { ref } from 'vue'
import { useFuzzySearch, Highlight } from 'fuzzy-toolkit/vue'

const props = defineProps(['songs'])
const query = ref('')
const results = useFuzzySearch(() => props.songs, query, { keys: ['title', 'artist'], limit: 20 })
</script>

<template>
  <input v-model="query" />
  <ul><li v-for="r in results" :key="r.index"><Highlight :text="r.text" :ranges="r.ranges" /></li></ul>
</template>
```

`useFuzzySearch(items, query, options)` takes refs, getters or plain values and returns a computed ref of results with `ranges`. It works like the React hook: `search` preset by default, the list indexed again only when the items or the options change, `whenEmpty`. `<Highlight :text :ranges as?>` wraps matching parts in `<mark>`. Vue 3.3 or later.

## Svelte

*Since 2.8.0.*

```svelte
<script>
  import { writable } from 'svelte/store'
  import { fuzzySearch, segments } from 'fuzzy-toolkit/svelte'

  export let songs
  const query = writable('')
  const results = fuzzySearch(songs, query, { keys: ['title', 'artist'], limit: 20 })
</script>

<input bind:value={$query} />
<ul>
  {#each $results as r (r.index)}
    <li>{#each segments(r.text, r.ranges) as part}{#if part.match}<mark>{part.text}</mark>{:else}{part.text}{/if}{/each}</li>
  {/each}
</ul>
```

`fuzzySearch(items, query, options)` is a store: `items` and `query` can be stores or plain values, and the list is indexed again only when the items change. It uses the store contract only, so it works in Svelte 3, 4 and 5 (with runes, read it with `$results` or `fromStore`), and with any library that has `subscribe`. `segments(text, ranges)` cuts a text into the parts to show, the matching ones flagged.

## Web Worker

*Since 2.9.0.*

For lists of hundreds of thousands of items, search in a worker: typing stays smooth whatever the list. The worker file is one line, yours, so every bundler handles it (Vite, webpack, Parcel, esbuild with a plugin):

```ts
// search-worker.js
import 'fuzzy-toolkit/worker/serve'
```

```ts
import { createWorkerIndex } from 'fuzzy-toolkit/worker'

const worker = new Worker(new URL('./search-worker.js', import.meta.url), { type: 'module' })
const index = createWorkerIndex(worker, products, { keys: ['name', 'brand'], preset: 'search' })

const results = await index.search(query, { limit: 20, includeMatches: true }) // the original items, as with createIndex
index.setItems(updatedProducts) // same options
index.terminate()
```

The items and options are copied to the worker once, so `keys` must be names or paths, not a function. Results are the same as `createIndex(items, options).search(query, options)` on the page. The page itself loads 0.5 kB: the matching code is only in the worker. Outside browsers, `serve(port)` from `fuzzy-toolkit/worker/serve` answers on any `MessagePort`, such as Node's `worker_threads`.

## Raw algorithms

No normalization, plain strings in:

```ts
levenshtein('kitten', 'sitting') // 3
levenshtein('kitten', 'sitting', { max: 2 }) // 3: above max, stops early and returns max + 1
damerau('teh', 'the')            // 1
jaro('martha', 'marhta')         // 0.944
jaroWinkler('martha', 'marhta')  // 0.961…
hamming('karolin', 'kathrin')    // 3
lcs('ABCBDAB', 'BDCABA')         // 4, longest common subsequence
```

Similarities from 0 to 1, on chunks of `n` letters (pairs by default):

```ts
dice('healed', 'sealed')         // 0.8, spaces ignored (same as string-similarity)
jaccard('night', 'nacht')        // 0.143, shared chunks / all distinct chunks
cosine('aaaa', 'aaa')            // 1, chunk counts compared as vectors
overlap('york', 'new york')      // 1, shared chunks / chunks of the smaller text
tversky('york', 'new york', { alpha: 1, beta: 0 }) // 1, how much of the first is in the second
ratcliffObershelp('WIKIMEDIA', 'WIKIMANIA') // 0.778, Python's difflib ratio
jaccard('night', 'nacht', 3)     // on chunks of 3 letters
```

## string-similarity compatibility

`fuzzy-toolkit/string-similarity` is a drop-in replacement for the unmaintained `string-similarity` package: same functions, same results, same errors.

```ts
import stringSimilarity from 'fuzzy-toolkit/string-similarity'
// or: import { compareTwoStrings, findBestMatch } from 'fuzzy-toolkit/string-similarity'

compareTwoStrings('healed', 'sealed') // 0.8
findBestMatch('healed', ['edward', 'sealed', 'theatre'])
// { ratings: [...], bestMatch: { target: 'sealed', rating: 0.8 }, bestMatchIndex: 1 }
```

## Fuse.js compatibility

*Since 2.8.0: extended search, logical queries, `getFn` and `sortFn`. In 2.7.0 they are ignored with a warning.*

`fuzzy-toolkit/fuse` has the Fuse.js API: change the import, keep the code. The results come from fuzzy-toolkit: on song titles typed with a typo, the same code finds 80 % of them instead of 65 %, 15 times faster ([benchmarks](/guide/benchmarks)).

```ts
import Fuse from 'fuzzy-toolkit/fuse' // was: import Fuse from 'fuse.js'
// CommonJS: const Fuse = require('fuzzy-toolkit/fuse')

const fuse = new Fuse(books, { keys: ['title', 'author.name'], includeScore: true, includeMatches: true })
fuse.search('jon', { limit: 5 })
// [{ item, refIndex, score, matches: [{ indices: [[0, 2]], key: 'title', value: '...' }] }]

// Extended search and logical queries, as in Fuse.js
const extended = new Fuse(books, { keys: ['title', 'author.name'], useExtendedSearch: true })
extended.search("^old 'war | =HTML5")
extended.search({ $and: [{ title: 'old' }, { 'author.name': '!scalzi' }] })
```

What carries over: `keys` (names, paths as `'a.b'` or `['a', 'b']`, weights), `threshold`, `includeScore` (0 is a perfect match, like Fuse), `includeMatches` (ends included, like Fuse), `minMatchCharLength`, `shouldSort`, `isCaseSensitive`, `ignoreDiacritics`, `getFn` (global or on a key), `sortFn`, `useExtendedSearch`, logical queries, `search(query, { limit })`, `add`, `remove`, `removeAt`, `setCollection`, `getIndex`, `Fuse.createIndex` and `Fuse.parseIndex`.

What differs:

- **Scores and ranking** are fuzzy-toolkit's: typos anywhere, word order, acronyms. Scores are not the ones Fuse would give.
- **`threshold`** maps to `100 × (1 − threshold)`. When you leave it out, the default is 70 (like `threshold: 0.3`), stricter than Fuse's 0.6, which lets in a lot of noise.
- **Extended search and logical queries** find the same items as Fuse.js (`=exact`, `'include`, `^prefix`, `suffix$`, `!exclude`, spaces for AND, `|` for OR, `{ $and }`, `{ $or }`, `{ $path, $val }`), with two differences: a query's words may match different keys of an item (Fuse wants them in one), and `!word` excludes an item when any of its keys has the word. Fuzzy words keep fuzzy-toolkit's typo tolerance.
- **No token search** (`useTokenSearch`, `tokenize`, `tokenMatch`): these print a warning. `location`, `distance` and `ignoreLocation` are accepted but have no effect, because fuzzy-toolkit does not score by position.
- **Saved indexes** from Fuse.js cannot be loaded: save one again with `JSON.stringify(fuse.getIndex())`.

For new code, prefer [`createIndex`](#createindex): it has more options (presets, languages, `closest`, `highlight`).
