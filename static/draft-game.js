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
    // (release 101) a character's sheet is fetched when it is first needed, not all of them at the start
    return { id: a.id, name: a.name || 'Character', get img() { return a.builtin || (a.url ? pic(a.url) : null); }, face: a.face || '', model: a.model || '', cols: a.cols || 1, rows: a.rows || 1, byElev, elevs, dirs: byElev[elevs[0]], walk: (a.walk && a.walk.length ? a.walk : null), run: (a.run && a.run.length ? a.run : null), idle: a.idle || 0, fps: a.fps || 10, size: a.size || 1.25, stride: a.stride || 0, runStride: a.runStride || 0, asset: a };
  }
  const CHARS = LIB.filter((a) => a.kind === 'character').map(charOf);
  if (!CHARS.length) CHARS.push(charOf({ id: 'standin', name: 'Stand-In', builtin: standInSheet(), cols: 9, rows: 4, dirs: ['down', 'up', 'left', 'right'], walk: [0, 1, 2, 3, 4, 5, 6, 7], run: [0, 1, 2, 3, 4, 5, 6, 7], idle: 8, fps: 10, size: 1.25 }));
  function thingsOf(kind, make, name, size) {
    const list = LIB.filter((a) => a.kind === kind).map((a) => ({ id: a.id, kind, name: a.name, img: a.url ? pic(a.url) : null, model: a.model || '', size: a.size }));
    return list.length ? list : [{ id: `builtin-${kind}`, kind, name, img: make ? make() : null, model: '', size, builtin: true }];
  }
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
  // Release 98 (6 Dec 2026, the owner: "Make sure that savings of the remaining ones are organized ... Realistic Sky,
  // Realistic Terrain, Realistic House and buildings ... Remove them from the game draft as well. We will focus moving
  // forward on different design"): no landscape, floors, bridge or sky any more (their libraries are kept in Draft Game
  // Assets). The world is a blank stage: a floor 140 squares across, centred on square (28, 28): meadow, with rocks over a third of it.
  const WORLD = { w: 56, h: 56, x0: -42, x1: 98, y0: -42, y1: 98, floors: [], walls: [], decks: [] };
  WORLD.terrainAt = () => 0;
  WORLD.heightAt = () => 0;
  function collide(e) { e.x = Math.max(WORLD.x0, Math.min(WORLD.x1, e.x)); e.y = Math.max(WORLD.y0, Math.min(WORLD.y1, e.y)); }
  // (release 113, the owner: "Make the bolders and bigger rocks walkable or jumpable") the land has heights. Round the body,
  // anything up to STEP over the feet can be walked up; anything taller stops it, or makes it slide off a steep side. P.floor is
  // the land under the feet, P.z how far over it they are, P.up where they are drawn (P.lag smooths the little steps).
  const STEP = 0.34, BODY = 0.22, FALL = 0.3, RING = Array.from({ length: 12 }, (_, i) => [Math.cos((i * Math.PI) / 6) * BODY, Math.sin((i * Math.PI) / 6) * BODY]);
  function settle(nx, ny) {                                                   // the player to (nx, ny), as far as the land lets them
    const feet = P.floor + P.z, top = feet + STEP, e = { x: nx, y: ny }; let bad = false;
    for (let t = 0; t < 24; t++) {
      let px = 0, py = 0, n = 0;
      for (const [a, b] of RING) if (WORLD.heightAt(e.x + a, e.y + b) > top) { px -= a; py -= b; n++; }
      if (!n) break;
      const L = Math.hypot(px, py); if (L < 1e-6) { bad = true; break; }
      e.x += (px / L) * 0.012; e.y += (py / L) * 0.012;
    }
    collide(e); let h = WORLD.heightAt(e.x, e.y);
    if (bad || h > top) { if (WORLD.heightAt(P.x, P.y) > top) return; e.x = P.x; e.y = P.y; h = WORLD.heightAt(e.x, e.y); }
    P.x = e.x; P.y = e.y;
    if (P.z <= 0 && P.vz <= 0 && feet - h < FALL) { P.lag += feet - h; P.floor = h; P.z = 0; }                  // on foot: up a step, or down one
    else { if (h > feet) { P.lag += feet - h; P.z = 0; P.vz = Math.max(0, P.vz); } else P.z = feet - h; P.floor = h; }         // in the air, or off an edge
  }
  function land() { P.floor = WORLD.heightAt(P.x, P.y); P.z = 0; P.vz = 0; P.lag = 0; P.up = P.floor; }

  // ------------------------------------------------------------------ what is kept between visits
  const SAVED = (() => { try { return JSON.parse(localStorage.getItem('draftGame') || '{}'); } catch (_) { return {}; } })();
  const opt = { sound: SAVED.sound !== false, grid: !!SAVED.grid, view: ['level', 'raised', 'high'].includes(SAVED.view) ? SAVED.view : 'raised', zoom: 1, camSens: [0.6, 1, 1.5].includes(SAVED.camSens) ? SAVED.camSens : (matchMedia('(pointer: coarse)').matches ? 1.15 : 1),   // (release 82) camera speed
    indoorView: 'room' };   // (release 83) inside: the room camera under the ceiling, or the cut-away view
  const CAST = 101;   // (release 101) new people: the first visit after them starts as the first one (Kaede)
  let me = (SAVED.cast === CAST && CHARS.find((c) => c.id === SAVED.char)) || CHARS[0];
  const keep = () => { try { localStorage.setItem('draftGame', JSON.stringify({ grid: opt.grid, cast: CAST, char: me.id, camSens: opt.camSens, indoorView: opt.indoorView, weapon: P.weapon, own: own(), mode, sound: opt.sound })); } catch (_) { /* private browsing */ } };

  // ------------------------------------------------------------------ people: the player (release 97: no walkers)
  const P = { c: me, x: 28.5, y: 33, z: 0, vz: 0, floor: 0, lag: 0, up: 0, face: -Math.PI / 2, move: 'stand', t: 0 };   // (release 103) the game starts behind the character

  // ------------------------------------------------------------------ input: keys, the D-pad, Jump, Run, Select
  const keys = new Set();
  const pad = { x: 0, y: 0 };
  let runToggle = false, jumpQueued = false;
  const runOn = () => runToggle || keys.has('Shift');
  addEventListener('keydown', (e) => {
    if ($('dgMenu').hidden === false) {
      if (e.key === 'Escape') { e.preventDefault(); if (editing) showChars(editing); else closeMenu(); }
      if (e.key === 'Tab') {                                                // (release 101) Tab goes round inside the menu
        const f = [...$('dgMenu').querySelectorAll('button, input, a[href]')].filter((x) => x.offsetParent), i = f.indexOf(document.activeElement);
        e.preventDefault(); f[(i + (e.shiftKey ? f.length - (i < 0 ? 0 : 1) : 1)) % f.length].focus();
      }
      return;
    }
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === ' ' || k === 'Spacebar') { e.preventDefault(); if (!keys.has(' ')) jumpQueued = true; keys.add(' '); return; }
    if (k === 'Escape' && !$('dgArms').hidden) { e.preventDefault(); closeArms(); return; }
    if (k === 'Escape' && !$('dgEmos').hidden) { e.preventDefault(); closeEmos(); return; }
    if (k === 'Enter' && e.target.closest && e.target.closest('#dgEmos, #dgGreets, #dgArms, .dg-btns')) return;
    if (k === 'Enter' || k === 'Tab' || k === 'Escape') { if (k === 'Tab' && !($('dgEmos').hidden && $('dgArms').hidden)) return; e.preventDefault(); openMenu(); return; }
    if (k === 'r') { setRun(!runToggle); return; }
    if (k === 'h' && !e.repeat) { startHeal(); return; }
    if (armed && !e.repeat) { if (k === 'f') { askFor = 0.8; return; } if (k === 'g') { closeArms(); setMode(mode === 'power' ? 'weapon' : 'power'); return; } if (k === 'x') { if ($('dgArms').hidden) { setMode('weapon'); openArms(); } else closeArms(); return; } }
    if (/^[1-3]$/.test(k) && greetKeys[k - 1] && view3d) { emote(greetKeys[k - 1]); return; }
    if (k === '+' || k === '=') { opt.zoom = Math.min(2.5, opt.zoom * 1.15); if (view3d && view3d.rig) view3d.rig.zoom(0.87); }     // (release 82) the camera comes closer
    if (k === '-' || k === '_') { opt.zoom = Math.max(0.5, opt.zoom / 1.15); if (view3d && view3d.rig) view3d.rig.zoom(1.15); }
    if (k.startsWith('Arrow')) e.preventDefault();
    keys.add(k);
  });
  addEventListener('keyup', (e) => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; keys.delete(k); if (k === ' ') keys.delete(' '); });
  addEventListener('blur', () => { keys.clear(); pad.x = pad.y = 0; padId = null; knob = [0, 0]; drawPad(); });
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
  // (release 84, the owner: "Replace the current on-screen D-pad with a modern, mobile-friendly virtual joystick") the
  // thumbstick follows the finger inside its base (360 degrees); past a small dead zone the player walks that way at one
  // even speed in every direction (the direction only, never a half speed: diagonals as fast as straight); let go and
  // the stick springs back and the player stops at once. Its own touches never reach the camera.
  const knobEl = $('dgKnob');
  let knob = [0, 0];
  function padAt(e) {
    const r = padEl.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, R = r.width / 2;
    const reach = R * 0.62;                                                  // how far the thumbstick travels
    let kx = e.clientX - cx, ky = e.clientY - cy; const km = Math.hypot(kx, ky);
    if (km > reach) { kx *= reach / km; ky *= reach / km; }
    knob = [kx, ky];
    const m = km / reach;
    if (m < 0.18) { pad.x = pad.y = 0; } else { pad.x = kx / Math.hypot(kx, ky); pad.y = ky / Math.hypot(kx, ky); }
    drawPad();
  }
  function drawPad() {
    knobEl.style.transform = `translate(${knob[0].toFixed(1)}px, ${knob[1].toFixed(1)}px)`;
    padEl.classList.toggle('on', padId != null);
  }
  padEl.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); padId = e.pointerId; padEl.setPointerCapture(e.pointerId); padAt(e); });
  padEl.addEventListener('pointermove', (e) => { if (e.pointerId === padId) { e.stopPropagation(); padAt(e); } });
  const padUp = (e) => { if (e.pointerId !== padId) return; padId = null; pad.x = pad.y = 0; knob = [0, 0]; drawPad(); };
  padEl.addEventListener('pointerup', padUp); padEl.addEventListener('pointercancel', padUp);
  const jumpEl = $('dgJump'), runEl = $('dgRun');
  jumpEl.addEventListener('pointerdown', (e) => { e.preventDefault(); jumpQueued = true; jumpEl.classList.add('on'); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) jumpEl.addEventListener(ev, () => jumpEl.classList.remove('on'));
  // (release 118) the sounds (static/draft-sound.js); the game goes on without them if they can't load
  let sound = null; const hear = (n, o) => { if (sound) sound.play(n, o); };
  import('/static/draft-sound.js?v=8').then((m) => { sound = m.createSound({ on: () => opt.sound }); }).catch((err) => console.error(err));
  addEventListener('click', (e) => { if (e.target.closest && e.target.closest('#dgRun, #dgPower, #dgWeapon, #dgEmo, #dgSelect, .dg-done, .dg-tabs button, .dg-card, .dg-edit, .dg-acts button, .dg-emo-b')) hear('ui_tap'); }, true);
  // (release 115, the owner's drawing) Attack does what the two small buttons beside it say: the super power, which takes 20
  // seconds to come back, or the weapon in hand (with none, a push of the palm). The Weapon button shows the one in use,
  // and brings up a wheel of them all round itself, with Disarm first.
  const atkEl = $('dgAttack'), powerEl = $('dgPower'), armEl = $('dgWeapon'), waitEl = $('dgWait'), RELOAD = 20; let askFor = 0, powerIn = 0, mode = SAVED.mode === 'power' ? 'power' : 'weapon', ARMS = null, armed = false, cuts = false, cutN = 0, cutT = 0;
  P.weapon = typeof SAVED.weapon === 'string' ? SAVED.weapon : '';
  // (release 134, the owner: "Add an option select a different weapon (just the option- i will still need to create his other attack animation)")
  // the samurai's choice is his own, kept apart from the others'; until he has moves for the rest, he fights with his katana whatever is chosen
  let ownArm = typeof SAVED.own === 'string' && SAVED.own ? SAVED.own : 'katana'; const chosen = () => (cuts ? ownArm : P.weapon); function own() { return ownArm; }
  const tap = (b, fn) => { b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.classList.add('on'); fn(); }); b.addEventListener('click', (e) => { if (e.detail === 0) fn(); }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => b.classList.remove('on')); };
  function showArms() {
    powerEl.setAttribute('aria-pressed', String(mode === 'power')); armEl.setAttribute('aria-pressed', String(mode === 'weapon'));
    const D = ARMS && ARMS.WEAPONS[chosen()], pic = $('dgWeaponPic'); pic.classList.toggle('none', !D); armPic(pic, D); atkEl.dataset.does = mode === 'power' ? 'power' : D ? 'weapon' : 'none'; armPic($('dgAttackPic'), mode === 'weapon' ? D : null); armEl.setAttribute('aria-label', D ? `Weapons, ${D.name}` : 'Weapons, None');
    for (const b of $('dgArms').querySelectorAll('.dg-slot')) b.setAttribute('aria-pressed', String(b.dataset.arm === (D ? D.id : ''))); showWait();
  }
  function armPic(pic, D) { pic.style.backgroundImage = D ? `url(${ARMS.PICS.url})` : ''; pic.style.backgroundPosition = D ? `${((D.pic % 5) * 25)}% ${Math.floor(D.pic / 5) * 25}%` : ''; }
  function showWait() { const n = Math.ceil(powerIn); powerEl.classList.toggle('wait', n > 0); waitEl.hidden = n <= 0; if (n > 0) { waitEl.style.setProperty('--p', (1 - powerIn / RELOAD).toFixed(3)); if (waitEl.textContent !== String(n)) waitEl.textContent = n; } atkEl.classList.toggle('off', mode === 'power' && n > 0); }
  function setMode(v) { mode = v; keep(); showArms(); }
  function setArm(id) { if (id !== chosen()) hear(id ? 'weapon_take' : 'weapon_away'); if (cuts) ownArm = id || 'katana'; else P.weapon = id; setMode('weapon'); }
  const wheel = $('dgArms'), track = el('span', 'dg-track'), slots = () => [...wheel.querySelectorAll('.dg-slot')].filter((b) => b.style.display !== 'none'), STEP_A = 34, MID_A = 109, SPAN_A = 62; let turn = 0, spin = 0, hold = null, wheelK = 1;
  // the wheel: each weapon 34 degrees on from the last, the ones past the ends of the arc out of sight
  let tick = -1;
  function drawWheel() {
    { const t = Math.round(turn); if (t !== tick) { if (tick >= 0 && !wheel.hidden) hear('wheel_tick'); tick = t; } }
    const r = armEl.getBoundingClientRect(), R = r.width * 2.02; wheelK = r.width / 50; wheel.style.left = `${r.left + r.width / 2}px`; wheel.style.top = `${r.top + r.height / 2}px`; wheel.style.setProperty('--s', `${(r.width * 1.04).toFixed(1)}px`);
    { const O = R + r.width * 0.75, I = r.width * 0.62, at = (d, q) => `${(O + Math.cos((d * Math.PI) / 180) * q).toFixed(1)}px ${(O - Math.sin((d * Math.PI) / 180) * q).toFixed(1)}px`, pts = []; for (let d = 36; d <= 182; d += 8) pts.push(at(d, O)); for (let d = 182; d >= 36; d -= 8) pts.push(at(d, I)); track.style.cssText = `width:${2 * O}px;height:${2 * O}px;left:${-O}px;top:${-O}px;clip-path:polygon(${pts.join(',')})`; }
    slots().forEach((b, i) => { const off = (i - turn) * STEP_A, fade = Math.max(0, Math.min(1, (SPAN_A + 16 - Math.abs(off)) / 16)), a = ((MID_A + off) * Math.PI) / 180; b.style.visibility = fade > 0.02 ? 'visible' : 'hidden'; b.style.opacity = fade.toFixed(2); b.style.transform = `translate(${(Math.cos(a) * R).toFixed(1)}px, ${(-Math.sin(a) * R).toFixed(1)}px) scale(${(0.7 + 0.3 * fade).toFixed(3)})`; });
  }
  const ends = () => { const n = slots().length; turn = Math.max(1.5, Math.min(n - 2.5, turn)); };
  function coast() { if (wheel.hidden || hold || Math.abs(spin) < 0.002) { spin = 0; return; } turn += spin; spin *= 0.93; const t = turn; ends(); if (t !== turn) spin = 0; drawWheel(); requestAnimationFrame(coast); }
  function openArms() { if (!ARMS) return; closeEmos(); for (const b of wheel.querySelectorAll('.dg-slot[data-arm=""]')) b.style.display = cuts ? 'none' : ''; turn = slots().findIndex((b) => b.dataset.arm === chosen()); ends(); tick = -1; spin = 0; wheel.hidden = false; $('dg').classList.add('arming'); drawWheel(); }
  function closeArms() { wheel.hidden = true; hold = null; $('dg').classList.remove('arming'); }
  const angleAt = (e) => { const r = armEl.getBoundingClientRect(); return (Math.atan2(r.top + r.height / 2 - e.clientY, e.clientX - r.left - r.width / 2) * 180) / Math.PI; };
  wheel.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); hold = { id: e.pointerId, a: angleAt(e), x: e.clientX, y: e.clientY, far: 0, b: e.target.closest('.dg-slot'), t: performance.now() }; spin = 0; wheel.setPointerCapture(e.pointerId); });
  wheel.addEventListener('pointermove', (e) => { if (!hold || e.pointerId !== hold.id) return; const a = angleAt(e), d = ((a - hold.a + 540) % 360) - 180; hold.a = a; hold.far = Math.max(hold.far, Math.hypot(e.clientX - hold.x, e.clientY - hold.y)); if (hold.far > 7) { turn -= d / STEP_A; spin = spin * 0.6 - (d / STEP_A) * 0.4; hold.t = performance.now(); ends(); drawWheel(); } });
  const letGo = (e) => { if (!hold || e.pointerId !== hold.id) return; const h = hold; hold = null; if (e.type === 'pointerup' && h.far <= 7 && h.b) { pick(h.b.dataset.arm); return; } if (performance.now() - h.t > 90) spin = 0; coast(); };
  wheel.addEventListener('pointerup', letGo); wheel.addEventListener('pointercancel', letGo);
  function pick(id) { const eat = (e) => { e.stopPropagation(); e.preventDefault(); }; addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => removeEventListener('click', eat, true), 350); closeArms(); setArm(id); }      // (the same tap mustn't press what was under the wheel)
  // anywhere else on the screen puts it away
  addEventListener('pointerdown', (e) => { if (!wheel.hidden && !(e.target.closest && e.target.closest('#dgArms, #dgWeapon'))) closeArms(); }, true);
  addEventListener('wheel', (e) => { if (!wheel.hidden) { e.preventDefault(); e.stopPropagation(); turn += Math.sign(e.deltaY || e.deltaX); ends(); drawWheel(); } }, { capture: true, passive: false });
  addEventListener('resize', () => { if (!wheel.hidden) drawWheel(); });
  const onWeapon = () => { setMode('weapon'); if (wheel.hidden) openArms(); else closeArms(); };
  // (release 126, the owner: "The attack button can be use to adjust camera or aim as well by pressed quick hold dragging ... After
  // releasd, there should be no delay") let go, it attacks, at once; dragged first, it turns the camera, so the aim. Past its edge the turn keeps on
  const atk = { id: null, x: 0, y: 0, far: 0, px: 0, py: 0, dx: 0, dy: 0 }, SLACK = 6;
  const leans = (x, y) => { atkEl.style.setProperty('--ax', `${x.toFixed(1)}px`); atkEl.style.setProperty('--ay', `${y.toFixed(1)}px`); atkEl.style.transform = x || y ? `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` : ''; };
  atkEl.addEventListener('pointerdown', (e) => { e.preventDefault(); if (atk.id != null) return; try { atkEl.setPointerCapture(e.pointerId); } catch (_) { /* gone already */ } Object.assign(atk, { id: e.pointerId, x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, far: 0, dx: 0, dy: 0 }); atkEl.classList.add('on'); });
  atkEl.addEventListener('pointermove', (e) => {
    if (e.pointerId !== atk.id) return;
    const dx = e.clientX - atk.px, dy = e.clientY - atk.py; atk.px = e.clientX; atk.py = e.clientY; atk.dx = e.clientX - atk.x; atk.dy = e.clientY - atk.y; atk.far = Math.max(atk.far, Math.hypot(atk.dx, atk.dy));
    if (atk.far < SLACK) return;
    atkEl.classList.remove('on'); atkEl.classList.add('aim'); if (view3d) view3d.look(dx, dy);
    const d = Math.hypot(atk.dx, atk.dy) || 1, m = Math.min(16, d * 0.35) / d; leans(atk.dx * m, atk.dy * m);
  });
  const atkUp = (e) => { if (e.pointerId !== atk.id) return; atk.id = null; atkEl.classList.remove('on', 'aim'); leans(0, 0); if (e.type === 'pointerup') { askFor = 0.8; stepAttack(0); } };
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) atkEl.addEventListener(ev, atkUp);
  atkEl.addEventListener('click', (e) => { if (e.detail === 0) askFor = 0.8; });
  function stepAim(dt) { if (atk.id == null || !view3d || atk.far < SLACK) return; const d = Math.hypot(atk.dx, atk.dy), over = Math.min(1, (d - 46) / 40); if (over > 0) view3d.look((atk.dx / d) * over * 260 * dt, (atk.dy / d) * over * 150 * dt); }
  tap(powerEl, () => setMode('power')); armEl.addEventListener('click', () => { armEl.blur(); onWeapon(); });      // (on lifting the finger: the wheel comes up round it)
  import('/static/draft-weapons.js?v=8').then((m) => {
    ARMS = m; wheel.append(track);
    for (const D of [null, ...Object.values(m.WEAPONS)]) { const b = el('button', 'dg-slot'), pic = el('span', 'dg-pic'); b.type = 'button'; b.dataset.arm = D ? D.id : ''; b.setAttribute('aria-label', D ? D.name : 'Disarm'); if (D) armPic(pic, D); else pic.classList.add('none'); b.append(pic); if (!D) b.append(el('small', null, 'Disarm')); b.addEventListener('click', (e) => { if (e.detail === 0 && !wheel.hidden) { closeArms(); setArm(b.dataset.arm); } }); b.addEventListener('focus', () => { const i = slots().indexOf(b); if (Math.abs(i - turn) > 1.5 && !hold) { turn = i; ends(); drawWheel(); } }); wheel.append(b); }
    if (P.weapon && !m.WEAPONS[P.weapon]) P.weapon = ''; if (!m.WEAPONS[ownArm]) ownArm = 'katana'; showArms();
  }).catch((err) => console.error(err));
  // each moment: whoever attacks can walk, run and jump on at once (release 120), and attack in the air (release 121)
  function stepAttack(dt) {
    stepAim(dt);
    if (powerIn > 0) { powerIn = Math.max(0, powerIn - dt); showWait(); if (powerIn <= 0 && armed) hear('power_ready'); }
    if (askFor > 0) {
      askFor -= dt; const mv = mode === 'power' ? (powerIn > 0 ? '' : 'attack_power') : cuts ? (!cutN && view3d && !view3d.armed() ? 'attack_draw' : `attack_cut${cutN + 1}`) : ARMS && ARMS.WEAPONS[P.weapon] ? ARMS.WEAPONS[P.weapon].move : 'attack_palm';
      if (!armed || !mv) askFor = 0;
      else if (!(P.busy > 0) && view3d) { const s = view3d.attack(mv); if (s) { askFor = 0; P.busy = s; atkEl.classList.add('busy'); if (mode === 'power') { powerIn = RELOAD; showWait(); cutN = 0; } else if (cuts) { if (mv !== 'attack_draw') cutN = (cutN + 1) % 3; cutT = 1.5; } if (net) net.emote(mv); } }
    }
    if (cutT > 0 && (cutT -= dt) <= 0) cutN = 0;      // (left too long, they begin again)
    if (P.busy > 0) { P.busy -= dt; if (P.busy <= 0) atkEl.classList.remove('busy'); }
  }
  // (release 123, the owner) Heal: over five seconds, back comes 30 % of the health that is gone; a hit stops it. Ready again after 30 seconds
  const healEl = $('dgHeal'), healWait = $('dgHealWait'), HEAL_AGAIN = 30, HEAL_LONG = 5, HEAL_PART = 0.3; let healIn = 0;
  P.healing = null;
  function startHeal() {
    if (healIn > 0 || P.down || P.hp <= 0 || P.hp >= FULL || !view3d || worldLoading) return;
    const part = (FULL - P.hp) * HEAL_PART; P.healing = { left: part, rate: part / HEAL_LONG }; healIn = HEAL_AGAIN; view3d.heal(HEAL_LONG); hear('power_ready', { vol: 0.7, rate: 0.8 }); if (net) net.emote('heal');
  }
  function stopHeal() { if (!P.healing) return; P.healing = null; if (view3d) view3d.heal(0); }
  function stepHeal(dt) {
    if (P.healing) { const h = P.healing, d = Math.min(h.left, h.rate * dt); P.hp = Math.min(FULL, P.hp + d); h.left -= d; if (h.left <= 1e-6 || P.hp >= FULL) P.healing = null; }
    healIn = Math.max(0, healIn - dt); const n = Math.ceil(healIn); healWait.hidden = n <= 0; healEl.classList.toggle('off', n <= 0 && P.hp >= FULL);
    if (n > 0) { healWait.style.setProperty('--p', (1 - healIn / HEAL_AGAIN).toFixed(3)); if (healWait.textContent !== String(n)) healWait.textContent = n; }
  }
  tap(healEl, startHeal);
  function setRun(v) { runToggle = v; runEl.setAttribute('aria-pressed', String(v)); }
  runEl.addEventListener('click', () => setRun(!runToggle));
  $('dgSelect').addEventListener('click', openMenu);
  for (const b of [jumpEl, runEl, healEl, atkEl, powerEl, armEl, $('dgSelect')]) b.addEventListener('contextmenu', (e) => e.preventDefault());

  // ------------------------------------------------------------------ the player moves (map squares; 3D World turns the D-pad by its camera)
  const WALK = 3.2, RUN = 6.2, JUMP = 7.4, GRAV = 24;
  // Release 66 (the owner: "Change the speed for walking that matches their actual steps - theyre currently looking
  // like gliding"): a character with known strides walks at 1.1 stride cycles a second and runs at 1.6, and its
  // animation goes by the ground it covers, so the feet never slide. Without strides, the old speeds and its own fps.
  // (release 104) a 3D character's steps are played at most 1.7 times natural speed: twice would blur its legs.
  // Release 68 (the owner: "Double the walking and running speed of characters"): twice as fast, for the player and
  // the walkers. The steps still come from the ground covered, so the legs move twice as fast too (no gliding).
  const WALK_CAD = 1.1, RUN_CAD = 1.6, SPEED_X = 2;
  // (release 126) the stats (static/draft-stats.js): everybody who has them goes by their speed, Kaede's being a 5 (release 134: the samurai too)
  let STATS = null; import('/static/draft-stats.js?v=3').then((m) => { STATS = m; }).catch((err) => console.error(err));
  const takes = (id) => (STATS ? STATS.taken(id) : 1);
  const speedOf = (c, run) => STATS && STATS.STATS[c.id] ? STATS.pace(c.id) * c.size * 1.7 * (run ? 1.6264 * RUN_CAD : 0.7555 * WALK_CAD) : (c.model && c.stride ? 1.7 : SPEED_X) * (run ? (c.runStride ? c.runStride * RUN_CAD : RUN) : (c.stride ? c.stride * WALK_CAD : WALK));
  function stepCycle(e, dist, run, dt) {
    const c = e.c, st = run ? c.runStride || c.stride : c.stride, list = (run ? c.run || c.walk : c.walk) || [0];
    e.cyc = (e.cyc || 0) + (st ? Math.min(dist / st, dt * (run ? 3.3 : 2.5)) : (dt * c.fps * (run ? 1.6 : 1)) / list.length);
  }
  let view3d = null;
  function stepPlayer(dt) {
    let [ix, iy] = inputVec();
    stepAttack(dt);
    if (view3d) [ix, iy] = view3d.toWorld(ix, iy);
    // (release 121) a jump with the stick pushed is a leap: on that way until the ground, even with the stick let go
    let sp = speedOf(P.c, runOn());
    if (P.jumped && (P.z > 0 || P.vz > 0)) { const v = runOn() ? Math.max(sp * 1.15, 7) : Math.max(sp, 4.4); if (ix || iy) { const m = Math.hypot(ix, iy); P.leap = [ix / m, iy / m, v]; } if (P.leap) { ix = P.leap[0]; iy = P.leap[1]; sp = P.leap[2]; } } else { P.jumped = false; P.leap = null; }
    P.slow = Math.max(0, (P.slow || 0) - dt); if (P.slow > 0) sp *= STATS ? STATS.SLOWED : 1;                     // (release 126) held back
    if (P.push) { const k = 1 - Math.exp(-7 * dt), mx = P.push[0] * k, my = P.push[1] * k, n = Math.max(1, Math.ceil(Math.hypot(mx, my) / 0.08)); for (let i = 0; i < n; i++) settle(P.x + mx / n, P.y + my / n); P.push[0] -= mx; P.push[1] -= my; if (Math.hypot(...P.push) < 0.03) P.push = null; }      // (release 134) thrown back
    const moving = ix || iy;
    if (moving) {
      const ox = P.x, oy = P.y; P.face = Math.atan2(iy, ix);
      // (release 82: the fix for passing through walls) the move in small steps, each one checked: a long step (running,
      // a slow frame) could cross a thin wall in one go and come out on its far side
      const n = Math.max(1, Math.ceil((sp * dt) / 0.08)), sdt = dt / n;
      for (let k = 0; k < n; k++) {
        settle(P.x + ix * sp * sdt, P.y + iy * sp * sdt);
      }
      stepCycle(P, Math.hypot(P.x - ox, P.y - oy), runOn(), dt);
    }
    if (!moving) settle(P.x, P.y);                                        // (the rocks may only just have loaded; a steep side is slid off)
    if (jumpQueued && P.z <= 0) { P.vz = JUMP; P.jumped = true; }
    jumpQueued = false;
    if (P.z > 0 || P.vz > 0) { P.vz -= GRAV * dt; P.z = Math.max(0, P.z + P.vz * dt); if (P.z === 0) P.vz = 0; }
    P.lag *= Math.exp(-dt * 16); P.up = P.floor + P.z + P.lag;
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
  // (release 101) heights are shown in centimetres: 1.25 squares is 170 cm
  const CM = 136, MIN_CM = 68, MAX_CM = 816, cmOf = (c) => Math.round(c.size * CM);
  // a character's close-up: its own picture, or the head and shoulders of its sheet's front
  function portrait(c) {
    if (c.face) { const im = el('img', 'dg-face'); im.alt = ''; im.src = c.face; im.draggable = false; return im; }
    const cvs = canvas(360, 360); cvs.className = 'dg-face';
    const paint = (n) => {
      if (!ready(c.img)) { if (n < 100) setTimeout(paint, 200, n + 1); return; }
      const fr = frameOf(c, 'down', 'stand', 0), tw = 120, th = Math.max(1, Math.round((tw * fr.sh) / fr.sw)), t = canvas(tw, th), g = t.getContext('2d', { willReadFrequently: true });
      g.drawImage(c.img, fr.sx, fr.sy, fr.sw, fr.sh, 0, 0, tw, th);
      const d = g.getImageData(0, 0, tw, th).data; let top = th, low = 0, sum = 0, n2 = 0;
      for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) if (d[(y * tw + x) * 4 + 3] > 100) { top = Math.min(top, y); low = y; }
      const side = Math.max(8, (low - top) * 0.36);
      for (let y = top; y < top + side * 0.6; y++) for (let x = 0; x < tw; x++) if (d[(y * tw + x) * 4 + 3] > 100) { sum += x; n2++; }
      const k = fr.sw / tw, cx = n2 ? sum / n2 : tw / 2, x2 = cvs.getContext('2d'); x2.imageSmoothingQuality = 'high';
      const sc = 360 / (side * 1.06 * k), x0 = fr.sx + (cx - side * 0.53) * k, y0 = fr.sy + (top - side * 0.06) * k;
      x2.save(); x2.beginPath(); x2.rect(0, 0, 360, 360); x2.clip();
      x2.drawImage(c.img, fr.sx, fr.sy, fr.sw, fr.sh, (fr.sx - x0) * sc, (fr.sy - y0) * sc, fr.sw * sc, fr.sh * sc); x2.restore();
    };
    paint(0);
    return cvs;
  }
  function charCard(c) {
    const box = el('div', 'dg-person'), b = el('button', 'dg-card'); b.type = 'button'; b.setAttribute('aria-pressed', String(c === me));
    b.append(portrait(c), el('span', null, c.name), el('small', null, `${cmOf(c)} cm`));
    b.addEventListener('click', () => showOne(c));
    box.append(b);
    if (!c.asset.builtin) { const ed = el('button', 'dg-edit', 'Edit'); ed.type = 'button'; ed.dataset.id = c.id; ed.setAttribute('aria-label', `Edit ${c.name}`); ed.addEventListener('click', () => editChar(c)); box.append(ed); }
    return box;
  }
  let editing = null;
  // the list of characters; `back`: the one just edited, so the list comes back where it was
  function showChars(back) {
    editing = null; stopTurn(); $('dgMenu').classList.remove('editing');
    const ch = $('dgChars'); ch.textContent = '';
    const grid = el('div', 'dg-grid'); CHARS.forEach((c) => grid.append(charCard(c))); ch.append(grid);
    const b = back && [...ch.querySelectorAll('.dg-edit')].find((x) => x.dataset.id === back.id);
    if (b) { b.scrollIntoView({ block: 'center' }); b.focus({ preventScroll: true }); }
  }
  // (release 126, the owner: "When clicked show their half body picture, rotatable / Then below is their neat organized stats")
  let turning = null;
  function stopTurn() { if (turning && view3d) view3d.show(null); turning = null; $('dgMenu').classList.remove('one'); }
  const svg = (box, d) => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="${box}" aria-hidden="true"><path d="${d}"/></svg>`; return t.content.firstChild; };
  const STAT_HUE = { health: '#4ade80', attack: '#f87171', power: '#f59ac8', defense: '#7fb2ff', speed: '#f2c45a' }, HUE = { kaede: '#ff9ccf', reaper: '#7a5cff', russguy: '#ff8a4c', felis: '#7dffb0', ray: '#ffffff' };
  const KIND_PIC = { Assassin: 'M20 4l-2 7-7 7-3-3 7-7zM6 13l5 5M8 16l-4 4', Attacker: 'M20 4l-9.500 9.500M20 4h-4l-8 8M20 4v4l-8 8M6 11l7 7M8.500 15.500L4 20', Support: 'M12 20C6 15.800 3 12.600 3 9c0-2.700 2-4.700 4.600-4.700C9.400 4.300 11 5.200 12 6.700c1-1.500 2.600-2.400 4.400-2.400C19 4.300 21 6.300 21 9c0 3.600-3 6.800-9 11z', Tank: 'M12 3l7.500 2.600v5.800c0 4.600-3.100 8-7.500 9.600-4.400-1.600-7.500-5-7.500-9.600V5.600z' };
  // (the owner's order: the back arrow at the left, the picture, the name, the type, the stats, the super power)
  function showOne(c) {
    showChars(); editing = c; $('dgMenu').classList.add('one');
    const ch = $('dgChars'), box = el('div', 'dg-one'), view = el('div', 'dg-turn'), cv = el('canvas'), info = el('div', 'dg-info'), name = el('div', 'dg-title'); ch.textContent = ''; ch.scrollTop = 0;
    const no = el('button', 'dg-return'); no.type = 'button'; no.setAttribute('aria-label', 'Back'); no.innerHTML = '<svg viewBox="0 0 64 40" aria-hidden="true"><defs><linearGradient id="dgRet" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f6ff"/><stop offset=".55" stop-color="#b9c2ff"/><stop offset="1" stop-color="#7c86f0"/></linearGradient></defs><path fill="url(#dgRet)" d="M2 15 27 2l-5 9.500h24.500C55 11.500 61 17.300 61 25s-6 13-14.500 13H25l5.500-6.500H46c4.600 0 7.600-2.700 7.600-6.500s-3-6.500-7.600-6.500H22l5 9z"/></svg>';
    view.tabIndex = 0; view.setAttribute('role', 'img'); view.setAttribute('aria-label', `${c.name}, Drag To Turn`); view.append(cv); view.style.setProperty('--m', HUE[c.id] || '#ffffff');
    const wait = c.model && c.face ? el('img') : null; if (wait) { wait.alt = ''; wait.src = c.face; view.append(wait); }
    const motes = el('div', 'dg-motes'); for (let i = 0; i < 12; i++) { const m = el('i'); m.style.cssText = `left:${(i * 37 + 11) % 100}%;width:${4 + (i * 5) % 7}px;animation-duration:${6 + (i * 3) % 6}s;animation-delay:${-((i * 17) % 60) / 6}s`; motes.append(m); } view.append(motes);
    const s = STATS && STATS.STATS[c.id];
    if (s) name.append(svg('0 0 24 24', KIND_PIC[s.kind[0]])); name.append(el('h2', null, c.name)); info.append(name);
    if (s) {
      const list = el('div', 'dg-stats'), art = el('div', 'dg-art'), n = STATS.powerOf(c.id); info.append(el('p', 'dg-type', s.kind.join('/')), list, art);
      for (const [k, label] of STATS.SHOWN) { const r = el('div', 'dg-stat'), rail = el('span', 'dg-rail'), f = el('i'); r.style.setProperty('--c', STAT_HUE[k]); f.style.width = `${s[k] * 10}%`; rail.setAttribute('role', 'img'); rail.setAttribute('aria-label', `${s[k]} Of 10`); rail.append(f); r.append(el('span', null, label), rail); list.append(r); }
      art.append(el('small', null, 'Super Power'), el('b', null, s.art), el('p', null, `${s.gives || `${n} ${s.hurts ? 'Damage' : 'Healing'}`}${s.does ? ` · ${s.does}` : ''}`));
    }
    const yes = el('button', 'dg-go', c === me ? 'Playing' : 'Play'); yes.type = 'button';
    no.addEventListener('click', () => showChars(c)); yes.addEventListener('click', () => { if (c !== me) pickChar(c); closeMenu(); });
    box.append(view, no, info, yes); ch.append(box); yes.focus({ preventScroll: true });
    const t = turning = { c, canvas: cv, yaw: 0, ready: () => { if (wait) wait.remove(); } };
    if (c.model) { if (view3d) view3d.show(t); } else requestAnimationFrame(function live() { if (t !== turning) return; drawTurn(t); requestAnimationFrame(live); });
    const turn = (a) => { t.yaw += a; }; let held = null;
    view.addEventListener('pointerdown', (e) => { held = { id: e.pointerId, x: e.clientX }; view.setPointerCapture(e.pointerId); });
    view.addEventListener('pointermove', (e) => { if (held && e.pointerId === held.id) { turn((e.clientX - held.x) * 0.012); held.x = e.clientX; } });
    for (const ev of ['pointerup', 'pointercancel']) view.addEventListener(ev, () => { held = null; });
    view.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); turn(e.key === 'ArrowLeft' ? -0.3 : 0.3); } });
  }
  // a character that is still pictures: the one nearest to how far it is turned, breathing
  function drawTurn(t) {
    const { c, canvas: cv } = t; if (!ready(c.img)) return;
    const k = Math.min(devicePixelRatio || 1, 2), W = Math.round(cv.clientWidth * k), H = Math.round(cv.clientHeight * k); if (!W || !H) return;
    if (!t.ends) {
      const f = frameOf(c, 'down', 'stand', 0), th = 200, tw = Math.max(1, Math.round((th * f.sw) / f.sh)), a = canvas(tw, th), g = a.getContext('2d', { willReadFrequently: true }); g.drawImage(c.img, f.sx, f.sy, f.sw, f.sh, 0, 0, tw, th);
      const d = g.getImageData(0, 0, tw, th).data; let hi = th, lo = 0; for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) if (d[(y * tw + x) * 4 + 3] > 100) { hi = Math.min(hi, y); lo = y; } t.ends = [hi / th, lo / th];
    }
    const f = frameOf(c, dirOfAngle(Math.PI / 2 - t.yaw), 'stand', 0), tall = t.ends[1] - t.ends[0], sc = H / (tall * 0.58 * f.sh), w = f.sw * sc, h = f.sh * sc; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } const x = cv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, W, H); x.imageSmoothingQuality = 'high';
    const in_ = Math.sin(performance.now() / 620); x.translate(W / 2, H); x.scale(1 + 0.004 * in_, 1 + 0.008 * in_); x.translate(0, (-t.ends[0] + tall * 0.03) * h - H); if (f.flip) x.scale(-1, 1); x.drawImage(c.img, f.sx, f.sy, f.sw, f.sh, -w / 2, 0, w, h);
  }
  function editChar(c) {
    editing = c; $('dgMenu').classList.add('editing');
    const ch = $('dgChars'), f = el('form', 'dg-form'); ch.textContent = ''; ch.scrollTop = 0;
    const field = (label, type, value, more) => { const l = el('label'), i = el('input'); i.type = type; i.value = value; i.required = true; Object.assign(i, more); l.append(el('b', null, label), i); f.append(l); return i; };
    f.append(portrait(c));
    const name = field('Name', 'text', c.name, { maxLength: 40, autocomplete: 'off', enterKeyHint: 'done' });
    const height = field('Height (cm)', 'number', cmOf(c), { min: MIN_CM, max: MAX_CM, step: 1, inputMode: 'numeric', enterKeyHint: 'done' });
    const err = el('p', 'dg-err'); err.hidden = true; err.setAttribute('role', 'alert');
    const no = el('button', 'dg-no', 'Cancel'), yes = el('button', 'dg-yes', 'Save'), row = el('div', 'dg-acts'); no.type = 'button'; yes.type = 'submit'; row.append(no, yes); f.append(err, row); ch.append(f);
    no.addEventListener('click', () => showChars(c));
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); yes.disabled = true; err.hidden = true;
      const cm = Math.round(Number(height.value)), size = cm === cmOf(c) ? c.size : cm / CM;
      try {
        const r = await fetch('/arcade/draft-game/person', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: c.id, name: name.value, size }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.ok) throw new Error(j.error || 'That could not be saved. Please try again.');
        const k = j.size / c.size; c.name = j.name; c.size = j.size; if (c.model) { c.stride *= k; c.runStride *= k; }
        if (c === me) $('dgWho').textContent = c.name;
        if (view3d) view3d.refresh();
        if (editing === c) showChars(c);
      } catch (x) { err.textContent = x instanceof TypeError ? 'No connection. Please try again.' : x.message; err.hidden = false; yes.disabled = false; }
    });
    if (matchMedia('(pointer: fine)').matches) name.focus(); else no.focus();
  }
  function buildMenu() {
    showChars();
    if (!LIB.some((a) => a.kind === 'character')) $('dgChars').append(el('p', 'dg-empty', 'Upload characters on Game Access to play as them.'));
    const op = $('dgOpts'); op.textContent = '';
    const row = (label, s) => { const r = el('div', 'dg-opt'); r.append(el('b', null, label), s); op.append(r); };
    row('Sound', seg([[true, 'On'], [false, 'Off']], () => opt.sound, (v) => { opt.sound = v; if (sound) sound.changed(); }));      // (release 118)
    row('Grid', seg([[true, 'On'], [false, 'Off']], () => opt.grid, (v) => { opt.grid = v; if (view3d) view3d.refresh(); }));
    // (release 89) no "Indoor View" choice any more: indoors there is one fixed room camera (the cut-away showed the outside)
    row('Camera Speed', seg([[0.6, 'Slow'], [1, 'Normal'], [1.5, 'Fast']], () => (opt.camSens > 1.3 ? 1.5 : opt.camSens < 0.8 ? 0.6 : 1), (v) => { opt.camSens = v; }));        // (release 82) turning speed, drag and Q/E
    const back = el('a', 'dg-back', 'Back To Arcade'); back.href = '/arcade'; op.append(back);
  }
  function openMenu() { buildMenu(); $('dgMenu').hidden = false; keys.clear(); pad.x = pad.y = 0; padId = null; knob = [0, 0]; drawPad(); $('dgDone').focus(); }
  function closeMenu() { $('dgMenu').hidden = true; editing = null; stopTurn(); $('dgMenu').classList.remove('editing'); }
  $('dgDone').addEventListener('click', closeMenu);
  $('dgMenu').addEventListener('click', (e) => { if (e.target === $('dgMenu')) closeMenu(); });
  document.querySelectorAll('.dg-tabs [role="tab"]').forEach((t) => t.addEventListener('click', () => {
    document.querySelectorAll('.dg-tabs [role="tab"]').forEach((x) => x.setAttribute('aria-selected', String(x === t)));
    document.querySelectorAll('.dg-panel').forEach((p) => { p.hidden = p.dataset.panel !== t.dataset.tab; });
  }));

  function pickChar(c) {
    me = c; P.c = c; keep(); $('dgFail').hidden = true;
    if (view3d) view3d.refresh();
  }
  // (release 101) the name at the top is the character on the screen; one that didn't load can be tried again
  // (release 104) a character that can move and feel gets the Emotions button: a picture for each, tapped to see it
  const FEELS = { neutral: 'Calm', smile: 'Smile', happy: 'Happy', laugh: 'Laugh', joytears: 'Happy Tears', proud: 'Proud', sad: 'Sad', crying: 'Crying', worried: 'Worried', scared: 'Scared', hurt: 'Ouch', lonely: 'Lonely', annoyed: 'Annoyed', angry: 'Angry', furious: 'Furious', determined: 'Determined', disgusted: 'Disgusted', jealous: 'Jealous', surprised: 'Surprised', shocked: 'Shocked', embarrassed: 'Embarrassed', thinking: 'Thinking', sleepy: 'Sleepy', wink: 'Wink' };
  const GREET_FACE = { wave: 'happy', bow: 'shut', cheer: 'laugh' };
  function onShow(c, greets, names, can, power) {
    document.querySelector('.dg-btns').classList.toggle('kaede', c.id === 'kaede'); document.querySelector('.dg-btns').classList.toggle('reaper', c.id === 'reaper'); document.querySelector('.dg-btns').classList.toggle('swords', c.id === 'russguy'); { const b = $('dgEmo'), k = c.id === 'kaede'; b.classList.toggle('kaede', k); b.style.backgroundImage = !k && c.face ? `url(${c.face})` : ''; }      // (release 115) the buttons show the character
    // (release 125) the samurai has his own sword in his hand: three cuts that follow on from one another; (release 134) and his power
    cuts = power === 'cuts'; armed = !!power; atkEl.hidden = !armed; powerEl.hidden = armEl.hidden = !armed; cutN = 0; showArms(); askFor = 0; P.busy = 0; atkEl.classList.remove('busy'); closeArms();
    $('dgWho').textContent = c.name; $('dgFail').hidden = true; greetKeys = greets || []; closeEmos();
    const box = $('dgEmoGrid'); box.textContent = '';
    const list = greetKeys.map((g) => [g, g[0].toUpperCase() + g.slice(1), GREET_FACE[g]]).concat((names || []).filter((n) => FEELS[n] && can(n)).map((n) => [n, FEELS[n], n]));
    $('dgGreets').hidden = !list.length;
    for (const [id, label, face] of list) {
      const b = el('button', 'dg-emo-b'), pic = el('span', 'dg-emo-pic'), k = names.indexOf(face); b.type = 'button'; b.dataset.emo = id;
      if (!names.includes('happy')) { if (c.face) { pic.style.backgroundImage = `url(${c.face})`; pic.style.backgroundSize = 'cover'; } }   // (release 107) no drawn feelings: the close-up
      else if (k >= 0) { pic.style.backgroundImage = `url(${c.model.replace('.glb', '-feelings.webp')})`; pic.style.backgroundPosition = `${(k % 6) * 20}% ${Math.floor(k / 6) * 25}%`; }
      b.append(pic, el('span', 'dg-emo-t', label)); b.addEventListener('click', () => { closeEmos(); emote(id); }); box.append(b);
    }
  }
  function closeEmos() { $('dgEmos').hidden = true; $('dgEmo').setAttribute('aria-expanded', 'false'); }
  $('dgEmo').addEventListener('click', () => { const open = $('dgEmos').hidden; closeArms(); $('dgEmos').hidden = !open; $('dgEmo').setAttribute('aria-expanded', String(open)); $('dgEmo').blur(); });
  $('dgEmoDone').addEventListener('click', closeEmos);
  let greetKeys = [];
  // (release 108) everybody with the game open sees everybody else: their characters, their names, what they feel
  let net = null;
  const tags = new Map();
  function emote(id) { if (P.busy > 0) return; if (view3d) view3d.greet(id); if (net) net.emote(id); }
  function startTogether() {
    import('/static/draft-net.js?v=7').then((m) => {
      net = m.startNet({ P, CHARS, stepCycle, onHurt: (d) => hurt(P, d, P.c.id), onPush: (x, y) => { const l = Math.hypot(x, y); if (l > 0) P.push = [(x / l) * Math.min(3, l), (y / l) * Math.min(3, l)]; }, onSlow: () => { P.slow = 3; if (view3d) view3d.slowed(3); }, taken: takes, setPlace: (x, y) => { P.x = x; P.y = y; collide(P); land(); }, onCount: (n) => { $('dgOnline').hidden = !n; $('dgOnline').textContent = `${n + 1} Online`; } });
    }).catch((err) => console.error(err));
  }
  // (release 121) health: this player's own along the top; anybody else's over their head for a few seconds after a hit. The
  // target's and the enemy's come back by themselves; this player's own only with Heal (release 123), or all of it after the last
  // of it is gone (until the next patch, when that is the end of them)
  const FULL = 100, foe = { hp: FULL, hurtT: 99, show: 0 }, bars = new Map(), myBar = $('dgHealth'), aimEl = $('dgAim');
  P.hp = FULL; P.hurtT = 99; P.down = false;
  function hurt(u, d, id) { if (u === P) { if (P.down) return; stopHeal(); } u.hp = Math.max(0, u.hp - d * takes(id)); u.hurtT = 0; }
  function mend(u, dt) { u.hurtT += dt; if (u.hurtT > 5 && u.hp < FULL) u.hp = Math.min(FULL, u.hp + 12 * dt); }
  function fill(b, hp) { const v = Math.ceil(hp); if (b.v === v) return; b.v = v; b.firstElementChild.style.transform = `scaleX(${v / FULL})`; b.dataset.at = v > 50 ? 'good' : v > 25 ? 'low' : 'bad'; }
  function mendMine(dt) { P.hurtT += dt; if (P.hp <= 0) P.down = true; if (P.down && P.hurtT > 2) { P.hp = Math.min(FULL, P.hp + 45 * dt); if (P.hp >= FULL) P.down = false; } }
  // (release 123) the enemy: hits from her
  let enemy = null;
  const onMine = (d) => { if ($('dgMenu').hidden && !worldLoading) hurt(P, d, P.c.id); };
  function startEnemy() { const c = CHARS.find((x) => x.id === 'kaede'); if (c) import('/static/draft-enemy.js?v=3').then((m) => { enemy = m.createEnemy({ c, P, W: WORLD, speedOf, stepCycle }); }).catch((err) => console.error(err)); }
  function onHit(k, d, slow, away) { if (k === 'enemy') { hurt(enemy.st, d, enemy.e.c.id); enemy.st.show = 4; if (slow) enemy.st.slow = slow; if (away) enemy.st.push = [...away]; } else if (k === 'target') { hurt(foe, d); foe.show = 4; if (away) foe.push = [...away]; } else if (net) net.hit(k, d, slow, away); }
  // (release 135) Felis's cats: the white one gives back 60 % of a full bar over five seconds; the black one slows, and hurts a little
  const pal = { hp: 30, show: 9, calm: 0, got: 0 }; let claw = 0;
  function onCat(k, kind, dt) {
    if (kind === 'white') { if (k === 'mate') { pal.hp = Math.min(FULL, pal.hp + (60 / 5) * dt); pal.calm = 4; } return; }
    if (k === 'enemy' && enemy) enemy.st.slow = Math.max(enemy.st.slow, 0.2);
    if ((claw += dt) >= 0.8) { claw = 0; onHit(k, 2); }
  }
  // the teammate stands there hurt, so there is something to heal: left alone, the hurt comes back
  function stepPal(dt) { pal.show = 9; pal.calm = Math.max(0, pal.calm - dt); if (!pal.calm && pal.hp > 30) pal.hp = Math.max(30, pal.hp - 9 * dt); }
  // (release 134) the target, thrown back, comes back to its place by itself a little later
  function stepFoe(t, dt) {
    if (!foe.home) { foe.home = [t.x, t.y]; foe.wait = 0; }
    if (foe.push) { const k = 1 - Math.exp(-7 * dt), x = t.x + foe.push[0] * k, y = t.y + foe.push[1] * k; foe.push[0] *= 1 - k; foe.push[1] *= 1 - k; foe.wait = 3; if (WORLD.heightAt(x, y) <= WORLD.heightAt(t.x, t.y) + STEP) { t.x = x; t.y = y; } if (Math.hypot(...foe.push) < 0.03) foe.push = null; return; }
    foe.wait = Math.max(0, foe.wait - dt); if (foe.wait > 0) return;
    const dx = foe.home[0] - t.x, dy = foe.home[1] - t.y, l = Math.hypot(dx, dy); if (l > 0.01) { const m = Math.min(l, 1.2 * dt); t.x += (dx / l) * m; t.y += (dy / l) * m; }
  }
  function bar(k, u, at, e, dt) {
    u.show = Math.max(0, u.show - dt); let b = bars.get(k);
    if (!u.show || !at) { if (b) b.style.opacity = '0'; return; }
    if (!b) { b = el('span', 'dg-hp'); b.append(el('i')); $('dgNames').append(b); bars.set(k, b); }
    fill(b, u.hp); b.style.opacity = u.show < 0.4 ? (u.show / 0.4).toFixed(2) : '1';
    const far = Math.hypot(e.x - P.x, e.y - P.y); b.style.transform = `translate(${(at[0] * VW).toFixed(1)}px, ${(at[1] * VH).toFixed(1)}px) translate(-50%, 0) scale(${Math.max(0.7, Math.min(1, 1.15 - far * 0.03)).toFixed(2)})`;
  }
  function stepHealth(dt) {
    mendMine(dt); stepHeal(dt); mend(foe, dt); if (enemy) mend(enemy.st, dt); fill(myBar, P.hp); myBar.setAttribute('aria-valuenow', String(Math.ceil(P.hp)));
    const t = view3d.target(); if (t) stepFoe(t, dt); if (t) bar('target', foe, view3d.over(t), t, dt);
    const m = view3d.mate(); if (m) { stepPal(dt); const at = view3d.over(m); bar('mate', pal, at, m, dt); tagOf('mate', 'Teammate', m, at, 'mate'); }
    const q = view3d.enemy(); if (q && q.done) { const at = view3d.over(q.e); bar('enemy', enemy.st, at, q.e, dt); tagOf('enemy', 'Enemy', q.e, at, 'foe'); }
    // the mark everything flies at, while something that flies is in hand
    const D = ARMS && ARMS.WEAPONS[P.weapon]; opt.aiming = armed && !worldLoading && $('dgMenu').hidden && (mode === 'power' || !!(!cuts && D && ARMS.MOVES[D.move].fire));
    aimEl.hidden = !opt.aiming; if (opt.aiming) { aimEl.style.top = `${(VH * 0.35).toFixed(1)}px`; aimEl.classList.toggle('on', view3d.onMark()); }
  }
  // a name over somebody's head, unless they are too far off or out of sight
  function tagOf(k, name, e, at, more) {
    const far = Math.hypot(e.x - P.x, e.y - P.y); let t = tags.get(k); if (!at || far > 17) { if (t) { t.remove(); tags.delete(k); } return false; }
    if (!t) { t = el('span', more ? `dg-name ${more}` : 'dg-name'); $('dgNames').append(t); tags.set(k, t); }
    if (t.textContent !== name) t.textContent = name;
    t.style.transform = `translate(${(at[0] * VW).toFixed(1)}px, ${(at[1] * VH).toFixed(1)}px) translate(-50%, -100%) scale(${Math.max(0.7, Math.min(1, 1.15 - far * 0.03)).toFixed(2)})`; return true;
  }
  function stepOthers(dt) {
    if (!net || !view3d) return;
    net.update(dt); const list = net.others(); view3d.showOthers(list);
    for (const o of list) bar(o.k, o, o.shown && view3d.over(o.e), o.e, dt);
    for (const [k, b] of bars) if (k !== 'target' && k !== 'enemy' && k !== 'mate' && !list.some((o) => o.k === k)) { b.remove(); bars.delete(k); }
    const seen = new Set();
    for (const o of list) {
      if (o.shown && tagOf(o.k, o.name, o.e, view3d.over(o.e))) seen.add(o.k);
    }
    for (const [k, t] of tags) if (k !== 'enemy' && k !== 'mate' && !seen.has(k)) { t.remove(); tags.delete(k); }
  }
  function onFail(c) { $('dgFailT').textContent = `${c.name} Didn't Load`; $('dgFail').hidden = false; }
  $('dgRetry').addEventListener('click', () => { $('dgFail').hidden = true; const im = me.img; if (im && im.complete && !im.naturalWidth) pics.delete(me.asset.url); if (view3d) view3d.retry(); });
  // Release 67: the 3D World is the game (the 2D Map, Side View and Showroom were removed with their pictures)
  async function start3d() {
    const hint = $('dgHint');
    hint.hidden = false; hint.textContent = matchMedia('(pointer: coarse)').matches ? 'Drag To Turn The Camera · Pinch To Zoom' : 'Drag Or Q And E To Turn · Wheel To Zoom';
    try {
      const mod = await import('/static/draft-3d.js?v=68');
      view3d = mod.start({ host: $('dg3d'), world: WORLD, P, chars: CHARS, opt, sound: () => sound, onHit, onMine, onCat, onCaught: () => { P.slow = Math.max(P.slow || 0, 0.2); }, me: () => (net ? net.me() : 0), enemy: () => enemy, onShow, onFail, frameOf, dirOfAngle, ready, things: { GROUNDS } });
      view3d.resize(VW, VH);
    } catch (err) { hint.textContent = '3D Could Not Start On This Device'; console.error(err); return; }
    // (release 71) the world shows once it is all loaded (the sky and the mountains), nothing appearing bit by bit
    const host = $('dg3d'), tip = hint.textContent; host.style.visibility = 'hidden'; worldLoading = true;
    hint.textContent = 'Loading';
    await view3d.worldReady;
    host.style.visibility = ''; worldLoading = false; hint.textContent = tip; startTogether(); startEnemy();
    setTimeout(() => { hint.hidden = true; }, 5000);
  }

  // ------------------------------------------------------------------ the loop
  let last = performance.now(), worldLoading = false;
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if ($('dgMenu').hidden && !worldLoading) { stepPlayer(dt); if (enemy && view3d) { const mv = enemy.step(dt, view3d.enemy()); if (mv) view3d.strike(mv); } } else jumpQueued = false;
    if (view3d) { stepOthers(dt); view3d.frame(dt); stepHealth(dt); }
    requestAnimationFrame(loop);
  }
  $('dgWho').textContent = me.name;
  void me.img;   // the one being played; the rest come when they are picked
  const waits = [...pics.values()].map((im) => (im.complete ? Promise.resolve() : new Promise((ok) => { im.addEventListener('load', ok, { once: true }); im.addEventListener('error', ok, { once: true }); })));
  Promise.all([Promise.race([Promise.all(waits), new Promise((ok) => setTimeout(ok, 8000))]), ]).then(() => {
    start3d();
    requestAnimationFrame((t) => { last = t; loop(t); });
  });
  window.__dg = { foe, pal, get enemy() { return enemy; }, get net() { return net; }, P, opt, pickChar, CHARS, WORLD, pad, step: stepPlayer, get sound() { return sound; }, get view3d() { return view3d; } };
})();
