const DRAW_TIMEOUT_MS = 4_000;

function waitUntilReady(worker: Worker) {
  return new Promise<boolean>((resolve) => {
    let timeout = 0;
    const finish = (isReady: boolean) => {
      window.clearTimeout(timeout);
      resolve(isReady);
    };
    worker.onmessage = ({ data }: MessageEvent) => {
      // Only drawing has a deadline. The file itself may take long on a slow connection.
      if (data === 'loaded') timeout = window.setTimeout(finish, DRAW_TIMEOUT_MS, false);
      else finish(data === 'ready');
    };
    worker.onerror = () => finish(false);
  });
}

/** Moves a canvas into a worker. Returns nothing if unsupported, and throws if the worker cannot draw. */
export async function startCanvasWorker(
  canvas: HTMLCanvasElement,
  createWorker: () => Worker,
  start: object,
): Promise<Worker | undefined> {
  if (typeof Worker === 'undefined' || typeof canvas.transferControlToOffscreen !== 'function') return;

  let worker: Worker | undefined;
  let isTransferred = false;
  try {
    worker = createWorker();
    const offscreen = canvas.transferControlToOffscreen();
    isTransferred = true;
    const ready = waitUntilReady(worker);
    worker.postMessage({ ...start, canvas: offscreen }, [offscreen]);
    if (await ready) return worker;
  } catch {
    // Some WebKit versions have no WebGL in workers.
  }
  worker?.terminate();
  if (isTransferred) throw new Error('The worker could not render on the transferred canvas.');
}
