interface Numbering {
  isStale: boolean;
  observer: MutationObserver;
}

const numberings = new WeakMap<HTMLElement, Numbering>();

function watchWords(reader: HTMLElement) {
  const observer = new MutationObserver(() => { numbering.isStale = true; });
  const numbering: Numbering = { isStale: true, observer };
  observer.observe(reader, { attributeFilter: ['data-article-word-index'], childList: true, subtree: true });
  numberings.set(reader, numbering);
  return numbering;
}

/** Numbers the words in document order. Bookmarks store this number. */
export function numberWords(reader: HTMLElement) {
  const numbering = numberings.get(reader) ?? watchWords(reader);
  // React may have added a block just before this event.
  if (!numbering.observer.takeRecords().length && !numbering.isStale) return;

  reader.querySelectorAll<HTMLElement>('.article-word').forEach((word, index) => {
    const position = String(index);
    if (word.dataset.articleWordIndex !== position) word.dataset.articleWordIndex = position;
  });
  numbering.observer.takeRecords();
  numbering.isStale = false;
}

export function findWord(reader: HTMLElement, index: number) {
  numberWords(reader);
  return reader.querySelector<HTMLElement>(`[data-article-word-index="${index}"]`);
}

export function findWordAround(reader: HTMLElement, node: EventTarget | null) {
  const element = node instanceof Node && !(node instanceof Element) ? node.parentElement : node;
  const word = element instanceof Element ? element.closest<HTMLElement>('[data-article-word-index]') : null;
  return word && reader.contains(word) ? word : null;
}

export function findPressedWord(
  reader: HTMLElement,
  { clientX, clientY, target }: { clientX: number; clientY: number; target: EventTarget },
) {
  numberWords(reader);
  return findWordAround(reader, target) ?? findWordAround(reader, document.elementFromPoint(clientX, clientY));
}

export function getWordIndex(word: HTMLElement) {
  return Number(word.dataset.articleWordIndex);
}
