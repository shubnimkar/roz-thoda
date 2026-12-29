import { playbackEcho, countingEcho, withoutPlayback } from './voice-echo.js';
import { actionsFor, checkedReply, localReply, safetyMeaning } from './replies.js';
import { MOVES, PACES, buildTimeline, segmentAt, bodyAt, carryOn, countAt, moveAt, fitsEquipment, poseAt } from './coach.js';
import { PAINTED } from './painted.js';
import { movingParts } from './movement-highlight.js';
import { voiceLength, VOICE_VERSION } from './voice-lengths.js?v=3';
import { countLine, leftFrom, lighten, nearTo, putBack, startAt, whereNow } from './change.js';
import { draw } from './figure.js';
import { better, dayOf, noteSession, noteVisit, parse, recall, record, returnPattern as visitPattern, store } from './memory.js';
import { activeProfile, createProfile, forgetName, profiles, removeProfile, renameProfile, switchProfile, userName } from './profiles.js';
import { startMic, stopMic, wakeMic, setMicReference, setMicLanguage, hasMicCapture } from './mic.js';
import { NO_LIMITS, makePlan } from './planner.js';
import { SORE, allowedMoves, healthNow, healthRecord, healthResult, movesAfterPain, restRecord, restingNow } from './safety.js';
import { COACHES, TEXT } from './text.js';
import { LANGUAGES, LANGUAGE_CODES } from './languages.js';
import { aboutSitting, feeling, hasFever, hasPain, inTheWay, isEcho, isElsewhere, isGo, isKnee, isNothing, places, plain, understand, isEnough, safetyAnswer, ownFever, wants, withoutLine } from './words.js';

const $ = (id) => document.getElementById(id);
const main = document.querySelector('main');
const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
const today = () => new Date().toDateString();
// Something they said can change the screen just before their finger lands
let tappedAt = -Infinity;
let voiceAction = false;
let surprise = false; // this screen was not opened by a tap
addEventListener('click', () => { tappedAt = performance.now(); }, true);
addEventListener('popstate', () => { tappedAt = performance.now(); }, true);
const SETTLE = 1200;
let waking = null;
const resting = () => restingNow(store.rest, new Date());
const rest = (serious) => { store.rest = restRecord(new Date(), serious || !!resting()?.serious); };

const load = (file) => fetch(file, { signal: AbortSignal.timeout(15000) }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(file)))).catch(() => null);
// From here and not from index.html, so that slow fonts never leave the page empty
const fonts = new Set();
function loadFont(name) {
  if (fonts.has(name)) return;
  fonts.add(name);
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: `https://fonts.googleapis.com/css2?family=Anek+${name}:wdth,wght@75..125,400..800&display=swap` }));
}
loadFont('Latin');
let echo = null;
// Every word the coach says, as the mic hears it. Without it we do not send speech to the server while moving
load('echo.json').then((words) => { echo = words && Object.fromEntries(Object.entries(words).map(([l, list]) => [l, new Set(list.map(plain))])); });
const lines = await load('lines.json');
// A broken value counts as none
for (const [key, known] of [['lang', TEXT], ['coach', COACHES], ['pace', PACES]]) if (!Object.hasOwn(known, store[key] ?? '')) delete store[key];
if (!store.room) store.room = ' '.repeat(500);
let lang = store.lang ?? LANGUAGE_CODES.find((l) => navigator.language.startsWith(l)) ?? 'en';
let coach = store.coach ?? 'aparna';
let pace = store.pace ?? 'regular'; // "slower" changes it for one session only
if (store.restDay) { // saved by an earlier version, which did not say why
  if (store.restDay === today()) store.rest = restRecord(new Date(), true);
  delete store.restDay;
}
let health = healthNow(store.health, new Date()); // { status, ticked, seatedOnly }
let undo = null; // what was saved before Help or dizziness opened, for "by mistake"
let restedHere = null; // the rest day this page set itself, which it may take back
let sore = []; // places that hurt today, from the last session or this one
let knee = false; // they said knee, not only leg
let soreDay = ''; // the day `sore` is about, because the app can stay open overnight
let last = recall(null, new Date()); // the last session
let questions = []; // sore places from an earlier day, still to ask about
let limits = { ...NO_LIMITS }; // what is in the way today
let quotes = {}; // limit to the person's own words
let plan = null; // from planner.js
let way = null; // chosen on the main screen: true to talk, false to tap, null to be asked
let picked = null; // the answer tapped on the main screen, as limits
let reask = false; // ask about the sore places again, also those from today
let after = 'check'; // where the health answers lead
let begunAt = null; // when the safety question was answered
let moved = new Set(); // moves with at least one full count since the safety question: for the finish screen, and to choose others next time
let spent = 0; // seconds of exercise since then
let tickAt = 0; // the sound clock when they were last added up
let audio = null; // the sound clock before and between sessions, made in a tap
let voice = null; // the coach's lines for sessions, from loadVoice
let session = null; // { ctx, t0, timeline, silent, moves, clips, sources }
let left = null; // after pain: { moves, at, unload, near, way }
let before = null; // the session before the last change, for "go back": { moves, pace, quiet }
let shownAt = 0;
let run = 0; // counts sessions, so that a late answer cannot change the next one
let over = new Set(); // moves finished in this session
let wakeLock = null;

const say = (key) => lines[key][lang];
const heading = (key) => say(key).replace(/[.।]$/, '');
const SORE_LIMIT = { leg: 'soreLeg', arm: 'soreArm', back: 'soreBack', neck: 'soreNeck' };
const addSore = (found) => { sore = [...new Set([...sore, ...found])]; };
let reported = new Set(); // sore places they told us about since the safety question, not only remembered ones
let byHand = new Set(); // those they only ticked, so a tap may take them back
const nowSore = (found) => { addSore(found); for (const place of found) reported.add(place); };
// Remembered places count as limits here, so the plan can say that it rests them
const easing = () => store.eased === dayOf(new Date()); // a sore place got better today: a light session first, also after a reload
// shortcut: ?sample gives only shoulder rolls, the one painted move, for showing people. Remove once all moves are painted
const sample = new URLSearchParams(location.search).has('sample');
document.querySelector('main').classList.toggle('sample', sample);
const planToday = (instead) => makePlan({ ...limits, tired: limits.tired || easing(), ...Object.fromEntries(sore.map((place) => [SORE_LIMIT[place], true])), ...instead }, { seatedOnly: health.seatedOnly, last: last.moves, pace: store.pace ?? 'regular' });
const makeToday = (instead) => {
  const plan = planToday(instead);
  return sample && plan.moves.length && availableMoves(['shoulder_roll']).length ? { ...plan, moves: ['shoulder_roll'], minutes: 1 } : plan; // never past a rest or a sore place
};
const saveHealth = (status, ticked, seated) => { store.health = healthRecord(new Date(), status, ticked, seated); health = healthNow(store.health, new Date()); };
const doctorSaid = (seated) => { saveHealth('ok', health.ticked, seated); show(after); };
// Back to how it was before Help opened. If today was already a rest day, it still is
function byMistake() {
  if (surprise && performance.now() - shownAt < SETTLE) return; // meant for a button of the screen before
  for (const key of ['rest', 'health']) if (undo[key] === undefined) delete store[key]; else store[key] = undo[key];
  show('check');
}

// Each screen: figure, title, note, the lines spoken when it opens, and buttons as [text, action, style]
const SITTING = { sit: 1, chair: 'behind' };
const STANDING = { sit: 0, chair: 'front' };
const AT_WALL = { sit: 0, wallX: 0, atWall: 1 };
const NEUTRAL = { exercise: 'shoulder_roll', sit: 0, progress: 0, phase: 0, ready: 0 };
const idleFigure = () => health.seatedOnly || limits.seated ? SITTING : NEUTRAL;
// The painted coach in one of four poses of a move.
const art = (id) => `art/${coach}-${id}.webp`;
// An offline plan can have a move not seen yet, so all of this coach's pictures are kept for the service worker
const keepArt = () => globalThis.caches?.open('roz-thoda').then((c) => PAINTED.forEach((id) => c.match(art(id)).then((had) => had || c.add(art(id))).catch(() => {}))).catch(() => {});
keepArt();
function paint(pose, id = 'shoulder_roll', active = false) {
  main.classList.add('painted');
  const image = $('art').querySelector('image');
  if (image.getAttribute('href') !== art(id)) image.setAttribute('href', art(id));
  image.setAttribute('x', -542 * pose);
  $('art').querySelector('.move').style.display = '';
  $('art').querySelector('.move').style.visibility = active ? 'visible' : 'hidden';
  $('art').querySelector('.shoulder-arrows').style.display = id === 'shoulder_roll' ? '' : 'none';
  const parts = movingParts(id, pose);
  for (const [index, glow] of [...$('art').querySelectorAll('.moving-part')].entries()) {
    const part = parts[index];
    glow.style.display = part ? '' : 'none';
    if (!part) continue;
    const [cx, cy, rx, ry] = part;
    for (const [key, value] of Object.entries({ cx, cy, rx, ry })) glow.setAttribute(key, value);
    glow.style.opacity = [0.28, 0.72, 0.88, 0.58][pose];
  }
}
function drawCoach(body) {
  if (sample) return paint(0); // no drawn figure in the sample
  const id = body?.atWall ? 'wall_press_ups' : body?.sit > 0.5 || body?.chair === 'behind' ? 'seated_march' : body?.chair === 'front' ? 'mini_squats' : 'shoulder_roll';
  paint(0, id);
}
const availableMoves = (ids) => allowedMoves(ids, { seatedOnly: health.seatedOnly || limits.seated, sore }).filter((id) => fitsEquipment(id, limits));
const SCREENS = {
  home: (t) => {
    remember();
    const help = [t.getHelp, () => show('help'), 'soft'];
    const rested = resting();
    if (rested) return { figure: SITTING, title: heading('rest_day'), note: `${t.restNote}${rested.serious ? `\n${t.restUntil} ${new Date(parse(store.rest).until).toLocaleString(lang)}` : ''}`, buttons: [help, !rested.serious && [t.mistake, () => { delete store.rest; show('check'); }, 'quiet']] };
    if (!allowedMoves(Object.keys(MOVES), { seatedOnly: health.seatedOnly, sore }).length) return { figure: SITTING, title: heading('rest_day'), note: t.soreNote, buttons: [help, [t.howNow, askAgain, 'quiet']] };
    return {
      figure: idleFigure(), sunny: true, title: say('ask'), note: greeting(t), list: [last.moves.length && lastTime(t), items('ul', [sameBubble(t), ...(t.says.match(/“[^”]+”/g) ?? []).map(bubble)].filter(Boolean).slice(0, 3))].filter(Boolean),
      buttons: [[talkLabel(t), () => enter(true), 'talk'], [t.tap, () => enter(false), 'soft'], [t.startQuiet, () => { limits.quiet = true; enter(); }, 'quiet']],
    };
  },
  profile: (t) => {
    remember();
    pace = store.pace ?? 'regular';
    const sorePlaces = last.sore.map(({ part }) => t.parts[part]).join(', ');
    const person = activeProfile(localStorage);
    const people = profiles(localStorage);
    const sessions = recentSessions(t);
    return {
      title: t.profile,
      // one card for each thing: who this is, their body, how the coach is, and what is remembered
      list: [
        panel(userName(localStorage) || t.currentProfile, [
          para(t.profileDevice),
          people.length > 1 && group('either', t.switchProfile, people.map(({ id, name }) => option('radio', 'person', id, name, id === person.id))),
        ], [t.profileName, renamePerson], [t.addProfile, addPerson], person.id !== 'default' && [t.removeProfile, removePerson]),
        health.status === 'ok' && Object.assign(panel(t.healthNow, [para(health.seatedOnly ? t.seatedOnly : t.allMoves)], [t.changed, () => { after = 'profile'; show('health'); }]), { className: 'panel health' }),
        sorePlaces && panel(`${t.resting} ${sorePlaces}`, [], !resting() && [t.howNow, askAgain]),
        panel(t.setup, [
          group('coaches', t.setup, Object.entries(COACHES).map(([id, name]) => option('radio', 'coach', id, name[lang], id === coach, `<svg viewBox="0 0 542 724" aria-hidden="true"><defs><clipPath id="coach-${id}"><rect width="542" height="724"/></clipPath></defs><image href="art/${id}-shoulder_roll.webp" width="2168" height="724" clip-path="url(#coach-${id})"/></svg>`))),
          group('either', t.pace, Object.keys(PACES).map((id) => option('radio', 'pace', id, t.paces[id], id === pace))),
        ]),
        panel(t.language, [group('either', t.language, Object.entries(LANGUAGES).map(([id, language]) => Object.assign(option('radio', 'lang', id, language.label, id === lang), { lang: id })))]),
        panel(t.memory, [
          ...(sessions.length ? sessions : [last.moves.length ? `${t.when[last.moved]}: ${last.moves.map(heading).join(', ')}` : t.noMoves]).map((line) => para(line)),
          para(returnPattern(t)), para(`${t.remembered} ${t.privacy}`),
        ], [t.forget, () => show('forget')]),
      ].filter(Boolean),
      buttons: [[t.back, () => show('home')]],
    };
  },
  name: (t) => {
    const input = Object.assign(document.createElement('input'), { className: 'name', value: document.querySelector('#list .name')?.value ?? '', maxLength: 40, required: true, autocomplete: 'given-name', enterKeyHint: 'next' });
    input.setAttribute('aria-labelledby', 'title');
    const how = nameFor;
    const next = () => {
      input.value = input.value.trim();
      if (!input.reportValidity()) return;
      try { renameProfile(localStorage, activeProfile(localStorage).id, input.value); } catch { noName = true; }
      enter(how);
    };
    input.onkeydown = (e) => { if (e.key === 'Enter') next(); };
    return { title: t.askName, note: t.profileDevice, list: [input], buttons: [[t.next, next], [t.back, () => show('home'), 'quiet']] };
  },
  forget: (t) => ({ title: t.forgetTitle, note: t.forgetNote, buttons: [[t.forget, forgetAll, 'stop'], [t.back, () => show('profile'), 'soft']] }),
  health: (t) => {
    const on = main.dataset.screen === 'health' ? ticked() : health.ticked; // a new language draws this screen again, and must not lose an answer
    return { title: t.healthTitle, note: [t.healthNote, wantsMic && t.privacy].filter(Boolean).join('\n'), list: Object.entries(t.health).map(([id, text]) => option('checkbox', 'health', id, text, on.includes(id))), buttons: [[on.length ? t.next : t.none, healthDone], [t.back, () => show(after === 'profile' ? 'profile' : 'home'), 'quiet']] };
  },
  blocked: (t) => ({ title: t.blocked, note: t.blockedNote, buttons: [[t.call, call112, 'stop'], [t.doctorOk, () => show('doctor'), 'soft'], [t.edit, () => show('health'), 'soft'], [t.back, () => show('home'), 'quiet']] }),
  // The doctor must know which moves they say yes to
  doctor: (t) => ({ title: t.doctor, note: t.doctorNote, buttons: [[t.doctorOk, () => doctorSaid(false)], [t.doctorSeated, () => doctorSaid(true), 'soft'], [t.edit, () => show('health'), 'soft'], [t.notYet, () => show('home'), 'quiet']] }),
  check: (t) => ({ figure: idleFigure(), title: say('safety_check'), note: [t.space, way !== false && t.privacy].filter(Boolean).join('\n'), speak: ['safety_check'], buttons: [way !== false && [t.checkNo, () => tappedNo(true)], way !== true && [t.checkNoMic, () => tappedNo(false), way === null ? 'soft' : ''], [t.yes, () => show('help'), 'soft'], [t.justIll, () => { rest(false); show('home'); }, 'soft'], [t.back, () => show('home'), 'quiet']] }),
  followup: (t) => {
    const key = `${last.when === 'yesterday' ? 'yesterday' : 'last'}_${questions[0].part}`;
    return { figure: SITTING, title: say(key), note: [t.remembered, wantsMic && t.privacy].filter(Boolean).join('\n'), speak: [key], buttons: [[t.better, () => answer(true)], [t.stillSore, () => answer(false), 'soft']] };
  },
  ask: (t) => ({
    title: say('ask'), note: wantsMic ? t.askNote : t.askTap, speak: ['ask'],
    list: [group('chips', say('ask'), Object.keys(t.limits).map(chip)), group('chips sore', t.anySore, Object.keys(t.sore).map(chip), sore.length && t.locked)],
    buttons: askButtons(t),
  }),
  plan: (t) => {
    plan = makeToday();
    if (soreCount() || recall(store.last, new Date()).when === 'today') saveLast(); // now, because they may close the app before a session starts
    const { moves, minutes, reasons } = plan;
    const edit = [t.edit, () => show('ask'), 'soft'];
    if (limits.unwell) { rest(false); restedHere = store.rest; }
    else if (restedHere && store.rest === restedHere && !resting()?.serious) delete store.rest; // another tab's rest day stays
    if (!moves.length && limits.noChair && !limits.unwell && makeToday({ noChair: false }).moves.length) return { figure: SITTING, title: say('need_chair'), note: t.chair, speak: ['need_chair'], buttons: [[t.haveChair, () => { limits.noChair = false; show('plan'); }], edit] };
    if (!moves.length) return { figure: SITTING, title: heading('rest_day'), note: limits.unwell ? t.unwellNote : t.soreNote, speak: ['rest_day'], buttons: [[t.okay, () => show('home')], edit] };
    return {
      title: heading('plan'), note: minutes === 1 ? t.aboutOne : t.about.replace('#', minutes),
      list: [reasons.length && items('ul', reasons.map(why)), items('ol', moves.map(card)), picked && group('chips sore', t.anySore, Object.keys(t.sore).map(chip))].filter(Boolean), // from the main screen, nobody has asked yet
      speak: ['plan', ...reasons.map((reason) => `why_${reason}`)],
      buttons: [[t.start, startPlan], edit],
    };
  },
  help: (t) => ({ title: say('help'), note: t.helpNote, speak: ['help'], buttons: [[t.call, call112], [t.mistake, byMistake, 'quiet']] }),
  moving: (t) => ({ buttons: [[t.stop, () => performance.now() - shownAt > 400 && pause(), 'stop'], /* the second tap of a double tap on Start is not a stop */ [t.hurts, () => { show('where'); session.ctx.suspend(); }, 'soft'], [t.skipMove, skipMove, 'soft']] }),
  paused: (t) => ({ title: t.paused, buttons: [[t.resume, resume], [t.hurts, () => show('where'), 'soft'], pace !== 'gentle' && [t.slower, () => { slowDown(); resume(); }, 'soft'], [t.finish, () => endSession('done'), 'quiet']] }),
  where: (t) => ({
    title: t.where, speak: ['which_part'],
    buttons: [...Object.entries(t.places).map(([place, text]) => [text, () => hurts(place), place === 'chest' ? 'stop' : 'soft']), [t.elsewhere, restNow, 'soft'], [t.mistake, () => show(session ? 'paused' : 'eased'), 'quiet']],
  }),
  eased: (t) => {
    const { moves, at, unload } = left;
    const heart = [...hurting].some((place) => place !== 'leg'); // pain there can come from the heart, whatever else hurts
    const go = moves.length > 0 && [unload ? t.seated : t.next, goOn];
    const [rest, sit] = at === 'wall' ? ['wall_unload', 'wall_sit'] : ['knee_unload', 'knee_sit'];
    return {
      figure: at === 'seat' ? SITTING : at === 'stand' ? NEUTRAL : { ...(at === 'wall' ? { ...AT_WALL, hands: +unload } : STANDING), ...(unload && { near: 1.4, working: true }) },
      title: say(unload ? rest : moves.length ? 'skip_move' : 'finish_early'),
      note: [unload && say(sit), moves.length && `${t.upNext} ${moves.map(heading).join(', ')}${lang === 'hi' ? '।' : '.'}`, heart && t.helpNow, hurting.has('leg') && t.kneeWarning].filter(Boolean).join('\n'),
      speak: unload ? [rest, sit] : [moves.length ? 'skip_move' : 'finish_early'],
      buttons: [go, [t.finish, () => show('done'), go ? 'soft' : ''], heart && [t.getHelp, () => show('help'), 'soft']],
    };
  },
  dizzy: (t) => ({ figure: SITTING, title: say('sit_or_lie'), note: t.dizzyNote, speak: ['sit_or_lie'], buttons: [[t.getHelp, () => show('help'), 'stop'], [t.okay, () => show('home'), 'soft'], [t.mistake, byMistake, 'quiet']] }),
  // Something hurts that no move can rest, such as the head
  rest: (t) => ({ figure: SITTING, title: heading('rest_day'), note: `${say('sit_or_lie')}\n${t.restNote}\n${t.helpNow}`, speak: ['sit_or_lie', 'rest_day'], buttons: [[t.okay, () => show('home')], [t.getHelp, () => show('help'), 'soft']] }),
  done: (t) => ({ figure: { front: true }, box: '60 0 140 222', sunny: true, title: moved.size ? say('done') : heading('rest_day'), note: moved.size ? t.seeNext : '', list: summary(t), buttons: [[t.okay, () => show('home')]] }),
  broken: (t) => ({ title: t.broken, note: t.brokenNote, buttons: [[t.tryAgain, () => location.reload()]] }),
};

// The mic is open only on these screens. Lines marked micOff in lines.json play on the others.
const HEARS = ['followup', 'ask', 'plan', 'moving', 'paused', 'where', 'eased'];
const ASKS = ['followup', 'ask']; // answers are collected while the coach is interruptible
const VOICE_END = ['home', 'done', 'broken'];
const ALWAYS_SPOKEN = ['help', 'sit_or_lie', 'knee_unload', 'knee_sit', 'wall_unload', 'wall_sit']; // also when it must be quiet
let shown = 0; // counts screens, so that slow work can tell its screen has gone
let quoted = ''; // their words, shown above the buttons
let ready = false; // on the plan: they have had time to see it. Nothing the coach says here sounds like "start"

function show(name) {
  cancelReply();
  replyMessage = '';
  if (name === 'check') { // whatever led here: no session on a rest day or without the health answers. Read again, another tab may have changed them
    health = healthNow(store.health, new Date());
    name = resting() ? 'home' : { ok: 'check', again: 'health' }[health.status] ?? health.status;
  }
  shown++;
  if (['help', 'blocked'].includes(main.dataset.screen)) put($('step'), ''); // what call112 said
  loading = false;
  whereAsked = null;
  quoted = heardNow; // empty unless something they said opened this screen
  forgetAnswer();
  clearSpeechTurn();
  if (VOICE_END.includes(name)) closeMic();
  if (VOICE_END.includes(name)) {
    wantsMic = false;
    audio?.close();
    audio = null;
  }
  if (name === 'check' && way) { // they chose to talk, so this question can be answered aloud too
    wantsMic = true;
    userMuted = false;
    askedTwice = false;
    audio ??= newContext(); // unlock playback in the user's tap
  }
  $('me').setAttribute('aria-label', TEXT[lang].profile);
  if (name === 'home') { limits = { ...NO_LIMITS }; way = picked = null; reask = false; after = 'check'; }
  if (name !== 'home' && !history.state) history.pushState(1, ''); // so that Back stays in the app
  if (['help', 'dizzy'].includes(name) && main.dataset.screen !== name) { // not when only the language changes
    undo = { rest: store.rest, health: store.health };
    rest(true);
    if (health.status === 'ok') saveHealth('again', health.ticked); // their health has changed since those answers
  }
  if (name === 'rest') rest(false);
  const { figure, box = '20 -16 220 246', sunny = false, title = '', note = '', list = [], speak = [], buttons = [] } = SCREENS[name](TEXT[lang]);
  if (saidNo) speak.unshift('safety_ok'); // so that they notice when we misheard
  saidNo = false;
  const again = main.dataset.screen === name; // in another language
  main.dataset.screen = name;
  shownAt = performance.now();
  surprise = voiceAction || (shown > 1 && shownAt - tappedAt > 100);
  document.documentElement.lang = lang;
  loadFont(LANGUAGES[lang].font); // Load only the selected script's font.
  $('lang-select').value = lang;
  $('figure').dataset.coach = coach;
  put($('who'), userName(localStorage));
  main.classList.toggle('sunny', sunny);
  main.classList.toggle('no-figure', ['profile', 'name', 'forget', 'health', 'blocked', 'doctor', 'help', 'where', 'ask', 'broken'].includes(name) || (name === 'plan' && !figure));
  if (figure || (main.classList.contains('no-figure') && name !== 'where')) { // a laptop shows the coach there too, and keeps the move beside "Where does it hurt?"
    $('figure').setAttribute('viewBox', box);
    if (sunny) paint(0); // home and the finish
    else drawCoach(figure ?? idleFigure());
  }
  put($('title'), title);
  put($('note'), note);
  for (const meta of document.querySelectorAll('meta[name=theme-color]')) meta.content = getComputedStyle(main).getPropertyValue('background-color');
  showEar();
  $('list').replaceChildren(...list);
  setButtons(buttons);
  offerInstall();
  if (['ask', 'plan'].includes(name)) showChoices();
  window.scrollTo(0, 0);

  // A double tap must not press a button on the next screen. Stop is the exception: it always works at once.
  main.inert = name !== 'moving';
  clearTimeout(waking); // the timer of the screen before must not end the wait on this one
  if (main.inert) waking = setTimeout(() => { main.inert = false; ((again && $('list').querySelector('[name=lang]:checked')) || $('title')).focus({ preventScroll: true }); }, surprise && !['help', 'dizzy'].includes(name) ? SETTLE : 500); // help must not wait: there only "by mistake" does
  else $('actions').firstChild.focus({ preventScroll: true }); // so that Space stops on a laptop
  openMic();
  afterSpeaking(name, speakLines(limits.quiet ? speak.filter((key) => ALWAYS_SPOKEN.includes(key)) : speak));
}

// On the everyday home screen only: a button where the browser can install, words on an iPhone, which cannot be asked to
function offerInstall() {
  const actions = $('actions');
  actions.querySelector('.install, .install-hint')?.remove();
  if (main.dataset.screen !== 'home' || !actions.querySelector('.talk')) return;
  if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) return;
  if (window.installOffer) {
    const install = button([TEXT[lang].install, () => {
      window.installOffer.prompt();
      window.installOffer = null; // an offer works only once
      offerInstall();
    }, 'quiet']);
    install.classList.add('install');
    actions.append(install);
  } else if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) {
    actions.append(Object.assign(document.createElement('p'), { className: 'install-hint', innerHTML: TEXT[lang].installIos }));
  }
}
addEventListener('installoffer', offerInstall);
addEventListener('appinstalled', () => { window.installOffer = null; offerInstall(); });

function setButtons(buttons) {
  $('actions').replaceChildren(...buttons.filter(Boolean).map(button));
  if (main.dataset.screen === 'ask' && status === 'thinking' && $('actions').firstElementChild) $('actions').firstElementChild.disabled = true;
}

// text can be a node too
function button([text, onclick, style = '']) {
  const b = Object.assign(document.createElement('button'), { onclick: (...args) => { cancelReply(); return onclick(...args); }, className: style });
  b.append(text);
  return b;
}

async function afterSpeaking(name, spoken) {
  const mine = shown;
  if (name === 'plan') ready = true;
  if (!(await spoken) || mine !== shown) return;
  if (name === 'check' && wantsMic) nudge = setTimeout(() => { if (hearing) askOnceMore(); }, SILENCE);
  if (name === 'ask' && wantsMic) nudge = setTimeout(() => { if (hearing) tell('example'); }, SILENCE);
}

// A clarification is interruptible and uses the same microphone connection.
async function tell(key) {
  if (limits.quiet) return;
  return speakLines([key]);
}

// One choice in a list, with a picture if it has one
function option(type, name, value, text, checked = false, picture = '') {
  const label = document.createElement('label');
  if (picture) label.innerHTML = picture;
  label.append(Object.assign(document.createElement('input'), { type, name, value, checked }), text);
  return label;
}

function group(className, title, options, note) {
  const set = Object.assign(document.createElement('fieldset'), { className });
  set.append(Object.assign(document.createElement('legend'), { textContent: title }), ...options);
  if (note) {
    set.append(Object.assign(para(note), { id: 'why-locked' }));
    set.setAttribute('aria-describedby', 'why-locked');
  }
  return set;
}

// A card on the profile, with what can be done in it
function panel(title, inside, ...actions) {
  const box = Object.assign(document.createElement('section'), { className: 'panel' });
  box.append(Object.assign(document.createElement('h2'), { textContent: title }), ...inside.filter(Boolean));
  const todo = actions.filter(Boolean);
  if (todo.length) box.append(Object.assign(document.createElement('div'), { className: 'todo' }));
  if (todo.length) box.lastChild.append(...todo.map(button));
  return box;
}

// The main screen: what the coach knows about you, the answers you can tap, and the way to talk
function greeting(t) {
  const [first] = last.sore;
  if (first && last.when === 'today') return `${t.resting} ${last.sore.map(({ part }) => t.parts[part]).join(', ')}`;
  if (first) return say(`${last.when === 'yesterday' ? 'yesterday' : 'last'}_${first.part}`).match(/^[^.।]+[.।]/)[0]; // "Yesterday we rested your knee." without the question
  if (last.moved === 'today') return t.doneToday;
  return recentSessions(t).length ? t.welcomeBack : '';
}
function recentSessions(t) {
  const saved = parse(store.sessions);
  if (!Array.isArray(saved)) return [];
  return saved.filter((s) => Number.isFinite(s?.at) && Array.isArray(s?.moves) && s.at <= Date.now()).slice(-3).reverse().map((s) => `${new Date(s.at).toLocaleDateString(lang)}: ${s.moves.filter((id) => Object.hasOwn(MOVES, id)).map(heading).join(', ')}`).filter((s) => !s.endsWith(': '));
}

function lastTime(t) {
  const box = Object.assign(document.createElement('div'), { className: 'last' });
  box.append(Object.assign(document.createElement('h2'), { textContent: t.when[last.moved] }), items('ol', last.moves.slice(0, 4).map(card)));
  return box;
}

const EXAMPLES = ['minutes', 'clothes', 'soreLeg']; // what the three examples in t.says mean
// What was in the way last time, to have again with one tap. Never how they felt, only what was around them
const AGAIN = ['minutes', 'clothes', 'seated', 'quiet', 'noWall'];
const SAME_DAYS = 14;
function sameAgain() {
  const was = parse(store.way);
  const days = (Date.parse(dayOf(new Date())) - Date.parse(was?.day)) / 864e5;
  if (!(days >= 1 && days <= SAME_DAYS)) return null;
  const same = Object.fromEntries(AGAIN.filter((key) => (key === 'minutes' ? Number.isInteger(was[key]) && was[key] >= 1 && was[key] <= 10 : was[key] === true)).map((key) => [key, was[key]]));
  return Object.keys(same).length ? same : null;
}
const names = (t, keys) => keys.map((key) => t.limits[key]).join(', ');
function sameBubble(t) {
  const same = sameAgain();
  if (!same) return null;
  const item = document.createElement('li');
  item.append(button([`${t.same} ${names(t, Object.keys(same))}`, () => { picked = same; enter(); }]));
  return item;
}
function bubble(words, i) {
  const item = document.createElement('li');
  item.append(button([words, () => { picked = { [EXAMPLES[i]]: EXAMPLES[i] === 'minutes' ? 3 : true }; enter(); }]));
  return item;
}

const MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg>';
function talkLabel(t) {
  const label = document.createElement('span');
  label.innerHTML = MIC;
  label.append(para(health.status === 'ok' ? t.talkNote : t.talkFirst, t.talk));
  return label;
}

const choice = (key) => limits[key] || sore.some((place) => SORE_LIMIT[place] === key);

function chip(key) {
  const { limits: a, sore: b } = TEXT[lang];
  return option('checkbox', 'limit', key, a[key] ?? b[key]);
}

// A place that is resting today is only unticked by saying that it is better
function stillResting(place) {
  showChoices();
  if (whereAsked !== null || urgent()) return; // first they must say what hurts
  if (unread) return planOrThink(); // and nothing they just said may be lost
  questions = [last.sore.find((s) => s.place === place) ?? { place, part: place === 'leg' && knee ? 'knee' : place }];
  show('followup');
}

function showChoices() {
  for (const box of $('list').querySelectorAll('input')) box.checked = !!choice(box.value);
  if (main.dataset.screen !== 'ask') return;
  const buttons = askButtons(TEXT[lang]);
  if (buttons[0][0] !== $('actions').firstChild.textContent) setButtons(buttons);
}

const soreCount = () => Object.values(SORE_LIMIT).filter(choice).length;
const restNow = () => { if (session) return endSession('rest'); saveLast(); show('rest'); };
// Something hurts but they have not said what: no session until they do
const unplaced = () => whereAsked !== null && whereAsked < 4 && soreCount() <= whereAsked;
const askButtons = (t) => [
  ...(unplaced()
    ? [[t.elsewhere, () => cry() || restToday(), 'soft'], [t.noPain, () => { whereAsked = null; planOrThink(true); }, 'soft']]
    : [[Object.keys(NO_LIMITS).some(choice) ? t.find : t.nothing, () => planOrThink()]]),
  [t.back, () => cry() || show('home'), 'quiet'],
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
    moved.size && para('', `${moved.size === 1 ? t.didOne : t.did.replace('#', moved.size)}${time}`),
    moved.size && items('ol', [...moved].map(card)),
    moved.size && AGAIN.some((key) => limits[key]) && para('', `${t.evenWith} ${names(t, AGAIN.filter((key) => limits[key]))}`),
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
  item.innerHTML = PAINTED.includes(id) ? `<svg viewBox="0 0 542 724" aria-hidden="true"><defs><clipPath id="pose-${id}"><rect width="542" height="724"/></clipPath></defs><image href="${art(id)}" x="${-542 * poseAt(body)}" width="2168" height="724" clip-path="url(#pose-${id})"/></svg>`
    : `<svg viewBox="20 -16 220 246" data-coach="${coach}" aria-hidden="true">${draw(body, coach)}</svg>`;
  item.append(heading(id).replace(/-/g, '\u2011')); // no line break inside press-ups
  return item;
}

const player = new Audio();
let speech = 0;
let currentClip = null;
let speechOutput = null;
const playbackReferences = new WeakMap();
let spoken = [];
function referenceFor(ctx) {
  let destination = playbackReferences.get(ctx);
  if (!destination) { destination = ctx.createMediaStreamDestination(); playbackReferences.set(ctx, destination); }
  return destination.stream;
}
function speechContext() {
  if (!speechOutput) {
    speechOutput = newContext();
    const source = speechOutput.createMediaElementSource(player);
    source.connect(speechOutput.destination);
    // Connect the exact output to the detector, independently of the exercise clock.
    referenceFor(speechOutput);
    source.connect(playbackReferences.get(speechOutput));
  }
  speechOutput.resume().catch(() => {});
  return speechOutput;
}
const hush = () => {
  speech++;
  player.pause();
  currentClip?.finish(false);
};
function recentPrompts() {
  const now = performance.now();
  spoken = spoken.filter((record) => now - record.until < 1600 && ((record.screen === main.dataset.screen && record.shown === shown) || now - record.until < 500));
  return spoken;
}
async function waitToSpeak(mine, waitForCapture) {
  // No first-question blind spot: connect capture before speaking, then keep it.
  const until = performance.now() + 12000;
  while (waitForCapture && mine === speech && wantsMic && !userMuted && hearing === null && performance.now() < until) await new Promise((r) => setTimeout(r, 25));
  while (mine === speech && userSpeaking) await new Promise((r) => setTimeout(r, 25));
  return mine === speech;
}
async function speakLines(keys) {
  hush();
  const mine = speech;
  if (!keys.length || !(await waitToSpeak(mine, !keys.some((key) => ALWAYS_SPOKEN.includes(key))))) return mine === speech;
  setMicReference(referenceFor(speechContext()));
  for (const key of keys) {
    if (mine !== speech || userSpeaking) return false;
    const complete = await new Promise((resolve) => {
      humanUntil = 0;
      const record = { key, text: say(key), lang, screen: main.dataset.screen, shown, until: Infinity };
      spoken.push(record);
      let timer;
      const clip = { key, finish: (done) => {
        if (currentClip !== clip) return;
        clearTimeout(timer);
        record.until = performance.now();
        currentClip = null;
        player.onended = player.onerror = null;
        resolve(done);
      } };
      currentClip = clip;
      player.onended = player.onerror = () => clip.finish(true);
      timer = setTimeout(() => clip.finish(true), 10000);
      player.src = `voice/${coach}/${lang}/${key}.mp3?v=${VOICE_VERSION}`;
      player.play().catch(() => clip.finish(true));
    });
    if (!complete || mine !== speech) return false;
  }
  player.pause();
  if (session?.ctx.state === 'running') setMicReference(referenceFor(session.ctx));
  return true;
}

const goOn = () => {
  if (newDay()) return;
  const moves = availableMoves(left.moves);
  if (!moves.length) return show('plan');
  start(moves, { ...(left.unload ? { at: 'seat' } : { at: left.way(moves[0]), near: left.near }), opening: null });
};
const startPlan = () => {
  if (newDay()) return;
  store.way = JSON.stringify({ day: dayOf(new Date()), ...Object.fromEntries(AGAIN.filter((key) => limits[key]).map((key) => [key, limits[key]])) });
  pace = plan.pace;
  start(plan.moves, { at: plan.at });
};
const call112 = () => {
  location.href = 'tel:112';
  put($('step'), ''); // so that a second failed call is read out too
  const mine = shown;
  // Some devices do nothing at all. Behind the phone's own question this text does no harm
  setTimeout(() => {
    if (mine !== shown || document.hidden) return;
    const { noCall } = TEXT[lang];
    put($('note'), noCall); // instead of the longer note, so that the button stays in view on the smallest screens
    put($('step'), noCall);
  }, 1500);
};

const ticked = () => [...$('list').querySelectorAll(':checked')].map((box) => box.value);
$('list').onchange = ({ target: { name, value } }) => {
  clearTimeout(nudge);
  if (name === 'person') {
    if (session) endSession('profile');
    if (switchProfile(localStorage, value)) location.reload();
    return;
  }
  if (name === 'health') $('actions').firstChild.textContent = ticked().length ? TEXT[lang].next : TEXT[lang].none;
  if (name === 'pace') pace = store.pace = value;
  if (name === 'lang') setLang(value);
  const place = name === 'limit' && Object.keys(SORE_LIMIT).find((p) => SORE_LIMIT[p] === value);
  if (place && (sore.includes(place) || (limits[value] && !byHand.has(place)))) stillResting(place); // what they said aloud is not unticked by a slip of the finger
  else if (name === 'limit') {
    limits[value] = !choice(value) && (value === 'minutes' ? 3 : true);
    if (!limits[value]) { limits[value] = NO_LIMITS[value]; delete quotes[value]; }
    if (place) byHand[limits[value] ? 'add' : 'delete'](place);
    if (place && limits[value]) reported.add(place);
    if (place && !limits[value] && parse(store.last)) store.last = better(store.last, place); // or the next save would bring it back
    if (main.dataset.screen === 'plan') show('plan');
    else showChoices();
  }
  if (name === 'coach') {
    coach = store.coach = value;
    keepArt();
    $('figure').dataset.coach = coach; // on a laptop the coach stands beside this choice
    drawCoach(idleFigure());
    if (!limits.quiet) speakLines(['begin']); // hear the voice
  }
};
function healthDone() {
  const { blocked, doctor } = healthResult(ticked());
  saveHealth(blocked || doctor ? 'wait' : 'ok', ticked());
  show(health.status === 'ok' ? after : health.status);
}

// The coach's lines, a few at a time, so that slow internet does not lose them all. What every session needs comes first.
// clips fills up while they arrive, and a line that comes late still joins a running session. need(keys) waits for those
const FIRST = ['help', 'cant_hear', 'begin', 'other_side', 'n1', 'n2', 'n3', 'n4', 'n5', 'knee_unload', 'knee_sit', 'wall_unload', 'wall_sit', 'stand_up', 'to_wall', 'to_chair', 'stand_free', 'leave_chair', 'leave_wall', 'done'];
function loadVoice(ctx) {
  const clips = {};
  const arriving = {};
  const keys = Object.keys(lines).filter((key) => !/^(yesterday_|last_(knee|leg|arm|back|neck)|why_|safety_ok)/.test(key) && (!lines[key].micOff || ALWAYS_SPOKEN.includes(key))); // those play before the session. Help and "I can't hear you" must play without internet too
  const todo = [...new Set([...FIRST, ...keys])];
  const [who, words] = [coach, lang];
  const fetchOne = async (key) => {
    for (let tries = 0; tries < 3 && !clips[key] && ctx.state !== 'closed'; tries++) {
      try {
        const r = await fetch(`voice/${who}/${words}/${key}.mp3?v=${VOICE_VERSION}`, { signal: AbortSignal.timeout(20000) });
        if (!r.ok) return; // it does not exist, so asking again is no use
        clips[key] = await ctx.decodeAudioData(await r.arrayBuffer());
        joinLate(clips, key);
      } catch { await new Promise((r) => { setTimeout(r, 1000); }); }
    }
  };
  const work = async () => { while (todo.length) { const key = todo.shift(); await (arriving[key] = fetchOne(key)); } };
  for (let i = 0; i < 10; i++) work();
  const need = async (wanted) => {
    const rest = todo.filter((key) => !wanted.includes(key));
    todo.splice(0, todo.length, ...wanted.filter((key) => todo.includes(key)), ...rest);
    const done = () => wanted.every((key) => clips[key] || (arriving[key] && !todo.includes(key)));
    const until = performance.now() + 10000;
    while (performance.now() < until && ctx.state !== 'closed') {
      if (done()) { await Promise.race([Promise.all(wanted.map((key) => arriving[key])), new Promise((r) => { setTimeout(r, until - performance.now()); })]); return; }
      await new Promise((r) => { setTimeout(r, 100); });
    }
  };
  return { clips, need };
}

const keepAwake = () => navigator.wakeLock?.request('screen').then((w) => { if (session) wakeLock = w; else w.release(); }).catch(() => {});

let wantsMic = false;
let userMuted = false;
let micOpen = false; // this screen may listen now
let micStarting = null; // promise while the phone asks for permission
let micStale = false; // closed while it was still starting
let hearing = null; // null until we know
let acted = null; // what we already did in this sentence, so growing text does not act twice
let status = ''; // 'thinking', 'retry', 'failed' or 'whereSore' on the ask screen, 'loading' while the voice loads after Start
let refused = false; // they said no to the mic, so we do not ask again and again
let deafTimer = null; // runs while we cannot hear them during a session
let soFar = 0; // words in the sentence they are saying
let oldWords = 0; // how many of those came before Resume
let heardNow = ''; // their words while heard() works on them
let half = ''; // a sentence about pain that is not finished: kept if they tap Finish now
let hurting = new Set(); // what they said hurts since the last start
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

// The same for where it hurts, but only whole pieces of the coach's lines: a single "neck" can be theirs
function withoutLines(text) {
  const { t } = now();
  return session.timeline.events.filter((e) => e.t <= t && e.t > t - 14).reduce((left, e) => withoutLine(left, e.key, say(e.key)), text);
}

// The words of an answer count only while it is said and just after. They have a "no" in them, and "no wall here" must get through
function ownWords(text, short = 3) {
  const { t } = session ? now() : {};
  const answered = session?.timeline.events.some((e) => e.t <= t && e.t > t - 14 && /^(for_|check_yourself$|after_this$)/.test(e.key)); // with the instruction after it, up to 10 seconds
  return answered && plain(text).split(' ').length > short ? new Set([...echo[lang], ...echo[`${lang}_answers`]]) : echo[lang];
}

function showEar() {
  const t = TEXT[lang];
  const screen = main.dataset.screen;
  const hint = screen === 'plan' && !plan.moves.length ? limits.noChair ? 'chair' : 'rest' : screen !== 'eased' ? screen : !left.moves.length ? 'where' : left.unload ? 'sit' : 'eased';
  const news = screen === 'moving' && session?.news;
  main.dataset.status = status;
  if (screen === 'ask' && $('actions').firstElementChild) $('actions').firstElementChild.disabled = status === 'thinking';
  $('ear').className = status || (micOpen && hearing ? 'on' : '');
  $('mic-toggle').hidden = !wantsMic;
  $('mic-toggle').setAttribute('aria-label', t[userMuted ? 'unmuteMic' : 'muteMic']);
  $('mic-toggle').title = t[userMuted ? 'unmuteMic' : 'muteMic'];
  $('mic-toggle').setAttribute('aria-pressed', String(userMuted));
  $('ear').classList.toggle('answer', !status && !!news);
  put($('ear'), userMuted ? t.micMuted : status ? t[status] : news ? news.text : !micOpen ? '' : hearing === null ? t.micWait : hearing ? replyMessage || t.hears[hint] || t.listening : t.micOff);
  put($('heard'), news ? news.words : quoted);
  // Kept while the coach asks, so that the buttons do not jump when the mic opens
  $('voice').hidden = !$('ear').textContent && !$('heard').textContent && !(wantsMic && (screen === 'check' || ASKS.includes(screen)));
}

let pulse = null;
function showSound() {
  $('voice').classList.add('live');
  clearTimeout(pulse);
  pulse = setTimeout(() => $('voice').classList.remove('live'), 1000);
}

// They count on "stop" being heard. If it is not, we stop for them, once, until we hear them again
function setHearing(on) {
  if (on !== hearing) acted = null;
  hearing = on;
  if (on) {
    stopWatch();
    deafTold = false;
    steady ??= setTimeout(() => { steady = null; deafFor = 0; }, 10000);
  } else {
    clearTimeout(steady);
    steady = null;
    watchDeaf();
  }
  showEar();
}
// Hearing that comes and goes adds up: each short return must not start the 4 seconds again
let deafFor = 0;
let deafSince = 0;
let steady = null;
const stopWatch = () => {
  if (deafTimer) deafFor += performance.now() - deafSince;
  clearTimeout(deafTimer);
  deafTimer = null;
};
function watchDeaf() {
  if (hearing || deafTimer || deafTold || refused) return; // a failed reconnect must not start the wait again
  deafSince = performance.now();
  deafTimer = setTimeout(() => {
    deafTimer = null;
    deafFor = 0;
    if (!wantsMic || !session || main.dataset.screen !== 'moving') return;
    deafTold = true;
    navigator.vibrate?.(400);
    pause();
    put($('note'), TEXT[lang].deaf);
    if (!limits.quiet) speakLines(['cant_hear']); // they may not be looking
    if (document.hidden) hideMic();
  }, Math.max(0, 4000 - deafFor));
}
let deafTold = false;

function openMic() {
  if (micOpen && hearing === false && !micStarting && !refused && !hasMicCapture()) micOpen = false;
  if (!wantsMic || userMuted || micOpen) return;
  micOpen = true;
  if (refused) return setHearing(false);
  hearing = null;
  acted = null;
  showEar();
  micStarting ??= startMic(lang, heard, setHearing, speechActivity)
    .catch((e) => { refused = e.name === 'NotAllowedError'; setHearing(false); }) // refused or missing: the buttons still work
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
  userSpeaking = false; humanUntil = echoUntil = 0;
  cancelReply();
  stopMic();
  micStale = !!micStarting;
  micOpen = false;
  hearing = null;
  soFar = oldWords = 0;
  stopWatch();
  showEar();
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
  last.moves = last.moves.filter((id) => Object.hasOwn(MOVES, id));
  if (last.when === 'today') remind();
}
function returnPattern(t) {
  const days = visitPattern(store.visits);
  if (days === null) return t.returnLearning;
  if (days <= 1.5) return t.returnDaily;
  if (days <= 3.5) return t.returnFewDays;
  return t.returnWeekly;
}
function remind() {
  addSore(last.sore.map(({ place }) => place));
  knee ||= last.sore.some(({ part }) => part === 'knee');
}

// A sore place is only cleared by an answer to "How is it today?", after the safety question
function askAgain() {
  reask = true;
  enter();
}

// Rest stays until it is over
function forgetAll() {
  const places = [...new Set([...sore, ...last.sore.map(({ place }) => place)])];
  const kept = places.length && record(new Date(), { moves: [], places, knee: knee || last.sore.some(({ part }) => part === 'knee'), once: places });
  for (const key of ['last', 'way', 'health', 'coach', 'pace', 'lang', 'eased', 'visits', 'sessions']) delete store[key];
  if (!resting()) delete store.rest;
  if (kept) store.last = kept;
  forgetName(localStorage);
  health = healthNow(null, new Date());
  coach = 'aparna';
  pace = 'regular';
  show('home');
}

function addPerson() {
  const name = prompt(TEXT[lang].profileName);
  if (name && createProfile(localStorage, name)) location.reload();
}
let noName = false; // storage is blocked, so a name cannot be kept: never ask twice
let nameFor = null; // how they were about to start when we asked
function renamePerson() {
  const name = prompt(TEXT[lang].profileName, userName(localStorage));
  if (renameProfile(localStorage, activeProfile(localStorage).id, name)) show('profile');
}
function removePerson() {
  if (!confirm(TEXT[lang].removeProfileConfirm)) return;
  if (removeProfile(localStorage, activeProfile(localStorage).id)) location.reload();
}

// Count one visit when this page is opened, not every navigation back home.
store.visits = noteVisit(store.visits, new Date());

// The safety question is good for two hours (ours), also past midnight. After that, or on a new day, it is asked again
const GOOD_FOR = 2 * 36e5;
function newDay() {
  const now = new Date();
  health = healthNow(store.health, now); // another tab may have opened Help
  const asked = HEARS.includes(main.dataset.screen);
  if (asked ? health.status === 'ok' && !resting()?.serious && now - begunAt < GOOD_FOR && now >= begunAt : soreDay === dayOf(now)) return false;
  if (session) endSession('home');
  else show('home');
  return true;
}

function enter(how = null) {
  if (!noName && !userName(localStorage)) return void (nameFor = how, show('name')); // who this is, once, before the first session
  speechContext();
  if (!limits.quiet) {
    player.src = `voice/${coach}/${lang}/safety_check.mp3?v=${VOICE_VERSION}`;
    player.load();
  }
  way = how;
  wantsMic = how === true;
  userMuted = false;
  refused = false;
  after = 'check';
  fetch(`voice/${coach}/${lang}/help.mp3?v=${VOICE_VERSION}`).catch(() => {}); // kept by the browser, in case the internet goes
  show('check');
}

function begin(withMic) {
  speechContext();
  begunAt = new Date();
  deafTold = false;
  deafFor = 0;
  reported = new Set();
  byHand = new Set();
  wantsMic = withMic;
  userMuted = false;
  limits = { ...NO_LIMITS, quiet: limits.quiet, ...picked }; // they may have started without sound
  // iPhones only play a line later if a tap once loaded the player. Without sound no tap has done that yet, and Help must be heard
  if (limits.quiet) { player.src = `voice/${coach}/${lang}/help.mp3?v=${VOICE_VERSION}`; player.load(); }
  quotes = {};
  moved = new Set();
  spent = 0;
  audio ??= newContext(); // made during a tap, because iPhones block sound that starts later
  audio.resume();
  voice = loadVoice(audio);
  remember();
  questions = last.when === 'today' && !reask ? [] : [...last.sore];
  reask = false;
  remind(); // sore until they say it is better
  if (picked) {
    if (picked.soreLeg) {
      knee = true;
      questions = questions.filter(({ place }) => place !== 'leg'); // they have just told us
    }
  }
  askNext();
}

const askNext = () => show(questions.length ? 'followup' : picked ? 'plan' : 'ask');

function answer(isBetter) {
  const { place } = questions.shift();
  if (isBetter) {
    sore = sore.filter((s) => s !== place);
    limits[SORE_LIMIT[place]] = false;
    if (place === 'leg') knee = false;
    store.eased = dayOf(new Date());
    if (parse(store.last)) store.last = better(store.last, place);
  }
  askNext();
}

// People pause in the middle of an answer, so we wait until no new words come
const PAUSE = 1200;
const SILENCE = 15000; // then we give an example, once
let nudge = null;
let said = []; // finished sentences
let unread = ''; // what they said and we have not worked out yet
let answerTimer = null;
let request = null;

function forgetAnswer() {
  clearTimeout(answerTimer);
  clearTimeout(nudge);
  request?.abort();
  request = null;
  said = [];
  unread = unheard = '';
  status = '';
}

function collect(text, final) {
  if (!plain(text)) return;
  clearTimeout(answerTimer);
  clearTimeout(nudge);
  const waiting = request?.tapped; // after a tap, talk in the room must not hold them here
  if (!waiting) {
    request?.abort(); // more words: ask again with all of them
    request = null;
    status = '';
  }
  const all = unread = [...said, text].join(' ');
  quoted = quotable(all);
  showEar();
  if (final) {
    said.push(text);
    if (noteSore(all).length) saveLast(); // now, because they may tap a button or leave before the pause is over
    if (main.dataset.screen === 'ask') showChoices();
  }
  if (waiting) return;
  answerTimer = setTimeout(() => (main.dataset.screen === 'ask' ? think(all) : interpretReply(all)), PAUSE);
}

// The safety question, answered aloud. Plain code only, and only a clear no goes on
let askedTwice = false;
let saidNo = false;
let unheard = ''; // what they have said so far
function hearSafety(text, final) {
  const { kind } = safetyMeaning(text, final);
  if (kind === 'danger' || kind === 'dizzy') return show('help');
  if (kind === 'sick') return show('dizzy');
  if (final && wants(text) === 'again') return tell('safety_check');
  if (!plain(text)) return;
  clearTimeout(answerTimer);
  clearTimeout(nudge);
  unheard = [...said, text].join(' ');
  quoted = quotable(unheard);
  showEar();
  if (!final) { nudge = setTimeout(askOnceMore, SILENCE); return; }
  said.push(text);
  answerTimer = setTimeout(() => { // "No... wait, yes" must not go on
    interpretReply(said.join(' '));
  }, PAUSE);
}
function notWell(answered) {
  if (answered === 'help') show('help');
  else if (answered === 'ill') { rest(false); show('home'); }
  else return false;
  return true;
}
// "Yes", and then a tap on No before we worked it out: the careful one counts
const tappedNo = (withMic) => notWell(unheard && safetyAnswer(unheard)) || begin(withMic);
function askOnceMore() {
  // Keep listening after an unclear reply; never strand a voice-only user.
  said = [];
  unheard = quoted = '';
  replyMessage = TEXT[lang].safetyClarify;
  showEar();
  clearTimeout(nudge);
  if (!askedTwice) {
    askedTwice = true;
    afterSpeaking('check', speakLines(limits.quiet ? [] : ['safety_check']));
  }
}

// Sore places are found by plain code, so they count even when the server does not answer
function noteSore(text) {
  if (!hasPain(text) && whereAsked === null) return [];
  const found = places(text);
  for (const place of found) { limits[SORE_LIMIT[place]] = true; reported.add(place); byHand.delete(place); }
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

// A tap before the pause is over, or while the server thinks, must not lose what they said, such as a fever
function planOrThink(noPain = false) {
  if (status === 'thinking' || performance.now() - shownAt < 500) return; // the second tap of two must not skip the message below
  clearTimeout(answerTimer);
  if (unread) think(unread, 1, noPain);
  else show('plan');
}

// Half a call for help, such as "help me", before a tap closes the mic.
// Finished sentences were checked one by one: together, "no help at home" and "no time" would alarm
function cry() {
  const { kind } = inTheWay(unread.slice(said.join(' ').length));
  if (kind === 'danger') show('help');
  else if (kind === 'dizzy') show('dizzy');
  else return false;
  return true;
}

// Heard so far and more serious than any plan. unread can have grown since the server was asked
function urgent() {
  if (cry()) return true;
  if (hasFever(unread) || (isElsewhere(unread) && (hasPain(unread) || whereAsked !== null))) {
    noteSore(unread);
    restToday();
  } else return false;
  return true;
}

// tapped: 1 after a tap, 2 when more was said meanwhile, so we ask once more and no longer wait. noPain: they tapped "Nothing hurts"
async function think(text, tapped = 0, noPain = false) {
  if (urgent()) return;
  const starts = understand(text).kind === 'resume';
  if (!unplaced() && localReply(text, replyContext()) === 'no_limits') return show('plan');
  if (isNothing(text) && !(starts && unplaced())) return show('plan'); // "start" does not say what hurts
  noteSore(text);
  status = 'thinking';
  showEar();
  request?.abort();
  const mine = request = new AbortController();
  mine.tapped = tapped;
  const answer = await askServer(text, mine);
  if (mine !== request) return; // another screen, or more words
  const found = Object.keys(NO_LIMITS).filter((key) => answer?.limits?.[key]);
  for (const key of found) {
    limits[key] = answer.limits[key];
    byHand.delete(Object.keys(SORE_LIMIT).find((p) => SORE_LIMIT[p] === key));
    quotes[key] = answer.quotes?.[key];
  }
  if (found.includes('soreLeg') && isKnee(text)) knee = true;
  if (urgent()) return;
  if (hasPain(unread.startsWith(text) ? unread.slice(text.length) : unread)) noPain = false; // said after the tap
  if (tapped === 1 && plain(unread) !== plain(text)) return think(unread, 2, noPain);
  const pains = noteSore(unread);
  if (!pains.length && !noPain && (hasPain(unread) || unplaced())) return askWhere();
  if (found.length || ((answer || whereAsked !== null) && pains.length) || (answer && (starts || noPain))) return show('plan');
  if (answer && !found.length && !pains.length && whereAsked === null) return interpretReply(text);
  forgetAnswer();
  status = answer ? 'retry' : 'failed'; // our side failed, so saying it again would not help
  shownAt = performance.now();
  showEar();
  showChoices();
  if (answer) tell('retry');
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

// Capture and output have independent lifetimes. A user turn stops narration and
// holds the exercise clock; only a handled ordinary request may release that hold.
let userSpeaking = false;
let humanUntil = 0;
let echoUntil = 0;
let speechTurn = null;
let audioResumeEpoch = 0;
const heldContexts = new WeakMap();
let speechTurnTimer = null;
function clearSpeechTurn(releasing = false) {
  clearTimeout(speechTurnTimer); speechTurnTimer = null;
  if (!releasing && speechTurn?.ctx && heldContexts.get(speechTurn.ctx) === speechTurn) heldContexts.delete(speechTurn.ctx);
  speechTurn = null;
}
function beginSpeechTurn(verified = false) {
  if (!wantsMic || userMuted || !micOpen) return null;
  if (!speechTurn) {
    const ctx = session && main.dataset.screen === 'moving' ? session.ctx : null;
    speechTurn = { ctx, run, serial: 0, confirmed: false, final: false, verified, processed: false, canResume: false };
    if (ctx) heldContexts.set(ctx, speechTurn);
    if (ctx?.state === 'running') ctx.suspend().catch(() => {});
  }
  if (verified) speechTurn.verified = true;
  hush();
  clearTimeout(nudge);
  if (loading) cancelStart();
  replyMessage = TEXT[lang].yourTurn;
  showEar();
  return speechTurn;
}
function speechActivity(event) {
  if (event.residual) echoUntil = 0;
  if (event.echo) echoUntil = performance.now() + 400;
  const changed = userSpeaking !== event.speaking;
  userSpeaking = event.speaking;
  if (userSpeaking) {
    humanUntil = Infinity;
    if (changed) {
      cancelReply();
      showSound();
      const turn = beginSpeechTurn(true);
      if (turn) { turn.serial++; turn.final = false; turn.processed = false; turn.canResume = false; }
    }
  } else if (changed) {
    humanUntil = performance.now() + 900;
    const turn = speechTurn;
    if (turn?.processed) finishSpeechTurn(turn, turn.serial);
    clearTimeout(speechTurnTimer);
    speechTurnTimer = setTimeout(() => {
      if (speechTurn !== turn || !turn || userSpeaking || turn.final || turn.processed) return;
      // Detected speech without an intelligible final answer never restarts motion.
      if (turn.ctx && session?.ctx === turn.ctx && main.dataset.screen === 'moving') {
        clearSpeechTurn(); pause(); put($('note'), TEXT[lang].speechRetry);
      }
    }, 2200);
  }
}
async function finishSpeechTurn(turn, serial) {
  if (!turn || speechTurn !== turn || turn.serial !== serial) return;
  turn.processed = true;
  if (userSpeaking) return;
  if (!turn.ctx) { clearSpeechTurn(); return; }
  if (session?.ctx !== turn.ctx || turn.run !== run || main.dataset.screen !== 'moving') return clearSpeechTurn();
  if ((!turn.canResume && turn.verified) || hearing === false || document.hidden) {
    const message = replyMessage || TEXT[lang].speechRetry;
    clearSpeechTurn(); pause(); put($('note'), message); return;
  }
  const mine = shown;
  turn.releasing = true;
  humanUntil = 0;
  clearSpeechTurn(true);
  setMicReference(referenceFor(turn.ctx));
  const epoch = ++audioResumeEpoch;
  await turn.ctx.resume().catch(() => {});
  const stillHeld = heldContexts.get(turn.ctx);
  if (stillHeld === turn) heldContexts.delete(turn.ctx);
  if (epoch !== audioResumeEpoch) return;
  if ((stillHeld && stillHeld !== turn && !stillHeld.releasing) || mine !== shown || session?.ctx !== turn.ctx || main.dataset.screen !== 'moving') return turn.ctx.suspend().catch(() => {});
  if (turn.ctx.state !== 'running') pause();
}
function coachRecords() {
  const records = recentPrompts();
  if (!session) return records;
  const { t } = now();
  return [...records, ...session.timeline.events.filter((e) => e.t <= t && t - e.t <= voiceLength(e.key) + 2).map((e) => ({ key: e.key, text: say(e.key), lang }))];
}
function toggleMic() {
  cancelReply();
  userMuted = !userMuted;
  if (userMuted) {
    hush();
    if (session && main.dataset.screen === 'moving') pause();
    clearSpeechTurn(); closeMic();
  } else { refused = false; openMic(); }
  showEar();
}

// A pending interpretation belongs to this exact utterance, screen and session.
// New speech (including partial stop/pain), navigation, or a button cancels it.
let replyRequest = null;
let replyVersion = 0;
let replyMessage = '';
function cancelReply() {
  replyVersion++;
  replyRequest?.abort();
  replyRequest = null;
  if (status === 'replyWait') status = '';
}
function replyContext() {
  const screen = main.dataset.screen;
  const segment = session ? now().segment : null;
  return {
    screen, prompt: [$('title').textContent, $('note').textContent].join(' ').slice(0, 300),
    place: screen === 'followup' ? questions[0]?.place : null,
    hasMoves: screen === 'plan' ? !!plan?.moves.length : !!left?.moves.length,
    needsSeat: screen === 'eased' && !!left?.unload,
    target: segment?.to ?? null,
  };
}
function clarifyReply(failed = false) {
  status = '';
  const c = replyContext();
  if (c.screen === 'followup') { said = []; unread = ''; }
  if (c.screen === 'ask') { forgetAnswer(); status = failed ? 'failed' : 'retry'; showChoices(); }
  replyMessage = TEXT[lang][failed ? 'replyFailed' : c.screen === 'check' ? 'safetyClarify' : c.needsSeat ? 'seatClarify' : c.screen === 'followup' ? 'followupClarify' : 'replyClarify'];
  showEar();
  if (['ask', 'followup'].includes(c.screen)) tell('retry');
}
async function interpretReply(text, constraints = null) {
  cancelReply();
  const c = replyContext();
  if (text.length > 300) return c.screen === 'check' ? askOnceMore() : clarifyReply();
  const version = replyVersion;
  const mine = shown;
  const currentRun = run;
  const initialNews = session?.news;
  const local = localReply(text, c);
  let result;
  let failed = false;
  if (local && local !== 'clarify' && actionsFor(c).includes(local)) {
    result = checkedReply(text, c, { action: local, evidence: text });
  } else if (c.screen === 'check' && (isGo(text) || /^(?:okay|ok|i m fine|i am fine)$/.test(plain(text)))) {
    // Readiness alone never grants health clearance.
    result = { action: 'clarify' };
  } else {
    const controller = replyRequest = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    if (c.screen !== 'moving') { status = 'replyWait'; showEar(); }
    try {
      const response = await fetch('interpret', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text.slice(0, 300), context: c }), signal: controller.signal });
      if (!response.ok) throw new Error('interpretation unavailable');
      result = checkedReply(text, c, await response.json());
    } catch { failed = true; result = { action: 'clarify' }; }
    finally { clearTimeout(timer); }
  }
  if (version !== replyVersion || mine !== shown || currentRun !== run) return;
  if (!micOpen && !(c.screen === 'check' && result.action === 'clarify')) return;
  replyRequest = null;
  if (status === 'replyWait') status = '';
  const action = result.action;
  if (action === 'safety_clear') { saidNo = true; return begin(true); }
  if (action === 'danger') return session ? hurts('chest') : show('help');
  if (action === 'dizzy') return session ? hurts('dizzy') : show('dizzy');
  if (action === 'ill') return c.screen === 'check' ? notWell('ill') : session ? restNow() : restToday();
  if (action.startsWith('pain_')) {
    const place = action.slice(5);
    if (place === 'elsewhere') return restNow();
    if (place === 'unknown') {
      if (!session && ['plan', 'ask', 'followup'].includes(c.screen)) { show('ask'); return askWhere(); }
      if (session) session.ctx.suspend().catch(() => {});
      return show('where');
    }
    // Semantic pain reports follow the same planner and recovery rules as literal ones.
    if (isKnee(text)) knee = true;
    if (session) return hurts(place);
    if (c.screen === 'check') return clarifyReply();
    if (c.screen === 'ask' || c.screen === 'followup' || c.screen === 'plan') {
      if (c.screen === 'followup' && place === c.place) return answer(false);
      limits[SORE_LIMIT[place]] = true;
      nowSore([place]);
      return c.screen === 'followup' ? restToday() : show('plan');
    }
    return alsoHurts([place]);
  }
  if (action === 'better' || action === 'sore') return answer(action === 'better');
  if (action === 'no_limits') return unplaced() ? askWhere() : show('plan');
  if (action === 'seat_confirmed') return left?.unload && left.moves.length && !loading && goOn();
  if (action === 'chair_available') {
    if (limits.noChair && !plan.moves.length) { limits.noChair = false; return show('plan'); }
    return clarifyReply();
  }
  if (action === 'start') {
    if (c.screen === 'plan' && !ready) return;
    if (c.screen === 'plan' && ready && plan.moves.length) return startPlan();
    if (c.screen === 'paused') return resume();
    if (c.screen === 'eased' && !left.unload && left.moves.length && !loading) return goOn();
    return clarifyReply();
  }
  if (action === 'repeat' && (!session || c.screen === 'where')) {
    const key = c.screen === 'followup' ? `${last.when === 'yesterday' ? 'yesterday' : 'last'}_${questions[0].part}` : c.screen === 'where' ? 'which_part' : c.screen === 'ask' ? 'ask' : c.screen === 'eased' ? left.unload ? (left.at === 'wall' ? 'wall_sit' : 'knee_sit') : 'skip_move' : 'plan';
    return tell(key);
  }
  if (action === 'finish') return session ? endSession('done') : show('done');
  if (action === 'stop') return c.screen === 'moving' ? pause() : clarifyReply();
  if (action === 'slower') { slowDown(); return; }
  if (action === 'undo') return session ? goBack(text) : show('eased');
  if (session && ['repeat', 'how', 'why', 'right', 'next', 'count', 'skip'].includes(action)) {
    const { rest } = now();
    if (action === 'count') return alter({ moves: rest, opening: countLine(rest.length - 1) }, text);
    if (action === 'skip') return alter({ moves: rest.slice(1), opening: 'skip_move' }, text, true);
    return answerDuringSession(answerTo(action === 'repeat' ? 'again' : action), text);
  }
  if (action === 'arrived') { replyMessage = TEXT[lang].arrival; showEar(); return; }
  if (action === 'change') {
    if (session && !constraints) return midway(text, true);
    if (c.screen === 'plan') { show('ask'); return collect(text, true); }
  }
  if (c.screen === 'check') return askOnceMore();
  if (constraints) {
    await constraints;
    if (version !== replyVersion || mine !== shown || currentRun !== run || session?.news !== initialNews) return;
  }
  clarifyReply(failed);
}

const RANK = { danger: 5, dizzy: 4, sick: 3, pain: 2, stop: 1 };

// Called again and again while the person is still speaking, then once with final set
function heard(text, final) {
  if (!micOpen || userMuted || !plain(text) || (session && countingEcho(text))) return;
  const human = userSpeaking || performance.now() < humanUntil;
  const records = coachRecords();
  if (playbackEcho(text, records, { human, echo: performance.now() < echoUntil && !userSpeaking })) return;
  text = withoutPlayback(text, records);
  if (!plain(text)) return;
  const own = !human && !!session && !currentClip && !!echo && isEcho(text, ownWords(text));
  const urgent = ['danger', 'dizzy', 'sick', 'pain', 'stop'].includes(understand(text, final).kind);
  if (!own || urgent) {
    cancelReply();
    beginSpeechTurn();
    humanUntil = performance.now() + 1200;
    replyMessage = '';
    showEar();
  }
  if (!own) showSound();
  const turn = speechTurn;
  if (turn) { turn.confirmed = !own || urgent; turn.serial++; if (final && turn.confirmed) turn.final = true; }
  const serial = turn?.serial;
  heardNow = final ? quotable(withoutCoach(text)) : '';
  soFar = final ? 0 : text.trim().split(/\s+/).length;
  let result;
  voiceAction = true;
  try {
    if (/^(?:mute (?:the )?(?:mic|microphone)|stop listening|turn off (?:the )?(?:mic|microphone))$/.test(plain(text))) result = toggleMic();
    else if (!session && /^(?:stop|pause|wait|स्टॉप|रुको|रुकिए|थांब|थांबा)$/.test(plain(text))) {
      forgetAnswer(); replyMessage = TEXT[lang].yourTurn; showEar();
    } else result = act(text, final);
  } finally { voiceAction = false; }
  if (final) {
    oldWords = 0;
    Promise.resolve(result).then(() => finishSpeechTurn(turn, serial)).catch(() => {
      if (speechTurn === turn && turn?.ctx && main.dataset.screen === 'moving') pause();
    });
  }
  heardNow = '';
}

// "Three four enough". English arrives as थ्री फोर इनफ, which only echo.json knows
function enoughAfterCoach(text) {
  if (isEnough(withoutCoach(text))) return true;
  if (!echo) return false;
  const words = plain(text).split(' ');
  const own = ownWords(text, 0);
  const from = words.findIndex((word) => !own.has(word));
  // Not only from the first word that is new: an answer has a "no" too, so "no more" can begin earlier
  // The next count can follow in the same sentence
  let end = words.length;
  while (end > 1 && own.has(words[end - 1])) end--;
  return words.slice(0, from < 0 ? undefined : from + 1).some((word, i) => i > 0 && !echo[lang].has(word) && [words.length, end].some((to) => to > i && isEnough(words.slice(i, to).join(' '))));
}

function act(text, final) {
  const screen = main.dataset.screen;
  if (final && !session && /^(?:finish here|i m done|i am done|go home|end session)$/.test(plain(text))) return show('home');
  if (screen === 'check') return micOpen && hearSafety(text, final);
  let { kind, place } = screen === 'ask' ? inTheWay(text, final) : understand(text, final);
  if ((!kind || kind === 'slower') && final && session && enoughAfterCoach(text)) kind = 'stop'; // "Okay, slower" is the coach
  if (!micOpen) return;
  if (!HEARS.includes(screen)) {
    if (kind === 'danger' && screen !== 'help') return session ? hurts('chest') : show('help');
    if (kind === 'dizzy' && !['help', 'dizzy'].includes(screen)) return session ? hurts('dizzy') : show('dizzy');
    if (kind === 'sick' && !['help', 'dizzy', 'rest'].includes(screen)) { rest(false); return show('home'); }
    return final && navigateByVoice(text);
  }
  // After Resume in the middle of a sentence, a second "stop" in it counts, the first one no longer does
  const later = oldWords && RANK[understand(text.trim().split(/\s+/).slice(oldWords).join(' '), final).kind];
  const fresh = !!later || (RANK[kind] ?? 0) > (RANK[acted] ?? 0);

  if (kind === 'danger' && fresh) return session ? hurts('chest') : show('help');
  if (kind === 'dizzy' && fresh) return session ? hurts('dizzy') : show('dizzy');
  if (kind === 'sick' && fresh && !ASKS.includes(screen)) return session ? hurts('dizzy') : show('dizzy');
  if ((kind === 'pain' || kind === 'stop') && fresh && screen === 'moving') pause(); // stop first, work out the rest after
  if ((kind === 'pain' || kind === 'stop') && loading) cancelStart();
  if (kind === 'stop' && screen === 'paused') shown++; // a resume still under way gives up
  if (RANK[kind]) acted = kind;
  if (session) half = !final && kind === 'pain' ? withoutLines(text) : '';
  if (final) acted = null;
  // New illness or pain elsewhere must not be interpreted as improvement.
  if (screen === 'followup' && final && (kind === 'sick' || hasFever(text) || (kind === 'pain' && isElsewhere(text)))) {
    noteSore(text);
    return restToday();
  }
  if (final && !kind && !session && /^(?:go back|back|वापस|मागे)$/.test(plain(text)) && ['ask', 'plan', 'followup'].includes(screen)) {
    if (screen === 'ask') return cry() || show('home');
    return show(screen === 'plan' && (plan.moves.length || limits.noChair) ? 'ask' : 'home');
  }
  if (ASKS.includes(screen)) return collect(text, final);
  if (screen === 'moving' && speechTurn && isGo(text)) { speechTurn.canResume = true; return; }
  if (!final || (!kind && isOwnVoice(text, screen))) return;
  const theirs = session && kind === 'pain' ? withoutLines(text) : text; // "Turn your head" must not make the head sore
  if (theirs !== text) place = understand(theirs).place;
  if (screen === 'plan') {
    if (hasFever(text)) {
      noteSore(text);
      restToday();
    } else if (kind !== 'pain') {
      if (isGo(text)) { if (ready && plan.moves.length) startPlan(); }
      else return interpretReply(text);
    }
    else if (noteSore(text).length && !isElsewhere(text)) show('plan');
    else if (isElsewhere(text)) restToday();
    else { show('ask'); askWhere(); }
  } else if (session ? ownFever(theirs) : hasFever(theirs)) { // plain code, so also when the server is down. About someone else, the model decides
    nowSore(places(theirs));
    restNow();
  } else if (screen === 'where' && wants(text) === 'undo') show(session ? 'paused' : 'eased');
  else if (!session) {
    if ((kind === 'pain' || screen === 'where') && isElsewhere(text)) {
      nowSore(places(text));
      restNow();
    } else if (screen === 'where') { if (place) alsoHurts(places(text), isKnee(text)); else return interpretReply(text); }
    else if (!RANK[kind] && (left?.unload ? localReply(text, replyContext()) === 'seat_confirmed' : isGo(text)) && left?.moves.length && !loading) goOn();
    else if (kind === 'pain' && places(text).some((p) => !hurting.has(p))) alsoHurts(places(text), isKnee(text));
    else if (kind === 'pain' && !place && !left?.unload) show('where'); // while they stand on one leg, sitting down comes first
    else return interpretReply(text);
  } else if ((kind === 'pain' || screen === 'where') && isElsewhere(theirs)) {
    nowSore(places(theirs));
    if (isKnee(theirs)) knee = true;
    endSession('rest');
  } else if (place && (kind === 'pain' || screen === 'where')) {
    nowSore(places(theirs));
    for (const p of places(theirs)) hurting.add(p);
    if (isKnee(theirs)) knee = true;
    hurts(place);
  } else if (kind === 'pain') { session.ctx.suspend().catch(() => {}); show('where'); }
  else if (kind === 'slower' && ['moving', 'paused'].includes(screen)) slowDown(); // paused stays paused: it may be about the TV
  else if (isGo(text) && screen === 'paused') return resume();
  else if (['moving', 'paused'].includes(screen) && [null, 'resume', 'seated'].includes(kind)) return midway(text); // "the meeting is starting"
  else if (screen === 'where') return interpretReply(text);
}

// "Turn your head slowly" can arrive just after we ask where it hurts. Only then, because "in my neck" is an answer
const isOwnVoice = (text, screen) => !speechTurn?.confirmed && screen === 'where' && performance.now() - shownAt < 2500 && !!echo && plain(text).split(' ').length > 2 && isEcho(text, ownWords(text));

// Life gets in the way in the middle of a session too. Pain, danger and stop never come here
async function midway(text, interpreted = false) {
  const { rest, segment } = now();
  // The coach says "sit down" too, but only on the way to the chair
  const want = wants(text) ?? (segment.type === 'move' && /^(?:sit|sit down|सिट|सिट डाउन|बैठना|बैठ जाऊं|बसू|बसू का)$/.test(plain(text)) ? 'seated' : null);
  if (want) cancelReply();
  if (want === 'undo') return goBack(text);
  if (want === 'count') return alter({ moves: rest, opening: countLine(rest.length - 1) }, text);
  if (QUESTIONS.includes(want)) return answerDuringSession(answerTo(want), text);
  if (want === 'skip') return alter({ moves: rest.slice(1), opening: 'skip_move' }, text, true);
  if (want === 'finish' && main.dataset.screen === 'paused') return endSession('done');
  if (want === 'finish' || want === 'rest') return main.dataset.screen === 'moving' && pause(); // "Finish here" is on that screen, so a wrong hearing costs one tap
  if (want) return ease({ [want]: true }, text);
  if (!echo || (!speechTurn?.confirmed && isEcho(text, ownWords(text)))) return;
  if (!interpreted) {
    // Constraint extraction is monotonic: a later unrelated remark must not erase
    // a request to sit. It may adapt a paused session, but never resume it.
    const constraints = midway(text, true);
    return Promise.all([constraints, interpretReply(text, constraints)]);
  }
  const mine = run;
  const answer = await askServer(text, new AbortController()); // more words must not cancel it: "I need to sit" still counts
  const screen = main.dataset.screen;
  if (mine !== run || !['moving', 'paused', 'where', 'eased'].includes(screen)) return;
  if (!answer) return hasFever(text) ? restNow() : cannot(text);
  if (answer.limits.unwell) return restNow();
  if (answer.limits.noChair) {
    limits.noChair = true;
    if (sore.includes('leg')) return restNow();
    if (!session) {
      const moves = left && availableMoves(left.moves);
      if (moves && moves.length < left.moves.length) {
        left = { ...left, moves, unload: false };
        if (screen === 'eased') show('eased'); // stays here: the warning and Get help must not be replaced
      }
      return;
    }
  }
  if (!session || screen === 'where') return; // something hurts: that comes first, see goOn
  if (limits.noChair) return endSession('plan');
  // Now and then the model says seated for something else, such as "okay, good"
  if (!ease({ ...answer.limits, seated: answer.limits.seated && aboutSitting(text) }, Object.keys(answer.quotes).map((key) => answer.quotes[key])[0])) cannot(text);
}

// The coach's answer, as a list of recorded lines. Then the count goes on where it was.
// Before the first count the way there and the instruction are said again anyway, so then the list can be empty
function answerDuringSession(keys, text) {
  if (main.dataset.screen === 'paused') {
    const current = now().current;
    const answer = keys.length ? keys : current ? [MOVES[current].cue] : ['done'];
    put($('note'), answer.map(say).join(' '));
    if (!limits.quiet) return speakLines(answer);
  }
  return alter({ moves: now().rest, opening: keys }, text);
}

// Medical eligibility remains an explicit selection; voice navigation cannot
// approve a doctor restriction or erase an emergency/rest decision.
function navigateByVoice(text) {
  const value = plain(text);
  if (wants(text) === 'again') {
    const key = main.dataset.screen === 'help' ? 'help' : ['rest', 'dizzy'].includes(main.dataset.screen) ? 'sit_or_lie' : null;
    if (key) return tell(key);
  }
  if (/^(?:okay|ok|done|finish|go home|go back|back|ठीक है|ठीक आहे|वापस|मागे)$/.test(value)) return show('home');
  if (/^(?:by mistake|i pressed (?:it|this) by mistake|गलती से|चुकून)$/.test(value) && ['help', 'dizzy'].includes(main.dataset.screen)) return byMistake();
  replyMessage = TEXT[lang].useButtons;
  showEar();
}

const QUESTIONS = ['right', 'why', 'how', 'again', 'next'];
function answerTo(question) {
  const { t, segment, current, rest } = now();
  if (!current) return [];
  const { cue } = MOVES[current];
  const counting = carryOn(segment, t).done != null;
  const how = counting ? [cue] : [];
  if (question === 'why') return [`for_${current}`];
  if (question === 'right') return ['check_yourself', ...how];
  if (question === 'how') return how;
  if (question === 'next') {
    const next = segment.type === 'move' ? rest[1] : current;
    return next ? ['after_this', next] : ['last_move'];
  }
  const { timeline, opening } = session;
  const lastSaid = timeline.events.findLast((e) => e.t <= t && !/^n\d$/.test(e.key))?.key;
  if ([opening ?? []].flat().includes(lastSaid)) return [opening].flat();
  return !counting ? [] : !lastSaid || lastSaid === 'other_side' ? [cue] : [lastSaid]; // "Other side" again would send them back
}

// They must not wait for something that will not come
function cannot(words) {
  if (!session || main.dataset.screen !== 'moving' || session.news) return;
  session.news = { until: session.ctx.currentTime + 5, words: quotable(withoutCoach(words)), text: TEXT[lang].cannot };
  showEar();
}

function ease(asked, words) {
  if (asked.seated && limits.noChair) { limits.seated = true; endSession('plan'); return true; }
  const { segment, t, rest, current } = now();
  const total = (moves, newPace) => timelineFor(moves, session.clips, { ...from(moves, segment, t, current), opening: 'in_time', pace: newPace }).total;
  const change = lighten(rest, asked, { pace, total });
  if (change) alter({ ...change, quiet: change.quiet || limits.quiet }, words, true);
  if (change && asked.seated) limits.seated = true; // also for a new plan, after "no chair"
  return !!change;
}

function goBack(words) {
  if (!before) return;
  const { rest: [current], done, segment, t } = now();
  if (!current) return;
  const was = before.moves.filter((id) => id === current || (!over.has(id) && !done.includes(id)));
  const begun = segment.type === 'move' && carryOn(segment, t).done != null;
  limits.seated = before.seated; // before the filter, or standing moves stay out
  const moves = putBack(availableMoves(was), current, { at: whereNow(segment, t), begun });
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
  cancelReply();
  audioResumeEpoch++;
  main.inert = true;
  loading = true;
  status = 'loading';
  showEar();
  hush();
  const mine = shown;
  const ctx = audio ??= newContext();
  ctx.resume();
  const { clips, need } = voice;
  if (!limits.quiet) await need([...FIRST.slice(2), ...moves, ...moves.map((id) => MOVES[id].cue)]);
  while (userSpeaking && mine === shown) await new Promise((r) => setTimeout(r, 25));
  if (mine !== shown) return; // stop, pain or danger was heard while the voice loaded
  loading = false;
  audio = null;
  before = null;
  over = new Set();
  hurting = new Set();
  half = '';
  run++;
  play(ctx, clips, moves, { at: limits.noChair ? 'stand' : 'seat', ...options });
  // Stop, a phone call or a locked phone all freeze this clock, and voice and figure freeze with it
  ctx.onstatechange = () => { if (session?.ctx === ctx && ctx.state !== 'running' && main.dataset.screen === 'moving' && !heldContexts.has(ctx)) {
    pause();
    if (document.hidden) hideMic(); // a call, with the phone locked: nobody is following any more
  } };
  keepAwake();
  if (ctx.state !== 'running') return pause(); // sound is blocked: a tap on Resume unblocks it
  show('moving');
  watchDeaf(); // the mic may have been lost before the moves began
  requestAnimationFrame(tick);
}

// A line that has not arrived gets about the time it will need, so that it fits when it comes
const timelineFor = (moves, clips, options) => buildTimeline(moves, (key) => clips[key]?.duration ?? voiceLength(key), options);

function joinLate(clips, key) {
  if (session?.clips !== clips || limits.quiet) return;
  const { ctx, t0, timeline: { events }, sources } = session;
  events.forEach((event, i) => {
    const room = (events.slice(i + 1).find(({ t }) => t > event.t)?.t ?? Infinity) - event.t;
    if (event.key !== key || t0 + event.t < ctx.currentTime || clips[key].duration > room + 0.5) return;
    sources.push(speakAt(ctx, clips[key], t0 + event.t));
  });
  session.silent = events.some((e) => t0 + e.t > ctx.currentTime && !clips[e.key]);
}
function speakAt(ctx, buffer, when) {
  const source = new AudioBufferSourceNode(ctx, { buffer });
  source.connect(ctx.destination);
  referenceFor(ctx);
  source.connect(playbackReferences.get(ctx));
  source.start(when);
  return source;
}

let ending = null;
function play(ctx, clips, moves, options) {
  setMicReference(referenceFor(ctx));
  const timeline = timelineFor(moves, clips, { ...options, pace });
  timeline.segments[0].near = options?.near;
  const sources = [];
  const t0 = ctx.currentTime + 0.3;
  for (const { t, key } of timeline.events) {
    if (limits.quiet || !clips[key]) continue;
    sources.push(speakAt(ctx, clips[key], t0 + t));
  }
  const parts = [...over, ...moves].map(() => { const li = document.createElement('li'); li.append(document.createElement('span')); return li; });
  $('prog').replaceChildren(...parts);
  for (const li of parts.slice(0, over.size)) li.firstChild.style.transform = 'none';
  tickAt = ctx.currentTime;
  clearInterval(ending);
  ending = setInterval(() => { if (session && ctx.currentTime - t0 >= timeline.total + 1) endSession('done'); }, 3000); // a hidden page draws nothing, and the mic must not stay open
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

const from = (moves, segment, t, current) => (moves[0] === current ? carryOn(segment, t) : { at: startAt(moves[0], segment, t) });

// Same clock and same count, new moves or timing from here on. opening says what changed, words are what they said
function alter({ moves, pace: newPace = pace, quiet = limits.quiet, opening }, words = '', canUndo = false) {
  if (speechTurn) speechTurn.canResume = true;
  const { ctx, clips, sources, timeline } = session;
  const { t, segment, current, rest, done } = now();
  if (segment.type === 'done') return;
  tally();
  const theirs = quotable(withoutCoach(words)); // before the coach's next lines replace these
  const bar = moves[0] === current ? partDone(timeline.segments.find((s) => s.id === current), t) : 0;
  if (!moves.length) { // nothing left that suits them: a kind end
    left = { moves: [], at: nearTo(segment, t), unload: false };
    return endSession('eased');
  }
  if (canUndo) before = { moves: rest, pace, quiet: limits.quiet, seated: limits.seated };
  for (const id of done) over.add(id);
  pace = newPace;
  limits.quiet = quiet;
  for (const source of sources) source.stop();
  play(ctx, clips, moves, { ...from(moves, segment, t, current), opening, near: leftFrom(segment, t) });
  session.begun = bar;
  session.opening = opening;
  const answered = Array.isArray(opening); // a question changes nothing, so what comes next is not news
  const next = !answered && moves.slice(1).map(heading).join(', ');
  const text = [answered ? (opening.length ? opening : [MOVES[current].cue]).map(say).join(' ') : say(opening), next && `${TEXT[lang].upNext} ${next}`].filter(Boolean).join('\n');
  session.news = { until: ctx.currentTime + (answered ? 10 : 7), words: theirs, text };
  showEar();
  if (main.dataset.screen === 'paused') put($('note'), [theirs, text].filter(Boolean).join('\n'));
}

// The button for "next". A second tap must not skip two
let skippedAt = 0;
function skipMove() {
  const at = performance.now();
  if (at - Math.max(shownAt, skippedAt) < 1000) return;
  skippedAt = at;
  alter({ moves: now().rest.slice(1), opening: 'skip_move' }, '', true);
}

function slowDown() {
  cancelReply();
  if (pace !== 'gentle') alter({ moves: now().rest, pace: 'gentle', opening: 'slower' }, '', true);
}

function pause() {
  show('paused');
  session.ctx.suspend().catch(() => {}); // also after a phone call, or the phone would start the clock again behind this screen
}

async function resume() {
  cancelReply();
  if (newDay()) return;
  if (session.moves.some((id) => !fitsEquipment(id, limits))) return endSession('plan');
  const mine = shown;
  const version = replyVersion;
  while (userSpeaking && mine === shown && version === replyVersion) await new Promise((r) => setTimeout(r, 25));
  if (mine !== shown || version !== replyVersion) return;
  humanUntil = 0;
  const { ctx } = session;
  const epoch = ++audioResumeEpoch;
  await Promise.race([ctx.resume().catch(() => {}), new Promise((r) => { setTimeout(r, 2000); })]);
  if (epoch !== audioResumeEpoch) return;
  if (mine !== shown) { // something was said meanwhile, or Resume was tapped twice
    if (main.dataset.screen !== 'moving') session?.ctx.suspend();
    return;
  }
  if (ctx.state !== 'running') return void ctx.suspend().catch(() => {}); // the phone still needs the sound for something else: Resume stays, and the voice must not start behind it
  oldWords = soFar;
  if (deafTold && hearing === false) { wantsMic = false; closeMic(); } // the screen said "without the mic"
  openMic();
  show('moving');
  watchDeaf(); // the mic may have been lost before the moves began
  requestAnimationFrame(tick);
}

function endSession(screen) {
  if (hasPain(half)) {
    nowSore(places(half));
    if (isKnee(half)) knee = true;
  }
  half = '';
  clearInterval(ending);
  tally();
  for (const source of session.sources) source.stop();
  audio = session.ctx; // kept if the session goes on, so that it can start by voice
  audio.resume().catch(() => {}); // show() may close it first
  session = null;
  wakeLock?.release();
  wakeLock = null;
  saveLast();
  if (moved.size) store.sessions = noteSession(store.sessions, new Date(), [...moved]);
  show(screen);
}

function saveLast() {
  const limited = Object.keys(SORE_LIMIT).filter((place) => limits[SORE_LIMIT[place]]);
  const saved = recall(store.last, begunAt); // another tab may have added a sore place meanwhile
  const there = saved.when === 'today' ? saved.sore : [];
  store.last = record(begunAt, { ...(moved.size ? { moves: [...new Set([...(last.moved === 'today' ? last.moves : []), ...moved])] } : { moves: last.moves, movedOn: last.movedOn }), places: [...new Set([...sore, ...limited, ...there.map(({ place }) => place)])], knee: knee || there.some(({ part }) => part === 'knee'), once: there.filter((s) => s.once && !reported.has(s.place)).map(({ place }) => place) });
}

function hurts(place) {
  if (!SORE[place]) { const to = place === 'chest' ? 'help' : 'dizzy'; return session ? endSession(to) : show(to); }
  if (!session) return alsoHurts([place]);
  const { ctx, t0, timeline, moves } = session;
  const t = ctx.currentTime - t0;
  const segment = segmentAt(timeline, t);
  const at = nearTo(segment, t); // on the way they count as standing: the steps for a sore leg must come
  nowSore([place]);
  hurting.add(place);
  // A free-standing person may have no support nearby; never direct them to an assumed chair.
  if (sore.includes('leg') && (limits.noChair || at === 'stand')) return restNow();
  left = {
    moves: movesAfterPain(moves, moveAt(timeline, segment), { seatedOnly: health.seatedOnly || limits.seated, sore }).filter((id) => fitsEquipment(id, limits)),
    at, unload: sore.includes('leg') && at !== 'seat' && hurting.has('leg'),
    near: leftFrom(segment, t),
    way: (id) => startAt(id, segment, t), // they may have stopped halfway
  };
  endSession('eased');
}

// A second place hurts, said after the session stopped
function alsoHurts(found, isTheKnee = false) {
  nowSore(found);
  for (const place of found) hurting.add(place);
  if (isTheKnee) knee = true;
  const { moves, at } = left;
  if (sore.includes('leg') && (limits.noChair || at === 'stand')) return restNow();
  left = { ...left, moves: availableMoves(moves), at, unload: at !== 'seat' && sore.includes('leg') };
  saveLast();
  show('eased');
}

// What was really done, worked out from the clock: a hidden page draws nothing while the voice goes on
function tally() {
  const { ctx, t0, timeline } = session;
  const had = moved.size;
  for (const { id, reps } of timeline.segments) if (id && ctx.currentTime - t0 >= reps[0]?.end) moved.add(id);
  const end = Math.min(ctx.currentTime, t0 + timeline.total);
  spent += Math.max(0, end - tickAt);
  tickAt = end;
  if (moved.size > had) saveLast(); // now, because the page may be closed before the end
}

// 0 to 1. A move that was changed halfway goes on from where its bar was
function partDone({ id, start, end }, t) {
  const begun = id === session.moves[0] ? session.begun : 0;
  return begun + (1 - begun) * Math.min(1, Math.max(0, (t - start) / (end - start)));
}

let drawnAt = 0;
function tick() {
  if (!session || main.dataset.screen !== 'moving') return;
  const frame = performance.now();
  if (frame - drawnAt < 30) return void requestAnimationFrame(tick); // 30 pictures a second are enough, and spare the battery
  drawnAt = frame;
  const { ctx, t0, timeline, silent, news, moves, bars } = session;
  const t = ctx.currentTime - t0;
  if (t >= timeline.total) return endSession('done');
  const segment = segmentAt(timeline, t);
  const count = countAt(segment, t);
  tally();
  if (news && ctx.currentTime >= news.until) {
    session.news = null;
    showEar();
  }
  for (const part of timeline.segments) if (part.id) bars[moves.indexOf(part.id)].style.transform = `scaleX(${partDone(part, t)})`;
  const body = bodyAt(segment, t);
  // The same clock as the voice and the count, so a pause or a stop freezes the pose too. Getting there shows its first pose
  const painting = moveAt(timeline, segment);
  if (PAINTED.includes(painting)) paint(segment.type === 'move' ? poseAt(body) : 0, painting, segment.type === 'move');
  else drawCoach({ ...body, breath: Math.sin(t * 1.6) });

  const spoken = timeline.events.findLast((e) => e.t >= segment.start && e.t <= Math.max(0, t) && !/^n\d$/.test(e.key) && e.key !== segment.id)?.key;
  put($('title'), segment.type === 'move' ? heading(segment.id) : say(spoken));
  put($('note'), segment.type !== 'move' || !spoken ? (silent ? TEXT[lang].noSound : '') : say([session.opening].flat().includes(spoken) ? MOVES[segment.id].cue : spoken)); // what changed is in the strip, so here they see how to do the move

  const { of, turn } = TEXT[lang];
  const nth = moves.indexOf(moveAt(timeline, segment));
  if (nth >= 0) put($('step'), `${heading(moves[nth])}, ${over.size + nth + 1} ${TEXT[lang].of} ${over.size + moves.length}`);
  // Seconds left to stand up or walk over, so that a still picture does not look broken
  const wait = segment.type === 'move' || segment.type === 'done' ? 0 : Math.ceil(segment.end - t);
  main.classList.toggle('waiting', !!wait);
  $('count').dataset.wait = wait || ''; // drawn by the style sheet: "counting" and the text stay for repetitions only
  main.classList.toggle('counting', !!count);
  put($('count'), String(count?.n ?? ''));
  put($('of'), wait ? `${TEXT[lang].upNext} ${heading(painting)}` : !count ? '' : count.turns ? `${turn} ${count.turn} ${of} ${count.turns}` : TEXT[lang].outOf.replace('#', count.of));
  requestAnimationFrame(tick);
}

if (navigator.audioSession) navigator.audioSession.type = 'playback'; // plays even with the iPhone's silent switch on
const setLang = (to) => { if (session && main.dataset.screen === 'moving') pause(); lang = store.lang = to; setMicLanguage(to); show(main.dataset.screen); };
$('lang-select').onchange = (event) => setLang(event.target.value);
$('me').onclick = () => { if (session && main.dataset.screen === 'moving') pause(); show('profile'); };
$('mic-toggle').onclick = toggleMic;
window.onpopstate = () => {
  if (history.state || !lines) return;
  const screen = main.dataset.screen;
  if (screen === 'home') history.back(); // nothing to close, so leave
  else if (screen === 'plan') show('ask'); // not home, which would forget their answers
  else if (!session) cry() || show('home');
  else if (screen === 'paused') endSession('home');
  else pause();
};
addEventListener('pagehide', () => { if (session) tally(); }); // the voice goes on while the page is hidden, tick does not
function hideMic() {
  hush();
  if (session && main.dataset.screen === 'moving') pause();
}
document.addEventListener('visibilitychange', () => {
  if (!lines) return;
  if (document.hidden) { hideMic(); return; }
  openMic();
  wakeMic();
  if (session) keepAwake();
  if (main.dataset.screen === 'home') show('home');
  else if (main.dataset.screen !== 'moving') newDay();
});
addEventListener('pageshow', () => { openMic(); wakeMic(); });
show(lines ? 'home' : 'broken');
