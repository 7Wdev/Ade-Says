import assert from 'node:assert/strict';
import test from 'node:test';
import { createPixelField } from '../../src/features/home/background/pixel-blast-field.ts';
import { createPixelPlayback } from '../../src/features/home/background/pixel-blast-playback.ts';
import { createPixelScene } from '../../src/features/home/background/pixel-blast-scene.ts';

function createClock(t) {
  let now = 0;
  let callback;
  t.mock.method(performance, 'now', () => now);
  globalThis.requestAnimationFrame = (next) => {
    assert.equal(callback, undefined, 'only one animation loop should be running');
    callback = next;
    return 1;
  };
  globalThis.cancelAnimationFrame = () => { callback = undefined; };
  t.after(() => {
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
  });
  return (timestamp) => {
    now = timestamp;
    const frame = callback;
    callback = undefined;
    frame?.(now);
  };
}

test('rounded refresh timestamps preserve 30 fps and shader time', (t) => {
  const tick = createClock(t);
  for (const refreshRate of [60, 90, 120]) {
    const times = [];
    const playback = createPixelPlayback({ draw: (time) => times.push(time) }, { isEconomical: false, timeOffset: 7 });
    tick(0);
    playback.setRunning(true);
    playback.setRunning(true);
    for (let i = 1; i <= 10 * refreshRate; i++) tick(Math.round(i * 10000 / refreshRate) / 10);
    playback.setRunning(false);
    assert.equal(times.length, 300, `${refreshRate} Hz`);
    times.forEach((time, i) => assert.ok(Math.abs(time - 7 - (i + 1) / 60) < 0.0001));
  }
});

test('stalls skip missed frames and hidden time stays out of playback', (t) => {
  const tick = createClock(t);
  const times = [];
  const playback = createPixelPlayback({ draw: (time) => times.push(time) }, { isEconomical: false, timeOffset: 0 });
  playback.setRunning(true);
  tick(250);
  tick(258);
  tick(266);
  playback.setRunning(false);
  tick(5250);
  playback.setRunning(true);
  tick(5266);
  tick(5284);
  playback.setRunning(false);
  tick(6000);
  assert.deepEqual(times.map((time) => Math.round(time * 2000)), [250, 284]);
});

test('a calm phone background draws half as often, rests during a scroll and answers a touch at full rate', (t) => {
  const tick = createClock(t);
  const times = [];
  const playback = createPixelPlayback({ draw: (time) => times.push(time) }, { isEconomical: true, timeOffset: 0 });
  let frame = 0;
  const run = (seconds) => {
    const drawn = times.length;
    for (const end = frame + seconds * 60; frame < end;) tick(++frame * 1000 / 60);
    return times.length - drawn;
  };
  playback.setRunning(true);
  assert.ok(Math.abs(run(10) - 150) <= 1);
  playback.setScrolling(true);
  assert.equal(run(1), 0);
  playback.addRipple(10, 10);
  assert.ok(Math.abs(run(2) - 60) <= 1);
  assert.ok(run(3) <= 9, 'the ripple ends before the background rests again');
  const paused = times.at(-1);
  playback.setScrolling(false);
  assert.ok(Math.abs(run(2) - 30) <= 1);
  assert.ok(times.at(-1) - paused < 1.05, 'the rest stays out of the animation time');
});

test('toolbar resizes reuse the field texture', async (t) => {
  createClock(t);
  const allocations = [];
  const uploads = [];
  const gl = new Proxy({
    getExtension: () => null,
    texImage2D: (_target, _level, _format, width, height) => allocations.push([width, height]),
    texSubImage2D: (_target, _level, _x, _y, width, height) => uploads.push([width, height]),
  }, { get: (target, key) => target[key] ?? (() => true) });
  const scene = await createPixelScene({ width: 0, height: 0, getContext: () => gl });
  const playback = createPixelPlayback(scene, { isEconomical: false, timeOffset: 3 });
  playback.resize({ width: 390, height: 844, dpr: 1 });
  playback.resize({ width: 390, height: 845, dpr: 1 });
  playback.resize({ width: 390, height: 920, dpr: 1 });
  assert.deepEqual(allocations, [[14, 28], [14, 30]]);
  assert.deepEqual(uploads, [[14, 28], [14, 28], [14, 30]]);
});

test('the field matches a direct evaluation of the noise and ripple formula', () => {
  const fract = (value) => value - Math.floor(value);
  const mix = (a, b, weight) => a + (b - a) * weight;
  const hash = (n) => fract(Math.sin(n) * 43758.5453123);
  const valueNoise = (point) => {
    const [x, y, z] = point.map(Math.floor);
    const [wx, wy, wz] = point.map(fract).map((f) => f * f * (3 - 2 * f));
    const at = (dx, dy, dz) => hash(x + dx + (y + dy) * 57 + (z + dz) * 113);
    const slice = (dz) => mix(mix(at(0, 0, dz), at(1, 0, dz), wx), mix(at(0, 1, dz), at(1, 1, dz), wx), wy);
    return mix(slice(0), slice(1), wz) * 2 - 1;
  };
  const [width, height, cellSize, time] = [390, 844, 32, 431.7];
  const ripples = { positions: new Float32Array([200, 500, 90, 100, -1, -1]), times: new Float32Array([431.5, 431, 0]) };
  const field = createPixelField();
  field.resize(width, height, cellSize);
  const texels = field.update(time, ripples);
  const { columns, rows, originX, originY } = field.size;
  assert.equal(texels.length, columns * rows * 4);

  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const uv = [(originX + column) * cellSize / height, (originY + row) * cellSize / height];
      let point = [uv[0] * 2, uv[1] * 2, time * 0.045];
      let amplitude = 0.7;
      let sum = 0;
      for (let octave = 0; octave < 3; octave++) {
        sum += amplitude * valueNoise(point);
        point = point.map((value) => value * 1.55);
        amplitude *= 0.58;
      }
      let feed = (sum * 0.5 + 0.5) * 0.58 - 0.26;
      for (let index = 0; index < 2; index++) {
        const center = [ripples.positions[index * 2] - width / 2, ripples.positions[index * 2 + 1] - height / 2]
          .map((value) => (value - cellSize / 2) / height);
        const age = time - ripples.times[index];
        const distance = Math.hypot(uv[0] - center[0], uv[1] - center[1]);
        const ring = Math.exp(-(((distance - 0.4 * age) / 0.12) ** 2));
        feed = Math.max(feed, ring * Math.exp(-1.05 * age) * Math.exp(-9 * distance) * 1.5);
      }
      const offset = (row * columns + column) * 4;
      const actual = 3 * (texels[offset] + texels[offset + 1] / 255) / 255 - 1;
      assert.ok(Math.abs(actual - feed) < 0.0002, `cell ${column}, ${row}`);
    }
  }
});
