import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildMasonryLayout,
  getColumnTiles,
  getGalleryColumnCount,
  getVisibleRange,
} from '../../src/features/photography/gallery/gallery-layout.ts';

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
