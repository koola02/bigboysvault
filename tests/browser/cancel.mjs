// Holding an attack button to aim and dragging it up to the cross calls the attack off (the owner, 13 Dec 2026), on a local copy of the site, with a finger, in both ways of holding a phone:
//   let go there nothing is cast and no waiting begins; dragged back down it is armed again; a tap, a short drag and a drag to the side cast as ever.
//
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/cancel.mjs http://127.0.0.1:3000 [a folder for pictures]
//
// Needs what smoke.mjs needs. Ends with code 1 when any check fails.
import puppeteer from 'puppeteer-core';

const BASE = (process.argv[2] || 'http://localhost:3000').replace(/\/+$/, ''), host = new URL(BASE).hostname, OUT = process.argv[3];
if (!/^(localhost|127\.0\.0\.1)$/.test(host)) { console.error('Only for a local copy.'); process.exit(2); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), errs = []; let bad = 0;
const say = (ok, what, got = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${got}`); };
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'] });
try {
  for (const [name, w, h] of [['landscape', 844, 390], ['portrait', 390, 844]]) {
    const p = await (await b.createBrowserContext()).newPage(); p.on('pageerror', (e) => errs.push(e.message));
    await p.setCookie({ name: 'marcuru_admin', value: process.env.DRAFT_ADMIN || '', domain: host, path: '/' }); await p.setViewport({ width: w, height: h, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }); await p.goto(`${BASE}/arcade/draft-game?field`);
    await p.waitForFunction(() => window.__dg && window.__dg.view3d && document.getElementById('dg3d').style.visibility !== 'hidden', { timeout: 120000 });
    for (const id of name === 'landscape' ? ['kaede', 'emissary', 'ray', 'taurion'] : ['kaede', 'emissary']) {
      await p.evaluate((id) => { const g = window.__dg; document.getElementById('dgHint').hidden = true; if (g.enemy) g.enemy.step = () => ''; g.pickChar(g.CHARS.find((c) => c.id === id)); }, id);
      await p.waitForFunction((id) => { const q = window.__dg.view3d.person(); return q && q.c.id === id && q.acts; }, { timeout: 60000 }, id); await sleep(2500);
      // the finger moves in the game's own directions, however the phone is held (`onDg` in draft-game.js turned round)
      const go = (what, path, wait = 30) => p.evaluate(async ({ what, path, wait }) => {
        const g = window.__dg, e = document.getElementById(what), r = e.getBoundingClientRect(), X = r.left + r.width / 2, Y = r.top + r.height / 2, up = g.turn > 0 ? [1, 0] : g.turn < 0 ? [-1, 0] : [0, -1], right = g.turn > 0 ? [0, 1] : g.turn < 0 ? [0, -1] : [1, 0], k = Math.max(r.width, r.height) / (what === 'dgAttack' ? 80 : 50);
        e.setPointerCapture = () => {}; let x = X, y = Y; const f = (t) => e.dispatchEvent(new PointerEvent(t, { pointerId: 9, isPrimary: true, pointerType: 'touch', bubbles: true, cancelable: true, clientX: x, clientY: y })), nap = (ms) => new Promise((ok) => setTimeout(ok, ms));
        let did = ''; const was = g.view3d.attack; g.view3d.attack = (mv, own) => { did = did || mv; return was(mv, own); }; const seen = []; f('pointerdown'); await nap(wait);
        let [a0, b0] = [0, 0]; for (const [a, b] of path) { for (let i = 1; i <= 8; i++) { const A = a0 + ((a - a0) * i) / 8, B = b0 + ((b - b0) * i) / 8; x = X + (right[0] * A + up[0] * B) * k; y = Y + (right[1] * A + up[1] * B) * k; f('pointermove'); await nap(16); } [a0, b0] = [a, b]; const d = document.querySelector('.dg-drop'), q = d.getBoundingClientRect(); seen.push(d.hidden ? 'none' : `${d.classList.contains('on') ? 'cancel' : 'cross'}${q.left >= 0 && q.top >= 0 && q.right <= innerWidth && q.bottom <= innerHeight ? '' : ' OFF SCREEN'}`); }
        f('pointerup'); await nap(350); g.view3d.attack = was; const q = e.querySelector('.dg-wait'), wait1 = !!q && !q.hidden, lit = e.classList.contains('lit');
        return { did, seen, gone: document.querySelector('.dg-drop').hidden, wait: wait1 || lit, no: !!document.querySelector('.dg-b.no, .dg-b.aim') };
      }, { what, path, wait });
      for (const what of ['dgAttack', 'dgSkill', 'dgPower']) {
        await p.waitForFunction((w) => { const e = document.getElementById(w), q = e.querySelector('.dg-wait'); return (!q || q.hidden) && !e.classList.contains('lit') && !(window.__dg.P.busy > 0) && !document.querySelector('.dg-power.lit, .dg-skill.lit'); }, { timeout: 40000 }, what); await sleep(500);      // (recharged, from whoever was played before)
        const hold = what === 'dgSkill' && id === 'emissary' ? 0 : 60;
        const c = await go(what, [[2, 30], [4, 95]], hold); say(!c.did && !c.wait && c.seen.join() === 'cross,cancel' && c.gone && !c.no, `${name}, ${id}, ${what}: dragged up and let go, nothing`, JSON.stringify(c)); await sleep(250);
        const d = await go(what, [[0, 95], [12, 20]], hold); say(!!d.did && d.seen.join() === 'cancel,cross' && d.gone, `${name}, ${id}, ${what}: up and down again, it casts`, JSON.stringify(d)); await sleep(what === 'dgAttack' ? 1600 : 2400);
        if (what === 'dgAttack') { const t = await go(what, []); say(!!t.did && t.gone, `${name}, ${id}: a tap casts`, JSON.stringify(t)); await sleep(1600); const s = await go(what, [[-95, 25]]); say(!!s.did && s.seen[0] === 'cross', `${name}, ${id}: dragged to the side it casts`, JSON.stringify(s)); await sleep(1600); }
      }
      if (OUT && id === 'kaede') { await p.evaluate(() => { const g = window.__dg, e = document.getElementById('dgAttack'), r = e.getBoundingClientRect(), X = r.left + r.width / 2, Y = r.top + r.height / 2, up = g.turn > 0 ? [1, 0] : g.turn < 0 ? [-1, 0] : [0, -1]; e.setPointerCapture = () => {}; const f = (t, n) => e.dispatchEvent(new PointerEvent(t, { pointerId: 9, isPrimary: true, pointerType: 'touch', bubbles: true, cancelable: true, clientX: X + up[0] * n, clientY: Y + up[1] * n })); window.__f = f; f('pointerdown', 0); for (let i = 1; i < 30; i++) f('pointermove', i); }); await sleep(250); await p.screenshot({ path: `${OUT}/${name}_aim.png` }); await p.evaluate(() => { for (let i = 30; i < 110; i += 4) window.__f('pointermove', i); }); await sleep(250); await p.screenshot({ path: `${OUT}/${name}_cancel.png` }); await p.evaluate(() => window.__f('pointerup', 110)); await sleep(300); }
    }
    await p.close();
  }
  say(!errs.length, 'no script broke', errs.slice(0, 3).join(' | ') || 'none');
} finally { await b.close(); }
process.exit(bad ? 1 : 0);
