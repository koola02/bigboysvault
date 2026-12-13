// The battle map's border (the owner, 14 Dec 2026, with a drawing: "Cut the area outside the black marker ... perfect curve", "Add a bit tall walls"): nobody gets through or over it, anywhere round the map, on foot, thrown, or in the
// air from the top of a rock; the AI players' walk map keeps inside it; the paving round the bases is only drawn: it is no part of them.
//
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/border.mjs http://127.0.0.1:3000
import puppeteer from 'puppeteer-core';
const BASE = process.argv[2] || 'http://127.0.0.1:3000', sleep = (m) => new Promise((r) => setTimeout(r, m)); let bad = 0; const say = (ok, what, more = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${more === '' ? '' : `: ${more}`}`); if (!ok) bad++; };
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'] });
try {
  const p = await b.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.setCookie({ name: 'marcuru_admin', value: process.env.DRAFT_ADMIN, domain: new URL(BASE).hostname, path: '/' }); await p.setViewport({ width: 700, height: 400 }); await p.goto(`${BASE}/arcade/draft-game?field`); await p.waitForFunction(() => window.__dg && __dg.view3d && __dg.WORLD.out && document.getElementById('dg3d').style.visibility !== 'hidden', { timeout: 120000 }); await sleep(3000);
  const r = await p.evaluate(async () => {
    const { edge, paved, TALL } = await import('/static/draft-border.js'), P = __dg.P, W = __dg.WORLD, wait = (m) => new Promise((r) => setTimeout(r, m)), out = { push: [], far: -99, n: 0, high: 0 };
    const at = (a) => { let lo = 0, hi = 200; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (edge(28 + Math.cos(a) * m, 28 + Math.sin(a) * m) < 0) lo = m; else hi = m; } return lo; };
    for (let k = 0; k < 40; k++) {                                            // thrown hard at the wall, and through the air
      const a = (k / 40) * 2 * Math.PI, d = at(a), x = 28 + Math.cos(a) * (d - 3), y = 28 + Math.sin(a) * (d - 3), fly = k % 2; P.hp = 100; P.down = null; P.x = x; P.y = y; P.floor = W.heightAt(x, y); P.z = fly ? 4 : 0; P.vz = fly ? 6 : 0; P.push = [Math.cos(a) * 14, Math.sin(a) * 14]; let most = -99; for (let i = 0; i < 12; i++) { await wait(50); most = Math.max(most, edge(P.x, P.y)); } out.n++; if (most > -0.99) out.push.push([Math.round((a * 180) / Math.PI), fly, +most.toFixed(2)]); out.far = Math.max(out.far, most); P.push = null; P.z = P.vz = 0;
    }
    // the wall stands on whatever land there is: taller than anybody climbs, all the way round
    let low = 99; for (let k = 0; k < 720; k++) { const a = (k / 720) * 2 * Math.PI, d = at(a), c = Math.cos(a), n = Math.sin(a), inn = W.heightAt(28 + c * (d - 0.15), 28 + n * (d - 0.15)), on = W.heightAt(28 + c * (d + 0.15), 28 + n * (d + 0.15)); low = Math.min(low, on - inn); } out.low = low; out.tall = TALL;
    const bases = await import('/static/draft-bases.js'); out.pave = bases.BASES.map((q) => { const y = q.y + q.way * (q.r + 8); return [paved(q.x, y), W.heightAt(q.x, y), Math.hypot(0, y - q.y) > q.r]; }); return out;
  });
  say(!r.push.length, `thrown at the wall ${r.n} times, all round, on foot and through the air: always inside it`, r.push.length ? JSON.stringify(r.push) : `nearest ${(-r.far).toFixed(2)} squares`); say(r.low > 1.5, 'the wall is higher than the land inside it everywhere', `at least ${r.low.toFixed(2)} squares`); say(r.pave.every((q) => q[0] && q[1] < 0.05 && q[2]), 'the paving in front of each base lies flat on the ground, outside the base', JSON.stringify(r.pave));
  // (the walk map: src/draft_walk.bin)
  const { readFileSync } = await import('node:fs'), w = process.env.WALK ? readFileSync(process.env.WALK) : readFileSync(new URL('../../src/draft_walk.bin', import.meta.url)), n = await p.evaluate(async (open) => { const { edge } = await import('/static/draft-border.js'); return open.filter((i) => edge((i % 140) - 41.5, Math.floor(i / 140) - 111.5) > -1).length; }, Array.from(w.subarray(39200)).map((v, i) => (v ? i : -1)).filter((i) => i >= 0)); say(!n, 'the AI players never walk into the wall', `${n} squares`);
  say(!errs.length, 'no errors', errs.join(' | '));
} catch (e) { say(false, String(e.message).split('\n')[0]); } finally { await b.close(); }
console.log(bad ? `${bad} FAILED` : 'ALL GOOD'); process.exit(bad ? 1 : 0);
