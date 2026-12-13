// A custom match's characters, picked one by one, and its loading screen (the owner, 13 Dec 2026), with two players in two browsers on a local copy of the site:
//   the left side picks first, then the right; a minute each; what is picked is gone for the other; then a minute more, then ten seconds of side against side while the battle loads, and both are in it as whom they picked.
//   With a folder given it also draws the screens for every size of match, from made-up players.
//
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/draft.mjs http://127.0.0.1:3000 [a folder for pictures]
//
// Needs what smoke.mjs needs; takes about two and a half minutes. Ends with code 1 when any check fails.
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
    await p.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); await p.goto(`${BASE}/arcade/draft-game`);
    await p.waitForFunction(() => window.__dg && window.__dg.ui && window.__dg.net && window.__dg.view3d && document.getElementById('dg3d').style.visibility !== 'hidden', { timeout: 120000 }); await sleep(2500); return p;
  };
  const A = await open(), B = await open(), q = (p, s) => p.evaluate((s) => { const e = document.querySelector(s); return e ? e.textContent.trim().replace(/\s+/g, ' ') : null; }, s), tap = (p, s) => p.evaluate((s) => { const e = document.querySelector(s); if (e) e.click(); return !!e; }, s);
  const till = async (p, f, ms = 15000, ...a) => p.waitForFunction(f, { timeout: ms, polling: 100 }, ...a).then(() => true, () => false), shot = async (p, n) => { if (OUT) await p.screenshot({ path: `${OUT}/${n}.png` }); };
  await A.evaluate(() => { window.__dg.pickChar(window.__dg.CHARS.find((c) => c.id === 'kaede')); window.__dg.ui.open('games'); }); await tap(A, '[data-six]'); await sleep(200); await tap(A, '[data-make="1v1"]'); await till(A, () => document.querySelector('[data-invite]')); await tap(A, '[data-invite]');
  await till(B, () => !document.querySelector('.dl-ask').hidden); await tap(B, '.dl-ask [data-yes]'); await till(A, () => document.querySelectorAll('.dl-sq.on').length === 2); await sleep(400); await tap(A, '[data-start]');
  say((await till(A, () => document.querySelector('.dl-draft'))) && (await till(B, () => document.querySelector('.dl-draft'))), 'Start opens the picking for both'); await sleep(600);
  const t0 = Date.now(); say((await q(A, '.dl-mid h2')) === 'YOUR TURN' && /IS PICKING/.test(await q(B, '.dl-mid h2')) && /^(1:00|0:5\d)$/.test(await q(A, '.dl-clock')), 'the left side first, a minute', `${await q(A, '.dl-mid h2')} / ${await q(B, '.dl-mid h2')} / ${await q(A, '.dl-clock')}`); await shot(A, 'a1'); await shot(B, 'b1');
  await tap(B, '[data-look="yuna"]'); await tap(B, '[data-take]'); await sleep(500); say(/Wait For Your Turn/.test(await q(B, '.dl-toast')) && !(await q(B, '.dl-seat.ok')), 'nobody picks out of turn');
  await tap(A, '[data-look="yuna"]'); await sleep(200); say(/PICK YUNA/.test(await q(A, '[data-take]')), 'the button says whom', await q(A, '[data-take]')); await tap(A, '[data-take]');
  say(await till(B, () => /YOUR TURN/.test(document.querySelector('.dl-mid h2').textContent)), 'then the right side'); await sleep(400); say(await B.evaluate(() => { const y = document.querySelector('[data-look="yuna"]'); return y.disabled && y.classList.contains('gone'); }), 'whoever is picked can no longer be picked'); await shot(B, 'b2'); await shot(A, 'a2');
  await tap(B, '[data-look="taurion"]'); await sleep(200); await tap(B, '[data-take]'); say((await till(A, () => /GET READY/.test(document.querySelector('.dl-h h1').textContent))) && (await till(B, () => /GET READY/.test(document.querySelector('.dl-h h1').textContent))), 'both have picked: get ready', await q(A, '.dl-clock')); const t1 = Date.now(); await sleep(700); await shot(A, 'a3'); await shot(B, 'b3');
  say((await A.evaluate(() => window.__dg.P.c.id)) === 'yuna' && (await B.evaluate(() => window.__dg.P.c.id)) === 'taurion', 'each is whom they picked');
  say(await till(A, () => document.querySelector('.dl-versus'), 75000), 'then the match\'s loading screen, after seconds', ((Date.now() - t1) / 1000).toFixed(1)); const t2 = Date.now(), w = (t2 - t1) / 1000; say(w > 3.5 && w < 10, 'five seconds later', w.toFixed(1)); await sleep(1300); await shot(A, 'a4'); await shot(B, 'b4');
  const v = await A.evaluate(() => [...document.querySelectorAll('.dl-holo')].map((h) => [...h.querySelectorAll('.dl-hc')].map((c) => `${c.querySelector('b').textContent} ${c.querySelector('small').textContent}`))); say(v.length === 2 && /^YUNA/.test(v[0][0]) && /^TAURION/.test(v[1][0]), 'side against side, with what they picked', JSON.stringify(v));
  say((await till(A, () => !document.querySelector('.dl-versus'), 40000)) && (await A.evaluate(() => window.__dg.place)).startsWith('m'), 'into the battle after seconds', ((Date.now() - t2) / 1000).toFixed(1)); { const s = (Date.now() - t2) / 1000; say(s > 8.5, 'not before ten seconds are up', s.toFixed(1)); } await till(B, () => /^m/.test(window.__dg.place) && !document.querySelector('.dl-versus'), 40000); await sleep(2500);
  say((await A.evaluate(() => window.__dg.net.others().map((o) => o.e.c.id).join())) === 'taurion' && (await B.evaluate(() => window.__dg.net.others().map((o) => o.e.c.id).join())) === 'yuna', 'they see one another as whom they picked'); await shot(A, 'a5');
  if (OUT) {      // every size of match, with made-up players
    await B.evaluate(() => { window.__dg.net.stop(); }); await B.evaluate(() => window.__dg.go('lobby')); await sleep(4000); const all = ['kaede', 'russguy', 'felis', 'reaper', 'taurion', 'yuna', 'ray', 'emissary'], N = ['Marcus', 'Jayme', 'Russ', 'Kuru', 'Anna Marie', 'Big Boy Leo', 'Sol', 'Mika', 'Pat', 'Drew'];
    for (const n of [2, 3, 4, 5]) {
      const mem = Array.from({ length: 2 * n }, (_, i) => ({ k: i + 1, n: N[i], c: all[i % 8], t: i < n ? 0 : 1 })), order = Array.from({ length: n }, (_, i) => [i + 1, i + 1 + n]).flat(), picks = order.map((k, i) => [k, all[i % 8]]), g = (o) => ({ n: 900 + n, mode: `${n}v${n}`, host: 1, began: false, ready: true, mem, inv: [], pick: 41, left: 41, set: [], order, picks: [], turn: 0, phase: 'turn', ...o });
      const show = (o) => B.evaluate((g, s) => { const u = window.__dg.ui; u.news({ name: 'Marcus', on: 12, k: 1, game: g, asks: [], all: [] }); if (s) { /* drawn below */ } }, g(o)); const m = n + 1; await show({ picks: picks.slice(0, m), set: order.slice(0, m), turn: order[m] }); await sleep(500); await shot(B, `s${n}_pick`);
      await B.evaluate((g) => { const u = window.__dg.ui; u.news({ name: 'Marcus', on: 12, k: 1, game: { ...g, n: 800 + g.n }, asks: [], all: [] }); u.peek({ ...g, phase: 'load', left: 10 }); }, g({ picks, set: order })); await sleep(1500); await shot(B, `s${n}_versus`); await B.evaluate(() => window.__dg.ui.shut());
    }
  }
  say(!errs.length, 'no script broke', errs.slice(0, 3).join(' | ') || 'none');
} finally { await b.close(); }
process.exit(bad ? 1 : 0);
