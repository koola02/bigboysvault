// Mana (the owner, 14 Dec 2026; static/draft-mana.js): the basic attack is free, the second attack and the super cost, and without enough of it they don't go off and it says so; it comes back by itself, much
// quicker at one's own base; more of it with each level, the part that is full staying the part that is full; whole after a fall; and the others see how much is left.
//
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/mana.mjs http://127.0.0.1:3000 [a folder for pictures]
//
// Needs what smoke.mjs needs. Ends with code 1 when any check fails.
import puppeteer from 'puppeteer-core';

const BASE = (process.argv[2] || 'http://localhost:3000').replace(/\/+$/, ''), host = new URL(BASE).hostname, OUT = process.argv[3];
if (!/^(localhost|127\.0\.0\.1)$/.test(host)) { console.error('Only for a local copy.'); process.exit(2); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), errs = []; let bad = 0;
const say = (ok, what, got = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${typeof got === 'string' ? got : JSON.stringify(got)}`); };
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
try {
  const open = async (id) => {
    const p = await (await b.createBrowserContext()).newPage(); p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 300))); await p.setCookie({ name: 'marcuru_admin', value: process.env.DRAFT_ADMIN || '', domain: host, path: '/' });
    await p.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); await p.goto(`${BASE}/arcade/draft-game?field`);
    await p.waitForFunction(() => window.__dg && __dg.view3d && __dg.mana && __dg.place === 'field' && __dg.levels && __dg.net && __dg.net.me() && !document.querySelector('.lv-xp').hidden && __dg.view3d.person() && __dg.view3d.person().acts && document.getElementById('dg3d').style.visibility !== 'hidden', { timeout: 120000 });
    await p.evaluate((id) => __dg.pickChar(__dg.CHARS.find((c) => c.id === id)), id); await p.waitForFunction((id) => { const q = __dg.view3d.person(); return q && q.c.id === id && q.acts; }, { timeout: 60000 }, id); await sleep(2500); return p;
  };
  const shot = async (p, n) => { if (OUT) await p.screenshot({ path: `${OUT}/mana_${n}.png` }); };
  const A = await open('kaede'); await A.bringToFront();
  const now = () => A.evaluate(() => ({ has: +__dg.mana.has().toFixed(1), all: __dg.mana.all(), says: document.getElementById('dgMana').dataset.n, dry: ['dgSkill', 'dgPower'].map((i) => document.getElementById(i).classList.contains('dry')), told: !document.querySelector('.dg-dry').hidden, wait: ['dgSkillWait', 'dgWait'].map((i) => !document.getElementById(i).hidden), lit: ['dgSkill', 'dgPower'].map((i) => document.getElementById(i).classList.contains('lit')) }));
  const put = (x, y) => A.evaluate((x, y) => { const T = __dg.view3d.titans(); T.alone(); for (const q of T.all()) { q.mode = 'hold'; q.e.x = 90; q.e.y = -20; } Object.assign(__dg.P, { x, y, z: 0, vz: 0, hp: 100, push: null }); }, x, y);
  const press = async (id) => { await A.evaluate((id) => { const e = document.getElementById(id), r = e.getBoundingClientRect(), o = { bubbles: true, pointerId: 5, pointerType: 'touch', clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, isPrimary: true, button: 0, buttons: 1 }; e.dispatchEvent(new PointerEvent('pointerdown', o)); setTimeout(() => e.dispatchEvent(new PointerEvent('pointerup', { ...o, buttons: 0 })), 60); }, id); await sleep(350); };
  await put(28, 60); await sleep(600); let s = await now(); say(s.has === 100 && s.all === 100 && s.says === '100/100' && !s.dry[0] && !s.dry[1], 'full at the start, with its number', s); await shot(A, '1full');
  for (let i = 0; i < 4; i++) { await press('dgAttack'); await sleep(700); } s = await now(); say(s.has === 100, 'the basic attack is free', s.has);
  await press('dgSkill'); s = await now(); say(s.has > 79 && s.has < 82, 'the second attack costs 20', s.has); await sleep(7000);
  const was = (await now()).has; await press('dgPower'); s = await now(); say(Math.abs(was - s.has - 35) < 1.2, 'the super costs 35', [was, s.has]); await shot(A, '2spent');
  // it comes back: 3 in 5 seconds
  await sleep(5500); const t0 = Date.now(), m0 = (await now()).has; await sleep(6000); const m1 = (await now()).has, rate = ((m1 - m0) / (Date.now() - t0)) * 5000; say(rate > 2.5 && rate < 3.5, 'about 3 back in 5 seconds', rate.toFixed(2));
  // without enough: nothing goes off, nothing is paid, and it says so
  await sleep(16000); await A.evaluate(() => { __dg.P.mp = 0.08; }); await A.waitForFunction(() => document.getElementById('dgSkillWait').hidden && document.getElementById('dgWait').hidden && !document.getElementById('dgPower').classList.contains('lit'), { timeout: 30000 }).catch(() => {}); await A.evaluate(() => { __dg.P.mp = 0.08; }); await sleep(200); s = await now(); say(s.dry[0] && s.dry[1], 'the two buttons are blue and dark', s);
  await press('dgSkill'); s = await now(); say(s.told && !s.lit[0] && s.has >= 8, 'the second attack stays put: Not Enough Mana', s); await shot(A, '3dry'); await sleep(1200); await press('dgPower'); s = await now(); say(s.told && !s.lit[1] && s.has >= 8, 'and the super', s.has);
  // a level more: a tenth more of it, the same part of it full
  const up = await A.evaluate(() => { const g = __dg, l = g.levels.level(g.net.me()), k = g.levels.info(); g.P.mp = 0.5; const a = [g.mana.all(), g.mana.has()]; const own = k.all.find((x) => x[0] === k.me); own[1] = l + 2; const c = [g.mana.all(), g.mana.has()]; own[1] = l; return [l, a, c]; }); say(up[0] === 1 && up[1][0] === 100 && Math.abs(up[2][0] - 120) < 0.01 && Math.abs(up[2][1] - 60) < 1, 'two levels up: a fifth more, half full stays half full', up);
  // at home: a tenth of it a second
  await A.evaluate(() => { const g = __dg, s = g.war.side(), [x, y] = g.view3d.spot(s, 0); Object.assign(g.P, { x, y, mp: 0.1 }); g.P.floor = g.P.up = g.WORLD.heightAt(x, y); }); await sleep(3000); s = await now(); say(s.has > 33 && s.has < 48, 'three seconds at home: thirty more', s.has);
  // whole after a fall
  await put(28, 60); await A.evaluate(() => { __dg.P.mp = 0.1; __dg.P.hp = 0; }); await sleep(1500); await A.waitForFunction(() => !__dg.P.down, { timeout: 20000 }); await sleep(300); s = await now(); say(s.has === 100, 'whole again after a fall', s.has);
  // somebody else sees it, over this one's head
  const B = await open('ray'); await put(28, 60); await B.evaluate(() => { Object.assign(__dg.P, { x: 28, y: 66, z: 0 }); __dg.view3d.cam.yaw = 0; }); await A.evaluate(() => { __dg.P.mp = 0.4; }); await B.bringToFront(); await sleep(1800);
  const seen = await B.evaluate(() => __dg.net.others().map((o) => [o.mana, ([...document.querySelectorAll('.dg-plate:not(.own):not(.bare) .mp')].map((m) => m.style.transform).find((t) => /0\.4/.test(t))) || 'nobody at 0.4'])); say(seen.length === 1 && seen[0][0] >= 38 && seen[0][0] <= 46 && /scaleX\(0\.4/.test(seen[0][1]), 'the others see how much is left', seen); await shot(B, '4other');
  const own = await B.evaluate(() => [__dg.mana.all(), document.getElementById('dgMana').dataset.n]); say(own[0] === 120 && own[1] === '120/120', 'a mage has more: 120', own);
  await B.evaluate(() => __dg.go('lobby')); await sleep(3500); say(await B.evaluate(() => document.getElementById('dgMana').hidden), 'none of it in the lobby');
  say(!errs.length, 'no script broke', errs.slice(0, 3).join(' | ') || 'none');
} finally { await b.close(); }
console.log(bad ? `${bad} WRONG` : 'ALL GOOD'); process.exit(bad ? 1 : 0);
