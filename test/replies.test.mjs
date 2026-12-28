import test from 'node:test';
import assert from 'node:assert/strict';
import { actionsFor, checkedReply, contextOf, localReply, safetyMeaning, seatedConfirmation } from '../public/replies.js';
const context = (screen, extra = {}) => ({ screen, hasMoves: true, needsSeat: false, place: 'leg', ...extra });
const action = (text, c, name) => checkedReply(text, c, { action: name, evidence: text }).action;

test('readiness and polite start requests work in the appropriate context', () => {
  for (const text of ["Let's go", 'Can we start?', 'Could we please begin now?', "I'm ready", 'लेट्स गो']) {
    for (const screen of ['plan', 'paused', 'eased']) assert.equal(localReply(text, context(screen)), 'start', text);
    assert.equal(localReply(text, context('check')), 'clarify', text);
  }
  assert.equal(localReply("No, I'm fine, let's go", context('check')), 'safety_clear');
  assert.equal(localReply("I don't have any of those symptoms", context('check')), 'safety_clear');
});

test('a safety denial is scoped, never a blanket cancellation of later symptoms', () => {
  assert.equal(safetyMeaning('I have no chest pain').kind, null);
  assert.equal(localReply('I have no chest pain', context('check')), 'clarify');
  for (const final of [false, true]) {
    assert.equal(safetyMeaning('no chest pain but I feel dizzy', final).kind, 'dizzy');
    assert.equal(safetyMeaning('no chest pain but I cannot breathe', final).kind, 'danger');
  }
  assert.equal(safetyMeaning('no chest', false).kind, null);
  assert.equal(safetyMeaning('my chest hurts', false).kind, 'danger');
});

test('a model cannot provide health clearance or consent for missing posture', () => {
  for (const text of ["let's go", "I'm fine", 'ready', 'yes', 'no but I feel dizzy', 'no chest pain']) assert.equal(action(text, context('check'), 'safety_clear'), 'clarify', text);
  assert.equal(action('no', context('check'), 'safety_clear'), 'safety_clear');
  const c = context('eased', { needsSeat: true });
  for (const text of ['ready', "let's go", "I'm going to sit", "I'm not seated", "I haven't sat down", "I'm standing behind the chair"]) assert.equal(action(text, c, 'seat_confirmed'), 'clarify', text);
  assert.equal(action("let's go", c, 'start'), 'clarify');
});

test('completed sitting confirmations accept natural replies and transcribed English', () => {
  const c = context('eased', { needsSeat: true });
  for (const text of ['im on chair', "I'm on the chair", "I'm seated", 'I am sitting', 'I am already sitting on my chair', 'आई एम ऑन द चेयर', 'बैठ गया', 'मी बसलो']) {
    assert.ok(seatedConfirmation(text), text);
    assert.equal(action(text, c, localReply(text, c)), 'seat_confirmed', text);
  }
  assert.equal(action('My bottom is now on the seat', c, 'seat_confirmed'), 'seat_confirmed');
});

test('followup separates clearer wellbeing replies from unrelated speech and qualifiers', () => {
  const c = context('followup');
  assert.equal(localReply("I'm fine, let's go", c), 'better');
  assert.equal(localReply('The weather is nice', c), null);
  for (const text of ['a little better', 'still hurts', 'not better', 'My neck is fine', 'better yesterday']) assert.equal(action(text, c, 'better'), 'clarify', text);
  assert.equal(action('The knee has completely recovered', c, 'better'), 'better');
});

test('model output is grounded, screen-limited and subordinate to urgent reports', () => {
  const c = context('plan');
  assert.equal(checkedReply('hello', c, { action: 'start', evidence: 'go' }).action, 'clarify');
  assert.equal(action('ready but my knee hurts', c, 'start'), 'clarify');
  assert.equal(action('my chest hurts, start', c, 'start'), 'clarify');
  assert.equal(action('start', context('where'), 'start'), 'clarify');
  assert.equal(action('begin', context('plan', { hasMoves: false }), 'start'), 'clarify');
  assert.equal(action('Can we carry on with the exercise now?', context('paused'), 'start'), 'start');
  assert.equal(action('Please explain the last instruction once more for me', context('moving'), 'repeat'), 'repeat');
  assert.equal(checkedReply('start', c, { action: 'execute_code', evidence: 'start' }).action, 'clarify');
  assert.equal(action('I am there', context('moving'), 'arrived'), 'clarify');
  assert.equal(action('I am there', context('moving', { target: 'chair' }), 'arrived'), 'arrived');
});

test('context rejects unknown screens and strips unsupported capabilities', () => {
  assert.equal(contextOf({ screen: 'doctor', actions: ['safety_clear'] }), null);
  const c = contextOf({ screen: 'paused', prompt: 'x'.repeat(500), needsSeat: 'true', actions: ['safety_clear'], target: 'moon' });
  assert.equal(c.prompt.length, 300);
  assert.equal(c.needsSeat, false);
  assert.equal(c.target, null);
  assert.ok(!actionsFor(c).includes('safety_clear'));
});

test('longer explicit safety denial can be interpreted without accepting partial denials or uncertainty', () => {
  const c = context('check');
  assert.equal(action("No, everything feels normal today and I'm ready when you are", c, 'safety_clear'), 'safety_clear');
  for (const text of ['No idea whether these symptoms are normal', 'No chest pain but maybe dizziness', 'No, I am not feeling well', 'No chair, everything else is good', 'No symptoms except I feel dizzy']) {
    assert.equal(action(text, c, 'safety_clear'), 'clarify', text);
  }
});

test('a waiting chair prompt accepts equipment confirmation without treating absence as availability', () => {
  const c = context('plan', { hasMoves: false });
  assert.equal(localReply('I have a chair now', c), 'chair_available');
  assert.equal(action('I have no chair', c, 'chair_available'), 'clarify');
});

test('Hindi and Marathi transcripts preserve denial scope and completed-posture checks', () => {
  for (const text of ['नो चेस्ट पेन', 'सीने में दर्द नहीं है', 'छातीत दुखत नाही']) assert.equal(safetyMeaning(text).kind, null, text);
  assert.equal(safetyMeaning('नो चेस्ट पेन लेकिन चक्कर आ रहे हैं').kind, 'dizzy');
  assert.equal(localReply('नो आई एम फाइन लेट्स गो', context('check')), 'safety_clear');
  const c = context('eased', { needsSeat: true });
  for (const text of ['मैं बैठूंगा', 'मी खुर्चीवर बसणार', 'आई एम गोइंग टू सिट', 'मी खुर्चीच्या मागे उभा आहे']) assert.equal(action(text, c, 'seat_confirmed'), 'clarify', text);
  assert.equal(action('मी खुर्चीवर बसलो', c, localReply('मी खुर्चीवर बसलो', c)), 'seat_confirmed');
});

test('general symptom denials accept natural phrasing, and pre-check pain cannot enter a session recovery path', () => {
  const c = context('check');
  for (const text of ["I don't have any symptoms at all", "I haven't experienced any of those symptoms today", 'None of those symptoms apply to me']) assert.equal(action(text, c, 'safety_clear'), 'safety_clear', text);
  assert.equal(action('everything aches', c, 'pain_elsewhere'), 'clarify');
  assert.equal(action('something feels wrong', c, 'pain_unknown'), 'clarify');
});

test('uncertain remembered-pain replies are clarified instead of recorded as soreness or improvement', () => {
  const c = context('followup');
  for (const text of ['not sure', 'no idea', "I don't know", 'maybe better', 'पता नहीं', 'माहित नाही']) {
    assert.equal(localReply(text, c), null, text);
    assert.equal(action(text, c, 'sore'), 'clarify', text);
    assert.equal(action(text, c, 'better'), 'clarify', text);
  }
});

test('natural denial of remembered pain means recovery only without qualifiers or conflicting symptoms', () => {
  const c = context('followup');
  for (const text of ["My knee doesn't hurt anymore", 'It is not sore now', 'My knee is no longer painful', 'There is no pain in my knee now', 'घुटने में दर्द नहीं है']) assert.equal(action(text, c, localReply(text, c) ?? 'better'), 'better', text);
  for (const text of ["My knee doesn't hurt as much", "It doesn't hurt when I sit", 'There is no pain but I feel dizzy', 'My neck is no longer sore', 'No pain sometimes']) assert.equal(action(text, c, 'better'), 'clarify', text);
});

test('long explicit safety denials also work when English STT uses Hindi letters', () => {
  const c = context('check');
  for (const text of ['आई डोंट हैव एनी सिम्पटम्स एट ऑल', 'नो एवरीथिंग इज नॉर्मल टुडे', 'इनमें से कोई तकलीफ नहीं है', 'मला यापैकी काहीच नाही']) assert.equal(action(text, c, 'safety_clear'), 'safety_clear', text);
  for (const text of ['नो बट आई एम नॉट फीलिंग वेल', 'नो चेस्ट पेन', 'आई डोंट हैव एनी सिम्पटम्स बट आई एम डिजी']) assert.equal(action(text, c, 'safety_clear'), 'clarify', text);
});

test('equipment confirmation cannot make an explicitly unsafe chair usable', () => {
  for (const text of ['I have a chair but it is broken', 'The chair is wobbly', "I'm seated on a rolling chair"]) {
    assert.equal(action(text, context('plan', { hasMoves: false }), 'chair_available'), 'clarify', text);
    assert.equal(action(text, context('eased', { hasMoves: true, needsSeat: true }), 'seat_confirmed'), 'clarify', text);
    assert.equal(seatedConfirmation(text), false, text);
  }
});
