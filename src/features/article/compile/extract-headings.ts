import type { ReaderHeading } from '@/types/article-reader';
import { FENCE } from './block-heights.ts';

function toPlainText(markdown: string) {
  return markdown
    .replace(/\s+#+\s*$/, '')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/<[^>]*>/g, '')
    .replace(/[`*_~]/g, '')
    .replace(/\\([\\`*_[\]{}()#+.!~-])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractHeadings(markdown: string) {
  const headings: ReaderHeading[] = [];
  let openFence: string | undefined;

  for (const line of markdown.split(/\r?\n/)) {
    const fence = FENCE.exec(line.trim())?.[1];
    if (fence && (!openFence || fence === openFence)) openFence = openFence ? undefined : fence;
    if (fence || openFence) continue;

    const heading = /^\s*(#{1,6})\s+(.+)$/.exec(line);
    const label = heading && toPlainText(heading[2]);
    if (label) headings.push({ label, level: heading[1].length as ReaderHeading['level'] });
  }

  return headings;
}
