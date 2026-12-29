import assert from 'node:assert/strict';
import test from 'node:test';
import { searchPosts } from '../../src/lib/search/search-ranking.ts';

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
