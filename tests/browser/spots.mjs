// Where the titans are, when, and how far they go (the owner, 14 Dec 2026, with a drawing of the map: two at the start, one at each of two places; from ten minutes on the other two alone; from twenty on all four, two at each; a circle
// round each place outside which they chase nobody, wider at every level), on a local copy of the site. The rule of who is there is the server's too: src/draft_titan.rs.
//
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/spots.mjs http://127.0.0.1:3000 [a folder for pictures]
//
// Needs what smoke.mjs needs; about seven minutes. It sets the admins' titan numbers and puts them back. Ends with code 1 when any check fails.
import puppeteer from 'puppeteer-core';

const BASE = (process.argv[2] || 'http://localhost:3000').replace(/\/+$/, ''), host = new URL(BASE).hostname, OUT = process.argv[3];
if (!/^(localhost|127\.0\.0\.1)$/.test(host)) { console.error('Only for a local copy.'); process.exit(2); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), errs = []; let bad = 0;
const say = (ok, what, got = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${typeof got === 'string' ? got : JSON.stringify(got)}`); };
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
const open = async () => {
  const p = await (await b.createBrowserContext()).newPage(); p.on('pageerror', (e) => errs.push((e.stack || e.message).slice(0, 300))); await p.setCookie({ name: 'marcuru_admin', value: process.env.DRAFT_ADMIN || '', domain: host, path: '/' });
  await p.setViewport({ width: 1000, height: 560 }); await p.goto(`${BASE}/arcade/draft-game?field`); await p.waitForFunction(() => window.__dg && __dg.view3d && __dg.net && __dg.levels && document.getElementById('dg3d').style.visibility !== 'hidden' && __dg.view3d.titans().all().length === 4, { timeout: 150000 });
  await p.evaluate(async () => { const at = (n) => performance.getEntriesByType('resource').map((e) => e.name).find((x) => x.includes(`/static/${n}.js`)); window.M = { titans: await import(at('draft-titans')), tune: await import(at('draft-tune')) }; }); return p;
};
const save = (p, o) => p.evaluate((o) => M.tune.save(o), o), NAMES = ['bigeye', 'snout', 'longhair', 'smiling'];
let last = null;
try {
  const p = last = await open(), E = (f, x) => p.evaluate(f, x), shot = async (n) => { if (OUT) await p.screenshot({ path: `${OUT}/spots_${n}.png` }); };
  if (process.env.ONLY !== 'two') {
  // ---------------------------------------------------------------- who is there, by the clock (held by this check, with this game's own titans)
  await E(() => { const t = __dg.view3d.titans(); window.__war = t.war; t.war = () => {}; t.alone(); Object.assign(__dg.P, { x: 28, y: 140 }); setInterval(() => { if (window.pin) { __dg.P.x = pin[0]; __dg.P.y = pin[1]; __dg.P.push = null; } if (!window.frail) { __dg.P.hp = 100; } }, 15); });
  const up = () => E(() => __dg.view3d.titans().all().filter((q) => !/^(die|dead)$/.test(q.mode) && q.root.visible).map((q) => q.K.id)), seen = () => E(() => __dg.view3d.titans().all().filter((q) => q.root.visible && q.root.parent).map((q) => q.K.id));
  for (const [secs, want] of [[5, 'bigeye,snout'], [590, 'bigeye,snout'], [601, 'longhair,smiling'], [1190, 'longhair,smiling'], [1201, NAMES.join()], [1900, NAMES.join()]]) {
    await E((s) => __war(s, 77), secs); await sleep(600); const now = await up(); if (secs === 601) await shot('leaving'); await sleep(4200); await E((s) => __war(s, 77), secs); say(now.join() === want && (await seen()).join() === want, `at ${(secs / 60).toFixed(1)} minutes`, now.join(', '));
  }
  // ---------------------------------------------------------------- where: one at each place, then two at each; by the battle's number which of them
  const L = await E(async () => { const out = []; for (let seed = 1; seed <= 14; seed++) for (const secs of [5, 605, 1205]) { __war(secs, seed); await new Promise((ok) => setTimeout(ok, 60)); const l = __dg.view3d.titans().all().filter((q) => M.titans.here(+q.k.slice(1), Math.floor(secs / 600))); out.push({ seed, secs, l: l.map((q) => ({ id: q.K.id, side: M.titans.PLACES.findIndex((w) => w[0] === q.place[0]), off: Math.hypot(q.home[0] - q.place[0], q.home[1] - q.place[1]), home: q.home })) }); } return out; });
  const two = (x) => [0, 1].map((s) => x.l.filter((q) => q.side === s)); say(L.every((x) => two(x).every((l) => l.length === (x.secs > 1200 ? 2 : 1))), 'one at each place, from twenty minutes on two', `${L.length} looked at`);
  say(L.every((x) => x.l.every((q) => q.off < 21)), 'all of them by their place', `${Math.max(...L.flatMap((x) => x.l.map((q) => q.off))).toFixed(1)} squares off at most`);
  { const d = L.filter((x) => x.secs > 1200).flatMap((x) => two(x).map(([a, c]) => Math.hypot(a.home[0] - c.home[0], a.home[1] - c.home[1]))); say(Math.min(...d) > 9, 'two at one place stand apart', `${Math.min(...d).toFixed(1)} squares at least`); }
  say(['bigeye', 'longhair'].every((id) => new Set(L.flatMap((x) => x.l.filter((q) => q.id === id).map((q) => q.side))).size === 2), 'which place is whose is another thing in every battle');
  // ---------------------------------------------------------------- its time over while it has somebody in its fist: it lets go first
  await E(() => { window.pin = null; window.frail = true; __war(500, 5); }); await sleep(400);
  const hold = await E(async () => { const nap = (ms) => new Promise((ok) => setTimeout(ok, ms)), q = __dg.view3d.titans().all()[0], P = __dg.P; __dg.view3d.titans().all()[1].mode = 'hold'; let held = false; for (let go = 0; go < 12 && !held; go++) { P.hp = 100; P.down = false; q.e.face = 0; P.x = q.e.x + q.N.clips.devour.reach_m / 1.36; P.y = q.e.y; q.prey = 'me'; q.mode = 'chase'; q.gait = 'run'; q.gaitT = 9; q.hopT = 9; q.mealT = -1; q.hungry = 9; q.rest = 9; for (let k = 0; k < 25 && !held; k++) { await nap(100); held = !!q.meal; } } const hp = P.hp; __war(601, 5); await nap(2500); return { held, seized: !!P.seized, meal: !!q.meal, mode: q.mode, hp: Math.round(hp), after: Math.round(P.hp), down: !!P.down }; });
  say(hold.held && !hold.seized && !hold.meal && /die|dead/.test(hold.mode) && hold.after > 0 && !hold.down, 'it lets go of whoever it holds and leaves', hold); await E(() => { window.frail = false; });
  // ---------------------------------------------------------------- the circle: `d` squares beyond its edge (or inside it) at the level of that moment, how it goes with the `i`-th one for `ms`
  const ring = (secs, i, d, ms, R0 = 0) => E(async ([secs, i, d, ms, R0]) => {
    const nap = (t) => new Promise((ok) => setTimeout(ok, t)), T = __dg.view3d.titans(), q = T.all()[i], W = __dg.WORLD; window.pin = [28, 140]; __war(secs, 9); await nap(500); for (const o of T.all()) if (o !== q && !/die|dead/.test(o.mode)) o.mode = 'hold'; const R = T.roam(), r = R0 || R, way = q.place[0] < 28 ? 1 : -1;
    // the most even way from its place towards the middle of the map
    let best = null; for (let a = -0.9; a <= 0.9; a += 0.1) { const c = way * Math.cos(a), s = Math.sin(a); let w = 0; for (let k = r - 14; k < r + 3; k += 0.5) w = Math.max(w, Math.abs(W.heightAt(q.place[0] + c * k, q.place[1] + s * k) - W.heightAt(q.place[0] + c * (r - 8), q.place[1] + s * (r - 8)))); if (!best || w < best[2]) best = [c, s, w]; }
    const on = (k) => [q.place[0] + best[0] * k, q.place[1] + best[1] * k]; [q.e.x, q.e.y] = on(r - 8); q.mode = 'calm'; q.t = 0; q.wait = 99; q.go = null; q.push = null; q.heed = 0; window.pin = on(r + d); const got = new Set(); let far = 0; const t0 = performance.now(); while (performance.now() - t0 < ms) { await nap(30); q.mealT = 99; q.hungry = 0; got.add(q.mode); far = Math.max(far, Math.hypot(q.e.x - q.place[0], q.e.y - q.place[1])); if (got.has('attack')) break; }
    return { id: q.K.id, R: +R.toFixed(1), far: +far.toFixed(1), modes: [...got].join(' ') };
  }, [secs, i, d, ms, R0]);
  const wide = []; for (const [secs, i] of [[100, 0], [100, 1], [700, 2], [700, 3], [1300, 0], [1300, 3]]) {
    const out = await ring(secs, i, 2, 5000), inn = await ring(secs, i, -2, 12000); wide.push(out.R); say(!/chase|attack/.test(out.modes), `${out.id}, level ${1 + Math.floor(secs / 600)}: nobody 2 squares outside its circle is followed`, out); say(/chase|hop|attack/.test(inn.modes) && inn.far <= inn.R + 0.6, 'inside it they are, and it stays inside', inn);
  }
  say([28.9, 28.9, 34, 34, 40, 40].every((w, i) => Math.abs(w - wide[i]) < 0.1), 'the circle is wider at every level', wide.join(' '));
  { const a = await ring(1300, 1, 2, 9000, 28.9); say(/chase|hop|attack/.test(a.modes), 'who was outside at level 1 is inside at level 3', a); }
  // it is after somebody: they leave the circle, it lets them go and walks home; struck from out there it stays
  { const r = await ring(100, 0, -5, 9000), s = await E(async () => { const nap = (t) => new Promise((ok) => setTimeout(ok, t)), T = __dg.view3d.titans(), q = T.all()[0], R = T.roam(), l = Math.hypot(pin[0] - q.place[0], pin[1] - q.place[1]), c = [(pin[0] - q.place[0]) / l, (pin[1] - q.place[1]) / l], on = (k) => [q.place[0] + c[0] * k, q.place[1] + c[1] * k]; for (let k = 0; k < 400 && q.mode !== 'chase'; k++) { q.mealT = 99; q.hungry = 0; await nap(25); } const was = q.mode; pin = on(R + 3); let far = 0, home = 0; const t0 = performance.now(); while (performance.now() - t0 < 40000) { __war(100, 9); await nap(40); q.mealT = 99; far = Math.max(far, Math.hypot(q.e.x - q.place[0], q.e.y - q.place[1])); if (!home && q.mode === 'home') home = performance.now() - t0; if (home && q.mode === 'calm') break; } const left = Math.hypot(q.e.x - q.home[0], q.e.y - q.home[1]);
      const modes = new Set(); for (let k = 0; k < 60; k++) { q.lastD = -1; __dg.view3d.titanHurt('t0', 1, 0, null); await nap(100); modes.add(q.mode); far = Math.max(far, Math.hypot(q.e.x - q.place[0], q.e.y - q.place[1])); } return { was, home: Math.round(home), far: +far.toFixed(1), R, left: +left.toFixed(1), modes: [...modes].join(' ') }; });
    say(s.was === 'chase' && s.home > 0 && s.home < 6000 && s.far <= s.R + 0.6, 'whoever leaves the circle is let go', s); say(s.left < 4, 'and it walks home', `${s.left} squares from there`); say(!/attack|hop/.test(s.modes), 'struck from outside it roars, and stays', s.modes); }
  // carried beyond it by whatever: back at its edge
  { const r = await E(async () => { const nap = (t) => new Promise((ok) => setTimeout(ok, t)), T = __dg.view3d.titans(), q = T.all()[0], R = T.roam(); q.mode = 'calm'; q.e.x = q.place[0] + (q.place[0] < 28 ? 1 : -1) * (R + 4); q.e.y = q.place[1]; await nap(700); return [Math.hypot(q.e.x - q.place[0], q.e.y - q.place[1]), R]; }); say(r[0] <= r[1] + 0.1, 'it never stands past its circle', r.map((n) => n.toFixed(1)).join(' of ')); }
  // two after the same person don't stand in one another
  { const r = await E(async () => { const nap = (t) => new Promise((ok) => setTimeout(ok, t)), T = __dg.view3d.titans(); __war(1300, 9); await nap(1200); const L = T.all(), q = L[0], o = L.find((z) => z !== q && z.place[0] === q.place[0]); for (const z of L) if (z !== q && z !== o) z.mode = 'hold'; const c = q.place[0] < 28 ? 1 : -1; pin = [q.place[0] + c * 24, q.place[1]]; for (const z of [q, o]) { z.e.x = q.place[0] + c * 12; z.e.y = q.place[1] + (z === q ? 2 : -2); z.mode = 'chase'; z.gait = 'run'; z.gaitT = 2; z.prey = 'me'; z.preyT = 9; } const d = []; for (let k = 0; k < 260; k++) { __war(1300, 9); await nap(40); for (const z of [q, o]) { z.prey = 'me'; z.preyT = 5; z.mealT = 9; } if (k > 25) d.push(Math.hypot(q.e.x - o.e.x, q.e.y - o.e.y)); } d.sort((a, b) => a - b); return { who: o.K.id, want: q.K.wide + o.K.wide, least: +d[0].toFixed(2), low: +d[Math.floor(d.length * 0.1)].toFixed(2) }; }); say(r.low > r.want * 0.6, 'two after the same person keep out of one another', r); await shot('two'); }
  // ---------------------------------------------------------------- the admins' numbers
  await save(p, { 'titan.far1': 27.2, 'titan.mark': 1 }); say(await E(() => { __war(10, 9); return Math.abs(__dg.view3d.titans().roam() - 20) < 0.01; }), 'the admins can set how far (metres)');
  } else await save(p, { 'titan.mark': 1 });
  // ---------------------------------------------------------------- two games, by the server's clock: a level every minute for this
  await p.browserContext().close(); last = null; await sleep(15000);
  const [A, B] = await Promise.all([open(), open()]); last = A; const see = (x) => x.evaluate(() => { const T = __dg.view3d.titans(), w = __dg.war.info().w; return { on: T.together.on, t: T.clock(), all: T.all().map((q) => ({ up: !/^(die|dead)$/.test(q.mode), x: q.e.x, y: q.e.y, home: q.home })), xp: __dg.levels.info().all.map((l) => [l[1], l[2]]).join(' '), kd: w && w.kd.map((k) => k.slice(4, 7).join('/')).join(' ') }; });
  let first = null; for (const [at, want] of [[0, '1100'], [64, '0011'], [124, '1111']]) {
    for (const x of [A, B]) await x.waitForFunction((at) => __dg.view3d.titans().together.on && __dg.view3d.titans().clock() > at, { timeout: 90000, polling: 200 }, at); await sleep(at ? 1500 : 500); const [a, c] = await Promise.all([see(A), see(B)]), who = (s) => s.all.map((q) => +q.up).join(''), off = a.all.map((q, i) => (q.up ? Math.hypot(q.x - c.all[i].x, q.y - c.all[i].y) : 0)), homes = a.all.every((q, i) => Math.hypot(q.home[0] - c.all[i].home[0], q.home[1] - c.all[i].home[1]) < 0.01);
    if (!at && a.t > 58) console.log('     (too slow to open: the first minute is over)'); say(who(a) === want && who(c) === want && Math.max(...off) < 2.5 && homes, `the same ones at the same places in both games, at ${a.t.toFixed(0)} s`, `${who(a)} ${who(c)}, ${Math.max(...off).toFixed(2)} squares between the two at most`); first = first || a; if (at === 64) say(a.xp === first.xp && a.kd === first.kd, 'the two that left gave nobody anything', `${first.xp} | ${a.xp}`);
  }
  if (OUT) await A.screenshot({ path: `${OUT}/spots_both.png` });
  say(!errs.length, 'no script broke', [...new Set(errs)].slice(0, 3).join(' | ') || 'none');
} catch (e) { bad++; console.log('STOPPED', e.message, errs.slice(0, 3)); } finally { try { if (last) await save(last, { 'titan.far1': null, 'titan.mark': null }); } catch (e) { bad++; console.log('FAIL the numbers could not be put back', e.message); } await b.close(); }
console.log(bad ? `${bad} FAILED` : 'ALL GOOD'); process.exit(bad ? 1 : 0);
