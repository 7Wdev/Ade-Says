import { scheduleHomeWarmup } from './home-warmup';

// Start early, so a fast scroll arrives at a finished component.
const START_MARGIN = '800px 0px';

/** Loads a module after the first paint and starts it near the viewport. */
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
