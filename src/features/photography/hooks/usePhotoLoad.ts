import { useCallback, useEffect, useRef, useState } from 'react';

type ImageStatus = 'pending' | 'loaded' | 'failed';

/** Track one photo per keyed mount. Cached images can finish before React attaches listeners. */
export function usePhotoLoad(requested: boolean, retryOnce = false) {
  const ref = useRef<HTMLImageElement>(null);
  const [status, setStatus] = useState<ImageStatus>('pending');
  const [attempt, setAttempt] = useState(0);
  const onLoad = useCallback(() => setStatus('loaded'), []);
  const onError = useCallback(() => setStatus('failed'), []);

  useEffect(() => {
    if (!requested || status !== 'pending') return;
    let timer: number;
    let delay = 1500;
    const reconcile = () => {
      window.clearTimeout(timer);
      const image = ref.current;
      if (!image) return;
      if (image.complete) {
        if (image.naturalWidth > 0) onLoad();
        else onError();
        return;
      }
      // Only pending requests need a fallback when a browser drops the load event.
      timer = window.setTimeout(reconcile, delay);
      delay = Math.min(delay * 2, 15000);
    };
    const frame = requestAnimationFrame(reconcile);
    window.addEventListener('pageshow', reconcile);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      window.removeEventListener('pageshow', reconcile);
    };
  }, [attempt, onError, onLoad, requested, status]);

  const retrying = retryOnce && status === 'failed' && attempt === 0;
  useEffect(() => {
    if (!retrying) return;
    const timer = window.setTimeout(() => {
      setAttempt(1);
      setStatus('pending');
    }, 650);
    return () => window.clearTimeout(timer);
  }, [retrying]);

  return { attempt, status: retrying ? 'pending' : status, imageRef: ref, onLoad, onError };
}
