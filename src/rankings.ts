// Merges ranked lists from different searches (fuzzy, full-text, embeddings...)
// into one, with Reciprocal Rank Fusion: an item scores 1 / (k + rank) in each
// list it appears in. Ranks only: the lists' own scores never need to agree.

export interface MergeRankingsOptions<T> {
  /**
   * What identifies an item across lists. Default: the item itself, or
   * `item` of a result object (`{ item, score }`, what `search` returns).
   */
  key?: (item: T) => unknown;
  /**
   * Importance of each list, in the same order. Default 1 each.
   */
  weights?: readonly number[];
  /**
   * Smoothing constant of RRF: higher gives lower-ranked items more say.
   * @default 60
   */
  k?: number;
  /** Maximum number of results. */
  limit?: number;
}

export interface MergedItem<T> {
  item: T;
  /** Sum of `weight / (k + rank)` over the lists, rounded to 6 decimals. Only for ordering. */
  score: number;
  /** Rank in each list (1 = first), `null` where the item is missing. */
  ranks: (number | null)[];
}

const unwrap = (value: unknown): unknown =>
  value !== null && typeof value === 'object' && 'item' in value ? (value as { item: unknown }).item : value;

/**
 * Merges ranked lists into one with Reciprocal Rank Fusion (RRF), for hybrid
 * search: combine fuzzy results with full-text or embedding (vector) results,
 * without making their scores comparable. Items are matched across lists by
 * `key`, or by identity.
 *
 * @example
 * const fuzzy = search(query, products, { keys: ['name'], preset: 'search' })
 * const semantic = await vectorStore.query(query) // [{ item, score }], best first
 * mergeRankings([fuzzy, semantic], { key: (p) => p.id, limit: 10 })
 * // [{ item, score, ranks: [1, 3] }, ...]
 */
export function mergeRankings<T = unknown>(lists: readonly (readonly unknown[])[], options: MergeRankingsOptions<T> = {}): MergedItem<T>[] {
  if (!Array.isArray(lists) || !lists.every((list) => Array.isArray(list))) {
    throw new TypeError('[fuzzy-toolkit] mergeRankings() expects an array of ranked lists (arrays), best first.');
  }
  const { key, weights, k = 60, limit = Infinity } = options;
  if (!(typeof k === 'number' && k >= 0)) throw new TypeError(`[fuzzy-toolkit] k must be a number 0 or more, got ${JSON.stringify(k)}.`);
  if (weights !== undefined && (!Array.isArray(weights) || weights.length !== lists.length || !weights.every((w) => typeof w === 'number' && w >= 0))) {
    throw new TypeError('[fuzzy-toolkit] weights must hold one number 0 or more per list.');
  }
  const byKey = new Map<unknown, MergedItem<T> & { first: number }>();
  let order = 0;
  lists.forEach((list, l) => {
    const weight = weights?.[l] ?? 1;
    const seen = new Set<unknown>();
    list.forEach((entry, i) => {
      const item = unwrap(entry) as T;
      const id = key ? key(item) : item;
      // An item listed twice counts at its best rank.
      if (seen.has(id)) return;
      seen.add(id);
      let merged = byKey.get(id);
      if (!merged) byKey.set(id, (merged = { item, score: 0, ranks: lists.map(() => null), first: order++ }));
      merged.ranks[l] = i + 1;
      merged.score += weight / (k + i + 1);
    });
  });
  return [...byKey.values()]
    .sort((x, y) => y.score - x.score || x.first - y.first)
    .slice(0, limit)
    .map(({ item, score, ranks }) => ({ item, score: Math.round(score * 1e6) / 1e6, ranks }));
}
