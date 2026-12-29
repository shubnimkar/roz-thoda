// Turns public/mockups/<coach>-<move>.png (four poses side by side, 3:1) into public/art, and lists the finished moves.
// A move counts only when both coaches have it. Run: node scripts/make-art.mjs  (needs cwebp)
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { MOVES } from '../public/coach.js';
import { COACHES } from '../public/text.js';

const root = new URL('../public/', import.meta.url).pathname;
mkdirSync(`${root}art`, { recursive: true });
const done = [];
for (const id of Object.keys(MOVES)) {
  const all = Object.keys(COACHES).map((coach) => {
    const made = `${root}art/${coach}-${id}.webp`;
    const source = [id, id.replaceAll('_', '-')].map((name) => `${root}mockups/${coach}-${name}.png`).find(existsSync);
    if (!source) return existsSync(made);
    const png = readFileSync(source);
    const ratio = png.readUInt32BE(16) / png.readUInt32BE(20); // width and height in a PNG's header
    if (Math.abs(ratio - 3) > 0.05) { console.log(`SKIPPED ${source}: it is ${ratio.toFixed(2)}:1, not 3:1`); return false; }
    execFileSync('cwebp', ['-quiet', '-q', '82', '-resize', '2168', '724', source, '-o', made]);
    return true;
  });
  if (all.every(Boolean)) done.push(id);
}
writeFileSync(`${root}painted.js`, `// Moves with painted pictures in art/. Written by scripts/make-art.mjs\nexport const PAINTED = [${done.map((id) => `'${id}'`).join(', ')}];\n`);
console.log(`Painted: ${done.length} of ${Object.keys(MOVES).length}. Still to paint: ${Object.keys(MOVES).filter((id) => !done.includes(id)).join(', ')}`);
