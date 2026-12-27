// Turns the microphone into 100 ms pieces of 16 kHz, 16-bit sound
class Mic extends AudioWorkletProcessor {
  out = new Int16Array(1600);
  filled = 0;
  sum = 0;
  count = 0;
  last = 0;
  phase = 0;
  heard = false;
  process([[channel]]) {
    if (!channel) return true;
    for (const sample of channel) {
      if (sample && !this.heard) { this.heard = true; this.port.postMessage('sound'); } // even a silent room gives a little: a muted mic gives nothing
      this.sum += sample;
      this.count++;
      this.phase += 16000;
      // More than once for a headset at 8 kHz, or the speech would arrive at double speed
      while (this.phase >= sampleRate) {
        this.phase -= sampleRate;
        if (this.count) this.last = this.sum / this.count;
        this.out[this.filled++] = Math.max(-1, Math.min(1, this.last)) * 32767;
        this.sum = this.count = 0;
        if (this.filled === this.out.length) { this.port.postMessage(this.out.slice().buffer); this.filled = 0; }
      }
    }
    return true;
  }
}
registerProcessor('mic', Mic);
