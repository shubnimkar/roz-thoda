// What we remember from last time, only on this phone: { day, moves, sore: [{ place, part }] }.
const KEEP_DAYS = 14;
const PLACE_OF = { knee: 'leg', leg: 'leg', arm: 'arm', back: 'back', neck: 'neck' };

export const parse = (text) => { try { return JSON.parse(text); } catch { return null; } };

const two = (n) => String(n).padStart(2, '0');
export const dayOf = (date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
const daysFrom = (day, now) => Math.round((Date.parse(dayOf(now)) - Date.parse(day)) / 864e5); // both read as UTC, so clock changes do not matter

// { when: 'today' | 'yesterday' | 'earlier' | null, moves, sore }. Anything old, broken or from the future is nothing.
export function recall(saved, now) {
  const last = parse(saved);
  const days = daysFrom(typeof last?.day === 'string' ? last.day : '', now);
  if (!(days >= 0 && days <= KEEP_DAYS)) return { when: null, moves: [], sore: [] };
  const sore = Array.isArray(last.sore) ? last.sore.filter((s) => s && Object.hasOwn(PLACE_OF, s.part) && PLACE_OF[s.part] === s.place) : [];
  return { when: ['today', 'yesterday'][days] ?? 'earlier', moves: Array.isArray(last.moves) ? last.moves : [], sore };
}

// places: like ['leg']. knee: they really said knee.
export const record = (now, { moves, places, knee }) => JSON.stringify({
  day: dayOf(now), moves, sore: places.map((place) => ({ place, part: place === 'leg' && knee ? 'knee' : place })),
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
