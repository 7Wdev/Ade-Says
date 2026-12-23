import type { PhotoAsset } from '../../../types/photography';

const GALLERY_COLUMN_SPEED_PX_PER_SECOND = 38;

/** The opening thumbnails are selected from these fields before the full photo records are needed. */
export type MasonryPhoto = Pick<PhotoAsset, 'height' | 'id' | 'thumbSrc' | 'width'>;

export interface MasonryItem<TPhoto extends MasonryPhoto = PhotoAsset> {
  readonly photo: TPhoto;
  readonly index: number;
  readonly top: number;
  readonly left: number;
  readonly width: number;
  readonly height: number;
  readonly columnIndex: number;
}

export interface MasonryColumn<TPhoto extends MasonryPhoto = PhotoAsset> {
  readonly index: number;
  readonly direction: 'up' | 'down';
  readonly left: number;
  readonly width: number;
  readonly height: number;
  readonly items: readonly MasonryItem<TPhoto>[];
}

export interface MasonryLayout<TPhoto extends MasonryPhoto = PhotoAsset> {
  readonly height: number;
  readonly items: readonly MasonryItem<TPhoto>[];
  readonly columns: readonly MasonryColumn<TPhoto>[];
}

export interface VirtualMasonryItem<TPhoto extends MasonryPhoto = PhotoAsset> {
  readonly projectedTop: number;
  readonly item: MasonryItem<TPhoto>;
  readonly key: string;
  readonly top: number;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

/** Returns the responsive column count used by the gallery layout. */
export function getGalleryColumnCount(width: number) {
  if (width >= 1560) return 5;
  if (width >= 1120) return 4;
  if (width >= 820) return 3;
  return 2;
}

/** Keeps every column moving at the same apparent pixel speed. */
export function getColumnDurationMs(height: number) {
  return (Math.max(height, 1) / GALLERY_COLUMN_SPEED_PX_PER_SECOND) * 1000;
}

/** Builds the deterministic masonry geometry shared by rendering and virtualization. */
export function buildMasonryLayout<TPhoto extends MasonryPhoto>(
  photos: readonly TPhoto[],
  width: number,
): MasonryLayout<TPhoto> {
  if (width <= 0) {
    return { height: 0, items: [], columns: [] };
  }

  const columnCount = getGalleryColumnCount(width);
  const gap = width >= 820 ? 22 : 16;
  const columnWidth = (width - gap * (columnCount - 1)) / columnCount;
  const columnHeights = Array.from({ length: columnCount }, () => 0);
  const columnItems: MasonryItem<TPhoto>[][] = Array.from({ length: columnCount }, () => []);
  const items = photos.map((photo, index) => {
    const columnIndex = columnHeights.indexOf(Math.min(...columnHeights));
    const naturalHeight = columnWidth * (photo.height / photo.width);
    const rhythm = [1, 0.86, 1.12, 0.96, 1.05, 0.9][index % 6];
    const height = clamp(naturalHeight * rhythm, 210, columnWidth * 1.78);
    const item = {
      photo,
      index,
      top: columnHeights[columnIndex],
      left: columnIndex * (columnWidth + gap),
      width: columnWidth,
      height,
      columnIndex,
    };

    columnHeights[columnIndex] += height + gap;
    columnItems[columnIndex].push(item);
    return item;
  });

  const columns = columnItems.map((columnPhotos, index) => ({
    index,
    direction: index % 2 === 0 ? 'up' as const : 'down' as const,
    left: index * (columnWidth + gap),
    width: columnWidth,
    height: Math.max(columnHeights[index], 1),
    items: columnPhotos,
  }));

  return {
    height: Math.max(...columnHeights, 0),
    items,
    columns,
  };
}

/** Selects only repeated column items that intersect the overscanned viewport. */
export function getVirtualColumnItems<TPhoto extends MasonryPhoto>(
  column: MasonryColumn<TPhoto>,
  visibleTop: number,
  visibleBottom: number,
  motionTime: number,
  durationMs: number,
) {
  const cycleHeight = Math.max(column.height, 1);
  const phaseTime = (motionTime + column.index * 13000) % durationMs;
  const offset = (phaseTime / durationMs) * cycleHeight;
  const signedOffset = column.direction === 'up' ? -offset : offset;
  const virtualItems: VirtualMasonryItem<TPhoto>[] = [];

  if (!column.items.length) return virtualItems;

  // Include the neighboring cycles at fractional boundaries. The tile checks below decide visibility.
  const firstRepeat = Math.floor((visibleTop - signedOffset) / cycleHeight) - 1;
  const lastRepeat = Math.ceil((visibleBottom - signedOffset) / cycleHeight);

  for (let repeat = firstRepeat; repeat <= lastRepeat; repeat += 1) {
    const cycleOffset = repeat * cycleHeight;
    let low = 0;
    let high = column.items.length;

    // Tile bottoms are ordered inside each column, so skip directly to the first visible tile.
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      const item = column.items[middle];
      const currentTop = item.top + signedOffset + cycleOffset;
      if (currentTop + item.height < visibleTop) low = middle + 1;
      else high = middle;
    }

    for (let index = low; index < column.items.length; index += 1) {
      const item = column.items[index];
      if (item.top + signedOffset + cycleOffset > visibleBottom) break;
      virtualItems.push({
        projectedTop: item.top + signedOffset + cycleOffset,
        item,
        key: `${item.photo.id}-${repeat}`,
        top: item.top + cycleOffset,
      });
    }
  }

  return virtualItems;
}

/** The canvas clips repeated tiles above and below it, so only this part of the viewport shows photos. */
export function getVisibleCanvasRange(viewportTop: number, viewportBottom: number, canvasHeight: number) {
  return { top: Math.max(viewportTop, 0), bottom: Math.min(viewportBottom, canvasHeight) };
}

export function getMotionDelay(
  motionTime: number,
  columnIndex: number,
  durationMs: number,
) {
  return -((motionTime + columnIndex * 13000) % durationMs);
}
