// Shared conversation contract. Models interpret replies; code owns permissions and safety.
import { plain, understand, safetyAnswer, isGo, feeling, wants, isNothing, places, isElsewhere } from './words.js';

export const SCREENS = ['check', 'followup', 'ask', 'plan', 'moving', 'paused', 'where', 'eased'];
const SESSION = ['stop', 'slower', 'repeat', 'how', 'why', 'right', 'next', 'count', 'skip', 'undo', 'finish', 'change'];
const HEALTH = ['danger', 'dizzy', 'ill', 'pain_leg', 'pain_arm', 'pain_back', 'pain_neck', 'pain_unknown', 'pain_elsewhere'];
export function actionsFor(c) {
  const actions = ['clarify', ...HEALTH];
  if (c.screen === 'check') return ['clarify', 'danger', 'dizzy', 'ill', 'safety_clear'];
  if (c.screen === 'followup') return [...actions, 'better', 'sore', 'repeat'];
  if (c.screen === 'ask') return [...actions, 'no_limits', 'change', 'repeat'];
  if (c.screen === 'plan') return [...actions, ...(c.hasMoves ? ['start'] : ['chair_available']), 'change', 'repeat'];
  if (c.screen === 'where') return [...actions, 'undo', 'repeat'];
  if (c.screen === 'eased') return [...actions, 'finish', 'repeat', ...(c.hasMoves ? [c.needsSeat ? 'seat_confirmed' : 'start'] : [])];
  return [...actions, ...SESSION, ...(c.screen === 'paused' ? ['start'] : ['arrived'])];
}

// Context is data, never a client-supplied instruction or list of allowed actions.
export function contextOf(value) {
  if (!value || !SCREENS.includes(value.screen)) return null;
  return {
    screen: value.screen,
    prompt: typeof value.prompt === 'string' ? value.prompt.slice(0, 300) : '',
    place: ['leg', 'arm', 'back', 'neck'].includes(value.place) ? value.place : null,
    needsSeat: value.needsSeat === true,
    hasMoves: value.hasMoves === true,
    target: ['seat', 'chair', 'wall', 'stand'].includes(value.target) ? value.target : null,
  };
}

// Strip only explicit, scoped denials at the pre-session check. "No chest pain, but
// I am dizzy" still contains dizziness. During exercise the urgent parser is unchanged.
export function safetyMeaning(heard, final = true) {
  const text = plain(heard)
    .replace(/\b(?:no|without|don t have|do not have|haven t got|have not got) (?:any )?(?:chest pain|dizziness|dizzy spells|trouble breathing|breathing problems|breathlessness)\b/g, ' ')
    .replace(/(?:^| )(?:नो|नोप|डोंट हैव|डू नॉट हैव) (?:एनी )?(?:चेस्ट पेन|डिजीनेस|डिज़ीनेस|ट्रबल ब्रीदिंग|ब्रीदिंग प्रॉब्लम्स|ब्रेथलेसनेस)(?= |$)/g, ' ')
    .replace(/(?:सीने में दर्द|छाती में दर्द|चक्कर|सांस (?:लेने में )?(?:तकलीफ|दिक्कत)) नहीं(?: है)?|(?:छातीत दुखत|चक्कर येत|श्वासाचा त्रास) नाही/g, ' ')
    .replace(/कोई (?:तकलीफ|लक्षण) नहीं(?: है)?|(?:कसलाच|कसलीच|काहीच) (?:त्रास|लक्षण) नाही(?:त)?/g, ' ')
    .replace(/(?:છાતીમાં દુખાવો|ચક્કર|શ્વાસની તકલીફ) નથી|(?:বুকে ব্যথা|বুক ব্যথা|মাথা ঘোরা|শ্বাসকষ্ট) (?:নেই|হচ্ছে না)|(?:ఛాతి నొప్పి|తల తిరగడం|శ్వాస ఇబ్బంది) లేదు/g, ' ')
    .replace(/\b(?:not|never) (?:feeling )?(?:dizzy|ill|sick|unwell|breathless)\b/g, ' ');
  if (!final && /(?:^| )(?:no|not|don t have|do not have|नो|डोंट हैव) (?:chest|dizz|breath|trouble|चेस्ट|डिजी|ब्रीद|ट्रबल)(?:pain)?$/.test(plain(heard))) return { kind: null, place: null };
  return understand(text, final);
}

const READY_TAIL = /(?:[,;.!]|\s)+(?:and )?(?:(?:let s|lets) go|(?:i m |i am )?ready(?: to (?:start|begin))?|can we (?:start|begin)|we can (?:start|begin)|लेट्स गो|आई एम रेडी|आय एम रेडी|चलो|चला|शुरू करो|सुरू करा)[.! ]*$/i;
const withoutReady = (text) => plain(text).replace(READY_TAIL, '').trim();
const NOT_DONE = /(?<=^| )(?:ના|નથી|નહીં|પછી|બેસીશ|બેસવાનો છું|બેસવાની છું|না|নেই|নয়|নয়|পরে|বসব|বসতে যাচ্ছি|లేదు|కాదు|వద్దు|కూర్చోబోతున్నాను|కూర్చుంటాను|తరువాత)(?= |$)|\b(?:no|not|don t|dont|can t|cant|cannot|haven t|havent|will|going to|need to|want to|have to|about to|trying to|when|if)\b|नहीं|नही|नाही|नको|नॉट|कांट|कैनॉट|हैवंट|विल|गोइंग टू|नीड टू|हैव टू|बैठूंगा|बैठूंगी|बैठने (?:वाला|वाली)|बसणार|बसेन|बसायच/;
const UNSAFE_CHAIR = /તૂટેલી|હલતી|પૈડાંવાળી|ভাঙা|নড়বড়ে|চাকাওয়ালা|విరిగిన|అస్థిరమైన|చక్రాలున్న|\b(?:broken|unstable|wobbly|rolling|wheels?)\b|टूटी|टूटा|तुटल|खराब|डगमग|ब्रोकन/;
export function seatedConfirmation(heard) {
  const text = plain(heard);
  if (NOT_DONE.test(text) || UNSAFE_CHAIR.test(text)) return false;
  if (/^(?:હું )?(?:ખુરશી પર )?(?:બેઠો છું|બેઠી છું|બેસી ગયો છું|બેસી ગઈ છું)$|^(?:আমি )?(?:চেয়ারে )?(?:বসে আছি|বসে গেছি|বসেছি)$|^(?:నేను )?(?:కుర్చీలో |కుర్చీపై )?(?:కూర్చున్నాను|కూర్చుని ఉన్నాను)$/.test(text)) return true;
  return /\b(?:i m|im|i am|already|now) (?:back |already |now )?(?:sitting|seated|sat|on (?:the |my |a )?chair)\b|\b(?:sitting|seated) (?:down|now|on (?:the |my |a )?chair)\b|^(?:seated|sitting)$|(?:आई|आय) (?:एम|अॅम) (?:सिटिंग|सीटेड|ऑन (?:द )?चेयर)|बैठ (?:गया|गई)|बैठा हूं|बैठी हूं|बसलो|बसले|बसली/.test(text);
}

// A recovery answer may deny pain naturally. Scope this to the remembered-pain
// question; urgent detection while exercising remains conservative and immediate.
function recoveryText(text) {
  return plain(text)
    .replace(/\b(?:doesn t|does not|isn t|is not) (?:hurt(?:ing)?|sore|painful)(?: (?:any ?more|at all|now))?\b/g, 'healed')
    .replace(/\bno longer (?:hurts?|hurting|sore|painful)\b/g, 'healed')
    .replace(/\b(?:there is |there s |i have |i feel )?no (?:more )?pain(?: (?:at all|now|any ?more))?\b/g, 'healed')
    .replace(/દુખાવો નથી|હવે દુખતું નથી|દુખતું નથી|ব্যথা নেই|ব্যথা আর নেই|আর ব্যথা নেই|నొప్పి లేదు|ఇప్పుడు నొప్పి లేదు/g, 'healed')
    .replace(/दर्द नहीं(?: है)?|दुखत नाही(?:ये)?/g, 'healed');
}
const PARTIAL_RECOVERY = /થોડું|ક્યારેક ક્યારેક|একটু|কিছুটা|মাঝে মাঝে|కొంచెం|అప్పుడప్పుడు|\b(?:as much|less|sometimes|occasionally|on and off)\b|कभी|कमी|थोड|थोड़ा|थोडा/;
const HESITANT = /(?<=^| )(?:ના|નથી|નહીં|હજી|હજુ|પણ|ગઈકાલે|કાલે|না|নেই|নয়|নয়|এখনও|এখনো|কিন্তু|গতকাল|আগামীকাল|లేదు|కాదు|ఇంకా|కానీ|నిన్న|రేపు)(?= |$)|\b(?:not|no|still|same|worse|but|little|bit|slightly|almost|maybe|perhaps|unsure|yesterday|tomorrow)\b|नहीं|नाही|अभी भी|अजून|थोड|लेकिन|मगर|पण|स्टिल|नॉट|लिटिल|बट|ऑलमोस्ट|मेबी|येस्टरडे|टुमॉरो/;
const UNCERTAIN = /ખબર નથી|નક્કી નથી|કદાચ|জানি না|নিশ্চিত নই|হয়তো|తెలియదు|ఖచ్చితంగా తెలియదు|బహుశా|\b(?:not sure|unsure|don t know|do not know|no idea|maybe|perhaps|i think|hard to tell)\b|पता नहीं|माहित नाही|शायद|कदाचित/;
export function localReply(text, c) {
  const p = plain(text);
  if (c.screen === 'check') {
    const safety = safetyAnswer(withoutReady(p));
    if (safety === 'no' || /^(?:i (?:don t|do not) have|none of) (?:any of )?(?:those|these)(?: symptoms| problems)?(?: today)?$/.test(p)) return 'safety_clear';
    if (safety === 'help') return 'danger';
    if (safety === 'ill') return 'ill';
    return 'clarify';
  }
  if (c.screen === 'followup') {
    if (UNCERTAIN.test(p)) return null;
    const value = feeling(withoutReady(recoveryText(p)), c.place);
    if (PARTIAL_RECOVERY.test(p)) return 'sore';
    if (value === 'better') return 'better';
    // Unknown extra words must not silently become a report of pain.
    if (value === 'sore' && (HESITANT.test(recoveryText(p)) || ['pain', 'danger', 'dizzy'].includes(understand(recoveryText(p)).kind))) return 'sore';
    return null;
  }
  if (c.screen === 'plan' && !c.hasMoves && !NOT_DONE.test(p) && /\b(?:i have|i ve got|i found|there is) (?:a |the |my )?(?:sturdy |stable )?chair\b|(?:कुर्सी|खुर्ची) (?:अब )?(?:है|आहे)|^(?:મારી પાસે )?(?:હવે )?(?:મજબૂત )?ખુરશી છે$|^(?:আমার )?(?:এখন )?(?:মজবুত |একটি )?চেয়ার আছে$|^(?:నా దగ్గర )?(?:ఇప్పుడు )?(?:దృఢమైన )?కుర్చీ ఉంది$/.test(p)) return 'chair_available';
  if (c.screen === 'eased' && c.needsSeat && seatedConfirmation(p)) return 'seat_confirmed';
  if (['plan', 'paused', 'eased'].includes(c.screen) && isGo(p)) return 'start';
  if (['plan', 'paused', 'eased'].includes(c.screen) && /^(?:please )?(?:can|could|shall|may) (?:we|i) (?:please )?(?:start|begin|continue|resume)(?: (?:now|please|the session|the workout))?$/.test(p)) return 'start';
  if (c.screen === 'ask' && (isNothing(p) || isGo(p))) return 'no_limits';
  const want = wants(p);
  if (want === 'again') return 'repeat';
  if (SESSION.includes(want)) return want;
  if (want === 'rest') return 'finish';
  if (want) return 'change';
  return null;
}

// Apply this on both sides of the network. A quoted fragment cannot override a
// more serious statement elsewhere in the utterance, or a missing posture confirmation.
function explicitSafetyDenial(text) {
  if (localReply(text, { screen: 'check' }) === 'safety_clear') return true;
  // English STT is often in Devanagari. Normalize polarity/reference tokens for
  // the clearance guard, not the evidence or the user's displayed transcript.
  const tokens = { 'नो': 'no', 'नोप': 'nope', 'आई': 'i', 'आय': 'i', 'आयम': 'i am', 'एम': 'am', 'डोंट': 'don t', 'डोन्ट': 'don t', 'नॉट': 'not', 'हैव': 'have', 'हैवंट': 'haven t', 'एनी': 'any', 'दोज': 'those', 'दोस': 'those', 'दीज': 'these', 'सिम्पटम्स': 'symptoms', 'सिंपटम्स': 'symptoms', 'सिम्टम्स': 'symptoms', 'फाइन': 'fine', 'गुड': 'good', 'वेल': 'well', 'नॉर्मल': 'normal', 'ओके': 'okay', 'फीलिंग': 'feeling', 'बट': 'but', 'मेबी': 'maybe' };
  const p = plain(text).split(' ').map((word) => tokens[word] ?? word).join(' ');
  // The model can interpret an explicit, general denial in a longer reply, but
  // cannot turn readiness, uncertainty, or denial of just one symptom into clearance.
  if (safetyMeaning(text).kind || /\b(?:yes|yeah|but|except|actually|maybe|unsure|not sure|don t know|do not know|no idea)\b|लेकिन|मगर|पण|शायद|कदाचित/.test(p)) return false;
  if (/\b(?:not feeling well|not well|not fine|not okay|not good|not normal|will|later|tomorrow|chair|wall|meeting|office|clothes|time)\b|ठीक नहीं|बरं नाही|बरे नाही/.test(p)) return false;
  if (/^(?:none of (?:those|these)|i (?:don t|do not|haven t|have not|am not|m not))\b/.test(p) && /\b(?:symptoms|any of those|any of these|those symptoms|these symptoms)\b/.test(p)) return true;
  if (/(?:इनमें से|इनमे से|यापैकी|त्यापैकी).*(?:कुछ|कोई|काही).*(?:नहीं|नाही)|(?:कोई|काहीच|कसलीच) (?:तकलीफ|लक्षण|त्रास).* (?:नहीं|नाही)/.test(p)) return true;
  if (/\b(?:not|don t|dont|cannot|can t)\b/.test(p)) return false;
  return /^(?:no|nope|नहीं|नाही|नो)(?: |$)/.test(p)
    && /\b(?:symptoms|any of those|any of these|fine|well|good|normal|okay)\b|सब ठीक|सगळं ठीक|काहीच नाही/.test(p);
}
export function checkedReply(text, c, answer) {
  const fallback = { action: 'clarify', evidence: '' };
  if (!c || !actionsFor(c).includes(answer?.action)) return fallback;
  const action = answer.action;
  const evidence = typeof answer.evidence === 'string' ? plain(answer.evidence) : '';
  if (action !== 'clarify' && (!evidence || !(` ${plain(text)} `).includes(` ${evidence} `))) return fallback;
  if (action === 'safety_clear' && !explicitSafetyDenial(text)) return fallback;
  if (['start', 'seat_confirmed', 'chair_available', 'arrived', 'better', 'no_limits'].includes(action)) {
    const checkedText = action === 'better' ? recoveryText(text) : plain(text);
    const kind = c.screen === 'check' ? safetyMeaning(text).kind : understand(checkedText).kind;
    if (['danger', 'dizzy', 'sick', 'pain', 'stop'].includes(kind)) return fallback;
    if (NOT_DONE.test(checkedText) && action !== 'no_limits') return fallback;
  }
  if (['better', 'sore'].includes(action) && UNCERTAIN.test(plain(text))) return fallback;
  if (action === 'better' && (PARTIAL_RECOVERY.test(plain(text)) || HESITANT.test(recoveryText(text)) || (places(text).length && !places(text).includes(c.place)))) return fallback;
  if (['seat_confirmed', 'chair_available'].includes(action) && UNSAFE_CHAIR.test(plain(text))) return fallback;
  if (action === 'seat_confirmed' && !seatedConfirmation(text) && (!/(?:sit|seat|sat|on (?:the |my |a )?chair|बैठ|बसलो|बसले|बसली|सिटिंग|सीटेड)/.test(plain(text)) || /\b(?:standing|behind|beside|near|by)\b|पीछे|मागे|जवळ|खड|उभा|उभी|उभं/.test(plain(text)))) return fallback;
  if (action === 'arrived' && !c.target) return fallback;
  if (action === 'no_limits' && isElsewhere(text)) return fallback;
  return { action, evidence: typeof answer.evidence === 'string' ? answer.evidence : '' };
}
