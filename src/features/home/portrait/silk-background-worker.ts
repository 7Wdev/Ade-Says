import { createSilkRenderer, type SilkOptions, type SilkSize } from './silk-renderer';

export type SilkWorkerMessage =
  | { type: 'start'; canvas: OffscreenCanvas; options: SilkOptions; size: SilkSize }
  | { type: 'resize'; size: SilkSize }
  | { type: 'playback'; running: boolean };

let renderer: ReturnType<typeof createSilkRenderer>;

self.onmessage = ({ data }: MessageEvent<SilkWorkerMessage>) => {
  switch (data.type) {
    case 'start':
      renderer = typeof requestAnimationFrame === 'function'
        ? createSilkRenderer(data.canvas, data.options)
        : undefined;
      renderer?.resize(data.size);
      self.postMessage(renderer ? 'ready' : 'unavailable');
      break;
    case 'resize':
      renderer?.resize(data.size);
      break;
    case 'playback':
      renderer?.setRunning(data.running);
      break;
  }
};

self.postMessage('loaded');
