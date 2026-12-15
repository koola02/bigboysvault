// A match opens only when everybody's arena is ready (the owner, 14 Dec 2026: "actually make sure that the arena is full ready"): two players and an AI player; one of the two has a much slower phone.
//
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/ready.mjs http://127.0.0.1:3000 [a folder for pictures]
//
import puppeteer from 'puppeteer-core';
const BASE = process.argv[2] || 'http://127.0.0.1:3000', OUT = process.argv[3], sleep = (m) => new Promise((r) => setTimeout(r, m)); let bad = 0; const say = (ok, what, more = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${more === '' ? '' : `: ${more}`}`); if (!ok) bad++; };
const bs = []; async function open(slow) {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--ignore-gpu-blocklist', '--enable-gpu', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] }); bs.push(b);
  const p = await b.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); await p.setCookie({ name: 'marcuru_admin', value: process.env.DRAFT_ADMIN || '', domain: new URL(BASE).hostname, path: '/' }); await p.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await p.goto(`${BASE}/arcade/vault-war`); await p.waitForFunction(() => window.__dg && __dg.place === 'lobby' && __dg.ui && __dg.net && __dg.net.me(), { timeout: 200000 }); if (slow) await (await p.createCDPSession()).send('Emulation.setCPUThrottlingRate', { rate: slow }); return p;
}
try {
  const A = await open(), B = await open(); const act = (p, a) => p.evaluate((a) => __dg.net.act(a), a), kb = await B.evaluate(() => __dg.net.me());
  say(await A.evaluate(() => document.getElementById('dgBoot').hidden && [...document.querySelectorAll('.dl-load')].every((e) => e.hidden)), 'the lobby opens when everything is here, and no bar is left');
  await act(A, { do: 'make', mode: 'custom' }); await sleep(1200); await act(A, { do: 'invite', k: kb }); await B.waitForFunction(() => !document.querySelector('.dl-ask').hidden, { timeout: 15000 }); await B.evaluate(() => document.querySelector('.dl-ask [data-yes]').click()); await sleep(1500); await act(A, { do: 'team', t: 0 }); await act(B, { do: 'team', t: 1 }); await sleep(1200); await act(A, { do: 'ai', t: 0 }); await sleep(1200); await act(A, { do: 'start' });
  for (const [p, c] of [[A, 'kaede'], [B, 'yuna']]) { await p.waitForFunction(() => document.querySelector('.dl-mid h2') && document.querySelector('.dl-mid h2').textContent === 'YOUR TURN', { timeout: 30000 }); await act(p, { do: 'set', c }); }
  const up = (p) => p.waitForFunction(() => document.querySelector('.dl-versus'), { timeout: 30000 }); await Promise.all([up(A), up(B)]); const t = Date.now(); await (await B.createCDPSession()).send('Emulation.setCPUThrottlingRate', { rate: 12 });
  const on = (p) => p.evaluate(() => ({ up: !!document.querySelector('.dl-versus'), t: (document.querySelector('.dl-versus footer b') || {}).textContent || '', going: __dg.going, place: __dg.place })); const opened = {}, seen = new Set(); let shot = 0;
  while ((!opened.a || !opened.b) && Date.now() - t < 100000) { const [a, b] = await Promise.all([on(A), on(B)]); const s = (Date.now() - t) / 1000; seen.add(a.t.replace(/\d+%/, '')); if (/WAITING FOR/.test(a.t) && OUT && !shot++) await A.screenshot({ path: `${OUT}/ready_wait.png` }); if (!a.up && !opened.a) opened.a = s; if (!b.up && !opened.b) opened.b = s; if (a.going && !opened.ga) opened.ga = s; if (b.going && !opened.gb) opened.gb = s; if (/^m/.test(a.place) && !opened.pa) opened.pa = s; if (/^m/.test(b.place) && !opened.pb) opened.pb = s; await sleep(100); }
  say([...seen].some((x) => /WAITING FOR/.test(x)), 'the quick one sees whom they wait for', [...seen].join(' | ')); say(opened.a && opened.b && Math.abs(opened.a - opened.b) < 2.5 && opened.a > 4.5, 'and it opens for both together', `${opened.a} s, ${opened.b} s` + ' ' + JSON.stringify(opened));
  await (await B.createCDPSession()).send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const see = (p) => p.evaluate(() => __dg.net.others().map((o) => [o.e.c.id, !!o.shown]).sort().join(' ')); say(/true/.test(await see(A)) && !/false/.test(await see(A)), 'everybody stands there at once', await see(A)); if (OUT) { await A.screenshot({ path: `${OUT}/ready_a.png` }); await B.screenshot({ path: `${OUT}/ready_b.png` }); }
  // the first seconds: no picture that takes long
  const slow = await A.evaluate(() => new Promise((ok) => { let last = performance.now(), most = 0, n = 0; const t0 = last, f = (x) => { most = Math.max(most, x - last); last = x; n++; if (x - t0 < 4000) requestAnimationFrame(f); else ok([Math.round(most), n]); }; requestAnimationFrame(f); })); say(slow[0] < 250, 'it runs smoothly from the first moment', `the longest picture ${slow[0]} ms, ${slow[1]} pictures in 4 s`);
  say(!A.errs.length && !B.errs.length, 'no script broke', [...A.errs, ...B.errs].slice(0, 3).join(' | ') || 'none');
} catch (e) { bad++; console.log('STOPPED', e.message); } finally { for (const b of bs) await b.close(); }
process.exit(bad ? 1 : 0);
