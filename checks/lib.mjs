// Helpers for the browser checks: the real app in Chrome, with a pretend microphone, server answers and sound.
import { AsyncLocalStorage } from 'node:async_hooks';
import { readFileSync } from 'node:fs';

const here = new AsyncLocalStorage(); // which check is running, because many run at once
const flows = [];
export const flow = (name, options, steps) => { flows.push({ name, options, steps }); };
const note_ = (line, bad = false) => { const now = here.getStore(); now.log.push(line); if (bad) now.bad++; else now.ok++; };
export function eq(what, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  note_(ok ? `  ok   ${what}` : `  BAD  ${what} got ${JSON.stringify(got)} want ${JSON.stringify(want)}`, !ok);
}
export const tell = (...words) => here.getStore().log.push(`       ${words.map((w) => (typeof w === 'string' ? w : JSON.stringify(w))).join(' ')}`);
export const day = (n) => { const d = new Date(Date.now() - n * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, 0)}-${String(d.getDate()).padStart(2, 0)}`; };
export const last = (p) => p.evaluate(() => JSON.parse(localStorage.last ?? 'null'));
export const resting = (p) => p.evaluate(() => !!localStorage.rest);
export const played = (p) => p.evaluate(() => window.played);
export const toAsk = async (p) => { await p.enter(); await p.until('ask'); await p.on2(); };
export const L = (limits, quotes = {}) => ({ limits, quotes });
export const labels = (p) => p.locator('#actions button').allTextContents();
export const note = (p) => p.locator('#note').textContent();

// Runs every check whose name matches `only`, `width` at a time per browser. Gives the results
export async function runAll(browsers, width, only) {
  const todo = flows.filter(({ name }) => only.test(name)).sort((a, b) => /^slow:/.test(b.name) - /^slow:/.test(a.name)); // long ones first
  const results = [];
  const work = async (browser) => {
    for (let one = todo.shift(); one; one = todo.shift()) {
      const { name, options, steps } = one;
      if (process.env.PROGRESS) console.log(`running: ${name}`);
      const begun = Date.now();
      const result = { name, log: [], ok: 0, bad: 0 };
      results.push(result);
      await here.run(result, async () => {
        const p = await open(browser, options);
        try { await steps(p); } catch (e) { note_(`  BAD  ${e.message.split('\n')[0]} on ${await p.screen()}: ${await p.ear()}`, true); }
        const problems = p.problems.filter((x) => !(options.noisy && /Failed to load/.test(x)));
        if (problems.length) note_(`  BAD  problems ${problems.join(' | ')}`, true);
        await p.context().close();
        result.seconds = (Date.now() - begun) / 1000;
        if (process.env.PROGRESS) console.log(`finished: ${name} (${result.bad} bad)`);
      });
    }
  };
  await Promise.all(browsers.flatMap((browser) => Array.from({ length: width }, () => work(browser))));
  return results;
}

// opts: lang, last, size, dark, plan: (text)=>{status,json,delay}, mic: 'ok'|'deny'|'slow'|'muted', readyMs: until the server listens, health
export async function open(browser, o = {}) {
  const ctx = await browser.newContext({ locale: 'en-IN', viewport: o.size ?? { width: 390, height: 844 }, colorScheme: o.dark ? 'dark' : 'light', timezoneId: 'Asia/Kolkata', ...(o.ua && { userAgent: o.ua }), serviceWorkers: o.site ? 'allow' : 'block' }); // a worker would hide requests from the pretend server answers
  const p = await ctx.newPage();
  p.problems = []; p.asked = []; p.interpreted = [];
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && m.text() !== 'Service Worker registration blocked by Playwright' && !/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(m.location().url)) p.problems.push(m.text()); }); // the internet's fonts are not the app
  p.on('pageerror', (e) => p.problems.push('pageerror ' + (e.stack || e.name + ' ' + e.message)));
  if (o.noVoice) await p.route('**/voice/**/*.mp3*', (r) => r.fulfill({ status: 404, body: '' }));
  await p.addInitScript((o) => {
    window.played = []; window.scheduled = 0; window.micLive = 0; window.pausedClips = [];
    const Worklet = window.AudioWorkletNode; window.AudioWorkletNode = class extends Worklet { constructor(...args) { super(...args); window.micNode = this; } };
    if (o.speed) { // a long session in less time: the sound clock runs faster
      const clock = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime').get;
      Object.defineProperty(BaseAudioContext.prototype, 'currentTime', { get() { return clock.call(this) * o.speed; } });
    }
    window.sounds = []; window.suspends = 0;
    const Real = window.AudioContext; window.AudioContext = class extends Real { constructor(...a) { super(...a); window.sounds.push(this); } suspend() { window.suspends++; return super.suspend(); } };
    const real = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (to, ...r) { return to instanceof AudioDestinationNode ? to : real.call(this, to, ...r); };
    const st = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) { window.scheduled++; window.exerciseContext = this.context; return st.apply(this, a); };
    HTMLMediaElement.prototype.play = function () {
      const key = new URL(this.src).pathname.split('/').pop().replace('.mp3', '');
      window.played.push(key); window.coachAudio = this; window.activeClip = key; clearTimeout(this._t);
      if ((o.missing ?? []).includes(key)) return Promise.reject(new Error('missing'));
      this._t = setTimeout(() => { window.activeClip = null; this.onended?.(); }, key === o.long ? o.longMs ?? 1500 : o.clip ?? 400); return Promise.resolve();
    };
    HTMLMediaElement.prototype.pause = function () { if (window.activeClip) window.pausedClips.push(window.activeClip); window.activeClip = null; clearTimeout(this._t); };
    if (!sessionStorage.seeded) {
      sessionStorage.seeded = 1;
      Object.assign(localStorage, { coach: o.coach ?? 'aparna', pace: 'regular', lang: o.lang ?? 'en', health: JSON.stringify(o.health ?? { ticked: [], status: 'ok', on: new Date().toLocaleDateString('en-CA') }) });
      if (!o.noName) localStorage.profiles = JSON.stringify([{ id: 'default', name: 'Tester' }]);
      if (o.last) localStorage.last = typeof o.last === 'string' ? o.last : JSON.stringify(o.last);
    }
    navigator.mediaDevices.getUserMedia = async () => {
      window.micAsked = (window.micAsked ?? 0) + 1;
      if (o.mic === 'deny') throw new DOMException('no', 'NotAllowedError');
      if (o.mic === 'slow') await new Promise((r) => { window.grant = r; });
      const c = new AudioContext(); const out = c.createMediaStreamDestination(); if (o.mic !== 'muted') { const hum = new OscillatorNode(c), low = new GainNode(c, { gain: 0.001 }); hum.connect(low); low.connect(out); hum.start(); } window.micLive++;
      const t = out.stream.getTracks()[0]; const stop = t.stop.bind(t); t.stop = () => { window.micLive--; stop(); };
      return out.stream;
    };
    class WS { static OPEN = 1; constructor(u) { this.url = u; this.readyState = 1; window.ws = this; window.wsPlayed = window.played.length; let got = 0; setTimeout(() => { if (!window.deaf) this.onmessage?.({ data: '{"ready":true}' }); }, o.readyMs ?? 50); const here = setInterval(() => { if (this.readyState !== 1) return clearInterval(here); if (window.frozen) return; if (!window.stuck) got = this.sent; this.onmessage?.({ data: JSON.stringify({ here: 1000, got }) }); }, 1000); } sent = 0; send(data) { this.sent += data.byteLength ?? 0; } close() { this.readyState = 3; if (window.ws === this) window.ws = null; } }
    window.WebSocket = WS;
    window.hear = (text, final = true) => { if (!window.ws) return false; window.ws.onmessage({ data: JSON.stringify({ text, final }) }); return true; };
  }, { ...o, plan: undefined });
  await p.route('**/interpret', async (r) => {
    const body = r.request().postDataJSON(); p.interpreted.push(body);
    const a = o.interpret?.(body.text, body.context) ?? { action: 'clarify', evidence: '' };
    if (a.delay) await new Promise((resolve) => setTimeout(resolve, a.delay));
    await r.fulfill({ status: a.status ?? 200, json: { action: a.action, evidence: a.evidence } }).catch(() => {});
  });
  await p.route('**/plan', async (r) => {
    const { text } = r.request().postDataJSON(); p.asked.push(text);
    const a = o.plan?.(text) ?? { limits: {}, quotes: {} };
    if (a.delay) await new Promise((x) => setTimeout(x, a.delay));
    await r.fulfill({ status: a.status ?? 200, json: { limits: a.limits, quotes: a.quotes } }).catch(() => {});
  });
  // Transition tests name their sequence explicitly; ordinary flows exercise the real 24-move planner.
  if (o.moves) await p.route('**/planner.js', (r) => {
    const source = readFileSync(new URL('../public/planner.js', import.meta.url), 'utf8')
      .replace('export function makePlan(', 'function realMakePlan(');
    const fixture = `\nexport function makePlan(limits, options = {}) {
      const plan = realMakePlan(limits, options);
      if (limits.noChair || limits.unwell) return plan;
      const sore = [...(options.sore ?? []), ...Object.keys(PLACES).filter(key => limits[key]).map(key => PLACES[key])];
      const moves = allowedMoves(${JSON.stringify(o.moves)}, {seatedOnly: options.seatedOnly || limits.seated, sore})
        .filter(id => !(limits.tired && MOVES[id].effort) && !(limits.noWall && MOVES[id].at === 'wall') && !(limits.clothes && MOVES[id].loose));
      return {...plan, moves, minutes: Math.max(1, Math.round(seconds(moves, plan.pace) / 60))};
    }`;
    return r.fulfill({ contentType: 'text/javascript', body: source + fixture });
  });
  p.screen = () => p.evaluate(() => document.querySelector('main')?.dataset.screen);
  p.until = (name, timeout = 9000) => p.waitForFunction((n) => document.querySelector('main')?.dataset.screen === n, name, { timeout });
  p.press = async (n = 0) => { await p.waitForFunction(() => !document.querySelector('main').inert); await p.locator('#actions button').nth(n).click(); };
  p.on2 = () => p.waitForFunction(() => document.querySelector('#ear').className === 'on', null, { timeout: 9000 });
  p.speech = (speaking) => p.evaluate((speaking) => {
    const port = window.micNode.port;
    if (window.controlledPort !== port) {
      window.controlledPort = port;
      window.activityHandler = port.onmessage;
      port.onmessage = (event) => { if (event.data?.type !== 'activity') window.activityHandler(event); };
    }
    window.activityHandler({ data: { type: 'activity', speaking, echo: false } });
    window.ws?.onmessage({ data: JSON.stringify({ activity: speaking, confidence: speaking ? 0.97 : 0.01, text: '' }) });
  }, speaking);
  p.hear = (t, f) => p.evaluate(([t, f]) => window.hear(t, f), [t, f ?? true]);
  p.title = () => p.locator('#title').textContent();
  p.ear = () => p.locator('#ear').textContent();
  p.snap = async (n) => { await p.waitForTimeout(600); if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${n}.png` }); };
  await p.goto(o.site ?? process.env.SITE, { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => document.querySelector('#title').textContent);
  // to the ask screen (or followup), mic or not
  p.enter = async (mic = true) => { await p.press(mic ? 0 : 1); await p.until('check'); await p.press(0); };
  p.profile = async () => { await p.waitForFunction(() => !document.querySelector('main').inert); await p.locator('#me').click(); await p.until('profile'); await p.waitForFunction(() => !document.querySelector('main').inert); };
  p.health = async () => { await p.profile(); await p.locator('.panel.health button').click(); await p.until('health'); };
  return p;
}
