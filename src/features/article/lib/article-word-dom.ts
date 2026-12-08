/** DOM helpers for stable narration and bookmark word indices. */
export type ArticleBookmarkLineMarkerState = {
  sequence: number;
  side: 'left' | 'right';
  state: 'active' | 'removing';
  top: number;
  wordIndex: number;
};

type ArticleBookmarkWordState = 'active' | 'entering' | 'removing';

export function normalizeArticleWordIndexes(root: HTMLElement) {
  const words = root.querySelectorAll<HTMLElement>('.narration-word');

  words.forEach((word, index) => {
    const wordIndex = String(index);

    if (word.getAttribute('data-article-word-index') !== wordIndex) {
      word.setAttribute('data-article-word-index', wordIndex);
    }
  });
}

export function getArticleWord(root: HTMLElement, wordIndex: number) {
  return root.querySelector<HTMLElement>(`[data-article-word-index="${wordIndex}"]`);
}

export function getArticleWordFromEventTarget(root: HTMLElement, target: EventTarget | null) {
  if (target instanceof Element) {
    const word = target.closest<HTMLElement>('[data-article-word-index]');

    return word && root.contains(word) ? word : null;
  }

  if (target instanceof Node) {
    const element = target.parentElement;

    if (!element) {
      return null;
    }

    const word = element.closest<HTMLElement>('[data-article-word-index]');

    return word && root.contains(word) ? word : null;
  }

  return null;
}

export function getArticleWordFromPoint(root: HTMLElement, clientX: number, clientY: number) {
  const element = document.elementFromPoint(clientX, clientY);

  if (!element) {
    return null;
  }

  const word = element.closest<HTMLElement>('[data-article-word-index]');

  return word && root.contains(word) ? word : null;
}

export function getArticleWordIndex(word: HTMLElement) {
  const index = Number(word.getAttribute('data-article-word-index'));

  return Number.isInteger(index) && index >= 0 ? index : null;
}

export function getBookmarkLineMarkerPlacement(root: HTMLElement, word: HTMLElement) {
  const wordRect = word.getClientRects()[0] ?? word.getBoundingClientRect();

  if (!wordRect.width || !wordRect.height) {
    return null;
  }

  const rootRect = root.getBoundingClientRect();
  const direction = window.getComputedStyle(root).direction;

  return {
    side: direction === 'rtl' ? 'left' : 'right',
    top: wordRect.top - rootRect.top + (wordRect.height / 2),
  } satisfies Pick<ArticleBookmarkLineMarkerState, 'side' | 'top'>;
}

function setBookmarkWordState(
  word: HTMLElement,
  state: ArticleBookmarkWordState,
  scheduleCleanup: (word: HTMLElement) => void,
) {
  if (word.getAttribute('data-bookmark-state') === state) {
    return;
  }

  word.setAttribute('data-bookmark-state', state);

  if (state === 'removing') {
    scheduleCleanup(word);
  }
}

export function applyBookmarkStyles(
  root: HTMLElement,
  activeIndex: number | null,
  scheduleEntryCompletion: (word: HTMLElement) => void,
  scheduleCleanup: (word: HTMLElement) => void,
  shouldAnimateEntry: (wordIndex: number) => boolean,
) {
  normalizeArticleWordIndexes(root);

  const words = root.querySelectorAll<HTMLElement>('[data-article-word-index]');

  for (const word of words) {
    const wordIndex = getArticleWordIndex(word);
    const currentState = word.getAttribute('data-bookmark-state');

    if (wordIndex === null) {
      word.removeAttribute('data-bookmark-state');
      continue;
    }

    if (wordIndex === activeIndex) {
      if (currentState === 'active' || currentState === 'entering') {
        continue;
      }

      const nextState = shouldAnimateEntry(wordIndex) ? 'entering' : 'active';
      setBookmarkWordState(word, nextState, scheduleCleanup);

      if (nextState === 'entering') {
        scheduleEntryCompletion(word);
      }
    } else if (currentState === 'active' || currentState === 'entering' || currentState === 'removing') {
      if (activeIndex === null) {
        setBookmarkWordState(word, 'removing', scheduleCleanup);
      } else {
        word.removeAttribute('data-bookmark-state');
      }
    } else {
      word.removeAttribute('data-bookmark-state');
    }
  }
}

function setNarrationWordClass(word: Element | null, className: string) {
  if (word && word.getAttribute('class') !== className) {
    word.setAttribute('class', className);
  }
}

function getNarrationWord(root: HTMLElement, index: number) {
  return root.querySelector(`[data-narration-word-index="${index}"]`);
}

export function applyNarrationStyles(root: HTMLElement, activeIndex: number | null) {
  const words = root.querySelectorAll('.narration-word');

  for (let index = 0; index < words.length; index += 1) {
    const word = words[index];
    const wordIndex = Number(word.getAttribute('data-narration-word-index'));

    if (!Number.isFinite(wordIndex)) {
      continue;
    }

    if (wordIndex === activeIndex) {
      word.className = 'narration-word narration-word-active';
    } else if (activeIndex !== null && wordIndex < activeIndex) {
      word.className = 'narration-word narration-word-played';
    } else {
      word.className = 'narration-word';
    }
  }
}

export function applyNarrationIncrementally(root: HTMLElement, previousIndex: number | null, activeIndex: number | null) {
  if (
    previousIndex === null ||
    activeIndex === null ||
    activeIndex < previousIndex ||
    activeIndex - previousIndex > 120
  ) {
    applyNarrationStyles(root, activeIndex);
    return;
  }

  if (previousIndex === activeIndex) {
    setNarrationWordClass(getNarrationWord(root, activeIndex), 'narration-word narration-word-active');
    return;
  }

  setNarrationWordClass(getNarrationWord(root, previousIndex), 'narration-word narration-word-played');

  for (let index = previousIndex + 1; index < activeIndex; index += 1) {
    setNarrationWordClass(getNarrationWord(root, index), 'narration-word narration-word-played');
  }

  setNarrationWordClass(getNarrationWord(root, activeIndex), 'narration-word narration-word-active');
}
