import { useEffect, useState } from 'react';
import { whenIdle } from '@/lib/client/when-idle';
import type { ReaderBlock, ReaderWidth } from '@/types/article-reader';

const FIRST_SCREENS_PX = 1800;

function countFirstBlocks(blocks: readonly ReaderBlock[], width: ReaderWidth) {
  let height = 0;
  const last = blocks.findIndex((block, index) => {
    height += block.heights[width];
    return index > 0 && height >= FIRST_SCREENS_PX;
  });
  return last === -1 ? blocks.length : last + 1;
}

/** Renders the first screens at once and the other blocks one by one while the browser is idle. */
export function useRenderedCount(blocks: readonly ReaderBlock[], width: ReaderWidth) {
  const [progress, setProgress] = useState({ blocks, count: 0 });
  const firstCount = countFirstBlocks(blocks, width);
  const count = Math.max(firstCount, progress.blocks === blocks ? progress.count : 0);

  useEffect(() => {
    if (count >= blocks.length) return;
    return whenIdle((deadline) => {
      const step = deadline.didTimeout || deadline.timeRemaining() > 18 ? 2 : 1;
      setProgress({ blocks, count: count + step });
    }, { fallbackDelay: 90, timeout: 700 });
  }, [blocks, count]);

  return { count, firstCount };
}
