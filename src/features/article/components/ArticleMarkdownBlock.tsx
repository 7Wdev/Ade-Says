import {
  lazy,
  memo,
  Suspense,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import type { ArticleNarrationState } from '../../../types/narration';
import {
  createMarkdownComponents,
  type NarrationRenderState,
} from './ArticleMarkdownComponents';
import PageLoading from './PageLoading';

const MathArticleRenderer = lazy(() => import('./MathArticleRenderer'));
const rehypePlugins = [rehypeRaw];

interface ArticleMarkdownBlockProps {
  content: string;
  hasMath: boolean;
  narration?: ArticleNarrationState;
  wordRenderingEnabled: boolean;
  wordOffset: number;
}

export const ArticleBlockSkeleton = memo(function ArticleBlockSkeleton({
  estimatedHeight,
}: {
  estimatedHeight: number;
}) {
  return (
    <div
      aria-hidden="true"
      className="article-block-skeleton"
      style={{ margin: 0, minHeight: Math.max(180, estimatedHeight) }}
    >
      <span className="article-skeleton-line article-skeleton-title" />
      <span className="article-skeleton-line" />
      <span className="article-skeleton-line" />
      <span className="article-skeleton-line article-skeleton-short" />
    </div>
  );
});

const PlainMarkdownBlock = memo(function PlainMarkdownBlock({
  content,
  wordOffset,
  wordRenderingEnabled,
}: Pick<ArticleMarkdownBlockProps, 'content' | 'wordOffset' | 'wordRenderingEnabled'>) {
  const rootRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!wordRenderingEnabled || !rootRef.current) {
      return;
    }

    const words = rootRef.current.querySelectorAll('.narration-word');
    words.forEach((word, index) => {
      const wordIndex = String(wordOffset + index);

      word.setAttribute('data-article-word-index', wordIndex);
      word.setAttribute('data-narration-word-index', wordIndex);
    });
  }, [content, wordOffset, wordRenderingEnabled]);

  const markdownComponents = useMemo(() => {
    const wordRenderingState: NarrationRenderState | undefined = wordRenderingEnabled
      ? { enabled: true }
      : undefined;

    return createMarkdownComponents(wordRenderingState);
  }, [wordRenderingEnabled]);

  return (
    <div style={{ display: 'contents' }} ref={rootRef}>
      <ReactMarkdown components={markdownComponents} rehypePlugins={rehypePlugins}>
        {content}
      </ReactMarkdown>
    </div>
  );
});

/** Renders a plain or math-enabled Markdown chunk with stable word offsets. */
export const ArticleMarkdownBlock = memo(function ArticleMarkdownBlock({
  content,
  hasMath,
  narration,
  wordOffset,
  wordRenderingEnabled,
}: ArticleMarkdownBlockProps) {
  if (hasMath) {
    return (
      <Suspense fallback={<PageLoading label="Loading article" />}>
        <MathArticleRenderer
          content={content}
          narration={narration}
          wordOffset={wordOffset}
          wordRenderingEnabled={wordRenderingEnabled}
        />
      </Suspense>
    );
  }

  return (
    <PlainMarkdownBlock
      content={content}
      wordOffset={wordOffset}
      wordRenderingEnabled={wordRenderingEnabled}
    />
  );
}, (previousProps, nextProps) => (
  previousProps.content === nextProps.content
  && previousProps.hasMath === nextProps.hasMath
  && previousProps.wordOffset === nextProps.wordOffset
  && previousProps.narration?.enabled === nextProps.narration?.enabled
  && previousProps.wordRenderingEnabled === nextProps.wordRenderingEnabled
));
