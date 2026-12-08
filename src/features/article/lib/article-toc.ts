export type ArticleTocHeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

export interface ArticleTocHeadingDescriptor {
  label: string;
  level: ArticleTocHeadingLevel;
}

function normalizeMarkdownHeadingLabel(label: string) {
  return label
    .replace(/\s+#+\s*$/, '')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/<[^>]*>/g, '')
    .replace(/[`*_~]/g, '')
    .replace(/\\([\\`*_[\]{}()#+.!~-])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Extracts ATX headings while excluding fenced code from the article TOC. */
export function extractArticleTocHeadings(markdown: string): ArticleTocHeadingDescriptor[] {
  const headings: ArticleTocHeadingDescriptor[] = [];
  let fenceMarker = '';

  for (const line of markdown.split(/\r?\n/)) {
    const fenceMatch = /^\s*(```|~~~)/.exec(line);

    if (fenceMatch) {
      fenceMarker = fenceMarker === fenceMatch[1] ? '' : (fenceMarker || fenceMatch[1]);
      continue;
    }

    if (fenceMarker) {
      continue;
    }

    const headingMatch = /^\s*(#{1,6})\s+(.+?)\s*$/.exec(line);

    if (!headingMatch) {
      continue;
    }

    const label = normalizeMarkdownHeadingLabel(headingMatch[2]);

    if (label) {
      headings.push({
        label,
        level: headingMatch[1].length as ArticleTocHeadingLevel,
      });
    }
  }

  return headings;
}
