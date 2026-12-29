import type { CallMessage, CanvasRenderer, StartMessage } from './canvas-renderer';

/** The worker's side of `mountCanvasRenderer`. */
export function serveRenderer<Options>(
  createRenderer: (
    canvas: OffscreenCanvas,
    options: Options,
  ) => CanvasRenderer | undefined | Promise<CanvasRenderer | undefined>,
) {
  let renderer: CanvasRenderer | undefined;

  self.onmessage = async ({ data }: MessageEvent<StartMessage<Options> | CallMessage>) => {
    if ('method' in data) {
      (renderer as unknown as Record<string, (...args: unknown[]) => void> | undefined)?.[data.method](...data.args);
      return;
    }

    if (typeof requestAnimationFrame === 'function') renderer = await createRenderer(data.canvas, data.options);
    renderer?.resize(data.size);
    self.postMessage(renderer ? 'ready' : 'unavailable');
  };

  self.postMessage('loaded');
}
