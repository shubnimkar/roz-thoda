# Roz Thoda

"A little every day." A hands-free voice fitness coach in English, Hindi and Marathi.

Most fitness apps ask your goal. This one asks what's in the way: no time, no mood, the wrong clothes, a sore knee. Then it finds the few minutes that still fit.

**Try it:** https://roz-thoda.onrender.com. It sleeps when nobody uses it, so the first visit can take about a minute. Allow the microphone to talk to it, or tap instead.

![Three screens of the app: it asks what is in the way today, shows a plan for a sore leg and office clothes, and counts a neck turn aloud](docs/screens.png)

Say what's in the way today, and it builds a short session from 8 moves and tells you why it chose them. It remembers what was sore last time and asks how it is. Sessions run in three languages, with a choice of two coaches and two paces, or with no voice at all. It listens while it coaches: say "stop", "रुको", "जरा हळू", "my knee hurts" or "चक्कर आ रहा है" and it reacts. Life can get in the way halfway too: say "थक गया", "two minutes left" or "the baby is asleep", and it changes the rest of the session at once and tells you what changed. In Hindi and Marathi it also shows the words it heard. The end shows the moves you did and what it rested.

**Status:** working and online, still being improved. A fluent speaker has checked the Hindi and Marathi. No physiotherapist or doctor has checked the moves yet. See [PLAN.md](PLAN.md) and [SAFETY.md](SAFETY.md).

## Setup

You need Node 22.9 or newer and a Sarvam API key.

1. Run `npm install`.
2. Create a file named `.env` containing `SARVAM_API_KEY=your-key`. Git ignores it. Without a key the app cannot listen, but every choice can be tapped.
3. Run `npm start` and open http://localhost:3000.

To put it online, [render.yaml](render.yaml) holds the settings for a free [Render](https://render.com) service. Render asks for `SARVAM_API_KEY` when you create it.

`npm test` runs the tests. `npm run check` checks the coach's lines, and `npm run voices` records any that are missing. After changing a recording, run `node --env-file=.env scripts/make-echo.mjs` (needs ffmpeg), so the app still knows its own voice.

## How it picks a session

1. Sarvam Saaras turns your answer into text.
2. Sarvam 105B points at the words that matter, such as "five minutes" or "office clothes" ([plan.mjs](plan.mjs)).
3. Our code checks that you really said those words, then picks moves that fit every limit ([public/planner.js](public/planner.js)). Pain words are matched by our own code, whatever the model says. The model may add a sore place our code missed, but can never remove one.
4. It only shows reasons that are true for this session. Your own words are shown beside it. English is heard in Hindi letters, so Sarvam's transliteration puts it back into English spelling.
5. Sarvam Bulbul is the coach's voice in all three languages. The lines are recorded ahead with [scripts/make-voices.mjs](scripts/make-voices.mjs), so they play without delay.

`node --env-file=.env scripts/try-plans.mjs` tries about 80 phrases against the live model.

What it remembers stays in your browser: the date, your last moves, what was sore, the result of the health check, whether today is a rest day, and your coach, pace and language.

## How listening works

- The browser sends sound to our small server, which passes it to Sarvam Saaras. The key stays on the server. Neither sound nor words are saved or logged by us.
- To protect the Sarvam credits, each visitor gets 2 hours of listening a day and everyone together gets 10 hours. One session can listen for 15 minutes, and 10 people can be heard at once. After that the buttons still work. To count this, the server keeps visitors' internet addresses in memory only. The count starts again every day and whenever the server restarts.
- Saaras listens in Marathi mode for Marathi, and in Hindi mode for Hindi and English. Hindi mode writes English in Hindi letters, so "stop" arrives as "स्टॉप".
- [public/words.js](public/words.js) matches the words while you are still speaking. Stop, pain and danger never wait for a model.
- During a session, anything our word lists do not know goes to Sarvam 105B, which points at words such as "I need to sit". [public/change.js](public/change.js) then decides what to change. The coach's own voice comes back through the mic, so [public/echo.json](public/echo.json) lists every word it says, as Saaras hears it, and those are ignored.

Roz Thoda is general fitness guidance, not medical advice.
