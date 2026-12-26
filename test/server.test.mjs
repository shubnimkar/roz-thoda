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
  const first = await fetch(`${url}/lines.json`);
  assert.equal(first.headers.get('cache-control'), 'no-cache');
  assert.equal((await fetch(`${url}/lines.json`, { cache: 'no-store', headers: { 'If-None-Match': first.headers.get('etag') } })).status, 304);
  assert.equal((await fetch(`${url}/..%2fpackage.json`)).status, 404);
  const plan = (origin) => fetch(`${url}/plan`, { method: 'POST', headers: { origin }, body: '{"text":"tired"}' });
  assert.equal((await plan(url)).status, 503); // reached, but there is no key here
  assert.equal((await plan('https://evil.example')).status, 403);
});
