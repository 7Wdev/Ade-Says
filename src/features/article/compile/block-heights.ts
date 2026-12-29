import type { ReaderBlock } from '@/types/article-reader';
import { DEFAULT_SANDBOX_HEIGHT, readSandboxOptions } from '../sandbox/sandbox-options.ts';

const CODE_LINE_HEIGHT = 25;
const CONTENT_WIDTHS = { compact: 360, regular: 620, wide: 820 };
const PHOTO_PAIR = /class=["'][^"']*\bstego-photo-pair\b/i;
const PHOTO_PAIR_GAP = 18;
const TIMELINE_MIN_HEIGHT = 520;
const UNKNOWN_IMAGE_HEIGHT = 430;

export const FENCE = /^(```|~~~)/;

const countLines = (content: string) => content.split(/\r?\n/).length;

function getFenceLanguage(content: string) {
  return /^(?:```|~~~)\s*([\w-]+)/.exec(content)?.[1].toLowerCase();
}

function getImageHeight(tag: string, width: number) {
  const readSize = (name: string) => Number(new RegExp(`\\s${name}\\s*=\\s*["']?(\\d+(?:\\.\\d+)?)`, 'i').exec(tag)?.[1] ?? 0);
  const imageWidth = readSize('width');
  const imageHeight = readSize('height');
  return imageWidth && imageHeight ? Math.round(width * (imageHeight / imageWidth)) : UNKNOWN_IMAGE_HEIGHT;
}

function getParagraphHeight(content: string) {
  const text = content.replace(/<[^>]+>/g, '').replace(/!\[[^\]]*]\([^)]+\)/g, '').trim();
  return 24 + Math.max(1, Math.ceil(text.length / 76)) * 32;
}

function getFenceHeight(content: string) {
  const language = getFenceLanguage(content);
  if (language === 'html-live') return (readSandboxOptions(content).height ?? DEFAULT_SANDBOX_HEIGHT) + 72;
  if (language === 'tikz') return 320;
  return 154 + Math.max(1, countLines(content) - 2) * CODE_LINE_HEIGHT;
}

function getHtmlHeight(content: string, width: number) {
  const images = content.match(/<img\b[^>]*>/gi) ?? [];
  if (PHOTO_PAIR.test(content)) {
    const columnWidth = (width - PHOTO_PAIR_GAP) / 2;
    return Math.max(220, ...images.map((image) => getImageHeight(image, columnWidth))) + 100;
  }
  if (!images.length) return getParagraphHeight(content);
  return images.reduce((height, image) => height + getImageHeight(image, width) + 64, 0);
}

function getWrappedCodeHeight(content: string, charactersPerLine: number) {
  const lines = content.split(/\r?\n/).slice(1, -1);
  const rows = lines.reduce((count, line) => count + Math.max(1, Math.ceil(line.length / charactersPerLine)), 0);
  return 92 + rows * CODE_LINE_HEIGHT;
}

/** The height of a piece of Markdown on a wide screen, guessed from its source. */
export function estimateHeight(content: string) {
  const markdown = content.trim();
  if (!markdown) return 0;
  if (FENCE.test(markdown)) return getFenceHeight(markdown);
  if (/^#\s/.test(markdown)) return 144;
  if (/^##\s/.test(markdown)) return 120;
  if (/^#{3,6}\s/.test(markdown)) return 92;
  if (/^\$\$|\\begin\{/.test(markdown)) return 80 + countLines(markdown) * 30;
  if (/^!\[[^\]]*]\([^)]+\)$/.test(markdown)) return 540;
  if (/^<\w/.test(markdown)) return getHtmlHeight(markdown, CONTENT_WIDTHS.wide);
  if (/^\|.*\|/.test(markdown)) return 72 + countLines(markdown) * 44;
  return getParagraphHeight(markdown);
}

function estimateNarrowHeight(content: string, wideHeight: number, width: 'compact' | 'regular') {
  const isCompact = width === 'compact';
  if (PHOTO_PAIR.test(content)) return isCompact ? 850 : 480;
  if (/<img\b/i.test(content)) return getHtmlHeight(content, CONTENT_WIDTHS[width]);

  const language = getFenceLanguage(content);
  if (!language || language === 'tikz') return wideHeight;
  if (language !== 'html-live') return Math.max(wideHeight, getWrappedCodeHeight(content, isCompact ? 42 : 62));

  const demoHeight = Math.ceil((readSandboxOptions(content).height ?? wideHeight) * (isCompact ? 1.35 : 1.15));
  const minHeight = isCompact && content.includes('timeline-shell') ? TIMELINE_MIN_HEIGHT : 0;
  return Math.max(wideHeight, Math.max(minHeight, demoHeight) + 48);
}

export function estimateHeights(content: string, wideHeight: number): ReaderBlock['heights'] {
  return {
    compact: estimateNarrowHeight(content, wideHeight, 'compact'),
    regular: estimateNarrowHeight(content, wideHeight, 'regular'),
    wide: wideHeight,
  };
}
