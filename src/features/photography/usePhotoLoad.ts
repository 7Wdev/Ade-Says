import { useCallback, useEffect, useRef, useState } from 'react';

const FIRST_CHECK_MS = 1500;
const MAX_CHECK_MS = 15_000;
const RETRY_MS = 650;

type PhotoStatus = 'pending' | 'loaded' | 'failed';

/** Follows an image, also when its events come before React listens or never come. */
export function usePhotoLoad(isRequested: boolean, canRetry = false) {
  const imageRef = useRef<HTMLImageElement>(null);
  const [status, setStatus] = useState<PhotoStatus>('pending');
  const [attempt, setAttempt] = useState(0);
  const isRetrying = canRetry && status === 'failed' && attempt === 0;
  const onLoad = useCallback(() => setStatus('loaded'), []);
  const onError = useCallback(() => setStatus('failed'), []);

  useEffect(() => {
    if (!isRequested || status !== 'pending') return;

    let timer = 0;
    let delay = FIRST_CHECK_MS;
    const check = () => {
      window.clearTimeout(timer);
      const image = imageRef.current;
      if (!image) return;
      if (image.complete) {
        setStatus(image.naturalWidth > 0 ? 'loaded' : 'failed');
        return;
      }
      timer = window.setTimeout(check, delay);
      delay = Math.min(delay * 2, MAX_CHECK_MS);
    };
    const frame = window.requestAnimationFrame(check);
    window.addEventListener('pageshow', check);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      window.removeEventListener('pageshow', check);
    };
  }, [attempt, isRequested, status]);

  useEffect(() => {
    if (!isRetrying) return;
    const timer = window.setTimeout(() => {
      setAttempt(1);
      setStatus('pending');
    }, RETRY_MS);
    return () => window.clearTimeout(timer);
  }, [isRetrying]);

  return { attempt, imageRef, onError, onLoad, status: isRetrying ? 'pending' : status };
}
