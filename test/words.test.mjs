import test from 'node:test';
import assert from 'node:assert/strict';
import { understand } from '../public/words.js';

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
  expect(null, null, ['', 'थोड़ा धीरे', 'अच्छा सीन है', 'एक दो तीन', 'बस पाँच मिनट', 'meeting है', 'खाना बन गया', 'टॉपिक', 'नीचे', 'पेंसिल']);
  assert.equal(understand('घुटने').kind, null);
});
