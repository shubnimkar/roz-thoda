// Chooses today's moves. Plain rules, never a model: the same answers always give the same session.
import { MOVES, buildTimeline, fitsEquipment } from './coach.js';
import { SORE, allowedMoves } from './safety.js';
import { voiceLength } from './voice-lengths.js?v=2';

export const NO_LIMITS = {
  minutes: null, seated: false, noChair: false, noWall: false, clothes: false, tired: false, quiet: false, unwell: false,
  soreLeg: false, soreArm: false, soreBack: false, soreNeck: false,
};
const PLACES = { soreLeg: 'leg', soreArm: 'arm', soreBack: 'back', soreNeck: 'neck' };

const IDS = Object.keys(MOVES);
// Places a move works, so a session is not all legs
const worked = (id) => Object.keys(SORE).filter((place) => SORE[place].some((area) => MOVES[id].skip.includes(area)));
// Keep only the best novelty score at each conservative tenth, posture and area mask.
// This grows with the ten-minute budget, rather than doubling for every added move.
const TICKS = 10;
const MAX_TIME = 600 * TICKS;
const PLACES_AT = ['seat', 'chair', 'wall', 'stand'];
const AREA_STATES = 2 ** Object.keys(SORE).length;
const STATE_STRIDE = PLACES_AT.length * AREA_STATES;
const areaBits = (id) => worked(id).reduce((bits, place) => bits | (1 << Object.keys(SORE).indexOf(place)), 0);
const variety = (bits) => bits.toString(2).replaceAll('0', '').length;
const seconds = (moves, pace, at = 'seat') => buildTimeline(moves, voiceLength, { pace, at }).total;
const frontiers = new Map();
const ticks = (seconds) => Math.ceil(seconds * TICKS - 1e-8);

function frontier(allowed, pace, last, initialAt) {
  const recent = IDS.filter((id) => last.includes(id));
  const key = [initialAt, pace, allowed.join(','), recent.join(',')].join('|');
  if (frontiers.has(key)) return frontiers.get(key);
  // Name, cue, reps and settling; opening and finishing are paid once.
  const overhead = ticks(voiceLength('begin') + voiceLength('done') + 0.8);
  const initial = PLACES_AT.indexOf(initialAt);
  const states = new Map([[overhead * STATE_STRIDE + initial * AREA_STATES, { time: overhead, at: initial, areas: 0, novelty: 0, bits: 0 }]]);
  for (const id of allowed) {
    const index = IDS.indexOf(id);
    const areasWorked = areaBits(id);
    const value = recent.includes(id) ? 1 : 3;
    const at = PLACES_AT.indexOf(MOVES[id].at);
    const [move] = buildTimeline([id], voiceLength, { pace, at: MOVES[id].at, opening: null }).segments;
    const duration = ticks(move.end);
    const transitions = PLACES_AT.map((from) => {
      if (from === MOVES[id].at) return 0;
      const [change] = buildTimeline([id], voiceLength, { pace, at: from, opening: null }).segments;
      return ticks(change.end);
    });
    const additions = [];
    for (const state of states.values()) {
      const transition = transitions[state.at];
      const time = state.time + duration + transition;
      if (time > MAX_TIME) continue;
      const areas = state.areas | areasWorked;
      const novelty = state.novelty + value;
      const bits = state.bits | (1 << index);
      const stateKey = time * STATE_STRIDE + at * AREA_STATES + areas;
      const existing = states.get(stateKey);
      if (!existing || novelty > existing.novelty || (novelty === existing.novelty && bits < existing.bits)) {
        additions.push([stateKey, { time, at, areas, novelty, bits }]);
      }
    }
    for (const [stateKey, state] of additions) {
      const existing = states.get(stateKey);
      if (!existing || state.novelty > existing.novelty || (state.novelty === existing.novelty && state.bits < existing.bits)) states.set(stateKey, state);
    }
  }
  const bestAtTime = new Map();
  for (const state of states.values()) {
    if (!state.bits) continue;
    const score = state.novelty + variety(state.areas);
    const before = bestAtTime.get(state.time);
    if (!before || score > before.score || (score === before.score && state.bits < before.bits)) bestAtTime.set(state.time, { ...state, score });
  }
  const result = [];
  let best = null;
  for (let time = 0; time <= MAX_TIME; time++) {
    const candidate = bestAtTime.get(time);
    // Equal scores prefer the longer session; times are visited in ascending order.
    if (candidate && (!best || candidate.score >= best.score)) best = candidate;
    result[time] = best;
  }
  // A browser may stay open for months; retain a bounded set of recent requests.
  if (frontiers.size >= 128) frontiers.delete(frontiers.keys().next().value);
  frontiers.set(key, result);
  return result;
}

function choose(limits, { seatedOnly = false, sore = [], last = [], pace: given = 'regular' }) {
  const pace = limits.tired ? 'gentle' : given;
  const budget = Math.min(limits.minutes ?? 4, limits.tired ? 3 : 10) * 60;
  const at = limits.noChair ? 'stand' : 'seat';
  const possible = limits.unwell ? [] : allowedMoves(IDS, {
    seatedOnly: seatedOnly || limits.seated,
    sore: [...new Set([...sore, ...Object.keys(PLACES).filter((key) => limits[key]).map((key) => PLACES[key])])],
  }).filter((id) => fitsEquipment(id, limits) && !(MOVES[id].only === 'noChair' && !limits.noChair) && !(limits.clothes && MOVES[id].loose));

  const easy = possible.filter((id) => !MOVES[id].effort);
  const calm = limits.tired && easy.length ? easy : possible;
  // With a minute or two, getting up and sitting down again would be most of it
  const seated = calm.filter((id) => MOVES[id].at === 'seat');
  const allowed = limits.minutes && limits.minutes <= 2 && seated.length ? seated : calm;

  const best = frontier(allowed, pace, last, at)[Math.max(0, Math.min(MAX_TIME, Math.floor(budget * TICKS)))];
  let moves = best ? IDS.filter((_, i) => best.bits & (1 << i)) : [];
  // If even the shortest move exceeds the request, offer just that move honestly.
  if (!moves.length && allowed.length) moves = [allowed.reduce((shortest, id) => seconds([id], pace, at) < seconds([shortest], pace, at) ? id : shortest)];
  return { moves, pace, at, quiet: limits.quiet, seconds: seconds(moves, pace, at), budget };
}

const same = (a, b) => a.at === b.at && a.pace === b.pace && a.quiet === b.quiet && a.moves.join() === b.moves.join();

export function makePlan(limits, options = {}) {
  const today = choose(limits, options);
  const { moves, pace, at, quiet, seconds, budget } = today;
  const plain = choose(NO_LIMITS, options);
  const stopped = limits.unwell ? 'unwell' : null;
  const reasons = stopped ? [stopped] : Object.keys(NO_LIMITS).filter((key) => limits[key]
    // Time is only a reason if the session does fit it, and would be another one without it
    && !(key === 'minutes' && (!moves.length || seconds > budget || same(choose({ ...limits, minutes: null }, options), today)))
    && !same(choose({ ...NO_LIMITS, [key]: limits[key] }, options), plain));
  return { moves: [...moves], pace, at, quiet, minutes: Math.max(1, Math.round(seconds / 60)), reasons };
}
