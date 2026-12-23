import { onPageCovered } from '../../../lib/client/page-cover';
import { startCanvasWorker } from './canvas-worker';
import type { SilkWorkerMessage } from './silk-background-worker';
import type { SilkOptions, SilkSize } from './silk-renderer';

type Renderer = {
  resize(size: SilkSize): void;
  setRunning(running: boolean): void;
  dispose(): void;
};

async function startWorker(canvas: HTMLCanvasElement, options: SilkOptions, size: SilkSize): Promise<Renderer | undefined> {
  const worker = await startCanvasWorker(
    canvas,
    () => new Worker(new URL('./silk-background-worker.ts', import.meta.url), { type: 'module' }),
    (offscreen) => ({ type: 'start', canvas: offscreen, options, size }) satisfies SilkWorkerMessage,
  );
  if (!worker) return;

  const send = (data: SilkWorkerMessage) => worker.postMessage(data);
  return {
    resize: (nextSize) => send({ type: 'resize', size: nextSize }),
    setRunning: (running) => send({ type: 'playback', running }),
    dispose: () => worker.terminate(),
  };
}

/**
 * Renders the silk texture on an HTML canvas so CSS can mask it independently of the portrait SVG.
 * A worker draws it, so compiling the shader and drawing 60 frames a second cannot interrupt a scroll.
 */
export async function mountSilkBackground(canvas: HTMLCanvasElement, options: SilkOptions) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let target = canvas;
  let visible = typeof IntersectionObserver === 'undefined';
  let menuCovers = false;

  const measure = (): SilkSize => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.35);
    return {
      width: Math.max(1, Math.round(target.clientWidth * dpr)),
      height: Math.max(1, Math.round(target.clientHeight * dpr)),
    };
  };

  let renderer: Renderer | undefined;
  try {
    renderer = await startWorker(target, options, measure());
  } catch {
    target = canvas.cloneNode() as HTMLCanvasElement;
    canvas.replaceWith(target);
  }
  const renderMode = renderer ? 'worker' : 'main';
  renderer ??= await import('./silk-renderer').then(({ createSilkRenderer }) => createSilkRenderer(target, options));
  if (!renderer) return;
  const activeRenderer = renderer;

  let size: SilkSize | undefined;
  const resize = () => {
    const next = measure();
    if (size && size.width === next.width && size.height === next.height) return;
    size = next;
    activeRenderer.resize(next);
  };
  const updatePlayback = () => activeRenderer.setRunning(
    visible && !menuCovers && !document.hidden && !reducedMotion.matches,
  );

  resize();
  const resizeObserver = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
  resizeObserver?.observe(target);
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', updatePlayback);
  reducedMotion.addEventListener('change', updatePlayback);
  const stopMenuUpdates = onPageCovered((covered) => {
    menuCovers = covered;
    updatePlayback();
  });

  const intersectionObserver = typeof IntersectionObserver === 'undefined'
    ? null
    : new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      updatePlayback();
    });
  intersectionObserver?.observe(target.closest('.developer-bio-image') ?? target);
  updatePlayback();
  target.dataset.silkRenderer = renderMode;

  return () => {
    resizeObserver?.disconnect();
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', updatePlayback);
    reducedMotion.removeEventListener('change', updatePlayback);
    intersectionObserver?.disconnect();
    stopMenuUpdates();
    activeRenderer.dispose();
  };
}
