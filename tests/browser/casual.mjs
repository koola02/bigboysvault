// Two people in the casual game (the owner, 14 Dec 2026), on a local copy of the site: one on each side, each set down at their own base, an enemy's hit hurts and the kill counts.
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/casual.mjs http://127.0.0.1:3000
import puppeteer from 'puppeteer-core';
const BASE = (process.argv[2] || 'http://127.0.0.1:3000').replace(/\/+$/, ''), sleep = (m) => new Promise((r) => setTimeout(r, m)), errs = [], bs = []; let bad = 0; if (!/\/\/(localhost|127\.0\.0\.1)(:|$)/.test(BASE)) { console.error('Only for a local copy.'); process.exit(2); }
const say = (ok, what, got = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${typeof got === 'string' ? got : JSON.stringify(got)}`); };
const open = async () => { const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--ignore-gpu-blocklist', '--enable-gpu', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] }), p = await b.newPage(); bs.push(b); p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 300))); await p.setCookie({ name: 'marcuru_admin', value: process.env.DRAFT_ADMIN, domain: new URL(BASE).hostname, path: '/' }); await p.setViewport({ width: 844, height: 390 }); await p.goto(`${BASE}/arcade/draft-game`); await p.waitForFunction(() => window.__dg && __dg.view3d && __dg.net && __dg.net.me() && __dg.war && __dg.ui && document.getElementById('dg3d').style.visibility !== 'hidden', { timeout: 90000 }); return p; };
const me = (p) => p.evaluate(() => { const w = __dg.war.info().w; return { side: w.side, y: __dg.P.y, hp: Math.round(__dg.P.hp), kd: (w.kd.find((q) => q[0] === w.me) || []).slice(3) }; });
try {
  const A = await open(), B = await open();
  for (const p of [A, B]) { await p.evaluate(() => __dg.go('field')); await p.waitForFunction(() => __dg.place === 'field' && __dg.war.info().w, { timeout: 60000 }); } await sleep(2500);
  const a = await me(A), b = await me(B); say(a.side !== b.side, 'one on each side', [a.side, b.side]); for (const m of [a, b]) say(m.side ? m.y < -55 : m.y > 115, 'at their own base', m);
  const k = await A.evaluate(() => __dg.net.others()[0].k); for (const p of [A, B]) await p.evaluate(() => { __dg.P.free = 1; __dg.P.x = 28; __dg.P.y = 28; }); await sleep(600);
  await A.evaluate((k) => __dg.net.hit(k, 30), k); await sleep(1200); const h = await me(B); say(h.hp > 40 && h.hp < 100, 'the enemy is hurt (a critical hit: 52)', h);
  await A.evaluate((k) => { for (let i = 0; i < 4; i++) __dg.net.hit(k, 40); }, k); await sleep(2000); const a2 = await me(A), b2 = await me(B); say(a2.kd[1] === a.kd[1] + 1 && b2.kd[2] === b.kd[2] + 1, 'the kill and the death count', [a2.kd, b2.kd]);
  await sleep(11000); const b3 = await me(B); say(b3.hp > 0 && (b3.side ? b3.y < -55 : b3.y > 115), 'back at their own base', b3);
  say(!errs.length, 'no errors', [...new Set(errs)].join(' | '));
} catch (e) { bad++; console.log('FAIL', e.message, [...new Set(errs)].join(' | ')); } finally { await Promise.all(bs.map((b) => b.close())); }
console.log(bad ? `${bad} FAILED` : 'ALL GOOD'); process.exit(bad ? 1 : 0);
