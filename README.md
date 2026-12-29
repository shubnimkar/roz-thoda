# Roz Thoda

> *A little every day.* A hands-free voice fitness coach in English, Hindi, Marathi, Bengali, Telugu and Gujarati.

Most fitness apps ask for your goal. Roz Thoda asks what is in the way (no time, no mood, the wrong clothes, a sore knee) and then finds the few minutes of movement that still fit.

**[Try the live app](https://roz-thoda.onrender.com)** · [Watch the demo](docs/demo.mp4) · [Exercise gallery](https://roz-thoda.onrender.com/mockups/exercise-gallery.html) · [Privacy](https://roz-thoda.onrender.com/privacy.html) · [Terms](https://roz-thoda.onrender.com/terms.html)

Allow the microphone to talk to it, or tap instead.

> [!IMPORTANT]
> Roz Thoda is general fitness guidance for adults, not medical advice. It cannot see you, check your form or detect a fall. **No doctor or physiotherapist has checked the moves or safety rules.**

| Home | Your plan | While moving |
| --- | --- | --- |
| ![Home screen: what is in the way today?](docs/home-painted.png) | ![Plan screen with illustrated exercise cards](docs/plan-painted.png) | ![Exercise screen with Stop, Something hurts and Next exercise buttons](docs/moving-painted.png) |

## Contents

[Features](#features) · [Project status](#project-status) · [Quick start](#quick-start) · [Commands](#commands) · [Architecture](#architecture) · [Voice and interruption](#voice-and-interruption) · [Safety](#safety) · [Privacy](#privacy) · [Usage limits](#usage-limits) · [Deployment](#deployment) · [Documentation](#documentation)

## Features

- **Starts from your day.** Say or tap what is in the way. It builds a short session from 24 exercises (plus a standing neck-turn variant for when there is no chair) and tells you why it chose them.
- **Shows each movement.** Two coaches, Aparna and Shubh, demonstrate every move in four illustrated poses: seated, supported, standing and wall exercises.
- **Listens while you move.** Say "stop", "रुको" or "जरा हळू" and it reacts. Say "थक गया", "two minutes left" or "the baby is asleep" and it changes the rest of the session, then tells you what changed.
- **Answers questions.** Ask if you are doing it right, why this move, how to do it, what was just said or what comes next.
- **Keeps you oriented.** A Next exercise button skips ahead, and a countdown with the next move's name shows while you stand up or walk over.
- **Takes pain seriously.** "My knee hurts" stops the move and rests that leg. "चक्कर आ रहा है" ends the session.
- **Remembers a little.** It asks your name once and shows it on screen, shows what is resting and asks about a sore part before choosing again. Shared devices can keep separate local profiles.
- **Installs like an app.** Where the browser supports it there is an Install button, and iPhone shows how to add it from Share. After a first visit it opens without internet; listening and planning from your words still need the server, and pictures and voice clips are kept only once fetched.
- **Has a front page on computers.** A desktop browser opens [welcome.html](public/welcome.html) first; phones and the installed app go straight to the coach, and `/?app` always does.
- **Works your way.** Six languages, two coaches, two paces, with or without sound. The main choices have buttons, so it also works without a microphone.

## Project status

Working and live.

| Area | State |
| --- | --- |
| English, Hindi, Marathi | Hindi and Marathi lines checked by a fluent speaker |
| Bengali, Telugu, Gujarati | Translated screens, recorded voices and automated checks; **fluent-speaker review pending** |
| Clinical review | **None yet** |
| Real devices | Speakerphone acoustics and permissions vary by browser and hardware; automated checks do not replace testing on your own |

## Quick start

**Requirements:** Node.js 22 (22.9 or later) and a [Sarvam AI](https://www.sarvam.ai) API key. The browser checks also need Google Chrome.

```bash
npm install
```

Create a `.env` file (ignored by Git):

```
SARVAM_API_KEY=your-key
```

```bash
npm start
```

Open http://localhost:3000. Without a key the app cannot listen, but every choice can still be tapped.

## Commands

| Command | What it does |
| --- | --- |
| `npm start` | Serve the app on port 3000 (override with `PORT`) |
| `npm test` | Unit and integration tests |
| `npm run check` | Check the coach's lines in all languages (no API calls) |
| `npm run browser` | Drive the real app in Chrome with a fake microphone and no key |
| `npm run voices` | Record missing lines and refresh clip durations (needs `ffprobe`; uses API credit) |
| `node --env-file=.env scripts/make-echo.mjs` | Relearn the coach's own voice after changing a recording (needs `ffmpeg`; uses API credit) |
| `node --env-file=.env scripts/try-plans.mjs` | Try about 80 phrases against the live model (uses API credit) |
| `node --env-file=.env scripts/gen-art.mjs` | Paint missing coach pictures (needs `GEMINI_API_KEY`; costs money) |
| `node scripts/make-art.mjs` | Publish reviewed pictures to `public/art` (needs `cwebp`) |

GitHub Actions runs `npm test`, `npm run check` and `npm run browser` on every push and pull request.

## Architecture

A small Node server and a plain JavaScript front end with no build step. The only runtime dependency is [`ws`](https://github.com/websockets/ws).

```mermaid
flowchart LR
  B[Browser<br/>UI, safety words, planner] -- audio --> S[Node server<br/>key, limits]
  S -- audio --> STT[Sarvam Saaras<br/>speech to text]
  B -- text --> S
  S -- text --> LLM[Sarvam 105B<br/>points at your words]
  TTS[Sarvam Bulbul] -. recorded ahead .-> B
```

**How a session is chosen:**

1. Saaras turns your answer into text.
2. Sarvam 105B points at the words that matter, such as "five minutes" or "office clothes".
3. Our code checks that you really said them, then picks moves that fit every limit. **The model never picks a move.**
4. Only reasons that are true for this session are shown, with your own words beside them.
5. Coach lines are recorded ahead with Bulbul, so they play without delay.

| Path | Responsibility |
| --- | --- |
| [server.mjs](server.mjs) | Static files, security headers, routing |
| [listen.mjs](listen.mjs) | WebSocket relay to speech recognition, listening limits |
| [plan.mjs](plan.mjs) | `/plan` and `/interpret`, request limits, grounding model answers |
| [conversation.mjs](conversation.mjs) | Context-aware reading of natural replies |
| [public/app.js](public/app.js) | Screens and session flow |
| [public/planner.js](public/planner.js) | Deterministic move selection |
| [public/words.js](public/words.js), [public/safety.js](public/safety.js) | Local stop, pain and danger detection; exclusions |
| [public/change.js](public/change.js), [public/replies.js](public/replies.js) | Mid-session changes and allowed actions |
| [public/coach.js](public/coach.js) | Exercise catalogue and timeline |
| [public/sw.js](public/sw.js) | Offline copy; asks the network first, so a new deploy is not held back |
| `public/speech-*.js`, [public/voice-echo.js](public/voice-echo.js) | Activity detection, interruption and echo filtering |
| `test/`, `checks/` | Node tests and browser checks |

## Voice and interruption

- The microphone stream stays open across the voice flow, so you can speak over the coach. **Mute mic**, finishing or leaving the page releases it.
- [public/words.js](public/words.js) matches words while you are still speaking. Stop, pain and danger never wait for a model.
- Noise alone does not interrupt: early interruption needs both local voice activity and a confident speech-start from Saaras. The coach's own playback is filtered out.
- An interruption holds the exercise clock. A late answer cannot release a newer hold, and returning to a backgrounded page never resumes movement by itself.
- If the mic is lost during a session, the coach pauses and says why, because "stop" would not be heard.
- Sentences the local word lists do not know go to Sarvam 105B. Its answer must quote your words and is validated by both server and browser.
- Saaras uses Hindi mode for Hindi and English (so "stop" may arrive as "स्टॉप"), and dedicated modes for the other four languages.

More detail: [noise and interruptions](docs/NOISE-INTERRUPTIONS.md) and [SAFETY.md](SAFETY.md).

## Safety

Safety decisions are fixed rules in code, documented in **[SAFETY.md](SAFETY.md)** with their sources, and marked where they are our own cautious choice.

- A health screen before the first session, and a symptom check before every session.
- Chest pain, breathing trouble and other urgent signs end the session and show **Call 112**.
- Sore areas exclude every move that uses them. The model may add a sore place but can never remove one.
- A change made mid-session can only make it easier, shorter or quieter.

## Privacy

- **No account.** Your name, coach, pace, language, health answers, sore areas and recent sessions stay in your browser storage. Profiles do not sync across devices.
- **Retention:** last moves are kept for 14 days and up to 14 recent sessions are listed. A sore part is kept until you say it is better.
- **Voice mode** sends microphone audio through our server to Sarvam AI. Recognised words may also be sent to Sarvam to understand and adapt the session.
- **The server does not save or log** audio or transcripts. The API key never reaches the browser. Sarvam processes data under its [own policy](https://www.sarvam.ai/privacy-policy).
- **Visitor addresses** are held in memory only, to enforce usage limits.
- The app loads fonts from Google Fonts.
- **Forget everything** on the profile page clears the current profile. A part or day already resting stays resting until that is over.

Full text: [Privacy Policy](https://roz-thoda.onrender.com/privacy.html) · [Terms of Use](https://roz-thoda.onrender.com/terms.html).

## Usage limits

These protect the API credit. Counts are kept in memory and reset at midnight in India or on server restart. Buttons keep working after a limit is reached.

| Limit | Value |
| --- | --- |
| Listening per visitor | 2 hours a day |
| Listening, everyone | 10 hours a day |
| After half the shared time is used | A visitor with 20+ minutes cannot start a new session (running ones continue, including a reconnect within a minute) |
| One listening connection | 15 minutes |
| Heard at once | 10 people, at most 6 from one address |
| Mic turned on | 20 times a minute per visitor |
| Planning and reply interpretation (each) | 200 a day and 20 a minute per visitor, 4 at once; 10 at once and 1000 a day in all |

## Deployment

[render.yaml](render.yaml) describes a paid [Render](https://render.com) web service in Singapore. Render asks for `SARVAM_API_KEY` when you create it. `plan: free` also works, but the service sleeps when idle.

The server listens on `127.0.0.1` unless it detects Render, and it takes visitor addresses from Render's proxy header there. Hosting elsewhere needs a change to both (see [server.mjs](server.mjs) and [listen.mjs](listen.mjs)).

## Documentation

| Document | Contents |
| --- | --- |
| [SAFETY.md](SAFETY.md) | Safety rules, move table and sources |
| [docs/LANGUAGES.md](docs/LANGUAGES.md) | Language maintenance and review status |
| [docs/NOISE-INTERRUPTIONS.md](docs/NOISE-INTERRUPTIONS.md) | Noise handling |
| [docs/exercise-voice-and-art.md](docs/exercise-voice-and-art.md) | Spoken lines and illustrated positions |
| [docs/art-prompts.md](docs/art-prompts.md) | Prompts for the coach artwork |
| [docs/EXERCISE-EXPANSION.md](docs/EXERCISE-EXPANSION.md) | Plan for the 24-exercise catalogue |
