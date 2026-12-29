import { useSyncExternalStore } from 'react';

const subscribe = () => () => undefined;

/** False on the server and during hydration. */
export function useHydrated() {
  return useSyncExternalStore(subscribe, () => true, () => false);
}
