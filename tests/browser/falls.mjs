// Everybody falls when their health is gone (static/draft-falls.js), with two players in two browsers on a local copy of the site:
//   the body stays where it fell, in both games, for 10 seconds (longer with each level); nobody can aim at it or hurt it meanwhile; the player can turn the view with the attack buttons but do nothing else;
//   then they are back with full health at their side's end of the map. The same for the practice enemy (the other end) and for the Emissary's shadows.
//
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/falls.mjs http://127.0.0.1:3000 [a folder for pictures]
//
// Needs what smoke.mjs needs. Ends with code 1 when any check fails.
import puppeteer from 'puppeteer-core'; import { MAP, MIDDLES, FLOOR, PRACTICE } from './land.mjs';

const BASE = (process.argv[2] || 'http://localhost:3000').replace(/\/+$/, ''), host = new URL(BASE).hostname, OUT = process.argv[3];
if (!/^(localhost|127\.0\.0\.1)$/.test(host)) { console.error('Only for a local copy.'); process.exit(2); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), errs = []; let bad = 0;
const say = (ok, what, got = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${got}`); };
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--ignore-gpu-blocklist', '--enable-gpu', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--mute-audio'] });
try {
  const open = async (id) => {
    const p = await (await b.createBrowserContext()).newPage(); p.on('pageerror', (e) => errs.push(`${id}: ${e.message}`));
    await p.setCookie({ name: 'marcuru_admin', value: process.env.DRAFT_ADMIN || '', domain: host, path: '/' }); await p.setViewport({ width: 960, height: 540 }); await p.goto(`${BASE}/arcade/draft-game?field&npc`);
    await p.waitForFunction(() => window.__dg && window.__dg.view3d && document.getElementById('dg3d').style.visibility !== 'hidden', { timeout: 120000 });
    await p.evaluate((id) => { const g = window.__dg; document.getElementById('dgHint').hidden = true; g.pickChar(g.CHARS.find((c) => c.id === id)); }, id);
    await p.waitForFunction((id) => { const q = window.__dg.view3d.person(); return q && q.c.id === id && q.acts; }, { timeout: 60000 }, id); await sleep(5000); return p;
  };
  const X = MAP.mid + 0.5, Y = MAP.mid + 2, A = await open('kaede'), B = await open('emissary');
  const put = (p, x, y, yaw) => p.evaluate(({ x, y, yaw }) => { const g = window.__dg; if (g.enemy) { g.enemy.step0 = g.enemy.step0 || g.enemy.step; g.enemy.step = () => ''; for (let i = 0; i < 4; i++) g.view3d.hersHurt(99999999, i, 999); } Object.assign(g.P, { x, y, z: 0, hp: 100, free: 1 }); g.view3d.cam.yaw = yaw; }, { x, y, yaw });
  const me = (p) => p.evaluate(() => { const P = window.__dg.P; return { hp: P.hp, down: P.down, x: P.x, y: P.y, yaw: window.__dg.view3d.cam.yaw, box: !document.getElementById('dgDown').hidden }; });
  const other = (p) => p.evaluate(() => { const o = window.__dg.net.others()[0], f = window.__dg.view3d.falls(); return o ? { dead: !!o.e.dead, x: o.e.x, y: o.e.y, fall: f } : null; });
  const pic = async (p, n) => { if (OUT) await p.screenshot({ path: `${OUT}/${n}.png` }); };
  await put(A, X, Y, 0); await put(B, X, Y - 4, Math.PI); await sleep(2000);
  say((await B.evaluate(() => document.getElementById('dgAim').className)).includes('on'), 'before: the mark is on the other player');
  const long = await A.evaluate(() => { const l = window.__dg.levels.info(), m = l.all.find((x) => x[0] === l.me); return 10 + 2 * ((m ? m[1] : 1) - 1); }), t0 = Date.now();      /* (10 seconds, and 2 more with each level) */ await A.evaluate(() => { window.__dg.P.hp = 0; }); await sleep(2600);
  { const a = await me(A), o = await other(B); say(a.down && a.box && a.hp === 0, 'falls, and the count shows', JSON.stringify(a)); say(o && o.dead && o.fall.some((f) => f[0] === 'kaede' && f[1]) && Math.hypot(o.x - a.x, o.y - a.y) < 0.2, 'the other player sees the body lie there', JSON.stringify(o)); }
  say(!(await B.evaluate(() => document.getElementById('dgAim').className)).includes('on'), 'nobody can aim at it'); await pic(A, 'own'); await pic(B, 'seen');
  await A.evaluate(() => { for (const k of ['w', ' ', 'f', 'v', 'g', 'h']) window.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); }); await sleep(600); await A.evaluate(() => { for (const k of ['w', ' ', 'f', 'v', 'g', 'h']) window.dispatchEvent(new KeyboardEvent('keyup', { key: k, bubbles: true })); });
  for (const id of ['dgAttack', 'dgPower', 'dgSkill']) { const was = (await me(A)).yaw; await A.evaluate((id) => { const e = document.getElementById(id), r = e.getBoundingClientRect(), f = (t, x) => e.dispatchEvent(new PointerEvent(t, { pointerId: 7, isPrimary: true, pointerType: 'touch', bubbles: true, cancelable: true, clientX: x, clientY: r.top + r.height / 2 })), x = r.left + r.width / 2; e.setPointerCapture = () => {}; f('pointerdown', x); f('pointermove', x + 25); f('pointermove', x + 45); f('pointerup', x + 45); }, id); await sleep(250); const now = await me(A); say(now.down && Math.abs(now.yaw - was) > 0.02, `${id} turns the view`, `${was.toFixed(2)} -> ${now.yaw.toFixed(2)}`); }
  { const a = await me(A); say(Math.hypot(a.x - X, a.y - Y) < 0.1, 'and nothing moves the body', `${a.x.toFixed(2)},${a.y.toFixed(2)}`); }
  await A.waitForFunction(() => !window.__dg.P.down, { timeout: 25000 }); const took = (Date.now() - t0) / 1000, a = await me(A); say(Math.abs(took - long) < 1.5 && a.hp === 100 && Math.hypot(a.x - MIDDLES[0].x, a.y - MIDDLES[0].y) < FLOOR && !a.box, 'back with full health in their own base, seconds', `${took.toFixed(1)} of ${long} at ${a.x.toFixed(1)},${a.y.toFixed(1)}`);
  await sleep(1200); { const o = await other(B); say(o && !o.dead && Math.abs(o.y - a.y) < 1, 'the other player sees that too', JSON.stringify(o && [o.dead, o.x, o.y])); }
  // her shadow
  await put(B, X, Y - 4, 0); await put(A, X, Y + 2, 0); await sleep(1200); await B.evaluate(() => { const g = window.__dg; g.opt.shade = 0; g.view3d.attack('attack_call'); g.net.emote('attack_call' + g.view3d.tag('attack_call')); });
  const there = (p) => p.evaluate(() => window.__dg.view3d.shadeList().length); for (let i = 0; i < 40 && !(await there(A)); i++) await sleep(100);
  const was = await there(A); await B.evaluate(() => { const s = window.__dg.view3d.shadeList()[0]; if (s) s.u.hp = 0; }); await sleep(900);
  { const x = await B.evaluate(() => window.__dg.view3d.bodies().length), y = await A.evaluate(() => window.__dg.view3d.bodies().length); say(was === 1 && x === 1 && y === 1 && !(await there(A)), 'a beaten shadow falls and lies there, in both games', JSON.stringify([was, x, y])); }
  // the practice enemy
  await A.evaluate(() => { const g = window.__dg; g.enemy.step = g.enemy.step0; g.enemy.st.hp = 0; }); await sleep(1500); say(await A.evaluate(() => window.__dg.enemy.e.dead), 'the practice enemy falls'); for (let i = 0; i < 130 && (await A.evaluate(() => window.__dg.enemy.e.dead)); i++) await sleep(100);
  { const e = await A.evaluate(() => { const e = window.__dg.enemy; return [e.st.hp, e.e.x, e.e.y]; }); say(e[0] === 100 && Math.hypot(e[1] - PRACTICE.x, e[2] - PRACTICE.y) < 3, 'and comes back to her place', JSON.stringify(e)); }
  say(!errs.length, 'no script broke', errs.slice(0, 3).join(' | ') || 'none');
} finally { await b.close(); }
process.exit(bad ? 1 : 0);
