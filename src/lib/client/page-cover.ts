/** Sent by MobileMenuController.astro. */
const PAGE_COVER_EVENT = 'ade:page-cover';

/** Lets decorative drawing rest while the mobile menu covers the page. */
export function onPageCovered(listener: (covered: boolean) => void) {
  const handle = (event: Event) => listener((event as CustomEvent<boolean>).detail);
  document.addEventListener(PAGE_COVER_EVENT, handle);
  return () => document.removeEventListener(PAGE_COVER_EVENT, handle);
}
