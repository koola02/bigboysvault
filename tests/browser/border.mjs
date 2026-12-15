// The battle map's border (the owner, 14 and 16 Dec 2026: "Cut the area outside the black marker", "make the border walls shorter"): nobody gets through or over it, anywhere round the map, on foot, thrown, or in the
// air from the top of a rock; the AI players' walk map keeps inside it; the paving round the bases is only drawn: it is no part of them.
// And nothing is left of an older map (16 Dec 2026, the owner: "Can we make sure we remove the old ones when we patch or update so it wont return to their old state"): the files of the older ones are neither asked for nor served, the
// game asks for no file that is missing, and every place it names is on ground one can walk on, inside this border.
//
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/border.mjs http://127.0.0.1:3000
import puppeteer from 'puppeteer-core'; import { MAP } from './land.mjs';
const BASE = process.argv[2] || 'http://127.0.0.1:3000', sleep = (m) => new Promise((r) => setTimeout(r, m)); let bad = 0; const say = (ok, what, more = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${more === '' ? '' : `: ${more}`}`); if (!ok) bad++; };
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'] });
try {
  const p = await b.newPage(), errs = [], asked = [], missing = []; p.on('response', (r) => { const u = r.url().replace(BASE, ''); if (u.startsWith('/static/')) asked.push(u); if (r.status() >= 400 && r.url().startsWith(BASE)) missing.push(`${r.status()} ${u}`); }); p.on('pageerror', (e) => errs.push(e.message)); await p.setCookie({ name: 'marcuru_admin', value: process.env.DRAFT_ADMIN, domain: new URL(BASE).hostname, path: '/' }); await p.setViewport({ width: 700, height: 400 }); await p.goto(`${BASE}/arcade/draft-game?field`); await p.waitForFunction(() => window.__dg && __dg.view3d && __dg.WORLD.out && document.getElementById('dg3d').style.visibility !== 'hidden', { timeout: 120000 }); await sleep(3000);
  const r = await p.evaluate(async () => {
    const { edge, paved, TALL } = await import('/static/draft-border.js'), P = __dg.P, W = __dg.WORLD, M = __dg.view3d.land.MAP.mid, wait = (m) => new Promise((r) => setTimeout(r, m)), out = { push: [], far: -99, n: 0, high: 0 };
    const at = (a) => { let lo = 0, hi = 200; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (edge(M + Math.cos(a) * m, M + Math.sin(a) * m) < 0) lo = m; else hi = m; } return lo; };
    for (let k = 0; k < 40; k++) {                                            // thrown hard at the wall, and through the air
      const a = (k / 40) * 2 * Math.PI, d = at(a), x = M + Math.cos(a) * (d - 3), y = M + Math.sin(a) * (d - 3), fly = k % 2; P.hp = 100; P.down = null; P.x = x; P.y = y; P.floor = W.heightAt(x, y); P.z = fly ? 4 : 0; P.vz = fly ? 6 : 0; P.push = [Math.cos(a) * 14, Math.sin(a) * 14]; let most = -99; for (let i = 0; i < 12; i++) { await wait(50); most = Math.max(most, edge(P.x, P.y)); } out.n++; if (most > -0.99) out.push.push([Math.round((a * 180) / Math.PI), fly, +most.toFixed(2)]); out.far = Math.max(out.far, most); P.push = null; P.z = P.vz = 0;
    }
    // the wall stands on whatever land there is: taller than anybody climbs, all the way round
    let low = 99; for (let k = 0; k < 720; k++) { const a = (k / 720) * 2 * Math.PI, d = at(a), c = Math.cos(a), n = Math.sin(a), inn = W.heightAt(M + c * (d - 0.15), M + n * (d - 0.15)), on = W.heightAt(M + c * (d + 0.15), M + n * (d + 0.15)); low = Math.min(low, on - inn); } out.low = low; out.tall = TALL;
    const bases = await import('/static/draft-bases.js'); out.pave = bases.BASES.map((q) => { const y = q.y + q.way * 20.2; return [paved(q.x, y), W.heightAt(q.x, y), Math.hypot(0, y - q.y) > q.r]; }); return out;
  });
  say(!r.push.length, `thrown at the wall ${r.n} times, all round, on foot and through the air: always inside it`, r.push.length ? JSON.stringify(r.push) : `nearest ${(-r.far).toFixed(2)} squares`); say(r.low > 1.5, 'the wall is higher than the land inside it everywhere', `at least ${r.low.toFixed(2)} squares`); say(r.pave.every((q) => q[0] && q[1] < 0.05 && q[2]), 'the paving in front of each base lies flat on the ground, outside the base', JSON.stringify(r.pave));
  // (the walk map: src/draft_walk.bin)
  const { readFileSync } = await import('node:fs'), w = process.env.WALK ? readFileSync(process.env.WALK) : readFileSync(new URL('../../src/draft_walk.bin', import.meta.url)), n = await p.evaluate(async (open) => { const { x0, y0, x1 } = __dg.WORLD, W = x1 - x0, { edge } = await import('/static/draft-border.js'); return open.filter((i) => edge((i % W) + x0 + 0.5, Math.floor(i / W) + y0 + 0.5) > -1).length; }, Array.from(w.subarray(w.length / 2)).map((v, i) => (v ? i : -1)).filter((i) => i >= 0)); say(!n && w.length === 2 * (MAP.x1 - MAP.x0) * (MAP.y1 - MAP.y0), 'the AI players never walk into the wall', `${n} squares`);
  // every place the game names: where the two sides set out, the practice enemy, the team mate who only stands there, the towers' feet, the titans' homes, the lanes and the way across, the bushes
  const bad1 = await p.evaluate(async () => {
    const L = __dg.view3d.land, W = __dg.WORLD, { PLACES } = await import('/static/draft-bushes.js'), m = __dg.view3d.mate(), l = [['practice enemy', L.PRACTICE.x, L.PRACTICE.y], ['checks\' ground', L.MEET.x, L.MEET.y], ['game\'s start', L.MAP.mid + 0.5, L.MAP.mid + 5]]; if (m) l.push(['team mate', (m.e || m).x, (m.e || m).y]);
    for (const s of [0, 1]) for (let i = 0; i < 5; i++) { const q = __dg.view3d.spot(s, i); l.push([`start ${s} ${i}`, q[0], q[1]]); }
    for (const [s, lane, t, x, y] of L.TOWERS) for (const k of [-3, 3]) l.push([`tower ${s} ${lane} ${t}`, x, y + k]);
    for (const q of __dg.view3d.titans().all()) l.push([`titan ${q.k}`, q.home[0], q.home[1]]);
    L.lanes(4).forEach((w, i) => w.forEach((q) => l.push([`lane ${i}`, q[0], q[1]]))); L.crossing(4).forEach((q) => l.push(['way across', q[0], q[1]])); PLACES.forEach((q) => l.push(['bush', q[0], q[1]]));
    const h = W.heightAt, level = (x, y) => [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].every(([a, b]) => Math.abs(h(x + a, y + b) - h(x, y)) < 0.45); return { n: l.length, bad: l.filter(([n, x, y]) => !(L.edge(x, y) < -1) || !(n === 'bush' || level(x, y))).map(([n, x, y]) => `${n} ${x.toFixed(1)},${y.toFixed(1)}: ${L.edge(x, y).toFixed(1)} from the border`) };
  }); say(!bad1.bad.length, `all ${bad1.n} places the game names are on ground one can walk on, inside the border`, bad1.bad.slice(0, 8).join(' | '));
  // (the older maps' files: the high wall's trees, the Alps)
  const OLD = /trees\.|alps|draft-(border|backdrop)\/(?!wall\.bin|paving\.webp|gorge[12]\.webp)/, gone = []; for (const u of ['draft-border/trees.webp', 'draft-backdrop/alps1.webp', 'draft-backdrop/alps2.webp']) { const r = await fetch(`${BASE}/static/${u}`); if (r.status !== 404) gone.push(`${u} ${r.status}`); }
  say(asked.length > 20 && !asked.some((u) => OLD.test(u)) && !gone.length, 'nothing of an older map is asked for, or served', [...asked.filter((u) => OLD.test(u)), ...gone].join(' | ')); say(!missing.length, `${asked.length} files asked for, none missing`, [...new Set(missing)].slice(0, 6).join(' | '));
  say(!errs.length, 'no errors', errs.join(' | '));
} catch (e) { say(false, String(e.message).split('\n')[0]); } finally { await b.close(); }
console.log(bad ? `${bad} FAILED` : 'ALL GOOD'); process.exit(bad ? 1 : 0);
