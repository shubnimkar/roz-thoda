import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { addListening } from '../listen.mjs';

async function setUp(t, options = {}) {
  const sarvam = new WebSocketServer({ port: 0, host: '127.0.0.1' });
  await once(sarvam, 'listening');
  const app = createServer();
  addListening(app, { url: (mode) => `ws://127.0.0.1:${sarvam.address().port}/${mode}`, key: 'secret-key', ...options });
  await once(app.listen(0, '127.0.0.1'), 'listening');
  t.after(() => { for (const c of sarvam.clients) c.terminate(); sarvam.close(); app.closeAllConnections(); app.close(); });
  const host = `127.0.0.1:${app.address().port}`;
  return { sarvam, open: (path = '/listen?lang=mr', origin = `http://${host}`) => new WebSocket(`ws://${host}${path}`, { origin }) };
}
const refusal = async (socket) => { socket.on('error', () => {}); const [req, res] = await once(socket, 'unexpected-response'); req.destroy(); return res.statusCode; };

test('sound goes to Sarvam with the key, and only words come back', async (t) => {
  const { sarvam, open } = await setUp(t);
  const browser = open();
  const [upstream, req] = await once(sarvam, 'connection');
  assert.equal(req.headers['api-subscription-key'], 'secret-key');
  assert.equal(req.url, '/mr-IN');
  const got = [];
  browser.on('message', (m) => got.push(String(m)));
  upstream.send(JSON.stringify({ event: 'session.begin', session_id: 'private' }));
  await once(browser, 'message');
  browser.send(Buffer.alloc(3200, 1));
  const [audio] = await once(upstream, 'message');
  assert.equal(audio.length, 3200);
  upstream.send(JSON.stringify({ event: 'transcript.partial', text: 'रुको', utterance_idx: 0 }));
  await once(browser, 'message');
  assert.deepEqual(got, ['{"ready":true}', '{"text":"रुको","final":false}']);
  upstream.close();
  await once(browser, 'close');
});

test('other websites, other paths and a missing key are refused', async (t) => {
  const { open } = await setUp(t);
  assert.equal(await refusal(open('/listen?lang=hi', 'https://evil.example')), 403);
  assert.equal(await refusal(open('/listen?lang=hi', null)), 403);
  assert.equal(await refusal(open('/other')), 404);
  assert.equal(await refusal(open('/listen?lang=xx')), 404);
  const noKey = await setUp(t, { key: '' });
  assert.equal(await refusal(noKey.open()), 503);
});

test('only five people can listen at once', async (t) => {
  const { open } = await setUp(t);
  await Promise.all(Array.from({ length: 5 }, () => once(open(), 'open')));
  assert.equal(await refusal(open()), 429);
});
