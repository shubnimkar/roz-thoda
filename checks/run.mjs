// Opens the real app in Chrome and goes through it: npm run browser
// One group of checks: npm run browser -- "forget". Pictures: SHOTS=folder. Needs Chrome, but no key, and plays no sound.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { chromium } from 'playwright-core';
import { runAll } from './lib.mjs';

process.env.TZ = 'Asia/Kolkata'; // as in the browser, or the days differ on GitHub
const PORT = Number(process.env.CHECK_PORT ?? 3347); // another copy of the checks may be running
process.env.SITE ??= `http://localhost:${PORT}/?app`; // the coach itself: a computer is shown the landing page at /
const server = spawn(process.execPath, ['server.mjs'], { env: { ...process.env, SARVAM_API_KEY: '', PORT }, stdio: 'ignore' });
for (let i = 0; i < 300 && !(await fetch(process.env.SITE).catch(() => null)); i++) await new Promise((r) => { setTimeout(r, 100); });
for (const file of ['before', 'midway', 'safety', 'answers', 'grill', 'catalogue', 'conversation', 'duplex', 'languages', 'install', 'offline']) await import(`./${file}.mjs`);
const browsers = await Promise.all([1, 2, 3, 4].map(() => chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })));
const results = await runAll(browsers, Number(process.env.WIDTH ?? 3), new RegExp(process.argv[2] ?? ''));
await Promise.all(browsers.map((b) => b.close()));
(await import('./offline.mjs')).stop();
const gone = once(server, 'exit'); // listened for before the kill, or it can be missed
server.kill();
await gone;
for (const { name, log, bad } of results) if (bad) console.log([name, ...log].join('\n'));
if (process.env.SLOWEST) console.log(results.sort((a, b) => b.seconds - a.seconds).slice(0, 12).map((x) => `${x.seconds.toFixed(0)} s ${x.name}`).join('\n'));
const sum = (key) => results.reduce((n, r) => n + r[key], 0);
console.log(`${results.length} checks, ${sum('ok')} ok, ${sum('bad')} bad`);
process.exitCode = sum('bad') || !results.length ? 1 : 0;
