import '@m3e/web/divider';
import { createElement, type ElementType, type ReactNode } from 'react';
import type { ReaderNode } from '@/types/article-reader';
import { CodeFence } from '../code/CodeFence';
import { InlineCode } from '../code/InlineCode';
import { ArticleImage } from './ArticleImage';
import { isWord, splitTokens } from './word-tokens';

const TEXT_BLOCKS = new Set(['blockquote', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'p']);

const ELEMENTS = new Map<string, ElementType>([
  ['code', InlineCode],
  ['hr', () => <m3e-divider className="article-divider" />],
  ['img', ArticleImage],
]);

function renderText(text: string, depth: number): ReactNode {
  if (!depth) return text;
  return splitTokens(text).map((token, index) => {
    if (!isWord(token)) return token;
    let word: ReactNode = token;
    for (let level = 0; level < depth; level += 1) {
      word = <span className="article-word" key={index}>{word}</span>;
    }
    return word;
  });
}

function getFencedCode(children: ReaderNode[]) {
  const [code] = children;
  if (children.length !== 1 || typeof code === 'string' || code[0] !== 'code') return;
  const className = String(code[1]?.className ?? '');
  const language = /(?:^|\s)language-(\S+)/.exec(className)?.[1];
  return language ? { className, language, source: String(code[2][0] ?? '') } : undefined;
}

/**
 * Text inside nested blocks, such as a paragraph in a list item, gets one span per block.
 * Stored bookmarks and narration timings count these spans.
 */
export function renderNodes(nodes: ReaderNode[], depth = 0): ReactNode[] {
  return nodes.map((node, key) => {
    if (typeof node === 'string') return renderText(node, depth);

    const [tag, attributes, children] = node;
    if (tag === 'pre') {
      const fence = getFencedCode(children);
      if (fence) return <CodeFence {...fence} key={key} />;
    }
    const isCode = tag === 'code' || tag === 'pre';
    const childDepth = isCode ? 0 : depth + (TEXT_BLOCKS.has(tag) ? 1 : 0);
    return createElement(ELEMENTS.get(tag) ?? tag, { ...attributes, key }, ...renderNodes(children, childDepth));
  });
}
