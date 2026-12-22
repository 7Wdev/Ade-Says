import type { ArticleTocHeadingDescriptor } from '../features/article/lib/article-toc';
import type { ArticleWidthClass } from '../features/article/lib/article-virtualization';

/** Compact, serializable element tree shared by static rendering and React hydration. */
export type ReaderNode = string | [tag: string, attributes: Record<string, unknown> | null, children: ReaderNode[]];

export interface ReaderBlock {
  id: string;
  isHeadingOnly: boolean;
  heights: Record<ArticleWidthClass, number>;
  nodes: ReaderNode[];
}

export interface ReaderDocument {
  blocks: ReaderBlock[];
  headings: ArticleTocHeadingDescriptor[];
  hasMath: boolean;
  /** Unmodified Markdown length is part of the existing bookmark key. */
  length: number;
}
