import { onPageCovered } from '../../../lib/client/page-cover';
import { startCanvasWorker } from './canvas-worker';
import type { Viewport } from './pixel-blast-playback';
import type { PixelWorkerMessage } from './pixel-blast-worker';

/** A momentum scroll reports positions every frame. This much silence means that it has stopped. */
const SCROLL_REST_MS = 140;

type Renderer = {
  resize(viewport: Viewport): void;
  setRunning(running: boolean): void;
  setScrolling(active: boolean): void;
  pointer(x: number, y: number): void;
  dispose(): void;
};

async function startWorker(
  canvas: HTMLCanvasElement,
  viewport: Viewport,
  timeOffset: number,
  economy: boolean,
): Promise<Renderer | undefined> {
  const worker = await startCanvasWorker(
    canvas,
    () => new Worker(new URL('./pixel-blast-worker.ts', import.meta.url), { type: 'module' }),
    (offscreen) => ({ type: 'start', canvas: offscreen, economy, timeOffset, viewport }) satisfies PixelWorkerMessage,
  );
  if (!worker) return;

  const send = (data: PixelWorkerMessage) => worker.postMessage(data);
  return {
    resize: (nextViewport) => send({ type: 'resize', viewport: nextViewport }),
    setRunning: (running) => send({ type: 'playback', running }),
    setScrolling: (active) => send({ type: 'scrolling', active }),
    pointer: (x, y) => send({ type: 'pointer', x, y }),
    dispose: () => worker.terminate(),
  };
}

async function startLocal(canvas: HTMLCanvasElement, timeOffset: number, economy: boolean) {
  const [{ createPixelPlayback }, { createPixelScene, getPixelContext }] = await Promise.all([
    import('./pixel-blast-playback'),
    import('./pixel-blast-scene'),
  ]);
  const gl = getPixelContext(canvas);
  const scene = gl ? await createPixelScene(canvas, gl) : undefined;
  if (scene) return createPixelPlayback(scene, timeOffset, economy);
}

/** Bridges DOM measurements, visibility, and pointer input to the pixel renderer. */
export async function mountPixelBlast(canvas: HTMLCanvasElement) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const mobile = window.matchMedia('(max-width: 768px)');
  const economy = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  const timeOffset = Math.random() * 1000;
  let isIntersecting = true;
  let covered = false;
  let menuCovers = false;
  let scrollTimer = 0;
  let visibilityFrame = 0;
  let viewport: Viewport;
  let target = canvas;
  const covers = canvas.closest('.home-container')?.querySelectorAll<HTMLElement>('[data-pixel-cover]') ?? [];
  const nearbyCovers = new Set<Element>();
  const surface = canvas.parentElement;

  const measure = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, mobile.matches ? 1 : 1.35);
    return {
      dpr,
      width: Math.max(1, Math.round(target.clientWidth * dpr)),
      height: Math.max(1, Math.round(target.clientHeight * dpr)),
    };
  };

  let renderer: Renderer | undefined;
  try {
    renderer = await startWorker(target, measure(), timeOffset, economy);
  } catch {
    target = canvas.cloneNode() as HTMLCanvasElement;
    canvas.replaceWith(target);
  }
  const renderMode = renderer ? 'worker' : 'main';
  renderer ??= await startLocal(target, timeOffset, economy);
  if (!renderer) return;
  const activeRenderer = renderer;

  const resize = () => {
    const next = measure();
    if (viewport && viewport.width === next.width && viewport.height === next.height && viewport.dpr === next.dpr) return;
    viewport = next;
    activeRenderer.resize(viewport);
  };
  const syncPlayback = () => activeRenderer.setRunning(
    !reducedMotion.matches && !document.hidden && isIntersecting && !covered && !menuCovers,
  );
  const updateCover = () => {
    visibilityFrame = 0;
    if (!nearbyCovers.size && !covered) return;
    const viewport = document.documentElement;
    const pixelBounds = target.getBoundingClientRect();
    let nextCovered = false;
    for (const cover of nearbyCovers) {
      const bounds = cover.getBoundingClientRect();
      if (bounds.top <= Math.max(pixelBounds.top, 0)
          && bounds.bottom >= Math.min(pixelBounds.bottom, viewport.clientHeight)
          && bounds.left <= Math.max(pixelBounds.left, 0)
          && bounds.right >= Math.min(pixelBounds.right, viewport.clientWidth)
          && getComputedStyle(cover).opacity === '1') {
        nextCovered = true;
        break;
      }
    }
    if (nextCovered === covered) return;
    covered = nextCovered;
    // A paused WebGL canvas can still be composited behind the opaque section.
    surface?.toggleAttribute('data-pixel-occluded', covered);
    syncPlayback();
  };
  const scheduleCoverUpdate = () => { visibilityFrame ||= window.requestAnimationFrame(updateCover); };
  // A single delivery can include both an exit and an entry during a fast scroll.
  const trackCovers = () => {
    if (nearbyCovers.size) window.addEventListener('scroll', scheduleCoverUpdate, { passive: true });
    else window.removeEventListener('scroll', scheduleCoverUpdate);
    scheduleCoverUpdate();
  };
  // Drawing the page's next rows and drawing this canvas share one graphics queue on a phone.
  const restDuringScroll = () => {
    if (scrollTimer) window.clearTimeout(scrollTimer);
    else activeRenderer.setScrolling(true);
    scrollTimer = window.setTimeout(() => {
      scrollTimer = 0;
      activeRenderer.setScrolling(false);
    }, SCROLL_REST_MS);
  };
  const pointer = (event: PointerEvent) => {
    if (reducedMotion.matches || covered) return;
    const rect = target.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) return;

    activeRenderer.pointer(
      (event.clientX - rect.left) * viewport.width / Math.max(rect.width, 1),
      (rect.bottom - event.clientY) * viewport.height / Math.max(rect.height, 1),
    );
  };

  resize();
  const sizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
  sizeObserver?.observe(target);
  const intersectionObserver = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([entry]) => {
    isIntersecting = entry.isIntersecting;
    syncPlayback();
  });
  intersectionObserver?.observe(target);
  window.addEventListener('resize', resize);
  window.addEventListener('pointerdown', pointer, { passive: true });
  if (economy) window.addEventListener('scroll', restDuringScroll, { passive: true });
  const stopMenuUpdates = onPageCovered((nextCovered) => {
    menuCovers = nextCovered;
    syncPlayback();
  });
  let coverObserver: IntersectionObserver | undefined;
  if (covers.length) {
    if (typeof IntersectionObserver === 'undefined') {
      covers.forEach(cover => nearbyCovers.add(cover));
      trackCovers();
    } else {
      coverObserver = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) nearbyCovers.add(entry.target);
          else nearbyCovers.delete(entry.target);
        }
        trackCovers();
      }, { rootMargin: '256px 0px' });
      covers.forEach(cover => coverObserver?.observe(cover));
    }
    window.addEventListener('resize', scheduleCoverUpdate);
    window.addEventListener('pageshow', scheduleCoverUpdate);
    covers.forEach(cover => cover.addEventListener('animationend', scheduleCoverUpdate));
    scheduleCoverUpdate();
  }
  document.addEventListener('visibilitychange', syncPlayback);
  reducedMotion.addEventListener('change', syncPlayback);
  syncPlayback();
  target.dataset.pixelRenderer = renderMode;

  return () => {
    sizeObserver?.disconnect();
    intersectionObserver?.disconnect();
    coverObserver?.disconnect();
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointerdown', pointer);
    window.removeEventListener('scroll', restDuringScroll);
    window.clearTimeout(scrollTimer);
    stopMenuUpdates();
    window.cancelAnimationFrame(visibilityFrame);
    window.removeEventListener('scroll', scheduleCoverUpdate);
    window.removeEventListener('resize', scheduleCoverUpdate);
    window.removeEventListener('pageshow', scheduleCoverUpdate);
    covers.forEach(cover => cover.removeEventListener('animationend', scheduleCoverUpdate));
    surface?.removeAttribute('data-pixel-occluded');
    document.removeEventListener('visibilitychange', syncPlayback);
    reducedMotion.removeEventListener('change', syncPlayback);
    activeRenderer.dispose();
  };
}
