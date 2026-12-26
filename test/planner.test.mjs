import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVES, buildTimeline } from '../public/coach.js';
import { allowedMoves } from '../public/safety.js';
import { NO_LIMITS, makePlan } from '../public/planner.js';

const IDS = Object.keys(MOVES);
const PLACES = { soreLeg: 'leg', soreArm: 'arm', soreBack: 'back', soreNeck: 'neck' };
const plan = (limits, options) => makePlan({ ...NO_LIMITS, ...limits }, options);
const seconds = ({ moves, pace }) => buildTimeline(moves, () => 3, { pace }).total;
const look = ({ moves, pace, quiet }) => JSON.stringify([moves, pace, quiet]);

const looked = new Map(); // the same few plans are compared again and again
const lookAt = (limits, options) => {
  const key = JSON.stringify([limits, options]);
  if (!looked.has(key)) looked.set(key, look(plan(limits, options)));
  return looked.get(key);
};

function check(limits, options = {}) {
  const got = makePlan(limits, options);
  const { moves, pace, quiet, minutes, reasons } = got;
  const ok = (value, what) => value || assert.fail(`${what}: ${JSON.stringify({ limits, options, got })}`);
  const sore = [...(options.sore ?? []), ...Object.keys(PLACES).filter((k) => limits[k]).map((k) => PLACES[k])];
  const possible = allowedMoves(IDS, { seatedOnly: options.seatedOnly || limits.seated, sore })
    .filter((id) => !(limits.noWall && MOVES[id].at === 'wall') && !(limits.clothes && MOVES[id].loose));
  const easy = possible.filter((id) => !MOVES[id].effort);
  const allowed = limits.tired && easy.length ? easy : possible;

  ok(moves.every((id) => allowed.includes(id)), 'move not allowed');
  ok(moves.join() === IDS.filter((id) => moves.includes(id)).join(), 'order or duplicates'); // twice the same would be longer
  ok(!(options.seatedOnly || limits.seated || sore.includes('leg')) || moves.every((id) => MOVES[id].at === 'seat'), 'must be seated');
  ok(pace === (limits.tired ? 'gentle' : options.pace ?? 'regular'), 'pace');
  ok(quiet === limits.quiet, 'quiet');
  const stop = limits.unwell ? 'unwell' : limits.noChair ? 'noChair' : null;
  if (stop) return ok(!moves.length && reasons.join() === stop, 'must rest');
  ok(moves.length || !allowed.length, 'a move is always offered');
  const budget = Math.min(limits.minutes ?? 4, limits.tired ? 3 : 10) * 60;
  ok(moves.length <= 1 || seconds(got) <= budget + 20, 'too long');
  ok(minutes === Math.max(1, Math.round(seconds(got) / 60)), 'minutes');
  for (const key of reasons) {
    ok(limits[key], 'reason never given');
    ok(lookAt({ [key]: limits[key] }, options) !== lookAt({}, options), `${key} changes nothing`);
  }
  ok(!reasons.includes('minutes') || (moves.length && seconds(got) <= budget), 'claims to fit');
  ok(!reasons.includes('minutes') || lookAt({ ...limits, minutes: null }, options) !== look(got), 'time changed nothing');
}

const FLAGS = Object.keys(NO_LIMITS).filter((k) => k !== 'minutes');
test('every combination of limits gives a safe session', () => {
  for (const seatedOnly of [false, true]) {
    for (const minutes of [null, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]) {
      for (let bits = 0; bits < 2 ** FLAGS.length; bits++) {
        check({ ...NO_LIMITS, minutes, ...Object.fromEntries(FLAGS.map((k, i) => [k, Boolean(bits & (1 << i))])) }, { seatedOnly });
      }
    }
  }
});

test('sore places from before count the same as sore places from today', () => {
  for (let bits = 0; bits < 16; bits++) {
    const keys = Object.keys(PLACES).filter((_, i) => bits & (1 << i));
    const today = Object.fromEntries(keys.map((k) => [k, true]));
    const sore = keys.map((k) => PLACES[k]);
    for (const pace of ['regular', 'gentle']) for (const minutes of [null, 1, 10]) {
      check({ ...NO_LIMITS, minutes }, { sore, pace, last: IDS.slice(0, 4) });
      check({ ...NO_LIMITS, minutes, ...today }, { sore, pace });
      assert.equal(look(plan({ minutes }, { sore, pace })), look(plan({ minutes, ...today }, { pace })));
    }
  }
});

test('ten real mornings', () => {
  const mornings = [
    [{}, {}], [{ minutes: 5, clothes: true }, {}], [{ tired: true, soreLeg: true }, {}], [{ quiet: true }, {}], [{ minutes: 2 }, {}],
    [{ minutes: 10 }, {}], [{ soreBack: true, soreNeck: true }, {}], [{ noWall: true, minutes: 7 }, {}], [{ seated: true }, { pace: 'gentle' }], [{ soreArm: true }, { seatedOnly: true }],
  ];
  for (const [limits, options] of mornings) {
    check({ ...NO_LIMITS, ...limits }, options);
    assert.ok(plan(limits, options).moves.length, JSON.stringify(limits));
  }
  assert.ok(new Set(mornings.map((m) => look(plan(...m)))).size >= 8);
  assert.deepEqual(plan({ minutes: 10 }).moves, IDS);
  assert.deepEqual(plan({ tired: true, soreLeg: true }).reasons, ['tired', 'soreLeg']);
  assert.deepEqual(plan({ unwell: true, noChair: true, tired: true }).reasons, ['unwell']);
});

test('the next days bring other moves', () => {
  let last = [];
  const seen = new Set();
  for (let day = 0; day < 3; day++) {
    const { moves } = plan({}, { last });
    assert.notDeepEqual(moves, last);
    moves.forEach((id) => seen.add(id));
    last = moves;
  }
  assert.deepEqual([...seen].sort(), [...IDS].sort());
});

test('the same request always gives the same plan and changes nothing it was given', () => {
  const options = Object.freeze({ last: Object.freeze(['neck_turn']), sore: Object.freeze(['arm']) });
  const limits = Object.freeze({ ...NO_LIMITS, minutes: 5 });
  const first = makePlan(limits, options);
  first.moves.length = 0;
  assert.ok(makePlan(limits, options).moves.length);
});

test('tired means nothing hard, unless nothing easier is left', () => {
  const hard = ['mini_squats', 'calf_raises', 'wall_press_ups'];
  for (const minutes of [null, 1, 3, 10]) assert.ok(!plan({ tired: true, minutes }).moves.some((id) => hard.includes(id)));
  assert.ok(plan({ tired: true, soreBack: true, soreNeck: true, clothes: true }).moves.length > 0);
});

test('time is only a reason when it changed the session', () => {
  assert.deepEqual(plan({ soreLeg: true, minutes: 10 }).reasons, ['soreLeg']);
  assert.deepEqual(plan({ minutes: 5, clothes: true }).reasons, ['minutes', 'clothes']);
});

test('with a minute or two nobody has to stand up', () => {
  for (const minutes of [1, 2]) for (const last of [[], ['neck_turn', 'seated_march', 'body_twist', 'ankle_stretch']]) {
    const { moves } = makePlan({ ...NO_LIMITS, minutes }, { last });
    assert.ok(moves.length && moves.every((id) => MOVES[id].at === 'seat'), moves.join());
  }
});
