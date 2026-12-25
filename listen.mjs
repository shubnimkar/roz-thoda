// Passes the microphone from the browser to Sarvam and the heard words back. The API key never leaves this server.
import { WebSocket, WebSocketServer } from 'ws';

const MAX_SECONDS = 15 * 60; // of audio in one session, Sarvam bills by audio length
const MAX_AT_ONCE = 5;
const MAX_PER_DAY = 40; // shortcut: counted in memory and reset by a restart, add a per-visitor limit with the live link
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

export function addListening(server, { url = sarvamUrl, key = process.env.SARVAM_API_KEY } = {}) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 16000 });
  let day = '';
  let used = 0;

  server.on('upgrade', (req, socket, head) => {
    const refuse = (status) => socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\n\r\n`);
    const today = new Date().toDateString();
    if (day !== today) { day = today; used = 0; }
    let origin;
    try { origin = new URL(req.headers.origin).host; } catch { /* no origin: refused below */ }
    const mode = { '/listen?lang=mr': 'mr-IN', '/listen?lang=hi': 'hi-IN', '/listen?lang=en': 'hi-IN' }[req.url];
    if (!mode) return refuse('404 Not Found');
    if (origin !== req.headers.host) return refuse('403 Forbidden'); // other websites must not spend our credits
    if (!key) return refuse('503 Service Unavailable');
    if (wss.clients.size >= MAX_AT_ONCE || used >= MAX_PER_DAY) return refuse('429 Too Many Requests');
    used++;
    wss.handleUpgrade(req, socket, head, (browser) => connect(browser, url(mode), key));
  });
}

function connect(browser, url, key) {
  const sarvam = new WebSocket(url, { headers: { 'api-subscription-key': key } });
  let bytes = 0;
  const close = () => { browser.close(); sarvam.close(); };
  const tooLong = () => { browser.close(4000, 'time limit'); sarvam.close(); }; // 4000 tells the app not to reconnect
  const limit = setTimeout(tooLong, MAX_SECONDS * 1000);

  browser.on('message', (audio, isBinary) => {
    if (!isBinary) return;
    bytes += audio.length;
    if (bytes > MAX_SECONDS * BYTES_PER_SECOND) return tooLong();
    if (sarvam.readyState === WebSocket.OPEN) sarvam.send(audio);
  });
  sarvam.on('message', (data) => {
    const event = JSON.parse(data);
    if (event.event === 'session.begin') browser.send('{"ready":true}');
    else if (event.event === 'transcript.partial' || event.event === 'transcript.final') {
      browser.send(JSON.stringify({ text: event.text, final: event.event === 'transcript.final' }));
    } else if (event.event === 'error') console.error('Sarvam:', event.code, event.message); // never log what people say
  });
  for (const socket of [browser, sarvam]) {
    socket.on('error', (e) => console.error('listening:', e.message));
    socket.on('close', () => { clearTimeout(limit); close(); });
  }
}
