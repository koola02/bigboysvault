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
  // Assets). The battle map: static/draft-land.js is its one plan.
  // (how far it goes, x0 to x1 and y0 to y1: static/draft-3d.js fills it in from the plan of the map, static/draft-land.js, before anybody can move)
  const WORLD = { x0: -1e3, x1: 1e3, y0: -1e3, y1: 1e3, floors: [], walls: [], decks: [] };
  WORLD.terrainAt = () => 0;
  WORLD.heightAt = () => 0;
  function collide(e) { e.x = Math.max(WORLD.x0, Math.min(WORLD.x1, e.x)); e.y = Math.max(WORLD.y0, Math.min(WORLD.y1, e.y)); if (WORLD.fence) WORLD.fence(e); }      // (14 Dec 2026: the battle map's border: static/draft-border.js)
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
  const opt = { sound: SAVED.sound !== false, grid: !!SAVED.grid, lasthit: SAVED.lasthit === 'off' ? 'off' : 'on', view: ['level', 'raised', 'high'].includes(SAVED.view) ? SAVED.view : 'raised', zoom: 1, camSens: [0.6, 1, 1.5].includes(SAVED.camSens) ? SAVED.camSens : (matchMedia('(pointer: coarse)').matches ? 1.15 : 1),   // (release 82) camera speed
    indoorView: 'room', screen: SAVED.screen === 'portrait' ? 'portrait' : 'landscape' };   // (release 156) landscape unless chosen otherwise   // (release 83) inside: the room camera under the ceiling, or the cut-away view
  const CAST = 101;   // (release 101) new people: the first visit after them starts as the first one (Kaede)
  let me = (SAVED.cast === CAST && CHARS.find((c) => c.id === SAVED.char)) || CHARS[0];
  const keep = () => { try { localStorage.setItem('draftGame', JSON.stringify({ grid: opt.grid, lasthit: opt.lasthit, cast: CAST, char: me.id, camSens: opt.camSens, indoorView: opt.indoorView, sound: opt.sound, screen: opt.screen })); } catch (_) { /* private browsing */ } };

  // ------------------------------------------------------------------ people: the player (release 97: no walkers)
  const P = { c: me, x: 0, y: 0, z: 0, vz: 0, floor: 0, lag: 0, up: 0, face: -Math.PI / 2, move: 'stand', t: 0 };   // (release 103) the game starts behind the character

  // ------------------------------------------------------------------ input: keys, the D-pad, Jump, Select
  const keys = new Set();
  const pad = { x: 0, y: 0 };
  let jumpQueued = false;
  const runOn = () => true;           // (release 147, the owner: "All characters are just running now")
  addEventListener('keydown', (e) => {
    if (uiOpen()) { if (e.key === 'Escape') { e.preventDefault(); ui.close(); } return; }
    if ($('dgMenu').hidden === false) {
      if (e.key === 'Escape') { e.preventDefault(); closeMenu(); }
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
    if (armed && !e.repeat && e.shiftKey && 'fvg'.includes(k) && levels && levels.raise('fvg'.indexOf(k))) return;      // (Shift with an attack's own key: its upgrade)
    if (armed && !e.repeat) { if (k === 'f') { ask('basic'); return; } if (k === 'g') { if (P.c.id === 'emissary' && view3d && view3d.allOut()) keyT = performance.now(); else ask('power'); return; } if (k === 'v') { dragged = false; if (picks()) { clearTimeout(pickT); pickT = setTimeout(openPick, PICK.hold); pickKey = true; return; } ask('skill'); return; } if (picked && /^[1-4]$/.test(k)) { choose(+k - 1); hear('ui_tap'); return; } }
    if (/^[1-3]$/.test(k) && greetKeys[k - 1] && view3d && !inLobby()) { emote(greetKeys[k - 1]); return; }
    if (k === '+' || k === '=') { opt.zoom = Math.min(2.5, opt.zoom * 1.15); if (view3d && view3d.rig) view3d.rig.zoom(0.87); }     // (release 82) the camera comes closer
    if (k === '-' || k === '_') { opt.zoom = Math.max(0.5, opt.zoom / 1.15); if (view3d && view3d.rig) view3d.rig.zoom(1.15); }
    if (k.startsWith('Arrow')) e.preventDefault();
    keys.add(k);
  });
  addEventListener('keyup', (e) => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; keys.delete(k); if (k === ' ') keys.delete(' '); if (k === 'g' && keyT) { const long = performance.now() - keyT > LONG; keyT = 0; ask('power', long); } if (k === 'v' && pickKey) { pickKey = false; shutPick(); ask('skill'); } });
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
  import('/static/draft-sound.js?v=236').then((m) => { sound = m.createSound({ on: () => opt.sound }); }).catch((err) => console.error(err));
  addEventListener('click', (e) => { if (e.target.closest && e.target.closest('#dgPower, #dgSkill, #dgEmo, #dgSelect, .dg-done, .dg-tabs button, .dg-card, .dg-roles button, .dg-acts button, .dg-emo-b')) hear('ui_tap'); }, true);
  // (release 137, the owner) the big button is the character's own basic attack, as often as it is tapped. Power makes it the super attack
  // until that has been used (or Power is tapped again); it takes 20 seconds to come back
  // (the owner, 15 Dec 2026: "Add attacks upgrades") what an upgrade does to this player's attacks: static/draft-kits.js; who has which: static/draft-level.js
  let KITS = null; import('/static/draft-kits.js?v=202').then((m) => { KITS = m; }).catch((err) => console.error(err)); const ranksOf = (k) => (levels && !inLobby() ? levels.ranks(k) : null), soonUp = (kind) => (KITS ? KITS.sooner(P.c.id, kind, ranksOf()) : 1), grownUp = (kind, k) => (KITS ? KITS.grown(kind, ranksOf(k)) : 1), shutYet = (what) => what === 'power' && !!levels && !inLobby() && levels.locked();
  const atkEl = $('dgAttack'), powerEl = $('dgPower'), waitEl = $('dgWait'), RELOAD = () => T(`c.${P.c.id}.reload`, STATS ? STATS.reload(P.c.id) : 20) * soonUp(2) * (shop ? shop.soon() : 1), BASIC = { kaede: ['attack_aim'], felis: ['attack_throw1', 'attack_throw2'], yuna: ['attack_shear1', 'attack_shear2'], reaper: ['attack_swing1', 'attack_swing2'], emissary: ['attack_fan'], ray: ['attack_volt'] }, FLIES = { kaede: 1, felis: 1, yuna: 1, emissary: 1, ray: 1 };
  // (release 141, the owner: "a second skill ... needs to click to activate on the basic attack") tapped, it goes on the big button; that does it, and it takes 15 seconds to come back
  const skillEl = $('dgSkill'), skillWait = $('dgSkillWait'), AGAIN = () => T(`c.${P.c.id}.again`, 15) * soonUp(1) * (shop ? shop.soon() : 1), SKILLS = { kaede: 'attack_laser', felis: 'attack_pounce', reaper: 'attack_reap1', russguy: 'attack_omni', yuna: 'attack_string', emissary: 'attack_call', ray: 'attack_orbs', taurion: 'attack_grow' }, REAPS = ['attack_reap1', 'attack_reap2'];
  let skillIn = 0, reaps = false;
  // (the owner, 12 Dec 2026: "cooldown timer will only start once the effect is completed - applicable to others") how long each one's super and second skill go on, from the button
  // (seconds; the samurai's super says for itself, and whoever leaps is done when they are down again): meanwhile the button glows, and only then do its seconds run
  const GOES = { power: { kaede: 4.2, taurion: 4.4, get felis() { return 1.4 + T('c.felis.drain', 5); }, reaper: 4.2, get yuna() { return 1.5 + T('c.yuna.secs', 5); }, get emissary() { return 0.8 + T('c.emissary.all', 10); }, get ray() { return 0.78 + T('c.ray.secs', 8); } }, skill: { kaede: 5.8, get reaper() { return 0.4 + T('c.reaper.reap', 5); }, get taurion() { return 0.8 + T('c.taurion.grow', 10); } } }; let powerGo = 0, skillGo = 0;
  // (the owner, 12 Dec 2026) Kairi. `orbs`: how many big balls he still holds, one thrown with each tap of the basic button; `charge`: his super goes on (`at`: the change, `long` from
  // then, `fast` as fast), and the basic button is his beam: held (`hold` seconds), for as long as it is held; let go sooner, one short burst
  const RAY = { at: 0.78, get long() { return T('c.ray.secs', 8); }, get fast() { return 1 + T('c.ray.faster', 80) / 100; }, free: 1.5, hold: 0.25, orbs: 12 }; P.orbs = 0; P.charge = null; P.beam = null; const hot = () => !!P.charge && P.charge.t >= RAY.at;
  function endBeam() { const b = P.beam; if (!b) return; P.beam = null; if (b.long) { if (view3d) view3d.calm(); if (net) net.emote('neutral'); } else { if (view3d) view3d.burst(); if (net) net.emote('attack_zap'); P.busy = Math.max(0.05, 0.4 - b.t); } }
  function endVolt() { endBeam(); P.charge = null; P.orbs = 0; if (view3d) view3d.unvolt(true); showArms(); }
  function stepVolt(dt) {
    if (P.c.id !== 'ray' || inLobby() || P.down || P.hp <= 0) { if (P.charge || P.orbs || P.beam) endVolt(); return; }
    if (P.charge) { const was = hot(); P.charge.t += dt; if (P.charge.t >= RAY.at + RAY.long) { endBeam(); P.charge = null; } if (was !== hot()) showArms(); }
    if (P.orbs && !(P.busy > 0) && (P.orbT -= dt) <= 0) { P.orbs = 0; if (view3d) view3d.unvolt(false); showArms(); }
    const held = atk.id != null && atk.what === 'basic' && view3d; if (P.beam && (!held || P.stun > 0)) endBeam();
    if (P.beam) { const b = P.beam; b.t += dt; P.busy = Math.max(P.busy, 0.12); if (!b.long && b.t >= RAY.hold) { b.long = true; if (net) net.emote('attack_beam'); } }
    else if (held && !atk.spent && hot() && P.charge.t >= RAY.free && !(P.busy > 0) && !(P.stun > 0) && view3d.attack('attack_beam')) { P.beam = { t: 0, long: false }; atk.spent = true; askFor = 0; P.busy = 0.12; }
  }
  // (release 145, the owner: "1 second delay after 3 basic") a short rest after every third basic attack, and a moment ("miliseconds") after each; left alone a moment, they are counted afresh (the samurai's own, as they were)
  // (release 156, the owner: "removed 1 second delay after 3 attacks. Instead raise the delay on each basic attack a bit"; not the samurai's) 0.2 s became 0.35 s, and no long rest
  const EACH_REST = 0.35; let basics = 0, rest = 0, idle = 0, long = false;
  let hopped = false, askFor = 0, powerIn = 0, mode = 'basic', armed = false, cuts = false, cutN = 0, cutT = 0, cutS = '';
  // (releases 151 and 154) the samurai's combos: one standing, one running, one leap out of a jump; held, the button makes the heavy attack by itself.
  // STEPS: the step each standing cut takes: from and to (seconds), and how far (of his own measure). LUNGE: how long the whole of him is in a running cut
  const COMBO = { stand: ['cut1', 'cut2', 'cut3', 'cut4', 'cut5'], run: ['dash1', 'dash2', 'dash3'] }, STEPS = { attack_cut1: [0.117, 0.2, 0.55], attack_cut2: [0.108, 0.2, 0.62], attack_cut3: [0.108, 0.207, 0.55], attack_cut4: [0.143, 0.223, 0.8], attack_cut5: [0.19, 0.273, 0.9] };
  const LUNGE = { attack_dash1: 0.36, attack_dash2: 0.34, attack_dash3: 0.46 }, HOLD = 0.22, STILL = 16, HANG = 0.3, HIGH = 0.378, HELD = 0.2, HOP = { go: 0.09, stop: 0.37, long: 0.44, far: 2.5, near: 3 }, IAI = { go: 0.02, stop: 0.125, free: 0.3, far: 2 }; let letGo = 0;
  // (release 180) Taurion's own: the step into each blow, and his heavy one (a stride and the axe coming down; GPTcode/3d/out/taurion/anim3/moves.py)
  // (the owner, 12 Dec 2026) Kairi's throws and kicks are a pitcher's and a footballer's: the stride into them carries him (seconds from, to; metres: anim/o/step.json)
  const CASTSTEPS = { attack_volt: [0.086, 0.634, 0.745], attack_orb1: [0.086, 0.463, 0.562], attack_orb2: [0.086, 0.463, 0.562], attack_orb3: [0, 0.291, 0.672], attack_orb4: [0, 0.291, 0.672] };
  const OWNSTEPS = { taurion: { attack_cut1: [0.317, 0.483, 0.474], attack_cut2: [0.267, 0.45, 0.495], attack_cut3: [0.25, 0.433, 0.431], attack_cut4: [0.267, 0.6, 0.431], attack_cut5: [0.417, 0.6, 0.495] } }, IAIS = { taurion: { go: 0.233, stop: 0.45, free: 0.95, far: 1.1 } };
  // his blows are slow and heavy (the owner, 12 Dec 2026): how long he is in each of them with his feet where they are, how his running ones carry him (seconds: all of it, and when the axe lands: there he
  // stops), and how long he hangs in the air before he comes down
  const ROOTED = { attack_cut1: 0.833, attack_cut2: 0.767, attack_cut3: 0.8, attack_cut4: 0.867, attack_cut5: 1.05 }, CHARGE = { attack_dash1: [0.723, 0.35], attack_dash2: [0.723, 0.35], attack_dash3: [1.09, 0.467] }, HANGS = [0.45, 0.55], NEAR = { cut: 0.95, dash: 1.15, heavy: 1.1 }, his = () => P.c.id === 'taurion';      // (NEAR: how near his step, his charge and his spring bring him to whoever is in front, in squares: where the HEAD of the axe passes, not its shaft)
  // (release 178, the owner: the samurai's second skill, "omni slash") from where he stands: a dash and a cut to the front, back, to the right, back, to the left, and back home; 4 seconds in all.
  // He can do nothing else meanwhile, but the same button stops him where he is. Its 15 seconds start when it is over or stopped. `go`: when each dash begins (seconds; static/draft-swords.js OMNI
  // has the cuts, 3d/out/russguy/strike/extra5.py the moves)
  const OMNI = { go: [0.33, 0.9, 1.45, 2, 2.56, 3.13], dash: 0.17, long: 4, far: 5.41, way: [[1, 0], null, [0, 1], null, [0, -1], null], turn: 0.1, soon: 0.2, get guard() { return 1 + T('c.russguy.guard', 50) / 100; } }; let dragged = false;
  function endOmni(called) { if (!P.omni) return; P.omni = null; P.busy = 0.1; askFor = 0; skillIn = AGAIN(); coolT = Date.now(); showSkill(); skillEl.classList.remove('going'); if (called) { if (view3d) view3d.calm(); if (net) net.emote('neutral'); } }
  function stopOmni() { if (P.omni && P.omni.t >= OMNI.soon) endOmni(true); }
  function startOmni() { P.omni = { t: 0, n: -1, x: P.x, y: P.y, f: P.face, gone: 0, l: 0 }; P.step = P.lunge = P.iai = P.hop = null; P.commit = 0; if (P.poise) { P.poise = false; atk.spent = true; } cutN = 0; skillEl.classList.add('going'); }
  function stepOmni(dt, pace) {
    const s = P.omni; s.t += dt; if (s.t >= OMNI.long) { P.face = s.f; endOmni(); return; }
    let n = -1; while (n < OMNI.go.length - 1 && s.t >= OMNI.go[n + 1]) n++;
    if (n !== s.n) { s.n = n; const w = OMNI.way[n], run = STATS ? STATS.reachOf('russguy', 'second') : OMNI.far, c = Math.cos(s.f), q = Math.sin(s.f), x = s.x + (w ? (w[0] * c - w[1] * q) * run : 0) - P.x, y = s.y + (w ? (w[0] * q + w[1] * c) * run : 0) - P.y; s.l = Math.hypot(x, y); s.gone = 0; if (s.l > 0.05) { s.dx = x / s.l; s.dy = y / s.l; P.face = Math.atan2(y, x); } else s.l = 0; }
    if (n < 0) { P.face = s.f; return; }
    const t = s.t - OMNI.go[n], k = Math.min(1, t / OMNI.dash), far = s.l * (1 - (1 - k) ** 2); if (far > s.gone) { const x = P.x, y = P.y; pace(s.dx, s.dy, far - s.gone); s.gone = far; P.ox = (P.ox || 0) + x - P.x; P.oy = (P.oy || 0) + y - P.y; }
    if (n === 5 && t >= OMNI.turn) P.face = s.f;      // home: round to the way he began
  }
  function nextCut() {
    if (P.move === 'jump' || P.vz > 0) return 'attack_leap1';
    if (view3d && !view3d.armed()) return 'attack_draw';
    const s = P.lunge || P.move === 'walk' || P.move === 'run' ? 'run' : 'stand'; if (s !== cutS) { cutS = s; cutN = 0; } return `attack_${COMBO[s][cutN % COMBO[s].length]}`;
  }
  function didCut(mv) {
    const x = Math.cos(P.face), y = Math.sin(P.face); cutT = 1.5; P.step = P.lunge = P.iai = null; P.commit = 0;
    if (/leap/.test(mv)) { const big = mv === 'attack_leap2'; P.slam = { t: 0, big }; P.vz = big ? (Math.max(2.1, P.z + 0.4) - P.z) / (his() ? HANGS[1] : HIGH) + (his() ? 1.98 : 1.3) : (Math.max(1.7, P.z) - P.z) / (his() ? HANGS[0] : HANG) + (his() ? 1.62 : 1.08); P.jumped = true; }
    else if (mv === 'attack_heavy') { P.iai = { t: 0, x, y, gone: 0, f: P.face }; cutN = 0; }
    else if (mv !== 'attack_draw') cutN++;
    if (LUNGE[mv]) P.lunge = { t: 0, long: his() ? CHARGE[mv][0] : LUNGE[mv], lands: his() ? CHARGE[mv][1] : 0, x, y }; else if (/cut|draw/.test(mv)) P.commit = (his() && ROOTED[mv]) || 0.27;
    const s = (OWNSTEPS[P.c.id] || STEPS)[mv]; if (s && view3d) { P.step = { t: 0, a: s[0], b: s[1], x, y, gone: 0, far: Math.min((s[2] * P.c.size) / 1.9, view3d.room(x, y, his() ? NEAR.cut : undefined)) }; }
  }
  const tap = (b, fn) => { b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.classList.add('on'); fn(); }); b.addEventListener('click', (e) => { if (e.detail === 0) fn(); }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, () => b.classList.remove('on')); };
  // (the owner, 12 Dec 2026) the White Emissary's four shadows to choose from. (13 Dec 2026: "should appear around the 2nd attack button and smaller ... only appear if 2nd attack button is pressed and hold")
  // Held a moment, the four open in a curve round the button: the finger slides onto one and lets go, and that one is called; slid on past them, it aims, as it does from every button. A tap calls the last one
  // picked. `PICK`: how long it is held first (ms), how far the finger may stray meanwhile, where the four lie round the button (degrees, up from the right), and how far out they reach (points of the buttons' own measure)
  const shadesEl = $('dgShades'), PICK = { hold: 150, stray: 14, at: [76, 119, 162, 205], near: 22, far: 80, wide: 30 }; let shadesT = null, picked = null, pickT = 0, pickKey = false, keyT = 0; opt.shade = 0;
  const calls = () => armed && P.c.id === 'emissary', picks = () => calls() && !!shadesT && !!view3d && !view3d.shadeOut() && !view3d.allOut();
  function showShades() {
    const on = calls(); if (!on) shutPick(); skillEl.querySelector('.dg-spic').style.backgroundImage = ''; if (!on) return;
    import('/static/draft-shades.js?v=216').then(({ SHADES }) => {
      if (!shadesT) {
        shadesT = el('span', 'dg-shades-t'); shadesT.setAttribute('aria-live', 'polite'); shadesT.hidden = true; shadesEl.after(shadesT);
        SHADES.forEach((s, i) => { const b = el('span', 'dg-shade'), a = (PICK.at[i] * Math.PI) / 180; b.style.setProperty('--cx', (-Math.cos(a)).toFixed(3)); b.style.setProperty('--cy', Math.sin(a).toFixed(3)); b.dataset.name = s.name; b.dataset.can = s.can; b.style.backgroundImage = `url(/static/draft-shades/${s.id}.webp?v=1)`; shadesEl.append(b); });
      }
      if (calls()) choose(opt.shade);
    }).catch((err) => console.error(err));
  }
  function choose(i) { const l = [...shadesEl.children]; opt.shade = i; shadesT.replaceChildren(l[i].dataset.name, el('small')); shadesT.lastChild.textContent = l[i].dataset.can; l.forEach((b, n) => b.classList.toggle('on', n === i)); skillEl.querySelector('.dg-spic').style.backgroundImage = l[i].style.backgroundImage; }
  function openPick() { pickT = 0; if (!picks()) return; picked = { past: false }; shadesEl.hidden = shadesT.hidden = false; hear('ui_tap', { vol: 0.5 }); }
  function shutPick() { clearTimeout(pickT); pickT = 0; picked = null; shadesEl.hidden = true; if (shadesT) shadesT.hidden = true; }
  // the finger at (x, y) from the button's middle: on one of the four, on the button still (false: it waits), or past them (true: it aims)
  function pickAt(x, y) {
    const k = parseFloat(getComputedStyle(skillEl).width) / 50, d = Math.hypot(x, y) / k; if (d < PICK.near) return false; const a = (Math.atan2(-y, x) * 180) / Math.PI, off = PICK.at.map((b) => Math.abs(((a - b + 540) % 360) - 180)), i = off.indexOf(Math.min(...off));
    if (d > PICK.far || (off[i] > PICK.wide && d > 42)) { shutPick(); return true; } if (off[i] <= PICK.wide && i !== opt.shade) { choose(i); hear('ui_tap'); } return false;
  }
  let sending = null; function stepShades() { if (!calls() || !view3d) { if (sending) { sending = null; skillEl.classList.remove('send', 'swap'); powerEl.classList.remove('send', 'swap'); } return; } const k = view3d.shadeOut() ? view3d.shadeKind() : -1, s = k >= 0 ? `one${k}` : view3d.allOut() ? (view3d.canSwap() ? 'all2' : 'all') : ''; if (s === sending) return; sending = s; skillEl.classList.toggle('send', k === 0); skillEl.classList.toggle('swap', k === 2); powerEl.classList.toggle('swap', s === 'all2'); if (s) shutPick(); }
  function showArms() { skillEl.dataset.who = P.c.id; atkEl.dataset.does = reaps || P.orbs ? `skill-${P.c.id}` : hot() ? `beam-${P.c.id}` : P.c.id; showWait(); showSkill(); }
  function showSkill() { skillEl.classList.toggle('lit', skillGo > 0); const n = skillGo > 0 ? 0 : Math.ceil(skillIn); skillEl.classList.toggle('wait', n > 0); skillWait.hidden = n <= 0; if (n > 0) { skillWait.style.setProperty('--p', (1 - skillIn / Math.max(0.1, AGAIN())).toFixed(3)); if (skillWait.textContent !== String(n)) skillWait.textContent = n; } skillEl.setAttribute('aria-disabled', String(skillIn > 0)); }
  function showWait() { powerEl.classList.toggle('lit', powerGo > 0); const n = powerGo > 0 ? 0 : Math.ceil(powerIn); powerEl.classList.toggle('wait', n > 0); waitEl.hidden = n <= 0; if (n > 0) { waitEl.style.setProperty('--p', (1 - powerIn / Math.max(0.1, RELOAD())).toFixed(3)); if (waitEl.textContent !== String(n)) waitEl.textContent = n; } powerEl.setAttribute('aria-disabled', String(powerIn > 0)); }
  function setMode(v) { mode = v; showArms(); }
  // (release 126, the owner: "The attack button can be use to adjust camera or aim as well by pressed quick hold dragging ... After
  // releasd, there should be no delay") let go, it attacks, at once; dragged first, it turns the camera, so the aim. Past its edge the turn keeps on
  // (release 149, the owner: "each button can be use to execute attack and toggle aim. No need to click super or second skill just to switch") the super and the
  // second skill do it too, each its own; `grip` is the button held just now
  let powT = 0; const atk = { id: null, el: null, what: '', x: 0, y: 0, far: 0, px: 0, py: 0, dx: 0, dy: 0, no: false, k: 1 }, SLACK = 6;
  // (the owner, 13 Dec 2026: "When press holding any attack button for may be aiming - dragging it upwards cancels it from being casted") while a button aims, a cross shows over it: dragged up to there and let go,
  // nothing happens; dragged back down it is armed again. ("Further up as other attack button shows additional selection buttons") The super and the second skill have it, over the
  // four shadows to choose from: how far over the button's middle it is (points of the buttons' own measure), from how much under it on it counts, and where it is armed again
  // (the owner, 14 Dec 2026: "Also add drag to cancel for basic attack just like the 2nd and super") the basic attack too, its cross clear of the super's button; a cut held ready (P.poise) is put away with it
  const DROP = { basic: 130, skill: 138, power: 118, on: 30, off: 44, from: 14 }, dropEl = el('div', 'dg-drop'); dropEl.hidden = true; dropEl.setAttribute('aria-hidden', 'true'); dropEl.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg><span>Cancel</span>'; root.append(dropEl);
  function showDrop(on) {
    const show = on && atk.id != null && !!DROP[atk.what] && !atk.spent && !P.down && atk.far >= DROP.from;      /* ("X only appears when the attack button is being dragged": a finger that only rests on it, or opens the four shadows, strays less than `from`) */ if (!show) { if (!dropEl.hidden) { dropEl.hidden = true; dropEl.classList.remove('on'); } return; }
    if (dropEl.hidden) { dropEl.hidden = false; dropEl.style.setProperty('--k', `${atk.k}px`); } dropEl.style.left = `${atk.mx}px`; dropEl.style.top = `${Math.max(34, atk.my - DROP[atk.what] * atk.k)}px`; if (dropEl.classList.contains('on') !== atk.no) { dropEl.classList.toggle('on', atk.no); if (atk.el) atk.el.classList.toggle('no', atk.no); hear('ui_tap', { vol: 0.5 }); }
  }
  // the same cross while Flicker is aimed (static/draft-spells.js): it can go any way, so only the cross itself counts, and upright it is over the buttons that stand there
  function crossAt(b, x, y) {
    if (!b) { dropEl.hidden = true; dropEl.classList.remove('on'); return false; } const was = !dropEl.hidden && dropEl.classList.contains('on'); if (dropEl.hidden) { const r = b.getBoundingClientRect(), k = (parseFloat(getComputedStyle(b).width) || 40) / 40, [cx, cy] = onDg(r.left + r.width / 2, r.top + r.height / 2); dropEl.hidden = false; dropEl.style.setProperty('--k', `${k}px`); crossAt.at = [cx, Math.max(34, cy - (VH > VW ? 172 : 112) * k), k]; dropEl.style.left = `${cx}px`; dropEl.style.top = `${crossAt.at[1]}px`; }
    const [cx, cy, k] = crossAt.at, on = Math.hypot(x - cx, y - cy) < (was ? 42 : 30) * k; if (on !== was) { dropEl.classList.toggle('on', on); hear('ui_tap', { vol: 0.5 }); } return on;
  }
  const back1 = (what) => (what === 'power' ? powerIn <= 0 : what === 'skill' ? skillIn <= 0 && !!SKILLS[P.c.id] && !P.charge : true), ready1 = (what) => back1(what) && !shutYet(what) && (!mana || what === 'basic' || mana.can(what));
  // (release 164, the owner: "it shouldn't hit the front screen but whatever he's facing, apply the same logic for the rest of his moves") the samurai's
  // cuts go the way he faces (release 165, the owner: "still attacking the front of the screen when i'm rotating the camera using the attack joystick ... it releases
  // on character or movement stick front"): turning the view with the button doesn't turn him; only his super goes to the mark
  // (the owner, 13 Dec 2026) her shadow is out already: the button once more does what that one can (draft-shades.js): the Spearman is sent to where she aims, she and the Warlock change places; the other two need
  // nothing. In her super the super's button does both: tapped, they change places; held and let go (`long`), the Spearman goes to the mark
  let swapped = 0; const LONG = 260;
  function special(what, long) {
    if (P.down) return true;
    if (P.c.id !== 'emissary' || !view3d) return false; const all = view3d.allOut(), one = view3d.shadeOut(); if (what === 'skill' ? !all && !one : !all) return false; if (what === 'skill' && all) return true;
    const k = all ? (long ? 0 : 2) : view3d.shadeKind(); if (k === 0) { if (view3d.sendShade()) hear('ui_tap'); }
    else if (k === 2 && !P.warp && !P.down && !(P.stun > 0) && performance.now() - swapped > 800) { const x = P.x, y = P.y, to = view3d.swapShade(); if (to) { swapped = performance.now(); P.warp = { x0: x, y0: y, x1: to.x, y1: to.y, t: 0, face: P.face }; if (net) net.emote('swap'); } }
    return true;
  }
  function ask(what, long) { if (P.down) return; if (P.omni) { if (what === 'skill') stopOmni(); return; } if (what !== 'basic' && special(what, long)) { if (war) war.act(); return; } if (shutYet(what)) { if (armed) levels.why(); return; } if (!ready1(what) || (hopped && askFor > 0)) { if (armed && back1(what) && !ready1(what)) mana.short(); return; } if (war) war.act(); mode = what; askFor = 0.8; }
  function aims(el, what) {
    const leans = (x, y) => { el.style.setProperty('--ax', `${x.toFixed(1)}px`); el.style.setProperty('--ay', `${y.toFixed(1)}px`); el.style.transform = x || y ? `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)` : ''; };
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); if (what === 'skill' && P.omni) { stopOmni(); return; } if (atk.id != null) return; try { el.setPointerCapture(e.pointerId); } catch (_) { /* gone already */ } const [qx, qy] = onDg(e.clientX, e.clientY); if (what === 'power') { clearTimeout(powT); powT = setTimeout(() => powerEl.classList.toggle('send', !!view3d && view3d.allOut() && view3d.canSend()), LONG); } Object.assign(atk, { t0: performance.now(), held: 0, spent: false, id: e.pointerId, el, what, x: qx, y: qy, px: qx, py: qy, far: 0, dx: 0, dy: 0, no: false, shade: opt.shade, k: (parseFloat(getComputedStyle(el).width) || 50) / (what === 'basic' || what === 'look' ? 80 : 50) }); { const r = el.getBoundingClientRect(); [atk.mx, atk.my] = onDg(r.left + r.width / 2, r.top + r.height / 2); } el.classList.add('on'); if (what === 'skill') { clearTimeout(pickT); pickT = picks() ? setTimeout(openPick, PICK.hold) : 0; } });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== atk.id || atk.el !== el) return;
      const [qx, qy] = onDg(e.clientX, e.clientY), dx = qx - atk.px, dy = qy - atk.py; atk.px = qx; atk.py = qy; atk.dx = qx - atk.x; atk.dy = qy - atk.y; atk.far = Math.max(atk.far, Math.hypot(atk.dx, atk.dy));
      if (what === 'skill' && pickT) { if (atk.far < PICK.stray) return; clearTimeout(pickT); pickT = 0; }      // (moved off at once: it aims)
      if (what === 'skill' && picked) { showDrop(true); const r = el.getBoundingClientRect(), [mx, my] = onDg(r.left + r.width / 2, r.top + r.height / 2); if (!pickAt(qx - mx, qy - my)) return; atk.x = qx; atk.y = qy; atk.dx = atk.dy = 0; if (Math.abs(qx - atk.mx) > 62 * atk.k || qy > atk.my) return; }
      if (atk.far < SLACK) return;
      el.classList.remove('on'); el.classList.add('aim'); atk.no = !!DROP[what] && !atk.spent && Math.max(34, atk.my - DROP[what] * atk.k) + (atk.no ? DROP.off : DROP.on) * atk.k > qy && Math.abs(qx - atk.mx) < 62 * atk.k; showDrop(true); if (view3d && !atk.no) view3d.look(dx, dy);
      const d = Math.hypot(atk.dx, atk.dy) || 1, m = Math.min(16, d * 0.35) / d; leans(atk.dx * m, atk.dy * m);
    });
    const up = (e) => { if (e.pointerId !== atk.id || atk.el !== el) return; const no = atk.no; atk.no = false; atk.id = null; atk.el = null; atk.what = ''; showDrop(false); el.classList.remove('on', 'aim', 'no'); leans(0, 0); if (what === 'power') { clearTimeout(powT); powerEl.classList.remove('send'); } const chose = what === 'skill' && !!picked; if (what === 'skill') shutPick(); if (no) { if (what === 'skill' && shadesT && opt.shade !== atk.shade) choose(atk.shade); askFor = letGo = 0; dragged = false; stepAttack(0); } else if (e.type === 'pointerup' && !atk.spent && what !== 'look') { if (what === 'basic' && cuts && (P.poise || (atk.held >= HOLD && atk.far < STILL))) letGo = 0.6; else { if (what !== 'basic') dragged = !chose && atk.far >= SLACK; ask(what, atk.far >= SLACK || performance.now() - atk.t0 > LONG); } stepAttack(0); } };
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, up);
    el.addEventListener('click', (e) => { if (e.detail === 0 && what !== 'look') { dragged = false; ask(what); } });
  }
  // (release 170, the owner: "add a button where basic attack is sitting and it will serve as the controller for the camera") the lobby's: held and dragged, it turns the view
  const lookEl = $('dgLook'); aims(lookEl, 'look'); lookEl.addEventListener('contextmenu', (e) => e.preventDefault()); lookEl.addEventListener('touchend', (e) => { if (e.cancelable && !zoomed()) e.preventDefault(); }, { passive: false });
  aims(atkEl, 'basic'); aims(powerEl, 'power'); aims(skillEl, 'skill');
  function stepAim(dt) { if (atk.spent && !dropEl.hidden) { atk.no = false; showDrop(false); } if (atk.id == null || atk.no || !view3d || atk.far < SLACK || (atk.what === 'skill' && (picked || pickT))) return; const d = Math.hypot(atk.dx, atk.dy), over = Math.min(1, (d - 46) / 40); if (over > 0) view3d.look((atk.dx / d) * over * 260 * dt, (atk.dy / d) * over * 150 * dt); }
  // each moment: whoever attacks can walk, run and jump on at once (release 120), and attack in the air (release 121)
  function stepAttack(dt) {
    stepAim(dt); stepVolt(dt);
    { const r = P.c.id === 'reaper' && !!view3d && view3d.reaping() > 0; if (r !== reaps) { reaps = r; showArms(); } }
    // (releases 154 and 155, the owner: "1 heavy attack ... used when I hold the attack button ... even when i'm moving the joystick"; "hold it indefinitely and will happen only when i release it")
    // held still a moment he waits with his hand on the handle, for as long as it is held (he can walk and run, and turn the view); let go, he strikes
    { const held = cuts && atk.id != null && atk.what === 'basic' && !atk.spent && view3d && !P.down, down = !(P.z > 0) && !(P.vz > 0) && !P.slam, able = !(P.busy > 0) && !(P.stun > 0) && down; letGo = Math.max(0, letGo - dt);
      if (held && atk.far < STILL) atk.held += dt;
      if (held && !P.poise && atk.held >= HOLD && atk.far < STILL && able && view3d.attack('attack_poise', true)) { P.poise = true; if (war) war.act(); askFor = 0; P.step = P.lunge = null; P.commit = 0; if (net) net.emote('attack_poise'); }
      if (letGo > 0 && able && cuts && view3d) { const s = view3d.attack('attack_heavy', true); if (s) { letGo = 0; P.poise = false; askFor = 0; P.busy = s; didCut('attack_heavy'); if (net) net.emote('attack_heavy'); } }
      if (P.poise && !(letGo > 0) && (!held || P.stun > 0)) { P.poise = false; if (P.stun > 0) atk.spent = true; if (view3d) view3d.calm(); if (net) net.emote('neutral'); } }
    // and in the air, held, the heavy one out of a jump
    if (cuts && !P.down && atk.id != null && atk.what === 'basic' && !atk.spent && atk.far < STILL && (P.z > 0 || P.vz > 0) && atk.held >= HELD && !(P.busy > 0) && !P.slam && !(P.stun > 0) && view3d) { const s = view3d.attack('attack_leap2', true); if (s) { atk.spent = true; P.poise = false; askFor = 0; P.busy = s; didCut('attack_leap2'); if (net) net.emote('attack_leap2'); } }
    rest = Math.max(0, rest - dt); if ((idle += dt) > 1.2) basics = 0; atkEl.classList.toggle('rest', long && rest > 0 && !reaps);
    if (askFor > 0) {
      const sup = mode === 'power', two = mode === 'skill', list = reaps ? REAPS : P.orbs ? [`attack_orb${5 - P.orbs}`] : P.charge ? ['attack_zap'] : BASIC[P.c.id] || ['attack_palm'];
      askFor -= dt; const mv = sup ? (powerIn > 0 ? '' : 'attack_power') : two ? (skillIn > 0 ? '' : SKILLS[P.c.id] || '') : cuts ? nextCut() : list[cutN % list.length];
      const plain = !sup && !two && !cuts && !reaps; if (!armed || !mv) askFor = 0; else if (plain && rest > 0 && !P.orbs && !P.charge) { /* resting */ }
      else if (P.slam && !sup) { /* (release 151) on his way down already: after the landing */ }
      else if (!(P.busy > 0) && view3d && !(/^attack_(pounce|omni|string|grow)$/.test(mv) && (P.z > 0 || P.vz > 0))) { if (sup && cuts && !hopped && !(P.z > 0) && !(P.vz > 0) && view3d.near(HOP.near) && !view3d.outOfReach() && view3d.attack('attack_hop')) { hopped = true; askFor = 1; P.busy = HOP.long; P.step = P.lunge = P.iai = null; P.hop = { t: 0, f: P.face, gone: 0 }; if (net) net.emote('attack_hop'); } else { const s = view3d.attack(mv, cuts && !sup && !(mv === 'attack_omni' && dragged)); hopped = false; if (s) { askFor = 0; P.busy = s; if (mana && (sup || two)) mana.pay(sup ? 'power' : 'skill'); if (sup) { powerIn = RELOAD(); powerGo = GOES.power[P.c.id] || s; if (P.c.id === 'ray') { P.charge = { t: 0 }; P.orbs = 0; } coolT = Date.now(); cutN = 0; setMode('basic'); if (cuts) { P.step = P.lunge = null; P.commit = 0.74; } } else if (mv === 'attack_omni') { startOmni(); setMode('basic'); } else if (two) { skillIn = AGAIN(); skillGo = mv === 'attack_pounce' || mv === 'attack_call' || mv === 'attack_orbs' ? Infinity : GOES.skill[P.c.id] || s; coolT = Date.now(); if (mv === 'attack_orbs') { P.orbs = 4; P.orbT = RAY.orbs; } if (mv === 'attack_string') { const q = view3d.person().prey; P.cast = { t: s - 0.1, at: q ? q.e : null }; } cutN = 1; cutT = 1.5; if (mv === 'attack_pounce') P.pounce = { t: 0, gone: false, to: view3d.leapTo() }; setMode('basic'); } else if (cuts) didCut(mv); else { cutN = (cutN + 1) % list.length; cutT = 1.5; } if (CASTSTEPS[mv] && P.c.id === 'ray' && !(P.z > 0) && !(P.vz > 0) && (P.move === 'stand' || /orb[34]$/.test(mv))) { if (/orb[34]$/.test(mv)) P.commit = 0.5; const w = CASTSTEPS[mv], x = Math.cos(P.face), y = Math.sin(P.face); P.step = { t: 0, a: w[0], b: w[1], x, y, gone: 0, far: Math.min((w[2] * P.c.size) / 1.85, view3d.room(x, y)) }; } if (/^attack_orb\d/.test(mv)) { P.orbs--; P.orbT = RAY.orbs; if (!P.orbs) showArms(); } else if (plain && mv !== 'attack_zap') { idle = 0; rest = s + EACH_REST / (view3d.fury() * (STATS ? STATS.quick(P.c.id, mv) : 1)); long = false; } if (net) net.emote(mv + view3d.tag(mv)); } } }
    } else hopped = false;
    if (cutT > 0 && (cutT -= dt) <= 0) cutN = 0;      // (left too long, they begin again)
    if (P.busy > 0) P.busy -= dt;
    if (skillGo === Infinity && !(view3d && view3d.shadeOut()) && !P.pounce && !P.claw && !P.orbs && !(P.busy > 0)) { skillGo = 0; coolT = Date.now(); showSkill(); }      // down again
  }
  // (release 123, the owner) Heal: over five seconds, back comes 30 % of the health that is gone; a hit stops it. Ready again after 30 seconds
  const healEl = $('dgHeal'), healWait = $('dgHealWait'), HEAL_AGAIN = () => T('rule.healwait', 30), HEAL_LONG = () => Math.max(0.2, T('rule.healsecs', 5)), HEAL_PART = () => T('rule.heal', 30) / 100; let healIn = 0;
  P.healing = null;
  function startHeal() {
    if (inLobby() || P.poise || P.omni || P.stun > 0 || healIn > 0 || P.down || P.hp <= 0 || P.hp >= FULL || !view3d || worldLoading) return;
    const part = (FULL - P.hp) * HEAL_PART(); P.healing = { left: part, rate: part / HEAL_LONG() }; healIn = HEAL_AGAIN(); view3d.heal(HEAL_LONG()); hear('power_ready', { vol: 0.7, rate: 0.8 }); if (net) net.emote('heal');
  }
  function stopHeal() { if (!P.healing) return; P.healing = null; if (view3d) view3d.heal(0); }
  function stepHeal(dt) {
    if (P.healing) { const h = P.healing, d = Math.min(h.left, h.rate * dt); P.hp = Math.min(FULL, P.hp + (shop ? shop.heals(d) : d)); h.left -= d; if (h.left <= 1e-6 || P.hp >= FULL) P.healing = null; }
    const n = P.healing ? 0 : Math.ceil(healIn); healEl.classList.toggle('lit', !!P.healing); healWait.hidden = n <= 0; healEl.classList.toggle('off', n <= 0 && !P.healing && P.hp >= FULL);
    if (n > 0) { healWait.style.setProperty('--p', (1 - healIn / Math.max(0.1, HEAL_AGAIN())).toFixed(3)); if (healWait.textContent !== String(n)) healWait.textContent = n; }
  }
  tap(healEl, startHeal);
  // (release 153, the owner: "make the cool down continue even if were away from the page") the waits go by the clock on the wall: in the menu, in another app, and off the page
  const COOL = 'draftCool'; let coolT = Date.now();
  try { const c = JSON.parse(localStorage.getItem(COOL) || 'null'), gone = c && Math.max(0, (coolT - c.t) / 1000), left = (v, most) => Math.max(0, Math.min(most, (+v || 0) - gone)); if (c && gone >= 0) { powerIn = left(c.p, RELOAD() + 7); skillIn = left(c.s, AGAIN() + 7); healIn = left(c.h, HEAL_AGAIN() + HEAL_LONG()); } } catch (_) { /* private browsing */ }
  const keepCool = () => { try { cooling(); localStorage.setItem(COOL, JSON.stringify({ t: coolT, p: powerIn + powerGo, s: P.omni ? AGAIN() : skillIn + (skillGo === Infinity ? 5 : skillGo), h: healIn + (P.healing ? P.healing.left / P.healing.rate : 0) })); } catch (_) { /* private browsing */ } };
  function cooling() {
    const now = Date.now(), d = Math.max(0, (now - coolT) / 1000), on = armed && $('dgMenu').hidden; coolT = now; healIn = Math.max(0, healIn - Math.max(0, d - (P.healing ? P.healing.left / P.healing.rate : 0)));
    if (powerIn > 0) { const u = Math.min(d, powerGo); powerGo -= u; powerIn = Math.max(0, powerIn - (d - u)); showWait(); if (powerIn <= 0 && on) hear('power_ready'); }
    if (skillIn > 0) { const u = Math.min(d, skillGo); if (skillGo !== Infinity) skillGo -= u; skillIn = Math.max(0, skillIn - (d - u)); showSkill(); if (skillIn <= 0 && on && SKILLS[P.c.id]) hear('power_ready', { vol: 0.6, rate: 1.15 }); }
  }
  addEventListener('pagehide', keepCool); document.addEventListener('visibilitychange', () => { if (document.hidden) keepCool(); });
  $('dgSelect').addEventListener('click', openMenu);
  for (const b of [jumpEl, healEl, atkEl, powerEl, skillEl, $('dgSelect')]) b.addEventListener('contextmenu', (e) => e.preventDefault());

  // ------------------------------------------------------------------ the player moves (map squares; 3D World turns the D-pad by its camera)
  const WALK = 3.2, RUN = 6.2, JUMP = 7.4, GRAV = 24, COIL = 0.1, high = () => Math.sqrt(Math.max(0.01, T(`c.${P.c.id}.jump`, 100) / 100));
  // the White Emissary does not jump: she lifts, hangs a moment and sinks, as high as a jump (1.1 m)
  const LIFT = { up: 5.4, grav: 13.2, ease: 8, sink: 2.9 };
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
  let STATS = null; const T = (k, own) => (STATS ? STATS.tune(k, own) : own); import('/static/draft-stats.js?v=232').then((m) => { STATS = m; for (const c of CHARS) m.apply(c.id, c.asset.stats); m.onTune((people) => { if (people) for (const c of CHARS) if (people[c.id]) c.asset.stats = people[c.id]; }); }).catch((err) => console.error(err));
  // Taurion grown (the owner, 12 Dec 2026: "His second attack is size became 1.8x larger and all his stats improves +1 each. He now have a larger hit mark"): one more of every stat while it lasts
  // (the owner, 13 Dec 2026) levels: how much every stat is above or below the character's own, in a battle; `lift`: somebody else's
  let mana = null; P.mp = 1;      // (the owner, 14 Dec 2026) static/draft-mana.js: what the second attack and the super cost, and how it comes back
  // (the owner, 14 Dec 2026) the shop and the battle spells: static/draft-shop.js, static/draft-spells.js; none of it in the lobby
  let shop = null, spells = null; const haste = (k) => (shop && !inLobby() ? shop.haste(k == null ? (net ? net.me() : 0) : k) : 1);
  let levels = null; const lvPlus = (k) => (levels && !inLobby() ? levels.plus(k) : 0);
  const plus = () => (view3d && view3d.big() ? 1 : 0) + lvPlus(), takes = (id, u) => { const t = STATS ? STATS.taken(id, u === P ? plus() - lvPlus() + STATS.hardy(lvPlus()) : typeof u === 'number' ? STATS.hardy(lvPlus(u)) : 0) : 1; return shop && !inLobby() && (u === P || typeof u === 'number') ? shop.frail(t, u === P ? undefined : u) : t; };
  const speedOf = (c, run) => STATS && STATS.STATS[c.id] ? STATS.pace(c.id) * c.size * 1.7 * (run ? 1.6264 * RUN_CAD : 0.7555 * WALK_CAD) : (c.model && c.stride ? 1.7 : SPEED_X) * (run ? (c.runStride ? c.runStride * RUN_CAD : RUN) : (c.stride ? c.stride * WALK_CAD : WALK));
  function stepCycle(e, dist, run, dt) {
    const c = e.c, st = (run ? c.runStride || c.stride : c.stride) * (e.grow || 1) * (run && c.id === 'ray' && e.fast ? 1 + (3.7 / 2.4 - 1) * e.fast : 1), list = (run ? c.run || c.walk : c.walk) || [0];
    e.cyc = (e.cyc || 0) + (st ? Math.min(dist / st, dt * (run ? (c.id === 'ray' ? 4.4 : 3.3) : 2.5)) : (dt * c.fps * (run ? 1.6 : 1)) / list.length);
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
    let [ix, iy] = inputVec(); P.stun = Math.max(0, (P.stun || 0) - dt * (shop ? 1 / shop.tough() : 1)); if (spells && !inLobby()) { P.pure = spells.steady(); if (P.pure) { P.stun = 0; P.haul = P.push = null; } if (spells.light()) P.slow = P.caught = P.drag = P.chill = 0; } if (shop && shop.frozen() > 0 && !inLobby()) { P.stun = Math.max(P.stun, shop.frozen()); P.haul = P.push = P.leap = null; P.slow = P.caught = P.drag = P.chill = 0; jumpQueued = false; } if (P.down) { ix = iy = 0; jumpQueued = false; askFor = letGo = 0; P.stun = 0; P.busy = 0.1; }      // (the owner, 13 Dec 2026) fallen: the body stays there; only the view can be turned
    if (P.stun > 0) { ix = iy = 0; jumpQueued = false; askFor = 0; P.busy = Math.max(P.busy, P.stun); P.slow = 0; }      // (release 149) stunned: nothing at all
    stepAttack(dt);
    if (view3d) [ix, iy] = view3d.toWorld(ix, iy);
    // (release 121) a jump with the stick pushed is a leap: on that way until the ground, even with the stick let go
    let sp = speedOf(P.c, runOn()) * (hot() ? RAY.fast : 1); if (STATS && plus()) sp *= STATS.pace(P.c.id, plus()) / STATS.pace(P.c.id); if (shop && spells && !inLobby()) sp *= shop.pace() * spells.pace(); P.chill = Math.max(0, (P.chill || 0) - dt); if (P.chill > 0) sp *= 1 - (P.cold || 0); if (P.stun > 0 || P.pounce || P.c.id !== 'felis') P.coil = 0; if (P.coil > 0) sp *= 0.6;
    if (P.pounce && P.c.id !== 'felis') P.pounce = null;
    if (P.pounce) {
      const s = P.pounce, q = s.to.who; s.t += dt; jumpQueued = false; ix = iy = 0; let x = q ? q.x : s.to.x, y = q ? q.y : s.to.y, dx = x - P.x, dy = y - P.y, l = Math.hypot(dx, dy); if (q) { if (s.a == null || l > 1.1) s.a = Math.atan2(dy, dx); dx -= Math.cos(s.a) * SPRING.short; dy -= Math.sin(s.a) * SPRING.short; l = Math.hypot(dx, dy); } else if (l > 0.4) s.a = Math.atan2(dy, dx); if (s.a != null) P.face = s.a;      // straight at them, and facing them all the way
      if (!s.gone) { if (s.t >= SPRING.off) { s.gone = true; P.vz = SPRING.up; P.jumped = true; } }
      if (s.gone) { const up = P.floor + P.z - WORLD.heightAt(x, y), t = (P.vz + Math.sqrt(Math.max(0, P.vz * P.vz + 2 * GRAV * up))) / GRAV; P.leap = [l > 0.03 ? dx / l : 0, l > 0.03 ? dy / l : 0, l > 0.03 ? Math.min(Math.max(SPRING.fast, STATS ? STATS.reachOf('felis', 'second') * 1.1 : 0), l / Math.max(dt, t)) : 0]; }
    }
    // (release 154) the samurai: a cut is made with the whole of him. Standing, his feet are in it until the blade has gone by; running, it is a lunge that carries on the way he was going;
    // the heavy attack goes where he aimed; neither goes through whoever is in front of him
    const swift = (STATS ? STATS.quick(P.c.id) : 1) * haste(); const pace = (x, y, d) => { const n = Math.max(1, Math.ceil(d / 0.08)); for (let i = 0; i < n; i++) settle(P.x + (x * d) / n, P.y + (y * d) / n); };
    if (!/^(russguy|taurion)$/.test(P.c.id) || P.stun > 0) { P.lunge = P.iai = null; if (P.c.id !== 'ray' || P.stun > 0) P.commit = 0; }      // (release 166) Taurion cuts as the samurai does
    if (P.omni) { if (P.c.id !== 'russguy' || P.stun > 0 || P.hp <= 0 || inLobby()) endOmni(true); else { jumpQueued = false; ix = iy = 0; stepOmni(dt, pace); } }
    if (P.ox || P.oy) { const k = Math.exp(-dt / 0.07); const l = Math.hypot(P.ox, P.oy) * k, most = Math.min(0.8, 0.14 + 0.5 * dgEl.clientWidth / Math.max(1, dgEl.clientHeight)), m = l < 0.004 ? 0 : k * Math.min(1, most / l); P.ox *= m; P.oy *= m; }      // (the view comes after him over a moment, rather than with a jerk)
    if (P.hop) { const s = P.hop; s.t += dt; jumpQueued = false; ix = iy = 0; P.face = s.f; const k = Math.max(0, Math.min(1, (s.t - HOP.go) / (HOP.stop - HOP.go))), far = HOP.far * (1 - (1 - k) ** 1.6); if (far > s.gone) { pace(-Math.cos(s.f), -Math.sin(s.f), far - s.gone); s.gone = far; } if (s.t >= HOP.long || P.stun > 0 || P.c.id !== 'russguy') P.hop = null; }
    if (P.iai) {
      const s = P.iai, I = IAIS[P.c.id] || IAI; s.t += dt * swift; jumpQueued = false; if (s.t < I.go) { if (ix || iy) pace(ix, iy, sp * (his() ? 0 : 0.22) * dt); ix = iy = 0; P.face = s.f; }
      else if (s.t < I.free) { if (s.far == null) s.far = Math.min(I.far, Math.max(0, (view3d ? view3d.room(s.x, s.y, his() ? NEAR.heavy : undefined) : 9) - 0.1)); const k = Math.min(1, (s.t - I.go) / (I.stop - I.go)), far = s.far * (1 - (1 - k) ** 2); if (far > s.gone) pace(s.x, s.y, far - s.gone); s.gone = Math.max(s.gone, far); ix = iy = 0; P.face = s.f; } else P.iai = null;
    } else if (P.lunge) {
      const s = P.lunge; s.t += dt * swift; if (jumpQueued || s.t >= s.long || P.z > 0) P.lunge = null;
      else { if (ix || iy) { const m = Math.hypot(ix, iy); s.x = ix / m; s.y = iy / m; } P.face = Math.atan2(s.y, s.x); pace(s.x, s.y, Math.min(sp * (s.lands ? (s.t < 0.1 ? 0.55 : s.t < s.lands ? 1.35 : 0) : s.t < 0.1 ? 0.85 : s.t < 0.25 ? 1.8 : 0.6) * dt, view3d ? view3d.room(s.x, s.y, his() ? NEAR.dash : undefined) : 9)); ix = iy = 0; }
    } else if (P.commit > 0) { P.commit -= dt * swift; if (jumpQueued || P.z > 0) P.commit = 0; else { if ((ix || iy) && !P.step) pace(ix, iy, sp * (his() ? 0 : 0.25) * dt); ix = iy = 0; } }
    if (P.claw) { const c = P.claw; c.t -= dt; jumpQueued = false; ix = iy = 0; P.face = Math.atan2(c.e.y - P.y, c.e.x - P.x); if (c.t <= 0 || P.c.id !== 'felis') P.claw = null; }
    if (P.jumped && (P.z > 0 || P.vz > 0)) { const v = runOn() ? Math.max(sp * 1.15, 7) : Math.max(sp, 4.4); if (ix || iy) { const m = Math.hypot(ix, iy); P.leap = [ix / m, iy / m, v]; } if (P.leap) { ix = P.leap[0]; iy = P.leap[1]; sp = P.leap[2]; } } else { P.jumped = false; P.leap = null; if (P.pounce && P.pounce.gone) { P.pounce = null; const c = view3d && P.c.id === 'felis' && view3d.claw(); if (c) { P.claw = c; P.busy = c.t + 0.1; if (net) net.emote('attack_scratch'); } } }
    // (the owner, 12 Dec 2026) Yuna's string: she stands fast while it is in her hands, facing whoever is on it
    if (P.cast) { const s = P.cast; s.t -= dt; if (s.t <= 0 || P.c.id !== 'yuna' || P.stun > 0 || P.down) P.cast = null; else { jumpQueued = false; ix = iy = 0; if (s.at) P.face = Math.atan2(s.at.y - P.y, s.at.x - P.x); } }
    P.heavy = Math.max(0, (P.heavy || 0) - dt); if (P.heavy > 0) sp *= 0.12;      // (release 151) how hard he has come down
    if (P.step) { const s = P.step; if (ix || iy || P.z > 0 || P.stun > 0) P.step = null; else { s.t += dt * swift; const k = Math.max(0, Math.min(1, (s.t - s.a) / (s.b - s.a))), far = s.far * k * k * (3 - 2 * k), d = far - s.gone; s.gone = far; if (d > 0) settle(P.x + s.x * d, P.y + s.y * d); if (k >= 1) P.step = null; } }      // (release 151) the step into a cut
    P.slow = Math.max(0, (P.slow || 0) - dt * (shop ? 1 / shop.tough() : 1)); P.caught = Math.max(0, (P.caught || 0) - dt); if (P.caught > 0) sp *= P.left || 0.5; else if (P.slow > 0) sp *= STATS ? STATS.SLOWED : 1;                     // (release 126) held back
    P.drag = Math.max(0, (P.drag || 0) - dt); if (P.drag > 0) sp *= Math.min(1, P.dragTo / (P.caught > 0 ? P.left || 0.5 : P.slow > 0 && STATS ? STATS.SLOWED : 1));      // by Yuna's angel: a fifth of it left, whatever else holds them
    if (P.push) { const k = 1 - Math.exp(-7 * dt), mx = P.push[0] * k, my = P.push[1] * k, n = Math.max(1, Math.ceil(Math.hypot(mx, my) / 0.08)); for (let i = 0; i < n; i++) settle(P.x + mx / n, P.y + my / n); P.push[0] -= mx; P.push[1] -= my; if (Math.hypot(...P.push) < 0.03) P.push = null; }      // (release 134) thrown back
    // on Yuna's string (static/draft-3d.js hauls): along the way worked out there, stumbling after it, facing her
    const hauled = !!P.haul && P.haul.t < P.haul.go; if (P.haul) { const s = P.haul, ox = P.x, oy = P.y; s.t += dt; const k = Math.min(1, s.t / s.go), e = k * k * (3 - 2 * k), w = s.way; pace(w.x0 + (w.x1 - w.x0) * e - P.x, w.y0 + (w.y1 - w.y0) * e - P.y, 1); if (Math.hypot(w.x1 - w.x0, w.y1 - w.y0) > 0.05) P.face = Math.atan2(w.y1 - w.y0, w.x1 - w.x0); s.v = Math.hypot(P.x - ox, P.y - oy); stepCycle(P, Math.min(s.v, 9 * dt), true, dt); s.v /= Math.max(dt, 1e-3); ix = iy = 0; if (k >= 1) P.haul = null; }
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
    if (P.coil > 0) { P.coil -= dt; if (P.coil <= 0) { P.coil = 0; if (P.z <= 0) { P.vz = JUMP * high(); P.jumped = true; hear('jump'); } } }
    else if (jumpQueued && P.z <= 0) { if (P.c.id === 'felis') P.coil = COIL; else { P.vz = (P.c.id === 'emissary' ? LIFT.up : JUMP) * high(); P.jumped = true; } }
    jumpQueued = false;
    if (P.slam) {      // (release 151) a leap: he hangs while the sword goes back, then comes down with the blade
      const s = P.slam; s.t += dt; if (s.t < (his() ? HANGS[s.big ? 1 : 0] : s.big ? HIGH : HANG)) P.vz += GRAV * 0.7 * dt; else if (!s.fall) { s.fall = Math.max(10, Math.min(34, P.z / 0.085)); } if (s.fall) P.vz = -s.fall + GRAV * dt;
      if (P.z <= 0 && s.t > 0.05) { P.heavy = s.big ? 0.46 : 0.42; P.slam = null; P.vz = 0; }
    }
    if (P.z > 0 || P.vz > 0) { if (P.c.id === 'emissary' && !P.push) P.vz = Math.max(-LIFT.sink, P.vz - (P.vz > 0 ? LIFT.grav : LIFT.ease) * dt); else P.vz -= GRAV * dt; P.z = Math.max(0, P.z + P.vz * dt); if (P.z === 0) P.vz = 0; }
    P.lag *= Math.exp(-dt * 16); P.up = P.floor + P.z + P.lag + (P.lift || 0);      // (lift: how high a titan holds them)
    P.move = P.z > 0 || P.coil > 0 ? 'jump' : hauled && P.haul && P.haul.v > 0.6 ? 'run' : moving ? (runOn() ? 'run' : 'walk') : 'stand';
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
  // (the owner, 14 Dec 2026: "maybe instead of per character make it per stat ... So it would be easier to compare") everything the admins can set, a list for each stat with everybody in it: static/draft-adjust.js
  let ADJ = null; const adjusting = () => (ADJ ? Promise.resolve(ADJ) : import('/static/draft-adjust.js?v=213').then((m) => (ADJ = m)));
  function showAdjust() {
    const ch = $('dgChars'); if (ADJ && ADJ.unsaved(ch)) return;      // (typed and not saved yet: it is still there when the menu is opened again)
    ch.textContent = ''; adjusting().then((m) => { if (!STATS || !adjusts() || ch.firstChild) return; m.compare(el, ch, { CHARS, STATS, portrait, cmOf, CM, MIN_CM, MAX_CM, kept: (c, j) => {
      const k = j.size / c.size; c.name = j.name; c.size = j.size; if (c.model) { c.stride *= k; c.runStride *= k; } c.asset.stats = j.stats || {}; STATS.apply(c.id, c.asset.stats); if (c === me) showWho(); if (view3d) view3d.refresh();
    } }); }).catch((err) => console.error(err));
  }
  // (the owner, 13 Dec 2026: "add an option for admin to switch to a different player while in the game") a photo tapped, and one plays on as them, where one stands
  function swap(c) {
    closeMenu(); if (c === me || !adjusts()) return; endOmni(); endVolt(); stopHeal(); closeEmos(); if (view3d) view3d.calm();
    Object.assign(P, { busy: 0, heavy: 0, poise: false, pounce: null, leap: null, step: null, lunge: null, iai: null, slam: null, hop: null, claw: null, cast: null, commit: 0, jumped: false, coil: 0 });
    skillGo = powerGo = skillIn = powerIn = 0; askFor = 0; hopped = false; mode = 'basic'; showArms(); if (net) net.emote('neutral'); pickChar(c);
  }
  function showPlay() {
    const box = $('dgPlay'), grid = el('div', 'dg-grid'); box.textContent = '';
    CHARS.forEach((c) => { const b = el('button', 'dg-card'); b.type = 'button'; b.dataset.id = c.id; b.setAttribute('aria-pressed', String(c === me)); b.append(portrait(c), el('span', null, c.name)); b.addEventListener('click', () => swap(c)); grid.append(b); }); box.append(grid);
  }
  // (the owner, 13 Dec 2026: "This admin menu should only be accessible by the admin and only available in casual game not in the custom games") release 176's characters too
  const adjusts = () => !!$('dgChars') && place === 'field';
  const tabTo = (k) => { document.querySelectorAll('.dg-tabs [role="tab"]').forEach((x) => x.setAttribute('aria-selected', String(x.dataset.tab === k))); document.querySelectorAll('.dg-panel').forEach((p) => { p.hidden = p.dataset.panel !== k; }); $('dgMenu').classList.toggle('adjusting', k === 'chars'); };
  function buildMenu() {
    if ($('dgChars')) { const on = adjusts(), tabs = document.querySelector('.dg-tabs'), now = document.querySelector('.dg-tabs [aria-selected="true"]'); tabs.hidden = !on; if (on) { showAdjust(); showPlay(); } else { $('dgChars').textContent = $('dgPlay').textContent = ''; } tabTo(on ? (now && !tabs.dataset.off ? now.dataset.tab : 'chars') : 'opts'); if (on) delete tabs.dataset.off; else tabs.dataset.off = '1'; }
    const op = $('dgOpts'); op.textContent = '';
    const row = (label, s) => { const r = el('div', 'dg-opt'); r.append(el('b', null, label), s); op.append(r); };
    row('Sound', seg([[true, 'On'], [false, 'Off']], () => opt.sound, (v) => { opt.sound = v; if (sound) sound.changed(); }));      // (release 118)
    row('Last Hit Mark', seg([['on', 'On'], ['off', 'Off']], () => opt.lasthit, (v) => { opt.lasthit = v; }));      // (a bright edge on a creep that the next basic hit finishes)
    row('Grid', seg([[true, 'On'], [false, 'Off']], () => opt.grid, (v) => { opt.grid = v; if (view3d) view3d.refresh(); }));
    // (release 89) no "Indoor View" choice any more: indoors there is one fixed room camera (the cut-away showed the outside)
    row('Screen', seg([['landscape', 'Landscape'], ['portrait', 'Portrait']], () => opt.screen, (v) => { opt.screen = v; resize(); }));      // (release 156)
    row('Camera Speed', seg([[0.6, 'Slow'], [1, 'Normal'], [1.5, 'Fast']], () => (opt.camSens > 1.3 ? 1.5 : opt.camSens < 0.8 ? 0.6 : 1), (v) => { opt.camSens = v; }));        // (release 82) turning speed, drag and Q/E
    if (!inLobby()) { if (surrender) op.prepend(surrender.row()); return; }      // (13 Dec 2026, the owner) out of a battle only by surrendering: static/draft-surrender.js
    const back = el('a', 'dg-back', 'Back To Arcade'); back.href = '/arcade'; op.append(back);
    const out = el('form'); out.method = 'post'; out.action = '/signout'; const ob = el('button', 'dg-back', 'Sign Out'); ob.type = 'submit'; ob.style.border = '0'; out.append(ob); op.append(out);      // (release 174)
  }
  function openMenu() { if (inLobby() && ui) { ui.mine(); return; } openOld(); }
  function openOld() { buildMenu(); $('dgMenu').hidden = false; keys.clear(); pad.x = pad.y = 0; padId = null; knob = [0, 0]; drawPad(); $('dgDone').focus(); }
  function closeMenu() { $('dgMenu').hidden = true; }
  $('dgDone').addEventListener('click', closeMenu);
  $('dgMenu').addEventListener('click', (e) => { if (e.target === $('dgMenu')) closeMenu(); });
  document.querySelectorAll('.dg-tabs [role="tab"]').forEach((t) => t.addEventListener('click', () => tabTo(t.dataset.tab)));

  function pickChar(c) {
    me = c; P.c = c; P.mp = 1; keep(); $('dgFail').hidden = true;
    if (view3d) view3d.refresh();
  }
  // (release 101) the name at the top is the character on the screen; one that didn't load can be tried again
  // (release 104) a character that can move and feel gets the Emotions button: a picture for each, tapped to see it
  const FEELS = { neutral: 'Calm', smile: 'Smile', happy: 'Happy', laugh: 'Laugh', joytears: 'Happy Tears', proud: 'Proud', sad: 'Sad', crying: 'Crying', worried: 'Worried', scared: 'Scared', hurt: 'Ouch', lonely: 'Lonely', annoyed: 'Annoyed', angry: 'Angry', furious: 'Furious', determined: 'Determined', disgusted: 'Disgusted', jealous: 'Jealous', surprised: 'Surprised', shocked: 'Shocked', embarrassed: 'Embarrassed', thinking: 'Thinking', sleepy: 'Sleepy', wink: 'Wink' };
  const GREET_FACE = { wave: 'happy', bow: 'shut', cheer: 'laugh' };
  // which buttons there are: in the lobby only Jump and the one that turns the camera
  let canFight = false; const LOBBY_FAR = 4, LOBBY_AT = [28.6, 30.7];
  function arms() { armed = canFight && !inLobby(); atkEl.hidden = powerEl.hidden = !armed; skillEl.hidden = !armed || !SKILLS[P.c.id]; healEl.hidden = inLobby(); if (inLobby()) $('dgRetreat').hidden = true; if (inLobby()) $('dgSpell').hidden = true; lookEl.hidden = !inLobby(); showShades(); myBar.hidden = inLobby(); $('dgGreets').hidden = true; dgEl.classList.toggle('lobby', inLobby()); dgEl.classList.toggle('battle', !inLobby()); $('dgSelect').setAttribute('aria-label', inLobby() ? 'Profile' : 'Menu'); holdBack(!inLobby()); $('dgMode').textContent = inLobby() ? 'Game Lobby' : inMatch() ? (ui ? ui.label() : 'Match') : 'Casual Match'; }
  // (the owner, 14 Dec 2026: "the only way to leave an ingame is to surrender so there should be no back button") in a battle the arrow at the top is gone, and the phone's or the browser's own Back opens the Menu, where Surrender is
  let coming = false; const say1 = (t) => { if (ui) ui.tell(t); };
  let holding = false; function holdBack(on) { if (on === holding) return; holding = on; try { if (on) history.pushState({ battle: 1 }, ''); else if (history.state && history.state.battle) history.back(); } catch (_) { /* not allowed here */ } }
  addEventListener('popstate', () => { if (!holding) return; try { history.pushState({ battle: 1 }, ''); } catch (_) { /* not allowed here */ } if (!worldLoading && $('dgMenu').hidden) openOld(); });
  // to another place: the lobby or a game
  async function go(where) {
    if (!view3d || worldLoading || where === place) return; worldLoading = true; $('dgHint').hidden = true; const own = ui && ui.versus(); if (!own) { if (ui) ui.shut(); if (boot) boot.open(where === 'lobby' ? 'Game Lobby' : 'Casual Match', where === 'lobby' ? 'Opening The Lobby' : 'Loading The Arena'); } const far = (f, text) => { if (own) ui.far(f, text); else if (boot) boot.step(f, text || (where === 'lobby' ? 'Opening The Lobby' : 'Loading The Arena')); }; closeMenu();      /* (a match's loading screen stays until its time is up) */ opt.match = /^m/.test(where); closeEmos(); stopHeal(); if (war) war.quit();
    await new Promise((ok) => setTimeout(ok, 260)); try { await view3d.enter(where); } catch (err) { console.error(err); worldLoading = false; opt.match = inMatch(); if (boot) boot.close(); return; }
    endOmni(); endVolt(); P.ox = P.oy = 0; place = where; opt.lobby = inLobby(); const sp = inMatch() && ui ? ui.spot() : null, ring = sp && !sp.sides ? -Math.PI / 2 + (sp.i / Math.max(1, sp.of)) * Math.PI * 2 : 0;      // (release 172) a match: the two sides face one another; without sides, all in a ring
    const home = where === 'lobby' || (sp && !sp.sides) ? null : view3d.spot(sp ? sp.t : 0, sp ? sp.i : Math.floor(Math.random() * 5));      // (13 Dec 2026) each side sets out from its own base; the casual game's teams: onWar
    const a = where === 'lobby' ? LOBBY_AT : home || [WORLD.mid + 0.5 + Math.cos(ring) * 9, WORLD.mid + 2 + Math.sin(ring) * 9], f = home ? home[2] : !sp ? -Math.PI / 2 : Math.atan2(WORLD.mid + 2 - a[1], WORLD.mid + 0.5 - a[0]); Object.assign(P, { x: a[0], y: a[1], z: 0, vz: 0, face: f, move: 'stand', hp: FULL, mp: 1, down: false, busy: 0, stun: 0, slow: 0, caught: 0, heavy: 0, poise: false, warp: null, pounce: null, leap: null, push: null, step: null, lunge: null, iai: null, slam: null, hop: null, claw: null, cast: null, haul: null, drag: 0, jumped: false, dead: false, seized: false, laid: false, lift: 0, grow: 1, charge: null, beam: null, orbs: 0, commit: 0 });
    for (const x of tags.values()) x.remove(); tags.clear();
    askFor = 0; jumpQueued = false; keys.clear(); land(); view3d.cam.yaw = -Math.PI / 2 - f; view3d.cam.dist = where === 'lobby' ? LOBBY_FAR : 2.4; view3d.calm(); arms(); if (!inLobby() && !inMatch() && !enemy) startEnemy(); camp = 0; if (where === 'lobby') onAuto(0); if (net) { if (coming && where !== 'lobby') net.back(); coming = false; net.moved(); } if (where === 'field' && net && war) { const t0 = performance.now(); while (war.side() == null && performance.now() - t0 < 1500) await new Promise((ok) => setTimeout(ok, 40)); }      /* (which team: known before the screen opens) */ if (ui) ui.place(where);
    /* (the owner, 14 Dec 2026: "make sure that the arena is full ready") everybody in it, their pictures, and the game running smoothly: only then does the screen open */ far(0.6); await view3d.settled((f, text) => far(0.6 + 0.4 * f, text), { many: where !== 'lobby' && inMatch() && ui ? ui.many() : 1, most: inMatch() ? 40000 : 12000 }).catch((err) => console.error(err)); keys.clear(); jumpQueued = false; askFor = 0; worldLoading = false; if (boot && !own) boot.close(); if (more) more.where();
  }
  function onShow(c, greets, names, can, power) {
    document.querySelector('.dg-btns').classList.toggle('kaede', c.id === 'kaede'); document.querySelector('.dg-btns').classList.toggle('reaper', c.id === 'reaper'); document.querySelector('.dg-btns').classList.toggle('felis', c.id === 'felis'); P.pounce = null; document.querySelector('.dg-btns').classList.toggle('swords', c.id === 'russguy'); document.querySelector('.dg-btns').classList.toggle('sun', c.id === 'taurion'); document.querySelector('.dg-btns').classList.toggle('yuna', c.id === 'yuna'); document.querySelector('.dg-btns').classList.toggle('emissary', c.id === 'emissary'); document.querySelector('.dg-btns').classList.toggle('volt', c.id === 'ray'); P.orbs = 0; P.charge = P.beam = null; P.cast = null; powerGo = 0; if (skillGo) { skillGo = 0; showSkill(); } showWait(); { const b = $('dgEmo'), k = c.id === 'kaede'; b.classList.toggle('kaede', k); b.style.backgroundImage = !k && c.face ? `url(${c.face})` : ''; }      // (release 115) the buttons show the character
    // (release 125) the samurai has his own sword in his hand: three cuts that follow on from one another; (release 134) and his power
    cuts = power === 'cuts'; P.slam = P.hop = P.step = P.lunge = P.iai = null; P.commit = 0; P.poise = false; letGo = 0; canFight = !!power; arms(); cutN = 0; mode = 'basic'; showArms(); askFor = 0; P.busy = 0;
    showWho(); $('dgFail').hidden = true; greetKeys = greets || []; closeEmos();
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
  // (the owner, 13 Dec 2026: "instead of characters name, players in game name would appear. Characters name only if npc") whoever is played goes by the player's own name (the server's: src/game_profile.rs); the
  // character's stands there only until that has come. Nobody's characters (the practice enemy, the one to heal, the shadows, the titans) go by theirs
  let myName = ''; function showWho() { $('dgWho').textContent = $('dgIgn').textContent = myName || me.name; }
  function closeEmos() { $('dgEmos').hidden = true; $('dgEmo').setAttribute('aria-expanded', 'false'); }
  $('dgEmo').addEventListener('click', () => { const open = $('dgEmos').hidden; $('dgEmos').hidden = !open; $('dgEmo').setAttribute('aria-expanded', String(open)); $('dgEmo').blur(); });
  $('dgEmoDone').addEventListener('click', closeEmos);
  let greetKeys = [];
  // (release 108) everybody with the game open sees everybody else: their characters, their names, what they feel
  let net = null;
  // (the owner, 15 Dec 2026: "Lets say 45 sec of inactivity rather ai will take over"; src/draft_live.rs) how long nothing has been touched: a finger or a key held down isn't nothing, and neither is lying there, loading, or the lobby
  let auto = 0, touched = performance.now(), homed = false; const fingers = new Set(), untouched = () => { const t = performance.now(); if (P.down && !auto || worldLoading || inLobby() || fingers.size || keys.size || (war && war.ended())) touched = t; return Math.max(0, (t - touched) / 1000); };
  const autoEl = el('button', 'dg-auto'); autoEl.append(el('b', '', 'AI Is Playing For You'), el('span', '', 'Tap To Play')); autoEl.type = 'button'; autoEl.hidden = true; dgEl.append(autoEl);
  const awake = (e) => { touched = performance.now(); if (e.type === 'pointerdown' && e.pointerType !== 'mouse') fingers.add(e.pointerId); if (e.type === 'pointerup' || e.type === 'pointercancel') fingers.delete(e.pointerId); if (auto && net && (e.type === 'pointerdown' || e.type === 'keydown')) net.back(); };
  for (const ev of ['pointerdown', 'pointerup', 'pointercancel', 'pointermove', 'keydown', 'wheel']) addEventListener(ev, awake, { capture: true, passive: true }); document.addEventListener('visibilitychange', () => { fingers.clear(); touched = performance.now(); });
  function onAuto(v) {
    if (v === 1 && net) { net.back(); return; } if (!!v === !!auto) return; auto = v; autoEl.hidden = !v; dgEl.classList.toggle('auto', !!v); if (view3d) view3d.hideMe(!!v); if (!v) return;
    endOmni(true); endVolt(); stopHeal(); shutPick(); askFor = letGo = 0; jumpQueued = false; view3d.calm(); Object.assign(P, WHOLE(), { hp: P.hp });
  }
  // it is this player's again: as the AI leaves it
  function onBack(m) {
    onAuto(0); touched = performance.now(); if (inLobby()) return; Object.assign(P, WHOLE(), { x: m.x, y: m.y, face: m.f, hp: Math.max(1, m.h ?? FULL), mp: (m.mp ?? 100) / 100, hurtT: 0 }); P.ox = P.oy = 0; land(); homed = true;
    [skillIn, powerIn, healIn] = m.cd; powerGo = skillGo = 0; showSkill(); showWait(); if (m.down != null) { fallen(); P.backAt = performance.now() + Math.max(0.5, AWAY() - m.down / 1000) * 1000; }
  }
  // the game goes on before one's eyes: the view stays with the character
  function watchAuto() { const o = net && net.self(); if (!o) return; const e = o.e; P.x = e.x; P.y = e.y; P.face = e.face; P.move = 'stand'; P.floor = WORLD.heightAt(e.x, e.y); P.z = Math.max(0, e.z - P.floor); P.up = P.floor + P.z; P.hp = o.hp; P.mp = (o.mana ?? 100) / 100; }
  const tags = new Map();
  function emote(id) { if (P.busy > 0) return; if (view3d) view3d.greet(id); if (net) net.emote(id); }
  function startTogether() {
    import('/static/draft-net.js?v=228').then((m) => {
      net = m.startNet({ idle: untouched, waits: () => [skillIn + (skillGo === Infinity ? 0 : skillGo), powerIn + powerGo, healIn].map((v) => +Math.max(0, v || 0).toFixed(1)), onAuto, onMine: onBack, onGone: () => { onAuto(0); say1('You Were Away Too Long'); go('lobby'); }, shades: () => (view3d && !inLobby() ? view3d.shadeWire() : []), onShadeHurt: (i, d) => { if (view3d) view3d.shadeHurt(i, d); }, room: () => place, onChat: (l) => { if (ui) ui.chat(l); }, onNews: (n) => { if (n.name && n.name !== myName) { myName = n.name; showWho(); } if (n.back) coming = true; if (ui) ui.news(n); }, want: () => !!ui && ui.wants(), onTune: (v) => { if (STATS) STATS.heard(v); }, bits: () => (spells && !inLobby() ? spells.bits() | (shop ? shop.bits() | (shop.covered() ? 4 : 0) : 0) : 0), onMend: (d) => mendBy(d), onChill: (pct = 0, secs = 0) => { const c = Math.min(0.95, pct / 100); if (P.chill > 0 && P.cold > c) return; P.cold = c; P.chill = secs * (shop ? shop.tough() : 1); }, onCover: (much, secs) => { if (shop && !P.down && !inLobby()) { shop.cover(much, secs); hear('power_ready', { vol: 0.7, rate: 1.1 }); } }, onCrit: (k) => crit(k), onWar: (w, k) => { if (shop) shop.take(w && !inLobby() ? w.shop : null, k); if (w && w.lv && view3d && view3d.titans()) { view3d.titans().war(w.lv.t, w.lv.seed); } if (view3d && view3d.titans()) { view3d.titans().share((w && w.ti) || null, k); view3d.creeps().take(w); } if (levels) levels.take(w && w.lv, k); onWar(w, k); if (surrender) surrender.take(w && w.sur, k, !!w && w.won != null); }, quick: () => (!!war && war.quick()) || (!!view3d && !inLobby() && view3d.creeps().all().length > 0), ground: (x, y) => WORLD.heightAt(x, y), wild: () => (view3d && view3d.titans() ? view3d.titans().send() : {}), P, CHARS, stepCycle, onHurt: (d) => hurt(P, d, P.c.id), onPush: (x, y) => { if (inLobby()) return; const l = Math.hypot(x, y); if (l > 0) P.push = [(x / l) * Math.min(3, l), (y / l) * Math.min(3, l)]; }, onSlow: () => { if (inLobby()) return; const s = STATS ? STATS.slowing('reaper') : 3; P.slow = s; if (view3d) view3d.slowed(s); }, taken: takes, setPlace: (x, y) => { P.x = x; P.y = y; collide(P); land(); }, onCount: (n) => { $('dgOnline').hidden = !n; $('dgOnline').textContent = `${n + 1} Online`; } });
    }).catch((err) => console.error(err));
  }
  // (release 121) health: this player's own along the top; anybody else's over their head for a few seconds after a hit. The
  // target's and the enemy's come back by themselves; this player's own only with Heal (release 123), or all of it after the last
  // of it is gone (until the next patch, when that is the end of them)
  const FULL = 100, myBar = $('dgHealth'), aimEl = $('dgAim');
  P.hp = FULL; P.hurtT = 99; P.down = false;
  // (release 159, the owner) while Kurohime's scythe is out her defense is 30% higher: what reaches her is divided by 1.3
  const guard = (u) => (u === P && P.c.id === 'reaper' && view3d && view3d.reaping() > 0 ? 1 / (1 + T('c.reaper.guard', 30) / 100) : u === P && P.omni ? 1 / OMNI.guard : 1);      // (release 178, the owner) and the samurai's half as much again, as long as his second skill goes on
  // (behind the loading screen nobody can be hurt, nor by what was on its way to them while it was up: until their side is known they stand in the other one's base)
  let seenAt = 0; const unseen = () => { const t = performance.now(); if (worldLoading) seenAt = t; return t - seenAt < 1500; };
  function hurt(u, d, id) { if (u === P) { if (P.down || inLobby() || unseen() || (war && war.ended()) || (shop && shop.frozen() > 0)) return; if (war) war.hurt(d); stopHeal(); if (view3d) view3d.flinch(); } let much = d * takes(id, u) * guard(u); if (u === P && shop) much = shop.absorb(much); u.hp = Math.max(0, u.hp - much); u.hurtT = 0; }
  // (the owner, 12 Dec 2026) Yuna's angel: `n` health more this moment for whoever she stays by; or, by an enemy, how long and how much of their speed is left
  function onMend(k, n) { const u = k === 'me' ? P : pal; if (u === pal) pal.calm = 6; if (!u.down && u.hp > 0) u.hp = Math.min(FULL, u.hp + (u === P && shop ? shop.heals(n) : n)); }
  function onDrag(k, secs, left) { const u = k === 'me' ? P : enemy && enemy.st; if (u) { u.drag = secs; u.dragTo = left; } }
  const mendBy = (d) => { if (!P.down && P.hp > 0 && !inLobby()) P.hp = Math.min(FULL, P.hp + (shop ? shop.heals(d) : d) * takes(P.c.id, P)); };      // (what this player's own blows give back)
  function mend(u, dt) { u.hurtT += dt; if (u.hurtT > 5 && u.hp < FULL) u.hp = Math.min(FULL, u.hp + 12 * dt); }
  function fill(b, hp) { const v = Math.ceil(hp); if (b.v === v) return; b.v = v; b.firstElementChild.style.transform = `scaleX(${v / FULL})`; if (b === myBar) b.style.setProperty('--v', v / FULL); b.dataset.at = v > 50 ? 'good' : v > 25 ? 'low' : 'bad'; }
  // (the owner, 13 Dec 2026: "This happens when the characters health is 0% ... Their body will remain there until they respawn. Respawn time is 10 seconds. The camera of the player's dead character,
  // stays right where they died. But they can still adjust the angles using the attack buttons ... Assign a respawn point at the very end of the map - 1 each per team")
  // where each side comes back: the two far ends of the map, facing the middle ([x, y, facing]); the n-th to come back there, a clear place close by
  // (13 Dec 2026: their own base: static/draft-bases.js)
  const AWAY = (k) => { const own = T('base.away', 10), l = (levels && !inLobby() && levels.level(k == null ? net && net.me() : k)) || 1; const secs = war && !inLobby() && war.info().w ? war.info().w.s || 0 : 0, late = 1 + (T('base.awaylate', 30) / 100) * Math.max(0, Math.min(1, (secs / 60 - T('base.latefrom', 15)) / 10)); return Math.max(own, Math.min(T('base.awaymost', 40), own + T('base.awaymore', 2) * (l - 1))) * late; };      // (longer with each level, 15 Dec 2026; the same sum in src/draft_bot.rs)
 
  function placeAt(_, side, n = 0) { const [x, y, f] = view3d.spot(side, n); return { x, y, f }; }
  const downEl = $('dgDown'), ownSide = () => { if (war && war.side() != null) return war.side(); const sp = inMatch() && ui ? ui.spot() : null; return sp ? (sp.sides ? sp.t : sp.i % 2) : 0; };
  const WHOLE = () => ({ z: 0, vz: 0, move: 'stand', hp: FULL, down: false, dead: false, busy: 0, stun: 0, slow: 0, caught: 0, heavy: 0, poise: false, warp: null, pounce: null, leap: null, push: null, step: null, lunge: null, iai: null, slam: null, hop: null, claw: null, cast: null, haul: null, drag: 0, jumped: false });
  function fallen() {
    endOmni(true); endVolt(); stopHeal(); shutPick(); Object.assign(P, WHOLE(), { z: P.z, vz: Math.min(0, P.vz), hp: 0, down: true, dead: true, backAt: performance.now() + AWAY() * 1000 });
    askFor = letGo = 0; jumpQueued = false; if (atk.id != null) atk.spent = true; if (view3d) { view3d.calm(); view3d.fell(); }
  }
  function risen() {
    const sp = inMatch() && ui ? ui.spot() : null, n = sp ? sp.i : net ? Math.abs(net.me() || 0) % 9 : 0, a = placeAt(WORLD, ownSide(), n);
    Object.assign(P, WHOLE(), { mp: 1, x: a.x, y: a.y, face: a.f, hurtT: 99 }); P.ox = P.oy = 0; land(); if (view3d) { view3d.cam.yaw = -Math.PI / 2 - a.f; view3d.heal(1.2); } hear('power_ready', { vol: 0.6, rate: 0.9 });
  }
  function mendMine(dt) {
    if (auto) { if (!downEl.hidden) { downEl.hidden = true; dgEl.classList.remove('down'); } return; }
    P.hurtT += dt; if (inLobby()) { if (P.down) Object.assign(P, WHOLE()); } else if (P.hp <= 0 && !P.down) fallen();
    const left = P.down ? Math.ceil((P.backAt - performance.now()) / 1000) : 0; if (P.down && left <= 0 && !P.seized) risen();
    if (downEl.hidden === P.down) { downEl.hidden = !P.down; dgEl.classList.toggle('down', P.down); } if (P.down) { const t = String(Math.max(1, left)); if (downEl.lastElementChild.textContent !== t) downEl.lastElementChild.textContent = t; }
  }
  // (release 123) the enemy: hits from her
  let enemy = null;
  const onMine = (d) => { if ($('dgMenu').hidden) hurt(P, d * (shop ? shop.armour() : 1), P.c.id); };      // (a titan's blow: the items' Defense helps)
  // (the owner, 13 Dec 2026: "Remove emisari as npc") nobody stands there to practise on any more; for a check that needs somebody: ?npc
  const NPC = /[?&]npc\b/.test(location.search);
  function startEnemy() { const c = NPC && CHARS.find((x) => x.id === 'emissary'); if (c) import('/static/draft-enemy.js?v=214').then((m) => { enemy = m.createEnemy({ c, P, W: WORLD, speedOf, stepCycle, AWAY: T('base.away', 10) }); }).catch((err) => console.error(err)); }
  function onHit(k, d, slow, away, kind = 0) { if (hud && d > 0) hud.struck(k); if (STATS && lvPlus()) d *= STATS.harder(P.c.id, lvPlus());
    // (what the bag does to a blow on a player or a creep the server works out; on the rest it is done here: src/draft_shop.rs)
    if (shop && d > 0) { if (/^(t\d|enemy|target|b\d)$/.test(k)) d *= shop.harder(kind); if (/^(t\d|enemy|target)$/.test(k)) { const c = shop.lucky(kind); d *= c; if (c > 1) crit(k); } if (/^t\d$/.test(k) || isCreep(k)) shop.steals(isCreep(k) ? d * shop.harder(kind) : d, kind); }
    if (/^b\d$/.test(k)) { const e = view3d && view3d.post(+k[1]); if (war && e) war.hit(+k[1], d, e.x, e.z + 0.95, e.y); return; } if (isCreep(k)) { if (net) net.wild(k, d, slow, away, kind); if (view3d) view3d.creeps().struck(k); return; }      /* (static/draft-creeps.js: what is left of it, and whose blow was the last, the server says) */
    const was = k === 'enemy' ? enemy.st.hp : 0; if (k === 'enemy') { hurt(enemy.st, d, enemy.e.c.id); if (was > 0 && enemy.st.hp <= 0 && war) war.beat(); enemy.st.show = 4; if (slow) enemy.st.slow = slow; if (away) enemy.st.push = [...away]; } else if (/^t\d$/.test(k)) { if (view3d) { view3d.titanHurt(k, d, slow, away); if (net) net.poke(); }      /* (whose blow was the last, the server says: src/draft_titan.rs) */ } else if (/^s\d+_\d$/.test(k)) { const [a, b] = k.slice(1).split('_').map(Number); if (view3d && view3d.hersHurt(a, b, d)) return; if (net && a && sideOf(a) !== 'mate') net.hitShade(a, b, d * (shop ? shop.harder(kind) : 1)); } else if (net && sideOf(k) !== 'mate') net.hit(k, d, slow, away, kind); }
  // (the owner, 15 Dec 2026: "add higher crit chance to marksman and assassin") a critical hit: the word over whoever it struck, for a moment
  function crit(k) { const t = tags.get(k); if (!t) return; if (t.crit) t.crit.remove(); const w = t.crit = el('i', 'dg-crit', 'CRITICAL'); t.append(w); setTimeout(() => { w.remove(); if (t.crit === w) t.crit = null; }, 750); }
  // (release 169, the owner) Sora's black cat: whoever it holds loses ten health a second, and five a second come back to her; `left`: how much of their speed they have left
  const pal = { hp: 30, show: 9, calm: 0 }, DRAIN = { get back() { return T('c.felis.back', 5); }, each: 0.5 }; let drain = 0;
  function onCat(k, left, dt) {
    if (k === 'enemy' && enemy) { enemy.st.caught = 0.2; enemy.st.left = left; }
    if ((drain += dt) >= DRAIN.each) { drain -= DRAIN.each; onHit(k, (STATS ? STATS.dealt('felis', 'attack_power') : 10) * DRAIN.each, 0, null, 2); if (!P.down) P.hp = Math.min(FULL, P.hp + (shop ? shop.heals(DRAIN.back) : DRAIN.back) * DRAIN.each); }
  }
  // the teammate stands there hurt, so there is something to heal: left alone, the hurt comes back
  function stepPal(dt) { pal.show = 9; pal.calm = Math.max(0, pal.calm - dt); if (!pal.calm && pal.hp > 30) pal.hp = Math.max(30, pal.hp - 9 * dt); }
  const isCreep = (k) => k > 2900000000 && k < 3000000000;      // (src/draft_creep.rs)
  // (the owner, 14 Dec 2026) whoever isn't a player has a thin bar of health and nothing else, no name, level or mana: shadows blue, titans red, and creeps blue on the own side, red on the other (15 Dec 2026)
  const CREEP = { far: 17, big: 0.8, bare: true }, SHADOW = { far: 17, big: 1, bare: true };
  // (the owner, 15 Dec 2026: "Hide the titans health bar when no ones actively hitting them ... much thinner ... only be shown to player whos attacking them and nearby players") `fight`: a few seconds after each blow (draft-titans.js),
  // for whoever struck it from wherever they are, for the others within so many squares of it
  const TITAN = { far: 48, big: 1.15, bare: true, fight: 15 }, GIANT = { far: 130, big: 1.6, bare: true, fight: 15 };
  // (the owner, 14 Dec 2026, with a picture) over everybody's head: the name, small and white, with no box; the level in a black circle; the health, red for an enemy and green for a team mate; a thin blue line of mana
  // under it (u.mana, hundredths; whoever has none to spend, a shadow or a titan, is always full). near: shown always; far: for a moment after a blow. u: whose health it is, hundredths. Gives back whether it stands there
  // (the owner, 18 Dec 2026) over an enemy on a streak what stopping them gives ("Mechanics: 1"); beside whoever heals less just now a broken heart ("Shop: 2"); round a creep's bar a bright edge when this player's next basic hit finishes it ("Mechanics: 11")
  function marks1(t, k, own, side, u) {
    const w = shop && !own && typeof k === 'number' && side === 'foe' ? shop.worth(k) : 0, c = !!shop && !own && shop.wounded(k === 'me' ? undefined : k) > 0, f = own === CREEP && side === 'foe' && opt.lasthit !== 'off' && u.hp > 0 && u.hp <= finishes(k);
    if (t.worth !== w) { t.worth = w; t.gold.textContent = w ? w : ''; t.gold.hidden = !w; } if (t.cut !== c) { t.cut = c; t.heart.hidden = !c; } if (t.fin !== f) { t.fin = f; t.classList.toggle('fin', f); }
  }
  // how much of a creep's whole health (%) one basic hit of this player's takes: the same sum as the server's (src/draft_creep.rs `taken`, `whole`)
  function finishes(k) {
    const q = view3d && view3d.creeps().of(k); if (!q || !STATS || !shop || !creepOf) return 0; const C = creepOf(q.kind), base = BASIC[P.c.id] ? BASIC[P.c.id][0] : 'attack_cut1', every = Math.max(0.2, T('creep.every', 1.5)), star = ((q.wave * every) / Math.max(0.2, T('creep.grow', 2))) * T('creep.star', 1) + (q.breaker ? T('creep.breaker', 10) : 0);
    const own = (n, v) => T(`creep.${C.id}.${n}`, v), d = STATS.dealt(P.c.id, base) * shop.harder(0); return ((d * Math.max(0.2, 1.2 - 0.04 * (own('defense', C.defense) + star))) / (own('health', C.health) * (1 + 0.06 * star))) * 100;
  }
  let creepOf = null; import('/static/draft-creeps.js?v=204').then((m) => { if (m.CREEPS) creepOf = (i) => m.CREEPS[i]; }).catch(() => {});
  function plate(k, name, u, e, at, side, lv, dt, own) {
    u.show = Math.max(0, (u.show || 0) - dt); const far = Math.hypot(e.x - P.x, e.y - P.y), near = own && own.fight ? false : far <= (own ? own.far : 17); let t = tags.get(k);
    if (own && own.fight) { u.mine = Math.max(0, (u.mine || 0) - dt); if (u.mine <= 0 && far > own.fight) u.show = 0; }
    if (!at || !(near || (u.show && far <= (own && own.fight ? own.far : 34)))) { if (t) { t.remove(); tags.delete(k); } return false; }
    if (!t) { t = el('span', 'dg-plate'); t.lv = el('i', 'lv'); t.nm = el('b', 'dg-name'); t.side = side; t.hp = el('i', 'hp'); t.mp = el('i', 'mp'); const f = el('span', 'dg-frame'); f.append(t.hp, t.mp); t.gold = el('i', 'bo'); t.heart = el('i', 'wo'); t.append(t.nm, f, t.lv, t.gold, t.heart); $('dgNames').append(t); tags.set(k, t); }
    if (t.was !== `${lv}|${side}|${name}`) { t.was = `${lv}|${side}|${name}`; t.className = `dg-plate ${side}${own && own.bare ? ' bare' : ''}${own && own.fight ? ' titan' : ''}${t.fin ? ' fin' : ''}`; t.nm.textContent = name; t.lv.textContent = lv; t.lv.setAttribute('aria-label', `Level ${lv}`); }
    const hp = Math.max(0, Math.min(FULL, Math.ceil(u.hp))), mp = Math.round(u.mana ?? FULL); if (t.h !== hp) { t.h = hp; t.hp.style.transform = `scaleX(${hp / FULL})`; } if (t.m !== mp) { t.m = mp; t.mp.style.transform = `scaleX(${mp / FULL})`; }
    marks1(t, k, own, side, u); const o = near || u.show > 0.4 ? '1' : (u.show / 0.4).toFixed(2); if (t.o !== o) t.style.opacity = t.o = o;
    t.style.transform = `translate(${(at[0] * VW).toFixed(1)}px, ${(at[1] * VH + (own ? 5 : 0)).toFixed(1)}px) translate(-50%, -100%) scale(${own ? own.big : k === 'me' ? Math.max(1, Math.min(1.35, Math.min(VW, VH) / 520)).toFixed(2) : Math.max(0.75, Math.min(1, 1.15 - far * 0.03)).toFixed(2)})`; return true;
  }
  // (release 175) nobody there any more: no name or bar left floating
  // this player's own (the owner, 15 Dec 2026: "move my character healthbar to the characters top again"), with how much health that is; and round everybody's level, how far they are to the next one
  const own = { hp: FULL, mana: FULL }, spot = { x: 0, y: 0, z: 0, c: me };
  function myPlate(dt) {
    const ai = auto && net && net.self(); if (inLobby() || worldLoading || P.down || (auto && (!ai || ai.e.dead))) { gone('me'); return; } own.hp = P.hp; own.mana = (P.mp ?? 1) * FULL; Object.assign(spot, { x: P.x, y: P.y, z: (P.up || 0) - P.c.size * 0.055, c: P.c }); const k = net ? net.me() : 0, at = view3d.over(ai ? ai.e : spot);
    if (!plate('me', myName || me.name, own, spot, at && [at[0], Math.max(at[1], 100 / VH)], 'own', (levels && levels.level(k)) || 1, dt)) return; const t = tags.get('me'), n = myBar.getAttribute('aria-valuenow'); if (!t.num) { t.num = el('b', 'n'); t.append(t.num); } if (t.num.textContent !== n) t.num.textContent = n;
    for (const [j, q] of tags) { const x = levels && (j === 'me' || typeof j === 'number') ? levels.part(j === 'me' ? k : j).toFixed(2) : '0.00'; if (q.xp !== x) { q.xp = x; q.lv.style.setProperty('--xp', x); } }
  }
  function gone(k) { const x = tags.get(k); if (x) { x.remove(); tags.delete(k); } }
  function stepHealth(dt) {
    if (!view3d.mate()) gone('mate'); if (!view3d.enemy()) gone('enemy');
    if (mana) mana.step(dt, inLobby()); if (shop) shop.step(dt); if (spells) spells.step(dt, !inLobby(), !!shop && shop.covered()); mendMine(dt); stepHeal(dt); if (enemy && !enemy.e.dead) mend(enemy.st, dt); fill(myBar, P.hp); { const all = STATS ? STATS.bar(P.c.id) : FULL; myBar.setAttribute('aria-valuemax', String(all)); myBar.setAttribute('aria-valuenow', String(Math.ceil((P.hp * all) / FULL))); }
    myPlate(dt); if (hud) hud.step(dt);
    const m = view3d.mate(); if (m) { stepPal(dt); plate('mate', m.c.name, pal, m, view3d.over(m), 'mate', 1, dt); }
    const q = view3d.enemy(); if (q && q.done) { plate('enemy', q.e.c.name, enemy.st, q.e, view3d.over(q.e), 'foe', 1, dt); }
    // the mark everything flies at, while something that flies is in hand
    opt.hands = padId != null || atk.id != null; const holds = atk.id != null && ready1(atk.what) ? atk.what : ''; opt.leap = P.c.id === 'felis' && (holds === 'skill' || (mode === 'skill' && askFor > 0));
    opt.part = holds === 'power' || (mode === 'power' && askFor > 0) || (P.c.id === 'ray' && hot()) ? 'power' : holds === 'skill' || (mode === 'skill' && askFor > 0) || P.orbs || (view3d && view3d.lasing()) ? 'second' : 'basic';      // whose distance the mark goes by
    opt.aiming = armed && !P.down && !atk.no && !worldLoading && $('dgMenu').hidden && (holds === 'power' || !!FLIES[P.c.id]);
    aimEl.hidden = !opt.aiming; if (opt.aiming) { aimEl.style.top = `${(VH * 0.35).toFixed(1)}px`; aimEl.classList.toggle('on', view3d.onMark()); aimEl.classList.toggle('pal', view3d.onPal()); aimEl.classList.toggle('out', view3d.outOfReach()); }
  }
  function stepOthers(dt) {
    if (!net || !view3d) return;
    net.update(dt); if (auto) watchAuto(); const list = net.all(); view3d.showOthers(list);
    const seen = new Set(), dark = inLobby() ? [] : view3d.shadeList(), wild = inLobby() ? [] : view3d.titanList(), lvOf = (k) => (levels && levels.level(k)) || 1;
    for (const o of list) if (o.k !== net.me() && plate(o.k, o.name, o, o.e, o.shown && !o.e.dead && view3d.over(o.e), sideOf(o.k), lvOf(o.k), dt)) seen.add(o.k);
    // (12 Dec 2026) the Emissary's shadows: their names, how much each has left, and their owner's level
    for (const s of dark) if (plate(s.k, s.name, s.u, s.e, view3d.over(s.e), 'shade', 1, dt, SHADOW)) seen.add(s.k);
    for (const s of wild) if (plate(s.k, s.name, s.u, s.e, view3d.titanAt(s), 'foe', 1, dt, s.big > 1 ? GIANT : TITAN)) seen.add(s.k);      // (13 Dec 2026) the jungle's titans
    if (!inLobby()) for (const s of view3d.creeps().list()) if (plate(s.k, s.name, s.u, s.e, view3d.over(s.e), s.side === 'mate' ? 'shade' : 'foe', 1, dt, CREEP)) seen.add(s.k);
    for (const [k, t] of tags) if (k !== 'enemy' && k !== 'mate' && k !== 'me' && !seen.has(k)) { t.remove(); tags.delete(k); }
  }
  function onFail(c) { $('dgFailT').textContent = `${c.name} Didn't Load`; $('dgFail').hidden = false; }
  $('dgRetry').addEventListener('click', () => { if (!view3d) { try { sessionStorage.removeItem('dgTries'); } catch (_) { /* no matter */ } location.reload(); return; } $('dgFail').hidden = true; const im = me.img; if (im && im.complete && !im.naturalWidth) pics.delete(me.asset.url); if (view3d) view3d.retry(); });
  // Release 67: the 3D World is the game (the 2D Map, Side View and Showroom were removed with their pictures)
  // (the owner, 13 Dec 2026: "I have a message ... that says 3d could not start on this device. Fix that") it is nearly always a file that didn't come, as when the site is just being brought up to date: the page is
  // loaded again by itself, up to four times, a little later each time. Only then does it say so, with why, and a button
  const ROOT3 = '/static/draft-3d.js?v=375';
  // which of the game's files don't come: the 3D's own, and all that each of them asks for
  async function missing(root, how = 'default') {
    const seen = new Set(), bad = [], look = async (u) => { if (seen.has(u)) return; seen.add(u); let t = ''; try { const r = await fetch(u, { cache: how, signal: AbortSignal.timeout(12000) }); if (!r.ok) throw new Error(String(r.status)); t = await r.text(); } catch (e) { bad.push(`${u.split('/').pop().split('?')[0]} (${String(e.message).slice(0, 40)})`); return; } await Promise.all([...t.matchAll(/^import [^\n]*?from '(\/static\/[^']+)'/gm)].map((m) => look(m[1]))); };
    await Promise.all([root, '/static/vendor/three/three.module.min.js', '/static/vendor/three/three.core.min.js'].map(look)); return bad;
  }
  // well after the start: stores of the games that are gone are thrown away (the game's own files are in static/draft-fetch.js's). Until 19 Dec 2026 the browser's whole memory went with them, once on every new device: the pictures just downloaded came again in the first battle
  const TIDY = '1'; async function tidy() {
    try { if (localStorage.getItem('dgTidy') === TIDY) return; if (window.caches) for (const k of await caches.keys()) if (/wild|arcade|draft|game/i.test(k) && k !== 'vault-war') await caches.delete(k); localStorage.setItem('dgTidy', TIDY); } catch (_) { /* another time */ }
  }
  function cantStart(hint, err) {
    let n = 0; try { n = +sessionStorage.getItem('dgTries') || 0; } catch (_) { n = 9; } const c = document.createElement('canvas'), can3d = !!(c.getContext('webgl2'));
    if (n < 4) { try { sessionStorage.setItem('dgTries', String(n + 1)); } catch (_) { /* no matter */ } hint.hidden = false; hint.textContent = 'Getting The Game Ready. One Moment'; // (a file once kept wrong, as when the site was just changing over, would be used again at every reload, for a year: all of them are fetched anew first)
      Promise.race([missing(ROOT3, 'reload'), new Promise((ok) => setTimeout(ok, 25000))]).then(() => setTimeout(() => location.reload(), [300, 3000, 7000, 14000][n])); return; }
    $('dgBoot').hidden = true; hint.hidden = true; $('dgFailT').textContent = can3d ? 'The Game Didn\'t Load. Check Your Internet, Then Try Again' : '3D Is Turned Off In This Browser. Close Other Tabs Or Apps, Then Try Again'; $('dgFail').dataset.why = String((err && err.message) || err).slice(0, 200); $('dgFail').hidden = false; if (window.__safe) window.__safe.cant($('dgFail').dataset.why);
    // (and why, small, so that a picture of the screen says it)
    let w = $('dgFail').querySelector('small'); if (!w) { w = el('small', 'dg-why'); $('dgFail').append(w); } w.textContent = $('dgFail').dataset.why; missing(ROOT3).then((b) => { if (b.length) w.textContent = `Didn't Come: ${b.slice(0, 4).join(', ')}`; });
  }
  let boot = null;      // (the loading screen: static/draft-boot.js)
  async function start3d() {
    const hint = $('dgHint');
    hint.hidden = false; hint.textContent = matchMedia('(pointer: coarse)').matches ? (inLobby() ? 'Drag The Camera Button To Look Around · Pinch To Zoom' : 'Drag To Turn The Camera · Pinch To Zoom') : 'Drag Or Q And E To Turn · Wheel To Zoom';
    try {
      const [mod, f] = await Promise.all([import(ROOT3), import('/static/draft-fetch.js?v=225').catch((err) => { console.error(err); return null; })]); fetcher = f;
      view3d = mod.start({ haste, grown: grownUp, bits: () => (spells ? spells.bits() | (shop ? shop.bits() | (shop.covered() ? 4 : 0) : 0) : 0), npc: NPC, bases: [], war: () => war, mySide: ownSide, host: $('dg3d'), world: WORLD, P, chars: CHARS, opt, sound: () => sound, onHit, onSteal: (n) => { if (!P.down) P.hp = Math.min(FULL, P.hp + (shop ? shop.heals(n) : n)); }, onMine, onSeize: (on) => { if (on) { stopHeal(); P.push = P.leap = null; askFor = 0; jumpQueued = false; } else land(); }, toll: (d) => d * (shop ? shop.armour() : 1) * takes(P.c.id, P) * guard(P), onDrain: (h, d = 0) => { const safe = shop && d > 0 ? d - shop.absorb(d) : 0; P.hp = Math.max(0, Math.min(P.hp, h + safe)); P.hurtT = 0; return safe; }, onShove: (x, y) => { if (!P.down) P.push = [x, y]; }, onCat, onMend, onDrag, onHaul: (way, go, t) => { P.haul = { way, go, t }; P.push = P.leap = null; }, stepCycle, side: (k) => sideOf(k), sides: () => (window.__dg.sided ? true : place === 'field' ? !!war && war.side() != null : !!(ui && ui.sides && ui.sides())), onWarp, onCaught: (left) => { P.caught = 0.2; P.left = left; }, onStun: (k, secs = 1) => { if (k === 'me') { P.stun = secs; stopHeal(); } else if (k === 'enemy' && enemy) enemy.st.stun = secs; }, me: () => (net ? net.me() : 0), enemy: () => enemy, onShow, onFail, frameOf, dirOfAngle, ready, things: { GROUNDS }, place, version: (/[?&]v=(\w+)/.exec((CHARS.find((c) => c.id === 'emissary') || {}).model || '') || [])[1] || 1 });
      view3d.resize(VW, VH);
    } catch (err) { console.error(err); cantStart(hint, err); return; }
    try { sessionStorage.removeItem('dgTries'); } catch (_) { /* no matter */ }
    // (release 71) the world shows once it is all loaded (the sky and the mountains), nothing appearing bit by bit
    const host = $('dg3d'), tip = hint.textContent; host.style.visibility = 'hidden'; worldLoading = true;
    hint.textContent = 'Loading';
    await view3d.worldReady;
    hint.textContent = tip; arms(); if (inLobby()) { [P.x, P.y] = LOBBY_AT; land(); view3d.cam.dist = LOBBY_FAR; } else { const h = view3d.spot(0, Math.floor(Math.random() * 5)); [P.x, P.y, P.face] = h; land(); view3d.cam.yaw = -Math.PI / 2 - P.face; } startTogether(); if (!inLobby()) startEnemy(); if (ui) ui.place(place);
    // (the owner, 14 Dec 2026: "a loading screen before the lobby to ensure that everything has been loaded in the game first") every file of it on this device, then the lobby, running smoothly: only then does it open
    const m = await getMore(); if (boot) { if (sound) sound.prepare(); if (inLobby()) { await boot.files(m); await Promise.race([allHere(m), new Promise((ok) => setTimeout(ok, 20000))]); await view3d.early(); } await view3d.settled((f) => boot.step(f, 'Getting The Lobby Ready'), { most: 12000 }).catch((err) => console.error(err)); host.style.visibility = ''; boot.close(); if (more) more.where(); } host.style.visibility = ''; worldLoading = false; setTimeout(tidy, 25000);
    /* (asks the phone to keep the game's files; Firefox would put a question to the player) */ try { if (navigator.storage && navigator.storage.persist && !/Firefox/.test(navigator.userAgent)) navigator.storage.persist(); } catch (_) { /* as it is */ }
    setTimeout(() => { hint.hidden = true; }, 5000);
  }

  // (12 Dec 2026) everything else the game may need, fetched quietly while they are in the lobby, with a bar that says how far it is: static/draft-fetch.js
  let more = null, fetcher = null;
  // (the owner, 19 Dec 2026: "all resources must be downloaded in the lobby before starting the match for each player, i dont want lagging due to resource downloading within the match") the pictures from this device's own store, those of the
  // buttons, the items and the menus open already; and nobody makes, joins or starts a match before all of it is here
  async function allHere(m) {
    if (!fetcher) return; if (m) m.whole.then(() => fetcher.inHand()); await fetcher.inHand(); const [{ ITEMS, SPELLS }, { pic }, { SHADES }, adj] = await Promise.all([import('/static/draft-items.js?v=204'), import('/static/draft-shop.js?v=207'), import('/static/draft-shades.js?v=216'), dgEl.hasAttribute('data-admin') ? adjusting().catch(() => null) : null]);
    await fetcher.hold([...fetcher.styled(), ...ITEMS.map((i) => pic(i.id)), ...SPELLS.map((s) => `/static/draft-shop/spell_${s.id}.webp?v=1`), pic('coin'), ...SHADES.map((s) => `/static/draft-shades/${s.id}.webp?v=1`), ...CHARS.flatMap((c) => [c.face, c.model && c.model.replace('.glb', '-feelings.webp')]).filter(Boolean), ...(adj ? adj.PICTURES : [])]);
  }
  const allowed = (a) => { if (!/^(make|join|start)$/.test(a.do) || !more || more.state().over) return true; say1(`Downloading The Game First: ${more.state().pct}%`); return false; };
  async function getMore() { try { more = fetcher ? await fetcher.createFetch({ root: dgEl, CHARS, me: () => me, place: () => place, covered: () => !!boot && boot.on }) : null; if (more) more.where(); } catch (err) { console.error(err); } return more; }

  // ------------------------------------------------------------------ the loop
  let last = performance.now(), worldLoading = false, warBad = false;
  function loop(now) {
    requestAnimationFrame(loop);      // (first: whatever goes wrong in one picture, the next one comes)
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    unseen(); cooling(); if (uiOpen()) P.move = P.z > 0 ? 'jump' : 'stand'; if ($('dgMenu').hidden && !worldLoading && (!uiOpen() || P.z > 0) && !auto) { const ox = P.x, oy = P.y; stepPlayer(dt); if (war && view3d) war.keep(ox, oy); if (enemy && view3d && !inLobby() && !inMatch()) { const mv = enemy.step(dt, view3d.enemy()); if (mv) view3d.strike(mv); } } else jumpQueued = false;
    opt.versus = !!(ui && ui.versus()); if (view3d) { stepShades(); stepOthers(dt); view3d.frame(dt); stepHealth(dt); if (war) try { war.frame(dt, VW, VH); } catch (err) { if (!warBad) { warBad = true; console.error(err); } } }
  }
  showWho();
  void me.img;   // the one being played; the rest come when they are picked
  const waits = [...pics.values()].map((im) => (im.complete ? Promise.resolve() : new Promise((ok) => { im.addEventListener('load', ok, { once: true }); im.addEventListener('error', ok, { once: true }); })));
  Promise.all([Promise.race([Promise.all(waits), new Promise((ok) => setTimeout(ok, 8000))]), import('/static/draft-boot.js?v=201').then((m) => { boot = m.createBoot({ box: $('dgBoot'), CHARS }); boot.starting(); }).catch((err) => { console.error(err); $('dgBoot').hidden = true; })]).then(() => {
    start3d();
    requestAnimationFrame((t) => { last = t; loop(t); });
  });
  document.querySelector('.dg-pill').addEventListener('click', (e) => { if (!inLobby()) e.preventDefault(); });      // (in a battle it isn't there)
  import('/static/draft-lobby-ui.js?v=218').then((m) => {
    ui = m.createLobbyUI({ root: dgEl, CHARS, me: () => me, pickChar, go, place: () => place, stats: () => STATS, show: (t) => { if (view3d) view3d.show(t); }, say: (t) => { if (net) net.say(t); }, act: (a) => { if (!allowed(a)) return false; if (net) net.act(a); }, settings: openOld, hideMe: (v) => { if (view3d) view3d.hideMe(v); }, whoIs: (p) => { const f = $('dgPf'), i = f.querySelector('img'); if (!p.pic) { if (i) i.remove(); } else if (!i || i.getAttribute('src') !== p.pic) { const n = i || el('img'); n.alt = ''; n.draggable = false; n.src = p.pic; f.append(n); } if (p.name) { myName = p.name; showWho(); } } }); ui.resize(VW, VH, phone.matches); ui.place(place);
  }).catch((err) => console.error(err));
  // (the owner, 14 Dec 2026) the battle spells and the shop
  // Flicker: as far as that on their way (the stick's, or where they look), or the furthest there is to stand on before it
  // `drag`: another way, as it was dragged on the screen; gives back where they would stand: [x, y, the way they go there]
  function flashTo(far, drag) {
    let [x, y] = drag || inputVec(); if (view3d && (x || y)) [x, y] = view3d.toWorld(x, y); const l = Math.hypot(x, y); if (l > 0.05) { x /= l; y /= l; } else { x = Math.cos(P.face); y = Math.sin(P.face); } const here = P.floor;
    for (let m = far; m > 0.6; m -= 0.2) { const e = { x: P.x + x * m, y: P.y + y * m }; collide(e); const h = WORLD.heightAt(e.x, e.y); if (Math.abs(h - here) > 1.6 || Math.hypot(e.x - P.x, e.y - P.y) < 0.5 || !RING.every(([a, b]) => Math.abs(WORLD.heightAt(e.x + a, e.y + b) - h) <= STEP) || (war && !war.pass(P.x, P.y, e.x, e.y))) continue; return [e.x, e.y, Math.atan2(y, x)]; }
    return null;
  }
  function flash(far, drag) { const to = flashTo(far, drag); if (!to) return false; [P.x, P.y, P.face] = to; P.warp = P.pounce = P.push = P.haul = P.leap = P.iai = P.lunge = P.step = null; P.jumped = false; land(); return true; }
  const loose = () => { P.stun = P.slow = P.caught = P.drag = P.chill = 0; P.haul = P.push = null; if (view3d && view3d.titans()) view3d.titans().free(); };
  Promise.all([import('/static/draft-spells.js?v=205'), import('/static/draft-shop.js?v=207')]).then(([s, m]) => {
    spells = s.createSpells({ btn: $('dgSpell'), P, hear, can: () => !inLobby() && !P.down && P.hp > 0 && !worldLoading && !(war && war.ended()) && (P.seized ? /^(purify|aegis)$/.test(s.chosen()) : !(P.stun > 0) || s.chosen() === 'purify'), flash, cross: (b, x, y) => crossAt(b, x, y), point: (e) => onDg(e.clientX, e.clientY), mark: (far, way) => { if (view3d) view3d.flickTo(far > 0 && way ? flashTo(far, way) : null); }, free: loose, cover: (n, secs) => { if (shop) shop.cover(n, secs); }, others: (k) => { const o = net && net.others().find((q) => q.k === k); return o ? o.bf || 0 : 0; }, level: () => (levels && levels.level(net && net.me())) || 1 });
    shop = m.createShop({ spellBtn: $('dgSpell'), can: () => !inLobby() && !P.down && P.hp > 0 && !worldLoading && !P.seized && !(P.stun > 0) && !(war && war.ended()), dash: (far) => { const x = P.x, y = P.y; if (!flash(far, null)) return null; const l = Math.hypot(P.x - x, P.y - y); return l > 0.05 ? [(P.x - x) / l, (P.y - y) / l] : null; }, show: (id) => { if (view3d && view3d.charm) view3d.charm(id); if (net) net.emote(`charm_${id}`); }, level: () => (levels && levels.level(net && net.me())) || 1, team: () => [...(net ? net.others().map((o) => ({ k: o.k, name: o.name, c: o.e.c.id, foe: sideOf(o.k) === 'foe' })) : []), { k: net ? net.me() : 0, name: myName, c: P.c.id, foe: false }], ranks: () => ranksOf(), root: dgEl, P, hear, spells, who: () => P.c.id, on: () => !inLobby() && !worldLoading && !(war && war.ended()), act: (a) => { if (net) net.act(a); }, mend: (d) => mendBy(d), foes: () => (net ? net.others().filter((o) => !o.e.dead && sideOf(o.k) === 'foe').map((o) => [o.k, Math.hypot(o.e.x - P.x, o.e.y - P.y) * 1.36]) : []) });
  }).catch((err) => console.error(err));
  let surrender = null; const goHome = () => { if (inMatch() && ui) ui.leave(); go('lobby'); };
  import('/static/draft-surrender.js?v=202').then((m) => {
    surrender = m.createSurrender({ root: dgEl, hear, exit: goHome, close: closeMenu, act: (a) => { if (net) net.act(a); }, kind: () => { const s = inMatch() && ui ? ui.spot() : null; return war && war.ended() ? 'over' : !inMatch() ? 'casual' : !s || s.sides ? 'sides' : 'all'; }, nameOf: (k) => { const o = net && net.others().find((q) => q.k === k); return o && o.name; } });
  }).catch((err) => console.error(err));
  // (13 Dec 2026) the war for the bases: the shields, the fountains, the score, Retreat, and the end of it
  // (the owner, 14 Dec 2026) the casual game has two teams as a custom match has: the server puts everybody on one (src/draft_live.rs, camp); `camp`: the base this player set out from
  let camp = 0; const sideOf = (k) => { if (window.__dg.sided) return window.__dg.sided(k);      /* (a check's own) */ if (place !== 'field') return (ui && ui.side(k)) || (inMatch() && typeof k === 'number' ? 'mate' : ''); const w = war && war.info().w, q = w && w.kd.find((x) => x[0] === k); return !q ? (typeof k === 'number' ? 'mate' : '') : q[3] === w.side ? 'mate' : 'foe'; };      /* (a player of whom it isn't known yet is left alone, for the moment it takes) */
  const onWar = (w, k) => { if (!war) return; war.take(w, k); if (w && place === 'field' && w.side !== camp && view3d) { camp = w.side; if (!homed) homeward(); } homed = false; };
  let war = null; const homeward = (whole) => { if (!view3d) return; const sp = inMatch() && ui ? ui.spot() : null, a = placeAt(WORLD, ownSide(), sp ? sp.i : net ? Math.abs(net.me() || 0) % 5 : 0); if (whole) Object.assign(P, WHOLE()); Object.assign(P, { x: a.x, y: a.y, face: a.f, z: 0, vz: 0, push: null, leap: null, jumped: false }); P.ox = P.oy = 0; land(); view3d.cam.yaw = -Math.PI / 2 - a.f; };
  import('/static/draft-mana.js?v=201').then((m) => { mana = m.createMana({ P, bag: () => (inLobby() ? null : shop), lv: () => (levels && !inLobby() && levels.level(net && net.me())) || 1, home: () => !!war && war.home(), after: myBar, root: dgEl, btns: [[skillEl, 'skill'], [powerEl, 'power']], hear }); }).catch((err) => console.error(err));
  import('/static/draft-level.js?v=205').then((m) => { levels = m.createLevel({ root: dgEl, hear, btns: [atkEl, skillEl, powerEl], act: (a) => { if (net) net.act(a); }, off: () => inLobby() || !!(war && war.ended()), onUp: () => { if (view3d && !P.down) view3d.heal(1.1); } }); }).catch((err) => console.error(err));
  import('/static/draft-war.js?v=221').then((m) => {
    war = m.createWar({ shop: () => shop,  root: dgEl, P, W: WORLD, CHARS, place: () => place, view3d: () => (view3d && !worldLoading ? view3d : null), hear, sendHit: (i, d) => { if (net) net.fort(i, d); }, sendKill: (n) => { if (net) net.beat(n); }, emote: (g) => { if (net) net.emote(g); }, where: (k) => { const o = net && net.others().find((q) => q.k === k); if (o) return o.e; const T = k - 2700000000; if (T >= 0 && T < 4) { const q = view3d && view3d.titans() && view3d.titans().all()[T]; return q ? q.e : null; } const c = view3d && view3d.creeps(), q = c && c.of(k); return q ? q.e : null; }, leave: goHome, again: homeward });
  }).catch((err) => console.error(err));
  // what lies over a battle: the map, the faces beside the score, whoever is being fought
  let hud = null; import('/static/draft-hud.js?v=204').then((m) => { hud = m.createHud({ ground: (x, y) => WORLD.heightAt(x, y), root: dgEl, P, CHARS, net: () => net, view3d: () => view3d, war: () => war, sideOf: (k) => sideOf(k), away: AWAY, whole: (id) => (STATS ? STATS.bar(id) : FULL), hear, on: () => !inLobby() && !worldLoading && !!view3d && !!war && !!war.info().w }); }).catch((err) => console.error(err));
  window.__dg = { get hud() { return hud; }, get shop() { return shop; }, get spells() { return spells; }, get mana() { return mana; }, get surrender() { return surrender; }, get levels() { return levels; }, get war() { return war; }, go, get turn() { return turn; }, get ui() { return ui; }, get place() { return worldLoading ? '' : place; }, get going() { return place; },      // (place: once it is ready)
    pal, get enemy() { return enemy; }, get net() { return net; }, get more() { return more; }, P, opt, pickChar, CHARS, WORLD, pad, step: stepPlayer, get sound() { return sound; }, get view3d() { return view3d; } };
})();
