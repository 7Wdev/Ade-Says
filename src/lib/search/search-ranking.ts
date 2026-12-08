import type { SearchIndexDocument } from '../../types/search';
import { expandSearchToken } from './search-expansion.ts';
import { getSearchIndex, type SearchIndex } from './search-index.ts';
import { scoreSearchDocument } from './search-scoring.ts';
import { tokenizeSearchText } from './search-tokenizer.ts';

export interface SearchResult {
  readonly originalIndex: number;
  readonly post: SearchIndexDocument;
  readonly score: number;
}

function collectCandidateDocuments(
  expandedTokens: ReturnType<typeof expandSearchToken>[],
  index: SearchIndex,
) {
  let candidates: Set<number> | null = null;

  for (const tokenSet of expandedTokens) {
    const tokenCandidates = new Set<number>();

    for (const { token } of tokenSet) {
      index.invertedIndex.get(token)?.forEach((documentIndex) => {
        tokenCandidates.add(documentIndex);
      });
    }

    if (candidates === null) {
      candidates = tokenCandidates;
      continue;
    }

    const intersection: Set<number> = new Set(
      [...candidates].filter((documentIndex) => tokenCandidates.has(documentIndex)),
    );
    candidates = intersection.size > 0
      ? intersection
      : new Set([...candidates, ...tokenCandidates]);
  }

  return candidates;
}

function searchByRawSubstring(rawQuery: string, index: SearchIndex): SearchResult[] {
  const normalizedQuery = rawQuery.toLowerCase();

  return index.documents
    .map((document) => {
      let score = 0;

      if (document.fields.title.raw.includes(normalizedQuery)) score = 50;
      else if (document.fields.tags.raw.includes(normalizedQuery)) score = 20;
      else if (document.fields.excerpt.raw.includes(normalizedQuery)) score = 10;
      else if (document.fields.content.raw.includes(normalizedQuery)) score = 1;

      return { originalIndex: document.originalIndex, post: document.post, score };
    })
    .filter(({ score }) => score > 0)
    .sort((first, second) => second.score - first.score);
}

/** Returns fuzzy, field-weighted results while preserving source order for an empty query. */
export function searchPosts(query: string, posts: SearchIndexDocument[]): SearchResult[] {
  const index = getSearchIndex(posts);
  const trimmedQuery = query.trim();

  if (!trimmedQuery) {
    return index.documents.map((document) => ({
      originalIndex: document.originalIndex,
      post: document.post,
      score: 0,
    }));
  }

  const queryTokens = tokenizeSearchText(trimmedQuery);
  if (queryTokens.length === 0) {
    return searchByRawSubstring(trimmedQuery, index);
  }

  const expandedTokenSets = queryTokens.map((token) => expandSearchToken(token, index));
  const candidates = collectCandidateDocuments(expandedTokenSets, index) ?? new Set<number>();
  const normalizedQuery = trimmedQuery.toLowerCase();

  index.documents.forEach((document, documentIndex) => {
    if (document.fields.title.raw.includes(normalizedQuery)) {
      candidates.add(documentIndex);
    }
  });

  if (candidates.size === 0) {
    return [];
  }

  const expandedTokens = expandedTokenSets.flat();
  const scoringTokens = expandedTokens.map(({ token }) => token);
  const averagePenalty = expandedTokens.reduce((sum, { penalty }) => sum + penalty, 0)
    / expandedTokens.length;

  return [...candidates]
    .map((documentIndex) => {
      const document = index.documents[documentIndex];
      let score = scoreSearchDocument(document, scoringTokens, trimmedQuery, index);

      if (averagePenalty < 1) {
        score *= 0.4 + 0.6 * averagePenalty;
      }

      return { originalIndex: document.originalIndex, post: document.post, score };
    })
    .filter(({ score }) => score > 0)
    .sort((first, second) => second.score - first.score);
}

export { getSearchIndex } from './search-index.ts';
