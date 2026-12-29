import { onPageActivated } from '../../../lib/client/page-activation';

/** Lets the hero paint before asking for anything below the fold. */
export function scheduleHomeWarmup(warm: () => void) {
  const afterLoad = () => {
    window.setTimeout(() => {
      if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(warm, { timeout: 1200 });
      else warm();
    }, 650);
  };
  onPageActivated(() => {
    if (document.readyState === 'complete') afterLoad();
    else window.addEventListener('load', afterLoad, { once: true });
  });
}
