// What the coach says and when, and where the body is at any moment.
// Everything is worked out from one time value, so voice, count and figure cannot drift apart.
const HOLD = 5; // seconds a turn is held, the same at every pace
// Seconds for one repetition, and to turn the head out and back. Gentle is slower and does fewer.
export const PACES = {
  regular: { rep: 3.6, out: 2, back: 1.5, fewer: 0 },
  gentle: { rep: 5, out: 3, back: 2.5, fewer: 1 },
};
const unit = (move, pace) => (move.turns ? pace.out + HOLD + pace.back : pace.rep);
const CHANGE = 11; // seconds to stand up or sit down without rushing

// skip: sore areas that rule the move out, from SAFETY.md
export const MOVES = {
  seated_march: { seated: true, cue: 'march_cue', reps: 5, skip: ['knee', 'hip', 'back'] },
  mini_squats: { seated: false, cue: 'hold_chair', reps: 5, skip: ['knee', 'hip', 'back', 'ankle', 'foot'] },
  neck_turn: { seated: true, cue: 'neck_cue', turns: 6, skip: ['neck'] },
};

// length(key) gives the length of a recorded line in seconds.
// opening is said first. done is how many repetitions of the first move are behind us, when changing pace halfway.
export function buildTimeline(moveIds, length, { seated = true, opening = 'begin', pace: paceName = 'regular', done = null } = {}) {
  const pace = PACES[paceName];
  const events = [];
  const segments = [];
  let t = 0;
  const say = (key) => { events.push({ t, key }); t += length(key) + 0.4; };

  moveIds.forEach((id, i) => {
    const move = MOVES[id];
    let start = t;
    if (i === 0 && opening) say(opening);
    if (move.seated !== seated) {
      const change = t;
      say(move.seated ? 'knee_sit' : 'stand_up');
      t = Math.max(t, change + CHANGE);
      segments.push({ type: move.seated ? 'sit' : 'stand', start, end: t });
      seated = move.seated;
      start = t;
    }
    const before = i === 0 && done !== null ? done : 0;
    if (i || done === null) {
      say(id);
      say(move.cue);
    }
    const repsAt = t;
    // Turns come in pairs, so both sides get the same
    const total = Math.max(before, move.turns ? move.turns - 2 * pace.fewer : move.reps - pace.fewer);
    for (let n = before; n < total; n++) {
      if (move.turns) {
        if (n) events.push({ t, key: 'other_side' });
        for (let c = 0; c < HOLD; c++) events.push({ t: t + pace.out + c, key: `n${c + 1}` });
      } else events.push({ t, key: `n${n + 1}` });
      t += unit(move, pace);
    }
    segments.push({ type: 'move', id, start, repsAt, end: t, pace, before, total });
  });

  const start = t;
  say('done');
  segments.push({ type: 'done', start, end: t });
  return { events, segments, total: t };
}

// While standing up or sitting down, count the person as standing
export const isSeated = (segment) => segment.type === 'done' || (segment.type === 'move' && MOVES[segment.id].seated);

// The move under way, or the one a change of position leads to
export const moveAt = (timeline, segment) => timeline.segments.slice(timeline.segments.indexOf(segment)).find((s) => s.type === 'move')?.id;

export const segmentAt = (timeline, t) => timeline.segments.find((s) => t < s.end) ?? timeline.segments.at(-1);

const clamp = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => { const c = clamp(x); return c * c * (3 - 2 * c); };
const wave = (x) => (1 - Math.cos(2 * Math.PI * clamp(x))) / 2; // 0 to 1 and back

// n repetitions are complete at time t, and we are `at` seconds into the next
function repAt({ id, repsAt, pace, before }, t) {
  const each = unit(MOVES[id], pace);
  const into = Math.max(0, t - repsAt);
  return { n: before + Math.floor(into / each), at: into % each };
}

// How to carry on from time t at another pace: buildTimeline options, starting with moveAt's move
export function carryOn(segment, t) {
  if (segment.type !== 'move') return { seated: segment.type === 'stand' }; // not finished standing up or sitting down: say it again
  return { seated: isSeated(segment), done: t < segment.repsAt ? null : repAt(segment, t).n };
}

// The body at time t, in the form figure.js draws
export function bodyAt(segment, t) {
  if (segment.type === 'stand') return { sit: 1 - ease((t - segment.start - 1) / 2.5), chair: 'behind' };
  if (segment.type === 'sit') {
    const into = t - segment.start;
    if (into < CHANGE / 2) return { sit: 0, chair: 'front' };
    return { sit: ease((into - CHANGE / 2 - 1) / 2.5), chair: 'behind' };
  }
  if (segment.type === 'done') return { front: true, turn: 0 };

  const { rep, out, back } = segment.pace;
  const { n, at } = repAt(segment, t);
  if (segment.id === 'mini_squats') return { sit: 0, squat: wave(at / rep), chair: 'front', working: true };
  if (segment.id === 'seated_march') {
    const half = (at / rep) * 2;
    return { sit: 1, near: wave(half), far: wave(half - 1), chair: 'behind', working: true };
  }
  const amount = at < out + HOLD ? ease(at / out) : 1 - ease((at - out - HOLD) / back);
  return { front: true, turn: n % 2 ? -amount : amount, working: true };
}

// The count on screen: { n, of } for repetitions, plus { turn, turns } for held turns
export function countAt(segment, t) {
  if (segment.type !== 'move' || t < segment.repsAt) return null;
  const { n, at } = repAt(segment, t);
  const number = Math.min(segment.total, n + 1);
  if (!MOVES[segment.id].turns) return { n: number, of: segment.total };
  const held = Math.floor(at - segment.pace.out) + 1;
  return { n: held >= 1 && held <= HOLD ? held : null, of: HOLD, turn: number, turns: segment.total };
}
