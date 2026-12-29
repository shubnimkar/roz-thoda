import test from 'node:test';
import assert from 'node:assert';
import { existsSync } from 'node:fs';
import { MOVES, bodyAt, buildTimeline, poseAt } from '../public/coach.js';
import { PAINTED } from '../public/painted.js';
import { MOVING_PARTS, movingParts } from '../public/movement-highlight.js';

test('every move goes through its painted poses', () => {
  for (const id of Object.keys(MOVES)) {
    const move = buildTimeline([id], () => 1, { at: MOVES[id].at }).segments.find((s) => s.type === 'move');
    const seen = new Set();
    for (let t = move.start; t < move.end; t += 0.1) seen.add(poseAt(bodyAt(move, t)));
    assert.deepEqual([...seen].filter((p) => ![0, 1, 2, 3].includes(p)), [], id);
    assert.ok(seen.size >= 3, `${id} shows only ${[...seen]}`);
  }
});

test('a painted move has both coaches', () => {
  assert.deepEqual(new Set(PAINTED), new Set(Object.keys(MOVES)));
  assert.deepEqual(new Set(Object.keys(MOVING_PARTS)), new Set(Object.keys(MOVES)));
  for (const id of PAINTED) for (const coach of ['aparna', 'shubh']) assert.ok(existsSync(new URL(`../public/art/${coach}-${id}.webp`, import.meta.url)), `${coach} ${id}`);
  assert.deepEqual(movingParts('supported_march', 1)[0].slice(0, 2), [445, 480]);
  assert.deepEqual(movingParts('supported_march', 3)[0].slice(0, 2), [205, 480]);
});
