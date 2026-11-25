// Wild Adventures: the sky of the Celestial Highlands, Region 8 (release 29b; the owner, 24 Nov 2026: "make Temple 8
// feel like a magnificent civilization built high above the clouds ... realistic, continuously moving 3D cloud
// animations ... different layers, densities, sizes, and movement speeds ... Some clouds should slowly pass in front of
// or behind temples ... occasional mist ... distant floating islands, waterfalls falling into the clouds ... Birds flying
// in groups and flocks at different altitudes ... Occasionally spawn large flying Pokémon such as Lugia, Dragonite,
// Charizard, Rayquaza ... Some should fly from below the clouds, gradually rise above them ... celestial light rays ...
// Wind effects").
//
// Drawn in layers, back to front, each moving at its own speed as the trainer walks (parallax), so the islands float
// with the depth of the sky under and around them:
//   the sky          its colour by the game's hour (dawn, day, dusk, night with stars and the moon), the sun's glow
//   far islands      small floating islands in the distance, hazy, some with a waterfall pouring off into the clouds
//   the cloud sea    great banks of cloud far below, drifting with the wind
//   near islands     bigger islands, nearer, their waterfalls falling into the cloud sea
//   low flyers       Pokémon flying under the clouds: small and hazed, seen between the cloud banks
//   middle clouds    looser clouds just under the islands, passing below the bridges
//   ... the map (the islands you walk on), with clouds lying low on the ground among the ruins, in front of some
//   things and behind others (drawn in the map's own order) ...
//   flyers           flocks and lone flyers at their own height for their size, casting shadows; some land on the
//                    pillars, statues and roofs and rest there a while
//   front clouds     now and then a cloud drifts over everything, close, and the temples show through it
//   mist and rays    thin mist drifting; the sun's rays slanting down through the clouds (gold at dawn and dusk)
//   high flyers      the great ones (Lugia, Rayquaza, Dragonite ...), uncommon: across the sky on a curving way, round
//                    a temple or an island, or up from under the clouds through them and on high over everything
// Only to look at: none of them is battled or caught, and none blocks the way. Used by static/wild.js:
// `WASky.create(kit)`; Pokémon drawn with static/wild-mons.js.
(function (root) {
  'use strict';
  const TAU = Math.PI * 2;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (v) => { const q = clamp(v, 0, 1); return q * q * (3 - 2 * q); };
  const mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
  const css = (c, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;
  // A steady random number for a seed (the same island and cloud every time).
  const hash = (n) => { let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
  const seq = (seed) => { let i = 0; return () => hash(seed * 7919 + i++ * 104729); };
  const wrap = (v, p) => ((v % p) + p) % p;

  // The sky's colours through the day (the game's hour): top, horizon, cloud light, cloud shade, haze, sun.
  const KEYS = [
    [0, { top: [12, 18, 48], hor: [38, 50, 102], hi: [118, 128, 172], lo: [46, 54, 92], sun: 0 }],
    [4.6, { top: [14, 20, 54], hor: [44, 56, 110], hi: [124, 132, 176], lo: [50, 58, 96], sun: 0 }],
    [6.2, { top: [112, 120, 196], hor: [255, 186, 156], hi: [255, 232, 222], lo: [176, 142, 170], sun: 0.7 }],
    [8.5, { top: [84, 158, 236], hor: [198, 232, 255], hi: [255, 255, 255], lo: [178, 198, 226], sun: 1 }],
    [16.5, { top: [80, 152, 232], hor: [204, 234, 255], hi: [255, 255, 255], lo: [180, 198, 226], sun: 1 }],
    [18.6, { top: [86, 66, 146], hor: [255, 148, 108], hi: [255, 216, 182], lo: [156, 112, 146], sun: 0.75 }],
    [20.2, { top: [22, 24, 64], hor: [70, 60, 116], hi: [132, 128, 176], lo: [56, 56, 98], sun: 0 }],
    [24, { top: [12, 18, 48], hor: [38, 50, 102], hi: [118, 128, 172], lo: [46, 54, 92], sun: 0 }],
  ];
  function palette(h) {
    let i = 0; while (i < KEYS.length - 2 && h >= KEYS[i + 1][0]) i++;
    const [h0, a] = KEYS[i], [h1, b] = KEYS[i + 1], k = smooth((h - h0) / (h1 - h0));
    return { top: mix(a.top, b.top, k), hor: mix(a.hor, b.hor, k), hi: mix(a.hi, b.hi, k), lo: mix(a.lo, b.lo, k), sun: a.sun + (b.sun - a.sun) * k, night: h >= 20.2 || h < 4.6 };
  }

  // ---------------------------------------------------------------- clouds, drawn once each (for each light)
  // A cumulus cloud: puffs heaped highest in the middle, lit from above (light on top, shade underneath), its base
  // flatter, its edges soft. `kind`: 'heap' (tall), 'bank' (long and low), 'wisp' (thin, for mist and the high sky).
  const cloudCache = new Map();
  function cloud(seed, kind, w, h, pal, bucket) {
    const key = `${seed}|${kind}|${w}|${h}|${bucket}`;
    if (cloudCache.has(key)) return cloudCache.get(key);
    if (cloudCache.size > 400) cloudCache.clear();
    const pad = 6, K = 3, c = document.createElement('canvas'); c.width = (w + pad * 2) * K; c.height = (h + pad * 2) * K;   // (release 40: drawn at three times the size, shown smoothed)
    const g = c.getContext('2d'), r = seq(seed);
    g.scale(K, K); g.translate(pad, pad);
    const n = kind === 'bank' ? 9 + Math.floor(r() * 5) : kind === 'wisp' ? 6 + Math.floor(r() * 4) : 5 + Math.floor(r() * 4);
    const puffs = [];
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? 0.5 : i / (n - 1), bump = Math.sin(u * Math.PI);
      const rad = kind === 'wisp' ? h * (0.32 + 0.18 * r()) : h * (kind === 'bank' ? 0.22 + 0.2 * bump : 0.2 + 0.32 * bump) * (0.85 + 0.3 * r());
      const px = w * (0.1 + 0.8 * u) + (r() - 0.5) * w * 0.06;
      const py = kind === 'wisp' ? h * 0.5 + (r() - 0.5) * h * 0.2 : h * 0.86 - rad * (0.7 + 0.25 * r());
      puffs.push([px, py, rad]);
    }
    if (kind !== 'wisp') for (let i = 0; i < Math.floor(n / 2); i++) { const a = puffs[1 + Math.floor(r() * (n - 2))]; puffs.push([a[0] + (r() - 0.5) * a[2], a[1] - a[2] * 0.5, a[2] * (0.45 + 0.25 * r())]); }
    // Its shade underneath, its body lit from the top left, a touch of light on the tops.
    g.fillStyle = css(pal.lo, 0.9);
    for (const [x, y, rad] of puffs) { g.beginPath(); g.arc(x, y + rad * 0.2, rad, 0, TAU); g.fill(); }
    for (const [x, y, rad] of puffs) {
      const gr = g.createRadialGradient(x - rad * 0.3, y - rad * 0.45, rad * 0.1, x, y, rad * 1.05);
      gr.addColorStop(0, css(pal.hi)); gr.addColorStop(0.55, css(mix(pal.hi, pal.lo, 0.28))); gr.addColorStop(1, css(mix(pal.hi, pal.lo, 0.62)));
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
    }
    // A flat, soft base.
    if (kind !== 'wisp') {
      g.globalCompositeOperation = 'destination-out';
      const fade = g.createLinearGradient(0, h * 0.8, 0, h + pad); fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
      g.fillStyle = fade; g.fillRect(-pad, h * 0.8, w + pad * 2, h * 0.2 + pad * 2);
      g.globalCompositeOperation = 'source-over';
    }
    let out = c;
    try { // soft edges
      const s = document.createElement('canvas'); s.width = c.width; s.height = c.height;
      const q = s.getContext('2d'); q.filter = kind === 'wisp' ? `blur(${2.2 * K}px)` : `blur(${0.8 * K}px)`; q.drawImage(c, 0, 0); out = s;
    } catch (_) { /* no filters: sharper edges */ }
    out.pad = pad; out.lw = w + pad * 2; out.lh = h + pad * 2;
    cloudCache.set(key, out);
    return out;
  }

  // ---------------------------------------------------------------- floating islands in the distance
  const isleCache = new Map();
  function isle(seed, w, pal, bucket, haze) {
    const key = `${seed}|${w}|${bucket}|${haze}`;
    if (isleCache.has(key)) return isleCache.get(key);
    if (isleCache.size > 120) isleCache.clear();
    const r = seq(seed), top = Math.max(6, Math.round(w * (0.18 + r() * 0.08))), under = Math.round(w * (0.55 + r() * 0.35));
    // (release 40: drawn at four times the size and shown smoothed, so the far islands are no longer blocky)
    const K = 4, c = document.createElement('canvas'); c.width = (w + 4) * K; c.height = (top + under + 24) * K;
    const g = c.getContext('2d'), cx = w / 2 + 2, ty = 22; g.scale(K, K);
    const h = (col) => css(mix(col, pal.hor, haze));
    // The rock underneath, narrowing to a point: layers of stone, roots hanging.
    g.fillStyle = h([120, 104, 92]);
    g.beginPath(); g.moveTo(2, ty + top * 0.5);
    const steps = 7;
    for (let i = 0; i <= steps; i++) { const u = i / steps, x = 2 + w * u; g.lineTo(x, ty + top * 0.5 + Math.sin(u * Math.PI) * under * (0.65 + r() * 0.35)); }
    g.lineTo(w + 2, ty + top * 0.5); g.closePath(); g.fill();
    g.fillStyle = h([92, 78, 70]);
    g.beginPath(); g.moveTo(cx, ty + top * 0.5 + under * 0.95); g.lineTo(cx + w * 0.3, ty + top * 0.6); g.lineTo(w + 2, ty + top * 0.5); g.lineTo(cx + w * 0.12, ty + top * 0.5 + under * 0.5); g.closePath(); g.fill();
    g.fillStyle = h([150, 132, 116]);
    for (let i = 0; i < 4; i++) g.fillRect(4 + r() * (w - 12), ty + top * 0.55 + r() * under * 0.4, 3 + r() * w * 0.2, 1);
    g.fillStyle = h([74, 120, 64]);
    for (let i = 0; i < 5; i++) { const x = 6 + r() * (w - 12); g.fillRect(x, ty + top * 0.5, 1, 3 + r() * 8); }
    // The grassy top, lit, with trees and now and then a little temple or arch.
    g.fillStyle = h([108, 172, 92]); g.beginPath(); g.ellipse(cx, ty + top * 0.45, w / 2, top / 2, 0, 0, TAU); g.fill();
    g.fillStyle = h([140, 200, 116]); g.beginPath(); g.ellipse(cx - w * 0.08, ty + top * 0.38, w * 0.36, top * 0.3, 0, 0, TAU); g.fill();
    const trees = 1 + Math.floor(r() * 4);
    for (let i = 0; i < trees; i++) {
      const x = cx + (r() - 0.5) * w * 0.7, y = ty + top * 0.4 + (r() - 0.5) * top * 0.4, s = 3 + r() * w * 0.07;
      g.fillStyle = h([70, 120, 70]); g.beginPath(); g.arc(x, y - s, s, 0, TAU); g.fill();
      g.fillStyle = h([100, 156, 88]); g.beginPath(); g.arc(x - s * 0.3, y - s * 1.2, s * 0.55, 0, TAU); g.fill();
    }
    const temple = r();
    if (temple < 0.45 && w > 40) { // white columns and a gold roof
      const tw = w * 0.32, tx = cx + (r() - 0.5) * w * 0.25 - tw / 2, th = tw * 0.55, by = ty + top * 0.42;
      g.fillStyle = h([236, 232, 222]); g.fillRect(tx, by - th, tw, th);
      g.fillStyle = h([196, 190, 178]); for (let i = 0; i < 4; i++) g.fillRect(tx + 1 + i * (tw - 3) / 3, by - th, 2, th);
      g.fillStyle = h([224, 186, 90]); g.beginPath(); g.moveTo(tx - 2, by - th); g.lineTo(tx + tw / 2, by - th - tw * 0.3); g.lineTo(tx + tw + 2, by - th); g.closePath(); g.fill();
    } else if (temple < 0.65 && w > 30) { // a broken arch
      const ax = cx + (r() - 0.5) * w * 0.3, by = ty + top * 0.42, aw = w * 0.22;
      g.strokeStyle = h([226, 220, 206]); g.lineWidth = 2.5; g.beginPath(); g.moveTo(ax - aw / 2, by); g.lineTo(ax - aw / 2, by - aw * 0.6); g.arc(ax, by - aw * 0.6, aw / 2, Math.PI, 1.7 * Math.PI); g.stroke();
    }
    const out = { c, cw: w + 4, ch: top + under + 24, cx, ty, top, under, w, fall: r() < 0.55 ? cx + (r() - 0.5) * w * 0.6 : null };
    isleCache.set(key, out);
    return out;
  }

  function create(kit) {
    // kit: { mons (static/wild-mons.js), data() (the game's data), hour() (the game's hour, 0-24 with minutes) }
    const M = kit.mons;
    const stats = { flocks: 0, solos: 0, great: 0, perched: 0, fronts: 0 };
    let mapId = '', lastNow = 0;
    const flyers = [];      // every Pokémon in the sky
    const fronts = [];      // clouds drifting over everything
    let nextFlock = 0, nextSolo = 0, nextGreat = 0, nextFront = 0, nextPerch = 0;
    let roster = null, perches = [], marks = [], lowClouds = [];
    let wind = 1, gust = 0, gustAt = 0;

    // ------------------------------------------------------------ who flies here (from the places' own lists)
    // The great flyers: winged Legendary and Mythical Pokémon and the biggest, most impressive flyers, whichever the
    // game has (the owner: "Do not limit majestic NPC appearances exclusively to Legendary and Mythical Pokémon").
    const GREAT = [249, 250, 384, 149, 6, 373, 468, 381, 380, 144, 145, 146, 717, 641, 642, 645, 18, 142, 334, 330, 715, 823, 628, 635, 398, 227, 357, 887, 704, 706, 621, 612, 330, 445, 715, 1007, 1008, 892, 488, 487, 483, 484, 643, 644, 646, 791, 792, 800, 890];
    // Release 37a (the owner, 25 Nov 2026: "Npc pokemon in region 8 doesnt match the region. The region is described as
    // majestic. Pick the right pokemon. They dont follow the rarity ... way too many"): the Celestial Highlands' Pokémon on the
    // map are majestic kinds only (dragons, regal birds, guardians of the ruins, the elegant and the celestial), each as
    // often as its rarity there says (its weight in the place's list).
    const MAJESTIC = new Set([6, 18, 35, 36, 38, 59, 78, 131, 134, 135, 136, 142, 149, 176, 196, 197, 227, 234, 282, 330, 334, 337, 338, 344, 350, 357, 373, 376, 398, 437,
      445, 448, 468, 470, 471, 475, 521, 561, 579, 609, 612, 623, 628, 635, 637, 655, 663, 700, 706, 715, 784, 823, 887, 899, 936, 937, 956, 973, 998, 1000, 1018]);
    const wpickDex = (list) => { let s = 0; for (const x of list) s += x.w; let r = Math.random() * s; for (const x of list) { r -= x.w; if (r <= 0) return x.dex; } return list[list.length - 1].dex; };
    function rosterOf() {
      if (roster) return roster;
      const D = kit.data && kit.data();
      if (!D || !D.species || !D.regions) return null;
      const byKey = D.species, byNum = new Map();
      for (const s of Object.values(byKey)) if (s && s.id && !s.costume && !s.dynamax && !(s.mega)) byNum.set(s.id, s);
      const reg = D.regions.find((r) => r.id === 'celestial');
      // (release 37a: majestic flyers only, each weighted by how common it is in the region's lists)
      const weight = new Map();
      for (const a of (reg ? reg.areas : [])) for (const w of a.wild || []) {
        const s = byKey[w.p]; if (!s || s.legend || s.myth || s.mega || s.dynamax || s.costume) continue;
        if (M.kind(s.id) !== 'fly' || !MAJESTIC.has(s.id)) continue;
        weight.set(s.id, (weight.get(s.id) || 0) + (w.w || 1));
      }
      const small = [], mid = [];
      for (const [id, w] of weight) { const s = byNum.get(id); if (!s) continue; (s.height <= 12 ? small : mid).push({ dex: id, w }); }
      const great = [...new Set(GREAT)].filter((n) => byNum.has(n) && (M.kind(n) === 'fly' || n === 384 || n === 483 || n === 484 || n === 487 || n === 644 || n === 643 || n === 646 || n === 890 || n === 800));
      roster = { small: small.length ? small : [{ dex: 176, w: 2 }, { dex: 334, w: 1 }], mid: mid.length ? mid : [{ dex: 334, w: 3 }, { dex: 18, w: 2 }, { dex: 468, w: 1 }, { dex: 628, w: 1 }], great: great.length ? great : [149, 6, 18], byNum };
      return roster;
    }
    const sp = (n) => roster && roster.byNum.get(n);

    // ------------------------------------------------------------ the map's own landmarks
    function learn(m) {
      perches = []; marks = []; lowClouds = [];
      const H = { pillar: 30, statue: 34, obelisk: 42, crystal: 26, column: 30 };
      for (const p of m.props || []) if (H[p.k]) perches.push({ x: p.x * 16 + 8, y: p.y * 16 + 14, h: H[p.k], who: null });
      for (const q of (kit.perches ? kit.perches(m) : [])) perches.push({ x: q[0], y: q[1], h: q[2], who: null });
      for (const s of m.monuments || []) if (/palace|parthenon|ziggurat|rotunda|spire|nest|statue/.test(s.k)) marks.push({ x: (s.x + s.w / 2) * 16, y: (s.y + s.h / 2) * 16 - 30, r: Math.max(70, s.w * 9) });
      for (const b of m.buildings || []) if (b.kind === 'dtemple' || b.kind === 'pyramid' || b.kind === 'palace') marks.push({ x: (b.x + b.w / 2) * 16, y: (b.y + b.h / 2) * 16, r: Math.max(70, b.w * 9) });
      // Low cloud lying on the islands' edges and among the ruins (in the map's own order: in front of some things,
      // behind others).
      const r = seq(808);
      let tries = 0;
      while (lowClouds.length < Math.min(60, Math.floor(m.w * m.h / 340)) && tries++ < 4000) {
        const x = Math.floor(r() * m.w), y = Math.floor(r() * m.h);
        const c = m.t[y][x];
        if (c === '_' || c === ';') continue;
        const edge = [[0, 1], [1, 0], [-1, 0], [0, -1], [0, 2], [2, 0], [-2, 0]].some(([a, b]) => m.t[y + b] && m.t[y + b][x + a] === '_');
        const ruins = m.z[y][x] === 'celestial_ruins' || m.z[y][x] === 'seraph_temples' || m.z[y][x] === 'cloudfall_cascades';
        if (!edge && !(ruins && r() < 0.25)) continue;
        lowClouds.push({ x: x * 16 + 8, y: y * 16 + 12, w: 40 + Math.floor(r() * 50), h: 16 + Math.floor(r() * 10), seed: 300 + lowClouds.length, ph: r() * TAU, drift: 6 + r() * 12 });
      }
      for (const lc of (m.cloudBanks || [])) lowClouds.push(Object.assign({ ph: 0, drift: 8, seed: 900 + lowClouds.length }, lc));
    }

    // ------------------------------------------------------------ flyers
    // Each flyer has a depth: 0 far below the clouds, 0.5 at the islands, 1 high above everything. Its place is kept
    // relative to where the trainer was when it appeared (so a change of depth never makes it jump).
    function flyer(o) {
      const f = Object.assign({ dex: 16, depth: 0.5, x: 0, y: 0, vx: 40, vy: 0, born: lastNow, seed: Math.random() * 9000, body: { px: 0, py: 0 }, alpha: 1, gone: false }, o);
      flyers.push(f);
      return f;
    }
    const factor = (d) => (d < 0.5 ? 0.42 + d * 1.16 : 1 + (d - 0.5) * 0.34);   // parallax: 0.42 far below, 1 at the islands, 1.17 high
    const scaleAt = (d) => (d < 0.5 ? 0.42 + d * 1.16 : 1 + (d - 0.5) * 0.16);
    // (its place is in the map's pixels as they were when it set off; the farther its layer, the less it moves with the camera)
    function screenOf(f, ox, oy) { const k = factor(f.depth); return [f.x - f.ox0 - (ox - f.ox0) * k, f.y - f.oy0 - (oy - f.oy0) * k]; }
    function startFlock(cam, now, depth) {
      const R = rosterOf(); if (!R) return;
      const dex = wpickDex(R.small.concat(R.mid)), n = 2 + Math.floor(rnd(0, 3)), fromLeft = Math.random() < 0.5; // (release 37a: two to four)
      const sx = fromLeft ? -60 : cam.bw + 60, sy = rnd(0.15, 0.85) * cam.bh;
      const ang = rnd(-0.35, 0.35) + (fromLeft ? 0 : Math.PI), speed = rnd(36, 62) * (0.7 + depth * 0.6);
      const form = pick(['v', 'v', 'line', 'loose']), lead = { x: cam.ox + sx, y: cam.oy + sy, head: ang, speed, turn: 0, turnAt: now + rnd(2500, 6000) };
      const group = { lead, form, members: [], depth };
      for (let i = 0; i < n; i++) {
        const side = i % 2 ? 1 : -1, rank = Math.ceil(i / 2), gap = (M.size(dex) * scaleAt(depth) + 8);
        const slot = form === 'line' ? [i * gap, 0] : form === 'loose' ? [rnd(0, 3) * gap, rnd(-1.4, 1.4) * gap] : [rank * gap * 0.9, side * rank * gap * 0.8];
        group.members.push(flyer({ dex, depth, group, slot, x: lead.x - cam.ox + cam.ox, y: lead.y, ox0: cam.ox, oy0: cam.oy, alt: depth >= 0.5 ? M.alt(dex) + rnd(0, 10) : 0 }));
      }
      // (positions are in the flock's own layer, kept relative to the camera when it set off)
      for (const f of group.members) { f.x = lead.x; f.y = lead.y; }
      stats.flocks++;
    }
    function startSolo(cam, now) {
      const R = rosterOf(); if (!R) return;
      const dex = wpickDex(R.mid.concat(R.small)), depth = pick([0.2, 0.5, 0.5, 0.5, 0.7]), fromLeft = Math.random() < 0.5;
      flyer({ dex, depth, x: cam.ox + (fromLeft ? -50 : cam.bw + 50), y: cam.oy + rnd(0.1, 0.9) * cam.bh, ox0: cam.ox, oy0: cam.oy, head: rnd(-0.4, 0.4) + (fromLeft ? 0 : Math.PI), speed: rnd(40, 70), turnAt: now + rnd(1500, 4000), turn: 0, alt: M.alt(dex) + rnd(0, 12), solo: true });
      stats.solos++;
    }
    // A great one: across the sky, round a landmark, or up from under the clouds.
    function startGreat(cam, now, forced) {
      const R = rosterOf(); if (!R) return false;
      const dex = forced || pick(R.great), s = sp(dex) || {};
      const near = marks.filter((k) => Math.abs(k.x - (cam.ox + cam.bw / 2)) < cam.bw * 1.2 && Math.abs(k.y - (cam.oy + cam.bh / 2)) < cam.bh * 1.2);
      const how = forced ? 'rise' : near.length && Math.random() < 0.4 ? 'circle' : Math.random() < 0.45 ? 'rise' : 'cross';
      const fromLeft = Math.random() < 0.5, big = (s.height || 30) >= 40;
      const f = flyer({ dex, great: true, how, ox0: cam.ox, oy0: cam.oy, alt: 0, speed: rnd(46, 70) * (big ? 0.85 : 1), until: now + 60000 });
      if (how === 'cross') {
        // A long curving way from one side to the other, high up, rising and falling a little.
        f.depth = 0.82 + rnd(0, 0.16);
        f.p0 = [cam.ox + (fromLeft ? -140 : cam.bw + 140), cam.oy + rnd(0.1, 0.9) * cam.bh];
        f.p2 = [cam.ox + (fromLeft ? cam.bw + 160 : -160), cam.oy + rnd(0.1, 0.9) * cam.bh];
        f.p1 = [(f.p0[0] + f.p2[0]) / 2 + rnd(-60, 60), (f.p0[1] + f.p2[1]) / 2 + rnd(-1, 1) * cam.bh * 0.6];
        f.len = Math.hypot(f.p2[0] - f.p0[0], f.p2[1] - f.p0[1]) * 1.15; f.t = 0;
      } else if (how === 'circle') {
        // Round a temple or an island, two or three times, then away.
        const k = pick(near);
        f.depth = 0.66 + rnd(0, 0.12); f.c = [k.x, k.y - 20]; f.r = k.r + rnd(20, 60); f.ox0 = 0; f.oy0 = 0; f.useWorld = true;
        f.a = rnd(0, TAU); f.dir = Math.random() < 0.5 ? 1 : -1; f.laps = rnd(1.6, 3); f.done = 0;
        f.enter = [f.c[0] + Math.cos(f.a) * (cam.bw + 200), f.c[1] + Math.sin(f.a) * (cam.bh + 160)]; f.in = 0;
      } else {
        // Up from under the clouds: it starts small and hazy far below, climbs through the cloud layer and goes on
        // high over everything.
        f.depth = 0.04; f.x = cam.ox + rnd(0.15, 0.85) * cam.bw; f.y = cam.oy + cam.bh + 40; f.head = -Math.PI / 2 + rnd(-0.5, 0.5); f.rise = rnd(0.07, 0.1);
      }
      stats.great++;
      return true;
    }
    function startPerch(m, cam, now) {
      const R = rosterOf(); if (!R) return;
      const free = perches.filter((p) => !p.who && p.x > cam.ox - 40 && p.x < cam.ox + cam.bw + 40 && p.y > cam.oy - 20 && p.y < cam.oy + cam.bh + 60);
      if (!free.length) return;
      const p = pick(free), dex = wpickDex(R.small.length ? R.small : R.mid), fromLeft = p.x - cam.ox > cam.bw / 2 ? false : true;
      const f = flyer({ dex, depth: 0.5, useWorld: true, ox0: 0, oy0: 0, x: fromLeft ? cam.ox - 40 : cam.ox + cam.bw + 40, y: p.y - rnd(40, 90), perchAt: p, stage: 'in', alt: M.alt(dex) + 10, speed: rnd(40, 56) });
      p.who = f; stats.perched++;
    }

    function update(dt, now, m, cam) {
      lastNow = now;
      if (!m || !m.celestial) { if (mapId) { flyers.length = 0; fronts.length = 0; mapId = ''; } return; }
      if (m.id !== mapId) { mapId = m.id; flyers.length = 0; fronts.length = 0; learn(m); nextFlock = now + 1500; nextSolo = now + 4000; nextGreat = now + rnd(25000, 50000); nextFront = now + rnd(6000, 15000); nextPerch = now + 3000; }
      if (!rosterOf()) return;
      // The wind: steady, with gusts now and then.
      if (now > gustAt) { gust = rnd(0.6, 1.8); gustAt = now + rnd(5000, 14000); }
      wind += (gust - wind) * Math.min(1, dt / 2500);
      const night = palette(kit.hour()).night;
      const live = (d) => flyers.filter((f) => !f.gone && (d == null || (f.group ? f.group.depth === d : false))).length;
      if (now > nextFlock) {
        nextFlock = now + rnd(night ? 40000 : 20000, night ? 70000 : 40000); // (release 37a: far fewer)
        if (flyers.filter((f) => f.group).length < 8) startFlock(cam, now, pick([0.12, 0.25, 0.5, 0.5, 0.5, 0.8]));
      }
      if (now > nextSolo) { nextSolo = now + rnd(14000, 30000); if (flyers.filter((f) => f.solo).length < 1) startSolo(cam, now); }
      if (now > nextPerch) { nextPerch = now + rnd(18000, 36000); if (flyers.filter((f) => f.perchAt).length < 2) startPerch(m, cam, now); }
      if (now > nextGreat) { nextGreat = now + rnd(110000, 220000); if (!flyers.some((f) => f.great) && Math.random() < 0.85) startGreat(cam, now); }
      if (now > nextFront) { nextFront = now + rnd(14000, 34000); if (fronts.length < 2) { const fromLeft = wind >= 0; fronts.push({ x: fromLeft ? -260 : cam.bw + 40, y: rnd(-20, cam.bh * 0.8), w: Math.round(rnd(160, 260)), h: Math.round(rnd(60, 96)), seed: Math.floor(rnd(1, 9999)), a: rnd(0.32, 0.5) }); stats.fronts++; } }
      void live;
      for (const f of fronts) f.x += dt / 1000 * (10 + wind * 9);
      for (let i = fronts.length - 1; i >= 0; i--) if (fronts[i].x > cam.bw + 300) fronts.splice(i, 1);
      // Flocks: the leader wanders a little; the others keep their places behind it.
      const groups = new Set(flyers.filter((f) => f.group && !f.gone).map((f) => f.group));
      for (const g of groups) {
        const L = g.lead;
        if (now > L.turnAt) { L.turn = rnd(-0.25, 0.25); L.turnAt = now + rnd(2000, 6000); if (Math.random() < 0.25) g.form = pick(['v', 'line', 'loose']); }
        L.head += L.turn * dt / 1000;
        L.x += Math.cos(L.head) * L.speed * dt / 1000; L.y += Math.sin(L.head) * L.speed * 0.8 * dt / 1000;
        const ux = Math.cos(L.head), uy = Math.sin(L.head);
        for (const f of g.members) {
          const wob = Math.sin(now / 650 + f.seed) * 2.5;
          const tx = L.x - ux * f.slot[0] - uy * (f.slot[1] + wob), ty = L.y - uy * f.slot[0] + ux * (f.slot[1] + wob);
          f.x += (tx - f.x) * Math.min(1, dt / 400); f.y += (ty - f.y) * Math.min(1, dt / 400);
        }
      }
      for (const f of flyers) {
        if (f.gone) continue;
        if (f.solo) {
          if (now > f.turnAt) { f.turn = rnd(-0.5, 0.5); f.turnAt = now + rnd(1200, 3500); }
          f.head += f.turn * dt / 1000;
          f.x += Math.cos(f.head) * f.speed * dt / 1000; f.y += Math.sin(f.head) * f.speed * 0.8 * dt / 1000;
        } else if (f.great) {
          if (f.how === 'cross') {
            f.t += f.speed * dt / 1000 / f.len;
            const t = f.t, a = (1 - t) * (1 - t), b = 2 * (1 - t) * t, c = t * t;
            f.x = a * f.p0[0] + b * f.p1[0] + c * f.p2[0]; f.y = a * f.p0[1] + b * f.p1[1] + c * f.p2[1];
            f.alt = Math.sin(t * Math.PI * 2) * 10;
            if (t >= 1) f.gone = true;
          } else if (f.how === 'circle') {
            const w = f.speed / f.r;
            f.a += f.dir * w * dt / 1000; f.done += w * dt / 1000 / TAU;
            const px = f.c[0] + Math.cos(f.a) * f.r, py = f.c[1] + Math.sin(f.a) * f.r * 0.62;
            if (f.in < 1) { f.in = Math.min(1, f.in + dt / 3500); const k = smooth(f.in); f.x = f.enter[0] + (px - f.enter[0]) * k; f.y = f.enter[1] + (py - f.enter[1]) * k; }
            else if (f.done < f.laps) { f.x = px; f.y = py; }
            else { const tx = -Math.sin(f.a) * f.dir, ty = Math.cos(f.a) * f.dir; f.x += tx * f.speed * 1.2 * dt / 1000; f.y += ty * f.speed * 0.9 * dt / 1000; f.depth = Math.min(0.95, f.depth + dt / 9000); }
            f.alt = 14 + Math.sin(now / 1400 + f.seed) * 6;
          } else {
            f.depth = Math.min(1, f.depth + f.rise * dt / 1000);
            const sp2 = f.speed * (0.5 + f.depth * 0.7);
            f.head += Math.sin(now / 2300 + f.seed) * 0.15 * dt / 1000;
            f.x += Math.cos(f.head) * sp2 * dt / 1000; f.y += Math.sin(f.head) * sp2 * 0.8 * dt / 1000;
            f.alt = f.depth > 0.5 ? (f.depth - 0.5) * 60 : 0;
          }
          if (now > f.until) f.gone = true;
        } else if (f.perchAt) {
          const p = f.perchAt;
          if (f.stage === 'in') {
            const dx = p.x - f.x, dy = p.y - f.y, d = Math.hypot(dx, dy);
            const sp2 = Math.min(f.speed, d * 1.4 + 8);
            f.x += dx / (d || 1) * sp2 * dt / 1000; f.y += dy / (d || 1) * sp2 * dt / 1000;
            f.alt += (p.h - f.alt) * Math.min(1, dt / 900);
            if (d < 2) { f.stage = 'rest'; f.x = p.x; f.y = p.y; f.alt = p.h; f.leave = now + rnd(9000, 26000); }
          } else if (f.stage === 'rest') {
            if (now > f.leave) { f.stage = 'out'; f.head = rnd(0, TAU); }
          } else {
            f.alt += dt / 1000 * 22; f.x += Math.cos(f.head) * f.speed * dt / 1000; f.y += Math.sin(f.head) * f.speed * 0.8 * dt / 1000;
          }
        }
        // Off the screen for good: gone (a perch is free again).
        const [sx, sy] = f.useWorld ? [f.x - cam.ox, f.y - cam.oy] : screenOf(f, cam.ox, cam.oy);
        const far = sx < -340 || sy < -300 || sx > cam.bw + 340 || sy > cam.bh + 300;
        if (far && now - f.born > 4000 && !(f.great && f.how === 'circle' && f.done < f.laps)) f.gone = true;
        f.body.px = sx + cam.ox; f.body.py = sy + cam.oy;
      }
      for (let i = flyers.length - 1; i >= 0; i--) if (flyers[i].gone) { const f = flyers[i]; if (f.perchAt && f.perchAt.who === f) f.perchAt.who = null; flyers.splice(i, 1); }
    }

    function drawFlyer(c, f, ox, oy, now, layer) {
      const [sx, sy] = f.useWorld ? [f.x - ox, f.y - oy] : screenOf(f, ox, oy);
      if (sx < -200 || sy < -200 || sx > c.canvas.width + 200 || sy > c.canvas.height + 260) return;
      const s = scaleAt(f.depth) * (f.great ? 1 : 1), vx = f.body.vx || 0;
      const head = f.head != null ? f.head : f.group ? f.group.lead.head : 0;
      const ang = f.how === 'circle' ? f.a + f.dir * Math.PI / 2 : f.how === 'cross' ? Math.atan2(f.p2[1] - f.p0[1], f.p2[0] - f.p0[0]) : head;
      const cx = Math.cos(ang), cy = Math.sin(ang);
      const dir = Math.abs(cx) >= Math.abs(cy) * 0.8 ? (cx > 0 ? 'right' : 'left') : cy > 0 ? 'down' : 'up';
      const resting = f.perchAt && f.stage === 'rest';
      c.save();
      if (layer === 'low') c.globalAlpha = 0.55 + f.depth * 0.6;
      M.draw(c, f.dex, false, sx - 8, sy - 16, { motion: resting ? '' : 'soar', perch: resting, dir, flip: dir === 'right', back: dir === 'up', seed: f.seed, alt: f.alt || 0, far: s, cap: f.great ? 200 : undefined, body: f.body, noShadow: layer !== 'mid' || resting, alpha: layer === 'low' ? 0.6 + f.depth : null }, now);
      void vx;
      c.restore();
    }

    // ------------------------------------------------------------ drawing
    // Behind the map: the sky, the far islands, the cloud sea, low flyers, the middle clouds.
    function back(c, m, ox, oy, W, H, now) {
      const hr = kit.hour(), pal = palette(hr), bucket = Math.round(hr * 2) / 2;
      // The sky.
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, css(pal.top)); g.addColorStop(0.7, css(mix(pal.top, pal.hor, 0.75))); g.addColorStop(1, css(pal.hor));
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      if (pal.night) {
        for (let i = 0; i < 90; i++) { const x = wrap(hash(i * 3) * 1400 - ox * 0.05, 1400), y = wrap(hash(i * 3 + 1) * 900 - oy * 0.05, 900); if (x > W || y > H) continue; c.globalAlpha = 0.4 + 0.4 * Math.sin(now / (500 + i * 13) + i); c.fillStyle = i % 7 ? '#ffffff' : '#bcd4ff'; c.fillRect(x, y, i % 11 ? 1 : 2, i % 11 ? 1 : 2); }
        c.globalAlpha = 1;
        const mx = wrap(W * 0.78 - ox * 0.02, W + 80) - 40, my = H * 0.16; const mg = c.createRadialGradient(mx, my, 2, mx, my, 40); mg.addColorStop(0, 'rgba(240,244,255,.9)'); mg.addColorStop(0.2, 'rgba(220,230,255,.35)'); mg.addColorStop(1, 'rgba(200,215,255,0)');
        c.fillStyle = mg; c.fillRect(mx - 40, my - 40, 80, 80); c.fillStyle = '#f2f4ff'; c.beginPath(); c.arc(mx, my, 7, 0, TAU); c.fill(); c.fillStyle = 'rgba(200,206,230,.8)'; c.beginPath(); c.arc(mx + 2, my - 1, 2, 0, TAU); c.fill();
      } else if (pal.sun > 0) {
        const sx = W * 0.2 - ox * 0.02, sy = H * 0.12; const sg = c.createRadialGradient(sx, sy, 2, sx, sy, Math.max(W, H) * 0.55);
        sg.addColorStop(0, `rgba(255,250,224,${0.75 * pal.sun})`); sg.addColorStop(0.12, `rgba(255,240,200,${0.3 * pal.sun})`); sg.addColorStop(1, 'rgba(255,240,200,0)');
        c.fillStyle = sg; c.fillRect(0, 0, W, H);
      }
      const drift = now / 1000 * 4 * wind;
      // Far islands (very far: slow, small, hazy).
      layerIsles(c, ox, oy, W, H, now, pal, bucket, { f: 0.16, period: [1500, 1100], n: 7, seed: 11, w: [24, 58], haze: 0.62, drift: drift * 0.1 });
      // The cloud sea far below.
      layerClouds(c, ox, oy, W, H, pal, bucket, { f: 0.3, period: [1200, 900], n: 22, seed: 101, w: [130, 240], h: [50, 80], kind: 'bank', alpha: 0.95, drift: drift * 0.35, shade: 0.2 });
      // Nearer islands, their waterfalls falling into the cloud sea.
      layerIsles(c, ox, oy, W, H, now, pal, bucket, { f: 0.38, period: [1700, 1300], n: 5, seed: 23, w: [60, 120], haze: 0.35, drift: drift * 0.2 });
      // Flyers under the clouds.
      for (const f of flyers) if (!f.useWorld && f.depth < 0.42) drawFlyer(c, f, ox, oy, now, 'low');
      // The middle clouds, just under the islands.
      layerClouds(c, ox, oy, W, H, pal, bucket, { f: 0.62, period: [1000, 760], n: 9, seed: 202, w: [90, 170], h: [36, 60], kind: 'heap', alpha: 0.72, drift: drift * 0.7, shade: 0 });
      for (const f of flyers) if (!f.useWorld && f.depth >= 0.42 && f.depth < 0.5) drawFlyer(c, f, ox, oy, now, 'low');
    }
    function layerClouds(c, ox, oy, W, H, pal, bucket, o) {
      const r = seq(o.seed), [PX, PY] = o.period;
      const p2 = o.shade ? { hi: mix(pal.hi, pal.lo, o.shade), lo: pal.lo } : pal;
      for (let i = 0; i < o.n; i++) {
        const bx = r() * PX, by = r() * PY, w = Math.round(o.w[0] + r() * (o.w[1] - o.w[0])), h = Math.round(o.h[0] + r() * (o.h[1] - o.h[0])), sd = Math.floor(r() * 99999);
        const sp2 = 0.7 + r() * 0.6;
        const x = wrap(bx - ox * o.f + o.drift * sp2, PX) - w, y = wrap(by - oy * o.f, PY) - h;
        for (let ix = x; ix < W; ix += PX) for (let iy = y; iy < H; iy += PY) {
          if (ix + w + 12 < 0 || iy + h + 12 < 0) continue;
          const im = cloud(sd, o.kind, w, h, p2, bucket);
          c.globalAlpha = o.alpha; const sm = c.imageSmoothingEnabled; c.imageSmoothingEnabled = true; c.drawImage(im, ix - im.pad, iy - im.pad, im.lw, im.lh); c.imageSmoothingEnabled = sm;
        }
      }
      c.globalAlpha = 1;
    }
    function layerIsles(c, ox, oy, W, H, now, pal, bucket, o) {
      const r = seq(o.seed), [PX, PY] = o.period;
      for (let i = 0; i < o.n; i++) {
        const bx = r() * PX, by = r() * PY, w = Math.round(o.w[0] + r() * (o.w[1] - o.w[0])), sd = Math.floor(r() * 99999), bob = r() * TAU;
        const I = isle(sd, w, pal, bucket, o.haze);
        const x = wrap(bx - ox * o.f + o.drift, PX) - I.cw, y = wrap(by - oy * o.f, PY) - I.ch + Math.sin(now / 3000 + bob) * 2;
        for (let ix = x; ix < W; ix += PX) for (let iy = y; iy < H; iy += PY) {
          if (ix + I.cw < 0 || iy + I.ch + 80 < 0) continue;
          if (I.fall != null) { // its waterfall, falling and fading into the clouds
            const fx = Math.round(ix + I.fall), top = iy + I.ty + I.top * 0.55, len = 36 + w * 0.6;
            const gr = c.createLinearGradient(0, top, 0, top + len); gr.addColorStop(0, css(mix([200, 232, 255], pal.hor, o.haze), 0.85)); gr.addColorStop(1, css(mix([230, 244, 255], pal.hor, o.haze), 0));
            c.fillStyle = gr; c.fillRect(fx - 1, top, Math.max(2, w * 0.04), len);
            c.fillStyle = css(mix([255, 255, 255], pal.hor, o.haze), 0.55);
            for (let k = 0; k < 3; k++) { const yy = top + wrap(now / 14 + k * len / 3, len); c.fillRect(fx, yy, 1, 3); }
          }
          const sm = c.imageSmoothingEnabled; c.imageSmoothingEnabled = true; c.drawImage(I.c, ix, iy, I.cw, I.ch); c.imageSmoothingEnabled = sm;
        }
      }
    }
    // The low clouds lying on the islands: things in the map's own order.
    function push(things, ox, oy, W, H, now) {
      if (!mapId) return;
      const hr = kit.hour(), pal = palette(hr), bucket = Math.round(hr * 2) / 2;
      for (const lc of lowClouds) {
        const x = lc.x + Math.sin(now / 9000 * (0.6 + lc.drift / 20) + lc.ph) * lc.drift - ox, y = lc.y - oy;
        if (x < -lc.w - 20 || y < -40 || x > W + lc.w || y > H + 40) continue;
        things.push({ y: lc.y + 6, draw: (c) => { const im = cloud(lc.seed, 'bank', lc.w, lc.h, pal, bucket); const cc = c || kit.ctx(); cc.globalAlpha = 0.62 + 0.12 * Math.sin(now / 4000 + lc.ph); const sm = cc.imageSmoothingEnabled; cc.imageSmoothingEnabled = true; cc.drawImage(im, x - lc.w / 2 - im.pad, y - lc.h * 0.7 - im.pad, im.lw, im.lh); cc.imageSmoothingEnabled = sm; cc.globalAlpha = 1; } });
      }
      // Flyers at the islands' height, and those resting on pillars and roofs: in the map's order too.
      for (const f of flyers) {
        if (!(f.useWorld || (f.depth >= 0.5 && f.depth < 0.78))) continue;
        const [, sy] = f.useWorld ? [0, f.y - oy] : screenOf(f, ox, oy);
        const resting = f.perchAt && f.stage === 'rest';
        things.push({ y: resting ? f.perchAt.y + 1 : 1e7 + sy + oy, draw: () => drawFlyer(kit.ctx(), f, ox, oy, now, 'mid') });
      }
    }
    // Over everything: the high flyers, front clouds, mist and the sun's rays.
    function over(c, m, ox, oy, W, H, now) {
      if (!mapId) return;
      const hr = kit.hour(), pal = palette(hr), bucket = Math.round(hr * 2) / 2;
      for (const f of flyers) if (!f.useWorld && f.depth >= 0.78) drawFlyer(c, f, ox, oy, now, 'high');
      // Thin mist, drifting with the wind.
      for (let i = 0; i < 4; i++) {
        const w = W * 1.1, x0 = wrap(now / (90 + i * 22) * wind + i * 211 - ox * 1.2, W + w) - w, y0 = wrap(i * 97 + Math.sin(now / 5000 + i) * 18 - oy * 1.2, H + 60) - 30;
        const gr = c.createLinearGradient(0, y0, 0, y0 + 34); gr.addColorStop(0, css(pal.hi, 0)); gr.addColorStop(0.5, css(pal.hi, 0.14)); gr.addColorStop(1, css(pal.hi, 0));
        c.fillStyle = gr; c.fillRect(x0, y0, w, 34);
      }
      // Clouds drifting over everything, close: the temples show through them.
      for (const fc of fronts) { const im = cloud(fc.seed, 'heap', fc.w, fc.h, pal, bucket); c.globalAlpha = fc.a; const sm = c.imageSmoothingEnabled; c.imageSmoothingEnabled = true; c.drawImage(im, fc.x, fc.y, im.lw, im.lh); c.imageSmoothingEnabled = sm; }
      c.globalAlpha = 1;
      // The sun's rays slanting through the clouds (gold at dawn and dusk; none at night).
      if (pal.sun > 0) {
        const warm = hr < 8 || hr > 17.5, col = warm ? [255, 206, 140] : [255, 250, 226];
        c.save(); c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 4; i++) {
          const x = wrap(i * 173 + now / 400 * (i % 2 ? 1 : -0.6) - ox * 0.3, W + 260) - 160, w = 22 + (i * 17) % 30, k = (0.035 + 0.03 * Math.sin(now / 2600 + i * 2)) * pal.sun * (warm ? 1.4 : 1);
          const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, css(col, k)); gr.addColorStop(1, css(col, 0));
          c.fillStyle = gr; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + w, 0); c.lineTo(x + w + H * 0.55, H); c.lineTo(x + H * 0.55 - w * 0.3, H); c.closePath(); c.fill();
        }
        c.restore();
      }
    }
    // The wind's strength now (for the map's grass, banners and spray): about 0.6 to 1.8.
    const windNow = () => wind;
    // For the page's own checks: bring a great one now.
    function test(dex) { const cam = kit.cam(); return startGreat(cam, lastNow, dex); }
    return { update, back, push, over, wind: windNow, stats, test, flyers, palette };
  }

  root.WASky = { create, palette, cloud };
})(window);
