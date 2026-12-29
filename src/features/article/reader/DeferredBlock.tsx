import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { whenNear } from '@/lib/client/observe';

const ROOT_MARGIN = '2400px 0px';

function BlockSkeleton({ height }: { readonly height: number }) {
  return (
    <div aria-hidden="true" className="article-block-skeleton" style={{ margin: 0, minHeight: Math.max(180, height) }}>
      <span className="article-skeleton-line article-skeleton-title" />
      <span className="article-skeleton-line" />
      <span className="article-skeleton-line" />
      <span className="article-skeleton-line article-skeleton-short" />
    </div>
  );
}

interface DeferredBlockProps {
  readonly children: ReactNode;
  readonly estimatedHeight: number;
  readonly renderNow: boolean;
}

/** Renders a block when it comes near the viewport and keeps it afterwards. */
export const DeferredBlock = memo(function DeferredBlock({ children, estimatedHeight, renderNow }: DeferredBlockProps) {
  const blockRef = useRef<HTMLDivElement>(null);
  const [hasApproached, setHasApproached] = useState(false);
  const isRendered = renderNow || hasApproached;

  useEffect(() => {
    const block = blockRef.current;
    if (isRendered || !block) return;
    return whenNear(block, () => setHasApproached(true), { rootMargin: ROOT_MARGIN });
  }, [isRendered]);

  return (
    <div ref={blockRef} className="lazy-article-block" style={isRendered ? undefined : { minHeight: estimatedHeight }}>
      {isRendered ? children : <BlockSkeleton height={estimatedHeight} />}
    </div>
  );
});
