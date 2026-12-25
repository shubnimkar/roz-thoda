# Roz Thoda

"A little every day." A hands-free voice fitness coach in English and Hindi.

Most fitness apps ask your goal. This one asks what's in the way: no time, no mood, the wrong clothes, a sore knee. Then it finds the few minutes that still fit.

**Status:** early build. A two-minute session with 3 moves runs in English and Hindi. It asks the health questions in [SAFETY.md](SAFETY.md) first, and it has Stop, "Something hurts" and Help buttons. It does not listen yet. See [PLAN.md](PLAN.md).

## Setup

You need Node 22 or newer. There is nothing to install.

1. Run `npm start` and open http://localhost:3000.
2. Run `npm test` to check the coach's timing and lines.

The voice clips are already in the repo. To record new ones, create a file named `.env` containing `SARVAM_API_KEY=your-key` (git ignores it) and run `npm run voices`.

Roz Thoda is general fitness guidance, not medical advice.
