import assert from 'node:assert/strict';
import test from 'node:test';
import { extractHeadings } from '../../src/features/article/compile/extract-headings.ts';
import { parseBilingualContent } from '../../src/lib/content/bilingual-content.ts';
import {
  normalizeContentPath,
  resolveRelativeContentAssetPath,
  toContentAssetKey,
} from '../../src/lib/content/post-assets.ts';
import { getPostPageId, getPostPageOrder, parseMarkdownDocument } from '../../src/lib/content/post-parser.ts';

test('bilingual content keeps the authoring delimiter contract', () => {
  assert.deepEqual(parseBilingualContent('English\n\n===AR===\n\nالعربية'), {
    ar: 'العربية',
    en: 'English',
  });
  assert.deepEqual(parseBilingualContent('English only'), { ar: '', en: 'English only' });
});

test('post parsing preserves flat frontmatter and multi-page ordering', () => {
  const parsed = parseMarkdownDocument([
    '\uFEFF---',
    'title: "A title: with punctuation"',
    'pinned: true',
    '---',
    'Article body',
  ].join('\n'));

  assert.deepEqual(parsed, {
    content: 'Article body',
    fields: {
      pinned: 'true',
      title: 'A title: with punctuation',
    },
  });
  assert.equal(getPostPageOrder('index.md'), 0);
  assert.equal(getPostPageOrder('02-results.md'), 2);
  assert.equal(getPostPageOrder('appendix.md'), Number.MAX_SAFE_INTEGER);
  assert.equal(getPostPageId('chapters\\02-results.md'), 'chapters/02-results');
});

test('content asset paths resolve consistently across importers and generators', () => {
  const markdownPath = '../../content/posts/example/chapters/02-results.md';
  const resolvedPath = resolveRelativeContentAssetPath('../assets/chart.png', markdownPath);

  assert.equal(resolvedPath, '../../content/posts/example/assets/chart.png');
  assert.equal(toContentAssetKey(resolvedPath), 'content/posts/example/assets/chart.png');
  assert.equal(resolveRelativeContentAssetPath('https://example.com/chart.png', markdownPath), undefined);
  assert.equal(normalizeContentPath('content/posts/example/./assets/../cover.webp'), 'content/posts/example/cover.webp');
});

test('TOC extraction ignores code fences and normalizes Markdown labels', () => {
  const headings = extractHeadings([
    '# [Opening](https://example.com)',
    '```md',
    '## Not a heading',
    '```',
    '## **Visible** `section`',
  ].join('\n'));

  assert.deepEqual(headings, [
    { label: 'Opening', level: 1 },
    { label: 'Visible section', level: 2 },
  ]);
});
