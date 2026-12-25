# Roz Thoda

"A little every day." A hands-free voice fitness coach in English, Hindi and Marathi.

Most fitness apps ask your goal. This one asks what's in the way: no time, no mood, the wrong clothes, a sore knee. Then it finds the few minutes that still fit.

**Status:** early build. A two-minute session with 3 moves runs in three languages, with a choice of two coaches and two paces. It listens while it coaches: say "stop", "रुको", "जरा हळू", "my knee hurts" or "चक्कर आ रहा है" and it reacts, and every spoken command also has a button. It does not choose moves from what you say yet. The Marathi has not been checked by a fluent speaker yet. See [PLAN.md](PLAN.md) and [SAFETY.md](SAFETY.md).

## Setup

You need Node 22.9 or newer and a Sarvam API key.

1. Run `npm install`.
2. Create a file named `.env` containing `SARVAM_API_KEY=your-key`. Git ignores it. Without a key, everything except listening works.
3. Run `npm start` and open http://localhost:3000.

To put it online, [render.yaml](render.yaml) holds the settings for a free [Render](https://render.com) service. Render asks for `SARVAM_API_KEY` when you create it.

`npm test` runs the checks. `npm run voices` records any missing voice lines.

## How listening works

- The browser sends sound to our small server, which passes it to Sarvam Saaras. The key stays on the server. Neither sound nor words are saved or logged by us.
- To protect the Sarvam credits, each visitor gets 45 minutes of listening a day and everyone together gets 10 hours. After that the buttons still work. To count this, the server keeps visitors' internet addresses in memory only. The count starts again every day and whenever the server restarts.
- Saaras listens in Marathi mode for Marathi, and in Hindi mode for Hindi and English. Hindi mode writes English in Hindi letters, so "stop" arrives as "स्टॉप".
- [public/words.js](public/words.js) matches the words while you are still speaking. No AI model makes a safety decision.

Roz Thoda is general fitness guidance, not medical advice.
