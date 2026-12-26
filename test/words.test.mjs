import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { feeling, hasPain, inTheWay, isGo, isElsewhere, isEverywhere, isKnee, isNothing, places, understand } from '../public/words.js';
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
