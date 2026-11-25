// Wild Adventures: the great buildings and monuments of Regions 7 and 8 (release 29c; the owner, 24 Nov 2026: "Massive
// celestial temples. Floating palaces. Giant golden and white marble structures. Enormous pillars and decorative arches.
// Suspended walkways and bridges. Grand staircases ... Large statues of Legendary Pokémon. Glowing crystals and celestial
// decorations. Floating gardens and beautiful water features. Ancient ruins partially covered by clouds ... Temples
// should have different architectural designs"; and for the Solstice Desert: "Ancient pyramids of different sizes. Giant
// stone monuments ... Giant statues of Pokémon. Ancient ruins with glowing inscriptions ... partially buried").
//
// Each monument stands on its footprint of tiles (blocked by the map, static/wild-map.js `monument`) and rises above it
// in 2.5D: its front faces the trainer, its roofs and tops seen from above. Each is drawn once into a picture of its own
// and kept; only what moves (glow, water, flames, banners, sparkles) is drawn every frame. Drawn in the map's own order
// (the trainer walks behind a statue and in front of it).
//   palace      a floating palace of white marble and gold: a stepped plinth, a portico of columns, a great gold
//               dome on a drum of windows, two towers with domes and spires, banners
//   parthenon   a temple of columns under a pediment with a carved frieze, gold at its corners
//   ziggurat    a stepped temple of white tiers, a shrine on top with a glowing crystal
//   rotunda     a round colonnade under a dome (an observatory), a ring of light about it
//   spire       a tall slender tower with golden rings turning round it
//   statue      a giant statue of a Pokémon on a stepped pedestal, in marble, gold or sandstone (its own picture,
//               turned to stone)
//   arch        a great arch over the way, its keystone gold (sandstone and carved in the desert)
//   crystal     a cluster of tall glowing crystals, sparkling
//   fountain    a tiered fountain of marble, its water falling and rippling
//   nest        a great nest of branches on a rock, where flyers gather
//   deck        an observation deck at an island's edge: a balustrade, a telescope, lamps
//   ruin        broken columns and fallen blocks, moss on them
//   garden      a floating garden: flower beds, low hedges, a little tree
//   obelisk     a tall obelisk with inscriptions glowing in turn (the desert)
//   steppyramid a stepped pyramid with a temple on top (the desert)
//   buried      the top of a great statue's head and the tops of columns standing out of the sand
//   pavilion    an open pavilion of columns with a cloth roof (the oases)
// Used by static/wild.js: `WAMonu.create(kit)`.
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, T = 16;
  const hash = (n) => { let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
  const seq = (seed) => { let i = 0; return () => hash(seed * 7919 + i++ * 104729); };
  // The stones: [light, face, shade, line].
  const STONE = {
    marble: ['#fbf8f2', '#ece6da', '#cfc6b6', '#b6ab98'],
    gold: ['#ffe9a0', '#e8c25a', '#b98a2e', '#8a6420'],
    sand: ['#f0d6a0', '#dcb878', '#b8925a', '#94703e'],
    sandDark: ['#d8b47a', '#c09860', '#9a7444', '#76552e'],
    rose: ['#f6e0d4', '#e6c4b2', '#c49c88', '#a07a68'],
  };

  // ---------------------------------------------------------------- pieces
  function rect(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  // A block seen in 2.5D: its top (depth `d` px) above its front (height `h` px), its left edge lit.
  function block(g, x, y, w, d, h, s) {
    rect(g, x, y, w, d, s[0]); rect(g, x, y + d, w, h, s[1]);
    rect(g, x, y + d, w, 1, s[3]); rect(g, x, y + d + h - 1, w, 1, s[3]);
    rect(g, x + w - 2, y + d, 2, h, s[2]);
  }
  // A column: shaft with fluting, base and capital.
  function column(g, x, y, w, h, s, gold) {
    rect(g, x - 1, y + h - 3, w + 2, 3, s[2]); rect(g, x - 1, y, w + 2, 3, gold ? STONE.gold[1] : s[2]);
    rect(g, x, y + 3, w, h - 6, s[1]); rect(g, x, y + 3, Math.max(1, Math.floor(w / 3)), h - 6, s[0]);
    rect(g, x + w - 1, y + 3, 1, h - 6, s[2]);
    for (let i = 1; i < w - 1; i += 2) rect(g, x + i, y + 4, 1, h - 8, 'rgba(0,0,0,.06)');
  }
  // A dome: a half-ellipse, lit from the upper left, with ribs.
  function dome(g, cx, by, rx, ry, s) {
    const gr = g.createRadialGradient(cx - rx * 0.4, by - ry * 0.7, 1, cx, by - ry * 0.3, Math.max(rx, ry) * 1.2);
    gr.addColorStop(0, s[0]); gr.addColorStop(0.5, s[1]); gr.addColorStop(1, s[2]);
    g.fillStyle = gr; g.beginPath(); g.ellipse(cx, by, rx, ry, 0, Math.PI, TAU); g.closePath(); g.fill();
    g.strokeStyle = s[3]; g.globalAlpha = 0.35; g.lineWidth = 1;
    for (let i = 1; i < 6; i++) { const a = Math.PI + (i / 6) * Math.PI; g.beginPath(); g.moveTo(cx, by - ry); g.quadraticCurveTo(cx + Math.cos(a) * rx * 0.9, by - ry * 0.4, cx + Math.cos(a) * rx, by); g.stroke(); }
    g.globalAlpha = 1; rect(g, cx - rx, by - 1, rx * 2, 2, s[3]);
  }
  function spireTop(g, cx, y, h, s) { g.fillStyle = s[1]; g.beginPath(); g.moveTo(cx - 3, y + h); g.lineTo(cx, y); g.lineTo(cx + 3, y + h); g.closePath(); g.fill(); rect(g, cx - 1, y + 2, 1, h - 3, s[0]); g.fillStyle = s[0]; g.beginPath(); g.arc(cx, y, 1.6, 0, TAU); g.fill(); }
  function pediment(g, x, y, w, h, s, gold) {
    g.fillStyle = s[1]; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x + w / 2, y); g.lineTo(x + w, y + h); g.closePath(); g.fill();
    g.fillStyle = s[0]; g.beginPath(); g.moveTo(x + 4, y + h - 1); g.lineTo(x + w / 2, y + 3); g.lineTo(x + w / 2, y + h - 1); g.closePath(); g.fill();
    rect(g, x - 2, y + h, w + 4, 3, gold ? STONE.gold[1] : s[2]);
    if (gold) { g.fillStyle = STONE.gold[0]; g.beginPath(); g.arc(x + w / 2, y + 1, 2.5, 0, TAU); g.fill(); rect(g, x - 2, y + h - 3, 3, 3, STONE.gold[1]); rect(g, x + w - 1, y + h - 3, 3, 3, STONE.gold[1]); }
  }
  function door(g, x, y, w, h, gold) {
    rect(g, x - 2, y - 2, w + 4, h + 2, gold ? STONE.gold[2] : '#8a7a62');
    g.fillStyle = '#2a2230'; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, TAU); g.lineTo(x + w, y + h); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,230,160,.25)'; g.fillRect(x + 2, y + h - 4, w - 4, 4);
  }
  function stairs(g, x, y, w, n, s) { for (let i = 0; i < n; i++) { rect(g, x - i * 2, y + i * 3, w + i * 4, 3, i % 2 ? s[1] : s[0]); rect(g, x - i * 2, y + i * 3 + 2, w + i * 4, 1, s[2]); } }

  // ---------------------------------------------------------------- each kind, drawn once
  // Each returns its picture and where its footprint's bottom-left sits in it.
  const makers = {
    palace(o) {
      const W = o.w * T, D = o.h * T, top = 118, c = canvas(W + 20, top + D + 4), g = c.getContext('2d'), s = STONE.marble, x0 = 10, gy = top + D;
      // the plinth in steps
      block(g, x0, gy - 18, W, 6, 12, s); block(g, x0 + 6, gy - 30, W - 12, 6, 12, s);
      // the main hall
      const hx = x0 + 14, hw = W - 28, hy = gy - 30 - 46;
      block(g, hx, hy - 8, hw, 8, 46, s);
      for (let i = 0; i < 9; i++) { const cx = hx + 6 + i * (hw - 16) / 8; column(g, cx, hy + 2, 5, 42, s, true); }
      rect(g, hx, hy - 2, hw, 3, STONE.gold[1]);
      // windows with light
      for (let i = 0; i < 4; i++) { const wx = hx + 14 + i * (hw - 34) / 3; rect(g, wx, hy + 12, 6, 14, '#3a3652'); rect(g, wx + 1, hy + 13, 4, 5, 'rgba(255,224,150,.55)'); }
      // the drum and great dome
      const cx = x0 + W / 2;
      block(g, cx - 34, hy - 30, 68, 6, 22, s);
      for (let i = 0; i < 7; i++) rect(g, cx - 30 + i * 10, hy - 20, 3, 10, '#4a4466');
      dome(g, cx, hy - 30, 38, 34, STONE.gold);
      spireTop(g, cx, hy - 78, 16, STONE.gold);
      // the towers
      for (const tx of [x0 + 2, x0 + W - 24]) {
        block(g, tx, hy - 40, 22, 5, 70, s);
        for (let k = 0; k < 3; k++) rect(g, tx + 8, hy - 26 + k * 20, 5, 10, '#3a3652');
        dome(g, tx + 11, hy - 40, 13, 14, STONE.gold); spireTop(g, tx + 11, hy - 66, 12, STONE.gold);
      }
      // the portico and door
      pediment(g, cx - 30, hy - 14, 60, 14, s, true);
      door(g, cx - 9, gy - 30 - 30, 18, 30, true);
      stairs(g, cx - 14, gy - 30, 28, 8, s);
      return { c, ox: x0, oy: gy, door: [cx, gy - 30 - 30], banners: [[x0 + 13, hy - 36], [x0 + W - 13, hy - 36]], glow: [[cx, gy - 44, 30]] };
    },
    parthenon(o) {
      const W = o.w * T, D = o.h * T, top = 70, c = canvas(W + 12, top + D + 4), g = c.getContext('2d'), s = o.stone === 'rose' ? STONE.rose : STONE.marble, x0 = 6, gy = top + D;
      block(g, x0, gy - 14, W, 6, 8, s); block(g, x0 + 4, gy - 20, W - 8, 4, 6, s);
      const n = Math.max(6, Math.round(W / 14)), ch = 44, cy = gy - 20 - ch;
      rect(g, x0 + 8, cy + 4, W - 16, ch - 6, '#5a5266');
      for (let i = 0; i < n; i++) column(g, x0 + 6 + i * (W - 18) / (n - 1), cy, 6, ch, s, false);
      block(g, x0 + 2, cy - 10, W - 4, 4, 6, s);
      // the frieze, carved: little figures
      for (let i = 0; i < W - 12; i += 7) rect(g, x0 + 6 + i, cy - 5, 3, 3, s[2]);
      pediment(g, x0 + 2, cy - 30, W - 4, 20, s, true);
      door(g, x0 + W / 2 - 8, gy - 20 - 26, 16, 26, false);
      return { c, ox: x0, oy: gy, door: [x0 + W / 2, gy - 46], glow: [[x0 + W / 2, gy - 30, 22]] };
    },
    ziggurat(o) {
      const W = o.w * T, D = o.h * T, top = 104, c = canvas(W + 8, top + D + 4), g = c.getContext('2d'), s = STONE.marble, x0 = 4, gy = top + D;
      const tiers = 4;
      for (let i = 0; i < tiers; i++) {
        const w = W - i * W * 0.2, x = x0 + (W - w) / 2, h = 22;
        block(g, x, gy - (i + 1) * h - 6, w, 6, h, s);
        rect(g, x, gy - (i + 1) * h + 2, w, 2, STONE.gold[1]);
        for (let k = 6; k < w - 6; k += 12) rect(g, x + k, gy - (i + 1) * h + 8, 4, 8, '#4a4466');
      }
      const cx = x0 + W / 2, ty = gy - tiers * 22 - 6;
      stairs(g, cx - 6, ty + 6, 12, Math.floor(tiers * 22 / 3), s);
      block(g, cx - 14, ty - 22, 28, 4, 18, s);
      pediment(g, cx - 16, ty - 34, 32, 10, s, true);
      return { c, ox: x0, oy: gy, door: [cx, gy - 6], crystal: [cx, ty - 38], glow: [[cx, ty - 40, 26]] };
    },
    rotunda(o) {
      const W = o.w * T, D = o.h * T, top = 86, c = canvas(W + 8, top + D + 4), g = c.getContext('2d'), s = STONE.marble, x0 = 4, gy = top + D, cx = x0 + W / 2;
      g.fillStyle = s[2]; g.beginPath(); g.ellipse(cx, gy - 8, W / 2, D / 2 - 2, 0, 0, TAU); g.fill();
      g.fillStyle = s[0]; g.beginPath(); g.ellipse(cx, gy - 11, W / 2 - 2, D / 2 - 4, 0, 0, TAU); g.fill();
      const n = 9, ch = 40, rx = W / 2 - 8, by = gy - 12;
      rect(g, cx - rx + 4, by - ch + 4, rx * 2 - 8, ch - 6, '#3e3a56');
      for (let i = 0; i < n; i++) { const a = Math.PI + (i / (n - 1)) * Math.PI; column(g, cx + Math.cos(a) * rx - 3, by - ch, 6, ch, s, true); }
      block(g, cx - rx - 4, by - ch - 8, rx * 2 + 8, 3, 6, s);
      dome(g, cx, by - ch - 8, rx + 2, 30, s);
      rect(g, cx - 4, by - ch - 40, 8, 4, STONE.gold[1]); spireTop(g, cx, by - ch - 54, 14, STONE.gold);
      return { c, ox: x0, oy: gy, ring: [cx, by - ch - 22, rx + 14], glow: [[cx, by - 20, 26]] };
    },
    spire(o) {
      const W = o.w * T, D = o.h * T, top = 150, c = canvas(W + 8, top + D + 4), g = c.getContext('2d'), s = STONE.marble, x0 = 4, gy = top + D, cx = x0 + W / 2;
      block(g, x0, gy - 12, W, 5, 8, s);
      const tw = W * 0.5;
      g.fillStyle = s[1]; g.beginPath(); g.moveTo(cx - tw / 2, gy - 12); g.lineTo(cx - tw / 4, gy - 140); g.lineTo(cx + tw / 4, gy - 140); g.lineTo(cx + tw / 2, gy - 12); g.closePath(); g.fill();
      g.fillStyle = s[0]; g.beginPath(); g.moveTo(cx - tw / 2, gy - 12); g.lineTo(cx - tw / 4, gy - 140); g.lineTo(cx - tw / 8, gy - 140); g.lineTo(cx - tw / 5, gy - 12); g.closePath(); g.fill();
      for (let k = 0; k < 6; k++) rect(g, cx - 2, gy - 30 - k * 20, 4, 7, '#3e3a56');
      spireTop(g, cx, gy - 160, 22, STONE.gold);
      return { c, ox: x0, oy: gy, rings: [cx, gy - 150, gy - 40, tw * 0.75], glow: [[cx, gy - 160, 18]] };
    },
    statue(o) {
      const W = o.w * T, D = o.h * T, tall = o.tall || 96, top = tall + 30, c = canvas(W + 8, top + D + 4), g = c.getContext('2d'), s = STONE[o.base || (o.stone === 'gold' ? 'marble' : o.stone || 'marble')], x0 = 4, gy = top + D, cx = x0 + W / 2;
      block(g, x0 + 2, gy - 18, W - 4, 5, 13, s); block(g, x0 + 8, gy - 30, W - 16, 4, 12, s);
      rect(g, cx - 8, gy - 24, 16, 5, STONE.gold[1]); rect(g, cx - 6, gy - 23, 12, 1, STONE.gold[3]); rect(g, cx - 5, gy - 21, 10, 1, STONE.gold[3]);
      return { c, ox: x0, oy: gy, figure: { cx, by: gy - 30, tall, maxW: W + 30 } };
    },
    arch(o) {
      const W = o.w * T, D = o.h * T, top = 74, c = canvas(W + 8, top + D + 4), g = c.getContext('2d'), s = o.stone === 'sand' ? STONE.sand : STONE.marble, x0 = 4, gy = top + D;
      const pw = 14, h = 62;
      for (const px of [x0, x0 + W - pw]) { block(g, px, gy - h - 4, pw, 4, h, s); if (o.stone === 'sand') for (let k = 0; k < 5; k++) rect(g, px + 4, gy - h + 8 + k * 10, 6, 2, s[3]); }
      g.fillStyle = s[1]; g.beginPath(); g.moveTo(x0, gy - h - 4); g.lineTo(x0 + W, gy - h - 4); g.lineTo(x0 + W, gy - h + 16); g.lineTo(x0 + W - pw, gy - h + 16);
      g.arc(x0 + W / 2, gy - h + 16, W / 2 - pw, 0, Math.PI, true); g.lineTo(x0, gy - h + 16); g.closePath(); g.fill();
      rect(g, x0 - 2, gy - h - 10, W + 4, 6, s[0]); rect(g, x0 - 2, gy - h - 5, W + 4, 1, s[3]);
      rect(g, x0 + W / 2 - 5, gy - h - 6, 10, 12, o.stone === 'sand' ? STONE.sandDark[1] : STONE.gold[1]);
      return { c, ox: x0, oy: gy, beamY: gy - h - 10, glow: [[x0 + W / 2, gy - h, 14]] };
    },
    crystal(o) {
      const W = o.w * T, D = o.h * T, top = 46, c = canvas(W + 8, top + D + 4), g = c.getContext('2d'), x0 = 4, gy = top + D, r = seq(o.seed || 5);
      const hue = o.hue || (r() < 0.5 ? [120, 220, 255] : [196, 150, 255]);
      g.fillStyle = '#9a90a8'; g.beginPath(); g.ellipse(x0 + W / 2, gy - 4, W / 2, 5, 0, 0, TAU); g.fill();
      for (let i = 0; i < 5; i++) {
        const cx = x0 + W * (0.2 + 0.6 * r()), h = 16 + r() * 30, w = 4 + r() * 5, lean = (r() - 0.5) * 8;
        g.fillStyle = `rgb(${hue.map((v) => Math.round(v * 0.75)).join(',')})`; g.beginPath(); g.moveTo(cx - w / 2, gy - 4); g.lineTo(cx - w / 2 + lean, gy - 4 - h); g.lineTo(cx + lean, gy - 8 - h); g.lineTo(cx + w / 2 + lean, gy - 4 - h); g.lineTo(cx + w / 2, gy - 4); g.closePath(); g.fill();
        g.fillStyle = `rgb(${hue.map((v) => Math.min(255, Math.round(v * 1.1 + 30))).join(',')})`; g.beginPath(); g.moveTo(cx - w / 2, gy - 4); g.lineTo(cx - w / 2 + lean, gy - 4 - h); g.lineTo(cx + lean, gy - 8 - h); g.lineTo(cx, gy - 4); g.closePath(); g.fill();
      }
      return { c, ox: x0, oy: gy, glow: [[x0 + W / 2, gy - 20, 30]], hue, sparkle: [x0 + W / 2, gy - 24, W / 2] };
    },
    fountain(o) {
      const W = o.w * T, D = o.h * T, top = 40, c = canvas(W + 8, top + D + 4), g = c.getContext('2d'), s = o.stone === 'sand' ? STONE.sand : STONE.marble, x0 = 4, gy = top + D, cx = x0 + W / 2;
      g.fillStyle = s[2]; g.beginPath(); g.ellipse(cx, gy - D / 2, W / 2, D / 2 - 1, 0, 0, TAU); g.fill();
      g.fillStyle = s[0]; g.beginPath(); g.ellipse(cx, gy - D / 2 - 3, W / 2 - 1, D / 2 - 3, 0, 0, TAU); g.fill();
      g.fillStyle = '#5aa8e8'; g.beginPath(); g.ellipse(cx, gy - D / 2 - 3, W / 2 - 5, D / 2 - 6, 0, 0, TAU); g.fill();
      block(g, cx - 6, gy - D / 2 - 26, 12, 3, 22, s);
      g.fillStyle = s[1]; g.beginPath(); g.ellipse(cx, gy - D / 2 - 26, 14, 5, 0, 0, TAU); g.fill();
      g.fillStyle = '#7cc0f0'; g.beginPath(); g.ellipse(cx, gy - D / 2 - 27, 11, 3.5, 0, 0, TAU); g.fill();
      rect(g, cx - 2, gy - D / 2 - 38, 4, 12, STONE.gold[1]);
      return { c, ox: x0, oy: gy, water: [cx, gy - D / 2 - 38, gy - D / 2 - 3, W / 2 - 6] };
    },
    nest(o) {
      const W = o.w * T, D = o.h * T, top = 60, c = canvas(W + 8, top + D + 4), g = c.getContext('2d'), x0 = 4, gy = top + D, cx = x0 + W / 2, r = seq(o.seed || 9);
      g.fillStyle = '#8a7a6a'; g.beginPath(); g.moveTo(cx - W / 2 + 4, gy); g.lineTo(cx - W / 3, gy - 40); g.lineTo(cx + W / 3, gy - 40); g.lineTo(cx + W / 2 - 4, gy); g.closePath(); g.fill();
      g.fillStyle = '#a89888'; g.beginPath(); g.moveTo(cx - W / 3, gy - 40); g.lineTo(cx - W / 5, gy - 40); g.lineTo(cx - W / 4, gy); g.lineTo(cx - W / 2 + 4, gy); g.closePath(); g.fill();
      g.fillStyle = '#6a4a2a'; g.beginPath(); g.ellipse(cx, gy - 44, W / 2 - 2, 9, 0, 0, TAU); g.fill();
      g.strokeStyle = '#9a7040'; g.lineWidth = 1;
      for (let i = 0; i < 40; i++) { const a = r() * TAU, l = 6 + r() * 10, x = cx + Math.cos(a) * (W / 2 - 6) * r(), y = gy - 44 + Math.sin(a) * 6 * r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a + 1.4) * l, y + Math.sin(a + 1.4) * l * 0.4); g.stroke(); }
      g.fillStyle = '#4a3420'; g.beginPath(); g.ellipse(cx, gy - 46, W / 2 - 10, 5, 0, 0, TAU); g.fill();
      for (let i = 0; i < 3; i++) { g.fillStyle = '#f4f0e0'; g.beginPath(); g.ellipse(cx - 6 + i * 6, gy - 47, 2.5, 3, 0, 0, TAU); g.fill(); }
      return { c, ox: x0, oy: gy, perch: [[cx - W / 3, gy - 46], [cx + W / 3, gy - 46], [cx, gy - 52]] };
    },
    deck(o) {
      const W = o.w * T, D = o.h * T, top = 34, c = canvas(W + 8, top + D + 4), g = c.getContext('2d'), s = o.stone === 'sand' ? STONE.sand : STONE.marble, x0 = 4, gy = top + D;
      // the balustrade along its front and sides
      for (let x = x0; x < x0 + W; x += 5) { rect(g, x, gy - 14, 3, 12, s[1]); rect(g, x, gy - 14, 1, 12, s[0]); }
      rect(g, x0 - 1, gy - 16, W + 2, 3, s[0]); rect(g, x0 - 1, gy - 13, W + 2, 1, s[3]);
      for (const y of [gy - D + 6]) { rect(g, x0 - 1, y, 3, D - 6, s[1]); rect(g, x0 + W - 2, y, 3, D - 6, s[1]); }
      // a telescope on its stand
      const tx = x0 + W * 0.7, ty = gy - D / 2;
      rect(g, tx, ty - 14, 2, 14, '#5a5048'); g.save(); g.translate(tx + 1, ty - 14); g.rotate(-0.6); rect(g, -10, -2, 20, 4, STONE.gold[2]); rect(g, -10, -2, 20, 1, STONE.gold[0]); g.restore();
      // lamps
      for (const lx of [x0 + 2, x0 + W - 4]) { rect(g, lx, gy - 30, 2, 16, '#6a6058'); rect(g, lx - 2, gy - 34, 6, 4, STONE.gold[1]); }
      return { c, ox: x0, oy: gy, lamps: [[x0 + 3, gy - 33], [x0 + W - 3, gy - 33]] };
    },
    ruin(o) {
      const W = o.w * T, D = o.h * T, top = 60, c = canvas(W + 8, top + D + 4), g = c.getContext('2d'), s = o.stone === 'sand' ? STONE.sand : STONE.marble, x0 = 4, gy = top + D, r = seq(o.seed || 3);
      // a broken wall, columns of different heights, fallen drums, moss
      rect(g, x0 + 2, gy - 22, W - 4, 18, s[2]); rect(g, x0 + 2, gy - 22, W - 4, 3, s[1]);
      for (let k = 0; k < W - 8; k += 6) if (r() < 0.5) rect(g, x0 + 4 + k, gy - 22 - r() * 8, 6, 8, s[1]);
      const n = Math.max(2, Math.round(W / 20));
      for (let i = 0; i < n; i++) { const h = 20 + r() * 40, x = x0 + 6 + i * (W - 16) / Math.max(1, n - 1); column(g, x, gy - 6 - h, 6, h, s, false); rect(g, x - 1, gy - 6 - h, 8, 2, s[2]); if (r() < 0.6) rect(g, x, gy - 6 - h, 6, 3 + r() * 4, '#6a9a50'); }
      for (let i = 0; i < 3; i++) { const x = x0 + r() * (W - 16), y = gy - 8 + r() * 4; g.fillStyle = s[1]; g.beginPath(); g.ellipse(x + 6, y, 7, 4, 0, 0, TAU); g.fill(); g.fillStyle = s[0]; g.beginPath(); g.ellipse(x + 4, y - 1, 4, 3, 0, 0, TAU); g.fill(); }
      for (let i = 0; i < 6; i++) rect(g, x0 + r() * W, gy - 24 + r() * 18, 3, 2, '#7aa85a');
      return { c, ox: x0, oy: gy };
    },
    garden(o) {
      const W = o.w * T, D = o.h * T, top = 26, c = canvas(W + 8, top + D + 4), g = c.getContext('2d'), x0 = 4, gy = top + D, r = seq(o.seed || 7);
      rect(g, x0, gy - D + 2, W, D - 4, '#7a6a5a'); rect(g, x0 + 1, gy - D + 2, W - 2, D - 6, '#5a8a40');
      const flowers = ['#ff8ab0', '#ffd24a', '#b08aff', '#ff6a6a', '#ffffff', '#7ad0ff'];
      for (let i = 0; i < W * D / 10; i++) { const x = x0 + 2 + r() * (W - 4), y = gy - D + 4 + r() * (D - 10); rect(g, x, y, 2, 2, flowers[Math.floor(r() * flowers.length)]); rect(g, x, y + 2, 1, 1, '#3a6a2a'); }
      for (let x = x0; x < x0 + W; x += 6) { rect(g, x, gy - 6, 5, 4, '#3f7a34'); rect(g, x + 1, gy - 7, 3, 1, '#5a9a44'); }
      const tx = x0 + W * (0.2 + r() * 0.6); rect(g, tx, gy - D - 10, 2, 14, '#6a4a30'); g.fillStyle = '#ffb0c8'; g.beginPath(); g.arc(tx + 1, gy - D - 14, 9, 0, TAU); g.fill(); g.fillStyle = '#ffd0e0'; g.beginPath(); g.arc(tx - 2, gy - D - 17, 5, 0, TAU); g.fill();
      return { c, ox: x0, oy: gy, petals: [tx + 1, gy - D - 14] };
    },
    obelisk(o) {
      const W = o.w * T, D = o.h * T, top = 88, c = canvas(W + 8, top + D + 4), g = c.getContext('2d'), s = STONE.sandDark, x0 = 4, gy = top + D, cx = x0 + W / 2;
      block(g, cx - 10, gy - 10, 20, 4, 6, s);
      g.fillStyle = s[1]; g.beginPath(); g.moveTo(cx - 7, gy - 10); g.lineTo(cx - 5, gy - 80); g.lineTo(cx + 5, gy - 80); g.lineTo(cx + 7, gy - 10); g.closePath(); g.fill();
      g.fillStyle = s[0]; g.beginPath(); g.moveTo(cx - 7, gy - 10); g.lineTo(cx - 5, gy - 80); g.lineTo(cx - 2, gy - 80); g.lineTo(cx - 3, gy - 10); g.closePath(); g.fill();
      g.fillStyle = STONE.gold[1]; g.beginPath(); g.moveTo(cx - 5, gy - 80); g.lineTo(cx, gy - 90); g.lineTo(cx + 5, gy - 80); g.closePath(); g.fill();
      const glyphs = [];
      for (let k = 0; k < 8; k++) glyphs.push([cx - 2, gy - 74 + k * 8]);
      for (const [x, y] of glyphs) rect(g, x, y, 4, 4, s[2]);
      return { c, ox: x0, oy: gy, glyphs };
    },
    steppyramid(o) {
      const W = o.w * T, D = o.h * T, top = 120, c = canvas(W + 8, top + D + 4), g = c.getContext('2d'), s = STONE.sand, x0 = 4, gy = top + D, cx = x0 + W / 2;
      const tiers = 6;
      for (let i = 0; i < tiers; i++) { const w = W - i * W * 0.13, x = x0 + (W - w) / 2, h = 18; block(g, x, gy - (i + 1) * h - 5, w, 5, h, i % 2 ? STONE.sandDark : s); }
      stairs(g, cx - 8, gy - tiers * 18 - 5, 16, Math.floor(tiers * 18 / 3), STONE.sandDark);
      const ty = gy - tiers * 18 - 5;
      block(g, cx - 14, ty - 20, 28, 4, 16, s); rect(g, cx - 5, ty - 14, 10, 14, '#2a2018');
      rect(g, cx - 16, ty - 24, 32, 4, STONE.gold[1]);
      return { c, ox: x0, oy: gy, door: [cx, gy - 5], glow: [[cx, ty - 8, 16]], flames: [[cx - 12, ty - 26], [cx + 12, ty - 26]] };
    },
    buried(o) {
      const W = o.w * T, D = o.h * T, top = 40, c = canvas(W + 8, top + D + 4), g = c.getContext('2d'), s = STONE.sand, x0 = 4, gy = top + D, cx = x0 + W / 2, r = seq(o.seed || 4);
      // a great stone head half in the sand, the tops of columns round it, sand drifted up against them
      g.fillStyle = s[1]; g.beginPath(); g.ellipse(cx, gy - 12, W * 0.28, 22, 0, Math.PI, TAU); g.fill();
      g.fillStyle = s[0]; g.beginPath(); g.ellipse(cx - 6, gy - 16, W * 0.16, 14, 0, Math.PI, TAU); g.fill();
      rect(g, cx - 12, gy - 22, 6, 3, s[3]); rect(g, cx + 6, gy - 22, 6, 3, s[3]); rect(g, cx - 2, gy - 18, 4, 6, s[2]);
      g.fillStyle = STONE.gold[1]; g.beginPath(); g.moveTo(cx - W * 0.28, gy - 22); g.lineTo(cx - W * 0.33, gy - 40); g.lineTo(cx - W * 0.18, gy - 30); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(cx + W * 0.28, gy - 22); g.lineTo(cx + W * 0.33, gy - 40); g.lineTo(cx + W * 0.18, gy - 30); g.closePath(); g.fill();
      for (let i = 0; i < 3; i++) { const x = x0 + 4 + r() * (W - 12), h = 6 + r() * 14; column(g, x, gy - 4 - h, 6, h + 2, s, false); }
      g.fillStyle = '#ecd6a0'; g.beginPath(); g.ellipse(cx, gy - 2, W / 2, 7, 0, 0, TAU); g.fill();
      if (o.door) { g.fillStyle = '#2a1e14'; g.beginPath(); g.ellipse(cx, gy - 6, 8, 7, 0, Math.PI, TAU); g.fill(); rect(g, cx - 8, gy - 6, 16, 5, '#2a1e14'); g.fillStyle = '#ecd6a0'; for (let i = 0; i < 4; i++) g.fillRect(cx - 7 + i * 4, gy - 3 - (i % 2), 3, 2); }
      return { c, ox: x0, oy: gy, glow: [[cx - 9, gy - 21, 6], [cx + 9, gy - 21, 6]] };
    },
    // ------------------------------------------------------------ release 29e: the desert's natural formations and town
    // A hoodoo: a tall pillar of banded rock, narrower at its waist, a harder cap stone on top.
    hoodoo(o) {
      const W = o.w * T, D = o.h * T, tall = o.tall || 84, top = tall + 8, c = canvas(W + 16, top + D + 4), g = c.getContext('2d'), x0 = 8, gy = top + D, cx = x0 + W / 2, r = seq(o.seed || 21);
      const red = o.stone !== 'sand', band = red ? ['#c8603a', '#b4502e', '#d8784a', '#a8462a'] : ['#dcb878', '#c8a060', '#e8c88a', '#b8925a'];
      g.fillStyle = 'rgba(40,20,10,.25)'; g.beginPath(); g.ellipse(cx + 6, gy - 2, W * 0.6, 4, 0, 0, TAU); g.fill();
      const pts = []; for (let i = 0; i <= 10; i++) { const q = i / 10, wv = (W / 2) * (0.62 + 0.38 * Math.abs(Math.cos(q * 2.2 + r() * 0.4)) + (q > 0.85 ? 0.25 : 0)); pts.push([q, wv]); }
      g.fillStyle = band[0]; g.beginPath(); pts.forEach(([q, wv], i) => { const y = gy - q * tall; i ? g.lineTo(cx - wv, y) : g.moveTo(cx - wv, y); }); for (let i = pts.length - 1; i >= 0; i--) { const [q, wv] = pts[i]; g.lineTo(cx + wv, gy - q * tall); } g.closePath(); g.fill();
      g.save(); g.clip();
      for (let y = 0; y < tall; y += 6) { g.fillStyle = band[(y / 6) % 4 | 0]; g.fillRect(x0 - 10, gy - y - 6, W + 20, 3 + r() * 3); }
      g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(cx + 1, gy - tall, W, tall); g.fillStyle = 'rgba(255,240,210,.18)'; g.fillRect(x0 - 10, gy - tall, cx - x0 + 4 - W * 0.25, tall);
      g.restore();
      g.fillStyle = red ? '#8a3a22' : '#a8824e'; g.beginPath(); g.ellipse(cx, gy - tall, W * 0.62, 5, 0, 0, TAU); g.fill(); g.fillStyle = red ? '#a84a2a' : '#c8a060'; g.beginPath(); g.ellipse(cx - 1, gy - tall - 2, W * 0.5, 3.5, 0, 0, TAU); g.fill();
      return { c, ox: x0, oy: gy, perch: [[cx, gy - tall - 4]] };
    },
    // A natural rock arch over the way: two rough legs of banded rock and the span between them.
    rockarch(o) {
      const W = o.w * T, D = o.h * T, top = 86, c = canvas(W + 12, top + D + 4), g = c.getContext('2d'), x0 = 6, gy = top + D, red = o.stone !== 'sand';
      const band = red ? ['#c8603a', '#b4502e', '#d8784a', '#a8462a'] : ['#dcb878', '#c8a060', '#e8c88a', '#b8925a'];
      const leg = 16, h = 70;
      g.fillStyle = band[1];
      g.beginPath(); g.moveTo(x0, gy); g.bezierCurveTo(x0 - 4, gy - h * 0.6, x0 + 6, gy - h, x0 + W * 0.3, gy - h - 6); g.quadraticCurveTo(x0 + W / 2, gy - h - 14, x0 + W * 0.7, gy - h - 6);
      g.bezierCurveTo(x0 + W - 6, gy - h, x0 + W + 4, gy - h * 0.6, x0 + W, gy); g.lineTo(x0 + W - leg, gy);
      g.bezierCurveTo(x0 + W - leg, gy - h * 0.55, x0 + W - leg - 4, gy - h + 18, x0 + W / 2, gy - h + 12); g.bezierCurveTo(x0 + leg + 4, gy - h + 18, x0 + leg, gy - h * 0.55, x0 + leg, gy); g.closePath(); g.fill();
      g.save(); g.clip(); for (let y = 0; y < h + 16; y += 5) { g.fillStyle = band[(y / 5) % 4 | 0]; g.fillRect(x0 - 6, gy - y - 5, W + 12, 3); } g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x0 + W / 2, gy - h - 20, W, h + 20); g.restore();
      return { c, ox: x0, oy: gy, perch: [[x0 + W / 2, gy - h - 12]] };
    },
    // A sinkhole: sand pouring down into the dark, round its rim stones.
    sinkhole(o) {
      const W = o.w * T, D = o.h * T, top = 10, c = canvas(W + 8, top + D + 4), g = c.getContext('2d'), x0 = 4, gy = top + D, cx = x0 + W / 2, cy = gy - D / 2;
      for (let i = 0; i < 5; i++) { const k = i / 5; g.fillStyle = `rgb(${Math.round(226 - 150 * k)},${Math.round(196 - 140 * k)},${Math.round(140 - 110 * k)})`; g.beginPath(); g.ellipse(cx, cy + k * 2, (W / 2) * (1 - k * 0.7), (D / 2) * (1 - k * 0.7), 0, 0, TAU); g.fill(); }
      g.fillStyle = '#140c06'; g.beginPath(); g.ellipse(cx, cy + 3, W * 0.14, D * 0.16, 0, 0, TAU); g.fill();
      for (const [a, b] of [[-0.42, -0.2], [0.4, -0.1], [-0.2, 0.36], [0.3, 0.34]]) { g.fillStyle = '#a88a60'; g.beginPath(); g.ellipse(cx + a * W, cy + b * D, 3, 2, 0, 0, TAU); g.fill(); }
      return { c, ox: x0, oy: gy, trickle: [cx, cy + 3, W * 0.45, D * 0.4] };
    },
    // A cave mouth in a rock face.
    cavemouth(o) {
      const W = o.w * T, D = o.h * T, top = 30, c = canvas(W + 12, top + D + 4), g = c.getContext('2d'), x0 = 6, gy = top + D, cx = x0 + W / 2, red = o.stone !== 'sand';
      const band = red ? ['#c8603a', '#b4502e', '#d8784a', '#a8462a'] : ['#dcb878', '#c8a060', '#e8c88a', '#b8925a'];
      g.fillStyle = band[1]; g.beginPath(); g.moveTo(x0 - 4, gy); g.quadraticCurveTo(x0 - 2, gy - 40, cx, gy - 44); g.quadraticCurveTo(x0 + W + 2, gy - 40, x0 + W + 4, gy); g.closePath(); g.fill();
      g.save(); g.clip(); for (let y = 0; y < 48; y += 5) { g.fillStyle = band[(y / 5) % 4 | 0]; g.fillRect(x0 - 6, gy - y - 5, W + 12, 3); } g.restore();
      g.fillStyle = '#120a06'; g.beginPath(); g.moveTo(cx - 9, gy); g.lineTo(cx - 9, gy - 14); g.quadraticCurveTo(cx, gy - 28, cx + 9, gy - 14); g.lineTo(cx + 9, gy); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,200,120,.12)'; g.fillRect(cx - 7, gy - 4, 14, 4);
      return { c, ox: x0, oy: gy };
    },
    // The town square's oasis: a stone-rimmed pool with a fountain in its middle, palms leaning over it.
    oasispool(o) {
      const W = o.w * T, D = o.h * T, top = 48, c = canvas(W + 16, top + D + 4), g = c.getContext('2d'), x0 = 8, gy = top + D, cx = x0 + W / 2, cy = gy - D / 2 - 2;
      g.fillStyle = '#b8925a'; g.beginPath(); g.ellipse(cx, cy + 3, W / 2, D / 2 - 1, 0, 0, TAU); g.fill();
      g.fillStyle = '#e8c88a'; g.beginPath(); g.ellipse(cx, cy, W / 2 - 1, D / 2 - 3, 0, 0, TAU); g.fill();
      const wg = g.createRadialGradient(cx - W * 0.1, cy - 2, 2, cx, cy, W / 2); wg.addColorStop(0, '#7ad4f0'); wg.addColorStop(1, '#2f8fc8');
      g.fillStyle = wg; g.beginPath(); g.ellipse(cx, cy, W / 2 - 5, D / 2 - 7, 0, 0, TAU); g.fill();
      g.fillStyle = '#4aa84a'; for (const [a, b] of [[-0.38, 0.2], [0.36, -0.2], [0.1, 0.3]]) { g.beginPath(); g.ellipse(cx + a * W, cy + b * D, 4, 2, 0, 0, TAU); g.fill(); g.fillStyle = '#f08ab0'; g.fillRect(cx + a * W - 1, cy + b * D - 1, 2, 2); g.fillStyle = '#4aa84a'; }
      block(g, cx - 4, cy - 22, 8, 3, 18, STONE.sand); g.fillStyle = STONE.sand[1]; g.beginPath(); g.ellipse(cx, cy - 22, 9, 3.5, 0, 0, TAU); g.fill(); g.fillStyle = '#7ad4f0'; g.beginPath(); g.ellipse(cx, cy - 23, 7, 2.4, 0, 0, TAU); g.fill();
      const palm = (px, py, lean) => { g.strokeStyle = '#8a6a40'; g.lineWidth = 3; g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + lean * 6, py - 16, px + lean * 10, py - 30); g.stroke(); const tx = px + lean * 10, ty = py - 30; for (let i = 0; i < 6; i++) { const a = -Math.PI / 2 + (i - 2.5) * 0.55; g.strokeStyle = i % 2 ? '#2f8a3a' : '#3fa84a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx + Math.cos(a) * 9, ty + Math.sin(a) * 9 - 3, tx + Math.cos(a) * 15, ty + Math.sin(a) * 12 + 5); g.stroke(); } g.fillStyle = '#8a5a2a'; g.beginPath(); g.arc(tx, ty + 2, 2, 0, TAU); g.fill(); };
      palm(x0 + 6, gy - 6, 0.6); palm(x0 + W - 6, gy - D + 8, -0.7);
      return { c, ox: x0, oy: gy, water: [cx, cy - 34, cy, W / 2 - 8] };
    },
    // A waterfall pouring off a rock ledge into a pool.
    cascade(o) {
      const W = o.w * T, D = o.h * T, top = 52, c = canvas(W + 16, top + D + 4), g = c.getContext('2d'), x0 = 8, gy = top + D, cx = x0 + W / 2, red = o.stone === 'red';
      const band = red ? ['#c8603a', '#b4502e', '#d8784a', '#a8462a'] : ['#b8a888', '#a89878', '#c8b898', '#988868'];
      g.fillStyle = band[1]; g.beginPath(); g.moveTo(x0 - 6, gy - 8); g.quadraticCurveTo(x0 - 4, gy - 56, cx, gy - 60); g.quadraticCurveTo(x0 + W + 4, gy - 56, x0 + W + 6, gy - 8); g.closePath(); g.fill();
      g.save(); g.clip(); for (let y = 0; y < 60; y += 5) { g.fillStyle = band[(y / 5) % 4 | 0]; g.fillRect(x0 - 8, gy - y - 8, W + 16, 3); } g.restore();
      g.fillStyle = '#4a8a3a'; for (let i = 0; i < 8; i++) g.fillRect(x0 - 4 + i * (W + 8) / 8, gy - 58 + (i % 3) * 3, 4, 3);
      g.fillStyle = '#2f8fc8'; g.beginPath(); g.ellipse(cx, gy - 6, W / 2, 6, 0, 0, TAU); g.fill();
      return { c, ox: x0, oy: gy, fall: [cx, gy - 54, gy - 8, Math.max(8, W * 0.35)] };
    },
    // A flag on a pole, flying in the wind.
    flag(o) {
      const W = o.w * T, D = o.h * T, top = 54, c = canvas(W + 24, top + D + 4), g = c.getContext('2d'), x0 = 4, gy = top + D, px = x0 + W / 2;
      g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(px, gy - 2, 5, 2, 0, 0, TAU); g.fill();
      g.fillStyle = '#8a6a40'; g.fillRect(px - 1, gy - 52, 2, 50); g.fillStyle = '#e8c25a'; g.beginPath(); g.arc(px, gy - 53, 2, 0, TAU); g.fill();
      return { c, ox: x0, oy: gy, flag: [px + 1, gy - 50, o.col || '#d8402a', o.col2 || '#f2c94c'] };
    },
    pavilion(o) {
      const W = o.w * T, D = o.h * T, top = 50, c = canvas(W + 8, top + D + 4), g = c.getContext('2d'), s = STONE.sand, x0 = 4, gy = top + D;
      for (const px of [x0 + 2, x0 + W - 8]) column(g, px, gy - 40, 6, 38, s, false);
      g.fillStyle = '#c84a3a'; g.beginPath(); g.moveTo(x0 - 4, gy - 40); g.quadraticCurveTo(x0 + W / 2, gy - 30, x0 + W + 4, gy - 40); g.lineTo(x0 + W + 2, gy - 46); g.quadraticCurveTo(x0 + W / 2, gy - 38, x0 - 2, gy - 46); g.closePath(); g.fill();
      g.fillStyle = '#f0d6a0'; for (let x = x0; x < x0 + W; x += 8) g.fillRect(x, gy - 44, 4, 2);
      return { c, ox: x0, oy: gy, cloth: [x0, gy - 40, W] };
    },
  };
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }

  function create(kit) {
    // kit: { spr (the pictures' address), ctx() }
    const built = new Map(), figures = new Map();
    function get(m, o) {
      const key = `${m.id}|${o.k}|${o.x}|${o.y}`;
      if (built.has(key)) return built.get(key);
      const mk = makers[o.k]; if (!mk) return null;
      let v = null; try { v = mk(o); } catch (_) { v = null; }
      built.set(key, v);
      return v;
    }
    // A statue's figure: the Pokémon's own picture turned to stone (marble, gold or sandstone), kept once made.
    function figure(o) {
      const key = `${o.dex}|${o.stone || 'marble'}|${o.back ? 1 : 0}`;
      if (figures.has(key)) return figures.get(key);
      const f = { ready: false, c: null };
      figures.set(key, f);
      const im = new Image();
      im.onload = () => {
        try {
          const W = im.naturalWidth, H = im.naturalHeight, c = canvas(W, H), g = c.getContext('2d');
          if (o.flip) { g.translate(W, 0); g.scale(-1, 1); }
          g.drawImage(im, 0, 0);
          const d = g.getImageData(0, 0, W, H), p = d.data;
          const tone = o.stone === 'gold' ? [236, 190, 84] : o.stone === 'sand' ? [214, 172, 112] : [238, 234, 226];
          let x0 = W, y0 = H, x1 = 0, y1 = 0;
          for (let i = 0; i < p.length; i += 4) {
            if (p[i + 3] < 30) { p[i + 3] = 0; continue; }
            const L = (0.3 * p[i] + 0.55 * p[i + 1] + 0.15 * p[i + 2]) / 255, k = 0.42 + 0.7 * L;
            p[i] = Math.min(255, tone[0] * k); p[i + 1] = Math.min(255, tone[1] * k); p[i + 2] = Math.min(255, tone[2] * k);
            const n = (i / 4), x = n % W, y = Math.floor(n / W); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
          }
          g.putImageData(d, 0, 0);
          // a soft shading from the top left
          const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(0,0,0,.22)');
          g.globalCompositeOperation = 'source-atop'; g.fillStyle = gr; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
          Object.assign(f, { c, box: [x0, y0, x1 + 1, y1 + 1], ready: true });
        } catch (_) { /* a picture that can't be read: the pedestal alone */ }
      };
      im.src = `${kit.spr}/other/home/${o.dex}.png`;
      return f;
    }

    // Push the map's monuments in view into the frame (things in the map's own order; their moving parts with them).
    function push(things, m, ox, oy, W, H, now) {
      for (const o of m.monuments || []) {
        if (window.WAArt && window.WAArt.monument(things, m, o, ox, oy, W, H, now, kit.ctx())) continue; // release 38b: the new temples and monuments
        const px = o.x * T - ox, py = (o.y + o.h) * T - oy;
        if (px > W + 40 || px + o.w * T < -40 || py < -20 || py - 200 > H) continue;
        const v = get(m, o); if (!v) continue;
        const left = Math.round(px - v.ox), top = Math.round(py - v.oy);
        things.push({ y: (o.y + o.h) * T - 0.5 - (o.front || 0), draw: () => paint(kit.ctx(), o, v, left, top, now) });
      }
    }
    function paint(g, o, v, left, top, now) {
      g.drawImage(v.c, left, top);
      if (v.figure) {
        const f = figure(o);
        if (f.ready) {
          const [bx0, by0, bx1, by1] = f.box, fw = bx1 - bx0, fh = by1 - by0, k = Math.min(v.figure.tall / fh, v.figure.maxW / fw);
          g.drawImage(f.c, bx0, by0, fw, fh, Math.round(left + v.figure.cx - fw * k / 2), Math.round(top + v.figure.by - fh * k), Math.round(fw * k), Math.round(fh * k));
        }
      }
      for (const [x, y, r] of v.glow || []) {
        const k = 0.5 + 0.5 * Math.sin(now / 900 + x);
        const col = o.hue || (o.stone === 'sand' ? [255, 190, 90] : [255, 232, 160]);
        const gr = g.createRadialGradient(left + x, top + y, 1, left + x, top + y, r);
        gr.addColorStop(0, `rgba(${col.join(',')},${(0.22 + 0.18 * k).toFixed(3)})`); gr.addColorStop(1, `rgba(${col.join(',')},0)`);
        g.fillStyle = gr; g.fillRect(left + x - r, top + y - r, r * 2, r * 2);
      }
      if (v.crystal) { const [x, y] = v.crystal, b = Math.sin(now / 700) * 2; g.fillStyle = '#9fe8ff'; g.beginPath(); g.moveTo(left + x, top + y - 10 + b); g.lineTo(left + x + 5, top + y + b); g.lineTo(left + x, top + y + 9 + b); g.lineTo(left + x - 5, top + y + b); g.closePath(); g.fill(); g.fillStyle = '#e8fbff'; g.fillRect(left + x - 1, top + y - 5 + b, 2, 6); }
      if (v.sparkle) { const [x, y, r] = v.sparkle; for (let i = 0; i < 4; i++) { const q = ((now / 1200) + i / 4) % 1, a = i * 1.7 + now / 3000; g.globalAlpha = Math.sin(q * Math.PI); g.fillStyle = '#ffffff'; const sx = left + x + Math.cos(a) * r * 0.7, sy = top + y - q * 22 + Math.sin(a) * 4; g.fillRect(Math.round(sx), Math.round(sy), 1, 3); g.fillRect(Math.round(sx) - 1, Math.round(sy) + 1, 3, 1); } g.globalAlpha = 1; }
      if (v.ring) { const [x, y, r] = v.ring; g.strokeStyle = 'rgba(255,226,140,.55)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(left + x, top + y, r, r * 0.28, Math.sin(now / 4000) * 0.1, 0, TAU); g.stroke(); const a = now / 1500; g.fillStyle = '#fff2b0'; g.beginPath(); g.arc(left + x + Math.cos(a) * r, top + y + Math.sin(a) * r * 0.28, 2, 0, TAU); g.fill(); }
      if (v.rings) { const [x, y0, y1, r] = v.rings; for (let i = 0; i < 3; i++) { const yy = y0 + (y1 - y0) * (i + 0.5) / 3 + Math.sin(now / 1100 + i) * 3, rr = r * (1 - i * 0.18); g.strokeStyle = 'rgba(240,200,90,.8)'; g.lineWidth = 2; g.beginPath(); g.ellipse(left + x, top + yy, rr, rr * 0.22, 0, 0, TAU); g.stroke(); const a = now / (900 + i * 300) * (i % 2 ? -1 : 1); g.fillStyle = '#fff4c0'; g.beginPath(); g.arc(left + x + Math.cos(a) * rr, top + yy + Math.sin(a) * rr * 0.22, 1.8, 0, TAU); g.fill(); } }
      if (v.banners) for (const [x, y] of v.banners) { const w = Math.sin(now / 300 + x) * 2; g.fillStyle = '#5a6ad8'; g.beginPath(); g.moveTo(left + x, top + y); g.lineTo(left + x + 9 + w, top + y + 2); g.lineTo(left + x + 7 + w, top + y + 5); g.lineTo(left + x + 10 + w, top + y + 8); g.lineTo(left + x, top + y + 9); g.closePath(); g.fill(); g.fillStyle = '#ffd86a'; g.fillRect(left + x + 2, top + y + 3, 2, 2); }
      if (v.water) { const [x, yTop, yPool, r] = v.water; for (let i = 0; i < 10; i++) { const q = ((now / 700) + i / 10) % 1, a = (i / 10) * TAU; g.fillStyle = 'rgba(200,236,255,.85)'; g.fillRect(Math.round(left + x + Math.cos(a) * q * r * 0.9), Math.round(top + yTop + q * (yPool - yTop) * q + Math.sin(a) * q * 3), 1, 2); } g.strokeStyle = 'rgba(255,255,255,.5)'; const rq = (now / 900) % 1; g.beginPath(); g.ellipse(left + x, top + yPool, r * rq, r * rq * 0.35, 0, 0, TAU); g.stroke(); }
      if (v.lamps) for (const [x, y] of v.lamps) { const gr = g.createRadialGradient(left + x, top + y, 1, left + x, top + y, 10); gr.addColorStop(0, 'rgba(255,230,150,.7)'); gr.addColorStop(1, 'rgba(255,230,150,0)'); g.fillStyle = gr; g.fillRect(left + x - 10, top + y - 10, 20, 20); }
      if (v.glyphs) { const on = Math.floor(now / 500) % v.glyphs.length; v.glyphs.forEach(([x, y], i) => { const k = Math.max(0, 1 - ((on - i + v.glyphs.length) % v.glyphs.length) / 3); if (k <= 0) return; g.fillStyle = `rgba(120,230,255,${(0.35 + 0.6 * k).toFixed(2)})`; g.fillRect(left + x, top + y, 4, 4); }); }
      if (v.flames) for (const [x, y] of v.flames) { const f = Math.sin(now / 80 + x) > 0; g.fillStyle = f ? '#ffb347' : '#ff7a2a'; g.fillRect(left + x - 2, top + y - 5, 4, 5); g.fillStyle = '#fff2a8'; g.fillRect(left + x - 1, top + y - 3, 2, 3); }
      if (v.petals) { const [x, y] = v.petals; for (let i = 0; i < 3; i++) { const q = ((now / 2600) + i / 3) % 1; g.fillStyle = 'rgba(255,190,214,.9)'; g.fillRect(Math.round(left + x + q * 22 + Math.sin(now / 400 + i) * 3), Math.round(top + y + q * 26), 2, 1); } }
      if (v.trickle) { const [x, y, rx, ry] = v.trickle; for (let i = 0; i < 9; i++) { const q = ((now / 1400) + i / 9) % 1, a = i * 2.39; g.fillStyle = `rgba(240,214,160,${(0.9 * (1 - q)).toFixed(2)})`; g.fillRect(Math.round(left + x + Math.cos(a) * rx * (1 - q)), Math.round(top + y + Math.sin(a) * ry * (1 - q)), 2, 1); } }
      if (v.fall) { const [x, y0, y1, w] = v.fall; const gr = g.createLinearGradient(0, top + y0, 0, top + y1); gr.addColorStop(0, 'rgba(180,226,250,.95)'); gr.addColorStop(1, 'rgba(230,246,255,.85)'); g.fillStyle = gr; g.fillRect(left + x - w / 2, top + y0, w, y1 - y0); g.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 10; i++) { const q = ((now / 600) + i / 10) % 1; g.fillRect(Math.round(left + x - w / 2 + ((i * 7) % Math.max(2, w - 1))), Math.round(top + y0 + q * (y1 - y0)), 1, 4); } for (let i = 0; i < 5; i++) { const q = ((now / 900) + i / 5) % 1; g.fillStyle = `rgba(255,255,255,${(0.5 * (1 - q)).toFixed(2)})`; g.beginPath(); g.arc(left + x + Math.sin(i * 2 + now / 500) * w * 0.5, top + y1 - q * 6, 2 + q * 5, 0, TAU); g.fill(); } }
      if (v.flag) { const [x, y, c1, c2] = v.flag; g.fillStyle = c1; g.beginPath(); g.moveTo(left + x, top + y); for (let i = 0; i <= 8; i++) g.lineTo(left + x + i * 2.2, top + y + Math.sin(now / 180 - i * 0.7) * (i * 0.25)); for (let i = 8; i >= 0; i--) g.lineTo(left + x + i * 2.2, top + y + 11 + Math.sin(now / 180 - i * 0.7) * (i * 0.25)); g.closePath(); g.fill(); g.fillStyle = c2; g.fillRect(left + x + 6, top + y + 4 + Math.round(Math.sin(now / 180 - 2.1) * 0.7), 5, 3); }
      if (v.cloth) { const [x, y, w] = v.cloth; g.fillStyle = 'rgba(200,74,58,.9)'; for (let i = 0; i < w; i += 6) g.fillRect(left + x + i, top + y + Math.round(Math.sin(now / 250 + i) * 1.5), 4, 3); }
    }
    // Where flyers can land on the monuments (in map pixels: x, y on the ground under it, how high).
    function perches(m) {
      const out = [];
      for (const o of m.monuments || []) {
        const v = get(m, o); if (!v) continue;
        const baseX = o.x * T - v.ox, baseY = (o.y + o.h) * T - v.oy;
        for (const [x, y] of v.perch || []) out.push([baseX + x, (o.y + o.h) * T - 2, (o.y + o.h) * T - (baseY + y)]);
        if (o.k === 'statue') out.push([o.x * T + o.w * 8, (o.y + o.h) * T - 2, (o.tall || 96) + 26]);
        if (o.k === 'parthenon' || o.k === 'palace' || o.k === 'ziggurat') out.push([o.x * T + o.w * 8, (o.y + o.h) * T - 2, v.oy - 8]);
      }
      return out;
    }
    return { push, perches, get };
  }

  root.WAMonu = { create, KINDS: Object.keys(makers) };
})(window);
