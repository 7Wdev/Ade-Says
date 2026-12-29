import { createPixelPlayback, type Viewport } from './pixel-blast-playback';
import { createPixelScene, getPixelContext } from './pixel-blast-scene';

export type PixelWorkerMessage =
  | { type: 'start'; canvas: OffscreenCanvas; economy: boolean; timeOffset: number; viewport: Viewport }
  | { type: 'resize'; viewport: Viewport }
  | { type: 'playback'; running: boolean }
  | { type: 'scrolling'; active: boolean }
  | { type: 'pointer'; x: number; y: number };

let playback: ReturnType<typeof createPixelPlayback> | undefined;

self.onmessage = async ({ data }: MessageEvent<PixelWorkerMessage>) => {
  switch (data.type) {
    case 'start': {
      const { canvas, economy, viewport, timeOffset } = data;
      const gl = typeof requestAnimationFrame === 'function' && getPixelContext(canvas);
      const scene = gl ? await createPixelScene(canvas, gl) : undefined;
      if (!scene) {
        self.postMessage('unavailable');
        return;
      }
      playback = createPixelPlayback(scene, timeOffset, economy);
      playback.resize(viewport);
      self.postMessage('ready');
      break;
    }
    case 'playback':
      playback?.setRunning(data.running);
      break;
    case 'scrolling':
      playback?.setScrolling(data.active);
      break;
    case 'resize':
      playback?.resize(data.viewport);
      break;
    case 'pointer':
      playback?.pointer(data.x, data.y);
      break;
  }
};

self.postMessage('loaded');
