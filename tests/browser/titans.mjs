// The jungle's three titans (static/draft-titans.js): they come, stand in their dens on the ground, see whoever comes near, fight and hit, are hurt, fall and steam away,
// and come back; they are in the casual game only, not in the lobby or in a custom match; and nobody's attacks break on them.
//
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/titans.mjs http://127.0.0.1:3000 [a folder for pictures]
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
  const p = await b.newPage(); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
  await p.setCookie({ name: 'marcuru_admin', value: process.env.DRAFT_ADMIN || '', domain: host, path: '/' }); await p.setViewport({ width: 1280, height: 720 });
  const E = (f, x) => p.evaluate(f, x), shot = async (n) => { if (OUT) await p.screenshot({ path: `${OUT}/${n}.png` }); };
  await p.goto(`${BASE}/arcade/draft-game?field`); await p.waitForFunction(() => window.__dg && window.__dg.view3d && window.__dg.ui && document.getElementById('dg3d').style.visibility !== 'hidden', { timeout: 120000 });
  await p.waitForFunction(() => __dg.view3d.titans().all().length === 3, { timeout: 120000 }); await E(() => { if (__dg.enemy) __dg.enemy.step = () => null; }); await sleep(800);
  const all = await E(() => __dg.view3d.titans().all().map((q) => ({ id: q.K.id, x: q.e.x, y: q.e.y, up: q.root.position.y - __dg.WORLD.heightAt(q.e.x, q.e.y), clips: Object.keys(q.acts).length })));
  say(all.length === 3 && all.every((q) => Math.abs(q.up) < 0.05 && q.clips >= 27), 'three titans, on the ground, 27 moves or more each', all.map((q) => `${q.id} ${q.x.toFixed(0)},${q.y.toFixed(0)}`).join(' '));
  for (let i = 0; i < 3; i++) {
    // twice as fast as on the day they came (metres a second; seconds to the first blow)
    const was = [{ walk: 0.799, run: 3.333, a: [1, 1.367, 1.067] }, { walk: 1.326, run: 8.096, a: [1.02, 1.02, 1.1] }, { walk: 1.51, run: 5.37, a: [1, 0.86, 1.33] }][i], N = await E((i) => { const c = __dg.view3d.titans().all()[i].N.clips; return { walk: c.walk.speed_m_s, run: c.run.speed_m_s, a: [1, 2, 3].map((k) => c[`attack${k}`].hit_s[0]) }; }, i);
    say(N.walk >= was.walk * 1.95 && N.run >= was.run * 1.95 && N.a.every((t, k) => t <= was.a[k] * 0.52), `${all[i].id} walks, runs and strikes twice as fast`, `run ${N.run} m/s, blows after ${N.a.join(', ')} s`);
    // in plain sight from far off it has seen you, and it comes; with its eyes on you; by more than one gait, with hops, and other attacks every time
    await E((i) => { const T = __dg.view3d.titans().all(), q = T[i], P = __dg.P, W = __dg.WORLD; for (const o of T) if (o !== q) o.mode = 'hold'; let best = -1e9, at = 0; for (let a = 0; a < 6.28; a += 0.2) { const x = q.e.x + Math.cos(a) * 23, y = q.e.y + Math.sin(a) * 23; if (x < W.x0 + 4 || x > W.x1 - 4 || y < W.y0 + 4 || y > W.y1 - 4) continue; let s = 0; for (let k = 1; k <= 23; k++) s -= Math.abs(W.heightAt(q.e.x + Math.cos(a) * k, q.e.y + Math.sin(a) * k) - q.e.z); if (s > best) { best = s; at = a; } } P.x = q.e.x + Math.cos(at) * 23; P.y = q.e.y + Math.sin(at) * 23; P.hp = 100; P.down = false; }, i);
    const seen = new Set(), acts = new Set(), gaits = new Set(), off = []; let least = 100, low = 9, first = 0, masks = new Set();
    for (let k = 0; k < 560 && !(acts.size >= 4 && gaits.size >= 2 && seen.has('hop') && least < 100); k++) {
      await sleep(120); const s = await E(([i, k]) => { const q = __dg.view3d.titans().all()[i], P = __dg.P, hp = P.hp, d = Math.hypot(P.x - q.e.x, P.y - q.e.y); __dg.view3d.cam.yaw = Math.atan2(P.x - q.e.x, P.y - q.e.y); if (P.hp < 50) { P.hp = 100; P.down = false; }
        let a = null; if (q.look.w > 0.9 && q.look.eyes.length && d > 2.5) { const E = q.look.eyes[0], v = P.lag === undefined ? 0 : 0, f = E.f.clone().applyQuaternion(E.o.getWorldQuaternion(q.look.keep[0].clone())), o = E.f.clone(); E.o.getWorldPosition(o); const t = E.f.clone().set(P.x, (P.floor || 0) + (P.z || 0) + 1.1, P.y).sub(o).normalize(); a = (f.angleTo(t) * 180) / Math.PI + v; }
        if (k > 20 && (q.mode === 'home' || q.mode === 'calm')) { P.x = q.e.x + 7; P.y = q.e.y; }
        if (k % 20 === 19 && (q.mode === 'chase' || q.mode === 'watch')) { const w = Math.atan2(28 - q.e.y, 28 - q.e.x) + (k % 3) - 1; P.x = q.e.x + Math.cos(w) * 11; P.y = q.e.y + Math.sin(w) * 11; }      // (you run from it now and then)
        return [q.mode, q.now, hp, q.root.position.y - __dg.WORLD.heightAt(q.e.x, q.e.y), a, d, Object.keys(q.mask)]; }, [i, k]);
      seen.add(s[0]); if (s[0] === 'attack') acts.add(s[1]); if (s[0] === 'chase') gaits.add(s[1]); if (s[0] !== 'calm' && !first) first = s[5]; if (s[4] !== null) off.push(s[4]); s[6].forEach((m) => masks.add(m)); least = Math.min(least, s[2]); low = Math.min(low, s[3]); if (OUT && k % 5 === 4) await shot(`${all[i].id}_${String(k).padStart(3, '0')}`);
    }
    off.sort((a, b) => a - b); const mid = off[off.length >> 1], most = off[Math.floor(off.length * 0.9)];
    say(seen.has('notice') && first > 18, `${all[i].id} sees you from far off`, `${first.toFixed(1)} squares`); say(acts.size >= 4 && least < 100 && low > -0.8, 'it fights with four attacks or more, and hits', `${[...acts].join(' ')}; health down to ${least.toFixed(0)}`);
    say(gaits.size >= 2 && seen.has('hop'), 'it comes in different ways, and hops', `${[...gaits].join(' ')}; ${[...seen].join(' ')}`); say(masks.size >= 4, 'it pulls different faces', [...masks].join(' ')); say(mid < 12 && most < 35, 'its eyes are on you', `${mid && mid.toFixed(1)} degrees off, nine times in ten under ${most && most.toFixed(1)}`);
    const k = `t${i}`, hit = (d) => E(([k, d]) => __dg.view3d.titanHurt(k, d, 0, null), [k, d]), u = () => E((i) => { const q = __dg.view3d.titans().all()[i]; return [q.u.hp, q.mode]; }, i);
    await E((i) => { const q = __dg.view3d.titans().all()[i], P = __dg.P; P.x = q.e.x + 6; P.y = q.e.y; P.hp = 100; P.down = false; }, i); await p.waitForFunction((i) => /^(chase|attack|watch|hop)$/.test(__dg.view3d.titans().all()[i].mode), { timeout: 15000 }, i);
    await hit(62); await sleep(300); const h = await u(); say(h[0] < 100 && h[0] > 60 && h[1] === 'stagger', 'a hard blow makes it stagger', h.join(' ')); await hit(500); await sleep(600); say((await u())[1] === 'die', 'beaten, it falls', (await u()).join(' '));
    await p.waitForFunction((i) => __dg.view3d.titans().all()[i].mode === 'dead', { timeout: 15000 }, i); say(await E((i) => !__dg.view3d.titans().all()[i].root.visible, i), 'and steams away'); await E((i) => { __dg.P.x = 28; __dg.P.y = 30; __dg.P.hp = 100; __dg.view3d.titans().all()[i].t = 44; }, i);
    await p.waitForFunction((i) => __dg.view3d.titans().all()[i].mode === 'calm', { timeout: 15000 }, i); await E(() => { for (const o of __dg.view3d.titans().all()) if (o.mode === 'hold') o.mode = 'calm'; }); say((await u())[0] === 100, 'a while later it is back in its den', (await u()).join(' '));
  }
  // everybody's basic attack reaches one, and nobody's attacks break on it
  for (const id of await E(() => __dg.CHARS.filter((c) => c.model).map((c) => c.id))) {
    await E((id) => __dg.pickChar(__dg.CHARS.find((c) => c.id === id)), id); await p.waitForFunction((id) => { const q = __dg.view3d.person(); return q && q.c.id === id && q.done; }, { timeout: 60000 }, id); await sleep(900);
    await E(() => { const q = __dg.view3d.titans().all()[0], P = __dg.P; q.u.hp = 100; q.mode = 'hold'; P.hp = 100; P.x = q.e.x + 1.9; P.y = q.e.y; __dg.view3d.cam.yaw = Math.atan2(P.x - q.e.x, P.y - q.e.y); __dg.view3d.cam.pitch = 0.16; }); await sleep(400);
    for (const k of ['dgAttack', 'dgAttack', 'dgAttack', 'dgSkill', 'dgPower']) { await E((k) => { const e = document.getElementById(k), o = { bubbles: true, cancelable: true, pointerId: 7, clientX: 5, clientY: 5 }; if (!e.hidden) { e.dispatchEvent(new PointerEvent('pointerdown', o)); setTimeout(() => e.dispatchEvent(new PointerEvent('pointerup', o)), 220); } }, k); await sleep(k === 'dgAttack' ? 750 : 1300); }
    await sleep(900); const hp = await E(() => __dg.view3d.titans().all()[0].u.hp); say(hp < 100, `${id} can hurt it`, `${hp.toFixed(0)} left`);
  }
  for (const where of ['lobby', 'm77']) { await E((w) => __dg.go(w), where); await p.waitForFunction((w) => __dg.place === w, { timeout: 60000 }, where); await sleep(1500); say(await E(() => __dg.view3d.titanList().length === 0 && __dg.view3d.titans().all().every((q) => !q.root.parent)), `none of them in ${where === 'lobby' ? 'the lobby' : 'a custom match'}`); }
  say(!errs.length, 'no script broke', [...new Set(errs)].slice(0, 3).join(' | ') || 'none');
} catch (e) { bad++; console.log('STOPPED', e.message, errs.slice(0, 5)); } finally { await b.close(); }
process.exit(bad ? 1 : 0);
