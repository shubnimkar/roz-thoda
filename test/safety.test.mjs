import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVES, buildTimeline, placeOf } from '../public/coach.js';
import { HEALTH, SORE, allowedMoves, healthNow, healthRecord, healthResult, movesAfterPain, restRecord, restingNow } from '../public/safety.js';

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

// Copied from the table in SAFETY.md
const TABLE = {
  seated_march: ['knee', 'hip', 'back'],
  ankle_stretch: ['knee', 'hip', 'back', 'ankle', 'foot'],
  mini_squats: ['knee', 'hip', 'back', 'ankle', 'foot'],
  calf_raises: ['knee', 'ankle', 'foot', 'calf'],
  wall_press_ups: ['shoulder', 'wrist', 'elbow', 'hand'],
  side_bend: ['back', 'hip', 'knee', 'ankle', 'foot'],
  neck_turn: ['neck'],
  body_twist: ['back', 'shoulder', 'neck'],
};

test('all 8 moves are in order with the sore areas from SAFETY.md', () => {
  assert.deepEqual(Object.entries(MOVES).map(([id, move]) => [id, move.skip]), Object.entries(TABLE));
  const every = Object.keys(MOVES);
  assert.deepEqual(allowedMoves(every, { sore: ['leg'] }), ['neck_turn', 'body_twist']);
  assert.deepEqual(allowedMoves(every, { sore: ['arm'] }), ['seated_march', 'ankle_stretch', 'mini_squats', 'calf_raises', 'side_bend', 'neck_turn']);
  assert.deepEqual(allowedMoves(every, { sore: ['back'] }), ['calf_raises', 'wall_press_ups', 'neck_turn']);
  assert.deepEqual(allowedMoves(every, { seatedOnly: true }), ['seated_march', 'ankle_stretch', 'neck_turn', 'body_twist']);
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
  const timeline = buildTimeline(['neck_turn'], () => 1, { at: 'chair', opening: null });
  assert.deepEqual(timeline.segments.map((s) => s.type), ['sit', 'move', 'done']);
  assert.ok(!timeline.events.some((e) => e.key === 'begin'));
  assert.equal(placeOf(timeline.segments[0]), 'chair');
});

test('the health answers last six months, and a doctor is not forgotten', () => {
  const day = (m, d, h = 9) => new Date(2027, m, d, h);
  const saved = (status, ticked = [], seated) => healthRecord(day(0, 10), status, ticked, seated);
  assert.deepEqual(healthNow(saved('ok', ['unsteady']), day(5, 10)), { status: 'ok', ticked: ['unsteady'], seatedOnly: true });
  assert.equal(healthNow(saved('ok'), day(8, 10)).status, 'again');
  assert.equal(healthNow(saved('ok'), day(0, 9)).status, 'again'); // from the future
  assert.equal(healthNow(saved('wait', ['chest', 'condition']), day(8, 10)).status, 'blocked');
  assert.equal(healthNow(saved('wait', ['condition']), day(0, 11)).status, 'doctor');
  assert.equal(healthNow(saved('ok', ['chest']), day(0, 11)).status, 'ok'); // a doctor has checked it
  assert.equal(healthNow(saved('ok', ['condition'], true), day(0, 11)).seatedOnly, true); // the doctor allowed the seated moves only
  assert.deepEqual(healthNow(saved('again', ['falls']), day(0, 11)), { status: 'again', ticked: ['falls'], seatedOnly: true });
  assert.deepEqual(healthNow('{"seatedOnly":true}', day(0, 11)), { status: 'again', ticked: ['unsteady'], seatedOnly: true }); // saved before answers had a date
  for (const bad of [undefined, 'x', '5', '[]', '{"ticked":["toString"],"status":"ok"}']) assert.deepEqual(healthNow(bad, day(0, 11)), { status: 'again', ticked: [], seatedOnly: false }, bad);
});

test('rest does not end at midnight', () => {
  const at = (d, h, m = 0) => new Date(2027, 0, d, h, m);
  const late = restRecord(at(10, 23, 50), true);
  assert.deepEqual([at(11, 0, 5), at(11, 11, 45), at(11, 11, 55)].map((now) => restingNow(late, now)), [{ serious: true }, { serious: true }, null]);
  const early = restRecord(at(10, 7), false);
  assert.deepEqual([at(10, 23, 59), at(11, 4), at(11, 6)].map((now) => restingNow(early, now)), [{ serious: false }, { serious: false }, null]);
  for (const bad of [undefined, 'x', '{}', '{"until":"x"}', JSON.stringify({ until: at(20, 0).getTime() })]) assert.equal(restingNow(bad, at(10, 7)), null, bad);
});
