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
      const sx = hr - hl, sy = hd - hu, light = clamp(-(sx * 0.8 + sy * 0.6), -1, 1);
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
        storm = Math.min(rise, fall);
        if (now > stormEnd) { stormAt = 0; storm = 0; nextStorm = now + rnd(180000, 420000); }
      }
      // Flyers circling the pyramids in view.
      if (now > nextCircle) {
        nextCircle = now + rnd(9000, 20000);
        const near = centres.filter((c) => Math.abs(c.x - (cam.ox + cam.bw / 2)) < cam.bw && Math.abs(c.y - (cam.oy + cam.bh / 2)) < cam.bh);
        if (near.length && circlers.length < 4) {
          const c = pick(near), dex = pick(CIRCLE), n = Math.random() < 0.4 ? 2 + Math.floor(rnd(0, 2)) : 1;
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
      for (const p of puffs) { p.x += p.vx * dt / 1000 + wind * dt / 1000 * 6; p.y += p.vy * dt / 1000; p.vy += 50 * dt / 1000; p.gone = now - p.born > p.life; }
      for (const list of [circlers, peekers, bursts, puffs]) for (let i = list.length - 1; i >= 0; i--) if (list[i].gone) list.splice(i, 1);
      stats.live = [circlers.length, peekers.length, bursts.length, puffs.length, +storm.toFixed(2)];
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
    function test(what) { if (what === 'storm') { stormAt = lastNow - 8000; stormEnd = lastNow + 30000; } if (what === 'burst') nextBurst = 0; if (what === 'peek') nextPeek = 0; if (what === 'circle') nextCircle = 0; return true; }
    return { update, push, over, shade, storm: isStorm, stats, test };
  }

  root.WADesert = { create, dune };
})(window);
