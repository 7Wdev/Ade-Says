import type { ArticleTocHeadingDescriptor } from '../features/article/lib/article-toc';
import type { ArticleWidthClass } from '../features/article/lib/article-virtualization';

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
  /** Part of the stored bookmark key. */
  length: number;
}
