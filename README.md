# Roz Thoda

"A little every day." A hands-free voice fitness coach in English, Hindi, Marathi, Bengali, Telugu and Gujarati.

Most fitness apps ask your goal. This one asks what's in the way: no time, no mood, the wrong clothes, a sore knee. Then it finds the few minutes that still fit.

**Try it:** https://roz-thoda.onrender.com. 
Allow the microphone to talk to it, or tap instead. In voice mode it keeps listening through questions and instructions; speak to interrupt the coach. Use Mute mic whenever you want to stop capture.

[Privacy Policy](public/privacy.html) · [Terms of Use](public/terms.html)

| Home | Your plan |
| --- | --- |
| ![Painted coach on the home screen](docs/home-painted.png) | ![Painted exercise cards on the plan screen](docs/plan-painted.png) |

## What it does

- **Starts from your day.** Say what's in the way, and it builds a short session from 25 moves. It tells you why it chose them.
- **Shows each movement.** Aparna and Shubh demonstrate every move with four illustrated poses, including seated, supported, standing, and wall exercises. [Review the full gallery](public/mockups/exercise-gallery.html).
- **Listens while you move.** Say "stop", "रुको" or "जरा हळू" and it reacts. Say "थक गया", "two minutes left" or "the baby is asleep" and it changes the rest of the session within a few seconds, then tells you what changed.
- **Takes pain seriously.** "My knee hurts" stops the move and rests that leg. "चक्कर आ रहा है" ends the session. Immediate safety checks never wait for a model, and fixed recovery rules decide what happens next. See [SAFETY.md](SAFETY.md).
- **Remembers a little.** The main screen says what is resting, and shows your last moves where there is room. Next time it asks how the sore part is, before choosing your moves. This stays in your browser.
- **Shows you what it knows.** One profile page holds your coach, pace, language, whether you do seated moves only, and what it remembers. You can make it forget everything.
- **Works your way.** Five languages, two coaches, two paces, with or without sound. The main choices have buttons too, so it also works without the mic.

**Status:** working and live. A fluent speaker has checked the Hindi and Marathi. Bengali, Telugu and Gujarati have translated screens, recorded voices and automated checks; fluent-speaker review is still pending. No doctor or physiotherapist has checked the moves yet.

## Setup

You need Node 22 (22.9 or later) and a Sarvam API key.

1. Run `npm install`.
2. Create a file named `.env` containing `SARVAM_API_KEY=your-key`. Git ignores it. Without a key the app cannot listen, but every choice can be tapped.
3. Run `npm start` and open http://localhost:3000.

To put it online, [render.yaml](render.yaml) holds the settings for a paid [Render](https://render.com) service. With `plan: free` it works too, but sleeps when nobody uses it. Render asks for `SARVAM_API_KEY` when you create it.

`npm test` runs the tests. `npm run browser` goes through the real app in Chrome, with a pretend microphone and no key, with checks for phone layouts, voice controls and safety flows. GitHub runs both on every push. `npm run check` checks the coach's lines, and `npm run voices` records any that are missing and refreshes measured clip lengths for the planner (requires ffprobe). After changing a recording, run `node --env-file=.env scripts/make-echo.mjs` (needs ffmpeg), so the app still knows its own voice.

## How it picks a session

1. Sarvam Saaras turns your answer into text.
2. Sarvam 105B points at the words that matter, such as "five minutes" or "office clothes" ([plan.mjs](plan.mjs)).
3. Our code checks that you really said those words, then picks moves that fit every limit ([public/planner.js](public/planner.js)). Pain words are matched by our own code, whatever the model says. The model may add a sore place when our code knows the body part but missed the pain, and can never remove one.
4. It only shows reasons that are true for this session. Your own words are shown beside it. English is heard in Hindi letters, so Sarvam's transliteration puts it back into English spelling.
5. Sarvam Bulbul is the coach's voice in all six languages. The lines are recorded ahead with [scripts/make-voices.mjs](scripts/make-voices.mjs), so they play without delay.

`node --env-file=.env scripts/try-plans.mjs` tries about 80 phrases against the live model.

What it remembers stays in your browser: the date, your last moves and the day you did them (for 14 days), up to 14 recent sessions, return visits, what was sore (until you say it is better), what was in the way last time (such as office clothes), your health answers and their date, whether you are resting and until when, and your coach, pace and language. The profile page lets people sharing a browser keep separate memories. These profiles do not sync across devices. "Forget everything" clears the current profile's memory, except that a part or a day resting today stays resting until that is over.

## How listening works

- The browser sends sound to our small server, which passes it to Sarvam Saaras. The key stays on the server. Neither sound nor words are saved or logged by us.
- To protect the Sarvam credits, each visitor gets 2 hours of listening a day and everyone together gets 10 hours. Once half of that is used, a visitor who has had 20 minutes cannot start again, but a session that has begun goes on, also when the connection is lost for up to a minute. Only a visitor's own 2 hours, or everyone's 10, can end in the middle of a session, and then the coach pauses and says so. Each of planning and reply interpretation is limited too: 200 a day and 20 a minute for each visitor, 4 at the same time, and 1000 a day in all. One session can listen for 15 minutes. 10 people can be heard at once, of whom 6 from one address, and a visitor can turn the mic on 20 times a minute. After that the buttons still work. To count this, the server keeps visitors' internet addresses in memory only. The count starts again at midnight in India and whenever the server restarts.
- Language maintenance and review status: [docs/LANGUAGES.md](docs/LANGUAGES.md).
- Saaras uses dedicated Bengali, Telugu, Gujarati and Marathi modes, and Hindi mode for Hindi and English. Hindi mode writes English in Hindi letters, so "stop" arrives as "स्टॉप".
- [public/words.js](public/words.js) matches the words while you are still speaking. Stop, pain and danger never wait for a model.
- If the mic is lost during a session, the coach pauses and says why, because "stop" would not be heard. It keeps trying to reconnect until you tap Resume, which goes on without the mic. This also covers a server or Saaras that stops answering while the connection stays open, and sound that is stuck on a slow network.
- Five questions have recorded answers: am I doing it right, why this move, how do I do it, say that again, and what's next. The count then goes on where it was.
- During a session, sentences our word lists do not know go to Sarvam 105B, unless they are identified as playback echo or counting. A context-aware interpreter understands natural requests, questions, equipment replies and completed posture confirmations; a separate limits extractor points at words such as "I need to sit". [public/change.js](public/change.js) then decides what to change. The coach's own voice comes back through the mic, so [public/echo.json](public/echo.json) lists every word it says in a session, as Saaras hears it, as an additional transcript fallback. Detected user speech is not discarded just because it shares words with the coach.

Roz Thoda is general fitness guidance, not medical advice.

Natural replies are interpreted through `/interpret` using the current screen, question, remembered sore area and required posture. [public/replies.js](public/replies.js) defines the allowed actions and validates evidence on both server and browser; [conversation.mjs](conversation.mjs) calls the existing Sarvam conversation model. Local safety detection still runs first. Readiness never skips the symptom question, and continuation after a leg-pain unloading prompt requires completed sitting, not a promise to sit. Unclear replies keep the question active, and pending interpretations are cancelled by new speech, microphone closure, buttons or navigation. The endpoint uses the same request protections and per-endpoint budgets as `/plan`. No new credentials are needed.

## Continuous listening and interruption

The microphone stream stays connected across the active voice flow, including safety questions, constraints, remembered pain, planning, exercise, recovery, help and profile screens. Prompt playback no longer stops the capture tracks or reconnects STT. Mute, finishing/returning home and leaving the page release capture. Medical eligibility and doctor restrictions still require the explicit on-screen choices.

[public/speech-detector.js](public/speech-detector.js) measures local microphone activity and coach echo in the AudioWorklet. [public/speech-gate.js](public/speech-gate.js) requires a confident Saaras speech-start event (at least 0.75) together with local residual activity before interrupting on audio alone. Volume changes, fan noise and taps cannot interrupt just because the microphone is active. Browser echo cancellation and a second input containing the actual coach playback help reject delayed speaker echo. Every audio frame still reaches recognition, and transcribed commands/safety reports interrupt independently of this early gate, including when a speech-start event is missing. The reference comes from both prompt audio and scheduled counting/instructions; it is not sent as an extra microphone channel to Sarvam. [public/voice-echo.js](public/voice-echo.js) provides scoped transcript filtering, including the safety question and whole-prompt/user overlaps.

An interruption cancels the rest of the spoken prompt and holds the exercise clock. Handled ordinary questions/adaptations can continue from that position after the user finishes. Stop, pain, urgent symptoms, an unclear detected user turn, or loss of listening keep the session paused or end it according to the existing rules. A late answer cannot release a newer hold. STT reconnection and language changes preserve the same microphone track. Backgrounding pauses exercise, and the browser/OS may suspend audio; returning does not automatically resume motion.

Regression checks include signal-level delayed echo plus overlapping speech, a real browser AudioWorklet, continuous capture counts, prompt interruption, rapid successive turns, delayed semantic answers, mute/unmute, language switching and safety priority. Speakerphone acoustics and device permissions remain dependent on the browser and hardware; these tests do not replace testing on the user's devices.
