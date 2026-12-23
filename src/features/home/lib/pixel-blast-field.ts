const OCTAVES = [
  { frequency: 2, amplitude: 0.7 },
  { frequency: 2 * 1.55, amplitude: 0.7 * 0.58 },
  { frequency: 2 * 1.55 ** 2, amplitude: 0.7 * 0.58 ** 2 },
];
/** Playback time until a ripple is too faint to light a square. */
export const RIPPLE_LIFETIME = 1.1;

export type Ripples = { positions: Float32Array; times: Float32Array };
type Lattice = {
  columns: number;
  originX: number;
  originY: number;
  /** The noise between the two time slices around the current frame. */
  values: Float64Array;
  /** Position of each cell between its four lattice points, which only a resize can change. */
  corners: Uint32Array;
  weightsX: Float64Array;
  weightsY: Float64Array;
};

const hash = (n: number) => {
  const value = Math.sin(n) * 43758.5453123;
  return value - Math.floor(value);
};
const ease = (value: number) => value * value * (3 - 2 * value);

/**
 * Calculates one noise and ripple value for every 8 × 8 group of squares. There are a few hundred
 * groups on a phone, so this takes less time than running a shader pass for them, and the graphics
 * driver has one program less to compile while the page is starting.
 */
export function createPixelField() {
  let columns = 0;
  let rows = 0;
  let originX = 0;
  let originY = 0;
  let width = 0;
  let height = 0;
  let cellSize = 0;
  let texels = new Uint8Array();
  let lattices: Lattice[] = [];

  const createLattice = (frequency: number): Lattice => {
    const scale = cellSize / height * frequency;
    const firstX = Math.floor(originX * scale);
    const firstY = Math.floor(originY * scale);
    const latticeColumns = Math.floor((originX + columns - 1) * scale) - firstX + 2;
    const latticeRows = Math.floor((originY + rows - 1) * scale) - firstY + 2;
    const corners = new Uint32Array(columns * rows);
    const weightsX = new Float64Array(columns);
    const weightsY = new Float64Array(rows);
    for (let row = 0; row < rows; row++) {
      const y = (originY + row) * scale;
      weightsY[row] = ease(y - Math.floor(y));
      for (let column = 0; column < columns; column++) {
        const x = (originX + column) * scale;
        weightsX[column] = ease(x - Math.floor(x));
        corners[row * columns + column] = (Math.floor(y) - firstY) * latticeColumns + Math.floor(x) - firstX;
      }
    }
    return {
      columns: latticeColumns,
      originX: firstX,
      originY: firstY,
      values: new Float64Array(latticeColumns * latticeRows),
      corners,
      weightsX,
      weightsY,
    };
  };

  return {
    get size() { return { columns, rows, originX, originY }; },
    resize(nextWidth: number, nextHeight: number, nextCellSize: number) {
      width = nextWidth;
      height = nextHeight;
      cellSize = nextCellSize;
      originX = Math.floor(-width / (2 * cellSize));
      originY = Math.floor(-height / (2 * cellSize));
      columns = Math.floor(width / (2 * cellSize)) - originX + 1;
      rows = Math.floor(height / (2 * cellSize)) - originY + 1;
      texels = new Uint8Array(columns * rows * 4).fill(255);
      lattices = OCTAVES.map(({ frequency }) => createLattice(frequency));
    },
    /** Returns the values as RGBA texels that hold their fraction in the green channel. */
    update(time: number, { positions, times }: Ripples) {
      lattices.forEach(({ columns: latticeColumns, originX: x, originY: y, values }, octave) => {
        const slice = time * 0.045 * OCTAVES[octave].frequency / 2;
        const blend = ease(slice - Math.floor(slice));
        for (let index = 0; index < values.length; index++) {
          const seed = x + index % latticeColumns + (y + Math.floor(index / latticeColumns)) * 57 + Math.floor(slice) * 113;
          const start = hash(seed);
          values[index] = start + (hash(seed + 113) - start) * blend;
        }
      });

      const active: { x: number; y: number; age: number; strength: number }[] = [];
      for (let index = 0; index < times.length; index++) {
        const age = Math.max(time - times[index], 0);
        if (positions[index * 2] < 0 || age > RIPPLE_LIFETIME) continue;
        active.push({
          x: (positions[index * 2] - width / 2 - cellSize / 2) / height,
          y: (positions[index * 2 + 1] - height / 2 - cellSize / 2) / height,
          age,
          strength: 1.5 * Math.exp(-1.05 * age),
        });
      }

      for (let row = 0, cell = 0; row < rows; row++) {
        for (let column = 0; column < columns; column++, cell++) {
          let sum = 0;
          for (let octave = 0; octave < OCTAVES.length; octave++) {
            const { columns: stride, corners, values, weightsX, weightsY } = lattices[octave];
            const corner = corners[cell];
            const weight = weightsX[column];
            const bottom = values[corner] + (values[corner + 1] - values[corner]) * weight;
            const top = values[corner + stride] + (values[corner + stride + 1] - values[corner + stride]) * weight;
            sum += OCTAVES[octave].amplitude * ((bottom + (top - bottom) * weightsY[row]) * 2 - 1);
          }
          let feed = (sum * 0.5 + 0.5) * 0.58 - 0.26;

          for (const ripple of active) {
            const x = (originX + column) * cellSize / height - ripple.x;
            const y = (originY + row) * cellSize / height - ripple.y;
            const distance = Math.sqrt(x * x + y * y);
            const distanceToRing = (distance - 0.4 * ripple.age) / 0.12;
            feed = Math.max(feed, ripple.strength * Math.exp(-distanceToRing * distanceToRing - 9 * distance));
          }

          const value = Math.min(Math.max((feed + 1) / 3, 0), 1) * 255;
          texels[cell * 4] = value;
          texels[cell * 4 + 1] = Math.round((value - Math.floor(value)) * 255);
        }
      }
      return texels;
    },
  };
}
