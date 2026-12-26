// Passes the microphone from the browser to Sarvam and the heard words back. The API key never leaves this server.
import { WebSocket, WebSocketServer } from 'ws';

const MAX_SECONDS = 15 * 60; // of audio in one session, Sarvam bills by audio length
const MAX_AT_ONCE = 10; // more hits Sarvam's own limit: 6 to 10 worked, 20 did not
const MAX_AT_ONCE_EACH = 6; // one Wi-Fi counts as one visitor, and a reconnect can overlap a connection that is still closing
// Seconds of audio per day. shortcut: counted in memory and reset by every restart, needs a database if that gets abused
const DAILY = { each: 2 * 60 * 60, total: 10 * 60 * 60 };
const OPENING_SECONDS = 5; // charged for connecting, so opening and closing again and again is not free
const PING_MS = 20000; // a locked phone or lost network must not hold a place
const BYTES_PER_SECOND = 32000; // 16 kHz, 16-bit, mono

// Hindi mode also hears English and writes it in Hindi letters, faster than English mode does, see public/words.js
const MODES = {
  'hi-IN': ['रुको', 'रुकिए', 'स्टॉप', 'दर्द', 'घुटना', 'चक्कर'],
  'mr-IN': ['थांब', 'थांबा', 'स्टॉप', 'दुखतंय', 'गुडघा', 'चक्कर'],
};
const sarvamUrl = (mode) => `wss://api.sarvam.ai/speech-to-text-realtime/ws?${new URLSearchParams({
  model: 'saaras:v4',
  language_code: mode,
  stream_type: 'fast',
  encoding: 'linear16',
  sample_rate: 16000,
  silence_duration_ms: 500,
  keyterms: JSON.stringify(MODES[mode]),
})}`;

// Render's proxy adds the visitor's address as a header. Anywhere else anyone could fake that header.
// An IPv6 visitor owns a whole block of addresses, so only the first half counts.
export function visitorOf(req, onRender = process.env.RENDER) {
  const address = (onRender && req.headers['cf-connecting-ip']) || req.socket.remoteAddress || '';
  if (address.includes('.')) return address;
  const [start, end] = address.split('::'); // :: stands for a run of zeros
  return [...start.split(':'), ...(end === undefined ? [] : ['0', '0', '0', '0'])].slice(0, 4).join(':');
}

export function addListening(server, { url = sarvamUrl, key = process.env.SARVAM_API_KEY, visitor = visitorOf, daily = DAILY, pingMs = PING_MS } = {}) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 16000 });
  let day = '';
  let total = 0; // bytes today
  const each = new Map(); // visitor to bytes today, kept in memory only and never logged

  const left = (who) => total < daily.total * BYTES_PER_SECOND && (each.get(who) ?? 0) < daily.each * BYTES_PER_SECOND;
  const spend = (who, bytes) => { total += bytes; each.set(who, (each.get(who) ?? 0) + bytes); };

  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => {}); // without this, a visitor who hangs up early crashes the server
    const refuse = (status) => { socket.once('finish', socket.destroy); socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`); };
    const today = new Date().toDateString();
    if (day !== today) { day = today; total = 0; each.clear(); }
    let origin;
    try { origin = new URL(req.headers.origin).host; } catch { /* no origin: refused below */ }
    const mode = { '/listen?lang=mr': 'mr-IN', '/listen?lang=hi': 'hi-IN', '/listen?lang=en': 'hi-IN' }[req.url];
    if (!mode) return refuse('404 Not Found');
    if (origin !== req.headers.host) return refuse('403 Forbidden'); // other websites must not spend our credits
    if (!key) return refuse('503 Service Unavailable');
    const who = visitor(req);
    const open = [...wss.clients];
    if (open.length >= MAX_AT_ONCE || open.filter((b) => b.who === who).length >= MAX_AT_ONCE_EACH || !left(who)) return refuse('429 Too Many Requests');
    wss.handleUpgrade(req, socket, head, (browser) => {
      browser.who = who;
      spend(who, OPENING_SECONDS * BYTES_PER_SECOND);
      connect(browser, url(mode), key, pingMs, (bytes) => { spend(who, bytes); return left(who); });
    });
  });
}

function connect(browser, url, key, pingMs, spend) {
  const sarvam = new WebSocket(url, { headers: { 'api-subscription-key': key }, handshakeTimeout: 10000 });
  let bytes = 0;
  const close = () => { browser.close(); sarvam.close(); };
  const tooLong = () => { browser.close(4000, 'time limit'); sarvam.close(); }; // 4000 tells the app not to reconnect
  const limit = setTimeout(tooLong, MAX_SECONDS * 1000);
  let alive = true;
  browser.on('pong', () => { alive = true; });
  const ping = setInterval(() => {
    if (!alive) return browser.terminate();
    alive = false;
    browser.ping();
  }, pingMs);

  browser.on('message', (audio, isBinary) => {
    if (!isBinary) return browser.terminate(); // "bye" from public/mic.js: Render tells us about a normal hang-up about 10 s late, and until then it holds a place
    if (browser.readyState !== WebSocket.OPEN) return; // sound sent after we hang up must not use up the day
    bytes += audio.length;
    if (!spend(audio.length) || bytes > MAX_SECONDS * BYTES_PER_SECOND) return tooLong();
    if (sarvam.readyState === WebSocket.OPEN) sarvam.send(audio);
  });
  sarvam.on('message', (data) => {
    let event;
    try { event = JSON.parse(data) ?? {}; } catch { return console.error('Sarvam: unreadable message'); }
    if (event.event === 'session.begin') browser.send('{"ready":true}');
    else if (event.event === 'transcript.partial' || event.event === 'transcript.final') {
      browser.send(JSON.stringify({ text: event.text, final: event.event === 'transcript.final' }));
    } else if (event.event === 'error') console.error('Sarvam:', event.code, event.message); // never log what people say
  });
  for (const socket of [browser, sarvam]) {
    socket.on('error', (e) => console.error('listening:', e.message));
    socket.on('close', () => { clearTimeout(limit); clearInterval(ping); close(); });
  }
}
