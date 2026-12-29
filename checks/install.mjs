// Putting the app on the home screen
import { flow, eq, labels } from './lib.mjs';

const offer = (p) => p.evaluate(() => {
  const e = new Event('beforeinstallprompt', { cancelable: true });
  e.prompt = () => { window.prompted = (window.prompted ?? 0) + 1; return Promise.resolve(); };
  dispatchEvent(e);
});
const hint = (p) => p.locator('#actions .install-hint').allTextContents();

flow('install: Android gets a button that opens the browser prompt once', {}, async (p) => {
  await p.until('home');
  eq('nothing until the browser offers', (await labels(p)).includes('Install app'), false);
  eq('no iPhone words elsewhere', await hint(p), []);
  await offer(p);
  eq('the button comes last', (await labels(p)).at(-1), 'Install app');
  await p.locator('#actions button', { hasText: 'Install app' }).click();
  eq('the prompt opened', await p.evaluate(() => window.prompted), 1);
  eq('the button is gone', (await labels(p)).includes('Install app'), false);
});

const ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.4 Mobile/15E148 Safari/604.1';
flow('install: iPhone is told how, until it is installed', { ua }, async (p) => {
  await p.until('home');
  eq('the words', await hint(p), ['To install: tap Share, then Add to Home Screen.']);
  await p.addInitScript(() => { Object.defineProperty(navigator, 'standalone', { get: () => true }); });
  await p.reload();
  await p.until('home');
  eq('not in the installed app', await hint(p), []);
});

const front = new URL('/', process.env.SITE).href;
const path = (p) => new URL(p.url()).pathname;

flow('landing: a computer sees it first and can go on to the coach', { size: { width: 1366, height: 768 } }, async (p) => {
  await p.goto(front); await p.waitForURL('**/welcome.html');
  await p.locator('#chips button', { hasText: 'Sore knee' }).click();
  eq('its plan', await p.locator('#moves li').count(), 4);
  await p.locator('text=Start talking').click(); await p.until('home');
  eq('stays in the coach', path(p), '/');
});

flow('landing: a phone goes straight to the coach', {}, async (p) => {
  await p.goto(front); await p.until('home');
  eq('not moved', path(p), '/');
});
