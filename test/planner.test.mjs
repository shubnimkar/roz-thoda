import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVES, buildTimeline, fitsEquipment } from '../public/coach.js';
import { SORE, allowedMoves } from '../public/safety.js';
import { voiceLength } from '../public/voice-lengths.js';
import { NO_LIMITS, makePlan } from '../public/planner.js';

const IDS = Object.keys(MOVES);
const PLACES = { soreLeg: 'leg', soreArm: 'arm', soreBack: 'back', soreNeck: 'neck' };
const plan = (limits, options) => makePlan({ ...NO_LIMITS, ...limits }, options);
const seconds = ({ moves, pace, at = 'seat' }) => buildTimeline(moves, voiceLength, { pace, at }).total;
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
    .filter((id) => fitsEquipment(id, limits) && !(limits.clothes && MOVES[id].loose));
  const easy = possible.filter((id) => !MOVES[id].effort);
  const allowed = limits.tired && easy.length ? easy : possible;

  ok(moves.every((id) => allowed.includes(id)), 'move not allowed');
  ok(moves.join() === IDS.filter((id) => moves.includes(id)).join(), 'order or duplicates'); // twice the same would be longer
  ok(!(options.seatedOnly || limits.seated || sore.includes('leg')) || moves.every((id) => MOVES[id].at === 'seat'), 'must be seated');
  ok(pace === (limits.tired ? 'gentle' : options.pace ?? 'regular'), 'pace');
  ok(quiet === limits.quiet, 'quiet');
  ok(got.at === (limits.noChair ? 'stand' : 'seat'), 'initial posture');
  const stop = limits.unwell ? 'unwell' : null;
  if (stop) return ok(!moves.length && reasons.join() === stop, 'must rest');
  ok(moves.length || !allowed.length, 'a move is always offered');
  const budget = Math.min(limits.minutes ?? 4, limits.tired ? 3 : 10) * 60;
  ok(moves.length <= 1 || seconds(got) <= budget + 1e-8, 'too long');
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
  assert.ok(plan({ minutes: 10 }).moves.length > plan({}).moves.length);
  assert.ok(seconds(plan({ minutes: 10 })) <= 600);
  assert.deepEqual(plan({ tired: true, soreLeg: true }).reasons, ['tired', 'soreLeg']);
  assert.deepEqual(plan({ unwell: true, noChair: true, tired: true }).reasons, ['unwell']);
});

test('the next days bring other moves', () => {
  let last = [];
  const seen = new Set();
  for (let day = 0; day < 8; day++) {
    const { moves } = plan({}, { last });
    assert.notDeepEqual(moves, last);
    moves.forEach((id) => seen.add(id));
    last = moves;
  }
  assert.ok(seen.size > plan({}).moves.length, `daily plans should introduce exercises beyond the first session; reached ${seen.size}`);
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
  assert.ok(plan({ soreLeg: true, minutes: 10 }).reasons.includes('soreLeg'));
  assert.ok(plan({ minutes: 5, clothes: true }).reasons.includes('minutes'));
  assert.ok(plan({ minutes: 5, clothes: true }).moves.every((id) => !MOVES[id].loose));
});

test('with a minute or two nobody has to stand up', () => {
  for (const minutes of [1, 2]) for (const last of [[], ['neck_turn', 'seated_march', 'body_twist', 'ankle_stretch']]) {
    const { moves } = makePlan({ ...NO_LIMITS, minutes }, { last });
    assert.ok(moves.length && moves.every((id) => MOVES[id].at === 'seat'), moves.join());
  }
});

// An independent exhaustive oracle remains practical on a small, real filtered catalogue.
test('bounded planner matches exhaustive scoring, including recent moves and both paces', () => {
  for (const limits of [{ seated: true, soreArm: true }, { soreBack: true, soreNeck: true }, { noChair: true, noWall: true, soreNeck: true }]) {
    const eligible = allowedMoves(IDS, { seatedOnly: !!limits.seated, sore: limits.soreArm ? ['arm'] : limits.noChair ? ['neck'] : ['back', 'neck'] }).filter((id) => fitsEquipment(id, limits));
    assert.ok(eligible.length < 10);
    for (const pace of ['regular', 'gentle']) for (const minutes of [1, 2, 3, 4, 7, 10]) for (const last of [[], eligible.slice(0, 3)]) {
      let best = [];
      let most = -1;
      for (let bits = 1; bits < 2 ** eligible.length; bits++) {
        const moves = eligible.filter((_, i) => bits & (1 << i));
        if (minutes <= 2 && eligible.some((id) => MOVES[id].at === 'seat') && moves.some((id) => MOVES[id].at !== 'seat')) continue;
        const timeline = buildTimeline(moves, voiceLength, { pace, opening: null, at: limits.noChair ? 'stand' : 'seat' });
        const ceil = (value) => Math.ceil(value * 10 - 1e-8) / 10;
        const duration = ceil(voiceLength('begin') + voiceLength('done') + 0.8)
          + timeline.segments.filter((segment) => segment.type !== 'done').reduce((sum, segment) => sum + ceil(segment.end - segment.start), 0);
        if (duration > minutes * 60 + 1e-8 && moves.length > 1) continue;
        const areas = new Set(moves.flatMap((id) => Object.keys(SORE).filter((place) => SORE[place].some((area) => MOVES[id].skip.includes(area))))).size;
        const fits = duration <= minutes * 60 + 1e-8;
        const score = fits ? 1000 * (moves.reduce((sum, id) => sum + (last.includes(id) ? 1 : 3), 0) + areas) + Math.round(duration * 10) / 10 : 1 / seconds({ moves, pace, at: limits.noChair ? 'stand' : 'seat' });
        if (score > most) { best = moves; most = score; }
      }
      assert.deepEqual(plan({ ...limits, minutes }, { pace, last }).moves, best, JSON.stringify({ limits, pace, minutes, last }));
    }
  }
});

test('24 exercises plan interactively without enumerating all catalogue subsets', () => {
  const started = performance.now();
  for (let day = 0; day < 16; day++) {
    const last = IDS.filter((_, index) => (index + day) % 5 === 0);
    const result = plan({ minutes: day % 10 + 1 }, { last, pace: day % 2 ? 'gentle' : 'regular' });
    assert.ok(result.moves.length);
    assert.ok(result.moves.length === 1 || seconds(result) <= (day % 10 + 1) * 60 + 1e-8);
  }
  assert.ok(performance.now() - started < 5000, '16 different planning requests should finish within five seconds');
});

test('recorded cue lengths are included in the requested session budget', () => {
  assert.ok(voiceLength('seated_arm_raise_cue') > 3, 'the recorded cue exceeds the former estimate');
  const result = plan({ minutes: 4 });
  const recorded = seconds(result);
  const former = buildTimeline(result.moves, () => 3, { pace: result.pace }).total;
  assert.ok(recorded > former + 15, 'long recorded cues materially affect planning');
  assert.ok(recorded <= 240, `four-minute session takes ${recorded} seconds`);
});

test('no chair offers only independent standing or wall moves, with safe seated restrictions', () => {
  for (const noWall of [false, true]) {
    const result = plan({ noChair: true, noWall, minutes: 10 });
    assert.equal(result.at, 'stand');
    assert.ok(result.moves.length);
    assert.ok(result.moves.every((id) => MOVES[id].equipment !== 'chair'));
    if (noWall) assert.ok(result.moves.every((id) => MOVES[id].equipment === null));
    const timeline = buildTimeline(result.moves, voiceLength, { pace: result.pace, at: result.at });
    assert.ok(timeline.segments.every((segment) => !['sit', 'stand'].includes(segment.type)));
    assert.ok(seconds(result) <= 600);
  }
  for (const limits of [{ seated: true }, { soreLeg: true }]) assert.deepEqual(plan({ ...limits, noChair: true }).moves, []);
  assert.deepEqual(plan({ noChair: true }, { seatedOnly: true }).moves, []);
});

test('no chair and a sore arm still has a neck turn, standing, and only without a chair', () => {
  assert.deepEqual(plan({ noChair: true, soreArm: true }).moves, ['standing_neck_turn']);
  assert.ok(!plan({ soreArm: true }).moves.includes('standing_neck_turn'));
  assert.deepEqual(plan({ noChair: true, soreArm: true, soreNeck: true }).moves, []);
});
