// Every character's powers on the titans INSIDE a Custom match, one against one (the owner, 13 Dec 2026: "All attacks are applicable to all titans"; "include them in the custom match"): what one player does to a
// titan there is so in the other player's game too. titan-powers.mjs does the same outside a match, with one player.
//
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/titan-match.mjs http://127.0.0.1:3000 [a folder for pictures]
//
// Needs what smoke.mjs needs; about fifteen minutes: a match lets nobody change character, so there are four, with two characters each, who try their powers in turn. ONLY=0,2 plays those matches alone. Ends with code 1 when any check fails.
import puppeteer from 'puppeteer-core';

const BASE = (process.argv[2] || 'http://localhost:3000').replace(/\/+$/, ''), host = new URL(BASE).hostname, OUT = process.argv[3];
if (!/^(localhost|127\.0\.0\.1)$/.test(host)) { console.error('Only for a local copy.'); process.exit(2); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), errs = []; let bad = 0;
const say = (ok, what, got = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${got}`); };
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
// (they stand where the ground between them is the most even: the titans live among the rocks, and behind one nothing reaches them)
// who, which button, how far off, how long it is watched, what it must do (lost: health in both games; the rest as titan-powers.mjs)
const PAIRS = [['yuna', 'felis'], ['ray', 'reaper'], ['russguy', 'taurion'], ['kaede', 'emissary']], TRY = [
  ['yuna', 'dgSkill', 7, 3.2, 'her string pulls it to her, in both games', (r) => r.near < 4.5 && r.stun > 0.5 && r.away > 1.5], ['yuna', 'dgPower', 7, 4.5, 'her angel slows it by 80%', (r) => r.slow > 0 && r.to <= 0.21],
  ['felis', 'dgSkill', 5, 3, 'she leaps on it and claws', (r) => r.lost > 2.5], ['felis', 'dgPower', 6, 6.5, 'her cat holds, drains and stuns it', (r) => r.lost > 2 && r.slow > 0 && r.stun > 1],
  ['ray', 'dgSkill', 6, 6, 'his big balls stun it', (r) => r.lost > 2 && r.stun > 0.3], ['ray', 'dgPower', 6, 4, 'his super burns it', (r) => r.lost > 0.8],
  ['reaper', 'dgPower', 8, 4.5, 'her crows slow it', (r) => r.lost > 2 && r.slow > 0], ['reaper', 'dgSkill', 1.4, 3, 'her scythe cuts it', (r) => r.lost > 0.8],
  ['russguy', 'dgPower', 7, 5, 'his super pushes it back', (r) => r.lost > 2 && r.far > 0.6], ['russguy', 'dgSkill', 3, 3.5, 'his six slashes cut it', (r) => r.lost > 2],
  ['taurion', 'dgPower', 7, 6, 'his sun pushes it back', (r) => r.lost > 2 && r.far > 0.6], ['kaede', 'dgPower', 7, 5, 'her blossom bursts on it', (r) => r.lost > 2], ['kaede', 'dgSkill', 7, 5, 'her laser burns it', (r) => r.lost > 2], ['emissary', 'dgSkill', 6, 5, 'her shadow strikes it', (r) => r.lost > 0.4],
];
try {
  const open = async () => {
    const p = await (await b.createBrowserContext()).newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.setCookie({ name: 'marcuru_admin', value: process.env.DRAFT_ADMIN || '', domain: host, path: '/' });
    await p.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }); await p.goto(`${BASE}/arcade/draft-game`);
    await p.waitForFunction(() => window.__dg && window.__dg.ui && window.__dg.net && window.__dg.view3d && document.getElementById('dg3d').style.visibility !== 'hidden', { timeout: 120000 }); await sleep(2500); return p;
  };
  const tap = (p, s, i = 0) => p.evaluate((s, i) => { const e = document.querySelectorAll(s)[i]; if (e) e.click(); return !!e; }, s, i), till = async (p, f, ms = 15000) => p.waitForFunction(f, { timeout: ms, polling: 100 }).then(() => true, () => false);
  const pick = async (p, id) => { await till(p, () => /YOUR TURN/.test((document.querySelector('.dl-mid h2') || {}).textContent), 20000); await tap(p, `[data-look="${id}"]`); await sleep(200); await tap(p, '[data-take]'); await sleep(600); };
  for (const [m, pair] of PAIRS.entries()) { if (process.env.ONLY && !process.env.ONLY.split(',').includes(String(m))) continue;
  const A = await open(), B = await open(); await A.evaluate(() => window.__dg.ui.open('games')); await sleep(400); await tap(A, '[data-make="custom"]'); await till(A, () => document.querySelector('[data-invite]'), 20000); for (let i = 0; i < 3; i++) { await tap(A, '[data-invite]'); await sleep(900); }
  await till(B, () => !document.querySelector('.dl-ask').hidden); await tap(B, '.dl-ask [data-yes]'); await till(A, () => document.querySelectorAll('.dl-sq.on').length === 2); await sleep(800); await tap(A, '[data-start]'); await till(A, () => document.querySelector('.dl-draft')); await pick(A, pair[0]); await pick(B, pair[1]);
  await till(A, () => document.querySelector('.dl-versus'), 75000); for (const p of [A, B]) say(await till(p, () => /^m/.test(window.__dg.place) && !document.querySelector('.dl-versus'), 60000), 'in the match', await p.evaluate(() => window.__dg.place)); await sleep(4000);
  for (const p of [A, B]) say(await till(p, () => { const T = window.__dg.view3d.titans(); return T.together.on && T.all().length >= 3; }, 60000), 'the titans are there, the same for both', await p.evaluate(() => window.__dg.view3d.titanList().map((q) => q.name).join(', ')));
  for (const p of [A, B]) await p.evaluate(() => { setInterval(() => { if (window.__dg.P.hp > 0) window.__dg.P.hp = 100; }, 15); }); let n = 0, shot = 0; const home = await Promise.all([A, B].map((p) => p.evaluate(() => [window.__dg.P.x, window.__dg.P.y])));
  for (const [w, id0] of pair.entries()) { const me = [A, B][w], you = [A, B][1 - w]; await you.evaluate(([x, y]) => { window.__dg.P.x = x; window.__dg.P.y = y; }, home[1 - w]);
  const press = (btn) => me.evaluate((btn) => { const e = document.getElementById(btn), q = e.getBoundingClientRect(), o = { bubbles: true, cancelable: true, pointerId: 7, clientX: q.left + q.width / 2, clientY: q.top + q.height / 2 }; e.dispatchEvent(new PointerEvent('pointerdown', o)); setTimeout(() => e.dispatchEvent(new PointerEvent('pointerup', o)), 120); }, btn);
  for (const [id, btn, d, secs, what, good] of TRY) {
    if (id !== id0) continue;
    const live = await me.evaluate(() => __dg.view3d.titanList().filter((q) => q.mode !== 'dead' && q.mode !== 'die').map((q) => +q.k.slice(1))), i = live[n++ % live.length]; let r = null;
    for (let again = 0; again < 14; again++) { await me.waitForFunction(() => { const P = window.__dg.P; return P.hp > 0 && !P.down && !P.dead && !P.seized; }, { timeout: 30000, polling: 100 });      // (a titan let go of after the last one may have beaten them: they lie there until they are back)
      const at = (p) => p.evaluate((i) => { const q = __dg.view3d.titans().all()[i]; return { x: q.e.x, y: q.e.y, hp: q.u.hp }; }, i); await me.evaluate((i) => { const T = __dg.view3d.titans(), q = T.all()[i]; T.stun(q.k, 0.05); q.mode = 'hold'; }, i); await sleep(700); const b0 = await at(you), tough = await me.evaluate((i) => __dg.view3d.titans().all()[i].K.tough || 1, i);
      await me.evaluate(([i, d]) => { const T = __dg.view3d.titans().all(), q = T[i], P = __dg.P; q.mode = 'hold'; q.push = null; q.slow = q.stun = 0; const B = q.B || 1; P.hp = 100; const W = __dg.WORLD, far = d * (B > 1 ? 1.6 : 1), rough = (a) => { let s = 0; for (let k = 0.5; k <= far + 5; k += 0.5) { const x = q.e.x + Math.cos(a) * k, y = q.e.y + Math.sin(a) * k; s = Math.max(s, W.out(x, y, 1) ? 99 : Math.abs(W.heightAt(x, y) - W.heightAt(q.e.x, q.e.y))); } return s; }; let at = 0; if (!window.__east) for (let a = 0; a < 6.28; a += 0.2) if (rough(a) < rough(at)) at = a; window.__rough = [rough(0), rough(at)].map((v) => +v.toFixed(2)); P.x = q.e.x + Math.cos(at) * far; P.y = q.e.y + Math.sin(at) * far; P.face = at + Math.PI; q.e.face = at; __dg.view3d.cam.yaw = Math.atan2(P.x - q.e.x, P.y - q.e.y); __dg.view3d.cam.pitch = 0.16; window.__r = { near: 99, far: 0, slow: 0, to: 1, stun: 0 }; const x0 = q.e.x, y0 = q.e.y; clearInterval(window.__t); window.__t = setInterval(() => { const r = window.__r; P.hp = Math.max(P.hp, 60); r.near = Math.min(r.near, Math.hypot(q.e.x - P.x, q.e.y - P.y)); r.far = Math.max(r.far, Math.hypot(q.e.x - x0, q.e.y - y0)); if (q.slow > 0) r.to = Math.min(r.to, q.slowTo || 1); r.slow = Math.max(r.slow, q.slow); r.stun = Math.max(r.stun, q.stun); }, 30); }, [i, d]); await sleep(600);
      await press(btn); if (id === 'reaper' && btn === 'dgSkill') { await sleep(900); await press('dgAttack'); } if (id === 'ray' && btn === 'dgSkill') for (let k = 0; k < 5; k++) { await sleep(800); await press('dgAttack'); } if (id === 'ray' && btn === 'dgPower') { await sleep(1200); for (let k = 0; k < 4; k++) { await press('dgAttack'); await sleep(500); } }
      const t = Date.now(); let away = 0; while (Date.now() - t < secs * 1000) { await sleep(250); if (OUT) await me.screenshot({ path: `${OUT}/m_${id}_${btn}_${String(shot++).padStart(3, '0')}.jpg`, type: 'jpeg', quality: 70 }); const c = await at(you); away = Math.max(away, Math.hypot(c.x - b0.x, c.y - b0.y)); r = { ...(await me.evaluate(() => window.__r)), lost: (b0.hp - c.hp) / tough, away }; if (good(r) && Date.now() - t > 1500) break; }
      if (good(r)) break; await sleep(1500);
    }
    await sleep(1200); const [pa, pb] = await Promise.all([A, B].map((p) => p.evaluate((i) => { const q = __dg.view3d.titans().all()[i]; return [q.e.x, q.e.y]; }, i))), gap = Math.hypot(pa[0] - pb[0], pa[1] - pb[1]); let hp; for (let k = 0; k < 20; k++) { hp = await Promise.all([A, B].map((p) => p.evaluate((i) => __dg.view3d.titans().all()[i].u.hp, i))); if (Math.abs(hp[0] - hp[1]) < 1.5) break; await sleep(200); }      /* (a burn still at work is told to the other game a moment later) */ const who = await me.evaluate((i) => { const q = __dg.view3d.titans().all()[i]; if (q.mode === 'hold') q.mode = 'watch'; return q.K.name; }, i);
    say(good(r) && Math.abs(hp[0] - hp[1]) < 1.5 && gap < 1.5, `${id} on ${who}: ${what}`, `the other player saw it lose ${r.lost.toFixed(1)} and move ${r.away.toFixed(1)}; came to ${r.near.toFixed(1)}, moved ${r.far.toFixed(1)}, slowed ${r.slow.toFixed(1)} s to ${r.to.toFixed(2)}, stunned ${r.stun.toFixed(1)} s; ${gap.toFixed(1)} squares between the two games; health ${hp.map((h) => h.toFixed(1)).join(' / ')}; the ground between them ${(await me.evaluate(() => window.__rough)).join(' to the east, where they stood ')}`);
  }
  }
  for (const p of [A, B]) await p.browserContext().close(); }
  say(!errs.length, 'no script broke', [...new Set(errs)].slice(0, 3).join(' | ') || 'none');
} catch (e) { bad++; console.log('STOPPED', e.message, errs.slice(0, 4)); } finally { await b.close(); }
process.exit(bad ? 1 : 0);
