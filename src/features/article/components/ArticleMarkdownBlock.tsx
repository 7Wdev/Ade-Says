import {
  lazy,
  memo,
  Suspense,
} from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import { bookmarkComponents } from './ArticleMarkdownComponents';
import PageLoading from './PageLoading';

const MathArticleRenderer = lazy(() => import('./MathArticleRenderer'));
const rehypePlugins = [rehypeRaw];

interface ArticleMarkdownBlockProps {
  content: string;
  hasMath: boolean;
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

/** Renders a plain or math-enabled Markdown chunk with bookmark targets. */
export const ArticleMarkdownBlock = memo(function ArticleMarkdownBlock({
  content,
  hasMath,
}: ArticleMarkdownBlockProps) {
  if (hasMath) {
    return (
      <Suspense fallback={<PageLoading label="Loading article" />}>
        <MathArticleRenderer content={content} />
      </Suspense>
    );
  }

  return (
    <ReactMarkdown components={bookmarkComponents} rehypePlugins={rehypePlugins}>
      {content}
    </ReactMarkdown>
  );
});
