import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer, request } from 'node:http';
import { connect } from 'node:net';
import { inEnglish, planning, toLimits } from '../plan.mjs';
import { NO_LIMITS } from '../public/planner.js';

const EMPTY = { minutes_words: null, minutes: null, ...Object.fromEntries(Object.keys(NO_LIMITS).filter((k) => k !== 'minutes').map((k) => [k, null])) };
const reply = (answer) => JSON.stringify({ choices: [{ message: { content: JSON.stringify({ ...EMPTY, ...answer }) } }] });
const set = ({ limits }) => Object.fromEntries(Object.entries(limits).filter(([, v]) => v));
const limitsOf = (text, answer = {}) => set(toLimits(text, { ...EMPTY, ...answer }));

async function setUp(t, { sarvam = (req, res) => res.end(reply({})), ...options } = {}) {
  const seen = [];
  const upstream = createServer(async (req, res) => {
    let body = '';
    for await (const part of req) body += part;
    seen.push({ key: req.headers['api-subscription-key'], body: JSON.parse(body) });
    sarvam(req, res);
  });
  await once(upstream.listen(0, '127.0.0.1'), 'listening');
  const app = createServer(planning({ url: `http://127.0.0.1:${upstream.address().port}/`, key: 'secret-key', ...options }));
  await once(app.listen(0, '127.0.0.1'), 'listening');
  const logged = [];
  t.mock.method(console, 'error', (...words) => logged.push(words.join(' ')));
  t.after(() => { for (const s of [app, upstream]) { s.closeAllConnections(); s.close(); } });
  const port = app.address().port;
  const home = `http://127.0.0.1:${port}`;
  const post = (body, headers = {}, method = 'POST') => fetch(`${home}/plan`, { method, headers: { origin: home, ...headers }, body: method === 'GET' ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });
  return { seen, logged, port, home, post };
}

test('the words go to the model with the key, and checked limits come back', async (t) => {
  const { seen, post } = await setUp(t, { key: 'secret-key\n', sarvam: (req, res) => res.end(reply({ tired: 'very tired', minutes_words: '5 minutes', minutes: 5 })) });
  const res = await post({ text: 'I am very tired, I have 5 minutes' });
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { limits: { ...NO_LIMITS, tired: true, minutes: 5 }, quotes: { tired: 'very tired', minutes: '5 minutes' } });
  assert.equal(seen[0].key, 'secret-key');
  assert.equal(seen[0].body.messages.at(-1).content, 'I am very tired, I have 5 minutes');
});

test('words the person never said are dropped', () => {
  assert.deepEqual(limitsOf('मीटिंग है', { soreLeg: 'पैर में दर्द', clothes: 'साड़ी', noChair: '', tired: ' ! ', quiet: 'मीटिंग है' }), { quiet: true });
  assert.deepEqual(limitsOf('I am here now', { tired: 'no', unwell: 'I am' + ' ill' }), {}); // "no" is only part of "now"
  assert.deepEqual(limitsOf('hello', { tired: true, quiet: 7, noWall: ['hello'], minutes_words: 5, minutes: 5 }), {});
});

test('quotes are the original words, whatever the spelling differences', () => {
  const { quotes } = toLimits('अरे, साड़ी पहनी है!', { ...EMPTY, clothes: 'साडी पहनी है।' });
  assert.equal(quotes.clothes, 'साड़ी पहनी है'.normalize('NFC'));
});

test('minutes stay between 1 and 10 and need the words', () => {
  const minutes = (n, words = 'half an hour') => limitsOf('I have half an hour', { minutes: n, minutes_words: words }).minutes;
  assert.deepEqual([minutes(30), minutes(10), minutes(1)], [10, 10, 1]);
  for (const bad of [0, -3, 2.5, '5', null, true]) assert.equal(minutes(bad), undefined);
  assert.equal(minutes(5, null), undefined);
  assert.equal(minutes(5, 'five minutes'), undefined);
});

test('a sore place needs that place in the words, and "fine" is not sore', () => {
  assert.deepEqual(limitsOf('घुटना ठीक है', { soreLeg: 'घुटना ठीक है' }), {});
  assert.deepEqual(limitsOf('I feel stiff', { soreBack: 'stiff' }), {});
  assert.deepEqual(limitsOf('My neck is stiff', { soreNeck: 'My neck is stiff', soreLeg: 'My neck is stiff' }), { soreNeck: true });
});

test('a short quote still counts when the place is elsewhere in the words', () => {
  assert.deepEqual(limitsOf('my knee is really swollen', { soreLeg: 'swollen' }), { soreLeg: true });
  assert.deepEqual(limitsOf('गुडघ्याला सूज आली आहे', { soreLeg: 'सूज आली आहे' }), { soreLeg: true });
});

test('only real danger words mean rest', () => {
  for (const p of ['The baby fell asleep', 'I have to help my son with homework', 'मदत करायची आहे', 'खूप थंडी पडली आहे', 'बेबी फेल असलीप']) assert.deepEqual(limitsOf(p), {}, p);
  for (const p of ['सीने में दर्द है', 'my chest hurts', "I can't breathe", 'I feel faint', 'I feel dizzy', 'मी पडले', 'I fell yesterday', 'help, I fell']) assert.ok(limitsOf(p).unwell, p);
});

test('pain and danger never depend on the model', () => {
  assert.deepEqual(toLimits('मीटिंग है, घुटने में दर्द है', EMPTY).quotes, { soreLeg: 'घुटने में दर्द है' });
  assert.deepEqual(limitsOf('my back and neck hurt'), { soreBack: true, soreNeck: true });
  assert.deepEqual(limitsOf('चक्कर आ रहा है और घुटना दुख रहा है'), { soreLeg: true, unwell: true });
  assert.deepEqual(limitsOf('सीने और हाथ में दर्द है'), { soreArm: true, unwell: true });
});

test('other websites, other methods, bad and oversized requests are refused', async (t) => {
  const { seen, post, home } = await setUp(t);
  assert.equal((await post({ text: 'hi' }, { origin: 'https://evil.example' })).status, 403);
  assert.equal((await post({ text: 'hi' }, { origin: 'null' })).status, 403);
  assert.equal((await fetch(`${home}/plan`, { method: 'POST', body: '{"text":"hi"}' })).status, 403);
  assert.equal((await post(null, {}, 'GET')).status, 405);
  for (const bad of ['', 'oops', 'null', '7', '{}', '{"text":5}', '{"text":" . "}', '{"text":["hi"]}']) assert.equal((await post(bad)).status, 400, bad);
  assert.equal((await post({ text: 'क'.repeat(301) })).status, 413);
  assert.equal((await post({ text: 'x'.repeat(200000) })).status, 413);
  assert.equal(seen.length, 0);
  assert.equal((await post(`{"text":"${'\\u0915'.repeat(300)}"}`)).status, 200);
  const noKey = await setUp(t, { key: '' });
  assert.equal((await noKey.post({ text: 'hi' })).status, 503);
});

test('a body that never ends is cut off', async (t) => {
  const { port, home } = await setUp(t);
  const req = request({ port, host: '127.0.0.1', path: '/plan', method: 'POST', headers: { origin: home } });
  req.on('error', () => {});
  req.write('x'.repeat(5000)); // and no end()
  const [res] = await once(req, 'response');
  assert.equal(res.statusCode, 413);
  req.destroy();
});

test('bad answers from the model give 502, and what people say is never logged', async (t) => {
  const content = (c) => JSON.stringify({ choices: [{ message: { content: c } }] });
  const bad = [
    (res) => res.writeHead(500).end('private detail'),
    (res) => res.writeHead(302, { Location: 'http://127.0.0.1:1/' }).end(),
    (res) => res.end('oops'),
    (res) => res.end('{}'),
    (res) => res.end('null'),
    (res) => res.end(content(null)),
    (res) => res.end(content('मेरी निजी बात')),
    (res) => res.end(content('null')),
    (res) => res.end(content('{"tired":"निजी"}')),
    (res) => res.destroy(),
  ];
  let n = 0;
  const { post, logged } = await setUp(t, { sarvam: (req, res) => bad[n++](res) });
  for (const _ of bad) {
    const res = await post({ text: 'मेरी निजी बात' });
    assert.equal(res.status, 502);
    assert.equal(await res.text(), '');
  }
  assert.equal(logged.length, bad.length);
  assert.doesNotMatch(logged.join(), /निजी|private|127\.0|secret/);
});

test('a slow model is given up on', async (t) => {
  const { post } = await setUp(t, { sarvam: () => {}, timeoutMs: 50 });
  assert.equal((await post({ text: 'hi' })).status, 502);
  assert.equal((await post({ text: 'मेरे पास 5 मिनट हैं और मैं खड़ी नहीं हो सकती' })).status, 502, 'half an answer would offer standing moves');
});

test('daily limits for one visitor and for everyone', async (t) => {
  let who = 'a';
  const { post } = await setUp(t, { visitor: () => who, daily: { each: 2, total: 3 } });
  const ask = async () => (await post({ text: 'hi' })).status;
  await post('oops'); // refused requests cost nothing
  assert.deepEqual([await ask(), await ask(), await ask()], [200, 200, 429]);
  who = 'b';
  assert.deepEqual([await ask(), await ask()], [200, 429]);
});

test('only so many at once, and places come free again', async (t) => {
  const waiting = [];
  const { post, seen } = await setUp(t, { atOnce: 1, sarvam: (req, res) => waiting.push(res) });
  const first = post({ text: 'hi' });
  while (!waiting.length) await new Promise((r) => setTimeout(r, 5));
  assert.equal((await post({ text: 'hi' })).status, 429);
  waiting.pop().writeHead(500).end();
  assert.equal((await first).status, 502);
  const again = post({ text: 'hi' });
  while (!waiting.length) await new Promise((r) => setTimeout(r, 5));
  waiting.pop().end(reply({}));
  assert.equal((await again).status, 200);
  assert.equal(seen.length, 2);
});

test('visitors who hang up do not crash the server', async (t) => {
  const { port, home, post } = await setUp(t, { sarvam: (req, res) => setTimeout(() => res.end(reply({})), 30) });
  const body = '{"text":"hi"}';
  for (const sent of ['{"te', body]) {
    const socket = connect(port, '127.0.0.1').on('error', () => {});
    await once(socket, 'connect');
    socket.write(`POST /plan HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nOrigin: ${home}\r\nContent-Length: ${body.length}\r\n\r\n${sent}`);
    await new Promise((r) => setTimeout(r, 10));
    socket.resetAndDestroy();
  }
  await new Promise((r) => setTimeout(r, 60));
  assert.equal((await post({ text: 'hi' })).status, 200);
});

test('a number of minutes counts even when the model misses it', () => {
  const minutes = (text) => toLimits(text, EMPTY).limits.minutes;
  assert.deepEqual(['Meeting in 5 minutes', '5 मिनट्स', 'फक्त 3 मिनिटं', '45 min'].map(minutes), [3, 5, 3, 10]);
  assert.deepEqual(['0 minutes', 'at 5 o clock', '5 मीटिंग'].map(minutes), [null, null, null]);
  assert.equal(toLimits('Meeting in 5 minutes', EMPTY).quotes.minutes, 'in 5 minutes');
  assert.equal(toLimits('I have 5 minutes', EMPTY).quotes.minutes, '5 minutes');
});

test('staying seated: the model is believed, and a wheelchair does not need it', () => {
  for (const p of ["I can't get up", 'डेस्क नहीं छोड़ सकता', 'स्टैण्ड नहीं कर सकती']) assert.equal(limitsOf(p, { seated: p }).seated, true, p);
  for (const p of ['wheelchair user', 'I am in a wheelchair and cannot stand', 'व्हीलचेयर में हूँ', 'मी व्हीलचेअरवर आहे']) assert.equal(toLimits(p, EMPTY).limits.seated, true, p);
});

test('a fever means rest even when the model misses it, but not someone else\'s', () => {
  const ill = (text) => !!toLimits(text, EMPTY).limits.unwell;
  for (const p of ['दुपारपासून ताप आहे', 'मला ताप आला आहे', 'मुझे बुखार है', 'आई हैव फीवर', 'I have a fever', 'I have a fever, my son is at school', 'बुखार नहीं उतरा', 'ताप उतरला नाही']) assert.equal(ill(p), true, p);
  for (const p of ['मेरे बेटे को बुखार है', 'My daughter has a fever', 'मुलाला ताप आहे', 'आईला ताप आहे', 'बुखार नहीं है', 'no fever today', 'दादी को बुखार है', 'सासूबाईंना ताप आहे', 'नवऱ्याला ताप आहे', 'बुखार उतर गया', 'my fever is gone', 'कल बुखार था अब ठीक है']) assert.equal(ill(p), false, p);
});

test('one quote for everything counts for nothing', () => {
  const p = 'कल ऑफिस जाना है';
  assert.deepEqual(limitsOf(p, { seated: p, noChair: p, noWall: p, clothes: p, tired: p, quiet: p, unwell: p }), {});
  const ill = 'I am ill in bed';
  assert.deepEqual(limitsOf(ill, { seated: ill, tired: ill, unwell: ill }), { seated: true, tired: true, unwell: true });
  assert.equal(limitsOf('chest pain', { seated: 'pain', noChair: 'pain', noWall: 'pain', clothes: 'pain' }).unwell, true);
});

test('no time means a short session, also without a number', () => {
  const minutes = (text, answer) => limitsOf(text, answer).minutes;
  for (const p of ['टाइम नहीं है', 'No time today', 'आज वेळच नाही', 'समय कम है', 'मेरे पास वक़्त नहीं', 'आई डोंट हैव मच टाइम', 'घाईत आहे', 'I am in a hurry', 'टाईम नहीं है', 'बिझी आहे', 'वेळ नाहिये', 'फुरसत नहीं है', 'टाइम बिल्कुल नहीं है', 'टाइम ज़्यादा नहीं है', 'मूड नहीं है, बिज़ी हूँ']) assert.equal(minutes(p), 3, p);
  for (const p of ['I have time', 'टाइम है', 'समय की कमी नहीं है', 'जल्दी सोना है', 'last time was hard', 'I am not busy', 'मैं बिजी नहीं हूँ', 'not in a hurry', 'जल्दी में नहीं हूँ', 'घाईत नाही', 'no time limit today', 'मेरे पास कम टाइम नहीं है', 'My husband is busy']) assert.equal(minutes(p), undefined, p);
  assert.equal(minutes('टाइम कम है, चार मिनट', { minutes: 4, minutes_words: 'चार मिनट' }), 4); // their number wins
  assert.equal(toLimits('यार, टाइम नहीं है', EMPTY).quotes.minutes, 'टाइम नहीं');
});

test('a meeting in five minutes leaves time to get there', () => {
  const minutes = (text, n, words) => limitsOf(text, { minutes: n, minutes_words: words }).minutes;
  assert.equal(minutes('Meeting in five minutes', 5, 'five minutes'), 3);
  assert.equal(minutes('मीटिंग पाँच मिनट में है', 5, 'पाँच मिनट'), 3);
  assert.equal(minutes('पाच मिनिटांत मीटिंग आहे', 5, 'पाच मिनिटांत'), 3);
  assert.equal(minutes('leaving in half an hour', 30, 'half an hour'), 10);
  assert.equal(minutes('Meeting in 2 minutes', 2, '2 minutes'), 1);
  for (const [p, words] of [['दस मिनटों में निकलना है', 'दस मिनटों में'], ['दहा मिनिटांनंतर मीटिंग आहे', 'दहा मिनिटांनंतर'], ['मीटिंग आफ्टर टेन मिनट्स', 'टेन मिनट्स'], ['दस मिनट के बाद मीटिंग', 'दस मिनट'], ['दहा मिनिटांमध्ये निघतेय', 'दहा मिनिटांमध्ये'], ['ten minutes from now I leave', 'ten minutes']]) assert.equal(minutes(p, 10, words), 8, p);
  for (const [p, words] of [['something I can do in five minutes', 'five minutes'], ['पाँच मिनट में कुछ करवा दो', 'पाँच मिनट'], ['पाच मिनिटांत काहीतरी सांग', 'पाच मिनिटांत'], ['I have five minutes, in my mind', 'five minutes']]) assert.equal(minutes(p, 5, words), 5, p);
  for (const [p, words] of [['I have five minutes', 'five minutes'], ['पाँच मिनट हैं', 'पाँच मिनट'], ['in office clothes, five minutes', 'five minutes']]) assert.equal(minutes(p, 5, words), 5, p);
});

test('English speakers get their words in English spelling, or no words', async (t) => {
  const heard = 'माय नी इज सोर';
  const server = (answer) => new Promise((done) => { const s = createServer((req, res) => answer(res)).listen(0, '127.0.0.1', () => done(s)); t.after(() => { s.closeAllConnections(); s.close(); }); });
  const spelled = async (answer) => inEnglish({ soreLeg: heard, tired: 'very tired' }, { key: 'k', spellingUrl: `http://127.0.0.1:${(await server(answer)).address().port}/`, spellingMs: 200 });
  assert.deepEqual(await spelled((res) => res.end('{"transliterated_text":"My knee is sore. \\""}')), { soreLeg: 'My knee is sore', tired: 'very tired' });
  for (const bad of [(res) => res.writeHead(429).end(), (res) => res.end('oops'), (res) => res.end('{}'), () => {}]) assert.deepEqual(await spelled(bad), { tired: 'very tired' });
});

test('pain is not a reason to stay seated unless they say so', () => {
  const p = 'कमर में दर्द है';
  assert.deepEqual(toLimits(p, { ...EMPTY, soreBack: p, seated: p }).quotes, { soreBack: p });
  const q = "I can't stand, my back hurts";
  assert.equal(limitsOf(q, { soreBack: q, seated: q }).seated, true);
  assert.equal(limitsOf('desk job, tired', { tired: 'desk job, tired', seated: 'desk job, tired' }).seated, true);
});

test('at most four spellings for one answer, and each quote once', async (t) => {
  let asked = 0;
  const server = createServer((req, res) => { asked++; res.end('{"transliterated_text":"ok"}'); });
  await once(server.listen(0, '127.0.0.1'), 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  const quotes = Object.fromEntries(['क', 'क', 'ख', 'ग', 'घ', 'च', 'छ'].map((quote, i) => [`q${i}`, quote]));
  const got = await inEnglish(quotes, { key: 'k', spellingUrl: `http://127.0.0.1:${server.address().port}/` });
  assert.equal(asked, 4);
  assert.equal(Object.keys(got).length, 5); // the repeated one counts for both
});

test('minutes that are not the time they have', () => {
  const minutes = (text) => toLimits(text, EMPTY).limits.minutes;
  assert.deepEqual(['I walked 20 minutes yesterday', 'मीटिंग 5 मिनट पहले खत्म हुई'].map(minutes), [null, null]);
  assert.deepEqual(['not even 5 minutes', 'मेरे पास 2 मिनट भी नहीं हैं', '5-7 मिनट', '5 to 7 minutes', 'I have 5 minutes'].map(minutes), [3, 1, 5, 5, 5]);
});

test('four sore places in one sentence are all sore', () => {
  const all = 'knee shoulder back and neck are not okay'; // no pain word, so only the model says it
  assert.deepEqual(limitsOf(all, { soreLeg: all, soreArm: all, soreBack: all, soreNeck: all }), { soreLeg: true, soreArm: true, soreBack: true, soreNeck: true });
});

test('minutes that are corrected at once', () => {
  for (const [text, n] of [['I have 10 minutes, no, make it 2', 2], ['10 minutes, sorry, 5 minutes', 5], ['10 मिनट, नहीं 3 मिनट', 3], ['10 minutes, no wall, 2 chairs', 10], ['5 minutes', 5], ['I have 5 minutes, no more than 10 minutes', 5], ['I have 5 minutes, no meeting for 30 minutes', 5], ['I have 5 minutes, sorry, not 10 minutes', 5], ['5 मिनट हैं, नहीं तो 10 मिनट', 5], ['I have 2 minutes, no wall, chair is 10', 2]]) assert.equal(limitsOf(text).minutes, n, text);
  assert.equal(toLimits('10 minutes, no, make it 2', EMPTY).quotes.minutes, 'make it 2');
});

test('one visitor cannot hold every place at once', async (t) => {
  let who = 'a';
  const waiting = [];
  const { post } = await setUp(t, { visitor: () => who, sarvam: (req, res) => waiting.push(res) });
  const held = Array.from({ length: 4 }, () => post({ text: 'tired' }));
  while (waiting.length < 4) await new Promise((r) => { setTimeout(r, 5); });
  assert.equal((await post({ text: 'tired' })).status, 429);
  who = 'b';
  const other = post({ text: 'tired' });
  while (waiting.length < 5) await new Promise((r) => { setTimeout(r, 5); });
  for (const res of waiting) res.end(reply({}));
  assert.deepEqual((await Promise.all([...held, other])).map((r) => r.status), [200, 200, 200, 200, 200]);
});

test('words that are not about time are never the time they have', () => {
  const minutes = (text, words) => limitsOf(text, { minutes: 5, minutes_words: words }).minutes;
  for (const [text, words] of [['yes I am tired', 'yes'], ['मूड नहीं है यार', 'यार'], ['माझा गुडघा', 'माझा'], ['I have office clothes', 'office clothes'], ...['minor pain', 'secret', 'lately tired', 'बसून'].map((w) => [w, w])]) assert.equal(minutes(text, words), undefined, words);
  for (const words of ['half an hour', 'आधा घंटा', 'अर्धा तास', 'पाँच मिनट', 'give me five', 'जल्दी निकलना है', 'बॉस का कॉल है', 'सिक्स', 'पाच', 'leaving soon', 'क्वार्टर ऑफ एन आवर', 'थोड़ा सा समय', 'दहा वाजता निघायचंय', 'bus at nine', 'छः', 'बारह', 'दोनच', 'पाचच', 'बारा', 'twelve', 'not long', 'I have to go', 'lunch break', 'फिफ्टीन', 'ट्वेंटी', '5 mins', 'दो मिनट', 'मिनिटं', 'बस पकडायचीय', 'running late']) assert.equal(minutes(words, words), 5, words);
});

test('conversation endpoint interprets context with bounded actions and grounded evidence', async (t) => {
  const { seen, post } = await setUp(t, { conversation: true, sarvam: (req, res) => res.end(reply({ action: 'start', evidence: 'carry on' })) });
  const response = await post({ text: 'Could we carry on with the exercise?', context: { screen: 'paused', prompt: 'Take a break', actions: ['erase_everything'] } });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { action: 'start', evidence: 'carry on' });
  const sent = seen[0].body;
  assert.ok(sent.messages[0].content.includes('Health reports take priority'));
  assert.ok(!sent.messages.at(-1).content.includes('erase_everything'));
  assert.ok(!sent.response_format.json_schema.schema.properties.action.enum.includes('safety_clear'));
});

test('conversation endpoint fails closed for fabricated, wrong-screen or unsafe interpretations', async (t) => {
  let answer = { action: 'start', evidence: 'start' };
  const { post } = await setUp(t, { conversation: true, sarvam: (req, res) => res.end(reply(answer)) });
  const ask = async (text, context) => (await post({ text, context })).json();
  assert.equal((await ask('hello', { screen: 'plan', hasMoves: true })).action, 'clarify');
  assert.equal((await ask('start', { screen: 'where' })).action, 'clarify');
  answer = { action: 'safety_clear', evidence: "let's go" };
  assert.equal((await ask("let's go", { screen: 'check' })).action, 'clarify');
  answer = { action: 'seat_confirmed', evidence: 'I will sit' };
  assert.equal((await ask('I will sit', { screen: 'eased', hasMoves: true, needsSeat: true })).action, 'clarify');
  answer = { action: 'start', evidence: 'start' };
  assert.equal((await ask('start but my knee hurts', { screen: 'paused' })).action, 'clarify');
});

test('conversation endpoint validates screen context before making an upstream request', async (t) => {
  const { post, seen } = await setUp(t, { conversation: true });
  for (const context of [null, {}, { screen: 'doctor' }, { screen: ['paused'] }]) assert.equal((await post({ text: 'go', context })).status, 400);
  assert.equal(seen.length, 0);
});


test('conversation endpoint agrees with safe local chair replies and prioritizes urgent symptoms', async (t) => {
  const { post, seen } = await setUp(t, { conversation: true, sarvam: (req, res) => res.end(reply({ action: 'clarify', evidence: '' })) });
  const context = { screen: 'eased', needsSeat: true, hasMoves: true };
  const seated = await post({ text: 'im on chair', context });
  assert.deepEqual(await seated.json(), { action: 'seat_confirmed', evidence: 'im on chair' });
  const danger = await post({ text: "I'm seated but my chest hurts", context });
  assert.equal((await danger.json()).action, 'danger');
  assert.equal(seen.length, 0);
});
