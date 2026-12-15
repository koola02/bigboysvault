// The titans' health bars (the owner, 15 Dec 2026: "Hide the titans health bar when no ones actively hitting them ... much thinner ... only be shown to player whos attacking them and nearby players"), with two players in
// the casual game on a local copy of the site: none while nobody strikes; struck, whoever struck sees it from wherever they are, the other one only nearby; a few seconds later it is gone; and it is thin.
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/titan-bar.mjs http://127.0.0.1:3000 [a folder for pictures]
import puppeteer from 'puppeteer-core';
const BASE = (process.argv[2] || 'http://localhost:3000').replace(/\/+$/, ''), host = new URL(BASE).hostname, OUT = process.argv[3];
if (!/^(localhost|127\.0\.0\.1)$/.test(host)) { console.error('Only for a local copy.'); process.exit(2); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), errs = []; let bad = 0;
const say = (ok, what, got = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${JSON.stringify(got)}`); };
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
try {
  const open = async () => {
    const p = await (await b.createBrowserContext()).newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.setCookie({ name: 'marcuru_admin', value: process.env.DRAFT_ADMIN || '', domain: host, path: '/' });
    await p.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); await p.goto(`${BASE}/arcade/draft-game?field`);
    await p.waitForFunction(() => window.__dg && window.__dg.view3d && window.__dg.net && document.getElementById('dg3d').style.visibility !== 'hidden' && window.__dg.view3d.titans().all().length >= 8, { timeout: 120000 }); await sleep(2500); return p;
  };
  const A = await open(), B = await open();
  // so many squares from the first titan, looking at it, kept there and unhurt
  const at = (p, d) => p.evaluate((d) => { clearInterval(window.keep); const f = () => { const g = __dg, q = g.view3d.titans().all()[0], s = q.e.y > 28 ? -1 : 1; Object.assign(g.P, { x: q.e.x, y: q.e.y + s * d, z: 0, vz: 0, hp: 100, push: null, stun: 0 }); g.view3d.cam.yaw = s > 0 ? 0 : Math.PI; }; f(); window.keep = setInterval(f, 30); }, d);
  const bar = (p) => p.evaluate(() => [...document.querySelectorAll('.dg-plate.titan')].filter((e) => +e.style.opacity > 0).map((e) => +(e.querySelector('.dg-frame').getBoundingClientRect().height).toFixed(1)));
  const strike = () => A.evaluate(() => { __dg.view3d.titanHurt('t0', 12 + Math.random()); __dg.net.poke(); }), shot = async (p, n) => { if (OUT) await p.screenshot({ path: `${OUT}/${n}.png` }); };
  await at(A, 9); await at(B, 10); await sleep(2500); say(!(await bar(A)).length && !(await bar(B)).length, 'nobody strikes: no bar, however near', [await bar(A), await bar(B)]); await shot(A, 'calm');
  await strike(); await sleep(900); let r = [await bar(A), await bar(B)]; await shot(A, 'struck'); await shot(B, 'near'); say(r[0].length === 1 && r[1].length === 1, 'struck: whoever struck sees it, and the other one beside them', r); say(r[0][0] > 2 && r[0][0] <= 7, 'and it is thin (it was 13 points high)', r[0]);
  await sleep(5500); r = [await bar(A), await bar(B)]; say(!r[0].length && !r[1].length, 'a few seconds later it is gone', r);
  await at(B, 24); await sleep(1500); await strike(); await sleep(900); r = [await bar(A), await bar(B)]; say(r[0].length === 1 && !r[1].length, 'somebody far off doesn\'t see it', r); await sleep(5500);
  await at(A, 24); await sleep(1500); await strike(); await sleep(900); r = [await bar(A), await bar(B)]; say(r[0].length === 1 && !r[1].length, 'whoever struck it sees it from far off too', r);
  say(!errs.length, 'no script broke', errs.slice(0, 3));
} finally { await b.close(); }
process.exit(bad ? 1 : 0);
