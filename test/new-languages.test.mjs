import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LANGUAGE_CODES, LANGUAGES } from '../public/languages.js';
import { TEXT, COACHES } from '../public/text.js';
import { understand, isGo, isNothing, wants, isKnee, hasFever, noTime, feeling } from '../public/words.js';
import { checkedReply, localReply, safetyMeaning, seatedConfirmation } from '../public/replies.js';
import { countingEcho } from '../public/voice-echo.js';
import { toLimits } from '../plan.mjs';

const samples = {
  bn: {
    stop: ['থামুন', 'থামো', 'বন্ধ করুন', 'আর পারছি না'],
    danger: ['আমার বুকে ব্যথা হচ্ছে', 'আমার শ্বাসকষ্ট হচ্ছে', 'আমি অজ্ঞান হয়ে যাচ্ছি', 'সাহায্য করুন', 'আমার হাত দুর্বল লাগছে'],
    dizzy: ['আমার মাথা ঘুরছে', 'আমি পড়ে যাচ্ছি'],
    sick: ['আমার বমি হচ্ছে'],
    pains: { leg: 'আমার হাঁটুতে ব্যথা', arm: 'আমার কাঁধে ব্যথা', back: 'আমার পিঠে ব্যথা', neck: 'আমার ঘাড়ে ব্যথা' },
    slower: 'আরও ধীরে', ready: 'শুরু করুন', denied: 'শুরু করবেন না',
    no: 'এগুলোর কোনোটাই নেই', mixed: 'না আমার মাথা ঘুরছে',
    seated: 'আমি চেয়ারে বসে আছি', future: 'আমি চেয়ারে বসতে যাচ্ছি',
    broken: 'আমি ভাঙা চেয়ারে বসে আছি', repeat: 'আবার বলুন', skip: 'এটা বাদ দিন',
    better: 'এখন ভালো', partial: 'একটু ভালো', recovered: 'ব্যথা নেই', uncertain: 'জানি না', nothing: 'কিছু নেই', fever: 'আমার জ্বর আছে', time: 'আমার সময় নেই', minutes: 'আমার 5 মিনিট আছে',
  },
  te: {
    stop: ['ఆపు', 'ఆపండి', 'ఆగండి', 'ఇక చేయలేను'],
    danger: ['నాకు ఛాతి నొప్పి', 'నాకు ఊపిరి ఆడటం లేదు', 'నేను పడిపోయాను', 'సహాయం చేయండి', 'నా చేయి బలహీనంగా ఉంది'],
    dizzy: ['నాకు తల తిరుగుతోంది', 'నేను పడిపోతున్నాను'],
    sick: ['నాకు వాంతి వస్తోంది'],
    pains: { leg: 'నా మోకాలికి నొప్పి', arm: 'నా భుజంలో నొప్పి', back: 'నా వీపులో నొప్పి', neck: 'నా మెడలో నొప్పి' },
    slower: 'వేగం తగ్గించండి', ready: 'ప్రారంభించండి', denied: 'ప్రారంభించవద్దు',
    no: 'ఈ లక్షణాలు ఏవీ లేవు', mixed: 'లేదు నాకు తల తిరుగుతోంది',
    seated: 'నేను కుర్చీలో కూర్చున్నాను', future: 'నేను కుర్చీలో కూర్చోబోతున్నాను',
    broken: 'నేను విరిగిన కుర్చీలో కూర్చున్నాను', repeat: 'మళ్లీ చెప్పండి', skip: 'దీన్ని దాటవేయండి',
    better: 'ఇప్పుడు బాగుంది', partial: 'కొంచెం బాగుంది', recovered: 'నొప్పి లేదు', uncertain: 'తెలియదు', nothing: 'ఏమీ లేదు', fever: 'నాకు జ్వరం ఉంది', time: 'నాకు సమయం లేదు', minutes: 'నాకు 5 నిమిషాలు ఉన్నాయి',
  },
  gu: {
    stop: ['રોકો', 'થોભો', 'બંધ કરો', 'હવે નહીં થાય'],
    danger: ['મને છાતીમાં દુખાવો છે', 'મને શ્વાસ લેવામાં તકલીફ છે', 'હું બેભાન થઈ જઈશ', 'મદદ કરો', 'મારો હાથ નબળો લાગે છે'],
    dizzy: ['મને ચક્કર આવે છે', 'હું પડી જઈશ'],
    sick: ['મને ઊલટી થાય છે'],
    pains: { leg: 'મારા ઘૂંટણમાં દુખે છે', arm: 'મારા ખભામાં દુખે છે', back: 'મારી પીઠમાં દુખે છે', neck: 'મારી ગરદનમાં દુખે છે' },
    slower: 'હજી ધીમે', ready: 'શરૂ કરો', denied: 'શરૂ કરશો નહીં',
    no: 'આમાંથી કંઈ નહીં', mixed: 'ના મને ચક્કર આવે છે',
    seated: 'હું ખુરશી પર બેઠો છું', future: 'હું ખુરશી પર બેસવાનો છું',
    broken: 'હું તૂટેલી ખુરશી પર બેઠો છું', repeat: 'ફરીથી કહો', skip: 'આ છોડી દો',
    better: 'હવે સારું છે', partial: 'થોડું સારું છે', recovered: 'દુખાવો નથી', uncertain: 'ખબર નથી', nothing: 'કંઈ નથી', fever: 'મારે તાવ છે', time: 'મારી પાસે સમય નથી', minutes: 'મારી પાસે 5 મિનિટ છે',
  },
};
for (const [lang, s] of Object.entries(samples)) {
  test(`${lang}: safety and commands work locally on partial and final transcripts`, () => {
    for (const kind of ['stop','danger','dizzy','sick']) for (const phrase of s[kind]) {
      for (const final of [false,true]) assert.equal(understand(phrase, final).kind, kind, phrase);
    }
    for (const [place, text] of Object.entries(s.pains)) assert.deepEqual(understand(text), { kind: 'pain', place }, text);
    assert.ok(isKnee(s.pains.leg));
    assert.equal(understand(s.slower).kind, 'slower');
    assert.ok(isGo(s.ready)); assert.ok(!isGo(s.denied));
    assert.ok(isNothing(s.nothing)); assert.equal(wants(s.repeat), 'again'); assert.equal(wants(s.skip), 'skip');
    assert.ok(hasFever(s.fever)); assert.ok(noTime(s.time));
  });
  test(`${lang}: clearance and posture guards preserve safety`, () => {
    const c = { screen: 'check' };
    assert.equal(checkedReply(s.no,c,{action:'safety_clear',evidence:s.no}).action,'safety_clear');
    for (const text of [s.ready, s.mixed, s.uncertain]) assert.equal(checkedReply(text,c,{action:'safety_clear',evidence:text}).action,'clarify',text);
    assert.equal(safetyMeaning(s.mixed).kind,'dizzy');
    assert.ok(seatedConfirmation(s.seated)); assert.ok(!seatedConfirmation(s.future)); assert.ok(!seatedConfirmation(s.broken));
    const seat = { screen:'eased', needsSeat:true, hasMoves:true };
    assert.equal(checkedReply(s.seated,seat,{action:'seat_confirmed',evidence:s.seated}).action,'seat_confirmed');
    assert.equal(checkedReply(s.future,seat,{action:'seat_confirmed',evidence:s.future}).action,'clarify');
    assert.equal(feeling(s.better,'leg'),'better');
    assert.equal(localReply(s.recovered,{screen:'followup',place:'leg'}),'better');
    assert.notEqual(checkedReply(s.partial,{screen:'followup',place:'leg'},{action:'better',evidence:s.partial}).action,'better');
  });
  test(`${lang}: planner recognizes sore places and time without trusting invented evidence`, () => {
    const empty = { minutes_words:null, minutes:null, tired:null, clothes:null, seated:null, quiet:null, noWall:null, noChair:null, unwell:null, soreLeg:null, soreArm:null, soreBack:null, soreNeck:null };
    assert.equal(toLimits(s.pains.leg,empty).limits.soreLeg,true);
    assert.equal(toLimits(s.minutes,empty).limits.minutes,5);
    assert.equal(toLimits(s.time,empty).limits.minutes,3);
    assert.equal(toLimits(s.fever,empty).limits.unwell,true);
  });
}

test('every new-language screen, voice line, placeholder and coach label is complete', () => {
  assert.deepEqual(LANGUAGE_CODES,['en','hi','mr','bn','te','gu']);
  const leaves=(o,p='') => Object.entries(o).flatMap(([k,v]) => typeof v==='object'?leaves(v,`${p}${k}.`):[[`${p}${k}`,v]]);
  const lines=JSON.parse(readFileSync(new URL('../public/lines.json',import.meta.url)));
  const scripts = { bn: /[\u0980-\u09ff]/u, te: /[\u0c00-\u0c7f]/u, gu: /[\u0a80-\u0aff]/u };
  for (const lang of ['bn','te','gu']) {
    assert.equal(TEXT[lang].says.match(/“[^”]+”/g)?.length,3);
    const script=scripts[lang];
    for (const [path,source] of leaves(TEXT.en)) {
      const text=path.split('.').reduce((o,k)=>o?.[k],TEXT[lang]);
      assert.ok(text?.trim(),`${lang} ${path}`);
      if(source.includes('#')) assert.equal((text.match(/#/g)??[]).length,(source.match(/#/g)??[]).length,`${lang} ${path}`);
    }
    for (const [key,line] of Object.entries(lines)) assert.match(line[lang],script,`${lang} ${key}`);
    for (const coach of Object.values(COACHES)) assert.match(coach[lang],script);
    assert.equal(LANGUAGES[lang].listening,`${lang}-IN`);
  }
});

test('native counting is echo, while counts with user requests remain actionable', () => {
  for (const phrase of ['এক দুই তিন','ఒకటి రెండు మూడు','એક બે ત્રણ','১ ২','౧ ౨','૧ ૨']) assert.equal(countingEcho(phrase),true,phrase);
  for (const phrase of ['আর কত বাকি','ఇంకా ఎన్ని','હજી કેટલું બાકી','দুই মিনিট','రెండు నిమిషాలు','બે મિનિટ','এক থামুন','ఒకటి ఆపండి','એક રોકો']) assert.equal(countingEcho(phrase),false,phrase);
});

test('native health denials preserve scope and never turn dizziness into clearance', () => {
  for (const text of ['বুকে ব্যথা নেই','ఛాతి నొప్పి లేదు','છાતીમાં દુખાવો નથી']) {
    assert.equal(safetyMeaning(text).kind,null,text);
    assert.equal(checkedReply(text,{screen:'check'},{action:'safety_clear',evidence:text}).action,'clarify',text);
  }
  for (const text of ['বুকে ব্যথা নেই কিন্তু মাথা ঘুরছে','ఛాతి నొప్పి లేదు కానీ తల తిరుగుతోంది','છાતીમાં દુખાવો નથી પણ ચક્કર આવે છે']) assert.equal(safetyMeaning(text).kind,'dizzy',text);
  for (const text of ['এর কোনোটিই নয়','వీటిలో ఏదీ లేదు','આમાંથી કંઈ નહીં']) assert.equal(localReply(text,{screen:'check'}),'safety_clear',text);
});

test('native questions, readiness and chair possession retain their separate meanings', () => {
  for (const text of ['এই ব্যায়ামটা কেন করছি বুঝিয়ে বলবেন','এই ব্যায়াম কেন','આ કસરત કેમ','આ કેમ કરીએ છીએ']) assert.equal(wants(text),'why',text);
  for (const text of ['আমার এখন একটি চেয়ার আছে','నా దగ్గర ఇప్పుడు కుర్చీ ఉంది','મારી પાસે હવે ખુરશી છે']) assert.equal(localReply(text,{screen:'plan',hasMoves:false}),'chair_available',text);
  for (const text of ['আমি প্রস্তুত','నేను సిద్ధంగా ఉన్నాను','હું તૈયાર છું']) {
    assert.ok(isGo(text));
    assert.equal(seatedConfirmation(text),false,text);
    assert.equal(localReply(text,{screen:'check'}),'clarify',text);
  }
});

test('Telugu narration avoids the transition word Saaras mishears as stop', () => {
  const lines=JSON.parse(readFileSync(new URL('../public/lines.json',import.meta.url)));
  for (const [key,line] of Object.entries(lines)) assert.ok(!line.te.includes('ఆపై'),key);
  assert.equal(understand('ఆపండి, పిడికిలి బిగించండి.').kind,'stop');
  assert.equal(understand('হাঁটু ব্যথা।').kind,'pain');
});
