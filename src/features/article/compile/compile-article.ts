import { Children, isValidElement, type ReactNode } from 'react';
import Markdown from 'react-markdown';
import rehypeKatex from 'rehype-katex';
import rehypeRaw from 'rehype-raw';
import remarkMath from 'remark-math';
import type { ReaderDocument, ReaderNode } from '@/types/article-reader';
import { estimateHeights } from './block-heights.ts';
import { extractHeadings } from './extract-headings.ts';
import { splitArticle } from './split-article.ts';

const MATH = /(^|[^\\])(?:\$\$?[\s\S]*?\$\$?|\\(?:\(|\[|begin\{))/;

function toReaderNodes(children: ReactNode): ReaderNode[] {
  return Children.toArray(children).map((child): ReaderNode => {
    if (typeof child === 'string') return child;
    if (!isValidElement<{ children?: ReactNode }>(child) || typeof child.type !== 'string') {
      throw new Error('Unexpected non-HTML element in compiled Markdown');
    }
    const { children: nested, ...attributes } = child.props;
    return [child.type, Object.keys(attributes).length ? attributes : null, toReaderNodes(nested)];
  });
}

function compileMarkdown(content: string) {
  const hasMath = MATH.test(content);
  const { props } = Markdown({
    children: content,
    remarkPlugins: hasMath ? [remarkMath] : [],
    rehypePlugins: hasMath ? [rehypeKatex, rehypeRaw] : [rehypeRaw],
  });
  return toReaderNodes((props as { children?: ReactNode }).children);
}

/** Compiles Markdown during the build, so readers download no Markdown or math library. */
export function compileArticle(content: string): ReaderDocument {
  const chunks = splitArticle(content);
  return {
    length: content.length,
    headings: extractHeadings(content),
    hasMath: chunks.some((chunk) => MATH.test(chunk.content)),
    blocks: chunks.map((chunk) => ({
      id: chunk.id,
      isHeadingOnly: chunk.isHeadingOnly,
      heights: estimateHeights(chunk.content, chunk.height),
      nodes: compileMarkdown(chunk.content),
    })),
  };
}
