import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SpeechDetector } from '../public/speech-detector.js';
import { runInNewContext } from 'node:vm';

const code = readFileSync(new URL('../public/mic-worklet.js', import.meta.url), 'utf8').replace(/^import .*\n/, '');

test('one second of sound stays one second, whatever the clock of the headset', () => {
  for (const sampleRate of [8000, 16000, 44100, 48000]) {
    let Mic;
    let samples = 0;
    let peak = 0;
    let heard = 0;
    class AudioWorkletProcessor { port = { postMessage: (buffer) => { if (buffer === 'sound') { heard++; return; } if (buffer?.type === 'activity') return; const out = new Int16Array(buffer); samples += out.length; peak = Math.max(peak, ...out); } }; }
    runInNewContext(code, { sampleRate, AudioWorkletProcessor, SpeechDetector, registerProcessor: (name, it) => { Mic = it; } });
    const mic = new Mic();
    for (let i = 0; i < sampleRate / 128; i++) mic.process([[new Float32Array(128).fill(0.5)]]);
    assert.ok(Math.abs(samples - 16000) <= 1600, `${sampleRate}: ${samples}`);
    assert.equal(peak, 16383);
    assert.equal(heard, 1); // told once that the mic is not muted
  }
});
