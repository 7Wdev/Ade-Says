import { useEffect, useLayoutEffect, useMemo, useState, type RefObject } from 'react';
import { onResize } from '@/lib/client/observe';
import { measureFrame } from './measure-frame';

function useFrame(frameRef: RefObject<HTMLElement | null>) {
  const [frame, setFrame] = useState({ pageTop: 0, width: 0 });

  useLayoutEffect(() => {
    const element = frameRef.current;
    if (!element) return;

    let request = 0;
    const measure = () => {
      request = 0;
      const next = measureFrame(element);
      setFrame((current) => current.pageTop === next.pageTop && current.width === next.width ? current : next);
    };
    measure();
    const stopResizeUpdates = onResize(element, () => { request ||= window.requestAnimationFrame(measure); });
    return () => {
      stopResizeUpdates();
      window.cancelAnimationFrame(request);
    };
  }, [frameRef]);

  return frame;
}

/** Changes only after a scroll of at least `scrollStep` pixels. */
function useScroll(scrollStep: number) {
  const [scroll, setScroll] = useState(() => (
    typeof window === 'undefined' ? { height: 0, top: 0 } : { height: window.innerHeight, top: window.scrollY }
  ));

  useEffect(() => {
    let request = 0;
    const update = () => {
      request = 0;
      const height = window.innerHeight;
      const top = window.scrollY;
      setScroll((current) => (
        height === current.height && Math.abs(top - current.top) < scrollStep ? current : { height, top }
      ));
    };
    const scheduleUpdate = () => { request ||= window.requestAnimationFrame(update); };

    scheduleUpdate();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate);
    return () => {
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
      window.cancelAnimationFrame(request);
    };
  }, [scrollStep]);

  return scroll;
}

/** The width of the gallery and the part of it that is on the screen. */
export function useGalleryViewport(frameRef: RefObject<HTMLElement | null>, scrollStep: number) {
  const { pageTop, width } = useFrame(frameRef);
  const { height, top } = useScroll(scrollStep);
  const viewport = useMemo(() => ({ bottom: top - pageTop + height, top: top - pageTop }), [height, pageTop, top]);
  return { viewport, width };
}
