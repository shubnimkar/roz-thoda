import test from 'node:test';
import assert from 'node:assert/strict';
import { SpeechGate } from '../public/speech-gate.js';
import { SpeechDetector } from '../public/speech-detector.js';

test('sustained microphone noise cannot start an interruption without recognizer confirmation', () => {
  const events=[], gate=new SpeechGate(event=>events.push(event)), detector=new SpeechDetector();
  let seed=71;
  for(let frame=0;frame<80;frame++) {
    const sound=Float32Array.from({length:800},(_,i)=>{seed=(Math.imul(seed,1664525)+1013904223)|0;const t=(frame*800+i)/16000;return .04*Math.sin(2*Math.PI*100*t)+.02*((seed>>>0)/2**31-1);});
    gate.local(detector.process(sound));
  }
  assert.ok(detector.speaking, 'fixture reproduces the former raw-energy false positive');
  assert.equal(events.some(e=>e.speaking),false);
});

test('confident speech and residual audio are both required, regardless of arrival order', () => {
  for(const first of ['local','remote']) {
    const events=[], gate=new SpeechGate(e=>events.push(e));
    const local=()=>gate.local({speaking:true,echo:false}),remote=()=>gate.remote(true,.97);
    (first==='local'?local:remote)();assert.equal(events.at(-1).speaking,false);
    (first==='local'?remote:local)();assert.equal(events.at(-1).speaking,true);
    gate.local({speaking:false,echo:false});assert.equal(events.at(-1).speaking,false);
  }
});

test('low, missing and malformed confidence cannot turn room noise into a user turn', () => {
  const events=[], gate=new SpeechGate(e=>events.push(e));gate.local({speaking:true,echo:false});
  for(const confidence of [undefined,null,NaN,Infinity,'0.99',-1,1.1,.1,.74]){gate.remote(true,confidence);assert.equal(events.at(-1).speaking,false);}
  gate.remote(true,.97);assert.equal(events.at(-1).speaking,true);
  gate.remote(false,.01);assert.equal(events.at(-1).speaking,false);
});

test('coach echo and stale confirmation from a lost connection cannot interrupt', () => {
  const events=[], gate=new SpeechGate(e=>events.push(e));gate.remote(true,.97);
  gate.local({speaking:true,echo:true});assert.equal(events.at(-1).speaking,false);
  gate.local({speaking:true,echo:false});assert.equal(events.at(-1).speaking,false);
  gate.remote(false,.01);gate.remote(true,.97);assert.equal(events.at(-1).speaking,true);
  gate.reset();gate.local({speaking:true,echo:false});assert.equal(events.at(-1).speaking,false);
});

test('coach-dominated echo mixed with room noise is not evidence of a second speaker', () => {
  const events=[], gate=new SpeechGate(e=>events.push(e));gate.remote(true,.97);
  gate.local({speaking:true,echo:false,echoDominant:true});
  assert.equal(events.at(-1).speaking,false);
  assert.equal(events.at(-1).echo,false,'mixed residual is not declared pure echo');
  assert.equal(events.at(-1).residual,true,'short symptom transcripts must remain available');
  gate.local({speaking:true,echo:false,echoDominant:false});
  assert.equal(events.at(-1).speaking,false,'fading echo must not turn remaining noise into a speaker');
  gate.remote(false,.01);gate.remote(true,.97);
  assert.equal(events.at(-1).speaking,true,'a fresh confirmed speaker can interrupt early');
});
