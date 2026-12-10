type ArchiveLocation = {
  article: string;
  scrollY: number;
};

/** Save the archive position on its own history entry before opening a result. */
export function installArchiveHistory(archive: HTMLElement) {
  archive.addEventListener('click', (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const card = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[data-post-id]') : null;
    if (!card?.dataset.postId) return;
    const position: ArchiveLocation = { article: card.dataset.postId, scrollY: window.scrollY };
    history.replaceState({ ...history.state, archivePosition: position }, '');
  }, { capture: true });

  const position = (history.state?.archivePosition ?? null) as ArchiveLocation | null;
  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  if (!position || navigation?.type !== 'back_forward') return;

  // Restored documents retain their position. A fresh history load can clamp it
  // while the archive's controls still have their temporary, unupgraded sizes.
  const restore = async () => {
    const toolbar = archive.querySelector('m3e-toolbar');
    const search = archive.querySelector('m3e-search-bar');
    await Promise.all([
      customElements.whenDefined('m3e-toolbar'),
      customElements.whenDefined('m3e-search-bar'),
      document.fonts.ready,
    ]);
    await Promise.all([toolbar, search].map((element) => (
      (element as (HTMLElement & { updateComplete?: Promise<unknown> }) | null)?.updateComplete
    )));
    if (!archive.querySelector(`[data-post-id="${CSS.escape(position.article)}"]`)) return;
    window.requestAnimationFrame(() => window.scrollTo({ top: position.scrollY, behavior: 'instant' }));
  };
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) void restore();
  }, { once: true });
}
