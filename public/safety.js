// Who may exercise and which moves are left. Plain rules from SAFETY.md, never a model.
import { MOVES } from './coach.js';
import { dayOf, parse } from './memory.js';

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

// The health answers as saved: { ticked, on, status, seated }. status: 'ok' passed, 'wait' see a doctor first, 'again' ask once more.
// Gives { status, ticked, seatedOnly }. Anything old, undated, broken or from the future is asked again, with the old ticks filled in.
const HEALTH_DAYS = 183; // ours
export function healthNow(saved, now) {
  const was = parse(saved);
  const ticked = Array.isArray(was?.ticked) ? was.ticked.filter((id) => Object.hasOwn(HEALTH, id)) : was?.seatedOnly === true ? ['unsteady'] : [];
  const { blocked, seatedOnly } = healthResult(ticked);
  const days = (Date.parse(dayOf(now)) - Date.parse(was?.on)) / 864e5;
  const status = was?.status === 'wait' ? (blocked ? 'blocked' : 'doctor') : was?.status === 'ok' && days >= 0 && days <= HEALTH_DAYS ? 'ok' : 'again';
  return { status, ticked, seatedOnly: seatedOnly || was?.seated === true };
}
export const healthRecord = (now, status, ticked, seated = false) => JSON.stringify({ ticked, on: dayOf(now), status, seated });

// Rest lasts until tomorrow morning and at least 12 hours (ours). serious: after Help or dizziness, so it cannot be taken back later
const HOUR = 36e5;
export const restRecord = (now, serious) => JSON.stringify({ serious, until: Math.max(now.getTime() + 12 * HOUR, new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 5).getTime()) });
// { serious } while resting, or null. More than two days ahead means the phone's clock was wrong
export function restingNow(saved, now) {
  const rest = parse(saved);
  const left = rest?.until - now.getTime();
  return left > 0 && left < 48 * HOUR ? { serious: !!rest.serious } : null;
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
