// No attack goes for a team mate (the owner, 14 Dec 2026). Two players in two browsers on a local copy of the site; every character does every attack it has at the other one, standing right in
// front of it: first as an enemy (so that it is sure the attack would have struck), then as a team mate: nothing may find, hold, move, stun or hurt them, nor be drawn as if it did.
//
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/friendly.mjs http://127.0.0.1:3000 [character,character]
//
// Needs what smoke.mjs needs. Ends with code 1 when any check fails.
import puppeteer from 'puppeteer-core';

const BASE = (process.argv[2] || 'http://localhost:3000').replace(/\/+$/, ''), host = new URL(BASE).hostname;
if (!/^(localhost|127\.0\.0\.1)$/.test(host)) { console.error('Only for a local copy.'); process.exit(2); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), errs = []; let bad = 0;
const say = (ok, what, got) => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${got}`); };
const WHO = (process.argv[3] || 'kaede,russguy,taurion,reaper,felis,yuna,ray,emissary').split(','), CUTS = /^(russguy|taurion)$/;
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--ignore-gpu-blocklist', '--enable-gpu', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
try {
  const open = async (id) => {
    const p = await (await b.createBrowserContext()).newPage(); p.on('pageerror', (e) => errs.push(`${id}: ${e.message}`));
    await p.setCookie({ name: 'marcuru_admin', value: process.env.DRAFT_ADMIN || '', domain: host, path: '/' }); await p.setViewport({ width: 960, height: 540 }); await p.goto(`${BASE}/arcade/draft-game?field`);
    await p.waitForFunction(() => window.__dg && window.__dg.view3d && window.__dg.net && window.__dg.net.me() && document.getElementById('dg3d').style.visibility !== 'hidden', { timeout: 120000 }); return p;
  };
  const pick = async (p, id) => { await p.evaluate((id) => { const g = window.__dg; document.getElementById('dgHint').hidden = true; g.pickChar(g.CHARS.find((c) => c.id === id)); }, id); await p.waitForFunction((id) => { const q = window.__dg.view3d.person(); return q && q.c.id === id && q.acts; }, { timeout: 60000 }, id); await sleep(2500); };
  const A = await open('A'), B = await open('B'); await pick(B, 'kaede');
  // what is seen of the other one, in both games, all the time
  for (const p of [A, B]) await p.evaluate(() => {
    const clear = () => { window.__s = { lost: 0, stun: 0, push: 0, haul: 0, drag: 0, caught: 0, reel: 0, held: 0, aimed: '', least: 100 }; }; clear(); window.__clear = clear;
    const f = () => { const { P, view3d, net } = window.__dg, S = window.__s, me = view3d.person(), o = net.others()[0], q = o && view3d.seen(o.k);
      if (P.hp < S.least) S.least = P.hp; if (P.stun > 0) S.stun = 1; if (P.push) S.push = 1; if (P.haul) S.haul = 1; if (P.drag > 0) S.drag = 1; if (P.caught > 0) S.caught = 1; if (q && q.reel) S.reel = 1; if (view3d.slowed() > 0) S.held = 1;
      if (q && me) { for (const n of ['lock', 'prey', 'catWho']) if (me[n] === q && (me.hit || me.greet)) S.aimed = n; if (me.aim && me.aim.who === q && me.hit) S.aimed = 'aim'; if (me.send && me.send.q === q && !me.send.heal && me.hit) S.aimed = 'angel'; } requestAnimationFrame(f); }; f();
  });
  const [X, Y] = await A.evaluate(() => { const W = window.__dg.WORLD; let best = null; for (let y = 14; y < 46; y++) for (let x = 16; x < 41; x++) { /* (the middle: no tower reaches it, no creep comes by) */ let lo = 9, hi = -9; for (let i = -4; i <= 13; i++) for (let j = -3; j <= 3; j++) { const v = W.heightAt(x + j * 0.9, y - i * 0.5); lo = Math.min(lo, v); hi = Math.max(hi, v); } if (!best || hi - lo < best[2]) best = [x, y, hi - lo]; } return best; });
  const put = (p, x, y, yaw, side) => p.evaluate(({ x, y, yaw, side }) => { const g = window.__dg, T = g.view3d.titans(); T.alone(); for (const q of T.all()) { q.mode = 'hold'; q.e.x = 90; q.e.y = -20; } window.__dg.sided = () => side; Object.assign(g.P, { x, y, z: 0, vz: 0, mp: 1, hp: side === 'mate' && g.P.c.id === 'kaede' ? 60 : 100, hurtT: 0, push: null, stun: 0, drag: 0, haul: null, busy: 0 }); g.view3d.cam.yaw = yaw; const me = g.view3d.person(); if (me) me.lock = me.prey = me.catWho = me.send = null; /* (whom the last one went for) */ window.__clear(); }, { x, y, yaw, side });
  const press = (p, id, ms = 60) => p.evaluate(({ id, ms }) => { const e = document.getElementById(id), r = e.getBoundingClientRect(), o = { bubbles: true, pointerId: 5, pointerType: 'touch', clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, isPrimary: true, button: 0, buttons: 1 }; e.dispatchEvent(new PointerEvent('pointerdown', o)); setTimeout(() => e.dispatchEvent(new PointerEvent('pointerup', { ...o, buttons: 0 })), ms); }, { id, ms });
  const free = (id) => A.waitForFunction((id) => { const t = document.getElementById(id); return !t || t.hidden || !/\d/.test(t.textContent) || getComputedStyle(t).display === 'none'; }, { timeout: 60000, polling: 300 }, id).catch(() => console.log('     (never ready)', id));
  const level = async (far) => { // the view tilted until the mark is on them
    return A.evaluate(async () => { const g = window.__dg, wait = (m) => new Promise((r) => setTimeout(r, m)); let on = []; for (let p = -0.35; p < 0.75; p += 0.03) { g.view3d.cam.pitch = p; await wait(70); g.view3d.mark(); if (g.view3d.onMark()) on.push(p); } return on.length ? on[on.length >> 1] : null; }); };
  for (const id of WHO) {
    await pick(A, id); const D = CUTS.test(id) || id === 'reaper' ? 1.5 : 4.5; let tilt = null;
    const acts = [['basic', async () => { for (let i = 0; i < 4; i++) { await press(A, 'dgAttack'); await sleep(650); } await sleep(1400); }], ...(CUTS.test(id) ? [['out of a jump', async () => { await press(A, 'dgJump'); await sleep(230); await press(A, 'dgAttack'); await sleep(2600); }], ['held', async () => { await press(A, 'dgAttack', 900); await sleep(2800); }]] : []),
      ['second', async () => { await free('dgSkillWait'); await press(A, 'dgSkill'); await sleep(900); if (id === 'ray') for (let i = 0; i < 5; i++) { await press(A, 'dgAttack'); await sleep(600); } else if (/^(reaper|taurion)$/.test(id)) for (let i = 0; i < 3; i++) { await press(A, 'dgAttack'); await sleep(700); } await sleep(id === 'emissary' ? 6500 : 4200); }],
      ['super', async () => { await free('dgWait'); await press(A, 'dgPower'); if (id === 'ray') { await sleep(1100); await press(A, 'dgAttack', 1600); } await sleep(id === 'emissary' ? 9000 : 6500); }]];
    const again = []; /* (what missed the enemy the first time, the character only just there, is done once more) */
    for (const side of ['', 'again', 'mate']) { if (side === 'mate') { await sleep(13000); await B.waitForFunction(() => !window.__dg.P.down, { timeout: 30000 }); } /* (what still goes on against the enemy is over: her shadows stay ten seconds) */ for (const [what, go] of side === 'again' ? again : acts) { const foe = side !== 'mate', S1 = foe ? '' : side;
      await put(A, X, Y, 0, S1); await put(B, X, Y - D, Math.PI, S1); await sleep(900);
      if (foe && tilt == null) { tilt = await level(D); if (tilt == null) console.log('     (the mark never came on them)', id); }
      await A.evaluate((t) => { window.__dg.view3d.cam.pitch = t == null ? 0.2 : t; }, tilt); await (what === 'second' ? free('dgSkillWait') : what === 'super' ? free('dgWait') : 0);
      await put(A, X, Y, 0, S1); await put(B, X, Y - D, Math.PI, S1); await sleep(700); const before = await B.evaluate(() => { window.__clear(); return window.__dg.P.hp; }); await A.evaluate(() => window.__clear()); await go();
      const a = await A.evaluate(() => window.__s), c = await B.evaluate(() => ({ ...window.__s, hp: window.__dg.P.hp })), lost = before - c.least, got = [lost > 0.5 && `lost ${lost.toFixed(0)}`, ...['stun', 'push', 'haul', 'drag', 'caught'].filter((k) => c[k]), a.reel && 'staggers', a.held && 'held', a.aimed && `locked on (${a.aimed})`].filter(Boolean);
      const struck = lost > 0.5 || c.stun || c.haul || c.drag; if (!side && id === 'taurion' && what === 'second') continue; /* (he only grows) */ if (!side && !struck) { again.push([what, go]); continue; } if (foe) say(struck, `${id} ${what}, on an enemy`, got.join(', ') || 'nothing'); else say(!got.length, `${id} ${what}, on a team mate`, (got.join(', ') || 'nothing') + (c.hp > before + 1 ? `, healed ${(c.hp - before).toFixed(0)}` : ''));
      if (!foe && id === 'yuna' && what === 'super') say(c.hp > before + 30, 'and her angel heals them', (c.hp - before).toFixed(0));
    } }
  }
  say(!errs.length, 'no script broke', errs.slice(0, 3).join(' | ') || 'none');
} catch (e) { bad++; console.log('FAIL', e.stack); } finally { await b.close(); }
process.exit(bad ? 1 : 0);
