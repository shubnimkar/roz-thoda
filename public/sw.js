// Keeps the app usable with no internet. The network is always asked first, so a new deploy is never held back.
const CACHE = 'roz-thoda';
// The program. Pictures and voice are kept as they are used: all of them would be over 100 MB
const SHELL = [
  '/', 'style.css', 'boot.js', 'app.js', 'change.js', 'coach.js', 'figure.js', 'languages.js', 'memory.js', 'mic.js', 'mic-worklet.js',
  'movement-highlight.js', 'painted.js', 'planner.js', 'profiles.js', 'replies.js', 'safety.js', 'speech-detector.js', 'speech-gate.js',
  'text.js', 'text-bn-te.js', 'text-gu.js', 'voice-echo.js', 'voice-lengths.js', 'words.js', 'echo.json', 'lines.json',
  'manifest.json', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'privacy.html', 'terms.html', 'legal.css',
  'welcome.html', 'welcome.css', 'welcome.js',
];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

// Safari asks for sound in parts, and the cache holds only whole files
async function part(response, range) {
  const [, from, to] = range?.match(/^bytes=(\d*)-(\d*)$/) ?? [];
  if (!(from || to) || response.status !== 200) return response;
  const all = await response.arrayBuffer();
  const size = all.byteLength;
  const start = from ? Number(from) : Math.max(0, size - Number(to));
  const end = from && to ? Math.min(Number(to), size - 1) : size - 1;
  if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  const headers = new Headers(response.headers);
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  headers.set('Content-Length', end - start + 1);
  return new Response(all.slice(start, end + 1), { status: 206, headers });
}

async function answer(request, event) {
  const cache = await caches.open(CACHE);
  const key = request.url.split('?')[0]; // one copy of each file: a voice line recorded again replaces the old one
  const kept = await cache.match(key);
  const range = request.headers.get('range');
  // A weak signal can leave a request hanging, so a kept copy gets its turn if nothing answers in 8 seconds.
  // Once the answer has started, a slow download is left to finish
  const slow = new AbortController();
  const timer = kept && setTimeout(() => slow.abort(), 8000);
  try {
    const fresh = await fetch(request.url, { signal: slow.signal });
    if (fresh.status >= 500 && kept) return part(kept, range);
    // A download that breaks off, or a full phone, leaves the old copy where it was
    if (fresh.status === 200) event.waitUntil(cache.put(key, fresh.clone()).catch(() => {}));
    return part(fresh, range);
  } catch (error) {
    if (kept) return part(kept, range);
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

self.addEventListener('fetch', (e) => {
  const { request } = e;
  // Plans and listening need the server, and what the user said is never kept
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  e.respondWith(answer(request, e));
});
