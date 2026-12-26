// Records the coach's lines with Sarvam Bulbul.
//   npm run check     check lines.json, no API call
//   npm run voices    record every missing line into public/voice
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { understand } from '../public/words.js';

const lines = JSON.parse(readFileSync(new URL('../public/lines.json', import.meta.url), 'utf8'));
const LANGS = { en: 'en-IN', hi: 'hi-IN', mr: 'mr-IN' };
// Marathi uses voices made for Marathi, so there the coaches are other speakers under the same names
const VOICES = {
  aparna: { en: 'aparna_en_companion', hi: 'aparna_hi_customer', mr: 'ishita_mr_conversational' },
  shubh: { en: 'shubh_enhi_companion', hi: 'shubh_hi_customer', mr: 'nilesh_mr_conversation' },
};

// The mic is open while lines play, so the coach must never say anything the app would act on.
// Lines marked micOff are the exception: the app must close the mic before playing them.
// "Okay, slower" may trigger slower: by then we are already slow, and that does nothing.
const ACTS = ['danger', 'dizzy', 'sick', 'pain', 'stop', 'slower'];

for (const [key, line] of Object.entries(lines)) {
  for (const lang of Object.keys(LANGS)) {
    if (!line[lang]) throw new Error(`${key} has no ${lang} text`);
    const { kind } = understand(line[lang]);
    if (!line.micOff && ACTS.includes(kind) && kind !== key) throw new Error(`${key} (${lang}) contains a word the app acts on: ${kind}`);
  }
}

async function speak(text, lang, speaker, file, tries = 6) {
  const res = await fetch('https://api.sarvam.ai/text-to-speech', {
    method: 'POST',
    headers: { 'api-subscription-key': process.env.SARVAM_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'bulbul:v4-flash',
      text,
      language_code: LANGS[lang],
      speaker,
      pace: 0.9,
      speech_sample_rate: 24000,
      output_audio_codec: 'mp3',
    }),
    signal: AbortSignal.timeout(60_000),
  });
  if (res.status === 429 && tries) {
    await new Promise((r) => setTimeout(r, 5000));
    return speak(text, lang, speaker, file, tries - 1);
  }
  if (!res.ok) throw new Error(`Sarvam ${res.status}: ${await res.text()}`);
  const { audios } = await res.json();
  if (!audios?.[0]) throw new Error(`Sarvam returned no audio for "${text}"`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, Buffer.from(audios[0], 'base64'));
  console.log(file);
}

const mode = process.argv[2];
if (mode === 'check') {
  console.log(`${Object.keys(lines).length} lines OK in ${Object.keys(LANGS).join(' and ')}`);
} else if (!process.env.SARVAM_API_KEY) {
  console.error('SARVAM_API_KEY is empty. Add it to .env');
  process.exitCode = 1;
} else if (mode === 'all') {
  const jobs = [];
  for (const [coach, voice] of Object.entries(VOICES))
    for (const [key, line] of Object.entries(lines))
      for (const lang of Object.keys(LANGS)) {
        const file = `public/voice/${coach}/${lang}/${key}.mp3`;
        // shortcut: an edited line keeps its old recording, delete its mp3 to record it again
        if (!existsSync(file)) jobs.push([line[lang], lang, voice[lang], file]);
      }
  await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) await speak(...jobs.shift()); }));
} else {
  console.error('Use: check or all');
  process.exitCode = 1;
}
