import { SpeechDetector } from './speech-detector.js';
// Turns the microphone into 100 ms pieces of 16 kHz, 16-bit sound
class Mic extends AudioWorkletProcessor {
  out = new Int16Array(1600);
  filled = 0;
  sum = 0;
  count = 0;
  last = 0;
  phase = 0;
  heard = false;
  detector = new SpeechDetector();
  microphone = new Float32Array(1600);
  reference = new Float32Array(1600);
  referenceSum = 0;
  referenceLast = 0;
  activity = '';
  activityFrames = 0;
  process([[channel], referenceInput = []]) {
    const reference = referenceInput[0];
    if (!channel) return true;
    for (let index = 0; index < channel.length; index++) {
      const sample = channel[index];
      if (sample && !this.heard) { this.heard = true; this.port.postMessage('sound'); } // even a silent room gives a little: a muted mic gives nothing
      this.sum += sample;
      this.referenceSum += reference?.[index] ?? 0;
      this.count++;
      this.phase += 16000;
      // More than once for a headset at 8 kHz, or the speech would arrive at double speed
      while (this.phase >= sampleRate) {
        this.phase -= sampleRate;
        if (this.count) { this.last = this.sum / this.count; this.referenceLast = this.referenceSum / this.count; }
        this.microphone[this.filled] = this.last;
        this.reference[this.filled] = this.referenceLast;
        this.out[this.filled++] = Math.max(-1, Math.min(1, this.last)) * 32767;
        this.sum = this.count = this.referenceSum = 0;
        if (this.filled % 800 === 0) {
          const event = this.detector.process(this.microphone.subarray(this.filled - 800, this.filled), this.reference.subarray(this.filled - 800, this.filled));
          const key = `${event.speaking}:${event.echo}:${event.echoDominant}`;
          if (key !== this.activity || ++this.activityFrames % 4 === 0) { this.activity = key; this.port.postMessage({ type: 'activity', ...event }); }
        }
        if (this.filled === this.out.length) { this.port.postMessage(this.out.slice().buffer); this.filled = 0; }
      }
    }
    return true;
  }
}
registerProcessor('mic', Mic);
