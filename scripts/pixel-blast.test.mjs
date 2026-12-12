import assert from 'node:assert/strict';
import test from 'node:test';
import { createPixelPlayback } from '../src/features/home/lib/pixel-blast-playback.ts';
import { createPixelScene } from '../src/features/home/lib/pixel-blast-scene.ts';

/** Advance one display refresh at a time, including pauses when the canvas is covered. */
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
    const playback = createPixelPlayback({ draw: (time) => times.push(time), dispose() {} }, 7);
    tick(0);
    playback.setRunning(true);
    playback.setRunning(true);
    for (let i = 1; i <= 10 * refreshRate; i++) tick(Math.round(i * 10000 / refreshRate) / 10);
    playback.dispose();
    assert.equal(times.length, 300, `${refreshRate} Hz`);
    times.forEach((time, i) => assert.ok(Math.abs(time - 7 - (i + 1) / 60) < 0.0001));
  }
});

test('stalls skip missed frames and hidden time stays out of playback', (t) => {
  const tick = createClock(t);
  const times = [];
  const playback = createPixelPlayback({ draw: (time) => times.push(time), dispose() {} }, 0);
  playback.setRunning(true);
  tick(250);
  tick(258);
  tick(266);
  playback.setRunning(false);
  tick(5250);
  playback.setRunning(true);
  tick(5266);
  tick(5284);
  playback.dispose();
  tick(6000);
  assert.deepEqual(times.map((time) => Math.round(time * 2000)), [250, 284]);
});

test('only changed ripple buffers are uploaded and toolbar resizes reuse the field', async (t) => {
  const tick = createClock(t);
  const allocations = [];
  const positions = [];
  const times = [];
  const gl = new Proxy({
    getExtension: () => null,
    texImage2D: (_target, _level, _format, w, h) => allocations.push([w, h]),
    uniform2fv: (_, values) => positions.push([...values]),
    uniform1fv: (_, values) => times.push([...values]),
  }, { get: (target, key) => target[key] ?? (() => true) });
  const scene = await createPixelScene({ width: 0, height: 0 }, gl);
  const playback = createPixelPlayback(scene, 3);
  playback.resize({ width: 390, height: 844, dpr: 1 });
  playback.setRunning(true);
  tick(34);
  playback.resize({ width: 390, height: 845, dpr: 1 });
  assert.equal(allocations.length, 1);
  assert.deepEqual(positions, [Array(20).fill(-1)]);
  playback.pointer(45, 100);
  playback.pointer(200, 300);
  tick(67);
  tick(100);
  playback.resize({ width: 390, height: 920, dpr: 1 });
  playback.dispose();
  assert.deepEqual(allocations, [[14, 28], [14, 30]]);
  assert.equal(positions.length, 2);
  assert.equal(times.length, 2);
  assert.deepEqual(positions[1].slice(0, 4), [45, 100, 200, 300]);
  assert.deepEqual(times[1].slice(0, 2), [Math.fround(3.017), Math.fround(3.017)]);
});
