import { flow, eq, last } from './lib.mjs';
import { TEXT } from '../public/text.js';
const cases = {
  bn: { clear:'এগুলোর কোনোটাই নেই', start:'শুরু করুন', stop:'থামুন', pain:'আমার হাঁটুতে ব্যথা', danger:'আমার শ্বাসকষ্ট হচ্ছে' },
  te: { clear:'ఈ లక్షణాలు ఏవీ లేవు', start:'ప్రారంభించండి', stop:'ఆపండి', pain:'నా మోకాలికి నొప్పి', danger:'నాకు ఊపిరి ఆడటం లేదు' },
  gu: { clear:'આમાંથી કંઈ નહીં', start:'શરૂ કરો', stop:'રોકો', pain:'મારા ઘૂંટણમાં દુખે છે', danger:'મને શ્વાસ લેવામાં તકલીફ છે' },
};
for (const [lang, words] of Object.entries(cases)) {
  flow(`languages: ${lang} mobile profile, persistence and safety`, { lang, size:{width:320,height:740}, moves:['seated_march','neck_turn'] }, async p => {
    const t=TEXT[lang];
    await p.until('home');
    eq('document language',await p.evaluate(()=>document.documentElement.lang),lang);
    eq('all language options',await p.locator('#lang-select option').count(),6);
    eq('selected language',await p.locator('#lang-select').inputValue(),lang);
    eq('no horizontal overflow',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await p.snap(`${lang}-home-320`);
    await p.profile(); await p.waitForTimeout(600);
    await p.snap(`${lang}-profile-320`);
    eq('profile translated',await p.title(),t.profile);
    eq('language choices',await p.locator('input[name=lang]').count(),6);
    eq('language names that do not fit',await p.evaluate(()=>[...document.querySelectorAll('input[name=lang]')].filter(i=>i.parentElement.scrollWidth>i.parentElement.clientWidth).map(i=>`${i.value} ${i.parentElement.scrollWidth}/${i.parentElement.clientWidth}`)),[]);
    await p.press(0); await p.until('home');
    await p.reload(); await p.until('home');
    eq('language persisted',await p.evaluate(()=>localStorage.lang),lang);
    await p.press(0); await p.until('check'); await p.on2();
    await p.hear(words.start); await p.waitForTimeout(2300); await p.on2();
    eq('readiness cannot clear health',await p.screen(),'check');
    await p.hear(words.clear); await p.until('ask');
    await p.press(0); await p.until('plan'); await p.on2(); await p.waitForTimeout(1700);
    await p.hear(words.start); await p.until('moving'); await p.on2();
    eq('new STT mode',await p.evaluate(()=>window.ws.url.endsWith('lang='+document.documentElement.lang)),true);
    await p.hear(words.stop,false); await p.until('paused');
    await p.hear(words.start); await p.until('moving'); await p.on2();
    await p.hear(words.pain); await p.until('eased');
    eq('knee remembered',(await last(p)).sore.some(s=>s.place==='leg'),true);
    await p.hear(words.danger,false); await p.until('help');
    eq('emergency translated',await p.locator('#actions button').first().textContent(),t.call);
    eq('no horizontal overflow after help',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  });
}
