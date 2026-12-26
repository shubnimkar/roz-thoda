import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { connect } from 'node:net';
import { WebSocket, WebSocketServer } from 'ws';
import { addListening, visitorOf } from '../listen.mjs';

async function setUp(t, options = {}) {
  const sarvam = new WebSocketServer({ port: 0, host: '127.0.0.1' });
  await once(sarvam, 'listening');
  const app = createServer();
  addListening(app, { url: (mode) => `ws://127.0.0.1:${sarvam.address().port}/${mode}`, key: 'secret-key', ...options });
  await once(app.listen(0, '127.0.0.1'), 'listening');
  t.after(() => { for (const c of sarvam.clients) c.terminate(); sarvam.close(); app.closeAllConnections(); app.close(); });
  const host = `127.0.0.1:${app.address().port}`;
  return { sarvam, port: app.address().port, open: (path = '/listen?lang=mr', origin = `http://${host}`) => new WebSocket(`ws://${host}${path}`, { origin }) };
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
  let n = 0;
  const { open } = await setUp(t, { visitor: () => `visitor ${n++}` });
  await Promise.all(Array.from({ length: 5 }, () => once(open(), 'open')));
  assert.equal(await refusal(open()), 429);
});

test('one person cannot take all the places', async (t) => {
  const { open } = await setUp(t);
  await Promise.all([once(open(), 'open'), once(open(), 'open')]);
  assert.equal(await refusal(open()), 429);
});

test('a place is free again soon after hanging up, even if the network closes slowly', async (t) => {
  const { sarvam, port, open } = await setUp(t);
  const slow = [0, 1].map(() => connect({ port, host: '127.0.0.1', allowHalfOpen: true })); // never closes its own side, like Render's proxy
  t.after(() => slow.forEach((s) => s.destroy()));
  for (const s of slow) {
    s.write(`GET /listen?lang=mr HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nOrigin: http://127.0.0.1:${port}\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n`);
    await once(s, 'data');
    s.write(Buffer.from([0x88, 0x80, 0, 0, 0, 0])); // an empty "goodbye"
  }
  await new Promise((r) => setTimeout(r, 1000));
  assert.equal(sarvam.clients.size, 0); // the lines to Sarvam are closed too
  await once(open(), 'open');
});

const SOUND = Buffer.alloc(3200); // a tenth of a second
const talk = async (socket, seconds) => { await once(socket, 'open'); for (let i = 0; i < seconds * 10; i++) socket.send(SOUND); };

test('a visitor who used up the day is stopped and refused, others are not', async (t) => {
  let who = 'a';
  const { open } = await setUp(t, { visitor: () => who, daily: { each: 7, total: 100 } });
  const first = open();
  await talk(first, 1); // 5 for connecting, 1 of sound
  first.close();
  await once(first, 'close');
  const again = open(); // reconnecting carries on with the same budget
  await talk(again, 1);
  assert.equal((await once(again, 'close'))[0], 4000);
  assert.equal(await refusal(open()), 429);
  who = 'b';
  await once(open(), 'open');
});

test('everyone together has a daily limit too', async (t) => {
  let n = 0;
  const { open } = await setUp(t, { visitor: () => `visitor ${n++}`, daily: { each: 100, total: 11 } });
  await once(open(), 'open');
  const second = open(); // 5 each for connecting, so only the sound reaches the limit
  await talk(second, 1);
  assert.equal((await once(second, 'close'))[0], 4000);
  assert.equal(await refusal(open()), 429);
});

test('rude visitors and unreadable replies do not crash the server', async (t) => {
  const { sarvam, open, port } = await setUp(t);
  for (let i = 0; i < 20; i++) {
    const socket = connect(port, '127.0.0.1').on('error', () => {});
    await once(socket, 'connect');
    socket.write(`GET /x HTTP/1.1\r\nHost: a\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n${'z'.repeat(1000)}`);
    setImmediate(() => socket.resetAndDestroy());
  }
  const browser = open();
  const [upstream] = await once(sarvam, 'connection');
  for (const bad of ['oops', 'null', '7']) upstream.send(bad);
  upstream.send('{"event":"session.begin"}');
  assert.equal(String((await once(browser, 'message'))[0]), '{"ready":true}');
});

test('sound sent after the limit neither reaches Sarvam nor uses up the day for others', async (t) => {
  let who = 'a';
  const { sarvam, open } = await setUp(t, { visitor: () => who, daily: { each: 7, total: 20 } });
  const flood = open();
  const [upstream] = await once(sarvam, 'connection');
  let heard = 0;
  upstream.on('message', (m) => { heard += m.length; });
  upstream.send('{"event":"session.begin"}');
  await once(flood, 'message');
  flood.pause(); // never sees that we hung up
  for (let i = 0; i < 300; i++) flood.send(SOUND);
  await once(upstream, 'close');
  await new Promise((r) => setTimeout(r, 200));
  assert.ok(heard > 0 && heard < 2 * 32000);
  who = 'b';
  await once(open(), 'open');
  flood.terminate();
});

test('a phone that answers keeps its place', async (t) => {
  const { open } = await setUp(t, { pingMs: 30 });
  const browser = open();
  await once(browser, 'open');
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(browser.readyState, WebSocket.OPEN);
});

test('a phone that went silent loses its place', async (t) => {
  const { sarvam, open } = await setUp(t, { pingMs: 50 });
  const browser = open();
  browser.on('open', () => browser.pause()); // stands in for a locked phone: it never answers
  const [upstream] = await once(sarvam, 'connection');
  await once(upstream, 'close');
  browser.terminate();
});

test('the address header counts only on Render, and IPv6 counts by block', () => {
  const req = (ip, header) => ({ headers: header ? { 'cf-connecting-ip': header } : {}, socket: { remoteAddress: ip } });
  assert.equal(visitorOf(req('127.0.0.1', '9.9.9.9'), undefined), '127.0.0.1');
  assert.equal(visitorOf(req('10.0.0.1', '9.9.9.9'), 'true'), '9.9.9.9');
  assert.equal(visitorOf(req('10.0.0.1'), 'true'), '10.0.0.1');
  assert.equal(visitorOf(req('2401:4900:1:2:aaaa:b:c:d')), visitorOf(req('2401:4900:1:2::5')));
  assert.equal(visitorOf(req('2401:4900:1::5')), visitorOf(req('2401:4900:1:0:a:b:c:d')));
  assert.notEqual(visitorOf(req('2401:4900:1:2::5')), visitorOf(req('2401:4900:1:3::5')));
});
