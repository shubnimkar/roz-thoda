import { readFileSync } from 'node:fs';
import { flow, eq } from './lib.mjs';
import { MOVES } from '../public/coach.js';
import { LANGUAGE_CODES } from '../public/languages.js';

const lines = JSON.parse(readFileSync(new URL('../public/lines.json', import.meta.url), 'utf8'));

flow('catalogue: quiet with unavailable recordings still fits three minutes', { noVoice: true, noisy: true, speed: 20 }, async (p) => {
  await p.enter(false); await p.until('ask');
  for (const label of ['Short on time', 'Must be quiet']) await p.locator('.chips label', { hasText: label }).click();
  await p.press(0); await p.until('plan'); await p.press(0); await p.until('moving');
  await p.until('done', 10000);
  eq('quiet never schedules audio', await p.evaluate(() => window.scheduled), 0);
});

// Each movement uses the real app, recordings, count clock, renderer and pause/resume controls.
for (const [i, id] of Object.keys(MOVES).entries()) {
  const lang = LANGUAGE_CODES[i % LANGUAGE_CODES.length];
  flow(`catalogue: ${id} ${lang}`, { moves: [id], lang, coach: i % 2 ? 'shubh' : 'aparna', speed: 4, size: i % 2 ? { width: 740, height: 360 } : { width: 390, height: 844 } }, async (p) => {
    await p.enter(false); await p.until('ask'); await p.press(0); await p.until('plan');
    eq('one exercise', await p.locator('#list ol li').count(), 1);
    await p.press(0); await p.until('moving');
    await p.waitForFunction(() => document.querySelector('main').classList.contains('counting'), null, { timeout: 15000 });
    const name = lines[id][lang].replace(/[.।]$/, '');
    eq('exercise named', (await p.locator('#step').textContent()).includes(name), true);
    // Each move uses a painted sprite when its pair of coach images is available.
    eq('finite drawing', await p.evaluate(async () => {
      if (!document.querySelector('main.painted')) { const el = document.querySelector('#figure'); return !/NaN|Infinity|undefined/.test(el.innerHTML) && el.getBBox().width > 0; }
      const image = document.querySelector('#art image');
      return (await fetch(image.getAttribute('href'))).ok && image.getAttribute('x') !== null && document.querySelector('#art').getBoundingClientRect().height > 0;
    }), true);
    eq('stop visible', await p.locator('#actions button').first().evaluate((el) => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1; }), true);
    await p.press(0); await p.until('paused'); await p.press(0); await p.until('moving');
    eq('resumed', await p.screen(), 'moving');
  });
}

for (const [lang, chips] of [['en', ['Must stay seated', 'Tired or no mood']], ['hi', []], ['mr', []], ['bn', []], ['te', []], ['gu', []]]) {
  flow(`catalogue: real planner ${lang}`, { lang }, async (p) => {
    await p.enter(false); await p.until('ask');
    for (const label of chips) await p.locator('.chips label', { hasText: label }).click();
    await p.press(0); await p.until('plan');
    const names = (await p.locator('#list ol li').allTextContents()).map(name => name.replace(/\u2011/g, '-')); // typography may keep a compound word on one line
    eq('nonempty real selection', names.length > 0, true);
    eq('all selections known', names.every((name) => Object.keys(MOVES).some((id) => name.includes(lines[id][lang].replace(/[.।]$/, '')))), true);
    if (chips.length) eq('only seated easy', names.every((name) => Object.entries(MOVES).some(([id, move]) => move.at === 'seat' && !move.effort && name.includes(lines[id][lang].replace(/[.।]$/, '')))), true);
    await p.press(0); await p.until('moving'); await p.waitForTimeout(600); await p.press(0); await p.until('paused');
  });
}
