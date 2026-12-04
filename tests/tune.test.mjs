import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { isMatch, mergeRankings, search, tune } from '../dist/esm/index.js';

const pairs = [
  ['Jean Dupont', 'Dupont Jean', true],
  ['Jean Dupont', 'Jean Dupond', true],
  ['Jean Dupont', 'Jeanne Dupuis', false],
  ['Microsoft', 'MSFT', false],
  ['IBM', 'International Business Machines', true],
  ['New York', 'NYC', true],
  ['Paris', 'Pari', true],
  ['Paris', 'Lyon', false],
  ['Marie Curie', 'Pierre Curie', false],
  ['Apollo 11', 'Apollo 13', false],
  ['Bohemian Rhapsody', 'bohemian rapsody', true],
];

test('tune: finds options and a threshold that separate the examples', () => {
  const r = tune(pairs);
  assert.equal(r.f1, 1);
  assert.equal(r.accuracy, 1);
  assert.equal(r.options.acronyms, true);
  assert.equal(r.options.exactNumbers, true);
  assert.equal(r.options.threshold, r.threshold);
  for (const [a, b, match] of pairs) assert.equal(isMatch(a, b, r.options), match, `${a} / ${b}`);
  assert.ok(r.tried.length > 5);
  assert.equal(r.tried[0].f1, 1);
});

test('tune: errors listed, candidates, goal, object pairs, base options kept', () => {
  const only = tune(pairs, { candidates: [{}] });
  assert.deepEqual(Object.keys(only.options), ['threshold']);
  assert.ok(only.falsePositives.length + only.falseNegatives.length > 0);
  for (const e of only.falsePositives) assert.ok(e.score >= only.threshold);
  for (const e of only.falseNegatives) assert.ok(e.score < only.threshold);
  const kept = tune(pairs.map(([a, b, match]) => ({ a, b, match })), { candidates: [{}], ignoreWords: ['the'] });
  assert.deepEqual(kept.options.ignoreWords, ['the']);
  const precise = tune(pairs, { candidates: [{}], goal: 'precision' });
  assert.equal(precise.precision, 1);
  assert.equal(tune([]).options.threshold, 100);
  assert.throws(() => tune('x'), /array/);
  assert.throws(() => tune([['a', 'b']]), /true or false/);
  assert.throws(() => tune(pairs, { goal: 'speed' }), /goal/);
  assert.throws(() => tune(pairs, { candidates: [] }), /candidates/);
});

test('tune: the metrics it reports are what the options do', () => {
  const word = fc.constantFrom('jean', 'jan', 'dupont', 'dupond', 'nyc', 'new york', 'paris', '11', '13');
  const pair = fc.tuple(word, word, fc.boolean());
  fc.assert(
    fc.property(fc.array(pair, { maxLength: 12 }), fc.constantFrom('f1', 'precision', 'recall'), (list, goal) => {
      const r = tune(list, { goal, candidates: [{}, { acronyms: true }] });
      let tp = 0;
      let fp = 0;
      let fn = 0;
      for (const [a, b, match] of list) {
        const got = isMatch(a, b, r.options);
        if (got && match) tp += 1;
        if (got && !match) fp += 1;
        if (!got && match) fn += 1;
      }
      assert.equal(r.falsePositives.length, fp);
      assert.equal(r.falseNegatives.length, fn);
      assert.equal(r.precision, tp + fp === 0 ? 0 : Math.round((tp / (tp + fp)) * 1e4) / 1e4);
      assert.ok(r.threshold >= 0 && r.threshold <= 100);
    }),
    { numRuns: 300 },
  );
});

test('mergeRankings: Reciprocal Rank Fusion of ranked lists', () => {
  const products = [{ id: 1, name: 'iPhone 15' }, { id: 2, name: 'iPhone 14' }, { id: 3, name: 'Galaxy S24' }];
  const fuzzy = search('iphone', products, { keys: ['name'], preset: 'search' });
  const semantic = [{ item: products[2], score: 0.9 }, { item: products[1], score: 0.8 }];
  const merged = mergeRankings([fuzzy, semantic], { key: (p) => p.id });
  assert.deepEqual(merged.map((m) => m.item.id), [2, 1, 3]);
  assert.deepEqual(merged[0].ranks, [2, 2]);
  assert.equal(merged[0].score, Math.round((2 / 62) * 1e6) / 1e6);
  assert.deepEqual(merged[1].ranks, [1, null]);
  // Plain values, weights, k, limit, duplicates in a list.
  assert.deepEqual(mergeRankings([['a', 'b'], ['b', 'a']]).map((m) => m.item), ['a', 'b']);
  assert.deepEqual(mergeRankings([['a', 'b'], ['b', 'a']], { weights: [1, 2] }).map((m) => m.item), ['b', 'a']);
  assert.deepEqual(mergeRankings([['a', 'a', 'b']], { k: 0 })[0], { item: 'a', score: 1, ranks: [1] });
  assert.equal(mergeRankings([['a', 'b', 'c']], { limit: 2 }).length, 2);
  assert.deepEqual(mergeRankings([]), []);
  assert.throws(() => mergeRankings(['a']), /ranked lists/);
  assert.throws(() => mergeRankings([['a']], { weights: [1, 2] }), /weights/);
  assert.throws(() => mergeRankings([['a']], { k: -1 }), /k must/);
});
