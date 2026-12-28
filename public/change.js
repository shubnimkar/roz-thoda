// Changing a session while it runs. Plain rules: a change only makes it easier, shorter or quieter.
import { MOVES, placeOf, fitsEquipment } from './coach.js';

const TIRED_SECONDS = 180; // the same as before a session

// The moves that fit in the time, as many as possible, and the earlier ones when it is a tie
export function fitting(moves, seconds, total) {
  let best = [];
  let bestRank = Infinity;
  const ending = [];
  for (let i = 0; i < moves.length; i++) {
    const id = moves[i];
    const byCount = new Map();
    const candidates = [{ moves: [id], rank: i }, ...ending.flatMap((states) => states.map((state) => ({ moves: [...state.moves, id], rank: state.rank + i })))];
    for (const candidate of candidates) {
      candidate.seconds = total(candidate.moves);
      if (candidate.seconds > seconds) continue;
      const count = candidate.moves.length;
      if (count > best.length || (count === best.length && candidate.rank < bestRank)) {
        best = candidate.moves;
        bestRank = candidate.rank;
      }
      const states = byCount.get(count) ?? [];
      // Same last move: a timeline's future cost is identical. Keep only time/rank tradeoffs.
      if (states.some((state) => state.seconds <= candidate.seconds && state.rank <= candidate.rank)) continue;
      byCount.set(count, [...states.filter((state) => !(candidate.seconds <= state.seconds && candidate.rank <= state.rank)), candidate]);
    }
    ending.push([...byCount.values()].flat());
  }
  return best;
}

// rest: the move under way and those after it. asked: limits as in planner.js. total(moves, pace) gives seconds.
// Gives { moves, pace, quiet, opening }, or null when it changes nothing. opening is the line that says what changed.
export function lighten(rest, asked, { pace, total }) {
  const newPace = asked.tired ? 'gentle' : pace;
  const seconds = Math.min(asked.minutes ? asked.minutes * 60 : Infinity, asked.tired ? TIRED_SECONDS : Infinity);
  const possible = rest.filter((id) => !(asked.tired && MOVES[id].effort) && !(asked.seated && MOVES[id].at !== 'seat')
    && fitsEquipment(id, asked) && !(asked.clothes && MOVES[id].loose));
  const moves = seconds < Infinity ? fitting(possible, seconds, (some) => total(some, newPace)) : possible;
  const same = moves.length === rest.length && newPace === pace;
  if (same && !asked.quiet && !asked.minutes && !asked.seated && !asked.tired) return null;
  const opening = asked.quiet ? 'why_quiet' : asked.minutes ? 'in_time' : asked.seated ? 'all_seated' : !asked.tired ? 'skip_move' : same ? 'take_time' : 'lighter';
  return { moves, pace: newPace, quiet: !!asked.quiet, opening };
}

// near, on the first segment of a changed session: where they were when the change cut off their way somewhere
const waits = (segment, t) => t < segment.saidAt; // not told to go yet
// Where the person is, for the next line. Once told to go somewhere we cannot see how far they are, so they count as there
export const whereNow = (segment, t) => (!segment.to ? placeOf(segment, t) : !segment.near && waits(segment, t) ? segment.from : segment.to);
// Where to begin the way to this move. If they are going there already, the way is said again: they may not have stood up yet
export const startAt = (id, segment, t) => (segment.to && MOVES[id]?.at === segment.to ? segment.from : whereNow(segment, t));
// Where they most likely are, for what to hold on to when a leg hurts
export const nearTo = (segment, t) => (waits(segment, t) ? segment.near ?? segment.from : placeOf({ ...segment, from: segment.near ?? segment.from }, t));
// near for the session after a change at this moment
export const leftFrom = (segment, t) => (!segment.to || (!segment.near && waits(segment, t)) ? null : nearTo(segment, t));

// "Go back": the moves from before the last change, with current first once it has begun. at: where the person is now.
// A move from before current comes back where it adds the fewest changes of place, so nobody sits down only to stand up again
export function putBack(was, current, { at, begun }) {
  const from = was.indexOf(current);
  const changes = (moves) => moves.filter((id, i) => MOVES[id].at !== (i ? MOVES[moves[i - 1]].at : at)).length;
  return was.slice(0, from).reduceRight((moves, id) => {
    let best = null;
    for (let i = begun ? 1 : 0; i <= moves.length; i++) {
      const some = [...moves.slice(0, i), id, ...moves.slice(i)];
      if (!best || changes(some) < changes(best)) best = some;
    }
    return best;
  }, was.slice(from));
}

// What to say for "how many left?"
export const countLine = (after) => (after === 0 ? 'last_move' : after > 4 ? 'more_many' : `more_${after}`);
