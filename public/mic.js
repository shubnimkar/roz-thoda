// The microphone. onText(text, final) gets the words, onState(true or false) says if we can hear.
const BYTES_PER_SECOND = 32000;
const MAX_LATE = 1.5; // seconds of sound that may wait to be sent
const MAX_BEHIND = 3; // seconds of sound that may be on the way to the server
const MUTED_AFTER = 5; // seconds without the smallest sound since the mic opened. shortcut: a mic muted later is only noticed if the phone says so
const SILENT_MS = 6000; // without a word from the server the connection is lost
let mic = null;

export async function startMic(lang, onText, onState) {
  if (mic) return;
  if (navigator.audioSession) navigator.audioSession.type = 'play-and-record';
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
  const ctx = new AudioContext(); // its own clock, so we still hear while the session is paused
  const me = { stream, ctx, socket: null, retry: 0, timer: null, late: false, behind: false, sent: 0, sound: false, pieces: 0, again: null };
  mic = me;
  try {
    await ctx.audioWorklet.addModule('mic-worklet.js');
    if (mic !== me) return; // stopped while loading
    const node = new AudioWorkletNode(ctx, 'mic', { numberOfOutputs: 0 });
    ctx.createMediaStreamSource(stream).connect(node);
    // Sound that waits here would make "stop" arrive late. Better to say we cannot hear than to act on old words
    node.port.onmessage = ({ data }) => {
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
    const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/listen?lang=${lang}`);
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
      clearTimeout(me.timer);
      if (code !== 4000) me.timer = setTimeout(connect, Math.min(10000, 1000 * ++me.retry)); // 4000: the time limit is used up
    };
    me.again = () => { if (!ready && !me.socket) connect(); };
    waitFor(12000);
    socket.onmessage = ({ data }) => {
      if (mic !== me || me.socket !== socket) return;
      const message = JSON.parse(data);
      if (message.here) {
        const behind = me.sent - message.got > MAX_BEHIND * BYTES_PER_SECOND; // a slow network: "stop" would arrive too late
        if (behind !== me.behind) { me.behind = behind; tell(); }
        if (ready) waitFor(SILENT_MS); // before that, the first wait counts
        return;
      }
      if (message.ready) { waitFor(SILENT_MS); me.retry = 0; ready = true; tell(); } else onText(message.text, message.final);
    };
    socket.onclose = ({ code }) => lost(code);
  };
  connect();
}

export function stopMic() {
  if (!mic) return;
  const { stream, ctx, socket, timer } = mic;
  mic = null;
  clearTimeout(timer);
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
addEventListener('pagehide', () => sayBye(mic?.socket)); // reloading or leaving. If the page comes back, onclose reconnects
addEventListener('online', () => mic?.again?.());
// After a call or a lock the phone may not start the mic's clock again by itself
export const wakeMic = () => { mic?.ctx.resume().catch(() => {}); mic?.again?.(); };
