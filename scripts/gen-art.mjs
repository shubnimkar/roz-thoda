// Paints the coach pictures with Gemini, from the prompts in docs/art-prompts.md. Costs money for every picture.
//   node --env-file=.env scripts/gen-art.mjs supported_march     one move, both coaches
//   node --env-file=.env scripts/gen-art.mjs                     every picture that is still missing
// It writes public/mockups/<coach>-<move>.png and never paints over one: delete a bad picture to try it again.
// Look at them, then run node scripts/make-art.mjs to switch them on. Needs ffmpeg
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';

const root = new URL('..', import.meta.url).pathname;
const key = process.env.GEMINI_API_KEY;
if (!key) throw new Error('Put GEMINI_API_KEY=your-key in .env, then run with node --env-file=.env');
const prompts = [...readFileSync(`${root}docs/art-prompts.md`, 'utf8').matchAll(/^## .*\(`(\w+)`\)\n\n```\n([\s\S]*?)\n```/gm)];
const wanted = process.argv.slice(2);
const unknown = wanted.filter((id) => !prompts.some(([, known]) => known === id));
if (unknown.length) throw new Error(`No prompt for ${unknown.join(', ')}`);

for (const [, id, prompt] of prompts.filter(([, id]) => !wanted.length || wanted.includes(id))) {
  for (const coach of ['aparna', 'shubh']) {
    const out = `${root}public/mockups/${coach}-${id}.png`;
    if (existsSync(out)) continue;
    console.log(`painting ${coach} ${id}`);
    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json', 'Api-Revision': '2026-05-20' },
      body: JSON.stringify({
        model: 'gemini-nano-banana-3',
        input: [
          { type: 'image', mime_type: 'image/png', data: readFileSync(`${root}public/mockups/${coach}-shoulder-roll.png`).toString('base64') },
          { type: 'text', text: prompt.replace('One 3:1 image', 'One wide image') },
        ],
        response_format: { type: 'image', background: 'transparent', mime_type: 'image/png', aspect_ratio: '21:9', image_size: '2K' },
      }),
      signal: AbortSignal.timeout(300_000),
    });
    // A wrong key or a used-up quota would fail all the others too
    if (!response.ok) throw new Error(`Gemini ${response.status}: ${(await response.text()).slice(0, 500)}`);
    const image = (await response.json()).steps?.filter((s) => s.type === 'model_output').flatMap((s) => s.content).find((c) => c.type === 'image');
    if (!image) { console.log('  no picture came back, run again to retry'); continue; }
    const raw = `${out}.raw.png`;
    writeFileSync(raw, Buffer.from(image.data, 'base64'));
    // Gemini has no 3:1, so each of the four panels gets see-through margins until it is 3:4
    const panel = (i) => `[0]format=rgba,crop=floor(iw/4):ih:${i}*floor(iw/4):0,scale=-2:724,pad='max(iw,542)':724:(ow-iw)/2:0:color=black@0,crop=542:724[p${i}]`;
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-filter_complex', `${[0, 1, 2, 3].map(panel).join(';')};[p0][p1][p2][p3]hstack=4`, '-frames:v', '1', out]);
    unlinkSync(raw);
  }
}
console.log('Done. Look at the new pictures in public/mockups, then run node scripts/make-art.mjs');
