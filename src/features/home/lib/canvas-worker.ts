/**
 * Moves a canvas into a render worker. Returns nothing when the browser lacks the APIs, and throws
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
      const timeout = window.setTimeout(() => resolve(false), 4_000);
      renderer.onmessage = ({ data }: MessageEvent) => {
        window.clearTimeout(timeout);
        resolve(data === 'ready');
      };
      renderer.onerror = () => {
        window.clearTimeout(timeout);
        resolve(false);
      };
      renderer.postMessage(start(offscreen), [offscreen]);
    });
    if (ready) return renderer;
  } catch {
    // Some WebKit versions expose canvas transfer without worker WebGL support.
  }
  worker?.terminate();
  if (transferred) throw new Error('The worker could not render on the transferred canvas.');
}
