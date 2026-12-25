// Turns the microphone into 100 ms pieces of 16 kHz, 16-bit sound
class Mic extends AudioWorkletProcessor {
  out = new Int16Array(1600);
  filled = 0;
  sum = 0;
  count = 0;
  phase = 0;
  process([[channel]]) {
    if (!channel) return true;
    for (const sample of channel) {
      this.sum += sample;
      this.count++;
      this.phase += 16000;
      if (this.phase < sampleRate) continue;
      this.phase -= sampleRate;
      this.out[this.filled++] = Math.max(-1, Math.min(1, this.sum / this.count)) * 32767;
      this.sum = this.count = 0;
      if (this.filled === this.out.length) { this.port.postMessage(this.out.slice().buffer); this.filled = 0; }
    }
    return true;
  }
}
registerProcessor('mic', Mic);
