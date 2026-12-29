import { memo } from 'react';
import type { ReaderNode } from '@/types/article-reader';
import { renderNodes } from './render-nodes';

export const ArticleBlock = memo(function ArticleBlock({ nodes }: { readonly nodes: ReaderNode[] }) {
  return renderNodes(nodes);
});
