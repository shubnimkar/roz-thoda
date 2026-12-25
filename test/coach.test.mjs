import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { MOVES, PACES, bodyAt, buildTimeline, carryOn, countAt, segmentAt } from '../public/coach.js';

const lines = JSON.parse(readFileSync(new URL('../public/lines.json', import.meta.url), 'utf8'));
const ids = Object.keys(MOVES);
// Longer than any real count or "other side" clip
const length = (key) => (/^n\d$/.test(key) ? 0.95 : key === 'other_side' ? 1.8 : 5);
const timeline = buildTimeline(ids, length);

test('lines pass the voice check', () => {
  execFileSync(process.execPath, ['scripts/make-voices.mjs', 'check'], { cwd: new URL('..', import.meta.url) });
});

test('every spoken line exists and none overlap, at both paces', () => {
  for (const timeline of Object.keys(PACES).map((pace) => buildTimeline(ids, length, { pace }))) timeline.events.forEach((e, i) => {
    assert.ok(lines[e.key], e.key);
    const next = timeline.events[i + 1];
    if (next) assert.ok(e.t + length(e.key) <= next.t + 1e-9, `${e.key} runs into ${next.key}`);
  });
});

test('each spoken count matches the count on screen', () => {
  const counts = timeline.events.filter((e) => /^n\d$/.test(e.key));
  assert.equal(counts.length, 5 + 5 + 6 * 5);
  for (const e of counts) assert.equal(countAt(segmentAt(timeline, e.t + 0.01), e.t + 0.01).n, Number(e.key[1]));
});

test('turns alternate sides and squats go down between counts', () => {
  const neck = timeline.segments.find((s) => s.id === 'neck_turn');
  assert.equal(bodyAt(neck, neck.repsAt + 4).turn, 1);
  assert.equal(bodyAt(neck, neck.repsAt + 8.5 + 4).turn, -1);
  const squat = timeline.segments.find((s) => s.id === 'mini_squats');
  assert.equal(bodyAt(squat, squat.repsAt).squat, 0);
  assert.ok(bodyAt(squat, squat.repsAt + 1.8).squat > 0.99);
});

test('nobody stands up or sits down without time to do it', () => {
  assert.deepEqual(timeline.segments.map((s) => s.type), ['move', 'stand', 'move', 'sit', 'move', 'done']);
  for (const s of timeline.segments.filter((x) => x.type === 'stand' || x.type === 'sit')) assert.ok(s.end - s.start >= 11);
});

test('gentle is slower and does fewer, with both sides equal', () => {
  const [march, , squats, , neck] = buildTimeline(ids, length, { pace: 'gentle' }).segments;
  assert.deepEqual([march.total, squats.total, neck.total], [4, 4, 4]);
  assert.equal((squats.end - squats.repsAt) / 4, 5);
});

test('slowing down halfway keeps the count and does not repeat the instructions', () => {
  const squats = timeline.segments[2];
  const t = squats.repsAt + 3.6 * 2 + 1; // in the third squat
  const options = carryOn(squats, t);
  assert.deepEqual(options, { seated: false, done: 2 });
  const slow = buildTimeline(ids.slice(1), length, { ...options, opening: 'slower', pace: 'gentle' });
  assert.deepEqual(slow.events.slice(0, 4).map((e) => e.key), ['slower', 'n3', 'n4', 'knee_sit']);
  assert.deepEqual(countAt(slow.segments[0], slow.segments[0].repsAt + 0.1), { n: 3, of: 4 });
  assert.equal(countAt(slow.segments[0], 0.1), null);
});

test('slowing down while standing up asks the person to stand up again', () => {
  const options = carryOn(timeline.segments[1], timeline.segments[1].start + 1);
  const slow = buildTimeline(ids.slice(1), length, { ...options, opening: 'slower', pace: 'gentle' });
  assert.deepEqual(slow.events.slice(0, 3).map((e) => e.key), ['slower', 'stand_up', 'mini_squats']);
});

test('slowing down after the last repetition moves on', () => {
  const squats = timeline.segments[2];
  const slow = buildTimeline(ids.slice(1), length, { ...carryOn(squats, squats.end - 0.1), opening: 'slower', pace: 'gentle' });
  assert.equal(slow.events[1].key, 'knee_sit');
});
