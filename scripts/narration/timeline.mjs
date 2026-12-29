import { chromium } from '@playwright/test';
import { getNarrationTargets } from '../../src/features/article/narration/narration-timeline.ts';

const PORT = process.env.NARRATION_PORT ?? 4323;

/** Collects the words to highlight from the real page, including formulas and code. */
export async function readTargets(slug, language) {
  const origin = `http://127.0.0.1:${PORT}`;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.route((url) => url.origin !== origin, (route) => route.abort());
    await page.goto(`${origin}/post/${slug}`);
    if (language === 'ar') await page.locator('m3e-button-segment[value="ar"]').click();

    const direction = language === 'ar' ? 'rtl' : 'ltr';
    const article = page.locator(`.article-content[dir="${direction}"] .virtual-article`);
    await article.locator('.article-word').first().waitFor();
    await article.locator('.article-block-skeleton').first().waitFor({ state: 'detached' });

    const targets = await article.evaluateHandle(getNarrationTargets);
    return await targets.evaluate((nodes) => nodes.map((node) => (
      node.querySelector('annotation')?.textContent ?? node.textContent.trim()
    )));
  } finally {
    await browser.close();
  }
}

/** Compares letters only, so contractions and Arabic vowel marks still match. */
function getLetters(text) {
  return text.normalize('NFD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

/** Matches the spoken words with the words on the page. Each cue is `[startMs, endMs, targetIndex]`. */
export function buildTimeline(targets, words, title, dictionary = {}) {
  const letters = words.flatMap(({ end, start, word }) => (
    Array.from({ length: getLetters(word).length }, () => ({ end, start }))
  ));
  const spoken = words.map(({ word }) => getLetters(word)).join('');
  const spokenTitle = getLetters(title);
  if (!spoken.startsWith(spokenTitle)) throw new Error('The recording does not start with the title.');

  let position = spokenTitle.length;
  const cues = [];
  for (const [index, target] of targets.entries()) {
    const expected = getLetters(Object.hasOwn(dictionary, target) ? dictionary[target] : target);
    if (!expected || !spoken.startsWith(expected, position)) {
      throw new Error(`Review target ${index} (${target}) near ${spoken.slice(position, position + 35)}.`);
    }

    const { start } = letters[position];
    position += expected.length;
    const { end } = letters[position - 1];
    const previous = cues.at(-1);
    if (previous && previous[1] > start) previous[1] = start;
    cues.push([start, end, index]);
  }

  if (targets.length === 0 || position !== spoken.length || cues.some(([start, end]) => end <= start)) {
    throw new Error('Review the trailing speech and overlapping words before publishing.');
  }
  return { count: targets.length, cues };
}
