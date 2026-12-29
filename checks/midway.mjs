import { L, day, eq, flow, labels, last, note, played, resting, tell, toAsk } from './lib.mjs';

const status = (p, s) => p.waitForFunction((s) => document.querySelector('main').dataset.status === s, s, { timeout: 6000 });
const go = async (p) => { await toAsk(p); await p.press(0); await p.until('plan'); await p.press(0); await p.until('moving'); await p.waitForTimeout(600); };
const reply = (p) => p.evaluate(() => (document.querySelector('main').dataset.screen === 'moving' ? document.querySelector('#voice').textContent : document.querySelector('#note').textContent));
const said = (p, t) => p.waitForFunction((t) => (document.querySelector('main').dataset.screen === 'moving' ? document.querySelector('#voice') : document.querySelector('#note')).textContent.includes(t), t, { timeout: 3000 });
flow('tired in the middle, then go back', { lang: 'hi', moves: ['seated_march', 'mini_squats', 'calf_raises', 'side_bend', 'neck_turn'] }, async (p) => {
  await go(p); await p.hear('थक गया'); await said(p, 'ठीक है, अब से हल्का करेंगे।'); const n = await reply(p); tell('   ', n.replace(/\n/g, ' | '));
  eq('their words', n.includes('“थक गया”'), true); eq('no hard moves', /स्क्वाट|पुश/.test(n), false); eq('still moving', await p.screen(), 'moving'); await p.snap('z-tired');
  await p.hear('पहले जैसा कर दो'); await said(p, 'ठीक है, पहले जैसा कर देते हैं।'); eq('hard moves are back', /स्क्वाट/.test(await reply(p)), true); eq('nothing sent', p.asked, []);
});
flow('how many left, and next', { moves: ['seated_march', 'mini_squats', 'calf_raises', 'side_bend', 'neck_turn'] }, async (p) => {
  await go(p); await p.hear('हाउ मेनी लेफ्ट'); await said(p, 'Four more after this.'); eq('nothing changed', await p.title(), 'Seated march');
  await p.hear('नेक्स्ट'); await said(p, "We'll leave that one."); await p.waitForFunction(() => /Mini-squats/.test(document.querySelector('#title').textContent), null, { timeout: 25000 });
  await p.hear('हाउ मेनी लेफ्ट'); await said(p, 'Three more after this.');
});
flow('two minutes left, through the server; the coach itself is not sent', { plan: (t) => (/मिनट/.test(t) ? L({ minutes: 2 }, { minutes: 'two minutes left' }) : L({})) }, async (p) => {
  await go(p); await p.hear('होल्ड द चेयर, स्लोली।'); await p.hear('शोल्डर्स डाउन'); await p.waitForTimeout(400); eq('own voice stays here', p.asked, []);
  await p.hear('टू मिनट्स लेफ्ट'); await said(p, "Okay, we'll finish in time."); const n = await reply(p); eq('words', n.includes('“two minutes left”'), true); tell('   ', n.replace(/\n/g, ' | '));
  await p.hear('द वेदर इज नाइस'); await p.waitForTimeout(500); eq('unclear: it goes on', [await p.screen(), p.asked.length], ['moving', 2]);
});
flow('slow server answer after stop is ignored', { plan: () => ({ ...L({ tired: true }, { tired: 'x' }), delay: 700 }) }, async (p) => {
  await go(p); await p.hear('माय बॉस इज कॉलिंग'); await p.hear('रुको'); await p.until('paused'); await p.waitForTimeout(1200); eq('changed, but still paused', [await p.screen(), (await note(p)).includes('lighter')], ['paused', true]);
});
flow('ill, through the server', { plan: () => L({ unwell: true }, { unwell: 'fever' }) }, async (p) => { await go(p); await p.hear('आई हैव अ फीवर नाउ'); await p.until('rest'); eq('spoken', (await played(p)).slice(-1)[0] === 'sit_or_lie' || (await played(p)).includes('sit_or_lie'), true); });
flow('model says sore: never decides pain', { plan: () => L({ soreLeg: true }, { soreLeg: 'leg' }) }, async (p) => { await go(p); await p.hear('माय लेग इज नॉट नाइस'); await p.waitForTimeout(600); eq('goes on', [await p.screen(), p.asked.length], ['moving', 1]); });
flow('baby asleep: silent, then back', {}, async (p) => {
  await go(p); const a = await p.evaluate(() => window.scheduled); await p.hear('द बेबी इज स्लीपिंग'); await said(p, 'No voice. Follow the figure.'); eq('nothing more is said', await p.evaluate(() => window.scheduled), a);
  await p.hear('गो बैक'); await said(p, 'Okay, back to how it was.'); eq('voice is back', await p.evaluate(() => window.scheduled) > a, true);
});
flow('headache in the middle', { lang: 'hi' }, async (p) => {
  await go(p); await p.hear('सिर में दर्द', false); await p.until('paused', 300); await p.hear('सिर में दर्द है'); await p.until('rest'); await p.waitForTimeout(1200); eq('spoken', (await played(p)).slice(-2), ['sit_or_lie', 'rest_day']); await p.snap('z-rest');
  await p.press(0); await p.until('home'); eq('rest today', await p.locator('#actions button').count(), 2);
});
flow('feeling sick', {}, async (p) => { await go(p); await p.hear('आई फील सिक', false); await p.until('dizzy', 1500); });
flow('cramp, asked aloud, somewhere else', { size: { width: 360, height: 640 } }, async (p) => {
  await go(p); await p.hear('क्रैम्प'); await p.until('where'); await p.waitForTimeout(700); eq('asked aloud', (await played(p)).at(-1), 'which_part'); eq('hint', await p.ear(), 'Listening. Say where it hurts.'); await p.snap('z-where');
  await p.locator('#actions button', { hasText: 'Somewhere else' }).click(); await p.until('rest');
});
flow('head as the answer to where', {}, async (p) => { await go(p); await p.hear('क्रैम्प'); await p.until('where'); await p.hear('स्टमक'); await p.until('rest'); });
flow('hints, and start goes on after a skipped move', { moves: ['seated_march', 'mini_squats', 'hand_open_close'] }, async (p) => {
  await go(p); await p.hear('रुको'); await p.until('paused'); eq('paused', await p.ear(), 'Listening. Tell me when you want to continue.'); await p.hear('स्टार्ट'); await p.until('moving'); await p.waitForTimeout(300);
  await p.hear('माय नेक हर्ट्स'); await p.until('eased'); await p.waitForTimeout(700); eq('eased', await p.ear(), 'Listening. Tell me when you want to continue.'); await p.hear('स्टार्ट'); await p.until('moving');
});
flow('hints, sit first after knee pain while standing', { moves: ['mini_squats', 'neck_turn'] }, async (p) => {
  await go(p); await p.waitForFunction(() => /Mini-squats/.test(document.querySelector('#title').textContent), null, { timeout: 25000 }); await p.hear('माय नी हर्ट्स'); await p.until('eased'); await p.waitForTimeout(700); eq('sit first', await p.ear(), 'Listening. Tell me when you are sitting on the chair.');
  await p.hear('स्टार्ट'); await p.waitForTimeout(300); eq('not before sitting', await p.screen(), 'eased'); await p.hear("आई एम सीटेड"); await p.waitForTimeout(500); eq('goes on or done', ['moving', 'eased'].includes(await p.screen()), true);
});
flow('pain after a change, and go back cannot undo it', { moves: ['seated_march', 'mini_squats', 'hand_open_close', 'neck_turn'] }, async (p) => {
  await go(p); await p.hear('टायर्ड'); await said(p, 'lighter from here'); await p.hear('माय नेक हर्ट्स'); await p.until('eased'); eq('no neck move', (await note(p)).includes('Neck'), false); await p.waitForTimeout(700); if (await p.locator('#actions button').count() > 1) { await p.hear('स्टार्ट'); await p.until('moving'); await p.waitForTimeout(400); await p.hear('गो बैक'); await p.waitForTimeout(300); eq('nothing undone', (await note(p)).includes('back to how'), false); }
});
flow('skip everything ends kindly', { plan: () => L({ minutes: 1 }, {}) }, async (p) => {
  await toAsk(p); await p.hear('वन मिनट ओनली यार'); await p.until('plan'); await p.press(0); await p.until('moving'); await p.waitForTimeout(500); for (let i = 0; i < 5 && await p.screen() === 'moving'; i++) { await p.hear('नेक्स्ट'); await p.waitForTimeout(250); } eq('end', [await p.screen(), await p.title()], ['eased', 'We can finish here. That counts too.']);
});
flow('did not get it: said aloud while continuing to listen', { plan: () => L({}), clip: 900 }, async (p) => {
  await toAsk(p); await p.hear('ब्ला ब्ला ब्ला'); await status(p, 'retry'); await p.waitForTimeout(150); eq('aloud', (await played(p)).at(-1), 'retry'); eq('mic remains open', await p.evaluate(() => !!window.ws), true); await p.waitForFunction(() => !!window.ws, null, { timeout: 4000 }); eq('text stays', (await p.ear()).startsWith("I didn't get that"), true);
  await p.waitForTimeout(200); await p.hear('सब दर्द कर रहा है'); await status(p, 'whereSore'); await p.waitForTimeout(150); eq('which part, aloud', (await played(p)).at(-1), 'which_part');
});
flow('silence gets one example', {}, async (p) => { await toAsk(p); await p.waitForFunction(() => window.played.at(-1) === 'example', null, { timeout: 18000 }); eq('mic remains open', await p.evaluate(() => !!window.ws), true); await p.on2(); eq('ask', await p.screen(), 'ask'); });
flow('quiet: nothing aloud on ask', { plan: () => L({}) }, async (p) => { await p.locator('#actions button', { hasText: 'Start without sound' }).click(); await p.until('check'); await p.press(0); await p.until('ask'); await p.on2(); await p.hear('ब्ला ब्ला'); await status(p, 'retry'); await p.waitForTimeout(300); eq('silent', await played(p), []); });
flow('sore is remembered before any session', { last: { day: day(1), moves: ['neck_turn'], sore: [] } }, async (p) => {
  await toAsk(p); await p.hear('माय नी हर्ट्स'); await p.until('plan'); eq('saved', await last(p), { day: day(0), moves: ['neck_turn'], movedOn: day(1), sore: [{ place: 'leg', part: 'knee' }] }); await p.reload(); await p.waitForTimeout(500); await p.enter(); await p.until('ask'); eq('kept', await p.locator('input[value=soreLeg]').isChecked(), true);
});
flow('headache on ask rests; help me choose does not alarm', { plan: () => L({}) }, async (p) => { await toAsk(p); await p.hear('हेल्प मी चूज़ एन एक्सरसाइज़'); await p.waitForTimeout(400); eq('no alarm', await p.screen(), 'ask'); await status(p, 'retry'); await p.on2().catch(() => {}); await p.waitForFunction(() => !!window.ws); await p.waitForTimeout(100); await p.hear('आई हैव अ हेडेक'); await p.until('plan'); eq('rest', await p.title(), 'Rest is fine too. See you tomorrow'); });
flow('Space stops', {}, async (p) => { await go(p); await p.keyboard.press('Space'); await p.until('paused', 500); });
for (const [lang, size] of [['en', [360, 640]], ['hi', [360, 640]], ['mr', [390, 664]], ['hi', [390, 664]]]) flow(`status in view ${lang} ${size}`, { lang, size: { width: size[0], height: size[1] }, plan: () => L({}) }, async (p) => {
  await toAsk(p); const seen = () => p.evaluate(() => { const e = document.querySelector('#ear').getBoundingClientRect(), a = document.querySelector('#actions').getBoundingClientRect(); return e.height > 0 && e.top >= 0 && e.bottom <= a.top; });
  eq('listening', await seen(), true); await p.hear('ब्ला ब्ला'); await status(p, 'retry'); eq('retry', await seen(), true); await p.snap(`z-ask-${lang}-${size[0]}`);
});
flow('standing up counts down, and "Next exercise" skips one move a time', { moves: ['mini_squats', 'seated_march', 'neck_turn'] }, async (p) => {
  await p.enter(false); await p.until('ask'); await p.press(0); await p.until('plan'); await p.press(0); await p.until('moving'); await p.waitForTimeout(1200);
  eq('counts down, not repetitions', await p.evaluate(() => [/^\d+$/.test(document.querySelector('#count').dataset.wait), document.querySelector('main').classList.contains('counting')]), [true, false]);
  await p.locator('#actions button').nth(2).dblclick(); await p.waitForTimeout(500);
  eq('a double tap skips one', await p.locator('#step').textContent(), 'Seated march, 1 of 2');
  await p.waitForTimeout(700); await p.press(2); await p.waitForTimeout(1200); await p.press(2); await p.until('eased');
});
