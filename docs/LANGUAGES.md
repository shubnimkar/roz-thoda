# Language support

The app supports English (`en`), Hindi (`hi`), Marathi (`mr`), Bengali (`bn`), Telugu (`te`) and Gujarati (`gu`). `public/languages.js` is the shared list of language codes, labels, recognition modes and font families. Bengali, Telugu and Gujarati use `bn-IN`, `te-IN` and `gu-IN` for Saaras; English retains the existing Hindi recognition mode.

Bengali and Telugu include all 159 screen strings and 144 narration lines. Screen text is in `public/text-bn-te.js`, merged into `TEXT` in `public/text.js`; coach names are also localized. All 24 exercises and the standing neck variant have translated names, instructions and explanations in `public/lines.json`.

Gujarati screen text is in `public/text-gu.js`, and the exercise names, instructions and explanations are in `public/lines.json` too. Both coaches have recordings in all six languages. The new languages use the existing English coach personas with the appropriate language code: Bulbul v4 Flash personas are multilingual. `scripts/make-voices.mjs` measures the longest recording for every line across all coaches/languages, so session timing accommodates the new audio. These measurements are shared across languages, so adding a longer translation can also change the number of exercises that fit an existing-language session.

Immediate stop, pain, dizziness, illness and emergency checks remain local in `public/words.js`. Bengali and Telugu also have local start/resume, common exercise questions, safety-denial and completed-sitting replies. `public/replies.js` preserves the existing guards: readiness cannot clear the health check, uncertain improvement cannot clear soreness, and future sitting cannot confirm the user is already seated. Longer replies and exercise constraints use the existing Sarvam interpreter and planner.

`public/echo.json` contains separate new-language instruction and explanation vocabularies. Native-language counting is handled by `public/voice-echo.js`. The recording replay tool can update selected languages without replacing other vocabularies:

```sh
npm run check
npm run voices
node --env-file=.env scripts/make-echo.mjs /tmp/new-language-replay.json --langs=bn,te
npm test
npm run browser -- languages
```

Telugu narration avoids `ఆపై` (a transition meaning “then”): real Saaras replay transcribed it as `ఆపండి` (“stop”). Use `తరువాత` instead. Keep the genuine stop phrase actionable; do not add it to ignored playback spellings. Bengali hand-opening and Telugu neck-tilt instructions were also reworded after replay exposed false commands.

When editing narration, remove only the corresponding MP3s for both coaches before regenerating them, then rebuild durations and replay the edited lines. The voice generator intentionally reuses files that already exist.

Automated tests check screen-key and placeholder completeness, audio files, partial/final safety commands, planner time and soreness, native counting, command collisions in narration fragments, profile persistence and narrow mobile flows. Live checks can validate provider integration, but synthetic recordings and browser microphone fixtures do not establish real-person recognition accuracy.

Bengali and Telugu translations were initially generated with Sarvam Translate and edited for exercise context, terminology and safety. Fluent-speaker review of both text and pronunciation is still pending. This work does not add a clinical review of the exercises or health guidance.

## Gujarati

Unit tests, the voice file check and the browser checks cover Gujarati. A saved Saaras replay of the Gujarati narration (2,744 transcript fragments, 28 December) read as a command only for the "Okay, slower" line itself. Fluent-speaker and real-device review are still pending.

## Validation for the Bengali and Telugu addition

- The final unit/integration suite passed all 231 tests (`npm test -- --test-concurrency=2`).
- Browser checks covered all 25 exercise variants across the five languages, actual planner selections in each language, narrow Bengali/Telugu home/profile screens, persisted language selection and safety flows. A recovery fixture explicitly includes a safe remaining exercise because the new maximum audio lengths can change the default planner selection.
- Live planner/interpreter probes understood both languages. Eight synthesized user-speech samples passed through real Saaras recognition and reached the expected local stop, knee-pain, dizziness and breathing-trouble actions.
- The initial full narration replay yielded 6,088 transcript fragments and exposed two false safety commands. Focused replays caught the Telugu transition-word issue described above. After rewording and regeneration, the Bengali focused replay was clean and the final Telugu replay produced 930 partial/final transcript fragments with no actionable safety/session commands.

These are synthetic audio and automated browser checks. Fluent-speaker and real-device review remain outstanding.
