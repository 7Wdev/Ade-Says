import '@m3e/web/divider';
import { whenNear } from '@/lib/client/observe';
import { steadyImages } from '@/lib/client/steady-image';
import { scheduleHomeWarmup } from './home-warmup';
import { connectVisibleEffect, START_MARGIN } from './visible-effect';

function preparePortrait() {
  const canvas = document.querySelector<HTMLCanvasElement>('[data-portrait-silk]');
  const portrait = canvas?.closest('.developer-bio-image');
  if (!canvas || !portrait) return;

  connectVisibleEffect(portrait, {
    load: () => import('./portrait/silk-background'),
    start: ({ mountSilkBackground }) => mountSilkBackground(canvas),
    startsEarly: true,
  });
}

function prepareClock() {
  const section = document.querySelector('.home-clock-section');
  const clock = section?.querySelector('time');
  if (!section || !clock) return;

  connectVisibleEffect(section, {
    load: () => import('./clock/analogue-clock'),
    start: ({ connectAnalogueClock }) => connectAnalogueClock(clock),
  });
}

function prepareFooter() {
  const footer = document.querySelector('.home-footer');
  if (!footer) return;

  const showShapes = () => {
    for (const shape of footer.querySelectorAll<SVGUseElement>('use[data-href]')) {
      shape.setAttribute('href', shape.dataset.href!);
      shape.removeAttribute('data-href');
    }
  };
  whenNear(footer, showShapes, { rootMargin: START_MARGIN });
  scheduleHomeWarmup(showShapes);
}

function loadRemainingImages() {
  for (const image of document.querySelectorAll<HTMLImageElement>('.home-container img[loading="lazy"]')) {
    image.loading = 'eager';
  }
}

export function prepareHomeEffects() {
  preparePortrait();
  prepareClock();
  prepareFooter();
  steadyImages(document.querySelector('.home-editorial-section'));
  scheduleHomeWarmup(loadRemainingImages);
}
