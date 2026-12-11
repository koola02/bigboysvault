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
    indoorView: 'room', screen: SAVED.screen === 'portrait' ? 'portrait' : 'landscape' };   // (release 156) landscape unless chosen otherwise   // (release 83) inside: the room camera under the ceiling, or the cut-away view
  const CAST = 101;   // (release 101) new people: the first visit after them starts as the first one (Kaede)
  let me = (SAVED.cast === CAST && CHARS.find((c) => c.id === SAVED.char)) || CHARS[0];
  const keep = () => { try { localStorage.setItem('draftGame', JSON.stringify({ grid: opt.grid, cast: CAST, char: me.id, camSens: opt.camSens, indoorView: opt.indoorView, sound: opt.sound, screen: opt.screen })); } catch (_) { /* private browsing */ } };

  // ------------------------------------------------------------------ people: the player (release 97: no walkers)
  const P = { c: me, x: 28.5, y: 33, z: 0, vz: 0, floor: 0, lag: 0, up: 0, face: -Math.PI / 2, move: 'stand', t: 0 };   // (release 103) the game starts behind the character

  // ------------------------------------------------------------------ input: keys, the D-pad, Jump, Select
  const keys = new Set();
  const pad = { x: 0, y: 0 };
  let jumpQueued = false;
  const runOn = () => true;           // (release 147, the owner: "All characters are just running now")
  addEventListener('keydown', (e) => {
    if (uiOpen()) { if (e.key === 'Escape') { e.preventDefault(); ui.close(); } return; }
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
    if (k === 'Escape' && !$('dgEmos').hidden) { e.preventDefault(); closeEmos(); return; }
    if (k === 'Enter' && e.target.closest && e.target.closest('#dgEmos, #dgGreets, .dg-btns, .dl-chat')) return; if (k === 'Enter' && inLobby() && ui) { e.preventDefault(); ui.talk(); return; } if (k === 'Tab' && inLobby()) return;
    if (k === 'Enter' || k === 'Tab' || k === 'Escape') { if (k === 'Tab' && !$('dgEmos').hidden) return; e.preventDefault(); openMenu(); return; }
    if (k === 'h' && !e.repeat) { startHeal(); return; }
    if (armed && !e.repeat) { if (k === 'f') { ask('basic'); return; } if (k === 'g') { ask('power'); return; } if (k === 'v') { ask('skill'); return; } }
    if (/^[1-3]$/.test(k) && greetKeys[k - 1] && view3d && !inLobby()) { emote(greetKeys[k - 1]); return; }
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
    const r = padEl.getBoundingClientRect(), [cx, cy] = onDg(r.left + r.width / 2, r.top + r.height / 2), R = padEl.offsetWidth / 2, [ex, ey] = onDg(e.clientX, e.clientY);
    const reach = R * 0.62;                                                  // how far the thumbstick travels
    let kx = ex - cx, ky = ey - cy; const km = Math.hypot(kx, ky);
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
  const jumpEl = $('dgJump');
  jumpEl.addEventListener('pointerdown', (e) => { e.preventDefault(); jumpQueued = true; jumpEl.classList.add('on'); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) jumpEl.addEventListener(ev, () => jumpEl.classList.remove('on'));
  // (release 118) the sounds (static/draft-sound.js); the game goes on without them if they can't load
  let sound = null; const hear = (n, o) => { if (sound) sound.play(n, o); };
  import('/static/draft-sound.js?v=17').then((m) => { sound = m.createSound({ on: () => opt.sound }); }).catch((err) => console.error(err));
  addEventListener('click', (e) => { if (e.target.closest && e.target.closest('#dgPower, #dgSkill, #dgEmo, #dgSelect, .dg-done, .dg-tabs button, .dg-card, .dg-edit, .dg-acts button, .dg-emo-b')) hear('ui_tap'); }, true);
  // (release 137, the owner) the big button is the character's own basic attack, as often as it is tapped. Power makes it the super attack
  // until that has been used (or Power is tapped again); it takes 20 seconds to come back
  const atkEl = $('dgAttack'), powerEl = $('dgPower'), waitEl = $('dgWait'), RELOAD = 20, BASIC = { kaede: ['attack_aim'], felis: ['attack_throw1', 'attack_throw2'], reaper: ['attack_swing1', 'attack_swing2'] }, FLIES = { kaede: 1, felis: 1 };
  // (release 141, the owner: "a second skill ... needs to click to activate on the basic attack") tapped, it goes on the big button; that does it, and it takes 15 seconds to come back
  const skillEl = $('dgSkill'), skillWait = $('dgSkillWait'), AGAIN = 15, SKILLS = { kaede: 'attack_laser', felis: 'attack_pounce', reaper: 'attack_reap1' }, REAPS = ['attack_reap1', 'attack_reap2'];
  let skillIn = 0, reaps = false;
  // (release 145, the owner: "1 second delay after 3 basic") a short rest after every third basic attack, and a moment ("miliseconds") after each; left alone a moment, they are counted afresh (the samurai's own, as they were)
  // (release 156, the owner: "removed 1 second delay after 3 attacks. Instead raise the delay on each basic attack a bit"; not the samurai's) 0.2 s became 0.35 s, and no long rest
  const EACH_REST = 0.35, THREE_REST = EACH_REST; let basics = 0, rest = 0, idle = 0, long = false;
  let hopped = false, askFor = 0, powerIn = 0, mode = 'basic', armed = false, cuts = false, cutN = 0, cutT = 0, cutS = '';
  // (releases 151 and 154) the samurai's combos: one standing, one running, one leap out of a jump; held, the button makes the heavy attack by itself.
  // STEPS: the step each standing cut takes: from and to (seconds), and how far (of his own measure). LUNGE: how long the whole of him is in a running cut
  const COMBO = { stand: ['cut1', 'cut2', 'cut3', 'cut4', 'cut5'], run: ['dash1', 'dash2', 'dash3'] }, STEPS = { attack_cut1: [0.117, 0.2, 0.55], attack_cut2: [0.108, 0.2, 0.62], attack_cut3: [0.108, 0.207, 0.55], attack_cut4: [0.143, 0.223, 0.8], attack_cut5: [0.19, 0.273, 0.9] };
  const LUNGE = { attack_dash1: 0.36, attack_dash2: 0.34, attack_dash3: 0.46 }, HOLD = 0.22, STILL = 16, HANG = 0.3, HIGH = 0.378, HELD = 0.2, HOP = { go: 0.09, stop: 0.37, long: 0.44, far: 2.5, near: 3 }, IAI = { go: 0.02, stop: 0.125, free: 0.3, far: 2 }; let letGo = 0;
  function nextCut() {
    if (P.move === 'jump' || P.vz > 0) return 'attack_leap1';
    if (view3d && !view3d.armed()) return 'attack_draw';
    const s = P.lunge || P.move === 'walk' || P.move === 'run' ? 'run' : 'stand'; if (s !== cutS) { cutS = s; cutN = 0; } return `attack_${COMBO[s][cutN % COMBO[s].length]}`;
  }
  function didCut(mv) {
    const x = Math.cos(P.face), y = Math.sin(P.face); cutT = 1.5; P.step = P.lunge = P.iai = null; P.commit = 0;
    if (/leap/.test(mv)) { const big = mv === 'attack_leap2'; P.slam = { t: 0, big }; P.vz = big ? (Math.max(2.1, P.z + 0.4) - P.z) / HIGH + 1.3 : (Math.max(1.7, P.z) - P.z) / HANG + 1.08; P.jumped = true; }
    else if (mv === 'attack_heavy') { P.iai = { t: 0, x, y, gone: 0, f: P.face }; cutN = 0; }
    else if (mv !== 'attack_draw') cutN++;
    if (LUNGE[mv]) P.lunge = { t: 0, long: LUNGE[mv], x, y }; else if (/cut|draw/.test(mv)) P.commit = 0.27;
    const s = STEPS[mv]; if (s && view3d) { P.step = { t: 0, a: s[0], b: s[1], x, y, gone: 0, far: Math.min((s[2] * P.c.size) / 1.9, view3d.room(x, y)) }; }
  }
  const tap = (b, fn) => { b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.classList.add('on'); fn(); }); b.addEventListener('click', (e) => { if (e.detail === 0) fn(); }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => b.classList.remove('on')); };
  function showArms() { skillEl.dataset.who = P.c.id; atkEl.dataset.does = reaps ? `skill-${P.c.id}` : P.c.id; showWait(); showSkill(); }
  function showSkill() { const n = Math.ceil(skillIn); skillEl.classList.toggle('wait', n > 0); skillWait.hidden = n <= 0; if (n > 0) { skillWait.style.setProperty('--p', (1 - skillIn / AGAIN).toFixed(3)); if (skillWait.textContent !== String(n)) skillWait.textContent = n; } skillEl.setAttribute('aria-disabled', String(n > 0)); }
  function showWait() { const n = Math.ceil(powerIn); powerEl.classList.toggle('wait', n > 0); waitEl.hidden = n <= 0; if (n > 0) { waitEl.style.setProperty('--p', (1 - powerIn / RELOAD).toFixed(3)); if (waitEl.textContent !== String(n)) waitEl.textContent = n; } powerEl.setAttribute('aria-disabled', String(n > 0)); }
  function setMode(v) { mode = v; showArms(); }
  // (release 126, the owner: "The attack button can be use to adjust camera or aim as well by pressed quick hold dragging ... After
  // releasd, there should be no delay") let go, it attacks, at once; dragged first, it turns the camera, so the aim. Past its edge the turn keeps on
  // (release 149, the owner: "each button can be use to execute attack and toggle aim. No need to click super or second skill just to switch") the super and the
  // second skill do it too, each its own; `grip` is the button held just now
  const atk = { id: null, el: null, what: '', x: 0, y: 0, far: 0, px: 0, py: 0, dx: 0, dy: 0 }, SLACK = 6;
  const ready1 = (what) => (what === 'power' ? powerIn <= 0 : what === 'skill' ? skillIn <= 0 && !!SKILLS[P.c.id] : true);
  // (release 164, the owner: "it shouldn't hit the front screen but whatever he's facing, apply the same logic for the rest of his moves") the samurai's
  // cuts go the way he faces (release 165, the owner: "still attacking the front of the screen when i'm rotating the camera using the attack joystick ... it releases
  // on character or movement stick front"): turning the view with the button doesn't turn him; only his super goes to the mark
  function ask(what) { if (!ready1(what) || (hopped && askFor > 0)) return; mode = what; askFor = 0.8; }
  function aims(el, what) {
    const leans = (x, y) => { el.style.setProperty('--ax', `${x.toFixed(1)}px`); el.style.setProperty('--ay', `${y.toFixed(1)}px`); el.style.transform = x || y ? `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` : ''; };
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); if (atk.id != null) return; try { el.setPointerCapture(e.pointerId); } catch (_) { /* gone already */ } const [qx, qy] = onDg(e.clientX, e.clientY); Object.assign(atk, { held: 0, spent: false, id: e.pointerId, el, what, x: qx, y: qy, px: qx, py: qy, far: 0, dx: 0, dy: 0 }); el.classList.add('on'); });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== atk.id || atk.el !== el) return;
      const [qx, qy] = onDg(e.clientX, e.clientY), dx = qx - atk.px, dy = qy - atk.py; atk.px = qx; atk.py = qy; atk.dx = qx - atk.x; atk.dy = qy - atk.y; atk.far = Math.max(atk.far, Math.hypot(atk.dx, atk.dy));
      if (atk.far < SLACK) return;
      el.classList.remove('on'); el.classList.add('aim'); if (view3d) view3d.look(dx, dy);
      const d = Math.hypot(atk.dx, atk.dy) || 1, m = Math.min(16, d * 0.35) / d; leans(atk.dx * m, atk.dy * m);
    });
    const up = (e) => { if (e.pointerId !== atk.id || atk.el !== el) return; atk.id = null; atk.el = null; atk.what = ''; el.classList.remove('on', 'aim'); leans(0, 0); if (e.type === 'pointerup' && !atk.spent && what !== 'look') { if (what === 'basic' && cuts && (P.poise || (atk.held >= HOLD && atk.far < STILL))) letGo = 0.6; else ask(what); stepAttack(0); } };
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, up);
    el.addEventListener('click', (e) => { if (e.detail === 0 && what !== 'look') ask(what); });
  }
  // (release 170, the owner: "add a button where basic attack is sitting and it will serve as the controller for the camera") the lobby's: held and dragged, it turns the view
  const lookEl = $('dgLook'); aims(lookEl, 'look'); lookEl.addEventListener('contextmenu', (e) => e.preventDefault()); lookEl.addEventListener('touchend', (e) => { if (e.cancelable && !zoomed()) e.preventDefault(); }, { passive: false });
  aims(atkEl, 'basic'); aims(powerEl, 'power'); aims(skillEl, 'skill');
  function stepAim(dt) { if (atk.id == null || !view3d || atk.far < SLACK) return; const d = Math.hypot(atk.dx, atk.dy), over = Math.min(1, (d - 46) / 40); if (over > 0) view3d.look((atk.dx / d) * over * 260 * dt, (atk.dy / d) * over * 150 * dt); }
  // each moment: whoever attacks can walk, run and jump on at once (release 120), and attack in the air (release 121)
  function stepAttack(dt) {
    stepAim(dt);
    { const r = P.c.id === 'reaper' && !!view3d && view3d.reaping() > 0; if (r !== reaps) { reaps = r; showArms(); } }
    // (releases 154 and 155, the owner: "1 heavy attack ... used when I hold the attack button ... even when i'm moving the joystick"; "hold it indefinitely and will happen only when i release it")
    // held still a moment he waits with his hand on the handle, for as long as it is held (he can walk and run, and turn the view); let go, he strikes
    { const held = cuts && atk.id != null && atk.what === 'basic' && !atk.spent && view3d, down = !(P.z > 0) && !(P.vz > 0) && !P.slam, able = !(P.busy > 0) && !(P.stun > 0) && down; letGo = Math.max(0, letGo - dt);
      if (held && atk.far < STILL) atk.held += dt;
      if (held && !P.poise && atk.held >= HOLD && atk.far < STILL && able && view3d.attack('attack_poise', true)) { P.poise = true; askFor = 0; P.step = P.lunge = null; P.commit = 0; if (net) net.emote('attack_poise'); }
      if (letGo > 0 && able && cuts && view3d) { const s = view3d.attack('attack_heavy', true); if (s) { letGo = 0; P.poise = false; askFor = 0; P.busy = s; didCut('attack_heavy'); if (net) net.emote('attack_heavy'); } }
      if (P.poise && !(letGo > 0) && (!held || P.stun > 0)) { P.poise = false; if (P.stun > 0) atk.spent = true; if (view3d) view3d.calm(); if (net) net.emote('neutral'); } }
    // and in the air, held, the heavy one out of a jump
    if (cuts && atk.id != null && atk.what === 'basic' && !atk.spent && atk.far < STILL && (P.z > 0 || P.vz > 0) && atk.held >= HELD && !(P.busy > 0) && !P.slam && !(P.stun > 0) && view3d) { const s = view3d.attack('attack_leap2', true); if (s) { atk.spent = true; P.poise = false; askFor = 0; P.busy = s; didCut('attack_leap2'); if (net) net.emote('attack_leap2'); } }
    rest = Math.max(0, rest - dt); if ((idle += dt) > 1.2) basics = 0; atkEl.classList.toggle('rest', long && rest > 0 && !reaps);
    if (askFor > 0) {
      const sup = mode === 'power', two = mode === 'skill', list = reaps ? REAPS : BASIC[P.c.id] || ['attack_palm'];
      askFor -= dt; const mv = sup ? (powerIn > 0 ? '' : 'attack_power') : two ? (skillIn > 0 ? '' : SKILLS[P.c.id] || '') : cuts ? nextCut() : list[cutN % list.length];
      const plain = !sup && !two && !cuts && !reaps; if (!armed || !mv) askFor = 0; else if (plain && rest > 0) { /* resting */ }
      else if (P.slam && !sup) { /* (release 151) on his way down already: after the landing */ }
      else if (!(P.busy > 0) && view3d && !(mv === 'attack_pounce' && (P.z > 0 || P.vz > 0))) { if (sup && cuts && !hopped && !(P.z > 0) && !(P.vz > 0) && view3d.near(HOP.near) && !view3d.outOfReach() && view3d.attack('attack_hop')) { hopped = true; askFor = 1; P.busy = HOP.long; P.step = P.lunge = P.iai = null; P.hop = { t: 0, f: P.face, gone: 0 }; if (net) net.emote('attack_hop'); } else { const s = view3d.attack(mv, cuts && !sup); hopped = false; if (s) { askFor = 0; P.busy = s; if (sup) { powerIn = RELOAD; cutN = 0; setMode('basic'); if (cuts) { P.step = P.lunge = null; P.commit = 0.74; } } else if (two) { skillIn = AGAIN; cutN = 1; cutT = 1.5; if (mv === 'attack_pounce') P.pounce = { t: 0, gone: false, to: view3d.leapTo() }; setMode('basic'); } else if (cuts) didCut(mv); else { cutN = (cutN + 1) % list.length; cutT = 1.5; } if (plain) { idle = 0; rest = s + EACH_REST / view3d.fury(); long = false; } if (net) net.emote(mv); } } }
    } else hopped = false;
    if (cutT > 0 && (cutT -= dt) <= 0) cutN = 0;      // (left too long, they begin again)
    if (P.busy > 0) P.busy -= dt;
  }
  // (release 123, the owner) Heal: over five seconds, back comes 30 % of the health that is gone; a hit stops it. Ready again after 30 seconds
  const healEl = $('dgHeal'), healWait = $('dgHealWait'), HEAL_AGAIN = 30, HEAL_LONG = 5, HEAL_PART = 0.3; let healIn = 0;
  P.healing = null;
  function startHeal() {
    if (inLobby() || P.poise || P.stun > 0 || healIn > 0 || P.down || P.hp <= 0 || P.hp >= FULL || !view3d || worldLoading) return;
    const part = (FULL - P.hp) * HEAL_PART; P.healing = { left: part, rate: part / HEAL_LONG }; healIn = HEAL_AGAIN; view3d.heal(HEAL_LONG); hear('power_ready', { vol: 0.7, rate: 0.8 }); if (net) net.emote('heal');
  }
  function stopHeal() { if (!P.healing) return; P.healing = null; if (view3d) view3d.heal(0); }
  function stepHeal(dt) {
    if (P.healing) { const h = P.healing, d = Math.min(h.left, h.rate * dt); P.hp = Math.min(FULL, P.hp + d); h.left -= d; if (h.left <= 1e-6 || P.hp >= FULL) P.healing = null; }
    const n = Math.ceil(healIn); healWait.hidden = n <= 0; healEl.classList.toggle('off', n <= 0 && P.hp >= FULL);
    if (n > 0) { healWait.style.setProperty('--p', (1 - healIn / HEAL_AGAIN).toFixed(3)); if (healWait.textContent !== String(n)) healWait.textContent = n; }
  }
  tap(healEl, startHeal);
  // (release 153, the owner: "make the cool down continue even if were away from the page") the waits go by the clock on the wall: in the menu, in another app, and off the page
  const COOL = 'draftCool'; let coolT = Date.now();
  try { const c = JSON.parse(localStorage.getItem(COOL) || 'null'), gone = c && Math.max(0, (coolT - c.t) / 1000), left = (v, most) => Math.max(0, Math.min(most, (+v || 0) - gone)); if (c && gone >= 0) { powerIn = left(c.p, RELOAD); skillIn = left(c.s, AGAIN); healIn = left(c.h, HEAL_AGAIN); } } catch (_) { /* private browsing */ }
  const keepCool = () => { try { cooling(); localStorage.setItem(COOL, JSON.stringify({ t: coolT, p: powerIn, s: skillIn, h: healIn })); } catch (_) { /* private browsing */ } };
  function cooling() {
    const now = Date.now(), d = Math.max(0, (now - coolT) / 1000), on = armed && $('dgMenu').hidden; coolT = now; healIn = Math.max(0, healIn - d);
    if (powerIn > 0) { powerIn = Math.max(0, powerIn - d); showWait(); if (powerIn <= 0 && on) hear('power_ready'); }
    if (skillIn > 0) { skillIn = Math.max(0, skillIn - d); showSkill(); if (skillIn <= 0 && on && SKILLS[P.c.id]) hear('power_ready', { vol: 0.6, rate: 1.15 }); }
  }
  addEventListener('pagehide', keepCool); document.addEventListener('visibilitychange', () => { if (document.hidden) keepCool(); });
  $('dgSelect').addEventListener('click', openMenu);
  for (const b of [jumpEl, healEl, atkEl, powerEl, skillEl, $('dgSelect')]) b.addEventListener('contextmenu', (e) => e.preventDefault());

  // ------------------------------------------------------------------ the player moves (map squares; 3D World turns the D-pad by its camera)
  const WALK = 3.2, RUN = 6.2, JUMP = 7.4, GRAV = 24, COIL = 0.1;
  // (release 141, the owner: Felis "can jump higher and longer distance. 3x") three times as high as a jump, three times as far as a running leap; OFF: how long she crouches first
  // (release 148, the owner: "targets first her landing area. Can target people") she comes down where the mark was; by somebody, at their side (so that they are seen past her), wherever they
  // have gone meanwhile (never faster than FAST), and scratches them
  const SPRING = { off: 0.36, up: JUMP * Math.sqrt(3), fast: 30, short: 0.72 };
  // Release 66 (the owner: "Change the speed for walking that matches their actual steps - theyre currently looking
  // like gliding"): a character with known strides walks at 1.1 stride cycles a second and runs at 1.6, and its
  // animation goes by the ground it covers, so the feet never slide. Without strides, the old speeds and its own fps.
  // (release 104) a 3D character's steps are played at most 1.7 times natural speed: twice would blur its legs.
  // Release 68 (the owner: "Double the walking and running speed of characters"): twice as fast, for the player and
  // the walkers. The steps still come from the ground covered, so the legs move twice as fast too (no gliding).
  const WALK_CAD = 1.1, RUN_CAD = 1.6, SPEED_X = 2;
  // (release 126) the stats (static/draft-stats.js): everybody who has them goes by their speed, Kaede's being a 5 (release 134: the samurai too)
  let STATS = null; import('/static/draft-stats.js?v=8').then((m) => { STATS = m; }).catch((err) => console.error(err));
  const takes = (id) => (STATS ? STATS.taken(id) : 1);
  const speedOf = (c, run) => STATS && STATS.STATS[c.id] ? STATS.pace(c.id) * c.size * 1.7 * (run ? 1.6264 * RUN_CAD : 0.7555 * WALK_CAD) : (c.model && c.stride ? 1.7 : SPEED_X) * (run ? (c.runStride ? c.runStride * RUN_CAD : RUN) : (c.stride ? c.stride * WALK_CAD : WALK));
  function stepCycle(e, dist, run, dt) {
    const c = e.c, st = run ? c.runStride || c.stride : c.stride, list = (run ? c.run || c.walk : c.walk) || [0];
    e.cyc = (e.cyc || 0) + (st ? Math.min(dist / st, dt * (run ? 3.3 : 2.5)) : (dt * c.fps * (run ? 1.6 : 1)) / list.length);
  }
  let view3d = null;
  // (release 169, the owner: "Propose a game lobby first - players alnding page where they can select a character and choose a game") where the player is: the lobby (no
  // attacks there: only run and jump), the battle map, or the same by themselves (training)
  let place = /[?&]field\b/.test(location.search) ? 'field' : 'lobby', ui = null; opt.lobby = place === 'lobby'; const inLobby = () => place === 'lobby', inMatch = () => /^m/.test(place), uiOpen = () => !!ui && ui.isOpen();
  // (release 139) the Reaper's super power carries her off to where it comes down: to the nearest place there that can be stood on
  function onWarp(x, y, dx, dy) {
    if (P.c.id !== 'reaper') return; let spot = null;
    for (let k = 0; k < 60 && !spot; k++) { const e = { x: x - dx * k * 0.12, y: y - dy * k * 0.12 }; collide(e); const h = WORLD.heightAt(e.x, e.y); if (RING.every(([a, b]) => Math.abs(WORLD.heightAt(e.x + a, e.y + b) - h) <= STEP)) spot = e; }
    if (spot) P.warp = { x0: P.x, y0: P.y, x1: spot.x, y1: spot.y, t: 0, face: Math.atan2(dy, dx) };
  }
  function stepPlayer(dt) {
    if (P.warp) {
      const w = P.warp, k = Math.min(1, (w.t += dt) / 0.2), e = k * k * (3 - 2 * k); P.x = w.x0 + (w.x1 - w.x0) * e; P.y = w.y0 + (w.y1 - w.y0) * e; P.face = w.face; P.move = 'stand'; P.push = P.leap = null; P.jumped = false; jumpQueued = false; land();
      if (k >= 1) P.warp = null; return;
    }
    let [ix, iy] = inputVec(); P.stun = Math.max(0, (P.stun || 0) - dt); if (P.stun > 0) { ix = iy = 0; jumpQueued = false; askFor = 0; P.busy = Math.max(P.busy, P.stun); P.slow = 0; }      // (release 149) stunned: nothing at all
    stepAttack(dt);
    if (view3d) [ix, iy] = view3d.toWorld(ix, iy);
    // (release 121) a jump with the stick pushed is a leap: on that way until the ground, even with the stick let go
    let sp = speedOf(P.c, runOn()); if (P.stun > 0 || P.pounce || P.c.id !== 'felis') P.coil = 0; if (P.coil > 0) sp *= 0.6;
    if (P.pounce && P.c.id !== 'felis') P.pounce = null;
    if (P.pounce) {
      const s = P.pounce, q = s.to.who; s.t += dt; jumpQueued = false; ix = iy = 0; let x = q ? q.x : s.to.x, y = q ? q.y : s.to.y, dx = x - P.x, dy = y - P.y, l = Math.hypot(dx, dy); if (q) { if (s.a == null || l > 1.1) s.a = Math.atan2(dy, dx); dx -= Math.cos(s.a) * SPRING.short; dy -= Math.sin(s.a) * SPRING.short; l = Math.hypot(dx, dy); } else if (l > 0.4) s.a = Math.atan2(dy, dx); if (s.a != null) P.face = s.a;      // straight at them, and facing them all the way
      if (!s.gone) { if (s.t >= SPRING.off) { s.gone = true; P.vz = SPRING.up; P.jumped = true; } }
      if (s.gone) { const up = P.floor + P.z - WORLD.heightAt(x, y), t = (P.vz + Math.sqrt(Math.max(0, P.vz * P.vz + 2 * GRAV * up))) / GRAV; P.leap = [l > 0.03 ? dx / l : 0, l > 0.03 ? dy / l : 0, l > 0.03 ? Math.min(SPRING.fast, l / Math.max(dt, t)) : 0]; }
    }
    // (release 154) the samurai: a cut is made with the whole of him. Standing, his feet are in it until the blade has gone by; running, it is a lunge that carries on the way he was going;
    // the heavy attack goes where he aimed; neither goes through whoever is in front of him
    const pace = (x, y, d) => { const n = Math.max(1, Math.ceil(d / 0.08)); for (let i = 0; i < n; i++) settle(P.x + (x * d) / n, P.y + (y * d) / n); };
    if (!/^(russguy|taurion)$/.test(P.c.id) || P.stun > 0) { P.lunge = P.iai = null; P.commit = 0; }      // (release 166) Taurion cuts as the samurai does
    if (P.hop) { const s = P.hop; s.t += dt; jumpQueued = false; ix = iy = 0; P.face = s.f; const k = Math.max(0, Math.min(1, (s.t - HOP.go) / (HOP.stop - HOP.go))), far = HOP.far * (1 - (1 - k) ** 1.6); if (far > s.gone) { pace(-Math.cos(s.f), -Math.sin(s.f), far - s.gone); s.gone = far; } if (s.t >= HOP.long || P.stun > 0 || P.c.id !== 'russguy') P.hop = null; }
    if (P.iai) {
      const s = P.iai; s.t += dt; jumpQueued = false; if (s.t < IAI.go) { if (ix || iy) pace(ix, iy, sp * 0.22 * dt); ix = iy = 0; P.face = s.f; }
      else if (s.t < IAI.free) { if (s.far == null) s.far = Math.min(IAI.far, Math.max(0, (view3d ? view3d.room(s.x, s.y) : 9) - 0.1)); const k = Math.min(1, (s.t - IAI.go) / (IAI.stop - IAI.go)), far = s.far * (1 - (1 - k) ** 2); if (far > s.gone) pace(s.x, s.y, far - s.gone); s.gone = Math.max(s.gone, far); ix = iy = 0; P.face = s.f; } else P.iai = null;
    } else if (P.lunge) {
      const s = P.lunge; s.t += dt; if (jumpQueued || s.t >= s.long || P.z > 0) P.lunge = null;
      else { if (ix || iy) { const m = Math.hypot(ix, iy); s.x = ix / m; s.y = iy / m; } P.face = Math.atan2(s.y, s.x); pace(s.x, s.y, Math.min(sp * (s.t < 0.1 ? 0.85 : s.t < 0.25 ? 1.8 : 0.6) * dt, view3d ? view3d.room(s.x, s.y) : 9)); ix = iy = 0; }
    } else if (P.commit > 0) { P.commit -= dt; if (jumpQueued || P.z > 0) P.commit = 0; else { if ((ix || iy) && !P.step) pace(ix, iy, sp * 0.25 * dt); ix = iy = 0; } }
    if (P.claw) { const c = P.claw; c.t -= dt; jumpQueued = false; ix = iy = 0; P.face = Math.atan2(c.e.y - P.y, c.e.x - P.x); if (c.t <= 0 || P.c.id !== 'felis') P.claw = null; }
    if (P.jumped && (P.z > 0 || P.vz > 0)) { const v = runOn() ? Math.max(sp * 1.15, 7) : Math.max(sp, 4.4); if (ix || iy) { const m = Math.hypot(ix, iy); P.leap = [ix / m, iy / m, v]; } if (P.leap) { ix = P.leap[0]; iy = P.leap[1]; sp = P.leap[2]; } } else { P.jumped = false; P.leap = null; if (P.pounce && P.pounce.gone) { P.pounce = null; const c = view3d && P.c.id === 'felis' && view3d.claw(); if (c) { P.claw = c; P.busy = c.t + 0.1; if (net) net.emote('attack_scratch'); } } }
    P.heavy = Math.max(0, (P.heavy || 0) - dt); if (P.heavy > 0) sp *= 0.12;      // (release 151) how hard he has come down
    if (P.step) { const s = P.step; if (ix || iy || P.z > 0 || P.stun > 0) P.step = null; else { s.t += dt; const k = Math.max(0, Math.min(1, (s.t - s.a) / (s.b - s.a))), far = s.far * k * k * (3 - 2 * k), d = far - s.gone; s.gone = far; if (d > 0) settle(P.x + s.x * d, P.y + s.y * d); if (k >= 1) P.step = null; } }      // (release 151) the step into a cut
    P.slow = Math.max(0, (P.slow || 0) - dt); P.caught = Math.max(0, (P.caught || 0) - dt); if (P.caught > 0) sp *= P.left || 0.5; else if (P.slow > 0) sp *= STATS ? STATS.SLOWED : 1;                     // (release 126) held back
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
    // (release 169) Sora winds herself up for a moment before she is off the ground (her jump begins with it: 3d/out/felis/body_assassin/anim/sorarun.py COIL)
    if (P.coil > 0) { P.coil -= dt; if (P.coil <= 0) { P.coil = 0; if (P.z <= 0) { P.vz = JUMP; P.jumped = true; hear('jump'); } } }
    else if (jumpQueued && P.z <= 0) { if (P.c.id === 'felis') P.coil = COIL; else { P.vz = JUMP; P.jumped = true; } }
    jumpQueued = false;
    if (P.slam) {      // (release 151) a leap: he hangs while the sword goes back, then comes down with the blade
      const s = P.slam; s.t += dt; if (s.t < (s.big ? HIGH : HANG)) P.vz += GRAV * 0.7 * dt; else if (!s.fall) { s.fall = Math.max(10, Math.min(34, P.z / 0.085)); } if (s.fall) P.vz = -s.fall + GRAV * dt;
      if (P.z <= 0 && s.t > 0.05) { P.heavy = s.big ? 0.46 : 0.42; P.slam = null; P.vz = 0; }
    }
    if (P.z > 0 || P.vz > 0) { P.vz -= GRAV * dt; P.z = Math.max(0, P.z + P.vz * dt); if (P.z === 0) P.vz = 0; }
    P.lag *= Math.exp(-dt * 16); P.up = P.floor + P.z + P.lag;
    P.move = P.z > 0 || P.coil > 0 ? 'jump' : moving ? (runOn() ? 'run' : 'walk') : 'stand';
    P.t += dt;
  }

  // (release 153) the page itself never zooms (an iPhone zooms it for two fingers or two quick taps whatever the page says); if it ever has, it is put back, and if
  // that can't be done, two fingers can bring it back
  const vp = document.querySelector('meta[name="viewport"]'), VP = 'width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, viewport-fit=cover, user-scalable=no', vv = window.visualViewport;
  const zoomed = () => !!vv && vv.scale > 1.02;
  let vpT = 0; function unzoom() {
    if (!zoomed()) { document.documentElement.classList.remove('dg-zoomed'); return; }
    clearTimeout(vpT); vpT = setTimeout(() => { if (!zoomed()) { unzoom(); return; } vp.content = VP.replace('maximum-scale=1', 'maximum-scale=1.01'); requestAnimationFrame(() => { vp.content = VP; scrollTo(0, 0); setTimeout(() => document.documentElement.classList.toggle('dg-zoomed', zoomed()), 500); }); }, 250);
  }
  if (vv) vv.addEventListener('resize', unzoom); addEventListener('pageshow', unzoom); addEventListener('orientationchange', unzoom);
  for (const ev of ['gesturestart', 'gesturechange']) document.addEventListener(ev, (e) => { if (!zoomed()) e.preventDefault(); }, { passive: false });
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 && !zoomed() && e.cancelable) e.preventDefault(); }, { passive: false });
  document.addEventListener('dblclick', (e) => e.preventDefault());
  // (what is tapped quickly goes by pointers, so its touch can be swallowed whole)
  for (const q of [$('dg3d'), padEl, jumpEl, healEl, atkEl, powerEl, skillEl]) q.addEventListener('touchend', (e) => { if (e.cancelable && !zoomed()) e.preventDefault(); }, { passive: false });

  // ------------------------------------------------------------------ the screen
  // (release 156, the owner: "The game should default to landscape mode, with an option in Settings to switch to portrait mode") on a phone held the other way round
  // the whole game is turned a quarter round, to be played with the phone turned (a web page can't turn the phone's own screen); `onDg` puts a finger's place on
  // the screen into the game's own: up the game is the phone's right side (landscape) or left side (portrait)
  let VW = 0, VH = 0, turn = 0; const dgEl = $('dg'), phone = matchMedia('(pointer: coarse)');
  function onDg(x, y) { return turn > 0 ? [y, innerWidth - x] : turn < 0 ? [innerHeight - y, x] : [x, y]; }
  function resize() {
    const w = innerWidth, h = innerHeight, tall = h > w; turn = !phone.matches || w === h ? 0 : opt.screen === 'landscape' ? (tall ? 1 : 0) : (tall ? 0 : -1);
    const de = document.documentElement; de.classList.toggle('dg-cw', turn > 0); de.classList.toggle('dg-ccw', turn < 0);
    { const gw = turn ? h : w, gh = turn ? w : h; de.classList.toggle('dg-wide', gw >= gh); de.classList.toggle('dg-short', gh <= 480); }   // (release 158) the game's own shape, for its looks
    Object.assign(dgEl.style, turn ? { inset: 'auto', width: `${h}px`, height: `${w}px`, left: turn > 0 ? `${w}px` : '0px', top: turn > 0 ? '0px' : `${h}px`, transformOrigin: '0 0', transform: `rotate(${turn * 90}deg)` } : { inset: '', width: '', height: '', left: '', top: '', transformOrigin: '', transform: '' });
    VW = turn ? h : w; VH = turn ? w : h; if (view3d) view3d.resize(VW, VH); if (ui) ui.resize(VW, VH, phone.matches);
  }
  addEventListener('resize', resize); if (phone.addEventListener) phone.addEventListener('change', resize); resize();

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
    if (!c.asset.builtin && root.dataset.admin != null) { const ed = el('button', 'dg-edit', 'Edit'); ed.type = 'button'; ed.dataset.id = c.id; ed.setAttribute('aria-label', `Edit ${c.name}`); ed.addEventListener('click', () => editChar(c)); box.append(ed); }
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
  const STAT_HUE = { health: '#4ade80', attack: '#f87171', power: '#f59ac8', defense: '#7fb2ff', speed: '#f2c45a' }, HUE = { kaede: '#ff9ccf', reaper: '#7a5cff', russguy: '#ff8a4c', felis: '#ff3355', ray: '#ffffff', taurion: '#f5c04a' };
  const KIND_PIC = { Assassin: 'M20 4l-2 7-7 7-3-3 7-7zM6 13l5 5M8 16l-4 4', Attacker: 'M20 4l-9.500 9.500M20 4h-4l-8 8M20 4v4l-8 8M6 11l7 7M8.500 15.500L4 20', Support: 'M12 20C6 15.800 3 12.600 3 9c0-2.700 2-4.700 4.600-4.700C9.400 4.300 11 5.200 12 6.700c1-1.500 2.600-2.400 4.400-2.400C19 4.300 21 6.300 21 9c0 3.600-3 6.800-9 11z', Tank: 'M12 3l7.500 2.600v5.800c0 4.600-3.100 8-7.500 9.600-4.400-1.600-7.500-5-7.500-9.600V5.600z',
    Marksman: 'M12 3v4M12 17v4M3 12h4M17 12h4M12 6.500a5.500 5.500 0 1 0 0 11 5.500 5.500 0 1 0 0-11zM12 11v2', Fighter: 'M4 20l9-9M13 11l2-5 5-2-2 5-5 2zM6 14l4 4M3 21l2-2', Mage: 'M12 3l1.800 5.200L19 10l-5.200 1.800L12 17l-1.800-5.200L5 10l5.200-1.800zM18 15l.8 2.200L21 18l-2.200.8L18 21l-.8-2.200L15 18l2.200-.8z' };   // (release 157) the owner's roles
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
    row('Screen', seg([['landscape', 'Landscape'], ['portrait', 'Portrait']], () => opt.screen, (v) => { opt.screen = v; resize(); }));      // (release 156)
    row('Camera Speed', seg([[0.6, 'Slow'], [1, 'Normal'], [1.5, 'Fast']], () => (opt.camSens > 1.3 ? 1.5 : opt.camSens < 0.8 ? 0.6 : 1), (v) => { opt.camSens = v; }));        // (release 82) turning speed, drag and Q/E
    if (!inLobby()) { const b = el('button', 'dg-back', 'Back To Lobby'); b.type = 'button'; b.style.marginRight = '10px'; b.style.border = '0'; b.addEventListener('click', () => { closeMenu(); if (inMatch() && ui) ui.leave(); go('lobby'); }); op.append(b); }
    const back = el('a', 'dg-back', 'Back To Arcade'); back.href = '/arcade'; op.append(back);
    const out = el('form'); out.method = 'post'; out.action = '/signout'; const ob = el('button', 'dg-back', 'Sign Out'); ob.type = 'submit'; ob.style.border = '0'; out.append(ob); op.append(out);      // (release 174)
  }
  function openMenu() { if (inLobby() && ui) { ui.open(); return; } openOld(); }
  function openOld() { buildMenu(); $('dgMenu').hidden = false; keys.clear(); pad.x = pad.y = 0; padId = null; knob = [0, 0]; drawPad(); $('dgDone').focus(); }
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
  // which buttons there are: in the lobby only Jump and the one that turns the camera
  let canFight = false; const LOBBY_FAR = 4, LOBBY_AT = [28.6, 30.7];
  function arms() { armed = canFight && !inLobby(); atkEl.hidden = powerEl.hidden = !armed; skillEl.hidden = !armed || !SKILLS[P.c.id]; healEl.hidden = inLobby(); lookEl.hidden = !inLobby(); myBar.hidden = inLobby(); $('dgGreets').hidden = true; dgEl.classList.toggle('lobby', inLobby()); $('dgMode').textContent = inLobby() ? 'Game Lobby' : inMatch() ? (ui ? ui.label() : 'Match') : 'Casual Match'; }
  // to another place: the lobby or a game
  async function go(where) {
    if (!view3d || worldLoading || where === place) return; worldLoading = true; if (ui) { ui.shut(); ui.wait(true); } closeMenu(); opt.match = /^m/.test(where); closeEmos(); stopHeal();
    await new Promise((ok) => setTimeout(ok, 260)); try { await view3d.enter(where); } catch (err) { console.error(err); worldLoading = false; opt.match = inMatch(); if (ui) ui.wait(false); return; }
    place = where; opt.lobby = inLobby(); const sp = inMatch() && ui ? ui.spot() : null, ring = sp && !sp.sides ? -Math.PI / 2 + (sp.i / Math.max(1, sp.of)) * Math.PI * 2 : 0;      // (release 172) a match: the two sides face one another; without sides, all in a ring
    const a = where === 'lobby' ? LOBBY_AT : !sp ? [28.5, 33] : sp.sides ? [28.5 + ((sp.i + 1) >> 1) * (sp.i % 2 ? 1.6 : -1.6), sp.t ? 23.5 : 36.5] : [28.5 + Math.cos(ring) * 9, 30 + Math.sin(ring) * 9], f = !sp ? -Math.PI / 2 : sp.sides ? (sp.t ? Math.PI / 2 : -Math.PI / 2) : Math.atan2(30 - a[1], 28.5 - a[0]); Object.assign(P, { x: a[0], y: a[1], z: 0, vz: 0, face: f, move: 'stand', hp: FULL, down: false, busy: 0, stun: 0, slow: 0, caught: 0, heavy: 0, poise: false, warp: null, pounce: null, leap: null, push: null, step: null, lunge: null, iai: null, slam: null, hop: null, claw: null, jumped: false });
    for (const m of [tags, bars]) { for (const x of m.values()) x.remove(); m.clear(); }
    askFor = 0; jumpQueued = false; keys.clear(); land(); view3d.cam.yaw = -Math.PI / 2 - f; view3d.cam.dist = where === 'lobby' ? LOBBY_FAR : 2.4; view3d.calm(); arms(); if (!inLobby() && !inMatch() && !enemy) startEnemy(); if (ui) { ui.place(where); ui.wait(false); } if (net) net.moved(); worldLoading = false;
  }
  function onShow(c, greets, names, can, power) {
    document.querySelector('.dg-btns').classList.toggle('kaede', c.id === 'kaede'); document.querySelector('.dg-btns').classList.toggle('reaper', c.id === 'reaper'); document.querySelector('.dg-btns').classList.toggle('felis', c.id === 'felis'); P.pounce = null; document.querySelector('.dg-btns').classList.toggle('swords', c.id === 'russguy'); document.querySelector('.dg-btns').classList.toggle('sun', c.id === 'taurion'); { const b = $('dgEmo'), k = c.id === 'kaede'; b.classList.toggle('kaede', k); b.style.backgroundImage = !k && c.face ? `url(${c.face})` : ''; }      // (release 115) the buttons show the character
    // (release 125) the samurai has his own sword in his hand: three cuts that follow on from one another; (release 134) and his power
    cuts = power === 'cuts'; P.slam = P.hop = P.step = P.lunge = P.iai = null; P.commit = 0; P.poise = false; letGo = 0; canFight = !!power; arms(); cutN = 0; mode = 'basic'; showArms(); askFor = 0; P.busy = 0;
    $('dgWho').textContent = c.name; $('dgFail').hidden = true; greetKeys = greets || []; closeEmos();
    const box = $('dgEmoGrid'); box.textContent = '';
    const list = greetKeys.map((g) => [g, g[0].toUpperCase() + g.slice(1), GREET_FACE[g]]).concat((names || []).filter((n) => FEELS[n] && can(n)).map((n) => [n, FEELS[n], n]));
    arms();      // (release 158, the owner: "Remove the emoji button"; release 170, the lobby's too: "remove the emotion")
    for (const [id, label, face] of list) {
      const b = el('button', 'dg-emo-b'), pic = el('span', 'dg-emo-pic'), k = names.indexOf(face); b.type = 'button'; b.dataset.emo = id;
      if (!names.includes('happy')) { if (c.face) { pic.style.backgroundImage = `url(${c.face})`; pic.style.backgroundSize = 'cover'; } }   // (release 107) no drawn feelings: the close-up
      else if (k >= 0) { pic.style.backgroundImage = `url(${c.model.replace('.glb', '-feelings.webp')})`; pic.style.backgroundPosition = `${(k % 6) * 20}% ${Math.floor(k / 6) * 25}%`; }
      b.append(pic, el('span', 'dg-emo-t', label)); b.addEventListener('click', () => { closeEmos(); emote(id); }); box.append(b);
    }
  }
  function closeEmos() { $('dgEmos').hidden = true; $('dgEmo').setAttribute('aria-expanded', 'false'); }
  $('dgEmo').addEventListener('click', () => { const open = $('dgEmos').hidden; $('dgEmos').hidden = !open; $('dgEmo').setAttribute('aria-expanded', String(open)); $('dgEmo').blur(); });
  $('dgEmoDone').addEventListener('click', closeEmos);
  let greetKeys = [];
  // (release 108) everybody with the game open sees everybody else: their characters, their names, what they feel
  let net = null;
  const tags = new Map();
  function emote(id) { if (P.busy > 0) return; if (view3d) view3d.greet(id); if (net) net.emote(id); }
  function startTogether() {
    import('/static/draft-net.js?v=12').then((m) => {
      net = m.startNet({ room: () => place, onChat: (l) => { if (ui) ui.chat(l); }, onNews: (n) => { if (ui) ui.news(n); }, want: () => !!ui && ui.wants(), P, CHARS, stepCycle, onHurt: (d) => hurt(P, d, P.c.id), onPush: (x, y) => { const l = Math.hypot(x, y); if (l > 0) P.push = [(x / l) * Math.min(3, l), (y / l) * Math.min(3, l)]; }, onSlow: () => { P.slow = 3; if (view3d) view3d.slowed(3); }, taken: takes, setPlace: (x, y) => { P.x = x; P.y = y; collide(P); land(); }, onCount: (n) => { $('dgOnline').hidden = !n; $('dgOnline').textContent = `${n + 1} Online`; } });
    }).catch((err) => console.error(err));
  }
  // (release 121) health: this player's own along the top; anybody else's over their head for a few seconds after a hit. The
  // target's and the enemy's come back by themselves; this player's own only with Heal (release 123), or all of it after the last
  // of it is gone (until the next patch, when that is the end of them)
  const FULL = 100, foe = { hp: FULL, hurtT: 99, show: 0 }, bars = new Map(), myBar = $('dgHealth'), aimEl = $('dgAim');
  P.hp = FULL; P.hurtT = 99; P.down = false;
  // (release 159, the owner) while Kurohime's scythe is out her defense is 30% higher: what reaches her is divided by 1.3
  const guard = (u) => (u === P && P.c.id === 'reaper' && view3d && view3d.reaping() > 0 ? 1 / 1.3 : 1);
  function hurt(u, d, id) { if (u === P) { if (P.down) return; stopHeal(); } u.hp = Math.max(0, u.hp - d * takes(id) * guard(u)); u.hurtT = 0; }
  function mend(u, dt) { u.hurtT += dt; if (u.hurtT > 5 && u.hp < FULL) u.hp = Math.min(FULL, u.hp + 12 * dt); }
  function fill(b, hp) { const v = Math.ceil(hp); if (b.v === v) return; b.v = v; b.firstElementChild.style.transform = `scaleX(${v / FULL})`; b.dataset.at = v > 50 ? 'good' : v > 25 ? 'low' : 'bad'; }
  function mendMine(dt) { P.hurtT += dt; if (P.hp <= 0) P.down = true; if (P.down && P.hurtT > 2) { P.hp = Math.min(FULL, P.hp + 45 * dt); if (P.hp >= FULL) P.down = false; } }
  // (release 123) the enemy: hits from her
  let enemy = null;
  const onMine = (d) => { if ($('dgMenu').hidden && !worldLoading) hurt(P, d, P.c.id); };
  function startEnemy() { const c = CHARS.find((x) => x.id === 'kaede'); if (c) import('/static/draft-enemy.js?v=8').then((m) => { enemy = m.createEnemy({ c, P, W: WORLD, speedOf, stepCycle }); }).catch((err) => console.error(err)); }
  function onHit(k, d, slow, away) { if (k === 'enemy') { hurt(enemy.st, d, enemy.e.c.id); enemy.st.show = 4; if (slow) enemy.st.slow = slow; if (away) enemy.st.push = [...away]; } else if (k === 'target') { hurt(foe, d); foe.show = 4; if (away) foe.push = [...away]; } else if (net && !(ui && ui.side(k) === 'mate')) net.hit(k, d, slow, away); }
  // (release 169, the owner) Sora's black cat: whoever it holds loses ten health a second, and five a second come back to her; `left`: how much of their speed they have left
  const pal = { hp: 30, show: 9, calm: 0 }, DRAIN = { off: 10, back: 5, each: 0.5 }; let drain = 0;
  function onCat(k, left, dt) {
    if (k === 'enemy' && enemy) { enemy.st.caught = 0.2; enemy.st.left = left; }
    if ((drain += dt) >= DRAIN.each) { drain -= DRAIN.each; onHit(k, DRAIN.off * DRAIN.each); if (!P.down) P.hp = Math.min(FULL, P.hp + DRAIN.back * DRAIN.each); }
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
  // (release 175) nobody there any more: no name or bar left floating
  function gone(k) { for (const l of [tags, bars]) { const x = l.get(k); if (x) { x.remove(); l.delete(k); } } }
  function stepHealth(dt) {
    if (!view3d.target()) gone('target'); if (!view3d.mate()) gone('mate'); if (!view3d.enemy()) gone('enemy');
    mendMine(dt); stepHeal(dt); mend(foe, dt); if (enemy) mend(enemy.st, dt); fill(myBar, P.hp); myBar.setAttribute('aria-valuenow', String(Math.ceil(P.hp)));
    const t = view3d.target(); if (t) stepFoe(t, dt); if (t) bar('target', foe, view3d.over(t), t, dt);
    const m = view3d.mate(); if (m) { stepPal(dt); const at = view3d.over(m); bar('mate', pal, at, m, dt); tagOf('mate', 'Teammate', m, at, 'mate'); }
    const q = view3d.enemy(); if (q && q.done) { const at = view3d.over(q.e); bar('enemy', enemy.st, at, q.e, dt); tagOf('enemy', 'Enemy', q.e, at, 'foe'); }
    // the mark everything flies at, while something that flies is in hand
    opt.hands = padId != null || atk.id != null; const holds = atk.id != null && ready1(atk.what) ? atk.what : ''; opt.leap = P.c.id === 'felis' && (holds === 'skill' || (mode === 'skill' && askFor > 0));
    opt.aiming = armed && !worldLoading && $('dgMenu').hidden && (holds === 'power' || !!FLIES[P.c.id]);
    aimEl.hidden = !opt.aiming; if (opt.aiming) { aimEl.style.top = `${(VH * 0.35).toFixed(1)}px`; aimEl.classList.toggle('on', view3d.onMark()); aimEl.classList.toggle('out', view3d.outOfReach()); }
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
      if (o.shown && tagOf(o.k, o.name, o.e, view3d.over(o.e), ui ? ui.side(o.k) : '')) seen.add(o.k);
    }
    for (const [k, t] of tags) if (k !== 'enemy' && k !== 'mate' && !seen.has(k)) { t.remove(); tags.delete(k); }
  }
  function onFail(c) { $('dgFailT').textContent = `${c.name} Didn't Load`; $('dgFail').hidden = false; }
  $('dgRetry').addEventListener('click', () => { $('dgFail').hidden = true; const im = me.img; if (im && im.complete && !im.naturalWidth) pics.delete(me.asset.url); if (view3d) view3d.retry(); });
  // Release 67: the 3D World is the game (the 2D Map, Side View and Showroom were removed with their pictures)
  async function start3d() {
    const hint = $('dgHint');
    hint.hidden = false; hint.textContent = matchMedia('(pointer: coarse)').matches ? (inLobby() ? 'Drag The Camera Button To Look Around · Pinch To Zoom' : 'Drag To Turn The Camera · Pinch To Zoom') : 'Drag Or Q And E To Turn · Wheel To Zoom';
    try {
      const mod = await import('/static/draft-3d.js?v=102');
      view3d = mod.start({ host: $('dg3d'), world: WORLD, P, chars: CHARS, opt, sound: () => sound, onHit, onSteal: (n) => { if (!P.down) P.hp = Math.min(FULL, P.hp + n); }, onMine, onCat, onWarp, onCaught: (left) => { P.caught = 0.2; P.left = left; }, onStun: (k, secs = 1) => { if (k === 'me') { P.stun = secs; stopHeal(); } else if (k === 'enemy' && enemy) enemy.st.stun = secs; }, me: () => (net ? net.me() : 0), enemy: () => enemy, onShow, onFail, frameOf, dirOfAngle, ready, things: { GROUNDS }, place });
      view3d.resize(VW, VH);
    } catch (err) { hint.textContent = '3D Could Not Start On This Device'; console.error(err); return; }
    // (release 71) the world shows once it is all loaded (the sky and the mountains), nothing appearing bit by bit
    const host = $('dg3d'), tip = hint.textContent; host.style.visibility = 'hidden'; worldLoading = true;
    hint.textContent = 'Loading';
    await view3d.worldReady;
    host.style.visibility = ''; worldLoading = false; hint.textContent = tip; arms(); if (inLobby()) { [P.x, P.y] = LOBBY_AT; land(); view3d.cam.dist = LOBBY_FAR; } startTogether(); if (!inLobby()) startEnemy(); if (ui) { ui.place(place); ui.wait(false); }
    setTimeout(() => { hint.hidden = true; }, 5000);
  }

  // ------------------------------------------------------------------ the loop
  let last = performance.now(), worldLoading = false;
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    cooling(); if (uiOpen()) P.move = P.z > 0 ? 'jump' : 'stand'; if ($('dgMenu').hidden && !worldLoading && (!uiOpen() || P.z > 0)) { stepPlayer(dt); if (enemy && view3d && !inLobby() && !inMatch()) { const mv = enemy.step(dt, view3d.enemy()); if (mv) view3d.strike(mv); } } else jumpQueued = false;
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
  document.querySelector('.dg-pill').addEventListener('click', (e) => { if (!inLobby()) { e.preventDefault(); if (inMatch() && ui) ui.leave(); go('lobby'); } });
  import('/static/draft-lobby-ui.js?v=2').then((m) => {
    ui = m.createLobbyUI({ root: dgEl, CHARS, me: () => me, pickChar, go, place: () => place, stats: () => STATS, show: (t) => { if (view3d) view3d.show(t); }, say: (t) => { if (net) net.say(t); }, act: (a) => { if (net) net.act(a); }, settings: openOld, hideMe: (v) => { if (view3d) view3d.hideMe(v); } }); ui.resize(VW, VH, phone.matches); ui.place(place); if (worldLoading) ui.wait(true);
  }).catch((err) => console.error(err));
  window.__dg = { go, get ui() { return ui; }, get place() { return place; }, foe, pal, get enemy() { return enemy; }, get net() { return net; }, P, opt, pickChar, CHARS, WORLD, pad, step: stepPlayer, get sound() { return sound; }, get view3d() { return view3d; } };
})();
