import { eq, flow, toAsk, played, last } from './lib.mjs';
const capture = (p) => p.evaluate(() => ({ requests: window.micAsked, live: window.micLive, socket: !!window.ws }));
const speaking = (p, key) => p.waitForFunction((key) => window.activeClip === key, key, { timeout: 9000 });
const go = async (p) => { await toAsk(p); await p.press(0); await p.until('plan'); await p.press(0); await p.until('moving'); await p.waitForTimeout(600); };

flow('duplex: interrupt the safety question, confirm symptoms explicitly, keep one microphone', { long: 'safety_check' }, async (p) => {
  await p.press(0); await p.until('check'); await p.on2(); await speaking(p, 'safety_check');
  await p.speech(true); eq('coach stops before STT', await p.evaluate(() => window.activeClip), null);
  await p.hear('no', false); await p.speech(false); await p.hear('no'); await p.until('ask');
  eq('one continuous capture', await capture(p), { requests: 1, live: 1, socket: true });
  await p.press(0); await p.until('plan'); await p.press(0); await p.until('moving');
  eq('still one capture', await capture(p), { requests: 1, live: 1, socket: true });
});
flow('duplex: saying lets go over the safety question cannot grant health clearance', { long: 'safety_check' }, async (p) => {
  await p.press(0); await p.until('check'); await p.on2(); await speaking(p, 'safety_check');
  await p.speech(true); await p.hear("let's go"); await p.speech(false); await p.waitForTimeout(1500);
  eq('safety still required', await p.screen(), 'check'); eq('microphone remains live', (await capture(p)).live, 1);
});
flow('duplex: prompt echo cannot answer the safety question or trigger an emergency', { long: 'safety_check' }, async (p) => {
  await p.press(0); await p.until('check'); await p.on2(); await speaking(p, 'safety_check');
  await p.hear('Any chest pain, dizziness, trouble breathing, or feeling ill today?', false);
  await p.hear('एनी चेस्ट पेन डिजीनेस ट्रबल ब्रीदिंग ऑर फीलिंग इल टुडे');
  eq('still checking', await p.screen(), 'check'); eq('echo did not interrupt', await p.evaluate(() => window.activeClip), 'safety_check');
  await p.speech(true); await p.hear('my chest hurts', false); await p.until('help'); await p.speech(false);
  eq('user symptoms still urgent', await p.screen(), 'help');
});
flow('duplex: a spoken answer interrupts the constraints question without reconnecting', { long: 'ask', plan: () => ({ limits: { tired: true }, quotes: { tired: 'tired' } }) }, async (p) => {
  await p.enter(); await p.until('ask'); await p.on2(); await speaking(p, 'ask');
  await p.speech(true); await p.hear('I am tired'); eq('prompt stops', await p.evaluate(() => window.activeClip), null); await p.speech(false); await p.until('plan');
  eq('capture continuous', await capture(p), { requests: 1, live: 1, socket: true });
});
flow('duplex: retry can be interrupted and cancelled playback never restarts', { long: 'retry' }, async (p) => {
  await toAsk(p); await p.hear('a completely unrelated sentence'); await speaking(p, 'retry');
  await p.speech(true); await p.hear('nothing today just start'); await p.speech(false); await p.until('plan'); await p.waitForTimeout(1800);
  eq('no stale retry', await p.screen(), 'plan'); eq('one microphone', (await capture(p)).requests, 1);
});
flow('duplex: interruption freezes the count; a question is answered before continuing', { moves: ['seated_march'] }, async (p) => {
  await go(p); await p.waitForFunction(() => document.querySelector('#count').textContent, null, { timeout: 30000 });
  const count = await p.locator('#count').textContent(); await p.speech(true); await p.waitForTimeout(500);
  eq('count held', await p.locator('#count').textContent(), count);
  await p.hear('why this'); await p.speech(false); await p.waitForTimeout(500);
  eq('ordinary question continues safely', await p.screen(), 'moving'); eq('same microphone', (await capture(p)).requests, 1);
});
flow('duplex: stop and pain during overlapping speech cannot auto-resume', { moves: ['seated_march', 'neck_turn'] }, async (p) => {
  await go(p); await p.speech(true); await p.hear('stop', false); await p.until('paused'); await p.speech(false); await p.hear('stop'); await p.waitForTimeout(600);
  eq('stays paused', await p.screen(), 'paused'); await p.hear('start'); await p.until('moving');
  await p.speech(true); await p.hear('my knee hurts', false); await p.hear('my knee hurts'); await p.until('eased'); await p.speech(false); await p.waitForTimeout(600);
  eq('pain wins', await p.screen(), 'eased'); eq('leg kept', (await last(p)).sore.some((s) => s.place === 'leg'), true);
});
flow('duplex: mute releases capture, unmute is explicit, finishing releases it again', {}, async (p) => {
  await go(p); await p.locator('#mic-toggle').click(); await p.until('paused');
  eq('explicitly muted', (await capture(p)).live, 0);
  await p.locator('#mic-toggle').click(); await p.on2(); eq('explicit unmute captures again', (await capture(p)).requests, 2);
  await p.hear('finish here'); await p.until('done'); eq('finished releases mic', (await capture(p)).live, 0);
});
flow('duplex: changing language reconnects STT while keeping the microphone track', {}, async (p) => {
  await toAsk(p); await p.evaluate(() => { const s = document.querySelector('#lang-select'); s.value = 'hi'; s.dispatchEvent(new Event('change')); }); await p.on2();
  eq('same track', (await capture(p)).requests, 1); eq('Hindi STT', await p.evaluate(() => window.ws.url.endsWith('lang=hi')), true);
});
flow('duplex: a real worklet combines confirmed speech with residual audio and rejects delayed speaker echo', { long: 'safety_check', longMs: 30000 }, async (p) => {
  await p.press(0); await p.until('check'); await p.on2(); await speaking(p, 'safety_check');
  await p.evaluate(() => {
    const node = window.micNode, ctx = node.context;
    const signal = (seed, amplitude) => {
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), samples = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; samples[i] = ((seed >>> 0) / 2 ** 31 - 1) * amplitude; }
      const source = ctx.createBufferSource(); source.buffer = buffer; return source;
    };
    const coach = signal(17, 0.25), delay = ctx.createDelay(0.5), attenuation = ctx.createGain(); delay.delayTime.value = 0.06; attenuation.gain.value = 0.5;
    coach.connect(node, 0, 1); coach.connect(delay); delay.connect(attenuation); attenuation.connect(node, 0, 0); coach.start();
    window.ws.onmessage({ data: JSON.stringify({ activity: true, confidence: 0.97, text: '' }) });
    const room = signal(55, 0.04); room.connect(node, 0, 0); room.start(); window.testRoom = room;
    window.testCoach = coach;
    window.startTestUser = async () => {
      const buffer = await ctx.decodeAudioData(await (await fetch('voice/aparna/en/ask.mp3')).arrayBuffer());
      window.ws.onmessage({ data: JSON.stringify({ activity: false, confidence: 0.01, text: '' }) });
      const user = ctx.createBufferSource(); user.buffer = buffer; const gain = ctx.createGain(); gain.gain.value = 2; user.connect(gain); gain.connect(node, 0, 0); user.start(); window.testUser = user;
      setTimeout(() => window.ws.onmessage({ data: JSON.stringify({ activity: true, confidence: 0.97, text: '' }) }), 200);
    };
  });
  await p.waitForTimeout(450); eq('echo did not stop coach', await p.evaluate(() => window.activeClip), 'safety_check');
  await p.hear('Any chest pain dizziness trouble breathing'); eq('echo does not alarm', await p.screen(), 'check');
  await p.evaluate(() => window.startTestUser());
  await p.waitForFunction(() => window.activeClip === null, null, { timeout: 700 });
  eq('actual worklet interrupts before transcript', await p.evaluate(() => window.pausedClips.includes('safety_check')), true);
  await p.hear('my chest hurts', false); await p.until('help');
  await p.evaluate(() => { window.testUser.stop(); window.testCoach.stop(); window.testRoom.stop(); });
});
flow('duplex: a dropped STT socket reconnects without reacquiring the microphone', {}, async (p) => {
  await go(p);
  await p.evaluate(() => window.ws.onclose({ code: 1006 })); await p.on2();
  eq('one capture after reconnect', (await capture(p)).requests, 1); eq('still has track', (await capture(p)).live, 1);
});
flow('duplex: a whole prompt mixed with the user answer preserves the answer and safety', { long: 'safety_check' }, async (p) => {
  await p.press(0); await p.until('check'); await p.on2(); await speaking(p, 'safety_check');
  await p.speech(true); await p.hear('Any chest pain, dizziness, trouble breathing, or feeling ill today? no'); await p.speech(false); await p.until('ask');
  eq('explicit no survives overlap', await p.screen(), 'ask');
});
flow('duplex: a delayed semantic answer keeps the exercise held without cancelling the user turn', { moves: ['seated_march'], interpret: (text) => ({ action: 'why', evidence: text, delay: 3000 }) }, async (p) => {
  await go(p); await p.speech(true); await p.hear('Could you explain the purpose of this exercise for me?'); await p.speech(false);
  await p.waitForTimeout(2500); eq('no timeout-induced pause', await p.screen(), 'moving');
  await p.waitForTimeout(1500); eq('answer can continue safely', await p.screen(), 'moving');
});
flow('duplex: acute symptoms during the initial health form still open Help', { health: { status: 'again', ticked: [] } }, async (p) => {
  await p.press(0); await p.until('health'); await p.on2();
  eq('talk choice starts one capture', (await capture(p)).requests, 1);
  await p.hear('my chest hurts', false); await p.until('help');
  eq('medical form cannot hide acute symptoms', await p.screen(), 'help');
});
flow('duplex: resume waits for the user to finish speaking and a newer stop cancels it', {}, async (p) => {
  await go(p); await p.hear('stop'); await p.until('paused');
  await p.speech(true); await p.hear('start'); await p.waitForTimeout(250);
  eq('does not talk over the user', await p.screen(), 'paused');
  await p.hear('stop', false); await p.speech(false); await p.waitForTimeout(500);
  eq('newer stop wins', await p.screen(), 'paused');
});
flow('duplex: stop during a question stops narration without advancing or immediately speaking again', { long: 'safety_check' }, async (p) => {
  await p.press(0); await p.until('check'); await p.on2(); await speaking(p, 'safety_check');
  await p.speech(true); await p.hear('stop'); await p.speech(false); await p.waitForTimeout(1600);
  eq('safety unchanged', await p.screen(), 'check'); eq('coach stays quiet', await p.evaluate(() => window.activeClip), null);
  eq('still listens', (await capture(p)).live, 1);
  await p.hear('no'); await p.until('ask');
});

flow('duplex: urgent help playback does not wait for pending microphone permission', { mic: 'slow' }, async (p) => {
  await p.press(0); await p.until('check'); await p.waitForFunction(() => !!window.grant);
  await p.locator('#actions button', { hasText: 'Yes: chest pain' }).click(); await p.until('help');
  await p.waitForFunction(() => window.played.includes('help'), null, { timeout: 1500 });
  eq('help is immediate even without capture', (await played(p)).includes('help'), true);
});

flow('duplex: sustained background noise never holds the clock or creates a retry pause', { moves: ['seated_march'] }, async p => {
  await go(p);await p.waitForFunction(()=>document.querySelector('main').classList.contains('counting'),null,{timeout:30000});
  const before=await p.evaluate(()=>window.exerciseContext.currentTime);
  await p.evaluate(()=>{
    const node=window.micNode,ctx=node.context,buffer=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate),samples=buffer.getChannelData(0);let seed=71;
    for(let i=0;i<samples.length;i++){seed=(Math.imul(seed,1664525)+1013904223)|0;samples[i]=.04*Math.sin(2*Math.PI*100*i/ctx.sampleRate)+.02*((seed>>>0)/2**31-1);}
    const source=ctx.createBufferSource();source.buffer=buffer;source.connect(node,0,0);source.start();window.noiseSource=source;
  });
  await p.waitForTimeout(3100);
  eq('noise keeps the session moving',await p.screen(),'moving');
  eq('exercise clock advances through noise',await p.evaluate(before=>window.exerciseContext.currentTime-before>2,before),true);
  eq('capture stays continuous',(await capture(p)).requests,1);
  await p.hear('stop',false);await p.until('paused');eq('stop still wins without an activity confirmation',await p.screen(),'paused');
  await p.evaluate(()=>window.noiseSource.stop());
});
flow('duplex: uncertain remote activity cannot interrupt, but a quiet safety report still can', { moves:['seated_march'] }, async p=>{
  await go(p);
  await p.evaluate(()=>{
    window.ws.onmessage({data:JSON.stringify({activity:true,confidence:.25,text:''})});
    window.micNode.port.onmessage({data:{type:'activity',speaking:true,echo:false}});
  });
  await p.waitForTimeout(2600);eq('low-confidence sound does not pause',await p.screen(),'moving');
  await p.hear('my chest hurts',false);await p.until('help');eq('safety does not depend on VAD confidence',await p.screen(),'help');
});

flow('duplex: quiet short symptoms cannot be hidden by a previous echo flag', {long:'safety_check'}, async p=>{
  await p.press(0);await p.until('check');await p.on2();await speaking(p,'safety_check');
  await p.evaluate(()=>{
    window.ws.onmessage({data:JSON.stringify({activity:true,confidence:.97,text:''})});
    window.micNode.port.onmessage({data:{type:'activity',speaking:false,echo:true,echoDominant:true}});
    window.micNode.port.onmessage({data:{type:'activity',speaking:true,echo:false,echoDominant:true}});
  });
  eq('coach-dominated mixture does not interrupt on amplitude',await p.evaluate(()=>window.activeClip),'safety_check');
  await p.hear('chest pain',false);await p.until('help');eq('quiet symptom words still win',await p.screen(),'help');
});
