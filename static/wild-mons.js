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
// Movement (release 19j; the owner, 23 Nov 2026: "Every Pokémon must move according to its actual anatomy and species
// characteristics ... Animate the actual body parts responsible for their movement"). The picture is cut into the parts
// that move it, and each part moves on its own; nothing is stretched out of shape.
//   two legs     the lower body in two halves stepping in turn, the body rising between steps; running leans forward,
//                small ones run with quick little bounds; Doduo and Dodrio bob their heads; Kangaskhan bounces;
//   four legs    the lower body in four columns (front legs on the side it faces, back legs behind): a walk lifts one
//                leg after another, a trot lifts the diagonal pairs together, a gallop the front pair then the back
//                pair while the body pitches and stretches (Arcanine, Rapidash, Ponyta, Zebstrika ...);
//   many legs    six columns lifting one after another in a ripple (Spinarak, Scolipede, Caterpie ...);
//   snakes       the body cut into bands from the head down, an S-wave running from the head to the tail, each band a
//                little behind the one above; turning, the head turns first and the body curls round after it; Onix and
//                Steelix grind along with their segments lifting and dust behind; Gyarados and Milotic swim with it in
//                water (Gyarados hard and fast, Milotic slow and graceful); Dragonair hovers while it waves; Rayquaza flies;
//   fish         in water, the body cut into columns, the tail end sweeping; out of water, they hop as before;
//   crawlers     blobs and arms (Grimer, Geodude): the body pulls and gathers like an inchworm;
//   flying       wings beating as before, now at a height that suits it: small birds low (Pidgey), bigger ones higher
//                (Pidgeot), big ones well up (Charizard, Dragonite, Salamence), huge ones very high (Lugia, Rayquaza);
//                big wings beat slower and glide between beats; it banks into turns; butterflies flutter all the time;
//                Zubat and Golbat flit about; Scyther and Scizor walk quickly with wing-assisted hops; Charizard,
//                Dragonite, Salamence and Tropius walk, hop on their wings now and then, and take to the air when they
//                go fast;
//   floating     drifting up and down as before, leaning the way it goes;
//   diggers      Diglett and Dugtrio stand in the ground with a ring of soil and travel under it (only their heads show,
//                soil thrown up); `emerge` raises them out of a hole (Dugtrio's three heads one after another).
// Speeds: the legs keep time with the ground the Pokémon actually covers (no sliding feet), and the gait follows the speed
// against its own size: a walk, a run, then a sprint or gallop. Heavy ones (Snorlax, Machamp, Golem ...) take slow, heavy
// steps that shake a little dust up, the body swaying with each one; small ones are quick and light.
// Turning takes a moment (longer for big ones): the picture turns through, the head first. Starting and stopping ease in
// and out. A Pokémon drawn without its `body` (the thing that moves it) gets the simple movement it had before.
// Its shadow stays on the ground under it, smaller and fainter the higher it is. Still, it breathes (and floats or
// hovers). Cheap to draw: a handful of drawImage calls a Pokémon a frame, every picture fetched once.
(function (root) {
  'use strict';
  const TRAINER = 20, MIN = 12, MAX = 160;
  const FEET = new Set(['upright', 'quadruped', 'humanoid', 'armor', 'legs']);
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const pulse = (v) => clamp((v - 0.25) / 0.75, 0, 1); // the lifting part of a leg's cycle

  // Species whose body alone doesn't tell how they move (National Dex numbers).
  const STYLE = {};
  const give = (list, s) => list.forEach((n) => { STYLE[n] = Object.assign(STYLE[n] || {}, s); });
  give([130], { serpent: 'mighty' });                 // Gyarados
  give([350], { serpent: 'grace' });                  // Milotic
  give([95, 208], { serpent: 'heavy', heavy: true }); // Onix, Steelix
  give([148], { serpent: 'hover' });                  // Dragonair
  give([384], { serpent: 'sky' });                    // Rayquaza
  give([50, 51], { burrow: true });                   // Diglett, Dugtrio
  give([51], { heads: 3 });
  give([27, 28, 529, 530, 551, 552, 553, 443, 444, 445, 328, 290, 449, 450, 231, 232, 111, 194, 220], { digs: true });
  give([123, 212], { wingHop: true, quick: true });   // Scyther, Scizor
  give([6, 149, 373, 357], { takeoff: true, wingHop: true }); // Charizard, Dragonite, Salamence, Tropius
  give([115], { bounce: true });                      // Kangaskhan
  give([545, 168, 167], { quick: true });             // Scolipede, Ariados, Spinarak
  give([41, 42, 169], { erratic: true });             // Zubat, Golbat, Crobat
  give([12, 666, 267, 269, 49, 414, 284, 637, 15, 193, 291, 469], { flutter: true });
  give([84, 85], { runner: true, headBob: true });    // Doduo, Dodrio
  give([77, 78, 58, 59, 522, 523, 128, 53, 310, 262, 405, 359, 264, 448, 162, 244, 243, 245], { runner: true });
  give([68, 143, 76, 75, 450, 464, 112, 248, 289], { heavy: true });

  function create(o) {
    // o: { species(dex) → record or null, strip(key) → url, still(dex, shiny, back) → url }
    const strips = new Map(), kinds = new Map(), sizes = new Map(), gaits = new Map();

    // Release 28e: a Mega, Primal or regional form moves as its kind does (Mega Charizard X takes off as Charizard does).
    function styleOf(dex) { const s = o.species(dex); return STYLE[dex] || (s && s.num && STYLE[s.num]) || {}; }
    function size(dex) {
      if (sizes.has(dex)) return sizes.get(dex);
      const s = o.species(dex), m = s && s.height ? s.height / 10 : 0.6;
      const small = TRAINER * Math.pow(m / 1.5, 0.66), big = 22 * Math.pow(m / 1.5, 0.92);
      const v = Math.round(Math.max(MIN, Math.min(MAX, Math.max(small, big))));
      if (s) sizes.set(dex, v); // remembered only once the data is in
      return v;
    }
    // The broad way it gets about: fly, float, walk, slither or hop.
    function kind(dex) {
      if (kinds.has(dex)) return kinds.get(dex);
      const rec = o.species(dex), s = rec || {}, sh = s.shape || '', t = s.types || [], ab = s.abilities || [], st = styleOf(dex);
      let k = 'hop';
      if (st.serpent === 'sky') k = 'fly';
      else if (sh === 'squiggle') k = 'slither';
      else if (sh === 'wings' || sh === 'bug-wings' || (t.includes('flying') && !FEET.has(sh) && sh !== 'fish')) k = 'fly';
      else if (ab.includes('levitate') || (t.includes('ghost') && !FEET.has(sh)) || sh === 'tentacles') k = 'float';
      else if (FEET.has(sh)) k = 'walk';
      if (st.wingHop && st.quick) k = 'walk'; // Scyther and Scizor go on foot, their wings helping
      if (rec) kinds.set(dex, k);
      return k;
    }
    // Its body in detail: which parts move it, and how heavy or light it is.
    function gait(dex) {
      if (gaits.has(dex)) return gaits.get(dex);
      const rec = o.species(dex), s = rec || {}, sh = s.shape || '', st = styleOf(dex), k = kind(dex);
      const H = size(dex), kg = (s.weight || 100) / 10;
      let body = 'whole';
      if (st.burrow) body = 'burrow';
      else if (st.serpent || k === 'slither') body = 'serpent';
      else if (k === 'walk') body = sh === 'quadruped' ? 'quad' : sh === 'armor' ? 'multi' : 'biped';
      else if (sh === 'fish') body = 'fish';
      else if (k === 'hop' && (sh === 'blob' || sh === 'arms')) body = 'crawl';
      const g = { body, k, st, H, heavy: !!st.heavy || kg >= 200 || H >= 50, light: H <= 14 && kg < 30, legend: !!(s.legend || s.myth), dragon: (s.types || []).includes('dragon'), types: s.types || [] };
      if (rec) gaits.set(dex, g);
      return g;
    }
    // How high it flies (release 19j, the owner: "Small flying Pokémon should generally fly closer to the ground ...
    // Large flying Pokémon should fly significantly higher. Massive flying Pokémon should fly at an even greater
    // altitude"): by its real height, then higher for heavy ones, dragons and legends. Pidgey 10, Pidgeot 22,
    // Charizard 42, Salamence 42, Dragonite 54, Lugia 64, Rayquaza 90. Indoors (a room's `cap`) it keeps to 12.
    function alt(dex, opt = {}) {
      const s = o.species(dex) || {}, m = s.height ? s.height / 10 : 0.6, st = styleOf(dex), kg = (s.weight || 100) / 10;
      let a = m < 0.5 ? 10 : m < 1.0 ? 14 : m < 1.6 ? 22 : m < 3 ? 34 : m < 6 ? 48 : 62;
      if (kg >= 80) a += 8;
      if ((s.types || []).includes('dragon')) a += 12;
      if (s.legend || s.myth) a += 8;
      if (st.flutter) a = Math.min(a, 16);
      if (st.erratic) a = Math.min(a, 18);
      a = Math.min(a, 90);
      if (opt.cap) a = Math.min(a, 12);
      return a;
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

    // Where a Pokémon's head and neck are in its picture (release 20c), for its winter clothes: the top of the picture,
    // the middle of its highest part, and how wide it is a third of the way down.
    function fit(e) {
      if (e.fit !== undefined) return e.fit;
      e.fit = null;
      try {
        const cv = document.createElement('canvas'); cv.width = e.w; cv.height = e.h;
        const g2 = cv.getContext('2d'); g2.drawImage(e.img, 0, 0, e.w, e.h, 0, 0, e.w, e.h);
        const d = g2.getImageData(0, 0, e.w, e.h).data, solid = (x, y) => d[(y * e.w + x) * 4 + 3] > 40;
        let top = -1; for (let y = 0; y < e.h && top < 0; y++) for (let x = 0; x < e.w; x++) if (solid(x, y)) { top = y; break; }
        if (top < 0) return null;
        const span = (y) => { let a1 = -1, b1 = -1; for (let x = 0; x < e.w; x++) if (solid(x, y)) { if (a1 < 0) a1 = x; b1 = x; } return a1 < 0 ? null : [a1, b1]; };
        const hy = Math.min(e.h - 1, top + Math.max(2, Math.round((e.h - top) * 0.1))), hs = span(hy) || [0, e.w - 1];
        const ny = Math.min(e.h - 1, top + Math.round((e.h - top) * 0.38)), ns = span(ny) || hs;
        e.fit = { top, hx: (hs[0] + hs[1]) / 2, hw: hs[1] - hs[0] + 1, ny, nx: (ns[0] + ns[1]) / 2, nw: ns[1] - ns[0] + 1 };
      } catch (_) { /* no clothes then */ }
      return e.fit;
    }
    // A serpent's pieces (release 20b): its head (the top of the picture), a piece of its body (the middle) and its tail
    // (the bottom), each cut to where the picture is solid, for laying it out head first.
    function pieces(e) {
      if (e.pieces !== undefined) return e.pieces;
      e.pieces = null;
      try {
        const cv = document.createElement('canvas'); cv.width = e.w; cv.height = e.h;
        const g2 = cv.getContext('2d'); g2.drawImage(e.img, 0, 0, e.w, e.h, 0, 0, e.w, e.h);
        const d = g2.getImageData(0, 0, e.w, e.h).data;
        const cut = (y0, y1) => { let a1 = e.w, b1 = -1, c1 = e.h, d1 = -1; for (let y = y0; y < y1; y++) for (let x = 0; x < e.w; x++) if (d[(y * e.w + x) * 4 + 3] > 30) { if (x < a1) a1 = x; if (x > b1) b1 = x; if (y < c1) c1 = y; if (y > d1) d1 = y; } return b1 < 0 ? null : { x: a1, y: c1, w: b1 - a1 + 1, h: d1 - c1 + 1 }; };
        const head = cut(0, Math.round(e.h * 0.4)), seg = cut(Math.round(e.h * 0.48), Math.round(e.h * 0.64)), tail = cut(Math.round(e.h * 0.8), e.h);
        if (head && seg && tail) { seg.w = Math.min(seg.w, Math.round(seg.h * 1.6)); seg.x += 0; e.pieces = { head, seg, tail }; }
      } catch (_) { /* no pieces: the serpent keeps its own pose */ }
      return e.pieces;
    }

    // ------------------------------------------------------------ what each moving body remembers between frames
    // Kept beside the body (the person, the Buddy, a wild Pokémon ...) without touching it: how fast it really goes,
    // where its legs are in their cycle, which way it was facing and when it turned, whether it is up in the air, and a
    // few specks of dust, soil or embers.
    const memory = new WeakMap();
    function memo(b, now, opt, g) {
      let s = memory.get(b);
      if (!s) {
        s = { px: b.px, py: b.py, t: now, dt: 0, moved: 0, v: 0, vx: 0, ph: Math.random(), flip: !!opt.flip, turnAt: -1e9, from: opt.flip ? -1 : 1, air: 0, fast: 0, slow: 0, hopAt: -1e9, nextHop: now + 4000 + Math.random() * 9000, parts: [], foot: 0, seed: Math.random() * 9999 };
        memory.set(b, s);
        return s;
      }
      const dt = Math.max(0, Math.min(100, now - s.t));
      const dx = b.px - s.px, dy = b.py - s.py, d = Math.hypot(dx, dy);
      if (d > 48) { s.v = 0; s.vx = 0; s.moved = 0; } // put somewhere else (not walked there)
      else if (dt > 0) {
        const k = Math.min(1, dt / 170);
        s.v += ((d / dt) * 1000 - s.v) * k; s.vx += ((dx / dt) * 1000 - s.vx) * k; s.moved = d;
      } else s.moved = 0;
      if (s.v < 0.5) s.v = 0;
      s.px = b.px; s.py = b.py; s.dt = dt; s.t = now;
      if (!!opt.flip !== s.flip) {
        // Turning round: from wherever it is in a turn now.
        s.from = facing(s, now, g); s.flip = !!opt.flip; s.turnAt = now;
      }
      if (!!opt.back !== !!s.back) { s.wasBack = !!s.back; s.back = !!opt.back; s.backAt = now; } // front to back: a cross-fade
      return s;
    }
    // Release 20b (the owner: "When buddy switches direction they are like papers being flipped. I need them to be more
    // realistic"): no more narrowing through a paper-thin turn. It turns with a little hop (bigger ones a heavier one,
    // flyers bank round), facing the new way from the top of the hop, and lands with a small squash.
    const turnTime = (g) => clamp(170 + g.H * 1.6, 190, 380) * (g.heavy ? 1.25 : 1) * (g.k === 'fly' ? 1.2 : 1);
    function facing(s, now, g) {
      const to = s.flip ? -1 : 1;
      if (s.from === to) return to;
      return (now - s.turnAt) / turnTime(g) >= 0.45 ? to : s.from;
    }
    function turning(s, now, g) { const to = s.flip ? -1 : 1; if (s.from === to) return 0; const p = (now - s.turnAt) / turnTime(g); return p >= 1 ? 0 : p; }
    function speck(s, x, y, vx, vy, life, col, r) { if (s.parts.length < 28) s.parts.push({ x, y, vx, vy, age: 0, life, col, r }); }

    // ------------------------------------------------------------ walking in eight directions (release 22b)
    // The owner, 23 Nov 2026 (yes to the sprite set with walk frames): each Pokémon's own walk and idle animations in
    // eight directions (PMD Sprite Collab, served by src/wild_web.rs `walk`). Walking, its walk frames keep time with
    // the ground it covers; standing, its idle; turning, it turns through the directions between, a step at a time;
    // north and south are its own back and front. Where the set has none (and for Pokémon in winter clothes), the
    // drawing below.
    const ROWS = { down: 0, right: 2, up: 4, left: 6 };
    const walks = new Map();
    function walkGet(dex) {
      if (!o.walk || dex >= 30000) return null; // (release 28e: the Megas' and forms' own sets too, where they have them)
      let w = walks.get(dex);
      if (w) return w;
      w = { ready: false }; walks.set(dex, w);
      fetch(o.walk(dex), { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((j) => {
        if (!j || !j.walk) { w.none = true; return; }
        let left = 1 + (j.idle ? 1 : 0) + (j.fly ? 1 : 0);
        const finish = () => {
          if (!w.walk) { w.none = true; return; }
          try { // how tall the body is in the frames, and where its feet are
            const s2 = w.walk, cv = document.createElement('canvas'); cv.width = s2.fw; cv.height = s2.fh; const g2 = cv.getContext('2d'); g2.drawImage(s2.img, 0, 0, s2.fw, s2.fh, 0, 0, s2.fw, s2.fh);
            const d = g2.getImageData(0, 0, s2.fw, s2.fh).data; let top = -1, bot = -1;
            for (let y = 0; y < s2.fh; y++) for (let x = 0; x < s2.fw; x++) if (d[(y * s2.fw + x) * 4 + 3] > 40) { if (top < 0) top = y; bot = y; }
            w.bodyH = Math.max(4, bot - top + 1); w.foot = bot + 1;
            if (w.fly) { // its flight's own frames: where its body is in them (release 28e)
              const f2 = w.fly, cv2 = document.createElement('canvas'); cv2.width = f2.fw; cv2.height = f2.fh; const g3 = cv2.getContext('2d'); g3.drawImage(f2.img, 0, 0, f2.fw, f2.fh, 0, 0, f2.fw, f2.fh);
              const d2 = g3.getImageData(0, 0, f2.fw, f2.fh).data; let t2 = -1, b2 = -1;
              for (let y = 0; y < f2.fh; y++) for (let x = 0; x < f2.fw; x++) if (d2[(y * f2.fw + x) * 4 + 3] > 40) { if (t2 < 0) t2 = y; b2 = y; }
              if (b2 >= 0) { f2.bodyH = Math.max(4, b2 - t2 + 1); f2.foot = b2 + 1; } else w.fly = undefined;
            }
            w.ready = true;
          } catch (_) { w.none = true; }
        };
        const sheet = (k, sj) => { const im = new Image(); im.onload = () => { const s2 = { img: im, fw: sj.fw, fh: sj.fh, n: Math.max(1, Math.round(im.width / sj.fw)), rows: Math.max(1, Math.round(im.height / sj.fh)), dur: (sj.dur && sj.dur.length ? sj.dur : [8]).map((tt) => (tt * 1000) / 60) }; s2.total = s2.dur.reduce((p1, p2) => p1 + p2, 0); w[k] = s2; if (--left === 0) finish(); }; im.onerror = () => { if (--left === 0) finish(); }; im.src = 'data:image/png;base64,' + sj.png; };
        sheet('walk', j.walk); if (j.idle) sheet('idle', j.idle); if (j.fly) sheet('fly', j.fly);
      }).catch(() => { w.none = true; });
      return w;
    }
    // Release 23b (the owner: "the colors of shiny pokemon are gone. fix this across all pokemon"): the walk sets are
    // drawn in each Pokémon's usual colours only, so a shiny's sheets are recoloured once. Its usual and shiny still
    // pictures are the same drawing pixel for pixel, so together they say what each usual colour becomes; every colour
    // of the sheet then takes the shiny colour of its nearest usual colour, keeping its own shade. Until that's done
    // (or if it can't be), the shiny is drawn the older way, from its shiny picture: never in its usual colours.
    const shinyWalks = new Map();
    const loadImg = (src) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
    function pixels(im) { const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const g = cv.getContext('2d'); g.drawImage(im, 0, 0); return g.getImageData(0, 0, cv.width, cv.height); }
    function shinyPalette(plain, shiny) {
      const a = pixels(plain).data, b = pixels(shiny).data, votes = new Map();
      if (a.length !== b.length) return null;
      for (let i = 0; i < a.length; i += 4) {
        if (a[i + 3] < 128 || b[i + 3] < 128) continue;
        const k = (a[i] << 16) | (a[i + 1] << 8) | a[i + 2], v = (b[i] << 16) | (b[i + 1] << 8) | b[i + 2];
        let t = votes.get(k); if (!t) { t = new Map(); votes.set(k, t); } t.set(v, (t.get(v) || 0) + 1);
      }
      const pal = [];
      for (const [k, t] of votes) {
        let best = 0, n = 0, all = 0; for (const [v, cnt] of t) { all += cnt; if (cnt > n) { n = cnt; best = v; } }
        if (all < 2) continue;
        pal.push([k >> 16, (k >> 8) & 255, k & 255, best >> 16, (best >> 8) & 255, best & 255]);
      }
      return pal.length ? pal : null;
    }
    function recolour(s2, pal) {
      const cv = document.createElement('canvas'); cv.width = s2.img.width; cv.height = s2.img.height; const g = cv.getContext('2d');
      g.drawImage(s2.img, 0, 0); const id = g.getImageData(0, 0, cv.width, cv.height), d = id.data, memo = new Map();
      for (let i = 0; i < d.length; i += 4) {
        if (!d[i + 3]) continue;
        const k = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
        let o = memo.get(k);
        if (o === undefined) {
          let bd = Infinity, bp = null;
          for (const p of pal) { const dr = d[i] - p[0], dg = d[i + 1] - p[1], db = d[i + 2] - p[2], dist = dr * dr * 3 + dg * dg * 4 + db * db * 2; if (dist < bd) { bd = dist; bp = p; } }
          const cl = (v) => Math.max(0, Math.min(255, Math.round(v)));
          o = bp && bd < 9 * 70 * 70 ? [cl(bp[3] + d[i] - bp[0]), cl(bp[4] + d[i + 1] - bp[1]), cl(bp[5] + d[i + 2] - bp[2])] : null;
          memo.set(k, o);
        }
        if (o) { d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; }
      }
      g.putImageData(id, 0, 0);
      return Object.assign({}, s2, { img: cv });
    }
    function walkShiny(dex, w) {
      let s = shinyWalks.get(dex);
      if (s) return s.ready ? s : null;
      s = { ready: false }; shinyWalks.set(dex, s);
      if (!o.still) { s.none = true; return null; }
      Promise.all([loadImg(o.still(dex, false, false)), loadImg(o.still(dex, true, false))]).then(([plain, shiny]) => {
        try {
          const pal = plain && shiny && shinyPalette(plain, shiny);
          if (!pal) { s.none = true; return; }
          Object.assign(s, w, { walk: recolour(w.walk, pal), idle: w.idle ? recolour(w.idle, pal) : undefined, fly: w.fly ? Object.assign(recolour(w.fly, pal), { bodyH: w.fly.bodyH, foot: w.fly.foot }) : undefined, ready: true });
        } catch (_) { s.none = true; }
      });
      return null;
    }
    function drawWalk(c, w, dex, shiny, x, y, opt, now, m, moving, ph, lift, a, flying) {
      // Release 28e: up in the air it plays its set's flight (Hover, FlapAround) where the set has one.
      const air = flying && w.fly ? w.fly : null;
      const H = Math.min(size(dex), opt.cap || MAX) * (opt.far || 1), sc2 = H / (air ? air.bodyH : w.bodyH);
      const dir = opt.dir || (opt.back ? 'up' : opt.flip ? 'right' : 'down');
      let row = ROWS[dir] != null ? ROWS[dir] : 0;
      if (m) { // turning: a step through the directions between, every 70 ms
        if (m.row == null) m.row = row;
        if (m.row !== row && now - (m.rowAt || 0) > 70) { const dd = (row - m.row + 8) % 8; m.row = (m.row + (dd <= 4 ? 1 : 7)) % 8; m.rowAt = now; }
        row = m.row;
      }
      // In the air with no flight of its own: its resting set (its wings and breath), never its legs walking on nothing.
      const s2 = air || (flying && w.idle ? w.idle : moving || !w.idle ? w.walk : w.idle);
      if (row >= s2.rows) row = row % s2.rows;
      let f = 0;
      if (moving && !air && !flying) f = Math.floor((((ph % 1) + 1) % 1) * s2.n) % s2.n;
      else { let r = (now + (opt.seed || 0)) % s2.total; while (f < s2.n - 1 && r >= s2.dur[f]) { r -= s2.dur[f]; f++; } }
      const fx = x + 8, fy = y + 16, swim = opt.motion === 'swim';
      if (!swim && !opt.noShadow) { // (release 29b: none against the open sky)
        const k2 = lift > 7 ? 1 / (1 + (lift - 7) / 30) : 1;
        c.globalAlpha = a * (lift > 7 ? 0.08 + 0.12 * k2 : 0.24) * (opt.far ? 0.5 : 1); c.fillStyle = '#000';
        c.beginPath(); c.ellipse(fx, fy - 1, Math.max(4, H * 0.33) * (lift > 7 ? 0.45 + 0.4 * k2 : 1), Math.max(1.3, H * 0.1), 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
      }
      c.save(); c.globalAlpha = a;
      if (swim) { c.beginPath(); c.rect(fx - s2.fw * sc2, fy - s2.fh * sc2 * 2, s2.fw * sc2 * 2, s2.fh * sc2 * 2 - 3); c.clip(); }
      c.imageSmoothingEnabled = sc2 < 0.98;
      c.drawImage(s2.img, f * s2.fw, row * s2.fh, s2.fw, s2.fh, Math.round(fx - (s2.fw * sc2) / 2), Math.round(fy - lift - (air ? air.foot : w.foot) * sc2), s2.fw * sc2, s2.fh * sc2);
      c.restore(); c.imageSmoothingEnabled = false;
      if (swim) { c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1; const r2 = H * 0.32 + (Math.floor(now / 300) % 3); c.beginPath(); c.ellipse(fx, fy - 3, r2, r2 * 0.25, 0, 0, Math.PI * 2); c.stroke(); }
      if (shiny) { const s3 = Math.floor(now / 250) % 3; c.fillStyle = '#fff6b0'; c.fillRect(fx - 6 + s3 * 4, fy - lift - H - 2 + s3, 2, 2); c.fillRect(fx + 4 - s3 * 3, fy - lift - H * 0.6 - s3, 1, 1); }
      return true;
    }

    // Draw a Pokémon standing on tile pixel (x, y) (its feet at the tile's bottom middle). opt: moving, back (walking
    // away), flip (facing right), seed, motion (sleep, swim, hover: a scene's own; soar: up in the sky), hop (a little
    // jump), alpha, cap, body (what moves it: its world position `px`/`py`, for speeds, gaits and turns), alt (a height
    // to fly at), far (drawn smaller, as if far away up in the sky), emerge (0–1: coming up out of the ground), bank,
    // perch (a flyer landed on the ground).
    // Returns false while its picture is still loading.
    // Release 29d (the owner: "Dodonzo and other super large buddy appears pixelated. Fix and improve it"): a big one is
    // drawn from its high-resolution picture (Pokémon HOME), cropped to the Pokémon and shrunk to its size, so it stays
    // sharp however large it is on the screen; it moves as before (its stride, breath, turns, flight).
    const HD_MIN = 50;
    const hds = new Map();
    function hdGet(dex, shiny) {
      const key = `${dex}${shiny ? 's' : ''}`;
      let e = hds.get(key);
      if (e) return e;
      e = { ready: false }; hds.set(key, e);
      const n = parseInt(String(dex).replace('female/', ''), 10);
      if (!o.hd || !(n > 0 && n < 30000)) return e;
      const im = new Image();
      im.onload = () => {
        try {
          const W0 = im.naturalWidth, H0 = im.naturalHeight, cv = document.createElement('canvas'); cv.width = W0; cv.height = H0;
          const g2 = cv.getContext('2d'); g2.drawImage(im, 0, 0);
          const d = g2.getImageData(0, 0, W0, H0).data;
          let x0 = W0, y0 = H0, x1 = -1, y1 = -1;
          for (let y = 0; y < H0; y += 2) for (let x = 0; x < W0; x += 2) if (d[(y * W0 + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          if (x1 < 0) return;
          const pad = 6; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W0 - 1, x1 + pad); y1 = Math.min(H0 - 1, y1 + 2);
          const w = x1 - x0 + 1, h = y1 - y0 + 1, out = document.createElement('canvas'); out.width = w; out.height = h;
          out.getContext('2d').drawImage(im, x0, y0, w, h, 0, 0, w, h);
          Object.assign(e, { img: out, w, h, n: 1, delays: [1000], total: 1000, ready: true, hd: true });
        } catch (_) { /* a picture that can't be read: the small one */ }
      };
      im.src = o.hd(dex, shiny);
      return e;
    }
    function draw(c, dex, shiny, x, y, opt, now) {
      const was = c.imageSmoothingEnabled, q = c.imageSmoothingQuality;
      const r = drawInner(c, dex, shiny, x, y, opt, now);
      c.imageSmoothingEnabled = was; if (q) c.imageSmoothingQuality = q;
      return r;
    }
    function drawInner(c, dex, shiny, x, y, opt, now) {
      let e = get(dex, shiny, !!opt.back);
      if (!e.ready && opt.back) e = get(dex, shiny, false);
      // (a big one: its sharp picture, once it has come)
      let hdUse = false;
      if (o.hd && !opt.cap && opt.emerge == null && !opt.wear && Math.max(opt.minSize || 0, Math.min(size(dex), MAX)) * (opt.far || 1) >= HD_MIN) { const hd = hdGet(dex, shiny); if (hd.ready) { e = hd; hdUse = true; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; } }
      if (!e.ready) return false;
      const g = gait(dex), st = g.st;
      const soar = opt.motion === 'soar';
      let k = opt.motion === 'hover' || soar ? 'fly' : g.k;
      const H = Math.max(opt.minSize || 0, Math.min(size(dex), opt.cap || MAX)) * (opt.far || 1), sc = H / e.h, W = e.w * sc; // minSize: big enough to carry the trainer (release 20b)
      const t = now + (opt.seed || 0), sleeping = opt.motion === 'sleep', swim = opt.motion === 'swim';
      const m = opt.body ? memo(opt.body, now, opt, g) : null;
      // How fast it really goes (pixels a second), and what that means for its legs.
      const v = m ? m.v : opt.moving ? 24 : 0;
      const moving = m ? v > 3 || !!opt.moving : !!opt.moving;
      const amt = m ? clamp(v / 14, 0, 1) : moving ? 1 : 0; // eases in and out as it starts and stops
      const f = v / Math.max(8, H * 0.9);                    // steps a second at a walking stride
      let pace = f < 2.4 ? 'walk' : f < 4 ? 'run' : 'sprint';
      if (g.heavy && pace === 'sprint') pace = 'run';
      const stride = Math.max(8, H * 0.9) * (pace === 'walk' ? 1 : pace === 'run' ? 1.3 : 1.7) * (st.quick ? 0.6 : 1) * (g.heavy ? 1.15 : 1);
      let ph;
      if (m) { m.ph += (m.moved || 0) / stride; if (st.quick && moving) m.ph += m.dt / 1000; ph = m.ph; } else ph = (t * v) / 1000 / stride;
      const sgn = m ? facing(m, now, g) : opt.flip ? -1 : 1;
      const turnP = m ? turning(m, now, g) : 0;
      const to = m ? (m.flip ? -1 : 1) : sgn;
      // A footfall (two a cycle): heavy ones stamp up dust; sprinters kick it up, or embers, or sparks.
      if (m && moving) {
        const foot = Math.floor(ph * 2);
        if (foot !== m.foot) {
          m.foot = foot;
          const bx = opt.body.px + 8, by = opt.body.py + 15;
          if (g.heavy && (g.body === 'biped' || g.body === 'quad')) for (let i = 0; i < 3; i++) speck(m, bx + (Math.random() - 0.5) * W * 0.6, by, (Math.random() - 0.5) * 14, -6 - Math.random() * 8, 520, 'rgba(150,128,96,', 1.6);
          if (pace === 'sprint') {
            const col = g.types.includes('fire') ? 'rgba(255,150,50,' : g.types.includes('electric') ? 'rgba(255,236,110,' : 'rgba(170,150,120,';
            for (let i = 0; i < 2; i++) speck(m, bx + to * W * 0.25, by - (g.types.includes('fire') ? H * 0.4 * Math.random() : 0), to * (10 + Math.random() * 12), -4 - Math.random() * 10, 420, col, 1.4);
          }
          if (st.serpent === 'heavy') speck(m, bx + to * W * 0.3, by, to * 8, -5, 600, 'rgba(150,128,96,', 1.8);
        }
      }
      // Wing-assisted hops (Scyther; Charizard and friends on foot), and taking off when it goes fast.
      let hopLift = 0, wings = false;
      if (m && st.wingHop) {
        if (moving && now > m.nextHop) { m.hopAt = now; m.nextHop = now + 6000 + Math.random() * 10000; }
        const q = (now - m.hopAt) / 950;
        if (q >= 0 && q < 1) { hopLift = Math.sin(q * Math.PI) * Math.max(6, H * 0.32); wings = true; }
      }
      if (m && st.takeoff && !opt.cap) {
        m.fast = pace === 'sprint' ? m.fast + m.dt : 0; m.slow = v < 6 ? m.slow + m.dt : 0;
        const want = m.fast > 450 ? 1 : m.slow > 700 ? 0 : m.air > 0.5 ? 1 : 0;
        m.air = clamp(m.air + (want ? 1 : -1) * (m.dt / 650), 0, 1);
        if (m.air > 0.35) k = 'fly';
      }
      // Release 22b: its own walk in eight directions, where the set has it.
      if (!opt.wear && opt.emerge == null && g.body !== 'burrow' && !hdUse) {
        const wk0 = walkGet(dex), wk = wk0 && wk0.ready ? (shiny ? walkShiny(dex, wk0) : wk0) : null;
        if (wk && wk.ready) {
          let wl = 0;
          if (opt.motion === 'swim') wl = -H * (opt.ride ? 0.2 : 0.35);
          else if (k === 'fly') wl = opt.perch ? 0 : (opt.alt != null ? opt.alt : opt.motion === 'hover' ? 12 : alt(dex, opt) * (m && st.takeoff && !soar ? m.air : 1)) + Math.sin(t / 240) * 2;
          else if (k === 'float') wl = 5 + Math.sin(t / 380) * 1.8;
          wl += hopLift + (opt.hop ? 2 : 0);
          return drawWalk(c, wk, dex, shiny, x, y, opt, now, m, moving, ph, wl, opt.alpha == null ? 1 : opt.alpha, k === 'fly');
        }
      }
      let lift = 0, sx = 1, sy = 1, rot = 0, mode = g.body, jx = 0;
      const up = clamp(H * 0.07, 1.2, 5);
      if (opt.emerge != null || g.body === 'burrow') mode = 'burrow';
      if (swim) {
        // Release 20b (the owner: "they should be swimming at least half of their bodies"): about half under the water
        // (a little less when it carries the trainer), riding the swell.
        lift = -H * (opt.ride ? 0.28 : 0.45) + Math.sin(t / 700) * 1.5;
        if (g.body === 'serpent') lift = Math.sin(t / 700) * 1.5;
        if (g.body !== 'serpent' && g.body !== 'fish') mode = 'whole';
        if (g.body === 'fish' && H > 30) { mode = 'whole'; rot = Math.sin(t / 900) * 0.025; lift += Math.sin(ph * TAU) * 0.8 * amt; } // Lapras, Wailmer: a slow surge
      } else if (k === 'fly') {
        // Up in the air: its height for its size, the wings beating as before (big ones slower, gliding between).
        const A = opt.alt != null ? opt.alt : opt.motion === 'hover' ? 12 : alt(dex, opt) * (m && st.takeoff && !soar ? m.air : 1);
        lift = A + Math.sin(t / (st.flutter ? 180 : 240)) * (st.flutter ? 3 : 2);
        const beat = H > 40 ? 1.9 : H > 24 ? 1.4 : 1;
        const glide = H > 24 && Math.sin(t / 1300 + (m ? m.seed : 0)) > 0.3;
        if (!glide) sx = 1 + Math.sin(t / (28 * beat)) * (st.flutter ? 0.07 : 0.045);
        if (st.erratic) { jx = Math.sin(t / 90) * 2 + Math.sin(t / 37) * 1.3; lift += Math.sin(t / 70) * 2.5; }
        rot = -to * clamp(v / 90, 0, 1) * 0.08;                       // leaning into its flight
        if (turnP) { rot += Math.sin(turnP * Math.PI) * 0.24 * to; lift -= Math.sin(turnP * Math.PI) * 2; } // banking round
        if (opt.bank) rot += opt.bank;
        mode = g.body === 'serpent' ? 'serpent' : 'whole';
        if (opt.perch) { lift = 0; sx = 1; rot = 0; } // landed: resting on the ground, wings still
      } else if (k === 'float') {
        lift = 5 + Math.sin(t / 380) * (moving ? 1.5 : 2.2);
        rot = -to * amt * 0.07;
        if (turnP) rot += Math.sin(turnP * Math.PI) * 0.12 * to;
        mode = 'whole';
      } else if (st.serpent === 'hover') {
        lift = 8 + Math.sin(t / 500) * 2;
      } else if (mode === 'biped' || mode === 'quad' || mode === 'multi') {
        // Steps: the body rises between footfalls; running leans forward; heavy ones sway and settle onto each step.
        const s2 = Math.abs(Math.sin(ph * TAU));
        const bob = (pace === 'walk' ? 0.7 : pace === 'run' ? 1.4 : 2.2) * clamp(H / 24, 0.6, 2.2);
        lift = s2 * bob * amt;
        if (pace !== 'walk') rot = -to * (pace === 'run' ? 0.05 : 0.09) * amt;
        if (g.light && pace !== 'walk' && mode === 'biped') lift = Math.abs(Math.sin(ph * Math.PI)) * 3 * amt; // quick little bounds
        if (st.bounce) { lift = Math.abs(Math.sin(ph * TAU)) * Math.max(3, H * 0.09) * amt; if (s2 < 0.2 && amt > 0.3) { sy = 0.94; sx = 1.04; } }
        if (g.heavy) { rot += Math.sin(ph * TAU) * 0.035 * amt; if (s2 < 0.25 && amt > 0.3) sy *= 0.97; }
        if (mode === 'quad' && pace === 'sprint') { rot += Math.sin(ph * TAU) * 0.07 * amt; sx *= 1 + Math.cos(ph * TAU) * 0.05 * amt; }
        if (turnP && mode !== 'biped') ph += turnP * 0.5; // stepping round as it turns
      } else if (mode === 'crawl') {
        const w2 = Math.sin(ph * TAU) * amt;
        sx = 1 + w2 * 0.08; sy = 1 - w2 * 0.06; jx = -to * Math.max(0, w2) * 1.2;
      } else if (moving && (mode === 'whole' || mode === 'fish') && k === 'hop') {
        const p = (t % 330) / 330; lift = Math.sin(p * Math.PI) * 3; if (p < 0.08 || p > 0.9) { sy = 0.9; sx = 1.08; }
        mode = 'whole';
      }
      if (mode === 'fish' && !swim) mode = 'whole';
      if (turnP && k !== 'fly' && !swim && mode !== 'burrow') { lift += Math.sin(turnP * Math.PI) * clamp(H * 0.1, 2, 6) * (g.heavy ? 0.6 : 1); if (turnP > 0.82) { sy *= 0.94; sx *= 1.04; } }
      lift += hopLift;
      if (wings) sx = 1 + Math.sin(t / 26) * 0.06;
      if (k === 'fly' && mode !== 'serpent') mode = 'whole';
      if (sleeping) sy *= 1 + Math.sin(t / 950) * 0.035;
      else if (!moving && k !== 'fly') sy *= 1 + Math.sin(t / 700) * 0.018;   // breathing
      if (opt.hop) lift += 2;
      const fx = x + 8 + jx, fy = y + 16, a = opt.alpha == null ? 1 : opt.alpha;
      // The shadow stays on the ground (smaller and fainter the higher it is); a digger has its hole instead.
      if (mode === 'burrow') {
        const r = Math.max(5, W * 0.42);
        c.globalAlpha = a * 0.85; c.fillStyle = '#5b3d22'; c.beginPath(); c.ellipse(x + 8, fy - 1, r, Math.max(2, r * 0.32), 0, 0, TAU); c.fill();
        c.fillStyle = '#2a1a0e'; c.beginPath(); c.ellipse(x + 8, fy - 1, r * 0.7, Math.max(1.4, r * 0.2), 0, 0, TAU); c.fill();
        c.globalAlpha = 1;
      } else if (!swim && !opt.noShadow) {
        const k2 = lift > 7 ? 1 / (1 + (lift - 7) / 30) : 1;
        c.globalAlpha = a * (lift > 7 ? 0.08 + 0.12 * k2 : 0.24) * (opt.far ? 0.5 : 1); c.fillStyle = '#000';
        c.beginPath(); c.ellipse(x + 8, fy - 1, Math.max(4, W * 0.33) * (lift > 7 ? 0.45 + 0.4 * k2 : 1), Math.max(1.3, W * 0.1) * (lift > 7 ? 0.5 + 0.4 * k2 : 1), 0, 0, TAU); c.fill();
        c.globalAlpha = 1;
      }
      // Which frame of its idle animation (a sleeping Pokémon keeps still).
      let fr = 0;
      if (!sleeping && e.n > 1) { let r = t % e.total; while (fr < e.n - 1 && r >= e.delays[fr]) { r -= e.delays[fr]; fr++; } }
      const sxp = fr * e.w;
      c.save();
      c.globalAlpha = a;
      c.translate(Math.round(fx), Math.round(fy - lift));
      if (rot) c.rotate(rot);
      c.scale(sx, sy);
      // Pixel art stays crisp: enlarged, pixel for pixel; only a picture drawn smaller than it is gets smoothed.
      const dev = (c.getTransform ? Math.abs(c.getTransform().a) : 1) * sc;
      c.imageSmoothingEnabled = dev < 0.98;
      if (swim) { const wl = lift - 1; c.beginPath(); c.rect(-W * 3, -H * 3, W * 6, H * 3 + wl); c.clip(); } // the waterline stays put
      // One part of the picture (source rows/columns sx0..sx0+sw, sy0..sy0+sh), moved by (ox, oy), facing `f`.
      const part = (sx0, sy0, sw, sh, ox, oy, f) => {
        if (f !== 1) { c.save(); c.scale(f, 1); }
        c.drawImage(e.img, sxp + sx0, sy0, sw, sh, -W / 2 + sx0 * sc + ox, -H + sy0 * sc + oy, sw * sc + 0.3, sh * sc + 0.4);
        if (f !== 1) c.restore();
      };
      // While it turns, its head (the top) turns first and the rest follows.
      const top = sgn, low = sgn;
      if (mode === 'biped' && moving) {
        const cut = Math.round(e.h * 0.62), legH = e.h - cut, half = Math.floor(e.w / 2), s1 = Math.sin(ph * TAU);
        const lu = up * (pace === 'walk' ? 1 : 1.6), l1 = Math.max(0, s1) * lu * amt, l2 = Math.max(0, -s1) * lu * amt;
        const nod = st.headBob ? Math.sin(ph * TAU * 2) * 1.5 * amt : 0;
        part(0, 0, e.w, cut, nod, 0, top);
        part(0, cut, half, legH, 0, -l1, low);
        part(half, cut, e.w - half, legH, 0, -l2, low);
      } else if ((mode === 'quad' || mode === 'multi') && moving) {
        // Legs in columns: front legs on the side it faces (the picture's left), back legs behind.
        const n = mode === 'quad' ? 4 : 6, cut = Math.round(e.h * (mode === 'quad' ? 0.58 : 0.6)), legH = e.h - cut, cw = e.w / n;
        const offs = mode === 'multi' ? [0, 1, 2, 3, 4, 5].map((i) => i / 6) : pace === 'walk' ? [0, 0.5, 0.25, 0.75] : pace === 'run' ? [0, 0.5, 0.5, 0] : [0, 0.08, 0.5, 0.58];
        const lu = up * (pace === 'walk' ? 1 : pace === 'run' ? 1.5 : 2.1) * (mode === 'multi' ? 0.7 : 1);
        const mane = pace === 'sprint' ? Math.sin(ph * TAU) * 1.2 * amt : mode === 'multi' ? Math.sin(ph * TAU) * 0.8 * amt : 0;
        part(0, 0, e.w, cut, mane, 0, top);
        for (let i = 0; i < n; i++) {
          const x0 = Math.round(i * cw), x1 = Math.round((i + 1) * cw);
          part(x0, cut, x1 - x0, legH, 0, -pulse(Math.sin((ph - offs[i]) * TAU)) * lu * amt, low);
        }
      } else if (k === 'fly' && mode !== 'serpent' && !opt.perch && !swim) {
        // Release 28e (the owner: "My buddy mega charizard doesnt have a flying anime"): a flier with no flight of its own
        // (Mega Charizard Y and the like) beats its wings: its two sides rise and fall in a beat (slower for big ones),
        // its body steady between them.
        const period = H > 48 ? 340 : H > 28 ? 250 : 170;
        const beat = Math.sin((t / period) * TAU), wingUp = beat * clamp(H * 0.1, 1.5, 8);
        const q = Math.round(e.w * 0.3), cut = Math.round(e.h * 0.7);
        part(q, 0, e.w - 2 * q, e.h, 0, 0, top);
        part(0, 0, q, cut, 0, -wingUp, top); part(e.w - q, 0, q, cut, 0, -wingUp, top);
        part(0, cut, q, e.h - cut, 0, 0, low); part(e.w - q, cut, q, e.h - cut, 0, 0, low);
      } else if (mode === 'serpent' && k !== 'fly' && st.serpent !== 'hover' && (amt > 0.05 || swim) && pieces(e)) {
        // Release 20b (the owner: "the serpent like to move head first and like dive and swirl, creating s shape not
        // staying how they look like in their original poses"): moving (and always in water) a serpent lays itself out
        // head first: its head raised in front, its body behind it in humps that rise and fall in an S, the tail last.
        // In water the humps break the surface; now and then a sea serpent dives, and comes up again in a swirl.
        const P = e.pieces, style = st.serpent || '';
        const n = clamp(Math.round(H / 13), 3, 7), segW = P.seg.w * sc, segH = P.seg.h * sc, headW = P.head.w * sc, headH = P.head.h * sc;
        const spacing = segW * (style === 'grace' ? 0.62 : 0.55), L = headW * 0.5 + n * spacing + P.tail.w * sc * 0.5;
        const speed = style === 'grace' ? 0.75 : style === 'heavy' ? 0.6 : style === 'mighty' ? 1.35 : 1;
        const wave = ph * TAU * speed + t / (swim ? 520 : 800);
        const amp = segH * (swim ? 0.55 : 0.32);
        const sink = swim ? segH * 0.45 : 0;
        let dive = 0;
        if (swim && m) {
          if (!m.diveNext) m.diveNext = now + 6000 + Math.random() * 8000;
          if (now > m.diveNext && !m.diveAt) m.diveAt = now;
          if (m.diveAt) { const q = (now - m.diveAt) / 2600; dive = q < 0.3 ? q / 0.3 : q < 0.7 ? 1 : Math.max(0, (1 - q) / 0.3); if (q >= 1) { m.diveAt = 0; m.diveNext = now + 7000 + Math.random() * 9000; } }
        }
        const drop = dive * (headH + segH + 4);
        const blit = (pc, cx, cy, rotA) => { c.save(); c.translate(cx * sgn, cy + drop); if (rotA) c.rotate(rotA * sgn); c.scale(sgn, 1); c.drawImage(e.img, sxp + pc.x, pc.y, pc.w, pc.h, -pc.w * sc / 2, -pc.h * sc / 2, pc.w * sc + 0.3, pc.h * sc + 0.3); c.restore(); };
        // Tail, then the humps from the back, then the head: each piece where the wave has it, tilted along the curve.
        const x0 = -L / 2 + headW * 0.5;
        const yAt = (i) => -segH / 2 + sink - Math.max(swim ? -1 : 0, Math.sin(wave - i * 0.95)) * amp;
        blit(P.tail, x0 + (n + 0.6) * spacing, yAt(n + 1) + segH * 0.1, Math.cos(wave - (n + 1) * 0.95) * 0.35);
        for (let i = n; i >= 1; i--) blit(P.seg, x0 + i * spacing, yAt(i), Math.cos(wave - i * 0.95) * (swim ? 0.45 : 0.3));
        blit(P.head, x0, -headH / 2 - segH * (swim ? 0.25 : 0.55) + sink * 0.4 + Math.sin(wave + 0.6) * amp * 0.35, Math.sin(wave) * 0.06);
        if (swim && dive > 0.05) { // the swirl where it went down or comes up
          c.restore(); c.save();
          c.strokeStyle = `rgba(255,255,255,${0.6 * Math.min(1, dive * 1.5)})`; c.lineWidth = 1.2; c.beginPath();
          for (let k2 = 0; k2 < 40; k2++) { const a2 = k2 * 0.42 + now / 260, r2 = 2 + k2 * (W * 0.012); c.lineTo(fx + Math.cos(a2) * r2, fy - 3 + Math.sin(a2) * r2 * 0.32); }
          c.stroke();
        }
      } else if (mode === 'serpent') {
        // Bands from the head (top) to the tail (bottom); an S-wave runs down the body, each band a little behind the
        // one above and swinging wider toward the tail; turning, the body curls round.
        const n = clamp(Math.round(H / 8), 5, 12), bh = e.h / n;
        const style = st.serpent || '';
        const amp = clamp(W * (style === 'mighty' ? 0.09 : style === 'grace' ? 0.08 : 0.06), 1.5, 9) * (swim || k === 'fly' ? 1.3 : 1) * (moving ? 0.4 + 0.6 * amt : 0.35);
        const speed = style === 'grace' ? 0.7 : style === 'heavy' ? 0.6 : style === 'mighty' ? 1.3 : 1;
        const wave = ph * TAU * speed + t / (moving ? 900 : 650);
        for (let i = 0; i < n; i++) {
          const q = i / (n - 1), lag = q * (style === 'grace' ? 2.6 : 3.2);
          let ox = Math.sin(wave - lag) * amp * (0.3 + 0.7 * q);
          const oy = style === 'heavy' ? -Math.abs(Math.sin(wave - lag)) * 1.2 * amt : 0;
          const fq = sgn;
          if (m && turnP) ox += Math.sin(clamp(turnP * 1.3 - q * 0.4, 0, 1) * Math.PI) * W * 0.12 * to;
          part(0, Math.floor(i * bh), e.w, Math.ceil(bh), ox, oy, fq);
        }
      } else if (mode === 'fish') {
        // In water: columns from the head (the side it faces) to the tail, the tail end sweeping hardest.
        const n = 6, cw = e.w / n, wave = ph * TAU * 1.3 + t / 420;
        const amp = clamp(H * 0.08, 1, 4) * (0.4 + 0.6 * amt);
        for (let i = 0; i < n; i++) { const x0 = Math.round(i * cw), x1 = Math.round((i + 1) * cw), q = i / (n - 1); part(x0, 0, x1 - x0, e.h, 0, Math.sin(wave - q * 2.4) * amp * Math.pow(q, 1.6), sgn); }
      } else if (mode === 'burrow') {
        // In the ground: risen `emerge` of the way (Dugtrio's three heads one after another); travelling under the
        // ground only the top shows, soil thrown up behind.
        let em = opt.emerge != null ? opt.emerge : moving ? 0.5 : 1;
        c.beginPath(); c.rect(-W * 1.5, -H * 3, W * 3, H * 3 - 1); c.clip();
        const n = st.heads || 1, cw = e.w / n;
        for (let i = 0; i < n; i++) {
          const ei = n > 1 ? clamp(em * 1.35 - i * 0.175, 0, 1) : em;
          const x0 = Math.round(i * cw), x1 = Math.round((i + 1) * cw);
          if (ei > 0) part(x0, 0, x1 - x0, e.h, 0, (1 - ei) * H + Math.sin(t / 160 + i) * 0.4 * (1 - ei), sgn);
        }
        if (m && moving && Math.random() < 0.35) speck(m, opt.body.px + 8 + to * W * 0.3, opt.body.py + 14, to * (6 + Math.random() * 10), -8 - Math.random() * 8, 520, 'rgba(120,84,48,', 1.6);
      } else if (m && (turnP || mode === 'whole') && top !== low) {
        // Turning: the top half first.
        const cut = Math.round(e.h * 0.45);
        part(0, 0, e.w, cut, 0, 0, top); part(0, cut, e.w, e.h - cut, 0, 0, low);
      } else part(0, 0, e.w, e.h, 0, 0, sgn);
      // Winter clothes (release 20c; the owner: "pokemon npcs that also wear winter clothes like blissey beside nurse
      // joy"): a beanie with a pompom (or earmuffs) on its head, a scarf round its neck with an end hanging down.
      if (opt.wear && (mode !== 'serpent' || !moving) && fit(e)) {
        const F = e.fit; c.save(); if (sgn !== 1) c.scale(sgn, 1);
        const X = (sx0) => -W / 2 + sx0 * sc, Y = (sy0) => -H + sy0 * sc;
        if (opt.wear.scarf) {
          const w2 = Math.max(6, F.nw * sc * 0.85), h2 = Math.max(2, H * 0.08), cx = X(F.nx), cy = Y(F.ny);
          c.fillStyle = opt.wear.scarf; c.fillRect(cx - w2 / 2, cy - h2 / 2, w2, h2);
          c.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < w2; i += 3) c.fillRect(cx - w2 / 2 + i, cy - h2 / 2, 1, h2);
          c.fillStyle = opt.wear.scarf; c.fillRect(cx + w2 * 0.15, cy, Math.max(2, h2 * 0.8), h2 * 2.2);
        }
        if (opt.wear.hat) {
          const w2 = clamp(F.hw * sc * 0.8, 6, W * 0.5), h2 = Math.max(3, w2 * 0.42), cx = X(F.hx), cy = Y(F.top) + h2 * 0.35;
          c.fillStyle = opt.wear.hat; c.beginPath(); c.ellipse(cx, cy, w2 / 2, h2, 0, Math.PI, 0); c.fill();
          c.fillStyle = opt.wear.band || '#ffffff'; c.fillRect(cx - w2 / 2, cy - 1, w2, Math.max(1.5, h2 * 0.3));
          c.beginPath(); c.arc(cx, cy - h2, Math.max(1.5, w2 * 0.12), 0, Math.PI * 2); c.fill();
        } else if (opt.wear.muffs) {
          const w2 = clamp(F.hw * sc, 6, W * 0.6), cy = Y(F.top) + Math.max(3, H * 0.12), cx = X(F.hx);
          c.strokeStyle = opt.wear.muffs; c.lineWidth = 1.5; c.beginPath(); c.arc(cx, cy, w2 / 2, Math.PI, 0); c.stroke();
          c.fillStyle = opt.wear.muffs; for (const sx2 of [-1, 1]) { c.beginPath(); c.arc(cx + sx2 * w2 / 2, cy, Math.max(2, w2 * 0.14), 0, Math.PI * 2); c.fill(); }
        }
        c.restore();
      }
      if (m && m.backAt && now - m.backAt < 200 && mode !== 'serpent') {
        const ge = get(dex, shiny, m.wasBack);
        if (ge.ready && ge !== e) { c.globalAlpha = a * (1 - (now - m.backAt) / 200); c.save(); c.scale(sgn, 1); const gs = H / ge.h; c.drawImage(ge.img, 0, 0, ge.w, ge.h, -ge.w * gs / 2, -H, ge.w * gs, H); c.restore(); }
      }
      c.restore();
      c.imageSmoothingEnabled = false;
      // Water: rings where it meets the surface, and a wake behind it when it swims along.
      if (swim && H > 20) {
        c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1; const r = W * 0.32 + (Math.floor(now / 300) % 3);
        c.beginPath(); c.ellipse(fx, fy - 3, r, r * 0.25, 0, 0, TAU); c.stroke();
        if (moving) { c.globalAlpha = 0.45 * amt; c.beginPath(); c.moveTo(fx + to * W * 0.3, fy - 3); c.lineTo(fx + to * W * 0.75, fy - 3 - W * 0.12); c.moveTo(fx + to * W * 0.3, fy - 2); c.lineTo(fx + to * W * 0.75, fy + W * 0.1); c.stroke(); c.globalAlpha = 1; }
      }
      // Dust, soil, embers and sparks (in the world, so they stay where they were thrown).
      if (m && m.parts.length) {
        const ox = x - opt.body.px, oy = y - opt.body.py;
        for (let i = m.parts.length - 1; i >= 0; i--) {
          const p = m.parts[i]; p.age += m.dt || 16;
          if (p.age >= p.life) { m.parts.splice(i, 1); continue; }
          const q = p.age / p.life, s3 = p.age / 1000;
          c.fillStyle = `${p.col}${(1 - q) * 0.8 * a})`;
          const r = p.r * (1 + q);
          c.fillRect(Math.round(p.x + p.vx * s3 + ox - r / 2), Math.round(p.y + p.vy * s3 + 12 * s3 * s3 + oy - r / 2), Math.ceil(r), Math.ceil(r));
        }
      }
      if (shiny) { const s = Math.floor(now / 250) % 3; c.fillStyle = '#fff6b0'; c.fillRect(fx - 6 + s * 4, fy - lift - H - 2 + s, 2, 2); c.fillRect(fx + 4 - s * 3, fy - lift - H * 0.6 - s, 1, 1); }
      return true;
    }
    // How tall it stands above its tile's bottom (for marks drawn over it).
    function top(dex, opt = {}) { const k = kind(dex); return Math.min(size(dex), opt.cap || MAX) + (k === 'fly' ? alt(dex, opt) + 2 : k === 'float' ? 6 : 0); }
    // Whether it is up in the air high enough to pass over roofs and trees (drawn above them).
    function aloft(dex, opt = {}) { return kind(dex) === 'fly' && alt(dex, opt) >= 24; }

    return { size, kind, gait, alt, aloft, draw, top, get, STYLE };
  }

  root.WAMons = { create, TRAINER, MIN, MAX, STYLE };
})(typeof window !== 'undefined' ? window : globalThis);
