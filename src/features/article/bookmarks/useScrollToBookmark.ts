import { useLayoutEffect, type RefObject } from 'react';
import { findWord } from './word-positions';

const FOCUS_MS = 1100;

export function useScrollToBookmark(
  readerRef: RefObject<HTMLElement | null>,
  wordIndex: number | null,
  request: number,
) {
  useLayoutEffect(() => {
    const reader = readerRef.current;
    if (!reader || !request || wordIndex === null) return;

    let timer = 0;
    const frame = window.requestAnimationFrame(() => {
      const word = findWord(reader, wordIndex);
      if (!word) return;
      word.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
      word.dataset.bookmarkFocus = 'true';
      timer = window.setTimeout(() => { delete word.dataset.bookmarkFocus; }, FOCUS_MS);
    });

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [readerRef, request, wordIndex]);
}
