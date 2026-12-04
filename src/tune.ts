// Picks options and a threshold from examples: pairs labelled as matching or
// not. Tries a few configurations, finds the threshold that separates the
// labels best for each, and returns the best one with its errors.

import { mergeOptions } from './core.js';
import { getEngine, scorePrepared } from './engine.js';
import type { MatchOptions } from './types.js';

/** A labelled example: two texts, and whether they should match. */
export type LabelledPair = readonly [a: string, b: string, match: boolean] | { readonly a: string; readonly b: string; readonly match: boolean };

export interface TuneOptions extends MatchOptions {
  /**
   * Configurations to try, each merged over the options given here. Default: a
   * few that matter (`partial`, `phonetic`, `acronyms`, word order, the other
   * algorithms). Pass `[{}]` to only pick a threshold.
   */
  candidates?: readonly MatchOptions[];
  /**
   * What to maximize: `f1` (balance of both errors), `precision` (few wrong
   * matches; recall breaks ties) or `recall` (few missed matches; precision
   * breaks ties).
   * @default 'f1'
   */
  goal?: 'f1' | 'precision' | 'recall';
}

/** A pair the tuned options get wrong. */
export interface TuneError {
  a: string;
  b: string;
  /** The score with the tuned options; the label said the opposite of what the threshold decides. */
  score: number;
}

export interface TuneResult {
  /** The options to use: what you passed, the best configuration, and the threshold. */
  options: MatchOptions;
  threshold: number;
  /** Of the pairs these options match, the share labelled as matching (0 to 1). */
  precision: number;
  /** Of the pairs labelled as matching, the share these options match (0 to 1). */
  recall: number;
  f1: number;
  /** Share of all pairs decided right (0 to 1). */
  accuracy: number;
  /** Pairs matched but labelled as not matching. */
  falsePositives: TuneError[];
  /** Pairs labelled as matching but not matched. */
  falseNegatives: TuneError[];
  /** Every configuration tried, best first. */
  tried: { options: MatchOptions; threshold: number; precision: number; recall: number; f1: number }[];
}

const DEFAULT_CANDIDATES: readonly MatchOptions[] = [
  {},
  { partial: true },
  { phonetic: true },
  { acronyms: true },
  { partial: true, acronyms: true },
  { ignoreWordOrder: false },
  { ignoreSpaces: false },
  { exactNumbers: true },
  { algorithm: 'tokenSet' },
  { algorithm: 'jaroWinkler' },
  { algorithm: 'damerau' },
];

interface Cut {
  threshold: number;
  tp: number;
  fp: number;
  fn: number;
  tn: number;
}

/** Same text for options that say the same, whatever the order of their keys. */
const same = (options: MatchOptions): string =>
  JSON.stringify(
    Object.keys(options).sort().map((k) => [k, (options as Record<string, unknown>)[k]]),
    (_key, value: unknown) => (value instanceof RegExp ? String(value) : value),
  );

const ratio = (a: number, b: number): number => (b === 0 ? 0 : a / b);
const round = (x: number, digits: number): number => Math.round(x * 10 ** digits) / 10 ** digits;

function metrics(cut: Cut): { precision: number; recall: number; f1: number } {
  const precision = ratio(cut.tp, cut.tp + cut.fp);
  const recall = ratio(cut.tp, cut.tp + cut.fn);
  return { precision, recall, f1: ratio(2 * precision * recall, precision + recall) };
}

function better(x: Cut, y: Cut, goal: TuneOptions['goal']): boolean {
  const a = metrics(x);
  const b = metrics(y);
  const keys: ('precision' | 'recall' | 'f1')[] =
    goal === 'precision' ? ['precision', 'recall'] : goal === 'recall' ? ['recall', 'precision'] : ['f1', 'precision'];
  for (const k of keys) if (Math.abs(a[k] - b[k]) > 1e-12) return a[k] > b[k];
  return false;
}

/** The best threshold for these scores: it accepts every pair scoring at or above it. */
function bestCut(scored: readonly { score: number; match: boolean }[], goal: TuneOptions['goal']): Cut {
  const sorted = [...scored].sort((x, y) => y.score - x.score);
  const positives = scored.filter((s) => s.match).length;
  // Threshold 100: only identical texts match.
  const top = scored.filter((s) => s.score >= 100);
  const topTp = top.filter((s) => s.match).length;
  let best: Cut = { threshold: 100, tp: topTp, fp: top.length - topTp, fn: positives - topTp, tn: scored.length - positives - (top.length - topTp) };
  let tp = 0;
  let fp = 0;
  for (let i = 0; i < sorted.length; i += 1) {
    const s = sorted[i]!;
    if (s.match) tp += 1;
    else fp += 1;
    const next = sorted[i + 1];
    // Only cut between two different scores.
    if (next && next.score === s.score) continue;
    // Halfway to the next score down leaves a margin on both sides.
    const threshold = next ? Math.max(round(next.score + 0.01, 2), Math.floor(((s.score + next.score) / 2) * 100) / 100) : s.score;
    const cut = { threshold: Math.min(threshold, s.score), tp, fp, fn: positives - tp, tn: scored.length - positives - fp };
    if (better(cut, best, goal)) best = cut;
  }
  return best;
}

function toPair(pair: LabelledPair): { a: string; b: string; match: boolean } {
  const p = Array.isArray(pair) ? { a: pair[0], b: pair[1], match: pair[2] } : (pair as { a: string; b: string; match: boolean });
  if (typeof p !== 'object' || p === null || typeof p.match !== 'boolean') {
    throw new TypeError(`[fuzzy-toolkit] Each pair is [a, b, true or false] or { a, b, match }, got ${JSON.stringify(pair)}.`);
  }
  return { a: String(p.a ?? ''), b: String(p.b ?? ''), match: p.match };
}

/**
 * Picks the options and threshold that best separate your examples: pairs
 * that should match and pairs that should not. Tries a few configurations,
 * finds the best threshold for each, and returns the best one with the pairs
 * it still gets wrong. 30 to 100 real pairs, both kinds, are a good start.
 *
 * @example
 * const { options, f1, falseNegatives } = tune([
 *   ['Jean Dupont', 'Dupont Jean', true],
 *   ['Jean Dupont', 'Jean Dupond', true],
 *   ['Jean Dupont', 'Jeanne Dupuis', false],
 * ])
 * similarity(a, b, options) // use them
 */
export function tune(pairs: readonly LabelledPair[], options: TuneOptions = {}): TuneResult {
  if (!Array.isArray(pairs)) throw new TypeError('[fuzzy-toolkit] tune() expects an array of labelled pairs: [a, b, true or false].');
  const examples = pairs.map(toPair);
  const { candidates = DEFAULT_CANDIDATES, goal = 'f1', ...base } = options;
  if (!Array.isArray(candidates) || candidates.length === 0) throw new TypeError('[fuzzy-toolkit] candidates must be a non-empty array of options.');
  if (goal !== 'f1' && goal !== 'precision' && goal !== 'recall') throw new TypeError(`[fuzzy-toolkit] goal must be 'f1', 'precision' or 'recall', got ${JSON.stringify(goal)}.`);
  delete (base as MatchOptions).threshold;

  let order = 0;
  const evaluate = (extra: MatchOptions) => {
    const merged = mergeOptions(base, extra);
    const engine = getEngine(merged);
    const scored = examples.map((p) => ({ ...p, score: scorePrepared(engine.read(p.a), engine.read(p.b), engine) }));
    return { order: order++, extra, merged, scored, cut: bestCut(scored, goal) };
  };
  const tried = candidates.map(evaluate);
  const rank = () => tried.sort((x, y) => (better(x.cut, y.cut, goal) ? -1 : better(y.cut, x.cut, goal) ? 1 : x.order - y.order));
  rank();
  // Then combine: add another candidate to the best while it helps (phonetic + exactNumbers...).
  for (let round = 0; round < 3; round += 1) {
    const current = tried[0]!;
    const seen = new Set(tried.map((t) => same(t.merged)));
    const combined = candidates
      .map((c) => mergeOptions(current.extra, c))
      .filter((extra) => !seen.has(same(mergeOptions(base, extra))) && seen.add(same(mergeOptions(base, extra))))
      .map(evaluate);
    tried.push(...combined);
    rank();
    if (tried[0] === current) break;
  }

  const best = tried[0]!;
  const threshold = best.cut.threshold;
  const { precision, recall, f1 } = metrics(best.cut);
  const error = ({ a, b, score }: { a: string; b: string; score: number }): TuneError => ({ a, b, score });
  return {
    options: { ...best.merged, threshold },
    threshold,
    precision: round(precision, 4),
    recall: round(recall, 4),
    f1: round(f1, 4),
    accuracy: round(ratio(best.cut.tp + best.cut.tn, examples.length), 4),
    falsePositives: best.scored.filter((s) => !s.match && s.score >= threshold).map(error),
    falseNegatives: best.scored.filter((s) => s.match && s.score < threshold).map(error),
    tried: tried.map(({ merged, cut }) => {
      const m = metrics(cut);
      return { options: merged, threshold: cut.threshold, precision: round(m.precision, 4), recall: round(m.recall, 4), f1: round(m.f1, 4) };
    }),
  };
}
