import {
  buildMasonryLayout,
  getColumnDurationMs,
  getVirtualColumnItems,
  getVisibleCanvasRange,
  type MasonryPhoto,
} from './gallery-layout';

/** The photos need the viewer to appear, so on a slow connection they must not delay its modules. */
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
  // The viewer won the race and requested them itself. In Firefox, a preload that joins a request in
  // progress keeps a failed result, and the tile's retry would reuse it instead of the network.
  if (frame.querySelector('.gallery-photo-image')) return;

  // Match the rounding and starting position of the viewer's first render to select the same tiles.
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

/** Requests the photos of the first viewport while the viewer starts, instead of after it renders. */
export function preloadOpeningThumbnails() {
  whenModulesArrive(preloadThumbnails);
}
