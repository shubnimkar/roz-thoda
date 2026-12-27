import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVES, PACES, bodyAt, buildTimeline } from '../public/coach.js';
import { draw } from '../public/figure.js';

const additions = ['seated_arm_raise', 'chest_stretch', 'shoulder_roll', 'shoulder_blade_squeeze', 'elbow_bend', 'wrist_turn', 'hand_open_close', 'seated_knee_extension', 'seated_heel_raise', 'seated_toe_raise', 'seated_side_bend', 'neck_tilt', 'supported_march', 'standing_hip_abduction', 'standing_hip_extension', 'standing_knee_bend'];
const frame = (id, progress, phase = progress / 2, side = 0) => ({
  exercise: id, progress, phase, side, direction: side ? -1 : 1, ready: 1, working: true,
  sit: MOVES[id].at === 'seat' ? 1 : 0, chair: MOVES[id].at === 'seat' ? 'behind' : MOVES[id].at === 'chair' ? 'front' : null,
});
const normalize = (svg) => svg.replace(/-0\.0/g, '0.0');
const hands = (svg) => [...svg.matchAll(/<circle class="skin " cx="([^"]+)" cy="([^"]+)" r="5.6"/g)].map((m) => m.slice(1));

test('every new exercise has visible excursion and returns to the same neutral pose', () => {
  for (const coach of ['aparna', 'shubh']) for (const id of additions) {
    const start = normalize(draw(frame(id, 0, 0), coach));
    const peak = normalize(draw(frame(id, 1, id === 'supported_march' ? 0.25 : 0.5), coach));
    const end = normalize(draw(frame(id, 0, 1), coach));
    assert.notEqual(start, peak, `${coach}: ${id} must visibly move`);
    assert.equal(start, end, `${coach}: ${id} must return to neutral`);
  }
});

test('standing support hands stay on the chair throughout either side', () => {
  for (const coach of ['aparna', 'shubh']) for (const id of additions.filter((id) => MOVES[id].at === 'chair')) {
    const support = hands(draw(frame(id, 0), coach));
    assert.ok(support.length >= 1, id);
    for (const side of [0, 1]) for (const progress of [0.25, 0.5, 0.75, 1]) {
      assert.deepEqual(hands(draw(frame(id, progress, progress / 2, side), coach)), support, `${id} support must not slide`);
    }
  }
});

test('all 24 exercises produce finite geometry at cues, reps and settling in both coaches and paces', () => {
  assert.equal(Object.keys(MOVES).length, 25) // 24 exercises and the standing neck turn;
  for (const pace of Object.keys(PACES)) {
    const line = buildTimeline(Object.keys(MOVES), () => 1, { pace });
    for (const segment of line.segments.filter((s) => s.type === 'move')) {
      const times = [segment.cueAt, segment.repsAt, segment.repsEnd, segment.end].filter(Number.isFinite);
      for (const rep of segment.reps) for (const part of [0, 0.25, 0.5, 0.75, 1]) times.push(rep.t + part * segment.pace.rep);
      for (const t of times) for (const coach of ['aparna', 'shubh']) {
        const svg = draw(bodyAt(segment, t), coach);
        assert.ok(!/NaN|undefined|Infinity/.test(svg), `${pace}: ${segment.id} at ${t}`);
        assert.ok(svg.includes('class="shoe"'), `${segment.id} retains feet`);
      }
    }
  }
});


test('supported marching lifts and lowers both knees in each spoken count', () => {
  const shoes = (svg) => [...svg.matchAll(/<g transform="translate\(([-\d.]+) ([-\d.]+)\) rotate\([^"]+\)"><path class="shoe"/g)].map((m) => m.slice(1).map(Number));
  for (const coach of ['aparna', 'shubh']) {
    const neutral = shoes(draw(frame('supported_march', 0, 0), coach));
    const near = shoes(draw(frame('supported_march', 1, 0.25), coach));
    const far = shoes(draw(frame('supported_march', 1, 0.75), coach));
    assert.deepEqual(near[0], neutral[0], 'far leg stays grounded while near knee lifts');
    assert.ok(near[1][1] < neutral[1][1] - 15, 'near foot lifts clearly');
    assert.deepEqual(far[1], neutral[1], 'near leg stays grounded while far knee lifts');
    assert.ok(far[0][1] < neutral[0][1] - 15, 'far foot lifts clearly');
  }
});

test('sideways leg lifts keep both hands visibly on the front chair back', () => {
  for (const coach of ['aparna', 'shubh']) for (const side of [0, 1]) for (const progress of [0, 0.5, 1]) {
    assert.deepEqual(hands(draw(frame('standing_hip_abduction', progress, 0, side), coach)), [['98.0', '109.0'], ['162.0', '109.0']]);
  }
});

test('unilateral exercises return to the same resting body before changing sides', () => {
  for (const id of ['seated_knee_extension', 'standing_hip_abduction', 'standing_hip_extension', 'standing_knee_bend', 'seated_side_bend', 'neck_tilt']) {
    for (const coach of ['aparna', 'shubh']) assert.equal(normalize(draw(frame(id, 0, 1, 0), coach)), normalize(draw(frame(id, 0, 0, 1), coach)), id);
  }
});


test('free standing exercises keep both feet planted and show no chair or gripping', () => {
  const ids = ['shoulder_roll', 'shoulder_blade_squeeze', 'elbow_bend', 'wrist_turn', 'hand_open_close', 'neck_tilt'];
  const shoes = (svg) => [...svg.matchAll(/<g transform="translate\(([-\d.]+) ([-\d.]+)\) rotate\(([-\d.]+)\)"><path class="shoe"/g)].map((match) => match.slice(1));
  for (const coach of ['aparna', 'shubh']) for (const id of ids) {
    const neutral = draw({ exercise: id, sit: 0, progress: 0, phase: 0, ready: 0 }, coach);
    assert.ok(!neutral.includes('class="chair"'), `${id} neutral must be chairless`);
    assert.equal(shoes(neutral).length, 2, `${id} has two grounded feet`);
    for (const phase of [0, 0.25, 0.5, 0.75, 1]) {
      const svg = draw({ ...frame(id, Math.sin(Math.PI * phase) ** 2, phase), sit: 0, chair: null }, coach);
      assert.ok(!svg.includes('class="chair"'), `${id} must be chairless throughout`);
      assert.ok(!/NaN|undefined|Infinity/.test(svg), `${id} has finite standing geometry`);
      assert.deepEqual(shoes(svg), shoes(neutral), `${id} keeps feet stationary`);
      assert.ok(!hands(svg).some(([x, y]) => ['98.0', '162.0'].includes(x) && y === '109.0'), `${id} does not grip a chair`);
    }
  }
});

test('free standing wrist and hand movements bend both elbows at the sides', () => {
  for (const coach of ['aparna', 'shubh']) for (const id of ['wrist_turn', 'hand_open_close']) {
    const down = hands(draw({ exercise: id, sit: 0, progress: 0, phase: 0, ready: 0 }, coach));
    const bent = hands(draw({ exercise: id, sit: 0, progress: 0, phase: 0, ready: 1 }, coach));
    assert.equal(bent.length, 2);
    bent.forEach(([, y], i) => assert.ok(Number(y) < Number(down[i][1]) - 25, `${id} bends each forearm into position`));
  }
});


test('position changes and finishing a free standing session draw finite chairless endpoints', () => {
  for (const coach of ['aparna', 'shubh']) for (const from of ['seat', 'chair', 'wall']) {
    const line = buildTimeline(['shoulder_roll'], () => 1, { at: from });
    const position = line.segments.find((segment) => segment.type === 'position');
    assert.ok(position, `transition from ${from} exists`);
    for (const phase of [0, 0.25, 0.5, 0.75, 1]) {
      const t = position.saidAt + (position.end - position.saidAt) * phase;
      const svg = draw(bodyAt(position, t), coach);
      assert.ok(!/NaN|undefined|Infinity/.test(svg), `finite ${from} to free standing at ${phase}`);
      if (phase === 1 || from !== 'seat') assert.ok(!svg.includes('class="chair"'), `no chair at free standing endpoint from ${from}`);
    }
    const done = line.segments.at(-1);
    assert.ok(!draw(bodyAt(done, done.start), coach).includes('class="chair"'), 'standing session ends without a chair');
  }
});
