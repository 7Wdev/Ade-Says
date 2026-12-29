import { useLayoutEffect } from 'react';

const preventScroll = (event: Event) => event.preventDefault();

export function useScrollLock(isLocked: boolean) {
  useLayoutEffect(() => {
    if (!isLocked) return;

    const { scrollY } = window;
    let frame = 0;
    const restorePosition = () => {
      frame = 0;
      if (window.scrollY !== scrollY) window.scrollTo(0, scrollY);
    };
    const keepPosition = () => {
      if (window.scrollY !== scrollY) frame ||= window.requestAnimationFrame(restorePosition);
    };

    document.body.classList.add('photo-viewer-open');
    window.addEventListener('wheel', preventScroll, { passive: false });
    window.addEventListener('touchmove', preventScroll, { passive: false });
    window.addEventListener('scroll', keepPosition, { passive: true });

    return () => {
      document.body.classList.remove('photo-viewer-open');
      window.removeEventListener('wheel', preventScroll);
      window.removeEventListener('touchmove', preventScroll);
      window.removeEventListener('scroll', keepPosition);
      window.cancelAnimationFrame(frame);
      restorePosition();
    };
  }, [isLocked]);
}
