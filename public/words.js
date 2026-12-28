// Turns heard words into one of a few meanings. Plain matching, never a model.
// Saaras listens in Hindi or Marathi mode, where English arrives in Hindi letters: "stop" is स्टॉप, "my knee hurts" is माय नी हर्ट्स.
// माइनी and नी हट are "my knee" and "knee hurt" half heard over the coach's voice.
// Too careful is fine here: a wrong pause costs one tap, a missed one could hurt someone.

// "प*" matches the start of a word, "प" the whole word, "प फ" two words in a row
const matcher = (list) => new RegExp(list.trim().split(/\s*,\s*/).map((w) => `(?<=^| )${w.endsWith('*') ? w.slice(0, -1) : `${w}(?= |$)`}`).join('|'));

// "Can't", however Saaras writes it
const CANT = '(?:कांट|कान्ट|कॅन्ट|कॅंट|कैंट|कैन्ट|कैनॉट|कैन नॉट|कॅनॉट|कॅन नॉट|कॅन्नॉट)';
const SPEAKING = `(?:can t|cant|cannot|can not) speak|${CANT} स्पीक|(?:trouble|difficulty) (?:speaking|talking)|(?:ट्रबल|डिफिकल्टी) (?:स्पीकिंग|टॉकिंग)|बोलने में (?:दिक्कत|तकलीफ|परेशानी)`;

const CHEST = matcher('છાતી*, હાર્ટ અટેક*, હૃદયરોગ*, বুক, বুকে*, বুকের*, হার্ট অ্যাটাক*, గుండెపోటు*, ఛాతి*, ఛాతీ*, గుండెలో, सीना, सीने*, छाती*, चेस्ट*, chest*, हार्ट ?(?:अटैक|अटॅक|एटैक)*, heart attack*, दिल का दौरा*, हृदयविकार*');
const DANGER = matcher(`શ્વાસ લેવામાં તકલીફ*, શ્વાસ નથી લેવાતો, શ્વાસ રૂંધા*, અચાનક નબળાઈ*, બેભાન*, બેહોશ*, મદદ કરો, બચાવો, એમ્બ્યુલન્સ*, પડી ગયો, પડી ગઈ, પડી ગયું, મોઢું વાંકું*, બોલી શકતો નથી, બોલી શકતી નથી, સુન્ન*, শ্বাসকষ্ট*, শ্বাস নিতে অসুবিধা*, শ্বাস নিতে সমস্যা*, হঠাৎ দুর্বল*, শ্বাস নিতে কষ্ট*, নিশ্বাস নিতে পারছি না, দম বন্ধ*, অজ্ঞান*, অচেতন*, অবশ*, সাহায্য করুন, বাঁচাও, অ্যাম্বুলেন্স*, পড়ে গেছি, পড়ে গেলাম, মুখ বেঁকে*, কথা বলতে পারছি না, ఊపిరి ఆడటం లేదు, ఊపిరి ఆడట్లేదు, ఊపిరి తీసుకోలేక*, శ్వాస తీసుకోవడంలో ఇబ్బంది*, ఊపిరి తీసుకోవడంలో ఇబ్బంది*, అకస్మాత్తుగా బలహీన*, శ్వాస తీసుకోవడం కష్టం*, శ్వాసకోశ ఇబ్బంది*, స్పృహ తప్పి*, స్పృహ కోల్పో*, మూర్ఛ*, తిమ్మిరి*, మొద్దుబారి*, సహాయం చేయండి, రక్షించండి, అంబులెన్స్*, పడిపోయా*, మాట రావడం లేదు, सांस(?!द|्कृ)*, श्वास*, धाप*, दम लाग*, बेशुद्ध*, पडले, पडलो, (?<!बंद )पडली, पडलेय, पडलोय, बधिर*, बधीर*, घुटन, गुदमर*, choking, चोकिंग, मदत*, वाचवा, ब्रीद*, ब्रेथ*, breath*, दम घुट*, बेहोश*, फेंट*, faint*, गिर ग*, गिर पड*, फेल डाउन, (?:आई|आय) फेल(?! अस्लीप), fell(?! asleep), (?<!(?:leg|arm|foot|hand) (?:has |have |is )?)fallen(?! asleep), (?<!(?:लेग|आर्म|फुट|हैंड) (?:हैज |हैव |इज )?)फॉलन(?! अस्लीप), (?:can t|cant|cannot|can not) get up(?! early| from (?:my|the) desk), (?:can t|cant|cannot|can not) move(?! early| around| much| the (?!left|right|arm|leg)| my (?:neck|head|back|knee|shoulder|chair|meeting|call|appointment|class|desk|table|car)), ${CANT} गेट अप(?! अर्ली| फ्रॉम (?:माय|माई|द) डेस्क), ${CANT} (?:मूव|मूव्ह|मुव्ह)(?! अर्ली| अराउंड| मच| द (?!लेफ्ट|राइट|आर्म|लेग)| (?:माय|माई) (?:नेक|हेड|बैक|बॅक|नी|शोल्डर|चेयर|मीटिंग|कॉल|अपॉइंटमेंट|क्लास|डेस्क|टेबल|कार)), (?<!डेस्क से )(?:उठ|हिल) नहीं (?:पा रह|सक)*, (?:उठा|हिला) नहीं जा*, (?:उठता|हलता) येत नाही*, उठवत नाही, collaps*, कोलैप्स*, passed out, पास्ड आउट, unconscious, अनकॉन्शियस, अनकॉन्शस, (?:am|m|lying) on the floor, (?:एम|लाइंग) ऑन द फ्लोर, सुन्न*, नंब(?!र)*, numb(?!er)*, लकवा*, हेल्प*, help*, मदद*, बचाओ, एंबुलेंस*, एम्बुलेंस*, ambulance*, चेहरा टेढ*, चेहरा वाकड*, मुंह टेढ*, तोंड वाकड*, face droop*, face is droop*, फेस ड्रूप*, फेस इज ड्रूप*, बोल नहीं पा*, बोला नहीं जा*, बोलता येत नाही*, ${SPEAKING}`);
// Signs that come just before a faint or a stroke, and calls for help. An arm that will not lift can be a stroke
const WARNING = matcher(`ઠંડો પરસેવો*, આંખે અંધારા*, ઝાંખું દેખા*, હાથ ઊંચો નથી થતો, હાથ ઉઠાવી શકતો નથી, હાથ ઉઠાવી શકતી નથી, તાત્કાલિક મદદ*, ঠান্ডা ঘাম*, চোখে ঝাপসা*, হাত তুলতে পারছি না, জরুরি সাহায্য*, చల్లని చెమట*, చూపు మసక*, చేయి ఎత్తలేను, చెయ్యి ఎత్తలేను, అత్యవసర సహాయం*, हाथ (?:ऊपर )?नहीं उठ*, हाथ (?:ऊपर )?उठ नहीं*, हाथ (?:ऊपर )?उठा नहीं पा*, हात (?:वर )?उचलत नाही*, हात (?:वर )?उचलता येत नाही*, हात उचलला जात नाही*, (?:can t|cannot|can not|cant) (?:lift|raise) (?:my|the|one) (?:left |right )?(?:arm|hand), (?:arm|hand) (?:won t|wont|will not|is not|isn t) (?:lift|lifting), ${CANT} (?:लिफ्ट|रेज) (?:माय|माई) (?:लेफ्ट |राइट )?(?:आर्म|हैंड), (?:आर्म|हैंड) (?:वोंट|वोन्ट|विल नॉट) लिफ्ट, दम फूल*, हांफ*, gasping, गैस्पिंग, blacking out, blacked out, ब्लैकिंग आउट, ब्लैक आउट*, pass out, passing out, पास आउट, पासिंग आउट, palpitation*, पैल्पिटेशन*, पल्पिटेशन*, cold sweat*, कोल्ड स्वेट*, ठंडा पसीना, ठंडे पसीने, थंड घाम, दरदरून घाम, blurred, blurry, ब्लर्ड, ब्लरी, धुंधल(?:ा|ी|े) (?:दिख|नजर)*, नजर धुंधल*, धूसर दिस*, अंधुक दिस*, slurred, slurring, स्लर्ड, स्लरिंग, जबान लडखडा*, जीभ अडखळ*, emergency, इमरजेंसी*, इमर्जेंसी*, इमर्जन्सी*, bachao, बचाव, अंब्यु*, ॲम्ब्यु*, अॅम्ब्यु*, एम्बुलन्स*, एंबुलन्स*, (?:can t|cannot|can not|cant) feel (?:my|one|the) (?:left |right )?(?:arm|leg|hand|foot|face|side|fingers|toes)s?, ${CANT} फील (?:माय|माई) (?:लेफ्ट |राइट )?(?:आर्म|लेग|हैंड|फुट|फेस|साइड)(?:्स|स)?, call a doctor, कॉल अ डॉक्टर, कॉल ए डॉक्टर, डॉक्टर को बुला*, डॉक्टर बुला(?! रह)*, डॉक्टरांना बोलव*, डॉक्टरला बोलव*`);
const RACING = matcher('ધબકારા*, ধড়ফড়*, వేగంగా కొట్టుకుంటోం*, racing, रेसिंग, beating (?:so |very |too |really )*(?:fast|hard), बीटिंग (?:सो |वेरी |टू )*(?:फास्ट|हार्ड), pounding, पाउंडिंग, धडक*, धडधड*, fast, फास्ट, तेज, तेजी, ठोके वाढ*');
const WEAK = matcher('નબળ*, અશક્ત*, দুর্বল*, బలహీన*, कमजोर*, अशक्त*, लुळ*, weak, weakness, वीकनेस*, (?:आर्म|हैंड|लेग)(?:्स|स)? (?:(?:इज|आर|फील्स|फील|फीलिंग|वेरी|सो|रियली) )*वीक');
const HEART = matcher('હૃદય*, હાર્ટ, হৃদয়*, হৃৎস্পন্দন*, గుండె*, दिल(?! से), धडकन*, heart, हार्ट, हृदय*, हृदया*');
const DIZZY = matcher('ચક્કર*, માથું ફર*, આંખે અંધારા*, కళ్ళు తిరుగ*, కళ్లు తిరుగ*, కళ్ళు బైర్లు*, মাথা ঘুর*, মাথা ঘোরা*, মাথা ঘোরা লাগ*, తల తిరుగ*, తలతిరుగ*, తల తిరగ*, (?<!(?:^| )(?:का|के) )चक्कर*, (?:का|के) चक्कर(?! (?:लगा(?!तार)|काट|मार))*, गरगर*, घेरी*, डिजी*, डिज, डिझ*, (?:सिर|सर) चकरा*, चकरा (?:रह|ग)*, dizz*, सिर घूम*, सर घूम*, भोवळ*, लाइट हेड*, light head*, lightheaded*');
// About to fall, or unsteady: sit down first
const UNSTEADY = matcher(`સંતુલન ગુમાવ*, પડી જઈશ*, પડી રહ્યો*, પડી રહી*, લથડ*, ভারসাম্য হারাচ্ছি, পড়ে যাচ্ছি, টলমল লাগছে, తూలుతున్నా*, నిలబడలేక*, పడిపోతున్నా*, (?:i am|i m|im) falling(?! asleep| behind| short| sick| ill), (?:आई|आय) (?:एम|ऍम|अॅम) फॉलिंग(?! अस्लीप| बिहाइंड| सिक| इल), (?:about|going) to fall(?! asleep| behind), (?:अबाउट|गोइंग) टू फॉल(?! अस्लीप| बिहाइंड), i slipped(?! (?:my|the) (?:shoe|sandal|slipper|jacket|phone|ring)| into | out of ), (?:आई|आय) स्लिप्ड(?! (?:माय|माई) (?:शू|सैंडल|फोन)| इन्टू | इंटू ), (?:lost|losing|lose|loosing) (?:my )?balance, (?:लॉस्ट|लूजिंग|लूज) (?:(?:माय|माई) )?बैलेंस*, (?:लॉस्ट|लूजिंग|लूज) (?:(?:माय|माई) )?बॅलन्स*, गिर रह[^ ]* हूं, गिर जाऊं*, (?<!(?:बारिश|बर्फ|पानी|तापमान|दाम|भाव|मार्केट|बाजार) )गिरने वाल*, (?<!(?:हाथ से|फोन|मोबाइल|ग्लास|गिलास|कप) )फिसल ग*, संतुलन बिगड*, संतुलन खो*, बैलेंस बिगड*, लडखडा रह*, मी (?:आता |खाली )?पडत*, मी (?:आता |खाली )?पडणार*, मी (?:आता |खाली )?पडेन*, घसरले, घसरलो, घसरलेय, घसरलोय, तोल जा*, तोल गेल*, तोल सुट*, giddy, giddiness, गिडी*, गिड्डी*, (?:head|room|everything) (?:is |s )?spinning, (?:हेड|रूम|एवरीथिंग) (?:इज )?स्पिनिंग, सब घूम रह*, माथा घूम*, डोकं फिर*, डोके फिर*, (?<!बाहर |बाहर बहुत |कमरे में )अंधेरा छा*, (?<!बाहर )अंधेरा आ रह*, अंधारी ये*, अंधारी आल*, (?<!बाहेर )अंधारून*, (?:everything|it all) (?:went|goes|is going|turned|is turning) (?:black|dark), (?:एवरीथिंग|एव्रीथिंग) (?:वेंट|इज गोइंग) (?:ब्लैक|डार्क), (?:feel|feeling|am|m) (?:so |very |a bit |a little )?unsteady, (?:फील|फीलिंग) अनस्टेडी, (?:legs|knees|hands|body) (?:are |is )?(?:shaking|trembling), (?:लेग्स|नीज|हैंड्स|बॉडी) (?:आर |इज )?(?:शेकिंग|ट्रेंबलिंग), shaky, शेकी, कांप रह*, थरथर*, घबराहट*, जी घबरा*, जीव घाबर*, कुछ (?:भी )?दिखाई नहीं दे*, कुछ (?:भी )?दिख नहीं*, काही दिसत नाही*, पाय घसर*, जीव घुसमट*, (?:can t|cant|cannot|can not) see(?= anything| properly| clearly|$), ${CANT} सी(?= एनीथिंग| प्रॉपर्ली| क्लियरली|$)`);
const PAIN = matcher('દુખાવો*, દુખે*, દુખ*, પીડા*, કળતર*, ખેંચાણ*, વાગ્યું*, વાગ્યુ*, મચકોડ*, સોજો*, ব্যথা*, ব্যাথা*, যন্ত্রণা*, ব্যথা করছে, টান ধরেছে, আঘাত*, నొప్పి*, నొప్పు*, నొప్పిగా*, బాధగా*, గాయమై*, గాయపడి*, కండరాలు పట్టే*, दर्द*, वेदना*, त्रास*, मुरगळ*, लचक*, ठणक*, दुख(?!ी(?: |$))*, हर्ट*, hurt*, पेन(?! (?:दो|दीजिए|चाहिए|देना)$), pain*, सोर, sore*, ache*, aching, मोच*, चोट*, तकलीफ*, खिंच*, headache*, हेडेक*, हेडएक*, हैडेक*, cramp*, क्रैम्प*, क्रॅम्प*, क्रैंप*, क्रॅंप*, (?:पाया|हाता|गुडघ्या|डोक्या|पाठी|माने|खांद्या|घोट्या)ला लाग(?:लं|ले|ला|ली), ऐंठ*, पेटक*, ouch, ओच, औच, आउच, paining, पेनिंग, पेनइंग, पेनिन, सिरदर्द*, सरदर्द*, डोकेदुखी*, पोटदुखी*, अंगदुखी*, पाठदुखी*, कंबरदुखी*, stomachache*, नी हर*, नी हट*, माइनी ह*, कमरदर्द*, पीठदर्द*, backache*, बैकएक*, बैकेक*, sprain*, स्प्रेन*, pulled a muscle, पुल्ड (?:अ|ए) मसल, नस चढ*, नस खिंच*, गोळा आल*, गोळे आल*, उसण*');
// Feeling sick while moving ends the session, like dizziness. Before a session the model decides, because it may be about someone else
const SICK = matcher('ઊલટી*, ઉલટી*, ઉબકા*, જીવ ગભરા*, বমি*, গা গুলাচ্ছে, వాంతి*, వికారం*, feel sick, feeling sick, am sick(?! of), m sick(?! of), फील सिक, फीलिंग सिक, एम सिक(?! ऑफ), nause*, नॉशिया*, नॉज़िया*, नॉजिया*, vomit*, वॉमिट*, throw up, थ्रो अप, उल्टियां, उल्टी(?! तरफ| दिशा| गिनती| ओर| साइड), उलटी(?! तरफ| दिशा| गिनती| ओर| बाजू), जी मिचल*, जी मचल*, मतली*, मितली*, मळमळ*');
// Only with a body part: a door can lock too, and a baby can be asleep
const TROUBLE = matcher('સોજો*, સોજી*, અટકી ગયું*, લચકી*, ઝણઝણાટી*, ফুলে গেছে, ফোলা, আটকে গেছে, వాపు*, ఉబ్బి*, పట్టేసి*, सूज*, सुज*, swell*, swollen, स्वेल*, स्वोल*, lock*, लॉक*, अटक*, अडकल*, gave way, give way, मुंग्या*, झनझन*, tingl*, टिंगल*, gives way, giving way, gave out, giving out, (?:गेव|गिव|गिव्स|गिविंग) (?:वे|आउट), मुड ग*, झटका लग*, चमक भर*, जवाब दे*, buckl*, बकल*, wobbl*, वॉबल*, वोबल*, popped, पॉप्ड, twisted, ट्विस्टेड, burning, बर्निंग, stiff*, स्टिफ*, अकड*, आखड*, जकड*, जलन*, टीस*, टोच*, लडखडा*, धरली*, दुखी');
// A leg can be asleep, but "the baby is asleep in my arms" is not about the arms
const ASLEEP = matcher('asleep, अस्लीप, सो गया, सो गई, सो गए, सो गयी, झोपला, झोपली, झोपलं');
const CHILD = matcher('baby*, babies, बेबी*, बच्च*, बेटा, बेटी, बाळ*, मुल*, son, daughter, kid*, child*, किड*, चाइल्ड*');
const STOP = matcher(`રોકો, રોકાઓ, થોભો, બંધ કરો, હવે નહીં થાય, હવે નથી થતું, સ્ટોપ, સ્ટોપ કરો, আর পারছি না, আর পারব না, আর নয়, আর নয়, ఇంకా చేయలేను, ఇక చేయలేను, చాలు, থামুন, থামো, থামান, বন্ধ করুন, বন্ধ করো, স্টপ, স্টপ করুন, ఆపు, ఆపండి, ఆపేయండి, ఆగు, ఆగండి, నిలిపివేయండి, స్టాప్, थांब*, थंब*, बंद कर*, रुक*, रोक*, रूक*, ठहर*, स्टॉप*, स्टाप*, stop*, पॉज*, पॉझ*, pause*, वेट, wait, बस करो, बस कीजिए, बस कर दो, बस करा, (?:can t|cant|cannot|can not) continue, ${CANT} कंटिन्यू`);
// Not धीरे-धीरे, सावकाश or slowly, which the coach says all the time
// Stop only as a whole sentence: "one minute" can still become "one minute left"
const ENOUGH = /^(?:(?:that s |thats )?enough|(?:दैट्स )?(?:इनफ|एनफ|इनफ्फ)|no more|नो मोर|halt|हॉल्ट|hold on|होल्ड ऑन|(?:one|1|just a) (?:second|minute|moment)|(?:वन|जस्ट अ|जस्ट ए) (?:सेकंड|सेकेंड|मिनट|मिनिट)|(?:एक|1) (?:सेकंड|सेकेंड|मिनट|मिनिट)|i (?:can t|cannot|cant) do (?:this|it)(?: any ?more)?|आई (?:कांट|कान्ट|कॅन्ट|कॅंट|कैंट|कैन्ट|कैनॉट) डू (?:दिस|इट)|(?:अब|और) (?:और )?नहीं|रहने दो|मुझसे नहीं (?:होगा|हो रहा|होता|हो पा रहा|हो पाएगा)(?: है)?|(?:मैं )?(?:और )?नहीं कर (?:सकती|सकता|पा रही|पा रहा|पाऊंगी|पाऊंगा)(?: हूं)?|(?:आता )?नको|राहू दे|बस झालं|मला जमत (?:नाही|नाहीये)|मला (?:आता )?(?:होत|जमणार) (?:नाही|नाहीये))$/;
// The same with "okay" or "now" around it, or said twice
const WITH_ENOUGH = /(?<=^| )(?:please|okay|ok|now|coach|प्लीज|ओके|नाउ|कोच|अब|आता|yes|यस|हां)(?= |$)/g;
const saysEnough = (text) => {
  const bare = text.replace(WITH_ENOUGH, ' ').replace(/ +/g, ' ').trim().replace(/^(.+?)(?: \1)+$/, '$1');
  return ENOUGH.test(text) || ENOUGH.test(bare) || /^(?:बस|पुरे|बस हो गया)$/.test(bare);
};
// For what is left once the coach's own words are gone. "One minute" may then be the rest of "one minute left"
export const isEnough = (heard) => { const text = plain(heard); return saysEnough(text) && !/second|minute|moment|सेक|मिन/.test(text); };
const SLOWER = matcher('હજી ધીમે, થોડું ધીમે, ધીમે કરો, બહુ ઝડપી, আরও ধীরে, ধীরে করুন, ধীরে করো, খুব দ্রুত, వేగం తగ్గించండి, నెమ్మదిగా చేయండి, చాలా వేగంగా, स्लोअर*, (?<!टू )स्लो, (?<!too )slow, slower, टू फास्ट, too fast, और धीरे(?! से), थोडा धीरे, जरा धीरे, थोडे धीरे, धीरे करो, धीरे चलो, बहुत तेज, हळू*, हलू, अजून सावकाश, जरा सावकाश, खूप फास्ट, फार फास्ट');
const RESUME = matcher('सुरू*, सुरु, चला, शुरू*, चलो, चलिए, रिज्यूम*, resume*, कंटिन्यू*, continue*, स्टार्ट*, start*');
const NOT_NOW = matcher(`ના, નથી, નહીં, ન કરો, કરશો નહીં, પછી, না, নয়, নয়, নেই, না করবেন, করবেন না, వద్దు, లేదు, కాదు, చేయవద్దు, చేయొద్దు, తరువాత, मत, नको, नाही, नहीं, नही, not, don t, dont, डोंट, डोन्ट, डोण्ट, न कर*, ना कर*, न शुरू*, ना शुरू*, नॉट, haven t, havent, हैवंट, हैवन्ट, can t, cant, cannot, ${CANT}, later, लेटर, बाद में, नंतर`);
const SEATED = matcher('બેઠો છું, બેઠી છું, બેસી ગયો, બેસી ગઈ, બેઠેલો છું, બેઠેલી છું, বসে আছি, বসে গেছি, বসেছি, కూర్చున్నాను, కూర్చుని ఉన్నాను, बसले, बसलो, बसलेय, बसलोय, बसली, बैठ ग*, बैठा हूं, बैठी हूं, सीटेड, seated, सिटिंग, sitting');
const PLACES = {
  leg: matcher('ઘૂંટણ*, પગ*, પગમાં*, પગનો*, પગની*, પગનું*, ઘૂંટી*, થાપો*, થાપા*, જાંઘ*, એડી*, પંજો*, પંજા*, হাঁটু*, পা, পায়ে*, পায়ের*, পায়ের*, গোড়ালি*, উরু*, কোমরের জয়েন্ট, కాలు*, కాలి*, కాళ్ల*, పాదం*, పాదాల*, మోకాలు*, మోకాల*, చీలమండ*, తొడ*, తుంటి*, घुटना*, घुटने*, घुटनो*, गुडघ*, मांडी*, पोटरी*, घोटा*, घोट्या*, टाच*, पाय*, पाऊल*, पावल*, खुबा*, खुब्या*, नी, नीज, नीस, माइनी, knee*, कूल्ह*, हिप*, hip*, पैर*, पांव*, टांग*, लेग*, leg*, जांघ*, थाई*, thigh*, पिंडली*, काफ, कैफ, calf, टखन*, एंकल*, (?:माय|माई|लेफ्ट|राइट) अंकल*, ankle*, पंजा, पंजे*, एडी*, फुट, foot, feet'),
  arm: matcher('હાથ*, ખભો*, ખભા*, કોણી*, કાંડું*, કાંડા*, આંગળી*, হাত*, কাঁধ*, কনুই*, কবজি*, আঙুল*, చేయి*, చేతి*, చేతు*, చెయ్యి*, భుజం*, భుజాల*, మోచే*, మణికట్టు*, వేలు*, వేళ్ల*, हाथ*, हात*, खांद*, मनगट*, कोपर*, दंड*, कंध*, बांह*, बाजू*, कोहनी*, कलाई*, शोल्डर*, shoulder*, आर्म*, arm, arms, hand, hands, हैंड, हैंड्स, हंड, हंड्स, finger*, फिंगर*, उंगल*, बोट, बोटं, बोटात, बोटाला, एल्बो*, elbow*, रिस्ट*, wrist*'),
  neck: matcher('ગરદન*, ડોક*, ঘাড়*, গলা*, మెడ*, मान, माने*, गर्दन*, नेक, neck'),
  back: matcher('પીઠ*, કમર*, કરોડ*, পিঠ*, কোমর*, వెన్ను*, వీపు*, నడుము*, पीठ*, पाठ*, कंबर*, कमर(?!(?:ा|े|ों)(?: |$))*, बैक, बॅक, back, backache*, spine, स्पाइन, रीढ*, मणक*'),
};
// "My arm fell asleep holding the baby"
const LIMB_ASLEEP = new RegExp(`(?:${PLACES.leg.source}|${PLACES.arm.source})[^ ]* (?:(?:is|has|have|just|fell|fallen|भी|पूरा|इज|हैज|जस्ट|फेल|फॉलन|पण) )*(?:${ASLEEP.source})`);
const KNEE = matcher('ઘૂંટણ*, হাঁটু*, మోకాలు*, మోకాల*, घुटना*, घुटने*, घुटनो*, गुडघ*, नी, नीज, नीस, माइनी, knee*');
// For "How is it today?". A lone t is what is left of isn't and doesn't. "A little better" is not clearly good yet.
const NOT_BETTER = matcher('હજી, હજુ, થોડું, પણ, પહેલાં જેવું, ખરાબ, এখনও, এখনো, একটু, কিন্তু, আগের মতো, খারাপ, কিছুটা, ఇంకా, కొంచెం, కానీ, తగ్గలేదు, not, no, t, never, नॉट, नो, नहीं, नही, नाही, नाहीये, नाय, नको, still, स्टिल, अजून, अजूनही, अभी भी, same, सेम, वैसा*, वैसे ही, वैसी*, तसा*, तसे*, तसं*, तशी*, जैसा था, जैसे थे, worse, वर्स*, bad*, बैड, बॅड, खराब*, वाईट*, बिगड*, swell*, swollen, स्वेल*, स्वोलन, सूज*, सुज*, stiff*, स्टिफ*, अकड*, आखड*, जकड*, but, बट, लेकिन, मगर, पर, पण, little, लिटिल, bit, बिट, slightly, somewhat, थोडा, थोडी, थोडे, थोडं, जरा, कम');
const BETTER = matcher('સારું, સારું છે, મટી ગયું, આરામ છે, ভালো, ভাল, ভালো হয়েছে, সেরে গেছে, బాగుంది, బాగున్నాను, తగ్గింది, నయమైంది, better, बेटर, बेहतर*, fine, फाइन, फाईन, good, गुड, great, ग्रेट, okay, ok, ओके, alright, ऑलराइट, all right, ऑल राइट, normal, नॉर्मल, perfect, परफेक्ट, healed, ठीक*, अच्छा, अच्छी, अच्छे, बढिया*, मस्त, आराम है, आराम मिला, बरा, बरी, बरे, बरं, चांगला, चांगली, चांगले, चांगलं, छान');

// Spelling differences that do not change the word: the dot under letters, दुःख for दुख, invisible joiners, and ँ against ं
// Other things that blur, shake, slip or go dark
const OTHER = new RegExp(`(?<=^| )(?:${[
  '(?:स्क्रीन|फोन|टीवी|मोबाइल|मोबाईल) (?:(?:पर|में|वर|मध्ये) )?(?:कुछ|काही) (?:भी )?(?:दिखाई|दिख|दिसत) (?:नहीं|नाही)',
  '(?:internet|connection|network|wifi|video|camera|इंटरनेट|कनेक्शन|नेटवर्क|वीडियो|कैमरा) (?:(?:connection|is|looks|very|so|a bit|इज|कनेक्शन|वेरी|बहुत) )*(?:shaky|शेकी|blurry|blurred|ब्लरी|ब्लर्ड)',
  '(?:shaky|शेकी|blurry|blurred|ब्लरी|ब्लर्ड) (?:internet|connection|network|wifi|video|camera|screen|photo|picture|इंटरनेट|कनेक्शन|नेटवर्क|वीडियो|कैमरा|स्क्रीन|फोटो)',
  '(?:screen|photo|picture|tv|स्क्रीन|फोटो|पिक्चर|टीवी) (?:(?:is|looks|very|so|a bit|इज|लुक्स|वेरी|बहुत) )*(?:blurry|blurred|ब्लरी|ब्लर्ड)',
  '(?:मीटिंग|इंटरव्यू|एग्जाम|परीक्षा|परीक्षे)[^ ]* (?:(?:की|का|को लेकर|से|ची) )?घबराहट[^ ]*',
  'ब्लैक आउट[^ ]*(?=.*(?:लाइट|बिजली))',
  '(?:कॉलेज|स्कूल|यूनिवर्सिटी) (?:से )?पास आउट',
  'call a doctor (?:at (?:[0-9]+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|noon)|tomorrow|later)',
  '(?:emergency|इमरजेंसी|इमर्जेंसी) (?:at|एट|ऐट) (?:the )?(?:work|office|वर्क|ऑफिस)',
].join('|')})(?= |$)`, 'g');

export const plain = (text) => text.normalize('NFC').toLowerCase().replace(/[\u093c\u0903\u200c\u200d]/g, '').replace(/ँ/g, 'ं').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();

// "Go back" is not about a back
const GO_BACK = /(?<=^| )(?:go|गो) (?:back|बैक|बॅक)(?= |$)/g;
const placesIn = (text) => { const rest = text.replace(GO_BACK, ' '); return Object.keys(PLACES).filter((p) => PLACES[p].test(rest)); };
// "I can't see", "I am sick" and उल्टी can still go on with "the screen", "of this" and गिनती, घुटन can become घुटने, and "का चक्कर" can be an errand
const GOES_ON = new RegExp(`(?<=^| )(?:(?:can t|cant|cannot|can not) see|${CANT} सी|(?:am|m) sick|एम सिक|उल्टी|उलटी|घुटन|(?:का|के) चक्कर)$`);

const hurting = (text) => PAIN.test(text) || ((TROUBLE.test(text) || (ASLEEP.test(text) && (!CHILD.test(text) || LIMB_ASLEEP.test(text))) || (WEAK.test(text) && PLACES.leg.test(text))) && placesIn(text).length > 0);

// { kind, place }, the most serious meaning first. kind is null when nothing matters.
export function understand(heard, final = true) {
  let text = plain(heard).replace(OTHER, ' ').trim();
  if (!final) text = text.replace(GOES_ON, '');
  const place = placesIn(text)[0] ?? null;
  const pain = hurting(text);
  const kind = CHEST.test(text) || DANGER.test(text) || WARNING.test(text) || ((pain || RACING.test(text)) && HEART.test(text)) || (WEAK.test(text) && PLACES.arm.test(text)) ? 'danger'
    : DIZZY.test(text) || UNSTEADY.test(text) ? 'dizzy'
    : SICK.test(text) ? 'sick'
    : pain ? 'pain'
    : STOP.test(text) || /^(?:बस|बस बस|पुरे)$/.test(text) || (final && saysEnough(text)) ? 'stop' // बस and पुरे only alone: the coach says पुरेसं आहे, half heard as पुरे
    : SLOWER.test(text) ? 'slower'
    : SEATED.test(text) && !NOT_NOW.test(text) ? 'seated'
    : RESUME.test(text) && !NOT_NOW.test(text) ? 'resume'
    : null;
  return { kind, place };
}

// On the ask screen people also talk about helping a child or a cold day (थंडी पडली), so there these words
// count only once the sentence is finished and is not about that. A fall never waits: Saaras can write "I fell" as आई फेल and then finish it as रुको
const HELPING = /(?<=^| )(?:help(?:ed|ing)? (?:my|the|him|her|them|out|with)|हेल्प(?:्ड|ड|िंग)? (?:माय|माई|द|हिम|हर|देम|विद)|no help at home(?= today|$)|नो हेल्प (?:एट|ऐट|अट) होम(?= टुडे|$)|(?:मां|मम्मी|पापा|दादी|नानी|सास|बच्च[^ ]*|बेट[^ ]*) (?:की|को) (?:मदद|हेल्प) कर रह[^ ]* (?:था|थी|थे)|(?:आईला|बाबांना|आजीला|मुलाला|मुलीला|मुलांना) (?:मदत|हेल्प) केली(?! ना| पाहिजे)|(?:मदद|हेल्प) कर(?:नी|ना|ने)|(?:मदत|हेल्प) कराय[^ ]*|थंडी पडली|(?:i|आई|आय) (?:was |वाज |वॉज )?(?:helped|helping|हेल्प्ड|हेल्पड|हेल्पिंग)(?=$)|(?:help|हेल्प) (?:me|मी) (?:(?:to|टू) )?(?:choose|pick|select|decide on|find|चूज|चूस|पिक|सिलेक्ट|डिसाइड ऑन|फाइंड) (?:(?:an?|the|some|my|एन|अ|ए|एक|द|सम|माय) )?(?:exercises?|workouts?|moves?|एक्सरसाइज|एक्सरसाइजेस|वर्कआउट|मूव|मूव्स)|(?:चुनने|चूज करने|निवडायला) (?:में )?(?:मेरी |मुझे |माझी |मला )?(?:मदद|मदत|हेल्प)[^ ]*)(?= |$)/g;
const UNFINISHED = /(?<=^| )(?:help|हेल्प|मदद|मदत|पडली)[^ ]*(?= |$)/g;
// The same for "I can't speak, I'm in a meeting"
const SPEECH = new RegExp(`(?<=^| )(?:बोल नहीं पा[^ ]*|बोला नहीं जा[^ ]*|बोलता येत नाही[^ ]*|${SPEAKING})(?= |$)`, 'g');
const QUIET_PLACE = matcher('meeting*, मीटिंग*, office*, ऑफिस*, loud*, लाउड*, जोर*, sleep*, asleep, स्लीप*, सो रह*, सोया*, सोई*, झोप*');
// "मी आजारी पडलो" is "I fell ill", and an emergency at work is not theirs
const NO_FALL = /(?<=^| )(?:आजारी पड[^ ]*|(?:office|work|family|ऑफिस|वर्क|फैमिली|फॅमिली|घर में|घरी) (?:emergency|इमरजेंसी|इमर्जेंसी|इमर्जन्सी)|(?:emergency|इमरजेंसी|इमर्जेंसी|इमर्जन्सी) (?:meeting|मीटिंग))(?= |$)/g;
export const inTheWay = (heard, final = true) => {
  const text = plain(heard).replace(NO_FALL, ' ').replace(final ? HELPING : UNFINISHED, ' ');
  return understand(!final || QUIET_PLACE.test(text) ? text.replace(SPEECH, ' ') : text, final);
};

export const hasPain = (heard) => hurting(plain(heard));

// Every sore place named, e.g. ['leg', 'back']
export const places = (heard) => placesIn(plain(heard));

export const isKnee = (heard) => KNEE.test(plain(heard));

// Only these words may stand around a good word. "It was fine yesterday" and "almost better" are not clearly good.
const AROUND = matcher('હવે, આજે, હું, મારું, મારો, મારી, છે, છું, થઈ ગયું, સંપૂર્ણ, ઘણું, এখন, আজ, আমি, আমার, আছি, আছে, হয়েছে, সম্পূর্ণ, অনেক, ఇప్పుడు, ఈరోజు, నేను, నా, పూర్తిగా, ఉంది, ఉన్నాను, आज, today, टुडे, अब, now, नाउ, आता, पहले से, पहिल्यापेक्षा, बहुत, very, वेरी, much, मच, a lot, काफी, खूप, एकदम, बिल्कुल, पूरी तरह, completely, all, it s, its, it, इट, is, इज, इट्स, feels, फील्स, feeling, फीलिंग, my, माय, माई, मेरा, मेरी, मेरे, माझा, माझी, माझे, माझं, है, हैं, आहे, आहेत, हो गया, हो गई, हो गए, झाला, झाली, झालं, झाले, वाटतंय, वाटतं, लग रहा है, लग रही है, yes, यस, हां, जी, हो, thanks, थैंक्स, धन्यवाद, i, am, m, आई, एम, मैं, मी, coach, कोच, हूं, thank you, थैंक यू');
const clearlyGood = (text) => {
  let rest = text;
  for (const words of [BETTER, AROUND, ...Object.values(PLACES)]) rest = rest.replace(new RegExp(`(?:${words.source})[^ ]*`, 'g'), '');
  return !rest.trim();
};

// 'better' only when clearly good. Anything doubtful is 'sore', unrelated talk is null.
// place: the one asked about. "My back is fine" says nothing good about a knee
export function feeling(heard, place) {
  const text = plain(heard);
  if (NOT_BETTER.test(text) || ['danger', 'dizzy', 'pain'].includes(understand(heard).kind)) return 'sore';
  if (!BETTER.test(text)) return null;
  const named = places(text);
  return clearlyGood(text) && (!place || !named.length || named.includes(place)) ? 'better' : 'sore';
}

// "Nothing", "all good", "कुछ नहीं, सब ठीक है", "no pain": every word must belong to such a phrase
const NOTHING = /^(?!(?:(?:आज|today|टुडे|आहे|है|मुझे|मला)(?: |$))+$)(?:(?:no|nope|nothing|nothing much|nothing hurts|no pain|all good|all fine|everything is (?:fine|good)|i ?(?:m|am) (?:fine|good)|नो|नो पेन|नथिंग|नथिंग हर्ट्स|ऑल गुड|ऑल फाइन|एवरीथिंग इज (?:फाइन|गुड|ओके)|(?:आई एम|आय एम|आयम) (?:फाइन|गुड)|नहीं|कुछ नहीं|कुछ भी नहीं|कोई (?:दिक्कत|मुश्किल|परेशानी|तकलीफ) नहीं|(?:कोई |कहीं |कहीं भी )?दर्द नहीं|सब ठीक|सब बढिया|नाही|काही नाही|काहीच नाही|(?:काही|कसलीच) अडचण नाही|(?:कुठे |कुठेही |काही )?(?:दुखत नाही|दुखत नाहीये|वेदना नाही)|(?:सगळं|सगळे|सगळ|सर्व) (?:ठीक|छान|मस्त)|चलो|चला|(?:lets |let s )?start|(?:लेट्स )?स्टार्ट|शुरू करो|शुरू करते हैं|सुरू करा|सुरू करूया|है|आहे|मुझे|मला|आज|today|टुडे)(?: |$))+$/;
export const isNothing = (heard) => NOTHING.test(plain(heard)) || /^(?:કંઈ નથી|કશું નથી|કોઈ તકલીફ નથી|બધું બરાબર છે|ક્યાંય દુખતું નથી|কিছু নেই|কিছু না|কোনো সমস্যা নেই|কোনও সমস্যা নেই|সব ঠিক আছে|কোথাও ব্যথা নেই|ఏమీ లేదు|ఏ సమస్య లేదు|ఏమీ నొప్పి లేదు)$/.test(plain(heard));

const EVERYWHERE = matcher('આખા શરીરમાં*, બધે જ*, সারা শরীর*, সব জায়গায়, మొత్తం శరీరం*, ఒళ్లంతా, అంతటా, सब जगह, हर जगह, पूरा शरीर, पूरे शरीर*, पूरा बदन, everywhere, एवरीव्हेयर, एवरीवेयर, एव्रीव्हेअर, whole body, होल बॉडी, सगळीकडे, सगळं अंग, अंगभर, सर्वांग*');
export const isEverywhere = (heard) => EVERYWHERE.test(plain(heard));

// Sore places that no move rests, such as the head: then we rest today
const ELSEWHERE = matcher('માથું, પેટ*, મોઢું, દાંત*, આંખ*, કાન, બીજે ક્યાંક, মাথা, পেট*, মুখ, দাঁত*, চোখ*, কান, অন্য কোথাও, తల, కడుపు*, ముఖం, పంటి*, పన్ను*, కన్ను*, చెవి*, వేరే చోట, head, headache*, हेड, हेडेक*, हेडएक*, हैडेक*, सिर, सर में, सर दर्द*, सर दुख*, सिरदर्द*, सरदर्द*, डोकेदुखी*, पोटदुखी*, अंगदुखी*, डोकं, डोके, डोक्या*, stomach*, tummy, belly, स्टमक*, पेट, पेट में, पोट, पोटात, face, फेस, चेहर*, jaw, जॉ, जबड*, tooth*, teeth, दांत*, दात, दातात, eye*, आंख*, डोळ*, ear, ears, कान*, elsewhere, somewhere else, एल्सव्हेयर, समव्हेयर एल्स, कहीं और, दुसरीकडे');
export const isElsewhere = (heard) => ELSEWHERE.test(plain(heard)) || isEverywhere(heard);

const FEVER = matcher('તાવ*, તબિયત સારી નથી*, બીમાર*, জ্বর*, অসুস্থ*, జ్వరం*, జ్వరంగా*, అనారోగ్య*, बुखार*, fever*, फीवर*, फिवर*, ताप, तापाने, आजारी*, बीमार*');
const STILL = /(?:नहीं|नही|नाही) उतर[^ ]*|उतर[^ ]* (?:नहीं|नही|नाही)/g; // the fever has not gone down
// Someone else, or not any more: for a fever that is left to the model
const NOT_ME = matcher('ના, નથી, નહીં, મટી ગયો, હતો, દીકરો*, દીકરી*, મમ્મી*, પપ્પા*, મિત્ર*, না, নেই, নয়, নয়, সেরে গেছে, ছিল, ছেলে*, মেয়ে*, মা, বাবা*, বন্ধু*, లేదు, కాదు, తగ్గింది, కొడుకు*, కూతురు*, అమ్మ*, నాన్న*, స్నేహితు*, नहीं, नाही, no, not, gone, was, had, गॉन, था, होता, उतर*, गेला, दादी*, दादा*, नाना*, नानी*, सासू*, सास, दोस्त*, मित्र*, मैत्रीण*, friend*, फ्रेंड*, नवऱ*, नो, नॉट, बेटा, बेटे*, बेटी*, बच्च*, बेबी*, मम्मी*, मां, पापा*, पति*, पत्नी*, भाई*, बहन*, मुला*, मुली*, मुलगा, मुलगी, बाळ*, आई, आईला, बाबा*, नवर*, बायको*, son*, daughter*, baby, kid*, child*, wife, husband, mother, mom, father, dad, सन, डॉटर*, किड*, चाइल्ड*, वाइफ*, हस्बैंड*, मदर*, मॉम*, फादर*');
export const hasFever = (heard) => { const text = plain(heard); return FEVER.test(text) && !NOT_ME.test(text.replace(STILL, ' ').replace(/(^| )आई (हैव|एम|गॉट)/g, ' ')); };

// In a session, where a wrong hearing ends it: only when they say it about themselves, or say nothing else
export const ownFever = (heard) => hasFever(heard) && /(?<=^| )(?:મારે|મને|હું|আমার|আমি|నాకు|నేను|मुझे|मुझको|मैं|मला|मी|i|आई (?:हैव|एम|गॉट|फील)|आय (?:हॅव|ऍम|अॅम))(?= |$)|^(?:(?:अब|अभी|आता) )?(?:તાવ|জ্বর|జ్వరం|बुखार|ताप|फीवर|फिवर|fever)(?: (?:है|हो|आ|सा|जैसा|लग|आहे|आला|आलाय|आलंय|वाटतोय)(?: .*)?)?$/.test(plain(heard));

const WHEELCHAIR = matcher('વ્હીલચેર*, হুইলচেয়ার*, వీల్ చైర్*, వీల్ చైర్, wheelchair*, wheel chair*, व्हीलचेयर*, व्हीलचेअर*, व्हील चेयर*, व्हील चेअर*, वीलचेयर*, वीलचेअर*, वील चेयर*');
export const usesWheelchair = (heard) => WHEELCHAIR.test(plain(heard));

// "No time today" without a number
const TIME = '(?:સમય|সময়|সময়|సమయం|time|टाइम|टाईम|समय|वक्त|वेळ|वेळच|फुरसत|फुर्सत)';
const NO_TIME = new RegExp(`(?<=^| )(?:(?<!कम )${TIME}(?: (?:ही|तो|बहुत|थोडा|की|का|खूप|फार|अजिबात|बिल्कुल|ज्यादा|जास्त|उतना|is|इज|very|वेरी))* (?:नहीं|नही|नाही|नाहीये|नाहिये|कम|कमी|short|शॉर्ट|less|लेस|tight|टाइट)|(?:कम|कमी|थोडा|थोडासा|थोडाच|no|not much|not enough|little|less|short on|short of|नो|नॉट मच|नॉट इनफ|लिटिल|लेस|शॉर्ट ऑन|शॉर्ट ऑफ) ${TIME}|(?:don t|do not|डोंट|डोन्ट) (?:have|हैव|हॅव) (?:(?:much|any|enough|मच|एनी|इनफ) )?${TIME})(?= |$)(?! (?:नहीं|नाही|limit|लिमिट))`);
const BUSY = /(?<=^| )(?:in a (?:hurry|rush)|इन अ (?:हरी|रश)|जल्दी (?:में|है)|घाईत|घाई आहे|busy|बिजी|बिझी|व्यस्त|running late|रनिंग लेट|देर हो रही|उशीर होतोय|उशीर झाला)(?= |$)/;
export const noTime = (heard) => {
  const native = plain(heard).match(/(?<=^| )(?:સમય નથી|સમય ઓછો|সময় নেই|সময় নেই|সময় কম|সময় কম|సమయం లేదు|సమయం తక్కువ)(?= |$)/);
  if (native) return native[0];
  for (const part of heard.split(/[,.।;!?\n]+/).map(plain)) {
    const found = part.match(NO_TIME) ?? (NOT_ME.test(part) ? null : part.match(BUSY)); // not "I am not busy" or "my husband is busy"
    if (found) return found[0];
  }
  return null;
};

// "Meeting in five minutes" is not "I have five minutes": they must be gone by then. Gives the words about time
const MIN = '(?:મિનિટ|মিনিট|నిమిషాలు|నిమిషాల్లో|నిమిషాల|min|mins|minute|minutes|मिनट|मिनट्स|मिनटों|मिनिट|मिनिट्स|मिनिटं|मिनिटे)';
const BY_THEN = new RegExp(`(?<=^| )(?:(?:in|within|after|इन|विदिन|आफ्टर|अफ्टर) (?:[^ ]+ ){1,3}?${MIN}|(?:[^ ]+ )${MIN} (?:में|मे|बाद|के बाद|के अंदर|नंतर|from now|फ्रॉम नाउ)|[^ ]+ (?:मिनिटात|मिनिटांत|मिनिटांनी|मिनिटानी|मिनिटांनंतर|मिनिटांमध्ये|मिनटांत|मिनटात))(?= |$)`);
const GOING = matcher('meeting*, मीटिंग*, call*, कॉल*, leave, leaving, लीव*, लीविंग, go, going, गो, गोइंग, class*, क्लास*, train, ट्रेन*, bus, flight*, फ्लाइट*, guest*, गेस्ट*, मेहमान*, पाहुणे*, start*, स्टार्ट*, निकल*, निघ*, जाना, जाऊ*, जायच*, जाणार*, जा रह*, पहुंच*, पोहोच*, शुरू*, सुरू*, इंटरव्यू*, interview*');
export const mustLeave = (heard) => { const text = plain(heard);
  const deadline = text.match(/(?<=^| )(?:[\p{L}\p{M}\p{N}]+ મિનિટ(?:માં| પછી)|[\p{L}\p{M}\p{N}]+ মিনিট(?:ের)? (?:পরে|মধ্যে)|[\p{L}\p{M}\p{N}]+ నిమిషాల్లో)(?= |$)/u);
  if (deadline && /મીટિંગ|કૉલ|નીકળવું|જવું|মিটিং|কল|বেরোতে|যেতে|మీటింగ్|కాల్|వెళ్లాలి|బయలుదేరాలి/.test(text)) return deadline[0];
  return (GOING.test(text) && text.match(BY_THEN)?.[0]) || null; };

export const aboutSitting = (heard) => /(?<=^| )(?:બેસ|ઊભ|ખુરશી|વ્હીલ|বস|দাঁড়|চেয়ার|হুইল|కూర్చో|కూర్చు|నిలబ|కుర్చీ|వీల్|sit|sat|seat|stand|get up|on my feet|wheel|desk|बैठ|खड|बसून|बसले|बसलो|बसाय|बसाव|उभ|उठ|सिट|सीट|स्टैंड|स्टँड|स्टॅंड|स्टॅण्ड|स्टैण्ड|स्टेण्ड|गेट अप|व्हील|वील|डेस्क)/.test(plain(heard));

// What people ask for while moving, when a few plain words are enough. Anything longer goes to the server.
// None of these may match a line of the coach, see test/words.test.mjs
const NEGATIVE = matcher('ના, નથી, નહીં, না, নেই, নয়, নয়, వద్దు, లేదు, కాదు, not, no, don t, नॉट, नो, डोंट, नहीं, नही, नाही, नको, मत');
const WANTS = {
  finish: matcher('i m done, i am done, im done, finish now, let s finish, lets finish, end the session, end session, time is up, time s up, आई एम डन, आय एम डन, फिनिश नाउ, लेट्स फिनिश, एंड सेशन, टाइम इज अप, टाइम्स अप, खत्म करो, खत्म कर दो, खत्म कीजिए, खत्म करते हैं, इतना काफी है, बस इतना ही, संपवा, संपव, इथेच थांबूया, एवढंच बस'),
  rest: matcher('break, take a rest, need a rest, need rest, drink water, some water, ब्रेक चाहिए, ब्रेक लेना, नीड अ ब्रेक, नीड ए ब्रेक, टेक अ ब्रेक, टेक ए ब्रेक, पानी पीना, पानी पी लूं, पानी पीने, पाणी प्याय*, पाणी पिऊ*, आराम करना है, विश्रांती*, ब्रेक हवा, ब्रेक पाहिजे'),
  undo: matcher('go back, गो बैक, गो बॅक, undo, अनडू, वापस करो, वापस कर दो, वापस कीजिए, पहले जैसा करो, पहले जैसा कर दो, आधीसारखं करा, आधीसारखे करा'),
  count: matcher('how many, how much longer, how much more, how much left, हाउ मेनी, हाऊ मेनी, हाउ मच लॉन्गर, हाउ मच मोर, कितना बाकी, कितने बाकी, कितनी बाकी, कितना बचा, कितने बचे, कितनी बची, और कितना, और कितने, और कितनी, किती राहिल*, किती बाकी, अजून किती'),
  next: matcher('what s next, what s the next, what is the next, whats next, what is next, what next, which is next, what comes next, व्हाट्स नेक्स्ट, वॉट्स नेक्स्ट, व्हॉट्स नेक्स्ट, वट्स नेक्स्ट, व्हाट इज नेक्स्ट, वॉट इज नेक्स्ट, व्हाट नेक्स्ट, विच इज नेक्स्ट, व्हाट कम्स नेक्स्ट, अगला क्या, अगली क्या, अगला कौन*, अगली कौन*, आगे क्या, इसके बाद क्या, पुढे काय, पुढचा काय, पुढचं काय, पुढचा कोणता, पुढचं कोणतं, पुढचा व्यायाम काय, पुढचा व्यायाम कोणता, यानंतर काय'),
  skip: matcher('next, नेक्स्ट, skip*, स्किप*, अगला, अगली, छोडो, छोड दो, पुढचा, पुढचं, पुढचे, सोडून द्या, सोडून दे'),
  tired: matcher('too hard, too difficult, टू हार्ड, टू डिफिकल्ट, बहुत मुश्किल, कठीण आहे, खूप कठीण, tired, exhausted, टायर्ड, टायर्ड्स, एग्जॉस्टेड, थक गया, थक गई, थक गए, थक गयी, थक रहा, थक रही, थकान, थकल*, थकवा, दमले, दमलो, दमलोय, दमलेय'),
  quiet: matcher('asleep, sleeping, स्लीपिंग, अस्लीप, सो गया, सो गई, सो गयी, सो रहा, सो रही, झोपल*, झोपली, झोपतंय, quiet, क्वाइट, क्वायट, mute, म्यूट, शांत, चुपचाप'),
  // Questions, answered with recorded lines
  right: matcher('am i doing it, am i doing this, doing it right, doing this right, doing it correctly, is this right, is this correct, is it right, एम आई डूइंग इट, एम आई डूइंग दिस, एम आय डूइंग इट, डूइंग इट राइट, डूइंग दिस राइट, इज दिस राइट, इज दिस करेक्ट, इज इट राइट, सही कर रह*, ठीक कर रह*, सही से कर रह*, सही हो रहा, क्या यह सही, क्या ये सही, सही है क्या, बरोबर करतो*, बरोबर करते*, नीट करतो*, नीट करते*, बरोबर होतंय, बरोबर आहे का, हे बरोबर आहे'),
  why: matcher('why this, क्यों यह, क्यों ये, why do this, why do we do this, why are we doing, why am i doing, why should i do, what is this for, what s this for, whats this for, what does this do, what is the use, व्हाई दिस, वाई दिस, वाय दिस, व्हाय दिस, व्हाई डू दिस, व्हाई आर वी डूइंग, व्हाई एम आई डूइंग, वाय एम आय डूइंग, व्हाट इज दिस फॉर, वॉट इज दिस फॉर, व्हाट्स दिस फॉर, वॉट्स दिस फॉर, व्हाट डज दिस डू, यह क्यों, ये क्यों, यह वाला क्यों, ये वाला क्यों, यह वाली क्यों, ये वाली क्यों, इससे क्या, क्या फायदा, इसका फायदा, किसलिए, किस लिए, हे कशासाठी, हा कशासाठी, हे कशाला, हा कशाला, काय फायदा, याचा फायदा, हे का करायचं, हा का करायचा'),
  how: matcher('how do i do, how do you do, how to do, how should i do, how do we do, show me how, which leg, which side, which hand, which foot, हाउ डू आई डू, हाऊ डू आय डू, हाउ डू यू डू, हाउ टू डू, हाऊ टू डू, हाउ शुड आई डू, शो मी हाउ, विच लेग, विच साइड, विच हैंड, विच फुट, कैसे करना, कैसे करूं, कैसे करें, कैसे करते, कैसे करनी, कौन सा पैर, कौन से पैर, किस तरफ, कौन सी तरफ, कसं करायच*, कसे करायच*, कसा करायच*, कसं करू, कोणता पाय, कोणत्या पाय*, कोणती बाजू, कोणत्या बाजू*'),
  again: matcher('say that again, say it again, say again, repeat, come again, pardon, what did you say, से दैट अगेन, से दॅट अगेन, से इट अगेन, से अगेन, रिपीट, पार्डन, व्हाट डिड यू से, वॉट डिड यू से, फिर से बोल*, फिर से बता*, फिर से कहिए, फिर से कहो, दोबारा बोल*, दोबारा बता*, दोबारा कहिए, क्या बोला, क्या कहा, पुन्हा सांग*, परत सांग*, पुन्हा बोल*, परत बोल*, काय म्हणाल*, काय बोलल*'),
};
// Checked first, because "can't stand" has a no in it. The coach says "sit down" and "seated" too, so not those alone
const SIT = matcher('need to sit, want to sit, have to sit, let me sit, can i sit, do it sitting, do it seated, do it sitting down, sitting please, seated please, can t stand, cannot stand, नीड टू सिट, वॉन्ट टू सिट, वांट टू सिट, हैव टू सिट, लेट मी सिट, कैन आई सिट, डू इट सिटिंग, डू इट सीटेड, सिटिंग प्लीज, सीटेड प्लीज, कांट स्टैंड, कान्ट स्टैंड, कैनॉट स्टैंड, बैठना है, बैठकर करना है, बैठकर करवाओ, बैठकर वाला*, खडा नहीं, खडी नहीं, खडे नहीं, बसायचं, बसायच, बसून करायचं, उभं राहता येत नाही, उभे राहता येत नाही, उभं राहवत नाही');
const CAREFUL = ['undo', 'skip'];
// Around a question. "What did the doctor say" is not for the coach
const ASKING = ['right', 'why', 'how', 'again', 'next'];
const WITH_QUESTION = matcher('i, do, doing, it, right, correct, correctly, properly, again, sorry, for, good, of, is, are, we, so, but, what, leg, first, should, move, moving, use, use of this, me, my, राइट, करेक्ट, करेक्टली, डू, डूइंग, अगेन, सॉरी, फॉर, गुड, इज, आई, आय, मी, मैं, मूविंग, हम, हूं, है, हैं, हो, होगा, होता, का, की, के, को, से, में, ना, क्या, रहा, रही, रहे, सा, सी, कौन, मुझे, मला, आपने, तुमने, तुम्ही, आप, एक बार, जरा, आहे, आहेत, ही, हे, काय, कोणता, कोणतं, करना, करनी, करने, करूं, करायचं, करायचा, होईल, मिळेल, मिलेगा, उठाना, उठाऊं, हिलाना, वर, पैर, पाय, पहले, आधी, बोला, बोलो, कहा, बताइए, बार, फायदा, इसका, इससे, याचा, यामुळे, देख, जी');
const WITH_ASK = matcher('that, दैट, last, लास्ट, on, ऑन, बताइए, squat, squats, mini, स्क्वैट, स्क्वैट्स, स्क्वाट, स्क्वाट्स, स्क्वॉट, स्क्वॉट्स, मिनी, calf raises, calf raise, काफ रेजेस, wall press ups, press ups, प्रेस अप्स, side bend, साइड बेंड, twist, ट्विस्ट, march, मार्च, please, प्लीज, coach, कोच, okay, ok, ओके, now, नाउ, अब, आता, move, मूव, मूव्ह, exercise, एक्सरसाइज, one, वन, this, दिस, it, इट, the, द, to, टू, go, गो, let s, lets, लेट्स, can we, कैन वी, i want, आई वांट, i want to, कसरत, व्यायाम, यह, ये, इसे, इसको, वाला, वाली, वाले, करो, करा, कर, करें, करूया, कर दो, कीजिए, करते हैं, दिखाओ, बताओ, पर, चलो, चला, जा, जाऊ, जाऊया, हे, हा, ही, घ्या, घे, मग, फिर, and, अंड, एंड');
// Nothing but these words
const only = (text, ...lists) => !lists.reduce((rest, { source }) => rest.replace(new RegExp(`(?:${source})[^ ]*(?= |$)`, 'g'), ' '), text).trim();
export function wants(heard) {
  const text = plain(heard);
  const native = {
    finish: /^(?:આજે અહીં પૂરું કરો|આજે આટલું જ|અહીં પૂરું કરો|আজ শেষ করুন|আজ এতটুকুই|এখানেই শেষ করুন|ఇక్కడితో ముగించండి|ఇవాళ ఇంతే)$/,
    rest: /^(?:આરામ જોઈએ છે|પાણી પીવું છે|বিশ্রাম চাই|জল খাব|విశ్రాంతి కావాలి|నీళ్లు తాగాలి)$/,
    undo: /^(?:પહેલા જેવું કરો|আগের মতো করুন|మునుపటిలా చేయండి)$/,
    count: /^(?:હજી કેટલું બાકી|કેટલી વાર બાકી|আর কত বাকি|কতবার বাকি|ఇంకా ఎన్ని|ఇంకా ఎంత సమయం)$/,
    next: /^(?:હવે પછી શું|આ પછી શું|এরপর কী|এর পরে কী|తరువాత ఏంటి|తర్వాత ఏమిటి)$/,
    skip: /^(?:આ છોડી દો|આ નથી કરવું|এটা বাদ দিন|এটি বাদ দিন|దీన్ని దాటవేయండి|ఇది వద్దు)$/,
    tired: /^(?:હું થાકી ગયો|હું થાકી ગઈ|બહુ અઘરું લાગે છે|আমি ক্লান্ত|খুব কঠিন লাগছে|నేను అలసిపోయాను|చాలా కష్టంగా ఉంది)$/,
    again: /^(?:ફરીથી કહો|ફરી કહો|আবার বলুন|మళ్లీ చెప్పండి)$/,
    why: /^(?:આ કેમ કરીએ છીએ|આ કસરત કેમ|(?:આ કસરત|આ) કેમ (?:કરીએ છીએ|કરવાની)(?: સમજાવશો)?|এটা কেন করছি|এই ব্যায়াম কেন|(?:এই ব্যায়ামটা|এই ব্যায়াম|এটা|এটি) কেন (?:করছি|করব)(?: বুঝিয়ে বলবেন)?|ఈ వ్యాయామం ఎందుకు)$/,
    how: /^(?:કેવી રીતે કરવું|કઈ રીતે કરવું|কীভাবে করব|কিভাবে করব|ఎలా చేయాలి)$/,
    right: /^(?:શું હું બરાબર કરું છું|আমি কি ঠিক করছি|నేను సరిగ్గా చేస్తున్నానా)$/,
    seated: /^(?:બેસીને કરવું છે|বসে করতে চাই|కూర్చుని చేయాలి)$/,
  };
  const command = Object.keys(native).find(key => native[key].test(text));
  if (command) return command;
  if (/^(?:please |let s |lets )?finish here(?: please)?$|^फिनिश हियर$/.test(text)) return 'finish'; // the coach's "We can finish here" comes only when a session is over
  if (SIT.test(text)) return 'seated';
  if (text.split(' ').length > 6 || NEGATIVE.test(text)) return null;
  const want = Object.keys(WANTS).find((key) => WANTS[key].test(text)) ?? null;
  // "Next news", "leave the food" and "give my phone back" are other talk, from the room or the TV
  if (ASKING.includes(want)) return only(text, WANTS[want], WITH_ASK, WITH_QUESTION) ? want : null;
  return CAREFUL.includes(want) && !only(text, WANTS[want], WITH_ASK) ? null : want;
}

// The coach's own voice, back through the mic: nothing but words the coach says. known comes from echo.json
// "Start", and nothing that says something else, such as "the meeting is starting" or the coach's own "let's begin"
const WITH_GO = matcher('फिर से, फिर, अब, पुन्हा, परत, आता, करो, करा, कर, करें, करते हैं, करूं, करूया, करू, करना, करायचं, कीजिए, चलते हैं, please, प्लीज, प्लीज़, again, अगेन, now, नाउ, okay, ok, ओके, ठीक है, ठीक आहे, let s, lets, लेट्स, go, गो, coach, कोच, हां, हो, yes, यस, आगे, ना, the, द, workout, session, कसरत, व्यायाम, जी, i, m, am, आई, एम, ready, रेडी, तैयार, तयार, मैं, मी, हूं, है, आहे, मुझे, मला, to, टू');
const READY = /^(?:(?:yes|हां|हो|ओके|okay|ok) )?(?:(?:(?:i|we) (?:am|m|are) |आई एम |आय एम )?(?:ready|रेडी)|(?:let s|lets|लेट्स) (?:go|गो)|(?:मैं |हम )?तैयार(?: (?:हूं|हैं))?|(?:मी )?तयार(?: आहे)?)$/;
export const isGo = (heard) => {
  const text = plain(heard);
  if (/^(?:શરૂ કરો|ચાલુ રાખો|ફરી શરૂ કરો|હું તૈયાર છું|শুরু করুন|শুরু করো|চালিয়ে যান|আবার শুরু করুন|আমি প্রস্তুত|ప్రారంభించండి|మొదలుపెట్టండి|కొనసాగించండి|మళ్లీ ప్రారంభించండి|నేను సిద్ధంగా ఉన్నాను)$/.test(text)) return true;
  if (READY.test(text)) return true;
  if (!RESUME.test(text) || NOT_NOW.test(text) || /^चलिए शुरू करते/.test(text)) return false;
  const go = /(?<=^| )(?:सुरू|सुरु|चला|शुरू|चलो|चलिए|रिज्यूम|resume|कंटिन्यू|continue|स्टार्ट|start)(?= |$)/g;
  return !text.replace(go, ' ').replace(new RegExp(WITH_GO.source, 'g'), ' ').trim();
};

// The coach's English lines that name a body part, as Saaras writes them. Hindi and Marathi come back as they are in lines.json
const AS_HEARD = {
  march_cue: 'होल्ड द सीट. डू नॉट लीन बैक',
  neck_cue: 'शोल्डर्स डाउन. टर्न योर हेड स्लोली',
  ankle_cue: 'होल्ड द सीट. लिफ्ट वन लेग. पॉइंट योर टोज अवे देन बैक',
  wall_cue: 'हैंड्स फ्लैट ऑन द वॉल. बेंड योर एल्बोस स्लोली',
  bend_cue: 'कीप द चेयर क्लोज. स्लाइड वन हैंड डाउन योर लेग',
  twist_cue: 'हैंड्स ऑन योर शोल्डर्स. फीट फ्लैट. टर्न स्लोली',
  to_wall: 'वॉक टू अ वॉल. स्टैंड एट आर्म्स लेंथ',
  to_chair: 'कम बैक बिहाइंड द चेयर',
  neck_turn: 'नेक टर्न',
  standing_neck_turn: 'नेक टर्न',
  standing_neck_cue: 'स्टैंड कम्फर्टेबली. बोथ फीट अपार्ट एंड फ्लैट ऑन द फ्लोर. शोल्डर्स डाउन. टर्न योर हेड स्लोली',
  calf_raises: 'घुटना रेजिस',
  as_before: 'ओके. बैक टू हाउ इट वॉज',
};

// What is left without a line the coach just said, to find where it hurts. Takes out a whole sentence of it, or its first
// three words or more when they spoke over it. Shorter bits stay: "एक हाथ" and "neck" can be theirs
export function withoutLine(heard, key, line) {
  let text = ` ${plain(heard)} `;
  for (const sentence of [line, AS_HEARD[key] ?? ''].flatMap((l) => l.split(/[.।]/))) {
    const words = plain(sentence).split(' ');
    for (let n = words.length; n >= Math.min(3, words.length) && n > 1; n--) {
      const part = ` ${words.slice(0, n).join(' ')} `;
      if (!text.includes(part)) continue;
      text = text.replaceAll(part, ' ');
      break;
    }
  }
  return text.trim();
}

export const isEcho = (heard, known) => plain(heard).split(' ').every((word) => known.has(word));

// The daily safety question, answered aloud: 'help', 'ill', 'no', or null when it is not clear.
// Only a whole sentence that says no is a no. Saaras writes a short English "no" as नौ. "नहीं है" alone is not: the question itself ends in it. Danger words are checked before this
const NONE = '(?:ના|કંઈ નથી|કશું નથી|આમાંથી કંઈ નહીં|આમાંથી કોઈ નહીં|કોઈ લક્ષણ નથી|કોઈ તકલીફ નથી|না|কিছু নেই|কিছু না|এর কোনোটাই নেই|এর কোনোটিই নয়|এর কোনোটিই নয়|এর কোনওটাই নেই|এগুলোর কোনোটাই নেই|কোনো লক্ষণ নেই|కాదు|లేదు|ఏమీ లేదు|వీటిలో ఏవీ లేవు|వీటిలో ఏదీ లేదు|ఈ లక్షణాలు ఏవీ లేవు|no|नौ|nope|nah|nothing|none|none of (?:them|those|these)|no problems?|not at all|नो|नोप|नथिंग|नो प्रॉब्लम|(?:जी |बिल्कुल )?नहीं|नहीं जी|नही|(?:आज )?(?:ऐसा )?कुछ (?:भी )?नहीं|(?:आज )?ऐसा कुछ (?:भी )?नहीं है|नाही|नाहीये|(?:आज )?(?:असं )?काही(?:च)? नाही|अजिबात नाही|(?:nothing|none|नथिंग) (?:today|टुडे))';
// Whole phrases only, and nothing after them: "नहीं, सब ठीक" can go on with "नहीं है"
const ALL_WELL = '(?:(?:i m|i am) (?:fine|good|okay|ok)|all good|all fine|thanks|thank you|(?:आई एम|आय एम|आयम) (?:फाइन|गुड|ओके)|ऑल गुड|ऑल फाइन|थैंक यू|थैंक्स|सब ठीक है|मैं ठीक हूं|सगळं ठीक आहे|मी ठीक आहे|मी बरा आहे|मी बरी आहे|coach|कोच)';
const SAYS_NO = new RegExp(`^${NONE}(?: ${NONE})*(?: ${ALL_WELL})*$`);
const STARTS_NO = new RegExp(`^(?:${NONE}|not|नॉट)(?= |$)`);
const SAYS_YES = /^(?:(?:હા|হ্যাঁ|అవును|yes|yeah|yep|yup|यस|येस|जी|हां|हो|होय|है|आहे|a little|a bit|अ लिटिल|थोडा|थोडी|थोडं|थोडासा)(?: |$))+$/;
const NOT_WELL = matcher('સારું નથી લાગતું, તબિયત સારી નથી, તબિયત ખરાબ, ভালো লাগছে না, শরীর খারাপ, ভালো নেই, బాగోలేదు, ఒంట్లో బాగోలేదు, not well, not feeling well, not feeling good, नॉट वेल, नॉट फीलिंग वेल, ठीक नहीं, अच्छा नहीं लग*, बरं नाही*, बरे नाही*, बरं वाटत नाही*');
const ILL = matcher('બીમાર*, તબિયત ખરાબ, શરદી*, অসুস্থ*, শরীর খারাপ, সর্দি*, অনারোগ্য*, అనారోగ్య*, జలుబు*, ill, unwell, sick, cold, flu, सिक, कोल्ड, फ्लू, अनवेल, सर्दी*, जुकाम*, तबीयत खराब');
export function safetyAnswer(heard) {
  const text = plain(heard);
  if (SAYS_NO.test(text)) return 'no';
  if (SAYS_YES.test(text) && !/^(?:जी|है|आहे)$/.test(text)) return 'help';
  if (STARTS_NO.test(text)) return null;
  return NOT_WELL.test(text) || ((ILL.test(text) || FEVER.test(text)) && !NEGATIVE.test(text)) ? 'ill' : null;
}
