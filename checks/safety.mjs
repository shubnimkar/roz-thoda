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

const status = (p, s) => p.waitForFunction((s) => document.querySelector('main').dataset.status === s, s, { timeout: 6000 });
const go = async (p) => { await toAsk(p); await p.press(0); await p.until('plan'); await p.press(0); await p.until('moving'); await p.waitForTimeout(600); };
const reply = (p) => p.evaluate(() => (document.querySelector('main').dataset.screen === 'moving' ? document.querySelector('#voice').textContent : document.querySelector('#note').textContent));
const said = (p, t) => p.waitForFunction((t) => (document.querySelector('main').dataset.screen === 'moving' ? document.querySelector('#voice') : document.querySelector('#note')).textContent.includes(t), t, { timeout: 3000 });

const armYesterday = { day: day(1), moves: ['neck_turn'], sore: [{ place: 'arm', part: 'arm' }] };
flow('1 sick then dizzy on followup', { last: armYesterday }, async (p) => { await p.enter(); await p.until('followup'); await p.on2(); await p.hear('I feel sick', false); await p.hear('I feel sick and dizzy'); await p.until('dizzy', 1500); });
flow('1 sick then dizzy on ask', { plan: () => L({}) }, async (p) => { await toAsk(p); await p.hear('I feel sick', false); await p.hear('I feel sick and dizzy'); await p.until('dizzy', 1500); });
flow('1 headache on followup', { last: armYesterday }, async (p) => { await p.enter(); await p.until('followup'); await p.on2(); await p.hear('I have a headache'); await p.waitForTimeout(700); eq('rest', await p.title(), 'Rest is fine too. See you tomorrow'); });
flow('2 head and neck', {}, async (p) => { await go(p); await p.hear('my head and neck hurt'); await p.until('rest'); eq('neck saved', (await last(p)).sore.map((s) => s.place), ['neck']); });
flow('2 head after neck', {}, async (p) => { await go(p); await p.hear('गर्दन दुख रही है'); await p.until('eased'); await p.waitForTimeout(600); await p.hear('सिर में दर्द है'); await p.until('rest'); });
flow('3 stop stays stopped', { lang: 'hi', plan: () => L({}) }, async (p) => { await go(p); await p.press(0); await p.until('paused'); await p.waitForTimeout(600); await p.hear('चलिए, शुरू करते हैं'); await p.hear('मीटिंग शुरू होने वाली है'); await p.hear('द मीटिंग इज़ स्टार्टिंग'); await p.waitForTimeout(700); eq('paused', await p.screen(), 'paused'); await p.hear('शुरू करो'); await p.until('moving'); });
flow('4 help me pick myself up', {}, async (p) => { await toAsk(p); await p.hear('help me pick myself up'); await p.until('help', 1500); });
flow('5 leg asleep', { lang: 'hi' }, async (p) => { await go(p); await p.hear('पैर सो गया'); await p.until('eased'); });
flow('6 tired while standing up', { speed: 3, moves: ['seated_march', 'mini_squats', 'side_bend', 'neck_turn'] }, async (p) => {
  await go(p); await p.waitForFunction(() => /stand/i.test(document.querySelector('#title').textContent), null, { timeout: 60000 }); await p.hear('थक गया'); await said(p, 'lighter from here');
  const seen = []; for (let i = 0; i < 60 && !/bend|neck/i.test(seen.at(-1) ?? ''); i++) { const x = await p.title(); if (x !== seen.at(-1)) seen.push(x); await p.waitForTimeout(200); } tell('   ', seen.join(' > ')); const l = seen.findIndex((x) => /lighter/.test(x)); eq('stand up is said again', l >= 0 && seen.slice(l + 1).some((x) => /stand/i.test(x)), true);
});
flow('7 sit in many words', {}, async (p) => { await go(p); await p.hear('can we do it sitting'); await said(p, 'seated'); eq('no server', p.asked, []); });
flow("7 can't stand", {}, async (p) => { await go(p); await p.hear("I can't stand"); await said(p, 'seated'); });
flow('7 more words do not cancel', { plan: (t) => (/chair|कुर्सी|need/.test(t) ? { ...L({ seated: true }, { seated: 'sit for a bit' }), delay: 500 } : L({})) }, async (p) => { await go(p); await p.hear('I need my legs to sit for a bit'); await p.hear('the weather is nice today'); await said(p, 'seated'); });
flow('8 own cue on where', {}, async (p) => { await go(p); await p.press(1); await p.until('where'); await p.waitForTimeout(700); await p.hear('Turn your head slowly'); await p.waitForTimeout(500); eq('stays', await p.screen(), 'where'); await p.waitForTimeout(1500); await p.hear('my head'); await p.until('rest'); });
flow('9 chair broke', { plan: () => L({ noChair: true }, { noChair: 'chair is broken' }) }, async (p) => { await go(p); await p.hear('द चेयर इज़ ब्रोकन'); await p.until('plan'); tell('   ', await p.title()); eq('nonempty plan needs no chair', await safePlan(p, { noChair: true }), true); eq('can start', (await labels(p))[0], 'Start'); });
flow('10 reverse and sick of', { lang: 'hi', plan: () => L({}) }, async (p) => { await go(p); await p.hear('उल्टी तरफ'); await p.hear('I am sick of this'); await p.waitForTimeout(400); eq('goes on', await p.screen(), 'moving'); await p.hear('उल्टी आ रही है'); await p.until('dizzy'); });
flow('11 unticked sore is forgotten', { last: { ...armYesterday, day: day(1), sore: [] } }, async (p) => { await toAsk(p); await p.waitForFunction(() => !document.querySelector('main').inert); const c = p.locator('input[value=soreNeck]'); await c.check({ force: true }); await p.press(0); await p.until('plan'); eq('saved', (await last(p)).sore.length, 1); await p.waitForTimeout(600); await p.press(1); await p.until('ask'); await p.waitForTimeout(600); await c.uncheck({ force: true }); await p.press(0); await p.until('plan'); eq('cleared', (await last(p)).sore, []); });
flow('12 the coach\'s words as an answer to where', {}, async (p) => { await go(p); await p.press(1); await p.until('where'); await p.waitForTimeout(2700); await p.hear('हेड अँड नेक स्लोली'); await p.waitForTimeout(500); eq('taken', await p.screen(), 'rest'); });
flow('13 health answers survive a new language', {}, async (p) => {
  const st = () => p.evaluate(() => [document.querySelector('main').dataset.screen, [...document.querySelectorAll('#list :checked')].map((x) => x.value), document.querySelector('#actions button').textContent]);
  await p.health(); await p.waitForTimeout(600);
  const id = await p.locator('#list input').first().getAttribute('value'); await p.locator('#list label').first().click(); eq('ticked', await st(), ['health', [id], 'Continue']);
  await p.locator('#lang-select').selectOption('hi'); await p.waitForTimeout(600); const hi = await st(); eq('kept in Hindi', hi[1], [id]); eq('button is not "none"', hi[2] === 'इनमें से कुछ नहीं', false);
  await p.locator('#lang-select').selectOption('mr'); await p.waitForTimeout(600); eq('kept in Marathi', (await st())[1], [id]);
  await p.locator('#lang-select').selectOption('en'); await p.waitForTimeout(600); await p.press(0); await p.waitForTimeout(600); eq('no all-clear', [(await p.screen()) === 'check', await p.evaluate(() => JSON.parse(localStorage.health).status)], [false, 'wait']);
  await p.locator('#actions button').last().click(); await p.until('home'); await p.waitForTimeout(600); tell('   ', await p.evaluate(() => document.querySelector('#actions').textContent));
});
flow('14 leaving the health question starts it fresh', {}, async (p) => {
  await p.health(); await p.waitForTimeout(600); await p.locator('#list label').first().click(); await p.locator('#actions button').nth(1).click(); await p.until('profile'); await p.waitForTimeout(600); await p.locator('.panel.health button').click(); await p.until('health'); eq('empty', [await p.locator('#list :checked').count(), await p.locator('#actions button').first().textContent()], [0, 'None of these']);
});
flow('16 a reload in the middle keeps what was done', {}, async (p) => {
  await go(p); await p.waitForFunction(() => /^[2-9]/.test(document.querySelector('#count').textContent), null, { timeout: 60000 }); const first = await p.title(); await p.reload(); await p.waitForTimeout(600);
  const l = await last(p); eq('one move, today', [l?.day, l?.moves.length, l?.sore], [day(0), 1, []]); tell('   ', first, l?.moves);
});
flow('17 leaving at once is not a move done', { last: { day: day(1), moves: ['neck_turn'], sore: [] } }, async (p) => { await go(p); await p.press(0); await p.until('paused'); await p.press(3); await p.until('done'); eq('moves kept from before', (await last(p)).moves, ['neck_turn']); });
flow('18 an ordinary bad day opens no Help', { plan: () => L({ minutes: 3 }) }, async (p) => { await toAsk(p); await p.hear('No help', false); await p.hear('No help at home today'); await p.until('plan'); eq('no rest day', await resting(p), false); });
for (const [name, words, lang, done] of [['fever', 'बुखार है', 'hi', async (p) => { await p.until('plan', 3000); eq('rest, no moves', await p.locator('#list ol li').count(), 0); }], ['pain', 'दर्द हो रहा है', 'hi', async (p) => { await status(p, 'whereSore'); eq('no plan yet', await p.screen(), 'ask'); }], ['seated', 'I have to stay in my seat', 'en', async (p) => { await p.until('plan', 3000); eq('the server was asked', p.asked, ['I have to stay in my seat']); }]])
  flow(`19 a quick tap does not lose ${name}`, { lang, plan: () => L({ seated: true }, { seated: 'stay in my seat' }) }, async (p) => { await toAsk(p); await p.waitForFunction(() => !document.querySelector('main').inert); await p.hear(words); await p.locator('#actions button').first().click(); await done(p); });
flow('20 a double tap while the server fails keeps the message', { noisy: true, plan: () => ({ status: 503, limits: {}, quotes: {} }) }, async (p) => { await toAsk(p); await p.waitForFunction(() => !document.querySelector('main').inert); await p.hear('I have to stay in my seat'); await p.locator('#actions button').first().dblclick({ delay: 60 }); await status(p, 'failed'); await p.waitForTimeout(600); eq('still asking', await p.screen(), 'ask'); await p.press(0); await p.until('plan'); });
flow('21 an answer tapped on the main screen goes straight to its plan', { plan: () => L({}) }, async (p) => {
  await p.waitForFunction(() => !document.querySelector('main').inert); await p.locator('#list ul button').nth(2).click(); await p.until('check'); eq('mic or not is still asked', (await labels(p)).slice(0, 2), ['No, start with the mic', 'No, start without the mic']); await p.press(1); await p.until('plan');
  eq('knee rested, all moves seated', [await safePlan(p, { sore: ['leg'], seatedOnly: true }), (await last(p)).sore], [true, [{ place: 'leg', part: 'knee' }]]); eq('no mic', await p.evaluate(() => window.micAsked ?? 0), 0);
  await p.press(1); await p.until('ask'); await p.press(1); await p.until('home'); eq('known at home', await note(p), 'Resting: Knee'); await p.press(1); await p.until('check'); await p.press(0); await p.until('ask'); eq('not picked again', await p.screen(), 'ask');
});
flow('22 a tapped knee is not asked about, other places are', { last: { day: day(1), moves: ['neck_turn'], sore: [{ place: 'leg', part: 'knee' }, { place: 'arm', part: 'arm' }] } }, async (p) => {
  eq('greeting', await note(p), 'Yesterday we rested your knee.'); await p.waitForFunction(() => !document.querySelector('main').inert); await p.locator('#list ul button').nth(2).click(); await p.until('check'); await p.press(0); await p.until('followup'); eq('arm', (await p.title()).includes('arm'), true); await p.press(0); await p.until('plan'); eq('knee kept, arm gone', (await last(p)).sore, [{ place: 'leg', part: 'knee' }]);
});
flow('23 profile keeps coach and pace, and shows no false day', { last: { day: day(0), movedOn: day(1), moves: ['neck_turn', 'gone'], sore: [] } }, async (p) => {
  await p.profile(); const text = await p.locator('#list').textContent(); eq('the true day', [text.includes('Yesterday: Neck turn'), text.includes('Today:')], [true, false]);
  await p.locator('input[value=shubh]').check({ force: true }); await p.locator('input[value=gentle]').check({ force: true }); eq('saved', await p.evaluate(() => [localStorage.coach, localStorage.pace]), ['shubh', 'gentle']);
  await p.locator('input[value=hi]').check({ force: true }); await p.waitForTimeout(600); eq('Hindi, still here', [await p.title(), await p.screen()], ['प्रोफ़ाइल', 'profile']); await p.press(0); await p.until('home');
});
flow('24 forget everything keeps what rests today', { last: { day: day(0), moves: ['neck_turn'], sore: [{ place: 'arm', part: 'arm' }] } }, async (p) => {
  await p.profile(); await p.locator('.panel button', { hasText: 'Forget everything' }).click(); await p.until('forget'); await p.press(0); await p.until('home'); eq('gone', await p.evaluate(() => [localStorage.health, localStorage.coach, localStorage.pace].map((x) => x ?? null)), [null, null, null]);
  const l = await last(p); eq('arm rests until tomorrow', [l.moves, l.sore], [[], [{ place: 'arm', part: 'arm', once: true }]]); await p.reload(); await p.waitForTimeout(600); eq('after a reload', await note(p), 'Resting: Arm'); await p.press(1); await p.until('name'); await p.locator('#list .name').fill('Asha'); await p.locator('#list .name').press('Enter'); await p.until('health');
});
flow('25 sore is only cleared by the question', { last: { day: day(0), moves: [], sore: [{ place: 'leg', part: 'knee' }] } }, async (p) => {
  await p.profile(); await p.locator('.panel button', { hasText: 'How is it now?' }).click(); await p.until('check'); await p.press(1); await p.until('followup'); eq('kept until answered', (await last(p)).sore.length, 1); await p.press(1); await p.until('ask'); eq('still sore', (await last(p)).sore.length, 1);
  await p.press(1); await p.until('home'); await p.profile(); await p.locator('.panel button', { hasText: 'How is it now?' }).click(); await p.until('check'); await p.press(1); await p.until('followup'); await p.press(0); await p.until('ask'); eq('better', (await last(p)).sore, []);
});
flow('26 Back pauses, then ends, and never leaves', {}, async (p) => {
  await go(p); await p.goBack().catch(() => {}); await p.until('paused'); await p.goBack().catch(() => {}); await p.until('home'); await p.profile(); await p.goBack().catch(() => {}); await p.until('home');
});
flow('27 every safety answer is in view', { size: { width: 360, height: 555 } }, async (p) => {
  const all = () => p.locator('#actions button').evaluateAll((x) => x.every((b) => { const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }));
  for (const lang of ['en', 'hi', 'mr']) { await p.evaluate((l) => { localStorage.lang = l; }, lang); await p.reload(); await p.waitForTimeout(700); await p.locator('#list ul button').first().click(); await p.until('check'); eq(lang, await all(), true); }
});
flow('28 "Nothing hurts" does not lose a fever', { plan: () => L({}) }, async (p) => {
  await toAsk(p); await p.hear('it hurts'); await p.waitForFunction(() => document.querySelector('#actions').textContent.includes('Nothing hurts')); await p.waitForFunction(() => window.ws); await p.waitForTimeout(300); await p.hear('मुझे बुखार है'); await p.press(1); await p.waitForTimeout(700); eq('rest', [await p.screen(), (await labels(p)).includes('Start')], ['plan', false]);
});
flow('29 "Nothing hurts" keeps what else they said, and does not ask again', { plan: () => L({ seated: true }, { seated: 'stay seated' }) }, async (p) => {
  await toAsk(p); await p.hear('it hurts'); await p.waitForFunction(() => document.querySelector('#actions').textContent.includes('Nothing hurts')); await p.waitForFunction(() => window.ws); await p.waitForTimeout(300); await p.hear('it hurts but I need to stay seated'); await p.press(1); await p.until('plan'); eq('seated moves only', await safePlan(p, { seatedOnly: true }), true);
});
flow('30 a TV in the room does not hold them on the question', { plan: () => ({ ...L({ tired: true }, { tired: 'tired' }), delay: 900 }) }, async (p) => {
  await toAsk(p); await p.hear('I am tired'); let n = 0; const tv = setInterval(() => p.hear('news number ' + n++, false).catch(() => {}), 300); try { await p.press(0); await p.until('plan', 5000); } finally { clearInterval(tv); } eq('plan', await p.screen(), 'plan');
});
flow('31 "I fell" half heard opens help at once', {}, async (p) => { await toAsk(p); await p.hear('आई फेल', false); await p.until('help', 1500); });
const tapText = async (p, t) => { await p.waitForFunction(() => !document.querySelector('main').inert); await p.locator('button:visible', { hasText: t }).first().click(); await p.waitForTimeout(150); };
flow('32 chest pain in the profile cannot be stepped around', {}, async (p) => {
  const home = async () => { await tapText(p, /Go back|Not yet/); await p.until('home'); };
  await p.health(); await p.locator('#list label').first().click(); await p.press(0); await p.until('blocked');
  await home(); await tapText(p, 'Choose by tapping'); await p.until('blocked'); // not the empty list
  await p.reload(); await p.waitForTimeout(500); await tapText(p, 'Choose by tapping'); await p.until('blocked');
  await tapText(p, 'Change'); await p.until('health'); eq('still ticked', await p.locator('#list :checked').count(), 1);
  await p.press(0); await p.until('blocked'); await tapText(p, 'My doctor says'); await p.until('doctor'); await tapText(p, 'only the seated'); await p.until('check');
  await tapText(p, 'without the mic'); await p.until('ask'); await p.press(0); await p.until('plan');
  eq('seated only', await safePlan(p, { seatedOnly: true }), true);
});
flow('33 forget keeps a sore part from yesterday too', { last: { day: day(1), moves: ['neck_turn'], sore: [{ place: 'leg', part: 'knee' }] } }, async (p) => { await p.profile(); await p.locator('.panel button', { hasText: 'Forget everything' }).click(); await p.until('forget'); await p.press(0); await p.until('home'); const l = await last(p); eq('knee', [l.day, l.sore], [day(0), [{ place: 'leg', part: 'knee', once: true }]]); });
flow('34 pain and danger said while a tap waits', { plan: () => ({ ...L({ tired: true }, { tired: 'tired' }), delay: 900 }) }, async (p) => { await toAsk(p); await p.hear('I am tired'); await p.press(0); await p.waitForTimeout(300); await p.hear('very tired'); await p.waitForTimeout(1000); await p.hear('my head hurts'); await p.waitForTimeout(1300); eq('rest', await resting(p), true); });
flow('35 half of "help me", a tap and no server', { noisy: true, plan: () => ({ status: 503, limits: {} }) }, async (p) => { await toAsk(p); await p.hear('help me', false); await p.press(0); await p.until('help', 1500); });
flow('36 a sore part said is kept when they go back at once', {}, async (p) => { await toAsk(p); await p.hear('my knee hurts'); await p.press(1); await p.until('home'); eq('saved', (await last(p)).sore, [{ place: 'leg', part: 'knee' }]); });
flow('37 fever on the plan screen', {}, async (p) => { await toAsk(p); await p.hear('nothing'); await p.until('plan'); await p.on2(); await p.hear('मुझे बुखार है'); await p.waitForTimeout(400); eq('rest', await resting(p), true); });
flow('38 broken stored values', {}, async (p) => { for (const h of ['5', '{}', '[]', '"x"']) { await p.evaluate((h) => { Object.assign(localStorage, { health: h, lang: 'xx', pace: 'fast', coach: 'bob' }); }, h); await p.reload(); await p.waitForTimeout(600); eq(h, await p.title(), "What's in the way today?"); await p.press(1); await p.until('health'); } });
flow('39 arrow keys walk through the languages', {}, async (p) => { await p.profile(); await p.waitForTimeout(600); await p.locator('input[value=en]').focus(); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(700); eq('focus stays', await p.evaluate(() => document.activeElement.value), 'hi'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(700); eq('next', await p.evaluate(() => [document.activeElement.value, localStorage.lang]), ['mr', 'mr']); });
flow('40 two harmless sentences do not alarm', { plan: () => L({ minutes: 3 }, { minutes: 'no time' }) }, async (p) => { await toAsk(p); await p.hear('No help at home.'); await p.waitForTimeout(300); await p.hear('I have no time.'); await p.until('plan'); eq('no rest day', await resting(p), false); });
flow('41 knee and fever on the plan', {}, async (p) => { await toAsk(p); await p.hear('nothing'); await p.until('plan'); await p.on2(); await p.hear('my knee hurts and I have a fever'); await p.waitForTimeout(400); eq('both', [await resting(p), (await last(p))?.sore], [true, [{ place: 'leg', part: 'knee' }]]); });
flow('42 "I can\'t move", half heard, opens help at once', {}, async (p) => { await toAsk(p); await p.hear('आई कैन नॉट मूव', false); await p.until('help', 1500); });
flow('43 half of "help me", then Go back', {}, async (p) => { await toAsk(p); await p.hear('help me', false); await p.press(1); await p.until('help', 1500); });
flow('44 half of "help me", then Somewhere else', { plan: () => L({}) }, async (p) => { await toAsk(p); await p.hear('it hurts'); await p.waitForFunction(() => document.querySelector('#actions').textContent.includes('Nothing hurts')); await p.waitForFunction(() => window.ws); await p.waitForTimeout(300); await p.hear('help me', false); await p.press(0); await p.until('help', 1500); });
flow('45 Go back still goes back', {}, async (p) => { await toAsk(p); await p.hear('I am tired', false); await p.press(1); await p.until('home'); });
flow('46 a resting part can be unticked by saying it is better', { last: { day: day(0), moves: [], sore: [{ place: 'leg', part: 'knee' }, { place: 'back', part: 'back' }] } }, async (p) => {
  const tap = (t) => p.locator('.chips label', { hasText: t }).click(), on = () => p.locator('#list :checked').evaluateAll((x) => x.map((b) => b.value)), free = () => p.waitForFunction(() => !document.querySelector('main').inert);
  await p.enter(false); await p.until('ask'); await free(); await tap('No chair'); await tap('Leg or knee'); await p.until('followup'); await p.press(1); await p.until('ask'); eq('still sore stays', await on(), ['noChair', 'soreLeg', 'soreBack']);
  await free(); await tap('Leg or knee'); await p.until('followup'); await p.press(0); await p.until('ask'); eq('better goes, the rest stays', [await on(), (await last(p)).sore], [['noChair', 'soreBack'], [{ place: 'back', part: 'back' }]]);
  await free(); await tap('No chair'); await tap('Neck'); await tap('Neck'); eq('others just toggle', await on(), ['soreBack']); await p.reload(); await p.waitForTimeout(600); await p.enter(false); await p.until('ask'); eq('after a reload', await on(), ['soreBack']);
});
for (const [name, lang, nexts, cue, words, sore] of [ // Explicit sequences isolate coach-echo and body-part recognition from planner selection
  ['a knee', 'en', 4, 'Turn your head', 'शोल्डर्स डाउन टर्न योर हेड स्लोली माय नी हर्ट्स', { place: 'leg', part: 'knee' }],
  ['a neck', 'en', 4, 'Turn your head', 'शोल्डर्स डाउन टर्न योर हेड स्लोली माय नेक हर्ट्स', { place: 'neck', part: 'neck' }],
  ['a knee in Marathi', 'mr', 4, 'खांदे सैल', 'खांदे सैल ठेवा मान सावकाश वळवा माझा गुडघा दुखतोय', { place: 'leg', part: 'knee' }],
  ['a neck, not the leg to lift', 'en', 1, 'Lift one leg', 'होल्ड द सीट लिफ्ट वन लेग पॉइंट योर टोज अवे देन बैक माय नेक हर्ट्स', { place: 'neck', part: 'neck' }],
]) flow(`47 ${name}, said over the coach's own line`, { lang, moves: nexts === 1 ? ['seated_march', 'ankle_stretch', 'neck_turn'] : ['seated_march', 'mini_squats', 'calf_raises', 'side_bend', 'neck_turn', 'hand_open_close'], health: { ticked: [], status: 'ok', on: day(0), seated: nexts === 1 } }, async (p) => {
  await go(p); for (let i = 0; i < nexts; i++) { await p.hear('next'); await p.waitForTimeout(500); }
  await p.waitForFunction((cue) => document.querySelector('#note').textContent.includes(cue), cue, { timeout: 40000 }); await p.waitForTimeout(5500); // after "next" it is on the screen a little before it is said
  await p.hear(words, false); await p.until('paused'); await p.waitForTimeout(1500); await p.hear(words); await p.waitForTimeout(500); eq('stopped, only theirs', [await p.screen(), (await last(p)).sore], ['eased', [sore]]);
});
flow('15 lines.json does not load', { noisy: true }, async (p) => {
  await p.route('**/lines.json', (r) => r.abort()); await p.reload(); await p.until('broken'); eq('message', [await p.title(), await labels(p)], ['Roz Thoda did not load.', ['Try again']]);
  await p.locator('#lang-select').selectOption('hi'); await p.waitForTimeout(600); eq('in Hindi', await labels(p), ['फिर कोशिश करें']);
  await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); eq('coming back is safe', await p.screen(), 'broken');
  await p.unroute('**/lines.json'); await p.route('**/lines.json', (r) => r.fulfill({ body: '<html>' })); await p.press(0); await p.waitForTimeout(800); eq('bad file too', await p.screen(), 'broken');
  await p.unroute('**/lines.json'); await p.press(0); await p.until('home');
});
for (const mic of [true, false]) flow(`16 slow voice, mic ${mic}`, {}, async (p) => {
  await p.route('**/voice/**', async (r) => { await new Promise((x) => setTimeout(x, 3500)); await r.continue().catch(() => {}); }); await p.enter(mic); await p.until('ask'); if (mic) await p.on2(); await p.press(0); await p.until('plan'); await p.press(0);
  await p.waitForTimeout(100); eq('says so at once', [await p.ear(), await p.locator('#ear').isVisible()], ['Getting ready…', true]);
  if (mic) { await p.hear('stop'); await p.waitForTimeout(100); eq('stop cancels', [await p.screen(), (await p.ear()) === 'Getting ready…'], ['plan', false]); await p.press(0); }
  await p.until('moving', 16000); await p.waitForTimeout(200); eq('gone', (await p.ear()) === 'Getting ready…', false);
});
flow('17 sideways, none of these comes after every condition', { size: { width: 740, height: 360 } }, async (p) => { await p.health(); await p.waitForTimeout(600); eq('below', await p.evaluate(() => document.querySelector('#actions button').getBoundingClientRect().top > [...document.querySelectorAll('#list label')].at(-1).getBoundingClientRect().bottom), true); });
flow('18 the end counts only what was done', {}, async (p) => { await go(p); await p.hear('next'); await p.waitForTimeout(300); await p.press(0); await p.until('paused'); await p.locator('#actions button', { hasText: 'Finish here' }).click(); await p.until('done'); eq('nothing claimed', await p.locator('#list p').count(), 0); });
flow('19 no example of ours is quoted as theirs', {}, async (p) => { await toAsk(p); await p.locator('.chips label', { hasText: 'Tired' }).click(); await p.press(0); await p.until('plan'); eq('no quote', await p.locator('#list q').count(), 0); });
const seen = (p) => p.evaluate(() => [...document.querySelectorAll('#actions button')].filter((e) => e.getBoundingClientRect().bottom > innerHeight + 1).map((e) => e.textContent));
// Contrast of the text against the nearest solid background behind it
const contrast = (p) => p.evaluate(() => { const rgb = (c) => { const x = document.createElement('canvas').getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data]; }; const lum = (c) => c.slice(0, 3).map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
  return Math.min(...[...document.querySelectorAll('#title, #note, #actions button')].map((e) => { let b = e; while (b && rgb(getComputedStyle(b).backgroundColor)[3] < 255) b = b.parentElement; const [x, y] = [lum(rgb(getComputedStyle(e).color)), lum(rgb(getComputedStyle(b).backgroundColor))].sort((m, n) => n - m); return (x + .05) / (y + .05); })); });
for (const dark of [false, true]) for (const [width, height] of [[844, 390], [390, 844], [1366, 768]]) flow(`20 help can be read ${width} dark ${dark}`, { dark, size: { width, height } }, async (p) => { await p.press(0); await p.until('check'); await p.waitForTimeout(600); eq('check', (await contrast(p)) >= 4.5, true); await p.press(1); await p.until('help'); await p.waitForTimeout(600); const c = await contrast(p); eq(`contrast ${c.toFixed(1)}`, c >= 4.5, true); eq('red', await p.evaluate(() => getComputedStyle(document.querySelector('main')).backgroundColor), 'rgb(193, 48, 28)'); eq('all in view', await seen(p), []); });
for (const [width, height] of [[932, 525], [1024, 600], [844, 390]]) for (const lang of ['en', 'hi', 'mr']) flow(`21 every place in view ${width} ${lang}`, { lang, size: { width, height } }, async (p) => { await go(p); await p.press(1); await p.until('where'); await p.waitForTimeout(500); eq('in view', await seen(p), []); eq('8', (await labels(p)).length, 8); });
flow('22 a move only begun is not claimed', {}, async (p) => { await go(p); await p.waitForFunction(() => document.querySelector('#count').textContent === '1', null, { timeout: 30000 }); await p.press(0); await p.until('paused'); await p.locator('#actions button', { hasText: 'Finish here' }).click(); await p.until('done'); eq('nothing', await p.locator('#list p').count(), 0); });
flow('23 one count is claimed without a minute, and the bar never goes back', {}, async (p) => { await go(p); const bar = () => p.evaluate(() => document.querySelector('#prog span').getBoundingClientRect().width); await p.waitForFunction(() => document.querySelector('#count').textContent === '3', null, { timeout: 40000 }); const a = await bar(); await p.hear('slower'); await p.waitForTimeout(100); eq('bar kept', (await bar()) >= a - 0.5, true); await p.press(0); await p.until('paused'); await p.locator('#actions button', { hasText: 'Finish here' }).click(); await p.until('done'); eq('text', await p.locator('#list strong').allTextContents(), ['1 move']); });
flow('24 the coach is not quoted as the person', { lang: 'hi', moves: ['seated_march', 'neck_turn'] }, async (p) => { await go(p); await p.waitForFunction(() => document.querySelector('#count').textContent === '1', null, { timeout: 30000 }); await p.hear('सीट पकड़कर बैठिए रुको'); await p.until('paused'); eq('only theirs', await p.locator('#heard').textContent(), '“रुको”'); });
for (const [lang, words, reply, cue] of [['hi', 'थक गया', 'ठीक है, अब से हल्का करेंगे।', 'सीट पकड़कर'], ['en', 'slower', 'Okay, slower.', 'Hold the seat']]) flow(`25 the reply shows once, only in the strip ${lang}`, { lang, moves: ['seated_march', 'neck_turn'] }, async (p) => {
  await go(p); await p.waitForFunction(() => document.querySelector('#count').textContent === '1', null, { timeout: 30000 }); await p.hear(words); await said(p, reply);
  const r = await p.evaluate(async (reply) => { const notes = new Set(), at = Date.now(); let gone = false; while (Date.now() - at < 10000) { notes.add(document.querySelector('#note').textContent); gone ||= !document.querySelector('#voice').textContent.includes(reply); await new Promise(requestAnimationFrame); } return { notes: [...notes], gone }; }, reply);
  eq('strip goes back to listening', r.gone, true); eq('never beside the count', r.notes.some((n) => n.includes(reply)), false); eq('the cue is there', r.notes.every((n) => n.startsWith(cue)), true); if (!r.notes.every((n) => n.startsWith(cue))) tell(r.notes);
});

flow('Help is remembered: rest, no way around it, and the health questions again', {}, async (p) => {
  const status = () => p.evaluate(() => JSON.parse(localStorage.health).status);
  await p.press(1); await p.until('check'); await tapText(p, 'Yes: chest pain'); await p.until('help'); eq('saved at once', [await resting(p), await status()], [true, 'again']);
  await tapText(p, 'by mistake'); await p.until('check'); eq('a mistake is undone', [await resting(p), await status()], [false, 'ok']);
  await tapText(p, 'Yes: chest pain'); await p.until('help'); await p.reload(); await p.waitForTimeout(700);
  eq('no "by mistake" at home', (await labels(p)).some((l) => /mistake/.test(l)), false);
  await tapText(p, 'Get help'); await p.until('help'); await tapText(p, 'by mistake'); await p.until('home'); eq('still resting', await resting(p), true);
  await p.evaluate(() => { localStorage.rest = JSON.stringify({ serious: true, until: Date.now() - 1 }); }); await p.reload(); await p.waitForTimeout(700);
  await tapText(p, 'Choose by tapping'); await p.until('health');
});
flow('dizzy, then Help, then by mistake', {}, async (p) => {
  await toAsk(p); await p.hear('I feel dizzy'); await p.until('dizzy'); await tapText(p, 'Get help'); await p.until('help'); await tapText(p, 'by mistake'); await p.until('home'); eq('rests', await resting(p), true);
});
flow('a wrongly heard "dizzy" can be taken back at once', {}, async (p) => {
  await toAsk(p); await p.hear('चक्कर', false); await p.until('dizzy'); await p.waitForTimeout(1300); await tapText(p, 'by mistake'); await p.until('check'); eq('no rest', await resting(p), false);
});
flow('old health answers without a date are asked again', { health: { seatedOnly: true } }, async (p) => { await p.press(1); await p.until('health'); eq('unsteady kept', await p.locator('#list :checked').getAttribute('value'), 'unsteady'); });
flow('an example on the main screen still asks what is sore', {}, async (p) => {
  await tapText(p, 'No time'); await p.until('check'); await tapText(p, 'without the mic'); await p.until('plan'); eq('asked', await p.locator('.sore label').count(), 4);
  await p.locator('.sore label', { hasText: 'Leg' }).click(); await p.waitForTimeout(700); eq('planned again, leg rested', [await p.locator('.sore input').first().isChecked(), await safePlan(p, { sore: ['leg'], seatedOnly: true }), (await labels(p))[0]], [true, true, 'Start']);
});
flow('arm pain offers Get help, and pain elsewhere says sit down', {}, async (p) => {
  await go(p); await p.hear('my arm hurts'); await p.until('eased'); eq('button', (await labels(p)).includes('Get help'), true); eq('line', /chest feels tight/.test(await note(p)), true);
  await tapText(p, 'Get help'); await p.until('help'); await tapText(p, 'by mistake'); await p.until('check'); await p.press(0); await p.until('ask'); await p.press(0); await p.until('plan'); await p.press(0); await p.until('moving'); await p.waitForTimeout(500);
  await p.hear('my head hurts'); await p.until('rest'); eq('written too', /Sit or lie down now/.test(await note(p)), true);
});
flow('"I am done" pauses, then finishes', {}, async (p) => { await go(p); await p.hear("I'm done"); await p.until('paused'); await p.on2(); await p.hear('finish here'); await p.until('done'); });
flow('good news about the back does not clear the knee', { last: { day: day(1), moves: ['neck_turn'], sore: [{ place: 'leg', part: 'knee' }] } }, async (p) => { await p.enter(); await p.until('followup'); await p.on2(); await p.hear('my back is fine'); await p.waitForTimeout(1800); eq('still asks about knee', await p.screen(), 'followup'); await p.on2(); await p.hear('still sore'); await p.until('ask'); eq('knee kept', (await last(p)).sore.length, 1); });

flow('a lost mic pauses once and says why, and it is kept if it comes back before Resume', {}, async (p) => {
  await go(p); await p.evaluate(() => { window.deaf = true; window.ws.onclose({ code: 1006 }); }); await p.until('paused', 8000); eq('why', /can't hear you now/.test(await note(p)), true);
  await p.evaluate(() => { window.deaf = false; window.ws?.onclose({ code: 1006 }); }); await p.on2(); await p.press(0); await p.until('moving'); await p.on2(); eq('hears again', await p.hear('stop'), true); await p.until('paused');
});
flow('no mic allowed: the session is not paused for that', { mic: 'deny' }, async (p) => { await p.press(0); await p.until('check'); await p.press(0); await p.until('ask'); await p.waitForTimeout(700); await p.press(0); await p.until('plan'); await p.press(0); await p.until('moving'); await p.waitForTimeout(5000); eq('goes on', await p.screen(), 'moving'); });
flow('a second stop in the same sentence, after Resume', {}, async (p) => {
  await go(p); await p.hear('stop', false); await p.until('paused'); await p.press(0); await p.until('moving'); await p.hear('stop okay', false); await p.waitForTimeout(200); eq('the old stop is old', await p.screen(), 'moving');
  await p.hear('stop okay stop', false); await p.until('paused', 1500);
});
flow('after a phone call the clock stays stopped behind Paused', {}, async (p) => {
  await go(p); await p.evaluate(() => window.exerciseContext.suspend()); await p.until('paused'); await p.waitForTimeout(300); const asked = await p.evaluate(() => window.suspends); eq('we stop it too', asked >= 2, true);
});
flow('a double tap on Start does not stop', {}, async (p) => { await toAsk(p); await p.press(0); await p.until('plan'); await p.waitForTimeout(900); await p.locator('#actions button').first().dblclick({ delay: 40 }); await p.waitForTimeout(900); eq('moving', await p.screen(), 'moving'); });
flow('back on the plan keeps the answers', {}, async (p) => { await toAsk(p); await p.locator('.chips label', { hasText: 'Tired' }).click(); await p.press(0); await p.until('plan'); await p.goBack(); await p.until('ask'); eq('still ticked', await p.locator('input[value=tired]').isChecked(), true); });
flow('something it cannot do is said', { plan: () => L({}) }, async (p) => { await go(p); await p.hear('गाना सुनाओ मुझे'); await p.waitForFunction(() => /can't do that/.test(document.querySelector('#ear').textContent), null, { timeout: 3000 }); eq('goes on', await p.screen(), 'moving'); });
flow('on a hidden page capture stays connected and motion pauses', {}, async (p) => {
  const hide = (on) => p.evaluate((on) => { Object.defineProperty(document, 'hidden', { configurable: true, value: on }); document.dispatchEvent(new Event('visibilitychange')); }, on);
  await toAsk(p); await hide(true); eq('capture stays connected', await p.evaluate(() => window.micLive), 1); await hide(false); await p.on2(); await p.press(0); await p.until('plan'); await p.press(0); await p.until('moving'); await p.waitForTimeout(500); await hide(true); eq('open', await p.evaluate(() => window.micLive), 1); await hide(false);
});
flow('a program file that does not load says so', { noisy: true }, async (p) => { await p.route('**/coach.js', (r) => r.abort()); await p.goto(process.env.SITE); await p.waitForFunction(() => /did not load/.test(document.querySelector('#title').textContent), null, { timeout: 27000 }); eq('a way out', (await labels(p)).length, 1); });

flow('last time is offered again, with one tap', { size: { width: 390, height: 844 } }, async (p) => {
  await p.evaluate((d) => { localStorage.way = JSON.stringify({ day: d, minutes: 5, clothes: true, tired: true }); }, day(1)); await p.reload(); await p.waitForTimeout(600);
  await tapText(p, 'Same again: Short on time, Office clothes'); await p.until('check'); await tapText(p, 'without the mic'); await p.until('plan');
  await p.press(1); await p.until('ask'); eq('only those two', await p.locator('#list :checked').evaluateAll((x) => x.map((b) => b.value)), ['minutes', 'clothes']);
});
flow('an old or broken "last time" is not offered', {}, async (p) => { for (const way of ['x', '{}', JSON.stringify({ day: day(20), clothes: true }), JSON.stringify({ day: day(1), minutes: 'x' }), JSON.stringify({ day: day(0), clothes: true })]) { await p.evaluate((w) => { localStorage.way = w; }, way); await p.reload(); await p.waitForTimeout(500); eq(way, await p.locator('#list ul button').count(), 3); eq('not there', /Same again/.test(await p.locator('#list').textContent()), false); } });

flow('a lost mic: failed reconnects do not put the pause off', {}, async (p) => {
  await go(p); const begun = Date.now(); await p.evaluate(() => { window.deaf = true; window.ws.onclose({ code: 1006 }); window.refusing = setInterval(() => window.ws?.onclose?.({ code: 1006 }), 500); });
  await p.until('paused', 9000); eq('after about 4 s', Date.now() - begun < 6500, true); await p.evaluate(() => clearInterval(window.refusing));
});
flow('a mic lost on the plan still pauses the moves', {}, async (p) => {
  await toAsk(p); await p.press(0); await p.until('plan'); await p.on2(); await p.evaluate(() => { window.deaf = true; window.ws.onclose({ code: 4000 }); }); await p.waitForTimeout(5000);
  await p.press(0); await p.until('moving'); await p.until('paused', 8000); eq('why', /can't hear you now/.test(await note(p)), true);
});
for (const words of ['okay enough', 'two three enough', 'टू थ्री इनफ']) flow(`enough, over the counting: ${words}`, {}, async (p) => { await go(p); await p.waitForFunction(() => /[1-9]/.test(document.querySelector('main').textContent)); await p.hear(words); await p.until('paused', 1500); });
flow('a call while the page is hidden pauses exercise without reopening capture', {}, async (p) => {
  await go(p); await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await p.evaluate(() => window.exerciseContext.suspend()); await p.until('paused'); eq('capture stays connected', await p.evaluate(() => window.micLive), 1);
  await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: false }); document.dispatchEvent(new Event('visibilitychange')); }); await p.on2(); eq('open again', await p.evaluate(() => window.micLive), 1);
});
flow('a mic lost while the page is hidden stays captured while STT reconnects', {}, async (p) => {
  await go(p); await p.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); window.deaf = true; window.ws.onclose({ code: 1006 }); });
  await p.until('paused', 8000); eq('capture stays connected', await p.evaluate(() => window.micLive), 1);
});
