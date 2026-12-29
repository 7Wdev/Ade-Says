import { useCallback, useEffect, useMemo, useState } from 'react';
import { BOOKMARKS_KEY, readBookmarks, writeBookmarks } from './bookmark-store';

export type Bookmark = ReturnType<typeof useBookmark>;

/** The bookmarked word of one article page in one language. */
export function useBookmark(articleKey: string) {
  const [bookmarks, setBookmarks] = useState(readBookmarks);
  const [scrollRequest, setScrollRequest] = useState(0);
  const wordIndex = bookmarks[articleKey]?.wordIndex ?? null;

  useEffect(() => {
    writeBookmarks(bookmarks);
  }, [bookmarks]);

  useEffect(() => {
    const syncTabs = ({ key }: StorageEvent) => {
      if (key === BOOKMARKS_KEY) setBookmarks(readBookmarks());
    };
    window.addEventListener('storage', syncTabs);
    return () => window.removeEventListener('storage', syncTabs);
  }, []);

  const requestScroll = useCallback(() => setScrollRequest((request) => request + 1), []);
  const cancelScroll = useCallback(() => setScrollRequest(0), []);
  const toggle = useCallback((index: number) => {
    setScrollRequest(0);
    setBookmarks((current) => {
      const { [articleKey]: previous, ...others } = current;
      if (previous?.wordIndex === index) return others;
      return { ...others, [articleKey]: { updatedAt: Date.now(), wordIndex: index } };
    });
  }, [articleKey]);

  return useMemo(
    () => ({ cancelScroll, requestScroll, scrollRequest, toggle, wordIndex }),
    [cancelScroll, requestScroll, scrollRequest, toggle, wordIndex],
  );
}
