import '@m3e/web/divider';
import { scheduleHomeWarmup } from './home-warmup';
import { connectVisibleHomeEffect } from './visible-home-effect';

function preparePortrait() {
  const canvas = document.querySelector<HTMLCanvasElement>('[data-portrait-silk]');
  const portrait = canvas?.closest('.developer-bio-image');
  if (canvas && portrait) {
    connectVisibleHomeEffect(portrait, () => import('../lib/silk-background'), ({ mountSilkBackground }) => {
      const cleanup = mountSilkBackground(canvas, {
        color: '#34A853',
        noiseIntensity: 0.7,
        rotation: 30,
        scale: 2,
        speed: 4,
      });
      if (cleanup) {
        window.addEventListener('pagehide', (event) => {
          if (!event.persisted) cleanup();
        });
      }
    });
  }
}

function prepareClock() {
  const section = document.querySelector('.home-clock-section');
  const clock = section?.querySelector('time');
  if (section && clock) {
    connectVisibleHomeEffect(section, () => import('../lib/analogue-clock'), ({ connectAnalogueClock }) => {
      connectAnalogueClock(clock);
    });
  }
}

function prepareFooter() {
  const footer = document.querySelector('.home-footer');
  if (footer) connectVisibleHomeEffect(footer, () => import('@m3e/web/shape'), () => undefined);
}

/** Share one startup module while keeping each rendering engine independently deferred. */
export function prepareHomeEffects() {
  preparePortrait();
  prepareClock();
  prepareFooter();
  scheduleHomeWarmup(() => {
    for (const image of document.querySelectorAll<HTMLImageElement>('.home-container img[loading="lazy"]')) {
      image.loading = 'eager';
    }
  });
}
