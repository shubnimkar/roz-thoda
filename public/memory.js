// What we remember from last time, only on this phone: { day, moves, movedOn, sore: [{ place, part }] }.
// movedOn: the day of those moves, which can be before day. once: forget all of it tomorrow.
const KEEP_DAYS = 14; // the moves. A sore place is kept until they say it is better
const PLACE_OF = { knee: 'leg', leg: 'leg', arm: 'arm', back: 'back', neck: 'neck' };

export const parse = (text) => { try { return JSON.parse(text); } catch { return null; } };

const two = (n) => String(n).padStart(2, '0');
export const dayOf = (date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
const daysFrom = (day, now) => Math.round((Date.parse(dayOf(now)) - Date.parse(day)) / 864e5); // both read as UTC, so clock changes do not matter

const dayName = (days) => ['today', 'yesterday'][days] ?? 'earlier';

// { when: 'today' | 'yesterday' | 'earlier' | null, moves, moved, sore }, moved says when like when does. Anything broken or from the future is nothing.
export function recall(saved, now) {
  const last = parse(saved);
  const days = daysFrom(typeof last?.day === 'string' ? last.day : '', now);
  const nothing = { when: null, moves: [], moved: null, sore: [] };
  if (!(days >= 0) || (last.once && days > 0)) return nothing;
  const sore = Array.isArray(last.sore) ? last.sore.filter((s) => s && Object.hasOwn(PLACE_OF, s.part) && PLACE_OF[s.part] === s.place) : [];
  if (days > KEEP_DAYS) return sore.length ? { ...nothing, when: 'earlier', sore } : nothing;
  const moves = Array.isArray(last.moves) ? last.moves : [];
  return { when: dayName(days), moves, moved: moves.length ? dayName(daysFrom(typeof last.movedOn === 'string' ? last.movedOn : last.day, now)) : null, movedOn: last.movedOn ?? last.day, sore };
}

// places: like ['leg']. knee: they really said knee.
export const record = (now, { moves, movedOn = dayOf(now), places, knee, once }) => JSON.stringify({
  day: dayOf(now), moves, movedOn, once, sore: places.map((place) => ({ place, part: place === 'leg' && knee ? 'knee' : place })),
});

// It feels better: forget that place and keep the rest
export function better(saved, place) {
  const last = parse(saved);
  return JSON.stringify({ ...last, sore: last.sore.filter((s) => s?.place !== place) });
}

// The phone's storage, or a plain object where it is blocked or full, so that the app still works
export const store = new Proxy({}, {
  get: (kept, key) => { if (key in kept) return kept[key]; try { return localStorage.getItem(key) ?? undefined; } catch { return undefined; } },
  set: (kept, key, value) => { try { localStorage.setItem(key, value); delete kept[key]; } catch { kept[key] = String(value); } return true; },
  deleteProperty: (kept, key) => { delete kept[key]; try { localStorage.removeItem(key); } catch { /* blocked */ } return true; },
});
