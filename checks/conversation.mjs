import { day, eq, flow, toAsk, last } from './lib.mjs';
const go = async (p) => { await toAsk(p); await p.press(0); await p.until('plan'); await p.press(0); await p.until('moving'); await p.waitForTimeout(600); };
const inferred = (action, delay = 0) => (text) => ({ action, evidence: text, delay });

flow('natural replies: safety clarification keeps listening and requires health confirmation', {}, async (p) => {
  await p.press(0); await p.until('check'); await p.on2();
  await p.hear("let's go"); await p.waitForTimeout(2300); await p.on2();
  eq('no safety bypass', await p.screen(), 'check');
  eq('clarifies symptoms', (await p.ear()).includes('Before we start'), true);
  await p.hear("No, I'm fine, let's go"); await p.until('ask');
});
flow('natural replies: symptom denial clarifies without a false emergency', {}, async (p) => {
  await p.press(0); await p.until('check'); await p.on2();
  await p.hear('no chest', false); await p.hear('I have no chest pain');
  await p.waitForTimeout(2300); await p.on2(); eq('other symptoms still need answering', await p.screen(), 'check');
  await p.hear('no chest pain but I am dizzy'); await p.until('help');
});
flow('natural replies: polite start, semantic resume and a long repeat request', { interpret: (text) => ({ action: /instruction/.test(text) ? 'repeat' : 'start', evidence: text }) }, async (p) => {
  await toAsk(p); await p.press(0); await p.until('plan'); await p.on2(); await p.waitForTimeout(1700);
  await p.hear('Can we start?'); await p.until('moving'); await p.waitForTimeout(600);
  await p.hear('Could you please repeat that instruction for me');
  await p.waitForTimeout(500); eq('long reply interpreted', p.interpreted.at(-1)?.context.screen, 'moving');
  await p.hear('stop'); await p.until('paused');
  await p.hear('Shall we carry on with the exercises now?'); await p.until('moving');
});
flow('natural replies: already on chair confirms sitting, future sitting does not', { speed: 4, moves: ['mini_squats', 'neck_turn'], interpret: inferred('seat_confirmed') }, async (p) => {
  await go(p); await p.waitForFunction(() => /Mini-squats/.test(document.querySelector('#title').textContent), null, { timeout: 25000 }); await p.hear('my knee hurts'); await p.until('eased'); await p.on2();
  await p.hear("I'm going to sit on the chair"); await p.waitForTimeout(500); eq('waits until seated', await p.screen(), 'eased');
  await p.hear('im on chair'); await p.until('moving');
});
flow('natural replies: followup ignores unrelated reply, then understands wellbeing and readiness', { last: { day: day(1), moves: ['neck_turn'], sore: [{ place: 'leg', part: 'knee' }] } }, async (p) => {
  await p.enter(); await p.until('followup'); await p.on2();
  await p.hear('the weather is nice'); await p.waitForTimeout(1800); eq('still asks', await p.screen(), 'followup');
  await p.hear("I'm fine, let's go"); await p.until('ask');
  eq('soreness cleared', (await last(p)).sore.some((s) => s.place === 'leg' && !s.once), false);
});
flow('natural replies: late semantic start cannot override stop, pain or navigation', { interpret: inferred('start', 1000) }, async (p) => {
  await go(p); await p.hear('stop'); await p.until('paused');
  await p.hear('We could carry on with the session now'); await p.waitForTimeout(100);
  await p.hear('stop', false); await p.waitForTimeout(1300); eq('partial stop cancels resume', await p.screen(), 'paused');
  await p.hear('We could carry on with the session now'); await p.waitForTimeout(100);
  await p.hear('my knee hurts'); await p.until('eased'); await p.waitForTimeout(1300); eq('pain wins', await p.screen(), 'eased');
});
flow('natural replies: unavailable interpreter leaves usable controls and listening', { noisy: true, interpret: () => ({ status: 503 }) }, async (p) => {
  await toAsk(p); await p.press(0); await p.until('plan'); await p.on2(); await p.waitForTimeout(1700);
  await p.hear('We could get going with these movements'); await p.waitForTimeout(500);
  eq('safe on failure', await p.screen(), 'plan'); eq('explains failure', (await p.ear()).includes('try again'), true);
  await p.hear('Can we start?'); await p.until('moving');
});
flow('natural replies: a longer general safety denial is interpreted with evidence', { interpret: inferred('safety_clear') }, async (p) => {
  await p.press(0); await p.until('check'); await p.on2();
  await p.hear("No, everything feels normal today and I'm ready when you are"); await p.until('ask');
  eq('safety context sent', p.interpreted.at(-1)?.context.screen, 'check');
});
flow('natural replies: semantic pain on the plan uses the existing safe planner', { interpret: inferred('pain_leg') }, async (p) => {
  await toAsk(p); await p.press(0); await p.until('plan'); await p.on2(); await p.waitForTimeout(1700);
  await p.hear('The joint below my thigh is giving me grief'); await p.waitForTimeout(500);
  eq('remains on plan', await p.screen(), 'plan');
  eq('leg remembered', (await last(p)).sore.some((s) => s.place === 'leg'), true);
});
flow('natural replies: equipment prompt listens for the chair confirmation', { plan: () => ({ limits: { noChair: true, soreArm: true, soreNeck: true }, quotes: { noChair: 'no chair', soreArm: 'arm hurts', soreNeck: 'neck hurts' } }) }, async (p) => {
  await toAsk(p); await p.hear('no chair, my arm and neck hurt'); await p.until('plan'); await p.on2();
  eq('needs chair', await p.locator('#actions button').first().textContent(), 'I have a chair now');
  await p.hear('I have a chair now'); await p.waitForTimeout(500);
  eq('can start', await p.locator('#actions button').first().textContent(), 'Start');
});
flow('natural replies: coach counting does not cancel a pending instruction answer', { moves: ['seated_march'], interpret: inferred('why', 700) }, async (p) => {
  await go(p); await p.hear('Could you explain the purpose of this movement for me?'); await p.waitForTimeout(100); await p.hear('वन टू');
  await p.waitForFunction(() => /practises|practice|helps|This/.test(document.querySelector('#voice').textContent), null, { timeout: 4000 });
  eq('one user interpretation', p.interpreted.length, 1);
});
flow('natural replies: no longer hurting clears only the remembered sore area', { last: { day: day(1), moves: ['neck_turn'], sore: [{ place: 'leg', part: 'knee' }] } }, async (p) => {
  await p.enter(); await p.until('followup'); await p.on2(); await p.hear("My knee doesn't hurt anymore"); await p.until('ask');
  eq('knee recovered', (await last(p)).sore.some((s) => s.place === 'leg' && !s.once), false);
});
flow('natural replies: pain in the same sentence outranks a completed seated confirmation', { speed: 4, moves: ['mini_squats', 'neck_turn'] }, async (p) => {
  await go(p); await p.waitForFunction(() => /Mini-squats/.test(document.querySelector('#title').textContent), null, { timeout: 25000 });
  await p.hear('my knee hurts'); await p.until('eased'); await p.on2();
  await p.hear("I'm seated but my arm hurts"); await p.waitForTimeout(500);
  eq('does not start', await p.screen(), 'eased');
  eq('new arm pain kept', (await last(p)).sore.some((s) => s.place === 'arm'), true);
});
