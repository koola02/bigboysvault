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
    return list.length ? list : [{ id: `builtin-${kind}`, kind, name, img: make ? make() : null, model: '', size, builtin: true }];
  }
  const BUILDINGS = thingsOf('building', null, 'Stand-In House', 5);   // (stand-ins are drawn as 3D shapes)
  const TREES = thingsOf('tree', null, 'Stand-In Tree', 3.2);
  const PROPS = thingsOf('prop', null, 'Stand-In Lamp', 2);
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

  // ------------------------------------------------------------------ the world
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
    // (release 67) every prop the library has, in a row just south of the start, to compare them side by side
    const shown = LIB.filter((x) => x.kind === 'prop'), pr = PROPS.filter((t) => shown.some((x) => x.id === t.id));
    pr.forEach((t, i) => {
      let x = 28.5 + (i - (pr.length - 1) / 2) * 2.4;
      if (x > 26.3 && x < 29.7) x += x < 28 ? -1.2 : 1.2;     // never on the road
      WORLD.things.push({ t, x, y: 36.5, showcase: true });
    });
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
  const opt = { walkers: SAVED.walkers !== false, grid: !!SAVED.grid, tod: ['day', 'sunset', 'night'].includes(SAVED.tod) ? SAVED.tod : 'day', view: ['level', 'raised', 'high'].includes(SAVED.view) ? SAVED.view : 'raised', zoom: 1 };
  let me = CHARS.find((c) => c.id === SAVED.char) || CHARS[0];
  const keep = () => { try { localStorage.setItem('draftGame', JSON.stringify({ walkers: opt.walkers, grid: opt.grid, tod: opt.tod, char: me.id })); } catch (_) { /* private browsing */ } };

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

  // ------------------------------------------------------------------ the screen
  let VW = 0, VH = 0;
  function resize() { VW = innerWidth; VH = innerHeight; if (view3d) view3d.resize(VW, VH); }
  addEventListener('resize', resize); resize();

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
    const op = $('dgOpts'); op.textContent = '';
    const row = (label, s) => { const r = el('div', 'dg-opt'); r.append(el('b', null, label), s); op.append(r); };
    row('Walkers', seg([[true, 'On'], [false, 'Off']], () => opt.walkers, (v) => { opt.walkers = v; if (view3d) view3d.refresh(); }));
    row('Grid', seg([[true, 'On'], [false, 'Off']], () => opt.grid, (v) => { opt.grid = v; if (view3d) view3d.refresh(); }));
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
    if (view3d) view3d.refresh();
  }
  // Release 67: the 3D World is the game (the 2D Map, Side View and Showroom were removed with their pictures)
  async function start3d() {
    const hint = $('dgHint');
    hint.hidden = false; hint.textContent = matchMedia('(pointer: coarse)').matches ? 'Drag To Turn The Camera · Pinch To Zoom' : 'Drag Or Q And E To Turn · Wheel To Zoom';
    try {
      const mod = await import('/static/draft-3d.js?v=3');
      view3d = mod.start({ host: $('dg3d'), world: WORLD, P, walkers, chars: CHARS, opt, frameOf, dirOfAngle, ready, things: { BUILDINGS, TREES, PROPS, GROUNDS } });
      view3d.resize(VW, VH);
    } catch (err) { hint.textContent = '3D Could Not Start On This Device'; console.error(err); return; }
    setTimeout(() => { hint.hidden = true; }, 5000);
  }

  // ------------------------------------------------------------------ the loop
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if ($('dgMenu').hidden) { stepPlayer(dt); if (opt.walkers) for (const w of walkers) stepWalker(w, dt); } else jumpQueued = false;
    if (view3d) view3d.frame(dt);
    requestAnimationFrame(loop);
  }
  $('dgWho').textContent = me.name;
  const waits = [...pics.values()].map((im) => (im.complete ? Promise.resolve() : new Promise((ok) => { im.addEventListener('load', ok, { once: true }); im.addEventListener('error', ok, { once: true }); })));
  Promise.race([Promise.all(waits), new Promise((ok) => setTimeout(ok, 8000))]).then(() => {
    buildWorld(); makeWalkers();
    start3d();
    requestAnimationFrame((t) => { last = t; loop(t); });
  });
  window.__dg = { P, opt, pickChar, CHARS, WORLD, get view3d() { return view3d; } };
})();
