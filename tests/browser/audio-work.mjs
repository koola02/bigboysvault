// Is the music light enough for a phone? (release 16c fix, 22 Nov 2026: the owner heard "white noise like signal getting
// lost from the radio". The cause: the new music asked 3-6 times the work of the old, and a device that can't keep
// up drops pieces of sound, which comes out as static.)
//
// In one browser, side by side, it times how long the game's sound engine takes to make 8 seconds of each tune, and the
// same for the music before release 16c (taken from git, commit 0dacccd), which played cleanly. Every tune now must
// take no more than 1.25 times the old engine's heaviest tune (its battle music); a crossover of two tunes (four
// seconds at a time) no more than 1.5 times.
//
//   LAB_NAME=... LAB_PASSWORD=... node tests/browser/audio-work.mjs http://localhost:3211
// Local copies only; the member must be an admin. Needs `npm install` in this folder once, Chrome and git.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import { execSync } from 'node:child_process';

const BASE = (process.argv.slice(2).find((a) => /^https?:\/\//.test(a)) || 'http://localhost:3000').replace(/\/+$/, '');
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) { console.error('Local copies only.'); process.exit(2); }
const NAME = process.env.LAB_NAME, PASS = process.env.LAB_PASSWORD;
if (!NAME || !PASS) { console.error('Set LAB_NAME and LAB_PASSWORD (an admin member of this local copy).'); process.exit(2); }
const chrome = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
const old = execSync('git show 0dacccd:static/wild-audio.js', { encoding: 'utf8', maxBuffer: 8 << 20 });

const browser = await puppeteer.launch({ executablePath: chrome, headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.goto(BASE + '/login', { waitUntil: 'networkidle2' });
await page.type('input[name="name"]', NAME); await page.type('input[name="password"]', PASS);
await Promise.all([page.waitForNavigation().catch(() => null), page.keyboard.press('Enter')]);
await page.goto(BASE + '/arcade/wild-adventures?lab=1', { waitUntil: 'networkidle2' });
await page.waitForFunction(() => window.WAAUDIO, { timeout: 20000 });

const R = await page.evaluate(async (old) => {
  const NEW = window.WAAUDIO; (0, eval)(old); const OLD = window.WAAUDIO; window.WAAUDIO = NEW;
  // The best of three, so a busy moment on the computer doesn't count against a tune.
  const time = async (fn) => { let best = Infinity; for (let i = 0; i < 3; i++) { const t0 = performance.now(); await fn(); best = Math.min(best, performance.now() - t0); } return best / 1000; };
  const out = { old: {}, now: {}, cross: 0 };
  for (const s of OLD.styles()) out.old[s] = await time(() => OLD.measure(['music', s], 8));
  for (const r of NEW.regions()) for (const s of ['town', 'route', 'water', 'cave', 'fire', 'indoor']) out.now[`${r} ${s}`] = await time(() => NEW.measure(['music', s, false, r], 8));
  for (const s of ['battle', 'trainer', 'legend']) out.now[s] = await time(() => NEW.measure(['music', s], 8));
  out.cross = await time(() => NEW.measure(['crossfade', 'verdant:route', 'azure:water'], 8));
  return out;
}, old);
await browser.close();

const limit = Math.max(...Object.values(R.old));
let failed = 0;
const ok = (c, what) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${what}`); if (!c) failed++; };
console.log(`before 16c: ${Object.entries(R.old).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', ')} s for 8 s of music (heaviest ${limit.toFixed(2)})`);
for (const [k, v] of Object.entries(R.now)) ok(v <= limit * 1.25, `${k}: ${v.toFixed(2)} s (at most ${(limit * 1.25).toFixed(2)})`);
ok(R.cross <= limit * 1.5, `two tunes crossing over: ${R.cross.toFixed(2)} s (at most ${(limit * 1.5).toFixed(2)})`);
console.log(failed ? `\nNOT READY: ${failed} check(s) failed` : '\nREADY: every check passed');
process.exit(failed ? 1 : 0);
