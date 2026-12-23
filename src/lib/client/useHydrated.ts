import { useSyncExternalStore } from 'react';

const subscribe = () => () => undefined;

/** False in the HTML and while React attaches to it, then true. Browser-only parts can wait for it. */
export function useHydrated() {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
