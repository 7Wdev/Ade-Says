/** Moves a canvas into a worker. Returns nothing if unsupported, and throws if the worker cannot draw. */
export async function startCanvasWorker(
  canvas: HTMLCanvasElement,
  createWorker: () => Worker,
  start: (offscreen: OffscreenCanvas) => object,
): Promise<Worker | undefined> {
  if (typeof Worker === 'undefined' || typeof canvas.transferControlToOffscreen !== 'function') return;

  let worker: Worker | undefined;
  let transferred = false;
  try {
    const renderer = createWorker();
    worker = renderer;
    const offscreen = canvas.transferControlToOffscreen();
    transferred = true;
    const ready = await new Promise<boolean>((resolve) => {
      let timeout = 0;
      const finish = (drawing: boolean) => {
        window.clearTimeout(timeout);
        resolve(drawing);
      };
      renderer.onmessage = ({ data }: MessageEvent) => {
        // Only drawing has a deadline. The file itself may take long on a slow connection.
        if (data === 'loaded') timeout = window.setTimeout(finish, 4_000, false);
        else finish(data === 'ready');
      };
      renderer.onerror = () => finish(false);
      renderer.postMessage(start(offscreen), [offscreen]);
    });
    if (ready) return renderer;
  } catch {
    // Some WebKit versions have no WebGL in workers.
  }
  worker?.terminate();
  if (transferred) throw new Error('The worker could not render on the transferred canvas.');
}
