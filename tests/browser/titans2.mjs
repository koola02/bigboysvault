// The titans are the same for everybody in a battle (the owner, 13 Dec 2026: "XP given by the titan to the player is determined by the last hit ... Only the last hitter"; src/draft_titan.rs): two players in two browsers on a
// local copy see the same titan in the same place doing the same, hurt the same health, and only whoever strikes the last blow gets the XP; it turns from one to the other; a pull takes it over; whoever leaves leaves it to the other.
//
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/titans2.mjs http://127.0.0.1:3000 [a folder for pictures]
//
// Needs what smoke.mjs needs. Ends with code 1 when any check fails.
import puppeteer from 'puppeteer-core';

const BASE = (process.argv[2] || 'http://localhost:3000').replace(/\/+$/, ''), host = new URL(BASE).hostname, OUT = process.argv[3];
if (!/^(localhost|127\.0\.0\.1)$/.test(host)) { console.error('Only for a local copy.'); process.exit(2); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), errs = []; let bad = 0;
const say = (ok, what, got = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${got}`); };
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
try {
  const open = async (id) => {
    const p = await (await b.createBrowserContext()).newPage(); p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 300))); await p.setCookie({ name: 'marcuru_admin', value: process.env.DRAFT_ADMIN || '', domain: host, path: '/' });
    await p.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }); await p.goto(`${BASE}/arcade/draft-game?field`);
    await p.waitForFunction(() => window.__dg && window.__dg.view3d && window.__dg.net && window.__dg.levels && document.getElementById('dg3d').style.visibility !== 'hidden', { timeout: 120000 }); await p.evaluate((id) => window.__dg.pickChar(window.__dg.CHARS.find((c) => c.id === id)), id);
    await p.waitForFunction((id) => { const q = window.__dg.view3d.person(); return q && q.c.id === id && q.acts; }, { timeout: 60000 }, id); await p.waitForFunction(() => window.__dg.view3d.titans().all().length >= 3 && window.__dg.view3d.titans().together.on, { timeout: 60000 }); return p;
  };
  const A = await open('kaede'), B = await open('felis'), shot = async (p, n) => { if (OUT) await p.screenshot({ path: `${OUT}/${n}.png` }); }; await sleep(1500);
  const see = (p, i) => p.evaluate((i) => { const q = window.__dg.view3d.titans().all()[i]; return { x: q.e.x, y: q.e.y, f: q.e.face, hp: q.u.hp, mode: q.mode, now: q.now, mine: q.wire.mine, t: q.t, me: window.__dg.net.me(), home: q.home, P: window.__dg.P.hp, drawn: q.root.visible }; }, i), both = (i) => Promise.all([see(A, i), see(B, i)]);
  const off = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), keep = (p, on) => p.evaluate((on) => { clearInterval(window.__k); if (on) window.__k = setInterval(() => { const P = window.__dg.P; if (P.hp > 0) P.hp = on > 1 ? on : 100; }, 60); }, on);
  for (let i = 0; i < 4; i++) { const [a, c] = await both(i); say(off(a, c) < 1.5 && a.mine !== c.mine && Math.hypot(a.home[0] - c.home[0], a.home[1] - c.home[1]) < 0.01, `titan ${i} stands in the same place for both, led by one of them`, `${off(a, c).toFixed(2)} apart`); }
  // both go to the same one: it comes, fights, and is in the same place in both games all the while
  await keep(A, 1); await keep(B, 1); const at = (await see(A, 0)); await A.evaluate(({ x, y }) => { Object.assign(window.__dg.P, { x: x + 9, y }); }, at); await B.evaluate(({ x, y }) => { Object.assign(window.__dg.P, { x: x + 9, y: y + 4 }); }, at);
  let window_low = 0; const far = [], same = [], led = new Set(), struck = [0, 0]; await A.evaluate(() => { window.__low = 100; setInterval(() => { window.__low = Math.min(window.__low, window.__dg.P.hp); }, 10); }); await B.evaluate(() => { window.__low = 100; setInterval(() => { window.__low = Math.min(window.__low, window.__dg.P.hp); }, 10); });
  for (let k = 0; k < 110; k++) { if (k === 45) { /* (it goes for the weak one: whoever it hasn't been after is that now) */ const w = [...led].at(-1) === 'a' ? B : A; window_low = w === A ? 0 : 1; await keep(w, 45); await w.evaluate(() => { window.__before = window.__low; window.__low = 45; }); } await sleep(230); const [a, c] = await both(0); far.push(off(a, c)); same.push(a.now === c.now); led.add(a.mine ? 'a' : 'b'); if (k % 8 === 0) { await shot(A, `a${String(k).padStart(3, '0')}`); await shot(B, `b${String(k).padStart(3, '0')}`); }
    if (k % 12 === 11) for (const p of [A, B]) await p.evaluate(() => { const q = window.__dg.view3d.titans().all()[0], P = window.__dg.P, d = Math.hypot(P.x - q.e.x, P.y - q.e.y); if (d > 12) { P.x = q.e.x + (P.x - q.e.x) * (7 / d); P.y = q.e.y + (P.y - q.e.y) * (7 / d); } }); }
  struck[0] = await A.evaluate(() => window.__low); struck[1] = await B.evaluate(() => window.__low); struck[window_low] += struck[window_low] < 45 ? 0 : 55; await keep(A, 1); await keep(B, 1); far.sort((a, b) => a - b);
  say(far[far.length >> 1] < 1.2 && far[Math.floor(far.length * 0.95)] < 4, 'it moves the same way in both games', `half the time under ${far[far.length >> 1].toFixed(2)} apart, 95 % under ${far[Math.floor(far.length * 0.95)].toFixed(2)}`); say(same.filter(Boolean).length / same.length > 0.6, 'and does the same', `${Math.round((100 * same.filter(Boolean).length) / same.length)} % of the moments`);
  say(led.size === 2, 'it turns from one to the other', [...led].join(' ')); say(struck[0] < 100 && struck[1] < 100, 'both are hurt by it', struck.join(' '));
  // one hurts it, the other sees it at once; and both together
  const hit = (p, d) => p.evaluate((d) => { window.__dg.view3d.titanHurt('t0', d, 0, null); window.__dg.net.poke(); }, d); let [a, c] = await both(0); const was = c.hp; await hit(A, 100); await sleep(700); [a, c] = await both(0); say(c.hp < was - 10 && Math.abs(a.hp - c.hp) < 1.5, 'one health for both', `${was.toFixed(1)} -> ${a.hp.toFixed(1)} / ${c.hp.toFixed(1)}`);
  // B stuns it: it is B's at once, and hangs there in both
  await B.evaluate(() => window.__dg.view3d.titans().stun('t0', 1.2)); await sleep(500); [a, c] = await both(0); say(c.mine && !a.mine, 'whoever stuns it has it', `${a.mine} ${c.mine}`);
  // a pull of Yuna's takes it along in both games, though the other's game had it
  await B.evaluate(() => window.__dg.pickChar(window.__dg.CHARS.find((c) => c.id === 'yuna'))); await B.waitForFunction(() => { const q = window.__dg.view3d.person(); return q && q.c.id === 'yuna' && q.done; }, { timeout: 60000 }); await sleep(2500);
  { let r = null; for (let go = 0; go < 8; go++) { const q = await see(A, 1); await A.evaluate(({ x, y }) => { Object.assign(window.__dg.P, { x: x - 9, y, hp: 100 }); const t = window.__dg.view3d.titans(); if (!t.all()[1].wire.mine) t.stun('t1', 0.05); }, q); await sleep(1700); const s = await see(A, 1); await B.evaluate(({ x, y }) => { const g = window.__dg, P = g.P; Object.assign(P, { x: x + 7, y, hp: 100, face: Math.PI }); g.view3d.cam.yaw = Math.PI / 2; g.view3d.cam.pitch = 0.16; }, s); await sleep(250); const led = (await see(A, 1)).mine;
      await B.evaluate(() => { const e = document.getElementById('dgSkill'), q = e.getBoundingClientRect(), o = { bubbles: true, cancelable: true, pointerId: 7, clientX: q.left + q.width / 2, clientY: q.top + q.height / 2 }; e.dispatchEvent(new PointerEvent('pointerdown', o)); setTimeout(() => e.dispatchEvent(new PointerEvent('pointerup', o)), 120); });
      let stun = 0, apart = [], near = 99; for (let k = 0; k < 16; k++) { await sleep(150); const [a, c] = await both(1), P = await B.evaluate(() => ({ x: window.__dg.P.x, y: window.__dg.P.y, s: window.__dg.view3d.titans().all()[1].stun })); stun = Math.max(stun, P.s); apart.push(off(a, c)); near = Math.min(near, Math.hypot(a.x - P.x, a.y - P.y)); } r = { led, stun, near, apart: Math.max(...apart.slice(8)) }; if (led && stun > 0.4) break; await sleep(2500); }
    say(r.led && r.stun > 0.4 && r.near < 4.5 && r.apart < 3, 'her string pulls it in both games, though the other had it', JSON.stringify(r)); }
  // Ana does nearly all of it; the last blow is Ben's: he alone gets the XP
  const xp = (p) => p.evaluate(() => { const l = window.__dg.levels.info(); return { g: l.gains || null, all: l.all }; }), level = async (p) => { const l = await p.evaluate(() => window.__dg.levels.info()), m = l.all.find((x) => x[0] === l.me); let s = m[2]; for (let i = 1; i < m[1]; i++) s += 100 + 50 * (i - 1); return s; };
  const a0 = await level(A), b0 = await level(B); for (let i = 0; i < 60; i++) { const h = (await see(A, 0)).hp; if (h < 9) break; await hit(A, Math.min(60, 20 + (i % 5))); await sleep(160); } await sleep(400); [a, c] = await both(0); say(a.hp > 0 && a.hp < 14 && a.mode !== 'die', 'nearly beaten by the one', a.hp.toFixed(1));
  for (let i = 0; i < 12 && !/die|dead/.test((await see(B, 0)).mode); i++) { await hit(B, 90 + i); await sleep(250); } await sleep(700); [a, c] = await both(0); say(/die|dead/.test(a.mode) && /die|dead/.test(c.mode), 'it falls in both games', `${a.mode} ${c.mode}`); const a1 = await level(A), b1 = await level(B); await shot(A, 'fallen_a'); await shot(B, 'fallen_b');
  say(b1 - b0 === 300 && a1 === a0, 'only the last blow gives XP', `the one who did nearly all of it +${a1 - a0}, the last hitter +${b1 - b0}`); void xp;
  await A.waitForFunction(() => window.__dg.view3d.titans().all()[0].mode === 'dead', { timeout: 20000 }); await sleep(2500); say((await see(A, 0)).mode === 'dead' && (await see(B, 0)).mode === 'dead', 'and stays away');
  // one held in its fist, and whoever leaves leaves it to the other
  await B.close(); await A.waitForFunction(() => window.__dg.view3d.titans().all().slice(1).every((q) => q.wire.mine), { timeout: 15000 }).catch(() => 0); const rest = await Promise.all([1].map((i) => see(A, i))); say(rest.every((q) => q.mine), 'the others are led by whoever is left', rest.map((q) => q.mode).join(' '));
  say(!errs.length, 'no script broke', [...new Set(errs)].slice(0, 3).join(' | ') || 'none');
} catch (e) { bad++; console.log('STOPPED', e.message, errs.slice(0, 3)); } finally { await b.close(); }
process.exit(bad ? 1 : 0);
