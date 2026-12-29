import assert from 'node:assert/strict';
import test from 'node:test';
import { isWord, splitTokens } from '../src/features/article/reader/word-tokens.ts';
import {
  BOOKMARKS_KEY,
  readBookmarks,
  writeBookmarks,
} from '../src/features/article/bookmarks/bookmark-store.ts';
import { extractHeadings } from '../src/features/article/compile/extract-headings.ts';
import { parseBilingualContent } from '../src/lib/content/bilingual-content.ts';
import {
  buildMasonryLayout,
  getColumnTiles,
  getGalleryColumnCount,
  getVisibleRange,
} from '../src/features/photography/gallery/gallery-layout.ts';
import { buildNotFoundSeo, buildPortfolioSeo } from '../src/lib/seo/seo-metadata.ts';
import { formatIsoDate } from '../src/lib/seo/site.ts';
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

test('bookmark persistence preserves the versioned key and valid word indices', () => {
  const storage = new Map([
    [BOOKMARKS_KEY, JSON.stringify({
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
    assert.deepEqual(readBookmarks(), {
      'post:page:en:10': { updatedAt: 123, wordIndex: 4 },
    });
    writeBookmarks({ next: { updatedAt: 456, wordIndex: 8 } });
    assert.deepEqual(JSON.parse(storage.get(BOOKMARKS_KEY)), {
      next: { updatedAt: 456, wordIndex: 8 },
    });
  } finally {
    globalThis.window = previousWindow;
  }
});

test('bookmark tokens preserve bilingual words, whitespace and punctuation', () => {
  const text = 'مرحبا بالعَالَم، test-case 32!';
  const tokens = splitTokens(text);
  assert.equal(tokens.join(''), text);
  assert.deepEqual(tokens.filter(isWord), ['مرحبا', 'بالعَالَم', 'test-case', '32']);
});

test('gallery visibility ignores the parts of a tile clipped by the canvas', () => {
  assert.deepEqual(getVisibleRange({ top: -432, bottom: 468 }, 5000), { top: 0, bottom: 468 });
  assert.deepEqual(getVisibleRange({ top: 1000, bottom: 1900 }, 5000), { top: 1000, bottom: 1900 });
  assert.deepEqual(getVisibleRange({ top: 4800, bottom: 5700 }, 5000), { top: 4800, bottom: 5000 });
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

  const { columns, height } = buildMasonryLayout(photos, 1120);
  assert.equal(columns.length, 4);
  assert.equal(columns.flatMap(({ items }) => items).length, photos.length);
  assert.ok(height > 0);

  const tiles = getColumnTiles(columns[0], { top: -1000, bottom: 2000 }, 0);
  assert.ok(tiles.length > 0);
  assert.ok(tiles.every(({ item }) => columns[0].items.includes(item)));

  const column = columns[1];
  const phase = column.durationMs * 2 - 13000 % column.durationMs;
  const { id } = column.items[0].photo;
  assert.deepEqual(
    getColumnTiles(column, { top: -column.height, bottom: column.height + 1 }, phase).map(({ key }) => key),
    [`${id}--1`, `${id}-0`, `${id}-1`],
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
