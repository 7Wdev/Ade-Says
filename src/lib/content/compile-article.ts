import { Children, isValidElement, type ReactNode } from 'react';
import Markdown from 'react-markdown';
import rehypeKatex from 'rehype-katex';
import rehypeRaw from 'rehype-raw';
import remarkMath from 'remark-math';
import { extractArticleTocHeadings } from '../../features/article/lib/article-toc.ts';
import { createArticleChunks, getResponsiveChunkHeight } from '../../features/article/lib/article-virtualization.ts';
import type { ReaderDocument, ReaderNode } from '../../types/article-reader';

/** Preserve Markdown's URL handling and JSX property names, leaving interactive components to the reader. */
function packChildren(children: ReactNode): ReaderNode[] {
  return Children.toArray(children).map((child): ReaderNode => {
    if (typeof child === 'string') return child;
    if (!isValidElement<{ children?: ReactNode }>(child) || typeof child.type !== 'string') {
      throw new Error('Unexpected non-HTML element in compiled Markdown');
    }
    const { children: nested, ...attributes } = child.props;
    return [child.type, Object.keys(attributes).length ? attributes : null, packChildren(nested)];
  });
}

/** Parse each language once during the static build, including the deferred blocks. */
export function compileArticle(content: string): ReaderDocument {
  const chunks = createArticleChunks(content);
  return {
    length: content.length,
    headings: extractArticleTocHeadings(content),
    hasMath: chunks.some(chunk => chunk.hasMath),
    blocks: chunks.map(chunk => {
      const root = Markdown({
        children: chunk.content,
        remarkPlugins: chunk.hasMath ? [remarkMath] : [],
        rehypePlugins: chunk.hasMath ? [rehypeKatex, rehypeRaw] : [rehypeRaw],
      });
      return {
        id: chunk.id,
        isHeadingOnly: chunk.isHeadingOnly,
        heights: {
          compact: getResponsiveChunkHeight(chunk, 'compact'),
          regular: getResponsiveChunkHeight(chunk, 'regular'),
          wide: chunk.estimatedHeight,
        },
        nodes: packChildren((root.props as { children?: ReactNode }).children),
      };
    }),
  };
}
