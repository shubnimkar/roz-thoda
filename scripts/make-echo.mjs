// Finds out how the coach sounds to our own microphone, so that the app can ignore it:
//   node --env-file=.env scripts/make-echo.mjs
// Plays every recorded session line to Sarvam Saaras and saves the words it hears in public/echo.json.
// Run it again after changing a recording. Needs ffmpeg. Costs about 15 minutes of listening.
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';
import { WebSocket } from 'ws';
import { addListening } from '../listen.mjs';
import { plain } from '../public/words.js';

const lines = JSON.parse(readFileSync(new URL('../public/lines.json', import.meta.url), 'utf8'));
// Only what is said during a session. The other lines have words people need, such as "five minutes"
const keys = Object.keys(lines).filter((key) => !lines[key].micOff && !/^(yesterday_|last_(knee|leg|arm|back|neck)|why_|ask$|plan$|feel$|rest_day$)/.test(key));
const STEP = 3200; // bytes in a tenth of a second
const server = createServer().listen(0, '127.0.0.1');
addListening(server);
await new Promise((r) => { server.once('listening', r); });
const host = `127.0.0.1:${server.address().port}`;

async function hear(coach, lang) {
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

const jobs = ['en', 'hi', 'mr'].flatMap((lang) => ['aparna', 'shubh'].map((coach) => ({ lang, coach })));
const results = await Promise.all(jobs.map(async (job) => ({ ...job, heard: await hear(job.coach, job.lang) })));
const known = {};
for (const lang of ['en', 'hi', 'mr']) {
  const texts = [...results.filter((r) => r.lang === lang).flatMap((r) => r.heard.map((h) => h.text)), ...keys.map((key) => lines[key][lang])];
  known[lang] = [...new Set(texts.flatMap((text) => plain(text).split(' ')))].filter(Boolean).sort();
}
writeFileSync('public/echo.json', `${JSON.stringify(known)}\n`);
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(results)); // everything heard, for testing
console.log(Object.entries(known).map(([lang, words]) => `${lang}: ${words.length} words`).join(', '));
process.exit();
