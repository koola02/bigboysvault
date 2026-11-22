// Wild Adventures, played in a browser (release 18k; the code review: keep the release checks with the code).
//
// Signs in as a member who may play, opens the game on a phone-sized screen, and checks what players see and what the
// server allows:
//   1. The game loads with no errors on the page.
//   2. Nothing at the top of the screen is cut off (the trainer and Buddy cards, the place's name).
//   3. The day and night dial shows Day or Night and the time.
//   4. Walking moves the trainer, and the server keeps the new spot.
//   5. The menu opens on its list; the bag's item pictures load; Settings has Take Me To The Poké Center.
//   6. The server refuses a jump across the map (the game is sent back) and an encounter at a secret place that
//      isn't open (asked for straight from the browser).
//   7. Ten requests at once all succeed (no "database is locked").
//
//   WILD_NAME=... WILD_PASSWORD=... node tests/browser/wild-play.mjs http://localhost:3211
// Local copies only. Needs `npm install` in this folder once and Chrome.
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const puppeteer = require('puppeteer-core');

const BASE = (process.argv.slice(2).find((a) => /^https?:\/\//.test(a)) || 'http://localhost:3000').replace(/\/+$/, '');
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) { console.error('Local copies only.'); process.exit(2); }
const NAME = process.env.WILD_NAME, PASS = process.env.WILD_PASSWORD;
if (!NAME || !PASS) { console.error('Set WILD_NAME and WILD_PASSWORD (a member of this local copy who may play).'); process.exit(2); }
const chrome = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
let failed = 0;
const ok = (cond, what) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}`); if (!cond) failed++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({ executablePath: chrome, headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.goto(BASE + '/login', { waitUntil: 'networkidle2' });
await page.type('input[name="name"]', NAME); await page.type('input[name="password"]', PASS);
await Promise.all([page.waitForNavigation().catch(() => null), page.keyboard.press('Enter')]);
await page.goto(BASE + '/arcade/wild-adventures', { waitUntil: 'networkidle2' });
await page.waitForFunction(() => { const b = document.getElementById('waGo'); return b && !b.disabled; }, { timeout: 30000 });
await page.click('#waGo'); await sleep(3500);
for (let i = 0; i < 6 && await page.$('.wa-dialog, .wa-ask, .wa-screen'); i++) {
  await page.evaluate(() => { const b = [...document.querySelectorAll('.wa-dialog button, .wa-ask button, .wa-screen button')].pop(); if (b) b.click(); });
  await sleep(600);
}
const api = (what, body) => page.evaluate(async (w, b) => { const r = await fetch('/arcade/wild-adventures/' + w, b === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }); let j = {}; try { j = await r.json(); } catch (_) { /* none */ } return { status: r.status, j }; }, what, body);

// 2-3. The top of the screen.
const top = await page.evaluate(() => ({
  cut: [...document.querySelectorAll('.wa-top *')].filter((e) => e.children.length === 0 && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent),
  clock: (() => { const c = document.querySelector('.wa-clock'); return c && !c.hidden ? c.getAttribute('aria-label') : ''; })(),
}));
ok(!top.cut.length, `nothing at the top is cut off${top.cut.length ? ': ' + top.cut.join(', ') : ''}`);
ok(/^(Day|Night), \d\d:\d\d$/.test(top.clock), `the dial says day or night and the time (${top.clock})`);

// 4. Walking.
const before = (await api('save')).j.save;
for (const k of ['ArrowUp', 'ArrowLeft']) {
  await page.keyboard.down(k); await sleep(500); await page.keyboard.up(k); await sleep(250);
}
await page.evaluate(() => window.dispatchEvent(new Event('pagehide'))); await sleep(900);
const after = (await api('save')).j.save;
ok(before && after && (before.x !== after.x || before.y !== after.y), `walking moves the trainer and the server keeps it (${before.x},${before.y} to ${after.x},${after.y})`);

// 5. The menu, the bag, Settings.
await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => x.innerText.trim() === 'Menu'); if (b) b.click(); }); await sleep(800);
ok(!!(await page.$('.wm')), 'the menu opens');
// Release 18n: the menu opens on its list; Bag and Settings are rows in it (and every part has ‹ Menu back to it).
const part = (name) => page.evaluate((n) => { const back = document.querySelector('.wm-back'); if (back) back.click(); const b = [...document.querySelectorAll('.wm-go')].find((x) => x.querySelector('b').innerText.trim() === n); if (b) b.click(); return !!b; }, name);
ok(await part('Bag'), 'the menu lists the Bag'); await sleep(1500);
const pics = await page.evaluate(() => { const im = [...document.querySelectorAll('img.wi-pic')]; return { n: im.length, broken: im.filter((i) => i.complete && !i.naturalWidth).length }; });
ok(pics.broken === 0, `the bag's item pictures load (${pics.n} shown)`);
await part('Settings'); await sleep(600);
ok(await page.evaluate(() => [...document.querySelectorAll('button')].some((x) => x.innerText.trim() === 'Take Me To The Poké Center')), 'Settings has Take Me To The Poké Center');

// 6. What the server refuses.
const here = (await api('save')).j.save;
const jump = await api('pos', { map: here.map, x: (here.x + 120) % 170, y: (here.y + 90) % 140, dir: 'down' });
ok((jump.j.events || []).some((e) => e.t === 'snap'), 'a jump across the map is refused and the game sent back');
const secret = await api('encounter', { area: 'diamond_grotto' });
ok(secret.status === 400, 'an encounter at a secret place that isn\'t open is refused');

// 7. Ten at once.
const statuses = await page.evaluate(async () => {
  const s = (await (await fetch('/arcade/wild-adventures/save')).json()).save;
  const post = (w, o) => fetch('/arcade/wild-adventures/' + w, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) }).then((r) => r.status);
  return Promise.all(Array.from({ length: 10 }, (_, i) => (i % 2 ? post('pos', { map: s.map, x: s.x, y: s.y, dir: 'down' }) : post('walk', { steps: 1 }))));
});
ok(statuses.every((s) => s === 200), `ten requests at once all succeed (${statuses.join(' ')})`);

// 1. No errors on the page.
ok(!errors.length, `no errors on the page${errors.length ? ': ' + errors.slice(0, 3).join('; ') : ''}`);
await browser.close();
console.log(failed ? `NOT READY: ${failed} check(s) failed` : 'READY: every check passed');
process.exit(failed ? 1 : 0);
