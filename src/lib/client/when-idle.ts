interface IdleOptions {
  /** Delay in browsers without `requestIdleCallback`, such as Safari. */
  fallbackDelay: number;
  timeout: number;
}

/** Runs the callback in a quiet moment. Returns a function that cancels it. */
export function whenIdle(callback: (deadline: IdleDeadline) => void, { fallbackDelay, timeout }: IdleOptions) {
  if (typeof window.requestIdleCallback === 'function') {
    const handle = window.requestIdleCallback(callback, { timeout });
    return () => window.cancelIdleCallback(handle);
  }

  const timer = window.setTimeout(callback, fallbackDelay, { didTimeout: true, timeRemaining: () => 0 });
  return () => window.clearTimeout(timer);
}
