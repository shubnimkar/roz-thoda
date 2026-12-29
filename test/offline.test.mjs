import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { runInNewContext } from 'node:vm';

const root = new URL('../public/', import.meta.url);

test('every program file of the app is kept for offline use', () => {
  const sw = readFileSync(new URL('sw.js', root), 'utf8');
  const kept = sw.match(/const SHELL = \[([\s\S]*?)\]/)[1].match(/'[^']+'/g).map((s) => s.slice(1, -1).split('?')[0]);
  const files = readdirSync(root).filter((f) => /\.(html|js|css|json|svg|png)$/.test(f) && f !== 'sw.js' && f !== 'index.html');
  assert.deepEqual([...kept].sort(), ['/', ...files].sort());
});

// The worker's answer() with a real network and a cache in memory
async function worker(t, handle) {
  const server = createServer(handle).listen(0);
  t.after(() => { server.close(); server.closeAllConnections(); });
  await once(server, 'listening');
  const base = `http://localhost:${server.address().port}/`;
  const kept = new Map();
  const at = (url, o) => (o?.ignoreSearch ? String(url).split('?')[0] : String(url));
  const find = (url, o) => [...kept.keys()].filter((k) => at(k, o) === at(url, o));
  const cache = {
    match: async (url, o) => kept.has(find(url, o)[0]) ? new Response(kept.get(find(url, o)[0])) : undefined,
    delete: async (url, o) => find(url, o).forEach((k) => kept.delete(k)),
    put: async (url, response) => { kept.set(String(url), await response.arrayBuffer()); },
  };
  const scope = { self: { addEventListener() {}, location: new URL(base) }, caches: { open: async () => cache }, fetch, Response, Headers, URL, AbortSignal, AbortController, setTimeout, clearTimeout };
  runInNewContext(`${readFileSync(new URL('sw.js', root), 'utf8')};globalThis.answer = answer;`, scope);
  const ask = async (path) => {
    const later = [];
    const response = await scope.answer(new Request(base + path), { waitUntil: (p) => later.push(p) });
    const text = await response.text();
    await Promise.all(later);
    return text;
  };
  return ask;
}

test('a slow download is not cut off once it has started', { timeout: 20000 }, async (t) => {
  let slow = false;
  const ask = await worker(t, (req, res) => {
    res.writeHead(200);
    if (!slow) return res.end('old');
    res.write('ne');
    setTimeout(() => res.end('w'), 9000);
  });
  await ask('a.js'); slow = true;
  assert.equal(await ask('a.js'), 'new');
});

test('a download that breaks off does not lose the kept copy', { timeout: 20000 }, async (t) => {
  let how = 'whole';
  const ask = await worker(t, (req, res) => {
    if (how === 'gone') return res.socket.destroy();
    res.writeHead(200, { 'Content-Length': 3 });
    if (how === 'whole') return res.end('old');
    res.write('n', () => setTimeout(() => res.socket.destroy(), 50));
  });
  await ask('a.js?v=1'); how = 'broken';
  await ask('a.js?v=2').catch(() => {}); how = 'gone';
  assert.equal(await ask('a.js?v=2'), 'old');
});
