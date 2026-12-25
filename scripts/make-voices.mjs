// Records the coach's lines with Sarvam Bulbul.
//   npm run check     check lines.json, no API call
//   npm run samples   record a short script in each candidate voice
//   npm run voices    record every line into public/voice
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { understand } from '../public/words.js';

const lines = JSON.parse(readFileSync(new URL('../public/lines.json', import.meta.url), 'utf8'));
const LANGS = { en: 'en-IN', hi: 'hi-IN' };
const VOICE = { en: 'aparna_en_companion', hi: 'aparna_hi_customer' };
const CANDIDATES = {
  aparna: VOICE,
  simran: { en: 'simran_enhi_companion', hi: 'simran_enhi_companion' },
  shubh: { en: 'shubh_hi_customer', hi: 'shubh_hi_customer' },
};
const SAMPLE = ['ask', 'hold_chair', 'n1', 'n2', 'n3', 'n4', 'n5', 'done', 'rest_day'];

// The mic is open while lines play, so the coach must never say anything the app would act on.
// Lines marked micOff are the exception: the app must close the mic before playing them.
const ACTS = ['danger', 'dizzy', 'pain', 'stop'];

for (const [key, line] of Object.entries(lines)) {
  for (const lang of Object.keys(LANGS)) {
    if (!line[lang]) throw new Error(`${key} has no ${lang} text`);
    if (!line.micOff && ACTS.includes(understand(line[lang]).kind)) throw new Error(`${key} (${lang}) contains a stop or pain word`);
  }
}

async function speak(text, lang, speaker, file) {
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
} else if (mode === 'samples') {
  for (const [name, voice] of Object.entries(CANDIDATES))
    for (const lang of Object.keys(LANGS))
      await speak(SAMPLE.map((key) => lines[key][lang]).join('\n'), lang, voice[lang], `samples/${name}-${lang}.mp3`);
} else if (mode === 'all') {
  for (const [key, line] of Object.entries(lines))
    for (const lang of Object.keys(LANGS)) {
      const file = `public/voice/${lang}/${key}.mp3`;
      // shortcut: an edited line keeps its old recording, delete its mp3 to record it again
      if (!existsSync(file)) await speak(line[lang], lang, VOICE[lang], file);
    }
} else {
  console.error('Use: check, samples or all');
  process.exitCode = 1;
}
