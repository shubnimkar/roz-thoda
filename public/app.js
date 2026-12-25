import { buildTimeline, segmentAt, bodyAt, countAt } from './coach.js';
import { draw } from './figure.js';

const SESSION = ['seated_march', 'mini_squats', 'neck_turn'];
const TEXT = {
  en: { title: 'Three moves. About two minutes.', note: 'Sit on a sturdy chair with no wheels and no arms.', start: 'Start', stop: 'Stop', paused: 'Paused. Take your time.', resume: 'Resume', finish: 'Finish here', turn: 'Turn', of: 'of', again: 'Do it again', noSound: 'The voice did not load. Follow the figure.' },
  hi: { title: 'तीन कसरतें। क़रीब दो मिनट।', note: 'बिना पहियों और बिना हत्थों वाली मज़बूत कुर्सी पर बैठिए।', start: 'शुरू करें', stop: 'रुकें', paused: 'थोड़ा ब्रेक। आराम से।', resume: 'फिर शुरू करें', finish: 'आज इतना ही', turn: 'बारी', of: '/', again: 'फिर से करें', noSound: 'आवाज़ नहीं आई। आकृति देखकर कीजिए।' },
};
const $ = (id) => document.getElementById(id);
const main = document.querySelector('main');
const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };

const lines = await fetch('lines.json').then((r) => r.json());
let lang = localStorage.lang ?? (navigator.language.startsWith('hi') ? 'hi' : 'en');
let session = null; // { ctx, t0, timeline, silent }
let wakeLock = null;

const say = (key) => lines[key][lang];
const heading = (key) => say(key).replace(/[.।]$/, '');

function show(screen) {
  const t = TEXT[lang];
  main.dataset.screen = screen;
  document.documentElement.lang = lang;
  for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', b.dataset.lang === lang);
  $('primary').textContent = { home: t.start, moving: t.stop, paused: t.resume, done: t.again }[screen];
  $('secondary').textContent = t.finish;
  $('secondary').hidden = screen !== 'paused';
  if (screen === 'home') { put($('title'), t.title); put($('note'), t.note); $('figure').innerHTML = draw({ sit: 1, chair: 'behind' }); }
  if (screen === 'paused') {
    put($('title'), t.paused);
    put($('note'), '');
    // A double tap on Stop must not land on Resume or Finish
    main.inert = true;
    setTimeout(() => { main.inert = false; }, 700);
  }
  if (screen === 'done') { put($('title'), say('done')); put($('note'), ''); $('figure').innerHTML = draw({ front: true }); }
}

async function loadVoice(ctx) {
  const keys = Object.keys(lines);
  const clips = await Promise.all(keys.map((key) =>
    fetch(`voice/${lang}/${key}.mp3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(key)))).then((b) => ctx.decodeAudioData(b)).catch(() => null)));
  return Object.fromEntries(keys.map((key, i) => [key, clips[i]]));
}

const keepAwake = () => navigator.wakeLock?.request('screen').then((w) => { wakeLock = w; }).catch(() => {});

async function start() {
  $('primary').disabled = true;
  if (navigator.audioSession) navigator.audioSession.type = 'playback'; // plays even with the iPhone's silent switch on
  const ctx = new AudioContext();
  ctx.resume();
  const voice = await loadVoice(ctx);
  $('primary').disabled = false;
  const timeline = buildTimeline(SESSION, (key) => voice[key]?.duration ?? 2);
  const t0 = ctx.currentTime + 0.3;
  for (const { t, key } of timeline.events) {
    if (!voice[key]) continue;
    const source = new AudioBufferSourceNode(ctx, { buffer: voice[key] });
    source.connect(ctx.destination);
    source.start(t0 + t);
  }
  session = { ctx, t0, timeline, silent: timeline.events.some(({ key }) => !voice[key]) };
  // Stop, a phone call or a locked phone all freeze this clock, and voice and figure freeze with it
  ctx.onstatechange = () => { if (session?.ctx === ctx && ctx.state !== 'running') show('paused'); };
  keepAwake();
  show('moving');
  requestAnimationFrame(tick);
}

function end(screen) {
  const { ctx } = session;
  session = null;
  ctx.close();
  wakeLock?.release();
  wakeLock = null;
  show(screen);
}

function tick() {
  if (!session || main.dataset.screen !== 'moving') return;
  const { ctx, t0, timeline, silent } = session;
  const t = ctx.currentTime - t0;
  if (t >= timeline.total) return end('done');
  const segment = segmentAt(timeline, t);
  const count = countAt(segment, t);
  $('figure').innerHTML = draw({ ...bodyAt(segment, t), breath: Math.sin(t * 1.6) });

  const spoken = timeline.events.findLast((e) => e.t >= segment.start && e.t <= Math.max(0, t) && !/^n\d$/.test(e.key) && e.key !== segment.id)?.key;
  put($('title'), segment.type === 'move' ? heading(segment.id) : say(spoken));
  put($('note'), silent ? TEXT[lang].noSound : segment.type === 'move' && spoken ? say(spoken) : '');

  const { of, turn } = TEXT[lang];
  const html = !count ? '' : `${count.n ?? ''}${count.turns ? ` <small>${turn} ${count.turn} ${of} ${count.turns}</small>` : ` <small>${of} ${count.of}</small>`}`;
  if ($('count').innerHTML !== html) $('count').innerHTML = html;
  requestAnimationFrame(tick);
}

$('primary').onclick = async () => {
  const screen = main.dataset.screen;
  if (screen === 'moving') { show('paused'); session.ctx.suspend(); }
  else if (screen === 'paused') { await session.ctx.resume(); show('moving'); requestAnimationFrame(tick); }
  else start();
};
$('secondary').onclick = () => end('done');
for (const b of document.querySelectorAll('[data-lang]')) b.onclick = () => { lang = localStorage.lang = b.dataset.lang; show('home'); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && session) keepAwake(); });
show('home');
