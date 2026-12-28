# Background-noise interruption fix

The original local detector labeled any residual sound above a small RMS threshold for two 50 ms frames as speech. Fan noise, hiss or a sustained rustle could therefore call `beginSpeechTurn(true)`, suspend the exercise clock and eventually show a retry pause when no transcript followed.

The AudioWorklet still measures local activity and delayed coach echo, but those measurements now feed `SpeechGate`. An early interruption requires both residual local activity that is not dominated by coach echo and a Saaras `vad.speech_start` event with a valid confidence between 0.75 and 1. A local amplitude event alone cannot start a turn. Echo-dominated speech segments stay rejected until the recognizer ends that segment, including while the coach echo fades and only room noise remains. Overlapping user transcripts still interrupt independently instead of guessing that residual noise is another speaker. Residual activity clears stale acoustic-echo evidence so a short quiet symptom report cannot be hidden by the previous coach echo. A speech-end event, local quiet or a connection reset removes the early confirmation. Recognized partial/final transcripts still interrupt independently, including stop and symptoms; no PCM is withheld, no upstream recognition threshold is raised, and no extra model/dependency is downloaded.

The server relays only normalized activity/confidence fields. It includes empty text in activity messages so older open browser clients ignore the control message safely. Missing/malformed confidence or absent VAD events fall back to interruption on the first transcript. Connection loss continues to pause exercise rather than automatically restarting it.

Validation includes a regression that reproduces the former noise-energy false positive, a real Chrome AudioWorklet with sustained fan/hiss noise and an advancing exercise clock, confidence/echo/reset cases, and stop/symptoms without activity confirmation. A real Saaras probe rejected synthetic fan/hiss/taps and accepted quieter recorded speech (30% of the original level) in English, Hindi, Marathi, Bengali and Telugu. The multilingual probe produced zero noise-triggered speech turns in all five languages.

These checks use synthetic noise and recordings, rather than the user's room or phone. Background conversations can still be recognized as speech; this change is not speaker identification.

Provider event reference: https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/realtime-streaming

Final local verification: 237 unit/integration tests and 20 duplex Chrome checks passed.
