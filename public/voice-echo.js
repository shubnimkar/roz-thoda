import { plain, understand } from './words.js';

// These are playback spellings, not accepted user commands. English Saaras output
// is often Devanagari. Acoustic playback reference is the primary echo defence.
const HEARD = {
  safety_check: ['एनी चेस्ट पेन डिजीनेस ट्रबल ब्रीदिंग ऑर फीलिंग इल टुडे', 'एनी चेस्ट पेन डिजिनेस ट्रबल ब्रीदिंग और फीलिंग इल टुडे'],
  ask: ['व्हाट्स इन द वे टुडे', 'वॉट्स इन द वे टुडे'],
  plan: ['हियर इज व्हाट फिट्स टुडे'],
  retry: ['आई डिडन्ट गेट दैट से इट अनदर वे ऑर टैप व्हाट फिट्स'],
  which_part: ['व्हिच पार्ट हर्ट्स', 'विच पार्ट हर्ट्स'],
  safety_ok: ['ओके नन ऑफ दोज टुडे'],
};
export function playbackEcho(text, records, { human = false, echo = false } = {}) {
  if (human || !plain(text) || !records.length) return false;
  const heard = plain(text);
  const words = heard.split(' ');
  const urgent = ['danger', 'dizzy', 'sick', 'pain', 'stop'].includes(understand(text).kind);
  if (urgent && words.length <= 2 && !echo) return false;
  if (echo) {
    const compatible = records.some(({ key, text: line, lang }) => [line, ...(lang === 'en' ? HEARD[key] ?? [] : [])].some((variant) => {
      const known = new Set(plain(variant).split(' '));
      return words.every((word) => known.has(word));
    }));
    // Even an echo-heavy frame must not hide new safety words outside playback.
    if (!urgent || compatible) return true;
  }
  // One word can be an important answer ("no", "chest", "stop"). Never discard
  // it on a text match alone; it needs the actual acoustic echo evidence above.
  if (words.length < 2) {
    return ['नहीं', 'नही', 'नाही'].includes(heard) && records.some((record) => record.key === 'safety_check' && (record.until === Infinity || Number.isFinite(record.until)) && plain(record.text).split(' ').includes(heard));
  }
  return records.some(({ key, text: line, lang }) => [line, ...(lang === 'en' ? HEARD[key] ?? [] : [])].some((variant) => {
    const expected = plain(variant);
    if (` ${expected} `.includes(` ${heard} `)) return true;
    const known = new Set(expected.split(' '));
    return words.length >= 5 && words.filter((w) => known.has(w)).length / words.length >= 0.85;
  }));
}

// Counting along (or a delayed count transcript) is not a new conversational
// turn. Keep "one minute", "two left?" and symptom/stop phrases available.
export const countingEcho = (text) => /^(?:(?:[0-9૦-૯০-৯౦-౯]+|એક|બે|ત્રણ|ચાર|પાંચ|છ|સાત|આઠ|નવ|દસ|এক|দুই|তিন|চার|পাঁচ|ছয়|সাত|আট|নয়|দশ|ఒకటి|రెండు|మూడు|నాలుగు|ఐదు|ఆరు|ఏడు|ఎనిమిది|తొమ్మిది|పది|one|two|three|four|five|six|seven|eight|nine|ten|वन|टू|थ्री|फोर|फाइव|सिक्स|सेवन|एट|नाइन|टेन|एक|दो|तीन|चार|पांच|छह|दोन|पाच|सहा)(?: |$))+$/.test(plain(text));

// If STT combines a whole spoken prompt with the user's answer, remove only the
// complete known prompt. Never strip a lone symptom or an ambiguous short prefix.
export function withoutPlayback(text, records) {
  let rest = ` ${plain(text)} `;
  for (const { key, text: line, lang } of records) {
    for (const variant of [line, ...(lang === 'en' ? HEARD[key] ?? [] : [])]) {
      const phrase = plain(variant);
      if (phrase.split(' ').length >= 4) rest = rest.replaceAll(` ${phrase} `, ' ');
    }
  }
  return rest.trim() === plain(text) ? text : rest.trim();
}
