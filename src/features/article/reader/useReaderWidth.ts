import { useLayoutEffect, useState, type RefObject } from 'react';
import { onResize } from '@/lib/client/observe';
import type { ReaderWidth } from '@/types/article-reader';

function classify(width: number): ReaderWidth {
  if (width < 640) return 'compact';
  return width < 920 ? 'regular' : 'wide';
}

export function useReaderWidth(readerRef: RefObject<HTMLElement | null>) {
  const [readerWidth, setReaderWidth] = useState<ReaderWidth>('wide');

  useLayoutEffect(() => {
    const reader = readerRef.current;
    if (!reader) return;

    const update = () => setReaderWidth(classify(reader.getBoundingClientRect().width || window.innerWidth));
    update();
    return onResize(reader, update);
  }, [readerRef]);

  return readerWidth;
}
