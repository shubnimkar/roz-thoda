// Serves the app, the listening connection and today's plan.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { addListening } from './listen.mjs';
import { planning } from './plan.mjs';

const ROOT = fileURLToPath(new URL('./public/', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.mp3': 'audio/mpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png' };
const PORT = process.env.PORT ?? 3000;
const HOST = process.env.RENDER ? '0.0.0.0' : '127.0.0.1'; // this computer only, unless we are on Render
const HEADERS = {
  // wss: is spelled out because older Safari does not count it as 'self'
  'Content-Security-Policy': "default-src 'self'; connect-src 'self' wss:; img-src 'self' data:; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'Permissions-Policy': 'microphone=(self), camera=(), geolocation=()',
  'Referrer-Policy': 'no-referrer',
  'Strict-Transport-Security': 'max-age=31536000', // browsers ignore it on http://localhost
  'X-Content-Type-Options': 'nosniff',
};

const plan = planning();
const interpret = planning({ conversation: true });
const server = createServer(async (req, res) => {
  for (const [name, value] of Object.entries(HEADERS)) res.setHeader(name, value);
  if (req.url === '/plan') return plan(req, res);
  if (req.url === '/interpret') return interpret(req, res);
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = join(ROOT, normalize(path.endsWith('/') ? `${path}index.html` : path));
    if (!file.startsWith(ROOT)) throw new Error('outside public');
    // A second visit asks if the file changed, and gets a short "no" instead of the whole file
    const { size, mtimeMs } = await stat(file);
    const tag = `"${size.toString(36)}-${Math.floor(mtimeMs).toString(36)}"`;
    res.setHeader('ETag', tag);
    // The coach's voice is most of the download. For a day only, because a line can be recorded again
    if (file.startsWith(join(ROOT, 'voice') + '/')) res.setHeader('Cache-Control', 'max-age=86400');
    else res.setHeader('Cache-Control', 'no-cache');
    if (req.headers['if-none-match']?.replace(/^W\//, '') === tag) return res.writeHead(304).end();
    const body = await readFile(file);
    // Safari plays sound only from a server that can give a part of it
    res.setHeader('Accept-Ranges', 'bytes');
    const [, from, to] = req.headers.range?.match(/^bytes=(\d*)-(\d*)$/) ?? [];
    if (from || to) {
      const start = from ? Number(from) : Math.max(0, size - Number(to));
      const end = from && to ? Math.min(Number(to), size - 1) : size - 1;
      if (start > end) return res.writeHead(416, { 'Content-Range': `bytes */${size}` }).end();
      return res.writeHead(206, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Content-Range': `bytes ${start}-${end}/${size}` }).end(body.subarray(start, end + 1));
    }
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
});
addListening(server);
server.listen(PORT, HOST, () => console.log(`Roz Thoda is at http://localhost:${PORT}`));
