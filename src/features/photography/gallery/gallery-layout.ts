import type { PhotoAsset } from '@/types/photography';

const COLUMN_SPEED_PX_PER_SECOND = 38;
const COLUMN_OFFSET_MS = 13000;
const MIN_TILE_HEIGHT = 210;
const MAX_TILE_RATIO = 1.78;
/** Varies the heights, so that neighbors never line up. */
const RHYTHM = [1, 0.86, 1.12, 0.96, 1.05, 0.9];

export type MasonryPhoto = Pick<PhotoAsset, 'height' | 'id' | 'thumbSrc' | 'width'>;

export interface MasonryItem<TPhoto extends MasonryPhoto = PhotoAsset> {
  readonly height: number;
  readonly index: number;
  readonly photo: TPhoto;
  readonly top: number;
  readonly width: number;
}

export interface MasonryColumn<TPhoto extends MasonryPhoto = PhotoAsset> {
  readonly direction: 'up' | 'down';
  /** The time for one full cycle. */
  readonly durationMs: number;
  readonly height: number;
  readonly index: number;
  readonly items: readonly MasonryItem<TPhoto>[];
  readonly left: number;
  readonly width: number;
}

export interface MasonryTile<TPhoto extends MasonryPhoto = PhotoAsset> {
  readonly item: MasonryItem<TPhoto>;
  readonly key: string;
  /** Position on the canvas, with the motion of the column. */
  readonly projectedTop: number;
  /** Position inside the moving column. */
  readonly top: number;
}

export interface VerticalRange {
  readonly bottom: number;
  readonly top: number;
}

export function getGalleryColumnCount(width: number) {
  if (width >= 1560) return 5;
  if (width >= 1120) return 4;
  return width >= 820 ? 3 : 2;
}

export function buildMasonryLayout<TPhoto extends MasonryPhoto>(photos: readonly TPhoto[], width: number) {
  const columnCount = getGalleryColumnCount(width);
  const gap = width >= 820 ? 22 : 16;
  const columnWidth = (width - gap * (columnCount - 1)) / columnCount;
  const heights = Array.from({ length: columnCount }, () => 0);
  const items = heights.map((): MasonryItem<TPhoto>[] => []);

  photos.forEach((photo, index) => {
    const shortest = heights.indexOf(Math.min(...heights));
    const height = columnWidth * (photo.height / photo.width) * RHYTHM[index % RHYTHM.length];
    const item = {
      height: Math.min(Math.max(height, MIN_TILE_HEIGHT), columnWidth * MAX_TILE_RATIO),
      index,
      photo,
      top: heights[shortest],
      width: columnWidth,
    };
    items[shortest].push(item);
    heights[shortest] += item.height + gap;
  });

  const columns = heights.map((columnHeight, index): MasonryColumn<TPhoto> => {
    const height = Math.max(columnHeight, 1);
    return {
      direction: index % 2 === 0 ? 'up' : 'down',
      durationMs: (height / COLUMN_SPEED_PX_PER_SECOND) * 1000,
      height,
      index,
      items: items[index],
      left: index * (columnWidth + gap),
      width: columnWidth,
    };
  });
  return { columns, height: Math.max(...heights) };
}

/** How far the column is into its cycle, in milliseconds. */
export function getColumnPhase({ durationMs, index }: Pick<MasonryColumn, 'durationMs' | 'index'>, motionTime: number) {
  return (motionTime + index * COLUMN_OFFSET_MS) % durationMs;
}

/** The tiles inside the range. Each column repeats without an end. */
export function getColumnTiles<TPhoto extends MasonryPhoto>(
  column: MasonryColumn<TPhoto>,
  range: VerticalRange,
  motionTime: number,
) {
  const tiles: MasonryTile<TPhoto>[] = [];
  if (!column.items.length) return tiles;

  const distance = (getColumnPhase(column, motionTime) / column.durationMs) * column.height;
  const offset = column.direction === 'up' ? -distance : distance;
  const firstCycle = Math.floor((range.top - offset) / column.height) - 1;
  const lastCycle = Math.ceil((range.bottom - offset) / column.height);

  for (let cycle = firstCycle; cycle <= lastCycle; cycle += 1) {
    const cycleTop = cycle * column.height;
    for (const item of column.items) {
      const projectedTop = item.top + offset + cycleTop;
      if (projectedTop > range.bottom) break;
      if (projectedTop + item.height < range.top) continue;
      tiles.push({ item, key: `${item.photo.id}-${cycle}`, projectedTop, top: item.top + cycleTop });
    }
  }
  return tiles;
}

/** The part of the canvas inside the viewport. */
export function getVisibleRange(viewport: VerticalRange, canvasHeight: number): VerticalRange {
  return { bottom: Math.min(viewport.bottom, canvasHeight), top: Math.max(viewport.top, 0) };
}
