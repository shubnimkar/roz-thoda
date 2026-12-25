import { PACES, buildTimeline, segmentAt, bodyAt, carryOn, countAt, isSeated, moveAt } from './coach.js';
import { draw } from './figure.js';
import { SORE, allowedMoves, healthResult, movesAfterPain } from './safety.js';
import { COACHES, TEXT } from './text.js';
import { startMic, stopMic } from './mic.js';
import { understand } from './words.js';

const SESSION = ['seated_march', 'mini_squats', 'neck_turn'];
const $ = (id) => document.getElementById(id);
const main = document.querySelector('main');
const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
const today = () => new Date().toDateString();

const lines = await fetch('lines.json').then((r) => r.json());
let lang = localStorage.lang ?? ['hi', 'mr'].find((l) => navigator.language.startsWith(l)) ?? 'en';
let coach = localStorage.coach ?? 'aparna';
let pace = localStorage.pace ?? 'regular'; // "slower" changes it for one session only
let health = JSON.parse(localStorage.health ?? 'null'); // { seatedOnly } once the first check is passed
let sore = []; // places that hurt since the app was opened
let session = null; // { ctx, t0, timeline, silent, moves, voice, sources }
let left = null; // after pain: { moves, seated, unload }
let wakeLock = null;
let speaking = null;

const say = (key) => lines[key][lang];
const heading = (key) => say(key).replace(/[.।]$/, '');
const plan = () => allowedMoves(SESSION, { seatedOnly: health?.seatedOnly, sore });
const saveHealth = (value) => { health = value; localStorage.health = JSON.stringify(value); };

// Each screen: figure, title, note, the lines spoken when it opens, and buttons as [text, action, style]
const SITTING = { sit: 1, chair: 'behind' };
const STANDING = { sit: 0, chair: 'front' };
const SCREENS = {
  home: (t) => {
    if (localStorage.restDay === today()) return { figure: SITTING, title: heading('rest_day'), note: t.restNote, buttons: [[t.mistake, () => show('check'), 'quiet']] };
    const count = plan().length;
    if (!count) return { figure: SITTING, title: heading('rest_day') };
    return {
      figure: SITTING, title: t.moves[count], note: t.chair,
      buttons: [[t.start, () => (localStorage.coach ? show(health ? 'check' : 'health') : setUp(true))], localStorage.coach && [t.change, () => setUp(false), 'quiet'], health && [t.changed, () => show('health'), 'quiet']],
    };
  },
  setup: (t) => ({
    title: t.setup,
    list: [
      group('coaches', t.setup, Object.entries(COACHES).map(([id, name]) => option('radio', 'coach', id, name[lang], id === coach, draw({ front: true }, id)))),
      group('', t.pace, Object.keys(PACES).map((id) => option('radio', 'pace', id, t.paces[id], id === pace))),
    ],
    buttons: [[t.next, setUpDone]],
  }),
  health: (t) => ({ title: t.healthTitle, note: t.healthNote, list: Object.entries(t.health).map(([id, text]) => option('checkbox', 'health', id, text)), buttons: [[t.none, healthDone], [t.back, () => show('home'), 'quiet']] }),
  blocked: (t) => ({ title: t.blocked, note: t.blockedNote, buttons: [[t.call, call112, 'stop'], [t.back, () => show('home'), 'quiet']] }),
  doctor: (t) => ({ title: t.doctor, note: t.doctorNote, buttons: [[t.doctorOk, () => { saveHealth(pendingHealth); show('check'); }], [t.notYet, () => show('home'), 'quiet']] }),
  check: (t) => ({ figure: SITTING, title: say('safety_check'), note: t.privacy, speak: ['safety_check'], buttons: [[t.checkNo, () => begin(true)], [t.checkNoMic, () => begin(false), 'soft'], [t.yes, () => show('help'), 'soft']] }),
  help: (t) => ({ title: say('help'), note: t.helpNote, speak: ['help'], buttons: [[t.call, call112], [t.mistake, () => show('check'), 'quiet']] }),
  moving: (t) => ({ buttons: [[t.stop, pause, 'stop'], [t.hurts, () => { show('where'); session.ctx.suspend(); }, 'soft']] }),
  paused: (t) => ({ title: t.paused, buttons: [[t.resume, resume], [t.hurts, () => show('where'), 'soft'], pace !== 'gentle' && [t.slower, () => { slowDown(); resume(); }, 'soft'], [t.finish, () => endSession('done'), 'quiet']] }),
  where: (t) => ({
    title: t.where,
    buttons: [...Object.entries(t.places).map(([place, text]) => [text, () => hurts(place), place === 'chest' ? 'stop' : 'soft']), [t.mistake, () => show('paused'), 'quiet']],
  }),
  eased: (t) => {
    const { moves, unload } = left;
    const go = moves.length > 0 && [unload ? t.seated : t.next, goOn];
    return {
      figure: unload ? { ...STANDING, near: 1.4, working: true } : left.seated ? SITTING : STANDING,
      title: say(unload ? 'knee_unload' : moves.length ? 'skip_move' : 'finish_early'),
      note: [unload && say('knee_sit'), moves.length && `${t.upNext} ${moves.map(heading).join(', ')}.`, sore.at(-1) === 'leg' && t.kneeWarning].filter(Boolean).join('\n'),
      speak: unload ? ['knee_unload', 'knee_sit'] : [moves.length ? 'skip_move' : 'finish_early'],
      buttons: [go, [t.finish, () => show('done'), go ? 'soft' : '']],
    };
  },
  dizzy: (t) => ({ figure: SITTING, title: say('sit_or_lie'), note: t.dizzyNote, speak: ['sit_or_lie'], buttons: [[t.getHelp, () => show('help'), 'stop'], [t.okay, () => show('home'), 'soft']] }),
  done: (t) => ({ figure: { front: true }, title: say('done'), buttons: [[t.okay, () => show('home')]] }),
};

// The mic is open only on these screens. Lines marked micOff in lines.json play on the others.
const HEARS = ['moving', 'paused', 'where', 'eased'];

function show(name) {
  if (!HEARS.includes(name)) { stopMic(); wantsMic = false; }
  speaking?.pause();
  speaking = null;
  if (name === 'help' || name === 'dizzy') localStorage.restDay = today();
  const { figure, title = '', note = '', list = [], speak = [], buttons = [] } = SCREENS[name](TEXT[lang]);
  main.dataset.screen = name;
  document.documentElement.lang = lang;
  for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', b.dataset.lang === lang);
  $('figure').dataset.coach = coach;
  if (figure) $('figure').innerHTML = draw(figure, coach);
  main.classList.toggle('no-figure', ['setup', 'health', 'blocked', 'doctor', 'help', 'where'].includes(name));
  put($('title'), title);
  put($('note'), note);
  $('count').textContent = '';
  showEar();
  $('list').replaceChildren(...list);
  $('actions').replaceChildren(...buttons.filter(Boolean).map(([text, onclick, style = '']) =>
    Object.assign(document.createElement('button'), { textContent: text, onclick, className: style })));
  window.scrollTo(0, 0);

  // A double tap must not press a button on the next screen. Stop is the exception: it always works at once.
  main.inert = name !== 'moving';
  if (main.inert) setTimeout(() => { main.inert = false; $('title').focus({ preventScroll: true }); }, 500);
  speakLines(speak);
}

// One choice in a list, with a picture if it has one
function option(type, name, value, text, checked = false, picture = '') {
  const label = document.createElement('label');
  if (picture) label.innerHTML = `<svg viewBox="70 6 120 224" data-coach="${value}" aria-hidden="true">${picture}</svg>`;
  label.append(Object.assign(document.createElement('input'), { type, name, value, checked }), text);
  return label;
}

function group(className, title, options) {
  const set = Object.assign(document.createElement('fieldset'), { className });
  set.append(Object.assign(document.createElement('legend'), { textContent: title }), ...options);
  return set;
}

function speakLines([key, ...rest]) {
  if (!key) return;
  const clip = new Audio(`voice/${coach}/${lang}/${key}.mp3`);
  speaking = clip;
  clip.onended = () => { if (speaking === clip) speakLines(rest); };
  clip.play().catch(() => {}); // the same words are on screen
}

let starting = false; // choosing a coach on the way into the first session
const setUp = (first) => { starting = first; pace = localStorage.pace ?? 'regular'; show('setup'); };
function setUpDone() {
  Object.assign(localStorage, { coach, pace });
  show(!starting ? 'home' : health ? 'check' : 'health');
}

const goOn = () => start(left.moves, { seated: left.unload || left.seated, opening: null });
const call112 = () => { location.href = 'tel:112'; };

let pendingHealth = null;
const ticked = () => [...$('list').querySelectorAll(':checked')].map((box) => box.value);
$('list').onchange = ({ target: { name, value } }) => {
  if (name === 'health') $('actions').firstChild.textContent = ticked().length ? TEXT[lang].next : TEXT[lang].none;
  if (name === 'pace') pace = value;
  if (name === 'coach') {
    coach = value;
    speaking?.pause();
    speakLines(['begin']); // hear the voice
  }
};
function healthDone() {
  const { blocked, doctor, seatedOnly } = healthResult(ticked());
  pendingHealth = { seatedOnly };
  if (blocked || doctor) {
    // An earlier all-clear no longer counts
    health = null;
    delete localStorage.health;
    return show(blocked ? 'blocked' : 'doctor');
  }
  saveHealth(pendingHealth);
  show('check');
}

async function loadVoice(ctx) {
  const keys = Object.keys(lines);
  const clips = await Promise.all(keys.map((key) => fetch(`voice/${coach}/${lang}/${key}.mp3`, { signal: AbortSignal.timeout(8000) })
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(key)))).then((b) => ctx.decodeAudioData(b)).catch(() => null)));
  return Object.fromEntries(keys.map((key, i) => [key, clips[i]]));
}

const keepAwake = () => navigator.wakeLock?.request('screen').then((w) => { wakeLock = w; }).catch(() => {});

let wantsMic = false;
let hearing = false;
let acted = null; // what we already did in this sentence, so growing text does not act twice

function showEar() {
  $('ear').className = hearing ? 'on' : '';
  put($('ear'), !wantsMic ? '' : hearing ? TEXT[lang].listening : TEXT[lang].micOff);
}

async function begin(withMic) {
  main.inert = true;
  delete localStorage.restDay;
  wantsMic = withMic;
  pace = localStorage.pace ?? 'regular';
  hearing = false;
  const ctx = newContext(); // made during the tap, because iPhones block sound that starts after the microphone question
  if (withMic) await startMic(lang, heard, (on) => { hearing = on; acted = null; showEar(); }).catch(() => {}); // refused or missing: the buttons still work
  return start(plan(), {}, ctx);
}

function newContext() {
  const ctx = new AudioContext();
  ctx.resume();
  return ctx;
}

const RANK = { danger: 4, dizzy: 3, pain: 2, stop: 1 };

// Called again and again while the person is still speaking, then once with final set
function heard(text, final) {
  const { kind, place } = understand(text);
  const screen = main.dataset.screen;
  if (!HEARS.includes(screen)) return;
  const fresh = (RANK[kind] ?? 0) > (RANK[acted] ?? 0);

  if (kind === 'danger' && fresh) return session ? hurts('chest') : show('help');
  if (kind === 'dizzy' && fresh) return session ? hurts('dizzy') : show('dizzy');
  if ((kind === 'pain' || kind === 'stop') && fresh && screen === 'moving') pause(); // stop first, work out the rest after
  if (RANK[kind]) acted = kind;
  if (!final) return;
  acted = null;
  if (!session) {
    if (kind === 'seated' && left?.unload && left.moves.length) goOn();
  } else if (kind === 'pain' && place) hurts(place);
  else if (kind === 'pain') show('where');
  else if (place && screen === 'where') hurts(place);
  else if (kind === 'slower' && ['moving', 'paused'].includes(screen)) { slowDown(); if (screen === 'paused') resume(); }
  else if (kind === 'resume' && screen === 'paused') resume();
}

async function start(moves, options, ctx = newContext()) {
  main.inert = true;
  speaking?.pause();
  const voice = await loadVoice(ctx);
  play(ctx, voice, moves, options);
  // Stop, a phone call or a locked phone all freeze this clock, and voice and figure freeze with it
  ctx.onstatechange = () => { if (session?.ctx === ctx && ctx.state !== 'running' && main.dataset.screen === 'moving') show('paused'); };
  keepAwake();
  if (ctx.state !== 'running') return show('paused'); // sound is blocked: a tap on Resume unblocks it
  show('moving');
  requestAnimationFrame(tick);
}

function play(ctx, voice, moves, options) {
  const timeline = buildTimeline(moves, (key) => voice[key]?.duration ?? 2, { ...options, pace });
  const sources = [];
  const t0 = ctx.currentTime + 0.3;
  for (const { t, key } of timeline.events) {
    if (!voice[key]) continue;
    const source = new AudioBufferSourceNode(ctx, { buffer: voice[key] });
    source.connect(ctx.destination);
    source.start(t0 + t);
    sources.push(source);
  }
  session = { ctx, t0, timeline, moves, voice, sources, silent: timeline.events.some(({ key }) => !voice[key]) };
}

// Same clock and same count, new timing from here on
function slowDown() {
  const { ctx, t0, timeline, moves, voice, sources } = session;
  const t = ctx.currentTime - t0;
  const segment = segmentAt(timeline, t);
  if (pace === 'gentle' || segment.type === 'done') return;
  pace = 'gentle';
  for (const source of sources) source.stop();
  play(ctx, voice, moves.slice(moves.indexOf(moveAt(timeline, segment))), { ...carryOn(segment, t), opening: 'slower' });
}

function pause() {
  show('paused');
  session.ctx.suspend();
}

async function resume() {
  await session.ctx.resume();
  show('moving');
  requestAnimationFrame(tick);
}

function endSession(screen) {
  const { ctx } = session;
  session = null;
  ctx.close();
  wakeLock?.release();
  wakeLock = null;
  show(screen);
}

function hurts(place) {
  if (!SORE[place]) return endSession(place === 'chest' ? 'help' : 'dizzy');
  const { ctx, t0, timeline, moves } = session;
  const segment = segmentAt(timeline, ctx.currentTime - t0);
  const seated = isSeated(segment);
  sore = [...sore.filter((s) => s !== place), place];
  left = {
    moves: movesAfterPain(moves, moveAt(timeline, segment), { seatedOnly: health?.seatedOnly, sore }),
    seated,
    unload: place === 'leg' && !seated,
  };
  endSession('eased');
}

function tick() {
  if (!session || main.dataset.screen !== 'moving') return;
  const { ctx, t0, timeline, silent } = session;
  const t = ctx.currentTime - t0;
  if (t >= timeline.total) return endSession('done');
  const segment = segmentAt(timeline, t);
  const count = countAt(segment, t);
  $('figure').innerHTML = draw({ ...bodyAt(segment, t), breath: Math.sin(t * 1.6) }, coach);

  const spoken = timeline.events.findLast((e) => e.t >= segment.start && e.t <= Math.max(0, t) && !/^n\d$/.test(e.key) && e.key !== segment.id)?.key;
  put($('title'), segment.type === 'move' ? heading(segment.id) : say(spoken));
  put($('note'), silent ? TEXT[lang].noSound : segment.type === 'move' && spoken ? say(spoken) : '');

  const { of, turn } = TEXT[lang];
  const html = !count ? '' : `${count.n ?? ''} <small>${count.turns ? `${turn} ${count.turn} ${of} ${count.turns}` : `${of} ${count.of}`}</small>`;
  if ($('count').innerHTML !== html) $('count').innerHTML = html;
  requestAnimationFrame(tick);
}

if (navigator.audioSession) navigator.audioSession.type = 'playback'; // plays even with the iPhone's silent switch on
for (const b of document.querySelectorAll('[data-lang]')) b.onclick = () => { lang = localStorage.lang = b.dataset.lang; show(main.dataset.screen); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && session) keepAwake(); });
show('home');
