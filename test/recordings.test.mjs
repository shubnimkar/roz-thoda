import { LANGUAGE_CODES } from '../public/languages.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MOVES } from '../public/coach.js';
import { VOICE_LENGTHS, voiceLength } from '../public/voice-lengths.js';

const lines = JSON.parse(readFileSync(new URL('../public/lines.json', import.meta.url), 'utf8'));

test('every narration line has measured, nonempty recordings for both coaches in all languages', () => {
  assert.deepEqual(Object.keys(VOICE_LENGTHS).sort(), Object.keys(lines).sort());
  for (const key of Object.keys(lines)) {
    assert.ok(Number.isFinite(voiceLength(key)) && voiceLength(key) > 0, key);
    for (const coach of ['aparna', 'shubh']) for (const lang of LANGUAGE_CODES) {
      const audio = readFileSync(new URL(`../public/voice/${coach}/${lang}/${key}.mp3`, import.meta.url));
      assert.ok(audio.length > 100, `${coach}/${lang}/${key}`);
      assert.ok(audio.subarray(0, 3).toString() === 'ID3' || (audio[0] === 0xff && (audio[1] & 0xe0) === 0xe0), `${coach}/${lang}/${key} is MP3`);
    }
  }
});

test('every exercise instruction and explanation has an actual duration for planning', () => {
  assert.equal(Object.keys(MOVES).length, 25) // 24 exercises and the standing neck turn;
  for (const [id, move] of Object.entries(MOVES)) for (const key of [id, move.cue, `for_${id}`]) assert.ok(Object.hasOwn(VOICE_LENGTHS, key), key);
});
