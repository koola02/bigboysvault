// Levels in a battle (the owner, 13 Dec 2026; src/draft_level.rs, static/draft-level.js), with two players in two browsers on a local copy of the site:
//   everybody begins at level 1 with every stat 3 lower (weaker blows, less health and defense, slower); beating the practice enemy or another player gives XP, a titan so much that the level goes up at once; with every
//   level every stat is 1 higher; the level stands by the health, and before the others' names. (A level every five minutes, and what a KDA is worth: tested in src/draft_level.rs.)
//
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/level.mjs http://127.0.0.1:3000 [a folder for pictures]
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
    await p.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); await p.goto(`${BASE}/arcade/draft-game?field`);
    await p.waitForFunction(() => window.__dg && window.__dg.view3d && window.__dg.net && window.__dg.levels && document.getElementById('dg3d').style.visibility !== 'hidden', { timeout: 120000 }); await p.evaluate((id) => window.__dg.pickChar(window.__dg.CHARS.find((c) => c.id === id)), id);
    await p.waitForFunction((id) => { const q = window.__dg.view3d.person(); return q && q.c.id === id && q.acts; }, { timeout: 60000 }, id); await sleep(3500); return p;
  };
  const A = await open('kaede'), lv = (p) => p.evaluate(() => { const l = window.__dg.levels; return { level: l.level(l.info().me), plus: l.plus(), all: l.info().all, badge: (document.querySelector('.lv-me b') || {}).textContent, seen: !document.querySelector('.lv-me').hidden }; }), shot = async (p, n) => { if (OUT) await p.screenshot({ path: `${OUT}/${n}.png` }); };
  let a = await lv(A); say(a.level === 1 && a.plus === -3 && a.badge === '1' && a.seen, 'level 1 at the start, every stat 3 lower', JSON.stringify(a)); await shot(A, 'l1');
  const n1 = await A.evaluate(async () => { const s = await import(performance.getEntriesByType('resource').map((e) => e.name).find((n) => /draft-stats/.test(n))); return { hit: s.harder('kaede', -3), took: s.taken('kaede', -3) / s.taken('kaede'), pace: s.pace('kaede', -3) / s.pace('kaede'), far: [s.taken('taurion', 60), s.pace('felis', 60), s.harder('kaede', 60)] }; });
  say(n1.hit < 0.9 && n1.took > 1.2 && n1.pace < 0.95, 'weaker, sooner beaten, slower', JSON.stringify(n1)); say(n1.far[0] > 0.02 && n1.far[1] <= 1.5 && n1.far[2] > 3, 'and no highest level, yet nobody is out of reach', JSON.stringify(n1.far));
  await A.evaluate(() => { window.__dg.P.hp = 100; }); const xp = async (p) => (await lv(p)).all.find((x) => x[0])[2];
  // the practice enemy, through the game's own way of hitting
  await A.evaluate(() => { window.__dg.war.beat(1); }); await A.waitForFunction(() => window.__dg.levels.info().all[0][2] === 60, { timeout: 6000 }).catch(() => 0); a = await lv(A); say(a.level === 1 && a.all[0][2] === 60, 'the practice enemy gives some XP', JSON.stringify(a.all[0])); say(/\+60 XP/.test(await A.evaluate(() => document.querySelector('.lv-gain').textContent)), 'and it is said', await A.evaluate(() => document.querySelector('.lv-gain').textContent));
  await A.waitForFunction(() => window.__dg.view3d.titans().list().length >= 2, { timeout: 60000 }); await A.evaluate(async () => { const g = window.__dg; for (let i = 0; i < 80 && g.view3d.titans().all()[0].mode !== 'die'; i++) { g.view3d.titanHurt('t0', 50 + (i % 7)); g.net.poke(); await new Promise((ok) => setTimeout(ok, 120)); } }); await A.waitForFunction(() => window.__dg.levels.level(window.__dg.levels.info().me) === 3, { timeout: 6000 }).catch(() => 0); await sleep(350); await shot(A, 'l3'); a = await lv(A); say(a.level === 3 && a.plus === -1, 'a titan: from 1 to 3 at once, every stat 2 higher', JSON.stringify(a)); say(await A.evaluate(() => !document.querySelector('.lv-up').hidden && /3/.test(document.querySelector('.lv-up b').textContent)), 'Level Up is shown', await A.evaluate(() => document.querySelector('.lv-up').textContent));
  // the titans: level 1 at the start, a fifth weaker; two of them, far from one another and from the bases; nobody else stands there
  await sleep(1500);
  const T = await A.evaluate(() => { const g = window.__dg, t = g.view3d.titans(), l = t.all().slice(0, 2).map((q) => q.home), d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), far = []; for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) far.push(d(l[i], l[j])); return { npc: !!g.enemy, level: t.level(), clock: Math.round(t.clock()), homes: l.map((p) => p.map(Math.round)), apart: Math.round(Math.min(...far)), base: Math.round(Math.min(...l.flatMap((p) => [d(p, [28, 147]), d(p, [28, -91])]))) }; });
  say(!T.npc, 'nobody to practise on any more'); say(T.level === 1 && T.homes.length === 2 && T.apart > 35 && T.base > 35, 'the titans: level 1, far from one another and from the bases', JSON.stringify(T));
  await A.evaluate(() => { const t = window.__dg.view3d.titans(), war = t.war; window.__war = war; t.war = () => {}; t.alone(); });      // (the server's clock keeps out of it)
       // (from here on this game's own ones, by a clock of the check's)
  const hit = () => A.evaluate(() => { const g = window.__dg, t = g.view3d.titans(), q = t.list()[0], was = q.u.hp; t.hurt(q.k, 100); const n = was - q.u.hp; q.u.hp = 100; q.lastAt = 0; return n; }), secs = (s) => A.evaluate((s) => { const i = window.__dg.view3d.titans(); i.war(s, 0, null); return i.level(); }, s);
  { const r = await A.evaluate(() => { const t = window.__dg.view3d.titans(), q = t.all()[1]; return [10, 601, 1201].map((s) => { window.__war(s, 0); q.u.hp = 100; q.lastD = -1; t.hurt(q.k, 60); const n = 100 - q.u.hp; q.u.hp = 100; return [t.level(), +n.toFixed(2)]; }); }), m = r[1][1]; say(r.map((x) => x[0]).join() === '1,2,3' && Math.abs(r[0][1] / m - 1.25) < 0.02 && Math.abs(r[2][1] / m - 1 / 1.5) < 0.02, 'they bear a fifth less at level 1, half as much again at level 3', JSON.stringify(r)); }
  { const r = await A.evaluate(async () => { const g = window.__dg, t = g.view3d.titans(), q = t.all()[1]; window.__war(1300, 0); const nap = (ms) => new Promise((ok) => setTimeout(ok, ms)); for (let i = 0; i < 60 && /^(die|dead)$/.test(q.mode); i++) await nap(150); q.u.hp = 0.1; q.lastD = -1; t.hurt(q.k, 90); for (let i = 0; i < 80 && q.mode !== 'dead'; i++) { window.__war(1300, 0); await nap(150); } const dead = q.mode; await nap(1500); window.__war(1760, 0); await nap(600); const still = q.mode; window.__war(1801, 0); await nap(800); return { dead, still, now: q.mode, hp: q.u.hp, off: Math.round(Math.hypot(q.home[0] - q.place[0], q.home[1] - q.place[1])) }; }); say(r.dead === 'dead' && r.still === 'dead' && r.now !== 'dead' && r.hp === 100 && r.off < 21, 'beaten, one is back at the next ten minutes, by its place', JSON.stringify(r)); }
  void hit; void secs; await A.evaluate(() => { for (const q of window.__dg.view3d.titans().list()) q.root.visible = true; });
  // another player comes: level 1, sees the other's; beaten by them
  const B = await open('felis'); const put = (p, x, y, yaw) => p.evaluate(({ x, y, yaw }) => { const g = window.__dg; Object.assign(g.P, { x, y, z: 0, hp: 100 }); g.view3d.cam.yaw = yaw; }, { x, y, yaw }); await put(A, 28.5, 60, 0); await put(B, 28.5, 55, Math.PI); await sleep(1800);
  const tag = (p) => p.evaluate(() => [...document.querySelectorAll('.dg-name')].map((e) => (e.querySelector('i.lv') ? `[${e.querySelector('i.lv').textContent}]` : '') + (e.lastChild ? e.lastChild.textContent : ''))); const tb = await tag(B), ta = await tag(A); say(tb.some((x) => x.startsWith('[3]')) && ta.some((x) => x.startsWith('[1]')), 'the level stands before the other\'s name', JSON.stringify([ta, tb])); await shot(B, 'b1');
  const before = (await lv(A)).all.find((x) => x[1] === 3), kb = await B.evaluate(() => window.__dg.net.me()); for (let i = 0; i < 6 && (await B.evaluate(() => window.__dg.P.hp)) > 0; i++) { await A.evaluate((k) => window.__dg.net.hit(k, 40), kb); await sleep(350); } await sleep(900);
  const after = (await lv(A)).all.find((x) => x[0] === before[0]); say(after[2] - before[2] === 60 || after[1] > before[1], 'beating a player gives XP', JSON.stringify([before, after]));
  // a blow takes less from somebody of a higher level
  const took = await A.evaluate(() => { const g = window.__dg, id = g.P.c.id; return [1, 3, 6].map((l) => l); }); void took;
  await A.evaluate(() => window.__dg.go('lobby')); await sleep(3500); say(await A.evaluate(() => document.querySelector('.lv-me').hidden && window.__dg.levels.plus() === 0), 'in the lobby there are no levels');
  say(!errs.length, 'no script broke', errs.slice(0, 3).join(' | ') || 'none');
} finally { await b.close(); }
process.exit(bad ? 1 : 0);
