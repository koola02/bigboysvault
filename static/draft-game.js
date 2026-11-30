// The Draft Game (release 65): the test bed for the Draft Game Library on Game Access. Every uploaded character walks,
// runs and jumps; every building, tree, prop and ground stands in a small world. Four modes: 2D Map (from above, as
// Wild Adventures was), 3D World (the camera turns round the character; static/draft-3d.js), Side View (a jump and
// run) and Showroom (every direction and move of one character side by side, and its size beside the rest).
// One map square is the unit everywhere; a person is about 1.25 squares tall.
(() => {
  const root = document.getElementById('dg');
  const $ = (id) => document.getElementById(id);
  let LIB = [];
  try { LIB = (JSON.parse(root.dataset.lib || '{}').assets || []); } catch (_) { LIB = []; }

  // ------------------------------------------------------------------ pictures
  const pics = new Map();
  function pic(url) {
    if (!pics.has(url)) { const im = new Image(); im.decoding = 'async'; im.src = url; pics.set(url, im); }
    return pics.get(url);
  }
  const ready = (im) => im && (im instanceof HTMLCanvasElement || (im.complete && im.naturalWidth > 0));
  const wOf = (im) => im.naturalWidth || im.width, hOf = (im) => im.naturalHeight || im.height;
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  // ------------------------------------------------------------------ built-in stand-ins (only for a kind the library has none of)
  function standInSheet() {
    const FW = 64, FH = 80, c = canvas(FW * 9, FH * 4), g = c.getContext('2d');
    const rows = ['down', 'up', 'left', 'right'];
    rows.forEach((dir, r) => {
      for (let f = 0; f < 9; f++) {
        const ph = f < 8 ? (f / 8) * Math.PI * 2 : 0, sw = f < 8 ? Math.sin(ph) : 0, ox = f * FW, oy = r * FH, cx = ox + 32;
        const side = dir === 'left' || dir === 'right', s = dir === 'left' ? -1 : 1;
        g.lineCap = 'round';
        // legs
        g.strokeStyle = '#2c3550'; g.lineWidth = 7;
        const lx = side ? 3 : 6, ls = side ? 9 : 3;
        g.beginPath(); g.moveTo(cx - (side ? 0 : lx), oy + 50); g.lineTo(cx - (side ? 0 : lx) + sw * ls * s, oy + 74 - Math.max(0, -sw) * 3); g.stroke();
        g.beginPath(); g.moveTo(cx + (side ? 0 : lx), oy + 50); g.lineTo(cx + (side ? 0 : lx) - sw * ls * s, oy + 74 - Math.max(0, sw) * 3); g.stroke();
        // body and arms
        g.strokeStyle = '#d8573f'; g.lineWidth = 6;
        g.beginPath(); g.moveTo(cx + (side ? 0 : -13), oy + 32); g.lineTo(cx + (side ? 0 : -15) - sw * 8 * s, oy + 50); g.stroke();
        g.beginPath(); g.moveTo(cx + (side ? 0 : 13), oy + 32); g.lineTo(cx + (side ? 0 : 15) + sw * 8 * s, oy + 50); g.stroke();
        g.fillStyle = '#e0634a'; g.beginPath(); g.roundRect(cx - (side ? 8 : 13), oy + 28, side ? 16 : 26, 25, 7); g.fill();
        // head
        g.fillStyle = '#f2c9a0'; g.beginPath(); g.arc(cx, oy + 19, 11, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#3a2a22';
        if (dir === 'up') { g.beginPath(); g.arc(cx, oy + 18, 11.5, 0, Math.PI * 2); g.fill(); }
        else if (side) { g.beginPath(); g.arc(cx - 3 * s, oy + 15, 10, Math.PI, Math.PI * 2); g.fill(); g.fillRect(cx - 11 * s - (s < 0 ? 0 : 0), oy + 12, 8 * -s, 10); g.fillStyle = '#1b1b24'; g.fillRect(cx + 5 * s - 1, oy + 19, 2.5, 3); }
        else { g.beginPath(); g.arc(cx, oy + 15, 11.5, Math.PI, Math.PI * 2); g.fill(); g.fillStyle = '#1b1b24'; g.fillRect(cx - 5, oy + 19, 2.5, 3); g.fillRect(cx + 3, oy + 19, 2.5, 3); }
      }
    });
    return c;
  }
  function standInTree() {
    const c = canvas(240, 340), g = c.getContext('2d');
    g.fillStyle = '#6b4a2e'; g.beginPath(); g.moveTo(108, 340); g.lineTo(114, 200); g.lineTo(126, 200); g.lineTo(134, 340); g.closePath(); g.fill();
    const blobs = [[120, 120, 78, '#2f6b33'], [72, 170, 56, '#2f6b33'], [170, 168, 58, '#2f6b33'], [120, 86, 60, '#3d8a3f'], [88, 140, 46, '#3d8a3f'], [154, 136, 48, '#3d8a3f'], [104, 74, 28, '#5aab4f'], [150, 104, 24, '#5aab4f']];
    for (const [x, y, r, col] of blobs) { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
    return c;
  }
  function standInHouse() {
    const c = canvas(360, 330), g = c.getContext('2d');
    g.fillStyle = '#efe3cf'; g.fillRect(30, 150, 300, 180);
    g.fillStyle = '#d9c9ae'; g.fillRect(30, 300, 300, 30);
    g.fillStyle = '#b5443a'; g.beginPath(); g.moveTo(10, 160); g.lineTo(70, 30); g.lineTo(290, 30); g.lineTo(350, 160); g.closePath(); g.fill();
    g.fillStyle = '#8f3029'; g.fillRect(10, 150, 340, 14);
    g.fillStyle = '#6b4a2e'; g.fillRect(155, 230, 50, 100);
    g.fillStyle = '#8fc4e8'; for (const x of [60, 245]) { g.fillRect(x, 200, 56, 48); g.fillStyle = '#ffffff'; g.fillRect(x + 26, 200, 4, 48); g.fillRect(x, 222, 56, 4); g.fillStyle = '#8fc4e8'; }
    return c;
  }
  function standInLamp() {
    const c = canvas(80, 260), g = c.getContext('2d');
    g.fillStyle = '#2b2f3a'; g.fillRect(36, 40, 8, 214); g.fillRect(26, 246, 28, 14);
    g.fillStyle = '#fff2b8'; g.beginPath(); g.arc(40, 30, 18, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#2b2f3a'; g.lineWidth = 5; g.beginPath(); g.arc(40, 30, 18, Math.PI, Math.PI * 2); g.stroke();
    return c;
  }
  function standInGround() {
    const c = canvas(256, 256), g = c.getContext('2d');
    g.fillStyle = '#5c9a43'; g.fillRect(0, 0, 256, 256);
    let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 1600; i++) { g.fillStyle = r() < 0.5 ? '#538d3b' : '#6aab4e'; g.fillRect(r() * 256, r() * 256, 2, 3 + r() * 4); }
    for (let i = 0; i < 40; i++) { g.fillStyle = r() < 0.5 ? '#f3e37a' : '#ffffff'; g.fillRect(r() * 256, r() * 256, 2, 2); }
    return c;
  }

  // ------------------------------------------------------------------ the library, read for the game
  const NAMES8 = ['right', 'down-right', 'down', 'down-left', 'left', 'up-left', 'up', 'up-right'];
  function charOf(a) {
    const img = a.builtin || pic(a.url);
    // its rows by camera height (release 66: "down@25" is down seen from 25 degrees up) and direction
    const byElev = {};
    (a.dirs || ['down']).forEach((d, i) => {
      if (!d || d.startsWith('none')) return;
      const [base, up] = d.split('@'), e = Number(up) || 0;
      byElev[e] = byElev[e] || {};
      if (!(base in byElev[e])) byElev[e][base] = i;
    });
    if (!Object.keys(byElev).length) byElev[0] = { down: 0 };
    const elevs = Object.keys(byElev).map(Number).sort((x, y) => x - y);
    return { id: a.id, name: a.name || 'Character', img, model: a.model || '', cols: a.cols || 1, rows: a.rows || 1, byElev, elevs, dirs: byElev[elevs[0]], walk: (a.walk && a.walk.length ? a.walk : null), run: (a.run && a.run.length ? a.run : null), idle: a.idle || 0, fps: a.fps || 10, size: a.size || 1.25, stride: a.stride || 0, runStride: a.runStride || 0, asset: a };
  }
  const CHARS = LIB.filter((a) => a.kind === 'character').map(charOf);
  if (!CHARS.length) CHARS.push(charOf({ id: 'standin', name: 'Stand-In', builtin: standInSheet(), cols: 9, rows: 4, dirs: ['down', 'up', 'left', 'right'], walk: [0, 1, 2, 3, 4, 5, 6, 7], run: [0, 1, 2, 3, 4, 5, 6, 7], idle: 8, fps: 10, size: 1.25 }));
  function thingsOf(kind, make, name, size) {
    const list = LIB.filter((a) => a.kind === kind).map((a) => ({ id: a.id, kind, name: a.name, img: a.url ? pic(a.url) : null, model: a.model || '', size: a.size }));
    return list.length ? list : [{ id: `builtin-${kind}`, kind, name, img: make(), model: '', size, builtin: true }];
  }
  const BUILDINGS = thingsOf('building', standInHouse, 'Stand-In House', 5);
  const TREES = thingsOf('tree', standInTree, 'Stand-In Tree', 3.2);
  const PROPS = thingsOf('prop', standInLamp, 'Stand-In Lamp', 2);
  const GROUNDS = thingsOf('ground', standInGround, 'Grass', 4);

  // Which row and frame of a character's sheet: `dir` one of eight, `move` stand, walk, run or jump, `elev` the camera's
  // height in degrees (the nearest the sheet has), `cyc` how far through its stride cycle it is (from the ground covered).
  const elevOf = (c, elev) => c.elevs.reduce((best, e) => (Math.abs(e - elev) < Math.abs(best - elev) ? e : best), c.elevs[0]);
  function rowFor(c, dir, elev = 0) {
    const dirs = c.byElev ? c.byElev[elevOf(c, elev)] : c.dirs;
    if (dir in dirs) return { row: dirs[dir], flip: false };
    const mirror = { left: 'right', right: 'left', 'down-left': 'down-right', 'down-right': 'down-left', 'up-left': 'up-right', 'up-right': 'up-left' };
    const side = dir.includes('left') ? 'left' : dir.includes('right') ? 'right' : '';
    const vert = dir.startsWith('down') ? 'down' : dir.startsWith('up') ? 'up' : '';
    if (mirror[dir] && mirror[dir] in dirs) return { row: dirs[mirror[dir]], flip: true };
    if (side && side in dirs) return { row: dirs[side], flip: false };
    if (side && mirror[side] in dirs) return { row: dirs[mirror[side]], flip: true };
    if (vert && vert in dirs) return { row: dirs[vert], flip: false };
    const any = dirs.down ?? Object.values(dirs)[0];
    return { row: any, flip: side === 'left' };
  }
  function frameOf(c, dir, move, t, elev = 0, cyc = null) {
    const { row, flip } = rowFor(c, dir, elev);
    let f = c.idle;
    const list = move === 'run' ? (c.run || c.walk) : c.walk;
    if ((move === 'walk' || move === 'run') && list) f = list[(cyc != null ? Math.floor((((cyc % 1) + 1) % 1) * list.length) : Math.floor(t * c.fps * (move === 'run' ? 1.6 : 1))) % list.length];
    else if (move === 'jump' && list) f = list[Math.floor(list.length / 4) % list.length];
    const iw = wOf(c.img), ih = hOf(c.img), sw = iw / c.cols, sh = ih / c.rows;
    return { sx: Math.min(f, c.cols - 1) * sw, sy: row * sh, sw, sh, flip };
  }
  const dirOfAngle = (a) => NAMES8[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];

  // ------------------------------------------------------------------ the world (one for 2D Map and 3D World)
  function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const WORLD = { w: 56, h: 56, roads: [[0, 27, 56, 2], [27, 0, 2, 56]], things: [], walls: [] };
  function buildWorld() {
    const r = rng(65);
    const aspect = (t) => (t.img && ready(t.img) ? wOf(t.img) / hOf(t.img) : 1);
    // buildings: rows facing the roads
    let k = 0;
    for (const foot of [26.4, 12, 46]) {
      for (let x = 3; x < WORLD.w - 3;) {
        if (foot === 26.4 && x > 22 && x < 31) { x = 31; continue; }
        const b = BUILDINGS[k++ % BUILDINGS.length], wsq = Math.max(1.5, Math.min(16, b.size * aspect(b)));
        if (x + wsq > WORLD.w - 2) break;
        WORLD.things.push({ t: b, x: x + wsq / 2, y: foot, wsq });
        x += wsq + 1.5 + r() * 2;
      }
    }
    // trees, away from roads and buildings
    const free = (x, y, rad) => {
      if (Math.abs(y - 28) < 2.4 || Math.abs(x - 28) < 2.4) return false;
      for (const o of WORLD.things) { const half = (o.wsq || 0.6) / 2 + rad; if (Math.abs(o.x - x) < half && y < o.y + rad + 0.6 && y > o.y - (o.wsq ? Math.min(4, o.wsq * 0.7) : 0.6) - rad) return false; }
      return true;
    };
    for (let i = 0, n = 0; i < 800 && n < 70; i++) {
      const x = 1 + r() * (WORLD.w - 2), y = 1 + r() * (WORLD.h - 2);
      if (free(x, y, 1.2)) { WORLD.things.push({ t: TREES[n % TREES.length], x, y }); n++; }
    }
    // props along the road's south edge, and on its north edge where no building stands
    const byHouse = (x) => WORLD.things.some((o) => o.wsq && Math.abs(o.y - 26.4) < 0.1 && Math.abs(o.x - x) < o.wsq / 2 + 0.4);
    for (let i = 0, n = 0; i < 400 && n < 18; i++) {
      const x = 2 + r() * (WORLD.w - 4), y = r() < 0.5 ? 26.6 : 29.7;
      if (Math.abs(x - 28) < 2.6 || (y < 28 && byHouse(x)) || WORLD.things.some((o) => !o.wsq && Math.hypot(o.x - x, o.y - y) < 1.2)) continue;
      WORLD.things.push({ t: PROPS[n % PROPS.length], x, y }); n++;
    }
    // what can't be walked through: a building's footprint, a trunk, a prop's base
    for (const o of WORLD.things) {
      if (o.t.kind === 'building') { const d = Math.min(4, o.wsq * 0.7); WORLD.walls.push({ x0: o.x - o.wsq * 0.46, x1: o.x + o.wsq * 0.46, y0: o.y - d, y1: o.y - 0.05 }); o.depth = d; }
      else WORLD.walls.push({ cx: o.x, cy: o.y, r: o.t.kind === 'tree' ? 0.35 : 0.22 });
    }
  }
  function collide(e) {
    for (const w of WORLD.walls) {
      if ('r' in w) {
        const dx = e.x - w.cx, dy = e.y - w.cy, d = Math.hypot(dx, dy), m = w.r + 0.28;
        if (d < m && d > 1e-6) { e.x = w.cx + (dx / d) * m; e.y = w.cy + (dy / d) * m; }
      } else if (e.x > w.x0 - 0.25 && e.x < w.x1 + 0.25 && e.y > w.y0 - 0.2 && e.y < w.y1 + 0.25) {
        const push = [[e.x - (w.x0 - 0.25), -1, 0], [w.x1 + 0.25 - e.x, 1, 0], [e.y - (w.y0 - 0.2), 0, -1], [w.y1 + 0.25 - e.y, 0, 1]].sort((p, q) => p[0] - q[0])[0];
        e.x += push[1] * push[0]; e.y += push[2] * push[0];
      }
    }
    e.x = Math.max(0.5, Math.min(WORLD.w - 0.5, e.x)); e.y = Math.max(0.5, Math.min(WORLD.h - 0.5, e.y));
  }

  // ------------------------------------------------------------------ what is kept between visits
  const SAVED = (() => { try { return JSON.parse(localStorage.getItem('draftGame') || '{}'); } catch (_) { return {}; } })();
  const opt = { mode: ['map', '3d', 'side', 'show'].includes(SAVED.mode) ? SAVED.mode : 'map', walkers: SAVED.walkers !== false, grid: !!SAVED.grid, tod: ['day', 'sunset', 'night'].includes(SAVED.tod) ? SAVED.tod : 'day', view: ['level', 'raised', 'high'].includes(SAVED.view) ? SAVED.view : 'raised', zoom: 1 };
  let me = CHARS.find((c) => c.id === SAVED.char) || CHARS[0];
  const keep = () => { try { localStorage.setItem('draftGame', JSON.stringify({ mode: opt.mode, walkers: opt.walkers, grid: opt.grid, tod: opt.tod, view: opt.view, char: me.id })); } catch (_) { /* private browsing */ } };

  // ------------------------------------------------------------------ people: the player and the walkers
  const P = { c: me, x: 28.5, y: 33, z: 0, vz: 0, face: Math.PI / 2, move: 'stand', t: 0 };
  const walkers = [];
  function makeWalkers() {
    walkers.length = 0;
    const r = rng(7), others = CHARS.filter((c) => c !== me);
    const list = others.length ? others : [me];
    for (let i = 0; i < Math.min(8, Math.max(3, list.length)); i++) {
      const c = list[i % list.length], hx = 6 + r() * 44, hy = r() < 0.5 ? 28 + (r() - 0.5) * 1.4 : 6 + r() * 44;
      const w = { c, x: hx, y: hy, z: 0, vz: 0, face: r() * Math.PI * 2, move: 'stand', t: r() * 5, home: [hx, hy], goal: null, wait: r() * 2 };
      collide(w); walkers.push(w);
    }
  }
  function stepWalker(w, dt) {
    w.t += dt;
    if (w.wait > 0) { w.wait -= dt; w.move = 'stand'; return; }
    if (!w.goal) { const r = Math.random; w.goal = [Math.max(1, Math.min(WORLD.w - 1, w.home[0] + (r() - 0.5) * 16)), Math.max(1, Math.min(WORLD.h - 1, w.home[1] + (r() - 0.5) * 16))]; }
    const dx = w.goal[0] - w.x, dy = w.goal[1] - w.y, d = Math.hypot(dx, dy);
    if (d < 0.3) { w.goal = null; w.wait = 1 + Math.random() * 3; return; }
    const sp = speedOf(w.c, false), px = w.x, py = w.y;
    w.x += (dx / d) * sp * dt; w.y += (dy / d) * sp * dt; w.face = Math.atan2(dy, dx); w.move = 'walk';
    collide(w); stepCycle(w, Math.hypot(w.x - px, w.y - py), false, dt);
    if (Math.hypot(w.x - px, w.y - py) < sp * dt * 0.3) { w.goal = null; w.wait = 0.5; }
  }

  // ------------------------------------------------------------------ input: keys, the D-pad, Jump, Run, Select
  const keys = new Set();
  const pad = { x: 0, y: 0 };
  let runToggle = false, jumpQueued = false;
  const runOn = () => runToggle || keys.has('Shift');
  addEventListener('keydown', (e) => {
    if ($('dgMenu').hidden === false) { if (e.key === 'Escape' || e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); closeMenu(); } return; }
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === ' ' || k === 'Spacebar') { e.preventDefault(); if (!keys.has(' ')) jumpQueued = true; keys.add(' '); return; }
    if (k === 'Enter' || k === 'Tab' || k === 'Escape') { e.preventDefault(); openMenu(); return; }
    if (k === 'r') { setRun(!runToggle); return; }
    if (k === '+' || k === '=') opt.zoom = Math.min(2.5, opt.zoom * 1.15);
    if (k === '-' || k === '_') opt.zoom = Math.max(0.5, opt.zoom / 1.15);
    if (k.startsWith('Arrow')) e.preventDefault();
    keys.add(k);
  });
  addEventListener('keyup', (e) => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; keys.delete(k); if (k === ' ') keys.delete(' '); });
  addEventListener('blur', () => { keys.clear(); pad.x = pad.y = 0; drawPad(); });
  function inputVec() {
    let x = pad.x, y = pad.y;
    if (keys.has('ArrowLeft') || keys.has('a')) x -= 1;
    if (keys.has('ArrowRight') || keys.has('d')) x += 1;
    if (keys.has('ArrowUp') || keys.has('w')) y -= 1;
    if (keys.has('ArrowDown') || keys.has('s')) y += 1;
    const m = Math.hypot(x, y); return m > 1 ? [x / m, y / m] : [x, y];
  }
  const padEl = $('dgPad');
  let padId = null;
  function padAt(e) {
    const r = padEl.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let x = (e.clientX - cx) / (r.width / 2), y = (e.clientY - cy) / (r.height / 2); const m = Math.hypot(x, y);
    if (m < 0.22) { x = y = 0; } else if (m > 1) { x /= m; y /= m; }
    // snapped to eight ways, full speed
    if (x || y) { const a = Math.round(Math.atan2(y, x) / (Math.PI / 4)) * (Math.PI / 4); x = Math.cos(a); y = Math.sin(a); if (Math.abs(x) < 1e-6) x = 0; if (Math.abs(y) < 1e-6) y = 0; }
    pad.x = x; pad.y = y; drawPad();
  }
  function drawPad() {
    const on = (cls, v) => padEl.querySelector(cls).classList.toggle('on', v);
    on('.dg-pad-u', pad.y < -0.3); on('.dg-pad-d', pad.y > 0.3); on('.dg-pad-l', pad.x < -0.3); on('.dg-pad-r', pad.x > 0.3);
  }
  padEl.addEventListener('pointerdown', (e) => { e.preventDefault(); padId = e.pointerId; padEl.setPointerCapture(e.pointerId); padAt(e); });
  padEl.addEventListener('pointermove', (e) => { if (e.pointerId === padId) padAt(e); });
  const padUp = (e) => { if (e.pointerId !== padId) return; padId = null; pad.x = pad.y = 0; drawPad(); };
  padEl.addEventListener('pointerup', padUp); padEl.addEventListener('pointercancel', padUp);
  const jumpEl = $('dgJump'), runEl = $('dgRun');
  jumpEl.addEventListener('pointerdown', (e) => { e.preventDefault(); jumpQueued = true; jumpEl.classList.add('on'); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) jumpEl.addEventListener(ev, () => jumpEl.classList.remove('on'));
  function setRun(v) { runToggle = v; runEl.setAttribute('aria-pressed', String(v)); }
  runEl.addEventListener('click', () => setRun(!runToggle));
  $('dgSelect').addEventListener('click', openMenu);
  for (const b of [jumpEl, runEl, $('dgSelect')]) b.addEventListener('contextmenu', (e) => e.preventDefault());

  // ------------------------------------------------------------------ the player moves (map squares; 3D World turns the D-pad by its camera)
  const WALK = 3.2, RUN = 6.2, JUMP = 7.4, GRAV = 24;
  // Release 66 (the owner: "Change the speed for walking that matches their actual steps - theyre currently looking
  // like gliding"): a character with known strides walks at 1.1 stride cycles a second and runs at 1.6, and its
  // animation goes by the ground it covers, so the feet never slide. Without strides, the old speeds and its own fps.
  const WALK_CAD = 1.1, RUN_CAD = 1.6;
  const speedOf = (c, run) => (run ? (c.runStride ? c.runStride * RUN_CAD : RUN) : (c.stride ? c.stride * WALK_CAD : WALK));
  function stepCycle(e, dist, run, dt) {
    const c = e.c, st = run ? c.runStride || c.stride : c.stride, list = (run ? c.run || c.walk : c.walk) || [0];
    e.cyc = (e.cyc || 0) + (st ? dist / st : (dt * c.fps * (run ? 1.6 : 1)) / list.length);
  }
  let view3d = null;
  function stepPlayer(dt) {
    let [ix, iy] = inputVec();
    if (view3d) [ix, iy] = view3d.toWorld(ix, iy);
    const moving = ix || iy, sp = speedOf(P.c, runOn());
    if (moving) { const ox = P.x, oy = P.y; P.x += ix * sp * dt; P.y += iy * sp * dt; P.face = Math.atan2(iy, ix); collide(P); stepCycle(P, Math.hypot(P.x - ox, P.y - oy), runOn(), dt); }
    if (jumpQueued && P.z <= 0) P.vz = JUMP;
    jumpQueued = false;
    if (P.z > 0 || P.vz > 0) { P.vz -= GRAV * dt; P.z = Math.max(0, P.z + P.vz * dt); if (P.z === 0) P.vz = 0; }
    P.move = P.z > 0 ? 'jump' : moving ? (runOn() ? 'run' : 'walk') : 'stand';
    P.t += dt;
  }

  // ------------------------------------------------------------------ drawing on the flat canvas
  const cv = $('dgCanvas'), g = cv.getContext('2d');
  let VW = 0, VH = 0, DPR = 1;
  function resize() {
    DPR = Math.min(devicePixelRatio || 1, 2); VW = innerWidth; VH = innerHeight;
    cv.width = Math.round(VW * DPR); cv.height = Math.round(VH * DPR);
    if (view3d) view3d.resize(VW, VH);
  }
  addEventListener('resize', resize); resize();
  const TINT = { day: null, sunset: 'rgba(255, 150, 90, .22)', night: 'rgba(30, 45, 110, .5)' };
  function tint() { if (!TINT[opt.tod]) return; g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = opt.tod === 'night' ? '#4a5a9a' : '#ffc9a0'; g.fillRect(0, 0, VW, VH); g.globalCompositeOperation = 'source-over'; g.fillStyle = TINT[opt.tod]; g.globalAlpha = 0.5; g.fillRect(0, 0, VW, VH); g.restore(); }

  const VIEW_ELEV = { level: 0, raised: 25, high: 50 };
  function drawPerson(e, sx, sy, S, elev = 0) {
    const c = e.c; if (!ready(c.img)) return;
    const dir = dirOfAngle(e.face), fr = frameOf(c, dir, e.move, e.t, elev, e.cyc), h = c.size * S, w = h * (fr.sw / fr.sh);
    const lift = e.z * S;
    g.save(); g.globalAlpha = 0.28 / (1 + e.z * 0.6); g.fillStyle = '#000'; g.beginPath(); g.ellipse(sx, sy, h * 0.2, h * 0.07, 0, 0, Math.PI * 2); g.fill(); g.restore();
    g.save(); g.translate(sx, sy - lift); if (fr.flip) g.scale(-1, 1);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(c.img, fr.sx, fr.sy, fr.sw, fr.sh, -w / 2, -h, w, h); g.restore();
  }
  function drawThing(o, sx, sy, S) {
    const t = o.t, im = t.img; if (!im || !ready(im)) return;
    const hh = t.size * S, w = hh * (wOf(im) / hOf(im));
    if (t.kind !== 'building') { g.save(); g.globalAlpha = 0.22; g.fillStyle = '#000'; g.beginPath(); g.ellipse(sx, sy, w * 0.3, w * 0.09, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(im, sx - w / 2, sy - hh, w, hh);
  }

  function drawMap() {
    const S = Math.max(28, Math.min(120, Math.min(VW, VH) / 8.5)) * opt.zoom;
    const camX = P.x, camY = P.y - 0.6, ox = VW / 2 - camX * S, oy = VH / 2 - camY * S;
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    const gr = GROUNDS[0];
    if (ready(gr.img)) { const pat = g.createPattern(gr.img, 'repeat'); const k = (gr.size * S) / wOf(gr.img); pat.setTransform(new DOMMatrix([k, 0, 0, k, ox, oy])); g.fillStyle = pat; }
    else g.fillStyle = '#5c9a43';
    g.fillRect(0, 0, VW, VH);
    // outside the world
    g.fillStyle = 'rgba(10, 16, 28, .55)';
    if (ox > 0) g.fillRect(0, 0, ox, VH); if (oy > 0) g.fillRect(0, 0, VW, oy);
    if (ox + WORLD.w * S < VW) g.fillRect(ox + WORLD.w * S, 0, VW, VH); if (oy + WORLD.h * S < VH) g.fillRect(0, oy + WORLD.h * S, VW, VH);
    for (const [x, y, w, h] of WORLD.roads) { g.fillStyle = '#c8b089'; g.fillRect(ox + x * S, oy + y * S, w * S, h * S); g.fillStyle = 'rgba(0,0,0,.08)'; if (w > h) { g.fillRect(ox + x * S, oy + y * S, w * S, 3); g.fillRect(ox + x * S, oy + (y + h) * S - 3, w * S, 3); } else { g.fillRect(ox + x * S, oy + y * S, 3, h * S); g.fillRect(ox + (x + w) * S - 3, oy + y * S, 3, h * S); } }
    if (opt.grid) { g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1; g.beginPath(); const x0 = Math.floor(-ox / S), y0 = Math.floor(-oy / S); for (let x = x0; x < x0 + VW / S + 2; x++) { g.moveTo(ox + x * S, 0); g.lineTo(ox + x * S, VH); } for (let y = y0; y < y0 + VH / S + 2; y++) { g.moveTo(0, oy + y * S); g.lineTo(VW, oy + y * S); } g.stroke(); }
    const list = [];
    const vis = (x, y, pad) => ox + x * S > -pad && ox + x * S < VW + pad && oy + y * S > -pad && oy + y * S < VH + pad * 3;
    for (const o of WORLD.things) if (vis(o.x, o.y, (o.wsq || 4) * S)) list.push({ y: o.y, draw: () => drawThing(o, ox + o.x * S, oy + o.y * S, S) });
    const el = VIEW_ELEV[opt.view] ?? 25;
    if (opt.walkers) for (const w of walkers) if (vis(w.x, w.y, 3 * S)) list.push({ y: w.y, draw: () => drawPerson(w, ox + w.x * S, oy + w.y * S, S, el) });
    list.push({ y: P.y, draw: () => drawPerson(P, ox + P.x * S, oy + P.y * S, S, el) });
    list.sort((a, b) => a.y - b.y).forEach((d) => d.draw());
    // the player shows through what stands in front of them
    g.save(); g.globalAlpha = 0.35; drawPerson(P, ox + P.x * S, oy + P.y * S, S, el); g.restore();
    tint();
  }

  // ------------------------------------------------------------------ Side View: a jump and run
  const SIDE = { x: 4, y: 0, vy: 0, face: 0, move: 'stand', t: 0, plats: [], scenery: [] };
  (function sideLevel() {
    const r = rng(12);
    for (let x = 10; x < 600; x += 5 + r() * 6) SIDE.plats.push({ x, y: 1.6 + r() * 2.8, w: 2.5 + r() * 3.5 });
    const pool = [...BUILDINGS, ...TREES, ...TREES, ...PROPS];
    for (let x = 0; x < 700; x += 3 + r() * 6) SIDE.scenery.push({ x, t: pool[Math.floor(r() * pool.length)] });
  })();
  function stepSide(dt) {
    const [ix] = inputVec(), sp = speedOf(me, runOn()), prevY = SIDE.y;
    if (ix) { const ox = SIDE.x, e = { c: me, cyc: SIDE.cyc }; SIDE.x = Math.max(0.5, SIDE.x + ix * sp * dt); SIDE.face = ix > 0 ? 0 : Math.PI; stepCycle(e, Math.abs(SIDE.x - ox), runOn(), dt); SIDE.cyc = e.cyc; }
    const ground = () => { let top = 0; for (const p of SIDE.plats) if (SIDE.x > p.x - 0.2 && SIDE.x < p.x + p.w + 0.2 && prevY >= p.y - 0.05) top = Math.max(top, p.y); return top; };
    if (jumpQueued && SIDE.y <= ground() + 1e-3) SIDE.vy = JUMP * 1.25;
    jumpQueued = false;
    SIDE.vy -= GRAV * dt; SIDE.y += SIDE.vy * dt;
    const top = ground();
    if (SIDE.y <= top) { SIDE.y = top; SIDE.vy = 0; }
    const air = SIDE.y > top + 1e-3;
    SIDE.move = air ? 'jump' : ix ? (runOn() ? 'run' : 'walk') : 'stand'; SIDE.t += dt;
  }
  function drawSide() {
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    const S = Math.max(30, Math.min(110, VH / 7.5)) * opt.zoom, base = VH * 0.74, cam = SIDE.x - VW / S * 0.35;
    const sky = g.createLinearGradient(0, 0, 0, base);
    const SK = { day: ['#7cc0f0', '#d8eefa'], sunset: ['#e87a4d', '#f7cf8e'], night: ['#0b1430', '#29386a'] }[opt.tod];
    sky.addColorStop(0, SK[0]); sky.addColorStop(1, SK[1]); g.fillStyle = sky; g.fillRect(0, 0, VW, base);
    // far hills, then the scenery a little slower than the ground
    g.fillStyle = opt.tod === 'night' ? '#1c2a4a' : '#8fb7a0';
    g.beginPath(); g.moveTo(0, base); for (let x = 0; x <= VW + 20; x += 20) g.lineTo(x, base - S * (1.2 + Math.sin((x + cam * S * 0.2) / 160) * 0.6)); g.lineTo(VW, base); g.fill();
    for (const s of SIDE.scenery) {
      const sx = (s.x - cam * 0.6) * S, im = s.t.img; if (!im || !ready(im)) continue;
      const h = s.t.size * S * 0.75, w = h * (wOf(im) / hOf(im)); if (sx < -w || sx > VW + w) continue;
      g.globalAlpha = 0.85; g.drawImage(im, sx - w / 2, base - h, w, h); g.globalAlpha = 1;
    }
    const gr = GROUNDS[0];
    if (ready(gr.img)) { const pat = g.createPattern(gr.img, 'repeat'); const k = (gr.size * S) / wOf(gr.img); pat.setTransform(new DOMMatrix([k, 0, 0, k, -cam * S, base])); g.fillStyle = pat; } else g.fillStyle = '#5c9a43';
    g.fillRect(0, base, VW, VH - base);
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, base, VW, 4);
    for (const p of SIDE.plats) {
      const x = (p.x - cam) * S, y = base - p.y * S, w = p.w * S; if (x > VW || x + w < 0) continue;
      g.fillStyle = '#7a5a3c'; g.fillRect(x, y, w, S * 0.5);
      if (ready(gr.img)) { g.save(); const pat = g.createPattern(gr.img, 'repeat'); pat.setTransform(new DOMMatrix([(gr.size * S) / wOf(gr.img), 0, 0, (gr.size * S) / wOf(gr.img), x, y])); g.fillStyle = pat; g.fillRect(x, y, w, S * 0.18); g.restore(); }
      g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x, y + S * 0.5 - 4, w, 4);
    }
    if (opt.grid) { g.strokeStyle = 'rgba(255,255,255,.25)'; g.beginPath(); for (let x = Math.floor(cam); x < cam + VW / S + 1; x++) { g.moveTo((x - cam) * S, 0); g.lineTo((x - cam) * S, VH); } for (let y = 0; y < 12; y++) { g.moveTo(0, base - y * S); g.lineTo(VW, base - y * S); } g.stroke(); }
    const e = { c: me, face: SIDE.face, move: SIDE.move, t: SIDE.t, z: 0, cyc: SIDE.cyc };
    drawPerson(e, (SIDE.x - cam) * S, base - SIDE.y * S, S);
    tint();
  }

  // ------------------------------------------------------------------ Showroom
  const SHOW = { move: 'walk', bg: 'grass', size: 2, sheet: true, hop: 0, view: 'level' };
  const showEl = $('dgShow');
  function buildShow() {
    showEl.textContent = ''; showEl.className = `dg-show bg-${SHOW.bg}`;
    const bar = el('div', 'dg-show-bar'), nav = el('div', 'dg-show-nav');
    for (const [label, step] of [['Previous Character', -1], ['Next Character', 1]]) { const b = el('button', null, label); b.type = 'button'; b.addEventListener('click', () => { const i = CHARS.indexOf(me); pickChar(CHARS[(i + step + CHARS.length) % CHARS.length]); }); nav.append(b); }
    bar.append(nav, seg([['stand', 'Stand'], ['walk', 'Walk'], ['run', 'Run'], ['jump', 'Jump']], () => SHOW.move, (v) => { SHOW.move = v; }),
      seg([['grass', 'Grass'], ['dark', 'Dark'], ['light', 'Light'], ['check', 'Checker']], () => SHOW.bg, (v) => { SHOW.bg = v; showEl.className = `dg-show bg-${v}`; }),
      seg([[1, 'Small'], [2, 'Medium'], [3, 'Large']], () => SHOW.size, (v) => { SHOW.size = v; buildShow(); }),
      seg([['level', 'Level'], ['raised', 'Raised'], ['high', 'High']], () => SHOW.view, (v) => { SHOW.view = v; buildShow(); }),
      seg([[true, 'Sheet On'], [false, 'Sheet Off']], () => SHOW.sheet, (v) => { SHOW.sheet = v; buildShow(); }));
    showEl.append(bar);
    const grid = el('div', 'dg-show-grid'); SHOW.cells = [];
    const order = ['down', 'down-right', 'right', 'up-right', 'up', 'up-left', 'left', 'down-left'];
    const LABEL = { down: 'Down', up: 'Up', left: 'Left', right: 'Right', 'down-right': 'Down-Right', 'down-left': 'Down-Left', 'up-right': 'Up-Right', 'up-left': 'Up-Left' };
    for (const d of order) {
      const cell = el('div', 'dg-show-cell'), c = canvas(64 * SHOW.size * 2, 80 * SHOW.size * 2);
      const ownDirs = me.byElev ? me.byElev[elevOf(me, VIEW_ELEV[SHOW.view])] : me.dirs, own = d in ownDirs, via = rowFor(me, d, VIEW_ELEV[SHOW.view]);
      cell.append(c, el('b', null, own ? LABEL[d] : `${LABEL[d]} (Uses Row ${via.row + 1}${via.flip ? ', Flipped' : ''})`));
      grid.append(cell); SHOW.cells.push({ d, c });
    }
    showEl.append(grid);
    // its size beside everything else in the library
    const sizes = el('div', 'dg-show-sheet'), sc = canvas(1200, 360); sizes.append(el('b', null, 'Beside The Rest'), sc); showEl.append(sizes); SHOW.sizes = sc;
    if (SHOW.sheet) { const sh = el('div', 'dg-show-sheet'), c = canvas(10, 10); sh.append(el('b', null, 'The Sheet'), c); showEl.append(sh); SHOW.sheetCv = c; } else SHOW.sheetCv = null;
  }
  function drawShow(dt) {
    SHOW.hop = Math.max(0, SHOW.hop - dt);
    const t = performance.now() / 1000;
    for (const { d, c } of SHOW.cells || []) {
      const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); if (!ready(me.img)) continue;
      const move = SHOW.hop > 0 ? 'jump' : SHOW.move, fr = frameOf(me, d, move, t, VIEW_ELEV[SHOW.view], t * (move === 'run' ? RUN_CAD : WALK_CAD));
      const s = Math.min(c.width / fr.sw, c.height / fr.sh), w = fr.sw * s, h = fr.sh * s, lift = SHOW.hop > 0 ? Math.sin((1 - SHOW.hop / 0.6) * Math.PI) * c.height * 0.12 : 0;
      x.save(); x.translate(c.width / 2, c.height - lift); if (fr.flip) x.scale(-1, 1); x.imageSmoothingQuality = 'high'; x.drawImage(me.img, fr.sx, fr.sy, fr.sw, fr.sh, -w / 2, -h, w, h); x.restore();
    }
    const sc = SHOW.sizes;
    if (sc) {
      const x = sc.getContext('2d'); x.clearRect(0, 0, sc.width, sc.height);
      const items = [{ me: true }, ...BUILDINGS, ...TREES, ...PROPS];
      const tallest = Math.max(me.size, ...items.filter((i) => !i.me).map((i) => i.size)), S = (sc.height - 30) / tallest;
      let px = 10;
      for (const it of items) {
        if (it.me) { const fr = frameOf(me, 'down', 'stand', 0); if (!ready(me.img)) continue; const h = me.size * S, w = h * fr.sw / fr.sh; x.drawImage(me.img, fr.sx, fr.sy, fr.sw, fr.sh, px, sc.height - h, w, h); px += w + 14; continue; }
        if (!it.img || !ready(it.img)) continue;
        const h = it.size * S, w = h * wOf(it.img) / hOf(it.img); if (px + w > sc.width) break;
        x.drawImage(it.img, px, sc.height - h, w, h); px += w + 14;
      }
      x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, sc.height - 2, sc.width, 2);
    }
    if (SHOW.sheetCv && ready(me.img)) {
      const c = SHOW.sheetCv, iw = wOf(me.img), ih = hOf(me.img), k = Math.min(1, 1600 / iw);
      if (c.width !== Math.round(iw * k)) { c.width = Math.round(iw * k); c.height = Math.round(ih * k); }
      const x = c.getContext('2d'); x.clearRect(0, 0, c.width, c.height); x.drawImage(me.img, 0, 0, c.width, c.height);
      const fw = c.width / me.cols, fh = c.height / me.rows; x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = 1; x.beginPath();
      for (let i = 1; i < me.cols; i++) { x.moveTo(i * fw, 0); x.lineTo(i * fw, c.height); } for (let j = 1; j < me.rows; j++) { x.moveTo(0, j * fh); x.lineTo(c.width, j * fh); } x.stroke();
      const fr = frameOf(me, 'down', SHOW.move, t, VIEW_ELEV[SHOW.view], t * (SHOW.move === 'run' ? RUN_CAD : WALK_CAD)); x.strokeStyle = '#f2c45a'; x.lineWidth = 3; x.strokeRect((fr.sx / iw) * c.width + 1.5, (fr.sy / ih) * c.height + 1.5, fw - 3, fh - 3);
    }
  }
  let showNav = 0;
  function stepShow(dt) {
    const [ix] = inputVec();
    showNav -= dt;
    if (ix && showNav <= 0) { const i = CHARS.indexOf(me); pickChar(CHARS[(i + (ix > 0 ? 1 : -1) + CHARS.length) % CHARS.length]); showNav = 0.35; }
    if (jumpQueued) { SHOW.hop = 0.6; jumpQueued = false; }
    const r = runOn();
    if (r !== !!SHOW.wasRun) { SHOW.move = r ? 'run' : 'walk'; buildShowSeg(); }
    SHOW.wasRun = r;
    drawShow(dt);
  }
  function buildShowSeg() { const s = showEl.querySelector('.dg-seg'); if (s) s.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === SHOW.move))); }

  // ------------------------------------------------------------------ the selection menu
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function seg(opts, get, set) {
    const s = el('div', 'dg-seg');
    for (const [v, label] of opts) {
      const b = el('button', null, label); b.type = 'button'; b.dataset.v = String(v); b.setAttribute('aria-pressed', String(get() === v));
      b.addEventListener('click', () => { set(v); s.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); keep(); });
      s.append(b);
    }
    return s;
  }
  const MODES = [
    ['map', '2D Map', '<svg viewBox="0 0 48 48"><rect x="6" y="6" width="36" height="36" rx="4"/><path d="M6 20h36M20 6v36"/><circle cx="31" cy="31" r="4"/></svg>'],
    ['3d', '3D World', '<svg viewBox="0 0 48 48"><path d="M24 6l16 9v18l-16 9-16-9V15z"/><path d="M8 15l16 9 16-9M24 24v18"/></svg>'],
    ['side', 'Side View', '<svg viewBox="0 0 48 48"><path d="M4 38h40"/><rect x="26" y="24" width="12" height="5" rx="1"/><circle cx="14" cy="22" r="4"/><path d="M14 26v8M10 30h8"/></svg>'],
    ['show', 'Showroom', '<svg viewBox="0 0 48 48"><rect x="5" y="8" width="16" height="14" rx="2"/><rect x="27" y="8" width="16" height="14" rx="2"/><rect x="5" y="27" width="16" height="14" rx="2"/><rect x="27" y="27" width="16" height="14" rx="2"/></svg>'],
  ];
  function charCard(c) {
    const b = el('button', 'dg-card'); b.type = 'button'; b.setAttribute('aria-pressed', String(c === me));
    const cvs = canvas(176, 220); b.append(cvs, el('span', null, c.name));
    const paint = () => { if (!ready(c.img)) return setTimeout(paint, 200); const x = cvs.getContext('2d'), fr = frameOf(c, 'down', 'stand', 0), s = Math.min(176 / fr.sw, 220 / fr.sh), w = fr.sw * s, h = fr.sh * s; x.clearRect(0, 0, 176, 220); x.imageSmoothingQuality = 'high'; x.drawImage(c.img, fr.sx, fr.sy, fr.sw, fr.sh, (176 - w) / 2, 220 - h, w, h); };
    paint();
    b.addEventListener('click', () => { pickChar(c); $('dgChars').querySelectorAll('.dg-card').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); });
    return b;
  }
  function buildMenu() {
    const ch = $('dgChars'); ch.textContent = '';
    const grid = el('div', 'dg-grid'); CHARS.forEach((c) => grid.append(charCard(c))); ch.append(grid);
    if (!LIB.some((a) => a.kind === 'character')) ch.append(el('p', 'dg-empty', 'Upload characters on Game Access to play as them.'));
    const md = $('dgModes'); md.textContent = '';
    const mg = el('div', 'dg-modes');
    for (const [k, label, svg] of MODES) {
      const b = el('button', 'dg-card'); b.type = 'button'; b.setAttribute('aria-pressed', String(opt.mode === k)); b.innerHTML = svg; b.append(el('span', null, label));
      b.addEventListener('click', () => { setMode(k); mg.querySelectorAll('.dg-card').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); });
      mg.append(b);
    }
    md.append(mg);
    const op = $('dgOpts'); op.textContent = '';
    const row = (label, s) => { const r = el('div', 'dg-opt'); r.append(el('b', null, label), s); op.append(r); };
    row('Walkers', seg([[true, 'On'], [false, 'Off']], () => opt.walkers, (v) => { opt.walkers = v; if (view3d) view3d.refresh(); }));
    row('Grid', seg([[true, 'On'], [false, 'Off']], () => opt.grid, (v) => { opt.grid = v; if (view3d) view3d.refresh(); }));
    row('Map Camera', seg([['level', 'Level'], ['raised', 'Raised'], ['high', 'High']], () => opt.view, (v) => { opt.view = v; }));
    row('Time Of Day', seg([['day', 'Day'], ['sunset', 'Sunset'], ['night', 'Night']], () => opt.tod, (v) => { opt.tod = v; if (view3d) view3d.refresh(); }));
    const back = el('a', 'dg-back', 'Back To Arcade'); back.href = '/arcade'; op.append(back);
  }
  function openMenu() { buildMenu(); $('dgMenu').hidden = false; keys.clear(); pad.x = pad.y = 0; drawPad(); $('dgDone').focus(); }
  function closeMenu() { $('dgMenu').hidden = true; }
  $('dgDone').addEventListener('click', closeMenu);
  $('dgMenu').addEventListener('click', (e) => { if (e.target === $('dgMenu')) closeMenu(); });
  document.querySelectorAll('.dg-tabs [role="tab"]').forEach((t) => t.addEventListener('click', () => {
    document.querySelectorAll('.dg-tabs [role="tab"]').forEach((x) => x.setAttribute('aria-selected', String(x === t)));
    document.querySelectorAll('.dg-panel').forEach((p) => { p.hidden = p.dataset.panel !== t.dataset.tab; });
  }));

  function pickChar(c) {
    me = c; P.c = c; makeWalkers(); keep();
    $('dgWho').textContent = c.name;
    if (opt.mode === 'show') buildShow();
    if (view3d) view3d.refresh();
  }
  async function setMode(k) {
    opt.mode = k; keep();
    $('dgMode').textContent = MODES.find((m) => m[0] === k)[1];
    cv.hidden = k === '3d' || k === 'show'; showEl.hidden = k !== 'show'; $('dg3d').hidden = k !== '3d'; root.classList.toggle('is-show', k === 'show');
    const hint = $('dgHint');
    hint.hidden = k !== '3d'; hint.textContent = matchMedia('(pointer: coarse)').matches ? 'Drag To Turn The Camera · Pinch To Zoom' : 'Drag Or Q And E To Turn · Wheel To Zoom';
    if (k === 'show') buildShow();
    if (k === '3d') {
      if (!view3d) {
        try {
          const mod = await import('/static/draft-3d.js?v=2');
          view3d = mod.start({ host: $('dg3d'), world: WORLD, P, walkers, chars: CHARS, opt, frameOf, dirOfAngle, ready, things: { BUILDINGS, TREES, PROPS, GROUNDS } });
          view3d.resize(VW, VH);
        } catch (err) { hint.hidden = false; hint.textContent = '3D Could Not Start On This Device'; console.error(err); }
      }
    } else if (view3d) { view3d.destroy(); view3d = null; }
    if (k === '3d' && hint && !hint.hidden) setTimeout(() => { hint.hidden = true; }, 5000);
  }

  // 2D Map: the wheel and two fingers zoom
  cv.addEventListener('wheel', (e) => { e.preventDefault(); opt.zoom = Math.max(0.5, Math.min(2.5, opt.zoom * (e.deltaY > 0 ? 0.9 : 1.1))); }, { passive: false });
  const touches = new Map(); let pinch0 = 0, zoom0 = 1;
  cv.addEventListener('pointerdown', (e) => { touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); zoom0 = opt.zoom; } });
  cv.addEventListener('pointermove', (e) => { if (!touches.has(e.pointerId)) return; touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 2 && pinch0) { const [a, b] = [...touches.values()]; opt.zoom = Math.max(0.5, Math.min(2.5, zoom0 * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch0)); } });
  for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, (e) => { touches.delete(e.pointerId); if (touches.size < 2) pinch0 = 0; });

  // ------------------------------------------------------------------ the loop
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if ($('dgMenu').hidden) {
      if (opt.mode === 'side') stepSide(dt);
      else if (opt.mode === 'show') stepShow(dt);
      else { stepPlayer(dt); if (opt.walkers) for (const w of walkers) stepWalker(w, dt); }
    } else jumpQueued = false;
    if (opt.mode === 'map') drawMap();
    else if (opt.mode === 'side') drawSide();
    else if (opt.mode === '3d' && view3d) view3d.frame(dt);
    else if (opt.mode === 'show' && !$('dgMenu').hidden) drawShow(0);
    requestAnimationFrame(loop);
  }
  $('dgWho').textContent = me.name;
  const waits = [...pics.values()].map((im) => (im.complete ? Promise.resolve() : new Promise((ok) => { im.addEventListener('load', ok, { once: true }); im.addEventListener('error', ok, { once: true }); })));
  Promise.race([Promise.all(waits), new Promise((ok) => setTimeout(ok, 8000))]).then(() => {
    buildWorld(); makeWalkers();
    setMode(opt.mode);
    requestAnimationFrame((t) => { last = t; loop(t); });
  });
  window.__dg = { P, opt, setMode, pickChar, CHARS, WORLD, SIDE };
})();
