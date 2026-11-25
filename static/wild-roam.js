// Wild Adventures: wild Pokémon living on the map (release 19j; the owner, 23 Nov 2026: "Make roaming Pokémon feel like
// actual wildlife. Some should dig underground, some should travel in flocks, some should sprint across the terrain,
// and some should occasionally appear high above the map.")
//
// Only to look at: never battled, never caught, never in anyone's way (the wild Pokémon you battle still come out of the
// grass as before, by the same chances). Each one comes from the encounter list of the place it appears in: never from
// another region, never a Legendary or Mythical Pokémon, never from a secret place, and as often as the list says (a
// Pokémon twice as common there turns up twice as often). On the ground and in flocks only Common, Uncommon and Rare
// ones; the rare sky sightings are the region's big flyers of any rarity but those.
//   on the ground  up to five at a time near the trainer, coming and going out of sight. Each has its own temper: some
//                  wander most of the time, some rest a long while; they walk at their own speed (by their Speed and
//                  weight) and now and then jog. Fast ones (Tauros, Persian, Dodrio, Zebstrika, Luxray ...) sometimes
//                  break into a sprint, speeding up over a few steps and slowing down before they stop. Water Pokémon
//                  swim in the water. Small flyers that don't flock (Butterfree, Beautifly ...) perch, then fly a few
//                  tiles and land again.
//   diggers        Diglett and Dugtrio come up out of the ground (soil thrown up), look about, dig back down and leave
//                  a hole, travel under the ground (a ridge of soil moving along) and come up a little way off;
//                  Sandshrew, Drilbur, Gible, Phanpy and other diggers walk about and now and then dig down and come
//                  up somewhere nearby.
//   flocks         small flying Pokémon (Pidgey, Spearow, Starly, Wingull, Swablu, Murkrow ...) cross the sky together,
//                  spaced apart, in a V, a line or a loose group, changing formation now and then; about one flock in
//                  three flies much higher, smaller with the distance.
//   sky sightings  once in a long while one big flyer of the region, sometimes two (Dragonite, Aerodactyl, Pidgeot,
//                  Skarmory; Salamence, Tropius, Flygon, Togekiss; Braviary, Mandibuzz, Noivern ...), passes high
//                  over the map and flies on out of sight.
//   bats           Zubat, Golbat and Crobat flit about in twos and threes where they live (Verdant Valley's forest;
//                  in a dark cave too, if its list has them).
// Used by static/wild-life.js (`WARoam.create(kit)`); drawn with static/wild-mons.js.
(function (root) {
  'use strict';
  const T = 16;
  const DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const wpick = (a, w = (x) => x.w) => { let s = 0; for (const x of a) s += w(x); let r = Math.random() * s; for (const x of a) { r -= w(x); if (r <= 0) return x; } return a[a.length - 1]; };
  const smooth = (v) => { const q = Math.max(0, Math.min(1, v)); return q * q * (3 - 2 * q); };
  const GROUND_TIERS = new Set(['common', 'uncommon', 'rare']);
  const MAX_ROAMERS = 5;
  // Release 37a (the owner, 25 Nov 2026: "Npc pokemon in region 8 doesnt match the region. The region is described as
  // majestic. Pick the right pokemon. They dont follow the rarity ... way too many"): the Celestial Highlands' Pokémon on the
  // map are majestic kinds only (dragons, regal birds, guardians of the ruins, the elegant and the celestial), each as
  // often as its rarity there says (its weight in the place's list).
  const MAJESTIC = new Set([6, 18, 35, 36, 38, 59, 78, 131, 134, 135, 136, 142, 149, 176, 196, 197, 227, 234, 282, 330, 334, 337, 338, 344, 350, 357, 373, 376, 398, 437,
    445, 448, 468, 470, 471, 475, 521, 561, 579, 609, 612, 623, 628, 635, 637, 655, 663, 700, 706, 715, 784, 823, 887, 899, 936, 937, 956, 973, 998, 1000, 1018]);
  const MAX_ROAMERS_CELESTIAL = 2;

  function create(k) {
    // k: { h (wild-life's hooks: maps, map(), player(), mons, monIcon, ctx, data()), inView(x, y, pad), cam(), ent(spec),
    //      place(e, x, y, dir), stepTo(e, x, y, speed, last), advance(e, dt), drawPoke(c, im, x, y, o, now),
    //      privateTiles(m) }
    const h = k.h, M = h.mons;
    const roamers = [], flocks = [], holes = [];
    let mapNow = '', nextSpawn = 0, nextFlock = 0, nextSky = 0, skyCheck = 0, nextBats = 0;
    const stats = { flocks: 0, bats: 0, sky: 0 }; // how many have flown over (for the page's own checks)

    // ------------------------------------------------------------ the place's own Pokémon
    const info = new Map();
    function place(m) {
      if (info.has(m.id)) return info.get(m.id);
      const D = h.data && h.data();
      if (!D || !D.regions || !D.species || !m.z) return null;
      const zones = new Set();
      for (const row of m.z) for (const z of row) if (z) zones.add(z);
      const byZone = new Map(), all = new Map();
      for (const r of D.regions) for (const a of r.areas) {
        if (!zones.has(a.id) || a.hidden || a.secret) continue;
        const list = [];
        for (const w of a.wild) {
          const sp = D.species[w.p];
          if (!sp || sp.legend || sp.myth || !w.w) continue;
          list.push({ slug: w.p, sp, dex: sp.id, w: w.w, rich: false }); // (release 33a: Common is met everywhere now)
          all.set(w.p, (all.get(w.p) || 0) + w.w);
        }
        byZone.set(a.id, list);
      }
      const v = { byZone, all: [...all].map(([slug, w]) => ({ slug, w, sp: D.species[slug], dex: D.species[slug].id })) };
      info.set(m.id, v);
      return v;
    }
    // How it gets about out here.
    function cat(sp) {
      const st = M.STYLE[sp.id] || {}, kd = M.kind(sp.id), sh = sp.shape || '', ty = sp.types || [];
      if (st.burrow) return 'burrow';
      if (ty.includes('water') && ['fish', 'squiggle', 'tentacles', 'blob', 'ball'].includes(sh)) return 'water'; // Horsea, Staryu, Shellder swim
      if (kd === 'fly') {
        if (st.erratic) return 'bat';
        if (sh === 'wings' && sp.height <= 12 && !st.flutter) return 'flock';
        return sp.height <= 12 ? 'flier' : 'big';
      }
      if (sh === 'fish') return 'water';
      return 'land';
    }
    const skyOk = (sp) => !sp.legend && !sp.myth && sp.tier !== 'shiny_legendary' && sp.height >= 12 && sp.id !== 226 && !(sp.types || []).includes('bug') &&
      (sp.shape === 'wings' || (M.STYLE[sp.id] || {}).takeoff) && !(M.STYLE[sp.id] || {}).erratic;

    // ------------------------------------------------------------ where a roamer may go
    const isWater = (m, x, y) => m.t[y] && m.t[y][x] === 'W';
    function groundOk(m, x, y) {
      if (x < 1 || y < 1 || x >= m.w - 1 || y >= m.h - 1 || !m.walk(x, y)) return false;
      if ('OgNUVe'.includes(m.t[y][x])) return false;
      if (m.npcs.some((n) => (n.x === x && n.y === y) || (n.blocks && n.blocks[0] === x && n.blocks[1] === y))) return false;
      return !k.privateTiles(m).has(`${x},${y}`);
    }
    function tileFor(m, e, x, y) {
      if (x < 1 || y < 1 || x >= m.w - 1 || y >= m.h - 1 || m.z[y][x] !== e.zone) return false;
      if (e.cat === 'water') return isWater(m, x, y);
      if (e.cat === 'flier') return groundOk(m, x, y) || isWater(m, x, y);
      return groundOk(m, x, y);
    }
    function busyTiles(except) {
      const s = new Set();
      for (const e of roamers) if (e !== except && !e.under) s.add(`${e.x},${e.y}`);
      return s;
    }
    // A short way to a tile a few steps off (breadth first, a few hundred tiles at most).
    function routeTo(m, e, min, max) {
      const key = (x, y) => y * m.w + x;
      const prev = new Map([[key(e.x, e.y), -1]]), q = [[e.x, e.y, 0]], far = [];
      const busy = k.taken(m.id, e);
      while (q.length && prev.size < 500) {
        const [x, y, d] = q.shift();
        if (d >= min && d <= max) far.push([x, y]);
        if (d >= max) continue;
        for (const [dx, dy] of DIRS) {
          const nx = x + dx, ny = y + dy, kk = key(nx, ny);
          if (prev.has(kk) || !tileFor(m, e, nx, ny) || busy.has(`${nx},${ny}`)) continue;
          prev.set(kk, key(x, y)); q.push([nx, ny, d + 1]);
        }
      }
      if (!far.length) return null;
      const to = k.freshDest ? k.freshDest(e, far, performance.now()) : pick(far), out = []; // release 19m: not back where it was
      let kk = key(to[0], to[1]);
      while (kk !== key(e.x, e.y)) { out.unshift([kk % m.w, Math.floor(kk / m.w)]); kk = prev.get(kk); }
      return out;
    }

    // ------------------------------------------------------------ on the ground (and in the water)
    function spawnRoamer(m, now) {
      const v = place(m); if (!v) return;
      const P = h.player();
      for (let tries = 0; tries < 40; tries++) {
        const x = P.x + Math.round(rnd(-18, 18)), y = P.y + Math.round(rnd(-14, 14));
        if (x < 1 || y < 1 || x >= m.w - 1 || y >= m.h - 1) continue;
        if (Math.abs(x - P.x) + Math.abs(y - P.y) < 6) continue;
        const list = v.byZone.get(m.z[y][x]); if (!list || !list.length) continue;
        const water = isWater(m, x, y);
        if (!water && !groundOk(m, x, y)) continue;
        const cands = list.filter((c) => {
          if (m.celestial && !MAJESTIC.has(c.dex)) return false; // (release 37a: majestic only, any rarity, by its weight)
          if (!m.celestial && !GROUND_TIERS.has(c.sp.tier) && !(c.rich && (c.sp.tier === 'very_rare' || c.sp.tier === 'ultra_rare'))) return false; // (release 29c: where there is no Common, the rarer ones roam too)
          const ct = cat(c.sp);
          return water ? ct === 'water' : ct === 'land' || ct === 'burrow' || ct === 'flier';
        });
        if (!cands.length) continue;
        const c = wpick(cands), ct = cat(c.sp);
        if (ct !== 'burrow' && k.inView(x, y, 1)) continue; // they come and go out of sight (diggers come up anywhere)
        if (k.taken(m.id, null).has(`${x},${y}`)) continue;
        if (k.spawnCool && k.spawnCool(m.id, x, y, c.dex, now)) continue; // release 19m: not where one just came out
        const g = M.gait(c.dex), spe = (c.sp.stats || [])[5] || 60;
        const walk = Math.max(0.6, Math.min(2.0, 0.7 + spe / 90)) * (g.heavy ? 0.7 : 1);
        const e = k.ent({ mon: c.dex, map: m.id, zone: m.z[y][x], cat: ct, sp: c.sp, walk, temper: Math.random(), state: 'rest', next: now + rnd(800, 4000), stayUntil: now + rnd(60000, 180000), runner: !!(M.STYLE[c.dex] || {}).runner, digs: !!(M.STYLE[c.dex] || {}).digs, dashNext: now + rnd(8000, 25000), digNext: now + rnd(15000, 40000), emerge: null, under: false, perch: ct === 'flier', alt: ct === 'flier' ? 0 : null });
        k.place(e, x, y, pick(['left', 'right']));
        if (k.spawnMark) k.spawnMark(m.id, x, y, c.dex, now);
        if (ct === 'burrow') { e.under = true; e.state = 'under'; e.next = now + rnd(300, 2500); }
        roamers.push(e);
        return;
      }
    }
    function dig(e, m, now) { e.state = 'sink'; e.at = now; e.dur = e.cat === 'burrow' ? 650 : 850; e.emerge = 1; }
    function roamerUpdate(e, m, now, dt) {
      const P = h.player();
      k.advance(e, dt);
      // Gone once it has had its time or the trainer is far off (and it is out of sight).
      const far = Math.abs(e.x - P.x) + Math.abs(e.y - P.y) > 30;
      if ((far || now > e.stayUntil) && !k.inView(e.x, e.y, 2) && !e.moving) { e.gone = true; return; }
      if (e.under && e.travel) {
        // Under the ground: a ridge of soil moves along to where it comes up.
        const q = Math.min(1, (now - e.travel.at) / e.travel.dur);
        e.px = (e.travel.fx + (e.travel.tx - e.travel.fx) * q) * T; e.py = (e.travel.fy + (e.travel.ty - e.travel.fy) * q) * T;
        if (q >= 1) { e.x = e.travel.tx; e.y = e.travel.ty; e.px = e.x * T; e.py = e.y * T; e.travel = null; e.state = 'rise'; e.at = now; e.dur = e.cat === 'burrow' ? 700 : 900; e.under = false; e.emerge = 0; }
        return;
      }
      if (e.state === 'sink' || e.state === 'rise') {
        const q = Math.min(1, (now - e.at) / e.dur);
        e.emerge = e.state === 'sink' ? 1 - smooth(q) : smooth(q);
        if (q < 1) return;
        if (e.state === 'sink') {
          holes.push({ map: m.id, px: e.px, py: e.py, r: Math.max(5, M.size(e.mon) * 0.4), at: now, until: now + rnd(4000, 7000) });
          e.under = true; e.emerge = null; e.state = 'under'; e.next = now + rnd(1200, 5000);
        } else {
          e.emerge = null; e.state = e.cat === 'burrow' ? 'look' : 'rest'; e.next = now + (e.cat === 'burrow' ? rnd(1500, 4500) : rnd(1500, 3000)); e.turns = Math.floor(rnd(1, 4));
        }
        return;
      }
      if (e.state === 'under') {
        if (now < e.next) return;
        // Comes up again a little way off.
        const spots = [];
        for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
          const x = e.x + dx, y = e.y + dy, d = Math.abs(dx) + Math.abs(dy);
          if (d >= 2 && d <= 6 && tileFor(m, e, x, y) && !k.taken(m.id, e).has(`${x},${y}`) && !holes.some((hl) => hl.map === m.id && Math.abs(hl.px / T - x) + Math.abs(hl.py / T - y) < 2)) spots.push([x, y]);
        }
        if (!spots.length) { e.next = now + 1500; return; }
        const [tx, ty] = k.freshDest ? k.freshDest(e, spots, now) : pick(spots); // release 19m: never up the same hole
        e.travel = { fx: e.x, fy: e.y, tx, ty, at: now, dur: (Math.abs(tx - e.x) + Math.abs(ty - e.y)) * rnd(380, 520) };
        e.dir = tx > e.x ? 'right' : tx < e.x ? 'left' : e.dir;
        return;
      }
      if (e.state === 'look') {
        // Diglett and Dugtrio: up out of the ground, looking about, then back down.
        if (now >= e.next) { if (e.turns > 0) { e.turns--; e.dir = e.dir === 'left' ? 'right' : 'left'; e.next = now + rnd(600, 1600); } else dig(e, m, now); }
        return;
      }
      if (e.moving) return;
      if (e.route && e.route.length) {
        // On its way: a sprint speeds up over the first steps and slows over the last ones.
        const [nx, ny] = e.route.shift();
        if (k.taken(m.id, e).has(`${nx},${ny}`)) { e.route = null; e.state = 'rest'; e.next = now + rnd(400, 1200); return; }
        let sp = e.walk * (e.jog ? 1.5 : 1);
        if (e.dash) { const i = e.dash.n - e.route.length - 1, left = e.route.length; sp = e.walk + (e.dash.top - e.walk) * smooth(Math.min((i + 1) / 2.5, 1)) * smooth(Math.min((left + 1) / 2.5, 1)); }
        if (e.cat === 'flier') sp = 2.6;
        k.stepTo(e, nx, ny, sp, !e.route.length);
        if (!e.route.length) { e.dash = null; e.jog = false; }
        return;
      }
      if (e.cat === 'flier' && e.alt > 0 && !e.landing && !e.takeoff) { e.landing = now; }
      if (e.cat === 'flier') {
        // Lands, perches a while, takes off again.
        const A = M.alt(e.mon);
        if (e.landing) { const q = Math.min(1, (now - e.landing) / 700); e.alt = A * (1 - smooth(q)); if (q >= 1) { e.alt = 0; e.landing = 0; e.perch = true; e.next = now + rnd(2500, 8000); } return; }
        if (e.takeoff) { const q = Math.min(1, (now - e.takeoff) / 600); e.alt = A * smooth(q); if (q < 1) return; e.takeoff = 0; e.route = routeTo(m, e, 3, 8); if (!e.route) { e.landing = now; } return; }
      }
      if (now < e.next) {
        if (e.state === 'rest' && Math.random() < dt / (4000 * (M.size(e.mon) > 40 ? 4 : 1))) e.dir = e.dir === 'left' ? 'right' : 'left'; // looking about (big ones seldom turn round)
        return;
      }
      // What next: by its temper, rest a while or go somewhere; a fast one may sprint, a digger may dig.
      if (e.runner && now > e.dashNext && Math.random() < 0.45) {
        const r = routeTo(m, e, 7, 14);
        e.dashNext = now + rnd(12000, 30000);
        if (r) { e.route = r; e.dash = { n: r.length, top: Math.min(7, 4.2 + ((e.sp.stats || [])[5] || 80) / 55) }; e.state = 'go'; return; }
      }
      if (e.digs && now > e.digNext && Math.random() < 0.5) { e.digNext = now + rnd(20000, 50000); dig(e, m, now); return; }
      if (Math.random() < 0.35 + e.temper * 0.4) { e.state = 'rest'; e.next = now + rnd(2000, 6000) * (0.6 + e.temper * 1.6); return; }
      if (e.cat === 'flier') { e.perch = false; e.takeoff = now; e.state = 'go'; return; }
      const r = routeTo(m, e, 1, e.cat === 'water' ? 4 : 5);
      if (r) { e.route = r; e.jog = Math.random() < 0.2; e.state = 'go'; } else e.next = now + rnd(1000, 3000);
    }

    // ------------------------------------------------------------ in the air
    // A formation: where each member flies, behind the leader and to either side.
    function slots(form, n, sp) {
      const out = [];
      for (let i = 0; i < n; i++) {
        if (form === 'v') { const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1; out.push([row * sp * 0.9, i ? side * row * sp * 0.75 : 0]); }
        else if (form === 'line') out.push([i * sp, (i % 2 ? 0.18 : -0.18) * sp * (i ? 1 : 0)]);
        else {
          let s = null;
          for (let tries = 0; tries < 20 && !s; tries++) { const c = [rnd(0, n * 0.55) * sp, rnd(-1.1, 1.1) * sp]; if (out.every((o) => Math.hypot(o[0] - c[0], o[1] - c[1]) > sp * 0.85)) s = c; }
          out.push(i ? s || [i * sp, 0] : [0, 0]);
        }
      }
      return out;
    }
    function launch(m, now, members, o) {
      const cam = k.cam(), fromLeft = Math.random() < 0.5;
      const lead = { x: cam.ox + (fromLeft ? -70 : cam.bw + 70), y: cam.oy + rnd(0.3, 0.95) * cam.bh + o.base * 0.5 };
      const ang = rnd(-0.3, 0.3), speed = o.speed;
      const f = { map: m.id, members, lead, vx: Math.cos(ang) * speed * (fromLeft ? 1 : -1), vy: Math.sin(ang) * speed, born: now, ...o };
      f.form = o.form || pick(['v', 'line', 'loose']); f.formAt = now + rnd(4000, 8000);
      const sl = slots(f.form, members.length, f.spacing);
      members.forEach((mm, i) => { mm.slot = sl[i].slice(); mm.to = sl[i]; mm.seed = Math.random() * 9000; mm.body = { px: lead.x, py: lead.y }; });
      flocks.push(f);
      place2(f, 0);
      return f;
    }
    function place2(f, dt) {
      const sp = Math.hypot(f.vx, f.vy) || 1, ux = f.vx / sp, uy = f.vy / sp;
      for (const mm of f.members) {
        const kq = Math.min(1, dt / 1500);
        mm.slot[0] += (mm.to[0] - mm.slot[0]) * kq; mm.slot[1] += (mm.to[1] - mm.slot[1]) * kq;
        const wob = Math.sin(performance.now() / 700 + mm.seed) * 2;
        mm.body.px = f.lead.x - ux * mm.slot[0] - uy * (mm.slot[1] + wob);
        mm.body.py = f.lead.y - uy * mm.slot[0] + ux * (mm.slot[1] + wob);
      }
    }
    function startFlock(m, now) {
      const v = place(m); if (!v) return;
      const cands = v.all.filter((c) => cat(c.sp) === 'flock' && GROUND_TIERS.has(c.sp.tier));
      if (!cands.length) return;
      const c = wpick(cands), small = c.sp.height <= 5;
      stats.flocks++;
      const n = small ? 3 + Math.floor(rnd(0, 5)) : 2 + Math.floor(rnd(0, 3));
      const high = Math.random() < 0.35, far = high ? rnd(0.55, 0.7) : 1;
      const base = high ? rnd(70, 120) : M.alt(c.dex) + rnd(0, 8);
      launch(m, now, Array.from({ length: n }, () => ({ dex: c.dex })), { kind: 'flock', base, far, high, speed: high ? rnd(34, 48) : rnd(50, 74), spacing: M.size(c.dex) * far * 1.15 + 6 });
    }
    function startSky(m, now, forced) {
      const v = place(m); if (!v) return false;
      let cands = v.all.filter((c) => skyOk(c.sp));
      if (forced) cands = cands.filter((c) => c.dex === forced).concat(cands.length ? [] : []);
      if (!cands.length) return false;
      const c = wpick(cands, (x) => x.sp.height);
      const pair = !forced && Math.random() < 0.25;
      stats.sky++;
      const mem = [{ dex: c.dex }];
      if (pair) mem.push({ dex: Math.random() < 0.6 ? c.dex : wpick(v.all.filter((x) => skyOk(x.sp)), (x) => x.sp.height).dex });
      const base = Math.max(M.alt(c.dex) * 2, 100) + rnd(0, 40);
      launch(m, now, mem, { kind: 'sky', base, far: 0.62, high: true, speed: rnd(44, 64), spacing: M.size(c.dex) * 0.62 * 1.3 + 10, form: 'loose' });
      return true;
    }
    function startBats(m, now) {
      const v = place(m); if (!v) return;
      const cands = v.all.filter((c) => cat(c.sp) === 'bat' && GROUND_TIERS.has(c.sp.tier));
      if (!cands.length) return;
      const c = wpick(cands);
      stats.bats++;
      const f = launch(m, now, Array.from({ length: 2 + Math.floor(rnd(0, 2)) }, () => ({ dex: c.dex })), { kind: 'bats', base: M.alt(c.dex), far: 1, high: false, speed: rnd(30, 45), spacing: M.size(c.dex) + 8, form: 'loose' });
      f.turnAt = now + rnd(800, 2000); f.until = now + rnd(14000, 24000);
    }
    function flockUpdate(f, now, dt) {
      const cam = k.cam();
      if (f.kind === 'bats' && now < f.until && now > f.turnAt) {
        // Bats flit: a new way every second or two, staying round the trainer until they go.
        const P = h.player(), cx = P.px + 8, cy = P.py;
        const ang = Math.atan2(cy - f.lead.y + rnd(-60, 60), cx - f.lead.x + rnd(-80, 80)), sp = rnd(30, 50);
        f.vx = Math.cos(ang) * sp; f.vy = Math.sin(ang) * sp; f.turnAt = now + rnd(700, 1800);
      }
      if (f.kind !== 'bats') f.vy += Math.sin(now / 2600 + f.born) * 0.6 * (dt / 1000) * 10; // a gentle curve
      f.lead.x += (f.vx * dt) / 1000; f.lead.y += (f.vy * dt) / 1000;
      if (now > f.formAt && f.kind === 'flock') { f.form = pick(['v', 'line', 'loose'].filter((x) => x !== f.form)); f.formAt = now + rnd(5000, 9000); const sl = slots(f.form, f.members.length, f.spacing); f.members.forEach((mm, i) => { mm.to = sl[i]; }); }
      place2(f, dt);
      // Gone once it is well past the view (or a long time on).
      const out = f.members.every((mm) => mm.body.px < cam.ox - 120 || mm.body.px > cam.ox + cam.bw + 120 || mm.body.py < cam.oy - 160 || mm.body.py > cam.oy + cam.bh + 240);
      if ((out && now - f.born > 3000) || now - f.born > 70000) f.gone = true;
    }

    // ------------------------------------------------------------ every frame
    function update(dt, now) {
      const m = h.map(), P = h.player();
      if (m.id !== mapNow) { mapNow = m.id; roamers.length = 0; flocks.length = 0; holes.length = 0; nextSpawn = now + 1500; nextFlock = now + rnd(6000, 15000); nextBats = now + rnd(3000, 8000); }
      if ((m.indoor && !m.hall) || !M) return; // (release 29c: in the halls too)
      for (const e of roamers) roamerUpdate(e, m, now, dt);
      for (const f of flocks) flockUpdate(f, now, dt);
      for (let i = roamers.length - 1; i >= 0; i--) if (roamers[i].gone) roamers.splice(i, 1);
      for (let i = flocks.length - 1; i >= 0; i--) if (flocks[i].gone) flocks.splice(i, 1);
      for (let i = holes.length - 1; i >= 0; i--) if (now > holes[i].until) holes.splice(i, 1);
      if (now >= nextSpawn) { nextSpawn = now + (m.celestial ? rnd(9000, 18000) : rnd(2500, 6000)); if (roamers.length < (m.celestial ? MAX_ROAMERS_CELESTIAL : MAX_ROAMERS)) spawnRoamer(m, now); }
      if (m.hall) return; // (release 29c: no flocks under a roof)
      if (m.dark) {
        if (now >= nextBats) { nextBats = now + rnd(12000, 30000); if (flocks.length < 2) startBats(m, now); }
        return;
      }
      if (now >= nextFlock && !m.celestial) { // (release 29b: the Celestial Highlands' sky has its own, static/wild-sky.js)
        nextFlock = now + rnd(18000, 45000);
        if (Math.random() < 0.25 && !flocks.some((f) => f.kind === 'bats')) startBats(m, now);
        else if (Math.random() < 0.8 && flocks.filter((f) => f.kind === 'flock').length < 2) startFlock(m, now);
      }
      // The rare sight of a big flyer high overhead: looked for every half a minute, then not again for a good while.
      if (now >= skyCheck) {
        skyCheck = now + 30000;
        if (now >= nextSky && Math.random() < 0.08 && startSky(m, now)) nextSky = now + rnd(240000, 480000);
      }
      void P;
    }
    function occupied(mapId, except) {
      const s = [];
      for (const e of roamers) if (e !== except && e.map === mapId && !e.under) s.push(`${e.x},${e.y}`);
      return s;
    }
    function push(things, over, ox, oy, now) {
      const m = h.map(), c = h.ctx(), cam = k.cam();
      if (m.indoor && !m.hall) return;
      const vis = (px, py, pad = 48, up = 0) => px - ox > -pad && py - oy > -pad && px - ox < cam.bw + pad && py - oy < cam.bh + pad + up; // `up`: drawn that high above its ground point
      // Holes left by diggers, fading.
      for (const hl of holes) {
        if (hl.map !== m.id || !vis(hl.px, hl.py)) continue;
        const x = hl.px - ox + 8, y = hl.py - oy + 15, a = Math.min(1, (hl.until - now) / 1500);
        things.push({ y: -1e9 + hl.py, draw: () => { c.globalAlpha = 0.8 * a; c.fillStyle = '#7a5631'; c.beginPath(); c.ellipse(x, y, hl.r + 1.5, hl.r * 0.38 + 1, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = '#2a1a0e'; c.beginPath(); c.ellipse(x, y, hl.r * 0.75, hl.r * 0.24, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1; } });
      }
      for (const e of roamers) {
        if (e.map !== m.id || !vis(e.px, e.py, 48, e.alt || 0)) continue;
        const x = e.px - ox, y = e.py - oy;
        if (e.under) {
          // Under the ground: a ridge of soil where it is travelling (nothing while it waits).
          if (!e.travel) continue;
          things.push({ y: -1e9 + e.py + 1, draw: () => {
            c.fillStyle = '#6e4b29'; c.beginPath(); c.ellipse(x + 8, y + 14, 5, 2.2, 0, 0, Math.PI * 2); c.fill();
            c.fillStyle = '#8a6239'; c.beginPath(); c.ellipse(x + 8, y + 13, 3.4, 1.4, 0, 0, Math.PI * 2); c.fill();
            const s = Math.floor(now / 90) % 3; c.fillStyle = '#9b7146'; c.fillRect(x + 4 + s * 3, y + 10 - s, 1, 1); c.fillRect(x + 11 - s * 2, y + 11 - (s % 2), 1, 1);
          } });
          continue;
        }
        const im = h.monIcon(e.mon);
        const high = e.cat === 'flier' && e.alt > 20;
        things.push({ y: high ? 1e7 + e.py : e.py + 15, draw: () => k.drawPoke(c, im, x, y, { moving: e.moving, motion: e.cat === 'water' ? 'swim' : '', seed: e.seed, flip: e.dir === 'right', dir: e.dir, body: e, emerge: e.emerge, alt: e.cat === 'flier' ? e.alt : null, perch: e.cat === 'flier' && e.perch }, now) });
      }
      // Flocks, bats and the big flyers, over everything (they are in the air).
      for (const f of flocks) {
        if (f.map !== m.id) continue;
        for (const mm of f.members) {
          if (!vis(mm.body.px, mm.body.py, 80, f.base + 40)) continue;
          const x = mm.body.px - ox, y = mm.body.py - oy;
          const alt = f.base + Math.sin(now / 900 + mm.seed) * (f.high ? 4 : 2);
          things.push({ y: 1e7 + mm.body.py + (f.high ? 1e6 : 0), draw: () => k.drawPoke(c, h.monIcon(mm.dex), x, y, { motion: 'soar', seed: mm.seed, flip: f.vx > 0, dir: Math.abs(f.vx) >= Math.abs(f.vy) ? (f.vx > 0 ? 'right' : 'left') : (f.vy > 0 ? 'down' : 'up'), body: mm.body, alt, far: f.far, alpha: f.high ? 0.9 : null }, now) }); // far up: smaller, a little hazy
        }
      }
    }

    // For the page's own checks (`?lifetest`): put a Pokémon, a flock or a sighting where the trainer can see it.
    const _test = {
      roamer(dex, x, y, o = {}) {
        const m = h.map(), D = h.data(), sp = Object.values(D.species).find((s) => s.id === dex);
        const e = k.ent(Object.assign({ mon: dex, map: m.id, zone: m.z[y][x], cat: cat(sp), sp, walk: 1.4, temper: 0.2, state: 'rest', next: performance.now() + 1500, stayUntil: performance.now() + 120000, runner: !!(M.STYLE[dex] || {}).runner, digs: !!(M.STYLE[dex] || {}).digs, dashNext: performance.now() + 1000, digNext: performance.now() + 4000, emerge: null, under: false, perch: false, alt: null }, o));
        k.place(e, x, y, 'left'); roamers.push(e); return e;
      },
      flock(dex, high) { const m = h.map(); return launch(m, performance.now(), Array.from({ length: 5 }, () => ({ dex })), { kind: 'flock', base: high ? 100 : M.alt(dex), far: high ? 0.6 : 1, high, speed: 60, spacing: M.size(dex) * (high ? 0.6 : 1) * 1.15 + 6, form: 'v' }); },
      sky(dex) { return startSky(h.map(), performance.now(), dex); },
      bats() { startBats(h.map(), performance.now()); },
      dig(e) { dig(e, h.map(), performance.now()); },
      skyPool: () => { const v = place(h.map()); return v ? v.all.filter((c) => skyOk(c.sp)).map((c) => c.slug) : []; },
      place: (m) => place(m || h.map()),
      cat,
      map: () => h.map(), player: () => h.player(), buddy: () => h.buddy(), mons: () => M,
    };
    return { update, push, occupied, roamers, flocks, holes, stats, _test };
  }

  root.WARoam = { create };
})(typeof window !== 'undefined' ? window : globalThis);
