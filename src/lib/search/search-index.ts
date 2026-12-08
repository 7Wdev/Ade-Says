import type { SearchIndexDocument } from '../../types/search';
import {
  SEARCH_FIELD_WEIGHTS,
  SEARCH_SCORING,
  type SearchFieldName,
} from './search-config.ts';
import { createBigrams, tokenizeSearchText } from './search-tokenizer.ts';

export interface SearchFieldTerms {
  readonly frequency: Map<string, number>;
  readonly raw: string;
  readonly tokens: readonly string[];
}

export interface IndexedSearchDocument {
  readonly fields: Record<SearchFieldName, SearchFieldTerms>;
  readonly originalIndex: number;
  readonly post: SearchIndexDocument;
  readonly recencyFactor: number;
  readonly tokens: ReadonlySet<string>;
}

export interface SearchIndex {
  readonly averageFieldLength: Record<SearchFieldName, number>;
  readonly corpusTokenBigrams: ReadonlyMap<string, Set<string>>;
  readonly documents: readonly IndexedSearchDocument[];
  readonly invertedIndex: ReadonlyMap<string, ReadonlySet<number>>;
  readonly size: number;
}

const SEARCH_FIELDS = Object.keys(SEARCH_FIELD_WEIGHTS) as SearchFieldName[];
let cachedDocuments: SearchIndexDocument[] | null = null;
let cachedIndex: SearchIndex | null = null;

function buildFieldTerms(text: string): SearchFieldTerms {
  const tokens = tokenizeSearchText(text);
  const frequency = new Map<string, number>();

  for (const token of tokens) {
    frequency.set(token, (frequency.get(token) ?? 0) + 1);
  }

  return { frequency, raw: text.toLowerCase(), tokens };
}

function buildIndexedDocument(
  post: SearchIndexDocument,
  originalIndex: number,
  now: number,
): IndexedSearchDocument {
  const fields = {
    title: buildFieldTerms(post.meta.title),
    tags: buildFieldTerms((post.meta.tags ?? []).join(' ')),
    excerpt: buildFieldTerms(post.meta.excerpt),
    author: buildFieldTerms(post.meta.author),
    content: buildFieldTerms(post.content),
  };
  const tokens = new Set<string>();

  for (const field of Object.values(fields)) {
    field.frequency.forEach((_count, token) => tokens.add(token));
  }

  const postTimestamp = new Date(post.meta.date).getTime();
  const ageInDays = Math.max(0, (now - postTimestamp) / 86_400_000);
  const recencyFactor = Math.pow(0.5, ageInDays / SEARCH_SCORING.recencyHalfLifeDays);

  return { fields, originalIndex, post, recencyFactor, tokens };
}

function createSearchIndex(posts: SearchIndexDocument[]): SearchIndex {
  const documents = posts.map((post, index) => buildIndexedDocument(post, index, Date.now()));
  const invertedIndex = new Map<string, Set<number>>();
  const corpusTokenBigrams = new Map<string, Set<string>>();
  const fieldLengthSums = Object.fromEntries(
    SEARCH_FIELDS.map((field) => [field, 0]),
  ) as Record<SearchFieldName, number>;

  documents.forEach((document, documentIndex) => {
    for (const token of document.tokens) {
      const matchingDocuments = invertedIndex.get(token) ?? new Set<number>();
      matchingDocuments.add(documentIndex);
      invertedIndex.set(token, matchingDocuments);

      if (!corpusTokenBigrams.has(token)) {
        corpusTokenBigrams.set(token, createBigrams(token));
      }
    }

    SEARCH_FIELDS.forEach((field) => {
      fieldLengthSums[field] += document.fields[field].tokens.length;
    });
  });

  const averageFieldLength = Object.fromEntries(SEARCH_FIELDS.map((field) => [
    field,
    documents.length > 0 ? fieldLengthSums[field] / documents.length : 1,
  ])) as Record<SearchFieldName, number>;

  return {
    averageFieldLength,
    corpusTokenBigrams,
    documents,
    invertedIndex,
    size: documents.length,
  };
}

/** Reuses an index while the caller retains the same document-array identity. */
export function getSearchIndex(posts: SearchIndexDocument[]): SearchIndex {
  if (!cachedIndex || cachedDocuments !== posts) {
    cachedDocuments = posts;
    cachedIndex = createSearchIndex(posts);
  }

  return cachedIndex;
}
