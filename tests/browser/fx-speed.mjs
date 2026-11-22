// Battle animations: smooth on a slow phone? (release 14f)
//
// Opens the Effect Lab on a phone-sized screen, slows the computer down four times (about a budget phone) and plays
// the heaviest moves with critical hits, rain and low health (the most that can be on screen at once). It records the
// time of every frame and checks:
//   1. Nothing breaks.
//   2. Smooth enough: half the frames take under 20 ms, and nineteen in twenty under 40 ms, once the engine has
//      stepped down to the level the device can carry (it does that by itself when frames run slow).
//   3. No long freeze: no frame over 120 ms.
// Then the same on a tablet and a computer without slowing down, where nineteen in twenty must be under 25 ms.
//
//   LAB_NAME=... LAB_PASSWORD=... node tests/browser/fx-speed.mjs http://localhost:3211
// The Effect Lab is for staff: the member must be an admin. Local copies only (it changes nothing, but a live site
// has no test member). Needs `npm install` in this folder once and Chrome (or CHROME=/path/to/chrome).
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const BASE = (process.argv.slice(2).find((a) => /^https?:\/\//.test(a)) || 'http://localhost:3000').replace(/\/+$/, '');
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) { console.error('Local copies only.'); process.exit(2); }
const NAME = process.env.LAB_NAME, PASS = process.env.LAB_PASSWORD;
if (!NAME || !PASS) { console.error('Set LAB_NAME and LAB_PASSWORD (an admin member of this local copy).'); process.exit(2); }
const chrome = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
const MOVES = ['flamethrower', 'blizzard', 'earthquake', 'hydro-pump', 'rock-slide', 'discharge', 'petal-blizzard', 'close-combat', 'leaf-storm', 'twister', 'meteor-mash', 'muddy-water'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pct = (a, q) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };

let failed = 0;
const ok = (cond, what) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}`); if (!cond) failed++; };
const browser = await puppeteer.launch({ executablePath: chrome, headless: 'new', args: ['--no-sandbox'] });
const page0 = await browser.newPage();
await page0.goto(BASE + '/login', { waitUntil: 'networkidle2' });
await page0.type('input[name="name"]', NAME); await page0.type('input[name="password"]', PASS);
await Promise.all([page0.waitForNavigation().catch(() => null), page0.keyboard.press('Enter')]);
await page0.close();

for (const [label, vp, slow, p95Max] of [
  ['Phone, four times slower', { width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 3 }, 4, 40],
  ['Tablet', { width: 820, height: 1180, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, 1, 25],
  ['Computer', { width: 1400, height: 900 }, 1, 25],
]) {
  const page = await browser.newPage(); await page.setViewport(vp);
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.evaluateOnNewDocument(() => { try { localStorage.removeItem('wa-fx-tier'); } catch (_) {} });
  await page.goto(BASE + '/arcade/wild-adventures?lab=1&t=' + Date.now(), { waitUntil: 'networkidle2' });
  await page.waitForFunction(() => window.__lab, { timeout: 20000 });
  if (slow > 1) await page.emulateCPUThrottling(slow);
  await page.evaluate(() => { const s = window.__lab.sel; s.hitSel.value = 'crit'; s.wxSel.value = 'rain'; s.hpIn.value = '20'; window.__lab.show(); });
  await sleep(800);
  // A first round lets the engine find the device's level; the second is measured.
  const all = [];
  for (const round of [0, 1]) for (const mv of MOVES) {
    const log = await page.evaluate(async (mv) => { const L = window.__lab; L.sel.moveSel.value = mv; await L.play(); return L.lastFrames; }, mv);
    if (round === 1) all.push(...log);
  }
  const tierNow = await page.evaluate(() => window.WAFX.tier);
  const med = pct(all, 0.5), p95 = pct(all, 0.95), worst = Math.max(...all);
  console.log(`\n${label}: ${all.length} frames, half under ${med.toFixed(1)} ms, nineteen in twenty under ${p95.toFixed(1)} ms, slowest ${worst.toFixed(1)} ms, level ${tierNow}`);
  ok(!errors.length, `${label}: nothing broke${errors.length ? ': ' + errors.slice(0, 3).join('; ') : ''}`);
  ok(all.length > 100, `${label}: frames were recorded`);
  ok(med < 20, `${label}: half the frames under 20 ms`);
  ok(p95 < p95Max, `${label}: nineteen in twenty under ${p95Max} ms`);
  ok(worst < 120, `${label}: no frame over 120 ms`);
  await page.close();
}
await browser.close();
console.log(failed ? `\nNOT READY: ${failed} check(s) failed` : '\nREADY: every check passed');
process.exit(failed ? 1 : 0);
