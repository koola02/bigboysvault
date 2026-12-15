// Away, and back (the owner, 15 Dec 2026): whoever closes the game, goes to another app or touches nothing is played by an AI after a while, and has their character back with one touch, or when the game is
// open again: the same number, level, gold and place; too late, and it is the lobby. And with it: the signals to one's own side, and what a helper gets.
//
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/away.mjs http://127.0.0.1:3000 [a folder for pictures]
//
// Needs what smoke.mjs needs. Ends with code 1 when any check fails.
import puppeteer from 'puppeteer-core';

const BASE = (process.argv[2] || 'http://localhost:3000').replace(/\/+$/, ''), host = new URL(BASE).hostname, OUT = process.argv[3];
if (!/^(localhost|127\.0\.0\.1)$/.test(host)) { console.error('Only for a local copy.'); process.exit(2); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), errs = []; let bad = 0;
const say = (ok, what, got = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${typeof got === 'string' ? got : JSON.stringify(got)}`); };
const tune = async (m) => (await fetch(`${BASE}/arcade/draft-game/tune`, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: `marcuru_admin=${process.env.DRAFT_ADMIN || ''}` }, body: JSON.stringify({ set: m }) })).status;
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
const ready = (p) => p.waitForFunction(() => window.__dg && __dg.place === 'field' && __dg.view3d && __dg.view3d.person() && __dg.view3d.person().acts && __dg.war && __dg.war.info().w && __dg.hud && __dg.levels && __dg.levels.info().all.length, { timeout: 120000 });
const page = async (cx, phone) => { const p = await cx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.setCookie({ name: 'marcuru_admin', value: process.env.DRAFT_ADMIN || '', domain: host, path: '/' }); await p.setViewport(phone ? { width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { width: 1180, height: 660 }); return p; };
const shot = async (p, n) => { if (OUT) await p.screenshot({ path: `${OUT}/away_${n}.png` }); };
const st = (p) => p.evaluate(() => { const g = __dg, w = g.war.info().w, me = g.net.me(), q = w && w.kd.find((x) => x[0] === me); return { me, place: g.place, x: +g.P.x.toFixed(1), y: +g.P.y.toFixed(1), hp: Math.round(g.P.hp), auto: document.querySelector('.dg').classList.contains('auto'), level: g.levels.level(me), gold: g.shop.info().gold, bag: g.shop.info().bag, side: w && w.side, away: q && q[8] }; });
try {
  say((await tune({ 'rule.idle': 12, 'rule.hold': 0.6 })) === 200, 'the two times can be set');
  const ca = await b.createBrowserContext(), cb = await b.createBrowserContext(); let A = await page(ca, true); const B = await page(cb, false);
  await A.goto(`${BASE}/arcade/draft-game?field`); await ready(A); await B.goto(`${BASE}/arcade/draft-game?field`); await ready(B); await sleep(1500);
  const keepB = setInterval(() => { B.evaluate(() => dispatchEvent(new PointerEvent('pointermove', { pointerId: 1 }))).catch(() => {}); }, 3000);
  await A.evaluate(() => __dg.war.beat(1)); await sleep(800); await A.touchscreen.tap(420, 60); const a0 = await st(A), b0 = await st(B); say(a0.side !== b0.side && a0.level === 2, 'two players, one on each side', [a0, b0]);
  // ---- signals: one button that opens the five, big enough, over nothing else; on one's own side only
  const fold = (v) => A.evaluate((v) => __dg.hud.unfold(v), v); await fold(true); const bt = await A.evaluate(() => [...document.querySelectorAll('.vh-five button')].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); })); say(bt.length === 5 && bt.every((r) => r[2] - r[0] >= 36 && r[3] - r[1] >= 36 && r[0] >= 0 && r[1] >= 0), 'five signals, each big enough for a thumb', bt);
  const tap = async (i) => { const r = bt[i]; await fold(true); await A.touchscreen.tap((r[0] + r[2]) / 2, (r[1] + r[3]) / 2); await sleep(700); };
  await tap(1); const c1 = await A.evaluate(() => [__dg.hud.calls(), document.querySelector('.vh-heard').textContent]); say(c1[0].length === 1 && c1[0][0][1] === 1 && /Help Me!/.test(c1[1]), 'one tap: "Help Me!" on the map and in words', c1); await shot(A, 'signal');
  say((await B.evaluate(() => __dg.hud.calls().length)) === 0, 'the other side hears nothing of it'); await tap(0); say((await A.evaluate(() => __dg.hud.calls()[0][1])) === 1, 'not two at once'); await sleep(2200); await tap(0); say((await A.evaluate(() => __dg.hud.calls()[0][1])) === 0, 'and then the next one', await A.evaluate(() => __dg.hud.calls()));
  // ---- nothing touched: the AI plays, and one touch gives it back
  await sleep(13500); await A.waitForFunction(() => document.querySelector('.dg').classList.contains('auto'), { timeout: 8000 }).catch(() => 0); const i1 = await st(A); await sleep(3500); const i2 = await st(A), seenB = await B.evaluate((k) => [__dg.net.others().some((o) => o.k === k), (__dg.war.info().w.kd.find((q) => q[0] === k) || [])[8]], a0.me); await shot(A, 'ai');
  say(i1.auto && i2.auto && Math.hypot(i2.x - i1.x, i2.y - i1.y) > 1, 'nothing touched: the AI plays, and the view goes with it', [i1, i2]); say(seenB[0] && seenB[1] === 1, 'the others see the character, and that its player is away', seenB);
  say(await A.evaluate(() => !document.querySelector('.dg-auto').hidden && __dg.net.others().every((o) => o.k !== __dg.net.me())), 'it says so, and nobody sees themselves as somebody else');
  await A.touchscreen.tap(420, 60); await A.waitForFunction(() => !document.querySelector('.dg').classList.contains('auto'), { timeout: 5000 }).catch(() => 0); const i3 = await st(A); say(!i3.auto && i3.me === a0.me && i3.away === 0 && Math.hypot(i3.x - i2.x, i3.y - i2.y) < 12, 'one touch: theirs again, where the AI had it', i3);
  const x0 = await A.evaluate(() => { __dg.pad.y = -1; return [__dg.P.x, __dg.P.y]; }); await sleep(900); const x1 = await A.evaluate(() => { __dg.pad.y = 0; return [__dg.P.x, __dg.P.y]; }); say(Math.hypot(x1[0] - x0[0], x1[1] - x0[1]) > 1.5, 'and it goes where they send it', [x0, x1]);
  // ---- the page closed and opened again: the same place
  await A.evaluate(() => { document.querySelector('.dg').dispatchEvent(new PointerEvent('pointerdown', { pointerId: 5, bubbles: true, pointerType: 'mouse' })); }); const r0 = await st(A); await A.goto('about:blank'); await sleep(2500); const gone = await B.evaluate((k) => (__dg.war.info().w.kd.find((q) => q[0] === k) || [])[8], a0.me); say(gone === 1, 'closed: the others are told', gone);
  await A.goto(`${BASE}/arcade/draft-game`); await ready(A).catch(() => 0); await sleep(1500); const r1 = await st(A); say(r1.place === 'field' && r1.me === r0.me && r1.side === r0.side && r1.level >= r0.level && r1.gold + r1.bag.length * 100 >= Math.min(r0.gold, 300), 'opened again: back in the same battle by itself, with number, side, level and gold', [r0, r1]); await shot(A, 'back');
  say(!r1.auto, 'and the character is theirs at once', r1);
  // ---- a moment in another app: the same again
  await A.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }); await sleep(5000); await A.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }); await sleep(1500); const h1 = await st(A); say(h1.me === r0.me && !h1.auto && h1.away === 0, 'another app for a moment: nothing lost', h1);
  // ---- too long: the lobby
  await A.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }); await sleep(52000); const ai = await B.evaluate((k) => { const o = __dg.net.others().find((q) => q.k === k), q = __dg.war.info().w.kd.find((z) => z[0] === k); return [!!o, q && q[8]]; }, r0.me); say(ai[0] && ai[1] === 0, 'too long away: an AI player now, for the others', ai);
  await A.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); }); await A.waitForFunction(() => __dg.place === 'lobby', { timeout: 40000 }).catch(() => 0); const l = await A.evaluate(() => [__dg.place, document.querySelector('.dg').classList.contains('auto')]); say(l[0] === 'lobby' && !l[1], 'and they are in the lobby', l); await shot(A, 'lobby');
  clearInterval(keepB); say(!errs.length, 'no script broke', errs.slice(0, 3).join(' | ') || 'none');
} catch (e) { bad++; console.log('FAIL', e.message); } finally { await tune({ 'rule.idle': null, 'rule.hold': null }); await b.close(); }
console.log(bad ? `${bad} WRONG` : 'ALL FINE'); process.exit(bad ? 1 : 0);
