// Who may exercise and which moves are left. Plain rules from SAFETY.md, never a model.
import { MOVES } from './coach.js';

// What each answer in the first health check leads to
export const HEALTH = {
  chest: 'blocked',
  condition: 'doctor',
  recent: 'doctor',
  limited: 'doctor',
  falls: 'doctor',
  unsteady: 'seated',
};

// The strictest answer decides. A person who needs a doctor's OK may also need to stay seated.
export function healthResult(ticked) {
  const results = ticked.map((id) => HEALTH[id]);
  return {
    blocked: results.includes('blocked'),
    doctor: results.includes('doctor'),
    seatedOnly: results.includes('seated') || ticked.includes('falls'),
  };
}

// What the "Something hurts" buttons cover. Broad on purpose: one tap, then the careful choice.
export const SORE = {
  leg: ['knee', 'hip', 'ankle', 'foot', 'calf'],
  arm: ['shoulder', 'wrist', 'elbow', 'hand'],
  back: ['back'],
  neck: ['neck'],
};

export function allowedMoves(ids, { seatedOnly = false, sore = [] } = {}) {
  const areas = sore.flatMap((place) => SORE[place]);
  return ids.filter((id) => (MOVES[id].at === 'seat' || !(seatedOnly || sore.includes('leg'))) && !MOVES[id].skip.some((area) => areas.includes(area)));
}

// After pain the current move is over, whatever the area
export const movesAfterPain = (ids, current, limits) => (current ? allowedMoves(ids.slice(ids.indexOf(current) + 1), limits) : []);
