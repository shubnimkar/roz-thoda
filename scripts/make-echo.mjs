// Finds out how the coach sounds to our own microphone, so that the app can ignore it:
//   node --env-file=.env scripts/make-echo.mjs
//   node --env-file=.env scripts/make-echo.mjs /tmp/heard.json --keys=seated_arm_raise,seated_arm_raise_cue
//   node --env-file=.env scripts/make-echo.mjs /tmp/heard.json --langs=bn,te
// Plays every recorded session line to Sarvam Saaras and saves the words it hears in public/echo.json.
// Run it again after changing a recording. Needs ffmpeg. Costs about 15 minutes of listening.
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';
import { WebSocket } from 'ws';
import { addListening } from '../listen.mjs';
import { plain } from '../public/words.js';
import { LANGUAGE_CODES } from '../public/languages.js';

const lines = JSON.parse(readFileSync(new URL('../public/lines.json', import.meta.url), 'utf8'));
// Only what is said during a session. The other lines have words people need, such as "five minutes"
const sessionKeys = Object.keys(lines).filter((key) => !lines[key].micOff && !/^(yesterday_|last_(knee|leg|arm|back|neck)|why_|cant_hear$|safety_ok$|ask$|plan$|feel$|rest_day$)/.test(key));
const args = process.argv.slice(2);
const langArgs = args.filter(arg => arg.startsWith('--langs='));
const languages = langArgs.length ? langArgs[0].slice('--langs='.length).split(',') : LANGUAGE_CODES;
if (langArgs.length > 1 || new Set(languages).size !== languages.length || languages.some(lang => !LANGUAGE_CODES.includes(lang))) throw new Error('Unknown or duplicate language selection');
const keyArgs = args.filter((arg) => arg.startsWith('--keys='));
const outputs = args.filter((arg) => !arg.startsWith('--'));
if (keyArgs.length > 1 || outputs.length > 1 || args.some((arg) => arg.startsWith('--') && !arg.startsWith('--keys=') && !arg.startsWith('--langs='))) {
  throw new Error('Use: make-echo.mjs [output.json] [--keys=key,another_key] [--langs=bn,te]');
}
const targeted = keyArgs.length > 0 || langArgs.length > 0;
const keys = keyArgs.length ? [...new Set(keyArgs[0].slice('--keys='.length).split(','))] : sessionKeys;
for (const key of keys) {
  if (!Object.hasOwn(lines, key)) throw new Error(`Unknown line: ${key || '(empty key)'}`);
  if (!sessionKeys.includes(key)) throw new Error(`Not a mic-on session line: ${key}`);
}
// Answers to questions have a list of their own, see ownWords in app.js
const isAnswer = (key) => /^(for_|check_yourself$|after_this$)/.test(key);
const STEP = 3200; // bytes in a tenth of a second
const server = createServer().listen(0, '127.0.0.1');
addListening(server);
await new Promise((r) => { server.once('listening', r); });
const host = `127.0.0.1:${server.address().port}`;

async function hear(coach, lang, keys) {
  const heard = [];
  const quiet = Buffer.alloc(STEP * 9);
  const sound = Buffer.concat(keys.flatMap((key) => [
    execFileSync('ffmpeg', ['-v', 'error', '-i', `public/voice/${coach}/${lang}/${key}.mp3`, '-f', 's16le', '-ac', '1', '-ar', '16000', '-']), quiet]));
  const socket = new WebSocket(`ws://${host}/listen?lang=${lang}`, { origin: `http://${host}` });
  await new Promise((ready, fail) => {
    socket.on('error', fail);
    socket.on('message', (data) => { const m = JSON.parse(data); if (m.ready) ready(); else if (m.text) heard.push(m); });
  });
  const begun = Date.now();
  for (let i = 0; i * STEP < sound.length; i++) {
    socket.send(sound.subarray(i * STEP, (i + 1) * STEP));
    await new Promise((r) => { setTimeout(r, Math.max(0, begun + i * 100 - Date.now())); });
  }
  await new Promise((r) => { setTimeout(r, 2000); });
  socket.close();
  return heard;
}

const jobs = languages.flatMap((lang) => ['aparna', 'shubh'].map((coach) => ({ lang, coach })));
const results = [];
const known = targeted ? JSON.parse(readFileSync(new URL('../public/echo.json', import.meta.url), 'utf8')) : {};
for (const [end, some] of [['', keys.filter((key) => !isAnswer(key))], ['_answers', keys.filter(isAnswer)]]) {
  if (!some.length) continue;
  const round = [];
  for (let i = 0; i < jobs.length; i += 4) round.push(...await Promise.all(jobs.slice(i, i + 4).map(async (job) => ({ ...job, heard: await hear(job.coach, job.lang, some) }))));
  results.push(...round);
  for (const lang of languages) {
    const texts = [...round.filter((r) => r.lang === lang).flatMap((r) => r.heard.map((h) => h.text)), ...some.map((key) => lines[key][lang])];
    known[lang + end] = [...new Set([...(known[lang + end] || []), ...texts.flatMap((text) => plain(text).split(' '))])].filter(Boolean).sort();
  }
}
writeFileSync('public/echo.json', `${JSON.stringify(known)}\n`);
if (outputs[0]) writeFileSync(outputs[0], JSON.stringify(results)); // everything heard, for testing
console.log(Object.entries(known).map(([lang, words]) => `${lang}: ${words.length} words`).join(', '));
process.exit();
