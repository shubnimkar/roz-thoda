// The installed app must open with no internet. Its own server, so that it can really be switched off
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { flow, eq } from './lib.mjs';

const PORT = Number(process.env.CHECK_PORT ?? 3347) + 1;
const site = `http://localhost:${PORT}/`;

flow('offline: opens, and plays a kept voice line, with the server gone', { site, noisy: true }, async (p) => {
  const server = spawned;
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.waitForFunction(() => navigator.serviceWorker.controller);
  const clip = 'voice/aparna/en/help.mp3?v=test';
  await p.evaluate((clip) => fetch(clip, { headers: { Range: 'bytes=0-' } }).then((r) => r.arrayBuffer()), clip);
  await p.waitForTimeout(3000);
  server.kill();
  await once(server, 'exit');
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.until('home');
  eq('home opens offline', await p.screen(), 'home');
  const part = await p.evaluate((clip) => fetch(clip, { headers: { Range: 'bytes=0-9' } }).then(async (r) => [r.status, (await r.arrayBuffer()).byteLength]), clip);
  eq('a part of a kept clip, as Safari asks', part, [206, 10]);
  eq('a coach picture never looked at yet', await p.evaluate(() => fetch('art/aparna-mini_squats.webp').then((r) => r.status, () => 'missing')), 200);
  eq('nothing sent to the server is answered from the cache', await p.evaluate(() => fetch('/', { method: 'POST', body: '{}' }).then(() => 'answered', () => 'failed')), 'failed');
});

const spawned = spawn(process.execPath, ['server.mjs'], { env: { ...process.env, SARVAM_API_KEY: '', PORT }, stdio: 'ignore' });
for (let i = 0; i < 300 && !(await fetch(site).catch(() => null)); i++) await new Promise((r) => { setTimeout(r, 100); });
export const stop = () => spawned.kill();
