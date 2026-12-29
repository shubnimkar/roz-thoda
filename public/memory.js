// What we remember from last time, only on this phone: { day, moves, movedOn, sore: [{ place, part }] }.
// movedOn: the day of those moves, which can be before day. once, on a sore place: forget it tomorrow.
const KEEP_DAYS = 14; // the moves. A sore place is kept until they say it is better
const PLACE_OF = { knee: 'leg', leg: 'leg', arm: 'arm', back: 'back', neck: 'neck' };

export const parse = (text) => { try { return JSON.parse(text); } catch { return null; } };

const two = (n) => String(n).padStart(2, '0');
export const dayOf = (date) => `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
export function returnPattern(saved, now = new Date()) {
  const history = parse(saved);
  const visits = Array.isArray(history?.visits) ? history.visits.filter((n) => Number.isFinite(n) && n <= now.getTime()).slice(-20) : [];
  if (visits.length < 3) return null;
  const gaps = visits.slice(1).map((n, i) => (n - visits[i]) / 864e5).filter((n) => n > 0);
  if (gaps.length < 2) return null;
  return gaps.reduce((a, b) => a + b, 0) / gaps.length;
}
export function noteVisit(saved, now = new Date()) {
  const value = parse(saved) ?? {};
  const visits = Array.isArray(value.visits) ? value.visits.filter(Number.isFinite) : [];
  if (visits.at(-1) && now.getTime() - visits.at(-1) < 6 * 3600e3) return JSON.stringify(value);
  return JSON.stringify({ ...value, visits: [...visits, now.getTime()].slice(-20) });
}
export function noteSession(saved, now, moves) {
  const history = parse(saved);
  const sessions = Array.isArray(history) ? history.filter((s) => Number.isFinite(s?.at) && Array.isArray(s?.moves)) : [];
  return JSON.stringify([...sessions, { at: now.getTime(), moves: [...new Set(moves)].slice(0, 25) }].slice(-14));
}
const daysFrom = (day, now) => Math.round((Date.parse(dayOf(now)) - Date.parse(day)) / 864e5); // both read as UTC, so clock changes do not matter

const dayName = (days) => ['today', 'yesterday'][days] ?? 'earlier';

// { when: 'today' | 'yesterday' | 'earlier' | null, moves, moved, sore }, moved says when like when does. Anything broken is nothing. A day in the future means the phone's date went back: then only the sore places count.
export function recall(saved, now) {
  const last = parse(saved);
  const days = daysFrom(typeof last?.day === 'string' ? last.day : '', now);
  const nothing = { when: null, moves: [], moved: null, sore: [] };
  if (Number.isNaN(days) || (last.once === true && days !== 0)) return nothing;
  const sore = Array.isArray(last.sore) ? last.sore.filter((s) => s && !(s.once && days !== 0) && Object.hasOwn(PLACE_OF, s.part) && PLACE_OF[s.part] === s.place) : [];
  if (days > KEEP_DAYS || days < 0) return sore.length ? { ...nothing, when: 'earlier', sore } : nothing;
  const moves = Array.isArray(last.moves) ? last.moves : [];
  return { when: dayName(days), moves, moved: moves.length ? dayName(daysFrom(typeof last.movedOn === 'string' ? last.movedOn : last.day, now)) : null, movedOn: last.movedOn ?? last.day, sore };
}

// places: like ['leg']. knee: they really said knee. once: the places to forget tomorrow.
export const record = (now, { moves, movedOn = dayOf(now), places, knee, once = [] }) => JSON.stringify({
  day: dayOf(now), moves, movedOn, sore: places.map((place) => ({ place, part: place === 'leg' && knee ? 'knee' : place, ...(once.includes(place) && { once: true }) })),
});

// It feels better: forget that place and keep the rest
export function better(saved, place) {
  const last = parse(saved);
  return JSON.stringify({ ...last, sore: last.sore.filter((s) => s?.place !== place) });
}

const LEAST = ['room', 'way', 'pace', 'coach', 'lang', 'eased']; // given up in this order when the storage is full, so that a rest day or a sore place fits. room: blank, kept only for that
// The phone's storage, or a plain object where it is blocked or full, so that the app still works
export const store = new Proxy({}, {
  get: (kept, key) => { if (key in kept) return kept[key]; try { return localStorage.getItem(key) ?? undefined; } catch { return undefined; } },
  set: (kept, key, value) => {
    try { localStorage.setItem(key, value); delete kept[key]; } catch {
      if (!LEAST.includes(key)) for (const less of LEAST) {
        try {
          const had = localStorage.getItem(less);
          if (had === null) continue;
          localStorage.removeItem(less);
          kept[less] = had; // until the app is closed
          localStorage.setItem(key, value);
          delete kept[key];
          return true;
        } catch { /* still full */ }
      }
      kept[key] = String(value);
    }
    return true;
  },
  deleteProperty: (kept, key) => { delete kept[key]; try { localStorage.removeItem(key); } catch { /* blocked */ } return true; },
});
