import { RIPPLE_LIFETIME } from './pixel-blast-field.ts';
import type { createPixelScene } from './pixel-blast-scene';

const FRAME_MS = 1000 / 30;
/** Without a ripple only a few of the squares change per frame, so half the rate looks the same. */
const CALM_FRAME_MS = 1000 / 15;
const TIMESTAMP_TOLERANCE_MS = 1;
const MAX_CLICKS = 10;

export type Viewport = { width: number; height: number; dpr: number };

/**
 * Owns animation time and the ripple ring buffer in either execution environment. The economy mode
 * leaves a phone's graphics processor to the page: it draws less often and rests during a scroll.
 */
export function createPixelPlayback(
  scene: NonNullable<Awaited<ReturnType<typeof createPixelScene>>>,
  timeOffset: number,
  economy = false,
) {
  const positions = new Float32Array(MAX_CLICKS * 2).fill(-1);
  const times = new Float32Array(MAX_CLICKS);
  let nextClick = 0;
  let frame = 0;
  let elapsed = 0;
  let lastRender = 0;
  let nextRender = 0;
  let lastRipple = -Infinity;
  let running = false;
  let scrolling = false;
  let animating = false;

  const isCalm = () => economy && elapsed - lastRipple > RIPPLE_LIFETIME;

  const draw = () => scene.draw(timeOffset + elapsed, { positions, times });

  const render = (now: number) => {
    if (!animating) return;
    if (now + TIMESTAMP_TOLERANCE_MS >= nextRender) {
      // Keep the original cadence across rounded frame timestamps. After a
      // long frame, restart the schedule instead of replaying missed frames.
      const interval = isCalm() ? CALM_FRAME_MS : FRAME_MS;
      nextRender = (now - nextRender >= interval / 2 ? now : nextRender) + interval;
      elapsed += (now - lastRender) / 2000;
      lastRender = now;
      draw();
    }
    updateAnimating();
    if (animating) frame = requestAnimationFrame(render);
  };

  // A ripple that began with the swipe finishes before the background rests.
  const updateAnimating = () => {
    const next = running && !(scrolling && isCalm());
    if (animating === next) return;
    animating = next;
    if (animating) {
      lastRender = performance.now();
      nextRender = lastRender + FRAME_MS;
      frame = requestAnimationFrame(render);
    } else {
      cancelAnimationFrame(frame);
    }
  };

  const setRunning = (nextRunning: boolean) => {
    running = nextRunning;
    updateAnimating();
  };

  return {
    setRunning,
    setScrolling(nextScrolling: boolean) {
      scrolling = nextScrolling;
      updateAnimating();
    },
    resize({ width, height, dpr }: Viewport) {
      if (scene.resize(width, height, dpr)) draw();
    },
    pointer(x: number, y: number) {
      positions[nextClick * 2] = x;
      positions[nextClick * 2 + 1] = y;
      times[nextClick] = timeOffset + elapsed;
      nextClick = (nextClick + 1) % MAX_CLICKS;
      lastRipple = elapsed;
      // Answer the touch on the next frame instead of finishing a calm interval.
      nextRender = Math.min(nextRender, lastRender + FRAME_MS);
      updateAnimating();
    },
    dispose() {
      setRunning(false);
      scene.dispose();
    },
  };
}
