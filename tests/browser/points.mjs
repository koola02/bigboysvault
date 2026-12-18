// Attack points (the owner, 15 Dec 2026: "Attacks upgrade ... unlock strictly through your Hero Level ... caps at Level 15 ... an indicator will show up above the attack button/s. The player will manual click that to
// upgrade or unlock"; src/draft_level.rs, static/draft-level.js), in the casual game on a local copy of the site:
//   level 1: the second attack is there, the super locked (pressed, it says from when); 2: an arrow over the second only; 3: over the second and the super; 4: none (the owner, 19 Dec 2026: the basic attack grows by itself, a little with every level); a tap spends the point, the server
//   counts it, the arrow goes; the attack is harder and back sooner; points only at level 2 and the odd levels; at 15 the bar is full and everything can be had; every arrow whole on the screen and clear of the buttons.
//
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/points.mjs http://127.0.0.1:3000 [a folder for pictures]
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
  const open = async (id, view) => {
    const p = await (await b.createBrowserContext()).newPage(); p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 300))); await p.setCookie({ name: 'marcuru_admin', value: process.env.DRAFT_ADMIN || '', domain: host, path: '/' });
    await p.setViewport(view); await p.goto(`${BASE}/arcade/draft-game?field`);
    await p.waitForFunction(() => window.__dg && window.__dg.view3d && window.__dg.net && window.__dg.levels && document.getElementById('dg3d').style.visibility !== 'hidden', { timeout: 120000 }); await p.evaluate((id) => window.__dg.pickChar(window.__dg.CHARS.find((c) => c.id === id)), id);
    await p.waitForFunction((id) => { const q = window.__dg.view3d.person(); return q && q.c.id === id && q.acts; }, { timeout: 60000 }, id); await sleep(2500); return p;
  };
  const phone = { width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, A = await open('kaede', phone);
  const shot = async (n) => { if (OUT) await A.screenshot({ path: `${OUT}/${n}.png` }); };
  const now = () => A.evaluate(() => { const g = __dg, l = g.levels, me = l.info().me; return { level: l.level(me), ranks: l.ranks(), sent: (l.info().all.find((x) => x[0] === me) || []).slice(4), ups: [0, 1, 2].map((i) => { const e = document.querySelector(`.lv-plus.p${i}`); return !!e && !e.hidden; }), lock: !document.querySelector('.lv-lock').hidden }; });
  const tap = async (sel) => { const r = await A.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, sel); await A.touchscreen.tap(...r); await sleep(120); };
  const to = async (n) => { for (let i = 0; i < 120 && (await now()).level < n; i++) { const xp = () => A.evaluate(() => { const l = __dg.levels.info(), m = l.all.find((x) => x[0] === l.me); return m[1] * 1e5 + m[2]; }), was = await xp(); await A.evaluate(() => __dg.war.beat(1)); for (let k = 0; k < 40 && (await xp()) === was; k++) await sleep(60); } await sleep(700); return now(); };
  const heavy = () => A.evaluate(() => [0, 1, 2].map((k) => +__dg.shop.harder(k).toFixed(3)));
  await A.evaluate(() => { __dg.P.hp = 100; });

  let a = await now(); say(a.level === 1 && a.ranks.join() === '0,1,0' && a.lock && !a.ups.some(Boolean), 'level 1: the second attack is there, the super locked, nothing to spend', a); await shot('1'); const base = await heavy();
  await tap('#dgPower'); let r = await A.evaluate(() => [[...document.querySelectorAll('.dg-dry')].filter((e) => !e.hidden).map((e) => e.textContent).join(), __dg.view3d.person().hit && __dg.view3d.person().hit.mv]); say(r[0] === 'Super Unlocks At Level 3' && r[1] !== 'attack_power', 'the super pressed: it says from when, and does nothing', r); await shot('1-locked');
  a = await to(2); say(a.level === 2 && a.ups.join() === 'false,true,false', 'level 2: an arrow over the second attack alone', a); await shot('2');
  // not spent, it is kept
  a = await to(3); say(a.level === 3 && a.ups.join() === 'false,true,true' && a.lock, 'level 3: over the second and the super', a); await shot('3');
  await tap('#dgPower'); r = await A.evaluate(() => [...document.querySelectorAll('.dg-dry')].filter((e) => !e.hidden).map((e) => e.textContent).join()); say(r === 'Tap The Arrow To Unlock', 'the locked super says what to do', r);
  await tap('.lv-plus.p2'); await sleep(900); a = await now(); say(a.ranks.slice(1).join() === '1,1' && a.sent.slice(1).join() === '1,1' && !a.lock && a.ups.join() === 'false,true,false', 'the super\'s arrow tapped: unlocked, on the server too; one point is left', a); await shot('3-super');
  await tap('.lv-plus.p1'); await sleep(900); a = await now(); say(a.sent.slice(1).join() === '2,1' && !a.ups.some(Boolean), 'the second one\'s: both points are spent', a);
  await A.evaluate(() => { __dg.levels.raise(1); __dg.net.act({ do: 'up', n: 1, t: 3 }); __dg.net.act({ do: 'up', n: 2, t: 3 }); }); await sleep(900); a = await now(); say(a.sent.slice(1).join() === '2,1', 'no more than there are points, whatever is asked', a);
  let h = await heavy(); say(Math.abs(h[1] / base[1] - 1.06) < 0.002 && h[2] === base[2] && Math.abs(h[0] / base[0] - 1.034) < 0.002, 'the second attack is 6% harder, the super as it was, the basic one 3% harder by itself', [base, h]);
  // unlocked, the super goes off
  await A.evaluate(() => { const g = __dg, T = g.view3d.titans(); T.alone(); for (const q of T.all()) { q.mode = 'hold'; q.e.x = 65; q.e.y = -20; } Object.assign(g.P, { x: 28, y: 60, z: 0, mp: 1, hp: 100 }); }); await sleep(1500); await tap('#dgPower'); r = await A.waitForFunction(() => { const q = __dg.view3d.person(); return q.hit && /power/.test(q.hit.mv); }, { timeout: 4000 }).then(() => true, () => false); say(r, 'unlocked, the super goes off', r ? '' : await A.evaluate(() => { const q = __dg.view3d.person(); return [q.hit && q.hit.mv, __dg.P.busy, __dg.P.mp, __dg.P.down, __dg.P.stun, document.getElementById('dgPower').className, document.getElementById('dgWait').textContent, [...document.querySelectorAll('.dg-dry')].map((e) => e.textContent)]; }));
  const b3 = (await heavy())[0]; a = await to(4); h = await heavy(); say(!a.ups.some(Boolean) && h[0] > b3, 'level 4: nothing to press, the basic attack a little harder again', [a, b3, h[0]]); await shot('4'); a = await to(5); say(a.ups.join() === 'false,true,false', 'level 5: the second attack (the super again at 7)', a);
  // where they are: whole on the screen, over their own button, not on another
  const place = () => A.evaluate(() => { const box = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x, r.y, r.right, r.bottom].map(Math.round); }, meet = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 2 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 2, B = ['#dgAttack', '#dgSkill', '#dgPower'].map(box), U = [1, 2].map((i) => { const e = document.querySelector(`.lv-plus.p${i}`), h = e.hidden; e.hidden = false; e.classList.remove('in'); const r = box(`.lv-plus.p${i}`); e.hidden = h; return r; });
    const rest = [...document.querySelectorAll('.dg-btns button, .vh-sig button, #dgShop, .vh button')].filter((e) => e.offsetParent && !e.classList.contains('lv-plus') && !['dgAttack', 'dgSkill', 'dgPower'].includes(e.id)).map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.right, r.bottom]; });
    return { U, size: [innerWidth, innerHeight], bad: U.flatMap((u, i) => [u[0] < 0 || u[1] < 0 || u[2] > innerWidth || u[3] > innerHeight ? `${i} off` : '', ...B.map((c, j) => (meet(u, c) ? `${i} on button ${j}` : '')), ...rest.map((c) => (meet(u, c) ? `${i} on another` : '')), ...U.map((v, j) => (j > i && meet(u, v) ? `${i} on ${j}` : ''))].filter(Boolean)) }; });
  let pl = await place(); say(!pl.bad.length && pl.U.every((u) => u[2] - u[0] >= 40 && u[3] - u[1] >= 20), '844 x 390: the arrows are whole and clear of everything', pl);
  for (const [w, t] of [[667, 375], [740, 360], [932, 430], [1180, 820], [390, 844]]) { await A.setViewport({ ...phone, width: w, height: t }); await sleep(900); pl = await place(); say(!pl.bad.length, `${w} x ${t}: the arrows are whole and clear of everything`, pl); if (w === 1180 || w === 390) await shot(`v${w}`); }
  await A.setViewport(phone); await sleep(900);
  a = await to(7); say(a.ups.join() === 'false,true,true', 'level 7: the super again', a);
  // the keys of a computer
  await A.keyboard.down('Shift'); await A.keyboard.press('KeyG'); await A.keyboard.up('Shift'); await sleep(900); a = await now(); say(a.sent[2] === 2, 'Shift and G: the super\'s upgrade', a);
  a = await to(15); for (let i = 0; i < 14; i++) { await A.evaluate((i) => __dg.levels.raise(i % 3), i); await sleep(300); } for (let i = 0; i < 12; i++) { await A.evaluate((i) => __dg.levels.raise(1), i); await sleep(300); } await sleep(700); a = await now(); h = await heavy();
  const x = await A.evaluate(() => { const l = __dg.levels, me = l.info().me; return [l.info().all.find((q) => q[0] === me), l.part(me)]; }); say(a.level === 15 && a.sent.join() === '6,6,3' && !a.ups.some(Boolean) && x[1] === 1, 'level 15: every point spent, the basic attack fully grown, the bar full', [a, x]);
  say(Math.abs(h[0] / base[0] - 1.24) < 0.003 && Math.abs(h[1] / base[1] - 1.3) < 0.003 && Math.abs(h[2] / base[2] - 1.24) < 0.003, 'everything upgraded: 24%, 30%, 24% harder', [base, h]); await shot('15');
  await A.evaluate(() => __dg.war.beat(2)); await sleep(1200); say((await now()).level === 15, 'no sixteenth');
  await A.evaluate(() => __dg.go('lobby')); await sleep(3000); say(await A.evaluate(() => [...document.querySelectorAll('.lv-plus, .lv-dots, .lv-lock')].every((e) => e.hidden)), 'in the lobby there is none of it');
  say(!errs.length, 'no script broke', errs.slice(0, 3).join(' | ') || 'none');
} finally { await b.close(); }
process.exit(bad ? 1 : 0);
