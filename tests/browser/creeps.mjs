// The creeps (the owner, 14 Dec 2026; src/draft_creep.rs, static/draft-creeps.js): a wave a side comes out of both stairs, in its own colour, each with its shadow and its bar; they go along both lanes and fight the
// other side's; they strike a player who comes near, and a player strikes them; beating one gives XP, and no kill to anybody.
//
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/creeps.mjs http://127.0.0.1:3000 [a folder for pictures]
//
// Needs what smoke.mjs needs. Ends with code 1 when any check fails.
import puppeteer from 'puppeteer-core'; import { readFileSync } from 'node:fs';

const BASE = (process.argv[2] || 'http://localhost:3000').replace(/\/+$/, ''), host = new URL(BASE).hostname, OUT = process.argv[3];
if (!/^(localhost|127\.0\.0\.1)$/.test(host)) { console.error('Only for a local copy.'); process.exit(2); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), errs = []; let bad = 0;
const say = (ok, what, got = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${got}`); };
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--ignore-gpu-blocklist', '--enable-gpu', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
try {
  const p = await b.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.setCookie({ name: 'marcuru_admin', value: process.env.DRAFT_ADMIN || '', domain: host, path: '/' }); await p.setViewport({ width: 1280, height: 720 }); await p.goto(`${BASE}/arcade/draft-game?field`);
  const E = (f, x) => p.evaluate(f, x), shot = async (n) => { if (OUT) { await p.screenshot({ path: `${OUT}/${n}.png` }); } };
  await p.waitForFunction(() => window.__dg && window.__dg.view3d && window.__dg.net && window.__dg.net.me() && document.getElementById('dg3d').style.visibility !== 'hidden', { timeout: 120000 });
  // the titans out of the way
  await E(() => { const T = window.__dg.view3d.titans(); T.alone(); for (const q of T.all()) { q.mode = 'hold'; q.e.x = 65; q.e.y = -20; } });
  const all = () => E(() => window.__dg.view3d.creeps().all().map((q) => ({ k: q.k, kind: q.kind, side: q.side, x: +q.e.x.toFixed(1), y: +q.e.y.toFixed(1), hp: q.u.hp, now: q.b && q.b.now, done: q.done, size: +q.size.toFixed(2), shade: !!q.shade && q.shade.visible, fell: !!q.fell })));
  await p.waitForFunction(() => window.__dg.view3d.creeps().all().length === 24 && window.__dg.view3d.creeps().all().every((q) => q.done), { timeout: 30000 });
  const first = await all(), n = (s, k) => first.filter((q) => q.side === s && q.kind === k).length; say([0, 1].every((s) => n(s, 0) === 6 && n(s, 1) === 4 && n(s, 2) === 2), 'three infantry, two casters and a siege a side on each lane', first.length); say(first.every((q) => q.shade), 'each with its shadow', '');
  const sizes = [0, 1, 2].map((k) => (first.find((q) => q.kind === k).size / (1.765 / 2.4)).toFixed(2)); say([1.3, 1.49, 2.05].every((v, i) => Math.abs(v - sizes[i]) < 0.02), 'as big as the owner said', sizes.join());
  const me = () => E(() => { const g = window.__dg; return { side: g.war.side(), hp: g.P.hp, x: g.P.x, y: g.P.y, w: g.war.info().w && { kd: g.war.info().w.kd, score: g.war.info().w.score, lv: g.war.info().w.lv } }; }), put = (x, y, f, yaw) => E(([x, y, f, yaw]) => { const g = window.__dg; Object.assign(g.P, { x, y, face: f, z: 0 }); g.view3d.cam.yaw = yaw; g.view3d.cam.dist = 6; }, [x, y, f, yaw]);
  const my = (await me()).side; say(my === 0 || my === 1, 'a side of one\'s own', my); const way = my ? 1 : -1;      // (which way along the map the own side goes)
  await sleep(1200); await shot('1_stairs');
  // beside their own, on the way
  // (the lanes are shorter since 16 Dec 2026: by now the first waves may be at each other, so those are taken that are on their way, nobody of the other side within 16 squares)
  const alone = (l, q, far = 16) => Math.abs(q.y - 28) < 62 && !l.some((o) => o.side !== q.side && !o.fell && Math.hypot(o.x - q.x, o.y - q.y) < far), free = async (side) => { for (let i = 0; i < 300; i++) { const l = (await all()).filter((q) => !q.fell), r = l.filter((q) => q.side === side && alone(l, q)); if (r.length >= 3) return r; await sleep(200); } throw new Error('nobody on their way'); };
  let l = await all(); const own = await free(my), lead = own[0]; await put(lead.x + 2.5, lead.y + way * 4.5, way > 0 ? -Math.PI / 2 : Math.PI / 2, way > 0 ? 0 : Math.PI); await sleep(1200); await shot('2_own');
  const look = () => E(() => [...document.querySelectorAll('.dg-plate.bare')].map((t) => t.className.split(' ')[1])), bars = await look(); say(bars.length >= 3 && bars.every((c) => c === 'shade'), 'a thin blue bar over each of their own, and nothing else', bars.join()); say(own.every((q) => q.now === 'run'), 'they run', own.map((q) => q.now).join()); say((await me()).hp > 99, 'their own side does nothing to the player', (await me()).hp);
  // the other side's: they come for the player, who stands on the path before them
  // (on the path itself, which winds: nine squares further along it)
  const { lanes } = await import('data:text/javascript;base64,' + readFileSync(new URL('../../static/draft-land.js', import.meta.url)).toString('base64')), before = (q) => { const gap = ([x, y]) => Math.hypot(x - q.x, y - q.y), l = lanes(8).sort((a, b) => Math.min(...a.map(gap)) - Math.min(...b.map(gap)))[0], on = l.filter(([, y]) => (q.y - y) * way > 0).sort((a, b) => Math.abs(gap(a) - 9) - Math.abs(gap(b) - 9)); return on[0]; };
  const foe = (await free(1 - my))[0], [X, Y] = before(foe); await put(X, Y, Math.atan2(foe.y - Y, foe.x - X), Math.atan2(X - foe.x, Y - foe.y)); await sleep(500); { const b = await look(); say(b.includes('foe'), 'a thin red bar over the enemy\'s', b.join()); } let least = 100; const seen = new Set(); let balls = 0;
  for (let i = 0; i < 160 && !(i > 40 && balls); i++) { await sleep(100); const m = await me(); least = Math.min(least, m.hp); for (const q of await all()) if (q.side !== my) seen.add(q.now); balls = Math.max(balls, await E(() => window.__dg.view3d.creeps().count().balls)); if (i === 18) await shot('3_foes'); }
  say(least < 100, 'they strike the player', least.toFixed(0)); say([...seen].some((x) => /^attack/.test(x)), 'their blows are seen', [...seen].join()); say(balls > 0, 'and what the casters throw', balls); await shot('4_fight');
  // the player strikes back, until one is beaten
  const beaten = new Set(); let xp = ''; for (let i = 0; i < 260 && !(beaten.size && /Creep/.test(xp)); i++) {
    await E(() => { const g = window.__dg, l = g.view3d.creeps().parts().filter((q) => g.view3d.creeps().side(q) === 'foe'); g.P.hp = 100; const q = l.sort((a, b) => Math.hypot(a.e.x - g.P.x, a.e.y - g.P.y) - Math.hypot(b.e.x - g.P.x, b.e.y - g.P.y))[0]; if (q && performance.now() - (window.__hit || 0) > 350) { window.__hit = performance.now(); window.__dg.onHit ? window.__dg.onHit(q.k, 9) : g.net.wild(q.k, 9); } });
    await sleep(60); for (const q of await all()) if (q.side !== my && q.fell) beaten.add(q.k); const t = await E(() => document.querySelector('.lv-gain').textContent); if (/Creep/.test(t)) xp = t; if (beaten.size === 1 && !xp) await shot('5_beaten'); }
  say(beaten.size > 0, 'struck often enough, one is beaten', beaten.size); say(/\+\d+ XP · Creep/.test(xp), 'which gives XP', xp);
  const w = (await me()).w, row = w.kd.find((x) => x[3] === my); say(row[4] === 0 && (!w.score || w.score.every((v) => !v)), 'and no kill, and nothing for the score', JSON.stringify([row.slice(3), w.score]));
  // the two waves meet
  await put(-7, 22, 0, Math.PI / 2); let met = false; for (let i = 0; i < 60 && !met; i++) { await sleep(1000); l = (await all()).filter((q) => !q.fell); met = l.some((q) => /^attack/.test(q.now || '')); }
  say(met, 'the two sides fight one another', l.map((q) => `${q.kind}${q.side ? 'r' : 'b'}`).join()); const at = l.find((q) => /^attack/.test(q.now || '')); if (at) { await put(at.x - 6, at.y, 0, -Math.PI / 2); await sleep(1500); await shot('6_war'); await sleep(1500); await shot('7_war'); }
  say(!errs.length, 'no script broke', errs.slice(0, 3).join(' | ') || 'none');
} catch (e) { bad++; console.log('FAIL', e.stack); } finally { await b.close(); }
console.log(bad ? `${bad} WRONG` : 'ALL GOOD'); process.exit(bad ? 1 : 0);
