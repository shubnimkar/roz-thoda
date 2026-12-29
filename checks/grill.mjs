// What seven testers found on 27 December 2026
import { L, day, eq, flow, labels, last, note, played, resting, toAsk } from './lib.mjs';

// Named pose/transition checks use a fixed route; general checks exercise the full catalogue.
const moves = ['seated_march', 'mini_squats', 'wall_press_ups', 'neck_turn', 'body_twist'];
const go = async (p) => { await toAsk(p); await p.press(0); await p.until('plan'); await p.press(0); await p.until('moving'); await p.waitForTimeout(600); };
const stays = async (p, what, want, ms = 900) => { await p.waitForTimeout(ms); eq(what, await p.screen(), want); };
const knee = { day: day(1), moves: ['neck_turn'], sore: [{ place: 'leg', part: 'knee' }] };
const voice = (p) => p.locator('#voice').textContent();
const standing = (p) => p.waitForFunction(() => /Mini-squats/.test(document.querySelector('#title').textContent), null, { timeout: 25000 });

flow('grill: a racing heart while paused is not "slower"', {}, async (p) => { await go(p); await p.hear('रुको'); await p.until('paused'); await p.hear('दिल बहुत तेज़ चल रहा है'); await p.until('help', 1500); });
flow('grill: talk in the room does not start a paused session', { plan: () => L({}) }, async (p) => {
  await go(p); await p.hear('रुको'); await p.until('paused');
  for (const words of ['टीवी बहुत तेज़ है', 'जरा धीरे बोलो']) { await p.hear(words); await stays(p, words, 'paused'); }
  await p.hear('स्टार्ट'); await p.until('moving');
});
flow('grill: enough, with a count after it or "slower" before it', {}, async (p) => {
  await go(p); await p.hear('थ्री फोर इनफ फाइव'); await p.until('paused', 1500); await p.press(0); await p.until('moving');
  await p.waitForTimeout(400); await p.hear('slower'); await p.waitForTimeout(500); await p.hear('ओके स्लोअर इनफ'); await p.until('paused', 1500);
});
flow('grill: not seated yet', { moves }, async (p) => {
  await go(p); await p.hear('नेक्स्ट'); await standing(p); await p.hear('माय नी हर्ट्स'); await p.until('eased'); await p.waitForTimeout(700);
  await p.hear('आई एम नॉट सीटेड येट'); await stays(p, 'still waiting', 'eased'); await p.hear('आई एम सीटेड'); await p.until('moving');
});
flow('grill: pain and feeling sick in one sentence', {}, async (p) => { await go(p); await p.hear('माय नी हर्ट्स', false); await p.until('paused'); await p.hear('माय नी हर्ट्स आई फील सिक'); await p.until('dizzy', 1500); });
flow('grill: a knee and an arm: get help stays', {}, async (p) => {
  await go(p); await p.hear('माय आर्म हर्ट्स'); await p.until('eased'); await p.waitForTimeout(700); await p.hear('माय नी हर्ट्स'); await p.waitForTimeout(700);
  eq('get help', (await labels(p)).includes('Get help'), true); eq('both warnings', [/chest feels tight/.test(await note(p)), /knee locks/.test(await note(p))], [true, true]);
});
flow('grill: a knee and an arm in one sentence', {}, async (p) => { await go(p); await p.hear('माय नी एंड माय आर्म हर्ट्स'); await p.until('eased'); eq('get help', (await labels(p)).includes('Get help'), true); });
flow('grill: cramp after shoulder pain asks where', { moves }, async (p) => {
  await go(p); await p.hear('शोल्डर पेन'); await p.until('eased'); await p.waitForTimeout(700); await p.hear('क्रैम्प'); await p.until('where', 1500);
  await p.locator('#actions button', { hasText: 'Knee, hip' }).click(); await p.until('eased'); eq('both kept', (await last(p)).sore.map((s) => s.place).sort(), ['arm', 'leg']);
  await p.waitForTimeout(700); await p.press(0); await p.until('moving');
});
flow('grill: cramp in the chest after shoulder pain', {}, async (p) => { await go(p); await p.hear('शोल्डर पेन'); await p.until('eased'); await p.waitForTimeout(700); await p.hear('क्रैम्प'); await p.until('where', 1500); await p.hear('चेस्ट'); await p.until('help'); });
flow('grill: a late answer still counts after pain', { plan: () => ({ ...L({ unwell: true }, { unwell: 'x' }), delay: 1500 }) }, async (p) => { await go(p); await p.hear('मुझे अभी कुछ अजीब लगा यार'); await p.hear('शोल्डर पेन'); await p.until('eased'); await p.until('rest', 3000); eq('rest', await resting(p), true); });
flow('grill: a late "no chair" still counts after pain', { plan: () => ({ ...L({ noChair: true }, { noChair: 'x' }), delay: 1500 }) }, async (p) => { await go(p); await p.hear('वो चेयर टूट गई यार'); await p.hear('शोल्डर पेन'); await p.until('eased'); await p.waitForTimeout(1900); eq('warning and help stay', [await p.screen(), (await labels(p)).includes('Get help')], ['eased', true]); });
flow('grill: sore arm and no chair: the neck turn is done standing', { plan: () => L({ noChair: true, soreArm: true }, { noChair: 'x', soreArm: 'x' }) }, async (p) => { await toAsk(p); await p.hear('नो चेयर, आर्म पेन'); await p.until('plan'); eq('can start', (await labels(p))[0], 'Start'); eq('one move', (await p.locator('#list ol li').allTextContents()).length, 1); await p.press(0); await p.until('moving'); await p.waitForTimeout(3000); eq('no chair drawn', await p.locator('#figure .chair').count(), 0); await p.snap('x-standing-neck'); });
flow('grill: sore arm, sore neck and no chair: it asks for a chair', { plan: () => L({ noChair: true, soreArm: true, soreNeck: true }, { noChair: 'x', soreArm: 'x', soreNeck: 'x' }) }, async (p) => { await toAsk(p); await p.hear('नो चेयर, आर्म एंड नेक पेन'); await p.until('plan'); eq('asks for a chair', (await labels(p))[0], 'I have a chair now'); });
flow('grill: go back on "where does it hurt" is not a back', {}, async (p) => { await go(p); await p.hear('क्रैम्प'); await p.until('where'); await p.waitForTimeout(700); await p.hear('गो बैक'); await p.until('paused', 1500); eq('nothing saved', (await last(p))?.sore ?? [], []); });
flow('grill: a fever in the session, and the server is down', { plan: () => ({ status: 502 }), noisy: true }, async (p) => { await go(p); await p.hear('आई हैव अ फीवर नाउ'); await p.until('rest', 1500); });
flow('grill: must sit is kept after "no chair"', { plan: (t) => (/चेयर/.test(t) ? L({ noChair: true }, { noChair: 'x' }) : L({ seated: true }, { seated: 'need to sit' })) }, async (p) => {
  await go(p); await p.hear('आई नीड टू सिट'); await p.waitForTimeout(700); await p.hear('वो चेयर टूट गई यार'); await p.until('plan'); await p.press(0); await p.waitForTimeout(800);
  eq('seated only', /Mini-squats|Calf|press-ups|Side bend/.test(await p.locator('#list').textContent()), false);
});
flow('grill: half-heard knee pain is kept when they finish', {}, async (p) => { await go(p); await p.hear('माय नी हर्ट्स', false); await p.until('paused'); await p.locator('#actions button', { hasText: 'Finish' }).click(); await p.until('done'); eq('knee', (await last(p)).sore, [{ place: 'leg', part: 'knee' }]); });
flow('grill: the light session after "better" survives a reload', { last: knee }, async (p) => {
  const plan = async () => { await p.press(0); await p.until('plan'); return /Mini-squats|Calf|press-ups/.test(await p.locator('#list').textContent()); };
  await p.enter(); await p.until('followup'); await p.press(0); await p.until('ask'); eq('light', await plan(), false);
  await p.reload(); await p.waitForTimeout(500); await p.enter(); await p.until('ask'); eq('light again', await plan(), false);
});
flow('grill: a tap meant for the screen before does not close Help', {}, async (p) => {
  await toAsk(p); await p.hear('हेल्प मी'); await p.until('help'); await p.press(1); await stays(p, 'help stays', 'help', 300); eq('rest stays', await resting(p), true);
  await p.waitForTimeout(1500); await p.press(1); await p.until('check');
});
flow('grill: nor answers the next question', { last: knee }, async (p) => {
  await p.press(0); await p.until('check'); await p.waitForFunction(() => !!window.ws); await p.waitForTimeout(100); await p.hear('नो'); await p.until('followup');
  await p.waitForTimeout(550); await p.evaluate(() => { if (!document.querySelector('main').inert) document.querySelector('#actions button').click(); }); await stays(p, 'not better by a stray tap', 'followup', 300);
});
for (const [words, want] of [['यस', 'help'], ['आई हैव अ फीवर', 'home']]) flow(`grill: "${words}", then a tap on No`, {}, async (p) => {
  await p.press(0); await p.until('check'); await p.waitForFunction(() => !!window.ws); await p.waitForTimeout(100); await p.hear(words); await p.waitForTimeout(200); if (await p.screen() === 'check') await p.press(0); await p.until(want, 3000); await stays(p, 'no session', want); eq('rest', await resting(p), true);
});
flow('grill: the date of the phone went back', { last: { ...knee, day: day(-2) } }, async (p) => { await p.enter(); await p.until('followup'); });
flow('grill: another tab: its sore place and its rest day stay', {}, async (p) => {
  await toAsk(p); await p.locator('input[value=soreArm]').click(); await p.press(0); await p.until('plan');
  await p.evaluate(() => { const was = JSON.parse(localStorage.last); was.sore.push({ place: 'back', part: 'back' }); localStorage.last = JSON.stringify(was); localStorage.rest = JSON.stringify({ serious: false, until: Date.now() + 5 * 36e5 }); });
  await p.press(1); await p.until('ask'); await p.press(0); await p.until('plan'); eq('both', (await last(p)).sore.map((s) => s.place).sort(), ['arm', 'back']); eq('rest', await resting(p), true);
});
flow('grill: a sore place unticked again is not remembered', {}, async (p) => { await toAsk(p); await p.locator('input[value=soreArm]').click(); await p.press(0); await p.until('plan'); await p.press(1); await p.until('ask'); await p.waitForTimeout(600); await p.locator('input[value=soreArm]').click(); await p.press(0); await p.until('plan'); eq('none', (await last(p)).sore, []); });
flow('grill: forgotten places are gone tomorrow, also after a session', { last: { ...knee, day: day(0) } }, async (p) => {
  await p.profile(); await p.locator('.panel button', { hasText: 'Forget' }).click(); await p.until('forget'); await p.press(0); await p.until('home');
  await p.waitForTimeout(600); await p.press(0); await p.until('name'); await p.locator('#list .name').fill('Asha'); await p.locator('#list .name').press('Enter'); await p.until('health'); await p.press(0); await p.until('check'); await p.press(0); await p.until('ask'); await p.on2(); await p.press(0); await p.until('plan'); eq('for today only', (await last(p)).sore, [{ place: 'leg', part: 'knee', once: true }]);
});
flow('slow: grill: a frozen server pauses the coach', {}, async (p) => { await go(p); await p.evaluate(() => { window.frozen = window.deaf = true; }); await p.until('paused', 13000); eq('says why', /can't hear/.test(await note(p)), true); });
flow('slow: grill: hearing that comes and goes pauses the coach', {}, async (p) => { await go(p); await p.evaluate(() => { window.flap = setInterval(() => { if (window.ws) window.ws.onclose({ code: 1006 }); }, 1900); }); await p.until('paused', 16000); });
flow('grill: sound stuck on the way is not listening', {}, async (p) => { await go(p); await p.evaluate(() => { window.stuck = true; }); await p.waitForFunction(() => document.querySelector('#ear').className !== 'on', null, { timeout: 7000 }); });
flow('grill: resume without the mic leaves the mic off', {}, async (p) => { await go(p); await p.evaluate(() => { window.deaf = true; window.ws.onclose({ code: 1006 }); }); await p.until('paused', 8000); eq('the promise', /without the mic/.test(await note(p)), true); await p.press(0); await p.until('moving'); await p.waitForTimeout(1500); eq('mic', await p.evaluate(() => window.micLive), 0); });
flow('grill: backgrounding does not recreate the microphone', {}, async (p) => {
  await p.enter(); await p.until('ask'); await p.evaluate(() => { window.away = true; Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.away }); document.dispatchEvent(new Event('visibilitychange')); }); await p.waitForTimeout(1500); eq('capture preserved', await p.evaluate(() => window.micLive), 1);
  await p.evaluate(() => { window.away = false; document.dispatchEvent(new Event('visibilitychange')); }); await p.on2();
});
flow('grill: moves without a mic that is still starting', { mic: 'slow' }, async (p) => { await p.enter(); await p.until('ask'); await p.press(0); await p.until('plan'); await p.press(0); await p.until('moving'); await p.until('paused', 7000); });
flow('grill: help and "I can\'t hear you" are there before the internet goes', {}, async (p) => {
  const got = []; p.on('response', (r) => got.push(r.url().split('/').pop().split('?')[0])); await go(p); await p.waitForTimeout(1500);
  for (const key of ['help', 'cant_hear', 'sit_or_lie', 'which_part']) eq(key, got.includes(`${key}.mp3`), true);
});
flow('grill: the session stands still behind "where does it hurt"', {}, async (p) => {
  await go(p); await p.hear('दर्द', false); await p.until('paused'); await p.press(0); await p.until('moving'); await p.hear('दर्द है'); await p.waitForTimeout(700); eq('asks', await p.screen(), 'where'); eq('clock', await p.evaluate(() => window.sounds.some((s) => s.state === 'suspended')), true);
});
flow('grill: go back does not bring back a sore move', { moves: ['neck_turn', 'wall_press_ups', 'seated_heel_raise', 'seated_toe_raise'] }, async (p) => {
  await go(p); await p.hear('माय आर्म हर्ट्स'); await p.until('eased'); await p.waitForTimeout(700); await p.hear('स्टार्ट'); await p.until('moving'); await p.waitForTimeout(400);
  await p.hear('टायर्ड'); await p.waitForTimeout(500); await p.hear('गो बैक'); await p.waitForTimeout(400); const text = await voice(p); eq('back', /back to how it was/.test(text), true); eq('no press-ups', /press-ups|twist/i.test(text), false);
});
flow('slow: grill: silence is never a no', { clip: 100 }, async (p) => {
  await p.press(0); await p.until('check'); await p.waitForTimeout(34000); eq('still asking', await p.screen(), 'check'); eq('asked twice', (await played(p)).filter((k) => k === 'safety_check').length, 2); eq('mic remains available', await p.evaluate(() => window.micLive), 1);
});
flow('grill: a condition means a doctor first', {}, async (p) => { await p.health(); await p.locator('input[value=condition]').click(); await p.press(0); await p.until('doctor'); await p.locator('#actions button', { hasText: 'Not yet' }).click(); await p.until('home'); await p.waitForTimeout(600); await p.press(0); await p.waitForTimeout(700); eq('no session', await p.screen(), 'doctor'); });
flow('grill: half a sentence about the chest stops the moves', {}, async (p) => { await go(p); await p.hear('सीने में', false); await p.until('help', 1500); eq('112', (await labels(p))[0], 'Call 112'); });
flow('grill: the knee warning is shown', {}, async (p) => { await go(p); await p.hear('माय नी हर्ट्स'); await p.until('eased'); eq('warning', /can't take your weight/.test(await note(p)), true); });
// A phone of 390 by 844 with the page at 150%, and a very small one
for (const lang of ['en', 'hi', 'mr']) for (const [w, h] of [[240, 427], [320, 460]]) {
  const inView = (p, what) => p.evaluate((what) => {
    const e = [...document.querySelectorAll(what)].at(-1), box = e.getBoundingClientRect(), foot = document.querySelector('.foot');
    const bottom = foot.contains(e) ? innerHeight : Math.min(innerHeight, foot.getBoundingClientRect().top);
    return box.height > 0 && box.top >= 0 && box.bottom <= bottom + 1;
  }, what);
  flow(`grill: large print, ${lang} ${w}x${h}`, { lang, size: { width: w, height: h } }, async (p) => {
    await p.press(0); await p.until('check'); await p.on2(); await p.waitForTimeout(600); await p.snap(`g-check-${lang}-${w}`); eq('yes in view', await inView(p, '#actions button:nth-last-child(3)'), true);
    await p.press(0); await p.until('ask'); await p.press(0); await p.until('plan'); await p.press(0); await p.until('moving'); await p.waitForFunction(() => /\d/.test(document.querySelector('#count').textContent), null, { timeout: 25000 }); await p.snap(`g-moving-${lang}-${w}`);
    for (const what of ['#title', '#note', '#count', '.stop']) eq(what, await inView(p, what), true);
  });
  flow(`grill: get help in view, ${lang} ${w}x${h}`, { lang, size: { width: w, height: h } }, async (p) => { await go(p); await p.hear('शोल्डर पेन'); await p.until('eased'); await p.snap(`g-eased-${lang}-${w}`); eq('get help', await inView(p, '#actions button'), true); });
}
flow('grill: a spoken answer fits on the screen', { lang: 'mr', size: { width: 360, height: 640 } }, async (p) => { await go(p); await p.hear('मी बरोबर करतेय का'); await p.waitForTimeout(600); await p.snap('g-answer'); eq('not cut', await p.evaluate(() => { const e = document.querySelector('#ear'); return e.scrollHeight <= e.clientHeight + 2; }), true); });
// From the review of these fixes
flow('grill: a second screen gets its own wait', {}, async (p) => {
  await go(p); await p.hear('माय शोल्डर', false); await p.hear('माय शोल्डर हर्ट्स', false); await p.until('paused'); await p.waitForTimeout(900); await p.hear('माय शोल्डर हर्ट्स'); await p.until('eased', 300);
  await p.waitForTimeout(600); eq('still waiting', await p.evaluate(() => document.querySelector('main').inert), true); await p.waitForTimeout(900); eq('then not', await p.evaluate(() => document.querySelector('main').inert), false);
});
flow('grill: pain said again after "forget everything" is asked about tomorrow', { last: { day: day(0), moves: [], sore: [{ place: 'arm', part: 'arm', once: true }] } }, async (p) => { await toAsk(p); await p.hear('माय शोल्डर हर्ट्स'); await p.waitForTimeout(300); eq('kept', (await last(p)).sore, [{ place: 'arm', part: 'arm' }]); });
flow('grill: an arm that was sore before still offers get help', { last: { day: day(0), moves: [], sore: [{ place: 'arm', part: 'arm' }] } }, async (p) => { await go(p); await p.hear('माय नी हर्ट्स'); await p.until('eased'); await p.waitForTimeout(1400); await p.hear('माय आर्म हर्ट्स'); await p.waitForTimeout(500); eq('get help', (await labels(p)).includes('Get help'), true); });
flow('grill: someone else is ill: the session goes on', { plan: () => L({}) }, async (p) => { await go(p); await p.hear('बॉस बीमार है'); await stays(p, 'goes on', 'moving'); });
flow('grill: the coach in Marathi does not go to the server', { lang: 'mr', plan: () => L({}) }, async (p) => { await go(p); await p.hear('मग स्वतःकडे'); await p.waitForTimeout(500); eq('not sent', p.asked, []); });
flow('grill: dizziness half said, then a tap', { plan: () => L({}) }, async (p) => { await toAsk(p); await p.hear("I can't see", false); await p.press(0); await p.until('dizzy', 2000); });
// The small gaps that were left
flow('grill: a muted mic is not listening', { mic: 'muted' }, async (p) => {
  await toAsk(p); await p.waitForFunction(() => /can't hear you/.test(document.querySelector('#ear').textContent), null, { timeout: 8000 }); await p.press(0); await p.until('plan'); await p.press(0); await p.until('moving'); await p.until('paused', 12000); eq('says why', /can't hear/.test(await note(p)), true);
});
for (const [lang, size] of [['en', [390, 844]], ['en', [320, 460]], ['hi', [320, 460]], ['mr', [320, 460]], ['mr', [240, 427]]]) flow(`grill: a call that does not start says what to do ${lang} ${size}`, { lang, size: { width: size[0], height: size[1] } }, async (p) => {
  // Never the real thing: the line that dials is replaced before the app sees it
  let swapped = 0;
  await p.route('**/app.js', async (r) => { const res = await r.fetch(); const code = (await res.text()).replace("location.href = 'tel:112'", () => { swapped++; return "window.dialled = 'tel:112'"; }); await r.fulfill({ response: res, body: code }); });
  await p.reload(); await p.waitForTimeout(700); eq('safe to press', swapped, 1); if (swapped !== 1) return;
  await toAsk(p); await p.hear('हेल्प मी'); await p.until('help'); await p.press(0); eq('dials', await p.evaluate(() => window.dialled), 'tel:112');
  await p.waitForFunction(() => /any phone|किसी भी फ़ोन|कोणत्याही फोन/.test(document.querySelector('#note').textContent), null, { timeout: 4000 }); eq('also for a screen reader', (await p.locator('#step').textContent()).length > 20, true); await p.snap(`g-call-${lang}-${size[0]}`);
  eq('call stays in view', await p.evaluate(() => { const b = document.querySelector('#actions button').getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; }), true);
  await p.press(1); await p.waitForTimeout(400); eq('not read out on the next screen', await p.locator('#step').textContent(), '');
});
flow('grill: a mic that is still connecting is not called broken', { readyMs: 2500 }, async (p) => {
  await p.enter(); await p.until('ask'); const seen = new Set(); for (let i = 0; i < 12; i++) { seen.add(await p.ear()); await p.waitForTimeout(100); }
  eq('no false alarm', [...seen].some((s) => /can't hear/.test(s)), false); await p.on2(); eq('then listens', /Listening/.test(await p.ear()), true);
});
flow('grill: a rest day is kept when the storage is full', {}, async (p) => {
  await p.evaluate(() => { let n = 4e6; while (n >= 1) { try { localStorage.junk = (localStorage.junk ?? '') + 'x'.repeat(n); } catch { n = Math.floor(n / 2); } } });
  await p.press(1); await p.until('check'); await p.locator('#actions button', { hasText: 'Only feeling ill' }).click(); await p.until('home'); await p.reload(); await p.waitForTimeout(700); eq('still resting', await resting(p), true);
});
// Two that were left as they were at first
const upNext = async (p) => (await voice(p)).split('Next:')[1] ?? '';
flow('grill: "next" and at once "go back": the skipped move is next, still seated', { moves }, async (p) => {
  await go(p); await p.hear('नेक्स्ट'); await p.waitForTimeout(300); await p.hear('हाउ मेनी लेफ्ट'); await p.waitForTimeout(300); await p.hear('गो बैक'); await p.waitForTimeout(400); eq('back', /back to how it was/.test(await voice(p)), true); await p.waitForFunction(() => document.querySelector('#title').textContent === 'Seated march', null, { timeout: 5000 }); eq('squats come after it', /^\W*Mini-squats/.test(await upNext(p)), true);
});
flow('grill: "next", then "go back" while standing: no extra sitting down', { moves }, async (p) => {
  await go(p); await p.hear('नेक्स्ट'); await p.waitForFunction(() => /Mini-squats/.test(document.querySelector('#title').textContent), null, { timeout: 25000 }); await p.hear('गो बैक'); await p.waitForTimeout(400);
  const text = await upNext(p); eq('the seated one is not next', /^\W*Seated march/.test(text), false); eq('but it comes', /Seated march/.test(text), true); eq('goes on standing', await p.title(), 'Mini-squats');
});
flow('grill: a knee said aloud is only unticked by "better"', {}, async (p) => {
  const on = () => p.locator('#list :checked').evaluateAll((x) => x.map((b) => b.value)), tap = async () => { await p.waitForFunction(() => !document.querySelector('main').inert); await p.locator('input[value=soreLeg]').click(); };
  await toAsk(p); await p.hear('माय नी हर्ट्स'); await p.until('plan'); await p.waitForTimeout(1300); await p.press(1); await p.until('ask'); await tap(); await p.until('followup', 2000); eq('asks about the knee', /knee/.test(await p.title()), true);
  await p.press(1); await p.until('ask'); eq('still sore stays', await on(), ['soreLeg']); await tap(); await p.until('followup', 2000); await p.press(0); await p.until('ask'); eq('better goes', [await on(), (await last(p)).sore], [[], []]);
});
flow('grill: "I need to sit", then "go back" on the way down: told to stand up before squats', { moves }, async (p) => {
  await go(p); await p.hear('नेक्स्ट'); await p.waitForFunction(() => /Mini-squats/.test(document.querySelector('#title').textContent), null, { timeout: 25000 }); await p.hear('I need to sit'); await p.waitForTimeout(4000); await p.hear('गो बैक'); await p.waitForTimeout(400);
  eq('back', /back to how it was/.test(await voice(p)), true); eq('squats are not first', /Mini-squats/.test(await upNext(p)), true);
});
flow('grill: more was said just before the knee is unticked', {}, async (p) => {
  await toAsk(p); await p.waitForFunction(() => !document.querySelector('main').inert); await p.waitForTimeout(600); await p.hear('माय नी हर्ट्स'); await p.hear('माय नेक हर्ट्स', false); await p.locator('input[value=soreLeg]').click(); await p.until('plan', 3000); eq('both kept', (await last(p)).sore.map((s) => s.place).sort(), ['leg', 'neck']);
});
flow('grill: a sore arm only the model heard is asked about too', { plan: () => L({ soreArm: true }, { soreArm: 'tennis elbow' }) }, async (p) => {
  const free = () => p.waitForFunction(() => !document.querySelector('main').inert), tap = async () => { await free(); await p.locator('input[value=soreArm]').click(); };
  await toAsk(p); await tap(); await tap(); await p.hear('I have tennis elbow'); await p.until('plan'); await p.waitForTimeout(1300); await p.press(1); await p.until('ask'); await tap(); await p.until('followup', 2000);
});
const title = (p, re, timeout = 25000) => p.waitForFunction((re) => new RegExp(re).test(document.querySelector('#title').textContent), re, { timeout });
flow('grill: shoulder pain just after "stand up": told to stand up again', { moves: ['seated_march', 'mini_squats', 'side_bend', 'neck_turn'] }, async (p) => {
  await go(p); await p.hear('नेक्स्ट'); await title(p, 'Stand up', 9000); await p.waitForTimeout(600); await p.hear('माय शोल्डर हर्ट्स'); await p.until('eased'); await p.waitForTimeout(1400); await p.hear('स्टार्ट'); await p.until('moving'); await title(p, 'Stand up', 1500);
});
flow('grill: knee pain while still at the chair, after "walk to a wall" and "next"', { moves }, async (p) => {
  await go(p); await p.hear('नेक्स्ट'); await title(p, 'Mini-squats'); await p.waitForTimeout(500);
  for (let i = 0; i < 3 && !/wall/i.test(await p.title()); i++) { await p.hear('नेक्स्ट'); await title(p, 'wall|Calf', 9000); await p.waitForTimeout(300); }
  await title(p, 'to a wall|the wall', 9000); await p.waitForTimeout(600); await p.hear('नेक्स्ट'); await p.waitForTimeout(400); await p.hear('माय नी हर्ट्स'); await p.until('eased'); eq('hold the chair, not a wall', /wall/i.test(await p.title()), false); eq('weight off', /weight off/.test(await p.title()), true);
});
const toWall = async (p) => {
  await go(p); await p.hear('नेक्स्ट'); await title(p, 'Mini-squats'); await p.waitForTimeout(500);
  for (let i = 0; i < 3 && !/wall/i.test(await p.title()); i++) { await p.hear('नेक्स्ट'); await title(p, 'wall|Calf', 9000); await p.waitForTimeout(300); }
  await title(p, 'to a wall|the wall', 9000); await p.waitForTimeout(600);
};
flow('grill: a question on the way to the wall, then knee pain at the wall: lean on it', { moves }, async (p) => {
  await toWall(p); await p.hear('हाउ मेनी लेफ्ट'); await title(p, 'Wall press-ups', 40000); await title(p, 'chair', 60000); await p.waitForTimeout(300); await p.hear('माय नी हर्ट्स'); await p.until('eased'); eq('lean on the wall', /wall/i.test(await p.title()), true);
});
flow('grill: shoulder pain on the way to the wall, Next, then a knee: still at the chair', { moves }, async (p) => {
  await toWall(p); await p.hear('माय शोल्डर हर्ट्स'); await p.until('eased'); await p.waitForTimeout(1400); await p.hear('स्टार्ट'); await p.until('moving'); await p.waitForTimeout(700); await p.hear('माय नी हर्ट्स'); await p.until('eased'); eq('weight off', /weight off/.test(await p.title()), true); eq('hold the chair, not a wall', /wall/i.test(await p.title()), false);
});
flow('grill: every move skipped before standing up, then a knee: still seated', { moves, last: { day: day(0), moves: [], sore: [{ place: 'neck', part: 'neck' }] } }, async (p) => {
  await go(p); for (let i = 0; i < 9 && (await p.screen()) === 'moving'; i++) { await p.hear('नेक्स्ट'); await p.waitForTimeout(250); }
  await p.until('eased', 2000); await p.waitForTimeout(1400); await p.hear('माय नी हर्ट्स'); await p.waitForTimeout(500); eq('no steps for standing', /weight off/.test(await p.title()), false);
});
