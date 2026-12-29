import { prefetch } from 'astro:prefetch';
import { isPlainClick } from '@/lib/client/plain-click';

interface HistoryNavigation {
  currentEntry?: { index: number };
  entries(): { url?: string }[];
}

function getPreviousUrl() {
  const { navigation } = window as Window & { navigation?: HistoryNavigation };
  if (navigation) return navigation.entries()[(navigation.currentEntry?.index ?? 0) - 1]?.url;
  return window.history.length > 1 ? document.referrer : undefined;
}

export function canReturnToArchive() {
  const previous = getPreviousUrl();
  if (!previous) return false;

  const { origin, pathname } = new URL(previous, location.href);
  return origin === location.origin && pathname.replace(/\/$/, '') === '/blog';
}

/** Goes back in history when possible, so the archive keeps its scroll position and search. */
export function installArticleReturn() {
  const link = document.querySelector<HTMLElement>('.post-back-link');
  link?.addEventListener('click', (event) => {
    if (event.defaultPrevented || !isPlainClick(event) || !canReturnToArchive()) return;
    event.preventDefault();
    window.history.back();
  }, { capture: true });

  if (canReturnToArchive()) return;
  const prefetchArchive = () => prefetch(new URL('/blog', location.href).href);
  link?.addEventListener('pointerenter', prefetchArchive, { passive: true, once: true });
  link?.addEventListener('focusin', prefetchArchive, { once: true });
}
