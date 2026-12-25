// What the coach says and when, and where the body is at any moment.
// Everything is worked out from one time value, so voice, count and figure cannot drift apart.
const REP = 3.6;
const TURN = { out: 2, hold: 5, back: 1.5 };
const TURN_TOTAL = TURN.out + TURN.hold + TURN.back;
const CHANGE = 11; // seconds to stand up or sit down without rushing

// skip: sore areas that rule the move out, from SAFETY.md
export const MOVES = {
  seated_march: { seated: true, cue: 'march_cue', reps: 5, skip: ['knee', 'hip', 'back'] },
  mini_squats: { seated: false, cue: 'hold_chair', reps: 5, skip: ['knee', 'hip', 'back', 'ankle', 'foot'] },
  neck_turn: { seated: true, cue: 'neck_cue', turns: 6, skip: ['neck'] },
};

// length(key) gives the length of a recorded line in seconds
export function buildTimeline(moveIds, length, { seated = true, first = true } = {}) {
  const events = [];
  const segments = [];
  let t = 0;
  const say = (key) => { events.push({ t, key }); t += length(key) + 0.4; };

  moveIds.forEach((id, i) => {
    const move = MOVES[id];
    if (move.seated !== seated) {
      const start = t;
      say(move.seated ? 'knee_sit' : 'stand_up');
      t = Math.max(t, start + CHANGE);
      segments.push({ type: move.seated ? 'sit' : 'stand', start, end: t });
      seated = move.seated;
    }
    const start = t;
    if (i === 0 && first) say('begin');
    say(id);
    say(move.cue);
    const repsAt = t;
    if (move.turns) {
      for (let n = 0; n < move.turns; n++) {
        const at = repsAt + n * TURN_TOTAL;
        if (n) events.push({ t: at, key: 'other_side' });
        for (let c = 0; c < TURN.hold; c++) events.push({ t: at + TURN.out + c, key: `n${c + 1}` });
      }
      t = repsAt + move.turns * TURN_TOTAL;
    } else {
      for (let n = 0; n < move.reps; n++) events.push({ t: repsAt + n * REP, key: `n${n + 1}` });
      t = repsAt + move.reps * REP;
    }
    segments.push({ type: 'move', id, start, repsAt, end: t });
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

// The body at time t, in the form figure.js draws
export function bodyAt(segment, t) {
  if (segment.type === 'stand') return { sit: 1 - ease((t - segment.start - 1) / 2.5), chair: 'behind' };
  if (segment.type === 'sit') {
    const into = t - segment.start;
    if (into < CHANGE / 2) return { sit: 0, chair: 'front' };
    return { sit: ease((into - CHANGE / 2 - 1) / 2.5), chair: 'behind' };
  }
  if (segment.type === 'done') return { front: true, turn: 0 };

  const into = Math.max(0, t - segment.repsAt);
  if (segment.id === 'mini_squats') return { sit: 0, squat: wave((into % REP) / REP), chair: 'front', working: true };
  if (segment.id === 'seated_march') {
    const half = ((into % REP) / REP) * 2;
    return { sit: 1, near: wave(half), far: wave(half - 1), chair: 'behind', working: true };
  }
  const n = Math.floor(into / TURN_TOTAL);
  const at = into % TURN_TOTAL;
  const amount = at < TURN.out + TURN.hold ? ease(at / TURN.out) : 1 - ease((at - TURN.out - TURN.hold) / TURN.back);
  return { front: true, turn: n % 2 ? -amount : amount, working: true };
}

// The count on screen: { n, of } for repetitions, plus { turn, turns } for held turns
export function countAt(segment, t) {
  if (segment.type !== 'move' || t < segment.repsAt) return null;
  const move = MOVES[segment.id];
  const into = t - segment.repsAt;
  if (!move.turns) return { n: Math.min(move.reps, Math.floor(into / REP) + 1), of: move.reps };
  const held = Math.floor((into % TURN_TOTAL) - TURN.out) + 1;
  return {
    n: held >= 1 && held <= TURN.hold ? held : null,
    of: TURN.hold,
    turn: Math.min(move.turns, Math.floor(into / TURN_TOTAL) + 1),
    turns: move.turns,
  };
}
