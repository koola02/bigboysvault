// The White Emissary with two players in two browsers on a local copy of the site:
//   both see the shadow she calls and it has 80 health; it hits the other player; the other player can hit it and her own game hears of it; it is gone after 7 seconds;
//   her super brings all four, each with its own health, in both games; her fan hits the other player 10 on the mark.
//
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/emissary.mjs http://127.0.0.1:3000
//
// Needs what smoke.mjs needs. Ends with code 1 when any check fails.
import puppeteer from 'puppeteer-core';

const BASE = (process.argv[2] || 'http://localhost:3000').replace(/\/+$/, ''), host = new URL(BASE).hostname;
if (!/^(localhost|127\.0\.0\.1)$/.test(host)) { console.error('Only for a local copy.'); process.exit(2); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), errs = []; let bad = 0;
const say = (ok, what, got) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${got}`); };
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
  const A = await open('emissary'), B = await open('kaede'), D = 6;
  for (const p of [A, B]) await p.evaluate(() => setInterval(() => { const t = window.__dg.view3d.titans && window.__dg.view3d.titans(); if (t) for (const q of t.all()) q.mode = 'hold'; }, 50));      // (the titans keep out of it)
  const put = (p, x, y, yaw) => p.evaluate(({ x, y, yaw }) => { const g = window.__dg; if (g.enemy) { g.enemy.step = () => ''; for (let i = 0; i < 4; i++) g.view3d.hersHurt(99999999, i, 999); } Object.assign(g.P, { x, y, z: 0, hp: 100, down: false }); g.view3d.cam.yaw = yaw; g.sided = () => ''; }, { x, y, yaw });
  const tap = (p, id) => p.evaluate((id) => { const e = document.getElementById(id), r = e.getBoundingClientRect(), o = { bubbles: true, pointerId: 5, pointerType: 'touch', clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, isPrimary: true, button: 0, buttons: 1 }; e.dispatchEvent(new PointerEvent('pointerdown', o)); e.dispatchEvent(new PointerEvent('pointerup', { ...o, buttons: 0 })); e.click(); }, id);
  const list = (p) => p.evaluate(() => window.__dg.view3d.shadeList().map((s) => ({ k: s.k, name: s.name, hp: Math.round(s.u.hp), x: s.e.x, y: s.e.y, side: s.side }))), hp = (p) => p.evaluate(() => window.__dg.P.hp);
  // until n of them are there (or none), in real seconds; a busy computer plays a little slower than the clock, so how long it took is shown
  const until = async (p, n, most) => { const t0 = Date.now(); while (Date.now() - t0 < most * 1000) { if ((await list(p)).length === n) return (Date.now() - t0) / 1000; await sleep(60); } return null; };
  const [X, Y] = [28, 40];      // (on the lawn in the middle, far from where the titans live)
  const ready = async () => { await put(A, X, Y, 0); await put(B, X, Y - D, Math.PI); await sleep(1500); };

  await ready(); say((await A.evaluate(() => document.getElementById('dgAim').className)).includes('on'), 'the mark on the other player', await A.evaluate(() => document.getElementById('dgAim').className));
  await tap(A, 'dgAttack'); await sleep(2600); { const h = await hp(B); say(h <= 90.01 && h > 70, 'her fan on the other player, health left', h); }

  await ready(); await tap(A, 'dgSkill'); await until(A, 1, 4); const t1 = Date.now(), a1 = await list(A); await until(B, 1, 3); const b1 = await list(B);
  say(a1.length === 1 && a1[0].hp === 80, 'her shadow in her game', JSON.stringify(a1)); say(b1.length === 1 && b1[0].name === (a1[0] || {}).name && b1[0].side === 'foe', 'and in the other one, as an enemy', JSON.stringify(b1));
  await sleep(2600); { const a = (await list(A))[0], c = (await list(B))[0]; say(a && c && Math.hypot(a.x - c.x, a.y - c.y) < 0.8, 'both see it in one place, map squares apart', a && c ? Math.hypot(a.x - c.x, a.y - c.y).toFixed(2) : 'none'); }
  { const h = await hp(B); say(h < 100, 'it hits the other player, health left', h); }
  const before = ((await list(A))[0] || {}).hp; await B.evaluate(() => { const s = window.__dg.view3d.shadeList()[0]; if (s) window.__dg.net.hitShade(...s.k.slice(1).split('_').map(Number), 12); }); await sleep(900);
  { const now = ((await list(A))[0] || {}).hp; say(before - now === 12, 'a hit on it reaches her game, health', `${before} -> ${now}`); }
  { const a = await until(A, 0, 8), ta = (Date.now() - t1) / 1000, c = await until(B, 0, 3); say(a !== null && ta > 6.5 && ta < 9, 'gone after 7 seconds in her game', a === null ? 'still there' : ta.toFixed(1)); say(c !== null, 'and in the other one, seconds later', c === null ? 'still there' : c.toFixed(1)); }

  await ready(); await tap(A, 'dgPower'); await until(A, 4, 6); const t4 = Date.now(), a4 = await list(A); await until(B, 4, 3); const b4 = await list(B);
  say(a4.length === 4 && a4.map((s) => Math.round(s.hp)).sort((a, b) => a - b).join() === '59,90,90,100', 'all four in her game, each its own health', a4.map((s) => s.hp).join(' ')); say(b4.length === 4, 'all four in the other one', b4.length);
  // the super's button once more: she and the Warlock change places, in both games
  { const at = (p) => p.evaluate(() => [window.__dg.P.x, window.__dg.P.y]); await sleep(900); const was = await at(A), w = (await A.evaluate(() => window.__dg.view3d.shadeList().map((s) => [s.u.kind, s.e.x, s.e.y]))).find((q) => q[0] === 2); await tap(A, 'dgPower'); await sleep(1200); const now = await at(A), seen = await B.evaluate(() => { const e = window.__dg.net.others()[0].e; return [e.x, e.y]; }).catch((e) => String(e).slice(0, 80));
    say(Math.hypot(now[0] - w[1], now[1] - w[2]) < 2 && Math.hypot(now[0] - was[0], now[1] - was[1]) > 1, 'she and the Warlock change places', `${was.map((v) => v.toFixed(1))} -> ${now.map((v) => v.toFixed(1))}`); say(Array.isArray(seen) && Math.hypot(now[0] - seen[0], now[1] - seen[1]) < 0.5, 'and the other one sees her there', String(seen)); }
  await B.evaluate(() => { window.__dg.P.hp = 1000; }); { const a = await until(A, 0, 14), ta = (Date.now() - t4) / 1000, c = await until(B, 0, 3); say(a !== null && ta > 9.5 && ta < 13, 'gone after 10 seconds in her game', a === null ? 'still there' : ta.toFixed(1)); say(c !== null, 'and in the other one, seconds later', c === null ? 'still there' : c.toFixed(1)); }
  say(!errs.length, 'no script broke', errs.slice(0, 3).join(' | ') || 'none');
} finally { await b.close(); }
process.exit(bad ? 1 : 0);
