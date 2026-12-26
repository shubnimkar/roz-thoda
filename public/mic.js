// The microphone. onText(text, final) gets the words, onState(true or false) says if we can hear.
let mic = null; // { stream, ctx, socket, retry }

export async function startMic(lang, onText, onState) {
  if (mic) return;
  if (navigator.audioSession) navigator.audioSession.type = 'play-and-record';
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
  const ctx = new AudioContext(); // its own clock, so we still hear while the session is paused
  const me = { stream, ctx, socket: null, retry: 0 };
  mic = me;
  try {
    await ctx.audioWorklet.addModule('mic-worklet.js');
  } catch (e) {
    stopMic();
    throw e;
  }
  if (mic !== me) return; // stopped while loading
  const node = new AudioWorkletNode(ctx, 'mic', { numberOfOutputs: 0 });
  ctx.createMediaStreamSource(stream).connect(node);
  node.port.onmessage = ({ data }) => { if (me.socket?.readyState === WebSocket.OPEN) me.socket.send(data); };
  stream.getAudioTracks()[0].onended = () => { if (mic === me) { stopMic(); onState(false); } };

  // Phones may keep this clock stopped, and then we hear nothing: say so
  let ready = false;
  const tell = () => { if (mic === me) onState(ready && ctx.state === 'running'); };
  ctx.onstatechange = () => { if (ready) tell(); };
  ctx.resume().catch(() => {});

  const connect = () => {
    if (mic !== me) return;
    const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/listen?lang=${lang}`);
    me.socket = socket;
    socket.onmessage = ({ data }) => {
      if (mic !== me) return;
      const message = JSON.parse(data);
      if (message.ready) { me.retry = 0; ready = true; tell(); } else onText(message.text, message.final);
    };
    socket.onclose = ({ code }) => {
      if (mic !== me) return;
      ready = false;
      onState(false);
      if (code !== 4000 && me.retry++ < 3) setTimeout(connect, 1000 * me.retry);
    };
  };
  connect();
}

export function stopMic() {
  if (!mic) return;
  const { stream, ctx, socket } = mic;
  mic = null;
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
