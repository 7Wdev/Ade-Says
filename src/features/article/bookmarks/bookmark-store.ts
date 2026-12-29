export const BOOKMARKS_KEY = 'ade-says:article-word-bookmarks:v1';

export type BookmarkStore = Record<string, {
  updatedAt: number;
  wordIndex: number;
}>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function readBookmarks(): BookmarkStore {
  if (typeof window === 'undefined') return {};

  const bookmarks: BookmarkStore = {};
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(BOOKMARKS_KEY) ?? '{}');
    if (!isRecord(stored)) return {};

    for (const [key, bookmark] of Object.entries(stored)) {
      if (!isRecord(bookmark) || typeof bookmark.updatedAt !== 'number') continue;
      const wordIndex = Number(bookmark.wordIndex);
      if (Number.isInteger(wordIndex)) bookmarks[key] = { updatedAt: bookmark.updatedAt, wordIndex };
    }
  } catch {
    return {};
  }
  return bookmarks;
}

export function writeBookmarks(bookmarks: BookmarkStore) {
  try {
    window.localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks));
  } catch {
    // Storage can be blocked.
  }
}
