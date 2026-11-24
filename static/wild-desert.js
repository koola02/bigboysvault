// Wild Adventures: the life and weather of the Solstice Desert, Region 7 (release 29c; the owner, 24 Nov 2026: "Massive
// rolling sand dunes ... Sandstorms and drifting sand animations. Heat distortion effects in distant areas ... Pokémon
// hiding beneath sand. Pokémon emerging from underground holes. Flying Pokémon circling pyramids. Desert Pokémon resting
// near oases ... Occasionally appearing large Pokémon that create impressive environmental moments ... Occasional
// sandstorms that temporarily change visibility").
//   the dunes      the sand rises and falls in long dunes: lit on the side facing the sun, shaded in the lee, a bright
//                  crest along each ridge, ripples in the sand (drawn on the sand itself, so it is the ground's shape)
//   drifting sand  the wind blows thin streams of sand along the ground, always, stronger in gusts
//   sandstorms     now and then a storm blows in for a minute or so: the air fills with sand, the far side of the
//                  screen fades, streaks race past, then it clears
//   heat haze      at midday the far half of the view shimmers
//   circling       Mandibuzz, Sigilyph, Flygon and others circle high over the pyramids and the temple
//   peeking        a Sandile's or a Trapinch's head pokes up out of the sand, looks round and sinks back
//   great moments  once in a long while a Steelix, a Sandaconda, a Hippowdon or a Garchomp bursts up out of the sand
//                  in a cloud of it, rears up, and goes back down
// Only to look at: none of them is battled or caught or in the way. Used by static/wild.js: `WADesert.create(kit)`.
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // The dunes' height at a tile: long ridges running across the wind, swelling and narrowing.
  const dune = (x, y) => Math.sin(x * 0.23 + Math.sin(y * 0.11) * 2.2 + y * 0.07) * 1.0 + Math.sin((x + y * 0.6) * 0.09) * 0.7 + Math.sin(y * 0.31 - x * 0.04) * 0.25;

  function create(kit) {
    // kit: { mons, hour(), ctx(), cam(), map() }
    const M = kit.mons;
    let mapId = '', lastNow = 0, wind = 1, gust = 1, gustAt = 0;
    let storm = 0, stormAt = 0, stormEnd = 0, nextStorm = 0;
    const circlers = [], peekers = [], bursts = [], puffs = [];
    let nextPeek = 0, nextBurst = 0, nextCircle = 0, centres = [];
    const stats = { storms: 0, peeks: 0, bursts: 0, circles: 0 };
    const CIRCLE = [630, 629, 561, 330, 227, 628, 142, 715];
    const PEEK = [551, 328, 449, 27, 50, 529];
    const GREAT = [208, 844, 450, 445, 330, 383];

    // ------------------------------------------------------------ the dunes (drawn on each sand tile)
    function shade(c, m, x, y, dx, dy) {
      const h = dune(x, y), hl = dune(x - 1, y), hr = dune(x + 1, y), hu = dune(x, y - 1), hd = dune(x, y + 1);
      const deep = m.z[y] && m.z[y][x] === 'dune_sea' ? 1.5 : 1; // (release 29e: the Golden Dune Sea's dunes the greatest)
      const sx = (hr - hl) * deep, sy = (hd - hu) * deep, light = clamp(-(sx * 0.8 + sy * 0.6), -1, 1);
      c.fillStyle = light > 0 ? `rgba(255,244,210,${(0.24 * light).toFixed(3)})` : `rgba(150,100,50,${(-0.26 * light).toFixed(3)})`;
      c.fillRect(dx, dy, 16, 16);
      // A crest: the top of a ridge, bright, the lee below it darker.
      if (h > hl && h >= hr && h > 0.6) { c.fillStyle = 'rgba(255,248,220,.55)'; c.fillRect(dx, dy + 6, 16, 1); c.fillStyle = 'rgba(160,110,60,.22)'; c.fillRect(dx, dy + 7, 16, 4); }
      // Ripples, curving with the dune.
      c.fillStyle = 'rgba(170,120,70,.18)';
      for (let i = 0; i < 3; i++) { const yy = dy + 3 + i * 5 + Math.round(Math.sin((x * 16 + i * 7) * 0.08 + h) * 1.5); c.fillRect(dx, yy, 16, 1); }
    }

    // ------------------------------------------------------------ where things circle: the pyramids, the temple
    function learn(m) {
      centres = [];
      for (const c of m.circles || []) centres.push(Object.assign({}, c));
      for (const b of m.buildings || []) if (b.kind === 'pyramid' || b.kind === 'dtemple') centres.push({ x: (b.x + b.w / 2) * 16, y: (b.y + b.h / 2) * 16, r: Math.max(60, b.w * 9), h: b.kind === 'pyramid' ? Math.min(150, b.h * 14) : 80 });
      for (const o of m.monuments || []) if (o.k === 'steppyramid' || o.k === 'statue' || o.k === 'obelisk') centres.push({ x: (o.x + o.w / 2) * 16, y: (o.y + o.h / 2) * 16, r: Math.max(50, o.w * 10), h: o.k === 'steppyramid' ? 120 : 90 });
    }
    function sandAt(m, x, y) { const c = m.t[y] && m.t[y][x]; return c === 'S' || c === 'G'; }

    function update(dt, now, m, cam) {
      lastNow = now;
      if (!m || !m.desert) { if (mapId) { circlers.length = peekers.length = bursts.length = puffs.length = 0; mapId = ''; storm = 0; } return; }
      if (m.id !== mapId) { mapId = m.id; learn(m); circlers.length = peekers.length = bursts.length = puffs.length = 0; nextPeek = now + 4000; nextBurst = now + rnd(60000, 120000); nextCircle = now + 2000; nextStorm = now + rnd(90000, 240000); }
      if (now > gustAt) { gust = rnd(0.6, 1.9); gustAt = now + rnd(4000, 12000); }
      wind += (gust - wind) * Math.min(1, dt / 2000);
      // Sandstorms: in, a while, out.
      if (!stormAt && now > nextStorm) { stormAt = now; stormEnd = now + rnd(40000, 75000); stats.storms++; }
      if (stormAt) {
        const rise = clamp((now - stormAt) / 8000, 0, 1), fall = clamp((stormEnd - now) / 9000, 0, 1);
        const P0 = kit.player(), zn = m.z[P0.y] && m.z[P0.y][P0.x];
        const open = { dune_sea: 1, pyramid_valley: 0.75, hidden_temple: 0.6, sunscar_canyon: 0.45, sunspire: 0.3, mirage_oasis: 0.15 }[zn] ?? 0.6; // (release 29e)
        storm += (Math.min(rise, fall) * open - storm) * Math.min(1, dt / 1500);
        if (now > stormEnd) { stormAt = 0; storm = 0; nextStorm = now + rnd(180000, 420000); }
      }
      // Flyers circling the pyramids in view.
      if (now > nextCircle) {
        nextCircle = now + rnd(9000, 20000);
        const near = centres.filter((c) => Math.abs(c.x - (cam.ox + cam.bw / 2)) < cam.bw && Math.abs(c.y - (cam.oy + cam.bh / 2)) < cam.bh);
        if (near.length && circlers.length < 4) {
          const c = pick(near), dex = pick(c.dex || CIRCLE), n = Math.random() < 0.4 ? 2 + Math.floor(rnd(0, 2)) : 1;
          for (let i = 0; i < n; i++) circlers.push({ dex, c, r: c.r + rnd(10, 60), a: rnd(0, TAU) + i * 0.7, dir: Math.random() < 0.5 ? 1 : -1, sp: rnd(0.25, 0.45), alt: c.h + rnd(10, 40) + i * 6, body: { px: 0, py: 0 }, until: now + rnd(30000, 70000), born: now, seed: Math.random() * 9000 });
          stats.circles++;
        }
      }
      for (const f of circlers) {
        f.a += f.dir * f.sp * dt / 1000 * (1 + storm * 0.6);
        const leaving = now > f.until;
        if (leaving) f.r += dt / 1000 * 60;
        f.body.px = f.c.x + Math.cos(f.a) * f.r; f.body.py = f.c.y + Math.sin(f.a) * f.r * 0.55;
        f.gone = leaving && (f.body.px < cam.ox - 200 || f.body.px > cam.ox + cam.bw + 200 || f.body.py < cam.oy - 200 || f.body.py > cam.oy + cam.bh + 260);
      }
      // A head poking up out of the sand near the trainer, now and then.
      if (now > nextPeek) {
        nextPeek = now + rnd(5000, 12000);
        const P = kit.player();
        for (let t = 0; t < 30 && peekers.length < 3; t++) {
          const x = P.x + Math.round(rnd(-7, 7)), y = P.y + Math.round(rnd(-3, 4));
          if (Math.abs(x - P.x) + Math.abs(y - P.y) < 4 || !sandAt(m, x, y) || (m.block && m.block.has(y * m.w + x))) continue;
          peekers.push({ dex: pick(PEEK), x, y, born: now, life: rnd(4500, 8000), seed: Math.random() * 9000, look: Math.random() < 0.5 ? 'left' : 'right', lookAt: now + 1400 });
          for (let i = 0; i < 6; i++) puffs.push({ x: x * 16 + 8 + rnd(-6, 6), y: y * 16 + 14, vx: rnd(-14, 14), vy: rnd(-22, -8), born: now, life: 700 });
          stats.peeks++; break;
        }
      }
      for (const p of peekers) { if (now > p.lookAt) { p.look = p.look === 'left' ? 'right' : 'left'; p.lookAt = now + rnd(900, 1800); } p.gone = now - p.born > p.life; }
      // A great one bursting up out of the sand.
      if (now > nextBurst) {
        nextBurst = now + rnd(120000, 260000);
        const P = kit.player();
        for (let t = 0; t < 40; t++) {
          const x = P.x + (Math.random() < 0.5 ? -1 : 1) * Math.round(rnd(4, 7)), y = P.y + Math.round(rnd(-1, 4));
          if (Math.abs(x - P.x) + Math.abs(y - P.y) < 5 || !sandAt(m, x, y) || !sandAt(m, x + 1, y) || !sandAt(m, x - 1, y)) continue;
          bursts.push({ dex: pick(GREAT), x, y, born: now, seed: Math.random() * 9000, body: { px: x * 16, py: y * 16 } });
          stats.bursts++; break;
        }
      }
      for (const b of bursts) {
        const t = now - b.born;
        if (t < 2600 && Math.random() < dt / 60) for (let i = 0; i < 3; i++) puffs.push({ x: b.x * 16 + 8 + rnd(-24, 24), y: b.y * 16 + 14, vx: rnd(-40, 40), vy: rnd(-60, -20), born: now, life: rnd(900, 1600), big: true });
        b.gone = t > 7200;
      }
      snakesUpdate(m, now, dt); rocksUpdate(m, now); giantsUpdate(m, now, dt, cam); devilsUpdate(m, now, dt, cam);
      for (const p of puffs) { p.x += p.vx * dt / 1000 + wind * dt / 1000 * 6; p.y += p.vy * dt / 1000; p.vy += 50 * dt / 1000; p.gone = now - p.born > p.life; }
      for (const list of [circlers, peekers, bursts, puffs]) for (let i = list.length - 1; i >= 0; i--) if (list[i].gone) list.splice(i, 1);
      stats.live = [circlers.length, peekers.length, bursts.length, puffs.length, +storm.toFixed(2)];
    }

    // ------------------------------------------------------------ release 29e: the desert's own creatures
    // Sandaconda (the owner: "sandacobra that actually slithers or raise from the sand"): it slithers over the dunes in
    // its S-curve, now and then dives into the sand in a spray of it, travels under it (a ridge of sand moving along) and
    // rises again further on.
    const snakes = [], rockies = [], giants = [], devils = [];
    let nextSnake = 0, nextRock = 0, nextGiant = 0, nextDevil = 0;
    const SNAKE = 844, ROCKY = [557, 524, 213, 74, 246, 299], GIANTS = [383, 450, 445, 464, 208, 553, 248];
    const free = (m, x, y) => sandAt(m, x, y) && !(m.block && m.block.has(y * m.w + x));
    function snakesUpdate(m, now, dt) {
      const P = kit.player();
      if (now > nextSnake) {
        nextSnake = now + rnd(9000, 20000);
        if (snakes.length < 2) for (let t = 0; t < 30; t++) {
          const x = P.x + Math.round(rnd(-9, 9)), y = P.y + Math.round(rnd(-5, 5));
          if (Math.abs(x - P.x) + Math.abs(y - P.y) < 5 || !free(m, x, y) || (m.z[y][x] !== 'dune_sea' && m.z[y][x] !== 'pyramid_valley')) continue;
          snakes.push({ x: x * 16, y: y * 16, head: rnd(0, Math.PI * 2), state: 'rise', at: now, e: 0, body: { px: x * 16, py: y * 16 }, seed: Math.random() * 9000, life: now + rnd(40000, 70000) });
          for (let i = 0; i < 8; i++) puffs.push({ x: x * 16 + 8 + rnd(-8, 8), y: y * 16 + 14, vx: rnd(-20, 20), vy: rnd(-30, -10), born: now, life: 800 });
          break;
        }
      }
      for (const s of snakes) {
        const t = now - s.at;
        if (s.state === 'rise') { s.e = Math.min(1, t / 1100); if (t > 1100) { s.state = 'slither'; s.at = now; s.until = now + rnd(6000, 12000); } }
        else if (s.state === 'slither' || s.state === 'under') {
          if (Math.random() < dt / 1800) s.head += rnd(-0.9, 0.9);
          const sp = s.state === 'under' ? 46 : 28, nx = s.x + Math.cos(s.head) * sp * dt / 1000, ny = s.y + Math.sin(s.head) * sp * 0.7 * dt / 1000;
          if (free(m, Math.floor((nx + 8) / 16), Math.floor((ny + 12) / 16))) { s.x = nx; s.y = ny; } else s.head += Math.PI * 0.6;
          if (s.state === 'slither' && now > s.until) { s.state = 'dive'; s.at = now; }
          if (s.state === 'under' && now > s.until) { s.state = 'rise'; s.at = now; for (let i = 0; i < 10; i++) puffs.push({ x: s.x + 8 + rnd(-10, 10), y: s.y + 14, vx: rnd(-24, 24), vy: rnd(-36, -12), born: now, life: 900 }); }
          if (s.state === 'under' && Math.random() < dt / 120) puffs.push({ x: s.x + 8 + rnd(-4, 4), y: s.y + 14, vx: rnd(-8, 8), vy: rnd(-12, -4), born: now, life: 500 });
        } else if (s.state === 'dive') {
          s.e = Math.max(0, 1 - t / 900);
          if (Math.random() < dt / 60) puffs.push({ x: s.x + 8 + rnd(-10, 10), y: s.y + 14, vx: rnd(-20, 20), vy: rnd(-30, -10), born: now, life: 700 });
          if (t > 900) { s.state = now > s.life ? 'gone' : 'under'; s.at = now; s.until = now + rnd(3000, 6000); }
        }
        s.body.px = s.x; s.body.py = s.y;
        s.gone = s.state === 'gone' || Math.abs(s.x / 16 - P.x) > 22 || Math.abs(s.y / 16 - P.y) > 16;
      }
      for (let i = snakes.length - 1; i >= 0; i--) if (snakes[i].gone) snakes.splice(i, 1);
    }
    // Pokémon hiding in the rocks: a head looking out from behind a boulder or a cliff, then gone again.
    function rocksUpdate(m, now) {
      const P = kit.player();
      if (now > nextRock) {
        nextRock = now + rnd(7000, 15000);
        const spots = [];
        for (const p of m.props || []) if (p.k === 'rocks' && Math.abs(p.x - P.x) < 9 && Math.abs(p.y - P.y) < 5) spots.push([p.x, p.y + 1]);
        for (let y = P.y - 5; y <= P.y + 5; y++) for (let x = P.x - 9; x <= P.x + 9; x++) if (m.t[y] && m.t[y][x] === 'M' && m.t[y + 1] && WALKISH.has(m.t[y + 1][x]) && (x * 7 + y) % 5 === 0) spots.push([x, y + 1]);
        const s = spots.length ? pick(spots) : null;
        if (s && rockies.length < 2 && !(s[0] === P.x && s[1] === P.y)) rockies.push({ dex: pick(ROCKY), x: s[0], y: s[1], born: now, life: rnd(4500, 7500), look: Math.random() < 0.5 ? 'left' : 'right', lookAt: now + 1300, seed: Math.random() * 9000 });
      }
      for (const r of rockies) { if (now > r.lookAt) { r.look = r.look === 'left' ? 'right' : 'left'; r.lookAt = now + rnd(900, 1600); } r.gone = now - r.born > r.life; }
      for (let i = rockies.length - 1; i >= 0; i--) if (rockies[i].gone) rockies.splice(i, 1);
    }
    const WALKISH = new Set(['S', 'G', 'P', 'T', 'L']);
    // A great one in the distance: crossing the far side of the view slowly, small with the distance, hazy.
    function giantsUpdate(m, now, dt, cam) {
      const P = kit.player(), zn = m.z[P.y] && m.z[P.y][P.x];
      if (now > nextGiant) {
        nextGiant = now + rnd(150000, 300000);
        if (!giants.length && zn !== 'sunspire') { const fromLeft = Math.random() < 0.5; giants.push({ dex: pick(GIANTS), x: cam.ox + (fromLeft ? -80 : cam.bw + 80), y: cam.oy + rnd(14, 34), vx: (fromLeft ? 1 : -1) * rnd(12, 18), body: { px: 0, py: 0 }, born: now, seed: Math.random() * 9000 }); stats.giants = (stats.giants || 0) + 1; }
      }
      for (const g of giants) { g.x += g.vx * dt / 1000; g.body.px = g.x; g.body.py = g.y; g.gone = now - g.born > 60000 || g.x < cam.ox - 200 || g.x > cam.ox + cam.bw + 200; }
      for (let i = giants.length - 1; i >= 0; i--) if (giants[i].gone) giants.splice(i, 1);
    }
    // Dust devils: little whirlwinds of sand wandering over the open dunes.
    function devilsUpdate(m, now, dt, cam) {
      const P = kit.player(), zn = m.z[P.y] && m.z[P.y][P.x];
      if (now > nextDevil) { nextDevil = now + rnd(12000, 30000); if (devils.length < 2 && (zn === 'dune_sea' || zn === 'pyramid_valley')) devils.push({ x: cam.ox + rnd(0.1, 0.9) * cam.bw, y: cam.oy + rnd(0.2, 0.9) * cam.bh, vx: rnd(-14, 14) + wind * 6, vy: rnd(-6, 6), born: now, life: rnd(8000, 14000), h: rnd(22, 38) }); }
      for (const d of devils) { d.x += d.vx * dt / 1000; d.y += d.vy * dt / 1000; if (Math.random() < dt / 1500) d.vx += rnd(-6, 6); d.gone = now - d.born > d.life; }
      for (let i = devils.length - 1; i >= 0; i--) if (devils[i].gone) devils.splice(i, 1);
    }

    // ------------------------------------------------------------ drawing
    function push(things, m, ox, oy, W, H, now) {
      if (!mapId) return;
      const c = () => kit.ctx();
      for (const f of circlers) {
        const x = f.body.px - ox, y = f.body.py - oy;
        if (x < -120 || y < -40 || x > W + 120 || y > H + f.alt + 80) continue;
        const ang = f.a + f.dir * Math.PI / 2, cx = Math.cos(ang), cy = Math.sin(ang);
        const dir = Math.abs(cx) >= Math.abs(cy) * 0.8 ? (cx > 0 ? 'right' : 'left') : cy > 0 ? 'down' : 'up';
        things.push({ y: 1e7 + f.body.py, draw: () => M.draw(c(), f.dex, false, x - 8, y - 16, { motion: 'soar', dir, flip: dir === 'right', back: dir === 'up', seed: f.seed, alt: f.alt, body: f.body, far: 0.85 }, now) });
      }
      for (const p of peekers) {
        const x = p.x * 16 - ox, y = p.y * 16 - oy, t = now - p.born, k = Math.min(1, t / 600, (p.life - t) / 700);
        if (x < -40 || y < -40 || x > W + 40 || y > H + 40) continue;
        things.push({ y: p.y * 16 + 15, draw: () => M.draw(c(), p.dex, false, x, y, { emerge: clamp(k, 0, 1) * 0.42, dir: p.look, flip: p.look === 'right', seed: p.seed }, now) });
      }
      for (const b of bursts) {
        const x = b.x * 16 - ox, y = b.y * 16 - oy, t = now - b.born;
        if (x < -120 || y < -60 || x > W + 120 || y > H + 160) continue;
        // up fast, rearing, a pause, back down
        const e = t < 1400 ? Math.sin((t / 1400) * Math.PI / 2) : t < 5200 ? 1 : Math.max(0, 1 - (t - 5200) / 1800);
        const rear = t > 1400 && t < 5200 ? Math.sin((t - 1400) / 3800 * Math.PI) * 6 : 0;
        things.push({ y: b.y * 16 + 15, draw: () => { const g = c(); g.save(); g.translate(0, -rear); M.draw(g, b.dex, false, x, y, { emerge: e, seed: b.seed, far: 1.15, cap: 150 }, now); g.restore(); } });
      }
      for (const s of snakes) {
        const x = s.x - ox, y = s.y - oy;
        if (x < -80 || y < -60 || x > W + 80 || y > H + 60) continue;
        if (s.state === 'under') { things.push({ y: s.y + 13, draw: () => { const g = c(); g.fillStyle = 'rgba(200,160,100,.6)'; for (let i = 0; i < 5; i++) { const bx = x + 8 - Math.cos(s.head) * i * 5, by = y + 14 - Math.sin(s.head) * i * 3.5; g.beginPath(); g.ellipse(bx, by, 4 - i * 0.5, 2 - i * 0.2, 0, Math.PI, 0); g.fill(); } } }); continue; }
        const cx = Math.cos(s.head), dir = Math.abs(cx) > 0.5 ? (cx > 0 ? 'right' : 'left') : Math.sin(s.head) > 0 ? 'down' : 'up';
        things.push({ y: s.y + 15, draw: () => M.draw(c(), SNAKE, false, x, y, { body: s.body, moving: s.state === 'slither', dir, flip: dir === 'right', back: dir === 'up', seed: s.seed, emerge: s.e < 1 ? s.e : undefined }, now) });
      }
      for (const r of rockies) {
        const x = r.x * 16 - ox, y = r.y * 16 - oy, t = now - r.born, k = Math.min(1, t / 500, (r.life - t) / 600);
        if (x < -40 || y < -40 || x > W + 40 || y > H + 40) continue;
        things.push({ y: r.y * 16 - 1, draw: () => M.draw(c(), r.dex, false, x, y - 4, { emerge: clamp(k, 0, 1) * 0.55, dir: r.look, flip: r.look === 'right', seed: r.seed }, now) });
      }
      for (const d of devils) {
        const x = d.x - ox, y = d.y - oy, q = Math.min(1, (now - d.born) / 1500, (d.life - (now - d.born)) / 1500);
        if (x < -40 || y < -60 || x > W + 40 || y > H + 20) continue;
        things.push({ y: d.y + 1e6, draw: () => { const g = c(); for (let i = 0; i < 18; i++) { const k = i / 18, a = now / 90 + i * 1.3, rr = 3 + k * 9; g.globalAlpha = 0.45 * q * (1 - k * 0.5); g.fillStyle = i % 3 ? '#e2c38a' : '#f0d6a0'; g.fillRect(Math.round(x + Math.cos(a) * rr), Math.round(y - k * d.h + Math.sin(a) * rr * 0.3), 2, 1); } g.globalAlpha = 0.18 * q; g.fillStyle = '#c8a070'; g.beginPath(); g.ellipse(x, y + 1, 8, 2.5, 0, 0, TAU); g.fill(); g.globalAlpha = 1; } });
      }
      for (const p of puffs) {
        const x = p.x - ox, y = p.y - oy, q = (now - p.born) / p.life;
        things.push({ y: p.y + 2, draw: () => { const g = c(); g.globalAlpha = Math.max(0, 0.6 * (1 - q)); g.fillStyle = '#e2c38a'; g.beginPath(); g.arc(x, y, (p.big ? 4 : 2) + q * (p.big ? 9 : 4), 0, TAU); g.fill(); g.globalAlpha = 1; } });
      }
    }
    function over(g, m, ox, oy, W, H, now) {
      if (!mapId) return;
      const hr = kit.hour(), day = hr > 9 && hr < 17;
      // Heat haze over the far half at midday: thin bands of hot air rippling across it, stronger the higher it is.
      if (day && !storm) {
        const k = clamp(1 - Math.abs(13 - hr) / 4, 0, 1);
        for (let y = 0; y < H * 0.42; y += 3) {
          const fade = 1 - y / (H * 0.42), a = k * fade * (0.05 + 0.05 * Math.sin(now / 170 + y * 0.45));
          if (a <= 0.004) continue;
          g.fillStyle = `rgba(255,246,220,${a.toFixed(3)})`; g.fillRect(Math.sin(now / 260 + y * 0.3) * 3, y, W, 1);
        }
      }
      // A great one in the distance, small and hazy, crossing slowly.
      for (const gi of giants) {
        const x = gi.x - ox, y = gi.y - oy;
        if (x < -120 || x > W + 120) continue;
        g.save(); g.globalAlpha = 0.55;
        M.draw(g, gi.dex, false, x, y, { body: gi.body, moving: true, dir: gi.vx > 0 ? 'right' : 'left', flip: gi.vx > 0, far: 0.55, noShadow: true, seed: gi.seed }, now);
        g.fillStyle = 'rgba(240,214,170,.35)'; g.fillRect(x - 40, y - 60, 100, 80);
        g.restore();
      }
      // Sand drifting along the ground.
      const n = 26 + Math.round(storm * 90);
      for (let i = 0; i < n; i++) {
        const sp = (40 + (i % 7) * 12) * (0.7 + wind * 0.5) * (1 + storm * 2.5);
        const x = ((i * 97.3 + now * sp / 1000 - ox * 1.0) % (W + 60) + W + 60) % (W + 60) - 30;
        const y = ((i * 53.9 + Math.sin(now / 900 + i) * 6 + now * storm * 0.02 - oy) % (H + 20) + H + 20) % (H + 20) - 10;
        g.fillStyle = storm > 0.2 ? 'rgba(226,196,140,.75)' : 'rgba(240,214,160,.5)';
        g.fillRect(Math.round(x), Math.round(y), 4 + Math.round(storm * 10) + (i % 3), 1);
      }
      // The storm itself: the air full of sand, the far side of the screen fading.
      if (storm > 0) {
        g.fillStyle = `rgba(214,176,112,${(0.42 * storm).toFixed(3)})`; g.fillRect(0, 0, W, H);
        const P = kit.player(), cx = P.px + 8 - ox, cy = P.py + 4 - oy;
        const v = g.createRadialGradient(cx, cy, 30, cx, cy, Math.hypot(W, H) * 0.55); v.addColorStop(0, 'rgba(200,160,100,0)'); v.addColorStop(1, `rgba(190,148,90,${(0.6 * storm).toFixed(3)})`);
        g.fillStyle = v; g.fillRect(0, 0, W, H);
        for (let i = 0; i < 6; i++) { const yy = ((i * 71 + now / 12) % (H + 40)) - 20, ww = W * 0.6; const gr = g.createLinearGradient(0, yy, 0, yy + 24); gr.addColorStop(0, 'rgba(230,200,140,0)'); gr.addColorStop(0.5, `rgba(230,200,140,${(0.25 * storm).toFixed(3)})`); gr.addColorStop(1, 'rgba(230,200,140,0)'); g.fillStyle = gr; g.fillRect(((now / 3 + i * 210) % (W + ww)) - ww, yy, ww, 24); }
      }
    }
    const isStorm = () => storm;
    function test(what) { if (what === 'snake') nextSnake = 0; if (what === 'rock') nextRock = 0; if (what === 'giant') nextGiant = 0; if (what === 'devil') nextDevil = 0; if (what === 'storm') { stormAt = lastNow - 8000; stormEnd = lastNow + 30000; } if (what === 'burst') nextBurst = 0; if (what === 'peek') nextPeek = 0; if (what === 'circle') nextCircle = 0; return true; }
    return { update, push, over, shade, storm: isStorm, stats, test };
  }

  root.WADesert = { create, dune };
})(window);
