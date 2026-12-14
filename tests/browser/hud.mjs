// What a battle's screen says (the owner, 14 Dec 2026): health on top (green), mana under it (blue) and XP under that (crimson), the same style, width and length, together as high as the score they stand left of, each with its number; health goes
// from its right end, XP fills from the left; nothing up there lies over anything else on any screen; the aim is white, and green on somebody the attack in hand can hit from here.
//
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/hud.mjs http://127.0.0.1:3000 [a folder for pictures]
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
  const open = async (up) => {
    const p = await (await b.createBrowserContext()).newPage(); p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 300))); await p.setCookie({ name: 'marcuru_admin', value: process.env.DRAFT_ADMIN || '', domain: host, path: '/' });
    if (up) await p.evaluateOnNewDocument(() => { try { localStorage.setItem('draftGame', JSON.stringify({ screen: 'portrait' })); } catch (_) { /* none */ } });
    await p.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); await p.goto(`${BASE}/arcade/draft-game?field&npc`);
    await p.waitForFunction(() => window.__dg && __dg.view3d && __dg.place === 'field' && __dg.levels && __dg.enemy && document.getElementById('dg3d').style.visibility !== 'hidden' && !document.querySelector('.lv-xp').hidden && __dg.view3d.person() && __dg.view3d.person().acts && ((e) => !e || e.hidden || getComputedStyle(e).display === 'none' || getComputedStyle(e).visibility === 'hidden' || +getComputedStyle(e).opacity < 0.1)(document.getElementById('dgBoot')), { timeout: 120000 }); await sleep(2500);
    await p.evaluate(() => { window.hp = 100; setInterval(() => { __dg.P.hp = window.hp; __dg.enemy.st.hp = 100; __dg.enemy.step = () => ''; }, 20); }); return p;
  };
  const A = await open(false); await A.bringToFront(); const U = await open(true);
  // ---------------------------------------------------------------- where everything is
  const look = (p) => p.evaluate(() => { const box = (s) => { const e = document.querySelector(s); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return r.width > 1 && getComputedStyle(e).display !== 'none' ? [r.left, r.top, r.right, r.bottom] : null; }; return { turned: __dg.turn, hp: box('#dgHealth'), xp: box('.lv-xp'), mp: box('#dgMana'), score: box('.vw-score'), badge: box('.lv-me b'), rest: ['#dgMode', '#dgSelect', '#dgWho', '.vw-list', '.dg-pill'].map((s) => [s, box(s)]).filter((x) => x[1]) }; });
  // (a turned game: its left is the screen's top)
  const own = (q, r) => (!r ? null : q.turned > 0 ? [r[1], -r[2], r[3], -r[0]] : q.turned < 0 ? [-r[3], r[0], -r[1], r[2]] : r), over = (a, c) => a && c && Math.min(a[2], c[2]) - Math.max(a[0], c[0]) > 0.5 && Math.min(a[3], c[3]) - Math.max(a[1], c[1]) > 0.5;
  for (const [pg, how] of [[A, 'sideways'], [U, 'upright']]) { await pg.bringToFront(); await sleep(1500); for (const [w, h] of [[1400, 760], [932, 430], [844, 390], [667, 375], [568, 320], [1180, 820], [430, 932], [393, 852], [320, 568], [820, 1180]]) {
    if (how === 'upright' && w > h) continue; await pg.setViewport({ width: w, height: h, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });      /* (a change of kind loads the page again) */ await sleep(500); const q = await look(pg), [H, X, S, B, M] = [q.hp, q.xp, q.score, q.badge, q.mp].map((r) => own(q, r)), near = (x, y) => Math.abs(x - y) < 1;
    const fits = H && X && S && near(H[0], X[0]) && near(H[2], X[2]) && near(H[3] - H[1], X[3] - X[1]) && near(H[1], S[1]) && near(X[3], S[3]) && M && near(M[0], H[0]) && near(M[2], H[2]) && near(M[3] - M[1], H[3] - H[1]) && M[1] >= H[3] - 0.5 && M[1] - H[3] < 4 && X[1] >= M[3] - 0.5 && X[1] - M[3] < 4 && H[2] > S[0] - 4 && H[2] < S[0] + 10 && H[2] - H[0] >= 56;
    const lie = q.rest.filter(([, r]) => { const z = own(q, r); return over(H, z) || over(X, z) || over(M, z) || over(S, z) || over(B, z); }).map((x) => x[0]); say(fits && !lie.length, `${w} x ${h} ${how}: the three bars left of the score, as high together as it is, over nothing`, `${H && (H[2] - H[0]).toFixed(0)} long, ${H && (H[3] - H[1]).toFixed(0)} and ${X && (X[3] - X[1]).toFixed(0)} high, the score ${S && (S[3] - S[1]).toFixed(0)}${lie.length ? `, over ${lie}` : ''}`);
    if (OUT) await pg.screenshot({ path: `${OUT}/hud_${how}_${w}.png` });
  } }
  await A.bringToFront(); await A.setViewport({ width: 1400, height: 760, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }); await sleep(600);
  // ---------------------------------------------------------------- beside the fight one's own row only; everybody behind the score
  { const r = await A.evaluate(() => { const l = [...document.querySelectorAll('.vw-list > span:not(.h)')]; document.querySelector('.vw-score').click(); const b = document.querySelector('.vw-board'), o = { own: l.length, me: l.every((e) => e.classList.contains('me')), all: __dg.war.info().w.kd.length, shown: b.hidden ? 0 : b.querySelectorAll('tbody tr').length }; b.querySelector('[data-shut]').click(); o.shut = b.hidden; return o; });
    say(r.own === 1 && r.me && r.all >= 2 && r.shown === r.all && r.shut, 'only your own score beside the fight; everybody in the window behind the score', JSON.stringify(r)); if (OUT) await A.screenshot({ path: `${OUT}/hud_own.png` }); }
  // ---------------------------------------------------------------- their colours, and which end they go from: the picture itself is looked at
  const line = async (sel) => { const r = await A.evaluate((s) => { const q = document.querySelector(s).getBoundingClientRect(); return [q.left, q.top, q.width, q.height]; }, sel), png = await A.screenshot({ encoding: 'base64', clip: { x: r[0], y: r[1] + r[3] * 0.62, width: r[2], height: 2 } });
    return A.evaluate(async (d) => { const i = new Image(); i.src = `data:image/png;base64,${d}`; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = 1; const x = c.getContext('2d'); x.drawImage(i, 0, 0); const q = x.getImageData(0, 0, i.width, 1).data; return [0.15, 0.2, 0.3, 0.35, 0.65, 0.7, 0.8, 0.85].map((k) => { const o = Math.round(k * (i.width - 1)) * 4; return [q[o], q[o + 1], q[o + 2]]; }); }, png); };
  const green = (c) => c[1] > 90 && c[1] > c[0] * 1.5 && c[1] > c[2] * 1.2, red = (c) => c[0] > 90 && c[0] > c[1] * 2 && c[0] > c[2] * 1.5, count = (l, f) => l.map((c) => (f(c) ? '#' : '.')).join('');
  await A.addStyleTag({ content: '.dg-mine i::after { display: none; } .dg-mine { animation: none !important; } .dg-mine::after, .lv-xp::after { color: transparent !important; text-shadow: none !important; }' });
  for (const [hp, want] of [[100, '########'], [60, '####....'], [25, '##......']]) { await A.evaluate((v) => { window.hp = v; }, hp); await sleep(500); const l = count(await line('#dgHealth'), green), n = await A.evaluate(() => document.querySelector('#dgHealth').getAttribute('aria-valuenow')); say(l === want && Math.abs(n - hp) <= 1, `${hp} health: green, gone from the right end, with its number`, `${l} ${n}`); }
  await A.evaluate(() => { window.hp = 100; });
  const xp = await A.evaluate(() => { const l = __dg.levels.info(), m = l.all.find((x) => x[0] === l.me); window.keep = m; return [m[2], m[3], document.querySelector('.lv-xp').dataset.n]; }); say(xp[2] === `${Math.floor(xp[0])}/${xp[1]}`, 'the XP is said in numbers', xp[2]);
  for (const [k, want] of [[0.25, '##......'], [0.6, '####....']]) { const l = await A.evaluate((k) => { const L = __dg.levels, i = L.info(), all = i.all.map((x) => (x[0] === i.me ? [x[0], x[1], k * x[3], x[3]] : x)); clearInterval(window.xk); window.xk = setInterval(() => L.take({ all, gains: [] }, i.me), 10); }, k).then(() => sleep(550)).then(() => line('.lv-xp')); say(count(l, red) === want, `XP ${k * 100}% of the way: crimson, from the left`, count(l, red)); }
  // ---------------------------------------------------------------- the aim: on Emisari, standing so far off
  const at = (far, id, part) => A.evaluate(async (far, id, part) => {
    const g = __dg, E = g.enemy.e, wait = (ms) => new Promise((r) => setTimeout(r, ms)); if (id && (g.view3d.person().c.id !== id)) { g.pickChar(g.CHARS.find((c) => c.id === id)); for (let i = 0; i < 200 && !(g.view3d.person() && g.view3d.person().c.id === id && g.view3d.person().acts); i++) await wait(100); await wait(1200); }
    Object.assign(E, { x: 28, y: 40, dead: false }); Object.assign(g.P, { x: 28, y: 40 + far, z: 0, vz: 0 }); g.P.floor = g.WORLD.heightAt(g.P.x, g.P.y); E.z = g.WORLD.heightAt(E.x, E.y); Object.defineProperty(g.opt, 'part', { get: () => part, set: () => {}, configurable: true }); const el = document.getElementById('dgAim'); let on = 0, best = null, out = '';
    for (let p = -0.35; p < 0.6; p += 0.02) { g.view3d.cam.yaw = 0; g.view3d.cam.pitch = p; await wait(45); if (el.classList.contains('on')) { on++; best = p; out = getComputedStyle(el).getPropertyValue('--c').trim(); } } const white = (() => { el.classList.remove('on', 'pal'); return getComputedStyle(el).getPropertyValue('--c').trim(); })();
    if (best != null) { g.view3d.cam.pitch = best; await wait(120); } return { on, out, white, seen: !el.hidden, far: Math.hypot(E.x - g.P.x, E.y - g.P.y) }; }, far, id, part);
  for (const [id, part, near, off] of [['kaede', 'basic', 18, 25], ['felis', 'basic', 18, 25], ['yuna', 'second', 12, 15.5], ['ray', 'basic', 18, 25], ['felis', 'power', 12, 15.5]]) {
    const q = await at(near, id, part); if (OUT && q.on) await A.screenshot({ path: `${OUT}/aim_${id}_${part}.png` }); say(q.seen && q.on > 0 && q.out === '#1eff5e' && q.white === '#fff', `${id}, ${part}: ${near} squares off, the aim on them is green, else white`, `${q.on} of 48 looks, ${q.out} ${q.white}`);
    const r = await at(off, id, part); say(r.seen && r.on === 0, `${id}, ${part}: ${off} squares off, too far: it stays white`, `${r.on} looks`);
  }
  say(!errs.length, 'no script broke', errs.join(' | ') || 'none');
} catch (e) { bad++; console.log('FAIL', e.message); } finally { await b.close(); }
console.log(bad ? `${bad} FAILED` : 'ALL GOOD'); process.exit(bad ? 1 : 0);
