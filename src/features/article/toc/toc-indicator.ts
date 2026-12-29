import { setCustomState } from '@m3e/web/core';
import type { M3eTocElement } from '@m3e/web/toc';

const ANIMATION_DELAY_MS = 40;

function scrollIntoList(list: HTMLElement, item: HTMLElement) {
  const isVisible = item.offsetTop >= list.scrollTop
    && item.offsetTop + item.offsetHeight <= list.scrollTop + list.clientHeight;
  if (!list.clientHeight || isVisible) return;
  list.scrollTo({ behavior: 'auto', top: Math.max(0, item.offsetTop - (list.clientHeight - item.offsetHeight) / 2) });
}

/** Moves the highlight of the M3E contents list. The first move is not animated. */
export function createTocIndicator(toc: M3eTocElement, root: ShadowRoot) {
  let current: HTMLElement | undefined;
  let isStale = true;
  let animationTimer: number | undefined;
  setCustomState(toc, '--no-animate', true);

  return {
    dispose: () => window.clearTimeout(animationTimer),
    invalidate: () => { isStale = true; },
    /** Returns false while the list has no layout yet. */
    show(item: HTMLElement, items: HTMLElement[]) {
      const needsSelection = items.some((other) => other.hasAttribute('selected') !== (other === item));
      const hasMoved = current !== item;
      if (!isStale && !hasMoved && !needsSelection) return true;

      const indicator = root.querySelector<HTMLElement>('.active-indicator');
      if (!indicator || !item.clientHeight) return false;

      for (const other of items) other.toggleAttribute('selected', other === item);
      Object.assign(indicator.style, {
        height: `${item.clientHeight}px`,
        top: `${item.offsetTop}px`,
        visibility: 'visible',
      });
      animationTimer ??= window.setTimeout(() => setCustomState(toc, '--no-animate', false), ANIMATION_DELAY_MS);

      const list = root.querySelector<HTMLElement>('.scroll-container');
      if (list && (hasMoved || needsSelection)) scrollIntoList(list, item);
      current = item;
      isStale = false;
      return true;
    },
  };
}
