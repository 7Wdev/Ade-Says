import { scheduleHomeWarmup } from './home-warmup';

// Starting ahead of the viewport lets a fast scroll arrive at a finished component.
const START_MARGIN = '800px 0px';

/**
 * Warm a below-the-fold module after the page paints. Initialize its observers,
 * timers or graphics only when it is needed.
 */
export function connectVisibleHomeEffect<T>(
  target: Element,
  load: () => Promise<T>,
  connect: (module: T) => void,
) {
  let module: Promise<T> | undefined;
  const warm = () => {
    module ??= load().catch((error: unknown) => {
      module = undefined;
      throw error;
    });
    return module;
  };
  const start = () => { void warm().then(connect).catch(() => undefined); };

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

  scheduleHomeWarmup(() => { void warm().catch(() => undefined); });
}
