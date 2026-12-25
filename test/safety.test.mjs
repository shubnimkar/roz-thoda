import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVES, buildTimeline, isSeated } from '../public/coach.js';
import { HEALTH, SORE, allowedMoves, healthResult, movesAfterPain } from '../public/safety.js';

const ALL = ['seated_march', 'mini_squats', 'neck_turn'];

test('chest pain always blocks, whatever else is ticked', () => {
  assert.equal(healthResult(['chest']).blocked, true);
  assert.equal(healthResult(Object.keys(HEALTH)).blocked, true);
});

test('conditions need a doctor, and falls mean seated moves only', () => {
  for (const id of ['condition', 'recent', 'limited', 'falls']) assert.equal(healthResult([id]).doctor, true, id);
  assert.deepEqual(healthResult(['unsteady']), { blocked: false, doctor: false, seatedOnly: true });
  assert.equal(healthResult(['falls']).seatedOnly, true);
  assert.deepEqual(healthResult([]), { blocked: false, doctor: false, seatedOnly: false });
});

test('sore areas remove every move that uses them', () => {
  assert.deepEqual(allowedMoves(ALL), ALL);
  assert.deepEqual(allowedMoves(ALL, { sore: ['leg'] }), ['neck_turn']);
  assert.deepEqual(allowedMoves(ALL, { sore: ['back'] }), ['neck_turn']);
  assert.deepEqual(allowedMoves(ALL, { sore: ['neck'] }), ['seated_march', 'mini_squats']);
  assert.deepEqual(allowedMoves(ALL, { sore: ['leg', 'neck'] }), []);
  assert.deepEqual(allowedMoves(ALL, { seatedOnly: true }), ['seated_march', 'neck_turn']);
});

test('the painful move never comes back, even if the area does not rule it out', () => {
  assert.deepEqual(movesAfterPain(ALL, 'mini_squats', { sore: ['arm'] }), ['neck_turn']);
  assert.deepEqual(movesAfterPain(ALL, 'seated_march', { sore: ['leg'] }), ['neck_turn']);
  assert.deepEqual(movesAfterPain(ALL, 'neck_turn', { sore: ['arm'] }), []);
  assert.deepEqual(movesAfterPain(ALL, undefined, { sore: ['arm'] }), []); // pain after the last move
});

test('every skip area can be reached from a button', () => {
  const areas = Object.values(SORE).flat();
  for (const [id, move] of Object.entries(MOVES)) for (const a of move.skip) assert.ok(areas.includes(a), `${id}: ${a}`);
});

test('a session that restarts while standing sits the person down first', () => {
  const timeline = buildTimeline(['neck_turn'], () => 1, { seated: false, opening: null });
  assert.deepEqual(timeline.segments.map((s) => s.type), ['sit', 'move', 'done']);
  assert.ok(!timeline.events.some((e) => e.key === 'begin'));
  assert.equal(isSeated(timeline.segments[0]), false);
});
