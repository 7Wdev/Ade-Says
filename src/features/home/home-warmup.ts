import { onPageLoaded } from '@/lib/client/page-activation';
import { whenIdle } from '@/lib/client/when-idle';

const WARMUP_DELAY_MS = 650;

/** Lets the hero paint before asking for anything below the fold. */
export function scheduleHomeWarmup(warm: () => void) {
  onPageLoaded(() => {
    window.setTimeout(whenIdle, WARMUP_DELAY_MS, warm, { fallbackDelay: 0, timeout: 1200 });
  });
}
