/** Pure layout and scheduling model for progressive article rendering. */
const mathDelimiterPattern = /(^|[^\\])(?:\$\$?[\s\S]*?\$\$?|\\(?:\(|\[|begin\{))/;

const ARTICLE_VIRTUALIZATION_MIN_CHARS = 6500;
const ARTICLE_CHUNK_TARGET_CHARS = 2200;
const ARTICLE_CHUNK_TARGET_HEIGHT = 900;
const ARTICLE_INITIAL_RENDER_HEIGHT = 1800;
export const ARTICLE_ROOT_MARGIN = '2400px 0px';
const ARTICLE_IDLE_RENDER_TIMEOUT = 700;
const ARTICLE_IDLE_RENDER_FALLBACK_DELAY = 90;
const ARTICLE_ESTIMATED_CONTENT_WIDTH = 820;
const ARTICLE_ESTIMATED_PHOTO_PAIR_GAP = 18;

export type ArticleChunk = {
  content: string;
  estimatedHeight: number;
  hasMath: boolean;
  id: string;
  isHeadingOnly: boolean;
};


type MarkdownAtom = {
  content: string;
  estimatedHeight: number;
  isHeading: boolean;
  isHeavy: boolean;
};


export type ArticleWidthClass = 'compact' | 'regular' | 'wide';

type ArticleIdleDeadline = {
  didTimeout: boolean;
  timeRemaining: () => number;
};

type ArticleIdleWindow = Window & {
  cancelIdleCallback?: (handle: number) => void;
  requestIdleCallback?: (
    callback: (deadline: ArticleIdleDeadline) => void,
    options?: { timeout: number },
  ) => number;
};

export type ArticleIdleRenderState = {
  count: number;
  key: string;
};


function createChunkId(index: number, content: string, estimatedHeight: number) {
  let hash = 0;

  for (let charIndex = 0; charIndex < content.length; charIndex += 1) {
    hash = ((hash << 5) - hash + content.charCodeAt(charIndex)) | 0;
  }

  return `${index}-${content.length}-${Math.round(estimatedHeight)}-${Math.abs(hash).toString(36)}`;
}

function getFenceLanguage(line: string) {
  return /^(```|~~~)\s*([\w-]+)?/.exec(line.trim())?.[2]?.toLowerCase() ?? '';
}

export function getArticleWidthClass(width: number): ArticleWidthClass {
  if (width < 640) {
    return 'compact';
  }

  if (width < 920) {
    return 'regular';
  }

  return 'wide';
}

export function scheduleArticleIdleRender(callback: (deadline: ArticleIdleDeadline) => void): () => void {
  if (typeof window === 'undefined') {
    return () => undefined;
  }

  const idleWindow = window as ArticleIdleWindow;

  if (idleWindow.requestIdleCallback && idleWindow.cancelIdleCallback) {
    const handle = idleWindow.requestIdleCallback(callback, { timeout: ARTICLE_IDLE_RENDER_TIMEOUT });

    return () => {
      idleWindow.cancelIdleCallback?.(handle);
    };
  }

  const handle = window.setTimeout(() => {
    callback({
      didTimeout: true,
      timeRemaining: () => 0,
    });
  }, ARTICLE_IDLE_RENDER_FALLBACK_DELAY);

  return () => window.clearTimeout(handle);
}

function estimateParagraphHeight(content: string) {
  const text = content
    .replace(/<[^>]+>/g, '')
    .replace(/!\[[^\]]*]\([^)]+\)/g, '')
    .trim();
  const lines = Math.max(1, Math.ceil(text.length / 76));

  return 24 + lines * 32;
}

function getNumericHtmlAttribute(markup: string, attribute: string) {
  const match = new RegExp(`\\s${attribute}\\s*=\\s*["']?(\\d+(?:\\.\\d+)?)`, 'i').exec(markup);
  const value = match ? Number(match[1]) : 0;

  return Number.isFinite(value) && value > 0 ? value : 0;
}

function estimateImageRenderedHeight(markup: string, renderedWidth: number) {
  const intrinsicWidth = getNumericHtmlAttribute(markup, 'width');
  const intrinsicHeight = getNumericHtmlAttribute(markup, 'height');

  if (!intrinsicWidth || !intrinsicHeight) {
    return 430;
  }

  return Math.round(renderedWidth * (intrinsicHeight / intrinsicWidth));
}

function estimateImageOuterHeight(markup: string, renderedWidth = ARTICLE_ESTIMATED_CONTENT_WIDTH) {
  return estimateImageRenderedHeight(markup, renderedWidth) + 64;
}

function estimateCodeFenceHeight(content: string) {
  const lines = content.split(/\r?\n/);
  const language = getFenceLanguage(lines[0] ?? '');
  const sandboxHeight = /<!--\s*sandbox-height:\s*(\d+)\s*-->/i.exec(content)?.[1];

  if (language === 'html-live') {
    const parsedHeight = sandboxHeight ? Number(sandboxHeight) : 320;

    return Math.min(760, Math.max(260, parsedHeight)) + 72;
  }

  if (language === 'tikz') {
    return 320;
  }

  return 154 + Math.max(1, lines.length - 2) * 25;
}

function estimateRawHtmlHeight(content: string, contentWidth = ARTICLE_ESTIMATED_CONTENT_WIDTH) {
  const imageTags = Array.from(content.matchAll(/<img\b[^>]*>/gi), (match) => match[0]);

  if (/class=["'][^"']*\bstego-photo-pair\b/i.test(content)) {
    const columnWidth = (contentWidth - ARTICLE_ESTIMATED_PHOTO_PAIR_GAP) / 2;
    const imageHeight = Math.max(
      220,
      ...imageTags.map((tag) => estimateImageRenderedHeight(tag, columnWidth)),
    );

    return imageHeight + 100;
  }

  if (imageTags.length > 0) {
    return imageTags.reduce((total, tag) => total + estimateImageOuterHeight(tag, contentWidth), 0);
  }

  return estimateParagraphHeight(content);
}

function estimateMarkdownAtom(content: string) {
  const trimmed = content.trim();
  const lineCount = trimmed.split(/\r?\n/).length;

  if (!trimmed) {
    return 0;
  }

  if (/^(```|~~~)/.test(trimmed)) {
    return estimateCodeFenceHeight(trimmed);
  }

  if (/^#{1,2}\s+/.test(trimmed)) {
    return /^#\s+/.test(trimmed) ? 144 : 120;
  }

  if (/^#{3,6}\s+/.test(trimmed)) {
    return 92;
  }

  if (/^\$\$/.test(trimmed) || /\\begin\{/.test(trimmed)) {
    return 80 + lineCount * 30;
  }

  if (/^!\[[^\]]*]\([^)]+\)\s*$/.test(trimmed)) {
    return 540;
  }

  if (/^<\w+/i.test(trimmed)) {
    return estimateRawHtmlHeight(trimmed);
  }

  if (/^\|.*\|/.test(trimmed)) {
    return 72 + lineCount * 44;
  }

  return estimateParagraphHeight(trimmed);
}

function splitMarkdownAtoms(content: string): MarkdownAtom[] {
  const atoms: MarkdownAtom[] = [];
  const currentLines: string[] = [];
  const lines = content.split(/\r?\n/);
  let inFence = false;
  let fenceMarker = '';

  const pushAtom = () => {
    const atomContent = currentLines.join('\n').trim();

    currentLines.length = 0;

    if (!atomContent) {
      return;
    }

    const estimatedHeight = estimateMarkdownAtom(atomContent);
    atoms.push({
      content: atomContent,
      estimatedHeight,
      isHeading: /^#{1,6}\s+/.test(atomContent),
      isHeavy: estimatedHeight >= 420 || /^(```|~~~)/.test(atomContent),
    });
  };

  for (const line of lines) {
    const trimmed = line.trim();
    const fenceMatch = /^(```|~~~)/.exec(trimmed);

    if (inFence) {
      currentLines.push(line);

      if (fenceMatch?.[1] === fenceMarker) {
        inFence = false;
        fenceMarker = '';
        pushAtom();
      }

      continue;
    }

    if (fenceMatch) {
      pushAtom();
      inFence = true;
      fenceMarker = fenceMatch[1];
      currentLines.push(line);
      continue;
    }

    if (/^#{1,6}\s+/.test(line)) {
      pushAtom();
      currentLines.push(line);
      pushAtom();
      continue;
    }

    if (trimmed === '') {
      pushAtom();
      continue;
    }

    currentLines.push(line);
  }

  pushAtom();

  return atoms;
}

export function createArticleChunks(content: string): ArticleChunk[] {
  if (content.length < ARTICLE_VIRTUALIZATION_MIN_CHARS) {
    return [{
      content,
      estimatedHeight: estimateMarkdownAtom(content),
      hasMath: mathDelimiterPattern.test(content),
      id: createChunkId(0, content, content.length),
      isHeadingOnly: false,
    }];
  }

  const atoms = splitMarkdownAtoms(content);
  const chunks: ArticleChunk[] = [];
  const currentAtoms: MarkdownAtom[] = [];
  let currentLength = 0;
  let currentEstimatedHeight = 0;

  const pushChunk = () => {
    const chunkContent = currentAtoms.map((atom) => atom.content).join('\n\n').trim();

    if (chunkContent) {
      chunks.push({
        content: chunkContent,
        estimatedHeight: Math.max(220, currentEstimatedHeight),
        hasMath: mathDelimiterPattern.test(chunkContent),
        id: createChunkId(chunks.length, chunkContent, currentEstimatedHeight),
        isHeadingOnly: currentAtoms.length === 1 && currentAtoms[0].isHeading,
      });
    }

    currentAtoms.length = 0;
    currentLength = 0;
    currentEstimatedHeight = 0;
  };

  for (const atom of atoms) {
    const shouldSplitBefore = currentAtoms.length > 0 && (
      atom.isHeading ||
      atom.isHeavy ||
      currentLength + atom.content.length > ARTICLE_CHUNK_TARGET_CHARS ||
      currentEstimatedHeight + atom.estimatedHeight > ARTICLE_CHUNK_TARGET_HEIGHT
    );

    if (shouldSplitBefore) {
      pushChunk();
    }

    currentAtoms.push(atom);
    currentLength += atom.content.length + 2;
    currentEstimatedHeight += atom.estimatedHeight;

    if ((atom.isHeading || atom.isHeavy) && currentAtoms.length > 0) {
      pushChunk();
    }
  }

  pushChunk();

  return chunks.length > 1 ? chunks : [{
    content,
    estimatedHeight: estimateMarkdownAtom(content),
    hasMath: mathDelimiterPattern.test(content),
    id: createChunkId(0, content, content.length),
    isHeadingOnly: false,
  }];
}

export function getInitialRenderCount(chunks: ArticleChunk[], widthClass: ArticleWidthClass) {
  let estimatedHeight = 0;

  for (let index = 0; index < chunks.length; index += 1) {
    estimatedHeight += getResponsiveChunkHeight(chunks[index], widthClass);

    if (index >= 1 && estimatedHeight >= ARTICLE_INITIAL_RENDER_HEIGHT) {
      return index + 1;
    }
  }

  return chunks.length;
}

function estimateWrappedCodeHeight(content: string, widthClass: ArticleWidthClass) {
  const lines = content.split(/\r?\n/).slice(1, -1);
  const charsPerLine = widthClass === 'compact' ? 42 : widthClass === 'regular' ? 62 : 92;
  const visualLineCount = lines.reduce((total, line) => (
    total + Math.max(1, Math.ceil(line.length / charsPerLine))
  ), 0);

  return 92 + visualLineCount * 25;
}

export function getResponsiveChunkHeight(chunk: ArticleChunk, widthClass: ArticleWidthClass) {
  const fenceLanguage = getFenceLanguage(chunk.content.split(/\r?\n/)[0] ?? '');

  if (widthClass === 'wide') {
    return chunk.estimatedHeight;
  }

  if (/class=["'][^"']*\bstego-photo-pair\b/i.test(chunk.content)) {
    return widthClass === 'compact' ? 850 : 480;
  }

  if (/<img\b/i.test(chunk.content)) {
    const contentWidth = widthClass === 'compact' ? 360 : 620;

    return estimateRawHtmlHeight(chunk.content, contentWidth);
  }

  if (fenceLanguage && fenceLanguage !== 'html-live' && fenceLanguage !== 'tikz') {
    return Math.max(chunk.estimatedHeight, estimateWrappedCodeHeight(chunk.content, widthClass));
  }

  if (fenceLanguage === 'html-live') {
    const sandboxHeight = /<!--\s*sandbox-height:\s*(\d+)\s*-->/i.exec(chunk.content)?.[1];
    const baseHeight = sandboxHeight ? Number(sandboxHeight) : chunk.estimatedHeight;
    const responsiveHeight = widthClass === 'compact'
      ? Math.ceil(baseHeight * 1.35)
      : Math.ceil(baseHeight * 1.15);
    const isTimeline = /timeline-shell/.test(chunk.content);
    const stableHeight = isTimeline && widthClass === 'compact'
      ? Math.max(520, responsiveHeight)
      : responsiveHeight;

    return Math.max(chunk.estimatedHeight, stableHeight + 48);
  }

  return chunk.estimatedHeight;
}

export function getChunkIndexForWord(wordIndex: number | null, wordOffsets: number[], wordCounts: number[]) {
  if (wordIndex === null) {
    return -1;
  }

  for (let index = 0; index < wordOffsets.length; index += 1) {
    const startIndex = wordOffsets[index];
    const endIndex = startIndex + wordCounts[index];

    if (wordIndex >= startIndex && wordIndex < endIndex) {
      return index;
    }
  }

  return -1;
}
