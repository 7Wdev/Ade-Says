import type { PhotoAsset } from '../../../types/photography';

const GALLERY_COLUMN_SPEED_PX_PER_SECOND = 38;

export interface MasonryItem {
  readonly photo: PhotoAsset;
  readonly index: number;
  readonly top: number;
  readonly left: number;
  readonly width: number;
  readonly height: number;
  readonly columnIndex: number;
}

export interface MasonryColumn {
  readonly index: number;
  readonly direction: 'up' | 'down';
  readonly left: number;
  readonly width: number;
  readonly height: number;
  readonly items: readonly MasonryItem[];
}

export interface MasonryLayout {
  readonly height: number;
  readonly items: readonly MasonryItem[];
  readonly columns: readonly MasonryColumn[];
}

export interface VirtualMasonryItem {
  readonly item: MasonryItem;
  readonly key: string;
  readonly top: number;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

/** Returns the responsive column count used by the gallery layout. */
export function getGalleryColumnCount(width: number) {
  if (width >= 1120) return 4;
  if (width >= 820) return 3;
  return 2;
}

/** Keeps every column moving at the same apparent pixel speed. */
export function getColumnDurationMs(height: number) {
  return (Math.max(height, 1) / GALLERY_COLUMN_SPEED_PX_PER_SECOND) * 1000;
}

/** Builds the deterministic masonry geometry shared by rendering and virtualization. */
export function buildMasonryLayout(
  photos: readonly PhotoAsset[],
  width: number,
): MasonryLayout {
  if (width <= 0) {
    return { height: 0, items: [], columns: [] };
  }

  const columnCount = getGalleryColumnCount(width);
  const gap = width >= 820 ? 22 : 16;
  const columnWidth = (width - gap * (columnCount - 1)) / columnCount;
  const columnHeights = Array.from({ length: columnCount }, () => 0);
  const columnItems: MasonryItem[][] = Array.from({ length: columnCount }, () => []);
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
export function getVirtualColumnItems(
  column: MasonryColumn,
  visibleTop: number,
  visibleBottom: number,
  motionTime: number,
  durationMs: number,
) {
  const cycleHeight = Math.max(column.height, 1);
  const phaseTime = (motionTime + column.index * 13000) % durationMs;
  const offset = (phaseTime / durationMs) * cycleHeight;
  const signedOffset = column.direction === 'up' ? -offset : offset;
  const virtualItems: VirtualMasonryItem[] = [];

  for (const item of column.items) {
    const currentBaseTop = item.top + signedOffset;
    const firstRepeat = Math.floor((visibleTop - currentBaseTop - item.height) / cycleHeight);
    const lastRepeat = Math.ceil((visibleBottom - currentBaseTop) / cycleHeight);

    for (let repeat = firstRepeat; repeat <= lastRepeat; repeat += 1) {
      const currentTop = currentBaseTop + repeat * cycleHeight;

      if (currentTop + item.height >= visibleTop && currentTop <= visibleBottom) {
        virtualItems.push({
          item,
          key: `${item.photo.id}-${repeat}`,
          top: item.top + repeat * cycleHeight,
        });
      }
    }
  }

  virtualItems.sort((first, second) => first.top - second.top);
  return virtualItems;
}

export function getMotionDelay(
  motionTime: number,
  columnIndex: number,
  durationMs: number,
) {
  return -((motionTime + columnIndex * 13000) % durationMs);
}
