// The long battle map and the two sides' bases (static/draft-bases.js): the map is twice as long as it is wide, each side starts up on its own base's floor, everybody can run down
// every stair and up again, jump the rails, walk the whole length of the field, and nobody stands in a wall when they start.
//
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/bases.mjs http://127.0.0.1:3000 [a folder for pictures]
//
// Needs what smoke.mjs needs. Ends with code 1 when any check fails.
import puppeteer from 'puppeteer-core';

const BASE = (process.argv[2] || 'http://localhost:3000').replace(/\/+$/, ''), host = new URL(BASE).hostname, OUT = process.argv[3];
if (!/^(localhost|127\.0\.0\.1)$/.test(host)) { console.error('Only for a local copy.'); process.exit(2); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), errs = []; let bad = 0;
const say = (ok, what, got = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${got}`); };
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--ignore-gpu-blocklist', '--enable-gpu', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
try {
  const p = await b.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  await p.setCookie({ name: 'marcuru_admin', value: process.env.DRAFT_ADMIN || '', domain: host, path: '/' }); await p.setViewport({ width: 1280, height: 720 });
  const E = (f, x) => p.evaluate(f, x), shot = async (n) => { if (OUT) await p.screenshot({ path: `${OUT}/${n}.png` }); };
  await p.goto(`${BASE}/arcade/draft-game?field&npc`); await p.waitForFunction(() => window.__dg && __dg.view3d && __dg.place === 'field' && document.getElementById('dg3d').style.visibility !== 'hidden', { timeout: 60000 });
  await p.waitForFunction(() => { const f = __dg.view3d.floors(); return f && f.bases.on && f.rocky.on; }, { timeout: 60000 }); await sleep(4000);
  const W = await E(() => { const w = __dg.WORLD; return [w.x1 - w.x0, w.y1 - w.y0]; }); say(W[1] === 2 * W[0], 'twice as long as wide', W.join(' x '));
  const s = await E(() => { const P = __dg.P; return [P.x, P.y, P.floor]; }); say(s[1] > 130 && Math.abs(s[2] - 2.4) < 0.06, 'the casual game starts up on the blue base', s.map((v) => v.toFixed(2)).join(' ')); await shot('start_blue');
  await E(() => { const t = __dg.view3d.titans; __dg.P.hp = 100; window.hold = setInterval(() => { __dg.P.hp = 100; if (t()) for (const q of t().all()) q.mode = 'hold'; if (__dg.enemy) __dg.enemy.step = () => ''; }, 100); });
  // every place somebody can start at: level floor all round them
  const st = await E(() => [0, 1].flatMap((t) => [0, 1, 2, 3, 4].map((i) => { const [x, y] = __dg.view3d.spot(t, i), h = __dg.WORLD.heightAt(x, y); let w = 0; for (let a = 0; a < 6.28; a += 0.3) for (const r of [0.4, 0.8]) w = Math.max(w, Math.abs(__dg.WORLD.heightAt(x + Math.cos(a) * r, y + Math.sin(a) * r) - h)); return [h, w]; }))); say(st.every(([h, w]) => Math.abs(h - 2.4) < 0.07 && w < 0.1), 'ten starting places, all on open floor', st.map(([h, w]) => `${h.toFixed(2)}/${w.toFixed(2)}`).join(' '));
  // along a line, running: what the player's feet do
  const run = async (from, to, ms) => {
    await E(([x, y, X, Y]) => { const P = __dg.P; Object.assign(P, { x, y, z: 0, vz: 0, push: null, leap: null, busy: 0 }); P.floor = __dg.WORLD.heightAt(x, y); P.up = P.floor; P.lag = 0; __dg.view3d.cam.yaw = Math.atan2(x - X, y - Y); window.trail = []; window.rec = setInterval(() => trail.push([P.x, P.y, P.floor + P.z]), 30); }, [...from, ...to]); await sleep(150);
    await p.keyboard.down('Shift'); await p.keyboard.down('w'); const t0 = Date.now(); let d = 0; while (Date.now() - t0 < ms) { await sleep(60); d = await E(([X, Y]) => Math.hypot(__dg.P.x - X, __dg.P.y - Y), to); if (d < 1) break; } await p.keyboard.up('w'); await p.keyboard.up('Shift'); return E((d) => { clearInterval(window.rec); const t = window.trail; let step = 0; for (let i = 1; i < t.length; i++) step = Math.max(step, Math.abs(t[i][2] - t[i - 1][2])); return { d, from: t[0][2], to: t[t.length - 1][2], step }; }, d);
  };
  // (the enemy's shields out of the way: static/draft-war.js)
  for (const q of [[0, 238.9], [1, 304.7], [2, 2.2]]) { await E(([i, a]) => { const P = __dg.P; Object.assign(P, { x: 28 + Math.cos(a * Math.PI / 180) * 19, y: -91 - Math.sin(a * Math.PI / 180) * 19 }); for (let k = 0; k < 17; k++) __dg.war.hit(i, 60, P.x, 1, P.y); }, q); await sleep(900); } await p.waitForFunction(() => __dg.war.info().w.st[1].every((v) => v === 0), { timeout: 9000 });
  const STAIRS = { blue: [243, 297, 186.5], dark: [238.9, 304.7, 2.2] };
  for (const [t, id] of [[0, 'blue'], [1, 'dark']]) for (const a of STAIRS[id]) {
    const q = await E(([t, a]) => { const B = __dg.view3d.floors().bases.all.find((b) => b.id === (t ? 'dark' : 'blue')), at = (r) => [B.x + B.way * Math.cos(a * Math.PI / 180) * r, B.y - B.way * Math.sin(a * Math.PI / 180) * r]; return [at(10.6), at(18.6)]; }, [t, a]);
    const down = await run(q[0], q[1], 9000), up = await run(q[1], q[0], 9000); say(down.d < 1 && down.to < 0.35 && up.d < 1 && Math.abs(up.to - 2.4) < 0.08, `${id} base, the stair at ${a}: down and up again`, `to ${down.to.toFixed(2)}, back to ${up.to.toFixed(2)}${down.d < 1 && up.d < 1 ? '' : `, short by ${down.d.toFixed(1)} / ${up.d.toFixed(1)}`}`);
  }
  // nobody comes in at the back
  for (const [t, id, a] of [[0, 'blue', 62], [1, 'dark', 117]]) { const q = await E(([t, a]) => { const B = __dg.view3d.floors().bases.all[t], at = (r) => [B.x + B.way * Math.cos(a * Math.PI / 180) * r, B.y - B.way * Math.sin(a * Math.PI / 180) * r]; return [at(19.5), at(9)]; }, [t, a]); const u = await run(q[0], q[1], 4000); say(u.d > 3.4, `${id} base, no way in at the back`, `stopped ${u.d.toFixed(1)} short`); }
  // the whole length of the field, from one floor to the other: is there a way (steps no taller than a person can climb or jump)?
  const way = await E(() => { const h = __dg.WORLD.heightAt, q = 2, W = __dg.WORLD, nx = (W.x1 - W.x0) * q, ny = (W.y1 - W.y0) * q, H = new Float32Array(nx * ny), seen = new Uint8Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) H[j * nx + i] = h(W.x0 + i / q, W.y0 + j / q); const [x, y] = __dg.view3d.spot(0, 0), [X, Y] = __dg.view3d.spot(1, 0), k = (x, y) => Math.round((y - W.y0) * q) * nx + Math.round((x - W.x0) * q), L = [k(x, y)]; seen[L[0]] = 1; for (let n = 0; n < L.length; n++) { const c = L[n], i = c % nx, j = (c - i) / nx; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= nx || J >= ny) continue; const d = J * nx + I; if (!seen[d] && Math.abs(H[d] - H[c]) < 0.5) { seen[d] = 1; L.push(d); } } } return [seen[k(X, Y)], (L.length / (nx * ny) * 100).toFixed(0)]; }); say(way[0] === 1, 'a way on foot from base to base', `${way[1]}% of the map within reach`);
  await E(() => { const s = __dg.view3d.spot(1, 0), P = __dg.P; Object.assign(P, { x: s[0], y: s[1], z: 0, vz: 0, face: s[2] }); P.floor = P.up = __dg.WORLD.heightAt(P.x, P.y); __dg.view3d.cam.yaw = -Math.PI / 2 - s[2]; }); await sleep(900); await shot('start_dark');
  // looks from here and there
  for (const [n, x, y, X, Y] of [['blue_back', 28, 140.5, 28, 150], ['dark_back', 28, -83, 28, -92], ['blue_field', 31, 112, 28, 147], ['dark_field', 25, -55, 28, -91], ['blue_stair', 38, 126, 32, 140], ['dark_stair', 18, -70, 25, -85], ['middle', 28.5, 33, 28.5, 20], ['rocks_end', 20, 100, 28, 130]]) { await E(([x, y, X, Y]) => { const P = __dg.P; Object.assign(P, { x, y, z: 0, vz: 0 }); P.floor = P.up = __dg.WORLD.heightAt(x, y); P.face = Math.atan2(Y - y, X - x); __dg.view3d.cam.yaw = Math.atan2(x - X, y - Y); }, [x, y, X, Y]); await sleep(900); await shot(n); }
  say(!errs.length, 'no errors on the page', [...new Set(errs)].join(' | '));
  // on a phone: how many pictures a second in each place, the processor slowed four times
  if (process.env.PHONE) {
    await p.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); await p.reload(); await p.waitForFunction(() => window.__dg && __dg.view3d && __dg.place === 'field' && __dg.view3d.floors() && __dg.view3d.floors().bases.on, { timeout: 120000 }); await sleep(6000); const c = await p.createCDPSession(); await c.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    for (const [n, x, y, X, Y] of [['in the blue base', 28, 138, 28, 150], ['out of it', 28, 137.6, 28, 100], ['in the dark base', 28, -82, 28, -92], ['middle', 28.5, 33, 28.5, 20], ['along the map', 28, 60, 28, 147]]) { await E(([x, y, X, Y]) => { const P = __dg.P; Object.assign(P, { x, y, z: 0, vz: 0, hp: 100 }); P.floor = P.up = __dg.WORLD.heightAt(x, y); __dg.view3d.cam.yaw = Math.atan2(x - X, y - Y); }, [x, y, X, Y]); await sleep(1200); const f = await E(() => new Promise((ok) => { let n = 0; const t0 = performance.now(), tick = () => { n++; if (performance.now() - t0 > 3000) ok(n / 3); else requestAnimationFrame(tick); }; requestAnimationFrame(tick); })); console.log(`     phone, ${n}: ${f.toFixed(0)} pictures a second`); await shot(`phone_${n.replace(/ /g, '_')}`); }
  }
} catch (e) { bad++; console.log('FAIL', e.message, [...new Set(errs)].join(' | ')); } finally { await b.close(); }
console.log(bad ? `${bad} FAILED` : 'ALL GOOD'); process.exit(bad ? 1 : 0);
