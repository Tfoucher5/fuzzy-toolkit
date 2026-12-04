import test from 'node:test';
import assert from 'node:assert/strict';
import fc from 'fast-check';
import { dedupe, group, join, standardize } from '../dist/esm/index.js';

const rows = [
  { name: 'Jean Dupont', zip: '75011' },
  { name: 'Jean Dupond', zip: '75011' },
  { name: 'Jean Dupont', zip: '69001' },
  { name: 'Marie Curie', zip: '75005' },
  { name: 'Jean Dupont' },
];

test('blockBy: group and dedupe only compare items sharing a key', () => {
  const byZip = (r) => r.zip;
  assert.deepEqual(group(rows, { keys: 'name', blockBy: byZip }), [[rows[0], rows[1]], [rows[2]], [rows[3]], [rows[4]]]);
  assert.deepEqual(dedupe(rows, { keys: 'name' }), [rows[0], rows[3]]);
  // Several keys: sharing one is enough.
  const multi = [{ n: 'abc', k: ['1', '2'] }, { n: 'abc', k: ['3', '2'] }, { n: 'abc', k: [] }];
  assert.equal(group(multi, { keys: 'n', blockBy: (r) => r.k }).length, 2);
  // everyKey and fingerprint too.
  assert.equal(group(rows, { keys: ['name'], everyKey: true, blockBy: byZip }).length, 4);
  assert.deepEqual(group(rows, { keys: 'name', method: 'fingerprint', blockBy: byZip }), [[rows[0]], [rows[1]], [rows[2]], [rows[3]], [rows[4]]]);
  assert.deepEqual(standardize(['Paris', 'paris', 'Pariss'], { blockBy: (v) => v[0] }), ['Paris', 'paris', 'Paris']);
  assert.throws(() => group(rows, { keys: 'name', blockBy: 'zip' }), /blockBy/);
});

test('blockBy: join only looks in the same block', () => {
  const left = [{ name: 'Jean Dupont', zip: '69001' }, { name: 'Jean Dupont' }];
  const out = join(left, rows, { left: 'name', right: 'name', blockBy: (r) => r.zip });
  assert.equal(out[0].match.index, 2);
  assert.equal(out[1].match, undefined);
  assert.equal(join(left, rows, { left: 'name', right: 'name' })[0].match.index, 0);
});

test('blockBy with one shared key gives what group gives without it', () => {
  const word = fc.constantFrom('jean', 'jan', 'dupont', 'dupond', 'marie', 'paris', '10', '11');
  const item = fc.array(word, { minLength: 1, maxLength: 3 }).map((w) => w.join(' '));
  const options = fc.record({ threshold: fc.integer({ min: 50, max: 100 }), everyKey: fc.boolean(), exactNumbers: fc.boolean() });
  fc.assert(
    fc.property(fc.array(item, { maxLength: 12 }), options, (items, o) => {
      const objects = items.map((name) => ({ name }));
      assert.deepEqual(group(objects, { keys: ['name'], ...o, blockBy: () => 'same' }), group(objects, { keys: ['name'], ...o }));
      assert.deepEqual(join(objects, objects, { left: 'name', right: 'name', ...o, blockBy: () => 1 }), join(objects, objects, { left: 'name', right: 'name', ...o }));
    }),
    { numRuns: 300 },
  );
});
