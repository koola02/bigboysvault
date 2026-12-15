// Yuna's second attack and her super, with two players in two browsers on a local copy of the site:
//   her string brings the other player all the way, to a step in front of her, from near and from far, and both games agree on where;
//   her angel takes 80% of an enemy's speed for 5 seconds, and gives a team mate 60 health over 5 seconds.
//
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/yuna.mjs http://127.0.0.1:3000
//
// Needs what smoke.mjs needs. Ends with code 1 when any check fails.
import puppeteer from 'puppeteer-core';

const BASE = (process.argv[2] || 'http://localhost:3000').replace(/\/+$/, ''), host = new URL(BASE).hostname;
if (!/^(localhost|127\.0\.0\.1)$/.test(host)) { console.error('Only for a local copy.'); process.exit(2); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), errs = []; let bad = 0;
const say = (ok, what, got) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${got}`); };
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--ignore-gpu-blocklist', '--enable-gpu', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
try {
  const open = async (id) => {
    const p = await (await b.createBrowserContext()).newPage(); p.on('pageerror', (e) => errs.push(`${id}: ${e.message}`));
    await p.setCookie({ name: 'marcuru_admin', value: process.env.DRAFT_ADMIN || '', domain: host, path: '/' }); await p.setViewport({ width: 960, height: 540 }); await p.goto(`${BASE}/arcade/draft-game?field&npc`);
    await p.waitForFunction(() => window.__dg && window.__dg.view3d && document.getElementById('dg3d').style.visibility !== 'hidden', { timeout: 120000 });
    await p.evaluate((id) => { const g = window.__dg; document.getElementById('dgHint').hidden = true; g.pickChar(g.CHARS.find((c) => c.id === id)); }, id);
    await p.waitForFunction((id) => { const q = window.__dg.view3d.person(); return q && q.c.id === id && q.acts; }, { timeout: 60000 }, id); await sleep(3000);
    await p.evaluate(() => { const R = (window.__rec = []), f = () => { const { P, view3d } = window.__dg, o = view3d.crowd()[0]; R.push({ t: Date.now(), x: P.x, y: P.y, hp: P.hp, drag: P.drag || 0, o: o ? [o.x, o.y] : null }); requestAnimationFrame(f); }; f(); }); return p;
  };
  const A = await open('yuna'), B = await open('kaede'), D = 6;
  const put = (p, x, y, yaw, side) => p.evaluate(({ x, y, yaw, side }) => { const g = window.__dg, T = g.view3d.titans(); T.alone(); for (const q of T.all()) { q.mode = 'hold'; q.e.x = 90; q.e.y = -20; }      /* (their homes are never the same twice: none of them walks in) */ if (g.enemy) { g.enemy.step = () => ''; for (let i = 0; i < 4; i++) g.view3d.hersHurt(99999999, i, 999); } Object.assign(g.P, { x, y, z: 0 }); g.view3d.cam.yaw = yaw; g.sided = () => side; if (side) g.P.hp = 20; }, { x, y, yaw, side });
  const tap = (p, id) => p.evaluate((id) => { const e = document.getElementById(id), r = e.getBoundingClientRect(), o = { bubbles: true, pointerId: 5, pointerType: 'touch', clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, isPrimary: true, button: 0, buttons: 1 }; e.dispatchEvent(new PointerEvent('pointerdown', o)); setTimeout(() => e.dispatchEvent(new PointerEvent('pointerup', { ...o, buttons: 0 })), 40); }, id);
  const since = (p, t0) => p.evaluate((t0) => window.__rec.filter((r) => r.t >= t0), t0), aim = () => A.evaluate(() => document.getElementById('dgAim').className);
  // flat, open ground with nothing between them, as the map is now: on the titans' ground (they are held far off), away from the lanes and the creeps
  const [X, Y] = await A.evaluate(() => { const W = window.__dg.WORLD, L = window.__dg.view3d.land, T = window.__dg.view3d.titans(); let best = null; for (let y = L.MEET.y - 5; y < L.MEET.y + 50; y++) for (let x = L.MEET.x - 22; x <= L.MEET.x + 22; x++) { if (!T.way.clear(x, y + 1, x, y - 14, 2)) continue; let lo = 9, hi = -9; for (let i = -2; i <= 28; i++) for (let j = -3; j <= 3; j++) { const v = W.heightAt(x + j * 0.9, y - i * 0.5); lo = Math.min(lo, v); hi = Math.max(hi, v); } if (hi - lo < 0.25 && (!best || hi - lo < best[2])) best = [x, y, hi - lo]; } return best; });
  console.log('     they stand at', X, Y);
  const ready = async (side) => { await put(A, X, Y, 0, side); await put(B, X, Y - D, Math.PI, side); await sleep(1800); };

  const STEP = 0.75;
  for (const far of [D, 12]) {
    if (far !== D) await sleep(12500);      // (the string is ready again after 15 seconds)
    await put(A, X, Y, 0, ''); await put(B, X, Y - far, Math.PI, ''); await sleep(1800); say(/\bon\b/.test(await aim()), `the mark on an enemy ${far} away`, await aim()); const t0 = Date.now(); await tap(A, 'dgSkill'); await sleep(4500);
    const a = (await since(A, t0)).pop(), c = (await since(B, t0)).pop(), mine = Math.hypot(a.x - c.x, a.y - c.y), hers = Math.hypot(a.x - a.o[0], a.y - a.o[1]); say(Math.abs(mine - STEP) < 0.02, `pulled from ${far} all the way to a step in front of her, in their own game`, mine.toFixed(3)); say(Math.abs(hers - STEP) < 0.04, 'and as Yuna sees it', hers.toFixed(3));
  }
  let t0;

  await ready(''); await B.keyboard.down('a'); t0 = Date.now(); await tap(A, 'dgPower'); await sleep(2500); await B.keyboard.up('a'); await B.keyboard.down('d'); await sleep(6500); await B.keyboard.up('d');
  { const r = await since(B, t0), on = r.filter((q) => q.drag > 0), v = r.slice(6).map((q, i) => [q.drag, (Math.hypot(q.x - r[i].x, q.y - r[i].y) * 1000) / (q.t - r[i].t)]), med = (l) => l.sort((x, y) => x - y)[l.length >> 1], free = med(v.filter((q) => !q[0] && q[1] > 0.5).map((q) => q[1])), held = med(v.filter((q) => q[0] > 0.3 && q[0] < 4.6).map((q) => q[1])), secs = on.length ? (on[on.length - 1].t - on[0].t) / 1000 : 0;
    say(Math.abs(secs - 5) < 0.25, 'an enemy is slowed for, seconds', secs.toFixed(2)); say(Math.abs(held / free - 0.2) < 0.03, 'what is left of their speed', (held / free).toFixed(3)); }

  await sleep(19000); await ready('mate'); say(/\bpal\b/.test(await aim()), 'the mark on a team mate', await aim()); t0 = Date.now(); await tap(A, 'dgPower'); await sleep(9000);
  { const r = await since(B, t0), up = r.filter((q, i) => i && q.hp > r[i - 1].hp), gain = r[r.length - 1].hp - r[0].hp, secs = up.length ? (up[up.length - 1].t - up[0].t) / 1000 : 0; say(Math.abs(gain - 60) < 0.5, 'health given to a team mate', gain.toFixed(1)); say(Math.abs(secs - 5) < 0.25, 'over, seconds', secs.toFixed(2)); }
  say(!errs.length, 'no script broke', errs.slice(0, 3).join(' | ') || 'none');
} finally { await b.close(); }
process.exit(bad ? 1 : 0);
