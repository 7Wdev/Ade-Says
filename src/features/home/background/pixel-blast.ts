import { REDUCED_MOTION, TOUCH_ONLY } from '@/lib/client/media-queries';
import { mountCanvasRenderer } from '../canvas/canvas-renderer';
import { playWhileVisible } from '../canvas/play-while-visible';
import type { PixelOptions, PixelRenderer } from './pixel-blast-playback';
import { watchCovers } from './watch-covers';

/** Momentum scrolls report every frame. This much silence means it stopped. */
const SCROLL_REST_MS = 140;

/** Lets the background rest while the page scrolls. */
function restDuringScroll(setScrolling: PixelRenderer['setScrolling']) {
  let timer = 0;
  window.addEventListener('scroll', () => {
    if (timer) window.clearTimeout(timer);
    else setScrolling(true);
    timer = window.setTimeout(() => {
      timer = 0;
      setScrolling(false);
    }, SCROLL_REST_MS);
  }, { passive: true });
}

export async function mountPixelBlast(element: HTMLCanvasElement) {
  const reducedMotion = window.matchMedia(REDUCED_MOTION);
  const narrowScreen = window.matchMedia('(max-width: 768px)');
  const isEconomical = window.matchMedia(TOUCH_ONLY).matches;

  const mounted = await mountCanvasRenderer<PixelRenderer, PixelOptions>(element, {
    options: { isEconomical, timeOffset: Math.random() * 1000 },
    methods: ['resize', 'setRunning', 'setScrolling', 'addRipple'],
    getMaxDpr: () => (narrowScreen.matches ? 1 : 1.35),
    createWorker: () => new Worker(new URL('./pixel-blast-worker.ts', import.meta.url), { type: 'module' }),
    createLocal: async (...args) => (await import('./pixel-blast-renderer')).createPixelRenderer(...args),
  });
  if (!mounted) return;

  const { canvas, getSize, place, renderer } = mounted;
  const setCovered = playWhileVisible(canvas, renderer.setRunning);
  if (isEconomical) restDuringScroll(renderer.setScrolling);

  let isCovered = false;
  const covers = canvas.closest('.home-container')?.querySelectorAll('[data-pixel-cover]') ?? [];
  watchCovers(canvas, covers, (covered) => {
    isCovered = covered;
    // A paused canvas behind the opaque section still costs compositing.
    canvas.parentElement?.toggleAttribute('data-pixel-occluded', covered);
    setCovered(covered);
  });

  window.addEventListener('pointerdown', ({ clientX, clientY }) => {
    if (reducedMotion.matches || isCovered) return;
    const { bottom, height, left, right, top, width } = canvas.getBoundingClientRect();
    if (clientX < left || clientX > right || clientY < top || clientY > bottom) return;

    const size = getSize();
    renderer.addRipple(
      (clientX - left) * size.width / Math.max(width, 1),
      (bottom - clientY) * size.height / Math.max(height, 1),
    );
  }, { passive: true });

  canvas.dataset.pixelRenderer = place;
}
