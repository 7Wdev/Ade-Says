import '@m3e/web/divider';
import { steadyImages } from '../../../lib/client/steady-image';
import { scheduleHomeWarmup } from './home-warmup';
import { connectVisibleHomeEffect } from './visible-home-effect';

function preparePortrait() {
  const canvas = document.querySelector<HTMLCanvasElement>('[data-portrait-silk]');
  const portrait = canvas?.closest('.developer-bio-image');
  if (canvas && portrait) {
    connectVisibleHomeEffect(portrait, () => import('../lib/silk-background'), ({ mountSilkBackground }) => {
      void mountSilkBackground(canvas, {
        color: '#34A853',
        noiseIntensity: 0.7,
        rotation: 30,
        scale: 2,
        speed: 4,
      }).then((cleanup) => {
        window.addEventListener('pagehide', (event) => {
          if (!event.persisted) cleanup?.();
        });
      });
    }, { connectEarly: true });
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

/** The outlines share one cached file. Request it once the hero no longer needs the bandwidth. */
function prepareFooter() {
  const footer = document.querySelector('.home-footer');
  if (!footer) return;
  const showShapes = () => {
    for (const shape of footer.querySelectorAll<SVGUseElement>('use[data-href]')) {
      shape.setAttribute('href', shape.dataset.href!);
      shape.removeAttribute('data-href');
    }
  };
  connectVisibleHomeEffect(footer, async () => undefined, showShapes);
  scheduleHomeWarmup(showShapes);
}

/** Share one startup module while keeping each rendering engine independently deferred. */
export function prepareHomeEffects() {
  preparePortrait();
  prepareClock();
  prepareFooter();
  steadyImages(document.querySelector('.home-editorial-section'));
  scheduleHomeWarmup(() => {
    for (const image of document.querySelectorAll<HTMLImageElement>('.home-container img[loading="lazy"]')) {
      image.loading = 'eager';
    }
  });
}
