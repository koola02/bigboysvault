// Recall, Flicker and the signals (the owner, 15 Dec 2026), on a local copy of the site: Recall takes five seconds without a bar, is off as soon as they move, jump, attack, are hurt or held by anybody's skill, and can be pressed again at
// once; Flicker tapped goes where the stick points, held and dragged where it was dragged; one button under the small map opens the five signals.
//
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/recall.mjs http://127.0.0.1:3000 [a folder for pictures]
//
// Needs what smoke.mjs needs. Ends with code 1 when any check fails.
import puppeteer from 'puppeteer-core';

const BASE = (process.argv[2] || 'http://localhost:3000').replace(/\/+$/, ''), host = new URL(BASE).hostname, OUT = process.argv[3];
if (!/^(localhost|127\.0\.0\.1)$/.test(host)) { console.error('Only for a local copy.'); process.exit(2); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), errs = []; let bad = 0;
const say = (ok, what, got = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${typeof got === 'string' ? got : JSON.stringify(got)}`); };
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
try {
  const p = await b.newPage(); p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 400))); await p.setCookie({ name: 'marcuru_admin', value: process.env.DRAFT_ADMIN || '', domain: host, path: '/' });
  await p.evaluateOnNewDocument(() => { try { localStorage.setItem('draftSpell', 'flicker'); } catch (_) { /* none */ } }); await p.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  const E = (f, x) => p.evaluate(f, x), shot = async (n) => { if (OUT) await p.screenshot({ path: `${OUT}/${n}.png` }); };
  await p.goto(`${BASE}/arcade/draft-game?field&npc`); await p.waitForFunction(() => window.__dg && __dg.view3d && __dg.war && __dg.spells && __dg.hud && document.getElementById('dg3d').style.visibility !== 'hidden' && __dg.war.info().w && __dg.war.info().guard && __dg.view3d.person() && __dg.view3d.person().acts && ((e) => !e || e.hidden || getComputedStyle(e).display === 'none' || getComputedStyle(e).visibility === 'hidden' || +getComputedStyle(e).opacity < 0.1)(document.getElementById('dgBoot')), { timeout: 120000 }); await sleep(2500);
  await E(() => { setInterval(() => { const t = __dg.view3d.titans(); if (t) for (const q of t.all()) q.mode = 'hold'; }, 60); if (__dg.enemy) { __dg.enemy.step = () => ''; } window.stand = () => { const P = __dg.P; Object.assign(P, { x: 28, y: 60, z: 0, vz: 0, hp: 100, down: false, stun: 0, slow: 0, caught: 0, drag: 0, chill: 0, push: null, haul: null, busy: 0 }); P.floor = __dg.WORLD.heightAt(P.x, P.y); __dg.view3d.cam.yaw = 0; }; });
  const I = () => E(() => { const i = __dg.war.info(); return { going: i.going, line: i.line, x: __dg.P.x, y: __dg.P.y }; });
  // ---------------------------------------------------------------- Recall
  const box = async (s) => E((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, s), tap = async (s) => { const [x, y] = await box(s); await p.touchscreen.tap(x, y); };
  await sleep(500);
  for (const [what, word, f, after] of [
    ['a blow', 'Interrupted', () => __dg.war.hurt(3)], ['a step', 'Cancelled', () => { window.w = new KeyboardEvent('keydown', { key: 'w', bubbles: true }); dispatchEvent(w); }, () => dispatchEvent(new KeyboardEvent('keyup', { key: 'w', bubbles: true }))], ['a jump', 'Cancelled', 'jump'], ['an attack', 'Cancelled', 'attack'],
    ['a stun', 'Interrupted', () => { __dg.P.stun = 0.4; }], ['being slowed', 'Interrupted', () => { __dg.P.slow = 1; }], ['being held back', 'Interrupted', () => { __dg.P.drag = 1; __dg.P.dragTo = 0.5; }], ['a cold blow', 'Interrupted', () => { __dg.P.chill = 1; }], ['being thrown', 'Interrupted', () => { __dg.P.push = [1, 0]; }], ['Flicker', 'Cancelled', 'flicker'],
  ]) {
    await E(() => stand()); await sleep(900); await tap('#dgRetreat'); await sleep(900); const a = await I(); if (what === 'a blow') await shot('recall');
    if (f === 'jump') await tap('#dgJump'); else if (f === 'attack') await tap('#dgAttack'); else if (f === 'flicker') { await E(() => __dg.spells.again()); await tap('#dgSpell'); } else await E(f);
    await sleep(250); const c = await I(); let said = ''; for (let i = 0; i < 45 && !said; i++) { const l = (await I()).line; if (new RegExp(`Recall ${word}`).test(l)) said = l; else await sleep(100); } if (after) await E(after); await sleep(700);
    await E(() => stand()); await sleep(500); await tap('#dgRetreat'); await sleep(250); const again = await I(); await tap('#dgRetreat'); await sleep(150); const off = await I(); await sleep(3300);
    say(a.going > 0.6 && c.going == null && said && again.going > 0 && off.going == null, `${what}: the recall is off, it says so, and can be pressed again at once; a second press stops it`, { was: a.going && +a.going.toFixed(2), now: c.going, said, again: again.going && +again.going.toFixed(2) });
  }
  { await E(() => { stand(); __dg.P.slow = 2.5; }); await sleep(300); await tap('#dgRetreat'); await sleep(1200); const a = await I(); say(a.going > 0.9, 'what held them before they pressed it is no new skill', a); await tap('#dgRetreat'); await sleep(200); }
  { await E(() => stand()); await sleep(400); await tap('#dgRetreat'); const t = Date.now(); const bars = await E(() => document.querySelectorAll('.vw-load').length); await p.waitForFunction(() => __dg.P.y > 120, { timeout: 8000 }).catch(() => {}); const s = (Date.now() - t) / 1000; say(Math.abs(s - 5) < 0.7 && !bars, 'left alone it takes them home in five seconds, with no bar', `${s.toFixed(1)} s`); await sleep(800); }
  // ---------------------------------------------------------------- Flicker
  const cdp = await p.createCDPSession(), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const jump = async (f) => { await E(() => { stand(); __dg.P.face = 0; __dg.spells.again(); }); await sleep(700); const a = await I(); const aim = await f(); await sleep(300); const z = await I(); return { dx: +(z.x - a.x).toFixed(1), dy: +(z.y - a.y).toFixed(1), aim, left: await E(() => +__dg.spells.left().toFixed(0)) }; };
  { const r = await jump(() => tap('#dgSpell')); say(r.dx > 2 && Math.abs(r.dy) < 0.3 && r.left > 0, 'Flicker tapped with the stick let go: the way they look', r); }
  { const r = await jump(async () => { await E(() => dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))); await sleep(30); await tap('#dgSpell'); await E(() => dispatchEvent(new KeyboardEvent('keyup', { key: 'a', bubbles: true }))); }); say(r.dx < -2 && Math.abs(r.dy) < 0.5, 'tapped with the stick to the left: to the left', r); }
  for (const [n, x, y] of [['up', 0, -1], ['left', -1, 0], ['down', 0, 1], ['right and up', 0.7, -0.7]]) { const r = await jump(async () => { const [X, Y] = await box('#dgSpell'); await touch('touchStart', X, Y); await sleep(150); for (let i = 1; i < 7; i++) { await touch('touchMove', X + x * i * 9, Y + y * i * 9); await sleep(20); } await sleep(250); const o = await E(() => __dg.spells.info().aim); await shot(`flicker_${n.replace(/ /g, '_')}`); await touch('touchEnd'); return o; }); const l = Math.hypot(r.dx, r.dy); say(l > 2 && (r.dx * x + r.dy * y) / l > 0.97 && r.aim, `held and dragged ${n}: that way`, r); }
  { const r = await jump(async () => { const [X, Y] = await box('#dgSpell'); await touch('touchStart', X, Y); await touch('touchMove', X, Y - 50); await sleep(150); await touch('touchMove', X, Y - 3); await sleep(150); await touch('touchEnd'); }); say(!r.dx && !r.dy && !r.left, 'dragged and brought back to the button: not used', r); }
  { const r = await jump(async () => { const [X, Y] = await box('#dgSpell'); await touch('touchStart', X, Y); await touch('touchMove', X, Y - 30); await sleep(150); const [cx, cy] = await box('.dg-drop'); await touch('touchMove', cx, cy); await sleep(200); const on = await E(() => document.querySelector('.dg-drop.on') != null && !__dg.spells.info().aim); await shot('flicker_cancel'); await touch('touchEnd'); await sleep(100); return on && (await E(() => document.querySelector('.dg-drop').hidden)); }); say(!r.dx && !r.dy && !r.left && r.aim, 'dragged onto the Cancel mark: red, and not used', r); }
  // ---------------------------------------------------------------- the signals
  await E(() => { const a = __dg.net.act; window.told = []; __dg.net.act = (m) => { if (m.do === 'signal') told.push(m.t); return a.call(__dg.net, m); }; stand(); }); await sleep(2200);
  const open = () => E(() => !document.querySelector('.vh-five').hidden), told = () => E(() => told.slice());
  { const a = await open(), [X, Y] = await box('.vh-call'); await touch('touchStart', X, Y); await sleep(150); const o = await open(); await shot('signals'); const [x, y] = await box('.vh-five button:nth-child(3)'); await touch('touchMove', x, y); await sleep(100); await shot('signals_on'); await touch('touchEnd'); await sleep(200); const t = await told(); say(!a && o && !(await open()) && t.join() === '2', 'one button; held it opens, slid to Retreat and let go it is sent, and shut again', { a, o, t }); }
  await sleep(2300);
  { await tap('.vh-call'); await sleep(200); const o = await open(), n = (await told()).length; await tap('.vh-five button:nth-child(5)'); await sleep(200); const t = await told(); say(o && n === 1 && t.join() === '2,4' && !(await open()), 'tapped it stays open; a tap on Enemy Missing sends that, and it shuts', { o, t }); }
  { await tap('.vh-call'); await sleep(200); const o = await open(); await p.touchscreen.tap(422, 150); await sleep(200); const z = await open(); await tap('.vh-call'); await sleep(4500); say(o && !z && !(await open()) && (await told()).length === 2, 'it shuts with a touch anywhere else, or by itself, and nothing is sent', { o, z }); }
  say(!errs.length, 'no script broke', errs.join(' | ') || 'none');
} catch (e) { bad++; console.log('FAIL', e.stack); } finally { await b.close(); }
console.log(bad ? `${bad} FAILED` : 'ALL GOOD'); process.exit(bad ? 1 : 0);
