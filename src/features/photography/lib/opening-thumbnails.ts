import {
  buildMasonryLayout,
  getColumnDurationMs,
  getVirtualColumnItems,
  getVisibleCanvasRange,
  type MasonryPhoto,
} from './gallery-layout';

/** The photos must not delay the viewer that shows them. */
function whenModulesArrive(start: () => void) {
  const pending = new Set(document.querySelectorAll<HTMLLinkElement>('link[rel="modulepreload"]'));
  for (const { name } of performance.getEntriesByType('resource')) {
    for (const link of pending) if (link.href === name) pending.delete(link);
  }
  if (!pending.size) return start();
  const finish = ({ target }: Event) => {
    if (pending.delete(target as HTMLLinkElement) && !pending.size) start();
  };
  for (const link of pending) {
    link.addEventListener('load', finish, { once: true });
    link.addEventListener('error', finish, { once: true });
  }
}

function preloadThumbnails() {
  const frame = document.querySelector('.photo-masonry-frame');
  const source = document.querySelector('[data-opening-photos]')?.textContent;
  if (!frame || !source) return;
  // The viewer was faster. In Firefox a late preload would keep a failed result.
  if (frame.querySelector('.gallery-photo-image')) return;

  // Round like the viewer does, to pick the same tiles.
  const { top: frameTop, width } = frame.getBoundingClientRect();
  const viewportTop = window.scrollY - Math.round(frameTop + window.scrollY);
  const layout = buildMasonryLayout(JSON.parse(source) as MasonryPhoto[], Math.round(width));
  const { top, bottom } = getVisibleCanvasRange(viewportTop, viewportTop + window.innerHeight, layout.height);
  if (bottom <= top) return;

  const thumbnails = layout.columns
    .flatMap((column) => getVirtualColumnItems(column, top, bottom, 0, getColumnDurationMs(column.height)))
    .sort((first, second) => first.projectedTop - second.projectedTop);
  document.head.append(...thumbnails.map(({ item }) => {
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    link.fetchPriority = 'high';
    link.href = item.photo.thumbSrc;
    return link;
  }));
}

/** Requests the first photos while the viewer is still starting. */
export function preloadOpeningThumbnails() {
  whenModulesArrive(preloadThumbnails);
}
