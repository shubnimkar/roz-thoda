// Chooses today's moves. Plain rules, never a model: the same answers always give the same session.
import { MOVES, PACES, buildTimeline } from './coach.js';
import { SORE, allowedMoves } from './safety.js';

export const NO_LIMITS = {
  minutes: null, seated: false, noChair: false, noWall: false, clothes: false, tired: false, quiet: false, unwell: false,
  soreLeg: false, soreArm: false, soreBack: false, soreNeck: false,
};
const PLACES = { soreLeg: 'leg', soreArm: 'arm', soreBack: 'back', soreNeck: 'neck' };
const LINE = 3; // seconds: name and cue together take 4 to 8 in every language and voice

const IDS = Object.keys(MOVES);
// Places a move works, so a session is not all legs
const worked = (id) => Object.keys(SORE).filter((place) => SORE[place].some((area) => MOVES[id].skip.includes(area)));
// Every possible session in the usual order, with its length at each pace
const SESSIONS = Array.from({ length: 2 ** IDS.length }, (_, bits) => {
  const moves = IDS.filter((_, i) => bits & (1 << i));
  return {
    moves,
    variety: new Set(moves.flatMap(worked)).size,
    seconds: Object.fromEntries(Object.keys(PACES).map((pace) => [pace, buildTimeline(moves, () => LINE, { pace }).total])),
  };
});

function choose(limits, { seatedOnly = false, sore = [], last = [], pace: given = 'regular' }) {
  const pace = limits.tired ? 'gentle' : given;
  const budget = Math.min(limits.minutes ?? 4, limits.tired ? 3 : 10) * 60;
  const possible = limits.noChair || limits.unwell ? [] : allowedMoves(IDS, {
    seatedOnly: seatedOnly || limits.seated,
    sore: [...new Set([...sore, ...Object.keys(PLACES).filter((key) => limits[key]).map((key) => PLACES[key])])],
  }).filter((id) => !(limits.noWall && MOVES[id].at === 'wall') && !(limits.clothes && MOVES[id].loose));

  const easy = possible.filter((id) => !MOVES[id].effort);
  const calm = limits.tired && easy.length ? easy : possible;
  // With a minute or two, getting up and sitting down again would be most of it
  const seated = calm.filter((id) => MOVES[id].at === 'seat');
  const allowed = limits.minutes && limits.minutes <= 2 && seated.length ? seated : calm;

  let best = SESSIONS[0];
  let most = -1;
  for (const session of SESSIONS) {
    const { moves, variety, seconds } = session;
    if (!moves.length || !moves.every((id) => allowed.includes(id))) continue;
    const fits = seconds[pace] <= budget;
    if (!fits && moves.length > 1) continue;
    // Moves they did not do last time count most, then variety, then using the time.
    // Too long scores under 1: only for when nothing fits, the shortest first.
    const score = fits
      ? 1000 * (moves.reduce((sum, id) => sum + (last.includes(id) ? 1 : 3), 0) + variety) + seconds[pace]
      : 1 / seconds[pace];
    if (score > most) { most = score; best = session; }
  }
  return { moves: best.moves, pace, quiet: limits.quiet, seconds: best.seconds[pace], budget };
}

const same = (a, b) => a.pace === b.pace && a.quiet === b.quiet && a.moves.join() === b.moves.join();

export function makePlan(limits, options = {}) {
  const today = choose(limits, options);
  const { moves, pace, quiet, seconds, budget } = today;
  const plain = choose(NO_LIMITS, options);
  const stopped = ['unwell', 'noChair'].find((key) => limits[key]); // ill comes first: never send an ill person for a chair
  const reasons = stopped ? [stopped] : Object.keys(NO_LIMITS).filter((key) => limits[key]
    // Time is only a reason if the session does fit it, and would be another one without it
    && !(key === 'minutes' && (!moves.length || seconds > budget || same(choose({ ...limits, minutes: null }, options), today)))
    && !same(choose({ ...NO_LIMITS, [key]: limits[key] }, options), plain));
  return { moves: [...moves], pace, quiet, minutes: Math.max(1, Math.round(seconds / 60)), reasons };
}
