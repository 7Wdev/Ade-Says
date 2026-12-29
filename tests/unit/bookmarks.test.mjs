import assert from 'node:assert/strict';
import test from 'node:test';
import { BOOKMARKS_KEY, readBookmarks, writeBookmarks } from '../../src/features/article/bookmarks/bookmark-store.ts';
import { isWord, splitTokens } from '../../src/features/article/reader/word-tokens.ts';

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
