import type { SearchIndex } from './search-index.ts';
import {
  calculateBoundedEditDistance,
  calculateDiceCoefficient,
  createBigrams,
} from './search-tokenizer.ts';

const FUZZY_DICE_THRESHOLD = 0.5;
const MAXIMUM_EXPANSIONS = 4;

export interface ExpandedSearchToken {
  readonly penalty: number;
  readonly token: string;
}

function findPrefixMatches(queryToken: string, index: SearchIndex): string[] {
  return [...index.invertedIndex.keys()]
    .filter((token) => token !== queryToken && token.startsWith(queryToken))
    .sort((first, second) => first.length - second.length)
    .slice(0, MAXIMUM_EXPANSIONS);
}

function findSubstringMatches(queryToken: string, index: SearchIndex): string[] {
  if (queryToken.length < 3) {
    return [];
  }

  return [...index.invertedIndex.keys()]
    .filter((token) => token !== queryToken && token.includes(queryToken))
    .slice(0, MAXIMUM_EXPANSIONS);
}

function findFuzzyMatches(queryToken: string, index: SearchIndex): ExpandedSearchToken[] {
  const queryBigrams = createBigrams(queryToken);

  return [...index.corpusTokenBigrams.entries()]
    .filter(([token]) => Math.abs(token.length - queryToken.length) <= 3)
    .map(([token, tokenBigrams]) => ({
      editDistance: calculateBoundedEditDistance(queryToken, token),
      similarity: calculateDiceCoefficient(queryBigrams, tokenBigrams),
      token,
    }))
    .filter(({ editDistance, similarity }) => (
      editDistance <= 2 && similarity >= FUZZY_DICE_THRESHOLD
    ))
    .sort((first, second) => (
      first.editDistance - second.editDistance || second.similarity - first.similarity
    ))
    .slice(0, MAXIMUM_EXPANSIONS)
    .map(({ editDistance, token }) => ({
      penalty: editDistance === 1 ? 0.8 : 0.5,
      token,
    }));
}

/** Expands a query token through exact, prefix, typo, then substring matching. */
export function expandSearchToken(
  queryToken: string,
  index: SearchIndex,
): ExpandedSearchToken[] {
  if (index.invertedIndex.has(queryToken)) {
    return [
      { penalty: 1, token: queryToken },
      ...findPrefixMatches(queryToken, index).map((token) => ({ penalty: 0.6, token })),
    ];
  }

  const prefixMatches = findPrefixMatches(queryToken, index);
  if (prefixMatches.length > 0) {
    return prefixMatches.map((token) => ({ penalty: 0.85, token }));
  }

  const fuzzyMatches = findFuzzyMatches(queryToken, index);
  if (fuzzyMatches.length > 0) {
    return fuzzyMatches;
  }

  const substringMatches = findSubstringMatches(queryToken, index);
  if (substringMatches.length > 0) {
    return substringMatches.map((token) => ({ penalty: 0.4, token }));
  }

  return [{ penalty: 1, token: queryToken }];
}
