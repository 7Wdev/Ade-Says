import { scheduleHomeWarmup } from './home-warmup';

// Starting ahead of the viewport lets a fast scroll arrive at a finished component.
const START_MARGIN = '800px 0px';

/**
 * Warm a below-the-fold module after the page paints. Initialize its observers and timers only when
 * it is needed. Graphics can connect early instead, so that their shader compiles while the visitor
 * is still reading the first screen and not in the middle of a scroll.
 */
export function connectVisibleHomeEffect<T>(
  target: Element,
  load: () => Promise<T>,
  connect: (module: T) => void,
  { connectEarly = false } = {},
) {
  let module: Promise<T> | undefined;
  const warm = () => {
    module ??= load().catch((error: unknown) => {
      module = undefined;
      throw error;
    });
    return module;
  };
  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    void warm().then(connect).catch(() => undefined);
  };

  if (typeof IntersectionObserver === 'undefined') {
    start();
    return;
  }

  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    start();
  }, { rootMargin: START_MARGIN });
  observer.observe(target);

  scheduleHomeWarmup(() => {
    if (connectEarly) start();
    else void warm().catch(() => undefined);
  });
}
