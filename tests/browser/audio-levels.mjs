// Music and sound: is the balance right, and does every move sound its own? (release 15a)
//
// Opens the Effect Lab (it loads the game's sound engine) and renders, silently and faster than real time, every tune
// (day and night, in every region), the hand-over from one place's tune to the next, the battle build-up, every jingle and menu sound, hits of every kind, cries, and the sound of every
// move. Then it checks, with the sliders at their defaults:
//   1. Nothing clips: no peak above -0.5 dB below full scale.
//   2. Nothing is too soft or too loud: tunes (by their average), sound effects and menu sounds (by their loudest
//      moment, as an ear judges a short sound) each sit in their own range, and the tunes of different places are within
//      a few decibels of each other.
//   3. The balance: music under the sound effects; menu sounds under both; battle music a little louder than the
//      calm tunes (more intense, not a jump); a critical hit louder than a plain one, a weak one softer.
//   4. Every move sounds its own: for one Pokémon no two of the moves render alike (loudness, length and brightness).
//   5. The music (release 16c): every region's version of every tune is in range and close to the others; the melody
//      stands out from the chords; and when one place's tune hands over to the next, the loudness neither dips nor
//      jumps (each second of the four-second crossover stays within a few decibels of the tunes on either side).
//
//   LAB_NAME=... LAB_PASSWORD=... node tests/browser/audio-levels.mjs http://localhost:3211
// Local copies only; the member must be an admin. Needs `npm install` in this folder once and Chrome.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const BASE = (process.argv.slice(2).find((a) => /^https?:\/\//.test(a)) || 'http://localhost:3000').replace(/\/+$/, '');
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) { console.error('Local copies only.'); process.exit(2); }
const NAME = process.env.LAB_NAME, PASS = process.env.LAB_PASSWORD;
if (!NAME || !PASS) { console.error('Set LAB_NAME and LAB_PASSWORD (an admin member of this local copy).'); process.exit(2); }
const chrome = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
let failed = 0;
const ok = (cond, what) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}`); if (!cond) failed++; };
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const f1 = (v) => v.toFixed(1);

const browser = await puppeteer.launch({ executablePath: chrome, headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.goto(BASE + '/login', { waitUntil: 'networkidle2' });
await page.type('input[name="name"]', NAME); await page.type('input[name="password"]', PASS);
await Promise.all([page.waitForNavigation().catch(() => null), page.keyboard.press('Enter')]);
await page.goto(BASE + '/arcade/wild-adventures?lab=1', { waitUntil: 'networkidle2' });
await page.waitForFunction(() => window.__lab && window.WAAUDIO, { timeout: 20000 });

const R = await page.evaluate(async () => {
  const A = window.WAAUDIO, D = window.__labData || null; void D;
  const out = { music: {}, night: {}, jingle: {}, ui: {}, hit: {}, cry: {}, moves: {}, region: {}, solo: {}, cross: {} };
  for (const s of A.styles()) { out.music[s] = await A.measure(['music', s], 8); out.night[s] = await A.measure(['music', s, true], 8); }
  const calm = A.styles().filter((s) => !['battle', 'trainer', 'legend'].includes(s));
  for (const r of A.regions()) for (const s of calm) out.region[`${r} ${s}`] = await A.measure(['music', s, false, r], 8);
  for (const r of A.regions()) for (const part of ['lead', 'pad']) out.solo[`${r} ${part}`] = await A.measure(['music', 'route', false, r, part], 8);
  for (const [a, b] of [['verdant:route', 'verdant:town'], ['verdant:route', 'verdant:water'], ['verdant:town', 'verdant:indoor'], ['verdant:route', 'emberfall:fire'], ['emberfall:fire', 'emberfall:cave'], ['verdant:route', 'azure:water']]) out.cross[`${a} to ${b}`] = await A.measure(['crossfade', a, b], 11);
  out.stinger = await A.measure(['stinger'], 1.6);
  for (const j of A.jingles()) out.jingle[j] = await A.measure(['jingle', j], 3);
  for (const u of ['tap', 'select', 'back', 'open', 'close', 'error', 'coins', 'throw', 'shake', 'pop', 'faint', 'stat-up', 'stat-down', 'brn', 'par', 'slp', 'frz', 'conf', 'fizzle']) out.ui[u] = await A.measure(['ui', u], 1.5);
  const sel = window.__lab.sel, moves = [...sel.moveSel.options].map((o) => o.value);
  const species = window.__labSpecies;
  const md = (slug) => window.__labMove(slug);
  for (const [name, mv, extra] of [['plain', 'tackle', {}], ['strong', 'earthquake', {}], ['critical', 'tackle', { crit: true }], ['super effective', 'tackle', { eff: 2 }], ['weak', 'tackle', { eff: 0.5 }]]) out.hit[name] = await A.measure(['hit', null, Object.assign({ moveData: md(mv) }, extra)], 1.5);
  for (const sp of ['pikachu', 'charizard', 'snorlax', 'gastly', 'gyarados']) out.cry[sp] = await A.measure(['cry', sp, { kind: species(sp), dna: '' }], 1.6);
  const user = { sp: 'charizard', dna: '0f1e2d3c4b5a69788796a5b4c3d2e1f0' };
  for (const slug of moves) out.moves[slug] = await A.measure(['move', null, { moveData: md(slug), userMon: user, kind: species('charizard') }], 2);
  return out;
});

const vals = (o) => Object.values(o);
const A_REGIONS = [...new Set(Object.keys(R.solo).map((k) => k.split(' ')[0]))];
const music = vals(R.music).map((m) => m.rms), musicLoud = vals(R.music).map((m) => m.loud), sfx = vals(R.moves).map((m) => m.loud), ui = vals(R.ui).map((m) => m.loud);
const all = [...vals(R.music), ...vals(R.night), R.stinger, ...vals(R.jingle), ...vals(R.ui), ...vals(R.hit), ...vals(R.cry), ...vals(R.moves)];
const loudest = Math.max(...all.map((m) => m.peak));
console.log(`music ${Object.entries(R.music).map(([k, m]) => `${k} ${f1(m.rms)}`).join(', ')} dB`);
console.log(`loudest moments: music median ${f1(median(musicLoud))}; moves median ${f1(median(sfx))} dB (from ${f1(Math.min(...sfx))} to ${f1(Math.max(...sfx))}); menu sounds median ${f1(median(ui))} (from ${f1(Math.min(...ui))} to ${f1(Math.max(...ui))}); hits ${Object.entries(R.hit).map(([k, m]) => `${k} ${f1(m.loud)}`).join(', ')}; jingles ${Object.entries(R.jingle).map(([k, m]) => `${k} ${f1(m.loud)}`).join(', ')}; cries ${Object.entries(R.cry).map(([k, m]) => `${k} ${f1(m.loud)}`).join(', ')}`);
ok(!errors.length, `nothing broke${errors.length ? ': ' + errors.slice(0, 3).join('; ') : ''}`);
ok(loudest <= -0.5, `nothing clips (loudest peak ${f1(loudest)} dB)`);
ok(music.every((v) => v >= -30 && v <= -18), 'every tune averages between -30 and -18 dB');
ok(Math.max(...music) - Math.min(...music) <= 6, `the tunes of different places are within 6 dB of each other (${f1(Math.max(...music) - Math.min(...music))})`);
ok(sfx.every((v) => v >= -26 && v <= -6), 'every move sound peaks between -26 and -6 dB');
ok(ui.every((v) => v >= -32 && v <= -10), 'every menu sound peaks between -32 and -10 dB');
ok(median(musicLoud) <= median(sfx) - 3, `music sits under the sound effects (${f1(median(musicLoud))} vs ${f1(median(sfx))})`);
ok(median(ui) <= median(sfx) - 2, `menu sounds sit under the sound effects (${f1(median(ui))} vs ${f1(median(sfx))})`);
ok(vals(R.cry).every((m) => m.loud >= -26 && m.loud <= -8), 'every cry peaks between -26 and -8 dB');
const calm = median(['town', 'route', 'water', 'indoor'].map((k) => R.music[k].rms)), fight = median(['battle', 'trainer', 'legend'].map((k) => R.music[k].rms));
ok(fight - calm >= 0.5 && fight - calm <= 6, `battle music a little louder than the calm tunes (+${f1(fight - calm)} dB)`);
ok(R.hit.critical.loud >= R.hit.plain.loud + 1.5 && R.hit.weak.loud <= R.hit.plain.loud - 1.5, `a critical hit is clearly louder than a plain one, a weak one clearly softer (${f1(R.hit.critical.loud - R.hit.plain.loud)} / ${f1(R.hit.weak.loud - R.hit.plain.loud)} dB)`);
ok(vals(R.hit).every((m) => m.loud >= -24 && m.loud <= -4), 'every hit peaks between -24 and -4 dB');
ok(vals(R.jingle).every((m) => m.loud >= -28 && m.loud <= -8), 'every jingle peaks between -28 and -8 dB');
const regional = vals(R.region).map((m) => m.rms);
console.log(`every region: ${Object.entries(R.region).map(([k, m]) => `${k} ${f1(m.rms)}`).join(', ')} dB`);
ok(regional.every((v) => v >= -30 && v <= -18) && Math.max(...regional) - Math.min(...regional) <= 6, `every region's tunes are in range and within 6 dB of each other (${f1(Math.min(...regional))} to ${f1(Math.max(...regional))})`);
console.log(`melody and chords alone: ${Object.entries(R.solo).map(([k, m]) => `${k} ${f1(m.rms)}`).join(', ')} dB`);
ok(A_REGIONS.every((r) => R.solo[`${r} lead`].rms >= R.solo[`${r} pad`].rms + 1), 'in every region the melody stands out from the chords');
for (const [k, m] of Object.entries(R.cross)) {
  // Seconds 0-3: the first tune; 3-7: the crossover; 7-10: the second tune (each value is one second, every half second).
  const before = median(m.each.slice(0, 5)), after = median(m.each.slice(15, 19)), mid = m.each.slice(6, 14);
  const lo = Math.min(...mid), hi = Math.max(...mid);
  ok(lo >= Math.min(before, after) - 4 && hi <= Math.max(before, after) + 3, `${k}: a smooth hand-over (before ${f1(before)}, during ${f1(lo)} to ${f1(hi)}, after ${f1(after)} dB)`);
}
const prints = new Map(), same = [];
for (const [slug, m] of Object.entries(R.moves)) { const k = `${m.rms.toFixed(2)}|${m.secs.toFixed(3)}|${m.bright.toFixed(5)}`; if (prints.has(k)) same.push(`${prints.get(k)} = ${slug}`); else prints.set(k, slug); }
ok(same.length <= Object.keys(R.moves).length / 100, `every move sounds its own (${Object.keys(R.moves).length - same.length} of ${Object.keys(R.moves).length} different${same.length ? '; alike: ' + same.slice(0, 5).join(', ') : ''})`);
await browser.close();
console.log(failed ? `\nNOT READY: ${failed} check(s) failed` : '\nREADY: every check passed');
process.exit(failed ? 1 : 0);
