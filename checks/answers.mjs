// Questions to the coach while moving, and the safety question answered aloud
import { L, day, eq, flow, labels, last, note, played, resting, toAsk } from './lib.mjs';

// Fix the route only when a question names the current or next movement.
const moves = ['seated_march', 'mini_squats', 'wall_press_ups', 'neck_turn', 'body_twist'];
const go = async (p) => { await toAsk(p); await p.press(0); await p.until('plan'); await p.press(0); await p.until('moving'); await p.waitForTimeout(600); };
const strip = (p, t) => p.waitForFunction((t) => document.querySelector('#voice').textContent.includes(t), t, { timeout: 3000 });
const count = (p) => p.waitForFunction(() => document.querySelector('main').classList.contains('counting'), null, { timeout: 25000 });
const talk = async (p) => { await p.press(0); await p.until('check'); await p.on2(); await p.waitForFunction(() => window.played.includes('safety_check')); };
const times = async (p, key) => (await played(p)).filter((k) => k === key).length;

flow('questions while moving change nothing', { moves }, async (p) => {
  await go(p); await p.hear('व्हाई दिस मूव'); await strip(p, 'climbing stairs');
  await p.hear('एम आई डूइंग इट राइट'); await strip(p, 'There is no camera');
  await p.hear('व्हाट्स नेक्स्ट'); await strip(p, 'After this comes: Mini-squats.');
  await count(p); await p.hear('हाउ टू डू दिस'); await strip(p, "Hold the seat. Don't lean back.");
  await p.hear('से दैट अगेन'); await strip(p, "Hold the seat. Don't lean back.");
  eq('same move, still moving', [await p.screen(), await p.title(), (await p.locator('#step').textContent())], ['moving', 'Seated march', 'Seated march, 1 of 5']); eq('nothing sent', p.asked, []);
  await count(p); await p.hear('एम आई डूइंग इट राइट'); await strip(p, "check this yourself. Hold the seat."); await p.snap('a-right');
});
flow('a question while paused is answered in writing', { lang: 'hi', moves }, async (p) => {
  await go(p); await p.hear('रुको'); await p.until('paused'); await p.hear('अगला क्या है'); await p.waitForTimeout(300); eq('written', (await note(p)).includes('इसके बाद है: छोटे स्क्वाट।'), true); eq('still paused', await p.screen(), 'paused');
});
flow('safety aloud: no goes on', {}, async (p) => {
  await talk(p); eq('hint', await p.ear(), 'Listening. Tell me whether you have any of these symptoms.'); await p.snap('a-check'); await p.hear('नो'); await p.until('ask', 4000); await p.on2(); await p.waitForFunction(() => window.played.includes('ask')); eq('said back', (await played(p)).slice(-2), ['safety_ok', 'ask']);
  await p.press(0); await p.until('plan'); await p.press(0); await p.until('moving');
});
flow('safety aloud: no, wait, yes', {}, async (p) => { await talk(p); await p.hear('नो'); await p.hear('वेट यस'); await p.waitForTimeout(1800); eq('not gone on', await p.screen(), 'check'); eq('asked again', await times(p, 'safety_check'), 2); });
flow('safety aloud: danger does not wait', {}, async (p) => { await talk(p); await p.hear('माय चेस्ट हर्ट्स', false); await p.until('help', 500); });
flow('safety aloud: yes', { lang: 'hi' }, async (p) => { await talk(p); await p.hear('हाँ'); await p.until('help', 3000); eq('rests', await resting(p), true); });
flow('safety aloud: a cold', { lang: 'mr' }, async (p) => { await talk(p); await p.hear('सर्दी झाली आहे'); await p.until('home', 3000); eq('rests', await resting(p), true); });
flow('safety aloud: unclear twice keeps listening', {}, async (p) => {
  await talk(p); await p.hear('स्टार्ट'); await p.waitForTimeout(1600); await p.on2(); eq('asked again', await times(p, 'safety_check'), 2);
  await p.hear('ओके'); await p.waitForTimeout(1800); await p.on2(); eq('mic stays available', [await p.screen(), await p.evaluate(() => !!window.ws), await times(p, 'safety_check')], ['check', true, 2]);
  await p.press(0); await p.until('ask'); await p.on2(); eq('nothing said back after a tap', (await played(p)).includes('safety_ok'), false);
});
flow('safety: no mic for those who tap', {}, async (p) => { await p.press(1); await p.until('check'); await p.waitForTimeout(2000); eq('never asked', await p.evaluate(() => window.micAsked ?? 0), 0); });
flow('safety: mic refused, a tap goes on', { mic: 'deny' }, async (p) => { await p.press(0); await p.until('check'); await p.waitForTimeout(1800); eq('ear', await p.ear(), "I can't hear you. Use the buttons."); await p.press(0); await p.until('ask'); await p.waitForTimeout(1500); eq('not asked twice', await p.evaluate(() => window.micAsked), 1); });
flow('mic lost: said aloud', {}, async (p) => { await go(p); await p.evaluate(() => { window.deaf = true; window.ws.onclose({ code: 1006 }); }); await p.until('paused', 8000); await p.waitForTimeout(100); eq('aloud', (await played(p)).at(-1), 'cant_hear'); });
flow('mic lost without sound: only written', {}, async (p) => {
  await go(p); await p.hear('द बेबी इज स्लीपिंग'); await p.evaluate(() => { window.deaf = true; window.ws.onclose({ code: 1006 }); }); await p.until('paused', 8000); await p.waitForTimeout(100); eq('quiet', (await played(p)).includes('cant_hear'), false);
});
flow('a sore knee from two months ago is still asked about', { last: { day: day(60), moves: ['neck_turn'], sore: [{ place: 'leg', part: 'knee' }] } }, async (p) => {
  await p.enter(); await p.until('followup'); eq('asked', await p.title(), 'Last time we rested your knee. How is it today?'); await p.press(1); await p.until('ask'); await p.press(0); await p.until('plan'); eq('rested', /rest that leg/.test(await p.locator('#list').textContent()), true); eq('kept', (await last(p)).sore.length, 1);
});
flow('safety aloud: leaving and coming back keeps capture, narration remains interruptible', { long: 'safety_check' }, async (p) => {
  const hidden = (on) => p.evaluate((on) => { Object.defineProperty(document, 'hidden', { configurable: true, value: on }); document.dispatchEvent(new Event('visibilitychange')); }, on);
  await talk(p); await p.hear('स्टार्ट'); await hidden(true); await p.waitForFunction(() => window.played.filter((k) => k === 'safety_check').length === 2); await hidden(false); await p.waitForTimeout(500);
  eq('listens while it is spoken', await p.evaluate(() => !!window.ws), true); await p.on2();
});
flow('no chair still gets through after an answer', { lang: 'hi', plan: () => L({ noChair: true }, { noChair: 'कुर्सी नहीं है' }) }, async (p) => {
  await go(p); await p.hear('क्या मैं सही कर रहा हूँ'); await strip(p, 'कैमरा नहीं है'); await p.waitForTimeout(11000); await p.hear('कुर्सी नहीं है'); await p.until('plan', 3000);
});
flow('enough and no more still stop just after an answer', {}, async (p) => {
  await go(p); for (const words of ['मूविंग ईजिली इनफ', 'चेक दिस योरसेल्फ नो मोर', 'थ्री फोर नो मोर']) {
    await p.hear('एम आई डूइंग इट राइट'); await strip(p, 'There is no camera'); await p.waitForTimeout(600); await p.hear(words); await p.until('paused', 2000); await p.press(0); await p.until('moving'); await p.waitForTimeout(300);
  }
});
flow('the coach hearing its own answer sends nothing', { lang: 'hi' }, async (p) => {
  await go(p); await p.hear('क्या मैं सही कर रहा हूँ'); await strip(p, 'कैमरा नहीं है'); await p.waitForTimeout(8500); await p.hear('यहाँ कैमरा नहीं है, इसलिए यह आप ख़ुद देख लीजिए। सीट पकड़कर बैठिए। पीछे मत झुकिए।'); await p.waitForTimeout(500);
  eq('nothing sent', [p.asked, await p.screen()], [[], 'moving']); await p.hear('दीवार नहीं है'); await p.waitForTimeout(500); eq('no wall is sent', p.asked, ['दीवार नहीं है']);
});
