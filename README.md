# Roz Thoda

"A little every day." A hands-free voice fitness coach in English and Hindi.

Most fitness apps ask your goal. This one asks what's in the way: no time, no mood, the wrong clothes, a sore knee. Then it finds the few minutes that still fit.

**Status:** early build. So far the repo holds the coach's lines and the script that records them with Sarvam Bulbul. See [PLAN.md](PLAN.md).

## Setup

You need Node 22 or newer and a Sarvam API key.

1. Create a file named `.env` containing `SARVAM_API_KEY=your-key`. Git ignores it.
2. Run `npm run check` to check the lines.
3. Run `npm run voices` to record any missing lines into `public/voice`.

There is nothing to install.

Roz Thoda is general fitness guidance, not medical advice.
