import { useEffect, useState, type RefObject } from 'react';

const TIMEOUT_MS = 3000;

/** True once the first photos have loaded, or when the visitor scrolls or waits too long. */
export function useOpeningPhotosSettled(frameRef: RefObject<HTMLElement | null>, isMounted: boolean) {
  const [isSettled, setIsSettled] = useState(false);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || !isMounted || isSettled) return;

    const controller = new AbortController();
    const { signal } = controller;
    const settle = () => setIsSettled(true);
    const photos = [...frame.querySelectorAll<HTMLImageElement>('.gallery-photo-image[src]')];
    const pending = new Set<EventTarget | null>(photos.filter((photo) => !photo.complete));
    const finish = ({ target }: Event) => {
      if (pending.delete(target) && !pending.size) settle();
    };
    frame.addEventListener('load', finish, { capture: true, signal });
    frame.addEventListener('error', finish, { capture: true, signal });
    window.addEventListener('scroll', settle, { once: true, passive: true, signal });
    const timer = window.setTimeout(settle, pending.size ? TIMEOUT_MS : 0);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [frameRef, isMounted, isSettled]);

  return isSettled;
}
