import { createPixelPlayback, type PixelOptions } from './pixel-blast-playback';
import { createPixelScene } from './pixel-blast-scene';

export async function createPixelRenderer(canvas: HTMLCanvasElement | OffscreenCanvas, options: PixelOptions) {
  const scene = await createPixelScene(canvas);
  if (scene) return createPixelPlayback(scene, options);
}
