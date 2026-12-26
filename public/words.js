// Turns heard words into one of a few meanings. Plain matching, never a model.
// Saaras listens in Hindi or Marathi mode, where English arrives in Hindi letters: "stop" is स्टॉप, "my knee hurts" is माय नी हर्ट्स.
// माइनी and नी हट are "my knee" and "knee hurt" half heard over the coach's voice.
// Too careful is fine here: a wrong pause costs one tap, a missed one could hurt someone.

// "प*" matches the start of a word, "प" the whole word, "प फ" two words in a row
const matcher = (list) => new RegExp(list.trim().split(/\s*,\s*/).map((w) => `(?<=^| )${w.endsWith('*') ? w.slice(0, -1) : `${w}(?= |$)`}`).join('|'));

const CHEST = matcher('सीना, सीने*, छाती*, चेस्ट*, chest*, हार्ट अटैक, heart attack');
const DANGER = matcher('सांस*, श्वास*, धाप*, दम लाग*, बेशुद्ध*, पडले, पडलो, पडली, पडलेय, पडलोय, बधिर*, मदत*, वाचवा, ब्रीद*, ब्रेथ*, breath*, दम घुट*, बेहोश*, फेंट*, faint*, गिर ग*, गिर पड*, फेल डाउन, (?:आई|आय) फेल(?! अस्लीप), fell(?! asleep), fallen, फॉलन, (?:can t|cant|cannot|can not) get up(?! early| from (?:my|the) desk), (?:can t|cant|cannot|can not) move(?! early| around| much| the (?!left|right|arm|leg)| my (?:neck|head|back|knee|shoulder|chair|meeting|call|appointment|class|desk|table|car)), (?:कांट|कान्ट|कॅन्ट|कॅंट|कैंट|कैन्ट|कैनॉट|कैन नॉट|कॅनॉट|कॅन नॉट|कॅन्नॉट) गेट अप(?! अर्ली| फ्रॉम (?:माय|माई|द) डेस्क), (?:कांट|कान्ट|कॅन्ट|कॅंट|कैंट|कैन्ट|कैनॉट|कैन नॉट|कॅनॉट|कॅन नॉट|कॅन्नॉट) (?:मूव|मूव्ह|मुव्ह)(?! अर्ली| अराउंड| मच| द (?!लेफ्ट|राइट|आर्म|लेग)| (?:माय|माई) (?:नेक|हेड|बैक|बॅक|नी|शोल्डर|चेयर|मीटिंग|कॉल|अपॉइंटमेंट|क्लास|डेस्क|टेबल|कार)), (?<!डेस्क से )(?:उठ|हिल) नहीं (?:पा रह|सक)*, (?:उठा|हिला) नहीं जा*, (?:उठता|हलता) येत नाही*, उठवत नाही, collaps*, कोलैप्स*, passed out, पास्ड आउट, unconscious, अनकॉन्शियस, अनकॉन्शस, (?:am|m|lying) on the floor, (?:एम|लाइंग) ऑन द फ्लोर, सुन्न*, नंब(?!र)*, numb(?!er)*, लकवा*, हेल्प*, help*, मदद*, बचाओ, एंबुलेंस*, एम्बुलेंस*, ambulance*, चेहरा टेढ*, चेहरा वाकड*, मुंह टेढ*, तोंड वाकड*, face droop*, face is droop*, फेस ड्रूप*, फेस इज ड्रूप*, बोल नहीं पा*, बोला नहीं जा*, बोलता येत नाही*, can t speak, cannot speak, कांट स्पीक');
const WEAK = matcher('कमजोर*, अशक्त*, लुळ*, weak, weakness, वीकनेस*, आर्म वीक, आर्म इज वीक, हैंड वीक, हैंड इज वीक');
const HEART = matcher('दिल, heart, हार्ट, हृदय*, हृदया*');
const DIZZY = matcher('चक्कर*, गरगर*, घेरी*, डिजी*, डिज, dizz*, सिर घूम*, लाइट हेड*, light head*, lightheaded*');
const PAIN = matcher('दर्द*, वेदना*, त्रास*, मुरगळ*, लचक*, ठणक*, दुख*, हर्ट*, hurt*, पेन, pain*, सोर, sore*, ache*, aching, मोच*, चोट*, तकलीफ*, खिंच*, headache*, हेडेक*, हेडएक*, हैडेक*, cramp*, क्रैम्प*, क्रॅम्प*, ऐंठ*, पेटक*, ouch, ओच, औच, आउच, paining, पेनिंग, पेनइंग, पेनिन, सिरदर्द*, सरदर्द*, डोकेदुखी*, पोटदुखी*, अंगदुखी*, पाठदुखी*, कंबरदुखी*, stomachache*, नी हर*, नी हट*, माइनी ह*');
// Feeling sick while moving ends the session, like dizziness. Before a session the model decides, because it may be about someone else
const SICK = matcher('feel sick, feeling sick, am sick(?! of), m sick(?! of), फील सिक, फीलिंग सिक, एम सिक(?! ऑफ), nause*, नॉशिया*, नॉज़िया*, नॉजिया*, vomit*, वॉमिट*, throw up, थ्रो अप, उल्टियां, उल्टी(?! तरफ| दिशा| गिनती| ओर| साइड), उलटी(?! तरफ| दिशा| गिनती| ओर| बाजू), जी मिचल*, जी मचल*, मतली*, मितली*, मळमळ*');
// Only with a body part: a door can lock too, and a baby can be asleep
const TROUBLE = matcher('सूज*, सुज*, swell*, swollen, स्वेल*, स्वोल*, lock*, लॉक*, अटक*, अडकल*, gave way, give way, asleep, अस्लीप, सो गया, सो गई, सो गए, सो गयी, झोपला, झोपली, झोपलं, मुंग्या*, झनझन*, tingl*, टिंगल*, gives way, giving way, गेव वे, जवाब दे*');
const STOP = matcher('थांब*, थंब*, बंद कर*, रुक*, रोक*, रूक*, ठहर*, स्टॉप*, स्टाप*, stop*, पॉज*, pause*, वेट, wait, बस करो, बस कीजिए');
// Not धीरे-धीरे, सावकाश or slowly, which the coach says all the time
const SLOWER = matcher('स्लोअर*, स्लो, slow, slower, टू फास्ट, too fast, और धीरे(?! से), थोडा धीरे, जरा धीरे, थोडे धीरे, धीरे करो, धीरे चलो, बहुत तेज, हळू*, हलू, अजून सावकाश, जरा सावकाश, खूप फास्ट, फार फास्ट');
const RESUME = matcher('सुरू*, सुरु, चला, शुरू*, चलो, चलिए, रिज्यूम*, resume*, कंटिन्यू*, continue*, स्टार्ट*, start*');
const NOT_NOW = matcher('मत, नको, नाही, नहीं, नही, not, don t, dont, डोंट, डोन्ट, डोण्ट, न कर*, ना कर*, न शुरू*, ना शुरू*, नॉट, later, लेटर, बाद में, नंतर');
const SEATED = matcher('बसले, बसलो, बसलेय, बसलोय, बसली, बैठ ग*, बैठा हूं, बैठी हूं, सीटेड, seated, सिटिंग, sitting');
const PLACES = {
  leg: matcher('घुटना*, घुटने*, घुटनों*, गुडघ*, मांडी*, पोटरी*, घोटा*, घोट्या*, टाच*, पाय*, पाऊल*, पावल*, खुबा*, खुब्या*, नी, नीज, माइनी, knee*, कूल्ह*, हिप*, hip*, पैर*, टांग*, लेग*, leg*, जांघ*, थाई*, thigh*, पिंडली*, काफ, calf, टखन*, एंकल*, ankle*, पंजा, पंजे*, एडी*, फुट, foot, feet'),
  arm: matcher('हाथ*, हात*, खांद*, मनगट*, कोपर*, दंड*, कंध*, बांह*, बाजू*, कोहनी*, कलाई*, शोल्डर*, shoulder*, आर्म*, arm, arms, एल्बो*, elbow*, रिस्ट*, wrist*'),
  neck: matcher('मान, माने*, गर्दन*, नेक, neck'),
  back: matcher('पीठ*, पाठ*, कंबर*, कमर*, बैक, back'),
};
const KNEE = matcher('घुटना*, घुटने*, घुटनों*, गुडघ*, नी, नीज, माइनी, knee*');
// For "How is it today?". A lone t is what is left of isn't and doesn't. "A little better" is not clearly good yet.
const NOT_BETTER = matcher('not, no, t, never, नॉट, नो, नहीं, नही, नाही, नाहीये, नाय, नको, still, स्टिल, अजून, अजूनही, अभी भी, same, सेम, वैसा*, वैसे ही, वैसी*, तसा*, तसे*, तसं*, तशी*, जैसा था, जैसे थे, worse, वर्स*, bad*, बैड, बॅड, खराब*, वाईट*, बिगड*, swell*, swollen, स्वेल*, स्वोलन, सूज*, सुज*, stiff*, स्टिफ*, अकड*, आखड*, जकड*, but, बट, लेकिन, मगर, पर, पण, little, लिटिल, bit, बिट, slightly, somewhat, थोडा, थोडी, थोडे, थोडं, जरा, कम');
const BETTER = matcher('better, बेटर, बेहतर*, fine, फाइन, फाईन, good, गुड, great, ग्रेट, okay, ok, ओके, alright, ऑलराइट, all right, ऑल राइट, normal, नॉर्मल, perfect, परफेक्ट, healed, ठीक*, अच्छा, अच्छी, अच्छे, बढिया*, मस्त, आराम है, आराम मिला, बरा, बरी, बरे, बरं, चांगला, चांगली, चांगले, चांगलं, छान');

// Spelling differences that do not change the word: the dot under letters, and ँ against ं
export const plain = (text) => text.normalize('NFC').toLowerCase().replace(/\u093c/g, '').replace(/ँ/g, 'ं').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();

const hurting = (text) => PAIN.test(text) || (TROUBLE.test(text) && Object.values(PLACES).some((p) => p.test(text)));

// { kind, place }, the most serious meaning first. kind is null when nothing matters.
export function understand(heard) {
  const text = plain(heard);
  const place = Object.keys(PLACES).find((p) => PLACES[p].test(text)) ?? null;
  const pain = hurting(text);
  const kind = CHEST.test(text) || DANGER.test(text) || (pain && HEART.test(text)) || (WEAK.test(text) && PLACES.arm.test(text)) ? 'danger'
    : DIZZY.test(text) ? 'dizzy'
    : SICK.test(text) ? 'sick'
    : pain ? 'pain'
    : STOP.test(text) || text === 'बस' || text === 'पुरे' ? 'stop' // only alone: the coach says पुरेसं आहे, half heard as पुरे
    : SLOWER.test(text) ? 'slower'
    : SEATED.test(text) ? 'seated'
    : RESUME.test(text) && !NOT_NOW.test(text) ? 'resume'
    : null;
  return { kind, place };
}

// On the ask screen people also talk about helping a child or a cold day (थंडी पडली), so there these words
// count only once the sentence is finished and is not about that. A fall never waits: Saaras can write "I fell" as आई फेल and then finish it as रुको
const HELPING = /(?<=^| )(?:help(?:ed|ing)? (?:my|the|him|her|them|out|with)|हेल्प(?:्ड|ड|िंग)? (?:माय|माई|द|हिम|हर|देम|विद)|no help at home(?= today|$)|नो हेल्प (?:एट|ऐट|अट) होम(?= टुडे|$)|(?:मां|मम्मी|पापा|दादी|नानी|सास|बच्च[^ ]*|बेट[^ ]*) (?:की|को) (?:मदद|हेल्प) कर रह[^ ]* (?:था|थी|थे)|(?:आईला|बाबांना|आजीला|मुलाला|मुलीला|मुलांना) (?:मदत|हेल्प) केली(?! ना| पाहिजे)|(?:मदद|हेल्प) कर(?:नी|ना|ने)|(?:मदत|हेल्प) कराय[^ ]*|थंडी पडली|(?:i|आई|आय) (?:was |वाज |वॉज )?(?:helped|helping|हेल्प्ड|हेल्पड|हेल्पिंग)(?=$)|(?:help|हेल्प) (?:me|मी) (?:(?:to|टू) )?(?:choose|pick|select|decide on|find|चूज|चूस|पिक|सिलेक्ट|डिसाइड ऑन|फाइंड) (?:(?:an?|the|some|my|एन|अ|ए|एक|द|सम|माय) )?(?:exercises?|workouts?|moves?|एक्सरसाइज|एक्सरसाइजेस|वर्कआउट|मूव|मूव्स)|(?:चुनने|चूज करने|निवडायला) (?:में )?(?:मेरी |मुझे |माझी |मला )?(?:मदद|मदत|हेल्प)[^ ]*)(?= |$)/g;
const UNFINISHED = /(?<=^| )(?:help|हेल्प|मदद|मदत|पडली)[^ ]*(?= |$)/g;
// The same for "I can't speak, I'm in a meeting"
const SPEECH = /(?<=^| )(?:बोल नहीं पा[^ ]*|बोला नहीं जा[^ ]*|बोलता येत नाही[^ ]*|can t speak|cannot speak|कांट स्पीक)(?= |$)/g;
const QUIET_PLACE = matcher('meeting*, मीटिंग*, office*, ऑफिस*, loud*, लाउड*, जोर*, sleep*, asleep, स्लीप*, सो रह*, सोया*, सोई*, झोप*');
export const inTheWay = (heard, final = true) => {
  const text = plain(heard).replace(final ? HELPING : UNFINISHED, ' ');
  return understand(!final || QUIET_PLACE.test(text) ? text.replace(SPEECH, ' ') : text);
};

export const hasPain = (heard) => hurting(plain(heard));

// Every sore place named, e.g. ['leg', 'back']
export const places = (heard) => Object.keys(PLACES).filter((p) => PLACES[p].test(plain(heard)));

export const isKnee = (heard) => KNEE.test(plain(heard));

// Only these words may stand around a good word. "It was fine yesterday" and "almost better" are not clearly good.
const AROUND = matcher('आज, today, टुडे, अब, now, नाउ, आता, पहले से, पहिल्यापेक्षा, बहुत, very, वेरी, much, मच, a lot, काफी, खूप, एकदम, बिल्कुल, पूरी तरह, completely, all, it s, its, it, इट, is, इज, इट्स, feels, फील्स, feeling, फीलिंग, my, माय, माई, मेरा, मेरी, मेरे, माझा, माझी, माझे, माझं, है, हैं, आहे, आहेत, हो गया, हो गई, हो गए, झाला, झाली, झालं, झाले, वाटतंय, वाटतं, लग रहा है, लग रही है, yes, यस, हां, जी, हो, thanks, थैंक्स, धन्यवाद, i, am, m, आई, एम, मैं, मी, coach, कोच');
const clearlyGood = (text) => {
  let rest = text;
  for (const words of [BETTER, AROUND, ...Object.values(PLACES)]) rest = rest.replace(new RegExp(`(?:${words.source})[^ ]*`, 'g'), '');
  return !rest.trim();
};

// 'better' only when clearly good. Anything doubtful is 'sore', unrelated talk is null.
export function feeling(heard) {
  const text = plain(heard);
  if (NOT_BETTER.test(text) || ['danger', 'dizzy', 'pain'].includes(understand(heard).kind)) return 'sore';
  if (!BETTER.test(text)) return null;
  return clearlyGood(text) ? 'better' : 'sore';
}

// "Nothing", "all good", "कुछ नहीं, सब ठीक है", "no pain": every word must belong to such a phrase
const NOTHING = /^(?!(?:(?:आज|today|टुडे|आहे|है|मुझे|मला)(?: |$))+$)(?:(?:no|nope|nothing|nothing much|nothing hurts|no pain|all good|all fine|everything is (?:fine|good)|i ?(?:m|am) (?:fine|good)|नो|नो पेन|नथिंग|नथिंग हर्ट्स|ऑल गुड|ऑल फाइन|एवरीथिंग इज (?:फाइन|गुड|ओके)|(?:आई एम|आय एम|आयम) (?:फाइन|गुड)|नहीं|कुछ नहीं|कुछ भी नहीं|कोई (?:दिक्कत|मुश्किल|परेशानी) नहीं|(?:कोई |कहीं |कहीं भी )?दर्द नहीं|सब ठीक|सब बढिया|नाही|काही नाही|काहीच नाही|(?:काही|कसलीच) अडचण नाही|(?:कुठे |कुठेही |काही )?(?:दुखत नाही|दुखत नाहीये|वेदना नाही)|(?:सगळं|सगळे|सगळ|सर्व) (?:ठीक|छान|मस्त)|चलो|चला|(?:lets |let s )?start|(?:लेट्स )?स्टार्ट|शुरू करो|शुरू करते हैं|सुरू करा|सुरू करूया|है|आहे|मुझे|मला|आज|today|टुडे)(?: |$))+$/;
export const isNothing = (heard) => NOTHING.test(plain(heard));

const EVERYWHERE = matcher('सब जगह, हर जगह, पूरा शरीर, पूरे शरीर*, पूरा बदन, everywhere, एवरीव्हेयर, एवरीवेयर, एव्रीव्हेअर, whole body, होल बॉडी, सगळीकडे, सगळं अंग, अंगभर, सर्वांग*');
export const isEverywhere = (heard) => EVERYWHERE.test(plain(heard));

// Sore places that no move rests, such as the head: then we rest today
const ELSEWHERE = matcher('head, headache*, हेड, हेडेक*, हेडएक*, हैडेक*, सिर, सर में, सर दर्द*, सर दुख*, सिरदर्द*, सरदर्द*, डोकेदुखी*, पोटदुखी*, अंगदुखी*, डोकं, डोके, डोक्या*, stomach*, tummy, belly, स्टमक*, पेट, पेट में, पोट, पोटात, face, फेस, चेहर*, jaw, जॉ, जबड*, tooth*, teeth, दांत*, दात, दातात, eye*, आंख*, डोळ*, ear, ears, कान*, elsewhere, somewhere else, एल्सव्हेयर, समव्हेयर एल्स, कहीं और, दुसरीकडे');
export const isElsewhere = (heard) => ELSEWHERE.test(plain(heard)) || isEverywhere(heard);

const FEVER = matcher('बुखार*, fever*, फीवर*, फिवर*, ताप, तापाने');
const STILL = /(?:नहीं|नही|नाही) उतर[^ ]*|उतर[^ ]* (?:नहीं|नही|नाही)/g; // the fever has not gone down
// Someone else, or not any more: for a fever that is left to the model
const NOT_ME = matcher('नहीं, नाही, no, not, gone, was, had, गॉन, था, होता, उतर*, गेला, दादी*, दादा*, नाना*, नानी*, सासू*, सास, दोस्त*, मित्र*, मैत्रीण*, friend*, फ्रेंड*, नवऱ*, नो, नॉट, बेटा, बेटे*, बेटी*, बच्च*, बेबी*, मम्मी*, मां, पापा*, पति*, पत्नी*, भाई*, बहन*, मुला*, मुली*, मुलगा, मुलगी, बाळ*, आई, आईला, बाबा*, नवर*, बायको*, son*, daughter*, baby, kid*, child*, wife, husband, mother, mom, father, dad, सन, डॉटर*, किड*, चाइल्ड*, वाइफ*, हस्बैंड*, मदर*, मॉम*, फादर*');
export const hasFever = (heard) => { const text = plain(heard); return FEVER.test(text) && !NOT_ME.test(text.replace(STILL, ' ').replace(/(^| )आई (हैव|एम|गॉट)/g, ' ')); };

const WHEELCHAIR = matcher('wheelchair*, wheel chair*, व्हीलचेयर*, व्हीलचेअर*, व्हील चेयर*, व्हील चेअर*, वीलचेयर*, वीलचेअर*, वील चेयर*');
export const usesWheelchair = (heard) => WHEELCHAIR.test(plain(heard));

// "No time today" without a number
const TIME = '(?:time|टाइम|टाईम|समय|वक्त|वेळ|वेळच|फुरसत|फुर्सत)';
const NO_TIME = new RegExp(`(?<=^| )(?:(?<!कम )${TIME}(?: (?:ही|तो|बहुत|थोडा|की|का|खूप|फार|अजिबात|बिल्कुल|ज्यादा|जास्त|उतना|is|इज|very|वेरी))* (?:नहीं|नही|नाही|नाहीये|नाहिये|कम|कमी|short|शॉर्ट|less|लेस|tight|टाइट)|(?:कम|कमी|थोडा|थोडासा|थोडाच|no|not much|not enough|little|less|short on|short of|नो|नॉट मच|नॉट इनफ|लिटिल|लेस|शॉर्ट ऑन|शॉर्ट ऑफ) ${TIME}|(?:don t|do not|डोंट|डोन्ट) (?:have|हैव|हॅव) (?:(?:much|any|enough|मच|एनी|इनफ) )?${TIME})(?= |$)(?! (?:नहीं|नाही|limit|लिमिट))`);
const BUSY = /(?<=^| )(?:in a (?:hurry|rush)|इन अ (?:हरी|रश)|जल्दी (?:में|है)|घाईत|घाई आहे|busy|बिजी|बिझी|व्यस्त|running late|रनिंग लेट|देर हो रही|उशीर होतोय|उशीर झाला)(?= |$)/;
export const noTime = (heard) => {
  for (const part of heard.split(/[,.।;!?\n]+/).map(plain)) {
    const found = part.match(NO_TIME) ?? (NOT_ME.test(part) ? null : part.match(BUSY)); // not "I am not busy" or "my husband is busy"
    if (found) return found[0];
  }
  return null;
};

// "Meeting in five minutes" is not "I have five minutes": they must be gone by then. Gives the words about time
const MIN = '(?:min|mins|minute|minutes|मिनट|मिनट्स|मिनटों|मिनिट|मिनिट्स|मिनिटं|मिनिटे)';
const BY_THEN = new RegExp(`(?<=^| )(?:(?:in|within|after|इन|विदिन|आफ्टर|अफ्टर) (?:[^ ]+ ){1,3}?${MIN}|(?:[^ ]+ )${MIN} (?:में|मे|बाद|के बाद|के अंदर|नंतर|from now|फ्रॉम नाउ)|[^ ]+ (?:मिनिटात|मिनिटांत|मिनिटांनी|मिनिटानी|मिनिटांनंतर|मिनिटांमध्ये|मिनटांत|मिनटात))(?= |$)`);
const GOING = matcher('meeting*, मीटिंग*, call*, कॉल*, leave, leaving, लीव*, लीविंग, go, going, गो, गोइंग, class*, क्लास*, train, ट्रेन*, bus, flight*, फ्लाइट*, guest*, गेस्ट*, मेहमान*, पाहुणे*, start*, स्टार्ट*, निकल*, निघ*, जाना, जाऊ*, जायच*, जाणार*, जा रह*, पहुंच*, पोहोच*, शुरू*, सुरू*, इंटरव्यू*, interview*');
export const mustLeave = (heard) => { const text = plain(heard); return (GOING.test(text) && text.match(BY_THEN)?.[0]) || null; };

export const aboutSitting = (heard) => /(?<=^| )(?:sit|sat|seat|stand|get up|on my feet|wheel|desk|बैठ|खड|बसून|बसले|बसलो|बसाय|बसाव|उभ|उठ|सिट|सीट|स्टैंड|स्टँड|स्टॅंड|स्टॅण्ड|स्टैण्ड|स्टेण्ड|गेट अप|व्हील|वील|डेस्क)/.test(plain(heard));

// What people ask for while moving, when a few plain words are enough. Anything longer goes to the server.
// None of these may match a line of the coach, see test/words.test.mjs
const NEGATIVE = matcher('not, no, don t, नॉट, नो, डोंट, नहीं, नही, नाही, नको, मत');
const WANTS = {
  undo: matcher('go back, गो बैक, गो बॅक, undo, अनडू, वापस करो, वापस कर दो, वापस कीजिए, पहले जैसा करो, पहले जैसा कर दो, आधीसारखं करा, आधीसारखे करा'),
  count: matcher('how many, how much longer, how much more, how much left, हाउ मेनी, हाऊ मेनी, हाउ मच लॉन्गर, हाउ मच मोर, कितना बाकी, कितने बाकी, कितनी बाकी, कितना बचा, कितने बचे, कितनी बची, और कितना, और कितने, और कितनी, किती राहिल*, किती बाकी, अजून किती'),
  skip: matcher('next, नेक्स्ट, skip*, स्किप*, अगला, अगली, छोडो, छोड दो, पुढचा, पुढचं, पुढचे, सोडून द्या, सोडून दे'),
  tired: matcher('too hard, too difficult, टू हार्ड, टू डिफिकल्ट, बहुत मुश्किल, कठीण आहे, खूप कठीण, tired, exhausted, टायर्ड, टायर्ड्स, एग्जॉस्टेड, थक गया, थक गई, थक गए, थक गयी, थक रहा, थक रही, थकान, थकल*, थकवा, दमले, दमलो, दमलोय, दमलेय'),
  quiet: matcher('asleep, sleeping, स्लीपिंग, अस्लीप, सो गया, सो गई, सो गयी, सो रहा, सो रही, झोपल*, झोपली, झोपतंय, quiet, क्वाइट, क्वायट, mute, म्यूट, शांत, चुपचाप'),
};
// Checked first, because "can't stand" has a no in it. The coach says "sit down" and "seated" too, so not those alone
const SIT = matcher('need to sit, want to sit, have to sit, let me sit, can i sit, do it sitting, do it seated, do it sitting down, sitting please, seated please, can t stand, cannot stand, नीड टू सिट, वॉन्ट टू सिट, वांट टू सिट, हैव टू सिट, लेट मी सिट, कैन आई सिट, डू इट सिटिंग, डू इट सीटेड, सिटिंग प्लीज, सीटेड प्लीज, कांट स्टैंड, कान्ट स्टैंड, कैनॉट स्टैंड, बैठना है, बैठकर करना है, बैठकर करवाओ, बैठकर वाला*, खडा नहीं, खडी नहीं, खडे नहीं, बसायचं, बसायच, बसून करायचं, उभं राहता येत नाही, उभे राहता येत नाही, उभं राहवत नाही');
export function wants(heard) {
  const text = plain(heard);
  if (SIT.test(text)) return 'seated';
  if (text.split(' ').length > 6 || NEGATIVE.test(text)) return null;
  return Object.keys(WANTS).find((key) => WANTS[key].test(text)) ?? null;
}

// The coach's own voice, back through the mic: nothing but words the coach says. known comes from echo.json
// "Start", and nothing that says something else, such as "the meeting is starting" or the coach's own "let's begin"
const WITH_GO = matcher('फिर से, फिर, अब, पुन्हा, परत, आता, करो, करा, कर, करें, करते हैं, करूं, करूया, करू, करना, करायचं, कीजिए, चलते हैं, please, प्लीज, प्लीज़, again, अगेन, now, नाउ, okay, ok, ओके, ठीक है, ठीक आहे, let s, lets, लेट्स, go, गो, coach, कोच, हां, हो, yes, यस, आगे, ना, the, द, workout, session, कसरत, व्यायाम, जी, i, m, am, आई, एम, ready, रेडी, तैयार, तयार, मैं, मी, हूं, है, आहे, मुझे, मला, to, टू');
export const isGo = (heard) => {
  const text = plain(heard);
  if (!RESUME.test(text) || NOT_NOW.test(text) || /^चलिए शुरू करते/.test(text)) return false;
  const go = /(?<=^| )(?:सुरू|सुरु|चला|शुरू|चलो|चलिए|रिज्यूम|resume|कंटिन्यू|continue|स्टार्ट|start)(?= |$)/g;
  return !text.replace(go, ' ').replace(new RegExp(WITH_GO.source, 'g'), ' ').trim();
};

export const isEcho = (heard, known) => plain(heard).split(' ').every((word) => known.has(word));
