export {
  check,
  checkAll,
  closest,
  compare,
  createIndex,
  createMatcher,
  dedupe,
  find,
  findAll,
  fingerprint,
  group,
  highlight,
  isMatch,
  join,
  loadIndex,
  search,
  similarity,
  standardize,
} from './matcher.js';
export type { FoundItem, Index, SavedIndex, ItemsArgs, JoinArgs, Matcher, MatcherCheckOptions, MatcherListOptions } from './matcher.js';
export { normalize } from './normalize.js';
export { API_VERSION } from './core.js';
export { defineLanguage, definePreset } from './define.js';
export { diff } from './diff.js';
export { mapFields } from './fields.js';
export { segments } from './segments.js';
export { tune } from './tune.js';
export type { LabelledPair, TuneError, TuneOptions, TuneResult } from './tune.js';
export { mergeRankings } from './rankings.js';
export type { MergedItem, MergeRankingsOptions } from './rankings.js';
export { compareRecords, dedupeRecords, groupRecords, joinRecords } from './records.js';
export type { FieldComparison, RecordComparison, RecordField, RecordFields, RecordJoinRow, RecordMatch, RecordOptions } from './records.js';
export type { FieldMapping, FieldMatch, MapFieldsOptions } from './fields.js';
export { repair } from './repair.js';
export type { JsonSchema, Repair, RepairOptions, RepairResult } from './repair.js';
export type { Change, DiffOptions } from './diff.js';
export type { Found, Segment } from './text.js';
export { damerau, jaro, jaroWinkler, levenshtein } from './distance.js';
export type { DistanceOptions } from './distance.js';
export { cosine, dice, hamming, jaccard, lcs, overlap, ratcliffObershelp, tversky } from './metrics.js';
export type { TverskyOptions } from './metrics.js';
export type { ResolvedOptions } from './engine.js';
export type {
  Algorithm,
  BuiltinLanguage,
  CheckOptions,
  CheckResult,
  Comparison,
  GroupOptions,
  JoinOptions,
  JoinRow,
  KeysOption,
  ListOptions,
  Match,
  Language,
  LanguageDefinition,
  MatchOptions,
  NumberWords,
  PhoneticRule,
  PresetDefinition,
  PresetPack,
  MultiCheckResult,
  NormalizeOptions,
  Preset,
  StripRule,
  TextKey,
  Verdict,
  WeightedKey,
} from './types.js';
