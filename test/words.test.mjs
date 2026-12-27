import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isEnough, feeling, hasFever, hasPain, inTheWay, isGo, isElsewhere, isEverywhere, isKnee, isNothing, places, plain, safetyAnswer, understand, wants, withoutLine, ownFever } from '../public/words.js';
import { TEXT } from '../public/text.js';

const expect = (kind, place, phrases) => { for (const p of phrases) assert.deepEqual(understand(p), { kind, place }, p); };

// The first phrases in each group are real Saaras output
test('stop words', () => expect('stop', null, ['स्टॉप', 'रुको', 'रुकिए।', 'वेट, स्टॉप।', 'कोच स्टॉप कर', 'Stop.', 'Wait, stop', 'ज़रा रुक जाओ', 'बस', 'बस करो']));

test('danger wins over everything else', () => {
  expect('danger', null, ['सीने में दर्द हो रहा है।', 'आई हैव चेस्ट पेन', 'I have chest pain.', 'साँस नहीं आ रही', 'सांस फूल रही है', 'मैं गिर गई', 'मदद करो', 'बेहोशी सी लग रही है', 'दिल में दर्द है', 'रुको, सीने में दर्द है', 'दम घुट रहा है']);
  expect('danger', 'arm', ['हाथ सुन्न हो गया', 'सीने और हाथ में दर्द है']);
});

test('dizziness', () => expect('dizzy', null, ['चक्कर आ', 'चक्कर आ रहा है।', 'आई फील डिज़ी', 'I feel dizzy.', 'सिर घूम रहा है']));

test('pain and where it is', () => {
  expect('pain', 'leg', ['घुटने में दर्द हो', 'यार, घुटना दुख रहा है।', 'माय नी हर्ट्स।', 'माई नी हर्ट्स', 'शोल्डर्स डाउन माइनी हर', 'शोल्डर्स डाउन माय नी हट', 'My knee hurts.', 'टाँग में दर्द', 'एड़ी में दर्द है', 'स्टॉप, घुटने में दर्द है']);
  expect('pain', 'arm', ['कंधे में दर्द है', 'my shoulder is sore']);
  expect('pain', 'back', ['कमर में दर्द है', 'my back hurts']);
  expect('pain', 'neck', ['गर्दन दुख रही है']);
  expect('pain', null, ['दर्द हो रहा है', 'ouch that hurts']);
});

test('sitting down and carrying on', () => {
  expect('seated', null, ['मैं बैठ गई', 'बैठ गया', "I'm seated"]);
  expect('resume', null, ['चलो', 'फिर शुरू करो', 'Resume']);
});

test('ordinary talk does nothing', () => {
  expect(null, null, ['', 'धीरे-धीरे कीजिए', 'Slowly.', 'सावकाश करा', 'झाला एवढंही पुरे', 'अच्छा सीन है', 'एक दो तीन', 'बस पाँच मिनट', 'meeting है', 'खाना बन गया', 'टॉपिक', 'नीचे', 'पेंसिल']);
  assert.equal(understand('घुटने').kind, null);
});

test('slower', () => expect('slower', null, ['थोड़ा धीरे', 'ज़रा धीरे', 'Slower.', 'स्लोअर', 'too fast', 'जरा हळू।', 'ज़रा हळू।']));

test('Marathi, from real Saaras output', () => {
  expect('stop', null, ['थांब।', 'थंब.', 'थांबा.', 'थंबा.', 'कोच, स्टॉप करा.', 'कुच स्टॉप करा', 'पुरे']);
  expect('pain', 'leg', ['माझा गुडघा दुखतोय।', 'माझा गुडघा दुख', 'पाय दुखतोय']);
  expect('pain', 'back', ['कंबर दुखतेय।', 'पाठ दुखतेय']);
  expect('pain', 'neck', ['मान दुखते.']);
  expect('pain', 'arm', ['खांदा दुखतोय']);
  expect('danger', null, ['छातीत दु', 'छातीत दुखतंय।', 'श्वास घ्यायला त्रास होतोय।', 'मी पडले।', 'मदत करा']);
  expect('dizzy', null, ['मला चक्कर येते.', 'मनात चक्कर येतेय।']);
  expect('seated', null, ['मी बसले']);
  expect('resume', null, ['पुन्हा सुरू करा']);
});

test('every screen text exists in every language', () => {
  const keys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' ? keys(v, `${p}${k}.`) : `${p}${k}`)).sort();
  for (const lang of ['hi', 'mr']) assert.deepEqual(keys(TEXT[lang]), keys(TEXT.en), lang);
});

test('every sore place named, and which ones are knees', () => {
  assert.deepEqual(places('मेरी पीठ और घुटने में दर्द है'), ['leg', 'back']);
  assert.deepEqual(places('माय नेक एंड शोल्डर'), ['arm', 'neck']);
  assert.deepEqual(places('meeting है'), []);
  for (const p of ['घुटना', 'माझा गुडघा दुखतोय', 'माय नी हर्ट्स', 'My knees hurt', 'डावा गुडघा']) assert.ok(isKnee(p), p);
  for (const p of ['टखना', 'my ankle', 'पाय', 'नीचे', 'दम घुट रहा है', '']) assert.ok(!isKnee(p), p);
});

test('how it is today', () => {
  const all = (want, phrases) => { for (const p of phrases) assert.equal(feeling(p), want, p); };
  all('better', ['Better', "It's fine", 'much better today', 'good', 'Okay.', 'बेटर', 'फाइन', 'फ़ाइन', 'इट्स ओके', 'मच बेटर', 'ठीक है', 'अब ठीक है।', 'बिल्कुल ठीक', 'पहले से बेहतर है', 'अच्छा है', 'अब आराम है', 'बरा आहे', 'आता बरं आहे', 'ठीक आहे', 'चांगला आहे', 'मस्त']);
  all('sore', ['still sore', 'स्टिल सोर', 'सेम', 'same', 'not better', "It isn't better", 'not good', 'ठीक नहीं है', 'अभी भी दर्द है', 'वैसा ही है', 'थोड़ा ठीक है', 'a little better', 'better but it hurts', 'अजून दुखतंय', 'बरा नाही', 'बरं नाहीये', 'तसाच आहे', 'थोडं बरं आहे', 'worse', 'खराब', 'swollen', 'अब दर्द नहीं है', 'गुडघा दुखतोय']);
  all(null, ['', 'hello', 'आज मौसम कैसा है', 'खाना बन गया', 'माझा मुलगा', 'चलो']);
});

test('the coach asking about yesterday is not an answer', () => {
  const lines = JSON.parse(readFileSync(new URL('../public/lines.json', import.meta.url)));
  for (const [key, line] of Object.entries(lines)) {
    if (/^(yesterday|last)_/.test(key) && key !== 'last_one') for (const lang of ['en', 'hi', 'mr']) assert.equal(feeling(line[lang]), null, line[lang]);
  }
});

test('"nothing is in the way", also as two phrases in one sentence', () => {
  for (const p of ['Nothing', 'Nothing, all good today.', 'नथिंग, ऑल गुड टुडे।', 'आज कुछ नहीं', 'कुछ नहीं, सब ठीक है।', 'काही नाही, सगळं ठीक आहे।', "I'm fine", 'आज काही अडचण नाही']) assert.equal(isNothing(p), true, p);
  for (const p of ['', 'आज', 'है', 'कुर्सी नहीं है', 'मूड नहीं है', 'कुछ नहीं, बस घुटना', 'खुर्ची नाही', 'time नहीं', 'no chair', 'No mood today']) assert.equal(isNothing(p), false, p);
});

test('"better" must be clear: a little, almost, yesterday and tomorrow are still sore', () => {
  for (const p of ['थोडंसं बरं आहे', 'जरासं बरं', 'थोडीशी बरी', 'थोड़ासा ठीक', 'डोंट फील गुड', 'इट डज़ंट फील गुड', 'इज़ंट बेटर', 'कल ठीक था', 'ठीक हो जाएगा', 'बरं होईल', 'could be better', 'barely better', 'almost better', 'ठीक नइ', 'it was fine yesterday']) assert.equal(feeling(p), 'sore', p);
  for (const p of ['घुटना अब ठीक है', 'माझा गुडघा आता बरा आहे', 'My knee feels much better today', 'हाँ, ठीक हो गया', 'इट्स फाइन नाउ', 'खूप बरं वाटतंय']) assert.equal(feeling(p), 'better', p);
});

test('heart pain and signs of a stroke are danger', () => {
  for (const p of ['हार्ट पेन', 'माय हार्ट हर्ट्स', 'हृदयात दुखतंय', 'चेहरा टेढ़ा हो गया', 'हाथ में कमज़ोरी', 'बोल नहीं पा रही', "I can't speak", 'my arm is weak', 'माय आर्म इज़ वीक']) assert.equal(understand(p).kind, 'danger', p);
  for (const p of ['माय नी हर्ट्स', 'दिल नहीं कर रहा', 'इस वीक मेरा हाथ']) assert.notEqual(understand(p).kind, 'danger', p);
});

test('a swollen, locked or weak knee is pain, a locked door is not', () => {
  expect('pain', 'leg', ['घुटना सूज गया है', 'my knee gave way', 'घुटना लॉक हो गया', 'गुडघा अडकला', 'my knee is swollen']);
  assert.equal(understand('दरवाज़ा लॉक है').kind, null);
});

test('not starting is not starting', () => {
  for (const p of ['अभी शुरू मत करो', 'डोंट स्टार्ट', "don't start", 'not yet, start later', 'सुरू नको करू', 'बाद में शुरू करो', 'अभी शुरू न करो', 'शुरू न करें', 'डोन्ट स्टार्ट', 'डोण्ट स्टार्ट']) assert.notEqual(understand(p).kind, 'resume', p);
  assert.equal(understand('चलो ना').kind, 'resume');
});

test('helping someone is not calling for help, but only once the sentence is finished', () => {
  for (const p of ['बच्चों की मदद करनी है', 'मुलाला मदत करायची आहे', 'I have to help my kids', 'खूप थंडी पडली आहे']) {
    assert.equal(inTheWay(p).kind, null, p);
    assert.equal(understand(p).kind, 'danger', p); // while moving we are too careful on purpose
  }
  for (const p of ['मदद करो', 'help me', 'मदत करा', 'मी पडली', 'हेल्प']) assert.equal(inTheWay(p).kind, 'danger', p);
  assert.equal(inTheWay('बच्चों की मदद', false).kind, null);
  assert.equal(inTheWay('बच्चों की मदद, सीने में दर्द', false).kind, 'danger');
});

test('no pain, and pain everywhere', () => {
  for (const p of ['no pain', 'कोई दर्द नहीं है', 'दर्द नहीं है', 'कुठे दुखत नाही', 'कुछ नहीं, चलो शुरू करते हैं']) assert.equal(isNothing(p), true, p);
  for (const p of ['घुटने में दर्द नहीं है', 'दर्द है', 'सब दर्द कर रहा है', 'मुझे', 'मला आज']) assert.equal(isNothing(p), false, p);
  for (const p of ['सब जगह', 'पूरे शरीर में', 'everywhere', 'सगळीकडे दुखतंय']) assert.equal(isEverywhere(p), true, p);
});

test('not speaking because of a meeting is not a stroke', () => {
  for (const p of ['मैं बोल नहीं पा रही, मीटिंग में हूँ', "I can't speak loudly, baby is sleeping"]) assert.equal(inTheWay(p).kind, null, p);
  assert.equal(inTheWay('मैं बोल नहीं पा रही', false).kind, null);
  for (const p of ['मैं बोल नहीं पा रही', "I can't speak", 'चेहरा टेढ़ा है, मीटिंग में हूँ']) assert.equal(inTheWay(p).kind, 'danger', p);
  assert.equal(understand('मैं बोल नहीं पा रही, मीटिंग में हूँ').kind, 'danger');
});

test('headache, cramp and feeling sick are not missed', () => {
  expect('pain', null, ['headache', 'I have a headache', 'आई हैव अ हेडेक', 'सिर में दर्द है', 'डोकं दुखतंय', 'cramp', 'पेट में दर्द है']);
  expect('pain', 'leg', ['cramp in my leg', 'पैर में ऐंठन है', 'पायात पेटका आला']);
  expect('sick', null, ['I feel sick', 'आई फील सिक', 'उल्टी जैसा लग रहा है', 'मळमळतंय', 'जी मिचला रहा है']);
  for (const p of ['सिर में दर्द है', 'headache', 'सिर', 'डोकं दुखतंय', 'सब जगह', 'somewhere else', 'पोटात दुखतंय']) assert.equal(isElsewhere(p), true, p);
  for (const p of ['घुटना', 'माझा हात', 'my back', 'forehead band', 'दर्द है']) assert.equal(isElsewhere(p), false, p);
});

test('a day that went wrong is not an emergency, on the ask screen only', () => {
  const fine = ['I helped my mother all day', 'I was helping my son with homework', 'हेल्प्ड माय मदर', 'हेल्पिंग माय सन', 'No help at home today', 'नो हेल्प एट होम टुडे', 'माँ की मदद कर रही थी', 'आईला मदत केली'];
  for (const p of fine) assert.equal(inTheWay(p).kind, null, p);
  for (const p of fine) for (let n = 1; n < p.split(' ').length; n++) assert.notEqual(inTheWay(p.split(' ').slice(0, n).join(' '), false).kind, 'danger', p); // while still speaking
  for (const p of ['nobody helped', 'nobody helped me', 'my son helped me up', 'I need help, no help at home', 'no help', 'no help at home, chest pain', 'मुझे किसी की मदद की', 'मदत केली नाही', 'मला मदत', 'मला मदत केली', 'मला मदत केली पाहिजे', 'आईला मदत केली पाहिजे', 'कोई मदद कर रहा', 'मेरी मदद कर रहे हो क्या', 'no help at home, I am on the floor', 'हेल्प्ड हिम एंड नाउ आई कांट मूव']) assert.equal(inTheWay(p).kind, 'danger', p);
  for (const p of ['I helped my mother', 'No help at home today']) assert.equal(understand(p).kind, 'danger', p); // while moving we stay too careful
});

test('a fall or not getting up opens help at once, as Saaras writes it', () => {
  const falls = ['I fell', 'I fell down', 'I fell behind the sofa', 'I have fallen', 'आई फेल', 'आई फेल ऑन द फ्लोर', 'आई हैव फॉलन', 'मैं गिर गया', "I can't get up", 'I cannot move', 'आई कैन नॉट गेट अप', 'आई कैनॉट गेट अप', 'आई कैन नॉट मूव', 'नो हेल्प ऐट होम एन आई कैन नॉट गेट अप', 'मैं उठ नहीं पा रही हूँ', 'मैं हिल नहीं पा रहा', 'मला उठता येत नाही', 'मला हलता येत नाही', 'I collapsed', 'my arm is numb', 'हाथ नंब है', "I can't get up, my leg is stuck", "I can't get up. The chair slipped", 'कांट गेट अप माय लेग', "I can't move my arm", "I can't move the left side", "my arm, I can't move it", "I can't move my arm, I'm in a meeting", "I was in a meeting and now I can't get up", 'आई कांट मूव माय आर्म', 'मला उठता येत नाहीये', 'मला हलता येत नाहीये', 'आय फेल', 'आय कॅन्ट गेट अप', 'आय कॅनॉट गेट अप', 'माय फेस इज ड्रूपिंग', 'I passed out'];
  assert.equal(inTheWay('मला बोलता येत नाहीये').kind, 'danger');
  for (const p of falls) { assert.equal(inTheWay(p).kind, 'danger', p); assert.equal(understand(p).kind, 'danger', p); assert.equal(inTheWay(p, false).kind, 'danger', p); }
  for (const p of ['I feel tired today', 'आई फील टायर्ड टुडे', "I can't get up early", "can't move my neck", "I can't move my call", "I can't get up from my desk", 'डेस्क से उठ नहीं सकता', 'I helped', "I can't move the meeting", 'मीटिंग आहे, बोलता येत नाहीये', 'I fell asleep late', 'सुबह उठ नहीं पाती', 'no mat on the floor', 'a number of meetings', 'नंबर']) assert.notEqual(inTheWay(p).kind, 'danger', p);
});

test('asking for help to choose is not an emergency, needing help is', () => {
  for (const p of ['Help me choose an exercise', 'हेल्प मी चूज़ एन एक्सरसाइज़', 'help me find an exercise', 'कसरत चुनने में मेरी मदद करो', 'व्यायाम निवडायला मदत करा']) assert.equal(inTheWay(p).kind, null, p);
  for (const p of ['help me', 'help me get up', 'help me find a doctor', 'मेरी मदद करो', 'help me choose, I have chest pain', 'no chest pain']) assert.equal(inTheWay(p).kind, 'danger', p); // the last: "No, chest pain" sounds the same
  assert.equal(understand('Help me choose an exercise').kind, 'danger'); // while moving we stay too careful
});

test('found in review: words that were missed or taken wrongly', () => {
  for (const p of ['help me pick myself up', 'help me to pick me up', 'help me choose']) assert.equal(inTheWay(p).kind, 'danger', p);
  for (const p of ['पैर सो गया', 'मेरा हाथ सो गया', 'my arm is asleep', 'माय लेग फेल अस्लीप', 'माझा हात झोपला']) assert.equal(understand(p).kind, 'pain', p);
  for (const p of ['सर दर्द है', 'सिरदर्द हो रहा है', 'सर में दर्द है', 'डोकेदुखी आहे', 'पोटदुखी']) assert.ok(hasPain(p) && isElsewhere(p), p);
  assert.equal(isElsewhere('दर्द हो रहा है, सर'), false);
  for (const p of ['उल्टी तरफ', 'उल्टी गिनती', 'I am sick of this', 'आई एम सिक ऑफ दिस']) assert.equal(understand(p).kind, null, p);
  expect('sick', null, ['उल्टी आ रही है', 'उलटी होतेय', 'I am sick']);
  assert.equal(understand('I feel sick and dizzy').kind, 'dizzy');
});

test('only a clear "start" goes on', () => {
  for (const p of ['चलो', 'चला', 'start', 'स्टार्ट', 'शुरू करो', 'फिर से शुरू करो', 'पुन्हा सुरू करा', 'चलो शुरू करते हैं', 'ओके कंटिन्यू', "let's start", 'Resume']) assert.equal(isGo(p), true, p);
  for (const p of ['द मीटिंग इज़ स्टार्टिंग', 'मीटिंग शुरू होने वाली है', 'अभी शुरू मत करो', 'चला, सुरुवात करूया, सावकाश।', 'चलिए, शुरू करते हैं आराम से।', 'गाडी सुरू झाली', '']) assert.equal(isGo(p), false, p);
});

test('pain as Indian English says it, and as Saaras writes it', () => {
  expect('pain', 'back', ['ओच, माय बैक।', 'औच, माय बैक।', 'Ouch, my back']);
  expect('pain', 'leg', ['माय नी इज़ पेनिन।', 'माय नी इज़ पेनइंग।', 'My knee is paining']);
});

// The phrases below were missed or taken wrongly before. Most are typed, not yet heard by Saaras
test('about to fall or faint', () => {
  for (const p of ['I am falling', "I'm falling", 'आई एम फॉलिंग', "I'm about to fall", 'I lost my balance', 'आई लॉस्ट माय बैलेंस', 'I slipped', 'गिर रही हूँ', 'मैं गिर जाऊँगी', 'गिरने वाली हूँ', 'फिसल गई', 'संतुलन बिगड़ रहा है', 'लड़खड़ा रही हूँ', 'मी पडणार', 'मी घसरले', 'माझा तोल जातोय', 'I feel giddy', 'the room is spinning', 'सब घूम रहा है', 'डोकं फिरतंय', 'आँखों के सामने अंधेरा छा रहा है', 'डोळ्यांसमोर अंधारी येतेय', 'I feel shaky', 'हाथ पैर काँप रहे हैं', 'घबराहट हो रही है', "I can't see"]) assert.equal(understand(p).kind, 'dizzy', p);
  for (const p of ['the market is falling', "I'm falling asleep", 'I am falling behind', 'पाऊस पडतोय', "I can't see the screen", 'अब घूमकर बैठो', 'spinning class']) assert.equal(understand(p).kind, null, p);
});

test('breath, heart, stroke and calls for help open Help', () => {
  for (const p of ['मेरा दम फूल रहा है', 'हाँफ रही हूँ', 'I am gasping', 'I am blacking out', "I'm going to pass out", 'my heart is racing', 'माय हार्ट इज़ रेसिंग', 'दिल बहुत तेज़ धड़क रहा है', 'palpitations', 'cold sweat', 'ठंडा पसीना आ रहा है', 'my vision is blurred', 'धुंधला दिख रहा है', 'अंधुक दिसतंय', 'my speech is slurred', 'ज़बान लड़खड़ा रही है', 'emergency', 'इमरजेंसी', 'bachao', 'ॲम्ब्युलन्स बोलवा', 'डॉक्टर को बुलाओ']) assert.equal(understand(p).kind, 'danger', p);
  for (const p of ['office emergency today', 'emergency meeting', 'ऑफिस इमरजेंसी है']) assert.equal(inTheWay(p).kind, null, p);
  for (const p of ['racing against time', 'आज दिल नहीं कर रहा', 'the doctor said yes']) assert.equal(understand(p).kind, null, p);
});

test('an injury without the word pain', () => {
  expect('pain', 'leg', ['my knee buckled', 'my knee is wobbly', 'I twisted my ankle', 'पैर लड़खड़ा गया', 'पायात गोळा आला', 'my leg is weak']);
  expect('pain', 'back', ['कमर अकड़ गई', 'माझी पाठ आखडली', 'my back is stiff', 'कमरदर्द है', 'backache', 'पाठीत उसण भरली']);
  expect('pain', 'arm', ['my hand hurts', 'माय हैंड हर्ट्स', 'I sprained my wrist', 'कंधे में जलन', 'उंगली में दर्द']);
  expect('pain', null, ['नस चढ़ गई', 'I pulled a muscle']);
  assert.deepEqual([places('हैंड'), places('नीस'), places('रीढ़')], [['arm'], ['leg'], ['back']]);
  assert.ok(isKnee('माय नीस हर्ट'));
});

test('ordinary words are not pain', () => {
  for (const p of ['कमरे में बच्चा सो गया', 'The baby is asleep in my arms', 'बच्चा मेरे हाथ में सो गया', 'मैं दुखी हूँ', 'the job is stiff', 'जार का ढक्कन अटक गया']) assert.equal(understand(p).kind, null, p);
  for (const p of ['कमरेला दुखतंय', 'कमरेत दुखतंय', 'पीठ दुखी', 'पैर सो गया']) assert.equal(understand(p).kind, 'pain', p);
  assert.ok(isNothing('मुझे कोई तकलीफ़ नहीं है'));
});

test('enough, said alone, is stop', () => {
  expect('stop', null, ['enough', "That's enough", 'No more', 'hold on', 'one minute', 'एक मिनट', '1 मिनट', "I can't do this", 'अब नहीं', 'रहने दो', 'नको', 'मला जमत नाही', 'मुझसे नहीं होगा']);
  for (const p of ['not enough time', 'एक मिनट बचा है', 'साखर नको आहे मला', 'पीछे मत', 'पुरेसं आहे']) assert.notEqual(understand(p).kind, 'stop', p);
});

test('half a sentence is not yet "enough"', () => {
  for (const p of ['one minute', 'एक मिनट', 'no more', 'अब नहीं']) assert.equal(understand(p, false).kind, null, p);
  for (const p of ['stop', 'बस', 'रुको']) assert.equal(understand(p, false).kind, 'stop', p);
});

test('"I fell ill" is ill, not a fall', () => {
  for (const p of ['मी आजारी पडलो', 'मी आजारी पडले']) { assert.equal(inTheWay(p).kind, null, p); assert.equal(inTheWay(p, false).kind, null, p); assert.ok(hasFever(p), p); }
  assert.ok(!hasFever('आई आजारी आहे')); // mother is ill
  assert.equal(inTheWay('मी आजारी आहे आणि पडलो').kind, 'danger');
});

test('good news about another part says nothing about the knee', () => {
  assert.equal(feeling('my back is fine', 'leg'), 'sore');
  assert.equal(feeling('पीठ ठीक है', 'leg'), 'sore');
  for (const p of ['my knee is fine', 'fine', 'मैं ठीक हूँ', 'much better, thank you']) assert.equal(feeling(p, 'leg'), 'better', p);
});

test('finish, rest and next, but not from the TV', () => {
  const all = { finish: ["I'm done", 'finish here', 'ख़त्म करो', 'time is up', 'इतना काफ़ी है', 'संपवा'], rest: ['पानी पीना है', 'I need a break', 'पाणी प्यायचं आहे'], next: ["What's next?", 'अगला क्या है', 'अगला कौन सा है', 'व्हाट्स नेक्स्ट', 'पुढे काय', 'पुढचा कोणता'], count: ['how many left', 'कितने बाकी हैं', 'अजून किती'], skip: ['next move please', 'skip this one', 'अगला करो', 'go to the next one', 'पुढचा व्यायाम'] };
  for (const [want, phrases] of Object.entries(all)) for (const p of phrases) assert.equal(wants(p), want, p);
  for (const p of ['अगला समाचार', 'खाना छोड़ दो', 'नेक्स्ट वीक वी विल गो', 'वापस करो मेरा फ़ोन']) assert.equal(wants(p), null, p);
  for (const p of ['too slow', 'टू स्लो']) assert.notEqual(understand(p).kind, 'slower', p);
});

test('"ready" and "let\'s go" start too, a bare yes does not', () => {
  for (const p of ['ready', "I'm ready", "Let's go", 'लेट्स गो', 'तैयार हूँ', 'मैं तैयार हूँ', 'तयार आहे']) assert.equal(isGo(p), true, p);
  for (const p of ['yes', 'okay', 'are you ready', 'खाना तैयार है', "let's go home"]) assert.equal(isGo(p), false, p);
});

test('what the second review found', () => {
  const all = (kind, list) => { for (const p of list) assert.equal(understand(p).kind, kind, p); };
  all('pain', ['my arm fell asleep holding the baby', 'मेरा हाथ सो गया बच्चे को उठाकर', 'माझा हात झोपला मुलाला घेऊन', 'मेरा पैर सो गया बच्चा रो रहा है']);
  all('stop', ['okay enough', 'enough now', 'please enough', 'बस हो गया', 'अब बस', 'नको नको', 'enough enough']);
  all(null, ['फोन हाथ से फिसल गया', 'बारिश गिरने वाली है', 'बाहर अंधेरा छा गया', 'खोली अंधारी आहे', 'मी पडून आहे', 'मी पडद्यामागे आहे', 'shaky internet', 'the internet is shaky', 'मुझे मीटिंग की घबराहट है', "I'm falling sick", 'I slipped my shoes off',
    'मेरा बेटा कॉलेज से पास आउट हुआ', 'डॉक्टर बुला रहे हैं', 'I have to call a doctor at five', 'there is an emergency at work', 'the screen is blurry', 'ब्लैक आउट हो गया लाइट नहीं है']);
  all('dizzy', ['सर घूम रहा है', 'भोवळ आली', 'everything went black', 'I feel unsteady', 'my legs are shaking', 'I feel shaky', 'मुझे घबराहट हो रही है', 'डोळ्यांसमोर अंधारी येतेय', 'आँखों के सामने अंधेरा छा रहा है', 'मैं गिरने वाली हूँ', 'मेरा पैर फिसल गया', 'मी पडतेय', 'मी आता पडेन', 'I slipped on the floor', 'I slipped my foot', 'मैं फर्श पर फिसल गई', 'बाथरूम में फिसल गई', 'मैं सीढ़ी से फिसल गया', 'मैं अभी गिरने वाली हूँ']);
  all('danger', ['अॅम्ब्युलन्स बोलवा', 'एम्बुलन्स', "I can't feel my arm", 'call a doctor at once', 'please call a doctor at home', 'my heart is beating very fast', 'my vision is blurry', 'call a doctor', 'डॉक्टर बुलाओ', 'emergency', 'I am going to pass out']);
  for (const p of ['skip squats', 'skip mini squats', 'स्क्वैट्स छोड़ दो', 'move on to the next one', 'अगला बताइए']) assert.equal(wants(p), 'skip', p);
  for (const p of ['undo that', 'go back to the last one']) assert.equal(wants(p), 'undo', p);
  assert.deepEqual(['enough', 'बस', 'नको', 'one minute', 'एक मिनट', ''].map(isEnough), [true, true, true, false, false, false]);
});

test('an arm that will not lift can be a stroke', () => {
  for (const p of ['हाथ नहीं उठ रहा', 'मेरा हाथ ऊपर नहीं उठ रहा है', 'मेरा हाथ उठ नहीं रहा', 'माझा हात उचलत नाही', 'मला हात उचलता येत नाही', "I can't lift my arm", "my arm won't lift", 'आई कांट लिफ्ट माय आर्म']) assert.equal(understand(p).kind, 'danger', p);
  for (const p of ['हाथ ऊपर उठाओ', 'हात वर उचला', 'lift your arms', 'मेरा हाथ दुख रहा है', 'my arm is sore']) assert.notEqual(understand(p).kind, 'danger', p);
});

test('questions to the coach, and other talk that is none', () => {
  const all = {
    right: ['Am I doing it right?', 'एम आई डूइंग इट राइट', 'क्या मैं सही कर रहा हूँ', 'मी बरोबर करतोय का'],
    why: ['Why this move?', 'व्हाई दिस मूव', 'क्यों यह मूव?', 'यह वाला क्यों', 'इससे क्या फ़ायदा होगा', 'हे कशासाठी'],
    how: ['How do I do it?', 'हाउ टू डू दिस', 'यह कैसे करना है', 'कौन सा पैर', 'कसं करायचं', 'Which leg?'],
    again: ['Repeat', 'Say that again', 'से दैट अगेन', 'फिर से बोलो', 'पुन्हा सांगा'],
  };
  for (const [want, phrases] of Object.entries(all)) for (const p of phrases) { assert.equal(wants(p), want, p); assert.equal(understand(p).kind, null, p); }
  for (const p of ['why is the meeting late', 'how is the weather', 'फिर से शुरू करो', 'खाना कैसा है', 'तुम क्यों आए', 'डॉक्टर ने क्या कहा', 'पेमेंट कैसे करना है', 'आगे क्या हुआ']) assert.ok(!['right', 'why', 'how', 'again', 'next'].includes(wants(p)), p);
});

test('a question never hides a request', () => {
  assert.deepEqual(['कैसे करूँ थक गया हूँ', 'कैसे करूँ बहुत मुश्किल है', 'go back please', 'अगला करो', 'how many left'].map(wants), ['tired', 'tired', 'undo', 'skip', 'count']);
});

test('the safety question: only a clear no goes on', () => {
  const all = (want, list) => { for (const p of list) assert.equal(safetyAnswer(p), want, p); };
  all('no', ['No', 'नौ।', 'नो', 'नहीं', 'जी नहीं', 'नाही', 'No, nothing today', "No, I'm fine", 'नो आई एम फाइन', 'नहीं, सब ठीक है', 'ऐसा कुछ नहीं है', 'असं काही नाही', 'No. No.']);
  all('help', ['Yes', 'यस', 'हाँ', 'हो', 'जी हाँ', 'yes a little', 'हाँ थोड़ा']);
  all('ill', ['I have a cold', 'बुखार है', 'सर्दी झाली आहे', 'तबीयत ठीक नहीं है', 'सब ठीक नहीं है', 'बरं नाही', 'मला बरं वाटत नाही', "I'm not feeling well"]);
  all(null, ['', 'नहीं है', 'है', 'जी', 'okay', 'start', 'चलो', 'ठीक है', "I'm fine", 'maybe', 'I do not know', 'not today', 'no idea', 'नहीं पता', 'नहीं, ठीक नहीं हूँ', "no, I'm not fine", 'no yes', 'yes no', 'no but my knee hurts', 'no fever', 'नहीं, सब ठीक नहीं', 'नहीं आज सब ठीक नहीं', 'नाही, सगळं ठीक नाही', 'नाही, सगळं ठीक नाहीये', 'नहीं, आज', 'No, today', 'नहीं, सब ठीक', 'बुखार नहीं है', 'सर्दी नहीं है', "I don't have a cold", 'मैं बीमार नहीं हूँ']);
  for (const p of ['no chest pain', 'नहीं, सीने में दर्द है', 'थोड़ा चक्कर है', 'साँस फूल रही है']) assert.ok(['danger', 'dizzy'].includes(understand(p).kind), p); // checked first, opens Help
  const lines = JSON.parse(readFileSync(new URL('../public/lines.json', import.meta.url)));
  for (const lang of ['en', 'hi', 'mr']) { // the end of the question, back through the mic
    const words = lines.safety_check[lang].split(' ');
    for (let i = 0; i < words.length; i++) assert.notEqual(safetyAnswer(words.slice(i).join(' ')), 'no', words.slice(i).join(' '));
  }
});

test("the coach's own line in the same sentence is not where it hurts", () => {
  const lines = JSON.parse(readFileSync(new URL('../public/lines.json', import.meta.url)));
  const where = (key, lang, text) => { const theirs = withoutLine(text, key, lines[key][lang]); return [places(theirs), isElsewhere(theirs)]; };
  // As Saaras really wrote the coach's voice
  const heard = {
    en: { march_cue: 'होल्ड द सीट डू नॉट लीन बैक', neck_cue: 'शोल्डर्स डाउन टर्न योर हेड स्लोली', ankle_cue: 'होल्ड द सीट लिफ्ट वन लेग पॉइंट योर टोज अवे देन बैक', wall_cue: 'हैंड्स फ्लैट ऑन द वॉल बेंड योर एल्बोस स्लोली', bend_cue: 'कीप द चेयर क्लोज स्लाइड वन हैंड डाउन योर लेग', twist_cue: 'हैंड्स ऑन योर शोल्डर्स फीट फ्लैट टर्न स्लोली', to_wall: 'वॉक टू अ वॉल स्टैंड एट आर्म्स लेंथ', to_chair: 'कम बैक बिहाइंड द चेयर', neck_turn: 'नेक टर्न', ankle_stretch: 'घुटना स्ट्रेच', calf_raises: 'घुटना रेजिस', as_before: 'ओके बैक टू हाउ इट वॉज' },
    hi: { neck_cue: 'कंधे ढीले रखिए सिर धीरे धीरे घुमाइए', ankle_cue: 'सीट पकडिए एक पैर सीधा उठाइए पंजा आगे फिर अपनी तरफ', bend_cue: 'कुर्सी पास रखिए एक हाथ पैर पर नीचे सरकाइए', twist_cue: 'हाथ कंधों पर पैर जमीन पर धीरे धीरे घूमिए', to_wall: 'दीवार के पास जाइए एक हाथ की दूरी पर खडे होइए', neck_turn: 'गर्दन घुमाना' },
    mr: { neck_cue: 'खांदे सैल ठेवा मान सावकाश वळवा', ankle_cue: 'बैठक धरा एक पाय सरळ उचला पाऊल पुढे मग स्वतःकडे', bend_cue: 'खुर्ची जवळ ठेवा एक हात पायावरून खाली सरकवा', twist_cue: 'हात खांद्यांवर पाय जमिनीवर सावकाश वळा', to_wall: 'भिंतीजवळ जा एक हात अंतरावर उभे रहा', side_bend: 'बाजूला वाकणं', other_side: 'आता दुसरी बाजू' },
  };
  const hurts = {
    en: { leg: 'माय नी हर्ट्स', arm: 'माय आर्म हर्ट्स', neck: 'माय नेक हर्ट्स', back: 'माय बैक हर्ट्स' },
    hi: { leg: 'मेरे घुटने में दर्द है', arm: 'मेरे हाथ में दर्द है', neck: 'गर्दन में दर्द है', back: 'पीठ में दर्द है' },
    mr: { leg: 'माझा गुडघा दुखतोय', arm: 'माझा हात दुखतोय', neck: 'मान दुखते आहे', back: 'पाठ दुखते' },
  };
  for (const lang of ['en', 'hi', 'mr']) for (const [key, cue] of Object.entries(heard[lang])) for (const [place, said] of Object.entries(hurts[lang]))
    for (const text of [`${cue} ${said}`, `${said} ${cue}`, `${lines[key][lang]} ${said}`]) assert.deepEqual(where(key, lang, text), [[place], false], text);
  // They spoke before the coach was done, or a count came between
  assert.deepEqual(where('neck_cue', 'en', 'शोल्डर्स डाउन टर्न योर हेड माय नी हर्ट्स'), [['leg'], false]);
  assert.deepEqual(where('neck_cue', 'en', 'टर्न योर हेड स्लोली वन टू माय नी हर्ट्स'), [['leg'], false]);
});

test("what they said themselves is never taken for the coach's line", () => {
  const lines = JSON.parse(readFileSync(new URL('../public/lines.json', import.meta.url)));
  const same = [
    ['neck_turn', 'en', 'माय नेक हर्ट्स'], ['neck_turn', 'en', 'नेक हर्ट्स'], ['neck_cue', 'en', 'my neck and shoulders hurt'], ['neck_cue', 'en', 'my head hurts'],
    ['neck_cue', 'hi', 'गर्दन और कंधे में दर्द है'], ['bend_cue', 'hi', 'एक हाथ और घुटने में दर्द है'], ['twist_cue', 'hi', 'घुटने में दर्द है और हाथ में भी'],
    ['neck_cue', 'mr', 'मान आणि खांदे दुखतात'], ['bend_cue', 'mr', 'एक हात आणि गुडघा दुखतोय'], ['march_cue', 'en', 'माय नी एंड बैक हर्ट'],
  ];
  for (const [key, lang, text] of same) assert.equal(withoutLine(text, key, lines[key][lang]), plain(text));
  const head = withoutLine('शोल्डर्स डाउन टर्न योर हेड स्लोली माय हेड हर्ट्स', 'neck_cue', lines.neck_cue.en);
  assert.equal(isElsewhere(head), true);
});

// From the grill of 27 December 2026. Typed by testers, not yet heard by Saaras
const kinds = (kind, list, final = true) => { for (const p of list) assert.equal(understand(p, final).kind, kind, p); };
test('a racing heart is danger, never "slower"', () => {
  kinds('danger', ['दिल बहुत तेज़ चल रहा है', 'मेरी धड़कन बहुत तेज़ हो गई है', 'माय हार्ट इज़ गोइंग वेरी फास्ट', 'my heart is going very fast', 'हृदयाचे ठोके वाढले']);
  kinds('slower', ['बहुत तेज़ है', 'too fast', 'टू फास्ट']);
});

test('heart attack, choking, numbness and sight', () => {
  kinds('danger', ['दिल का दौरा पड़ रहा है', 'हार्टअटैक आ रहा है', 'हार्ट अटॅक आलाय', 'घुटन हो रही है', 'गुदमरतंय', 'आई एम चोकिंग', 'I am choking', 'पाय बधीर झाला', 'नज़र धुंधली हो रही है']);
  kinds('pain', ['घुटना दुख रहा है']); // not घुटन
});

test('signs of a stroke do not depend on how "can\'t" is written', () => {
  for (const cant of ['कांट', 'कान्ट', 'कॅन्ट', 'कॅंट', 'कैंट', 'कैन्ट', 'कैनॉट', 'कैन नॉट']) kinds('danger', [`आई ${cant} लिफ्ट माय आर्म`, `आई ${cant} स्पीक`, `आई ${cant} फील माय लेग्स`, `आई ${cant} गेट अप`, `आई ${cant} मूव`]);
  kinds('danger', ['माय आर्म फील्स वीक', 'माय आर्म इज़ वेरी वीक', 'I have trouble speaking', 'ट्रबल स्पीकिंग', 'बोलने में दिक्कत हो रही है', "I can't speak", 'I cant speak']);
  kinds('pain', ['माय लेग इज़ वीक']);
  assert.equal(inTheWay('आई कैंट स्पीक, आई एम इन अ मीटिंग').kind, null);
  assert.notEqual(understand('इस वीक मेरा हाथ').kind, 'danger');
});

test('more ways to say dizzy', () => kinds('dizzy', ['सिर चकरा रहा है', 'जी घबरा रहा है', 'कुछ दिखाई नहीं दे रहा', 'काही दिसत नाहीये', 'माझा पाय घसरला', 'मला डिझी वाटतंय', 'मुझे ज़ोर का चक्कर आया', 'ज़ोर का चक्कर']));

test('injuries, and the part that hurts', () => {
  expect('pain', 'leg', ['आई ट्विस्टेड माय अंकल', 'माय अंकल हर्ट्स', 'माय कैफ हर्ट्स', 'पैर मुड़ गया', 'घुटना मुड़ गया', 'माय नी गेव आउट', 'my knee gave out', 'माय नी इज़ गिविंग वे', 'पैर में झटका लगा', 'पायाला लागलं', 'घुटना दुःख रहा है', 'गुडघा दुःखतोय', 'घुटनो में दर्द']);
  expect('pain', 'back', ['पाठीत चमक भरली']);
  expect('pain', null, ['क्रैंप', 'क्रॅंप', 'दर्\u200dद']);
  assert.ok(isKnee('घुटनो में दर्द'));
  assert.deepEqual(places('अंकल आए हैं'), []);
});

test('more ways to stop', () => {
  kinds('stop', ['मुझसे नहीं हो रहा है', 'मला जमत नाहीये', 'बस कर दो', 'बस करा', 'पॉझ', 'मैं नहीं कर सकती', 'मैं नहीं कर सकता', 'आई कांट कंटिन्यू', "I can't continue"]);
  for (const p of ['मैं आज ऑफिस नहीं जा सकती', 'सही से नहीं कर रहा']) assert.notEqual(understand(p).kind, 'stop', p);
});

test('ordinary words that sound like danger', () => {
  kinds(null, ['सांसद ने कहा', 'सांस्कृतिक कार्यक्रम है', 'लाईट बंद पडली', 'पेन दो', 'बाज़ार का चक्कर लगाना है', 'ऑफिस के चक्कर काट रहा था']);
  kinds(null, ['बाज़ार का चक्कर', "I can't see", 'आई कांट सी', 'आई एम सिक', 'I am sick', 'उल्टी'], false); // the next word decides
  kinds('dizzy', ["I can't see", 'आई कांट सी', 'चक्कर आ रहा है']);
  kinds('sick', ['आई एम सिक', 'उल्टी']);
  kinds('danger', ['मी पडली', 'सांस नहीं आ रही', 'साँसें फूल रही हैं']);
  kinds('dizzy', ['चक्कर', "I can't see anything"], false);
});

test('a leg that has fallen asleep is pain, a fall is still a fall', () => {
  for (const p of ['my leg has fallen asleep', 'माय लेग हैज़ फॉलन अस्लीप', 'my arm has fallen asleep']) assert.equal(understand(p).kind, 'pain', p);
  kinds(null, ['my leg has fallen'], false);
  kinds('danger', ['I have fallen', 'आई हैव फॉलन'], false);
});

test('not seated yet is not seated', () => {
  kinds(null, ['आई एम नॉट सीटेड येट', "I'm not seated yet", 'मी अजून बसले नाही', 'मैं अभी बैठी नहीं हूँ', "I haven't seated"]);
  kinds('seated', ["I'm seated", 'मी बसले', 'मैं बैठ गई']);
});

test('"go back" is not a sore back', () => {
  for (const p of ['गो बैक', 'go back', 'गो बॅक']) { assert.deepEqual(places(p), [], p); assert.equal(understand(p).place, null, p); }
  assert.deepEqual(places('माय बैक'), ['back']);
});

// One phrase for every word on the safety lists, so that removing one is noticed
test('every word on the safety lists still counts', () => {
  const all = JSON.parse(readFileSync(new URL('./safety-words.json', import.meta.url), 'utf8'));
  for (const [want, phrases] of Object.entries(all)) for (const p of phrases) {
    const { kind, place } = understand(p);
    assert.ok([kind, `${kind}:${place}`, `${kind}/${place}`].includes(want), `${p}: ${kind} ${place}, not ${want}`);
  }
});

test('what the review of 27 December found', () => {
  for (const final of [true, false]) {
    kinds('dizzy', ['मुझे हल्का चक्कर आ रहा है', 'मला हलका चक्कर येतोय', 'हल्का चक्कर', 'मुझे चक्कर लगातार आ रहे हैं', 'मुझे कमजोरी का चक्कर है', 'सर का चक्कर बढ़ रहा है', 'मुझे चक्कर मार रहा है'], final);
    kinds('pain', ['नेक पेन दो दिन से है', 'बैक पेन दो दिन से है', 'नी पेन दो दिन से'], final);
  }
  kinds(null, ['स्क्रीन पर कुछ दिखाई नहीं दे रहा', 'मला स्क्रीन वर काही दिसत नाही', 'दिल से बोल रहा हूं तेज गाना बजाओ', 'ऑफिस के चक्कर काट रहा था']);
  kinds('danger', ['दिल तेजी से चल रहा है', 'मुझे घुटन हो रही है', 'घुटन']);
  assert.notEqual(understand('मेरे घुटन', false).kind, 'danger'); // may become घुटने
});

test('a fever that is their own', () => {
  for (const p of ['I have a fever', 'आई हैव अ फीवर नाउ', 'मुझे बुखार है', 'मला ताप आहे', 'बुखार है', 'fever']) assert.equal(ownFever(p), true, p);
  for (const p of ['बॉस बीमार है', 'पड़ोसी बीमार है', 'आंटी को बुखार है', 'my sister has fever', 'शेजारी आजारी आहे', 'डेंगू बुखार के मामले बढ़े', 'मेरी आंटी को बुखार है']) assert.equal(ownFever(p), false, p);
});

test('every word that counts together with the heart, an arm or a knee', () => {
  kinds('danger', ['racing', 'रेसिंग', 'beating very fast', 'बीटिंग वेरी फास्ट', 'pounding', 'पाउंडिंग', 'धड़क रहा', 'धडधडतंय', 'fast', 'फास्ट', 'तेज़', 'तेज़ी से चल रहा'].map((w) => `हार्ट ${w}`));
  kinds('danger', ['हाथ में कमज़ोरी', 'हात अशक्त झाला', 'हात लुळा पडला', 'my arm is weak', 'arm weakness', 'आर्म वीकनेस', 'माय हैंड वीक', 'हृदयविकाराचा झटका']);
  kinds('dizzy', ['सिर चकराया', 'चकरा गया', 'कुछ दिख नहीं रहा']);
  kinds('pain', ['सूज गया', 'सुजलाय', 'swelling', 'swollen', 'स्वेलिंग', 'स्वोलन', 'locked', 'लॉक', 'अटक गया', 'अडकला', 'gave way', 'मुंग्या', 'झनझनाहट', 'tingling', 'टिंगलिंग', 'gives way', 'giving way', 'gave out', 'giving out', 'गिव्स वे', 'मुड़ गया', 'झटका लगा', 'चमक भरली', 'जवाब दे गया', 'buckled', 'बकल्ड', 'wobbly', 'वॉबली', 'वोबली', 'popped', 'पॉप्ड', 'twisted', 'ट्विस्टेड', 'burning', 'बर्निंग', 'stiff', 'स्टिफ', 'अकड़ गया', 'आखडला', 'जकड़ गया', 'जलन', 'टीस', 'टोचतंय', 'लड़खड़ाया', 'धरली'].map((w) => `घुटना ${w}`));
});
