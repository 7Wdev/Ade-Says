import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { M3eShapeElement } from '@m3e/web/shape';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUTPUT_FILE = resolve(ROOT, 'src/generated/footer-shapes.svg');
// Material publishes hundredths of a percent. Whole numbers at that scale keep every digit.
const SCALE = 100;
const SIZE = 100 * SCALE;
// The footer draws each shape about 42 px wide, so this moves an edge by about 0.02 px.
const TOLERANCE = 0.05 * SCALE;

function distanceToSegment([x, y], [x1, y1], [x2, y2]) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = dx * dx + dy * dy;
  const position = length ? Math.min(1, Math.max(0, ((x - x1) * dx + (y - y1) * dy) / length)) : 0;
  return Math.hypot(x - x1 - position * dx, y - y1 - position * dy);
}

/** Drops vertices that lie on the line between their neighbours. */
function simplify(points) {
  let farthest = 0;
  let split = 0;
  for (let index = 1; index < points.length - 1; index += 1) {
    const distance = distanceToSegment(points[index], points[0], points.at(-1));
    if (distance > farthest) [farthest, split] = [distance, index];
  }
  if (farthest <= TOLERANCE) return [points[0], points.at(-1)];
  return [...simplify(points.slice(0, split + 1)).slice(0, -1), ...simplify(points.slice(split))];
}

function toPath(points) {
  let [x, y] = points[0];
  let path = `M${x} ${y}l`;
  for (const [nextX, nextY] of points.slice(1)) {
    for (const delta of [nextX - x, nextY - y]) {
      path += (delta < 0 || path.endsWith('l') ? '' : ' ') + delta;
    }
    [x, y] = [nextX, nextY];
  }
  return `${path}z`;
}

const [, shapeStyles] = M3eShapeElement.styles;
const symbols = shapeStyles.map(({ cssText }) => {
  const match = /^:host\(\[name="([^"]+)"\]\) \.wrapper \{ clip-path: polygon\(([^)]+)\); \}$/.exec(cssText);
  if (!match) throw new Error('The Material shape stylesheet format has changed.');
  const points = match[2].split(',').map((point) => (
    point.trim().split(/\s+/).map((value) => Math.round(Number.parseFloat(value) * SCALE))
  ));
  return `<symbol id="${match[1]}" viewBox="0 0 ${SIZE} ${SIZE}"><path d="${toPath(simplify(points))}"/></symbol>`;
});

writeFileSync(OUTPUT_FILE, `<svg xmlns="http://www.w3.org/2000/svg">\n${symbols.join('\n')}\n</svg>\n`);
console.log(`Wrote ${symbols.length} shapes to src/generated/footer-shapes.svg`);
