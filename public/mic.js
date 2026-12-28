import { SpeechGate } from './speech-gate.js';
// The microphone. onText(text, final) gets the words, onState(true or false) says if we can hear.
const BYTES_PER_SECOND = 32000;
const MAX_LATE = 1.5; // seconds of sound that may wait to be sent
const MAX_BEHIND = 3; // seconds of sound that may be on the way to the server
const MUTED_AFTER = 5; // seconds without the smallest sound since the mic opened. shortcut: a mic muted later is only noticed if the phone says so
const SILENT_MS = 6000; // without a word from the server the connection is lost
let mic = null;
let generation = 0;
let playback = null;

export async function startMic(lang, onText, onState, onActivity = () => {}) {
  if (mic) return;
  const mine = ++generation;
  const activity = new SpeechGate(onActivity);
  if (navigator.audioSession) navigator.audioSession.type = 'play-and-record';
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
  if (mine !== generation) { for (const track of stream.getTracks()) track.stop(); return; }
  const ctx = new AudioContext(); // its own clock, so we still hear while the session is paused
  const me = { stream, ctx, socket: null, retry: 0, timer: null, late: false, behind: false, sent: 0, sound: false, pieces: 0, again: null, lang, onState, node: null, reference: null, changeLanguage: null, terminal: false };
  mic = me;
  try {
    await ctx.audioWorklet.addModule('mic-worklet.js');
    if (mic !== me) return; // stopped while loading
    const node = new AudioWorkletNode(ctx, 'mic', { numberOfInputs: 2, numberOfOutputs: 0 });
    me.node = node;
    ctx.createMediaStreamSource(stream).connect(node, 0, 0);
    setMicReference(playback);
    // Sound that waits here would make "stop" arrive late. Better to say we cannot hear than to act on old words
    node.port.onmessage = ({ data }) => {
      if (mic !== me) return;
      if (data?.type === 'activity') { activity.local(data); return; }
      if (data === 'sound') { me.sound = true; if (ready) tell(); return; } // before that it is still connecting, not broken
      if (!me.sound && ++me.pieces === MUTED_AFTER * 10 && ready) tell();
      const { socket } = me;
      if (socket?.readyState !== WebSocket.OPEN) return;
      const wasLate = me.late;
      me.late = socket.bufferedAmount > (wasLate ? 0.3 : MAX_LATE) * BYTES_PER_SECOND;
      if (me.late !== wasLate) tell();
      if (me.late || me.behind) return;
      socket.send(data);
      me.sent += data.byteLength;
    };
  } catch (e) {
    stopMic();
    throw e;
  }
  const [track] = stream.getAudioTracks();
  track.onended = () => { if (mic === me) { stopMic(); onState(false); } };
  track.onmute = track.onunmute = () => tell(); // a phone call takes the mic for a while

  // Phones may keep this clock stopped, and then we hear nothing: say so
  let ready = false;
  const tell = () => { if (mic === me) onState(ready && !me.late && !me.behind && (me.sound || me.pieces < MUTED_AFTER * 10) && !track.muted && ctx.state === 'running'); };
  ctx.onstatechange = () => { if (ready) tell(); };
  ctx.resume().catch(() => {});

  const connect = () => {
    clearTimeout(me.timer);
    if (mic !== me) return;
    activity.reset();
    const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/listen?lang=${me.lang}`);
    me.socket = socket;
    me.late = me.behind = false;
    me.sent = 0;
    // The server says every few seconds that it is still there. A dead network closes nothing, so silence means lost
    const waitFor = (ms) => { clearTimeout(me.timer); me.timer = setTimeout(() => lost(), ms); };
    const lost = (code) => {
      if (mic !== me || me.socket !== socket) return;
      me.socket = null;
      socket.close();
      ready = false;
      onState(false);
      activity.reset();
      clearTimeout(me.timer);
      me.terminal = code === 4000;
      if (code !== 4000) me.timer = setTimeout(connect, Math.min(10000, 1000 * ++me.retry)); // 4000: the time limit is used up
    };
    me.again = () => { if (!me.terminal && !ready && !me.socket) connect(); };
    me.changeLanguage = () => { me.socket = null; socket.close(); ready = false; onState(false); connect(); };
    waitFor(12000);
    socket.onmessage = ({ data }) => {
      if (mic !== me || me.socket !== socket) return;
      const message = JSON.parse(data);
      if (typeof message.activity === 'boolean') { activity.remote(message.activity, message.confidence); return; }
      if (message.here) {
        const behind = me.sent - message.got > MAX_BEHIND * BYTES_PER_SECOND; // a slow network: "stop" would arrive too late
        if (behind !== me.behind) { me.behind = behind; tell(); }
        if (ready) waitFor(SILENT_MS); // before that, the first wait counts
        return;
      }
      if (message.ready) { waitFor(SILENT_MS); me.retry = 0; ready = true; tell(); } else if (typeof message.text === 'string') onText(message.text, message.final);
    };
    socket.onclose = ({ code }) => lost(code);
  };
  connect();
}

export function stopMic() {
  generation++;
  if (!mic) return;
  const me = mic;
  const { stream, ctx, socket, timer } = me;
  mic = null;
  clearTimeout(timer);
  micReferenceOff(me);
  for (const track of stream.getTracks()) track.stop();
  ctx.close();
  sayBye(socket);
  socket?.close();
  if (navigator.audioSession) navigator.audioSession.type = 'playback';
}

// Frees our place at once, see listen.mjs
function sayBye(socket) {
  if (socket?.readyState === WebSocket.OPEN) socket.send('bye');
}
addEventListener('pagehide', () => { const notify = mic?.onState; stopMic(); notify?.(false); }); // Leaving releases capture; the app reacquires it on pageshow if voice mode is still active.
addEventListener('online', () => mic?.again?.());
// After a call or a lock the phone may not start the mic's clock again by itself
export const wakeMic = () => { mic?.ctx.resume().catch(() => {}); mic?.again?.(); };

// Changing a playback reference or STT language never reacquires the microphone.
function micReferenceOff(me) { me.reference?.disconnect(); me.reference = null; }
export function setMicReference(stream) {
  playback = stream;
  const me = mic;
  if (!me?.node || me.ctx.state === 'closed') return;
  micReferenceOff(me);
  if (stream) {
    me.reference = me.ctx.createMediaStreamSource(stream);
    me.reference.connect(me.node, 0, 1);
  }
}
export function setMicLanguage(lang) {
  if (!mic || mic.lang === lang) return;
  mic.lang = lang;
  mic.changeLanguage?.();
}

export const hasMicCapture = () => !!mic && mic.stream.getAudioTracks().some((track) => track.readyState !== 'ended');
