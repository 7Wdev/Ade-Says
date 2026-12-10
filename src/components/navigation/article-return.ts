type HistoryNavigation = {
  currentEntry?: { index: number };
  entries(): { url?: string }[];
};

/** Identifies archive entries eligible for native back-forward restoration. */
export function canReturnToArchive() {
  const navigation = (window as Window & { navigation?: HistoryNavigation }).navigation;
  const currentIndex = navigation?.currentEntry?.index ?? 0;
  const previous = navigation
    ? navigation.entries()[currentIndex - 1]?.url
    : window.history.length > 1 ? document.referrer : undefined;
  if (!previous) return false;

  const url = new URL(previous, location.href);
  return url.origin === location.origin && url.pathname.replace(/\/$/, '') === '/blog';
}

/** Preserve archive scroll and search when Back to Blog can reuse its history entry. */
export function installArticleReturn() {
  document.querySelector<HTMLElement>('.post-back-link')?.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (!canReturnToArchive()) return;
    event.preventDefault();
    window.history.back();
  }, { capture: true });
}
