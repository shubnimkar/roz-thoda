import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { connect } from 'node:net';
import { WebSocket, WebSocketServer } from 'ws';
import { addListening, dayInIndia, visitorOf } from '../listen.mjs';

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

test('only ten people can listen at once', async (t) => {
  let n = 0;
  const { open } = await setUp(t, { visitor: () => `visitor ${n++}` });
  await Promise.all(Array.from({ length: 10 }, () => once(open(), 'open')));
  assert.equal(await refusal(open()), 429);
});

test('one person cannot take all the places', async (t) => {
  const { open } = await setUp(t);
  await Promise.all(Array.from({ length: 6 }, () => once(open(), 'open')));
  assert.equal(await refusal(open()), 429);
});

test('saying bye frees the place at once, without waiting for the hang-up', async (t) => {
  const { sarvam, open } = await setUp(t);
  const all = Array.from({ length: 6 }, () => open());
  const [first] = all;
  await Promise.all(all.map((socket) => once(socket, 'open')));
  assert.equal(await refusal(open()), 429);
  while (sarvam.clients.size < 6) await new Promise((r) => setTimeout(r, 5));
  first.send('bye');
  await once(first, 'close');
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
  const { open } = await setUp(t, { visitor: () => `visitor ${n++}`, daily: { each: 100, total: 1 } });
  await once(open(), 'open');
  const second = open(); // connecting costs the others nothing, so only the sound reaches the limit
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
  const sound = setInterval(() => browser.send(SOUND.subarray(0, 960)), 10);
  await new Promise((r) => setTimeout(r, 300));
  clearInterval(sound);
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

test('holding a place without sending sound does not work', async (t) => {
  const { open } = await setUp(t, { pingMs: 50 });
  const browser = open();
  await once(browser, 'open');
  await once(browser, 'close');
});

test('sound faster than anyone can speak is cut off', async (t) => {
  const { open } = await setUp(t);
  const browser = open();
  await talk(browser, 4);
  assert.equal((await once(browser, 'close'))[0], 4000);
});

test('no more than 20 connections a minute for one visitor', async (t) => {
  const { open } = await setUp(t);
  const minute = () => Math.floor(Date.now() / 60000);
  const begun = minute();
  for (let i = 0; i < 20; i++) { const socket = open(); await once(socket, 'open'); socket.send('bye'); await once(socket, 'close'); }
  if (minute() === begun) assert.equal(await refusal(open()), 429);
});

test('the app is told that we are still there', async (t) => {
  const { open } = await setUp(t, { hereMs: 20 });
  assert.equal(String((await once(open(), 'message'))[0]), '{"here":20,"got":0}');
});

test('the day starts at midnight in India', () => {
  assert.equal(dayInIndia(new Date('2026-12-26T18:29:00Z')), '2026-12-26');
  assert.equal(dayInIndia(new Date('2026-12-26T18:31:00Z')), '2026-12-27');
});

test('half of the day used: a heavy visitor cannot start again, but is not cut off', async (t) => {
  const { open } = await setUp(t, { daily: { each: 12, total: 2 }, backMs: 20 });
  const browser = open();
  let closed = false;
  browser.on('close', () => { closed = true; });
  await once(browser, 'open');
  for (let i = 0; i < 12; i++) browser.send(Buffer.alloc(3200)); // 1.2 seconds
  await new Promise((r) => { setTimeout(r, 200); });
  assert.equal(closed, false);
  await once(open(), 'open'); // the old connection may not have noticed yet that it is dead
  browser.terminate();
  await new Promise((r) => { setTimeout(r, 200); });

});

test('after half of the day, a lost connection comes back within a minute', async (t) => {
  const { open } = await setUp(t, { daily: { each: 12, total: 2 } });
  const browser = open();
  await talk(browser, 1.2);
  browser.close();
  await once(browser, 'close');
  await once(open(), 'open');
});

test('a Sarvam that stops answering is hung up on, one that never answers pings is not', async (t) => {
  const { sarvam, open } = await setUp(t, { hereMs: 30 });
  const browser = open();
  const [upstream] = await once(sarvam, 'connection');
  await once(upstream, 'ping');
  await new Promise((r) => { setTimeout(r, 150); });
  assert.equal(browser.readyState, WebSocket.OPEN);
  upstream._socket.pause(); // frozen: the connection stays open
  await once(browser, 'close');
  const quiet = new WebSocketServer({ port: 0, host: '127.0.0.1', autoPong: false });
  t.after(() => { for (const c of quiet.clients) c.terminate(); quiet.close(); });
  await once(quiet, 'listening');
  const other = await setUp(t, { hereMs: 30, url: () => `ws://127.0.0.1:${quiet.address().port}/` });
  const second = other.open();
  await once(second, 'open');
  await new Promise((r) => { setTimeout(r, 300); });
  assert.equal(second.readyState, WebSocket.OPEN);
});

test('the app hears how much of its sound arrived', async (t) => {
  const { open } = await setUp(t, { hereMs: 50 });
  const browser = open();
  await once(browser, 'open');
  browser.send(SOUND);
  assert.deepEqual(JSON.parse(String((await once(browser, 'message'))[0])), { here: 50, got: 3200 });
});

test('a line break after the key does no harm, and what people say is never logged', async (t) => {
  const logged = [];
  t.mock.method(console, 'error', (...words) => logged.push(words.join(' ')));
  const { sarvam, open } = await setUp(t, { key: 'secret-key\n' });
  const browser = open();
  const [upstream, req] = await once(sarvam, 'connection');
  assert.equal(req.headers['api-subscription-key'], 'secret-key');
  upstream.send(JSON.stringify({ event: 'error', code: 'bad', message: 'they said my knee hurts' }));
  upstream.send(JSON.stringify({ event: 'transcript.final', text: 'my knee hurts' }));
  upstream.send('my knee hurts');
  await once(browser, 'message');
  await new Promise((r) => { setTimeout(r, 50); });
  assert.ok(logged.some((line) => line.includes('bad')));
  assert.ok(!logged.join().includes('knee'), logged.join());
});

test('the limits that protect the credits are what the README says', async () => {
  const { readFile } = await import('node:fs/promises');
  const [listen, plan] = await Promise.all(['listen', 'plan'].map((f) => readFile(new URL(`../${f}.mjs`, import.meta.url), 'utf8')));
  for (const line of ['MAX_SECONDS = 15 * 60;', 'MAX_AT_ONCE = 10;', 'MAX_AT_ONCE_EACH = 6;', 'DAILY = { each: 2 * 60 * 60, total: 10 * 60 * 60 }', 'OPENINGS_A_MINUTE = 20;']) assert.ok(listen.includes(line), line);
  for (const line of ['MAX_TEXT = 300;', 'MAX_AT_ONCE = 10;', 'MAX_AT_ONCE_EACH = 4;', 'DAILY = { each: 200, total: 1000 }', 'A_MINUTE = 20;']) assert.ok(plan.includes(line), line);
});

test('sound that Sarvam does not take is noticed too', async (t) => {
  const { open } = await setUp(t, { hereMs: 100 });
  const browser = open();
  await once(browser, 'open');
  const closed = once(browser, 'close');
  const real = Object.getOwnPropertyDescriptor(WebSocket.prototype, 'bufferedAmount');
  t.after(() => Object.defineProperty(WebSocket.prototype, 'bufferedAmount', real));
  Object.defineProperty(WebSocket.prototype, 'bufferedAmount', { configurable: true, get: () => 3 * 32000 });
  await closed;
});

// The app must not go on showing that it listens, if Sarvam reports a fatal error and does not hang up
test('a fatal error from Sarvam ends the connection, another error does not', async (t) => {
  const { sarvam, open } = await setUp(t);
  t.mock.method(console, 'error', () => {});
  const browser = open();
  const [upstream] = await once(sarvam, 'connection');
  const error = (is_fatal) => upstream.send(JSON.stringify({ event: 'error', code: 'x', message: 'y', is_fatal }));
  error(false);
  upstream.send(JSON.stringify({ event: 'session.begin' }));
  await once(browser, 'message');
  assert.equal(browser.readyState, WebSocket.OPEN);
  error(true);
  await once(browser, 'close', { signal: AbortSignal.timeout(2000) });
});

test('Bengali and Telugu select their own recognition modes', async (t) => {
  const { sarvam, open } = await setUp(t);
  for (const lang of ['bn', 'te', 'gu']) {
    const connected = once(sarvam, 'connection');
    const browser = open(`/listen?lang=${lang}`);
    const [upstream, req] = await connected;
    assert.equal(req.url, `/${lang}-IN`);
    const received = once(browser, 'message');
    upstream.send(JSON.stringify({ event: 'session.begin' }));
    await received;
    browser.close();
    await once(browser, 'close');
  }
});

test('only normalized speech activity is relayed; control messages remain safe for older clients', async t => {
  const {sarvam,open}=await setUp(t);const browser=open();const [upstream]=await once(sarvam,'connection');
  let response=once(browser,'message');upstream.send(JSON.stringify({event:'session.begin'}));await response;
  for(const [event,confidence,expected]of [['vad.speech_start',.97,{activity:true,confidence:.97,text:''}],['vad.speech_end',.01,{activity:false,confidence:.01,text:''}],['vad.speech_start',undefined,{activity:true,text:''}]]){
    response=once(browser,'message');upstream.send(JSON.stringify({event,confidence,utterance_idx:8,private:'not forwarded'}));
    const [data]=await response;assert.deepEqual(JSON.parse(data),expected);
  }
  response=once(browser,'message');upstream.send(JSON.stringify({event:'transcript.partial',text:'ఆపండి'}));
  assert.deepEqual(JSON.parse((await response)[0]),{text:'ఆపండి',final:false});
});
