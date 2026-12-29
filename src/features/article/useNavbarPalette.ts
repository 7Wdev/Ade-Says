import type { M3eThemeElement } from '@m3e/web/theme';
import { useLayoutEffect, type RefObject } from 'react';

const CONTAINER = '--app-nav-tonal-container';
const ON_CONTAINER = '--app-nav-on-tonal-container';

/** Gives the navbar the colors of the article's theme. */
export function useNavbarPalette(themeRef: RefObject<M3eThemeElement | null>) {
  useLayoutEffect(() => {
    const theme = themeRef.current;
    if (!theme) return;

    let disposed = false;
    let frame = 0;
    const { style } = document.documentElement;
    const sync = () => {
      frame = 0;
      const colors = window.getComputedStyle(theme);
      const container = colors.getPropertyValue('--md-sys-color-primary-container').trim();
      const onContainer = colors.getPropertyValue('--md-sys-color-on-primary-container').trim();
      if (!container || !onContainer) return;
      style.setProperty(CONTAINER, container);
      style.setProperty(ON_CONTAINER, onContainer);
    };
    const scheduleSync = () => {
      if (!disposed) frame ||= window.requestAnimationFrame(sync);
    };

    theme.addEventListener('change', scheduleSync);
    void theme.updateComplete.then(scheduleSync);

    return () => {
      disposed = true;
      theme.removeEventListener('change', scheduleSync);
      window.cancelAnimationFrame(frame);
      style.removeProperty(CONTAINER);
      style.removeProperty(ON_CONTAINER);
    };
  }, [themeRef]);
}
