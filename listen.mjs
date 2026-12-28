// Passes the microphone from the browser to Sarvam and the heard words back. The API key never leaves this server.
import { WebSocket, WebSocketServer } from 'ws';
import { LANGUAGES } from './public/languages.js';

const MAX_SECONDS = 15 * 60; // of audio in one session, Sarvam bills by audio length
const MAX_AT_ONCE = 10; // more hits Sarvam's own limit: 6 to 10 worked, 20 did not
const MAX_AT_ONCE_EACH = 6; // one Wi-Fi counts as one visitor, and a reconnect can overlap a connection that is still closing
// Seconds of audio per day. shortcut: counted in memory and reset by every restart, needs a database if that gets abused
const DAILY = { each: 2 * 60 * 60, total: 10 * 60 * 60 };
const OPENING_SECONDS = 5; // charged to the visitor for connecting, so opening and closing again and again is not free
const PING_MS = 20000; // a locked phone or lost network must not hold a place
const HERE_MS = 2000; // tells the app we are still there, see public/mic.js
const BACK_MS = 60000; // a connection lost for less than this is the same session going on
const MISSED = 2; // answers in a row that Sarvam may miss before we count it as frozen
const OPENINGS_A_MINUTE = 20; // for each visitor: reconnects and STT language changes, not question boundaries
const BYTES_PER_SECOND = 32000; // 16 kHz, 16-bit, mono

// Hindi mode also hears English and writes it in Hindi letters, faster than English mode does, see public/words.js
const MODES = {
  'hi-IN': ['रुको', 'रुकिए', 'स्टॉप', 'दर्द', 'घुटना', 'चक्कर'],
  'mr-IN': ['थांब', 'थांबा', 'स्टॉप', 'दुखतंय', 'गुडघा', 'चक्कर'],
  'bn-IN': ['থামুন', 'থামো', 'ব্যথা', 'হাঁটু', 'মাথা ঘুরছে', 'শ্বাসকষ্ট'],
  'te-IN': ['ఆపు', 'ఆపండి', 'నొప్పి', 'మోకాలు', 'తల తిరుగుతోంది', 'ఊపిరి'],
  'gu-IN': ['રોકો', 'થોભો', 'દુખાવો', 'ઘૂંટણ', 'ચક્કર', 'શ્વાસ'],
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

// Limits start again at midnight in India, wherever the server is
export const dayInIndia = (now = new Date()) => now.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

export function addListening(server, { url = sarvamUrl, key = process.env.SARVAM_API_KEY, visitor = visitorOf, daily = DAILY, pingMs = PING_MS, hereMs = HERE_MS, backMs = BACK_MS } = {}) {
  key = key?.trim(); // a line break in it would crash the server
  const wss = new WebSocketServer({ noServer: true, maxPayload: 16000 });
  let day = '';
  let total = 0; // bytes today
  let minute = 0;
  const opened = new Map(); // visitor to connections this minute
  const gone = new Map(); // visitor to when their last connection closed
  const each = new Map(); // visitor to bytes today, kept in memory only and never logged

  const most = daily.total * BYTES_PER_SECOND;
  // Once half of the day is gone, a visitor over a smaller share cannot start again, so that a few cannot use up the rest. Nobody is cut off in a session for it
  const left = (who, share = daily.each) => total < most && (each.get(who) ?? 0) < share * BYTES_PER_SECOND;
  const spend = (who, bytes, shared = bytes) => {
    for (const part of [0.5, 1]) if (total < most * part && total + shared >= most * part) console.error(`listening: ${part * 100}% of today's time is used`);
    total += shared;
    each.set(who, (each.get(who) ?? 0) + bytes);
  };

  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => {}); // without this, a visitor who hangs up early crashes the server
    const refuse = (status) => { socket.once('finish', socket.destroy); socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`); };
    const today = dayInIndia();
    if (day !== today) { day = today; total = 0; each.clear(); gone.clear(); }
    let origin;
    try { origin = new URL(req.headers.origin).host; } catch { /* no origin: refused below */ }
    const mode = Object.entries(LANGUAGES).find(([lang]) => req.url === `/listen?lang=${lang}`)?.[1].listening;
    if (!mode) return refuse('404 Not Found');
    if (origin !== req.headers.host) return refuse('403 Forbidden'); // other websites must not spend our credits
    if (!key) return refuse('503 Service Unavailable');
    const who = visitor(req);
    const open = [...wss.clients];
    const back = open.some((b) => b.who === who) || Date.now() - (gone.get(who) ?? 0) < backMs; // a dead connection can look open for a while
    const now = Math.floor(Date.now() / 60000);
    if (minute !== now) { minute = now; opened.clear(); }
    const openings = opened.get(who) ?? 0;
    if (open.length >= MAX_AT_ONCE || open.filter((b) => b.who === who).length >= MAX_AT_ONCE_EACH || openings >= OPENINGS_A_MINUTE || !left(who, total < most / 2 || back ? daily.each : daily.each / 6)) return refuse('429 Too Many Requests');
    wss.handleUpgrade(req, socket, head, (browser) => {
      browser.who = who;
      opened.set(who, openings + 1);
      browser.on('close', () => gone.set(who, Date.now()));
      spend(who, OPENING_SECONDS * BYTES_PER_SECOND, 0); // everyone's time is for sound only
      connect(browser, url(mode), key, { pingMs, hereMs }, (bytes) => { spend(who, bytes); return left(who); });
    });
  });
}

function connect(browser, url, key, { pingMs, hereMs }, spend) {
  const sarvam = new WebSocket(url, { headers: { 'api-subscription-key': key }, handshakeTimeout: 10000 });
  const begun = Date.now();
  let bytes = 0;
  let before = 0; // bytes at the last ping
  const close = () => { browser.close(); sarvam.close(); };
  const tooLong = () => { browser.close(4000, 'time limit'); sarvam.close(); }; // 4000 tells the app not to reconnect
  const limit = setTimeout(tooLong, MAX_SECONDS * 1000);
  let alive = true;
  browser.on('pong', () => { alive = true; });
  const ping = setInterval(() => {
    // The app sends sound all the time. Holding a place in silence keeps others out
    if (!alive || bytes - before < (pingMs / 4000) * BYTES_PER_SECOND) return browser.terminate();
    before = bytes;
    alive = false;
    browser.ping();
  }, pingMs);
  // Sarvam can freeze with the connection still open. Only once it has answered a ping do we know that silence means that
  let missed = -Infinity;
  sarvam.on('pong', () => { missed = 0; });
  const here = setInterval(() => {
    if (missed >= MISSED || sarvam.bufferedAmount > 2 * BYTES_PER_SECOND) { sarvam.terminate(); return browser.close(); } // the app says so, and connects again
    missed++;
    if (sarvam.readyState === WebSocket.OPEN) sarvam.ping();
    browser.send(JSON.stringify({ here: hereMs, got: bytes })); // got: so that the app sees when its sound is stuck on the way
  }, hereMs);

  browser.on('message', (audio, isBinary) => {
    if (!isBinary) return browser.terminate(); // "bye" from public/mic.js: Render tells us about a normal hang-up about 10 s late, and until then it holds a place
    if (browser.readyState !== WebSocket.OPEN) return; // sound sent after we hang up must not use up the day
    bytes += audio.length;
    if (!spend(audio.length) || bytes > MAX_SECONDS * BYTES_PER_SECOND || bytes > ((Date.now() - begun) / 1000 + 2) * BYTES_PER_SECOND) return tooLong(); // the last: faster than anyone can speak
    if (sarvam.readyState === WebSocket.OPEN) sarvam.send(audio);
  });
  sarvam.on('message', (data) => {
    let event;
    try { event = JSON.parse(data) ?? {}; } catch { return console.error('Sarvam: unreadable message'); }
    if (event.event === 'session.begin') browser.send('{"ready":true}');
    else if (event.event === 'vad.speech_start' || event.event === 'vad.speech_end') {
      // Empty text keeps already-open older clients compatible with this control message.
      const confidence = Number.isFinite(event.confidence) && event.confidence >= 0 && event.confidence <= 1 ? event.confidence : undefined;
      browser.send(JSON.stringify({ activity: event.event === 'vad.speech_start', confidence, text: '' }));
    }
    else if (event.event === 'transcript.partial' || event.event === 'transcript.final') {
      browser.send(JSON.stringify({ text: event.text, final: event.event === 'transcript.final' }));
    } else if (event.event === 'error') {
      console.error('Sarvam:', event.code); // never its message: that could contain what people say
      if (event.is_fatal) close(); // do not count on Sarvam hanging up: until we do, the app says it is listening
    }
  });
  for (const socket of [browser, sarvam]) {
    socket.on('error', (e) => console.error('listening:', e.message));
    socket.on('close', () => { clearTimeout(limit); clearInterval(ping); clearInterval(here); close(); });
  }
}
