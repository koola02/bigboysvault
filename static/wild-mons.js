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
  const TRAINER = 20, MIN = 10, MAX = 72;   // (release 41: 12 and 160 (224 drawn) before)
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
    // (release 29f: a Mega keeps only its base form's build, a serpent's or a flutterer's, not its habits: Mega Charizard
    // was hopping and taking off as Charizard does)
    function styleOf(dex) {
      if (STYLE[dex]) return STYLE[dex];
      const s = o.species(dex), base = s && s.num && STYLE[s.num];
      if (!base) return {};
      if (s.mega) { const out = {}; for (const key of ['serpent', 'flutter', 'erratic', 'heavy']) if (base[key]) out[key] = base[key]; return out; }
      return base;
    }
    function size(dex) {
      if (sizes.has(dex)) return sizes.get(dex);
      const s = o.species(dex), m = s && s.height ? s.height / 10 : 0.6;
      // (release 41: one curve against the trainer's 20 pixels for 1.5 m, gentle at both ends: Pikachu 10, Bulbasaur 12,
      // Charizard 21, Snorlax 25, Gyarados 47, Onix 56, Wailord and the Gigantamax 72; a Mega a tenth larger)
      const v = Math.round(Math.max(MIN, Math.min(MAX, TRAINER * Math.pow(m / 1.5, 0.6) * (s && s.mega ? 1.1 : 1))));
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
      // (release 29g: a Mega or another form moves too, from its animated picture, when there is one)
      if (!(dex > 0 && dex < 30000)) { still(e, dex, shiny, back); return e; }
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
    // Release 41b (the owner, 27 Nov 2026: "I need movement, i need their previous movements, wings flying, walking
    // running etc ... front back and side view"): the walking, resting and flying sheets (eight directions) are back
    // for every Pokemon that has them, each enlarged four times on a big canvas (Scale2x twice) before it is shrunk to
    // its size, so it is drawn smooth and sharp, never blocky or blurred.
    function scale2x(src) {
      const w = src.width, h = src.height, sc = document.createElement('canvas'); sc.width = w; sc.height = h;
      const sg = sc.getContext('2d'); sg.drawImage(src, 0, 0);
      const a = new Uint32Array(sg.getImageData(0, 0, w, h).data.buffer);
      const out = document.createElement('canvas'); out.width = w * 2; out.height = h * 2;
      const og = out.getContext('2d'), od = og.createImageData(w * 2, h * 2), b = new Uint32Array(od.data.buffer), W2 = w * 2;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const P = a[y * w + x], A = y > 0 ? a[(y - 1) * w + x] : P, D = y < h - 1 ? a[(y + 1) * w + x] : P, C = x > 0 ? a[y * w + x - 1] : P, B = x < w - 1 ? a[y * w + x + 1] : P;
        const o = (y * 2) * W2 + x * 2;
        b[o] = C === A && C !== D && A !== B ? A : P;
        b[o + 1] = A === B && A !== C && B !== D ? B : P;
        b[o + W2] = D === C && D !== B && C !== A ? C : P;
        b[o + W2 + 1] = B === D && B !== A && D !== C ? D : P;
      }
      og.putImageData(od, 0, 0);
      return out;
    }
    // Release 41c (the owner, 27 Nov 2026: "That charizard has super duper thick border thats why they dont look match
    // the rest of the design"): the sheets' dark outline is one whole sheet pixel wide, so once enlarged it is the
    // heaviest line on the map. On the big canvas it is thinned to a quarter: the outermost sliver stays as a fine edge,
    // the rest of the old outline takes the colour just inside it. Inner lines (wings over body, eyes) stay as drawn.
    function thinEdge(big, src) {
      const sw = src.width, sh = src.height, sc = document.createElement('canvas'); sc.width = sw; sc.height = sh;
      const sg = sc.getContext('2d'); sg.drawImage(src, 0, 0);
      const a = new Uint32Array(sg.getImageData(0, 0, sw, sh).data.buffer);
      const op = (i) => (a[i] >>> 24) > 40, lum = (v) => (v & 255) * 3 + ((v >>> 8) & 255) * 6 + ((v >>> 16) & 255);
      const edge = new Uint8Array(sw * sh);
      for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
        const i = y * sw + x; if (!op(i)) continue;
        if (x === 0 || y === 0 || x === sw - 1 || y === sh - 1 || !op(i - 1) || !op(i + 1) || !op(i - sw) || !op(i + sw)) edge[i] = 1;
      }
      const ink = new Set();   // the outline's colours: edge pixels clearly darker than what lies just inside them
      for (let y = 1; y < sh - 1; y++) for (let x = 1; x < sw - 1; x++) {
        const i = y * sw + x; if (!edge[i]) continue;
        let n = 0, sum = 0;
        for (const j of [i - 1, i + 1, i - sw, i + sw]) if (op(j) && !edge[j]) { n++; sum += lum(a[j]); }
        if (n && lum(a[i]) < sum / n - 120) ink.add(a[i]);
      }
      const W = big.width, H = big.height, K = W / sw, bg = big.getContext('2d'), id = bg.getImageData(0, 0, W, H), b = new Uint32Array(id.data.buffer);
      const dist = new Uint8Array(W * H), bo = (i) => (b[i] >>> 24) > 40;
      let layer = [];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x; if (!bo(i)) continue;
        if (x === 0 || y === 0 || x === W - 1 || y === H - 1 || !bo(i - 1) || !bo(i + 1) || !bo(i - W) || !bo(i + W)) { dist[i] = 1; layer.push(i); }
      }
      for (let k = 2; k <= K + 1 && layer.length; k++) {
        const next = [];
        for (const i of layer) for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < W * H && !dist[j] && bo(j)) { dist[j] = k; next.push(j); }
        layer = next;
      }
      // from the inside out: each outline pixel behind the fine edge takes the colour of its neighbour further in
      const todo = new Uint8Array(W * H);
      for (let i = 0; i < W * H; i++) if (dist[i] >= 2 && ink.has(b[i])) todo[i] = 1;
      for (let k = K + 1; k >= 2; k--) for (let i = 0; i < W * H; i++) {
        if (!todo[i] || dist[i] !== k) continue;
        let got = 0;
        for (const j of [i - 1, i + 1, i - W, i + W, i - W - 1, i - W + 1, i + W - 1, i + W + 1]) if (j >= 0 && j < W * H && bo(j) && !todo[j] && (dist[j] === 0 || dist[j] > k)) { got = b[j]; break; }
        if (got) { b[i] = got; todo[i] = 0; }
      }
      bg.putImageData(id, 0, 0);
      return big;
    }
    // Release 43 (the owner, 27 Nov 2026: "do a full audit to find out what is causing the lag on mobile devices when
    // walking ... proceed with all"): each sheet is kept as it came (small) and made ready at the size it is drawn on
    // this screen by a helper away from the game's screen (static/wild-sheets.js), so walking never stops while a new
    // Pokémon comes into view and a phone's memory holds only what is drawn: the same look (enlarged, outline thinned,
    // shrunk once), about a tenth of the memory. One not drawn for a while is let go and made again if it comes back.
    function walkGet(dex) {
      if (!o.walk) return null; // (release 28e: the Megas' and forms' own sets too; release 42: the costumes' too)
      let w = walks.get(dex);
      if (w) return w;
      w = { ready: false, dex }; walks.set(dex, w);
      fetch(o.walk(dex), { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((j) => {
        if (!j || !j.walk) { w.none = true; return; }
        const sh = j.shiny || null;   // (release 42: our own sheets carry their shiny sheets, made from the shiny picture)
        let left = 1 + (j.idle ? 1 : 0) + (j.fly ? 1 : 0) + (sh ? 1 + (sh.idle ? 1 : 0) + (sh.fly ? 1 : 0) : 0);
        const own = {};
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
            if (own.walk) w.own = own;   // its own shiny sheets: the same frames in the shiny colours
            w.ready = true;
          } catch (_) { w.none = true; }
        };
        const sheet = (into, k, sj) => { const im = new Image(); im.onload = () => { const s2 = { img: im, png: sj.png, fw: sj.fw, fh: sj.fh, n: Math.max(1, Math.round(im.width / sj.fw)), rows: Math.max(1, Math.round(im.height / sj.fh)), dur: (sj.dur && sj.dur.length ? sj.dur : [8]).map((tt) => (tt * 1000) / 60) }; s2.total = s2.dur.reduce((p1, p2) => p1 + p2, 0); into[k] = s2; if (--left === 0) finish(); }; im.onerror = () => { if (--left === 0) finish(); }; im.src = 'data:image/png;base64,' + sj.png; };
        sheet(w, 'walk', j.walk); if (j.idle) sheet(w, 'idle', j.idle); if (j.fly) sheet(w, 'fly', j.fly);
        if (sh) { sheet(own, 'walk', sh.walk); if (sh.idle) sheet(own, 'idle', sh.idle); if (sh.fly) sheet(own, 'fly', sh.fly); }
      }).catch(() => { w.none = true; });
      return w;
    }
    // The helper (a Worker with an OffscreenCanvas); where a browser has none, the same work on the page, one sheet at a
    // time between frames.
    let helper = null, helperOff = false, jobN = 0;
    const jobs = new Map();
    function sheetHelper() {
      if (helper || helperOff) return helper;
      try {
        if (typeof OffscreenCanvas === 'undefined' || typeof Worker === 'undefined' || !o.sheetWorker) throw new Error('none');
        helper = new Worker(o.sheetWorker);
        helper.onmessage = (ev) => { const done = jobs.get(ev.data.id); jobs.delete(ev.data.id); if (done) done(ev.data); };
        helper.onerror = () => { helperOff = true; helper = null; const all = [...jobs.values()]; jobs.clear(); all.forEach((done) => done({ error: 'helper' })); };
      } catch (_) { helperOff = true; helper = null; }
      return helper;
    }
    const mainQueue = [];
    function prepOnPage(s2, t, pal, done) {
      mainQueue.push(() => {
        try {
          let src = s2.img;
          if (pal) src = recolour({ img: s2.img }, pal).img;
          const big = thinEdge(scale2x(scale2x(src)), src);
          const fw = Math.max(1, Math.round(s2.fw * t)), fh = Math.max(1, Math.round(s2.fh * t));
          let cur = big;
          while (cur.width / 2 >= s2.n * fw * 1.2 && cur.height / 2 >= s2.rows * fh * 1.2) {
            const half = document.createElement('canvas'); half.width = Math.ceil(cur.width / 2); half.height = Math.ceil(cur.height / 2);
            const hg = half.getContext('2d'); hg.imageSmoothingEnabled = true; hg.imageSmoothingQuality = 'high'; hg.drawImage(cur, 0, 0, half.width, half.height); cur = half;
          }
          const kx = cur.width / s2.img.width, ky = cur.height / s2.img.height;
          const out = document.createElement('canvas'); out.width = s2.n * fw; out.height = s2.rows * fh;
          const og = out.getContext('2d'); og.imageSmoothingEnabled = true; og.imageSmoothingQuality = 'high';
          for (let r = 0; r < s2.rows; r++) for (let f = 0; f < s2.n; f++) og.drawImage(cur, f * s2.fw * kx, r * s2.fh * ky, s2.fw * kx, s2.fh * ky, f * fw, r * fh, fw, fh);
          done({ bmp: out, fw, fh });
        } catch (err) { done({ error: String(err) }); }
      });
      if (mainQueue.length === 1) setTimeout(function next() { const job = mainQueue.shift(); if (job) job(); if (mainQueue.length) setTimeout(next, 30); }, 0);
    }
    const preps = new Map();
    let sweptAt = 0;
    function prepGet(w, kind, shiny, t) {
      const now = performance.now();
      if (now - sweptAt > 4000) { // let go of what has not been drawn for twenty seconds
        sweptAt = now;
        for (const [k2, p2] of preps) if (p2.ready && now - p2.used > 20000) { if (p2.img && p2.img.close) p2.img.close(); preps.delete(k2); }
      }
      const key = `${w.dex}|${kind}|${shiny ? 1 : 0}|${t.toFixed(3)}`;
      let p = preps.get(key);
      if (p) { p.used = now; return p.ready ? p : null; }
      const s2 = shiny && w.own ? w.own[kind] : w[kind];
      if (!s2) return null;
      p = { ready: false, used: now }; preps.set(key, p);
      const pal = shiny && !w.own ? w.pal : null;
      const done = (r) => {
        if (r && r.bmp) { Object.assign(p, { img: r.bmp, fw: r.fw, fh: r.fh, ready: true }); return; }
        if (r && r.error === 'helper') { preps.delete(key); return; }   // the helper is gone: made on the page next time
        prepOnPage(s2, t, pal, (r2) => { if (r2 && r2.bmp) Object.assign(p, { img: r2.bmp, fw: r2.fw, fh: r2.fh, ready: true }); });
      };
      const hp = sheetHelper();
      if (hp) { const id = ++jobN; jobs.set(id, done); hp.postMessage({ id, png: s2.png, fw: s2.fw, fh: s2.fh, t, pal }); }
      else prepOnPage(s2, t, pal, done);
      return null;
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
      if (w.own || w.pal) return w;   // its own shiny sheets, or its shiny palette is known
      if (shinyWalks.has(dex)) return null;
      shinyWalks.set(dex, true);
      if (!o.still) return null;
      Promise.all([loadImg(o.still(dex, false, false)), loadImg(o.still(dex, true, false))]).then(([plain, shiny]) => {
        try { const pal = plain && shiny && shinyPalette(plain, shiny); if (pal) w.pal = pal; } catch (_) { /* drawn the older way */ }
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
      const kind = air ? 'fly' : flying && w.idle ? 'idle' : moving || !w.idle ? 'walk' : 'idle', s2 = w[kind];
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
      // (release 43: the sheet made ready at the size it is drawn at full size on this screen; smaller, or until it is
      // ready, shrunk from what there is)
      const zoom = o.zoom ? o.zoom() : 3, t = Math.round(Math.min(size(dex), MAX) * zoom) / (air ? air.bodyH : w.bodyH);
      const ready = prepGet(w, kind, shiny, t), X = Math.round(fx - (s2.fw * sc2) / 2), Y = Math.round(fy - lift - (air ? air.foot : w.foot) * sc2);
      c.imageSmoothingEnabled = true; c.imageSmoothingQuality = ready && Math.abs(sc2 * zoom - t) < 0.02 ? 'low' : 'high';
      if (ready) c.drawImage(ready.img, f * ready.fw, row * ready.fh, ready.fw, ready.fh, X, Y, s2.fw * sc2, s2.fh * sc2);
      else if (!shiny || w.own) { const sm = shiny ? w.own[kind] || s2 : s2; c.drawImage(sm.img, f * sm.fw, row * sm.fh, sm.fw, sm.fh, X, Y, s2.fw * sc2, s2.fh * sc2); }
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
      if (!o.hd || !(n > 0)) return e;   // (release 41: the costume Pokemon too, their own large pictures)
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
          const w = x1 - x0 + 1, h = y1 - y0 + 1;
          let out = document.createElement('canvas'); out.width = w; out.height = h;
          out.getContext('2d').drawImage(im, x0, y0, w, h, 0, 0, w, h);
          // (release 41: shrunk in halves down to about six times its drawn height, so it is drawn sharp, never blurred
          // or with a heavy edge, at any zoom)
          const want = o.species(dex) ? Math.max(48, size(dex) * 6) : MAX * 6;
          while (out.height / 2 >= want) {
            const half = document.createElement('canvas'); half.width = Math.max(1, Math.round(out.width / 2)); half.height = Math.max(1, Math.round(out.height / 2));
            const hg = half.getContext('2d'); hg.imageSmoothingEnabled = true; hg.imageSmoothingQuality = 'high'; hg.drawImage(out, 0, 0, half.width, half.height); out = half;
          }
          Object.assign(e, { img: out, w: out.width, h: out.height, n: 1, delays: [1000], total: 1000, ready: true, hd: true });
        } catch (_) { /* a picture that can't be read: the small one */ }
      };
      // (no large picture: a female form takes its kind's, Koraidon's and Miraidon's modes their own Pokemon's; failing
      // that, the plain one)
      const ALIAS = { 10264: 1007, 10265: 1007, 10266: 1007, 10267: 1007, 10268: 1008, 10269: 1008, 10270: 1008, 10271: 1008 };
      let tried = 0;
      im.onerror = () => {
        tried++;
        if (tried === 1 && String(dex).startsWith('female/')) { im.src = o.hd(n, shiny); return; }
        if (tried <= 2 && ALIAS[n]) { im.src = o.hd(ALIAS[n], shiny); tried = 3; return; }
        e.failed = true;
      };
      im.src = ALIAS[n] ? o.hd(ALIAS[n], shiny) : o.hd(dex, shiny);
      return e;
    }
    // Release 34e (the owner: "the map is still very laggy. especially towns"): a Pokémon's DNA colour tone and the
    // glow of its manner were worked out again for every Pokémon on every frame (a colour filter and a blurred shadow
    // on each picture drawn: heavy work for a phone's graphics chip, and the more Pokémon, as in a town, the worse).
    // Each picture is now coloured once (its tone) and its glow made once, both kept and reused; drawing them is as
    // light as drawing the plain picture. They look the same; the glow still pulses.
    const toneKept = new WeakMap(), glowKept = new WeakMap();
    let curTone = '', curAura = null;
    const canFilter = (() => { try { return 'filter' in document.createElement('canvas').getContext('2d'); } catch (_) { return false; } })();
    function kept(store, img, key, make) {
      let m = store.get(img); if (!m) { m = new Map(); store.set(img, m); }
      let cv = m.get(key);
      if (!cv) {
        cv = document.createElement('canvas'); cv.width = img.naturalWidth || img.width; cv.height = img.naturalHeight || img.height;
        make(cv.getContext('2d'), cv.width, cv.height);
        if (m.size >= 12) m.delete(m.keys().next().value);
        m.set(key, cv);
      }
      return cv;
    }
    const toned = (img, key) => (key && canFilter ? kept(toneKept, img, key, (g) => { g.filter = key; g.drawImage(img, 0, 0); }) : img);
    const glowOf = (img, rgb) => kept(glowKept, img, rgb, (g, w, h) => {
      if (canFilter) g.filter = 'blur(1.6px)';
      g.drawImage(img, 0, 0); g.filter = 'none';
      g.globalCompositeOperation = 'source-in'; g.fillStyle = `rgb(${rgb})`; g.fillRect(0, 0, w, h);
    });
    function draw(c, dex, shiny, x, y, opt, now) {
      const was = c.imageSmoothingEnabled, q = c.imageSmoothingQuality;
      // (release 30a, made strong in 30b: its manner and build on the map too: a deep lean, a crouch or a puffed chest,
      // a lively one bouncing high, a timid one shivering, a lazy one nodding off, a fierce one jabbing forward, a glow
      // in its manner's colour, and its mark over its head every few seconds)
      const tr = opt.traits;
      let r;
      if (tr) {
        const fx = x + 8, fy = y + 16, t = now + (opt.seed || 0), face = opt.flip ? 1 : opt.dir === 'left' ? -1 : 0;
        const still = !opt.moving && !(opt.body && opt.body.moving);
        const cyc = (period) => (t % period) / period; // 0..1 through a habit's cycle
        let lift = 0, jx = 0, lean = tr.lean * face, sxk = tr.hx * tr.build, syk = tr.hy;
        const breath = Math.sin(t / (520 * tr.dur)) * 0.03 * tr.depth;
        if (tr.temper === 'lively') lift = Math.abs(Math.sin(t / (still ? 210 : 160))) * (still ? 5 : 2.5);
        if (tr.temper === 'timid') { jx = Math.sin(t / 26) * (still ? 0.8 : 0.4); const q = cyc(2900); if (q < 0.12) { jx -= face * 3 * Math.sin(q / 0.12 * Math.PI); syk *= 0.92; } }
        if (tr.temper === 'fierce') { const q = cyc(3100); if (q < 0.14) { jx += face * 3.5 * Math.sin(q / 0.14 * Math.PI); lean += face * 6; } }
        if (tr.temper === 'lazy' && still) { const q = cyc(4300); if (q > 0.55 && q < 0.85) { lean += (face || 1) * 9 * Math.sin((q - 0.55) / 0.3 * Math.PI); syk *= 0.93; } }
        if (tr.temper === 'proud' && still) { const q = cyc(5100); if (q < 0.2) { syk *= 1 + 0.08 * Math.sin(q / 0.2 * Math.PI); lift += 2 * Math.sin(q / 0.2 * Math.PI); } }
        if (tr.temper === 'calm' && still) { lift += 1.5 + Math.sin(t / 900) * 1.5; jx += Math.sin(t / 1400) * 0.8; }
        c.save();
        curAura = tr.aura ? [tr.aura, 0.55 + 0.35 * Math.sin(t / 380)] : null;
        c.translate(fx + jx, fy - lift);
        c.rotate((lean * Math.PI) / 180);
        c.scale(sxk * (1 - breath * 0.5), syk * (1 + breath));
        c.translate(-fx, -fy);
        // (release 34c: its own tone from its DNA, as in battle and the menus)
        curTone = tr.tone ? `brightness(${(1 + (tr.tone[0] - 1) * 0.5).toFixed(2)}) saturate(${(1 + (tr.tone[1] - 1) * 0.5).toFixed(2)}) hue-rotate(${Math.round((tr.tone[2] || 0) * 0.5)}deg)` : ''; // (half as strong as in battle: on a small picture it reads stronger)
        try { r = drawInner(c, dex, shiny, x, y, opt, now); } finally { curTone = ''; curAura = null; }
        c.restore();
        // its mark over its head for a second and a half every few seconds
        if (r !== false && tr.mark && opt.marks !== false) {
          const q = cyc(4200 + ((tr.g[0] * 2500) | 0));
          if (q < 0.3) {
            const k = q / 0.3, hy = fy - top(dex, opt) * (opt.far || 1) - 6 - k * 6;
            c.save(); c.globalAlpha = k < 0.15 ? k / 0.15 : k > 0.8 ? (1 - k) / 0.2 : 1;
            c.font = '11px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'bottom';
            c.fillText(tr.mark, fx + (face || 1) * 6, hy); c.restore();
          }
        }
      } else r = drawInner(c, dex, shiny, x, y, opt, now);
      c.imageSmoothingEnabled = was; if (q) c.imageSmoothingQuality = q;
      return r;
    }
    const root3d = () => (window.WA3D && window.WA3D.sprite ? window.WA3D : null);
    // Its 3D picture on the map: its body as tall as its picture would be, its feet on the spot, its shadow under it.
    function draw3d(c, s3, dex, x, y, opt, q) {
      const { k, moving, pace, sgn, hopLift, t } = q;
      // (its whole 3D body, wings and tail and all, is measured: drawn a third larger than a picture would be, a Mega
      // larger still, so it stands well over its trainer; kept within a room's ceiling)
      const H = q.H;
      const flying = k === 'fly' && !opt.perch;
      let yaw = (sgn === 1 ? -1 : 1) * (flying ? 0.7 : 1.15); // (facing left, or right; a flier turned more to us, its open wings seen)
      if (opt.back) yaw = Math.PI;        // walking away
      else if (opt.dir === 'down') yaw = -0.35 * sgn;
      s3.set({ moving: moving && !flying, fly: flying, speed: pace === 'walk' ? 1 : pace === 'run' ? 1.5 : 2, yaw });
      let lift = hopLift + (opt.hop ? 2 : 0);
      if (flying) lift += (opt.alt != null ? opt.alt : opt.motion === 'hover' ? 12 : alt(dex, opt)) + Math.sin(t / 240) * 2;
      else if (k === 'float') lift += 5 + Math.sin(t / 380) * 1.8;
      const b = s3.box, bh = Math.max(4, b.y1 - b.y0), sc = H / bh, W = (b.x1 - b.x0) * sc;
      const fx = x + 8, fy = y + 16, a = opt.alpha == null ? 1 : opt.alpha;
      if (!opt.noShadow) {
        const k2 = lift > 7 ? 1 / (1 + (lift - 7) / 30) : 1;
        c.globalAlpha = a * (lift > 7 ? 0.08 + 0.12 * k2 : 0.24) * (opt.far ? 0.5 : 1); c.fillStyle = '#000';
        c.beginPath(); c.ellipse(fx, fy - 1, Math.max(4, W * 0.33) * (lift > 7 ? 0.45 + 0.4 * k2 : 1), Math.max(1.3, W * 0.1) * (lift > 7 ? 0.5 + 0.4 * k2 : 1), 0, 0, TAU); c.fill();
        c.globalAlpha = 1;
      }
      c.save(); c.globalAlpha = a; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
      const S = s3.canvas.width, cx = (b.x0 + b.x1) / 2;
      c.drawImage(s3.canvas, Math.round(fx - cx * sc), Math.round(fy - lift - b.y1 * sc), S * sc, S * sc);
      c.restore();
      return true;
    }
    function drawInner(c, dex, shiny, x, y, opt, now) {
      // (release 41, the owner: "update the pokemon designs and size in the map only ... no more blurry, no more
      // inconsistent design": every Pokemon on the map, the Buddy, the wild ones, the town's, flying and swimming, from
      // its one large picture (Pokemon HOME, its shiny, its forms, Megas, Gigantamax, the costumes' own), seen front on
      // (turned for left and right); the older moving pictures, walking sheets and 3D models are no longer used here)
      // (release 43: the large picture only where it is drawn, a Pokémon with no moving sheet or in clothes; the rest
      // keep its small one for their measures: a phone no longer loads and holds a large picture for each)
      const wkP = (!opt.wear && opt.emerge == null) ? walkGet(dex) : null, hasWalk = !!(wkP && wkP.ready);
      const useHd = !wkP || wkP.none;
      let e = useHd ? hdGet(dex, shiny) : get(dex, shiny, false);
      if (!e.ready && useHd) e = get(dex, shiny, false);
      // (a big one: its sharp picture, once it has come)
      let hdUse = false;
      // (release 29g, the owner: "mega evolution pokemons look like still images": a Mega or another form whose animated
      // picture is about as large as it is drawn keeps it, smoothed, and moves; the sharp still one only when it is not)
      const H0 = Math.max(opt.minSize || 0, Math.min(size(dex), MAX * 1.4)) * (opt.far || 1);
      void H0; void HD_MIN;
      if (e.hd) { c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; if (!hasWalk) hdUse = true; }
      if (!e.ready) return false;
      const g = gait(dex), st = g.st;
      const soar = opt.motion === 'soar';
      let k = opt.motion === 'hover' || soar ? 'fly' : g.k;
      const H = Math.max(opt.minSize || 0, Math.min(size(dex), opt.cap || MAX * 1.4)) * (opt.far || 1), sc = H / e.h, W = e.w * sc; // minSize: big enough to carry the trainer (release 20b)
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
      // Release 33b (the owner: "Buddy mega and mega walkers still look like still images that are being dragged around
      // and flipping like thin papers and very small ... Some npc flying pokemon dont even open their wings"): its 3D
      // model, when it has one (static/wild-3d.js `sprite`), turned the way it goes, stepping, its wings open and
      // beating as it flies. (Swimming, digging and dressed for winter it keeps its picture.)
      if (!hasWalk && wkP && wkP.none && o.model && root3d() && !opt.wear && opt.emerge == null && g.body !== 'burrow' && !swim && !opt.noModel) {
        const n = parseInt(String(dex).replace('female/', ''), 10);
        // (one with its own manner is drawn as itself; others of a kind going the same way share one picture: a flock)
        const key3 = opt.traits ? String(opt.seed || '') : `${opt.back ? 'b' : sgn}`;
        // (its place by priority: the Buddy and the one carrying the trainer, then a wild one met, then the rest; its
        // picture as sharp as it shows: its body about half the picture's height)
        const dev = (c.getTransform ? Math.abs(c.getTransform().a) : 1) * (window.devicePixelRatio || 1);
        const want = H * dev * 1.9, px3 = want <= 170 ? 160 : want <= 270 ? 256 : 384;
        const s3 = n > 0 ? root3d().sprite({ url: `${o.model}/${n}${shiny ? '-shiny' : ''}.glb`, key: key3, traits: opt.traits || null, max: !!opt.max, prio: opt.prio || 0, px: px3 }) : null;
        if (window.WA_MAPLOG) window.WA_MAPLOG.push([dex, s3 && s3.ready ? '3d' : '2d', opt.prio || 0]);
        if (s3 && s3.ready) return draw3d(c, s3, dex, x, y, opt, { H, k, moving, pace, sgn, hopLift, t });
      }
      // Release 22b: its own walk in eight directions, where the set has it.
      if (!hdUse && !opt.wear && opt.emerge == null && g.body !== 'burrow') {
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
      // Release 29f (the owner: "not a fan of the new pokemon animation its buggy ... improve 2x all pokemon animations in
      // everywhere they're seen. without any bug or errors"): a Pokémon drawn from its picture moves as one body; it is
      // never cut into pieces any more (the cut legs, wings and bands showed as tears and seams, worst on the sharp
      // pictures). Walking on two legs it rocks from foot to foot, settling a little as each foot lands; on four it
      // stretches and gathers; a flier's whole body lifts on each downstroke and gives on the upstroke; a serpent or a fish
      // sways along its length (sheared from its base, so it bends smoothly); turning round it narrows and widens again.
      let shear = 0;
      const step2 = Math.sin(ph * TAU), land = Math.abs(Math.cos(ph * TAU));
      if (mode === 'biped' && moving) { rot += step2 * (g.heavy ? 0.06 : 0.042) * amt; jx += step2 * 0.5 * amt; sy *= 1 - land * 0.035 * amt; sx *= 1 + land * 0.025 * amt; }
      else if ((mode === 'quad' || mode === 'multi') && moving) { const g2 = Math.sin(ph * TAU * 2); sx *= 1 + g2 * 0.03 * amt; sy *= 1 - g2 * 0.025 * amt; rot += step2 * 0.025 * amt; }
      else if (k === 'fly' && mode !== 'serpent' && !opt.perch && !swim) { const period = H > 48 ? 560 : H > 28 ? 400 : 230; const beat = Math.sin((t / period) * TAU); sy *= 1 + beat * 0.045; sx *= 1 - beat * 0.03; lift += Math.max(0, beat) * clamp(H * 0.035, 0.6, 2.5); }
      if (mode === 'serpent' && st.serpent !== 'hover') { const wave = ph * TAU * 0.9 + t / (moving ? 650 : 1000); shear = Math.sin(wave) * (moving || swim ? 0.2 : 0.09); rot += Math.cos(wave) * 0.03; if (st.serpent === 'heavy') lift += Math.abs(Math.sin(wave)) * amt; }
      else if (mode === 'fish') { shear = Math.sin(t / 420 + ph * TAU) * 0.1; }
      // (release 41b, the owner: "I dont want to see them back and forth like a thin paper i want to see volume": no squeezing
      // flat through a turn; with its own sheets it steps round its eight views, with a 3D model it turns in the round)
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
      // (release 34e: its kept toned picture, and its kept glow drawn just behind it, a little larger, pulsing)
      const src = toned(e.img, curTone), glow = curAura ? glowOf(e.img, curAura[0]) : null, pulse = curAura ? curAura[1] : 0;
      const part = (sx0, sy0, sw, sh, ox, oy, f) => {
        if (f !== 1) { c.save(); c.scale(f, 1); }
        const dx = -W / 2 + sx0 * sc + ox, dy = -H + sy0 * sc + oy, dw = sw * sc + 0.3, dh = sh * sc + 0.4;
        if (glow) { const ga = c.globalAlpha, k = 0.12; c.globalAlpha = ga * pulse; c.drawImage(glow, sxp + sx0, sy0, sw, sh, dx - (dw * k) / 2, dy - (dh * k) / 2, dw * (1 + k), dh * (1 + k)); c.globalAlpha = ga; }
        c.drawImage(src, sxp + sx0, sy0, sw, sh, dx, dy, dw, dh);
        if (f !== 1) c.restore();
      };
      if (shear) c.transform(1, 0, -shear, 1, 0, 0); // (sheared from its base: the top sways the most)
      if (mode === 'burrow') {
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
    function top(dex, opt = {}) { const k = kind(dex); return Math.min(size(dex), opt.cap || MAX * 1.4) + (k === 'fly' ? alt(dex, opt) + 2 : k === 'float' ? 6 : 0); }
    // Whether it is up in the air high enough to pass over roofs and trees (drawn above them).
    function aloft(dex, opt = {}) { return kind(dex) === 'fly' && alt(dex, opt) >= 24; }

    return { size, kind, gait, alt, aloft, draw, top, get, STYLE };
  }

  // Release 30a (the owner: "i also want each pokemon to be unique, like 2 same pokemons look different from the battle
  // stage. adamant pokemons look agressive, calm pokemons look calm, etc, and diferences on dna like size weight gender
  // etc should also show in battle stage. this will show everwhere pokemons appear"). Its nature sets its manner:
  //   fierce (Adamant, Brave, Naughty, Lonely, Rash): leans toward its foe, low, quick hard breaths, an anger mark;
  //   proud (Bold, Sassy): chest out, leaning back, slow, a sparkle;
  //   lazy (Relaxed, Lax): drooping, big slow breaths, dozing off;
  //   lively (Jolly, Hasty, Naive, Impish): bouncing, quick, a note;
  //   timid (Timid, Mild, Bashful): shrinking back, crouched, quick shallow breaths, a sweat drop;
  //   calm (Calm, Gentle, Careful, Quiet, Modest, Serious): upright, slow deep breaths, a leaf on the breeze;
  //   steady (Hardy, Docile, Quirky): as it is (its personality picks its mark).
  // Its DNA gives the rest: its size and build (stockier or leaner by its weight), its own rhythm, a slightly different
  // tone of body. The same table serves the battle (static/wild-stage.js), the map and the menus (static/wild.js).
  const TEMPER = { Adamant: 'fierce', Brave: 'fierce', Naughty: 'fierce', Lonely: 'fierce', Rash: 'fierce', Bold: 'proud', Sassy: 'proud', Relaxed: 'lazy', Lax: 'lazy', Jolly: 'lively', Hasty: 'lively', Naive: 'lively', Impish: 'lively', Timid: 'timid', Mild: 'timid', Bashful: 'timid', Calm: 'calm', Gentle: 'calm', Careful: 'calm', Quiet: 'calm', Modest: 'calm', Serious: 'calm' };
  // Release 30b (the owner: "we also have mints that alters each pokemon's temperament like adamant mint etc. so take
  // that into consideration. individualism is not yet enough. The identity and differences in their animations are too
  // subtle. make it really different and really unique, it should be in-your-face"): a mint's nature sets the manner
  // (it changes how it carries itself, not only its stats); every manner is now strong and unmistakable: a deep lean,
  // a real crouch or puffed-up chest, a glow in its manner's colour, its mark every few seconds, and a habit it acts out
  // every few seconds (`tic`): a fierce one charges at its foe, a timid one flinches back and shivers, a lively one
  // hops and hops again, a lazy one nods off and jerks awake, a proud one rises up and shines, a calm one floats and
  // sways, a steady one shifts its weight.
  const MANNER = {
    fierce: { dur: 0.5, depth: 1.6, lean: 9, hx: 1.07, hy: 0.92, lift: 0, mark: '💢', aura: '255, 59, 48', tic: 'charge', every: [2400, 4200] },
    proud: { dur: 1.4, depth: 1.25, lean: -7, hx: 0.95, hy: 1.09, lift: 0, mark: '✨', aura: '255, 205, 60', tic: 'pose', every: [3800, 6200] },
    lazy: { dur: 2.5, depth: 1.7, lean: 7, hx: 1.08, hy: 0.89, lift: 0, mark: '💤', aura: '160, 140, 255', tic: 'nod', every: [3200, 5600] },
    lively: { dur: 0.42, depth: 1.1, lean: 0, hx: 1, hy: 1, lift: -14, mark: '♪', aura: '255, 225, 90', tic: 'hop', every: [1800, 3200] },
    timid: { dur: 0.34, depth: 0.5, lean: -9, hx: 1.06, hy: 0.86, lift: 0, mark: '💧', aura: '140, 210, 255', tic: 'flinch', every: [2000, 3600] },
    calm: { dur: 2.1, depth: 1.6, lean: 0, hx: 1, hy: 1.03, lift: 0, mark: '🍃', aura: '190, 255, 215', tic: 'float', every: [4500, 7500] },
    steady: { dur: 1, depth: 1.15, lean: 2.5, hx: 1.02, hy: 0.98, lift: 0, mark: '', aura: '', tic: 'shift', every: [4500, 7500] },
  };
  const PERS_MARK = { rowdy: '💢', angry: '💢', intense: '💢', ferocious: '💢', peeved: '💢', scowling: '💢', joyful: '♪', smiley: '♪', upbeat: '♪', excited: '♪', vigor: '♪', 'pumped-up': '♪', jittery: '💧', flustered: '💧', teary: '💧', unsure: '💧', 'zero-energy': '💤', 'zoned-out': '💤', slump: '💤', 'absent-minded': '💤', prideful: '✨', thorny: '✨', charismatic: '✨', calm: '🍃', kindly: '🍃', humble: '🍃', intellectual: '🍃' };
  function traits(mon) {
    if (!mon) return null;
    const nat = mon.mint || mon.nature; // (release 30b: a mint's nature sets its manner)
    const temper = TEMPER[nat] || 'steady', m = MANNER[temper];
    const dna = typeof mon.dna === 'string' && /^[0-9a-f]{32}$/i.test(mon.dna) ? mon.dna : '';
    const g = [0, 2, 4, 6, 8, 10, 12, 14].map((i) => (dna ? parseInt(dna.slice(i, i + 2), 16) / 255 : 0.5));
    const female = mon.gender === 'f', male = mon.gender === 'm';
    return Object.assign({ temper, nature: nat, g, size: mon.size ?? 128, heft: mon.heft ?? 128, female }, m, {
      mark: m.mark || PERS_MARK[mon.pers] || '',
      // a broader stance for a male, a slimmer one for a female
      hx: m.hx * (male ? 1.04 : female ? 0.96 : 1), hy: m.hy * (female ? 1.02 : 1),
      // its own tone of body: brightness, saturation and a touch of hue, all from its DNA
      tone: [0.88 + g[4] * 0.24, 0.8 + g[5] * 0.45, Math.round((g[6] - 0.5) * 22)],
      // its size and build, shown wide: 0.7 to 1.3 as tall, 0.82 to 1.18 as wide
      scale: 0.7 + 0.6 * ((mon.size ?? 128) / 255), build: 0.82 + 0.36 * ((mon.heft ?? 128) / 255),
    });
  }
  root.WAMons = { create, TRAINER, MIN, MAX, STYLE, traits };
})(typeof window !== 'undefined' ? window : globalThis);
