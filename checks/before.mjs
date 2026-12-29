import { L, day, eq, flow, labels, last, note, played, resting, tell, toAsk } from './lib.mjs';
import { readFileSync } from 'node:fs';
import { MOVES, fitsEquipment } from '../public/coach.js';
import { allowedMoves } from '../public/safety.js';

const lines = JSON.parse(readFileSync(new URL('../public/lines.json', import.meta.url), 'utf8'));
const safePlan = async (p, options) => {
  const allowed = allowedMoves(Object.keys(MOVES), options).filter((id) => fitsEquipment(id, options)).map((id) => lines[id].en.replace(/[.।]$/, '').replace(/-/g, '\u2011'));
  const shown = await p.locator('#list ol li').allTextContents();
  return shown.length > 0 && shown.every((name) => allowed.includes(name));
};

const asksWhere = (p) => p.waitForFunction(() => document.querySelector('main').dataset.status === 'whereSore' && window.ws, null, { timeout: 7000 });
flow('a name is asked once, before the first session', { noName: true }, async (p) => {
  await p.press(1); await p.until('name');
  await p.press(0); eq('empty is not accepted', await p.screen(), 'name');
  await p.locator('#list .name').fill('  Asha '); await p.locator('#list .name').press('Enter'); await p.until('check');
  eq('saved', await p.evaluate(() => JSON.parse(localStorage.profiles)[0].name), 'Asha');
  eq('in the top bar', await p.locator('#who').textContent(), 'Asha');
});
flow('profiles keep separate health and rest memory', {}, async (p) => {
  await p.profile();
  const original = await p.evaluate(() => localStorage.health);
  p.once('dialog', (dialog) => dialog.accept('Second person'));
  await Promise.all([p.waitForNavigation({ waitUntil: 'domcontentloaded' }), p.getByRole('button', { name: 'Add profile' }).click()]);
  await p.profile();
  eq('new profile starts without old health answers', await p.evaluate(() => localStorage.health ?? null), null);
  eq('profile screen opened', await p.screen(), 'profile');
  await p.evaluate(() => { localStorage.health = 'second answer'; localStorage.rest = 'second rest'; });
  await p.waitForFunction(() => !document.querySelector('main').inert);
  eq('profile still shown', await p.screen(), 'profile');
  eq('switch control found', await p.locator('input[name=person][value=default]').count(), 1);
  await Promise.all([p.waitForNavigation({ waitUntil: 'domcontentloaded' }), p.evaluate(() => { const input = document.querySelector('input[name=person][value=default]'); input.checked = true; input.dispatchEvent(new Event('change', { bubbles: true })); })]);
  eq('original health returns', await p.evaluate(() => localStorage.health), original);
  eq('other rest does not carry over', await p.evaluate(() => localStorage.rest ?? null), null);
});
flow('mic stays open during the question; answer sent once after a pause; start by voice', { lang: 'hi', long: 'ask', plan: () => L({ tired: true }, { tired: '<img src=x onerror=alert(1)>थक गया' }) }, async (p) => {
  await p.enter(); await p.until('ask'); eq('mic open during question', await p.evaluate(() => !!window.ws && window.micLive === 1), true); // not "never asked": on a slow computer it was open on the screen before
  await p.on2(); eq('listening during question', (await p.ear()).includes('माइक'), true);
  await p.on2(); await p.evaluate(async () => {
    window.hear('बहुत', false); window.hear('बहुत थक', true);
    await new Promise((resolve) => setTimeout(resolve, 300)); window.hear('गया हूँ', true);
  });
  await p.waitForTimeout(300); eq('not sent early', p.asked, []);
  await p.until('plan'); eq('sent once, joined', p.asked, ['बहुत थक गया हूँ']);
  eq('quote is text', await p.locator('#list q').allTextContents(), ['<img src=x onerror=alert(1)>थक गया']);
  await p.hear('शुरू करो'); await p.until('moving'); eq('start interrupts plan narration', await p.screen(), 'moving'); await p.waitForTimeout(300); eq('scheduled voice', await p.evaluate(() => window.scheduled > 5), true);
  await p.snap('x-moving'); await p.hear('थोड़ा धीरे'); await p.hear('रुको'); await p.until('paused'); await p.hear('चलो'); await p.until('moving');
});
flow('danger and dizzy on ask, at once and while thinking', { plan: () => ({ ...L({ tired: true }), delay: 1500 }) }, async (p) => {
  await toAsk(p); await p.hear('आई एम टायर्ड'); await p.waitForFunction(() => document.querySelector('#ear').className === 'thinking'); await p.snap('x-thinking');
  await p.hear('चेस्ट पेन', false); await p.until('help', 1500); await p.waitForTimeout(2000); eq('stays on help', await p.screen(), 'help');
  eq('help remains interruptible', await p.evaluate(() => window.micLive), 1);
  await p.press(1); await p.until('check'); await p.press(0); await p.until('ask'); await p.on2(); await p.hear('चक्कर आ रहा है', false); await p.until('dizzy', 1500);
});
for (const [why, plan] of [['502', () => ({ status: 502, limits: {} })], ['timeout', () => ({ ...L({}), delay: 9000 })], ['empty', () => L({})]])
  flow('plan ' + why, { plan, noisy: true }, async (p) => {
    const want = why === 'empty' ? 'retry' : 'failed';
    await toAsk(p); await p.hear('ब्ला ब्ला'); await p.waitForFunction((want) => document.querySelector('main').dataset.status === want && window.ws, want, { timeout: 14000 });
    eq('stays', [await p.screen(), await p.ear()], ['ask', why === 'empty' ? "I didn't get that. Say it another way, or tap what fits." : "I can't work that out right now. Tap what fits."]);
    await p.hear('माय नी हर्ट्स'); if (why === 'timeout') { await p.waitForTimeout(1500); await p.waitForFunction((want) => document.querySelector('main').dataset.status === want, want, { timeout: 12000 }); await p.waitForTimeout(600); } else await p.waitForTimeout(1800);
    if (why !== 'empty') eq('leg kept', await p.locator('input[value=soreLeg]').isChecked(), true);
    if (why !== 'empty') await p.press(0); await p.until('plan'); await p.snap('x-plan-' + why);
    if (why === 'empty') return;
    eq('no leg moves, all seated', await safePlan(p, { sore: ['leg'], seatedOnly: true }), true);
  });
flow('nothing / everything hurts / knee', { plan: () => L({}) }, async (p) => {
  await toAsk(p); await p.hear('सब दर्द कर रहा है'); await p.waitForFunction(() => document.querySelector('main').dataset.status === 'whereSore' && window.ws); await p.snap('x-where');
  await p.hear('घुटना'); await p.until('plan'); eq('why', await p.locator('#list ul li').allTextContents(), ["We'll rest that leg."]);
  await p.hear('गर्दन, हाथ और पीठ में दर्द है'); await p.waitForFunction(() => document.querySelector('#title').textContent.startsWith('Rest is fine')); await p.snap('x-rest'); // standing moves need support a sore leg cannot use, and no seated move spares the neck too
  eq('no session, still listening', await p.evaluate(() => window.micLive), 1);
  await p.press(1); await p.until('ask'); eq('kept', await p.locator('input:checked').evaluateAll((x) => x.map((y) => y.value)), ['soreLeg', 'soreArm', 'soreBack', 'soreNeck']);
  for (const place of ['Leg', 'Arm', 'Back', 'Neck']) { await p.waitForFunction(() => !document.querySelector('main').inert); await p.locator('.chips label', { hasText: place }).click(); await p.until('followup'); await p.press(0); await p.until('ask'); } // said aloud, so "better" is asked for
  eq('label', await p.locator('#actions button').first().textContent(), 'Nothing today, just start');
  await p.on2(); await p.hear('कुछ नहीं'); await p.until('plan'); await p.snap('x-plan-full'); eq('only light because it just got better', await p.locator('#list ul li').allTextContents(), ['Gentle and short today.']);
});
flow('no mic, chips, no chair, ill', { mic: 'deny' }, async (p) => {
  await p.enter(false); await p.until('ask'); await p.snap('x-nomic'); eq('never asked', await p.evaluate(() => window.micAsked ?? 0), 0);
  await p.locator('.chips label', { hasText: 'No chair' }).click(); await p.locator('.chips label', { hasText: 'No free wall' }).click(); await p.press(0); await p.until('plan'); await p.snap('x-nochair'); eq('title', await p.title(), 'Here is what fits today');
  eq('nonempty plan needs no chair or wall', await safePlan(p, { noChair: true, noWall: true }), true); eq('can start', (await labels(p))[0], 'Start');
  await p.press(1); await p.until('ask'); await p.locator('.chips label', { hasText: 'Feeling ill' }).click(); await p.press(0); await p.until('plan'); await p.snap('x-ill');
  await p.press(0); await p.until('home'); eq('rest day', await p.title(), 'Rest is fine too. See you tomorrow'); eq('no way to start', await p.locator('#actions button').allTextContents(), ['Get help', 'I pressed this by mistake']);
});
flow('mic refused', { mic: 'deny' }, async (p) => { await p.enter(); await p.until('ask'); await p.waitForTimeout(1200); eq('ear', await p.ear(), "I can't hear you. Use the buttons."); await p.press(0); await p.until('plan'); await p.press(0); await p.until('moving'); });
flow('leaving during the mic question, and again', { mic: 'slow' }, async (p) => {
  await p.enter(); await p.until('ask'); await p.waitForFunction(() => window.grant); await p.press(1); await p.until('home'); await p.evaluate(() => window.grant()); await p.waitForTimeout(500); await p.waitForFunction(() => !window.micLive && !window.ws, null, { timeout: 5000 }).catch(() => {}); eq('no mic at home', await p.evaluate(() => [window.micLive, !!window.ws]), [0, false]);
});
flow('missing clip on ask', { missing: ['ask'] }, async (p) => { await toAsk(p); });
flow('tired, change, untick', {}, async (p) => {
  await toAsk(p); await p.locator('.chips label', { hasText: 'Tired' }).click(); await p.press(0); await p.until('plan'); eq('tired', await p.locator('#list ul li').allTextContents(), ['Gentle and short today.']);
  await p.press(1); await p.until('ask'); await p.locator('.chips label', { hasText: 'Tired' }).click(); await p.press(0); await p.until('plan'); eq('gone', await p.locator('#list ul').count(), 0);
});
flow('danger while the voice loads', {}, async (p) => {
  let go; const gate = new Promise((r) => { go = r; });
  await p.route('**/voice/**', async (r) => { await gate; await r.continue().catch(() => {}); });
  await toAsk(p); await p.press(0); await p.until('plan'); await p.press(0); await p.waitForTimeout(200); await p.hear('सीने में दर्द'); await p.until('help'); go(); await p.waitForTimeout(1500); eq('stays on help', await p.screen(), 'help');
});
flow('followup: better, sore, unclear', { last: { day: day(3), moves: ['neck_turn'], sore: [{ place: 'leg', part: 'knee' }, { place: 'back', part: 'back' }, { place: 'arm', part: 'arm' }] } }, async (p) => {
  await p.enter(); await p.until('followup'); eq('title', await p.title(), 'Last time we rested your knee. How is it today?'); await p.on2(); await p.hear('अब ठीक है');
  await p.waitForFunction(() => document.querySelector('#title').textContent.includes('back')); eq('knee gone', (await last(p)).sore.map((s) => s.part), ['back', 'arm']);
  await p.on2(); await p.hear('आज मौसम सुहाना'); await p.waitForTimeout(1800); eq('unclear keeps the back question', (await p.title()).includes('back'), true); await p.on2(); await p.hear('still sore'); await p.waitForFunction(() => document.querySelector('#title').textContent.includes('arm')); await p.press(1); await p.until('ask');
  eq('resting', await p.locator('#list :checked').evaluateAll((x) => x.map((y) => y.value)), ['soreArm', 'soreBack']); await p.snap('x-locked');
  await p.press(0); await p.until('plan'); eq('why, and lighter because the knee is only just better', await p.locator('#list ul li').allTextContents(), ['Gentle and short today.', "We'll rest that arm.", "We'll rest your back."]);
});
flow('corrupt memory', { last: '{"day":5,' }, async (p) => { await p.enter(); await p.until('ask'); });
flow('knee pain by voice, go on seated, finish, reload', { moves: ['seated_march', 'neck_turn'] }, async (p) => {
  await toAsk(p); await p.press(0); await p.until('plan'); await p.press(0); await p.until('moving'); await p.waitForTimeout(500);
  await p.hear('माझा गुडघा दुख', false); await p.until('paused', 300); await p.hear('माझा गुडघा दुखतोय'); await p.until('eased'); await p.snap('x-eased'); const l = await last(p); eq('saved', [l.day, l.sore, l.moves.length], [day(0), [{ place: 'leg', part: 'knee' }], 0]); // stopped before the first full count, so no move was done
  await p.press(0); await p.until('moving'); await p.waitForTimeout(500); await p.press(0); await p.until('paused'); await p.press(await p.locator('#actions button').count() - 1); await p.until('done'); eq('still knee', (await last(p)).sore, [{ place: 'leg', part: 'knee' }]);
  await p.reload(); await p.waitForTimeout(500); await p.enter(); await p.until('ask'); eq('no question today, leg rested', await p.locator('input[value=soreLeg]').isChecked(), true);
});
flow('dizzy after knee pain still asks next day', {}, async (p) => {
  await toAsk(p); await p.press(0); await p.until('plan'); await p.press(0); await p.until('moving'); await p.waitForTimeout(400); await p.hear('घुटने में दर्द है'); await p.until('eased'); await p.hear('चक्कर', false); await p.until('dizzy', 1500);
  await p.evaluate((d) => { localStorage.last = JSON.stringify({ ...JSON.parse(localStorage.last), day: d }); delete localStorage.rest; }, day(1)); await p.reload(); await p.waitForTimeout(500); await p.press(1); await p.until('health'); await p.press(0); await p.until('check'); await p.press(0); await p.until('followup'); eq('asks', await p.title(), 'Yesterday we rested your knee. How is it today?');
});
flow('re: everything hurts then start', { plan: () => L({}) }, async (p) => {
  await toAsk(p); await p.hear('सब दर्द कर रहा है'); await asksWhere(p); await p.hear('शुरू करो'); await p.waitForTimeout(1900); eq('still asks', [await p.screen(), (await labels(p))[0]], ['ask', 'Somewhere else, or all over']);
});
flow('re: known knee answers which part', { plan: () => L({}), last: { day: day(0), moves: [], sore: [{ place: 'leg', part: 'knee' }] } }, async (p) => {
  await toAsk(p); await p.hear('सब दर्द कर रहा है'); await asksWhere(p); await p.hear('घुटना'); await p.until('plan');
});
flow('re: double tap on resume', {}, async (p) => {
  await toAsk(p); await p.press(0); await p.until('plan'); await p.press(0); await p.until('moving'); await p.waitForTimeout(500); await p.hear('रुको'); await p.until('paused'); await p.waitForTimeout(500);
  await p.locator('#actions button').first().dblclick(); await p.waitForTimeout(900); eq('moving', await p.screen(), 'moving');
});
flow('re: go then stop', {}, async (p) => {
  await toAsk(p); await p.press(0); await p.until('plan'); await p.press(0); await p.until('moving'); await p.waitForTimeout(500); await p.hear('रुको'); await p.until('paused');
  await p.evaluate(() => { const r = AudioContext.prototype.resume; AudioContext.prototype.resume = async function () { await new Promise((x) => setTimeout(x, 300)); return r.call(this); }; }); await p.waitForTimeout(500);
  await p.hear('चलो'); await p.hear('रुको'); await p.waitForTimeout(900); eq('stays', await p.screen(), 'paused'); await p.hear('चलो'); await p.until('moving');
});
flow('re: server down and the word start', { noisy: true, plan: () => ({ status: 502, json: {} }) }, async (p) => {
  await toAsk(p); await p.hear('मीटिंग स्टार्ट होने वाली है, बैठे रहना है'); await p.waitForTimeout(2000); eq('no plan', await p.screen(), 'ask'); await p.hear('शुरू करो'); await p.until('plan');
});
flow('seven: start without sound', {}, async (p) => {
  await p.locator('#actions button', { hasText: 'Start without sound' }).click(); await p.until('check'); await p.press(0); await p.until('ask'); await p.on2();
  eq('nothing spoken', await p.evaluate(() => window.played), []); eq('quiet is on', await p.locator('input[value=quiet]').isChecked(), true);
  await p.press(0); await p.until('plan'); await p.press(0); await p.until('moving'); await p.waitForTimeout(700); eq('no sound', await p.evaluate(() => [window.played.length, window.scheduled]), [0, 0]);
  await p.hear('सीने में दर्द है'); await p.until('help'); await p.waitForTimeout(300); eq('help is still spoken', await p.evaluate(() => window.played), ['help']);
});
flow('seven: sound is back after home', {}, async (p) => {
  await p.locator('#actions button', { hasText: 'Start without sound' }).click(); await p.until('check'); await p.press(0); await p.until('ask'); await p.waitForTimeout(600); await p.locator('#actions button', { hasText: 'Go back' }).click(); await p.until('home');
  await p.press(0); await p.until('check'); await p.waitForTimeout(300); eq('spoken', await p.evaluate(() => window.played), ['safety_check']);
});
flow('seven: only feeling ill', {}, async (p) => {
  await p.press(0); await p.until('check'); await p.waitForTimeout(600); await p.locator('#actions button', { hasText: 'Only feeling ill' }).click(); await p.until('home');
  eq('rest, not help', await p.title(), 'Rest is fine too. See you tomorrow'); eq('note', await p.locator('#note').textContent(), 'No more exercise today. If you feel worse, speak to a doctor.');
  await p.reload(); await p.waitForTimeout(500); eq('kept today', await p.title(), 'Rest is fine too. See you tomorrow');
  await p.press(1); await p.until('check'); await p.waitForTimeout(600); await p.locator('#actions button', { hasText: 'Yes: chest pain' }).click(); await p.until('help');
});
flow('seven: own words in English', { plan: () => ({ limits: { minutes: 3, clothes: true, tired: true }, quotes: { minutes: 'Meeting in five minutes', clothes: 'ऑफिस क्लोथ्स' } }) }, async (p) => {
  await toAsk(p); await p.hear('मीटिंग इन फाइव मिनट्स'); await p.until('plan'); const q = await p.locator('#list q').allTextContents(); eq('no Hindi letters', q.every((x) => !/[\u0900-\u097F]/.test(x)), true); eq('reasons', (await p.locator('#list ul li').count()) > 0, true);
});
flow('eight: silent start readies the Help line in the tap', {}, async (p) => {
  await p.evaluate(() => { window.loads = []; HTMLMediaElement.prototype.load = function () { window.loads.push([this.src.split('/').pop().split('?')[0], navigator.userActivation.isActive]); }; });
  await p.locator('#actions button', { hasText: 'Start without sound' }).click(); await p.until('check'); await p.press(0); await p.until('ask'); eq('loaded in a tap', await p.evaluate(() => window.loads), [['help.mp3', true]]); eq('silent', await p.evaluate(() => window.played), []);
  await p.press(0); await p.until('plan'); await p.press(0); await p.until('moving'); await p.waitForTimeout(500); await p.hear('चक्कर'); await p.until('dizzy'); await p.waitForTimeout(300); eq('spoken', await p.evaluate(() => window.played), ['sit_or_lie']);
});
flow('eight: slow answer still counts, knee without quote', { plan: () => ({ delay: 7500, limits: { soreLeg: true }, quotes: {} }) }, async (p) => {
  await toAsk(p); await p.hear('माय नी इज स्टिफ'); await p.until('plan', 11000); await p.press(0); await p.until('moving'); await p.waitForTimeout(400); await p.hear('रुको'); await p.until('paused'); await p.waitForTimeout(600); await p.locator('#actions button', { hasText: 'Finish' }).click(); await p.until('done'); eq('knee kept', (await last(p)).sore, [{ place: 'leg', part: 'knee' }]);
});
flow('slow: quiet with leg pain at the wall', { moves: ['wall_press_ups', 'neck_turn'], plan: () => L({ quiet: true }), clip: 50 }, async (p) => {
  const now = () => p.evaluate(() => document.querySelector('#title').textContent);
  await p.evaluate(() => { localStorage.last = JSON.stringify({ day: '2000-01-01' }); });
  // a session with the wall in it: they did the other moves already today
  await p.evaluate((d) => { localStorage.last = JSON.stringify({ day: d, moves: ['seated_march', 'ankle_stretch', 'mini_squats', 'calf_raises', 'neck_turn', 'body_twist', 'side_bend'], sore: [] }); }, day(0));
  await toAsk(p); await p.hear('आवाज़ नहीं'); await p.until('plan'); eq('plan silent', (await played(p)).at(-1), 'ask'); eq('shows', await p.locator('#list ul li').allTextContents(), ['No voice. Follow the figure.']); await p.snap('x-quiet-plan');
  await p.on2(); await p.waitForTimeout(1600); await p.hear('start'); await p.until('moving'); await p.waitForTimeout(500); eq('nothing scheduled', await p.evaluate(() => window.scheduled), 0); eq('no wrong note', (await p.locator('#note').textContent()).includes('did not load'), false);
  // Only the wait for the wall runs 5 times faster. From the press-ups on, the clock is the real one again
  await p.evaluate(() => { const g = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime').get; const from = new Map(); window.rate = 5; Object.defineProperty(BaseAudioContext.prototype, 'currentTime', { configurable: true, get() { const real = g.call(this); const m = from.get(this) ?? { real, shown: real }; m.shown += (real - m.real) * window.rate; m.real = real; from.set(this, m); return m.shown; } }); });
  await p.waitForFunction(() => /press-ups|wall/i.test(document.querySelector('#title').textContent), null, { timeout: 150000 }); await p.waitForFunction(() => /press-ups/i.test(document.querySelector('#title').textContent), null, { timeout: 40000 }); await p.evaluate(() => { window.rate = 1; }); await p.waitForTimeout(5000); await p.snap('x-wall');
  await p.hear('मेरे पैर में दर्द है'); await p.until('eased'); await p.snap('x-wall-eased'); eq('title', await now(), 'Okay. Lean on the wall. Take the weight off that leg.'); eq('spoken', (await played(p)).slice(-2), ['wall_unload', 'wall_sit']); eq('leg, not knee', (await last(p)).sore, [{ place: 'leg', part: 'leg' }]);
  await p.hear('मैं बैठ गई'); await p.waitForTimeout(800); eq('goes on', ['moving', 'eased'].includes(await p.screen()), true); eq('still silent', await p.evaluate(() => window.scheduled), 0);
});

flow('new: other pain on followup', { last: { day: day(1), moves: [], sore: [{ place: 'leg', part: 'knee' }] } }, async (p) => {
  await p.enter(); await p.until('followup'); await p.on2(); await p.hear('घुटना ठीक है, पीठ में दर्द है'); await p.until('ask'); eq('both', await p.locator('input:checked').evaluateAll((x) => x.map((y) => y.value)), ['soreLeg', 'soreBack']);
});
flow('new: tap right after saying it', {}, async (p) => { await toAsk(p); await p.hear('गर्दन दुख रही है'); await p.press(0); await p.until('plan'); eq('neck', await p.locator('#list ul li').allTextContents(), ["We'll rest your neck."]); eq('the whole sentence is read', p.asked, ['गर्दन दुख रही है']); });
flow('new: chest pain after knee pain', {}, async (p) => {
  await toAsk(p); await p.press(0); await p.until('plan'); await p.press(0); await p.until('moving'); await p.waitForTimeout(400); await p.hear('घुटने में दर्द है'); await p.until('eased'); await p.hear('चेस्ट पेन', false); await p.until('help', 1500); eq('knee kept', (await last(p)).sore.length, 1);
});
flow('new: real server without a key', { noisy: true }, async (p) => {
  await p.unroute('**/plan'); let status; p.on('response', (r) => { if (r.url().endsWith('/plan')) status = r.status(); });
  await toAsk(p); await p.hear('थक गया'); await p.waitForFunction(() => document.querySelector('main').dataset.status === 'failed'); eq('status', status, 503);
});
const shots = async (lang, size, tag) => flow(`new: screens ${tag}`, { lang, size, speed: 5, moves: ['seated_march', 'wall_press_ups', 'neck_turn'] }, async (p) => {
  const see = async (n) => { await p.snap(`y-${tag}-${n}`); tell('   ', n, await p.evaluate(() => { const b = document.querySelector('#actions button').getBoundingClientRect(); return JSON.stringify({ side: document.documentElement.scrollWidth - innerWidth, down: document.documentElement.scrollHeight - innerHeight, main: b.bottom <= innerHeight }); })); };
  await see('0home'); await p.profile(); await see('0profile'); await p.press(0); await p.until('home'); await p.health(); await see('1health'); await p.press(1); await p.until('profile'); await p.press(0); await p.until('home');
  await p.evaluate((d) => { localStorage.last = JSON.stringify({ day: d, moves: ['seated_march', 'ankle_stretch', 'mini_squats', 'calf_raises', 'neck_turn', 'body_twist', 'side_bend'], sore: [] }); }, day(0));
  await toAsk(p); await p.waitForFunction(() => !document.querySelector('main').inert); await p.locator('input[value=minutes]').check({ force: true }); await p.press(0); await p.until('plan'); await p.press(0); await p.until('moving');
  await p.waitForFunction(() => document.querySelector('#count').textContent, null, { timeout: 60000 }); await see('2moving'); await p.press(0); await p.until('paused'); await see('3paused'); await p.press(0); await p.until('moving');
  await p.waitForFunction((w) => document.querySelector('#title').textContent.startsWith(w), { en: 'Wall press', hi: 'दीवार वाले', mr: 'भिंतीवरचे' }[lang], { timeout: 200000 }); await p.waitForTimeout(1200); await see('4wall');
  if (tag === 'arm') { await p.hear('कंधे में दर्द है'); await p.until('eased'); await see('5arm'); return; }
  await p.press(1); await p.until('where'); await see('5where'); await p.press(2); await p.until('eased'); await see('6eased'); await p.hear('चेस्ट पेन'); await p.until('help'); await see('7help');
});
await Promise.all([shots('en', { width: 740, height: 360 }, 'en-land'), shots('mr', { width: 740, height: 360 }, 'mr-land'), shots('hi', { width: 360, height: 740 }, 'hi-port'), shots('mr', { width: 360, height: 740 }, 'mr-port'), shots('en', { width: 390, height: 844 }, 'arm')]);

flow('fix: everything hurts, then the button', { plan: () => L({}) }, async (p) => {
  await toAsk(p); await p.hear('सब दर्द कर रहा है'); await asksWhere(p); eq('no way to a session', await labels(p), ['Somewhere else, or all over', 'Nothing hurts', 'Go back']); await p.snap('x-where2');
  await p.locator('.chips label', { hasText: 'Back' }).click(); eq('now it can', (await labels(p))[0], 'Find what fits'); await p.press(0); await p.until('plan'); eq('back rested', await p.locator('#list ul li').allTextContents(), ["We'll rest your back."]);
});
flow('fix: unclear where, other limit, then rest', { plan: (t) => (t.includes('थक') ? L({ tired: true }) : L({})) }, async (p) => {
  await toAsk(p); await p.hear('सब दर्द कर रहा है'); await asksWhere(p); await p.hear('पता नहीं यार'); await p.waitForTimeout(1900); eq('still asks', [await p.screen(), (await labels(p))[0]], ['ask', 'Somewhere else, or all over']);
  await p.hear('बहुत थक गया हूँ'); await p.waitForTimeout(1900); await p.waitForFunction(() => document.querySelector('input[value=tired]')?.checked, null, { timeout: 5000 }).catch(() => {}); eq('tired does not skip it', [await p.screen(), (await labels(p))[0], await p.locator('input[value=tired]').isChecked()], ['ask', 'Somewhere else, or all over', true]);
  await p.hear('सब जगह'); await p.until('plan'); eq('rest', await p.title(), 'Rest is fine too. See you tomorrow'); eq('no moves', await p.locator('#list li').count(), 0);
});
flow('fix: no pain after all', { plan: () => L({}) }, async (p) => {
  await toAsk(p); await p.hear('बहुत दर्द है'); await asksWhere(p); await p.hear('कोई दर्द नहीं है'); await p.until('plan'); eq('plan', await p.title(), 'Here is what fits today');
});
flow('fix: knee known, then everything hurts', { plan: () => L({}), last: { day: day(0), moves: [], sore: [{ place: 'leg', part: 'knee' }] } }, async (p) => {
  await toAsk(p); await p.hear('सब दर्द कर रहा है'); await asksWhere(p); eq('knee alone is no answer', (await labels(p))[0], 'Somewhere else, or all over');
});
flow('fix: helping kids is no emergency, chest pain is', { plan: () => L({}) }, async (p) => {
  await toAsk(p); await p.hear('बच्चों की मदद', false); await p.waitForTimeout(200); eq('waits', await p.screen(), 'ask'); await p.hear('बच्चों की मदद करनी है'); await p.waitForTimeout(300); eq('stays', await p.screen(), 'ask'); await p.hear('मदद करो'); await p.until('help', 1500);
});
flow('fix: a little better is still sore', { lang: 'mr', last: { day: day(1), moves: [], sore: [{ place: 'leg', part: 'knee' }] } }, async (p) => {
  await p.enter(); await p.until('followup'); await p.on2(); await p.hear('थोडंसं बरं आहे'); await p.until('ask'); eq('still resting', await p.locator('input[value=soreLeg]').isChecked(), true);
});
flow('fix: do not start, and stop while loading', {}, async (p) => {
  await toAsk(p); await p.press(0); await p.until('plan'); await p.on2(); await p.waitForTimeout(1800); await p.hear('अभी शुरू मत करो'); await p.waitForTimeout(700); eq('not started', await p.screen(), 'plan');
  await p.evaluate(() => { document.querySelector('#actions button').click(); window.hear('रुको', false); }); await p.waitForTimeout(1500); eq('stop wins', [await p.screen(), await p.evaluate(() => document.querySelector('main').inert)], ['plan', false]);
  await p.hear('शुरू करो'); await p.until('moving');
});
flow('fix: pain right after resume', {}, async (p) => {
  await toAsk(p); await p.press(0); await p.until('plan'); await p.press(0); await p.until('moving'); await p.waitForTimeout(500); await p.hear('रुको'); await p.until('paused');
  await p.evaluate(() => { const r = AudioContext.prototype.resume; AudioContext.prototype.resume = async function () { await new Promise((x) => setTimeout(x, 400)); return r.call(this); }; }); await p.waitForTimeout(600);
  await p.hear('चलो'); await p.hear('घुटने में दर्द है'); await p.waitForTimeout(900); eq('stays', await p.screen(), 'eased');
});
flow('fix: left open overnight', {}, async (p) => {
  await toAsk(p); await p.press(0); await p.until('plan'); await p.evaluate(() => { const D = Date; const shift = 864e5; window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + shift); } static now() { return D.now() + shift; } }; });
  await p.press(0); await p.until('home'); eq('safety question first', [await p.screen(), await p.title()], ['home', "What's in the way today?"]);
});
flow('fix: old iPhone without AbortSignal.any', { plan: () => L({ tired: true }) }, async (p) => { await p.evaluate(() => { delete AbortSignal.any; }); await toAsk(p); await p.hear('थक गया'); await p.until('plan'); eq('why', await p.locator('#list ul li').allTextContents(), ['Gentle and short today.']); });
flow('fix: a second pain after stopping', {}, async (p) => {
  await toAsk(p); await p.press(0); await p.until('plan'); await p.press(0); await p.until('moving'); await p.waitForTimeout(400);
  await p.hear('गर्दन दुख रही है'); await p.until('eased'); const before = await p.locator('#note').textContent();
  await p.hear('घुटने में भी दर्द है'); await p.waitForTimeout(700); eq('both saved', (await last(p)).sore, [{ place: 'neck', part: 'neck' }, { place: 'leg', part: 'knee' }]);
  eq('fewer moves left', before !== await p.locator('#note').textContent(), true); eq('screen', await p.screen(), 'eased'); await p.snap('x-second-pain');
  await p.hear('घुटने में दर्द है'); await p.waitForTimeout(300); eq('no repeat', (await played(p)).filter((k) => /finish_early|skip_move|unload/.test(k)).length <= 2, true);
});
flow('fix: too sore at home can be undone', { last: { day: day(0), moves: [], sore: [{ place: 'leg', part: 'knee' }, { place: 'arm', part: 'arm' }, { place: 'back', part: 'back' }, { place: 'neck', part: 'neck' }] } }, async (p) => {
  await p.snap('x-home-sore'); eq('rest', await p.title(), 'Rest is fine too. See you tomorrow'); await p.press(1); await p.until('check'); eq('nothing cleared yet', (await last(p)).sore.length, 4); await p.waitForTimeout(600); await p.locator('#actions button', { hasText: 'without the mic' }).click(); await p.until('followup'); for (let i = 0; i < 4; i++) { await p.press(0); await p.waitForTimeout(700); } await p.until('ask');
  await p.reload(); await p.waitForTimeout(500); eq('can start again', await p.locator('#actions button').nth(1).textContent(), 'Choose by tapping');
});
