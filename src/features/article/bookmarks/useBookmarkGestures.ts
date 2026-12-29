import { useRef, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import type { ArticleLang } from '@/types/content';
import { findPressedWord, findWord, findWordAround, getWordIndex } from './word-positions';

const TRIPLE_TAP_MS = 520;
const GHOST_CLICK_MS = 700;

/** Triple clicks, triple taps and the keyboard all set a bookmark. */
export function useBookmarkGestures(lang: ArticleLang, onToggle: (wordIndex: number) => void) {
  const lastTap = useRef({ count: 0, time: 0, wordIndex: -1 });
  const ignoreClicksUntil = useRef(0);

  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'mouse') return;

    const word = findPressedWord(event.currentTarget, event);
    if (!word) {
      lastTap.current.count = 0;
      return;
    }

    const wordIndex = getWordIndex(word);
    const { count, time, wordIndex: lastWordIndex } = lastTap.current;
    const isRepeated = lastWordIndex === wordIndex && event.timeStamp - time <= TRIPLE_TAP_MS;
    const taps = isRepeated ? count + 1 : 1;
    lastTap.current = { count: taps % 3, time: event.timeStamp, wordIndex };
    if (taps < 3) return;

    event.preventDefault();
    event.stopPropagation();
    ignoreClicksUntil.current = Date.now() + GHOST_CLICK_MS;
    onToggle(wordIndex);
  };

  const onClick = (event: MouseEvent<HTMLElement>) => {
    if (event.detail !== 3 || Date.now() < ignoreClicksUntil.current) return;

    const word = findPressedWord(event.currentTarget, event);
    if (!word) return;
    event.preventDefault();
    onToggle(getWordIndex(word));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const reader = event.currentTarget;
    const word = findWordAround(reader, event.target);
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (!word && event.target !== reader) return;

    if (word && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      onToggle(getWordIndex(word));
      return;
    }
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;

    const step = event.key === (lang === 'ar' ? 'ArrowLeft' : 'ArrowRight') ? 1 : -1;
    const nextWord = findWord(reader, word ? getWordIndex(word) + step : 0);
    if (!nextWord) return;

    // One tab stop for the reader. Arrows move between words.
    nextWord.tabIndex = -1;
    nextWord.focus();
    event.preventDefault();
  };

  return { onClick, onKeyDown, onPointerUp };
}
