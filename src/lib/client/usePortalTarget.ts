import { useSyncExternalStore } from 'react';

const subscribe = () => () => undefined;
const getServerSnapshot = () => null;
const getBrowserSnapshot = () => document.body;

export function usePortalTarget() {
  return useSyncExternalStore(subscribe, getBrowserSnapshot, getServerSnapshot);
}
