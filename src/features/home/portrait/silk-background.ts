import { mountCanvasRenderer, type CanvasRenderer } from '../canvas/canvas-renderer';
import { playWhileVisible } from '../canvas/play-while-visible';

const MAX_DPR = 1.35;

/** Mounts the green cloth behind the portrait. */
export async function mountSilkBackground(element: HTMLCanvasElement) {
  const mounted = await mountCanvasRenderer<CanvasRenderer, undefined>(element, {
    options: undefined,
    methods: ['resize', 'setRunning'],
    getMaxDpr: () => MAX_DPR,
    createWorker: () => new Worker(new URL('./silk-background-worker.ts', import.meta.url), { type: 'module' }),
    createLocal: async (canvas) => (await import('./silk-renderer')).createSilkRenderer(canvas),
  });
  if (!mounted) return;

  const { canvas, place, renderer } = mounted;
  playWhileVisible(canvas.closest('.developer-bio-image') ?? canvas, renderer.setRunning);
  canvas.dataset.silkRenderer = place;
}
