import test from 'node:test';
import assert from 'node:assert/strict';
import { SpeechDetector } from '../public/speech-detector.js';
import { playbackEcho, countingEcho, withoutPlayback } from '../public/voice-echo.js';
let seed = 71;
const noise = (gain) => Float32Array.from({ length: 800 }, () => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return ((seed >>> 0) / 2 ** 31 - 1) * gain; });
const silent = new Float32Array(800);

test('local acoustic activity starts within 100 ms and ends after the hangover', () => {
  const d = new SpeechDetector();
  assert.equal(d.process(noise(0.15)).speaking, false);
  assert.equal(d.process(noise(0.15)).speaking, true);
  for (let i = 0; i < 5; i++) assert.equal(d.process(silent).speaking, true);
  assert.equal(d.process(silent).speaking, false);
});

test('silence, low room noise and one short click do not interrupt playback', () => {
  const d = new SpeechDetector();
  for (let i = 0; i < 50; i++) assert.equal(d.process(noise(0.001)).speaking, false);
  assert.equal(d.process(noise(0.2)).speaking, false);
  assert.equal(d.process(silent).speaking, false);
});

test('scaled and delayed coach echo is rejected, overlapping user speech still interrupts', () => {
  const d = new SpeechDetector();
  let previous = silent;
  for (let i = 0; i < 12; i++) {
    const reference = noise(0.3);
    const echo = previous.map((v) => 0.5 * v);
    const result = d.process(echo, reference);
    assert.equal(result.speaking, false, `echo frame ${i}`);
    previous = reference;
  }
  for (let i = 0; i < 3; i++) {
    const reference = noise(0.3);
    const user = noise(0.2);
    const mixed = previous.map((v, n) => 0.5 * v + user[n]);
    const result = d.process(mixed, reference);
    if (i >= 1) assert.equal(result.speaking, true);
    previous = reference;
  }
});

test('prompt echo is scoped to playback and never overrides a detected user', () => {
  const record = [{ key: 'safety_check', text: 'Any chest pain, dizziness, trouble breathing, or feeling ill today?', lang: 'en' }];
  for (const text of ['Any chest pain', 'chest pain dizziness', 'एनी चेस्ट पेन डिजीनेस']) assert.equal(playbackEcho(text, record), true, text);
  assert.equal(playbackEcho('my chest hurts', record), false);
  assert.equal(playbackEcho('my chest hurts', record, { echo: true }), false);
  assert.equal(playbackEcho('stop', record, { echo: true }), false);
  assert.equal(playbackEcho('chest pain', record, { human: true, echo: true }), false);
  assert.equal(playbackEcho('no', record), false);
  assert.equal(playbackEcho('chest', record), false);
  assert.equal(playbackEcho('chest', record, { echo: true }), true);
  assert.equal(playbackEcho('chest', [], { echo: true }), false);
});


test('delayed counts cannot steal a conversational turn', () => {
  for (const text of ['one two', 'वन टू', '1 2 3']) assert.equal(countingEcho(text), true);
  for (const text of ['one minute', 'one more question', 'stop', 'my knee hurts', 'no']) assert.equal(countingEcho(text), false);
});


test('a whole safety prompt in an overlapping transcript cannot overwrite the user answer', () => {
  const text = 'Any chest pain, dizziness, trouble breathing, or feeling ill today?';
  const record = [{ key: 'safety_check', text, lang: 'en' }];
  assert.equal(withoutPlayback(text + ' no', record), 'no');
  assert.equal(withoutPlayback(text + ' my chest hurts', record), 'my chest hurts');
  assert.equal(withoutPlayback('my chest hurts', record), 'my chest hurts');
  assert.equal(withoutPlayback('chest pain', record), 'chest pain');
});

test('short symptom reports win over stale prompt text, echoed safety negation cannot clear the check', () => {
  const record = [{ key: 'safety_check', text: 'Any chest pain today?', lang: 'en' }];
  assert.equal(playbackEcho('chest pain', record), false);
  const hi = [{ key: 'safety_check', text: 'क्या तबीयत ठीक नहीं है?', lang: 'hi', until: Infinity }];
  assert.equal(playbackEcho('नहीं', hi), true);
  assert.equal(playbackEcho('नहीं', hi, { human: true }), false);
});
