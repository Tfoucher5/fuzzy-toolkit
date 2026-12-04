// Record linkage: compare objects field by field, each field with its own
// options and weight, and combine the field scores into one score.
//
// Standalone on purpose: nothing here changes what the other functions return,
// and bundles that don't use records don't carry it.

import { mergeOptions } from './core.js';
import { getEngine, maxPossibleScore, scorePrepared, type Engine, type Prepared } from './engine.js';
import { reader } from './matcher.js';
import type { Comparison, MatchOptions } from './types.js';

/** How one field of the records is compared. */
export interface RecordField<T = unknown> extends Omit<MatchOptions, 'threshold'> {
  /**
   * Importance of this field in the record score. Default 1. A field with
   * weight 0 counts for nothing in the score but can still veto with `minScore`.
   */
  weight?: number;
  /**
   * The records don't match when this field, filled on both sides, scores
   * below it (0 to 100), whatever the record score. For a postal code or a
   * date of birth that must agree: `{ minScore: 100 }`.
   */
  minScore?: number;
  /** Reads the field. Default: the property of that name (a dotted path reads nested ones). */
  get?: (record: T) => unknown;
}

/**
 * The fields to compare: names (`['name', 'city']`), or each name with its
 * weight (`{ name: 3, city: 1 }`) or its own options
 * (`{ name: { weight: 3, preset: 'search' }, zip: { minScore: 100, weight: 0 } }`).
 */
export type RecordFields<T = unknown> = readonly string[] | Readonly<Record<string, number | RecordField<T>>>;

/** Options of the record functions. Match options given here apply to every field; a field's own options win. */
export interface RecordOptions<T = unknown> extends MatchOptions {
  fields: RecordFields<T>;
  /** Minimum record score (0 to 100) for two records to match. Default 80. */
  threshold?: number;
  /**
   * Only compares records that share a key, to handle large lists: `(r) => r.zip`,
   * or several keys `(r) => [r.zip, r.phone]`. A record without a key
   * (`undefined`, `null` or `''`) is compared with nothing. Without
   * `blockBy`, every pair is compared.
   */
  blockBy?: (record: T) => unknown;
}

/** One field of {@link compareRecords}. */
export interface FieldComparison {
  /** 0 to 100, or `null` when the field is empty on one side (it then doesn't count). */
  score: number | null;
  weight: number;
  /** The texts compared, normalized (the best pair when a field holds several values). */
  a: string | undefined;
  b: string | undefined;
  /** What each strategy scored, as in {@link compare}. */
  scores: Comparison['scores'];
}

/** Detailed result of {@link compareRecords}. */
export interface RecordComparison {
  /** Weighted average of the field scores, 0 to 100, over the fields filled on both sides. */
  score: number;
  match: boolean;
  threshold: number;
  fields: Record<string, FieldComparison>;
  /** Fields that scored below their `minScore`: any of them stops the match. */
  failed: string[];
  /** Fields empty on one side or both, left out of the score. */
  missing: string[];
}

/** A record found by {@link joinRecords}. */
export interface RecordMatch<T> {
  item: T;
  index: number;
  score: number;
  /** Score of each field, `null` when it was empty on one side. */
  fields: Record<string, number | null>;
}

/** A row of {@link joinRecords}. */
export interface RecordJoinRow<L, R> {
  item: L;
  index: number;
  match: RecordMatch<R> | undefined;
}

interface Field {
  name: string;
  weight: number;
  minScore: number;
  get: (record: unknown) => unknown;
  engine: Engine;
}

interface Compiled {
  fields: Field[];
  threshold: number;
  blockBy: ((record: unknown) => unknown) | undefined;
}

/** A record read once: the prepared texts of each field (empty when the field is). */
type Read = Prepared[][];

const OWN = new Set(['fields', 'threshold', 'blockBy', 'unique']);
const FIELD_OWN = new Set(['weight', 'minScore', 'get']);
const compiledCache = new WeakMap<object, Compiled>();

function bad(message: string): never {
  throw new TypeError(`[fuzzy-toolkit] ${message}`);
}

function without(object: object, keys: Set<string>): MatchOptions {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(object)) if (!keys.has(key)) out[key] = value;
  return out as MatchOptions;
}

function compile(options: RecordOptions<never>): Compiled {
  if (typeof options !== 'object' || options === null) bad('Expected options with fields, for example { fields: ["name", "city"] }.');
  const cached = compiledCache.get(options);
  if (cached) return cached;
  const spec = options.fields as RecordFields | undefined;
  if (typeof spec !== 'object' || spec === null) bad('Expected `fields`: names, or { name: weight }, or { name: { weight, ...options } }.');
  const base = without(options, OWN);
  const entries: [string, number | RecordField][] = Array.isArray(spec)
    ? (spec as readonly string[]).map((name) => [name, {}])
    : Object.entries(spec as Record<string, number | RecordField>);
  if (entries.length === 0) bad('`fields` is empty: name at least one field to compare.');
  const fields = entries.map(([name, value]): Field => {
    if (typeof name !== 'string' || name === '') bad(`Field names must be non-empty strings, got ${JSON.stringify(name)}.`);
    const field: RecordField = typeof value === 'number' ? { weight: value } : (value ?? {});
    if (typeof field !== 'object') bad(`Field "${name}": expected a weight or options, got ${JSON.stringify(value)}.`);
    const weight = field.weight ?? 1;
    if (typeof weight !== 'number' || !(weight >= 0) || !Number.isFinite(weight)) bad(`Field "${name}": weight must be a number 0 or more, got ${JSON.stringify(weight)}.`);
    const minScore = field.minScore ?? 0;
    if (typeof minScore !== 'number' || !(minScore >= 0 && minScore <= 100)) bad(`Field "${name}": minScore must be 0 to 100, got ${JSON.stringify(minScore)}.`);
    if (field.get !== undefined && typeof field.get !== 'function') bad(`Field "${name}": get must be a function.`);
    const own = without(field, FIELD_OWN);
    return {
      name,
      weight,
      minScore,
      get: (field.get as ((record: unknown) => unknown) | undefined) ?? reader(name),
      engine: getEngine(Object.keys(own).length > 0 ? mergeOptions(base, own) : base),
    };
  });
  // Heaviest first: a pair that can't reach the threshold is ruled out sooner.
  fields.sort((x, y) => y.weight - x.weight);
  const threshold = options.threshold ?? 80;
  if (typeof threshold !== 'number' || Number.isNaN(threshold)) bad(`threshold must be a number 0 to 100, got ${JSON.stringify(threshold)}.`);
  const blockBy = options.blockBy as ((record: unknown) => unknown) | undefined;
  if (blockBy !== undefined && typeof blockBy !== 'function') bad('blockBy must be a function: (record) => key.');
  const compiled = { fields, threshold, blockBy };
  compiledCache.set(options, compiled);
  return compiled;
}

function valuesOf(value: unknown, out: string[]): void {
  if (value == null) return;
  if (Array.isArray(value)) for (const v of value) valuesOf(v, out);
  else out.push(String(value));
}

function readRecord(record: unknown, fields: readonly Field[]): Read {
  return fields.map((field) => {
    const texts: string[] = [];
    valuesOf(record == null ? undefined : field.get(record), texts);
    const out: Prepared[] = [];
    for (const text of texts) {
      const p = field.engine.read(text);
      if (p.text !== '' || p.alt) out.push(p);
    }
    return out;
  });
}

const round = (score: number): number => Math.round(score * 100) / 100;

/** Best score between the values of a field on each side. */
function fieldScore(a: readonly Prepared[], b: readonly Prepared[], engine: Engine, floor = 0): number {
  let best = 0;
  for (const x of a) {
    for (const y of b) {
      if (floor > 0 && maxPossibleScore(x, y, engine.options) + 0.01 < Math.max(floor, best)) continue;
      best = Math.max(best, scorePrepared(x, y, engine));
      if (best === 100) return best;
    }
  }
  return best;
}

/**
 * The record score of two read records, or -1 when they can't match (a
 * `minScore` failed, nothing to compare, or the score can't reach `floor`).
 */
function scoreRecords(a: Read, b: Read, fields: readonly Field[], floor: number, scores?: (number | null)[]): number {
  let total = 0;
  for (let i = 0; i < fields.length; i += 1) if (a[i]!.length > 0 && b[i]!.length > 0) total += fields[i]!.weight;
  let compared = false;
  let sum = 0;
  let left = total;
  for (let i = 0; i < fields.length; i += 1) {
    const field = fields[i]!;
    if (a[i]!.length === 0 || b[i]!.length === 0) {
      scores?.push(null);
      continue;
    }
    compared = true;
    left -= field.weight;
    // The field must reach what keeps the record score within reach of `floor`.
    const need = field.weight > 0 && total > 0 ? ((floor - 0.005) * total - sum - left * 100) / field.weight : 0;
    const score = fieldScore(a[i]!, b[i]!, field.engine, Math.max(field.minScore, need));
    if (score < field.minScore) return -1;
    sum += score * field.weight;
    scores?.push(score);
    if (total > 0 && (sum + left * 100) / total < floor - 0.005) return -1;
  }
  if (!compared) return -1;
  return total > 0 ? round(sum / total) : 0;
}

function blockKeys(record: unknown, blockBy: (record: unknown) => unknown): string[] {
  const keys: string[] = [];
  valuesOf(blockBy(record), keys);
  return keys.filter((k) => k !== '');
}

function fieldScores(fields: readonly Field[], scores: readonly (number | null)[]): Record<string, number | null> {
  const out: Record<string, number | null> = {};
  fields.forEach((f, i) => (out[f.name] = scores[i] ?? null));
  return out;
}

/**
 * Compares two records field by field and combines the field scores, weighted,
 * into one score. Shows each field's score, to understand and tune a match.
 *
 * @example
 * compareRecords(
 *   { name: 'Jean Dupont', city: 'Paris', zip: '75011' },
 *   { name: 'Dupont Jean', city: 'paris', zip: '75011' },
 *   { fields: { name: 3, city: 1, zip: { minScore: 100, weight: 0 } } },
 * )
 * // { score: 100, match: true, threshold: 80, fields: { name: { score: 100, ... }, ... }, failed: [], missing: [] }
 */
export function compareRecords<A, B = A>(a: A, b: B, options: RecordOptions<A | B>): RecordComparison {
  const { fields, threshold } = compile(options as RecordOptions<never>);
  const ra = readRecord(a, fields);
  const rb = readRecord(b, fields);
  const result: RecordComparison = { score: 0, match: false, threshold, fields: {}, failed: [], missing: [] };
  let sum = 0;
  let total = 0;
  for (let i = 0; i < fields.length; i += 1) {
    const field = fields[i]!;
    const left = ra[i]!;
    const right = rb[i]!;
    const detail: FieldComparison = { score: null, weight: field.weight, a: left[0]?.text, b: right[0]?.text, scores: {} };
    result.fields[field.name] = detail;
    if (left.length === 0 || right.length === 0) {
      result.missing.push(field.name);
      continue;
    }
    let best = -1;
    for (const x of left) {
      for (const y of right) {
        const scores: Comparison['scores'] = {};
        const score = scorePrepared(x, y, field.engine, scores);
        if (score > best) Object.assign(detail, { score: (best = score), a: x.text, b: y.text, scores });
      }
    }
    if (best < field.minScore) result.failed.push(field.name);
    sum += best * field.weight;
    total += field.weight;
  }
  // Report fields in the order they were given.
  result.fields = Object.fromEntries(
    (Array.isArray(options.fields) ? (options.fields as string[]) : Object.keys(options.fields)).map((n) => [n, result.fields[n]!]),
  );
  const compared = result.missing.length < fields.length;
  result.score = total > 0 ? round(sum / total) : 0;
  result.match = compared && result.failed.length === 0 && result.score >= threshold;
  return result;
}

/**
 * Groups records that are the same entity, in their original order: each
 * record joins the group whose first record it matches best.
 *
 * @example
 * groupRecords(customers, {
 *   fields: { name: 3, address: 2, zip: { minScore: 100, weight: 0 } },
 *   blockBy: (c) => c.zip,
 * })
 */
export function groupRecords<T>(items: readonly T[], options: RecordOptions<T>): T[][] {
  if (!Array.isArray(items)) bad('Expected an array of records.');
  const { fields, threshold, blockBy } = compile(options as RecordOptions<never>);
  const groups: { leader: Read; members: T[] }[] = [];
  const blocks = new Map<string, number[]>();
  for (const item of items as T[]) {
    const read = readRecord(item, fields);
    const keys = blockBy ? blockKeys(item, blockBy) : null;
    let candidates: Iterable<number>;
    if (keys) {
      const ids = new Set<number>();
      for (const key of keys) for (const id of blocks.get(key) ?? []) ids.add(id);
      candidates = [...ids].sort((x, y) => x - y);
    } else candidates = groups.keys();
    let home = -1;
    let best = threshold;
    for (const g of candidates) {
      const score = scoreRecords(read, groups[g]!.leader, fields, best);
      if (score >= best && (home === -1 || score > best)) [home, best] = [g, score];
      if (best === 100) break;
    }
    if (home !== -1) groups[home]!.members.push(item);
    else {
      for (const key of keys ?? []) {
        const list = blocks.get(key);
        if (list) list.push(groups.length);
        else blocks.set(key, [groups.length]);
      }
      groups.push({ leader: read, members: [item] });
    }
  }
  return groups.map((g) => g.members);
}

/**
 * Removes records that are the same entity, keeping the first of each.
 *
 * @example
 * dedupeRecords(contacts, { fields: { name: 2, email: 2, phone: 1 } })
 */
export function dedupeRecords<T>(items: readonly T[], options: RecordOptions<T>): T[] {
  return groupRecords(items, options).map((g) => g[0]!);
}

/**
 * For each left record, the right record that is the same entity, or
 * `undefined`. With `unique: true`, a right record is given to one left record
 * at most, the best pairs first.
 *
 * @example
 * joinRecords(orders, customers, {
 *   fields: { name: { weight: 3, ignoreWords: ['sarl', 'sas'] }, city: 1 },
 *   blockBy: (r) => r.zip,
 * })
 */
export function joinRecords<L, R>(
  left: readonly L[],
  right: readonly R[],
  options: RecordOptions<L | R> & { unique?: boolean },
): RecordJoinRow<L, R>[] {
  if (!Array.isArray(left) || !Array.isArray(right)) bad('Expected two arrays of records.');
  const { fields, threshold, blockBy } = compile(options as RecordOptions<never>);
  const reads = (right as R[]).map((r) => readRecord(r, fields));
  const blocks = new Map<string, number[]>();
  if (blockBy) {
    (right as R[]).forEach((r, i) => {
      for (const key of new Set(blockKeys(r, blockBy))) {
        const list = blocks.get(key);
        if (list) list.push(i);
        else blocks.set(key, [i]);
      }
    });
  }
  const candidates = (item: L, limit: number): RecordMatch<R>[] => {
    const read = readRecord(item, fields);
    let pool: Iterable<number>;
    if (blockBy) {
      const ids = new Set<number>();
      for (const key of blockKeys(item, blockBy)) for (const id of blocks.get(key) ?? []) ids.add(id);
      pool = [...ids].sort((x, y) => x - y);
    } else pool = reads.keys();
    const found: { index: number; score: number }[] = [];
    for (const i of pool) {
      const floor = found.length >= limit ? found[limit - 1]!.score : threshold;
      const score = scoreRecords(read, reads[i]!, fields, floor);
      if (score < floor || (found.length >= limit && score === floor)) continue;
      found.push({ index: i, score });
      found.sort((x, y) => y.score - x.score || x.index - y.index);
      if (found.length > limit) found.pop();
    }
    return found.map(({ index, score }) => {
      const scores: (number | null)[] = [];
      scoreRecords(read, reads[index]!, fields, 0, scores);
      return { item: right[index]!, index, score, fields: fieldScores(fields, scores) };
    });
  };
  if (!options.unique) {
    return (left as L[]).map((item, index) => ({ item, index, match: candidates(item, 1)[0] }));
  }
  const rows: RecordJoinRow<L, R>[] = (left as L[]).map((item, index) => ({ item, index, match: undefined }));
  const pairs = (left as L[]).flatMap((item, index) => candidates(item, 5).map((match) => ({ index, match })));
  pairs.sort((x, y) => y.match.score - x.match.score || x.index - y.index || x.match.index - y.match.index);
  const taken = new Set<number>();
  for (const { index, match } of pairs) {
    if (rows[index]!.match || taken.has(match.index)) continue;
    rows[index]!.match = match;
    taken.add(match.index);
  }
  return rows;
}
