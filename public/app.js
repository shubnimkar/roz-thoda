import { MOVES, PACES, buildTimeline, segmentAt, bodyAt, carryOn, countAt, moveAt, placeOf } from './coach.js';
import { countLine, lighten } from './change.js';
import { draw } from './figure.js';
import { better, dayOf, parse, recall, record, store } from './memory.js';
import { startMic, stopMic } from './mic.js';
import { NO_LIMITS, makePlan } from './planner.js';
import { SORE, allowedMoves, healthResult, movesAfterPain } from './safety.js';
import { COACHES, TEXT } from './text.js';
import { aboutSitting, feeling, hasPain, inTheWay, isEcho, isElsewhere, isGo, isKnee, isNothing, places, plain, understand, wants } from './words.js';

const $ = (id) => document.getElementById(id);
const main = document.querySelector('main');
const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
const today = () => new Date().toDateString();

const load = (file) => fetch(file, { signal: AbortSignal.timeout(15000) }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(file)))).catch(() => null);
const [lines, echoWords] = await Promise.all([load('lines.json'), load('echo.json')]);
// Every word the coach says, as the mic hears it. Without it we do not send speech to the server while moving
const echo = echoWords && Object.fromEntries(Object.entries(echoWords).map(([l, words]) => [l, new Set(words)]));
let lang = store.lang ?? ['hi', 'mr'].find((l) => navigator.language.startsWith(l)) ?? 'en';
let coach = store.coach ?? 'aparna';
let pace = store.pace ?? 'regular'; // "slower" changes it for one session only
let health = parse(store.health); // { seatedOnly } once the first check is passed
let sore = []; // places that hurt today, from the last session or this one
let knee = false; // they said knee, not only leg
let soreDay = ''; // the day `sore` is about, because the app can stay open overnight
let last = recall(null, new Date()); // the last session
let questions = []; // sore places from an earlier day, still to ask about
let limits = { ...NO_LIMITS }; // what is in the way today
let quotes = {}; // limit to the person's own words
let plan = null; // from planner.js
let begunAt = null; // when the safety question was answered
let did = new Set(); // moves begun since the safety question, to choose others next time
let moved = new Set(); // those with at least one full count, for the finish screen
let spent = 0; // seconds of exercise since then
let tickAt = 0; // the sound clock when they were last added up
let audio = null; // the sound clock before and between sessions, made in a tap
let voice = null; // promise of the coach's lines for sessions
let session = null; // { ctx, t0, timeline, silent, moves, clips, sources }
let left = null; // after pain: { moves, at, place, unload }
let before = null; // the session before the last change, for "go back": { moves, pace, quiet }
let shownAt = 0;
let run = 0; // counts sessions, so that a late answer cannot change the next one
let over = new Set(); // moves finished in this session
let wakeLock = null;

const say = (key) => lines[key][lang];
const heading = (key) => say(key).replace(/[.।]$/, '');
const SORE_LIMIT = { leg: 'soreLeg', arm: 'soreArm', back: 'soreBack', neck: 'soreNeck' };
const addSore = (found) => { sore = [...new Set([...sore, ...found])]; };
// Remembered places count as limits here, so the plan can say that it rests them
const makeToday = () => makePlan({ ...limits, ...Object.fromEntries(sore.map((place) => [SORE_LIMIT[place], true])) }, { seatedOnly: health?.seatedOnly, last: last.moves, pace: store.pace ?? 'regular' });
const saveHealth = (value) => { health = value; store.health = JSON.stringify(value); };

// Each screen: figure, title, note, the lines spoken when it opens, and buttons as [text, action, style]
const SITTING = { sit: 1, chair: 'behind' };
const STANDING = { sit: 0, chair: 'front' };
const AT_WALL = { sit: 0, wallX: 0, atWall: 1 };
const SCREENS = {
  home: (t) => {
    remember();
    if (store.restDay === today()) return { figure: SITTING, title: heading('rest_day'), note: t.restNote, buttons: [[t.mistake, () => show('check'), 'quiet']] };
    if (!allowedMoves(Object.keys(MOVES), { seatedOnly: health?.seatedOnly, sore }).length) return { figure: SITTING, title: heading('rest_day'), note: t.soreNote, buttons: [[t.mistake, forgetSore, 'quiet']] };
    return {
      figure: SITTING, box: '10 10 160 216', sunny: true, title: say('ask'), note: t.says.replace(/“[^”]+”/g, (words) => words.replace(/ /g, '\u00a0')), list: [para(t.chair)],
      buttons: [[t.start, enter], [t.startQuiet, () => { limits.quiet = true; enter(); }, 'soft'], store.coach && [t.change, () => setUp(false), 'quiet'], health && [t.changed, () => show('health'), 'quiet']],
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
  health: (t) => {
    const on = main.dataset.screen === 'health' ? ticked() : []; // a new language draws this screen again, and must not lose an answer
    return { title: t.healthTitle, note: t.healthNote, list: Object.entries(t.health).map(([id, text]) => option('checkbox', 'health', id, text, on.includes(id))), buttons: [[on.length ? t.next : t.none, healthDone], [t.back, () => show('home'), 'quiet']] };
  },
  blocked: (t) => ({ title: t.blocked, note: t.blockedNote, buttons: [[t.call, call112, 'stop'], [t.back, () => show('home'), 'quiet']] }),
  doctor: (t) => ({ title: t.doctor, note: t.doctorNote, buttons: [[t.doctorOk, () => { saveHealth(pendingHealth); show('check'); }], [t.notYet, () => show('home'), 'quiet']] }),
  check: (t) => ({ figure: SITTING, title: say('safety_check'), note: t.privacy, speak: ['safety_check'], buttons: [[t.checkNo, () => begin(true)], [t.checkNoMic, () => begin(false), 'soft'], [t.yes, () => show('help'), 'soft'], [t.justIll, () => { store.restDay = today(); show('home'); }, 'soft']] }),
  followup: (t) => {
    const key = `${last.when === 'yesterday' ? 'yesterday' : 'last'}_${questions[0].part}`;
    return { figure: SITTING, title: say(key), note: [t.remembered, wantsMic && t.privacy].filter(Boolean).join('\n'), speak: [key], buttons: [[t.better, () => answer(true)], [t.stillSore, () => answer(false), 'soft']] };
  },
  ask: (t) => ({
    title: say('ask'), note: wantsMic ? t.askNote : t.askTap, speak: ['ask'],
    list: [group('chips', say('ask'), Object.keys(t.limits).map(chip)), group('chips sore', t.anySore, Object.keys(t.sore).map(chip))],
    buttons: askButtons(t),
  }),
  plan: (t) => {
    plan = makeToday();
    if (soreCount() || recall(store.last, new Date()).when === 'today') saveLast(); // now, because they may close the app before a session starts
    const { moves, minutes, reasons } = plan;
    const edit = [t.edit, () => show('ask'), 'soft'];
    if (limits.unwell) store.restDay = today();
    else delete store.restDay;
    if (!moves.length && limits.noChair && !limits.unwell) return { figure: SITTING, title: say('why_noChair'), note: t.chair, speak: ['why_noChair'], buttons: [[t.haveChair, () => { limits.noChair = false; show('plan'); }], edit] };
    if (!moves.length) return { figure: SITTING, title: heading('rest_day'), note: limits.unwell ? t.unwellNote : t.soreNote, speak: ['rest_day'], buttons: [[t.okay, () => show('home')], edit] };
    return {
      title: heading('plan'), note: minutes === 1 ? t.aboutOne : t.about.replace('#', minutes),
      list: [reasons.length && items('ul', reasons.map(why)), items('ol', moves.map(card))].filter(Boolean),
      speak: ['plan', ...reasons.map((reason) => `why_${reason}`)],
      buttons: [[t.start, startPlan], edit],
    };
  },
  help: (t) => ({ title: say('help'), note: t.helpNote, speak: ['help'], buttons: [[t.call, call112], [t.mistake, () => show('check'), 'quiet']] }),
  moving: (t) => ({ buttons: [[t.stop, pause, 'stop'], [t.hurts, () => { show('where'); session.ctx.suspend(); }, 'soft']] }),
  paused: (t) => ({ title: t.paused, buttons: [[t.resume, resume], [t.hurts, () => show('where'), 'soft'], pace !== 'gentle' && [t.slower, () => { slowDown(); resume(); }, 'soft'], [t.finish, () => endSession('done'), 'quiet']] }),
  where: (t) => ({
    title: t.where, speak: ['which_part'],
    buttons: [...Object.entries(t.places).map(([place, text]) => [text, () => hurts(place), place === 'chest' ? 'stop' : 'soft']), [t.elsewhere, () => endSession('rest'), 'soft'], [t.mistake, () => show('paused'), 'quiet']],
  }),
  eased: (t) => {
    const { moves, at, place, unload } = left;
    const go = moves.length > 0 && [unload ? t.seated : t.next, goOn];
    const [rest, sit] = at === 'wall' ? ['wall_unload', 'wall_sit'] : ['knee_unload', 'knee_sit'];
    return {
      figure: at === 'seat' ? SITTING : { ...(at === 'wall' ? { ...AT_WALL, hands: +unload } : STANDING), ...(unload && { near: 1.4, working: true }) },
      title: say(unload ? rest : moves.length ? 'skip_move' : 'finish_early'),
      note: [unload && say(sit), moves.length && `${t.upNext} ${moves.map(heading).join(', ')}${lang === 'hi' ? '।' : '.'}`, place === 'leg' && t.kneeWarning].filter(Boolean).join('\n'),
      speak: unload ? [rest, sit] : [moves.length ? 'skip_move' : 'finish_early'],
      buttons: [go, [t.finish, () => show('done'), go ? 'soft' : '']],
    };
  },
  dizzy: (t) => ({ figure: SITTING, title: say('sit_or_lie'), note: t.dizzyNote, speak: ['sit_or_lie'], buttons: [[t.getHelp, () => show('help'), 'stop'], [t.okay, () => show('home'), 'soft']] }),
  // Something hurts that no move can rest, such as the head
  rest: (t) => ({ figure: SITTING, title: heading('rest_day'), note: t.restNote, speak: ['sit_or_lie', 'rest_day'], buttons: [[t.okay, () => show('home')]] }),
  done: (t) => ({ figure: { front: true }, box: '60 0 140 222', sunny: true, title: say('done'), list: summary(t), buttons: [[t.okay, () => show('home')]] }),
  broken: (t) => ({ title: t.broken, note: t.brokenNote, buttons: [[t.tryAgain, () => location.reload()]] }),
};

// The mic is open only on these screens. Lines marked micOff in lines.json play on the others.
const HEARS = ['followup', 'ask', 'plan', 'moving', 'paused', 'where', 'eased'];
const ASKS = ['followup', 'ask']; // here any words are an answer, so the mic opens after the coach's question
const ALWAYS_SPOKEN = ['help', 'sit_or_lie', 'knee_unload', 'knee_sit', 'wall_unload', 'wall_sit']; // also when it must be quiet
let shown = 0; // counts screens, so that slow work can tell its screen has gone
let quoted = ''; // their words, shown above the buttons
let ready = false; // on the plan: the coach has finished, so "start" was said by the person

function show(name) {
  shown++;
  loading = false;
  whereAsked = null;
  quoted = heardNow; // empty unless something they said opened this screen
  forgetAnswer();
  if (!HEARS.includes(name) || ASKS.includes(name)) closeMic();
  if (!HEARS.includes(name)) {
    wantsMic = false;
    audio?.close();
    audio = null;
  }
  if (name === 'home') limits = { ...NO_LIMITS };
  if (['help', 'dizzy', 'rest'].includes(name)) store.restDay = today();
  const { figure, box = '20 -16 220 246', sunny = false, title = '', note = '', list = [], speak = [], buttons = [] } = SCREENS[name](TEXT[lang]);
  main.dataset.screen = name;
  shownAt = performance.now();
  document.documentElement.lang = lang;
  for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', b.dataset.lang === lang);
  $('figure').dataset.coach = coach;
  if (figure) {
    $('figure').setAttribute('viewBox', box);
    $('figure').innerHTML = draw(figure, coach);
  }
  main.classList.toggle('sunny', sunny);
  main.classList.toggle('no-figure', ['setup', 'health', 'blocked', 'doctor', 'help', 'where', 'ask', 'broken'].includes(name) || (name === 'plan' && !figure));
  put($('title'), title);
  put($('note'), note);
  for (const meta of document.querySelectorAll('meta[name=theme-color]')) meta.content = getComputedStyle(main).getPropertyValue('background-color');
  showEar();
  $('list').replaceChildren(...list);
  setButtons(buttons);
  if (name === 'ask') showChoices();
  window.scrollTo(0, 0);

  // A double tap must not press a button on the next screen. Stop is the exception: it always works at once.
  main.inert = name !== 'moving';
  if (main.inert) setTimeout(() => { main.inert = false; $('title').focus({ preventScroll: true }); }, 500);
  else $('actions').firstChild.focus({ preventScroll: true }); // so that Space stops on a laptop
  afterSpeaking(name, speakLines(limits.quiet ? speak.filter((key) => ALWAYS_SPOKEN.includes(key)) : speak));
}

function setButtons(buttons) {
  $('actions').replaceChildren(...buttons.filter(Boolean).map(([text, onclick, style = '']) =>
    Object.assign(document.createElement('button'), { textContent: text, onclick, className: style })));
}

async function afterSpeaking(name, spoken) {
  if (name === 'plan') {
    ready = false;
    if (plan.moves.length) openMic();
    else { closeMic(); showEar(); }
  }
  if (!(await spoken)) return;
  if (ASKS.includes(name)) openMic();
  if (name === 'ask' && wantsMic) nudge = setTimeout(() => { if (hearing) tell('example'); }, SILENCE);
  if (name !== 'plan') return;
  const mine = shown;
  if (!limits.quiet) await new Promise((r) => { setTimeout(r, 800); }); // the coach's last words come back from the mic a little later
  if (mine === shown) ready = true;
}

// A line in the middle of a question. The mic is closed meanwhile, so the coach does not answer itself
async function tell(key) {
  if (limits.quiet) return;
  const mine = shown;
  closeMic();
  if (await speakLines([key]) && mine === shown) openMic();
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

const choice = (key) => limits[key] || sore.some((place) => SORE_LIMIT[place] === key);

// What hurt in a session or is still sore cannot be unticked
function chip(key) {
  const { limits: a, sore: b } = TEXT[lang];
  const label = option('checkbox', 'limit', key, a[key] ?? b[key]);
  label.firstChild.disabled = sore.some((place) => SORE_LIMIT[place] === key);
  return label;
}

function showChoices() {
  for (const box of $('list').querySelectorAll('input')) box.checked = !!choice(box.value);
  const buttons = askButtons(TEXT[lang]);
  if (buttons[0][0] !== $('actions').firstChild.textContent) setButtons(buttons);
}

const soreCount = () => Object.values(SORE_LIMIT).filter(choice).length;
// Something hurts but they have not said what: no session until they do
const unplaced = () => whereAsked !== null && whereAsked < 4 && soreCount() <= whereAsked;
const askButtons = (t) => [
  ...(unplaced()
    ? [[t.elsewhere, restToday, 'soft'], [t.noPain, () => show('plan'), 'soft']]
    : [[Object.keys(NO_LIMITS).some(choice) ? t.find : t.nothing, () => show('plan')]]),
  [t.back, () => show('home'), 'quiet'],
];
function restToday() {
  limits.unwell = true;
  show('plan');
}

const para = (text, strong = '') => {
  const p = document.createElement('p');
  if (strong) p.append(Object.assign(document.createElement('strong'), { textContent: strong }));
  p.append(text);
  return p;
};

// The end: what they did, and what we rested
function summary(t) {
  const rested = Object.keys(SORE_LIMIT).map((place) => SORE_LIMIT[place]).filter(choice);
  const minutes = Math.max(1, Math.round(spent / 60));
  const time = spent < 45 ? '' : `, ${(minutes === 1 ? t.aboutOne : t.about.replace('#', minutes)).toLowerCase()}`;
  return [
    moved.size && para([...moved].map(heading).join(', '), `${moved.size === 1 ? t.didOne : t.did.replace('#', moved.size)}${time}`),
    rested.length && para(t.restedNote, `${t.rested} ${rested.map((key) => t.sore[key]).join(', ')}`),
  ].filter(Boolean);
}

function items(tag, inside) {
  const list = document.createElement(tag);
  list.setAttribute('role', 'list'); // Safari drops it when the bullets are hidden
  list.append(...inside);
  return list;
}

function why(reason) {
  const item = document.createElement('li');
  item.append(say(`why_${reason}`));
  // English speech arrives in Hindi letters. The server puts it back into English spelling, or leaves it out
  if (quotes[reason] && limits[reason] && !(lang === 'en' && /[\u0900-\u097F]/.test(quotes[reason]))) item.append(' ', Object.assign(document.createElement('q'), { textContent: quotes[reason] }));
  return item;
}

function card(id) {
  const item = document.createElement('li');
  const move = buildTimeline([id], () => 0, { at: MOVES[id].at }).segments.find((s) => s.type === 'move');
  const body = bodyAt(move, move.repsAt + (MOVES[id].turns ? move.pace.out : move.pace.rep * 0.3));
  item.innerHTML = `<svg viewBox="20 -16 220 246" data-coach="${coach}" aria-hidden="true">${draw(body, coach)}</svg>`;
  item.append(heading(id).replace(/-/g, '\u2011')); // no line break inside press-ups
  return item;
}

const player = new Audio(); // one for every line, because iPhones only keep playing what a tap once started
let speech = 0;
const hush = () => { speech++; player.pause(); };

// Gives true when every line has been heard, false when something else came first
async function speakLines(keys) {
  hush();
  const mine = speech;
  for (const key of keys) {
    await new Promise((done) => {
      player.onended = player.onerror = done;
      setTimeout(done, 10000); // a line that gets stuck must not keep the mic closed
      player.src = `voice/${coach}/${lang}/${key}.mp3`;
      player.play().catch(done); // the same words are on screen
    });
    if (mine !== speech) return false;
  }
  player.pause();
  return true;
}

let starting = false; // choosing a coach on the way into the first session
const setUp = (first) => { starting = first; pace = store.pace ?? 'regular'; show('setup'); };
function setUpDone() {
  Object.assign(store, { coach, pace });
  show(!starting ? 'home' : health ? 'check' : 'health');
}

const goOn = () => start(left.moves, { at: left.unload ? 'seat' : left.at, opening: null });
const startPlan = () => { if (newDay()) return; pace = plan.pace; start(plan.moves); };
const call112 = () => { location.href = 'tel:112'; };

let pendingHealth = null;
const ticked = () => [...$('list').querySelectorAll(':checked')].map((box) => box.value);
$('list').onchange = ({ target: { name, value } }) => {
  clearTimeout(nudge);
  if (name === 'health') $('actions').firstChild.textContent = ticked().length ? TEXT[lang].next : TEXT[lang].none;
  if (name === 'pace') pace = value;
  if (name === 'limit') {
    limits[value] = !choice(value) && (value === 'minutes' ? 3 : true);
    if (!limits[value]) { limits[value] = NO_LIMITS[value]; delete quotes[value]; }
    showChoices();
  }
  if (name === 'coach') {
    coach = value;
    if (!limits.quiet) speakLines(['begin']); // hear the voice
  }
};
function healthDone() {
  const { blocked, doctor, seatedOnly } = healthResult(ticked());
  pendingHealth = { seatedOnly };
  if (blocked || doctor) {
    // An earlier all-clear no longer counts
    health = null;
    delete store.health;
    return show(blocked ? 'blocked' : 'doctor');
  }
  saveHealth(pendingHealth);
  show('check');
}

async function loadVoice(ctx) {
  const keys = Object.keys(lines).filter((key) => !/^(yesterday|last|why)_/.test(key)); // those play before the session
  const clips = await Promise.all(keys.map((key) => fetch(`voice/${coach}/${lang}/${key}.mp3`, { signal: AbortSignal.timeout(8000) })
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(key)))).then((b) => ctx.decodeAudioData(b)).catch(() => null)));
  return Object.fromEntries(keys.map((key, i) => [key, clips[i]]));
}

const keepAwake = () => navigator.wakeLock?.request('screen').then((w) => { if (session) wakeLock = w; else w.release(); }).catch(() => {});

let wantsMic = false;
let micOpen = false; // this screen may listen now
let micStarting = null; // promise while the phone asks for permission
let micStale = false; // closed while it was still starting
let hearing = null; // null until we know
let acted = null; // what we already did in this sentence, so growing text does not act twice
let status = ''; // 'thinking', 'retry' or 'whereSore' on the ask screen, 'loading' while the voice loads after Start
let heardNow = ''; // their words while heard() works on them
let whereAsked = null; // we asked which part hurts: how many were sore by then. A bare "knee" is an answer now
let loading = false; // start was chosen, and the voice is still loading

// Their own words. English is heard in Hindi letters, so those are not shown
const quotable = (text) => (text && !(lang === 'en' && /[\u0900-\u097F]/.test(text)) ? `“${text.trim()}”` : '');

// The mic hears the coach too, often in the same sentence. Those words are not theirs
function withoutCoach(text) {
  if (!session) return text;
  const { t } = now();
  const own = new Set(session.timeline.events.filter((e) => e.t <= t && e.t > t - 8).flatMap((e) => plain(say(e.key)).split(' ')));
  const words = text.trim().split(/\s+/);
  while (words.length && own.has(plain(words[0]))) words.shift();
  while (words.length && own.has(plain(words.at(-1)))) words.pop();
  return words.join(' ');
}

function showEar() {
  const t = TEXT[lang];
  const screen = main.dataset.screen;
  const hint = screen !== 'eased' ? screen : !left.moves.length ? 'where' : left.unload ? 'sit' : 'eased';
  const news = screen === 'moving' && session?.news;
  main.dataset.status = status;
  $('ear').className = status || (micOpen && hearing ? 'on' : '');
  put($('ear'), status ? t[status] : news ? news.text : !micOpen ? '' : hearing === null ? t.micWait : hearing ? t.hears[hint] ?? t.listening : t.micOff);
  put($('heard'), news ? news.words : quoted);
  // Kept while the coach asks, so that the buttons do not jump when the mic opens
  $('voice').hidden = !$('ear').textContent && !$('heard').textContent && !(wantsMic && ASKS.includes(screen));
}

let pulse = null;
function showSound() {
  $('voice').classList.add('live');
  clearTimeout(pulse);
  pulse = setTimeout(() => $('voice').classList.remove('live'), 1000);
}

function openMic() {
  if (!wantsMic || micOpen) return;
  micOpen = true;
  hearing = null;
  acted = null;
  showEar();
  micStarting ??= startMic(lang, heard, (on) => { hearing = on; acted = null; showEar(); })
    .catch(() => { hearing = false; }) // refused or missing: the buttons still work
    .finally(() => {
      micStarting = null;
      if (micStale) {
        const again = micOpen;
        closeMic();
        if (again) openMic();
      }
      showEar();
    });
}

function closeMic() {
  stopMic();
  micStale = !!micStarting;
  micOpen = false;
  hearing = null;
}

// What we know from last time. Sore places from today count without asking.
function remember() {
  const now = new Date();
  if (soreDay !== dayOf(now)) {
    soreDay = dayOf(now);
    sore = [];
    knee = false;
  }
  last = recall(store.last, now);
  if (last.when === 'today') remind();
}
function remind() {
  addSore(last.sore.map(({ place }) => place));
  knee ||= last.sore.some(({ part }) => part === 'knee');
}

function forgetSore() {
  for (const place of sore) store.last = better(store.last, place);
  sore = [];
  knee = false;
  show('home');
}

// Every day starts with the safety question, also when the app was left open overnight
function newDay() {
  if (soreDay === dayOf(new Date())) return false;
  if (session) endSession('home');
  else show('home');
  return true;
}

const enter = () => (store.coach ? show(health ? 'check' : 'health') : setUp(true));

function begin(withMic) {
  begunAt = new Date();
  delete store.restDay;
  wantsMic = withMic;
  limits = { ...NO_LIMITS, quiet: limits.quiet }; // they may have started without sound
  // iPhones only play a line later if a tap once loaded the player. Without sound no tap has done that yet, and Help must be heard
  if (limits.quiet) { player.src = `voice/${coach}/${lang}/help.mp3`; player.load(); }
  quotes = {};
  did = new Set();
  moved = new Set();
  spent = 0;
  audio = newContext(); // made during the tap, because iPhones block sound that starts later
  voice = loadVoice(audio);
  remember();
  questions = last.when === 'today' ? [] : [...last.sore];
  remind(); // sore until they say it is better
  askNext();
}

const askNext = () => show(questions.length ? 'followup' : 'ask');

function answer(isBetter) {
  const { place } = questions.shift();
  if (isBetter) {
    sore = sore.filter((s) => s !== place);
    limits[SORE_LIMIT[place]] = false;
    if (place === 'leg') knee = false;
    store.last = better(store.last, place);
  }
  askNext();
}

// People pause in the middle of an answer, so we wait until no new words come
const PAUSE = 1200;
const SILENCE = 15000; // then we give an example, once
let nudge = null;
let said = []; // finished sentences
let answerTimer = null;
let request = null;

function forgetAnswer() {
  clearTimeout(answerTimer);
  clearTimeout(nudge);
  request?.abort();
  request = null;
  said = [];
  status = '';
}

function collect(text, final) {
  if (!plain(text)) return;
  clearTimeout(answerTimer);
  clearTimeout(nudge);
  request?.abort(); // more words: ask again with all of them
  request = null;
  status = '';
  const all = [...said, text].join(' ');
  quoted = quotable(all);
  showEar();
  if (final) {
    said.push(text);
    noteSore(all); // now, because they may tap a button before the pause is over
    if (main.dataset.screen === 'ask') showChoices();
  }
  answerTimer = setTimeout(() => (main.dataset.screen === 'ask' ? think(all) : answer(feeling(all) === 'better')), PAUSE);
}

// Sore places are found by plain code, so they count even when the server does not answer
function noteSore(text) {
  if (!hasPain(text) && whereAsked === null) return [];
  const found = places(text);
  for (const place of found) limits[SORE_LIMIT[place]] = true;
  if (found.includes('leg') && isKnee(text)) knee = true;
  return found;
}

// Gives { limits, quotes }, or null
async function askServer(text, mine) {
  const timer = setTimeout(() => mine.abort(), 9000);
  const answer = await fetch('plan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: text.slice(0, 300), lang }),
    signal: mine.signal,
  }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  clearTimeout(timer);
  return answer;
}

async function think(text) {
  const starts = understand(text).kind === 'resume';
  if (isNothing(text) && !(starts && unplaced())) return show('plan'); // "start" does not say what hurts
  const pains = noteSore(text);
  if (isElsewhere(text) && (hasPain(text) || whereAsked !== null)) return restToday();
  status = 'thinking';
  showEar();
  request?.abort();
  const mine = request = new AbortController();
  const answer = await askServer(text, mine);
  if (mine !== request) return; // another screen, or more words
  const found = Object.keys(NO_LIMITS).filter((key) => answer?.limits?.[key]);
  for (const key of found) {
    limits[key] = answer.limits[key];
    quotes[key] = answer.quotes?.[key];
  }
  if (found.includes('soreLeg') && isKnee(text)) knee = true;
  if (!pains.length && (hasPain(text) || unplaced())) return askWhere();
  if (found.length || ((answer || whereAsked !== null) && pains.length) || (answer && starts)) return show('plan');
  forgetAnswer();
  status = 'retry';
  showEar();
  showChoices();
  tell('retry');
}

// Something hurts but we do not know what, so no plan yet
function askWhere() {
  forgetAnswer();
  whereAsked ??= soreCount();
  status = 'whereSore';
  showEar();
  showChoices();
  document.querySelector('.sore').scrollIntoView({ block: 'center' });
  tell('which_part');
}

function newContext() {
  const ctx = new AudioContext();
  ctx.resume();
  return ctx;
}

const RANK = { danger: 4, dizzy: 3, sick: 2, pain: 2, stop: 1 };

// Called again and again while the person is still speaking, then once with final set
function heard(text, final) {
  if (micOpen && plain(text) && !(echo && isEcho(text, echo[lang]))) showSound();
  heardNow = final && text.trim().split(/\s+/).length <= 6 ? quotable(withoutCoach(text)) : '';
  act(text, final);
  heardNow = '';
}

function act(text, final) {
  const screen = main.dataset.screen;
  const { kind, place } = screen === 'ask' ? inTheWay(text, final) : understand(text);
  if (!HEARS.includes(screen) || !micOpen) return;
  const fresh = (RANK[kind] ?? 0) > (RANK[acted] ?? 0);

  if (kind === 'danger' && fresh) return session ? hurts('chest') : show('help');
  if (kind === 'dizzy' && fresh) return session ? hurts('dizzy') : show('dizzy');
  if (kind === 'sick' && fresh && !ASKS.includes(screen)) return session ? hurts('dizzy') : show('dizzy');
  if ((kind === 'pain' || kind === 'stop') && fresh && screen === 'moving') pause(); // stop first, work out the rest after
  if ((kind === 'pain' || kind === 'stop') && loading) cancelStart();
  if (kind === 'stop' && screen === 'paused') shown++; // a resume still under way gives up
  if (RANK[kind]) acted = kind;
  if (final) acted = null;
  // Only yes or no is asked here, and no server, so this must be plain code
  if (screen === 'followup' && final && (kind === 'sick' || (kind === 'pain' && isElsewhere(text)))) {
    noteSore(text);
    return restToday();
  }
  if (ASKS.includes(screen)) return collect(text, final);
  if (!final || (!kind && isOwnVoice(text, screen))) return;
  if (screen === 'plan') {
    if (kind !== 'pain') { if (isGo(text) && ready && !main.inert) startPlan(); }
    else if (noteSore(text).length && !isElsewhere(text)) show('plan');
    else if (isElsewhere(text)) restToday();
    else { show('ask'); askWhere(); }
  } else if (!session) {
    if (kind === 'pain' && isElsewhere(text)) {
      addSore(places(text));
      saveLast();
      return show('rest');
    }
    if ((left?.unload ? kind === 'seated' : isGo(text)) && left?.moves.length && !loading) goOn();
    else if (kind === 'pain' && places(text).some((p) => !sore.includes(p))) alsoHurts(text);
  } else if ((kind === 'pain' || screen === 'where') && isElsewhere(text)) {
    addSore(places(text));
    if (isKnee(text)) knee = true;
    endSession('rest');
  } else if (place && (kind === 'pain' || screen === 'where')) {
    addSore(places(text));
    if (isKnee(text)) knee = true;
    hurts(place);
  } else if (kind === 'pain') show('where');
  else if (kind === 'slower' && ['moving', 'paused'].includes(screen)) { slowDown(); if (screen === 'paused') resume(); }
  else if (isGo(text) && screen === 'paused') resume();
  else if (['moving', 'paused'].includes(screen) && [null, 'resume', 'seated'].includes(kind)) midway(text); // "the meeting is starting"
}

// "Turn your head slowly" can arrive just after we ask where it hurts. Only then, because "in my neck" is an answer
const isOwnVoice = (text, screen) => screen === 'where' && performance.now() - shownAt < 2500 && !!echo && plain(text).split(' ').length > 2 && isEcho(text, echo[lang]);

// Life gets in the way in the middle of a session too. Pain, danger and stop never come here
async function midway(text) {
  const { rest, segment } = now();
  // The coach says "sit down" too, but only on the way to the chair
  const want = wants(text) ?? (segment.type === 'move' && /^(?:sit|sit down|सिट|सिट डाउन|बैठना|बैठ जाऊं|बसू|बसू का)$/.test(plain(text)) ? 'seated' : null);
  if (want === 'undo') return goBack(text);
  if (want === 'count') return alter({ moves: rest, opening: countLine(rest.length - 1) }, text);
  if (want === 'skip') return alter({ moves: rest.slice(1), opening: 'skip_move' }, text, true);
  if (want) return ease({ [want]: true }, text);
  if (!echo || !/\S\s+\S/.test(text) || isEcho(text, echo[lang])) return;
  const mine = run;
  const answer = await askServer(text, new AbortController()); // more words must not cancel it: "I need to sit" still counts
  if (mine !== run || !session || !answer) return;
  if (answer.limits.unwell) return endSession('rest');
  if (!['moving', 'paused'].includes(main.dataset.screen)) return; // something hurts: that comes first
  if (answer.limits.noChair) { // the steps for leg pain need one
    limits.noChair = true;
    return endSession('plan');
  }
  // Now and then the model says seated for something else, such as "okay, good"
  ease({ ...answer.limits, seated: answer.limits.seated && aboutSitting(text) }, Object.keys(answer.quotes).map((key) => answer.quotes[key])[0]);
}

function ease(asked, words) {
  const { segment, t, rest, current } = now();
  const total = (moves, newPace) => timelineFor(moves, session.clips, { ...from(moves, segment, t, current), opening: 'in_time', pace: newPace }).total;
  const change = lighten(rest, asked, { pace, total });
  if (change) alter({ ...change, quiet: change.quiet || limits.quiet }, words, true);
}

function goBack(words) {
  if (!before) return;
  const { rest: [current], done } = now();
  const missing = before.moves.filter((id) => id !== current && !over.has(id) && !done.includes(id));
  const moves = allowedMoves([...(current ? [current] : []), ...missing], { seatedOnly: health?.seatedOnly, sore });
  const { pace: oldPace, quiet } = before;
  before = null;
  alter({ moves, pace: oldPace, quiet, opening: 'as_before' }, words);
}

function cancelStart() {
  shown++;
  loading = false;
  status = '';
  showEar();
  ready = true;
  main.inert = false;
  $('title').focus({ preventScroll: true });
}

async function start(moves, options) {
  main.inert = true;
  loading = true;
  status = 'loading';
  showEar();
  hush();
  const mine = shown;
  const ctx = audio ??= newContext();
  ctx.resume();
  const clips = await voice;
  if (mine !== shown) return; // stop, pain or danger was heard while the voice loaded
  loading = false;
  audio = null;
  before = null;
  over = new Set();
  run++;
  play(ctx, clips, moves, options);
  // Stop, a phone call or a locked phone all freeze this clock, and voice and figure freeze with it
  ctx.onstatechange = () => { if (session?.ctx === ctx && ctx.state !== 'running' && main.dataset.screen === 'moving') show('paused'); };
  keepAwake();
  if (ctx.state !== 'running') return show('paused'); // sound is blocked: a tap on Resume unblocks it
  show('moving');
  requestAnimationFrame(tick);
}

const timelineFor = (moves, clips, options) => buildTimeline(moves, (key) => clips[key]?.duration ?? 2, options);

function play(ctx, clips, moves, options) {
  const timeline = timelineFor(moves, clips, { ...options, pace });
  const sources = [];
  const t0 = ctx.currentTime + 0.3;
  for (const { t, key } of timeline.events) {
    if (limits.quiet || !clips[key]) continue;
    const source = new AudioBufferSourceNode(ctx, { buffer: clips[key] });
    source.connect(ctx.destination);
    source.start(t0 + t);
    sources.push(source);
  }
  const parts = [...over, ...moves].map(() => { const li = document.createElement('li'); li.append(document.createElement('span')); return li; });
  $('prog').replaceChildren(...parts);
  for (const li of parts.slice(0, over.size)) li.firstChild.style.transform = 'none';
  tickAt = ctx.currentTime;
  session = { ctx, t0, timeline, moves, clips, sources, bars: parts.slice(over.size).map((li) => li.firstChild), begun: 0, silent: !limits.quiet && timeline.events.some(({ key }) => !clips[key]) };
}

// Where the session is: the move under way or coming, the moves from there on, and those done
function now() {
  const { ctx, t0, timeline, moves } = session;
  const t = ctx.currentTime - t0;
  const segment = segmentAt(timeline, t);
  const current = moveAt(timeline, segment);
  const at = current ? moves.indexOf(current) : moves.length;
  return { t, segment, current, rest: moves.slice(at), done: moves.slice(0, at) };
}

// On the way to a place where the next move is too, the way there is said again: they may not have stood up yet
const from = (moves, segment, t, current) => (moves[0] === current ? carryOn(segment, t)
  : { at: segment.to && MOVES[moves[0]]?.at === segment.to ? segment.from : placeOf(segment, t) });

// Same clock and same count, new moves or timing from here on. opening says what changed, words are what they said
function alter({ moves, pace: newPace = pace, quiet = limits.quiet, opening }, words = '', canUndo = false) {
  const { ctx, clips, sources, timeline } = session;
  const { t, segment, current, rest, done } = now();
  if (segment.type === 'done') return;
  tally();
  const theirs = quotable(withoutCoach(words)); // before the coach's next lines replace these
  const bar = moves[0] === current ? partDone(timeline.segments.find((s) => s.id === current), t) : 0;
  if (!moves.length) { // nothing left that suits them: a kind end
    left = { moves: [], at: placeOf(segment, t), place: null, unload: false };
    return endSession('eased');
  }
  if (canUndo) before = { moves: rest, pace, quiet: limits.quiet };
  for (const id of done) over.add(id);
  pace = newPace;
  limits.quiet = quiet;
  for (const source of sources) source.stop();
  play(ctx, clips, moves, { ...from(moves, segment, t, current), opening });
  session.begun = bar;
  session.opening = opening;
  const next = moves.slice(1).map(heading).join(', ');
  const text = [say(opening), next && `${TEXT[lang].upNext} ${next}`].filter(Boolean).join('\n');
  session.news = { until: ctx.currentTime + 7, words: theirs, text };
  showEar();
  if (main.dataset.screen === 'paused') put($('note'), [theirs, text].filter(Boolean).join('\n'));
}

function slowDown() {
  if (pace !== 'gentle') alter({ moves: now().rest, pace: 'gentle', opening: 'slower' }, '', true);
}

function pause() {
  show('paused');
  session.ctx.suspend();
}

async function resume() {
  if (newDay()) return;
  const mine = shown;
  await session.ctx.resume();
  if (mine !== shown) { // something was said meanwhile, or Resume was tapped twice
    if (main.dataset.screen !== 'moving') session?.ctx.suspend();
    return;
  }
  show('moving');
  requestAnimationFrame(tick);
}

function endSession(screen) {
  tally();
  for (const source of session.sources) source.stop();
  audio = session.ctx; // kept if the session goes on, so that it can start by voice
  audio.resume();
  session = null;
  wakeLock?.release();
  wakeLock = null;
  saveLast();
  show(screen);
}

function saveLast() {
  const limited = Object.keys(SORE_LIMIT).filter((place) => limits[SORE_LIMIT[place]]);
  store.last = record(begunAt, { moves: did.size ? [...did] : last.moves, places: [...new Set([...sore, ...limited])], knee });
}

function hurts(place) {
  if (!SORE[place]) return endSession(place === 'chest' ? 'help' : 'dizzy');
  const { ctx, t0, timeline, moves } = session;
  const t = ctx.currentTime - t0;
  const segment = segmentAt(timeline, t);
  const at = placeOf(segment, t);
  addSore([place]);
  left = {
    moves: movesAfterPain(moves, moveAt(timeline, segment), { seatedOnly: health?.seatedOnly, sore }),
    at, place, unload: place === 'leg' && at !== 'seat',
  };
  endSession('eased');
}

// A second place hurts, said after the session stopped
function alsoHurts(text) {
  const found = places(text);
  addSore(found);
  if (isKnee(text)) knee = true;
  const { moves, at } = left;
  left = { moves: allowedMoves(moves, { seatedOnly: health?.seatedOnly, sore }), at, place: found.includes('leg') ? 'leg' : left.place, unload: at !== 'seat' && sore.includes('leg') };
  saveLast();
  show('eased');
}

// What was really done, worked out from the clock: a hidden page draws nothing while the voice goes on
function tally() {
  const { ctx, t0, timeline } = session;
  for (const { id, reps } of timeline.segments) if (id && ctx.currentTime - t0 >= reps[0]?.end) moved.add(id);
  spent += ctx.currentTime - tickAt;
  tickAt = ctx.currentTime;
}

// 0 to 1. A move that was changed halfway goes on from where its bar was
function partDone({ id, start, end }, t) {
  const begun = id === session.moves[0] ? session.begun : 0;
  return begun + (1 - begun) * Math.min(1, Math.max(0, (t - start) / (end - start)));
}

function tick() {
  if (!session || main.dataset.screen !== 'moving') return;
  const { ctx, t0, timeline, silent, news, moves, bars } = session;
  const t = ctx.currentTime - t0;
  if (t >= timeline.total) return endSession('done');
  const segment = segmentAt(timeline, t);
  const count = countAt(segment, t);
  if (segment.type === 'move') did.add(segment.id);
  tally();
  if (news && ctx.currentTime >= news.until) {
    session.news = null;
    showEar();
  }
  for (const part of timeline.segments) if (part.id) bars[moves.indexOf(part.id)].style.transform = `scaleX(${partDone(part, t)})`;
  $('figure').innerHTML = draw({ ...bodyAt(segment, t), breath: Math.sin(t * 1.6) }, coach);

  const spoken = timeline.events.findLast((e) => e.t >= segment.start && e.t <= Math.max(0, t) && !/^n\d$/.test(e.key) && e.key !== segment.id)?.key;
  put($('title'), segment.type === 'move' ? heading(segment.id) : say(spoken));
  put($('note'), silent ? TEXT[lang].noSound : segment.type !== 'move' || !spoken ? '' : say(spoken === session.opening ? MOVES[segment.id].cue : spoken)); // what changed is in the strip, so here they see how to do the move

  const { of, turn } = TEXT[lang];
  main.classList.toggle('counting', !!count);
  put($('count'), String(count?.n ?? ''));
  put($('of'), !count ? '' : count.turns ? `${turn} ${count.turn} ${of} ${count.turns}` : `${of} ${count.of}`);
  requestAnimationFrame(tick);
}

if (navigator.audioSession) navigator.audioSession.type = 'playback'; // plays even with the iPhone's silent switch on
for (const b of document.querySelectorAll('[data-lang]')) b.onclick = () => { lang = store.lang = b.dataset.lang; show(main.dataset.screen); };
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !lines) return;
  if (session) keepAwake();
  if (main.dataset.screen !== 'moving') newDay();
});
show(lines ? 'home' : 'broken');
