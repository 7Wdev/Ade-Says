import { isPlainClick } from '@/lib/client/plain-click';

interface ArchiveLocation {
  scrollY: number;
}

/** The browser may clamp the position before the fonts settle. */
async function restorePosition(archive: HTMLElement, { scrollY }: ArchiveLocation) {
  const selectors = ['m3e-toolbar', 'm3e-search-bar'];
  await Promise.all([...selectors.map((name) => customElements.whenDefined(name)), document.fonts.ready]);
  await Promise.all(selectors.map((name) => (
    archive.querySelector<HTMLElement & { updateComplete?: Promise<unknown> }>(name)?.updateComplete
  )));
  window.requestAnimationFrame(() => window.scrollTo({ top: scrollY, behavior: 'instant' }));
}

/** Remembers the scroll position in the archive's own history entry. */
export function installArchiveHistory(archive: HTMLElement) {
  archive.addEventListener('click', (event) => {
    const isCard = event.target instanceof Element && event.target.closest('a[data-post-id]');
    if (event.defaultPrevented || !isPlainClick(event) || !isCard) return;
    const position: ArchiveLocation = { scrollY: window.scrollY };
    history.replaceState({ ...history.state, archivePosition: position }, '');
  }, { capture: true });

  window.addEventListener('pageshow', (event) => {
    const position: ArchiveLocation | undefined = history.state?.archivePosition;
    const [visit] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
    if (position && (event.persisted || visit?.type === 'back_forward')) void restorePosition(archive, position);
  });
}
