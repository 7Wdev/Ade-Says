import { buildMasonryLayout, getColumnTiles, getVisibleRange, type MasonryPhoto } from './gallery-layout';
import { measureFrame } from './measure-frame';

/** The photos must not delay the viewer that shows them. */
function whenModulesArrive(start: () => void) {
  const requested = [...document.querySelectorAll<HTMLLinkElement>('link[rel="modulepreload"]')];
  const arrived = new Set(performance.getEntriesByType('resource').map(({ name }) => name));
  const pending = new Set<EventTarget | null>(requested.filter(({ href }) => !arrived.has(href)));
  if (!pending.size) {
    start();
    return;
  }

  const finish = ({ target }: Event) => {
    if (pending.delete(target) && !pending.size) start();
  };
  for (const link of requested) {
    link.addEventListener('load', finish, { once: true });
    link.addEventListener('error', finish, { once: true });
  }
}

function createPreload({ thumbSrc }: MasonryPhoto) {
  const link = document.createElement('link');
  link.rel = 'preload';
  link.as = 'image';
  link.fetchPriority = 'high';
  link.href = thumbSrc;
  return link;
}

function preloadThumbnails() {
  const frame = document.querySelector<HTMLElement>('.photo-masonry-frame');
  const source = document.querySelector('[data-opening-photos]')?.textContent;
  if (!frame || !source) return;
  // The viewer was faster. In Firefox a late preload would keep a failed result.
  if (frame.querySelector('.gallery-photo-image')) return;

  const { pageTop, width } = measureFrame(frame);
  const top = window.scrollY - pageTop;
  const { columns, height } = buildMasonryLayout(JSON.parse(source) as MasonryPhoto[], width);
  const visible = getVisibleRange({ bottom: top + window.innerHeight, top }, height);
  if (visible.bottom <= visible.top) return;

  const tiles = columns
    .flatMap((column) => getColumnTiles(column, visible, 0))
    .sort((first, second) => first.projectedTop - second.projectedTop);
  document.head.append(...tiles.map(({ item }) => createPreload(item.photo)));
}

/** Requests the first photos while the viewer is still starting. */
export function preloadOpeningThumbnails() {
  whenModulesArrive(preloadThumbnails);
}
