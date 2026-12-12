import type { createPixelScene } from './pixel-blast-scene';

const FRAME_MS = 1000 / 30;
const TIMESTAMP_TOLERANCE_MS = 1;
const MAX_CLICKS = 10;

export type Viewport = { width: number; height: number; dpr: number };

/** Owns animation time and the ripple ring buffer in either execution environment. */
export function createPixelPlayback(scene: NonNullable<Awaited<ReturnType<typeof createPixelScene>>>, timeOffset: number) {
  const positions = new Float32Array(MAX_CLICKS * 2).fill(-1);
  const times = new Float32Array(MAX_CLICKS);
  const clicks = { positions, times };
  let clicksChanged = true;
  let nextClick = 0;
  let frame = 0;
  let elapsed = 0;
  let lastRender = 0;
  let nextRender = 0;
  let running = false;

  const draw = () => {
    scene.draw(timeOffset + elapsed, clicksChanged ? clicks : undefined);
    clicksChanged = false;
  };

  const render = (now: number) => {
    if (!running) return;
    if (now + TIMESTAMP_TOLERANCE_MS >= nextRender) {
      // Keep the original cadence across rounded frame timestamps. After a
      // long frame, restart the schedule instead of replaying missed frames.
      nextRender = (now - nextRender >= FRAME_MS / 2 ? now : nextRender) + FRAME_MS;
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
      nextRender = lastRender + FRAME_MS;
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
      nextClick = (nextClick + 1) % MAX_CLICKS;
      clicksChanged = true;
    },
    dispose() {
      setRunning(false);
      scene.dispose();
    },
  };
}
