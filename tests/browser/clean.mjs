// Nothing of a battle comes along into the lobby (the owner, 14 Dec 2026: "appearing dead in the lobby", "when we return to lobby, action from in game joins in the lobby"): whatever a character was in the middle of, they
// arrive standing, with nothing of it in the air; the same for the others who are seen there, and on the way back into a battle.
//
//   DRAFT_ADMIN=<the local copy's admin token> [ONLY=kaede,yuna] node tests/browser/clean.mjs http://127.0.0.1:3000 [a folder for pictures]
//
import puppeteer from 'puppeteer-core';
const BASE = process.argv[2] || 'http://127.0.0.1:3000', OUT = process.argv[3], sleep = (m) => new Promise((r) => setTimeout(r, m)); let bad = 0; const say = (ok, what, more = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${more === '' ? '' : `: ${more}`}`); if (!ok) bad++; };
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--ignore-gpu-blocklist', '--enable-gpu', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--mute-audio'] });
async function open() {
  const p = await (await b.createBrowserContext()).newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); await p.setCookie({ name: 'marcuru_admin', value: process.env.DRAFT_ADMIN || '', domain: new URL(BASE).hostname, path: '/' }); await p.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  await p.goto(`${BASE}/arcade/vault-war`); await p.waitForFunction(() => window.__dg && __dg.place === 'lobby' && __dg.ui && __dg.view3d && __dg.net && __dg.net.me(), { timeout: 200000 }); return p;
}
const go = async (p, to) => { await p.evaluate((to) => { __dg.go(to); }, to); await p.waitForFunction((to) => __dg.place === to && document.getElementById('dgBoot').hidden, { timeout: 90000 }, to); };
// how somebody is there: `k` nothing: the player themselves
const how = (p, k) => p.evaluate((k) => {
  const V = __dg.view3d, q = k && V.seen ? V.seen(k) : V.person(); if (!q || !q.done) return null; const at = (n) => { const o = q.body.getObjectByName(n); if (!o) return null; o.updateWorldMatrix(true, false); return o.matrixWorld.elements[13] - (q.e.z || 0); };
  const l = V.leftovers ? V.leftovers() : {}; return { once: q.once || '', hit: q.hit ? q.hit.mv : '', greet: q.greet || '', down: !!q.down, dead: !!q.e.dead, grow: +(q.e.grow || 1).toFixed(2), move: q.e.move, cur: q.cur ? q.cur.getClip().name : '', hips: +(at('hips') / q.size).toFixed(2), head: +((at('head') || 0) / q.size).toFixed(2), air: Object.entries(l).filter((x) => x[1]).map((x) => x.join(' ')).join(', ') };
}, k);
const well = (h) => h && !/^(attack_|fall|lie|jump)/.test(h.once + '|' + h.cur) && !/attack_|fall|lie/.test(h.cur) && !h.hit && !/attack/.test(h.greet) && !h.down && !h.dead && h.grow === 1 && h.hips > 0.33 && h.head > 0.7 && !h.air;
const press = (p, id, ms = 120) => p.evaluate((id, ms) => { const e = document.getElementById(id), q = e.getBoundingClientRect(), o = { bubbles: true, cancelable: true, pointerId: 7, clientX: q.left + q.width / 2, clientY: q.top + q.height / 2 }; e.dispatchEvent(new PointerEvent('pointerdown', o)); setTimeout(() => e.dispatchEvent(new PointerEvent('pointerup', o)), ms); }, id, ms);
try {
  const A = await open(), B = await open(), ka = await A.evaluate(() => __dg.net.me()); let shot = 0;
  for (const id of (process.env.ONLY || 'kaede,reaper,felis,ray,yuna,taurion,emissary').split(',')) {
    if (await A.evaluate(() => __dg.place) !== 'lobby') await go(A, 'lobby'); await A.evaluate((id) => __dg.pickChar(__dg.CHARS.find((c) => c.id === id)), id); await A.waitForFunction((id) => { const q = __dg.view3d.person(); return q && q.c.id === id && q.done; }, { timeout: 60000 }, id); await sleep(400);
    for (const [what, ms] of [['dead', 400], ['dead', 3500], ['dgAttack', 150], ['dgSkill', 500], ['dgSkill', 1500], ['dgPower', 600], ['dgPower', 1700], ['dgPower', 5200], ['jump', 250]]) {
      await go(A, 'field'); await A.evaluate(() => { __dg.P.stun = 0; }); const h0 = await how(A); if (!well(h0)) say(false, `${id}: into the battle after that`, JSON.stringify(h0)); await A.evaluate(() => { const n = Date.now; let o = window.__late = (window.__late || 0) + 400000; if (!window.__now) { window.__now = n; Date.now = () => window.__now.call(Date) + window.__late; } }); await sleep(1700);      // (nobody is hurt for a moment; and every attack is ready again)
      if (what === 'dead') await A.evaluate(() => { __dg.P.hp = 0; }); else if (what === 'jump') await A.evaluate(() => { __dg.P.z = 1.2; __dg.P.vz = 2; }); else { await press(A, what); await sleep(220); await A.evaluate((what, id) => { const V = __dg.view3d, q = V.person(); if (what !== 'dgAttack' && !q.hit) V.attack(what === 'dgPower' ? 'attack_power' : { reaper: 'attack_reap1', felis: 'attack_pounce', emissary: 'attack_call' }[id] || 'attack_power'); }, what, id); }
      await sleep(ms); const was = await how(A); await go(A, 'lobby'); const now = await how(A); await sleep(700); const later = await how(A); let there = null; for (let i = 0; i < 40 && !there; i++) { there = await how(B, ka); if (!there) await sleep(150); }
      const ok = well(now) && well(later) && well(there); say(ok, `${id}: ${what} (${was && (was.down ? 'down' : was.hit || was.cur)}), then the lobby`, ok ? '' : JSON.stringify(Object.fromEntries(Object.entries({ now, later, there }).filter((x) => !well(x[1]))))); if (OUT && (!ok || what === 'dead')) { await A.screenshot({ path: `${OUT}/clean_${id}_${what}_${ms}.png` }); if (!ok && shot++ < 6) await B.screenshot({ path: `${OUT}/clean_${id}_${what}_${ms}_seen.png` }); }
    }
  }
  // (the same day: "the only way to leave an ingame is to surrender so there should be no back button") no arrow in a battle, and the phone's own Back only opens the Menu
  const arrow = () => A.evaluate(() => { const e = document.querySelector('.dg-pill'); return !!e && e.offsetParent !== null; }), long = () => A.evaluate(() => history.length); if (await A.evaluate(() => __dg.place) !== 'lobby') await go(A, 'lobby'); say(await arrow(), 'the arrow to the arcade is there in the lobby');
  await go(A, 'field'); say(!(await arrow()), 'and not in a battle'); for (let i = 0; i < 3; i++) { await A.evaluate(() => history.back()); await sleep(600); } let m = await A.evaluate(() => ({ at: __dg.place, menu: !document.getElementById('dgMenu').hidden, give: !!document.querySelector('.su-row') && document.querySelector('.su-row').innerText.trim(), out: /Back To Arcade|Sign Out/.test(document.getElementById('dgMenu').innerText) }));
  say(m.at === 'field' && m.menu && /Surrender/.test(m.give) && !m.out, "the phone's Back, three times: still in the battle, the Menu open at Surrender", JSON.stringify(m)); if (OUT) await A.screenshot({ path: `${OUT}/clean_back.png` }); await A.evaluate(() => document.getElementById('dgDone').click()); await go(A, 'lobby'); await sleep(500); say(await A.evaluate(() => __dg.place === 'lobby' && !(history.state && history.state.battle)), 'back in the lobby, and Back leaves the game as ever', await long());
  say(!A.errs.length && !B.errs.length, 'no script broke', [...new Set([...A.errs, ...B.errs])].slice(0, 3).join(' | ') || 'none');
} catch (e) { bad++; console.log('STOPPED', e.message); } finally { await b.close(); }
console.log(bad ? `${bad} FAILED` : 'ALL GOOD'); process.exit(bad ? 1 : 0);
