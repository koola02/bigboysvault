// Wild Adventures: Pokémon as creatures on the map (release 17d; the owner, 22 Nov 2026: "Make Pokémon feel like actual
// creatures inhabiting the game world rather than static sprites following the player").
//
// Size: from the species' real height against the trainer (the trainer's 20 pixels stand for 1.5 m). Small ones on a
// gentle curve, 20 × (height ÷ 1.5 m)^0.66, never under 12 (tiny ones stay easy to see on a phone); release 19h (the
// owner, 23 Nov 2026: "Huge Pokémon still look too small ... Do not reduce the size of tiny Pokémon"): bigger ones on a
// curve much closer to their true size against the trainer, 22 × (height ÷ 1.5 m)^0.92, whichever is larger, up to
// 160 (was 70). Pikachu 12 and Bulbasaur 13 as before; Charizard 25, Snorlax 30, Gyarados 85, Onix 112, Wailord 160.
// The same everywhere: the Buddy, wild Pokémon on the map, other trainers' Pokémon, the town's, yards and the Training
// Center (where `cap` keeps the biggest inside the room).
//
// Pictures: the Pokémon's own idle animation (it breathes, blinks, stirs; from its animated picture, unpacked once by the
// server into a strip of frames: src/wild_web.rs `strip`), drawn at its size, its proportions kept. Seen from behind when
// it walks away. Where there is no animated picture, the still one, cropped.
//
// Movement, from each species' body (its shape, types and ability in the data):
//   walk      legs (upright, four legs, humanoid, armoured, many legs): steps, the two halves of its lower body lifting
//             in turn while the body bobs;
//   fly       wings (and bug wings; Flying types without legs): well above the ground, rising and falling, wings beating;
//   float     Levitate, Ghosts without legs, tentacles: low above the ground, drifting up and down;
//   slither   snakes and serpents: a wave runs along the body as it moves;
//   hop       blobs, balls, fish on land, heads: hops along, squashing as it lands.
// Its shadow stays on the ground under it, smaller and fainter the higher it is. Still, it breathes (and floats or
// hovers). Cheap to draw: a few drawImage calls a Pokémon a frame, every picture fetched once.
(function (root) {
  'use strict';
  const TRAINER = 20, MIN = 12, MAX = 160;
  const FEET = new Set(['upright', 'quadruped', 'humanoid', 'armor', 'legs']);

  function create(o) {
    // o: { species(dex) → record or null, strip(key) → url, still(dex, shiny, back) → url }
    const strips = new Map(), kinds = new Map(), sizes = new Map();

    function size(dex) {
      if (sizes.has(dex)) return sizes.get(dex);
      const s = o.species(dex), m = s && s.height ? s.height / 10 : 0.6;
      const small = TRAINER * Math.pow(m / 1.5, 0.66), big = 22 * Math.pow(m / 1.5, 0.92);
      const v = Math.round(Math.max(MIN, Math.min(MAX, Math.max(small, big))));
      if (s) sizes.set(dex, v); // remembered only once the data is in
      return v;
    }
    function kind(dex) {
      if (kinds.has(dex)) return kinds.get(dex);
      const rec = o.species(dex), s = rec || {}, sh = s.shape || '', t = s.types || [], ab = s.abilities || [];
      let k = 'hop';
      if (sh === 'wings' || sh === 'bug-wings' || (t.includes('flying') && !FEET.has(sh) && sh !== 'fish')) k = 'fly';
      else if (ab.includes('levitate') || (t.includes('ghost') && !FEET.has(sh)) || sh === 'tentacles') k = 'float';
      else if (FEET.has(sh)) k = 'walk';
      else if (sh === 'squiggle') k = 'slither';
      if (rec) kinds.set(dex, k);
      return k;
    }

    // The picture: the animated strip, else the still one cropped.
    function crop(im) {
      const t = document.createElement('canvas'); t.width = im.naturalWidth; t.height = im.naturalHeight;
      const tx = t.getContext('2d'); tx.drawImage(im, 0, 0);
      const d = tx.getImageData(0, 0, t.width, t.height).data;
      let x0 = t.width, y0 = t.height, x1 = -1, y1 = -1;
      for (let y = 0; y < t.height; y++) for (let x = 0; x < t.width; x++) if (d[(y * t.width + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; }
      if (x1 < 0) return null;
      const c = document.createElement('canvas'); c.width = x1 - x0 + 1; c.height = y1 - y0 + 1;
      c.getContext('2d').drawImage(t, x0, y0, c.width, c.height, 0, 0, c.width, c.height);
      return c;
    }
    function still(e, dex, shiny, back) {
      const im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = () => { try { const c = crop(im); if (c) Object.assign(e, { img: c, w: c.width, h: c.height, n: 1, delays: [1000], total: 1000, ready: true }); } catch (_) { /* no picture */ } };
      im.src = o.still(dex, shiny, back);
    }
    function get(dex, shiny, back) {
      const key = `${dex}${back ? 'b' : ''}${shiny ? 's' : ''}`;
      let e = strips.get(key);
      if (e) return e;
      e = { ready: false }; strips.set(key, e);
      if (dex > 1025) { still(e, dex, shiny, back); return e; }
      fetch(o.strip(key), { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((j) => {
        if (!j || !j.n) { still(e, dex, shiny, back); return; }
        const im = new Image();
        im.onload = () => Object.assign(e, { img: im, w: j.w, h: j.h, n: j.n, delays: j.delays, total: j.delays.reduce((a, b) => a + b, 0) || 1000, ready: true });
        im.src = `data:image/png;base64,${j.png}`;
      }).catch(() => still(e, dex, shiny, back));
      return e;
    }

    // Draw a Pokémon standing on tile pixel (x, y) (its feet at the tile's bottom middle). opt: moving, back (walking
    // away), flip (facing right), seed, motion (sleep, swim, hover: a scene's own), hop (a little jump), alpha, cap.
    // Returns false while its picture is still loading.
    function draw(c, dex, shiny, x, y, opt, now) {
      let e = get(dex, shiny, !!opt.back);
      if (!e.ready && opt.back) e = get(dex, shiny, false);
      if (!e.ready) return false;
      const k = opt.motion === 'hover' ? 'fly' : kind(dex);
      const H = Math.min(size(dex), opt.cap || MAX), sc = H / e.h, W = e.w * sc;
      const t = now + (opt.seed || 0), moving = !!opt.moving, sleeping = opt.motion === 'sleep', swim = opt.motion === 'swim';
      let lift = 0, sx = 1, sy = 1, step = 0;
      if (swim) lift = -3 + Math.sin(t / 700) * 1.5;
      else if (k === 'fly') { lift = 12 + Math.sin(t / 240) * 2; sx = 1 + Math.sin(t / 28) * 0.045; }
      else if (k === 'float') lift = 5 + Math.sin(t / 380) * 1.5;
      else if (moving && k === 'hop') { const p = (t % 330) / 330; lift = Math.sin(p * Math.PI) * 3; if (p < 0.08 || p > 0.9) { sy = 0.9; sx = 1.08; } }
      else if (moving && k === 'walk') { step = Math.floor(t / 140) % 2; lift = Math.floor(t / 70) % 2 ? 0.8 : 0; }
      if (sleeping) sy *= 1 + Math.sin(t / 950) * 0.035;
      else if (!moving && k !== 'fly') sy *= 1 + Math.sin(t / 700) * 0.018;   // breathing
      if (opt.hop) lift += 2;
      const fx = x + 8, fy = y + 16, a = opt.alpha == null ? 1 : opt.alpha;
      // The shadow stays on the ground.
      if (!swim) {
        const high = lift > 7;
        c.globalAlpha = a * (high ? 0.15 : 0.24); c.fillStyle = '#000';
        c.beginPath(); c.ellipse(fx, fy - 1, Math.max(4, W * 0.33) * (high ? 0.75 : 1), Math.max(1.3, W * 0.1) * (high ? 0.8 : 1), 0, 0, Math.PI * 2); c.fill();
        c.globalAlpha = 1;
      }
      // Which frame of its idle animation (a sleeping Pokémon keeps still).
      let f = 0;
      if (!sleeping && e.n > 1) { let r = t % e.total; while (f < e.n - 1 && r >= e.delays[f]) { r -= e.delays[f]; f++; } }
      const sxp = f * e.w;
      c.save();
      c.globalAlpha = a;
      c.translate(Math.round(fx), Math.round(fy - lift));
      if (opt.flip) c.scale(-1, 1);
      c.scale(sx, sy);
      // Pixel art stays crisp: enlarged, pixel for pixel; only a picture drawn smaller than it is gets smoothed.
      const dev = (c.getTransform ? Math.abs(c.getTransform().a) : 1) * sc;
      c.imageSmoothingEnabled = dev < 0.98;
      if (swim) { c.beginPath(); c.rect(-W, -H, W * 2, H - 4); c.clip(); }
      if (k === 'walk' && moving) {
        // Steps: the upper body as one, the lower body in two halves lifting in turn.
        const cut = Math.round(e.h * 0.62), legH = e.h - cut, half = Math.floor(e.w / 2), up = 1.4;
        c.drawImage(e.img, sxp, 0, e.w, cut, -W / 2, -H, W, cut * sc + 0.3);
        c.drawImage(e.img, sxp, cut, half, legH, -W / 2, -H + cut * sc - (step ? up : 0), half * sc, legH * sc);
        c.drawImage(e.img, sxp + half, cut, e.w - half, legH, -W / 2 + half * sc, -H + cut * sc - (step ? 0 : up), (e.w - half) * sc, legH * sc);
      } else if (k === 'slither' && moving) {
        // A wave along the body.
        const bands = 4, bh = e.h / bands;
        for (let i = 0; i < bands; i++) c.drawImage(e.img, sxp, i * bh, e.w, bh, -W / 2 + Math.sin(t / 90 + i * 1.3) * 1.6, -H + i * bh * sc, W, bh * sc + 0.4);
      } else c.drawImage(e.img, sxp, 0, e.w, e.h, -W / 2, -H, W, H);
      c.restore();
      c.imageSmoothingEnabled = false;
      if (shiny) { const s = Math.floor(now / 250) % 3; c.fillStyle = '#fff6b0'; c.fillRect(fx - 6 + s * 4, fy - lift - H - 2 + s, 2, 2); c.fillRect(fx + 4 - s * 3, fy - lift - H * 0.6 - s, 1, 1); }
      return true;
    }
    // How tall it stands above its tile's bottom (for marks drawn over it).
    function top(dex, opt = {}) { const k = kind(dex); return Math.min(size(dex), opt.cap || MAX) + (k === 'fly' ? 14 : k === 'float' ? 6 : 0); }

    return { size, kind, draw, top, get };
  }

  root.WAMons = { create, TRAINER, MIN, MAX };
})(typeof window !== 'undefined' ? window : globalThis);
