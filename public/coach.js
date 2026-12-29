// What the coach says and when, and where the body is at any moment.
// Everything is worked out from one time value, so voice, count and figure cannot drift apart.
// Seconds for one repetition, to turn out and back, and to swap legs between sets. Gentle is slower and does fewer.
export const PACES = {
  regular: { rep: 3.6, out: 2, back: 1.5, swap: 4, fewer: 0 },
  gentle: { rep: 5, out: 3, back: 2.5, swap: 5, fewer: 1 },
};
const unit = (move, pace) => (move.turns ? pace.out + move.hold + pace.back : pace.rep);
const CHANGE = 11; // seconds to stand up or sit down without rushing
const WALK = 18; // the same when it includes walking to or from the wall
const SETTLE = 1.5; // seconds to come out of the pose of a move with settle

// In session order. at: where the person is. skip: sore areas that rule the move out, from SAFETY.md.
// reps is per set, sets alternate sides. turns are held for `hold` seconds, one side then the other.
// effort: left out when tired. loose: needs clothes you can move in. settle: a pose to come out of at the end, such as a raised leg
export const MOVES = {
  seated_march: { at: 'seat', equipment: 'chair', cue: 'march_cue', reps: 5, skip: ['knee', 'hip', 'back', 'shoulder', 'wrist', 'elbow', 'hand'] },
  ankle_stretch: { at: 'seat', equipment: 'chair', cue: 'ankle_cue', reps: 5, sets: 4, loose: true, settle: true, skip: ['knee', 'hip', 'back', 'ankle', 'foot', 'shoulder', 'wrist', 'elbow', 'hand'] },
  mini_squats: { at: 'chair', equipment: 'chair', cue: 'hold_chair', reps: 5, effort: true, loose: true, skip: ['knee', 'hip', 'back', 'ankle', 'foot', 'shoulder', 'wrist', 'elbow', 'hand'] },
  calf_raises: { at: 'chair', equipment: 'chair', cue: 'calf_cue', reps: 5, effort: true, skip: ['knee', 'ankle', 'foot', 'calf', 'shoulder', 'wrist', 'elbow', 'hand'] },
  wall_press_ups: { at: 'wall', equipment: 'wall', cue: 'wall_cue', reps: 5, effort: true, settle: true, skip: ['shoulder', 'wrist', 'elbow', 'hand'] },
  side_bend: { at: 'chair', equipment: 'chair', cue: 'bend_cue', turns: 6, hold: 2, skip: ['back', 'hip', 'knee', 'ankle', 'foot'] },
  neck_turn: { at: 'seat', equipment: 'chair', cue: 'neck_cue', turns: 6, hold: 5, skip: ['neck'] },
  body_twist: { at: 'seat', equipment: 'chair', cue: 'twist_cue', turns: 10, hold: 5, settle: true, skip: ['back', 'shoulder', 'neck'] },
  seated_arm_raise: { at: 'seat', equipment: 'chair', cue: 'seated_arm_raise_cue', reps: 5, skip: ['shoulder', 'elbow', 'wrist', 'hand', 'neck', 'back'] },
  chest_stretch: { at: 'seat', equipment: 'chair', cue: 'chest_stretch_cue', reps: 5, skip: ['shoulder', 'back', 'neck'] },
  shoulder_roll: { at: 'stand', equipment: null, cue: 'shoulder_roll_cue', reps: 5, skip: ['shoulder', 'neck', 'back'] },
  shoulder_blade_squeeze: { at: 'stand', equipment: null, cue: 'shoulder_blade_squeeze_cue', reps: 5, skip: ['shoulder', 'back', 'neck'] },
  elbow_bend: { at: 'stand', equipment: null, cue: 'elbow_bend_cue', reps: 5, skip: ['shoulder', 'elbow', 'wrist', 'hand'] },
  wrist_turn: { at: 'stand', equipment: null, cue: 'wrist_turn_cue', reps: 5, skip: ['elbow', 'wrist', 'hand'] },
  hand_open_close: { at: 'stand', equipment: null, cue: 'hand_open_close_cue', reps: 5, skip: ['wrist', 'hand'] },
  seated_knee_extension: { at: 'seat', equipment: 'chair', cue: 'seated_knee_extension_cue', reps: 5, sets: 2, settle: true, skip: ['knee', 'hip', 'back', 'ankle', 'foot', 'shoulder', 'wrist', 'elbow', 'hand'] },
  seated_heel_raise: { at: 'seat', equipment: 'chair', cue: 'seated_heel_raise_cue', reps: 5, skip: ['knee', 'ankle', 'foot', 'calf'] },
  seated_toe_raise: { at: 'seat', equipment: 'chair', cue: 'seated_toe_raise_cue', reps: 5, skip: ['knee', 'ankle', 'foot', 'calf'] },
  seated_side_bend: { at: 'seat', equipment: 'chair', cue: 'seated_side_bend_cue', turns: 4, hold: 3, skip: ['back', 'hip', 'shoulder', 'neck'] },
  neck_tilt: { at: 'stand', equipment: null, cue: 'neck_tilt_cue', turns: 4, hold: 3, skip: ['neck', 'shoulder'] },
  supported_march: { at: 'chair', equipment: 'chair', cue: 'supported_march_cue', reps: 5, effort: true, skip: ['knee', 'hip', 'back', 'ankle', 'foot', 'calf', 'shoulder', 'wrist', 'elbow', 'hand'] },
  standing_hip_abduction: { at: 'chair', equipment: 'chair', cue: 'standing_hip_abduction_cue', reps: 5, sets: 2, effort: true, loose: true, skip: ['knee', 'hip', 'back', 'ankle', 'foot', 'calf', 'shoulder', 'wrist', 'elbow', 'hand'] },
  standing_hip_extension: { at: 'chair', equipment: 'chair', cue: 'standing_hip_extension_cue', reps: 5, sets: 2, effort: true, loose: true, skip: ['knee', 'hip', 'back', 'ankle', 'foot', 'calf', 'shoulder', 'wrist', 'elbow', 'hand'] },
  standing_knee_bend: { at: 'chair', equipment: 'chair', cue: 'standing_knee_bend_cue', reps: 5, sets: 2, effort: true, loose: true, skip: ['knee', 'hip', 'back', 'ankle', 'foot', 'calf', 'shoulder', 'wrist', 'elbow', 'hand'] },
  // Neck turn for when there is no chair. Only the planner offers it, see planner.js
  standing_neck_turn: { at: 'stand', equipment: null, only: 'noChair', cue: 'standing_neck_cue', turns: 6, hold: 5, skip: ['neck'] },
};

export const fitsEquipment = (id, { noChair = false, noWall = false } = {}) => !(noChair && MOVES[id].equipment === 'chair') && !(noWall && MOVES[id].equipment === 'wall');

// What is said when moving from one place to another
const CHANGES = {
  stand: { seat: 'knee_sit', chair: 'to_chair', wall: 'to_wall' },
  seat: { chair: 'stand_up', wall: 'to_wall', stand: 'stand_free' },
  chair: { seat: 'knee_sit', wall: 'to_wall', stand: 'leave_chair' },
  wall: { seat: 'wall_sit', chair: 'to_chair', stand: 'leave_wall' },
};

// The repetitions still to do. One turn is a set of one, and sets alternate sides.
// Sets come in pairs of the same size, so both sides get the same even if the pace changes in between.
function repsLeft({ reps: full = 1, sets = 1, turns }, { fewer }, done, size = full) {
  const first = Math.floor(done / full);
  const begun = done % full;
  if (turns) sets = Math.max(first + (first % 2), turns - 2 * fewer);
  const usual = turns ? 1 : full - fewer;
  let of = first % 2 ? size : Math.max(begun, usual);
  const left = [];
  for (let set = first; set < sets; set++) {
    if (set > first && set % 2 === 0) of = usual;
    for (let n = set === first ? begun + 1 : 1; n <= of; n++) left.push({ set, n, of });
  }
  return left;
}

// length(key) gives the length of a recorded line in seconds. at is where the person is now.
// opening is said first, one line or a list. done and said come from carryOn, when changing pace halfway through the first move.
export function buildTimeline(moveIds, length, { at = 'seat', opening = 'begin', pace: paceName = 'regular', done = null, said = false, of } = {}) {
  const pace = PACES[paceName];
  const events = [];
  const segments = [];
  let t = 0;
  const say = (key) => { events.push({ t, key }); t += length(key) + 0.4; };

  moveIds.forEach((id, i) => {
    const move = MOVES[id];
    let start = t;
    if (i === 0) for (const key of [opening ?? []].flat()) say(key);
    if (move.at !== at) {
      const saidAt = t;
      say(CHANGES[at][move.at]);
      const walk = at === 'wall' || move.at === 'wall';
      t = Math.max(t, saidAt + (walk ? WALK : CHANGE));
      segments.push({ type: at === 'stand' || move.at === 'stand' ? 'position' : walk ? 'walk' : at === 'seat' ? 'stand' : 'sit', from: at, to: move.at, start, saidAt, end: t });
      at = move.at;
      start = t;
    }
    const resumed = i === 0 && done !== null;
    let cueAt = null; // null: already in position
    if (!resumed) {
      say(id);
      cueAt = t;
      say(move.cue);
    }
    const repsAt = t;
    const reps = repsLeft(move, pace, resumed ? done : 0, resumed ? of : undefined);
    const onSide = resumed && said ? Math.floor(done / (move.reps ?? 1)) : null; // the side they are already on
    for (const rep of reps) {
      rep.from = t;
      if (rep.set && rep.n === 1 && rep.set !== onSide) {
        events.push({ t, key: 'other_side' });
        if (move.sets) t += pace.swap;
      }
      rep.t = t;
      if (move.turns) for (let c = 0; c < move.hold; c++) events.push({ t: t + pace.out + c, key: `n${c + 1}` });
      else events.push({ t, key: `n${rep.n}` });
      t += unit(move, pace);
      rep.end = t;
    }
    const repsEnd = t;
    if (move.settle) t += SETTLE;
    segments.push({ type: 'move', id, start, cueAt, repsAt, repsEnd, end: t, pace, reps, ...(resumed && { done, said, of }) });
  });

  const start = t;
  say('done');
  segments.push({ type: 'done', at, start, end: t });
  return { events, segments, total: t };
}

// Where the person is: 'seat', 'chair' (standing behind it) or 'wall'.
// On the way somewhere they count as standing, and as there from halfway on
export function placeOf({ type, id, at, from, to, saidAt, end }, t) {
  if (type === 'move') return MOVES[id].at;
  if (at) return at;
  const place = t > (saidAt + end) / 2 ? to : from;
  return place === 'seat' ? 'chair' : place;
}

// The move under way, or the one a change of position leads to
export const moveAt = (timeline, segment) => timeline.segments.slice(timeline.segments.indexOf(segment)).find((s) => s.type === 'move')?.id;

export const segmentAt = (timeline, t) => timeline.segments.find((s) => t < s.end) ?? timeline.segments.at(-1);

const clamp = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => { const c = clamp(x); return c * c * (3 - 2 * c); };
const wave = (x) => (1 - Math.cos(2 * Math.PI * clamp(x))) / 2; // 0 to 1 and back

const repAt = ({ reps }, t) => reps.find((rep) => t < rep.end);

// How to carry on from time t at another pace: buildTimeline options, starting with moveAt's move
export function carryOn(segment, t) {
  if (segment.type !== 'move') return { at: segment.from ?? segment.at }; // not there yet: say it again
  const { at, reps = 1 } = MOVES[segment.id];
  if (t < segment.repsAt) return { at, done: segment.done ?? null, said: segment.said, of: segment.of }; // a second change while the coach still says the first one
  const rep = repAt(segment, t);
  if (!rep) return { at, done: segment.reps.length ? reps * (segment.reps.at(-1).set + 1) : segment.done };
  // "Other side" is only repeated if it was cut off: after that it would send them back
  return { at, done: rep.set * reps + rep.n - 1, said: t > rep.from + 2, of: rep.of }; // of: the second foot does as many as the first did
}

const STEP = 1.8; // seconds for two steps
const SPEED = 58; // how fast the room goes by, to match the feet
const gone = (s) => SPEED * (s < 0.6 ? Math.max(0, s) ** 2 / 1.2 : s - 0.3);

// Walking on the spot while the chair and the wall go by. Back from the wall they turn round, and turn again at the chair
function walkAt({ from, to, saidAt, end }, t) {
  const into = t - saidAt;
  const left = end - t;
  const back = from === 'wall';
  const a = from === 'seat' ? 4 : 2;
  const b = to === 'seat' ? 6 : 4;
  const behind = gone(into - a), ahead = gone(left - b);
  const near = (place) => (from === place ? behind : ahead);
  return {
    sit: from === 'seat' ? 1 - ease((into - 1) / 2.5) : to === 'seat' ? 1 - ease((left - 0.5) / 2.5) : 0,
    chair: from === 'seat' || to === 'seat' ? 'behind' : 'front',
    chairX: -near(back ? to : from),
    wallX: near('wall'),
    grip: from === 'chair' ? 1 - ease(into - 0.8) : to === 'chair' ? ease(2.5 - left) : 0,
    face: back ? 1 - 2 * ease((into - 1) / 0.9) + 2 * ease((b - 0.2 - left) / 0.9) : 1,
    step: ((into - a) / STEP) % 1,
    stride: ease((into - a) / 0.6) * ease((left - b) / 0.6),
    atWall: back ? 1 - ease((into - a) / 4) : ease((b + 4 - left) / 4),
  };
}

const ROUND = 124; // from in front of the chair to behind it, in the drawing
// Up from the seat and round to the back of the chair, or back round and down
function roundChair({ type, saidAt, end }, t) {
  const into = t - saidAt;
  const up = type === 'stand';
  const [a, b] = up ? [4, end - saidAt - 2] : [1.5, end - saidAt - 4]; // walking from a to b
  const walked = ease((into - a) / (b - a));
  if (up ? into >= b + 0.8 : into <= a - 0.8) return { sit: 0, chair: 'front', grip: up ? ease((into - b - 0.8) / 0.8) : 1 - ease(into / 0.7) };
  return {
    sit: up ? 1 - ease((into - 1) / 2.5) : ease((into - b - 0.5) / 2.5),
    chair: 'behind',
    chairX: ROUND * (up ? walked : 1 - walked),
    face: up ? 1 - 2 * ease((into - a + 0.6) / 0.8) + 2 * ease((into - b) / 0.8) : 1,
    step: ((ROUND * walked) / (SPEED * STEP)) % 1, // the feet keep up with the chair
    stride: ease((into - a) / 0.6) * ease((b - into) / 0.6),
  };
}

// The body at time t, in the form figure.js draws
export function bodyAt(segment, t) {
  const { type, id, pace, cueAt, repsEnd } = segment;
  if (type === 'position') {
    const progress = ease((t - segment.saidAt) / (segment.end - segment.saidAt));
    const sit = segment.from === 'seat' ? 1 - progress : segment.to === 'seat' ? progress : 0;
    return { sit, chair: sit > 0 ? 'behind' : null, front: true, working: false };
  }
  if (type === 'walk') return walkAt(segment, t);
  if (type === 'stand' || type === 'sit') return roundChair(segment, t);
  if (type === 'done') return { seat: { front: true, turn: 0 }, chair: { bend: 0 }, wall: { wallX: 0, atWall: 1 }, stand: { sit: 0, chair: null, front: true } }[segment.at];

  // Into the starting pose during the cue, and out of it at the end
  const ready = (cueAt === null ? 1 : ease((t - cueAt - 0.5) / 1.5)) * (1 - ease((t - repsEnd) / SETTLE));
  const rep = repAt(segment, t) ?? segment.reps.at(-1) ?? { set: 0, t: Infinity };
  const at = Math.max(0, t - rep.t);
  const part = clamp(at / pace.rep);
  const working = true;
  if (id === 'mini_squats') return { sit: 0, squat: wave(part), chair: 'front', working, phase: part };
  if (id === 'calf_raises') return { sit: 0, rise: wave(part), chair: 'front', working, phase: part };
  if (id === 'wall_press_ups') return { hands: ready, press: wave(part), wallX: 0, atWall: 1, working, phase: part };
  if (id === 'seated_march') return { sit: 1, near: wave(part * 2), far: wave(part * 2 - 1), chair: 'behind', working, phase: part };
  if (id === 'ankle_stretch') {
    // Between sets one leg comes down before the other goes up
    const into = t - rep.from;
    const swapping = rep.t > rep.from && t < rep.t;
    const down = swapping ? 1 - ease((into - 0.5) / 1.4) : 0;
    const up = swapping ? ease((into - 2.1) / 1.6) : ready;
    const [kickFar, kickNear] = rep.set % 2 ? [down, up] : [up, down];
    return { sit: 1, kickNear, kickFar, toes: Math.sin(2 * Math.PI * part), chair: 'behind', working };
  }
  const move = MOVES[id];
  if (!['side_bend', 'body_twist', 'neck_turn'].includes(id)) {
    const held = move.turns;
    const progress = held
      ? at < pace.out + move.hold ? ease(at / pace.out) : 1 - ease((at - pace.out - move.hold) / pace.back)
      : wave(part);
    return {
      exercise: id, progress, phase: part, side: rep.set % 2, ready, working,
      sit: move.at === 'seat' ? 1 : 0, chair: move.at === 'seat' ? 'behind' : move.at === 'stand' ? null : 'front',
      ...(held && { direction: rep.set % 2 ? -1 : 1 }),
    };
  }
  const { hold } = move;
  const amount = at < pace.out + hold ? ease(at / pace.out) : 1 - ease((at - pace.out - hold) / pace.back);
  const turn = rep.set % 2 ? -amount : amount;
  if (id === 'side_bend') return { bend: turn, working };
  if (id === 'body_twist') return { front: true, twist: turn, hands: ready, working };
  return { front: true, turn, working };
}

// Which of the four painted poses shows this body. Moves to one side and the other: middle, one side, middle, other side.
// Point and flex: feet down, toes away, leg out, toes back. All else goes through its poses once in each repetition
export function poseAt({ working, direction, progress, bend, twist, turn, kickNear, kickFar, toes, phase }) {
  if (!working) return 0;
  const side = direction ? direction * progress : bend ?? twist ?? turn;
  if (side !== undefined) return Math.abs(side) < 0.5 ? 0 : side > 0 ? 1 : 3;
  if (kickNear !== undefined) return Math.max(kickNear, kickFar) < 0.5 ? 0 : toes > 0.33 ? 1 : toes < -0.33 ? 3 : 2;
  return Math.floor(4 * (phase ?? 0)) % 4;
}

// The count on screen: { n, of } for repetitions, plus { turn, turns } when sides alternate. n is null between counts
export function countAt(segment, t) {
  if (segment.type !== 'move' || t < segment.repsAt || !segment.reps.length) return null;
  const last = segment.reps.at(-1);
  const rep = repAt(segment, t) ?? last;
  const { turns, sets, hold } = MOVES[segment.id];
  if (!turns && !sets) return { n: rep.n, of: rep.of };
  const sides = { turn: rep.set + 1, turns: last.set + 1 };
  if (sets) return { n: t >= rep.t && t < rep.end ? rep.n : null, of: rep.of, ...sides };
  const held = Math.floor(t - rep.t - segment.pace.out) + 1;
  return { n: held >= 1 && held <= hold ? held : null, of: hold, ...sides };
}
