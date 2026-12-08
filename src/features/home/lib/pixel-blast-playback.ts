import { PIXEL_BLAST_FRAME_MS, PIXEL_BLAST_MAX_CLICKS, type createPixelScene } from './pixel-blast-scene';

export type Viewport = { width: number; height: number; dpr: number };

/** Owns animation time and the ripple ring buffer in either execution environment. */
export function createPixelPlayback(scene: NonNullable<Awaited<ReturnType<typeof createPixelScene>>>, timeOffset: number) {
  const positions = new Float32Array(PIXEL_BLAST_MAX_CLICKS * 2).fill(-1);
  const times = new Float32Array(PIXEL_BLAST_MAX_CLICKS);
  let nextClick = 0;
  let frame = 0;
  let elapsed = 0;
  let lastRender = 0;
  let running = false;

  const draw = () => scene.draw(timeOffset + elapsed, positions, times);

  const render = (now: number) => {
    if (!running) return;
    if (now - lastRender >= PIXEL_BLAST_FRAME_MS) {
      elapsed += (now - lastRender) / 2000;
      lastRender = now;
      draw();
    }
    frame = requestAnimationFrame(render);
  };

  const setRunning = (nextRunning: boolean) => {
    if (running === nextRunning) return;
    running = nextRunning;
    if (running) {
      lastRender = performance.now();
      frame = requestAnimationFrame(render);
    } else {
      cancelAnimationFrame(frame);
    }
  };

  return {
    setRunning,
    resize({ width, height, dpr }: Viewport) {
      if (scene.resize(width, height, dpr)) draw();
    },
    pointer(x: number, y: number) {
      positions[nextClick * 2] = x;
      positions[nextClick * 2 + 1] = y;
      times[nextClick] = timeOffset + elapsed;
      nextClick = (nextClick + 1) % PIXEL_BLAST_MAX_CLICKS;
    },
    dispose() {
      setRunning(false);
      scene.dispose();
    },
  };
}
