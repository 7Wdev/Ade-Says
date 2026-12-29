import { useEffect, useRef, useState } from 'react';
import { useMediaQuery } from '@/lib/client/useMediaQuery';

const REFRESH_MS = 1000;
const SCROLL_REST_MS = 220;

function useIsScrolling() {
  const [isScrolling, setIsScrolling] = useState(false);

  useEffect(() => {
    let timer = 0;
    const handleScroll = () => {
      setIsScrolling(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIsScrolling(false), SCROLL_REST_MS);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('touchmove', handleScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('touchmove', handleScroll);
    };
  }, []);

  return isScrolling;
}

/** The CSS moves the columns. This follows the time they have been moving, without the pauses. */
export function useColumnMotion() {
  const isFrozen = useIsScrolling();
  const isPaused = useMediaQuery('(prefers-reduced-motion: reduce)') || isFrozen;
  const [motionTime, setMotionTime] = useState(0);
  const elapsedRef = useRef(0);

  useEffect(() => {
    const start = performance.now() - elapsedRef.current;
    const update = () => {
      if (!isPaused) elapsedRef.current = performance.now() - start;
      setMotionTime(elapsedRef.current);
    };
    const frame = window.requestAnimationFrame(update);
    const timer = isPaused ? 0 : window.setInterval(update, REFRESH_MS);

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearInterval(timer);
      if (!isPaused) elapsedRef.current = performance.now() - start;
    };
  }, [isPaused]);

  return { isFrozen, motionTime };
}
