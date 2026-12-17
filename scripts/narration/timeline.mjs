import { chromium } from '@playwright/test';
import { getNarrationTargets } from '../../src/features/article/lib/narration.ts';

/** Run the reader's selector in the actual hydrated article, including technical expressions. */
export async function renderedTargets(slug, language) {
  const port = Number(process.env.NARRATION_PORT ?? 4323);
  const origin = 'http://127.0.0.1:' + port;
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await page.goto(origin + '/post/' + slug);
    if (language === 'ar') await page.locator('m3e-button-segment[value="ar"]').click();
    const article = page.locator('.article-content[dir="' + (language === 'ar' ? 'rtl' : 'ltr') + '"] .virtual-article');
    await article.locator('.article-word').first().waitFor();
    await article.locator('.article-block-skeleton').first().waitFor({ state: 'detached' });
    const targets = await article.evaluateHandle(getNarrationTargets);
    return await targets.evaluate(nodes => nodes.map(node =>
      node.querySelector('annotation')?.textContent ?? node.textContent.trim()));
  } finally {
    await browser.close();
  }
}

/** Compare letters across token boundaries so contractions and Arabic vowel marks stay synchronized. */
function letters(text) {
  return text.normalize('NFD').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

export function timeline(targets, words, title, replacements = {}) {
  let spoken = '';
  const spans = [];
  for (const { word, start, end } of words) {
    const token = letters(word);
    spoken += token;
    for (let i = 0; i < token.length; i++) spans.push([start, end]);
  }
  const prefix = letters(title);
  if (!spoken.startsWith(prefix)) throw Error('Check the spoken title');
  let position = prefix.length;
  const cues = [];
  for (const [index, target] of targets.entries()) {
    const token = letters(Object.hasOwn(replacements, target) ? replacements[target] : target);
    if (!token || !spoken.startsWith(token, position)) {
      throw Error('Review target ' + index + ' (' + target + ') near ' + spoken.slice(position, position + 35));
    }
    const start = spans[position][0];
    position += token.length;
    const end = spans[position - 1][1];
    const previous = cues.at(-1);
    if (previous && previous[1] > start) previous[1] = start;
    cues.push([start, end, index]);
  }
  if (!targets.length || position !== spoken.length || cues.some(([start, end]) => !(end > start))) {
    throw Error('Review trailing speech or overlapping words before publishing');
  }
  return { count: targets.length, cues };
}
