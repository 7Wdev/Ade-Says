export const SEARCH_FIELD_WEIGHTS = {
  title: 50,
  tags: 14,
  excerpt: 6,
  author: 4,
  content: 1,
} as const;

export type SearchFieldName = keyof typeof SEARCH_FIELD_WEIGHTS;

export const SEARCH_SCORING = {
  averageLengthNormalization: 0.75,
  exactPhraseBonus: 10,
  pinnedBoost: 1.5,
  recencyHalfLifeDays: 365,
  termFrequencySaturation: 1.4,
  titleAllTokensBonus: 25,
  titleContainsBonus: 35,
  titleExactMatchBonus: 100,
  titleStartsWithBonus: 60,
} as const;
