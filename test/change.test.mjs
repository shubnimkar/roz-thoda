import { LANGUAGE_CODES } from '../public/languages.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { countLine, fitting, lighten, leftFrom, nearTo, putBack, startAt } from '../public/change.js';
import { MOVES, buildTimeline } from '../public/coach.js';
import { isEcho, understand, wants } from '../public/words.js';

const read = (file) => JSON.parse(readFileSync(new URL(`../public/${file}`, import.meta.url)));
const total = (moves, pace) => buildTimeline(moves, () => 3, { pace }).total;
const REST = ['mini_squats', 'wall_press_ups', 'side_bend', 'neck_turn'];
const change = (asked, rest = REST, pace = 'regular') => lighten(rest, asked, { pace, total });

test('tired: slower, and the hard moves go', () => {
  const { moves, pace, opening } = change({ tired: true });
  assert.ok(moves.length && moves.every((id) => !MOVES[id].effort), moves.join());
  assert.deepEqual([pace, opening], ['gentle', 'lighter']);
  assert.equal(change({ tired: true }, ['neck_turn'], 'gentle').opening, 'take_time'); // already as light as it gets
  assert.deepEqual(change({ tired: true }, ['mini_squats']).moves, []); // nothing easy left: we finish
});

test('minutes: it ends in time, with as many moves as fit', () => {
  for (const minutes of [1, 2, 3, 5]) {
    const { moves, pace, opening } = change({ minutes });
    if (moves.length) assert.ok(total(moves, pace) <= minutes * 60, `${minutes}: ${moves}`);
    assert.equal(opening, 'in_time');
  }
  assert.deepEqual(change({ minutes: 10 }).moves, REST);
  assert.deepEqual(fitting(['a', 'b', 'c'], 2, (some) => some.length), ['a', 'b']); // the earlier ones
  assert.deepEqual(fitting(['a'], 0, () => 1), []);
});

test('seated, no wall and quiet', () => {
  assert.deepEqual(change({ seated: true }).moves, ['neck_turn']);
  assert.ok(!change({ noWall: true }).moves.includes('wall_press_ups'));
  assert.equal(change({ noWall: true }, ['neck_turn']), null); // changes nothing, so nothing is said
  assert.deepEqual([change({ quiet: true }).quiet, change({ quiet: true }).moves], [true, REST]);
  assert.deepEqual(change({ noChair: true }).moves, ['wall_press_ups']); // only the wall move requires no chair
});

test('a change never adds a move', () => {
  for (const asked of [{ tired: true }, { minutes: 2 }, { seated: true }, { quiet: true }, { clothes: true, tired: true, minutes: 4 }]) assert.ok(change(asked).moves.every((id) => REST.includes(id)));
});

test('how many left has a line for every number', () => {
  const lines = read('lines.json');
  for (let n = 0; n < 24; n++) assert.ok(lines[countLine(n)], n);
});

test('what people ask for in the middle of a session', () => {
  const all = { tired: ['थक गया', 'आई एम टायर्ड', 'थकलो', "I'm tired", 'दिस इज टू हार्ड', 'बहुत मुश्किल है ये', 'खूप कठीण आहे'], quiet: ['बच्चा सो गया', 'द बेबी इज़ स्लीपिंग', 'बाळ झोपलं'], skip: ['नेक्स्ट', 'next', 'अगला', 'पुढचा', 'इसे छोड़ दो'], count: ['how many left', 'हाउ मेनी लेफ्ट', 'और कितना', 'किती राहिले'], seated: ['आई नीड टू सिट', 'can we do it sitting', 'सीटेड प्लीज़', "I can't stand", 'कांट स्टैंड', 'मुझे बैठना है', 'खड़ा नहीं रह सकता', 'मला बसायचं आहे', 'उभं राहता येत नाही'], undo: ['go back', 'गो बैक', 'पहले जैसा कर दो', 'आधीसारखं करा'] };
  for (const [want, phrases] of Object.entries(all)) for (const p of phrases) { assert.equal(wants(p), want, p); assert.ok([null, 'seated'].includes(understand(p).kind), p); }
  for (const p of ['', 'मैं थका नहीं हूँ', "I'm not tired", 'खाना बन गया', 'he told me that the next meeting is on friday morning']) assert.equal(wants(p), null, p);
});

test('the coach never answers its own voice, whole or cut off', () => {
  const lines = read('lines.json');
  const known = read('echo.json');
  for (const [key, line] of Object.entries(lines)) {
    if (line.micOff) continue;
    for (const lang of LANGUAGE_CODES) {
      const words = line[lang].split(' ');
      for (let a = 0; a < words.length; a++) for (let b = a + 1; b <= words.length; b++) if (!['why_tired', 'finish_early'].includes(key)) assert.equal(wants(words.slice(a, b).join(' ')), null, `${key} ${lang}`);
    }
  }
  const sets = Object.fromEntries(Object.entries(known).map(([lang, words]) => [lang, new Set(words)]));
  for (const lang of LANGUAGE_CODES) assert.ok(isEcho(lines.check_yourself[lang], new Set([...known[lang], ...known[`${lang}_answers`]])), lang);
  for (const p of ['होल्ड द चेयर', 'शोल्डर्स डाउन']) assert.ok(isEcho(p, sets.en), p); // real Saaras output
  // and what people say still gets through
  for (const [lang, phrases] of Object.entries({ en: ['टू मिनट्स लेफ्ट', 'फाइव मिनट्स', 'बॉस इज कॉलिंग'], hi: ['पाँच मिनट हैं', 'दीवार नहीं है'], mr: ['पाच मिनिटं आहेत', 'भिंत नाही'] })) for (const p of phrases) assert.ok(!isEcho(p, sets[lang]), p);
});

test('go back: a skipped move returns where it costs no extra sitting down and standing up', () => {
  const was = ['ankle_stretch', 'mini_squats', 'calf_raises', 'wall_press_ups', 'neck_turn'];
  // Standing at the chair already: the seated one waits for the next seated one
  assert.deepEqual(putBack(was, 'mini_squats', { at: 'chair', begun: false }), ['mini_squats', 'calf_raises', 'wall_press_ups', 'ankle_stretch', 'neck_turn']);
  assert.deepEqual(putBack(was, 'mini_squats', { at: 'chair', begun: true }), ['mini_squats', 'calf_raises', 'wall_press_ups', 'ankle_stretch', 'neck_turn']);
  assert.deepEqual(putBack(was.slice(0, 3), 'mini_squats', { at: 'chair', begun: true }), ['mini_squats', 'calf_raises', 'ankle_stretch']); // or for the end
  assert.deepEqual(putBack(was, 'mini_squats', { at: 'seat', begun: false }), was); // still seated: as if nothing was skipped
  assert.deepEqual(putBack(['seated_march', 'ankle_stretch', 'mini_squats'], 'ankle_stretch', { at: 'seat', begun: true }), ['ankle_stretch', 'seated_march', 'mini_squats']); // the count goes on
  assert.deepEqual(putBack(was, 'ankle_stretch', { at: 'seat', begun: true }), was); // taken out further on: the usual order
});

test('go back never moves people about more than putting everything after the current move', () => {
  const ids = Object.keys(MOVES);
  const changes = (moves, at) => moves.reduce((n, id, i) => n + (MOVES[id].at !== (i ? MOVES[moves[i - 1]].at : at)), 0);
  const sessions = Array.from({ length: 255 }, (_, bits) => ids.slice(0, 8).filter((_, i) => (bits + 1) & (1 << i)));
  sessions.push(ids, ...ids.map((_, i) => ids.slice(i)), ...ids.map((_, i) => ids.filter((__, j) => j % 3 === i % 3 || j === i)));
  for (const was of sessions) {
    for (const current of was) for (const at of ['seat', 'chair', 'wall', 'stand']) for (const begun of MOVES[current].at === at ? [true, false] : [false]) {
      const moves = putBack(was, current, { at, begun });
      assert.deepEqual([...moves].sort(), [...was].sort());
      if (begun) assert.equal(moves[0], current);
      assert.ok(changes(moves, at) <= changes([current, ...was.filter((id) => id !== current)], at), `${was} at ${current}, ${at}: ${moves}`);
    }
  }
});

test('shortening 24 moves stays responsive and fits both paces', () => {
  const ids = Object.keys(MOVES);
  const start = performance.now();
  for (const pace of ['regular', 'gentle']) for (const seconds of [60, 120, 180, 600]) {
    const moves = fitting(ids, seconds, (some) => total(some, pace));
    assert.ok(moves.length && total(moves, pace) <= seconds);
    assert.deepEqual(moves, ids.filter((id) => moves.includes(id)));
  }
  assert.ok(performance.now() - start < 2000);
});

test('bounded shortening agrees with exhaustive selection for small sessions and resumed moves', () => {
  const ids = ['seated_march', 'mini_squats', 'wall_press_ups', 'neck_turn', 'elbow_bend', 'standing_knee_bend'];
  for (const pace of ['regular', 'gentle']) for (const at of ['seat', 'chair', 'wall', 'stand']) for (const seconds of [45, 90, 150, 300]) {
    const duration = (some) => buildTimeline(some, () => 3, { pace, at, opening: 'in_time', ...(some[0] === ids[0] && { done: 2 }) }).total;
    const rank = (some) => some.reduce((sum, id) => sum + ids.indexOf(id), 0);
    const candidates = Array.from({ length: 2 ** ids.length - 1 }, (_, n) => ids.filter((_, i) => (n + 1) & (1 << i))).filter((some) => duration(some) <= seconds);
    candidates.sort((a, b) => b.length - a.length || rank(a) - rank(b));
    const got = fitting(ids, seconds, duration);
    assert.equal(got.length, candidates[0]?.length ?? 0);
    if (got.length) assert.equal(rank(got), rank(candidates[0]));
  }
});

test('on the way somewhere, the next move always says how to get there', () => {
  const line = (id, at) => buildTimeline([id], () => 3, { at, opening: null }).events[0].key;
  const by = { seat: 'neck_turn', chair: 'mini_squats', wall: 'wall_press_ups', stand: 'elbow_bend' };
  for (const from of Object.keys(by)) for (const to of Object.keys(by)) if (from !== to) {
    const change = buildTimeline([by[to]], () => 3, { at: from }).segments[0];
    for (const t of [change.saidAt + 0.1, (change.saidAt + change.end) / 2, change.end - 0.1]) for (const near of [null, 'seat', 'chair', 'wall']) for (const id of Object.values(by)) assert.notEqual(line(id, startAt(id, { ...change, near }, t)), id, `${from} to ${to}, then ${id}`);
    // Not told to go yet, so still there
    assert.equal(startAt(by[from], change, change.saidAt - 0.1), from);
    assert.notEqual(line(by[from], startAt(by[from], { ...change, near: 'chair' }, change.saidAt - 0.1)), by[from]); // unless they were already on the way
    assert.equal(nearTo(change, change.saidAt - 0.1), from);
    assert.equal(leftFrom(change, change.saidAt - 0.1), null);
    assert.equal(leftFrom({ ...change, near: 'wall' }, change.saidAt - 0.1), 'wall');
    assert.equal(leftFrom(change, change.saidAt + 0.1), from === 'seat' ? 'chair' : from);
    assert.equal(nearTo({ ...change, near: 'chair' }, change.saidAt - 0.1), 'chair'); // the steps for a sore leg are for where they really are
    assert.equal(nearTo({ ...change, near: 'chair' }, change.saidAt + 0.1), 'chair');
    assert.equal(nearTo({ ...change, near: 'chair' }, change.end - 0.1), to === 'seat' ? 'chair' : to);
  }
});

test('mid-session equipment filters preserve only moves that fit the equipment', () => {
  const rest = Object.keys(MOVES);
  for (const asked of [{ noChair: true }, { noWall: true }, { noChair: true, noWall: true }]) {
    const { moves } = change(asked, rest);
    assert.ok(moves.length);
    assert.ok(moves.every((id) => !(asked.noChair && MOVES[id].equipment === 'chair') && !(asked.noWall && MOVES[id].equipment === 'wall')));
  }
});
