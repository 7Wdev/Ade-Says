import { estimateHeight, FENCE } from './block-heights.ts';

const MIN_LENGTH_TO_SPLIT = 6500;
const MAX_CHUNK_LENGTH = 2200;
const MAX_CHUNK_HEIGHT = 900;
const MIN_CHUNK_HEIGHT = 220;
const LARGE_PART_HEIGHT = 420;
const HEADING = /^#{1,6}\s/;

export interface ArticleChunk {
  content: string;
  height: number;
  id: string;
  isHeadingOnly: boolean;
}

interface Part {
  content: string;
  height: number;
  isHeading: boolean;
  /** Headings, fences and large parts are not merged with others. */
  standsAlone: boolean;
}

function createId(index: number, content: string, size: number) {
  let hash = 0;
  for (let position = 0; position < content.length; position += 1) {
    hash = ((hash << 5) - hash + content.charCodeAt(position)) | 0;
  }
  return `${index}-${content.length}-${Math.round(size)}-${Math.abs(hash).toString(36)}`;
}

/** Splits Markdown at blank lines, headings and code fences. */
function splitParts(markdown: string) {
  const parts: Part[] = [];
  let lines: string[] = [];
  let openFence: string | undefined;

  const endPart = () => {
    const content = lines.join('\n').trim();
    lines = [];
    if (!content) return;
    const height = estimateHeight(content);
    const isHeading = HEADING.test(content);
    const standsAlone = isHeading || height >= LARGE_PART_HEIGHT || FENCE.test(content);
    parts.push({ content, height, isHeading, standsAlone });
  };

  for (const line of markdown.split(/\r?\n/)) {
    const fence = FENCE.exec(line.trim())?.[1];
    if (openFence) {
      lines.push(line);
      if (fence !== openFence) continue;
      openFence = undefined;
      endPart();
    } else if (fence) {
      endPart();
      openFence = fence;
      lines.push(line);
    } else if (HEADING.test(line)) {
      endPart();
      lines.push(line);
      endPart();
    } else if (line.trim()) {
      lines.push(line);
    } else {
      endPart();
    }
  }
  endPart();
  return parts;
}

function joinParts(parts: Part[], index: number): ArticleChunk {
  const content = parts.map((part) => part.content).join('\n\n');
  const height = parts.reduce((total, part) => total + part.height, 0);
  return {
    content,
    height: Math.max(MIN_CHUNK_HEIGHT, height),
    id: createId(index, content, height),
    isHeadingOnly: parts.length === 1 && parts[0].isHeading,
  };
}

/** Splits a long article into chunks of about one screen, which render one after another. */
export function splitArticle(markdown: string): ArticleChunk[] {
  const chunks: ArticleChunk[] = [];
  let parts: Part[] = [];
  let length = 0;
  let height = 0;

  const endChunk = () => {
    if (parts.length) chunks.push(joinParts(parts, chunks.length));
    parts = [];
    length = 0;
    height = 0;
  };

  if (markdown.length >= MIN_LENGTH_TO_SPLIT) {
    for (const part of splitParts(markdown)) {
      const isFull = length + part.content.length > MAX_CHUNK_LENGTH || height + part.height > MAX_CHUNK_HEIGHT;
      if (part.standsAlone || isFull) endChunk();
      parts.push(part);
      length += part.content.length + 2;
      height += part.height;
      if (part.standsAlone) endChunk();
    }
    endChunk();
  }
  if (chunks.length > 1) return chunks;

  return [{
    content: markdown,
    height: estimateHeight(markdown),
    id: createId(0, markdown, markdown.length),
    isHeadingOnly: false,
  }];
}
