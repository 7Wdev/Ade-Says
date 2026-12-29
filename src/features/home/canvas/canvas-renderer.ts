import { onResize } from '@/lib/client/observe';
import { startCanvasWorker } from './canvas-worker';

/** Size in device pixels. */
export type CanvasSize = { width: number; height: number; dpr: number };

export type CanvasRenderer = {
  resize(size: CanvasSize): void;
  setRunning(isRunning: boolean): void;
};

export type StartMessage<Options> = { canvas: OffscreenCanvas; options: Options; size: CanvasSize };
export type CallMessage = { method: string; args: unknown[] };

type RendererSetup<Renderer, Options> = {
  options: Options;
  /** Every method the page calls on the renderer. */
  methods: readonly (keyof Renderer & string)[];
  getMaxDpr(): number;
  createWorker(): Worker;
  createLocal(canvas: HTMLCanvasElement, options: Options): Promise<Renderer | undefined>;
};

function measureCanvas(canvas: HTMLCanvasElement, maxDpr: number): CanvasSize {
  const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  return {
    dpr,
    width: Math.max(1, Math.round(canvas.clientWidth * dpr)),
    height: Math.max(1, Math.round(canvas.clientHeight * dpr)),
  };
}

function connectWorker<Renderer extends CanvasRenderer>(worker: Worker, methods: readonly string[]) {
  return Object.fromEntries(methods.map((method) => [
    method,
    (...args: unknown[]) => worker.postMessage({ method, args } satisfies CallMessage),
  ])) as unknown as Renderer;
}

/** Draws in a worker, so it cannot interrupt a scroll, or on the page where that is not possible. */
export async function mountCanvasRenderer<Renderer extends CanvasRenderer, Options>(
  canvas: HTMLCanvasElement,
  { options, methods, getMaxDpr, createWorker, createLocal }: RendererSetup<Renderer, Options>,
) {
  let target = canvas;
  let size = measureCanvas(target, getMaxDpr());
  let renderer: Renderer | undefined;
  try {
    const worker = await startCanvasWorker(target, createWorker, { options, size });
    renderer = worker && connectWorker<Renderer>(worker, methods);
  } catch {
    // A transferred canvas cannot come back, so continue on a copy.
    target = canvas.cloneNode() as HTMLCanvasElement;
    canvas.replaceWith(target);
  }

  const place = renderer ? 'worker' : 'main';
  if (!renderer) {
    renderer = await createLocal(target, options);
    renderer?.resize(size);
  }
  if (!renderer) return;

  const { resize } = renderer;
  const updateSize = () => {
    const next = measureCanvas(target, getMaxDpr());
    if (next.width === size.width && next.height === size.height && next.dpr === size.dpr) return;
    size = next;
    resize(size);
  };
  updateSize();
  onResize(target, updateSize);

  return { canvas: target, renderer, place, getSize: () => size };
}
