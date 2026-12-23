/** Sent by MobileMenuController.astro, which runs before any module has loaded. */
const PAGE_COVER_EVENT = 'ade:page-cover';

/**
 * Reports when the mobile menu starts to cover the page and when it has left. Decorative drawing
 * rests in between, because it would compete with the menu's own animation without being seen.
 */
export function onPageCovered(listener: (covered: boolean) => void) {
  const handle = (event: Event) => listener((event as CustomEvent<boolean>).detail);
  document.addEventListener(PAGE_COVER_EVENT, handle);
  return () => document.removeEventListener(PAGE_COVER_EVENT, handle);
}
