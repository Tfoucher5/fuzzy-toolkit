import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { compareRecords, dedupeRecords, groupRecords, joinRecords, similarity } from '../dist/esm/index.js';

const people = [
  { name: 'Jean Dupont', city: 'Paris', zip: '75011' },
  { name: 'Marie Curie', city: 'Paris', zip: '75005' },
  { name: 'Dupont Jean', city: 'PARIS', zip: '75011' },
  { name: 'Jean Dupond', city: 'Paris', zip: '75012' },
  { name: 'Marie Curi', city: 'paris', zip: '75005' },
];
const options = { fields: { name: 3, city: 1, zip: { minScore: 100, weight: 0 } } };

test('compareRecords: weighted average of the fields, with each score', () => {
  const r = compareRecords({ name: 'Jean Dupont', city: 'Lyon' }, { name: 'Jean Dupond', city: 'Lyon' }, { fields: { name: 3, city: 1 } });
  const name = similarity('Jean Dupont', 'Jean Dupond');
  assert.equal(r.score, Math.round(((name * 3 + 100) / 4) * 100) / 100);
  assert.equal(r.fields.name.score, name);
  assert.equal(r.fields.name.weight, 3);
  assert.equal(r.fields.name.a, 'jean dupont');
  assert.ok(r.fields.name.scores.characters > 0);
  assert.deepEqual(Object.keys(r.fields), ['name', 'city']);
  assert.equal(r.match, true);
  assert.equal(r.threshold, 80);
});

test('compareRecords: minScore vetoes, empty fields are left out', () => {
  const veto = compareRecords(people[0], { ...people[2], zip: '75012' }, options);
  assert.equal(veto.score, 100);
  assert.equal(veto.match, false);
  assert.deepEqual(veto.failed, ['zip']);
  const partial = compareRecords({ name: 'Jean Dupont' }, { name: 'Jean Dupont', city: 'Lyon', zip: null }, options);
  assert.equal(partial.score, 100);
  assert.equal(partial.match, true);
  assert.deepEqual(partial.missing, ['city', 'zip']);
  assert.equal(partial.fields.city.score, null);
  const nothing = compareRecords({}, { name: 'x' }, options);
  assert.equal(nothing.match, false);
  assert.equal(nothing.score, 0);
});

test('compareRecords: field options, names list, get, nested paths and several values', () => {
  const companies = { fields: { name: { ignoreWords: ['sarl', 'sas', 'inc'] } } };
  assert.equal(compareRecords({ name: 'SARL Dupont' }, { name: 'Dupont SAS' }, companies).score, 100);
  // Options given at the top apply to every field.
  assert.equal(compareRecords({ a: 'ab' }, { a: 'abc' }, { fields: ['a'], algorithm: 'levenshtein' }).score, similarity('ab', 'abc', { algorithm: 'levenshtein' }));
  const get = compareRecords({ first: 'Jean', last: 'Dupont' }, { full: 'Jean Dupont' }, {
    fields: { name: { get: (r) => r.full ?? `${r.first} ${r.last}` } },
  });
  assert.equal(get.score, 100);
  assert.equal(compareRecords({ a: { b: 'x' } }, { a: { b: 'x' } }, { fields: ['a.b'] }).score, 100);
  const many = compareRecords({ phone: ['0601', '0102030405'] }, { phone: '01 02 03 04 05' }, { fields: { phone: { ignoreSpaces: true } } });
  assert.equal(many.score, 100);
  assert.equal(compareRecords({ n: 42 }, { n: '42' }, { fields: ['n'] }).score, 100);
});

test('compareRecords: clear errors', () => {
  assert.throws(() => compareRecords({}, {}, {}), /fields/);
  assert.throws(() => compareRecords({}, {}, { fields: [] }), /empty/);
  assert.throws(() => compareRecords({}, {}, { fields: { a: -1 } }), /weight/);
  assert.throws(() => compareRecords({}, {}, { fields: { a: { minScore: 120 } } }), /minScore/);
  assert.throws(() => compareRecords({}, {}, { fields: { a: { get: 'x' } } }), /get/);
  assert.throws(() => groupRecords('x', options), /array/);
  assert.throws(() => groupRecords([], { ...options, blockBy: 'zip' }), /blockBy/);
});

test('groupRecords / dedupeRecords: same entities together, in order', () => {
  assert.deepEqual(groupRecords(people, options), [[people[0], people[2]], [people[1], people[4]], [people[3]]]);
  assert.deepEqual(dedupeRecords(people, options), [people[0], people[1], people[3]]);
  // blockBy gives the same groups when the key agrees within groups.
  assert.deepEqual(groupRecords(people, { ...options, blockBy: (p) => p.zip }), groupRecords(people, options));
  // A record without a block key is compared with nothing.
  const noKey = [{ name: 'a' }, { name: 'a' }];
  assert.equal(groupRecords(noKey, { fields: ['name'], blockBy: (p) => p.zip }).length, 2);
  assert.equal(groupRecords(noKey, { fields: ['name'] }).length, 1);
  // Several keys: sharing one is enough.
  const keys = groupRecords([{ name: 'a', k: ['1', '2'] }, { name: 'a', k: ['3', '2'] }], { fields: ['name'], blockBy: (p) => p.k });
  assert.equal(keys.length, 1);
  // A record joins the group it matches best, not the first one.
  const best = groupRecords(['abcdefghij', 'abcdefgxyz', 'abcdefgxyw'].map((name) => ({ name })), { fields: ['name'], threshold: 70 });
  assert.deepEqual(best.map((g) => g.length), [3]);
  const pick = groupRecords([{ n: 'abcdefghij' }, { n: 'zzzzzzzzzz' }, { n: 'abcdefghiz' }, { n: 'zzzzzzzzzy' }], { fields: ['n'] });
  assert.deepEqual(pick.map((g) => g.map((r) => r.n)), [['abcdefghij', 'abcdefghiz'], ['zzzzzzzzzz', 'zzzzzzzzzy']]);
});

test('joinRecords: best record per row, unique, blockBy, field scores', () => {
  const rows = joinRecords([{ name: 'Jean Dupond', city: 'paris', zip: '75011' }, { name: 'Nobody' }], people, options);
  assert.equal(rows[0].match.index, 0);
  assert.equal(rows[0].match.item, people[0]);
  assert.deepEqual(rows[0].match.fields, { name: similarity('Jean Dupond', 'Jean Dupont'), city: 100, zip: 100 });
  assert.equal(rows[1].match, undefined);
  const twice = [{ name: 'Jean Dupont', zip: '75011' }, { name: 'Jean Dupont', zip: '75011' }];
  const unique = joinRecords(twice, people, { ...options, unique: true });
  assert.deepEqual(unique.map((r) => r.match?.index), [0, 2]);
  assert.deepEqual(joinRecords(twice, people, options).map((r) => r.match?.index), [0, 0]);
  const blocked = joinRecords([{ name: 'Jean Dupont', zip: '75012' }], people, { fields: ['name'], blockBy: (r) => r.zip });
  assert.equal(blocked[0].match.index, 3);
});

test('joinRecords finds what comparing every pair finds (pruning is exact)', () => {
  const word = fc.constantFrom('jean', 'jan', 'dupont', 'dupond', 'marie', 'paris', 'lyon', '', '75011', '75012');
  const record = fc.record({ name: fc.array(word, { maxLength: 3 }).map((w) => w.join(' ')), city: word, zip: word });
  const opts = fc.record({
    threshold: fc.integer({ min: 0, max: 100 }),
    name: fc.integer({ min: 0, max: 4 }),
    city: fc.integer({ min: 0, max: 4 }),
    min: fc.integer({ min: 0, max: 100 }),
  });
  fc.assert(
    fc.property(record, fc.array(record, { maxLength: 8 }), opts, (one, list, o) => {
      const options = { threshold: o.threshold, fields: { name: o.name, city: o.city, zip: { weight: 1, minScore: o.min } } };
      const best = list
        .map((r, index) => ({ index, ...compareRecords(one, r, options) }))
        .filter((r) => r.match)
        .sort((x, y) => y.score - x.score || x.index - y.index)[0];
      const [row] = joinRecords([one], list, options);
      assert.equal(row.match?.index, best?.index);
      assert.equal(row.match?.score, best?.score);
    }),
    { numRuns: 300 },
  );
});
