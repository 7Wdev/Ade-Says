/**
 * Moves a canvas into a render worker. The worker posts `loaded` once its file runs, then `ready` or
 * `unavailable` in answer to the start message. Returns nothing when the browser lacks the APIs, and throws
 * when the worker cannot draw, because the page can no longer use a transferred canvas.
 */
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
        // Only drawing has a deadline. On a slow connection the file alone can take longer than that,
        // and giving up on it would leave the drawing to the main thread for the whole visit.
        if (data === 'loaded') timeout = window.setTimeout(finish, 4_000, false);
        else finish(data === 'ready');
      };
      renderer.onerror = () => finish(false);
      renderer.postMessage(start(offscreen), [offscreen]);
    });
    if (ready) return renderer;
  } catch {
    // Some WebKit versions expose canvas transfer without worker WebGL support.
  }
  worker?.terminate();
  if (transferred) throw new Error('The worker could not render on the transferred canvas.');
}
