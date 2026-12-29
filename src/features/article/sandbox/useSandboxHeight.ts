import { useEffect, useState, type RefObject } from 'react';
import { onResize } from '@/lib/client/observe';

const MIN_HEIGHT = 160;
const MAX_HEIGHT = 2000;
const SETTLE_MS = 140;
const MAX_WAIT_MS = 420;

/** Follows the height that a demo reports, once it stops changing. */
export function useSandboxHeight(
  wrapperRef: RefObject<HTMLElement | null>,
  frameRef: RefObject<HTMLIFrameElement | null>,
) {
  const [height, setHeight] = useState<number>();

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    let pendingHeight = 0;
    let settleTimer = 0;
    let deadline = 0;
    const clearTimers = () => {
      window.clearTimeout(settleTimer);
      window.clearTimeout(deadline);
      deadline = 0;
    };
    const commit = () => {
      clearTimers();
      setHeight((current = 0) => Math.abs(current - pendingHeight) <= 1 ? current : pendingHeight);
    };
    const receiveHeight = ({ data, source }: MessageEvent) => {
      if (!source || source !== frameRef.current?.contentWindow) return;
      if (data?.type !== 'interactive-sandbox:height' || !Number.isFinite(Number(data.height))) return;

      pendingHeight = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, Math.ceil(Number(data.height))));
      window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(commit, SETTLE_MS);
      deadline ||= window.setTimeout(commit, MAX_WAIT_MS);
    };

    // A height measured at the previous width is outdated.
    let width = wrapper.clientWidth;
    const stopResizeUpdates = onResize(wrapper, () => {
      if (Math.abs(wrapper.clientWidth - width) < 2) return;
      width = wrapper.clientWidth;
      clearTimers();
    });

    window.addEventListener('message', receiveHeight);
    return () => {
      window.removeEventListener('message', receiveHeight);
      stopResizeUpdates();
      clearTimers();
    };
  }, [frameRef, wrapperRef]);

  return height;
}
