const noop = () => undefined;

const nearObservers = new Map<string, IntersectionObserver>();
const waiting = new WeakMap<Element, (entry?: IntersectionObserverEntry) => void>();

function createNearObserver(options: IntersectionObserverInit) {
  return new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      waiting.get(entry.target)?.(entry);
      waiting.delete(entry.target);
    }
  }, options);
}

/** Runs once, when the element comes near the screen. Browsers without observers run it at once. */
export function whenNear(
  element: Element,
  callback: (entry?: IntersectionObserverEntry) => void,
  { rootMargin = '0px', threshold = 0 }: { rootMargin?: string; threshold?: number } = {},
) {
  if (typeof IntersectionObserver === 'undefined') {
    callback();
    return noop;
  }

  const key = `${rootMargin}/${threshold}`;
  const observer = nearObservers.get(key) ?? createNearObserver({ rootMargin, threshold });
  nearObservers.set(key, observer);
  waiting.set(element, callback);
  observer.observe(element);
  return () => {
    waiting.delete(element);
    observer.unobserve(element);
  };
}

/** Reports each time the element enters or leaves the screen. */
export function onVisibilityChange(
  element: Element,
  callback: (isVisible: boolean) => void,
  options?: Pick<IntersectionObserverInit, 'rootMargin'>,
) {
  if (typeof IntersectionObserver === 'undefined') {
    callback(true);
    return noop;
  }

  const observer = new IntersectionObserver((entries) => (
    // A fast scroll can deliver an exit and an entry together.
    callback(entries[entries.length - 1].isIntersecting)
  ), options);
  observer.observe(element);
  return () => observer.disconnect();
}

/** Reports size changes of the element and of the window. */
export function onResize(element: Element, callback: () => void) {
  const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(callback);
  observer?.observe(element);
  window.addEventListener('resize', callback);
  return () => {
    observer?.disconnect();
    window.removeEventListener('resize', callback);
  };
}
