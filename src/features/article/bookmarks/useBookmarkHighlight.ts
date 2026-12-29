import { useEffect, type RefObject } from 'react';
import { useTimeouts } from '@/lib/client/useTimeouts';
import { findWord, numberWords } from './word-positions';

const ENTRY_MS = 460;
const EXIT_MS = 600;

/** Marks the bookmarked word in the DOM, without rendering the article again. */
export function useBookmarkHighlight(
  readerRef: RefObject<HTMLElement | null>,
  wordIndex: number | null,
  enteringWordRef: RefObject<number | null>,
) {
  const schedule = useTimeouts();

  useEffect(() => {
    const reader = readerRef.current;
    if (!reader) return;

    const fadeOut = (word: HTMLElement) => {
      if (word.dataset.bookmarkState === 'removing') return;
      word.dataset.bookmarkState = 'removing';
      schedule(() => {
        if (word.dataset.bookmarkState === 'removing') delete word.dataset.bookmarkState;
      }, EXIT_MS);
    };

    const highlight = (word: HTMLElement) => {
      if (word.dataset.bookmarkState === 'active' || word.dataset.bookmarkState === 'entering') return;
      if (enteringWordRef.current !== wordIndex) {
        word.dataset.bookmarkState = 'active';
        return;
      }
      enteringWordRef.current = null;
      word.dataset.bookmarkState = 'entering';
      schedule(() => {
        if (word.dataset.bookmarkState === 'entering') word.dataset.bookmarkState = 'active';
      }, ENTRY_MS);
    };

    const refresh = () => {
      numberWords(reader);
      const bookmarked = wordIndex === null ? null : findWord(reader, wordIndex);
      for (const word of reader.querySelectorAll<HTMLElement>('.article-word[data-bookmark-state]')) {
        if (word === bookmarked) continue;
        if (wordIndex === null) fadeOut(word);
        else delete word.dataset.bookmarkState;
      }
      if (bookmarked) highlight(bookmarked);
    };

    refresh();
    const observer = new MutationObserver((mutations) => {
      if (mutations.some(({ addedNodes }) => addedNodes.length)) refresh();
    });
    observer.observe(reader, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [enteringWordRef, readerRef, schedule, wordIndex]);
}
