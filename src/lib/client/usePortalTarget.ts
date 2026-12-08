import { useSyncExternalStore } from 'react';

const subscribe = () => () => undefined;
const getServerSnapshot = () => null;
const getBrowserSnapshot = () => document.body;

/** Returns the document portal root after hydration while preserving SSR parity. */
export function usePortalTarget() {
  return useSyncExternalStore(subscribe, getBrowserSnapshot, getServerSnapshot);
}
