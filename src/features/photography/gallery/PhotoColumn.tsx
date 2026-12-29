import { memo, useState, type CSSProperties } from 'react';
import {
  getColumnPhase,
  getColumnTiles,
  getVisibleRange,
  type MasonryColumn,
  type MasonryTile,
  type VerticalRange,
} from './gallery-layout';
import { PhotoTile, type OpenPhoto } from './PhotoTile';

const MIN_OVERSCAN_PX = 1600;
const OVERSCAN_SCREENS = 1.35;

/** The viewport may lag behind by this much, because the overscan covers it. */
export const SCROLL_STEP_PX = MIN_OVERSCAN_PX / 4;

interface PhotoColumnProps {
  readonly canPrefetch: boolean;
  readonly canvasHeight: number;
  readonly column: MasonryColumn;
  readonly motionTime: number;
  readonly onOpen: OpenPhoto;
  readonly viewport: VerticalRange;
}

const expand = ({ bottom, top }: VerticalRange, margin: number) => ({ bottom: bottom + margin, top: top - margin });

const overlaps = ({ item, projectedTop }: MasonryTile, { bottom, top }: VerticalRange) => (
  projectedTop < bottom && projectedTop + item.height > top
);

export const PhotoColumn = memo(function PhotoColumn({
  canPrefetch,
  canvasHeight,
  column,
  motionTime,
  onOpen,
  viewport,
}: PhotoColumnProps) {
  const [motionDelay] = useState(() => -getColumnPhase(column, motionTime));
  const overscan = Math.max(MIN_OVERSCAN_PX, (viewport.bottom - viewport.top) * OVERSCAN_SCREENS);
  const visible = getVisibleRange(viewport, canvasHeight);
  const nearby = expand(viewport, SCROLL_STEP_PX);

  return (
    <div className="gallery-column" style={{ left: column.left, width: column.width }}>
      <div
        className={`gallery-column-track gallery-motion-${column.direction}`}
        style={{
          '--column-cycle': `${column.height}px`,
          '--column-cycle-negative': `-${column.height}px`,
          '--column-duration': `${column.durationMs}ms`,
          '--motion-delay': `${motionDelay}ms`,
        } as CSSProperties}
      >
        {getColumnTiles(column, expand(viewport, overscan), motionTime).map((tile) => (
          <PhotoTile
            canPrefetch={canPrefetch}
            isNearby={overlaps(tile, nearby)}
            isVisible={overlaps(tile, visible)}
            item={tile.item}
            key={tile.key}
            onOpen={onOpen}
            top={tile.top}
          />
        ))}
      </div>
    </div>
  );
});
