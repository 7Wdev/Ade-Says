import {
  SEARCH_FIELD_WEIGHTS,
  SEARCH_SCORING,
  type SearchFieldName,
} from './search-config.ts';
import type { IndexedSearchDocument, SearchIndex } from './search-index.ts';

function calculateInverseDocumentFrequency(documentFrequency: number, documentCount: number) {
  return Math.max(
    0,
    Math.log((documentCount - documentFrequency + 0.5) / (documentFrequency + 0.5) + 1),
  );
}

function calculateFieldScore(
  termFrequency: number,
  fieldLength: number,
  averageFieldLength: number,
  inverseDocumentFrequency: number,
) {
  if (termFrequency === 0) {
    return 0;
  }

  const {
    averageLengthNormalization,
    termFrequencySaturation,
  } = SEARCH_SCORING;
  const lengthNormalization = (
    1 - averageLengthNormalization
    + averageLengthNormalization * (fieldLength / Math.max(averageFieldLength, 1))
  );

  return inverseDocumentFrequency * (
    (termFrequency * (termFrequencySaturation + 1))
    / (termFrequency + termFrequencySaturation * lengthNormalization)
  );
}

function normalizeTitle(value: string) {
  return value.replace(/[^a-z0-9\s]/g, '').trim();
}

/** Applies field-weighted BM25 scoring plus the established title and recency boosts. */
export function scoreSearchDocument(
  document: IndexedSearchDocument,
  queryTokens: readonly string[],
  rawQuery: string,
  index: SearchIndex,
) {
  let score = 0;

  for (const queryToken of queryTokens) {
    const documentFrequency = index.invertedIndex.get(queryToken)?.size ?? 0;
    const inverseDocumentFrequency = calculateInverseDocumentFrequency(
      documentFrequency,
      index.size,
    );

    for (const [fieldName, weight] of Object.entries(SEARCH_FIELD_WEIGHTS)) {
      const field = fieldName as SearchFieldName;
      const terms = document.fields[field];
      score += weight * calculateFieldScore(
        terms.frequency.get(queryToken) ?? 0,
        terms.tokens.length,
        index.averageFieldLength[field],
        inverseDocumentFrequency,
      );
    }
  }

  const normalizedQuery = rawQuery.toLowerCase().trim();
  const title = document.fields.title.raw;

  if (normalizedQuery) {
    if (title === normalizedQuery || normalizeTitle(title) === normalizeTitle(normalizedQuery)) {
      score += SEARCH_SCORING.titleExactMatchBonus;
    } else if (title.startsWith(normalizedQuery)) {
      score += SEARCH_SCORING.titleStartsWithBonus;
    } else if (title.includes(normalizedQuery)) {
      score += SEARCH_SCORING.titleContainsBonus;
    }

    if (
      queryTokens.length > 1
      && queryTokens.every((token) => document.fields.title.frequency.has(token))
    ) {
      score += SEARCH_SCORING.titleAllTokensBonus;
    }
  }

  if (normalizedQuery.length > 2) {
    if (document.post.meta.tags?.some((tag) => tag.toLowerCase().includes(normalizedQuery))) {
      score += SEARCH_SCORING.exactPhraseBonus * 2;
    }
    if (document.fields.excerpt.raw.includes(normalizedQuery)) {
      score += SEARCH_SCORING.exactPhraseBonus;
    }
    if (document.fields.content.raw.includes(normalizedQuery)) {
      score += SEARCH_SCORING.exactPhraseBonus * 0.3;
    }
  }

  if (document.post.meta.pinned) {
    score *= SEARCH_SCORING.pinnedBoost;
  }

  return score * (1 + 0.2 * document.recencyFactor);
}
