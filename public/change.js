// Changing a session while it runs. Plain rules: a change only makes it easier, shorter or quieter.
import { MOVES } from './coach.js';

const TIRED_SECONDS = 180; // the same as before a session

// The moves that fit in the time, as many as possible, and the earlier ones when it is a tie
export function fitting(moves, seconds, total) {
  let best = [];
  for (let bits = 2 ** moves.length - 1; bits > 0; bits--) {
    const some = moves.filter((_, i) => bits & (1 << i));
    const rank = (list) => list.reduce((sum, id) => sum + moves.indexOf(id), 0);
    if ((some.length > best.length || (some.length === best.length && rank(some) < rank(best))) && total(some) <= seconds) best = some;
  }
  return best;
}

// rest: the move under way and those after it. asked: limits as in planner.js. total(moves, pace) gives seconds.
// Gives { moves, pace, quiet, opening }, or null when it changes nothing. opening is the line that says what changed.
export function lighten(rest, asked, { pace, total }) {
  const newPace = asked.tired ? 'gentle' : pace;
  const seconds = Math.min(asked.minutes ? asked.minutes * 60 : Infinity, asked.tired ? TIRED_SECONDS : Infinity);
  const possible = rest.filter((id) => !(asked.tired && MOVES[id].effort) && !(asked.seated && MOVES[id].at !== 'seat')
    && !(asked.noWall && MOVES[id].at === 'wall') && !(asked.clothes && MOVES[id].loose));
  const moves = seconds < Infinity ? fitting(possible, seconds, (some) => total(some, newPace)) : possible;
  const same = moves.length === rest.length && newPace === pace;
  if (same && !asked.quiet && !asked.minutes && !asked.seated && !asked.tired) return null;
  const opening = asked.quiet ? 'why_quiet' : asked.minutes ? 'in_time' : asked.seated ? 'all_seated' : !asked.tired ? 'skip_move' : same ? 'take_time' : 'lighter';
  return { moves, pace: newPace, quiet: !!asked.quiet, opening };
}

// What to say for "how many left?"
export const countLine = (after) => (after === 0 ? 'last_move' : after > 4 ? 'more_many' : `more_${after}`);
