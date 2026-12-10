import { memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArticleBlockSkeleton } from './ArticleMarkdownBlock';
import { observeArticleBlock } from '../lib/article-block-observer';

type DeferredArticleBlockProps = {
  children: ReactNode;
  estimatedHeight: number;
  renderNow: boolean;
};

/** Renders a chunk near the viewport and retains its state when readers scroll away. */
function DeferredArticleBlock({ children, estimatedHeight, renderNow }: DeferredArticleBlockProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [hasEnteredViewport, setHasEnteredViewport] = useState(false);
  const isRendered = renderNow || hasEnteredViewport;

  useEffect(() => {
    const block = rootRef.current;
    if (isRendered || !block) return;
    return observeArticleBlock(block, () => setHasEnteredViewport(true));
  }, [isRendered]);

  return (
    <div ref={rootRef} className="lazy-article-block" style={isRendered ? undefined : { minHeight: estimatedHeight }}>
      {isRendered ? children : <ArticleBlockSkeleton estimatedHeight={estimatedHeight} />}
    </div>
  );
}

export default memo(DeferredArticleBlock);
