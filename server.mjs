// Serves the app and the listening connection. shortcut: this computer only, until the live link.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { addListening } from './listen.mjs';

const ROOT = fileURLToPath(new URL('./public/', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.mp3': 'audio/mpeg' };
const PORT = process.env.PORT ?? 3000;

const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = join(ROOT, normalize(path.endsWith('/') ? `${path}index.html` : path));
    if (!file.startsWith(ROOT)) throw new Error('outside public');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
});
addListening(server);
server.listen(PORT, '127.0.0.1', () => console.log(`Roz Thoda is at http://localhost:${PORT}`));
