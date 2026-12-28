// Local acoustic activity on the browser's echo-cancelled microphone.
// This is echo/residual evidence, not a speech classifier; speech-gate.js also
// requires a confident recognizer speech-start before early interruption. The second
// signal is the actual coach playback, not a dictionary of words the user may say.
// 50 ms frames at 16 kHz; downsample correlation to 2 kHz for a small CPU budget.
export class SpeechDetector {
  history = [];
  floor = 0.001;
  voiced = 0;
  quiet = 0;
  speaking = false;
  process(microphone, reference = []) {
    const mic = [];
    const ref = [];
    for (let i = 0; i < microphone.length; i += 8) {
      let a = 0, b = 0;
      const n = Math.min(8, microphone.length - i);
      for (let j = 0; j < n; j++) { a += microphone[i + j]; b += reference[i + j] ?? 0; }
      mic.push(a / n); ref.push(b / n);
    }
    this.history.push(...ref);
    const n = mic.length;
    let energy = 0;
    for (const v of mic) energy += v * v;
    let explained = 0;
    // Covers speaker/OS latency and echo tails, including delayed playback frames.
    for (let lag = 0; lag <= Math.min(800, this.history.length - n); lag += 4) {
      let cross = 0, power = 0;
      const from = this.history.length - n - lag;
      for (let i = 0; i < n; i++) { const r = this.history[from + i]; cross += mic[i] * r; power += r * r; }
      if (power > 1e-9) explained = Math.max(explained, cross * cross / power);
    }
    const rms = Math.sqrt(energy / Math.max(1, n));
    const residual = Math.sqrt(Math.max(0, energy - explained) / Math.max(1, n));
    const echo = energy > 1e-8 && explained / energy > 0.75;
    const candidate = residual > Math.max(0.006, this.floor * 3.5);
    if (!candidate && !this.speaking && !echo) this.floor = Math.max(0.0003, Math.min(0.008, 0.98 * this.floor + 0.02 * rms));
    this.voiced = candidate ? this.voiced + 1 : 0;
    this.quiet = candidate ? 0 : this.quiet + 1;
    if (!this.speaking && this.voiced >= 2) this.speaking = true; // 100 ms, no STT round trip
    if (this.speaking && this.quiet >= 6) this.speaking = false; // 300 ms hangover
    if (this.history.length > 1000) this.history.splice(0, this.history.length - 1000);
    return { speaking: this.speaking, echo: echo && !candidate, echoDominant: echo };
  }
}
