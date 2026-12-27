import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { MOVES, PACES, bodyAt, buildTimeline, carryOn, countAt, moveAt, placeOf, segmentAt } from '../public/coach.js';
import { draw } from '../public/figure.js';

const lines = JSON.parse(readFileSync(new URL('../public/lines.json', import.meta.url), 'utf8'));
const ALL = Object.keys(MOVES);
const THREE = ['seated_march', 'mini_squats', 'neck_turn'];
// Longer than any real count or "other side" clip
const length = (key) => (/^n\d$/.test(key) ? 0.95 : key === 'other_side' ? 1.8 : 5);
const timeline = buildTimeline(ALL, length);
const three = buildTimeline(THREE, length);
const segmentOf = (id, line = timeline) => line.segments.find((s) => s.id === id);
const keys = (line) => line.events.map((e) => e.key);

function checkLines(line) {
  line.events.forEach((e, i) => {
    assert.ok(lines[e.key], e.key);
    const next = line.events[i + 1];
    if (next) assert.ok(e.t + length(e.key) <= next.t + 1e-9, `${e.key} runs into ${next.key}`);
  });
}

// Each spoken count is on screen for as long as it is being said
function checkCounts(line) {
  for (const e of line.events.filter((x) => /^n\d$/.test(x.key))) {
    for (const t of [e.t + 0.01, e.t + 0.9]) assert.equal(countAt(segmentAt(line, t), t).n, Number(e.key[1]));
  }
}

test('lines pass the voice check', () => {
  execFileSync(process.execPath, ['scripts/make-voices.mjs', 'check'], { cwd: new URL('..', import.meta.url) });
});

test('every spoken line exists, none overlap and counts match the screen, at both paces', () => {
  for (const pace of Object.keys(PACES)) {
    const line = buildTimeline(ALL, length, { pace });
    checkLines(line);
    checkCounts(line);
  }
  assert.equal(buildTimeline(ALL.slice(0, 8), length).events.filter((e) => /^n\d$/.test(e.key)).length, 5 + 20 + 5 + 5 + 5 + 6 * 2 + 6 * 5 + 10 * 5);
});

test('turns alternate sides and squats go down between counts', () => {
  const neck = segmentOf('neck_turn');
  assert.equal(bodyAt(neck, neck.repsAt + 4).turn, 1);
  assert.equal(bodyAt(neck, neck.repsAt + 8.5 + 4).turn, -1);
  const bend = segmentOf('side_bend');
  assert.equal(bodyAt(bend, bend.repsAt + 3).bend, 1);
  assert.equal(bodyAt(bend, bend.repsAt + 5.5 + 3).bend, -1);
  const squat = segmentOf('mini_squats');
  assert.equal(bodyAt(squat, squat.repsAt).squat, 0);
  assert.ok(bodyAt(squat, squat.repsAt + 1.8).squat > 0.99);
});

test('ankle stretch: 5 each foot, twice, with time to swap legs', () => {
  const ankle = segmentOf('ankle_stretch');
  const sides = [0, 1, 2, 3].map((set) => ankle.reps.filter((rep) => rep.set === set));
  assert.deepEqual(sides.map((s) => s.length), [5, 5, 5, 5]);
  assert.deepEqual(sides.map(([{ t }]) => { const b = bodyAt(ankle, t + 1); return [b.kickFar, b.kickNear]; }), [[1, 0], [0, 1], [1, 0], [0, 1]]);
  assert.equal(timeline.events.filter((e) => e.key === 'other_side' && e.t < ankle.end).length, 3);
  for (const [{ from, t }] of sides.slice(1)) assert.ok(t - from >= 4);
  assert.deepEqual(countAt(ankle, sides[1][2].t + 0.1), { n: 3, of: 5, turn: 2, turns: 4 });
  assert.equal(countAt(ankle, sides[1][0].from + 0.1).n, null);
});

test('nobody changes place without time to do it', () => {
  assert.deepEqual(three.segments.map((s) => s.type), ['move', 'stand', 'move', 'sit', 'move', 'done']);
  const said = {
    seat: { chair: 'stand_up', wall: 'to_wall', stand: 'stand_free' }, chair: { seat: 'knee_sit', wall: 'to_wall', stand: 'leave_chair' }, wall: { seat: 'wall_sit', chair: 'to_chair', stand: 'leave_wall' }, stand: { seat: 'knee_sit', chair: 'to_chair', wall: 'to_wall' },
  };
  for (const a of ALL) for (const b of ALL) {
    const [from, to] = [MOVES[a].at, MOVES[b].at];
    if (a === b) continue;
    const line = buildTimeline([a, b], length, { at: from });
    checkLines(line);
    const change = line.segments[1];
    if (from === to) { assert.equal(change.type, 'move', `${a} to ${b}`); continue; }
    assert.ok(change.end - change.saidAt >= (from === 'wall' || to === 'wall' ? 18 : 11));
    assert.equal(line.events.find((e) => e.t >= change.start).key, said[from][to]);
    const standing = (place) => (place === 'seat' ? 'chair' : place);
    assert.equal(placeOf(change, change.saidAt + 1), standing(from));
    assert.equal(placeOf(change, change.end - 1), standing(to));
    assert.equal(placeOf(line.segments[2]), to);
    for (const t of [change.start + 1, change.end - 0.1]) {
      const slow = buildTimeline([b], length, { ...carryOn(change, t), opening: 'slower', pace: 'gentle' });
      assert.deepEqual(keys(slow).slice(0, 3), ['slower', said[from][to], b]);
    }
    assert.equal(placeOf(line.segments.at(-1)), to);
  }
});

test('gentle is slower and does fewer, with both sides equal', () => {
  const gentle = buildTimeline(ALL, length, { pace: 'gentle' });
  assert.deepEqual(ALL.map((id) => segmentOf(id, gentle).reps.length), [4, 16, 4, 4, 4, 4, 4, 8, 4, 4, 4, 4, 4, 4, 4, 8, 4, 4, 2, 2, 4, 8, 8, 8, 4]);
  const squats = segmentOf('mini_squats', gentle);
  assert.equal((squats.end - squats.repsAt) / 4, 5);
});

test('slowing down halfway keeps the count and does not repeat the instructions', () => {
  const squats = three.segments[2];
  const t = squats.repsAt + 3.6 * 2 + 1; // in the third squat
  const options = carryOn(squats, t);
  assert.equal(options.at, 'chair');
  assert.equal(options.done, 2);
  const slow = buildTimeline(THREE.slice(1), length, { ...options, opening: 'slower', pace: 'gentle' });
  assert.deepEqual(keys(slow).slice(0, 4), ['slower', 'n3', 'n4', 'knee_sit']);
  assert.deepEqual(countAt(slow.segments[0], slow.segments[0].repsAt + 0.1), { n: 3, of: 4 });
  assert.equal(countAt(slow.segments[0], 0.1), null);
});

test('slowing down on the way somewhere says where to go again', () => {
  for (const change of timeline.segments.filter((s) => s.to)) {
    const id = moveAt(timeline, change);
    for (const t of [change.start + 1, change.end - 0.1]) {
      const slow = buildTimeline(ALL.slice(ALL.indexOf(id)), length, { ...carryOn(change, t), opening: 'slower', pace: 'gentle' });
      const line = timeline.events.find((e) => e.t >= change.start).key;
      assert.deepEqual(keys(slow).slice(0, 3), ['slower', line, id]);
    }
  }
});

test('slowing down after the last repetition moves on', () => {
  const squats = three.segments[2];
  const slow = buildTimeline(THREE.slice(1), length, { ...carryOn(squats, squats.end - 0.1), opening: 'slower', pace: 'gentle' });
  assert.equal(slow.events[1].key, 'knee_sit');
});

test('slowing down at any moment never skips or repeats a side', () => {
  for (const id of ALL) {
    const seg = segmentOf(id);
    const { reps: full = 1, sets, turns } = MOVES[id];
    for (let t = seg.start + 0.05; t < seg.end; t += 0.1) {
      const options = carryOn(seg, t);
      const slow = buildTimeline([id], length, { ...options, opening: 'slower', pace: 'gentle' });
      const where = `${id} at ${(t - seg.repsAt).toFixed(1)}`;
      checkLines(slow);
      checkCounts(slow);
      if (options.done === null) { assert.equal(slow.events[1].key, id, where); continue; }
      const done = seg.reps.filter((rep) => rep.end <= t);
      const all = [...done, ...slow.segments[0].reps];
      all.forEach((rep, i) => { // the next number, or the first of the next set
        const before = all[i - 1];
        if (before) assert.ok((rep.set === before.set && rep.n === before.n + 1) || (rep.set === before.set + 1 && rep.n === 1), where);
      });
      const [one, other] = [0, 1].map((side) => all.filter((rep) => rep.set % 2 === side).length);
      if (sets || turns) assert.equal(one, other, where);
      const least = turns ? turns - 2 : (sets ?? 1) * (full - 1);
      assert.ok(all.length >= least && all.length <= seg.reps.length, where);

      // "Other side" is heard once for every change of side, except when it was cut off
      const heard = [...timeline.events.filter((e) => e.t >= seg.start && e.t + 1.8 <= t), ...slow.events].filter((e) => e.key === 'other_side').length;
      const changes = all.at(-1).set;
      const dropped = turns && !slow.segments[0].reps.length && t < seg.repsEnd; // enough pairs done: the turn just begun is left
      const underWay = seg.reps.find((rep) => t < rep.end);
      const cutOff = underWay?.set && underWay.n === 1 && t >= underWay.from + 1.8 && t <= underWay.from + 2;
      if (sets || turns) assert.equal(heard, changes + (cutOff || (dropped && seg.reps.find((rep) => t < rep.end).from + 1.8 <= t) ? 1 : 0), where);
    }
  }
});

test('the figure can be drawn at every moment', () => {
  for (const pace of Object.keys(PACES)) {
    const line = buildTimeline(ALL, length, { pace });
    for (let t = 0; t < line.total; t += 0.1) for (const coach of ['aparna', 'shubh']) {
      const svg = draw({ ...bodyAt(segmentAt(line, t), t), breath: Math.sin(t * 1.6) }, coach);
      assert.ok(!/NaN|undefined|Infinity/.test(svg), `${pace} ${t.toFixed(1)}`);
    }
  }
});

test('a second change while the coach still says the first keeps the count', () => {
  const squats = three.segments[2];
  const first = buildTimeline(THREE.slice(1), length, { ...carryOn(squats, squats.repsAt + 3.6 * 2 + 1), opening: 'slower', pace: 'gentle' });
  const second = buildTimeline(THREE.slice(1), length, { ...carryOn(first.segments[0], 1), opening: ['check_yourself', 'hold_chair'], pace: 'gentle' });
  assert.deepEqual(keys(second).slice(0, 3), ['check_yourself', 'hold_chair', 'n3']);
  const neck = segmentOf('neck_turn');
  const turned = buildTimeline(['neck_turn'], length, { ...carryOn(neck, neck.reps[1].t + 1), opening: 'slower' });
  const again = buildTimeline(['neck_turn'], length, { ...carryOn(turned.segments[0], 1), opening: ['for_neck_turn'] });
  assert.deepEqual(keys(again).slice(0, 2), ['for_neck_turn', keys(turned)[1]]); // "other side" is not said a second time
});

test('every move has its answer to "why this move?"', () => { for (const id of ALL) assert.ok(lines[`for_${id}`], id); });

test('two questions right after the last repetition do not replay the move', () => {
  for (const id of ['ankle_stretch', 'body_twist']) {
    const move = segmentOf(id);
    const first = buildTimeline([id, 'neck_turn'], length, { ...carryOn(move, move.end - 0.1), opening: [`for_${id}`] });
    const second = buildTimeline([id, 'neck_turn'], length, { ...carryOn(first.segments[0], first.segments[0].end - 0.1), opening: [`for_${id}`] });
    assert.equal(second.segments[0].reps.length, 0, id);
  }
});

test('a question in the gentle ankle stretch leaves both feet the same', () => {
  const start = buildTimeline(['ankle_stretch'], length, { pace: 'gentle' });
  const [move] = start.segments;
  for (let t = move.repsAt + 0.1; t < move.repsEnd; t += 0.7) {
    const next = buildTimeline(['ankle_stretch'], length, { ...carryOn(move, t), pace: 'gentle' }).segments[0];
    const again = buildTimeline(['ankle_stretch'], length, { ...carryOn(next, next.start), pace: 'gentle' }).segments[0]; // a second question at once
    const before = move.reps.filter((r) => r.end <= t);
    for (const { reps } of [next, again]) {
      const feet = [0, 1].map((side) => [...before, ...reps].filter((r) => r.set % 2 === side).length);
      assert.equal(feet[0], feet[1], `at ${t.toFixed(1)}: ${feet}`);
    }
  }
});
