import { createElement, memo, type ElementType, type ReactNode } from 'react';
import type { ReaderNode } from '../../../types/article-reader';
import { bookmarkComponents } from './ArticleMarkdownComponents';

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

function renderNode(node: ReaderNode, key: number): ReactNode {
  if (typeof node === 'string') return node;
  const [tag, attributes, children] = node;
  const component = Object.hasOwn(bookmarkComponents, tag)
    ? bookmarkComponents[tag as keyof typeof bookmarkComponents] ?? tag
    : tag;
  return createElement(component as ElementType, { ...attributes, key }, ...children.map(renderNode));
}

export const ArticleMarkdownBlock = memo(function ArticleMarkdownBlock({ nodes }: { nodes: ReaderNode[] }) {
  return nodes.map(renderNode);
});
