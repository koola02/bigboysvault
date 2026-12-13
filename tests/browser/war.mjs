// The war for the bases (static/draft-war.js, src/draft_war.rs): the enemy's shields stand and stop whoever runs at them, take what they are struck with and never heal, break and let
// people in; the fountain can't be struck from outside; the base's power strikes whoever is in it; Retreat takes five seconds and a blow stops it; the score; and the end of it.
//
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/war.mjs http://127.0.0.1:3000 [a folder for pictures]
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
  const p = await b.newPage(); p.on('pageerror', (e) => { errs.push(e.message); console.log('     ERROR', (e.stack || e.message).slice(0, 700)); }); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 400)); });
  await p.setCookie({ name: 'marcuru_admin', value: process.env.DRAFT_ADMIN || '', domain: host, path: '/' }); await p.setViewport({ width: 1280, height: 720 });
  const E = (f, x) => p.evaluate(f, x), shot = async (n) => { if (OUT) await p.screenshot({ path: `${OUT}/${n}.png` }); };
  await p.goto(`${BASE}/arcade/draft-game?field&npc`); await p.waitForFunction(() => window.__dg && __dg.view3d && __dg.war && document.getElementById('dg3d').style.visibility !== 'hidden' && __dg.war.info().w && __dg.war.info().guard, { timeout: 60000 }); await sleep(2500);
  await E(() => { setInterval(() => { const t = __dg.view3d.titans(); if (t) for (const q of t.all()) q.mode = 'hold'; if (window.safe) __dg.P.hp = 100; }, 60); if (__dg.enemy) __dg.enemy.step = () => ''; window.safe = true;
    // to a place by the dark base: how far from its middle, at which angle, looking at (or away from) the middle
    window.to = (r, a, look = 0) => { const P = __dg.P, B = { x: 28, y: -91 }, k = a * Math.PI / 180; Object.assign(P, { x: B.x + Math.cos(k) * r, y: B.y - Math.sin(k) * r, z: 0, vz: 0, push: null, leap: null, busy: 0, free: 1 }); P.floor = P.up = __dg.WORLD.heightAt(P.x, P.y); P.lag = 0; const t = look ? [look * Math.cos(k) * 40 + B.x, B.y - look * Math.sin(k) * 40] : [B.x, B.y]; __dg.view3d.cam.yaw = Math.atan2(P.x - t[0], P.y - t[1]); };
    window.from = () => Math.hypot(__dg.P.x - 28, __dg.P.y + 91); });
  const I = () => E(() => { const i = __dg.war.info(); return { st: i.w.st, f: i.w.f, score: i.w.score, kd: i.w.kd, won: i.w.won, line: i.line, going: i.going, guard: i.guard, hp: __dg.P.hp, r: from(), up: __dg.P.up }; });
  const run = async (ms) => { await p.keyboard.down('Shift'); await p.keyboard.down('w'); await sleep(ms); await p.keyboard.up('w'); await p.keyboard.up('Shift'); };
  let i = await I(); say(JSON.stringify(i.st) === '[[1000,1000,1000],[1000,1000,1000]]' && i.f.join() === '2000,2000', 'three shields of 1,000 and a fountain of 2,000 on each side', JSON.stringify([i.st, i.f]));
  // the shields: there to be seen, on the enemy's base only, and nobody gets through
  await E(() => to(24, 239)); await sleep(1500); i = await I(); say(i.guard.shells[1].every((s) => s[0] && s[1] > 0.9) && i.guard.shells[0].every((s) => !s[0]), 'the enemy sees the shields, their own side does not', JSON.stringify(i.guard.shells)); await shot('war_shields');
  for (const a of [239, 304.7, 2]) { await E((a) => to(20, a), a); await run(2200); i = await I(); say(i.r > 17 && i.r < 18.4, `the shield at ${a} stops whoever runs at it`, i.r.toFixed(2)); }
  for (const a of [270, 117, 205]) { await E((a) => to(15.2, a), a); await p.keyboard.down('Space'); await run(1800); await p.keyboard.up('Space'); i = await I(); say(i.r > 12.6, `no way in but by the stairs (${a})`, i.r.toFixed(2)); }
  // blows on a shield; none on the fountain from outside
  await E(() => to(18.1, 304.7)); await sleep(500); await E(() => { for (let k = 0; k < 4; k++) __dg.war.hit(1, 25, __dg.P.x, 1, __dg.P.y); __dg.war.hit(3, 25, 28, 3, -91); }); await sleep(700); i = await I(); say(i.st[1][1] === 900 && i.f[1] === 2000, 'the shield takes the blows, the fountain none from outside', `${i.st[1]} / ${i.f[1]}`);
  // every character can hurt a shield with what they have
  const who = await E(() => __dg.CHARS.filter((c) => c.model && /draft-people/.test(c.model)).map((c) => c.id));
  await E(() => { const now = Date.now.bind(Date); window.later = 0; Date.now = () => now() + window.later; });
  for (const c of who) {
    await E(() => { window.later += 90000; });
    await E((c) => { const q = __dg.CHARS.find((x) => x.id === c); __dg.pickChar(q); }, c); await p.waitForFunction((c) => { const q = __dg.view3d.person(); return q && q.c.id === c && q.done && !document.getElementById('dgAttack').hidden; }, { timeout: 60000 }, c).catch(() => {}); await sleep(900);
    const at = who.indexOf(c) < 4 ? 304.7 : 2, part = at === 2 ? 2 : 1; const did = {}; for (const [n, btn, wait] of [['basic', 'dgAttack', 2600], ['second', 'dgSkill', 4200], ['super', 'dgPower', 5200]]) {
      await E((a) => { to(18.4, a); }, at); await sleep(250); const x0 = (await I()).st[1][part]; const box = await E((b) => { const e = document.getElementById(b), r = e.getBoundingClientRect(); return e.hidden || !r.width ? null : [r.x + r.width / 2, r.y + r.height / 2]; }, btn); if (!box) { did[n] = '-'; continue; }
      for (let k = 0; k < (n === 'basic' ? 3 : 1); k++) { await p.mouse.move(...box); await p.mouse.down(); await sleep(260); await p.mouse.up(); await sleep(n === 'basic' ? 500 : 0); } if (c === 'ray' && n !== 'basic') { const q = await E(() => { const r = document.getElementById('dgAttack').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); await sleep(900); for (let k = 0; k < 2; k++) { await p.mouse.move(...q); await p.mouse.down(); await sleep(n === 'super' ? 1500 : 200); await p.mouse.up(); await sleep(700); } }      // (his are charged, then let go with Attack)
      await sleep(wait); did[n] = +(x0 - (await I()).st[1][part]).toFixed(1);
    }
    say(did.basic > 0 && (did.second > 0 || did.super > 0 || c === 'yuna'), `${c} strikes the shield`, JSON.stringify(did));
  }
  i = await I(); const left = i.st[1][1]; await sleep(6000); i = await I(); say(i.st[1][1] === left, 'nothing heals', String(i.st[1][1])); await E(() => to(19, 304.7)); await sleep(400); await E(() => __dg.war.hit(1, 20, 34.5, 1.5, -77)); await sleep(160); await shot('war_hit');
  // broken: its plates fly, everybody is told, and the way is free
  await E(() => { for (let k = 0; k < 40; k++) __dg.war.hit(1, 60, 34.5, 1.5, -77); }); await p.waitForFunction(() => __dg.war.info().w.st[1][1] === 0, { timeout: 8000 }); await sleep(350); await shot('war_broken'); await p.waitForFunction(() => /Destroyed The Middle Stair Fortress/.test(__dg.war.info().line), { timeout: 8000 }).then(() => say(true, 'a notice says which stair has fallen', 'Middle'), () => say(false, 'a notice says which stair has fallen'));
  await E(() => { window.safe = false; __dg.P.hp = 100; to(19.5, 304.7); }); await run(2600); i = await I(); say(i.r < 12.6 && i.up > 2.2, 'in by the broken stair', `${i.r.toFixed(2)}, ${i.up.toFixed(2)} up`);
  await p.waitForFunction(() => __dg.war.info().guard.bolts > 0, { timeout: 6000 }).catch(() => {}); await sleep(230); await shot('war_power'); await sleep(2500); i = await I(); say(i.hp < 100, 'the power strikes whoever is in its base', String(i.hp));
  // Retreat: a blow stops it, else home in five seconds
  await E(() => { window.safe = true; to(26, 270); }); await sleep(2300); await E(() => { window.safe = false; __dg.P.hp = 90; }); await E(() => __dg.war.retreat()); await sleep(1500); await shot('war_retreat'); i = await I(); const g = i.going; await E(() => __dg.war.hurt(3)); await sleep(200); i = await I(); say(g > 1 && i.going == null && i.r > 20, 'Retreat is stopped by a blow', `after ${(g || 0).toFixed(1)} s`);
  await E(() => __dg.war.retreat()); const t0 = Date.now(); await p.waitForFunction(() => __dg.P.y > 120, { timeout: 8000 }).catch(() => {}); say(Math.abs((Date.now() - t0) / 1000 - 5) < 0.7, 'and else takes them home in five seconds', `${((Date.now() - t0) / 1000).toFixed(1)} s`); await sleep(600); await shot('war_home');
  // fallen: it counts; the window with everybody's numbers
  await E(() => { __dg.P.hp = 0; }); await sleep(1200); i = await I(); say(i.kd[0][5] === 1 && i.score[1] === 0, 'a death nobody on the other side had a hand in: a death, and no kill of theirs', JSON.stringify([i.score, i.kd[0]])); await E(() => __dg.war.show(true)); await sleep(300); await shot('war_scores'); await E(() => __dg.war.show(false)); await p.waitForFunction(() => !__dg.P.down, { timeout: 15000 }); say(await E(() => __dg.P.y > 125), 'back in their own base', '');
  // the fountain, from its own floor; its end; Victory; and a new battle
  await E(() => { window.safe = true; to(9.5, 270); }); await sleep(700); const f = await E(() => __dg.view3d.forts().map((q) => q[0])); say(f.includes(3), 'the fountain can be struck from its floor', f.join()); await E(() => { for (let k = 0; k < 30; k++) __dg.war.hit(3, 60, 28, 3, -87); }); await sleep(500); await shot('war_fountain'); i = await I(); say(i.f[1] === 200 && i.won == null, 'a fountain nearly gone', String(i.f[1]));
  const was = (await E(() => __dg.war.info().w.round)); await E(() => { for (let k = 0; k < 4; k++) __dg.war.hit(3, 60, 28, 3, -87); }); await p.waitForFunction(() => __dg.war.ended(), { timeout: 5000 }); await sleep(1100); await shot('war_end1'); await sleep(750); await shot('war_end2'); await sleep(900); await shot('war_end3'); await p.waitForSelector('.vw-end.won', { visible: true, timeout: 6000 }); await sleep(1300); await shot('war_victory'); say((await E(() => document.querySelector('.vw-word').getAttribute('aria-label'))) === 'Victory', 'Victory', '');
  await p.waitForFunction((was) => __dg.war.info().w.round === was + 1 && !__dg.war.ended(), { timeout: 20000 }, was); await sleep(900); i = await I(); say(i.f[1] === 2000 && i.st[1].join() === '1000,1000,1000' && (await E(() => __dg.P.y > 125)), 'the casual game begins again, everybody at home', JSON.stringify(i.f)); await shot('war_again');
  // how Defeat looks (only drawn: nobody can lose the casual game)
  if (OUT) { await E(() => { const i = __dg.war.info().w; __dg.war.take({ ...i, won: 1, bl: i.bl, round: i.round }, i.me); }); await sleep(6200); await shot('war_defeat'); }
  say(!errs.length, 'no errors on the page', [...new Set(errs)].join(' | '));
} catch (e) { bad++; console.log('FAIL', e.message, [...new Set(errs)].join(' | ')); } finally { await b.close(); }
console.log(bad ? `${bad} FAILED` : 'ALL GOOD'); process.exit(bad ? 1 : 0);
