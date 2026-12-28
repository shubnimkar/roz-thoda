import { LANGUAGE_CODES } from '../public/languages.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MOVES } from '../public/coach.js';
import { understand, wants } from '../public/words.js';

const lines = JSON.parse(readFileSync(new URL('../public/lines.json', import.meta.url), 'utf8'));
const actions = new Set(['danger', 'dizzy', 'sick', 'pain', 'stop', 'slower']);

test('all 24 exercises have names, instructions and reasons in every language', () => {
  assert.equal(Object.keys(MOVES).length, 25) // 24 exercises and the standing neck turn;
  for (const [id, move] of Object.entries(MOVES)) {
    for (const key of [id, move.cue, `for_${id}`]) {
      for (const lang of LANGUAGE_CODES) assert.ok(lines[key]?.[lang]?.trim(), `${key} ${lang}`);
    }
  }
});

test('new Marathi narration avoids the seated words Saaras truncates into a stop command', () => {
  for (const [id, move] of Object.entries(MOVES).slice(8)) {
    for (const key of [id, move.cue, `for_${id}`]) {
      assert.ok(!lines[key].mr.includes('बस'), `${key}: Saaras can hear बसून or बसा as बस`);
    }
  }
  assert.equal(lines.supported_march.en, 'Chair march.');
  assert.ok(!lines.seated_march.mr.includes('बस'));
});

test('chair-free exercises describe a grounded stance without a seat or thigh support', () => {
  for (const id of ['shoulder_roll', 'shoulder_blade_squeeze', 'elbow_bend', 'wrist_turn', 'hand_open_close', 'neck_tilt']) {
    const cue = lines[MOVES[id].cue];
    assert.match(cue.en, /both feet apart and flat on the floor/, id);
    for (const lang of LANGUAGE_CODES) assert.doesNotMatch(cue[lang], /chair|seat|sit|thigh|कुर्सी|बैठ|जाँघ|खुर्ची|बस|मांडी/i, `${id} ${lang}`);
  }
});

test('exercise and standing transition narration cannot trigger commands, even when partially heard', () => {
  const keys = new Set(Object.entries(MOVES).flatMap(([id, move]) => [id, move.cue, `for_${id}`]));
  for (const key of ['stand_free', 'leave_chair', 'leave_wall']) keys.add(key);
  for (const key of keys) {
    for (const lang of LANGUAGE_CODES) {
      assert.ok(lines[key]?.[lang], `${key} ${lang}`);
      const words = lines[key][lang].split(' ');
      for (let a = 0; a < words.length; a++) {
        for (let b = a + 1; b <= words.length; b++) {
          const heard = words.slice(a, b).join(' ');
          assert.ok(!actions.has(understand(heard).kind), `${key} ${lang}: ${heard}`);
          assert.equal(wants(heard), null, `${key} ${lang}: ${heard}`);
        }
      }
    }
  }
});
