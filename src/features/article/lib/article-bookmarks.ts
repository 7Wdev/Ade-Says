export const ARTICLE_BOOKMARK_STORAGE_KEY = 'ade-says:article-word-bookmarks:v1';

export type ArticleBookmarkStore = Record<string, {
  updatedAt: number;
  wordIndex: number;
}>;

/** Reads and validates bookmark data without changing its persisted schema. */
export function readArticleBookmarks(): ArticleBookmarkStore {
  if (typeof window === 'undefined') {
    return {};
  }

  try {
    const rawBookmarks = window.localStorage.getItem(ARTICLE_BOOKMARK_STORAGE_KEY);
    const parsedBookmarks: unknown = rawBookmarks ? JSON.parse(rawBookmarks) : {};

    if (!parsedBookmarks || typeof parsedBookmarks !== 'object' || Array.isArray(parsedBookmarks)) {
      return {};
    }

    const bookmarks: ArticleBookmarkStore = {};

    for (const [key, value] of Object.entries(parsedBookmarks)) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) {
        continue;
      }

      const bookmark = value as { updatedAt?: unknown; wordIndex?: unknown };
      const wordIndex = Number(bookmark.wordIndex);

      if (Number.isInteger(wordIndex) && typeof bookmark.updatedAt === 'number') {
        bookmarks[key] = {
          updatedAt: bookmark.updatedAt,
          wordIndex,
        };
      }
    }

    return bookmarks;
  } catch {
    return {};
  }
}

/** Writes the versioned bookmark store when browser storage is available. */
export function writeArticleBookmarks(bookmarks: ArticleBookmarkStore) {
  if (typeof window === 'undefined') {
    return;
  }

  try {
    window.localStorage.setItem(ARTICLE_BOOKMARK_STORAGE_KEY, JSON.stringify(bookmarks));
  } catch {
    // Private browsing and storage policies must not disable article reading.
  }
}
