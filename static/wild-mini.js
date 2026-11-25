// Wild Adventures: the minimap (release 16d; the owner, 22 Nov 2026: "a minimap in the top left corner too (not showing
// in battles obviously and perfect for all kinds of devices in all orientations)").
//
// The map around the player, one coloured square a tile, with an arrow for the player and the way they face. Places not
// yet walked near are grey until the player gets within a few steps of them (remembered on this device, per trainer and
// map); hidden gaps are drawn as the trees they hide in, so the map never gives a secret away. Tapping it opens the whole
// map, with the names of the places already found. Shown only while walking about: hidden in battles, menus, talks and
// on the title screen (static/wild.js decides). Its size and place on each screen are set in static/wild.css (--mm).
(function (root) {
  'use strict';

  // ---------------------------------------------------------------- what each tile looks like from above
  // Release 20a: the tundra's snow and ice, and Rimefang Cave (by map, over the usual colours).
  const SNOW_COLOURS = { G: '#e8eef5', g: '#e8eef5', F: '#dde8f2', T: '#9fb8c8', S: '#bfe3f5', R: '#a9c6d6', P: '#c9d1da', L: '#a8b0ba', M: '#6f9fc2', E: '#2f5a4a', K: '#8a97a5', '<': '#2f5a4a', '~': '#bfe3f5' };
  const COLOUR = {
    G: '#5fae4a', F: '#6db955', T: '#2f7d32', R: '#3f8f6a', P: '#d9c08a', L: '#bdb6a8', S: '#e8d69b', W: '#3d7fd1', Q: '#a77b4f',
    E: '#1f5a2a', B: '#2d6e33', M: '#8a7a68', K: '#7d7466', X: '#8b6a45', H: '#b0553f', O: '#f6e7b6', N: '#1c1816', Y: '#c9a46a',
    C: '#6d6058', D: '#4b413b', c: '#2b2522', U: '#f0dfab', V: '#5a4c44',
    w: '#b98d5e', Z: '#5d4a3e', n: '#8a5a3a', m: '#7aa6c9', e: '#d65a4a', p: '#3f7f3a', r: '#b04a4a', q: '#8a6440', j: '#8a6440', v: '#4a6fb0', t: '#333338', b: '#a07a3a',
    A: '#6d6d74', J: '#e8e8e8', l: '#6d6d74', i: '#6d6d74', h: '#a5784f', k: '#6d6d74', o: '#4f8a3f', u: '#e07a5f', d: '#a5784f', x: '#7f9a4a', y: '#f0a6c8',
    1: '#6b625c', 2: '#8f7d3c', 3: '#ff6a1f', 4: '#2f2a2a', 5: '#6fc2d0', 6: '#a5784f', 7: '#3a2f4a', 9: '#9d948a',
    '{': '#b8644a', '}': '#c07a5a', '~': '#b07de0', '^': '#4a3f3a', '%': '#7d6f66', f: '#2f7a3a', a: '#2fb3a3', I: '#e07a8f', z: '#c9a46a',
  };
  // The same letter means something else in a region of its own.
  const REGIONAL = { celestial: { _: '#9ccbf2', ';': '#e8f6ff', G: '#a8d8a0', F: '#a8d8a0', g: '#a8d8a0', T: '#9cccb0', R: '#9cccb0', M: '#d4d8e4', P: '#eef0f6', L: '#f2f0ea', S: '#e8e4f4', Q: '#f4f0e6', W: '#5aa8e8' }, solstice: { G: '#e2c88e', F: '#e2c88e', g: '#e2c88e', T: '#c4a45e', S: '#ecd6a0', P: '#d4b276', L: '#d9c69a', M: '#b8653d', R: '#c4a45e', W: '#3d8fd1' }, solstice_ruins: { C: '#5a4a3a', c: '#1e1812' }, emberfall: { E: '#3a302b', M: '#3a3330', K: '#4a3a33' }, obsidian: { M: '#2a2228' }, azure: { E: '#2a7a3a', M: '#5a5a66' }, frostveil: SNOW_COLOURS, voltaris: { L: '#c8ccd2', A: '#4a4d56', J: '#eef0f4', G: '#6ab04a', S: '#6a625a', K: '#c0392b', W: '#3d78b0' }, underline: { C: '#4a4a50', c: '#1a1a20', D: '#3a3a40' }, duskmire: { G: '#3f4a2a', T: '#353f24', S: '#3a2e22', R: '#2e3a2a', W: '#23302a', M: '#3a3e34', E: '#1f1a18', L: '#3e4040', P: '#5a4630', F: '#3f4a2a' }, mirebarrow: { C: '#4a4440', c: '#1a1614' }, rimefang: { C: '#5a6f80', c: '#1e2a36', '~': '#8fb5cc', K: '#7a8a99' } };
  const HIDDEN = { g: 'E' }; // a gap in the trees: drawn as a tree
  const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const grey = ([r, g, b]) => { const l = Math.round((0.3 * r + 0.59 * g + 0.11 * b) * 0.42 + 26); return [l, l, l + 6]; };

  // ---------------------------------------------------------------- one picture per map (one pixel a tile)
  const pics = new Map();
  function picture(m) {
    if (pics.has(m.id)) return pics.get(m.id);
    const own = REGIONAL[m.id] || {};
    const colour = document.createElement('canvas'), seen = document.createElement('canvas');
    colour.width = seen.width = m.w; colour.height = seen.height = m.h;
    const ci = new ImageData(m.w, m.h), gi = new ImageData(m.w, m.h);
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      const c = HIDDEN[m.t[y][x]] || m.t[y][x], col = rgb(own[c] || COLOUR[c] || '#55605a'), gr = grey(col), k = (y * m.w + x) * 4;
      ci.data.set([...col, 255], k); gi.data.set([...gr, 255], k);
    }
    colour.getContext('2d').putImageData(ci, 0, 0);
    seen.getContext('2d').putImageData(gi, 0, 0);
    const p = { colour, seen, sctx: seen.getContext('2d'), bits: null, key: '', dirty: false, zones: null };
    pics.set(m.id, p);
    return p;
  }

  // ---------------------------------------------------------------- where the player has been (kept on this device)
  const store = { get: (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} } };
  function load(m, p, who) {
    const key = `wa-seen-2:${who}:${m.id}`; // 2: the big valley (release 16e)
    if (p.key === key) return;
    p.key = key; p.bits = new Uint8Array(Math.ceil((m.w * m.h) / 8));
    const raw = store.get(key);
    if (raw) { try { const s = atob(raw); for (let i = 0; i < s.length && i < p.bits.length; i++) p.bits[i] = s.charCodeAt(i); } catch (_) {} }
    p.sctx.drawImage(p.colour, 0, 0); // start from colour and grey out what isn't known, a row at a time
    const gi = p.sctx.getImageData(0, 0, m.w, m.h), grey0 = greyImage(p, m);
    for (let i = 0; i < m.w * m.h; i++) if (!(p.bits[i >> 3] & (1 << (i & 7)))) for (let c = 0; c < 4; c++) gi.data[i * 4 + c] = grey0.data[i * 4 + c];
    p.sctx.putImageData(gi, 0, 0);
  }
  function greyImage(p, m) {
    if (p.grey) return p.grey;
    const own = REGIONAL[m.id] || {}, gi = new ImageData(m.w, m.h);
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const c = HIDDEN[m.t[y][x]] || m.t[y][x]; gi.data.set([...grey(rgb(own[c] || COLOUR[c] || '#55605a')), 255], (y * m.w + x) * 4); }
    return (p.grey = gi);
  }
  let saveTimer = 0;
  function saveSoon(p) {
    p.dirty = true;
    if (saveTimer) return;
    saveTimer = setTimeout(() => { saveTimer = 0; for (const q of pics.values()) if (q.dirty && q.bits) { q.dirty = false; let s = ''; for (let i = 0; i < q.bits.length; i++) s += String.fromCharCode(q.bits[i]); store.set(q.key, btoa(s)); } }, 1500);
  }
  // Places the trainer has found (kept by the server, so the same on every device) show whole, with the ground between
  // places (trees, walls, water) that touches them; a hidden place stays grey until it is found.
  function revealPlaces(m, p, found) {
    let changed = false;
    const inFound = (x, y) => x >= 0 && y >= 0 && x < m.w && y < m.h && found.has(m.z[y][x]);
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      const i = y * m.w + x;
      if (p.bits[i >> 3] & (1 << (i & 7))) continue;
      let show = inFound(x, y);
      if (!show && !m.z[y][x]) for (let j = -2; j <= 2 && !show; j++) for (let k = -2; k <= 2 && !show; k++) show = inFound(x + k, y + j);
      if (!show) continue;
      p.bits[i >> 3] |= 1 << (i & 7);
      p.sctx.drawImage(p.colour, x, y, 1, 1, x, y, 1, 1);
      changed = true;
    }
    if (changed) saveSoon(p);
    return changed;
  }
  // Everything within a few steps of the player becomes known (fewer in a dark cave).
  function reveal(m, p, px, py) {
    const r = m.dark ? 4 : 10; // about what the screen shows around the player
    let changed = false;
    for (let y = Math.max(0, py - r); y <= Math.min(m.h - 1, py + r); y++) for (let x = Math.max(0, px - r); x <= Math.min(m.w - 1, px + r); x++) {
      if ((x - px) ** 2 + (y - py) ** 2 > r * r + r) continue;
      const i = y * m.w + x;
      if (p.bits[i >> 3] & (1 << (i & 7))) continue;
      p.bits[i >> 3] |= 1 << (i & 7);
      p.sctx.drawImage(p.colour, x, y, 1, 1, x, y, 1, 1);
      changed = true;
    }
    if (changed) saveSoon(p);
    return changed;
  }

  // ---------------------------------------------------------------- drawing
  function arrow(ctx, x, y, size, dir) {
    const a = { up: -Math.PI / 2, down: Math.PI / 2, left: Math.PI, right: 0 }[dir] ?? -Math.PI / 2;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.beginPath(); ctx.moveTo(size, 0); ctx.lineTo(-size * 0.7, -size * 0.75); ctx.lineTo(-size * 0.35, 0); ctx.lineTo(-size * 0.7, size * 0.75); ctx.closePath();
    ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(2, size * 0.35); ctx.strokeStyle = '#0b0d14'; ctx.stroke();
    ctx.fillStyle = '#e53935'; ctx.fill(); // (release 36c: red, as on the big map)
    ctx.restore();
  }
  // Part of a map's picture, clipped to the map, drawn at `k` pixels a tile with (sx, sy) at the canvas's top left.
  function blit(ctx, img, m, sx, sy, n, k) {
    const x0 = Math.max(0, Math.floor(sx)), y0 = Math.max(0, Math.floor(sy)), x1 = Math.min(m.w, Math.ceil(sx + n)), y1 = Math.min(m.h, Math.ceil(sy + n));
    if (x1 <= x0 || y1 <= y0) return;
    ctx.drawImage(img, x0, y0, x1 - x0, y1 - y0, (x0 - sx) * k, (y0 - sy) * k, (x1 - x0) * k, (y1 - y0) * k);
  }

  function create(o) {
    const SIZE = 240;
    const cv = document.createElement('canvas'); cv.width = cv.height = SIZE;
    const ctx = cv.getContext('2d');
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'wa-mini'; el.hidden = true; el.setAttribute('aria-label', 'Open Map');
    el.append(cv);
    el.addEventListener('click', () => { if (o.canOpen()) openFull(); });
    o.layer.append(el);
    let last = '', lastTile = '', cur = null;

    function frame(s) {
      el.hidden = !s.show;
      if (!s.show || !s.map) return;
      const m = s.map, p = picture(m);
      load(m, p, o.who());
      const tile = `${m.id}:${s.x}:${s.y}`;
      let changed = false;
      const found = o.found ? o.found() : [], fkey = `${m.id}:${found.length}`;
      if (p.fkey !== fkey) { p.fkey = fkey; changed = revealPlaces(m, p, new Set(found)) || changed; }
      if (tile !== lastTile) { lastTile = tile; changed = reveal(m, p, s.x, s.y) || changed; }
      const key = `${m.id}:${s.px | 0}:${s.py | 0}:${s.dir}`;
      if (key === last && !changed) return;
      last = key; cur = s;
      // A room shows whole and bigger; outdoors about thirty tiles across.
      const n = Math.max(16, Math.min(30, Math.max(m.w, m.h) + 4)), k = SIZE / n;
      const cx = s.px / 16 + 0.5, cy = s.py / 16 + 0.5;
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#0b0d14'; ctx.fillRect(0, 0, SIZE, SIZE);
      blit(ctx, p.seen, m, cx - n / 2, cy - n / 2, n, k);
      gates(ctx, m, (gx) => (gx - (cx - n / 2)) * k, (gy) => (gy - (cy - n / 2)) * k, Math.max(5, k * 1.4));
      arrow(ctx, SIZE / 2, SIZE / 2, Math.max(19, k * 2.1), s.dir); // (release 36b: bigger; 36c: red, no ring)
    }

    // The gateways to other regions (release 19l): a gold diamond on the map, always shown, so a new trainer can find
    // the way on.
    function gates(c, m, X, Y, r) {
      for (const g of m.gates || []) {
        const x = X((g.x0 + g.x1 + 1) / 2), y = Y(g.y + 0.5);
        c.fillStyle = '#16131c'; c.beginPath(); c.moveTo(x, y - r - 1.5); c.lineTo(x + r + 1.5, y); c.lineTo(x, y + r + 1.5); c.lineTo(x - r - 1.5, y); c.fill();
        c.fillStyle = g.theme === 'ember' ? '#ff9a3a' : '#5fc8ff'; c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.fill();
        c.fillStyle = '#fff6c8'; c.fillRect(Math.round(x - 1), Math.round(y - 1), 2, 2);
      }
    }
    // The whole map, with the names of the places found so far.
    // Release 36b (the owner: "The labels on the mini map - remove their background. Zoom the map a bit more - make them
    // scrollable too so you can zoom a bit. Or add an option to zoom in and out (just a small plus and minus icon). Remove
    // the title bar, insert the region name inside the map at the top left part and make it smaller. Make your current
    // location more visible"): it opens closer in, on the trainer, and scrolls (a finger, or the mouse held down); a small
    // + and − zoom; the place's name small in its top left corner, the close button in the other; the names of the
    // places without a band; the trainer a big arrow in a pulsing ring.
    const ZOOMS = [1, 1.6, 2.5, 4];
    let zoomAt = 1;
    function openFull() {
      const s = cur; if (!s) return;
      const m = s.map, p = picture(m);
      const big = document.createElement('canvas'), scale = Math.max(4, Math.ceil(1200 / Math.max(m.w, m.h)));
      big.width = m.w * scale; big.height = m.h * scale;
      const b = big.getContext('2d'); b.imageSmoothingEnabled = false;
      b.drawImage(p.seen, 0, 0, big.width, big.height);
      gates(b, m, (gx) => gx * scale, (gy) => gy * scale, Math.max(9, scale * 1.6));
      const fx = (s.px / 16 + 0.5) / m.w, fy = (s.py / 16 + 0.5) / m.h;
      const h = o.h, labels = [];
      for (const [id, x, y] of zones(m, p)) {
        const name = o.areaName(id); // only places already found
        if (name) labels.push(h('span', { class: 'wa-map-label', style: `left:${Math.min(92, Math.max(8, ((x + 0.5) / m.w) * 100))}%;top:${Math.min(96, Math.max(4, ((y + 0.5) / m.h) * 100))}%` }, name)); // kept inside the picture
      }
      const me = h('span', { class: 'wa-map-me', style: `left:${(fx * 100).toFixed(2)}%;top:${(fy * 100).toFixed(2)}%`, 'aria-label': 'You Are Here', role: 'img' }, h('i', { class: `d-${s.dir || 'up'}` }));
      const inner = h('div', { class: 'wa-map-zoom', style: `aspect-ratio:${m.w} / ${m.h}` }, big, ...labels, me);
      const view = h('div', { class: 'wa-map-view' }, inner);
      const ratio = (m.w / m.h).toFixed(4);
      const zoomBy = (d) => {
        const vx = view.scrollLeft + view.clientWidth / 2, vy = view.scrollTop + view.clientHeight / 2, w0 = inner.offsetWidth || 1, h0 = inner.offsetHeight || 1;
        zoomAt = Math.max(0, Math.min(ZOOMS.length - 1, zoomAt + d)); paint(vx / w0, vy / h0);
      };
      const minus = h('button', { type: 'button', class: 'wa-map-zb', 'aria-label': 'Zoom Out', onclick: () => zoomBy(-1) }, '−');
      const plus = h('button', { type: 'button', class: 'wa-map-zb', 'aria-label': 'Zoom In', onclick: () => zoomBy(1) }, '+');
      function paint(cx, cy) {
        inner.style.width = `${ZOOMS[zoomAt] * 100}%`;
        minus.disabled = zoomAt === 0; plus.disabled = zoomAt === ZOOMS.length - 1;
        view.scrollLeft = cx * inner.offsetWidth - view.clientWidth / 2;
        view.scrollTop = cy * inner.offsetHeight - view.clientHeight / 2;
      }
      // (held down with the mouse, the map moves with it; a finger scrolls it already)
      let drag = null;
      view.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.button !== 0) return; drag = { x: e.clientX, y: e.clientY, l: view.scrollLeft, t: view.scrollTop }; view.classList.add('drag'); });
      window.addEventListener('pointermove', (e) => { if (!drag) return; view.scrollLeft = drag.l - (e.clientX - drag.x); view.scrollTop = drag.t - (e.clientY - drag.y); });
      window.addEventListener('pointerup', () => { drag = null; view.classList.remove('drag'); });
      const close = () => { box.remove(); o.closed(); };
      const frameEl = h('div', { class: 'wa-map-frame', style: `aspect-ratio:${m.w} / ${m.h};width:min(100%, calc((100dvh - 40px) * ${ratio}))` },
        view,
        h('b', { class: 'wa-map-name' }, o.mapName(m) || 'Map'),
        h('button', { type: 'button', class: 'wa-x wa-map-x', 'aria-label': 'Close', onclick: close }, '✕'),
        h('div', { class: 'wa-map-zbs' }, minus, plus));
      const box = h('section', { class: 'wa-map', role: 'dialog', 'aria-label': o.mapName(m) || 'Map', onclick: (e) => { if (e.target === box) close(); } }, h('div', { class: 'wa-map-in' }, frameEl));
      o.layer.append(box);
      o.opened(close);
      requestAnimationFrame(() => paint(fx, fy));
    }
    // The middle of each place on a map (its tiles' average), worked out once.
    function zones(m, p) {
      if (p.zones) return p.zones;
      const sum = new Map();
      for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const z = m.z[y][x]; if (!z) continue; const a = sum.get(z) || [0, 0, 0]; a[0] += x; a[1] += y; a[2]++; sum.set(z, a); }
      return (p.zones = [...sum].filter(([, a]) => a[2] >= 12).map(([z, a]) => [z, a[0] / a[2], a[1] / a[2]]));
    }
    return { frame, openFull, el };
  }

  root.WAMini = { create, COLOUR };
})(typeof window !== 'undefined' ? window : globalThis);
