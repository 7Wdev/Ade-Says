import { useEffect, useState, type RefObject } from 'react';

const OPENING_TIMEOUT_MS = 3000;

/**
 * Reports when the photos of the first viewport have finished, so photos beyond it do not share a slow
 * connection with them. Scrolling or a stalled download ends the wait.
 */
export function useOpeningThumbnailsSettled(frameRef: RefObject<HTMLElement | null>, mounted: boolean) {
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    const frame = frameRef.current;
    if (!mounted || settled || !frame) return undefined;

    const controller = new AbortController();
    const { signal } = controller;
    const settle = () => setSettled(true);
    const pending = new Set(Array.from(frame.querySelectorAll<HTMLImageElement>('.gallery-photo-image[src]'))
      .filter((image) => !image.complete));
    const finish = ({ target }: Event) => {
      if (pending.delete(target as HTMLImageElement) && pending.size === 0) settle();
    };
    // Load and error events do not bubble, but the frame can observe them while capturing.
    frame.addEventListener('load', finish, { capture: true, signal });
    frame.addEventListener('error', finish, { capture: true, signal });
    window.addEventListener('scroll', settle, { once: true, passive: true, signal });
    const timer = window.setTimeout(settle, pending.size ? OPENING_TIMEOUT_MS : 0);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [frameRef, mounted, settled]);

  return settled;
}
