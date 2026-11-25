// Wild Adventures: Voltaris City's buildings in 2.5D (release 25b; the owner, 23 Nov 2026: "Replace flat-looking high-rise
// buildings with properly modeled 3D structures. Buildings must have visible depth, width, height, and architectural
// details ... consistent with the trainer's position and camera angle").
//
// Every city building is a box: a front wall as tall as its floors, a roof lying back from the top of the wall, and a
// side wall that shows on the side facing the middle of the screen, wider the further the building is from it, with
// the roof leaning the same way. So as the trainer walks past, the buildings turn like real blocks. Each casts a
// shadow on the street; at night windows light up. Pictures are made once per building (front, roof, night windows);
// only the side, the lean and the shadow are drawn each frame.
(function (root) {
  'use strict';
  const T = 16;
  const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
  const dark = (c, k) => mix(c, [0, 0, 0], k), light = (c, k) => mix(c, [255, 255, 255], k);
  const seedOf = (s) => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return h >>> 0; };
  const rnd = (seed) => { let s = seed || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return (s % 10000) / 10000; }; };
  const text = (g, s, x, y, col, sc) => root.WATown && root.WATown.text(g, s, x, y, col, sc);

  // What each kind is like: its style, floors and colour if the building doesn't say.
  const KIND = {
    sky: { style: 'glass', floors: 16, tint: '#4f86ad' }, office: { style: 'office', floors: 9, tint: '#6a7a8a' },
    condo: { style: 'condo', floors: 10, tint: '#b08a6a' }, hotel: { style: 'hotel', floors: 12, tint: '#8a5a3a' },
    mallx: { style: 'mall', floors: 3, tint: '#5a4a8a' }, resort: { style: 'resort', floors: 7, tint: '#f0d0a0' },
    warehouse: { style: 'warehouse', floors: 0, tint: '#7a6a5a' }, lifeguard: { style: 'lifeguard', floors: 0, tint: '#d04030' },
    fastfood: { style: 'shop', floors: 0, tint: '#d03a2a', shop: 'fastfood' }, conv: { style: 'shop', floors: 0, tint: '#2f9e5a', shop: 'conv' },
    cafe2: { style: 'shop', floors: 0, tint: '#e0a040', shop: 'cafe' }, shop2: { style: 'shop', floors: 0, tint: '#3f9e5a', shop: 'shop' },
    seafood: { style: 'shop', floors: 0, tint: '#2f8fb0', shop: 'seafood' }, beachshop: { style: 'shop', floors: 0, tint: '#2fb0c0', shop: 'surf' },
    icecream: { style: 'shop', floors: 0, tint: '#f080b0', shop: 'icecream' },
    // The city's first buildings (release 22a), drawn again with depth.
    tower: { style: 'glass', floors: 15, tint: '#4f86ad' }, tower2: { style: 'office', floors: 12, tint: '#5a6a7a' },
    apartment: { style: 'condo', floors: 6, tint: '#c8b8a0' }, mall: { style: 'mall', floors: 3, tint: '#7a5aa0' },
    // Release 26b: the Solstice Desert's pyramids, sun temple and adobe homes.
    pyramid: { style: 'pyramid', floors: 0, tint: '#d8b070' }, dtemple: { style: 'temple', floors: 0, tint: '#e0c088' },
    adobe: { style: 'adobe', floors: 1, tint: '#d8a060' },
  };
  const has = (kind) => !!KIND[kind];
  function specOf(b) {
    const k = KIND[b.kind];
    let style = k.style;
    if (b.kind === 'tower' && /Hotel/.test(b.name)) style = 'hotel';
    const floors = b.floors || (b.kind === 'tower' && b.w >= 10 ? 22 : k.floors);
    return { style, floors, tint: hex(b.tint || (b.kind === 'tower' && /Hotel/.test(b.name) ? '#7a4a3a' : k.tint)), shop: k.shop, spire: b.spire || (b.kind === 'tower' && b.w >= 10) };
  }

  // ---------------------------------------------------------------- the pictures
  const cache = new WeakMap();
  function art(b) {
    if (cache.has(b)) return cache.get(b);
    const sp = specOf(b), W = b.w * T, D = b.h * T, r = rnd(seedOf(b.name + b.x + b.y));
    const low = sp.style === 'shop' || sp.style === 'lifeguard' || sp.style === 'adobe';
    let F = low ? (sp.style === 'adobe' ? 22 + sp.floors * 10 : 30) : sp.style === 'warehouse' ? 36 : sp.style === 'temple' ? 62 : sp.style === 'mall' ? sp.floors * 9 + 16 : sp.floors * 7 + 16;
    let R = Math.max(10, Math.min(Math.round(D * 0.42), low ? 24 : 42));
    if (sp.style === 'pyramid') { F = D + 24; R = 2; }
    if (F + R < D) { if (low || sp.style === 'mall' || sp.style === 'warehouse' || sp.style === 'temple') R = D - F; else F = D - R; }
    const front = document.createElement('canvas'); front.width = W; front.height = F;
    const roof = document.createElement('canvas'); roof.width = W; roof.height = R;
    const night = document.createElement('canvas'); night.width = W; night.height = F;
    const g = front.getContext('2d'), q = roof.getContext('2d'), n = night.getContext('2d');
    const px = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const wins = []; // windows that can light up at night: [x, y, w, h]
    const t = sp.tint, wall = rgb(t), base = F - 14;
    // ---- the front
    if (sp.style === 'glass' || sp.style === 'hotel' || sp.style === 'office' || sp.style === 'condo' || sp.style === 'resort') {
      if (sp.style === 'glass') {
        const gr = g.createLinearGradient(0, 0, 0, base);
        gr.addColorStop(0, rgb(light(t, 0.35))); gr.addColorStop(1, rgb(dark(t, 0.15)));
        g.fillStyle = gr; g.fillRect(0, 0, W, base);
        for (let x = 3; x < W - 1; x += 4) px(g, x, 0, 1, base, rgb(dark(t, 0.35), 0.8));
        for (let y = 6; y < base; y += 7) { px(g, 0, y, W, 1, rgb(dark(t, 0.45), 0.9)); for (let x = 0; x < W - 3; x += 4) wins.push([x + 0.5, y - 6, 3, 5]); }
        // A reflection of the sky running across the glass.
        g.save(); g.globalAlpha = 0.22; g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(W * 0.15, 0); g.lineTo(W * 0.42, 0); g.lineTo(W * 0.1, base); g.lineTo(-W * 0.17, base); g.fill(); g.restore();
        px(g, 0, 0, W, 3, rgb(dark(t, 0.55)));
      } else {
        px(g, 0, 0, W, base, wall);
        for (let x = 0; x < W; x += 2) if (r() < 0.25) px(g, x, 0, 1, base, rgb(dark(t, 0.06)));
        const step = sp.style === 'condo' || sp.style === 'resort' ? 8 : 7;
        for (let y = 4; y < base - 3; y += step) {
          for (let x = 3; x < W - 5; x += sp.style === 'condo' ? 7 : 5) {
            const ww = sp.style === 'condo' || sp.style === 'resort' ? 5 : 3, wh = sp.style === 'condo' || sp.style === 'resort' ? 5 : 4;
            px(g, x - 1, y - 1, ww + 2, wh + 2, rgb(dark(t, 0.3)));
            px(g, x, y, ww, wh, '#8fb4cc'); px(g, x, y, ww, 1, '#c8e0f0');
            wins.push([x, y, ww, wh]);
          }
          if (sp.style === 'condo' || sp.style === 'resort') {
            // Balconies: a slab and a glass rail under each row, a plant now and then.
            px(g, 1, y + 6, W - 2, 1, rgb(light(t, 0.5))); px(g, 1, y + 7, W - 2, 1, 'rgba(200,230,255,.55)');
            for (let x = 4; x < W - 4; x += 7) if (r() < 0.3) px(g, x, y + 4, 2, 2, '#3f9e5a');
          }
          px(g, 0, y + step - 2, W, 1, rgb(dark(t, 0.18), 0.6));
        }
        if (sp.style === 'resort') px(g, 0, 0, W, 3, '#c0603a');
        else px(g, 0, 0, W, 3, rgb(dark(t, 0.35)));
      }
      if (sp.style === 'hotel') {
        // A tall sign down the left side and a canopy over the entrance.
        const sw = 8; px(g, 2, 6, sw, Math.min(base - 10, 54), '#1a1a22');
        const word = (b.sign || 'HOTEL').slice(0, 7);
        for (let i = 0; i < word.length; i++) text(g, word[i], 2 + sw / 2, 12 + i * 7, '#ffd34d');
      }
      // The ground floor: a lobby of glass, or a shop with its awning and sign (a café under a condo).
      px(g, 0, base, W, 14, rgb(dark(t, 0.5)));
      if (b.shop) {
        const aw = ['#e0393b', '#2f6fd1', '#2f9e5a', '#e0a020', '#7a5aa0'][seedOf(b.shop) % 5];
        px(g, 1, base + 1, W - 2, 3, '#1a1a22'); text(g, b.shop.slice(0, Math.floor((W - 4) / 4)), W / 2, base + 2.5, '#ffffff');
        for (let x = 0; x < W; x += 4) { px(g, x, base + 4, 2, 3, aw); px(g, x + 2, base + 4, 2, 3, '#f4f4f4'); }
        px(g, 2, base + 7, W - 4, 6, '#9fd0f0'); for (let x = 2; x < W - 2; x += 6) px(g, x, base + 7, 1, 6, '#2a2a33');
        wins.push([2, base + 7, W - 4, 6, 1]);
      } else {
        px(g, 2, base + 3, W - 4, 10, '#9fd0f0'); for (let x = 2; x < W - 2; x += 5) px(g, x, base + 3, 1, 10, rgb(dark(t, 0.6)));
        px(g, W / 2 - 5, base + 4, 10, 10, '#2a2a33'); px(g, W / 2 - 4, base + 5, 8, 9, '#bfe6ff'); px(g, W / 2, base + 5, 1, 9, '#2a2a33');
        wins.push([2, base + 3, W - 4, 10, 1]);
        if (b.sign && sp.style !== 'hotel') { const sw = Math.min(W - 4, b.sign.length * 4 + 6); px(g, W / 2 - sw / 2, base - 9, sw, 8, '#1a1a22'); text(g, b.sign, W / 2, base - 5, '#ffffff'); }
      }
    } else if (sp.style === 'mall') {
      px(g, 0, 0, W, F, wall);
      const aw = Math.max(16, Math.round(W * 0.4)), ax = Math.round(W / 2 - aw / 2);
      px(g, ax, 6, aw, F - 8, '#9fd0f0'); for (let x = ax; x < ax + aw; x += 4) px(g, x, 6, 1, F - 8, rgb(dark(t, 0.4)));
      for (let y = 12; y < F - 2; y += 9) px(g, ax, y, aw, 1, rgb(dark(t, 0.4)));
      wins.push([ax, 6, aw, F - 8, 1]);
      for (let y = 8; y < F - 14; y += 9) for (const x0 of [3, ax + aw + 3]) for (let x = x0; x < (x0 === 3 ? ax - 3 : W - 3); x += 6) { px(g, x, y, 4, 4, '#8fb4cc'); wins.push([x, y, 4, 4]); }
      const word = b.sign || 'MALL', sw = Math.min(W - 6, word.length * 4 + 8);
      px(g, W / 2 - sw / 2, 0, sw, 8, '#1a1a22'); text(g, word, W / 2, 4, '#ffd34d');
      px(g, ax + aw / 2 - 6, F - 12, 12, 12, '#2a2a33'); px(g, ax + aw / 2 - 5, F - 11, 10, 11, '#bfe6ff');
    } else if (sp.style === 'pyramid') {
      // Stepped sandstone, the light on its left face, a gold capstone; the Great Pyramid's door open and dark.
      const steps = Math.floor(F / 6);
      for (let i = 0; i < steps; i++) {
        const y = F - (i + 1) * 6, half = (W / 2) * (1 - i / steps);
        const l = light(t, 0.12 - i * 0.004), dk = dark(t, 0.12);
        px(g, W / 2 - half, y, half, 6, rgb(l)); px(g, W / 2, y, half, 6, rgb(dk));
        px(g, W / 2 - half, y, half * 2, 1, rgb(light(t, 0.3)));
        for (let x = W / 2 - half + ((i % 2) * 4); x < W / 2 + half - 2; x += 8) px(g, x, y + 1, 1, 5, 'rgba(0,0,0,.12)');
      }
      px(g, W / 2 - 4, 0, 8, 6, '#e0b030'); px(g, W / 2 - 2, 0, 4, 2, '#fff0a0');
      if (b.door[0] >= 0) { px(g, W / 2 - 8, F - 20, 16, 20, '#2a1a10'); px(g, W / 2 - 10, F - 22, 20, 3, rgb(dark(t, 0.3))); wins.push([W / 2 - 8, F - 20, 16, 20, 1]); }
      else { px(g, W / 2 - 7, F - 16, 14, 16, rgb(dark(t, 0.25))); for (let y = F - 15; y < F; y += 4) px(g, W / 2 - 7, y, 14, 1, rgb(dark(t, 0.4))); }
    } else if (sp.style === 'temple') {
      // Steps, columns, a band and a pediment, all in sandstone; the sun on the pediment.
      px(g, 0, F - 8, W, 8, rgb(dark(t, 0.08))); for (let y = F - 8; y < F; y += 3) px(g, 0, y, W, 1, rgb(dark(t, 0.22)));
      px(g, 0, 14, W, F - 22, rgb(dark(t, 0.35)));
      const cols = Math.max(4, Math.round(W / 22));
      for (let i = 0; i < cols; i++) { const x = 6 + i * ((W - 18) / (cols - 1)); px(g, x, 16, 7, F - 24, rgb(light(t, 0.15))); px(g, x + 5, 16, 2, F - 24, rgb(dark(t, 0.1))); px(g, x - 1, 14, 9, 3, rgb(light(t, 0.25))); }
      px(g, 0, 8, W, 6, rgb(t)); px(g, 0, 8, W, 1, rgb(light(t, 0.3)));
      g.fillStyle = rgb(light(t, 0.08)); g.beginPath(); g.moveTo(-2, 9); g.lineTo(W / 2, -4 + 4); g.lineTo(W + 2, 9); g.fill();
      g.fillStyle = '#e0b030'; g.beginPath(); g.arc(W / 2, 6, 3, 0, 7); g.fill();
      if (b.door[0] >= 0) { px(g, W / 2 - 6, F - 26, 12, 18, '#2a1a10'); wins.push([W / 2 - 6, F - 26, 12, 18, 1]); }
    } else if (sp.style === 'adobe') {
      // Plastered walls with soft corners, small deep windows, roof beams poking out, a wooden door.
      px(g, 0, 4, W, F - 4, rgb(t)); px(g, 0, 4, W, 2, rgb(light(t, 0.25)));
      for (let x = 2; x < W - 2; x += 3) if ((x * 7) % 5 === 0) px(g, x, 8 + (x % 7), 1, 1, rgb(dark(t, 0.12)));
      for (let x = 4; x < W - 4; x += 9) px(g, x, 7, 3, 2, '#6a4426');
      for (let fl = 0; fl < sp.floors + 1; fl++) { const y = 12 + fl * 10; if (y > F - 14) break; for (let x = 6; x < W - 8; x += 13) { px(g, x, y, 5, 5, '#5a3a22'); px(g, x + 1, y + 1, 3, 3, '#2a1a10'); wins.push([x + 1, y + 1, 3, 3]); } }
      if (b.sign) { const sw = Math.min(W - 4, b.sign.length * 4 + 6); px(g, W / 2 - sw / 2, 9, sw, 7, '#6a4426'); text(g, b.sign, W / 2, 12.5, '#ffe8b0'); }
      px(g, W / 2 - 4, F - 12, 8, 12, '#7a4a26'); px(g, W / 2 - 3, F - 11, 6, 11, '#8a5a30'); px(g, W / 2 + 1, F - 6, 1, 1, '#e0b030');
    } else if (sp.style === 'warehouse') {
      px(g, 0, 0, W, F, wall);
      for (let x = 0; x < W; x += 3) px(g, x, 0, 1, F, rgb(dark(t, 0.25)));
      px(g, 0, 0, W, 3, rgb(dark(t, 0.5)));
      for (const dx of [W * 0.2, W * 0.6]) { px(g, dx, F - 20, W * 0.22, 20, '#5a5e66'); for (let y = F - 19; y < F; y += 3) px(g, dx, y, W * 0.22, 1, '#3a3e46'); }
      if (b.sign) { const sw = Math.min(W - 4, b.sign.length * 4 + 6); px(g, W / 2 - sw / 2, 5, sw, 8, '#1a1a22'); text(g, b.sign, W / 2, 9, '#ffffff'); }
      for (let x = 4; x < W - 4; x += 10) { px(g, x, 16, 5, 3, '#8fb4cc'); wins.push([x, 16, 5, 3]); }
    } else if (sp.style === 'lifeguard') {
      // Wooden stilts, a little red hut with a white cross, a flag.
      for (const x of [3, W - 5]) px(g, x, 14, 2, F - 14, '#8a5a34');
      px(g, 4, F - 12, W - 8, 1, '#8a5a34'); px(g, W - 10, F - 14, 2, 14, '#6a4426');
      px(g, 0, 2, W, 12, '#d04030'); px(g, W / 2 - 1, 4, 2, 8, '#ffffff'); px(g, W / 2 - 4, 7, 8, 2, '#ffffff');
      px(g, 2, 4, 4, 4, '#bfe6ff'); wins.push([2, 4, 4, 4]);
    } else {
      // One-storey shops: their wall, big windows, a striped awning, the sign.
      const shopKind = sp.shop;
      const wallc = shopKind === 'conv' ? '#f0f0f0' : shopKind === 'seafood' ? '#d8c8a8' : shopKind === 'icecream' ? '#fff0f4' : rgb(light(t, 0.55));
      px(g, 0, 0, W, F, wallc);
      if (shopKind === 'seafood') for (let y = 0; y < F; y += 3) px(g, 0, y, W, 1, '#b8a888');
      px(g, 0, 0, W, 9, rgb(t)); const word = (b.sign || '').slice(0, Math.floor((W - 4) / 4)); if (word) text(g, word, W / 2, 4.5, shopKind === 'conv' || shopKind === 'icecream' ? '#ffffff' : '#ffffff');
      if (shopKind === 'conv') px(g, 0, 9, W, 2, '#e07020');
      const aw = shopKind === 'conv' ? '#2f9e5a' : rgb(t);
      for (let x = 0; x < W; x += 4) { px(g, x, 11, 2, 4, aw); px(g, x + 2, 11, 2, 4, '#f4f4f4'); }
      px(g, 0, 15, W, 1, 'rgba(0,0,0,.25)');
      px(g, 3, 17, W - 6, F - 18, '#9fd0f0'); for (let x = 3; x < W - 3; x += 7) px(g, x, 17, 1, F - 18, '#2a2a33');
      px(g, W / 2 - 4, 18, 8, F - 18, '#2a2a33'); px(g, W / 2 - 3, 19, 6, F - 19, '#bfe6ff');
      wins.push([3, 17, W - 6, F - 18, 1]);
      if (shopKind === 'surf') for (let i = 0; i < 3; i++) { const sx = 2 + i * 4; g.fillStyle = ['#ffd34d', '#e0393b', '#2f6fd1'][i]; g.beginPath(); g.ellipse(sx + 1.5, F - 9, 1.6, 8, 0, 0, 7); g.fill(); }
    }
    px(g, 0, F - 1, W, 1, 'rgba(0,0,0,.35)');
    // ---- the roof
    const roofc = sp.style === 'glass' ? light(t, 0.15) : sp.style === 'resort' ? [214, 120, 80] : sp.style === 'lifeguard' ? [200, 60, 50] : sp.style === 'temple' || sp.style === 'adobe' || sp.style === 'pyramid' ? light(t, 0.05) : [150, 154, 162];
    q.fillStyle = rgb(roofc); q.fillRect(0, 0, W, R);
    q.fillStyle = rgb(light(roofc, 0.18)); q.fillRect(0, R - 3, W, 3);           // the front edge of the roof catches the light
    q.fillStyle = rgb(dark(roofc, 0.25)); q.fillRect(0, 0, W, 2); q.fillRect(0, 0, 2, R); q.fillRect(W - 2, 0, 2, R); // the parapet
    if (sp.style === 'pyramid') q.clearRect(0, 0, W, R);
    else if (sp.style === 'adobe' || sp.style === 'temple') { for (let x = 6; x < W - 6; x += 9) { q.fillStyle = 'rgba(0,0,0,.12)'; q.fillRect(x, 3, 1, R - 6); } }
    else if (sp.style === 'lifeguard') { q.fillStyle = '#ffffff'; q.fillRect(W - 6, 0, 1, R); q.fillStyle = '#ffd34d'; q.fillRect(W - 9, 1, 4, 3); }
    else if (sp.style === 'mall' || sp.style === 'warehouse') {
      for (let y = 5; y < R - 5; y += 9) for (let x = 6; x < W - 10; x += 14) { q.fillStyle = '#9fd0f0'; q.fillRect(x, y, 8, 4); q.fillStyle = 'rgba(255,255,255,.5)'; q.fillRect(x, y, 8, 1); }
    } else {
      // Rooftop things: air conditioners, a water tank, a helipad on a big glass tower, solar panels, a garden.
      const things = Math.max(1, Math.round(W * R / 700));
      if (sp.style === 'glass' && W >= 64 && R >= 30) { const cx = W / 2, cy = R / 2; q.fillStyle = '#3a3e46'; q.beginPath(); q.ellipse(cx, cy, Math.min(W / 3, 14), Math.min(R / 3, 10), 0, 0, 7); q.fill(); q.strokeStyle = '#ffd34d'; q.lineWidth = 1; q.stroke(); text(q, 'H', cx, cy, '#ffffff'); }
      else if ((sp.style === 'condo' || sp.style === 'resort') && r() < 0.6) { q.fillStyle = '#5a9a4a'; q.fillRect(4, 4, W - 8, R - 9); for (let i = 0; i < things + 2; i++) { q.fillStyle = '#2f7a3a'; q.beginPath(); q.arc(6 + r() * (W - 12), 6 + r() * (R - 12), 2.5, 0, 7); q.fill(); } }
      else if (sp.style === 'office' && r() < 0.6) { for (let y = 4; y < R - 6; y += 6) { q.fillStyle = '#2a4a7a'; q.fillRect(4, y, W - 8, 4); q.fillStyle = '#4a6aa0'; for (let x = 4; x < W - 4; x += 4) q.fillRect(x, y, 1, 4); } }
      for (let i = 0; i < things; i++) {
        const x = 4 + r() * (W - 14), y = 3 + r() * (R - 10);
        if (r() < 0.25 && !low) { q.fillStyle = 'rgba(0,0,0,.25)'; q.fillRect(x + 2, y + 3, 7, 3); q.fillStyle = '#8a8e96'; q.fillRect(x, y, 6, 6); q.fillStyle = '#6a6e76'; q.fillRect(x, y + 5, 6, 1); }
        else { q.fillStyle = 'rgba(0,0,0,.25)'; q.fillRect(x + 1, y + 3, 6, 2); q.fillStyle = '#c8ccd2'; q.fillRect(x, y, 5, 4); q.fillStyle = '#8a8e96'; q.fillRect(x + 1, y + 1, 3, 1); }
      }
    }
    if (sp.style === 'shop' && sp.shop === 'fastfood') { q.fillStyle = '#5a5a5a'; q.fillRect(W / 2 - 1, R - 10, 2, 8); q.fillStyle = '#ffd34d'; q.fillRect(W / 2 - 12, R - 18, 24, 9); text(q, (b.sign || 'FOOD').slice(0, 5), W / 2, R - 13.5, '#d03a2a'); }
    if (sp.style === 'shop' && sp.shop === 'icecream') { q.fillStyle = '#d8a060'; q.beginPath(); q.moveTo(W / 2 - 4, R - 12); q.lineTo(W / 2 + 4, R - 12); q.lineTo(W / 2, R - 2); q.fill(); q.fillStyle = '#f8c0d8'; q.beginPath(); q.arc(W / 2, R - 14, 5, 0, 7); q.fill(); }
    // ---- night: the windows that are lit (about half), the shops all lit
    for (const [x, y, w, h, shopFloor] of wins) if (shopFloor || r() < 0.5) { n.fillStyle = shopFloor ? 'rgba(255,240,190,.9)' : r() < 0.15 ? 'rgba(180,220,255,.85)' : 'rgba(255,214,130,.88)'; n.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
    const a = { front, roof, night, W, D, F, R, side: dark(sp.style === 'glass' ? t : sp.style === 'shop' ? hex('#c8c8cc') : t, 0.35), spire: sp.spire, tall: !low && sp.style !== 'pyramid', pyramid: sp.style === 'pyramid' };
    cache.set(b, a);
    return a;
  }

  // ---------------------------------------------------------------- drawing, each frame
  // things: the map's draw list (sorted by y); ox, oy: the camera; vw: the view's width in map pixels.
  function push(things, b, ox, oy, vw, now, night, ctx) {
    const a = art(b);
    const dx = b.x * T - ox, yb = (b.y + b.h) * T - oy;
    if (dx > vw + 80 || dx + a.W < -80) return;
    // How far round the block turns: its middle against the middle of the screen.
    const off = 0.35;   // (26 Nov 2026: buildings stand still)
    const S = Math.round(off * Math.min(16, 3 + a.F / 9));
    const sh = -S; // the back of the block shifts away from the middle
    things.push({ y: -1e9 + b.y, draw: () => {
      // Its shadow on the ground, down and to the right (the sun is up and to the left).
      const L = Math.min(a.tall ? 44 : 14, a.F * 0.38), top = yb - a.D + 4;
      ctx.fillStyle = night ? 'rgba(0,0,0,.08)' : 'rgba(10,14,30,.2)';
      ctx.beginPath(); ctx.moveTo(dx + a.W, top); ctx.lineTo(dx + a.W + L, top + L * 0.4); ctx.lineTo(dx + a.W + L, yb + L * 0.4); ctx.lineTo(dx + 6 + L, yb + L * 0.4); ctx.lineTo(dx + 6, yb); ctx.closePath(); ctx.fill();
    } });
    things.push({ y: (b.y + b.h) * T - 1, draw: () => {
      const ft = yb - a.F;
      // A pyramid's side: a sloping face from its base corner up to the apex.
      if (a.pyramid) {
        if (Math.abs(sh) >= 1) {
          const e = sh < 0 ? dx : dx + a.W, ax = dx + a.W / 2;
          ctx.fillStyle = rgb(a.side); ctx.beginPath(); ctx.moveTo(e, yb); ctx.lineTo(ax, ft); ctx.lineTo(ax + sh * 0.4, ft - 2); ctx.lineTo(e + sh, yb - 10); ctx.closePath(); ctx.fill();
        }
        ctx.drawImage(a.front, dx, ft);
        if (night) ctx.drawImage(a.night, dx, ft);
        return;
      }
      // The side wall.
      if (Math.abs(sh) >= 1) {
        const e = sh < 0 ? dx : dx + a.W;
        const gr = ctx.createLinearGradient(e, 0, e + sh, 0);
        gr.addColorStop(0, rgb(a.side)); gr.addColorStop(1, rgb(dark(a.side, 0.25)));
        ctx.fillStyle = gr;
        ctx.beginPath(); ctx.moveTo(e, yb); ctx.lineTo(e, ft); ctx.lineTo(e + sh, ft - a.R); ctx.lineTo(e + sh, yb - a.R); ctx.closePath(); ctx.fill();
        if (a.tall) {
          ctx.fillStyle = night ? 'rgba(255,214,130,.35)' : 'rgba(180,210,235,.28)';
          for (const k of [0.33, 0.66]) { const x = Math.round(e + sh * k); ctx.fillRect(x, ft - a.R * k + 3, 1, a.F - 6); }
        }
      }
      // The front, lit windows at night, and the roof leaning back.
      ctx.drawImage(a.front, dx, ft);
      if (night) ctx.drawImage(a.night, dx, ft);
      ctx.save(); ctx.translate(dx + sh, ft - a.R); ctx.transform(1, 0, -sh / a.R, 1, 0, 0); ctx.drawImage(a.roof, 0, 0); ctx.restore();
      if (a.spire) {
        const sx = dx + a.W / 2 + sh * 0.5, sy = ft - a.R * 0.5;
        ctx.fillStyle = '#8a9aa8'; ctx.fillRect(Math.round(sx), Math.round(sy - 22), 1, 22);
        ctx.fillStyle = Math.floor(now / 700) % 2 ? '#ff4d4d' : '#7a1a1a'; ctx.fillRect(Math.round(sx) - 1, Math.round(sy - 24), 3, 2);
      }
    } });
  }


  // ---------------------------------------------------------------- street furniture
  const PCOL = ['#e0393b', '#2f6fd1', '#2f9e5a', '#e0a020', '#7a5aa0'];
  // Each junction's lights: north-south green, amber, all red, east-west green, amber, all red (13 s), each junction a
  // little out of step with the next. 'ns' or 'ew': which way may go now ('' none).
  function lightGo(j, now) {
    const t = ((now / 1000) + j * 2.7) % 13;
    return t < 5 ? ['ns', 'g'] : t < 6 ? ['ns', 'a'] : t < 6.5 ? ['', 'r'] : t < 11.5 ? ['ew', 'g'] : t < 12.5 ? ['ew', 'a'] : ['', 'r'];
  }
  function prop(ctx, p, x, y, now, night) {
    if (p.k !== 'parked' && p.k !== 'tlight' && window.WAArt && window.WAArt.cityProp(ctx, p, x, y)) return; // release 38c
    const px = (a, b, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x + a), Math.round(y + b), w, h); };
    const shadow = (w, h, ox = 0) => { ctx.fillStyle = 'rgba(10,14,30,.22)'; ctx.beginPath(); ctx.ellipse(x + 8 + ox, y + 14, w, h, 0, 0, 7); ctx.fill(); };
    switch (p.k) {
      case 'tree': {
        px(3, 11, 10, 4, '#3a3e46'); px(4, 12, 8, 2, '#5a5040');
        shadow(9, 3, 4);
        px(7, 2, 2, 11, '#6a4a2a');
        const sway = Math.sin(now / 1400 + p.x) * 0.6;
        ctx.fillStyle = '#2f7a3a'; ctx.beginPath(); ctx.arc(x + 8 + sway, y - 1, 8, 0, 7); ctx.fill();
        ctx.fillStyle = '#4aa04a'; ctx.beginPath(); ctx.arc(x + 6 + sway, y - 3, 5, 0, 7); ctx.arc(x + 11 + sway, y - 2, 4, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.arc(x + 5 + sway, y - 5, 2, 0, 7); ctx.fill();
        break;
      }
      case 'lamp': {
        shadow(3, 1.5);
        px(7, -12, 2, 26, '#3a3e46'); px(7, -12, 6, 2, '#3a3e46'); px(10, -11, 4, 2, night ? '#fff4c0' : '#d8dce4');
        if (night) { const g = ctx.createRadialGradient(x + 12, y - 9, 1, x + 12, y - 9, 12); g.addColorStop(0, 'rgba(255,240,180,.6)'); g.addColorStop(1, 'rgba(255,240,180,0)'); ctx.fillStyle = g; ctx.fillRect(x, y - 21, 24, 24); }
        break;
      }
      case 'tlight': {
        shadow(3, 1.5);
        const [go, st] = lightGo(p.j, now), mine = go === p.axis;
        const on = (k) => (mine ? st === k : k === 'r');
        // (release 40: drawn smooth: a round pole, a rounded housing with hoods, lit lenses that glow)
        ctx.save(); ctx.translate(x, y);
        const pg = ctx.createLinearGradient(6.6, 0, 9.4, 0); pg.addColorStop(0, '#5a606a'); pg.addColorStop(0.5, '#8a909a'); pg.addColorStop(1, '#3a3e46');
        ctx.fillStyle = pg; ctx.fillRect(6.8, -8, 2.4, 22.5); ctx.fillStyle = '#2a2e36'; ctx.fillRect(5.6, 13.6, 4.8, 1.4);
        ctx.fillStyle = '#1c1f25'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(4.2, -17, 7.6, 11.5, 1.6) : ctx.rect(4.2, -17, 7.6, 11.5); ctx.fill();
        for (const [k, yy, col, off] of [['r', -14.6, '#ff4a3a', '#3a1614'], ['a', -11.3, '#ffb428', '#3a2c10'], ['g', -8, '#3ae070', '#0e2e18']]) {
          const lit = on(k);
          if (lit) { const gl = ctx.createRadialGradient(8, yy, 0, 8, yy, 4.5); gl.addColorStop(0, col + 'aa'); gl.addColorStop(1, col + '00'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(8, yy, 4.5, 0, Math.PI * 2); ctx.fill(); }
          ctx.fillStyle = lit ? col : off; ctx.beginPath(); ctx.arc(8, yy, 1.35, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#0c0d10'; ctx.beginPath(); ctx.arc(8, yy - 0.6, 1.8, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
        }
        ctx.restore();
        break;
      }
      case 'busstop': {
        shadow(10, 2);
        px(0, -6, 16, 2, '#2f6fd1'); px(1, -4, 1, 18, '#8a8e96'); px(14, -4, 1, 18, '#8a8e96');
        px(2, -4, 12, 12, 'rgba(180,220,255,.45)'); px(3, 6, 10, 2, '#6a4a2a');
        px(4, -12, 8, 6, '#2f6fd1'); if (root.WATown) root.WATown.text(ctx, 'BUS', x + 8, y - 9, '#ffffff');
        break;
      }
      case 'bench': {
        shadow(7, 2);
        px(1, 7, 14, 2, '#8a5a34'); px(1, 4, 14, 2, '#a06a3a'); px(2, 9, 1, 4, '#3a3e46'); px(13, 9, 1, 4, '#3a3e46');
        break;
      }
      case 'planter': {
        shadow(7, 2);
        px(2, 7, 12, 7, '#8a8e96'); px(2, 7, 12, 1, '#b0b4bc');
        ctx.fillStyle = '#3f9e5a'; ctx.beginPath(); ctx.arc(x + 8, y + 6, 6, Math.PI, 0); ctx.fill();
        for (let i = 0; i < 5; i++) px(3 + i * 2.5, 3 + (i % 2) * 2, 2, 2, PCOL[(i + p.x) % 5]);
        break;
      }
      case 'parasol': {
        shadow(8, 3);
        px(4, 9, 8, 2, '#e8e8ec'); px(7, 11, 2, 3, '#8a8e96'); px(1, 10, 2, 4, '#6a4a2a'); px(13, 10, 2, 4, '#6a4a2a');
        px(7, -6, 2, 15, '#d8d8dc');
        ctx.fillStyle = PCOL[p.c % 5]; ctx.beginPath(); ctx.moveTo(x - 1, y - 2); ctx.lineTo(x + 8, y - 9); ctx.lineTo(x + 17, y - 2); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(x + 5, y - 2); ctx.lineTo(x + 8, y - 9); ctx.lineTo(x + 11, y - 2); ctx.fill();
        break;
      }
      case 'umbrella': {
        ctx.fillStyle = 'rgba(10,14,30,.18)'; ctx.beginPath(); ctx.ellipse(x + 11, y + 12, 10, 4, 0, 0, 7); ctx.fill();
        px(7, -4, 1, 18, '#e8e8ec');
        for (let i = 0; i < 6; i++) { ctx.fillStyle = i % 2 ? '#ffffff' : PCOL[p.c % 5]; ctx.beginPath(); ctx.moveTo(x + 7.5, y - 9); ctx.lineTo(x - 2 + i * 3.3, y - 1); ctx.lineTo(x + 1.3 + i * 3.3, y - 1); ctx.fill(); }
        break;
      }
      case 'towel': {
        px(1, 4, 14, 9, PCOL[p.c % 5]); for (let i = 0; i < 3; i++) px(1, 5 + i * 3, 14, 1, '#ffffff');
        break;
      }
      case 'surfboard': {
        shadow(4, 2);
        ctx.fillStyle = ['#ffd34d', '#e0393b', '#2fb0c0', '#ffffff'][p.c % 4]; ctx.beginPath(); ctx.ellipse(x + 8, y + 2, 3, 11, 0.1, 0, 7); ctx.fill();
        px(7, -6, 2, 14, 'rgba(0,0,0,.15)');
        break;
      }
      case 'container': {
        // A shipping container, two high, in 2.5D: front, top and a side.
        const col = ['#c0392b', '#2f6fd1', '#2f9e5a', '#e0a020', '#7a5aa0'][p.c % 5];
        ctx.fillStyle = 'rgba(10,14,30,.22)'; ctx.fillRect(x + 4, y + 10, 16, 5);
        px(0, -6, 16, 20, col); for (let i = 1; i < 16; i += 3) px(i, -6, 1, 20, 'rgba(0,0,0,.22)');
        px(0, 4, 16, 1, 'rgba(0,0,0,.35)'); px(0, -12, 16, 6, 'rgba(255,255,255,.25)'); px(0, -12, 16, 6, col); px(0, -12, 16, 1, 'rgba(255,255,255,.4)');
        break;
      }
      // Release 26b: the desert's things.
      case 'cactus': {
        shadow(6, 2);
        const gr = ['#3f8a3a', '#4a9a40', '#357a32'][p.c % 3];
        px(6, -10, 5, 24, gr); px(6, -10, 1, 24, 'rgba(255,255,255,.25)'); px(10, -10, 1, 24, 'rgba(0,0,0,.2)');
        px(1, -2, 5, 3, gr); px(1, -8, 3, 8, gr); px(11, 0, 5, 3, gr); px(13, -6, 3, 8, gr);
        for (let i = 0; i < 6; i++) px(7 + (i % 2) * 2, -8 + i * 4, 1, 1, '#d8e8a0');
        if (p.c === 1) { px(7, -12, 3, 2, '#f080b0'); }
        break;
      }
      case 'bones': {
        px(3, 9, 10, 2, '#e8e0c8'); px(2, 8, 2, 4, '#e8e0c8'); px(12, 8, 2, 4, '#e8e0c8');
        px(5, 4, 7, 5, '#f0e8d0'); px(6, 5, 2, 2, '#3a2a1a'); px(9, 5, 2, 2, '#3a2a1a');
        break;
      }
      case 'statue': {
        shadow(8, 3);
        px(1, 6, 14, 8, '#b8905a'); px(1, 6, 14, 1, '#d8b07a');
        px(3, -6, 10, 12, '#d0a868'); px(3, -6, 3, 12, '#e0bc80'); px(4, -12, 8, 7, '#d0a868'); px(4, -12, 8, 1, '#e8c890');
        px(5, -9, 1, 1, '#3a2a1a'); px(9, -9, 1, 1, '#3a2a1a'); px(3, -14, 2, 3, '#c09858'); px(11, -14, 2, 3, '#c09858');
        break;
      }
      case 'obelisk': {
        ctx.fillStyle = 'rgba(10,14,30,.2)'; ctx.beginPath(); ctx.moveTo(x + 4, y + 14); ctx.lineTo(x + 30, y + 20); ctx.lineTo(x + 30, y + 22); ctx.lineTo(x + 12, y + 14); ctx.fill();
        px(4, -26, 8, 40, '#d0a868'); px(4, -26, 3, 40, '#e0bc80'); px(10, -26, 2, 40, '#b08850');
        ctx.fillStyle = '#e0b030'; ctx.beginPath(); ctx.moveTo(x + 4, y - 26); ctx.lineTo(x + 8, y - 32); ctx.lineTo(x + 12, y - 26); ctx.fill();
        for (let i = 0; i < 4; i++) px(6, -20 + i * 8, 4, 2, 'rgba(90,50,20,.45)');
        break;
      }
      case 'pillar': {
        shadow(6, 2);
        const top = p.c === 2 ? -4 : -18;
        px(2, 10, 12, 4, '#c8a070'); px(4, top, 8, 14 - top, '#e0c08a'); px(4, top, 2, 14 - top, '#f0d4a0'); px(10, top, 2, 14 - top, '#b89060');
        if (p.c === 0) px(2, top - 3, 12, 3, '#d8b480'); else { px(4, top - 2, 3, 2, '#e0c08a'); px(8, top - 1, 3, 1, '#e0c08a'); }
        break;
      }
      // Release 29c: more of the desert's plants and stones.
      case 'shrub': {
        shadow(6, 2);
        const gr = ['#8a8a4a', '#9a8a50', '#7a7a44'][p.c % 3];
        ctx.fillStyle = gr; for (const [a, b, r] of [[5, 9, 4], [10, 8, 4], [8, 6, 4], [3, 7, 3], [12, 6, 3]]) { ctx.beginPath(); ctx.arc(x + a, y + b, r, 0, 7); ctx.fill(); }
        ctx.fillStyle = 'rgba(255,240,180,.25)'; ctx.beginPath(); ctx.arc(x + 7, y + 5, 2.5, 0, 7); ctx.fill();
        px(7, 11, 2, 3, '#6a5a3a');
        break;
      }
      case 'agave': {
        shadow(6, 2);
        const gr = ['#5a8a6a', '#6a9a7a', '#4a7a5a'][p.c % 3];
        for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * 0.42; ctx.fillStyle = i % 2 ? gr : '#7aaa8a'; ctx.beginPath(); ctx.moveTo(x + 6, y + 12); ctx.lineTo(x + 8 + Math.cos(a) * 10, y + 12 + Math.sin(a) * 12); ctx.lineTo(x + 10, y + 12); ctx.closePath(); ctx.fill(); }
        if (p.c === 2) { px(7, -8, 2, 10, '#8a7a4a'); px(6, -10, 4, 3, '#f0c040'); }
        break;
      }
      case 'deadtree': {
        shadow(7, 2);
        ctx.strokeStyle = '#7a6044'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x + 8, y + 14); ctx.lineTo(x + 8, y - 6); ctx.moveTo(x + 8, y + 2); ctx.lineTo(x + 2, y - 6); ctx.moveTo(x + 8, y - 2); ctx.lineTo(x + 14, y - 10); ctx.moveTo(x + 8, y - 6); ctx.lineTo(x + 5, y - 12); ctx.stroke();
        ctx.strokeStyle = '#9a8060'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x + 2, y - 6); ctx.lineTo(x - 1, y - 9); ctx.moveTo(x + 14, y - 10); ctx.lineTo(x + 16, y - 8); ctx.stroke();
        break;
      }
      case 'rocks': {
        ctx.fillStyle = 'rgba(10,14,30,.18)'; ctx.beginPath(); ctx.ellipse(x + 9, y + 13, 8, 3, 0, 0, 7); ctx.fill();
        for (const [a, b, r, col] of [[6, 9, 5, '#b08a5a'], [12, 10, 4, '#9a7448'], [9, 6, 3, '#c8a06a']]) { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x + a, y + b, r, r * 0.8, 0, 0, 7); ctx.fill(); }
        px(4, 6, 3, 1, 'rgba(255,240,200,.5)');
        break;
      }
      case 'parked': car(ctx, { kind: ['sedan', 'hatch', 'suv', 'sedan', 'pickup', 'van', 'sports', 'hatch'][p.c % 8], colour: CARCOL[p.c % CARCOL.length], dir: p.dir, len: 1 }, x, y, now, night, true); break;
      default: break;
    }
  }

  // ---------------------------------------------------------------- cars, in 2.5D
  const CARCOL = ['#c0392b', '#2f6fd1', '#e8e8ec', '#2a2a33', '#2f9e5a', '#8a8a94', '#e0a020', '#7a5aa0', '#a0a8b0', '#f08040'];
  // How each model is built: length in tiles, body height, cabin share, roof height.
  const MODEL = {
    sedan: { body: 6, cab: 0.45, roof: 5 }, hatch: { body: 6, cab: 0.55, roof: 5 }, suv: { body: 8, cab: 0.6, roof: 6 },
    pickup: { body: 7, cab: 0.35, roof: 5, bed: true }, flatbed: { body: 10, cab: 0.3, roof: 8, box: true }, jeepney: { body: 8, cab: 0.8, roof: 6 }, garbage: { body: 10, cab: 0.3, roof: 8, box: true }, taxi: { body: 6, cab: 0.45, roof: 5, sign: true }, police: { body: 6, cab: 0.45, roof: 5, bar: true },
    sports: { body: 5, cab: 0.35, roof: 3 }, van: { body: 9, cab: 0.8, roof: 7 }, bus: { body: 11, cab: 0.95, roof: 8, bus: true }, truck: { body: 10, cab: 0.3, roof: 8, box: true },
  };
  // A car at tile (x, y) (its middle), facing car.dir; `turn` (−1..1) leans it into a turn.
  function car(ctx, c, x, y, now, night, parked) {
    if (window.WAArt && window.WAArt.vehicle(ctx, c, x, y)) return; // release 38c: the approved vehicles (same lanes, size and solidity)
    const md = MODEL[c.kind] || MODEL.sedan, col = hex(c.colour || '#c0392b');
    const side = c.dir === 'left' || c.dir === 'right';
    const L = Math.round((c.len || 1) * 16 + 8), Wd = 12;
    ctx.save();
    ctx.translate(Math.round(x + 8), Math.round(y + 8));
    if (c.turn) ctx.rotate(c.turn * 0.35);
    const body = rgb(col), top = rgb(light(col, 0.22)), lo = rgb(dark(col, 0.3)), glass = 'rgba(150,200,235,.95)';
    if (side) {
      if (c.dir === 'left') ctx.scale(-1, 1);
      // Shadow under it, wheels, the side, then the top (hood, windscreen, roof, rear window) as seen from above.
      ctx.fillStyle = 'rgba(10,14,30,.3)'; ctx.beginPath(); ctx.ellipse(1, 6, L / 2 + 1, 3, 0, 0, 7); ctx.fill();
      const bh = md.body, cabL = L * md.cab, cabX = md.bus ? -L / 2 + 1 : -cabL / 2 - (md.bed ? L * 0.15 : 0);
      ctx.fillStyle = lo; ctx.fillRect(-L / 2, 5 - bh, L, bh);
      ctx.fillStyle = body; ctx.fillRect(-L / 2, 4 - bh, L, bh - 2);
      ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(-L / 2 + 1, 4 - bh, L - 2, 1);
      // The top surfaces.
      const tY = 4 - bh - md.roof;
      ctx.fillStyle = top; ctx.fillRect(-L / 2 + 1, tY + 2, L - 2, md.roof - 1);
      if (md.box) { ctx.fillStyle = '#e8e8ec'; ctx.fillRect(-L / 2, tY - 4, L * 0.68, md.roof + bh); ctx.fillStyle = '#c8ccd2'; ctx.fillRect(-L / 2, tY - 4, L * 0.68, 2); }
      ctx.fillStyle = glass; ctx.fillRect(cabX, tY, cabL, md.roof);
      ctx.fillStyle = top; ctx.fillRect(cabX + 2, tY - 1, cabL - 4, 3);
      if (md.bus) { ctx.fillStyle = body; for (let wx = -L / 2 + 3; wx < L / 2 - 3; wx += 6) ctx.fillRect(wx + 4, tY, 2, md.roof); }
      if (md.bed) { ctx.fillStyle = lo; ctx.fillRect(L * 0.08, tY + 2, L * 0.4, md.roof - 2); }
      ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.fillRect(cabX + 1, tY + 1, 2, md.roof - 2);
      // Wheels.
      ctx.fillStyle = '#16131c'; for (const wx of [-L / 2 + 4, L / 2 - 5]) { ctx.beginPath(); ctx.arc(wx, 5, 3, 0, 7); ctx.fill(); ctx.fillStyle = '#8a8e96'; ctx.beginPath(); ctx.arc(wx, 5, 1.2, 0, 7); ctx.fill(); ctx.fillStyle = '#16131c'; }
      // Lights: headlights in front, tail lights behind; brighter when stopping, beams at night.
      ctx.fillStyle = '#fff6c8'; ctx.fillRect(L / 2 - 1, 1 - bh / 2, 1, 2);
      ctx.fillStyle = c.braking ? '#ff3030' : '#a02020'; ctx.fillRect(-L / 2, 1 - bh / 2, 1, 2);
      if (night && !parked) { const g = ctx.createRadialGradient(L / 2 + 8, 1 - bh / 2, 1, L / 2 + 8, 1 - bh / 2, 12); g.addColorStop(0, 'rgba(255,246,200,.5)'); g.addColorStop(1, 'rgba(255,246,200,0)'); ctx.fillStyle = g; ctx.fillRect(L / 2, -12 - bh / 2, 22, 24); }
      if (md.sign) { ctx.fillStyle = '#16131c'; ctx.fillRect(-3, tY - 3, 6, 2); ctx.fillStyle = '#ffd34d'; ctx.fillRect(-2, tY - 3, 4, 1); }
      if (md.bar) { ctx.fillStyle = Math.floor(now / 200) % 2 ? '#ff4d4d' : '#3f7fff'; ctx.fillRect(-3, tY - 2, 6, 2); ctx.fillStyle = '#2f6fd1'; ctx.fillRect(-L / 2, 2 - bh / 2, L, 1); }
    } else {
      // Going up or down the screen: the top of the car, its front (coming) or back (going), wheels at the sides.
      const down = c.dir === 'down';
      ctx.fillStyle = 'rgba(10,14,30,.3)'; ctx.beginPath(); ctx.ellipse(1, 2, Wd / 2 + 2, L / 2, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#16131c'; for (const wy of [-L / 2 + 4, L / 2 - 6]) { ctx.fillRect(-Wd / 2 - 1, wy, 2, 4); ctx.fillRect(Wd / 2 - 1, wy, 2, 4); }
      ctx.fillStyle = body; ctx.fillRect(-Wd / 2, -L / 2, Wd, L - 2);
      ctx.fillStyle = 'rgba(255,255,255,.2)'; ctx.fillRect(-Wd / 2, -L / 2, 1, L - 2);
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(Wd / 2 - 1, -L / 2, 1, L - 2);
      const cabL = L * md.cab, cy0 = md.bus ? -L / 2 + 2 : -cabL / 2 + (md.bed ? (down ? 3 : -3) : 0);
      if (md.box) { ctx.fillStyle = '#e8e8ec'; ctx.fillRect(-Wd / 2, down ? -L / 2 : -L / 2 + L * 0.32, Wd, L * 0.68); }
      ctx.fillStyle = glass; ctx.fillRect(-Wd / 2 + 1, cy0, Wd - 2, cabL);
      ctx.fillStyle = top; ctx.fillRect(-Wd / 2 + 2, cy0 + 2, Wd - 4, Math.max(2, cabL - 4));
      if (md.bus) { ctx.fillStyle = glass; for (let wy = -L / 2 + 4; wy < L / 2 - 4; wy += 5) { ctx.fillRect(-Wd / 2, wy, 1, 3); ctx.fillRect(Wd / 2 - 1, wy, 1, 3); } }
      // The front face (coming towards the camera) or the back (going away) along the bottom edge.
      ctx.fillStyle = lo; ctx.fillRect(-Wd / 2, L / 2 - 3, Wd, 3);
      if (down) { ctx.fillStyle = '#fff6c8'; ctx.fillRect(-Wd / 2 + 1, L / 2 - 2, 3, 1); ctx.fillRect(Wd / 2 - 4, L / 2 - 2, 3, 1); ctx.fillStyle = '#2a2a33'; ctx.fillRect(-2, L / 2 - 2, 4, 1); }
      else { ctx.fillStyle = c.braking ? '#ff3030' : '#a02020'; ctx.fillRect(-Wd / 2 + 1, L / 2 - 2, 3, 1); ctx.fillRect(Wd / 2 - 4, L / 2 - 2, 3, 1); }
      if (night && down && !parked) { const g = ctx.createRadialGradient(0, L / 2 + 8, 1, 0, L / 2 + 8, 12); g.addColorStop(0, 'rgba(255,246,200,.5)'); g.addColorStop(1, 'rgba(255,246,200,0)'); ctx.fillStyle = g; ctx.fillRect(-12, L / 2, 24, 22); }
      if (md.sign) { ctx.fillStyle = '#16131c'; ctx.fillRect(-3, -1, 6, 2); }
      if (md.bar) { ctx.fillStyle = Math.floor(now / 200) % 2 ? '#ff4d4d' : '#3f7fff'; ctx.fillRect(-4, -1, 8, 2); }
      if (parked) { ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(-Wd / 2 - 3, -L / 2 + 1, 1, L - 2); ctx.fillRect(Wd / 2 + 2, -L / 2 + 1, 1, L - 2); }
    }
    ctx.restore();
  }
  const CAR_MODELS = Object.keys(MODEL);


  // ---------------------------------------------------------------- every other region's buildings (release 25d)
  // The owner: "Do the same 2.5D approach to the rest of the building in all regions, including pokemon center, training
  // center, mart etc". Their own pictures stay; each gets the same depth as the city's blocks: a side wall toward the
  // middle of the screen (its wall colour below the eaves, its roof colour above, taken from the picture's own edge),
  // the roof leaning the same way, and a shadow on the ground. Read once from the picture (`profile`).
  const prof = new WeakMap();
  function profile(img) {
    if (prof.has(img)) return prof.get(img);
    let p = null;
    try {
      const W = img.width, H = img.height;
      const cv = img.getContext ? img : (() => { const k = document.createElement('canvas'); k.width = W; k.height = H; k.getContext('2d').drawImage(img, 0, 0); return k; })();
      const d = cv.getContext('2d').getImageData(0, 0, W, H).data;
      const A = (x, y) => d[(y * W + x) * 4 + 3], C = (x, y) => { const i = (y * W + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
      const solid = (x) => { for (let y = H - 1; y >= H * 0.45; y--) if (A(x, y) > 200) return true; return false; };
      let xl = 0, xr = W - 1;
      while (xl < W / 2 && !solid(xl)) xl++;
      while (xr > W / 2 && !solid(xr)) xr--;
      const edge = (x) => {
        let top = -1, bot = -1;
        for (let y = 0; y < H; y++) if (A(x, y) > 200) { if (top < 0) top = y; bot = y; }
        if (top < 0) return null;
        // The eaves: going up from near the bottom, where the colour changes for good (wall to roof).
        const base = C(x, Math.max(top, bot - 4));
        let eave = top, run = 0;
        for (let y = bot - 4; y > top; y--) { const c = C(x, y); const dd = Math.abs(c[0] - base[0]) + Math.abs(c[1] - base[1]) + Math.abs(c[2] - base[2]); if (dd > 90 && A(x, y) > 200) { if (++run >= 3) { eave = y + 3; break; } } else run = 0; }
        const avg = (y0, y1) => { const s = [0, 0, 0]; let n = 0; for (let y = y0; y <= y1; y++) if (A(x, y) > 200) { const c = C(x, y); s[0] += c[0]; s[1] += c[1]; s[2] += c[2]; n++; } return n ? s.map((v) => v / n) : [120, 120, 120]; };
        return { top, bot, eave, wall: avg(eave, bot - 1), roof: avg(top, Math.max(top, eave - 1)) };
      };
      const L = edge(Math.min(xl + 1, W - 1)), R = edge(Math.max(xr - 1, 0));
      if (L && R) p = { xl, xr, L, R, split: Math.max(1, Math.min(L.eave, R.eave)) };
    } catch (e) { p = null; }
    prof.set(img, p);
    return p;
  }
  // img: the building's own picture, drawn at (dx, dy) as before; cap: snow on its roof (the tundra), drawn the same way.
  function push3d(things, b, img, dx, dy, vw, now, night, ctx, cap) {
    const p = profile(img), W = img.width, H = img.height, yb = dy + H;
    const off = 0.35;   // (26 Nov 2026: buildings stand still; the side no longer turns as the trainer walks past)
    const sh = -Math.round(off * Math.min(15, 4 + H / 11));
    const Rd = Math.max(5, Math.min(12, Math.round(b.h * T * 0.24)));
    things.push({ y: -1e9 + b.y, draw: () => {
      const L = Math.min(30, H * 0.35), top = yb - b.h * T + 4;
      ctx.fillStyle = night ? 'rgba(0,0,0,.08)' : 'rgba(10,14,30,.18)';
      ctx.beginPath(); ctx.moveTo(dx + W - 2, top); ctx.lineTo(dx + W - 2 + L, top + L * 0.4); ctx.lineTo(dx + W - 2 + L, yb + L * 0.4); ctx.lineTo(dx + 6 + L, yb + L * 0.4); ctx.lineTo(dx + 6, yb); ctx.closePath(); ctx.fill();
    } });
    things.push({ y: (b.y + b.h) * T - 1, draw: () => {
      // Release 27b (the owner: "Buildings in region 1 appears roofless"): the roof itself, seen from above, from the
      // roof's front edge back to where the side wall ends, in the building's own roof colour (snow on it in the
      // tundra); a flat roof gets its rim and a unit or two, a sloping one its ridge. Drawn under the picture, so the
      // signs and emblems stay in front.
      if (p) {
        const s = sh < 0 ? p.L : p.R, top = Math.min(p.L.top, p.R.top);
        const lean = p.split > 0 ? sh * Math.max(0, p.split - top) / p.split : 0;
        const x0 = dx + p.xl + lean, x1 = dx + p.xr + 1 + lean, y0 = dy + top, depth = Math.max(Rd, 6), bx = sh - lean;
        const pitched = (s.eave - s.top) >= 7;
        const base = cap ? [236, 243, 250] : pitched ? light(s.roof, 0.06) : dark(s.roof, 0.18);
        ctx.fillStyle = rgb(base);
        ctx.beginPath(); ctx.moveTo(x0, y0 + 1); ctx.lineTo(x1, y0 + 1); ctx.lineTo(x1 + bx, y0 - depth); ctx.lineTo(x0 + bx, y0 - depth); ctx.closePath(); ctx.fill();
        if (pitched && !cap) {
          // Courses of tiles across the slope, and the ridge at the back.
          ctx.fillStyle = rgb(dark(base, 0.16));
          for (let k = 3; k < depth; k += 3) { const f = k / depth; ctx.fillRect(Math.round(x0 + bx * f), Math.round(y0 - k), Math.round(x1 - x0), 1); }
          ctx.fillStyle = rgb(dark(base, 0.35)); ctx.fillRect(Math.round(x0 + bx), Math.round(y0 - depth), Math.round(x1 - x0), 2);
        } else {
          // A flat roof: a lit rim at the back and the far side, a unit or two on it.
          ctx.fillStyle = rgb(cap ? [255, 255, 255] : light(base, 0.28)); ctx.fillRect(Math.round(x0 + bx), Math.round(y0 - depth), Math.round(x1 - x0), 1);
          if (!cap && depth >= 7 && x1 - x0 >= 40) {
            const seed = (b.x * 7 + b.y * 13) % 5, w = x1 - x0;
            for (const [fx, uw] of [[0.18 + seed * 0.04, 9], [0.62 - seed * 0.03, 6]]) {
              const ux = Math.round(x0 + bx * 0.55 + w * fx), uy = Math.round(y0 - depth * 0.55);
              ctx.fillStyle = '#9aa2ae'; ctx.fillRect(ux, uy - 4, uw, 4); ctx.fillStyle = '#c4cad4'; ctx.fillRect(ux, uy - 5, uw, 1); ctx.fillStyle = '#6a7280'; ctx.fillRect(ux + 2, uy - 3, uw - 4, 1);
            }
          }
          if (cap) { ctx.fillStyle = 'rgba(150,180,210,.35)'; ctx.fillRect(Math.round(x0 + bx * 0.5), Math.round(y0 - depth * 0.5), Math.round(x1 - x0), 1); }
        }
      }
      if (p && Math.abs(sh) >= 1) {
        const s = sh < 0 ? p.L : p.R, e = sh < 0 ? dx + p.xl : dx + p.xr + 1;
        // The side wall, then the gable or roof side above the eaves.
        ctx.fillStyle = rgb(dark(s.wall, 0.38));
        ctx.beginPath(); ctx.moveTo(e, dy + s.bot + 1); ctx.lineTo(e, dy + s.eave); ctx.lineTo(e + sh, dy + s.eave - Rd); ctx.lineTo(e + sh, dy + s.bot + 1 - Rd); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(Math.min(e, e + sh), dy + s.bot - 2 - Rd / 2, Math.abs(sh), 2);
        if (s.eave > s.top) {
          ctx.fillStyle = rgb(dark(s.roof, 0.3));
          ctx.beginPath(); ctx.moveTo(e, dy + s.eave); ctx.lineTo(e, dy + s.top); ctx.lineTo(e + sh, dy + s.top - Rd); ctx.lineTo(e + sh, dy + s.eave - Rd); ctx.closePath(); ctx.fill();
        }
      }
      const draw = (im) => {
        if (!p || Math.abs(sh) < 1) { ctx.drawImage(im, dx, dy); return; }
        // The walls as they are; the roof (above the eaves) leaning toward its side.
        ctx.drawImage(im, 0, p.split, W, H - p.split, dx, dy + p.split, W, H - p.split);
        ctx.save(); ctx.translate(dx, dy + p.split); ctx.transform(1, 0, -sh / p.split, 1, 0, 0);
        ctx.drawImage(im, 0, 0, W, p.split, 0, -p.split, W, p.split); ctx.restore();
      };
      draw(img);
      if (cap) draw(cap);
    } });
  }

  root.WACity = { has, push, push3d, art, prop, car, lightGo, CARCOL, CAR_MODELS, MODEL };
})(window);
