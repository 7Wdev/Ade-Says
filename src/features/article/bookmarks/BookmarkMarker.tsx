import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { onResize } from '@/lib/client/observe';
import { findWord } from './word-positions';

const EXIT_MS = 520;

interface Marker {
  side: 'left' | 'right';
  state: 'active' | 'removing';
  top: number;
  wordIndex: number;
}

function placeMarker(reader: HTMLElement, wordIndex: number): Marker | null {
  const word = findWord(reader, wordIndex);
  const line = word?.getClientRects()[0] ?? word?.getBoundingClientRect();
  if (!line?.width || !line.height) return null;

  return {
    side: window.getComputedStyle(reader).direction === 'rtl' ? 'left' : 'right',
    state: 'active',
    top: line.top - reader.getBoundingClientRect().top + line.height / 2,
    wordIndex,
  };
}

function isSamePlace(current: Marker | null, next: Marker) {
  return current?.state === next.state
    && current.wordIndex === next.wordIndex
    && current.side === next.side
    && Math.abs(current.top - next.top) < 0.5;
}

interface BookmarkMarkerProps {
  readonly readerRef: RefObject<HTMLElement | null>;
  readonly wordIndex: number | null;
}

/** The bookmark icon in the margin, next to the line of the bookmarked word. */
export function BookmarkMarker({ readerRef, wordIndex }: BookmarkMarkerProps) {
  const [marker, setMarker] = useState<Marker | null>(null);
  const exitTimer = useRef(0);

  useEffect(() => () => window.clearTimeout(exitTimer.current), []);

  useEffect(() => {
    const reader = readerRef.current;
    if (!reader) return;

    if (wordIndex === null) {
      const frame = window.requestAnimationFrame(() => {
        window.clearTimeout(exitTimer.current);
        setMarker((current) => current && { ...current, state: 'removing' });
        exitTimer.current = window.setTimeout(() => setMarker(null), EXIT_MS);
      });
      return () => window.cancelAnimationFrame(frame);
    }

    let disposed = false;
    let frame = 0;
    const update = () => {
      const next = placeMarker(reader, wordIndex);
      if (!next) return;
      window.clearTimeout(exitTimer.current);
      setMarker((current) => isSamePlace(current, next) ? current : next);
    };
    const scheduleUpdate = () => {
      window.cancelAnimationFrame(frame);
      if (!disposed) frame = window.requestAnimationFrame(update);
    };

    scheduleUpdate();
    void document.fonts.ready.then(scheduleUpdate);
    const mutationObserver = new MutationObserver(scheduleUpdate);
    mutationObserver.observe(reader, { childList: true, subtree: true });
    const stopResizeUpdates = onResize(reader, scheduleUpdate);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frame);
      mutationObserver.disconnect();
      stopResizeUpdates();
    };
  }, [readerRef, wordIndex]);

  if (!marker) return null;
  return (
    <span
      aria-hidden="true"
      className={`article-bookmark-line-marker is-${marker.side} is-${marker.state}`}
      key={marker.wordIndex}
      style={{ '--article-bookmark-marker-top': `${marker.top}px` } as CSSProperties}
    >
      <m3e-icon filled name="bookmark" variant="rounded" weight={500} />
    </span>
  );
}
