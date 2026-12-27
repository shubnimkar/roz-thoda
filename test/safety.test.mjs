import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVES, buildTimeline, placeOf, fitsEquipment } from '../public/coach.js';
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
  seated_march: ['knee', 'hip', 'back', 'shoulder', 'wrist', 'elbow', 'hand'],
  ankle_stretch: ['knee', 'hip', 'back', 'ankle', 'foot', 'shoulder', 'wrist', 'elbow', 'hand'],
  mini_squats: ['knee', 'hip', 'back', 'ankle', 'foot', 'shoulder', 'wrist', 'elbow', 'hand'],
  calf_raises: ['knee', 'ankle', 'foot', 'calf', 'shoulder', 'wrist', 'elbow', 'hand'],
  wall_press_ups: ['shoulder', 'wrist', 'elbow', 'hand'],
  side_bend: ['back', 'hip', 'knee', 'ankle', 'foot'],
  neck_turn: ['neck'],
  body_twist: ['back', 'shoulder', 'neck'],
  seated_arm_raise: ['shoulder', 'elbow', 'wrist', 'hand', 'neck', 'back'],
  chest_stretch: ['shoulder', 'back', 'neck'],
  shoulder_roll: ['shoulder', 'neck', 'back'],
  shoulder_blade_squeeze: ['shoulder', 'back', 'neck'],
  elbow_bend: ['shoulder', 'elbow', 'wrist', 'hand'],
  wrist_turn: ['elbow', 'wrist', 'hand'],
  hand_open_close: ['wrist', 'hand'],
  seated_knee_extension: ['knee', 'hip', 'back', 'ankle', 'foot', 'shoulder', 'wrist', 'elbow', 'hand'],
  seated_heel_raise: ['knee', 'ankle', 'foot', 'calf'],
  seated_toe_raise: ['knee', 'ankle', 'foot', 'calf'],
  seated_side_bend: ['back', 'hip', 'shoulder', 'neck'],
  neck_tilt: ['neck', 'shoulder'],
  supported_march: ['knee', 'hip', 'back', 'ankle', 'foot', 'calf', 'shoulder', 'wrist', 'elbow', 'hand'],
  standing_hip_abduction: ['knee', 'hip', 'back', 'ankle', 'foot', 'calf', 'shoulder', 'wrist', 'elbow', 'hand'],
  standing_hip_extension: ['knee', 'hip', 'back', 'ankle', 'foot', 'calf', 'shoulder', 'wrist', 'elbow', 'hand'],
  standing_knee_bend: ['knee', 'hip', 'back', 'ankle', 'foot', 'calf', 'shoulder', 'wrist', 'elbow', 'hand'],
  standing_neck_turn: ['neck'],
};

test('all 24 moves have the sore areas from SAFETY.md', () => {
  assert.equal(Object.keys(MOVES).length, 25) // 24 exercises and the standing neck turn;
  assert.deepEqual(Object.entries(MOVES).map(([id, move]) => [id, move.skip]), Object.entries(TABLE));
  const every = Object.keys(MOVES);
  for (const place of Object.keys(SORE)) {
    const allowed = allowedMoves(every, { sore: [place] });
    assert.ok(allowed.every((id) => !TABLE[id].some((area) => SORE[place].includes(area))), place);
    if (place === 'leg') assert.ok(allowed.every((id) => MOVES[id].at === 'seat'));
  }
  assert.equal(allowedMoves(every, { seatedOnly: true }).length, 10);
  for (const id of ['supported_march', 'standing_hip_abduction', 'standing_hip_extension', 'standing_knee_bend']) {
    assert.ok(!allowedMoves([id], { sore: ['arm'] }).length, `${id} needs comfortable support arms`);
  }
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

test('equipment is explicit and free standing never bypasses seated safety', () => {
  const free = ['shoulder_roll', 'shoulder_blade_squeeze', 'elbow_bend', 'wrist_turn', 'hand_open_close', 'neck_tilt', 'standing_neck_turn'];
  assert.deepEqual(Object.keys(MOVES).filter((id) => MOVES[id].equipment === null), free);
  for (const id of free) {
    assert.equal(MOVES[id].at, 'stand');
    assert.equal(fitsEquipment(id, { noChair: true, noWall: true }), true);
    assert.deepEqual(allowedMoves([id], { seatedOnly: true }), []);
    assert.deepEqual(allowedMoves([id], { sore: ['leg'] }), []);
  }
  for (const [id, move] of Object.entries(MOVES)) {
    assert.equal(move.equipment, move.at === 'wall' ? 'wall' : move.at === 'stand' ? null : 'chair', id);
    assert.equal(fitsEquipment(id, { noChair: true, noWall: true }), move.equipment === null, id);
  }
});
