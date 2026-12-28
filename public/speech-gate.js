// Microphone energy alone is not proof of speech. Require the recognizer's
// speech-start confidence as well as local residual activity (not coach echo).
// This gate controls early interruption only; all audio and transcripts still
// reach the existing command/safety paths independently.
export class SpeechGate {
  localSpeaking = false;
  echo = false;
  echoDominant = false;
  confirmed = false;
  // Do not reinterpret a coach segment as a person when its echo tail fades.
  echoTurn = false;
  constructor(onActivity) { this.onActivity = onActivity; }
  local(event) {
    this.localSpeaking = event.speaking === true;
    this.echo = event.echo === true;
    this.echoDominant = event.echoDominant === true;
    if (this.confirmed && (this.echo || this.echoDominant)) this.echoTurn = true;
    this.emit();
  }
  remote(speaking, confidence) {
    this.confirmed = speaking === true && Number.isFinite(confidence) && confidence >= 0.75 && confidence <= 1;
    if (!speaking) this.echoTurn = false;
    else if (this.confirmed && (this.echo || this.echoDominant)) this.echoTurn = true;
    this.emit();
  }
  reset() {
    this.localSpeaking = this.echo = this.echoDominant = this.confirmed = this.echoTurn = false;
    this.emit();
  }
  emit() {
    this.onActivity({
      speaking: this.confirmed && this.localSpeaking && !this.echo && !this.echoDominant && !this.echoTurn,
      echo: this.echo,
      // Residual sound may be a quiet person even when coach audio dominates.
      // It does not prove speech, but must not let stale echo hide short safety words.
      residual: this.localSpeaking && !this.echo,
    });
  }
}
