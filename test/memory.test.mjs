import test from 'node:test';
import assert from 'node:assert/strict';
import { better, dayOf, noteVisit, parse, recall, record, returnPattern, store } from '../public/memory.js';

const at = (...parts) => new Date(...parts); // local time, months from 0
const knee = (when) => record(when, { moves: ['neck_turn'], places: ['leg', 'neck'], knee: true });

test('the day is the local day, also just before and after midnight', () => {
  assert.equal(dayOf(at(2026, 0, 5, 0, 0)), '2026-01-05');
  assert.equal(dayOf(at(2026, 11, 31, 23, 59)), '2026-12-31');
});

test('return history counts visits, ignores same-day reopening, and needs multiple gaps', () => {
  const start = at(2026, 0, 1).getTime();
  let saved = noteVisit(undefined, new Date(start));
  saved = noteVisit(saved, new Date(start + 1000));
  assert.equal(returnPattern(saved, new Date(start + 864e5)), null);
  saved = noteVisit(saved, new Date(start + 864e5));
  saved = noteVisit(saved, new Date(start + 3 * 864e5));
  assert.equal(returnPattern(saved, new Date(start + 3 * 864e5)), 1.5);
});

test('two minutes later can be yesterday', () => {
  assert.equal(recall(knee(at(2026, 11, 25, 23, 58)), at(2026, 11, 25, 23, 59)).when, 'today');
  assert.equal(recall(knee(at(2026, 11, 25, 23, 59)), at(2026, 11, 26, 0, 1)).when, 'yesterday');
  assert.equal(recall(knee(at(2026, 11, 25, 0, 1)), at(2026, 11, 26, 23, 59)).when, 'yesterday');
});

test('month and year ends, and clock changes', () => {
  assert.equal(recall(knee(at(2027, 1, 28)), at(2027, 2, 1)).when, 'yesterday');
  assert.equal(recall(knee(at(2028, 1, 28)), at(2028, 2, 1)).when, 'earlier'); // leap year
  assert.equal(recall(knee(at(2026, 11, 31)), at(2027, 0, 1)).when, 'yesterday');
  assert.equal(recall(knee(at(2026, 2, 28)), at(2026, 2, 29)).when, 'yesterday');
  assert.equal(recall(knee(at(2026, 9, 31)), at(2026, 10, 1)).when, 'yesterday');
});

test('moves are kept for 14 days, a sore place until it is better', () => {
  const nothing = { when: null, moves: [], moved: null, sore: [] };
  const saved = knee(at(2026, 11, 20));
  assert.deepEqual(recall(saved, at(2027, 0, 3)).moves, ['neck_turn']);
  assert.deepEqual(recall(saved, at(2027, 0, 4)), { ...nothing, when: 'earlier', sore: [{ place: 'leg', part: 'knee' }, { place: 'neck', part: 'neck' }] });
  assert.equal(recall(saved, at(2027, 11, 20)).sore.length, 2);
  assert.deepEqual(recall(better(better(saved, 'leg'), 'neck'), at(2027, 0, 4)), nothing);
});

test('knee only when they said knee', () => {
  const now = at(2026, 5, 1);
  assert.deepEqual(recall(knee(now), now).sore, [{ place: 'leg', part: 'knee' }, { place: 'neck', part: 'neck' }]);
  assert.deepEqual(recall(record(now, { moves: [], places: ['leg'], knee: false }), now).sore, [{ place: 'leg', part: 'leg' }]);
});

test('better removes only that place', () => {
  const now = at(2026, 5, 1);
  assert.deepEqual(recall(better(knee(now), 'leg'), now), { when: 'today', moves: ['neck_turn'], moved: 'today', movedOn: '2026-06-01', sore: [{ place: 'neck', part: 'neck' }] });
});

test('broken memory is no memory', () => {
  const now = at(2026, 5, 2);
  for (const saved of [undefined, null, '', '{', 'null', '5', '[]', '"x"', '{}', '{"day":5}', '{"day":"soon","sore":[]}', '{"day":"2026-06-03","sore":[]}']) {
    assert.deepEqual(recall(saved, now), { when: null, moves: [], moved: null, sore: [] }, String(saved));
  }
  const sore = [null, 5, { place: 'leg' }, { place: 'arm', part: 'knee' }, { place: 'x', part: 'constructor' }, { place: 'arm', part: 'arm' }];
  assert.deepEqual(recall(JSON.stringify({ day: '2026-06-01', moves: 'x', sore }), now), { when: 'yesterday', moves: [], moved: null, movedOn: '2026-06-01', sore: [{ place: 'arm', part: 'arm' }] });
  assert.equal(parse('{'), null);
});

test('moves keep their own day when only something sore was noted later', () => {
  const saved = record(at(2026, 5, 3), { moves: ['neck_turn'], movedOn: '2026-06-01', places: ['arm'] });
  assert.equal(recall(saved, at(2026, 5, 3)).when, 'today');
  assert.equal(recall(saved, at(2026, 5, 3)).moved, 'earlier');
  assert.equal(recall('{"day":"2026-06-01","moves":["neck_turn"],"sore":[]}', at(2026, 5, 2)).moved, 'yesterday'); // saved before movedOn existed
});

test('after "forget everything", what rests today is gone tomorrow', () => {
  const saved = record(at(2026, 5, 3), { moves: [], places: ['leg', 'arm'], knee: true, once: ['leg', 'arm'] });
  assert.equal(recall(saved, at(2026, 5, 3, 23)).sore.length, 2);
  assert.equal(recall(saved, at(2026, 5, 4)).sore.length, 0);
});

test('blocked storage still remembers until the app is closed', () => {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('blocked'); } });
  store.last = 'x';
  assert.equal(store.last, 'x');
  delete store.last;
  assert.equal(store.last, undefined);
  if (had) Object.defineProperty(globalThis, 'localStorage', had); else delete globalThis.localStorage;
});

test('only the sore places from before "forget everything" are gone tomorrow', () => {
  const saved = record(at(2026, 5, 3), { moves: ['neck_turn'], places: ['leg', 'arm'], knee: true, once: ['leg'] });
  assert.deepEqual(recall(saved, at(2026, 5, 4)).sore, [{ place: 'arm', part: 'arm' }]);
  assert.deepEqual(recall('{"day":"2026-06-03","moves":[],"once":true,"sore":[{"place":"leg","part":"leg"}]}', at(2026, 5, 4)).sore, []); // saved by an earlier version
});

test("a sore place is still asked about when the phone's date went back", () => {
  assert.deepEqual(recall(knee(at(2026, 5, 3)), at(2026, 5, 2)), { when: 'earlier', moves: [], moved: null, sore: [{ place: 'leg', part: 'knee' }, { place: 'neck', part: 'neck' }] });
});

test('full storage gives up the pace before a rest day', () => {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const kept = new Map([['pace', 'regular-regular-regular'], ['health', 'ok']]);
  const size = () => [...kept].reduce((n, [k, v]) => n + k.length + v.length, 0);
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (k) => kept.get(k) ?? null,
    removeItem: (k) => kept.delete(k),
    setItem: (k, v) => { if (size() + k.length + v.length > 40) throw new Error('full'); kept.set(k, v); },
  } });
  store.rest = 'until tomorrow';
  assert.deepEqual([...kept], [['health', 'ok'], ['rest', 'until tomorrow']]);
  assert.equal(store.pace, 'regular-regular-regular'); // until the app is closed
  store.way = 'x'.repeat(50); // not important: nothing else goes for it
  assert.equal(kept.size, 2);
  delete store.way; delete store.pace; delete store.rest;
  if (had) Object.defineProperty(globalThis, 'localStorage', had); else delete globalThis.localStorage;
});
