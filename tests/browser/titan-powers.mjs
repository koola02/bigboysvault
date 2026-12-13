// Every character's second attack and super does to a titan what it does to anybody (the owner, 13 Dec 2026: "All attacks are applicable to all titans"): Yuna's string pulls it, her angel slows it, Sora leaps
// on it and claws, her cat holds, drains and stuns it, Kairi's big balls stun it, the Reaper's crows slow it, the samurai's and Taurion's supers push it back; Kaede's burn, the Emissary's shadows strike.
//
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/titan-powers.mjs http://127.0.0.1:3000 [a folder for pictures]
//
// Needs what smoke.mjs needs. Ends with code 1 when any check fails.
import puppeteer from 'puppeteer-core';

const BASE = (process.argv[2] || 'http://localhost:3000').replace(/\/+$/, ''), host = new URL(BASE).hostname, OUT = process.argv[3];
if (!/^(localhost|127\.0\.0\.1)$/.test(host)) { console.error('Only for a local copy.'); process.exit(2); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), errs = []; let bad = 0;
const say = (ok, what, got = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${got}`); };
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--ignore-gpu-blocklist', '--enable-gpu', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
// who, which button, how far off, how long it is watched, and what it must do
const TRY = [
  ['yuna', 'dgSkill', 7, 3.2, 'her string pulls it to her', (r) => r.near < 4.2 && r.stun > 0.5], ['yuna', 'dgPower', 7, 4.5, 'her angel slows it by 80%', (r) => r.slow > 0 && r.to <= 0.21],
  ['felis', 'dgSkill', 5, 3, 'she leaps on it and claws', (r) => r.lost > 3], ['felis', 'dgPower', 6, 6.5, 'her cat holds, drains and stuns it', (r) => r.lost > 2 && r.slow > 0 && r.stun > 1],
  ['ray', 'dgSkill', 6, 6, 'his big balls stun it', (r) => r.lost > 2 && r.stun > 0.3], ['ray', 'dgPower', 6, 4, 'his super burns it', (r) => r.lost > 0.8],
  ['reaper', 'dgPower', 8, 4.5, 'her crows slow it', (r) => r.lost > 2 && r.slow > 0], ['reaper', 'dgSkill', 1.7, 3, 'her scythe cuts it', (r) => r.lost > 1],
  ['russguy', 'dgPower', 7, 5, 'his super pushes it back', (r) => r.lost > 2 && r.far > 0.6], ['russguy', 'dgSkill', 3, 3.5, 'his six slashes cut it', (r) => r.lost > 2],
  ['taurion', 'dgPower', 7, 6, 'his sun pushes it back', (r) => r.lost > 2 && r.far > 0.6], ['kaede', 'dgPower', 7, 5, 'her blossom bursts on it', (r) => r.lost > 2], ['kaede', 'dgSkill', 7, 5, 'her laser burns it, once at a time', (r) => r.lost > 2 && r.lost < 14], ['emissary', 'dgSkill', 6, 5, 'her shadow strikes it', (r) => r.lost > 0.5],
];
try {
  const p = await b.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.setCookie({ name: 'marcuru_admin', value: process.env.DRAFT_ADMIN || '', domain: host, path: '/' }); await p.setViewport({ width: 1280, height: 720 }); const E = (f, x) => p.evaluate(f, x);
  await p.goto(`${BASE}/arcade/draft-game?field&npc`); await p.waitForFunction(() => window.__dg && __dg.view3d && __dg.view3d.titanList().length >= 3 && document.getElementById('dg3d').style.visibility !== 'hidden', { timeout: 120000 }); await E(() => { if (__dg.enemy) __dg.enemy.step = () => null; __dg.view3d.titans().alone(); setInterval(() => { const P = __dg.P; if (P.hp > 0 && P.hp < 100) P.hp = 100; }, 15); });      // (this game's own titans, filled up for every power; the same for everybody: titans2.mjs)
  const count = await E(() => __dg.view3d.titans().all().length); let n = 0, was = '', shot = 0;
  for (const [id, btn, d, secs, what, good] of TRY) {
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(id)) continue; if (was !== id) { await E((id) => __dg.pickChar(__dg.CHARS.find((c) => c.id === id)), id); await p.waitForFunction((id) => { const q = __dg.view3d.person(); return q && q.c.id === id && q.done; }, { timeout: 60000 }, id); await sleep(1200); was = id; }
    const i = process.env.ON ? +process.env.ON : n++ % count; let r = null, top = null;
    for (let again = 0; again < 14; again++) {      // (a button may still be recharging: until it goes)
      const x0 = await E(([i, d]) => { const T = __dg.view3d.titans().all(), q = T[i], P = __dg.P; for (const o of T) { o.mode = 'hold'; o.u.hp = 100; o.slow = o.stun = 0; } const B = q.B || 1; if (!q.kept) q.kept = [...q.home]; q.e.x = q.kept[0]; q.e.y = q.kept[1]; q.push = null; q.e.face = 0; P.hp = 100; P.down = false; P.x = q.e.x + d * (B > 1 ? 1.6 : 1); P.y = q.e.y; P.face = Math.PI; __dg.view3d.cam.yaw = Math.atan2(P.x - q.e.x, P.y - q.e.y); __dg.view3d.cam.pitch = 0.16; window.__r = { lost: 0, near: 99, far: 0, slow: 0, to: 1, stun: 0 }; const x0 = q.e.x, y0 = q.e.y; clearInterval(window.__t); window.__t = setInterval(() => { const r = window.__r; r.lost = Math.max(r.lost, 100 - q.u.hp); r.near = Math.min(r.near, Math.hypot(q.e.x - P.x, q.e.y - P.y)); r.far = Math.max(r.far, Math.hypot(q.e.x - x0, q.e.y - y0)); if (q.slow > 0) r.to = Math.min(r.to, q.slowTo || 1); r.slow = Math.max(r.slow, q.slow); r.stun = Math.max(r.stun, q.stun); }, 30); return x0; }, [i, d]); await sleep(600);
      await E((btn) => { const e = document.getElementById(btn), q = e.getBoundingClientRect(), o = { bubbles: true, cancelable: true, pointerId: 7, clientX: q.left + q.width / 2, clientY: q.top + q.height / 2 }; e.dispatchEvent(new PointerEvent('pointerdown', o)); setTimeout(() => e.dispatchEvent(new PointerEvent('pointerup', o)), 120); }, btn);
      if (id === 'reaper' && btn === 'dgSkill') { await sleep(900); await E(() => { const e = document.getElementById('dgAttack'), q = e.getBoundingClientRect(), o = { bubbles: true, cancelable: true, pointerId: 7, clientX: q.left + q.width / 2, clientY: q.top + q.height / 2 }; e.dispatchEvent(new PointerEvent('pointerdown', o)); setTimeout(() => e.dispatchEvent(new PointerEvent('pointerup', o)), 120); }); }
      if (id === 'ray' && btn === 'dgSkill') for (let k = 0; k < 5; k++) { await sleep(800); await E(() => { const e = document.getElementById('dgAttack'), q = e.getBoundingClientRect(), o = { bubbles: true, cancelable: true, pointerId: 7, clientX: q.left + q.width / 2, clientY: q.top + q.height / 2 }; e.dispatchEvent(new PointerEvent('pointerdown', o)); setTimeout(() => e.dispatchEvent(new PointerEvent('pointerup', o)), 120); }); }
      if (id === 'ray' && btn === 'dgPower') { await sleep(1200); for (let k = 0; k < 4; k++) { await E(() => { const e = document.getElementById('dgAttack'), q = e.getBoundingClientRect(), o = { bubbles: true, cancelable: true, pointerId: 7, clientX: q.left + q.width / 2, clientY: q.top + q.height / 2 }; e.dispatchEvent(new PointerEvent('pointerdown', o)); setTimeout(() => e.dispatchEvent(new PointerEvent('pointerup', o)), 120); }); await sleep(450); } }
      const t = Date.now(); while (Date.now() - t < secs * 1000) { await sleep(250); if (OUT) await p.screenshot({ path: `${OUT}/${id}_${btn}_${String(shot++).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 70 }); r = await E((i) => ({ ...window.__r, lost: window.__r.lost / (__dg.view3d.titans().all()[i].K.tough || 1) }), i); if (process.env.TALK) top = { ...(top || {}), [again]: +r.lost.toFixed(1) }; if (process.env.TALK && r.lost === 0 && Date.now() - t > secs * 1000 - 300) console.log('   ', JSON.stringify(await E(([i, btn]) => { const T = __dg.view3d.titans(), q = T.all()[i], me = __dg.view3d.person(); return { clock: Math.round(T.clock()), level: T.level(), mode: q.mode, up: T.list().length, parts: T.parts().length, seen: q.root.visible, id: me.c.id, mv: me.hit && me.hit.mv, btn: document.getElementById(btn).className, P: [__dg.P.x - q.e.x, __dg.P.y - q.e.y, __dg.P.hp, !!__dg.P.down], place: __dg.place }; }, [i, btn]))); if (good(r) && Date.now() - t > 1500) break; } if (good(r)) break; await sleep(1500);
    }
    const who = await E((i) => __dg.view3d.titans().all()[i].K.name, i); say(good(r), `${id} on ${who}: ${what}`, `took ${r.lost.toFixed(1)}, came to ${r.near.toFixed(1)}, moved ${r.far.toFixed(1)}, slowed ${r.slow.toFixed(1)} s to ${r.to.toFixed(2)}, stunned ${r.stun.toFixed(1)} s${top ? ' ' + JSON.stringify(top) : ''}`);
  }
  say(!errs.length, 'no script broke', [...new Set(errs)].slice(0, 3).join(' | ') || 'none');
} catch (e) { bad++; console.log('STOPPED', e.message, errs.slice(0, 4)); } finally { await b.close(); }
process.exit(bad ? 1 : 0);
