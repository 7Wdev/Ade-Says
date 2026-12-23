import assert from 'node:assert/strict';
import test from 'node:test';
import { isArticleWordToken, splitArticleTextTokens } from '../src/features/article/lib/article-words.ts';
import {
  ARTICLE_BOOKMARK_STORAGE_KEY,
  readArticleBookmarks,
  writeArticleBookmarks,
} from '../src/features/article/lib/article-bookmarks.ts';
import { extractArticleTocHeadings } from '../src/features/article/lib/article-toc.ts';
import { parseBilingualContent } from '../src/features/article/lib/bilingual-content.ts';
import {
  buildMasonryLayout,
  getColumnDurationMs,
  getGalleryColumnCount,
  getVirtualColumnItems,
  getVisibleCanvasRange,
} from '../src/features/photography/lib/gallery-layout.ts';
import {
  buildNotFoundSeo,
  buildPortfolioSeo,
  formatIsoDate,
} from '../src/lib/seo/seo-metadata.ts';
import { searchPosts } from '../src/lib/search/search-ranking.ts';
import {
  normalizeContentPath,
  resolveRelativeContentAssetPath,
  toContentAssetKey,
} from '../src/lib/content/post-assets.ts';
import {
  getPostPageId,
  getPostPageOrder,
  parseMarkdownDocument,
} from '../src/lib/content/post-parser.ts';

function createSearchDocument(id, title, content, options = {}) {
  return {
    content,
    meta: {
      author: 'Ade Issawe',
      date: options.date ?? '2026-01-01',
      excerpt: options.excerpt ?? content,
      id,
      pinned: options.pinned,
      tags: options.tags ?? [],
      title,
    },
  };
}

function createPhoto(id, width, height) {
  return {
    alt: id,
    height,
    id,
    originalSrc: `/${id}.jpg`,
    thumbHeight: height,
    thumbSrc: `/${id}.webp`,
    thumbWidth: width,
    width,
  };
}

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
  const headings = extractArticleTocHeadings([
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

test('bookmark persistence preserves the versioned key and valid word indices', () => {
  const storage = new Map([
    [ARTICLE_BOOKMARK_STORAGE_KEY, JSON.stringify({
      'post:page:en:10': { updatedAt: 123, wordIndex: 4 },
      invalid: { updatedAt: 'never', wordIndex: 2.5 },
    })],
  ]);
  const previousWindow = globalThis.window;
  globalThis.window = {
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
  };

  try {
    assert.deepEqual(readArticleBookmarks(), {
      'post:page:en:10': { updatedAt: 123, wordIndex: 4 },
    });
    writeArticleBookmarks({ next: { updatedAt: 456, wordIndex: 8 } });
    assert.deepEqual(JSON.parse(storage.get(ARTICLE_BOOKMARK_STORAGE_KEY)), {
      next: { updatedAt: 456, wordIndex: 8 },
    });
  } finally {
    globalThis.window = previousWindow;
  }
});

test('bookmark tokens preserve bilingual words, whitespace and punctuation', () => {
  const text = 'مرحبا بالعَالَم، test-case 32!';
  const tokens = splitArticleTextTokens(text);
  assert.equal(tokens.join(''), text);
  assert.deepEqual(tokens.filter(isArticleWordToken), ['مرحبا', 'بالعَالَم', 'test-case', '32']);
});

test('gallery visibility ignores the parts of a tile clipped by the canvas', () => {
  // Above the fold the grid starts below the viewport top, so tiles projected over it stay hidden.
  assert.deepEqual(getVisibleCanvasRange(-432, 468, 5000), { top: 0, bottom: 468 });
  assert.deepEqual(getVisibleCanvasRange(1000, 1900, 5000), { top: 1000, bottom: 1900 });
  assert.deepEqual(getVisibleCanvasRange(4800, 5700, 5000), { top: 4800, bottom: 5000 });
});

test('gallery layout preserves responsive columns and virtual repeats', () => {
  const photos = [
    createPhoto('one', 1200, 800),
    createPhoto('two', 800, 1200),
    createPhoto('three', 1000, 1000),
    createPhoto('four', 1200, 900),
  ];

  assert.equal(getGalleryColumnCount(819), 2);
  assert.equal(getGalleryColumnCount(820), 3);
  assert.equal(getGalleryColumnCount(1120), 4);
  assert.equal(getGalleryColumnCount(1560), 5);

  const layout = buildMasonryLayout(photos, 1120);
  assert.equal(layout.columns.length, 4);
  assert.equal(layout.items.length, photos.length);
  assert.ok(layout.height > 0);

  const column = layout.columns[0];
  const duration = getColumnDurationMs(column.height);
  const visibleItems = getVirtualColumnItems(column, -1000, 2000, 0, duration);
  assert.ok(visibleItems.length > 0);
  assert.ok(visibleItems.every((item) => item.item.columnIndex === column.index));

  const referenceColumn = layout.columns[1];
  const referenceDuration = getColumnDurationMs(referenceColumn.height);
  const item = referenceColumn.items[0];
  const phase = referenceDuration * 2 - 13000 % referenceDuration;
  const expectedKeys = [
    `${item.photo.id}--1`,
    `${item.photo.id}-0`,
    `${item.photo.id}-1`,
  ];
  assert.deepEqual(
    getVirtualColumnItems(referenceColumn, -referenceColumn.height, referenceColumn.height + 1, phase, referenceDuration)
      .map(({ key }) => key),
    expectedKeys,
  );
});

test('search ranking is title-first, fuzzy, stable, and cache-safe', () => {
  const documents = [
    createSearchDocument('quantum', 'Quantum Physics Notes', 'waves particles equations'),
    createSearchDocument('garden', 'Garden Notes', 'quantum physics appears in a footnote'),
    createSearchDocument('stego', 'Steganography', 'hiding information inside images'),
  ];

  assert.deepEqual(
    searchPosts('', documents).map((result) => result.post.meta.id),
    ['quantum', 'garden', 'stego'],
  );
  assert.equal(searchPosts('quantum physics', documents)[0].post.meta.id, 'quantum');
  assert.equal(searchPosts('steganograpy', documents)[0].post.meta.id, 'stego');

  const replacementDocuments = [
    createSearchDocument('replacement', 'Replacement Topic', 'new corpus'),
    createSearchDocument('second', 'Second Topic', 'another entry'),
    createSearchDocument('third', 'Third Topic', 'last entry'),
  ];
  assert.equal(searchPosts('replacement', replacementDocuments)[0].post.meta.id, 'replacement');
});

test('SEO helpers emit canonical portfolio and noindex metadata', () => {
  const portfolio = buildPortfolioSeo('/assets/dev.webp');
  const notFound = buildNotFoundSeo('Not Found', 'Missing route', '/missing');

  assert.equal(portfolio.canonicalPath, '/portfolio');
  assert.equal(portfolio.type, 'website');
  assert.equal(notFound.robots, 'noindex,follow');
  assert.equal(formatIsoDate('2026-04-18'), '2026-04-18T00:00:00.000Z');
});
