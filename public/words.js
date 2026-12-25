// Turns heard words into one of a few meanings. Plain matching, never a model.
// Saaras listens in Hindi mode, where English arrives in Hindi letters: "stop" is स्टॉप, "my knee hurts" is माय नी हर्ट्स.
// माइनी and नी हट are "my knee" and "knee hurt" half heard over the coach's voice.
// Too careful is fine here: a wrong pause costs one tap, a missed one could hurt someone.

// "प*" matches the start of a word, "प" the whole word, "प फ" two words in a row
const matcher = (list) => new RegExp(list.trim().split(/\s*,\s*/).map((w) => `(?<=^| )${w.endsWith('*') ? w.slice(0, -1) : `${w}(?= |$)`}`).join('|'));

const CHEST = matcher('सीना, सीने*, छाती*, चेस्ट*, chest*, हार्ट अटैक, heart attack');
const DANGER = matcher('सांस*, ब्रीद*, ब्रेथ*, breath*, दम घुट*, बेहोश*, फेंट*, faint*, गिर ग*, गिर पड*, फेल डाउन, fell, fallen, सुन्न*, नंब*, numb*, लकवा*, हेल्प*, help*, मदद*, बचाओ, एंबुलेंस*, एम्बुलेंस*, ambulance*');
const DIZZY = matcher('चक्कर*, डिजी*, डिज, dizz*, सिर घूम*, लाइट हेड*, light head*, lightheaded*');
const PAIN = matcher('दर्द*, दुख*, हर्ट*, hurt*, पेन, pain*, सोर, sore*, ache*, aching, मोच*, चोट*, तकलीफ*, खिंच*, नी हर*, नी हट*, माइनी ह*');
const STOP = matcher('रुक*, रोक*, रूक*, ठहर*, स्टॉप*, स्टाप*, stop*, पॉज*, pause*, वेट, wait, बस करो, बस कीजिए');
const RESUME = matcher('शुरू*, चलो, चलिए, रिज्यूम*, resume*, कंटिन्यू*, continue*, स्टार्ट*, start*');
const SEATED = matcher('बैठ ग*, बैठा हूं, बैठी हूं, सीटेड, seated, सिटिंग, sitting');
const PLACES = {
  leg: matcher('घुटना*, घुटने*, घुटनों*, नी, नीज, माइनी, knee*, कूल्ह*, हिप*, hip*, पैर*, टांग*, लेग*, leg*, जांघ*, थाई*, thigh*, पिंडली*, काफ, calf, टखन*, एंकल*, ankle*, पंजा, पंजे*, एडी*, फुट, foot, feet'),
  arm: matcher('हाथ*, कंध*, बांह*, बाजू*, कोहनी*, कलाई*, शोल्डर*, shoulder*, आर्म*, arm, arms, एल्बो*, elbow*, रिस्ट*, wrist*'),
  neck: matcher('गर्दन*, नेक, neck'),
  back: matcher('पीठ*, कमर*, बैक, back'),
};

// Spelling differences that do not change the word: the dot under letters, and ँ against ं
export const plain = (text) => text.normalize('NFC').toLowerCase().replace(/\u093c/g, '').replace(/ँ/g, 'ं').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();

// { kind, place }, the most serious meaning first. kind is null when nothing matters.
export function understand(heard) {
  const text = plain(heard);
  const place = Object.keys(PLACES).find((p) => PLACES[p].test(text)) ?? null;
  const pain = PAIN.test(text);
  const kind = CHEST.test(text) || DANGER.test(text) || (pain && /(^| )(दिल|heart)( |$)/.test(text)) ? 'danger'
    : DIZZY.test(text) ? 'dizzy'
    : pain ? 'pain'
    : STOP.test(text) || text === 'बस' ? 'stop'
    : SEATED.test(text) ? 'seated'
    : RESUME.test(text) ? 'resume'
    : null;
  return { kind, place };
}
