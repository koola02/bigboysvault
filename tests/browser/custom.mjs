// A custom match with empty places (the owner, 13 Dec 2026: "It is just custom. Remove the battle royal ... by default 5v5 slots but not blocker to continue with the game if any of slots are not filled.
// It can be 1 v 5, or 2 v 3 or whatever"), on a local copy of the site: the first window offers Custom itself, no sizes; its lobby has five places a side; one player may begin alone and is in the battle; then one against two.
//
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/custom.mjs http://127.0.0.1:3000 [a folder for pictures]
//
// Needs what smoke.mjs needs; takes about five minutes. Ends with code 1 when any check fails.
import puppeteer from 'puppeteer-core';

const BASE = (process.argv[2] || 'http://localhost:3000').replace(/\/+$/, ''), host = new URL(BASE).hostname, OUT = process.argv[3];
if (!/^(localhost|127\.0\.0\.1)$/.test(host)) { console.error('Only for a local copy.'); process.exit(2); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), errs = []; let bad = 0;
const say = (ok, what, got = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${got}`); };
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
try {
  const open = async () => {
    const p = await (await b.createBrowserContext()).newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.setCookie({ name: 'marcuru_admin', value: process.env.DRAFT_ADMIN || '', domain: host, path: '/' });
    await p.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }); await p.goto(`${BASE}/arcade/draft-game`);
    await p.waitForFunction(() => window.__dg && window.__dg.ui && window.__dg.net && window.__dg.view3d && document.getElementById('dg3d').style.visibility !== 'hidden', { timeout: 120000 }); await sleep(2500); return p;
  };
  const tap = (p, s, i = 0) => p.evaluate((s, i) => { const e = document.querySelectorAll(s)[i]; if (e) e.click(); return !!e; }, s, i), till = async (p, f, ms = 15000, ...a) => p.waitForFunction(f, { timeout: ms, polling: 100 }, ...a).then(() => true, () => false), shot = async (p, n) => { if (OUT) await p.screenshot({ path: `${OUT}/${n}.png` }); };
  const pick = async (p, id) => { await till(p, () => /YOUR TURN/.test((document.querySelector('.dl-mid h2') || {}).textContent), 20000); await tap(p, `[data-look="${id}"]`); await sleep(200); await tap(p, '[data-take]'); await sleep(600); };
  const A = await open(); await A.evaluate(() => window.__dg.ui.open('games')); await sleep(400); await shot(A, 'c1_games');
  const first = await A.evaluate(() => ({ t: document.querySelector('.dl-games').textContent, n: [...document.querySelectorAll('.dl-games [data-make]')].map((e) => e.dataset.make).join() })); say(first.n === 'casual,custom' && !/\dv\d|royale/i.test(first.t), 'the first window offers Casual and Custom, no sizes', first.n);
  // alone
  await tap(A, '[data-make="custom"]'); await till(A, () => window.__dg.ui && document.querySelector('[data-start]:not(.off)')); await sleep(300); await shot(A, 'c2_alone');
  const lob = await A.evaluate(() => ({ l: document.querySelectorAll('.dl-side.blu .dl-sq').length, r: document.querySelectorAll('.dl-side.red .dl-sq').length, h: document.querySelector('.dl-h').textContent, on: !document.querySelector('[data-start]').classList.contains('off') })); say(lob.l === 5 && lob.r === 5 && lob.on && /1 \/ 10/.test(lob.h), 'five places a side, and Start is lit with one player', JSON.stringify(lob));
  await tap(A, '[data-start]'); say(await till(A, () => document.querySelector('.dl-draft')), 'the picking opens for one'); await pick(A, 'yuna'); say(await till(A, () => /BATTLE SPELL/.test((document.querySelector('.dl-h h1') || {}).textContent)), 'and is over after one pick'); await shot(A, 'c3_alone_ready');
  say(await till(A, () => document.querySelector('.dl-versus'), 75000), 'the loading screen comes'); await sleep(1200); await shot(A, 'c4_alone_versus'); say(await till(A, () => /^m/.test(window.__dg.place) && !document.querySelector('.dl-versus'), 45000), 'and the battle'); await sleep(22000);
  const w = await A.evaluate(() => { const i = window.__dg.war.info(); return { place: window.__dg.place, won: i.w && i.w.won, f: i.w && i.w.f, end: !!document.querySelector('.vw-end:not([hidden])') }; }); say(/^m/.test(w.place) && w.won == null && !w.end, 'which goes on, with nobody on the other side', JSON.stringify(w)); await shot(A, 'c5_alone_battle');
  await A.evaluate(() => { document.getElementById('dgSelect').click(); const t = [...document.querySelectorAll('.dg-tabs [role="tab"]')].find((e) => e.dataset.tab === 'opts'); if (t) t.click(); }); await sleep(500); await tap(A, '.su-row [data-do="ask"]'); await sleep(300); await tap(A, '.su-row [data-do="yes"]'); say(await till(A, () => document.querySelector('.vw-end:not([hidden])')), 'alone, one word ends it'); await sleep(800); await shot(A, 'c5_alone_end'); await A.evaluate(() => { window.__dg.net.act({ do: 'leave' }); window.__dg.go('lobby'); }); await sleep(5000);
  // one against two
  const B = await open(), C = await open(); await A.evaluate(() => window.__dg.ui.open('games')); await sleep(400); await tap(A, '[data-make="custom"]'); await till(A, () => document.querySelectorAll('[data-invite]').length >= 2, 20000); for (let i = 0; i < 4; i++) { await tap(A, '[data-invite]'); await sleep(900); }
  for (const p of [B, C]) { await till(p, () => !document.querySelector('.dl-ask').hidden); await tap(p, '.dl-ask [data-yes]'); await sleep(1800); } await till(A, () => document.querySelectorAll('.dl-sq.on').length === 3);
  const sides = (p) => p.evaluate(() => ['blu', 'red'].map((s) => document.querySelectorAll(`.dl-side.${s} .dl-sq.on`).length).join(' v ')); if ((await sides(A)) === '2 v 1') await tap(C, '[data-team="1"]'); await sleep(1800); say((await sides(A)) === '1 v 2' && (await sides(C)) === '1 v 2', 'one moves over: one against two', await sides(A)); await shot(A, 'c6_1v2');
  await tap(A, '[data-start]'); await till(A, () => document.querySelector('.dl-draft')); await pick(A, 'kaede'); await pick(B, 'felis'); await pick(C, 'ray'); say(await till(C, () => /BATTLE SPELL/.test((document.querySelector('.dl-h h1') || {}).textContent)), 'all three have picked, one by one'); await shot(C, 'c7_1v2_ready');
  say(await till(A, () => document.querySelector('.dl-versus'), 75000), 'the loading screen comes'); await sleep(1300); await shot(A, 'c8_1v2_versus'); const v = await A.evaluate(() => [...document.querySelectorAll('.dl-holo')].map((h) => h.querySelectorAll('.dl-hc').length).join(' v ')); say(v === '1 v 2', 'one card against two', v);
  for (const p of [A, B, C]) await till(p, () => /^m/.test(window.__dg.place) && !document.querySelector('.dl-versus'), 45000); await sleep(9000);
  const s = await Promise.all([A, B, C].map((p) => p.evaluate(() => { const i = window.__dg.war.info().w; return { side: i && i.side, kd: i && i.kd.map((k) => k[3]).sort().join(''), y: Math.round(window.__dg.P.y), won: i && i.won }; }))); say(s.map((x) => x.side).join('') === '011' && s.every((x) => x.kd === '011' && x.won == null) && s[0].y > 100 && s[1].y < 0 && s[2].y < 0, 'all three are in it, each side in its own base', JSON.stringify(s)); await shot(A, 'c9_1v2_a'); await shot(B, 'c9_1v2_b');
  // the jungle's titans are in it too: there from the start, at the same places for all three, apart from each other and from both bases; a blow counts for everybody
  const wild = (p) => p.evaluate(() => { const T = window.__dg.view3d.titans(); return { on: T.together.on, t: T.clock(), all: T.list().map((q) => [q.home[0], q.home[1], q.u.hp]), bars: [...document.querySelectorAll('#dg *')].filter((e) => /^(Big-Eyed|Long-Snouted|Long-Haired)$/.test(e.textContent.trim())).length }; });
  const W3 = await Promise.all([A, B, C].map(wild)), H = W3[0].all, gap = Math.min(...H.flatMap((h, i) => [...H.slice(i + 1).map((o) => Math.hypot(o[0] - h[0], o[1] - h[1])), Math.hypot(h[0] - 28, h[1] - 147), Math.hypot(h[0] - 28, h[1] + 91)]));
  say(W3.every((w) => w.on && w.all.length === 8 && w.all.every((h, i) => Math.hypot(h[0] - H[i][0], h[1] - H[i][1]) < 0.1)), 'the titans are in the match, at the same homes for all three', H.map((h) => h.slice(0, 2).map(Math.round).join()).join(' | ')); say(gap > 20, 'apart from each other and from both bases', `${gap.toFixed(0)} squares at least`); say(W3.every((w) => w.t < 40), "by the match's own clock", `${W3[0].t.toFixed(0)} s`);
  await A.evaluate(() => { const q = window.__dg.view3d.titans().list()[0], P = window.__dg.P; P.x = q.e.x + 7; P.y = q.e.y; window.__dg.view3d.cam.yaw = Math.PI / 2; window.__dg.view3d.cam.pitch = 0.2; }); await sleep(900); await shot(A, 'c10_titan'); await A.evaluate(() => window.__dg.view3d.titanHurt('t0', 30, 0, null)); await sleep(1500);
  const hp = await Promise.all([A, B, C].map((p) => p.evaluate(() => Math.round(window.__dg.view3d.titans().all()[0].u.hp)))); say(hp.every((h) => h < 95 && h === hp[0]), 'a blow on one counts for everybody', hp.join(' '));
  say(!errs.length, 'no script broke', [...new Set(errs)].slice(0, 3).join(' | ') || 'none');
} catch (e) { bad++; console.log('STOPPED', e.message, errs.slice(0, 3)); } finally { await b.close(); }
process.exit(bad ? 1 : 0);
