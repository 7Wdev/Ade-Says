import assert from 'node:assert/strict';
import test from 'node:test';
import { timeline } from './timeline.mjs';

const words = (...tokens) => tokens.map((word, i) => ({ word, start: i * 300, end: i * 300 + 200 }));

test('the title has no cue and one formula spans the full spoken explanation', () => {
  const data = timeline(['Read', '2^7'], words('Title!', 'Read', 'two', 'to', 'the', 'seventh'), 'Title', {
    '2^7': 'two to the seventh',
  });
  assert.deepEqual(data, { count: 2, cues: [[300, 500, 0], [600, 1700, 1]] });
});

test('vowel marks and apostrophes preserve original target positions', () => {
  assert.deepEqual(timeline(['قررت', "I've"], words('قرّرت', 'I', 've'), '').cues, [[0, 200, 0], [300, 800, 1]]);
});

test('reject missing speech, extra words, and a mismatched title', () => {
  assert.throws(() => timeline(['A', 'B'], words('A'), ''), /target 1/);
  assert.throws(() => timeline(['A'], words('A', 'B'), ''), /trailing/);
  assert.throws(() => timeline(['A'], words('A'), 'Title'), /title/);
});
