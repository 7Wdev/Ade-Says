type HistoryNavigation = {
  currentEntry?: { index: number };
  entries(): { url?: string }[];
};

/** Preserve archive scroll and search when Back to Blog can reuse its history entry. */
export function installArticleReturn() {
  document.querySelector<HTMLElement>('.post-back-link')?.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    const navigation = (window as Window & { navigation?: HistoryNavigation }).navigation;
    const currentIndex = navigation?.currentEntry?.index ?? 0;
    const previous = navigation
      ? navigation.entries()[currentIndex - 1]?.url
      : window.history.length > 1 ? document.referrer : undefined;
    if (!previous) return;

    const url = new URL(previous, location.href);
    if (url.origin !== location.origin || url.pathname.replace(/\/$/, '') !== '/blog') return;

    event.preventDefault();
    window.history.back();
  }, { capture: true });
}
