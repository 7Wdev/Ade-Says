import type { CanvasRenderer, CanvasSize } from '../canvas/canvas-renderer';
import { RIPPLE_LIFETIME } from './pixel-blast-field.ts';
import type { PixelScene } from './pixel-blast-scene';

const FRAME_MS = 1000 / 30;
/** Without a ripple only a few squares change, so half the rate looks the same. */
const CALM_FRAME_MS = 1000 / 15;
const TIMESTAMP_TOLERANCE_MS = 1;
const MAX_RIPPLES = 10;

export type PixelOptions = {
  /** For phones: draws less often and rests during a scroll. */
  isEconomical: boolean;
  timeOffset: number;
};

export type PixelRenderer = CanvasRenderer & {
  setScrolling(isScrolling: boolean): void;
  /** Starts a ripple at a point on the canvas, counted from the bottom left. */
  addRipple(x: number, y: number): void;
};

export function createPixelPlayback(scene: PixelScene, { isEconomical, timeOffset }: PixelOptions): PixelRenderer {
  const positions = new Float32Array(MAX_RIPPLES * 2).fill(-1);
  const times = new Float32Array(MAX_RIPPLES);
  let nextRipple = 0;
  let lastRippleAt = -Infinity;

  let isRunning = false;
  let isScrolling = false;
  let isAnimating = false;
  let frame = 0;
  let elapsed = 0;
  let lastDrawAt = 0;
  let nextDrawAt = 0;

  const isCalm = () => isEconomical && elapsed - lastRippleAt > RIPPLE_LIFETIME;
  const draw = () => scene.draw(timeOffset + elapsed, { positions, times });

  const render = (now: number) => {
    if (!isAnimating) return;

    if (now + TIMESTAMP_TOLERANCE_MS >= nextDrawAt) {
      const interval = isCalm() ? CALM_FRAME_MS : FRAME_MS;
      const isLate = now - nextDrawAt >= interval / 2;
      // After a long frame, restart the schedule instead of catching up.
      nextDrawAt = (isLate ? now : nextDrawAt) + interval;
      elapsed += (now - lastDrawAt) / 2000;
      lastDrawAt = now;
      draw();
    }
    updateAnimating();
    if (isAnimating) frame = requestAnimationFrame(render);
  };

  const updateAnimating = () => {
    // A ripple that began with the swipe may finish.
    const shouldAnimate = isRunning && !(isScrolling && isCalm());
    if (isAnimating === shouldAnimate) return;

    isAnimating = shouldAnimate;
    if (isAnimating) {
      lastDrawAt = performance.now();
      nextDrawAt = lastDrawAt + FRAME_MS;
      frame = requestAnimationFrame(render);
    } else {
      cancelAnimationFrame(frame);
    }
  };

  return {
    setRunning(nextRunning) {
      isRunning = nextRunning;
      updateAnimating();
    },
    setScrolling(nextScrolling) {
      isScrolling = nextScrolling;
      updateAnimating();
    },
    resize(size: CanvasSize) {
      if (scene.resize(size)) draw();
    },
    addRipple(x, y) {
      positions[nextRipple * 2] = x;
      positions[nextRipple * 2 + 1] = y;
      times[nextRipple] = timeOffset + elapsed;
      nextRipple = (nextRipple + 1) % MAX_RIPPLES;
      lastRippleAt = elapsed;
      nextDrawAt = Math.min(nextDrawAt, lastDrawAt + FRAME_MS);
      updateAnimating();
    },
  };
}
