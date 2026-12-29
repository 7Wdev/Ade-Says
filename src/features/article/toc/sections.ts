const MAX_LEVELS = 3;
const DEFAULT_SCROLL_MARGIN = 120;

export const HEADINGS = 'h1,h2,h3,h4,h5,h6';

export interface Section {
  heading: HTMLElement;
  /** Its entry in the M3E contents list. */
  item: HTMLElement;
}

/** Pairs headings with list entries. Empty while one side is still rendering. */
export function readSections(article: HTMLElement, tocRoot: ShadowRoot): Section[] {
  const items = [...tocRoot.querySelectorAll<HTMLElement>('m3e-toc-item')];
  const headings = [...article.querySelectorAll<HTMLElement>(HEADINGS)];
  const levels = headings.map(({ tagName }) => Number(tagName[1]));
  const lowestLevel = Math.min(...levels) + MAX_LEVELS;
  const listed = headings.filter((_, index) => levels[index] < lowestLevel);
  return listed.length === items.length ? listed.map((heading, index) => ({ heading, item: items[index] })) : [];
}

export function getScrollMargin(heading: HTMLElement) {
  return Number.parseFloat(window.getComputedStyle(heading).scrollMarginTop);
}

function isAtPageEnd() {
  const page = document.scrollingElement;
  return page !== null && Math.ceil(page.scrollTop + page.clientHeight) >= page.scrollHeight - 2;
}

/** Finds the section being read, starting from the last known one. */
export function findCurrentSection(sections: Section[], lastHeading: HTMLElement | undefined) {
  if (isAtPageEnd()) return sections[sections.length - 1];

  const margin = getScrollMargin(sections[0].heading);
  const line = Math.min(
    Math.max(1, window.innerHeight - 1),
    Math.max(1, (Number.isFinite(margin) ? margin : DEFAULT_SCROLL_MARGIN) + 1),
  );
  // Read live positions, because late images still move the headings.
  const hasPassed = ({ heading }: Section) => heading.getBoundingClientRect().top <= line;

  let index = Math.max(0, sections.findIndex(({ heading }) => heading === lastHeading));
  while (index > 0 && !hasPassed(sections[index])) index -= 1;
  while (index + 1 < sections.length && hasPassed(sections[index + 1])) index += 1;
  return sections[index];
}
