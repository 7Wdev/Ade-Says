import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

const VIRTUAL_MOTION_REFRESH_MS = 1000;
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/** Tracks the operating-system motion preference without assuming matchMedia support. */
export function useReducedMotionPreference() {
  const [reducedMotion, setReducedMotion] = useState(() => (
    typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia(REDUCED_MOTION_QUERY).matches
  ));

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') {
      return undefined;
    }

    const mediaQuery = window.matchMedia(REDUCED_MOTION_QUERY);
    const handleChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  return reducedMotion;
}

/** Measures a masonry container and remains functional without ResizeObserver. */
export function useElementMetrics<TElement extends HTMLElement>() {
  const ref = useRef<TElement | null>(null);
  const [metrics, setMetrics] = useState(() => ({ pageTop: 0, width: 0 }));

  useLayoutEffect(() => {
    const element = ref.current;

    if (!element) {
      return undefined;
    }

    let animationFrame = 0;

    const measureElement = () => {
      animationFrame = 0;
      const rect = element.getBoundingClientRect();
      const nextMetrics = {
        pageTop: Math.round(rect.top + window.scrollY),
        width: Math.round(rect.width),
      };

      setMetrics((currentMetrics) => (
        currentMetrics.pageTop === nextMetrics.pageTop
        && currentMetrics.width === nextMetrics.width
          ? currentMetrics
          : nextMetrics
      ));
    };

    const requestMeasure = () => {
      if (!animationFrame) {
        animationFrame = window.requestAnimationFrame(measureElement);
      }
    };

    measureElement();
    const observer = typeof ResizeObserver === 'undefined'
      ? undefined
      : new ResizeObserver(requestMeasure);

    observer?.observe(element);
    window.addEventListener('resize', requestMeasure);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', requestMeasure);

      if (animationFrame) {
        window.cancelAnimationFrame(animationFrame);
      }
    };
  }, []);

  return [ref, metrics] as const;
}

/** Recenter the virtual window only after the visitor has used part of its overscan. */
export function useWindowMetrics(scrollThreshold: number) {
  const [metrics, setMetrics] = useState(() => ({
    scrollY: typeof window === 'undefined' ? 0 : window.scrollY,
    viewportHeight: typeof window === 'undefined' ? 0 : window.innerHeight,
  }));

  useEffect(() => {
    let animationFrame = 0;
    let previous: typeof metrics | undefined;

    const updateMetrics = () => {
      animationFrame = 0;
      const nextMetrics = {
        scrollY: window.scrollY,
        viewportHeight: window.innerHeight,
      };

      if (previous && Math.abs(nextMetrics.scrollY - previous.scrollY) < scrollThreshold
          && nextMetrics.viewportHeight === previous.viewportHeight) return;
      previous = nextMetrics;
      setMetrics(nextMetrics);
    };

    const requestMetrics = () => {
      if (!animationFrame) {
        animationFrame = window.requestAnimationFrame(updateMetrics);
      }
    };

    requestMetrics();
    window.addEventListener('scroll', requestMetrics, { passive: true });
    window.addEventListener('resize', requestMetrics);

    return () => {
      window.removeEventListener('scroll', requestMetrics);
      window.removeEventListener('resize', requestMetrics);

      if (animationFrame) {
        window.cancelAnimationFrame(animationFrame);
      }
    };
  }, [scrollThreshold]);

  return metrics;
}

/** Briefly freezes autonomous column motion while the user scrolls. */
export function useColumnMotionFreeze() {
  const [scrolling, setScrolling] = useState(false);

  useEffect(() => {
    let freezeTimer = 0;

    const pauseMotion = () => {
      setScrolling(true);
      window.clearTimeout(freezeTimer);
      freezeTimer = window.setTimeout(() => setScrolling(false), 220);
    };

    window.addEventListener('scroll', pauseMotion, { passive: true });
    window.addEventListener('touchmove', pauseMotion, { passive: true });

    return () => {
      window.clearTimeout(freezeTimer);
      window.removeEventListener('scroll', pauseMotion);
      window.removeEventListener('touchmove', pauseMotion);
    };
  }, []);

  return scrolling;
}

/** Maintains a stable animation timeline across temporary motion freezes. */
export function useMotionTimeline(paused: boolean) {
  const [motionTime, setMotionTime] = useState(0);
  const startedAtRef = useRef<number | null>(null);
  const pausedAtRef = useRef<number | null>(null);
  const pausedDurationRef = useRef(0);

  const getMotionTime = useCallback(() => {
    const now = performance.now();
    const startedAt = startedAtRef.current ?? now;
    const activePauseDuration = pausedAtRef.current === null ? 0 : now - pausedAtRef.current;
    return Math.max(0, now - startedAt - pausedDurationRef.current - activePauseDuration);
  }, []);

  useEffect(() => {
    const now = performance.now();

    if (startedAtRef.current === null) {
      startedAtRef.current = now;
    }

    if (paused && pausedAtRef.current === null) {
      pausedAtRef.current = now;
    }

    if (!paused && pausedAtRef.current !== null) {
      pausedDurationRef.current += now - pausedAtRef.current;
      pausedAtRef.current = null;
    }

    const animationFrame = window.requestAnimationFrame(() => setMotionTime(getMotionTime()));
    return () => window.cancelAnimationFrame(animationFrame);
  }, [getMotionTime, paused]);

  useEffect(() => {
    if (paused) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      setMotionTime(getMotionTime());
    }, VIRTUAL_MOTION_REFRESH_MS);

    return () => window.clearInterval(timer);
  }, [getMotionTime, paused]);

  return motionTime;
}
