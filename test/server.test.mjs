import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';

const freePort = async () => {
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const { port } = probe.address();
  probe.close();
  await once(probe, 'close');
  return port;
};

test('the real server gives the app, its protections and /plan, and nothing outside public', async (t) => {
  const port = await freePort();
  const server = spawn(process.execPath, ['server.mjs'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PORT: port, SARVAM_API_KEY: '', RENDER: '' } });
  t.after(() => server.kill());
  await once(server.stdout, 'data');
  const url = `http://127.0.0.1:${port}`;
  const home = await fetch(url);
  assert.equal(home.status, 200);
  assert.match(home.headers.get('content-security-policy'), /default-src 'self'/);
  assert.match(home.headers.get('permissions-policy'), /microphone=\(self\)/);
  assert.equal((await fetch(`${url}/voice/aparna/en/begin.mp3`)).headers.get('cache-control'), 'max-age=86400');
  assert.equal((await fetch(`${url}/voice-lengths.js`)).headers.get('cache-control'), 'no-cache');
  // Safari plays sound only from a server that can give a part of it
  const part = (range) => fetch(`${url}/voice/aparna/en/begin.mp3`, { headers: { range } });
  const whole = Buffer.from(await (await fetch(`${url}/voice/aparna/en/begin.mp3`)).arrayBuffer());
  for (const [range, from, to] of [['bytes=0-1', 0, 1], ['bytes=10-', 10, whole.length - 1], ['bytes=-5', whole.length - 5, whole.length - 1], ['bytes=5-99999999', 5, whole.length - 1]]) {
    const res = await part(range);
    assert.deepEqual([res.status, res.headers.get('content-range')], [206, `bytes ${from}-${to}/${whole.length}`], range);
    assert.ok(whole.subarray(from, to + 1).equals(Buffer.from(await res.arrayBuffer())), range);
  }
  assert.equal((await part('bytes=99999999-')).status, 416);
  assert.equal((await part('bytes=0-1,4-5')).status, 200); // several parts: the whole file is allowed
  const first = await fetch(`${url}/lines.json`);
  assert.equal(first.headers.get('cache-control'), 'no-cache');
  assert.equal((await fetch(`${url}/lines.json`, { cache: 'no-store', headers: { 'If-None-Match': first.headers.get('etag') } })).status, 304);
  assert.equal((await fetch(`${url}/..%2fpackage.json`)).status, 404);
  const plan = (origin) => fetch(`${url}/plan`, { method: 'POST', headers: { origin }, body: '{"text":"tired"}' });
  assert.equal((await plan(url)).status, 503); // reached, but there is no key here
  assert.equal((await plan('https://evil.example')).status, 403);
});
