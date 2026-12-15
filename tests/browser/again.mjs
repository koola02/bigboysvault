// Nothing made twice, nothing left behind (15 Dec 2026): the marks of the samurai's six slashes go when he falls in the middle of them; a throw, a fan and a battle spell used again make no new drawing program;
// a character's pieces have the bones between them that they have in its file.
//
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/again.mjs http://127.0.0.1:3000 [a folder for pictures]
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
  const p = await b.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.setCookie({ name: 'marcuru_admin', value: process.env.DRAFT_ADMIN || '', domain: host, path: '/' }); await p.setViewport({ width: 1280, height: 720 }); const E = (f, x) => p.evaluate(f, x);
  await p.evaluateOnNewDocument(() => { window.__made = 0; const G = WebGL2RenderingContext.prototype, o = G.createProgram; G.createProgram = function () { window.__made++; return o.call(this); }; });
  await p.goto(`${BASE}/arcade/draft-game?field&npc`); await p.waitForFunction(() => window.__dg && __dg.view3d && __dg.war && __dg.view3d.person() && document.getElementById('dg3d').style.visibility !== 'hidden', { timeout: 120000 });
  await E(() => { if (__dg.enemy) __dg.enemy.step = () => null; window.full = setInterval(() => { const P = __dg.P; if (P.hp > 0 && !window.fall) P.hp = 100; P.mp = 1; }, 15); });
  const be = async (id) => { await E((id) => __dg.pickChar(__dg.CHARS.find((c) => c.id === id)), id); await p.waitForFunction((id) => { const q = __dg.view3d.person(); return q && q.c.id === id && q.done; }, { timeout: 60000 }, id); await sleep(1500); };
  const tap = (btn) => E((btn) => { const e = document.getElementById(btn), q = e.getBoundingClientRect(), o = { bubbles: true, cancelable: true, pointerId: 7, clientX: q.left + q.width / 2, clientY: q.top + q.height / 2 }; e.dispatchEvent(new PointerEvent('pointerdown', o)); setTimeout(() => e.dispatchEvent(new PointerEvent('pointerup', o)), 120); }, btn);
  // ---------------------------------------------------------------- cut down in the middle of his six slashes
  await be('russguy'); await E(() => { const P = __dg.P; P.x = __dg.view3d.land.MEET.x; P.y = __dg.view3d.land.MEET.y - 20; }); await sleep(600); await tap('dgSkill'); await p.waitForFunction(() => __dg.view3d.swordsInfo().more > 2, { timeout: 8000 }).catch(() => {}); const there = await E(() => __dg.view3d.swordsInfo().more);
  await E(() => { window.fall = true; __dg.P.hp = 0; }); await sleep(3500); const left = await E(() => [__dg.view3d.swordsInfo().more, !!__dg.P.down, __dg.P.hp]); if (OUT) await p.screenshot({ path: `${OUT}/fallen.png` }); say(there > 0 && left[0] === 0 && left[2] < 1, 'he falls in the middle of his slashes: no mark of them stays', JSON.stringify([there, left]));
  await E(() => { window.fall = false; }); await p.waitForFunction(() => !__dg.P.down && __dg.P.hp > 0, { timeout: 60000 }); await sleep(1500);
  // ---------------------------------------------------------------- the same again and again
  for (const [id, what] of [['felis', 'Sora\'s throw'], ['emissary', 'the fan']]) { await be(id); const n = []; for (let i = 0; i < 8; i++) { await tap('dgAttack'); await sleep(id === 'felis' ? 1300 : 2300); n.push(await E(() => window.__made)); } say(n[7] === n[3], `${what}, the fifth to the eighth time: no new drawing program`, n.join(' ')); }
  // ---------------------------------------------------------------- one set of bones for all the pieces that share one
  for (const id of ['kaede', 'felis', 'reaper', 'yuna', 'ray', 'russguy', 'taurion', 'emissary']) { await be(id); const r = await E(() => { const s = new Set(), u = new Set(); let n = 0, off = 0; __dg.view3d.person().body.traverse((o) => { if (o.isSkinnedMesh) { n++; s.add(o.skeleton); u.add(o.skeleton.bones[0]); if (o.skeleton.bones.some((x) => !x)) off++; } }); return [n, s.size, u.size, off]; }); if (OUT) await p.screenshot({ path: `${OUT}/${id}.png` }); say(r[1] <= 4 && r[3] === 0, `${id}: its pieces share their bones`, JSON.stringify(r)); }
  say(!errs.length, 'no error in the page', errs.join(' | '));
} catch (e) { bad++; console.log('FAIL', e.message); } finally { await b.close(); }
if (bad) console.log(`${bad} FAILED`); process.exit(bad ? 1 : 0);
