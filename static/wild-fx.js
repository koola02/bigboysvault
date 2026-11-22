// Wild Adventures: battle animations (releases 13c-13e; the owner, 22 Nov 2026: "perfectly unique for every attack of
// every Pokémon and for every unique trait of every Pokémon", "perfectly formatted for desktop, mobile and tablet", no
// load on the server). Everything here runs on the player's device from the battle events the server already sends.
//
// The stage: one canvas over the battle field, drawn at the sprites' own pixel size (a 96-pixel sprite shown 288
// pixels wide means 3 screen pixels a stage pixel) and enlarged with sharp edges, so effects and Pokémon share one
// pixel grid on every screen. Every size is in stage pixels or a share of a Pokémon's size, never screen pixels.
//
// A move's animation is a recipe: timed steps of about eighteen primitives (lunge, projectile, stream, beam, bolt,
// burst, ring, slash, bite, fall, rise, orbit, aura, shake, flash, tint, hide/show, wait). Recipes come from rules
// (the move's type, kind, power, flags and extras) with hand-made overrides (`OVERRIDES`), then each Pokémon makes
// it its own: projectiles leave from its mouth, trails take its colours, its size scales the effect, its nature and
// personality set the tempo and the flourish, a shiny leaves sparkles, and a fixed random pattern for each
// Pokémon-and-move pair (never Math.random for anything seen) shapes angles, spreads and small colour shifts.
//
// DNA (release 13d; the owner: "a unique dna for each pokemon ... each unique animation must be birthed from each
// unique dna"): every Pokémon carries 128 bits of DNA from birth (the server makes it; see `birth_dna` in src/wild.rs)
// and every kind has a kind DNA worked out here from its own data, so a kind that doesn't exist yet gets one too. The
// sixteen genes of the Pokémon's DNA (`genes`) and the eight of its kind's (`kindGenes`) set the tempo, size, colour
// turn, spread, arc, wobble, density, trail mix, body motion, flourish, burst angle, beam width, palette choice, ring
// count, impact shape and a personal motif woven into its trails; its body shape (wings swoop, serpents slither, fish
// dive, round ones bounce, four-legged ones dash low ...) sets how it moves. Two Pokémon never animate a move alike,
// and one Pokémon always does it the same way.
//
// Settings (kept on each device): speed normal / fast / skip; "calm" follows the device's reduced-motion setting
// unless chosen: no shaking, no full-screen flashes, small nudges, fewer particles. Particles are capped by a device
// tier that steps down by itself when frames run slow. Used by static/wild.js (battles) and the Effect Lab.
(function (root) {
  'use strict';

  // ---------------------------------------------------------------- settings
  const store = { get: (k, d) => { try { return localStorage.getItem(k) || d; } catch (_) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} } };
  const mq = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const settings = {
    get speed() { return store.get('wa-fx-speed', 'normal'); },
    set speed(v) { store.set('wa-fx-speed', v); },
    get calm() { const c = store.get('wa-fx-calm', ''); return c ? c === 'on' : !!(mq && mq.matches); },
    set calm(v) { store.set('wa-fx-calm', v ? 'on' : 'off'); },
  };
  // Particle budget by device tier; a tier steps down when frames run slow, and is remembered.
  const TIERS = { low: 80, normal: 200, high: 400 };
  let tier = store.get('wa-fx-tier', '');
  if (!tier) {
    const mem = navigator.deviceMemory, cores = navigator.hardwareConcurrency;
    tier = (mem && mem <= 2) || (cores && cores <= 4) ? 'low' : (root.innerWidth >= 1100 && (!cores || cores >= 8) ? 'high' : 'normal');
  }

  // ---------------------------------------------------------------- seeded randomness (stable per Pokémon and move)
  function hash(s) { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ---------------------------------------------------------------- DNA
  // Sixteen genes (0-255) from a Pokémon's 32-digit DNA; one without DNA (the Effect Lab's made-up ones) gets genes
  // from what is known about it, the same each time.
  function genes(dna, fallback) {
    let hexs = typeof dna === 'string' && /^[0-9a-f]{32}$/i.test(dna) ? dna : '';
    if (!hexs) { const r = rng(hash(String(fallback || 'unknown'))); hexs = Array.from({ length: 16 }, () => Math.floor(r() * 256).toString(16).padStart(2, '0')).join(''); }
    const g = []; for (let i = 0; i < 32; i += 2) g.push(parseInt(hexs.slice(i, i + 2), 16));
    return g;
  }
  // A kind's DNA: eight genes from its own numbers (stats, types, size, colours, shape), so every kind, including those
  // added later, has its own; its speed sets its natural tempo.
  function kindGenes(kind, slug) {
    const k = kind || {};
    const src = [slug || '', (k.stats || []).join(','), (k.types || []).join(','), k.shape || '', k.look ? k.look.pal.join('') : '', k.weight || 0, k.height || 0].join('|');
    const r = rng(hash(src)); const g = Array.from({ length: 8 }, () => Math.floor(r() * 256));
    const spe = (k.stats || [])[5] || 70;
    return { g, tempo: 0.9 + Math.min(0.25, Math.max(0, (spe - 30) / 520)), body: BODY[k.shape] || 'step' };
  }
  // How each body shape moves when it attacks.
  const BODY = { wings: 'swoop', 'bug-wings': 'zigzag', squiggle: 'slither', fish: 'dive', ball: 'bounce', blob: 'bounce', quadruped: 'dash', legs: 'dash', upright: 'lean', humanoid: 'lean', arms: 'lean', tentacles: 'sway', heads: 'bob', armor: 'heavy' };
  const MOTIFS = ['heart', 'star', 'spark', 'leaf', 'drop', 'bubble', 'feather', 'shard', 'dot', 'wisp', 'ring', 'flame'];
  const IMPACTS = ['star', 'dot', 'shard', 'ring', 'dust', 'spark'];

  // ---------------------------------------------------------------- colours
  const hex = (c) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const rgba = (c, a) => { const [r, g, b] = hex(c); return `rgba(${r},${g},${b},${a})`; };
  const mix = (a, b, t) => { const x = hex(a), y = hex(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const shiftHue = (c, deg) => {
    let [r, g, b] = hex(c).map((v) => v / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2;
    if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
    h = (h + deg + 360) % 360; const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return '#' + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
  };
  // How each type looks and moves: main and second colour, particle shape, motion, glow.
  const TYPE = {
    normal: { c: '#f2ecd8', c2: '#b8ae98', p: 'dust', m: 'burst' }, fire: { c: '#ff6a1a', c2: '#ffd34a', p: 'flame', m: 'rise', glow: 1 },
    water: { c: '#3a9cff', c2: '#c8ecff', p: 'drop', m: 'fall' }, electric: { c: '#ffe23a', c2: '#ffffff', p: 'spark', m: 'jag', glow: 1 },
    grass: { c: '#52c83a', c2: '#c8ff8a', p: 'leaf', m: 'spin' }, ice: { c: '#9fe8ff', c2: '#ffffff', p: 'shard', m: 'drift', glow: 1 },
    fighting: { c: '#e0503a', c2: '#ffd0a0', p: 'star', m: 'burst' }, poison: { c: '#a64ad8', c2: '#e8b0ff', p: 'bubble', m: 'rise' },
    ground: { c: '#d8a24a', c2: '#7a5a32', p: 'rock', m: 'fall' }, flying: { c: '#cfe6ff', c2: '#ffffff', p: 'feather', m: 'swirl' },
    psychic: { c: '#ff5aa0', c2: '#ffd0e8', p: 'ring', m: 'pulse', glow: 1 }, bug: { c: '#a2c832', c2: '#e8ff9a', p: 'dot', m: 'swarm' },
    rock: { c: '#b49a68', c2: '#5e5038', p: 'rock', m: 'fall' }, ghost: { c: '#7a52c0', c2: '#cdb4ff', p: 'wisp', m: 'drift', glow: 1 },
    dragon: { c: '#6252ff', c2: '#ffb44a', p: 'flame', m: 'swirl', glow: 1 }, dark: { c: '#3e3046', c2: '#a274b6', p: 'shadow', m: 'burst' },
    steel: { c: '#c4ccdc', c2: '#ffffff', p: 'shard', m: 'burst', glow: 1 }, fairy: { c: '#ff8ad2', c2: '#ffffff', p: 'star', m: 'twinkle', glow: 1 },
  };
  const STATUS = { brn: '#ff6a1a', psn: '#a64ad8', tox: '#7a2aa8', par: '#ffe23a', slp: '#8aa0d8', frz: '#9fe8ff', conf: '#ffb84a' };
  // Natures that hurry or take their time (the tempo of everything the Pokémon does).
  const QUICK = new Set(['hasty', 'jolly', 'timid', 'naive']), SLOW = new Set(['brave', 'relaxed', 'quiet', 'sassy']);
  // Personalities: how big, how quick and what extra flourish (release 13b's 28 personalities).
  const FLAIR = {
    rowdy: { size: 1.12, tempo: 1.05, extra: 'shake' }, 'absent-minded': { tempo: 0.9, extra: 'wobble' }, jittery: { tempo: 1.12, extra: 'jitter' },
    excited: { tempo: 1.15, extra: 'hop' }, charismatic: { size: 1.08, extra: 'sparkle' }, calm: { tempo: 0.88 }, intense: { size: 1.1, extra: 'shake' },
    'zoned-out': { tempo: 0.85, extra: 'wobble' }, joyful: { extra: 'hop' }, angry: { size: 1.15, extra: 'shake' }, smiley: { extra: 'sparkle' },
    teary: { tempo: 0.92, extra: 'drip' }, upbeat: { tempo: 1.08, extra: 'hop' }, peeved: { size: 1.06, extra: 'jitter' }, intellectual: { tempo: 0.95, extra: 'ring' },
    ferocious: { size: 1.18, tempo: 1.05, extra: 'shake' }, crafty: { tempo: 1.1, extra: 'feint' }, scowling: { size: 1.05 }, kindly: { tempo: 0.95, extra: 'sparkle' },
    flustered: { tempo: 1.12, extra: 'jitter' }, 'pumped-up': { size: 1.12, tempo: 1.1, extra: 'hop' }, 'zero-energy': { size: 0.9, tempo: 0.82 },
    prideful: { size: 1.12, extra: 'pose' }, unsure: { tempo: 0.9, extra: 'feint' }, humble: { size: 0.94 }, thorny: { size: 1.06, extra: 'pose' },
    vigor: { size: 1.1, tempo: 1.12 }, slump: { size: 0.9, tempo: 0.85, extra: 'drip' },
  };

  // Small pixel pictures that pop on a hit (release 14a): what the move is made of.
  const ICONS = {
    fist: ['.XXXX..', 'XXXXXX.', 'XXXXXXX', 'XXXXXXX', '.XXXXXX', '..XXXX.'],
    boot: ['..XXX..', '..XXX..', '..XXX..', '..XXXX.', '.XXXXXX', 'XXXXXXX'],
    note: ['...XX..', '...X.X.', '...X...', '...X...', '.XXX...', 'XXXX...', '.XX....'],
    gear: ['.X.X.X.', 'XXXXXXX', '.XX.XX.', 'XX...XX', '.XX.XX.', 'XXXXXXX', '.X.X.X.'],
    bone: ['XX...XX', 'XXXXXXX', 'XX...XX'],
    link: ['XXXX', 'X..X', 'X..X', 'XXXX'],
    heart: ['.X.X.', 'XXXXX', 'XXXXX', '.XXX.', '..X..'],
    star: ['..X..', '.XXX.', 'XXXXX', '.X.X.'],
  };

  // ---------------------------------------------------------------- easing
  const EASE = {
    linear: (t) => t, decel: (t) => 1 - (1 - t) * (1 - t), accel: (t) => t * t, swing: (t) => 0.5 - Math.cos(t * Math.PI) / 2,
    back: (t) => { const c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); },
    ballistic: (t) => t, bounce: (t) => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375; return n * (t -= 2.625 / d) * t + 0.984375; },
  };

  // ---------------------------------------------------------------- the stage
  function createStage(field, getImg) {
    const cv = document.createElement('canvas');
    cv.className = 'wb-fxstage';
    cv.setAttribute('aria-hidden', 'true');
    cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;image-rendering:pixelated;z-index:4';
    field.append(cv);
    const g = cv.getContext('2d');
    const st = { cv, g, field, getImg, k: 3, w: 0, h: 0, parts: [], shapes: [], running: 0, raf: 0, lastT: 0, frames: [], skip: false, tint: null };
    // The pixel size: the sprites' own (shown width ÷ picture width), whole numbers only.
    const measure = () => {
      const fw = field.clientWidth || 1, fh = field.clientHeight || 1;
      const im = getImg('foe') || getImg('me');
      let k = 3;
      // The battle enlarges sprites with a CSS scale, so the shown size is the box on screen.
      if (im && im.naturalWidth) { const r = im.getBoundingClientRect(); if (r.width) k = Math.max(1, Math.round(r.width / im.naturalWidth)); }
      else k = Math.max(2, Math.round(Math.min(fw / 200, fh / 150)));
      st.k = k; st.w = Math.ceil(fw / k); st.h = Math.ceil(fh / k);
      if (cv.width !== st.w || cv.height !== st.h) { cv.width = st.w; cv.height = st.h; }
      g.imageSmoothingEnabled = false; // a resize turns it back on
    };
    st.measure = measure;
    measure();
    if (root.ResizeObserver) { let q = 0; const ro = new ResizeObserver(() => { cancelAnimationFrame(q); q = requestAnimationFrame(measure); }); ro.observe(field); st.ro = ro; }
    for (const s of ['me', 'foe']) { const im = getImg(s); if (im) im.addEventListener('load', measure); }
    // Where things are, in stage pixels: a Pokémon's box, centre, mouth (its front edge, from its picture), feet.
    st.box = (who) => {
      const im = getImg(who); const fr = field.getBoundingClientRect();
      if (!im) return { x: st.w / 2, y: st.h / 2, w: 24, h: 24 };
      const r = im.getBoundingClientRect();
      return { x: (r.left - fr.left) / st.k, y: (r.top - fr.top) / st.k, w: r.width / st.k, h: r.height / st.k };
    };
    st.point = (who, where, look) => {
      const b = st.box(who), L = look || {};
      const back = who === 'me';
      const fx = (v) => b.x + (back ? 1 - v / 96 : v / 96) * b.w, fy = (v) => b.y + (v / 96) * b.h;
      if (where === 'mouth' && L.mouth) return { x: fx(L.mouth[0]), y: fy(L.mouth[1]) };
      if (where === 'feet' && L.feet) return { x: fx(L.feet[0]), y: fy(L.feet[1]) };
      if (where === 'head' && L.box) return { x: fx(L.box[0] + L.box[2] / 2), y: fy(L.box[1] + L.box[3] * 0.15) };
      if (L.box) return { x: fx(L.box[0] + L.box[2] / 2), y: fy(L.box[1] + L.box[3] / 2) };
      return { x: b.x + b.w / 2, y: b.y + b.h * 0.55 };
    };
    st.size = (who, look) => { const b = st.box(who), L = look || {}; const s = L.box ? Math.max(L.box[2], L.box[3]) / 96 : 0.6; return Math.max(8, Math.max(b.w, b.h) * s); };
    st.destroy = () => { cancelAnimationFrame(st.raf); if (st.ro) st.ro.disconnect(); cv.remove(); };
    return st;
  }

  // ---------------------------------------------------------------- drawing
  function drawParticle(g, p) {
    const a = Math.max(0, Math.min(1, p.alpha * (1 - p.age / p.life) * (p.fadeIn ? Math.min(1, p.age / p.fadeIn) : 1)));
    if (a <= 0.01) return;
    const s = Math.max(1, Math.round(p.size + (p.size2 - p.size) * (p.age / p.life)));
    const x = Math.round(p.x), y = Math.round(p.y);
    g.globalAlpha = a;
    g.globalCompositeOperation = p.glow ? 'lighter' : 'source-over';
    const col = p.c2 ? mix(p.c, p.c2, Math.min(1, p.age / p.life)) : p.c;
    g.fillStyle = col;
    switch (p.shape) {
      case 'spark': { const l = s + 2, ang = p.rot; g.fillRect(x, y, 1, 1); for (let i = 1; i < l; i++) g.fillRect(Math.round(x + Math.cos(ang) * i), Math.round(y + Math.sin(ang) * i), 1, 1); break; }
      case 'leaf': { const ca = Math.cos(p.rot), sa = Math.sin(p.rot); for (let i = -s; i <= s; i++) { const w = Math.max(0, s - Math.abs(i)) > 0 ? 1 : 0; g.fillRect(Math.round(x + ca * i), Math.round(y + sa * i), 1 + w, 1); } break; }
      case 'shard': { const ca = Math.cos(p.rot), sa = Math.sin(p.rot); for (let i = 0; i <= s + 1; i++) g.fillRect(Math.round(x + ca * i), Math.round(y + sa * i), i < s ? 2 : 1, 1); break; }
      case 'drop': g.fillRect(x, y - 1, 1, 1); g.fillRect(x - 1, y, 3, s); break;
      case 'ring': g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); g.arc(x + 0.5, y + 0.5, s, 0, Math.PI * 2); g.stroke(); break;
      case 'bubble': g.strokeStyle = col; g.lineWidth = 1; g.beginPath(); g.arc(x + 0.5, y + 0.5, Math.max(1, s), 0, Math.PI * 2); g.stroke(); g.fillRect(x - 1, y - 1, 1, 1); break;
      case 'star': g.fillRect(x - s, y, s * 2 + 1, 1); g.fillRect(x, y - s, 1, s * 2 + 1); if (s > 1) g.fillRect(x - 1, y - 1, 3, 3); break;
      case 'heart': g.fillRect(x - 1, y, 1, 1); g.fillRect(x + 1, y, 1, 1); g.fillRect(x - 2, y + 1, 5, 1); g.fillRect(x - 1, y + 2, 3, 1); g.fillRect(x, y + 3, 1, 1); break;
      case 'feather': { const ca = Math.cos(p.rot), sa = Math.sin(p.rot); for (let i = 0; i < s + 2; i++) g.fillRect(Math.round(x + ca * i), Math.round(y + sa * i + (i % 2)), 1, 1); break; }
      case 'wisp': case 'shadow': case 'flame': case 'dust': {
        const r = s; g.beginPath(); g.ellipse(x, y, r, r * (p.shape === 'flame' ? 1.3 : 1), 0, 0, Math.PI * 2); g.fill();
        if (p.shape === 'flame' && r > 1) { g.fillStyle = p.c2 || '#fff'; g.fillRect(x - 1, y, 2, 1); }
        break;
      }
      case 'rock': g.fillRect(x - s, y - s, s * 2, s * 2); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x - s, y + s - 1, s * 2, 1); break;
      default: g.fillRect(x - (s >> 1), y - (s >> 1), s, s);
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }

  function frame(st, now) {
    const dt = st.lastT ? Math.min(50, now - st.lastT) : 16; st.lastT = now;
    // A slow device steps down a tier (rolling average over about half a second).
    st.frames.push(dt); if (st.frames.length > 30) st.frames.shift();
    if (st.frames.length === 30 && tier !== 'low') { const avg = st.frames.reduce((a, b) => a + b, 0) / 30; if (avg > 21) { tier = tier === 'high' ? 'normal' : 'low'; store.set('wa-fx-tier', tier); st.frames.length = 0; } }
    const g = st.g; g.clearRect(0, 0, st.w, st.h);
    if (st.tint) { const t = st.tint, k = Math.min(1, (now - t.t0) / t.ms); const a = t.a * Math.sin(Math.PI * k); if (k >= 1) st.tint = null; else { g.fillStyle = rgba(t.c, a); g.fillRect(0, 0, st.w, st.h); } }
    for (let i = st.shapes.length - 1; i >= 0; i--) { const s = st.shapes[i]; const k = (now - s.t0) / s.ms; if (k >= 1) { st.shapes.splice(i, 1); continue; } if (k >= 0) s.draw(g, Math.max(0, k), now); }
    const sec = dt / 1000;
    for (let i = st.parts.length - 1; i >= 0; i--) {
      const p = st.parts[i]; p.age += dt;
      if (p.age >= p.life) { st.parts.splice(i, 1); continue; }
      p.vx += p.ax * sec; p.vy += p.ay * sec; p.vx *= p.drag; p.vy *= p.drag; p.x += p.vx * sec; p.y += p.vy * sec; p.rot += p.vr * sec;
      if (p.wave) p.x += Math.sin((p.age / 120) + p.phase) * p.wave * sec * 10;
      drawParticle(g, p);
    }
    if (st.shapes.length || st.parts.length || st.tint || st.running > 0) st.raf = requestAnimationFrame((t) => frame(st, t));
    else { st.raf = 0; st.lastT = 0; g.clearRect(0, 0, st.w, st.h); }
  }
  function wake(st) { if (!st.raf) st.raf = requestAnimationFrame((t) => frame(st, t)); }
  const now = () => performance.now();
  function addPart(st, o) { const cap = TIERS[tier] * (settings.calm ? 0.35 : 1); if (st.parts.length >= cap) return; st.parts.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, drag: 1, age: 0, life: 500, size: 1, size2: 1, alpha: 1, rot: 0, vr: 0, glow: false, shape: 'dot', c: '#fff', phase: 0 }, o)); wake(st); }
  function addShape(st, ms, draw, delay = 0) { st.shapes.push({ t0: now() + delay, ms, draw }); wake(st); }

  // Sprite motion with the CSS translate, rotate and scale properties (the graphics chip does it; they add to the
  // battle's own enlarging transform instead of replacing it), always put back.
  const clearMotion = (el) => { el.style.translate = ''; el.style.rotate = ''; el.style.scale = ''; };
  function moveSprite(img, ms, fn, st) {
    return new Promise((res) => {
      if (!img) return res();
      const t0 = now();
      const step = (t) => {
        const k = Math.min(1, (t - t0) / ms);
        if (st.skip) { clearMotion(img); img.style.filter = ''; return res(); }
        fn(k, img);
        if (k < 1) requestAnimationFrame(step); else { clearMotion(img); res(); }
      };
      requestAnimationFrame(step);
    });
  }

  // ---------------------------------------------------------------- primitives
  // Each takes the stage, the step and the context, and returns a promise that ends when it's done.
  const sleep = (ms, st) => new Promise((r) => { const t = setTimeout(r, ms); if (st) st.onSkip = () => { clearTimeout(t); r(); }; });
  function P(st, step, cx) {
    const T = cx.type, R = cx.rand, scale = cx.scale, calm = settings.calm;
    const ms = (v) => Math.max(40, Math.round(v / cx.tempo));
    const who = (w) => (w === 'user' ? cx.user : w === 'target' ? cx.target : w);
    const pt = (spec) => {
      if (!spec) return st.point(cx.target, 'center', cx.tlook);
      const [w, where] = spec.split('.');
      const side = who(w);
      return st.point(side, where || 'center', side === cx.user ? cx.ulook : cx.tlook);
    };
    const col = (spec, fallback) => {
      if (!spec) return fallback || T.c;
      if (spec[0] === '#') return spec;
      if (spec === 'type' || spec === 'type.primary') return T.c;
      if (spec === 'type.secondary') return T.c2;
      if (spec.startsWith('user.pal')) { const i = { 'user.pal': 2, 'user.pal.vibrant': 2, 'user.pal.main': 0, 'user.pal.second': 1, 'user.pal.dark': 3 }[spec] ?? 2; return (cx.ulook && cx.ulook.pal && cx.ulook.pal[i]) || T.c2; }
      if (spec === 'status') return STATUS[cx.ail] || T.c;
      return fallback || T.c;
    };
    const n = (v, base) => Math.max(1, Math.round((typeof v === 'number' ? v : base) * scale * cx.density * (calm ? 0.35 : 1)));
    const shape = step.p || T.p;
    switch (step.do) {
      case 'wait': return sleep(ms(step.ms || 100), st);
      case 'lunge': {
        const img = st.getImg(who(step.who || 'user')); const a = st.point(who(step.who || 'user'), 'center'), b = st.point(who(step.to || 'target'), 'center');
        const style = step.style || cx.body;
        const dist = (calm ? 0.04 : (step.dist ?? 0.18) * (style === 'dash' ? 1.15 : style === 'heavy' ? 0.85 : 1)) * st.k;
        const dx = (b.x - a.x) * dist, dy = (b.y - a.y) * dist, dur = ms((step.ms || 300) * (style === 'heavy' ? 1.25 : style === 'dash' ? 0.85 : 1));
        const amp = st.k * (calm ? 0.3 : 1) * (0.7 + cx.g[8] / 255 * 0.6), side = dx >= 0 ? 1 : -1;
        return moveSprite(img, dur, (k, im) => {
          const e = k < 0.45 ? EASE.decel(k / 0.45) : 1 - EASE.swing((k - 0.45) / 0.55), up = Math.sin(Math.min(1, k / 0.45) * Math.PI);
          let ox = 0, oy = 0, rot = 0;
          switch (style) {
            case 'swoop': oy = -up * 10 * amp; rot = -side * e * 8; break;
            case 'zigzag': ox = Math.sin(k * Math.PI * 6) * 3 * amp; oy = -up * 5 * amp; break;
            case 'slither': oy = Math.sin(k * Math.PI * 5) * 3 * amp; rot = Math.sin(k * Math.PI * 5) * 5; break;
            case 'dive': oy = up * 6 * amp - Math.sin(Math.min(1, k / 0.45) * Math.PI * 2) * 3 * amp; rot = side * e * 10; break;
            case 'bounce': case 'round': oy = -Math.abs(Math.sin(k * Math.PI * 3)) * 6 * amp; break;
            case 'dash': oy = up * 1.5 * amp; break;
            case 'lean': case 'tall': rot = side * e * 7; break;
            case 'sway': rot = Math.sin(k * Math.PI * 4) * 9; break;
            case 'bob': oy = Math.sin(k * Math.PI * 4) * 3 * amp; break;
            case 'heavy': rot = side * e * 3; oy = up * 1 * amp; break;
            default: oy = -up * 2 * amp;
          }
          im.style.translate = `${(dx * e + ox).toFixed(1)}px ${(dy * e + oy).toFixed(1)}px`;
          if (rot) im.style.rotate = `${rot.toFixed(1)}deg`;
          if (style === 'dash') im.style.scale = `${(1 + e * 0.06).toFixed(3)} ${(1 - e * 0.05).toFixed(3)}`;
        }, st);
      }
      case 'shake': {
        if (calm) return sleep(ms(step.ms || 200), st);
        const img = st.getImg(who(step.who || 'target')), amp = (step.amp || 2) * st.k * Math.min(1.6, scale);
        const r = rng(cx.seed ^ 77); return moveSprite(img, ms(step.ms || 260), (k, im) => { const f = (1 - k) * amp; im.style.translate = `${((r() * 2 - 1) * f).toFixed(1)}px ${((r() * 2 - 1) * f * 0.4).toFixed(1)}px`; }, st);
      }
      case 'shakeStage': {
        if (calm) return Promise.resolve();
        const amp = (step.amp || 2) * st.k; const r = rng(cx.seed ^ 91); const f = st.field;
        return moveSprite(f, ms(step.ms || 240), (k, el) => { const a = (1 - k) * amp; el.style.translate = `${((r() * 2 - 1) * a).toFixed(1)}px ${((r() * 2 - 1) * a).toFixed(1)}px`; }, st);
      }
      case 'flash': {
        const img = st.getImg(who(step.who || 'target')); if (!img) return Promise.resolve();
        const c = col(step.color, '#ffffff'), dur = ms(step.ms || 160), times = calm ? 1 : (step.times || 1);
        return (async () => { for (let i = 0; i < times; i++) { img.style.filter = c === '#ffffff' ? 'brightness(2.4) saturate(0.2)' : `drop-shadow(0 0 ${st.k * 2}px ${c}) brightness(1.4)`; await sleep(dur / 2, st); img.style.filter = ''; await sleep(dur / 2, st); } })();
      }
      case 'tint': {
        if (calm && !step.calmOk) return Promise.resolve();
        st.tint = { c: col(step.color), a: Math.min(0.35, step.alpha || 0.22), ms: ms(step.ms || 350), t0: now() }; wake(st); return sleep(ms(step.ms || 350) * 0.5, st);
      }
      case 'hide': { const img = st.getImg(who(step.who || 'user')); if (img) img.style.opacity = '0'; return Promise.resolve(); }
      case 'show': { const img = st.getImg(who(step.who || 'user')); if (img) img.style.opacity = ''; return Promise.resolve(); }
      case 'projectile': case 'stream': {
        const from = pt(step.from || 'user.mouth'), to = pt(step.to || 'target.center');
        const count = step.do === 'stream' ? Math.max(1, Math.round((step.count || 4) * (calm ? 0.5 : 1))) : 1;
        const stagger = ms(step.stagger || 90), dur = ms(step.ms || 380), c = col(step.color), c2 = col(step.color2, T.c2), trail = col(step.trail, cx.trail);
        // A lob never leaves the top of the stage (the foe can stand near the top edge on a wide screen).
        const span = Math.hypot(to.x - from.x, to.y - from.y) || 1, room = Math.max(0, (from.y + to.y) / 2 - 6) / span;
        const size = (step.size || 3) * scale, arc = Math.max(-room, (step.arc ?? (T.m === 'fall' ? -0.25 : 0)) + cx.arcBias), wob = (step.wobble ?? (T.m === 'swirl' || T.m === 'drift' ? 3 : 0)) + cx.wobble;
        const spread = (step.spread || 6) * cx.spread;
        for (let i = 0; i < count; i++) {
          const off = (R() - 0.5) * spread, phase = R() * 6;
          addShape(st, dur, (g, k) => {
            const e = (EASE[step.ease] || EASE.decel)(k);
            const x = from.x + (to.x - from.x) * e, y = from.y + (to.y - from.y) * e + Math.sin(e * Math.PI) * arc * Math.hypot(to.x - from.x, to.y - from.y) + Math.sin(e * 9 + phase) * wob + off * (1 - Math.abs(0.5 - e) * 2);
            const s = Math.max(1, Math.round(size * (step.grow ? 0.5 + e * 0.8 : 1)));
            g.globalCompositeOperation = T.glow ? 'lighter' : 'source-over';
            g.fillStyle = rgba(c, 0.55); g.beginPath(); g.arc(Math.round(x), Math.round(y), s + 1, 0, Math.PI * 2); g.fill();
            g.fillStyle = c2; g.beginPath(); g.arc(Math.round(x), Math.round(y), Math.max(1, s - 1), 0, Math.PI * 2); g.fill();
            g.globalCompositeOperation = 'source-over';
            if (R() < 0.6 * cx.density) addPart(st, { x, y, vx: (R() - 0.5) * 20, vy: (R() - 0.5) * 20 + (T.m === 'rise' ? -25 : T.m === 'fall' ? 25 : 0), life: 260, size: Math.max(1, s - 1), size2: 0, c: trail, shape, glow: !!T.glow, rot: R() * 6 });
            // Its personal motif, from its DNA, woven into the trail.
            if (R() < 0.12) addPart(st, { x, y, vx: (R() - 0.5) * 16, vy: (R() - 0.5) * 16 - 8, life: 340, size: 1, c: cx.motifColor, shape: cx.motif, glow: true, rot: R() * 6 });
            if (cx.shiny && R() < 0.15) addPart(st, { x, y, vx: 0, vy: -10, life: 300, size: 1, c: '#fff6a0', shape: 'star', glow: true });
          }, i * stagger);
        }
        return sleep(dur + (count - 1) * stagger, st);
      }
      case 'beam': case 'bolt': {
        const from = pt(step.from || 'user.mouth'), to = pt(step.to || 'target.center');
        const dur = ms(step.ms || 520), w = Math.max(1, Math.round((step.width || 3) * Math.min(1.5, scale)) + cx.beamAdd), c = col(step.color), c2 = col(step.color2, T.c2);
        const bolt = step.do === 'bolt' || T.m === 'jag';
        addShape(st, dur, (g, k) => {
          const grow = Math.min(1, k / 0.3), fade = k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1;
          const ex = from.x + (to.x - from.x) * grow, ey = from.y + (to.y - from.y) * grow;
          g.globalAlpha = fade; g.globalCompositeOperation = 'lighter';
          if (bolt) {
            const segs = 7; let px = from.x, py = from.y; const r = rng(cx.seed + Math.floor(now() / 60));
            for (let i = 1; i <= segs; i++) { const t = i / segs; const nx = from.x + (ex - from.x) * t + (i < segs ? (r() - 0.5) * 8 : 0), ny = from.y + (ey - from.y) * t + (i < segs ? (r() - 0.5) * 8 : 0); g.strokeStyle = c; g.lineWidth = w + 1; g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke(); g.strokeStyle = c2; g.lineWidth = 1; g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke(); px = nx; py = ny; }
          } else {
            const wob = Math.sin(k * 40) * 0.5;
            g.strokeStyle = rgba(c, 0.6); g.lineWidth = w + 2 + wob; g.beginPath(); g.moveTo(from.x, from.y); g.lineTo(ex, ey); g.stroke();
            g.strokeStyle = c2; g.lineWidth = Math.max(1, w - 1); g.beginPath(); g.moveTo(from.x, from.y); g.lineTo(ex, ey); g.stroke();
          }
          g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
          if (grow >= 1 && R() < 0.5) addPart(st, { x: to.x, y: to.y, vx: (R() - 0.5) * 60, vy: (R() - 0.5) * 60, life: 220, size: 1, c: c2, shape: bolt ? 'spark' : shape, glow: true, rot: R() * 6 });
        });
        return sleep(dur * 0.85, st);
      }
      case 'burst': {
        const at = pt(step.pos || 'target.center'), count = n(step.count, 12), c = col(step.color), c2 = col(step.color2, T.c2);
        const sp = (step.speed || 70) * Math.min(1.4, scale), life = step.life || 420, base = cx.burstRot + R() * 0.5;
        for (let i = 0; i < count; i++) {
          const a = base + (i / count) * Math.PI * 2 + (R() - 0.5) * 0.7, v = sp * (0.5 + R() * 0.7);
          addPart(st, { x: at.x, y: at.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + (T.m === 'rise' ? -20 : 0), ay: step.gravity ?? (T.m === 'fall' ? 140 : T.m === 'rise' ? -60 : 0), drag: 0.97, life: life * (0.7 + R() * 0.5), size: (step.size || 2) * Math.min(1.5, scale), size2: 0, c, c2, shape: step.p || shape, glow: !!T.glow, rot: a, vr: (R() - 0.5) * 8 });
        }
        return sleep(ms(step.hold || 120), st);
      }
      case 'ring': {
        const at = pt(step.pos || 'target.center'), c = col(step.color), dur = ms(step.ms || 420), r0 = (step.r0 ?? 2), r1 = (step.r1 || 0.6) * st.size(who(step.on || 'target'), cx.tlook), times = (step.times || 1) + (step.times > 1 ? cx.ringExtra : 0);
        for (let i = 0; i < times; i++) addShape(st, dur, (g, k) => { const e = EASE.decel(k); g.globalAlpha = 1 - k; g.globalCompositeOperation = T.glow ? 'lighter' : 'source-over'; g.strokeStyle = c; g.lineWidth = Math.max(1, Math.round(2 * (1 - k))); g.beginPath(); g.ellipse(Math.round(at.x), Math.round(at.y), r0 + (r1 - r0) * e, (r0 + (r1 - r0) * e) * (step.flat ? 0.45 : 1), 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }, i * ms(step.gap || 120));
        return sleep(dur * 0.6 + (times - 1) * ms(step.gap || 120), st);
      }
      case 'slash': case 'bite': {
        const at = pt(step.pos || 'target.center'), c = col(step.color, '#ffffff'), dur = ms(step.ms || 260), size = st.size(cx.target, cx.tlook) * (step.len || 0.55), count = step.count || (step.do === 'bite' ? 2 : 3);
        const base = (step.angle ?? (R() * 0.8 - 0.4)) + (cx.user === 'me' ? -0.6 : 0.6);
        for (let i = 0; i < count; i++) {
          const off = (i - (count - 1) / 2) * (step.do === 'bite' ? size * 0.5 : 4), a = base + (R() - 0.5) * 0.25;
          addShape(st, dur, (g, k) => {
            const grow = Math.min(1, k / 0.4), fade = k > 0.5 ? 1 - (k - 0.5) / 0.5 : 1;
            g.globalAlpha = fade; g.strokeStyle = c; g.lineWidth = 1;
            if (step.do === 'bite') {
              const y = at.y + (i === 0 ? -1 : 1) * (size * 0.5) * (1 - EASE.accel(grow));
              for (let t = -2; t <= 2; t++) { const x = at.x + t * size * 0.18; g.beginPath(); g.moveTo(x - 1.5, y); g.lineTo(x, y + (i === 0 ? 3 : -3)); g.lineTo(x + 1.5, y); g.stroke(); }
            } else {
              const len = size * grow, cxp = at.x + Math.cos(a + Math.PI / 2) * off, cyp = at.y + Math.sin(a + Math.PI / 2) * off;
              g.beginPath(); g.moveTo(cxp - Math.cos(a) * size / 2, cyp - Math.sin(a) * size / 2); g.quadraticCurveTo(cxp + Math.cos(a + 1.2) * 3, cyp + Math.sin(a + 1.2) * 3, cxp - Math.cos(a) * size / 2 + Math.cos(a) * len, cyp - Math.sin(a) * size / 2 + Math.sin(a) * len); g.stroke();
            }
            g.globalAlpha = 1;
          }, i * ms(step.stagger || 60));
        }
        return sleep(dur + count * ms(step.stagger || 60) * 0.6, st);
      }
      case 'fall': case 'rise': {
        const side = who(step.on || (step.do === 'rise' ? 'user' : 'target')), b = st.box(side), L = side === cx.user ? cx.ulook : cx.tlook;
        const ctr = st.point(side, 'center', L), wide = st.size(side, L) * 0.6, count = n(step.count, 14), c = col(step.color), dur = ms(step.ms || 600);
        for (let i = 0; i < count; i++) {
          const x = ctr.x + (R() - 0.5) * wide * 1.6, delay = R() * dur * 0.6;
          if (step.do === 'fall') addPart(st, { x, y: b.y - 6 - R() * 12, vy: 60 + R() * 60, ay: 120, life: 500, size: (step.size || 2) * Math.min(1.4, scale), c, c2: col(step.color2, T.c2), shape: step.p || shape, glow: !!T.glow, rot: Math.PI / 2, vr: (R() - 0.5) * 4, fadeIn: 60, age: -delay });
          else addPart(st, { x, y: ctr.y + wide * 0.5, vy: -(40 + R() * 40), life: 600, size: (step.size || 1) + 1, c, shape: step.p || 'star', glow: true, wave: 0.5, phase: R() * 6, fadeIn: 80, age: -delay });
        }
        return sleep(dur * 0.7, st);
      }
      case 'orbit': case 'aura': {
        const side = who(step.on || 'user'), L = side === cx.user ? cx.ulook : cx.tlook, ctr = st.point(side, 'center', L), rad = st.size(side, L) * 0.55, c = col(step.color), dur = ms(step.ms || 700), count = step.do === 'orbit' ? (step.count || 6) : 0;
        addShape(st, dur, (g, k) => {
          const pulse = Math.sin(k * Math.PI);
          g.globalCompositeOperation = 'lighter';
          if (step.do === 'aura') { g.globalAlpha = 0.35 * pulse; g.fillStyle = c; g.beginPath(); g.ellipse(Math.round(ctr.x), Math.round(ctr.y), rad * (0.9 + 0.1 * pulse), rad * 1.05, 0, 0, Math.PI * 2); g.fill(); }
          for (let i = 0; i < count; i++) { const a = k * Math.PI * 4 + (i / count) * Math.PI * 2; g.globalAlpha = pulse; g.fillStyle = i % 2 ? c : T.c2; g.fillRect(Math.round(ctr.x + Math.cos(a) * rad), Math.round(ctr.y + Math.sin(a) * rad * 0.45), 2, 2); }
          g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
        });
        return sleep(dur * 0.8, st);
      }
      case 'weather': {
        const kind = step.kind, dur = ms(step.ms || 900), count = n(step.count, 40);
        for (let i = 0; i < count; i++) {
          const delay = R() * dur * 0.7, x = R() * st.w;
          if (kind === 'rain') addPart(st, { x, y: -4, vx: -30, vy: 220, life: 700, size: 3, c: '#9fd0ff', shape: 'spark', rot: Math.PI * 0.6, age: -delay });
          else if (kind === 'sun') addPart(st, { x, y: R() * st.h * 0.5, vy: 10, life: 800, size: 1, c: '#fff1a0', shape: 'star', glow: true, age: -delay });
          else if (kind === 'sand') addPart(st, { x: -4, y: R() * st.h, vx: 160 + R() * 60, vy: 10, life: 700, size: 1, c: '#d8b878', shape: 'dot', age: -delay });
          else addPart(st, { x, y: -4, vx: 20, vy: 90, life: 900, size: 1, c: '#ffffff', shape: 'shard', vr: 3, age: -delay });
        }
        st.tint = { c: { rain: '#3a6ab0', sun: '#ffc04a', sand: '#b08a40', hail: '#bfe8ff' }[kind] || '#ffffff', a: 0.16, ms: dur, t0: now() }; wake(st);
        return sleep(dur * 0.6, st);
      }
      // ---------------------------------------------------------------- release 14a's pieces
      case 'charge': { // energy gathering at a point (the mouth by default), then held a moment
        const at = pt(step.pos || 'user.mouth'), c = col(step.color), dur = ms(step.ms || 380), count = n(step.count, 14), rad = (step.r || 0.7) * st.size(cx.user, cx.ulook);
        for (let i = 0; i < count; i++) {
          const a = R() * Math.PI * 2, r = rad * (0.6 + R() * 0.5), life = dur * (0.6 + R() * 0.4);
          addPart(st, { x: at.x + Math.cos(a) * r, y: at.y + Math.sin(a) * r, vx: -Math.cos(a) * r / (life / 1000), vy: -Math.sin(a) * r / (life / 1000), life, size: 1, size2: 2, c, c2: T.c2, shape: step.p || 'dot', glow: true, fadeIn: 60, age: -R() * dur * 0.3 });
        }
        addShape(st, dur, (g, k) => { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.25 + 0.55 * k; g.fillStyle = c; g.beginPath(); g.arc(Math.round(at.x), Math.round(at.y), 1 + k * (step.glowR || 4) * Math.min(1.5, scale), 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; });
        return sleep(dur, st);
      }
      case 'vine': case 'chain': { // a vine or chain that lashes out, bends and snaps back
        const from = pt(step.from || 'user.mouth'), to = pt(step.to || 'target.center'), dur = ms(step.ms || 520), c = col(step.color, step.do === 'chain' ? '#9aa4b4' : '#3f8a2a'), c2 = col(step.color2, step.do === 'chain' ? '#dfe6f0' : '#7fd858');
        const curl = (step.curl ?? ((cx.mg[1] / 255) - 0.5)) * Math.hypot(to.x - from.x, to.y - from.y) * 0.5, nx = -(to.y - from.y), ny = to.x - from.x, nl = Math.hypot(nx, ny) || 1;
        const ctl = { x: (from.x + to.x) / 2 + (nx / nl) * curl, y: (from.y + to.y) / 2 + (ny / nl) * curl };
        addShape(st, dur, (g, k) => {
          const reach = k < 0.45 ? EASE.decel(k / 0.45) : k < 0.7 ? 1 : 1 - EASE.accel((k - 0.7) / 0.3), segs = 14;
          let px = from.x, py = from.y;
          for (let i = 1; i <= segs * reach; i++) {
            const t = i / segs, x = (1 - t) * (1 - t) * from.x + 2 * (1 - t) * t * ctl.x + t * t * to.x, y = (1 - t) * (1 - t) * from.y + 2 * (1 - t) * t * ctl.y + t * t * to.y + Math.sin(t * 9 + k * 20) * (1 - reach) * 2;
            g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke();
            if (step.do === 'chain' ? i % 2 === 0 : i % 3 === 0) { g.fillStyle = c2; g.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, step.do === 'chain' ? 2 : 1); }
            px = x; py = y;
          }
          if (reach > 0.95) { g.fillStyle = '#ffffff'; g.fillRect(Math.round(px) - 1, Math.round(py) - 1, 3, 3); }
        });
        return sleep(dur * 0.75, st);
      }
      case 'wave': { // a rolling wave (or a wall of wind or flame) sweeping across to the target
        const a = pt('user.feet'), b = pt('target.feet'), dur = ms(step.ms || 700), c = col(step.color), c2 = col(step.color2, T.c2), h = (step.h || 0.5) * st.size(cx.target, cx.tlook), rows = 5;
        addShape(st, dur, (g, k) => {
          const crest = a.x + (b.x - a.x + 12 * Math.sign(b.x - a.x || 1)) * EASE.decel(k), y0 = a.y + (b.y - a.y) * EASE.decel(k), fade = k > 0.8 ? 1 - (k - 0.8) / 0.2 : 1;
          g.globalAlpha = fade;
          for (let r = 0; r < rows; r++) {
            const yy = y0 - (r / rows) * h, w = 26 + r * 4;
            g.strokeStyle = r % 2 ? c2 : c; g.lineWidth = 2; g.beginPath();
            for (let x = -w; x <= 0; x += 2) { const xx = crest + x * Math.sign(b.x - a.x || 1), yy2 = yy + Math.sin((x + k * 60) * 0.35 + r) * 1.5; if (x === -w) g.moveTo(xx, yy2); else g.lineTo(xx, yy2); }
            g.stroke();
          }
          g.globalAlpha = 1;
          if (R() < 0.7) addPart(st, { x: crest, y: y0 - h, vx: (R() - 0.5) * 30, vy: -30 - R() * 30, ay: 140, life: 380, size: 1, c: c2, shape: T.p === 'flame' ? 'flame' : 'drop', glow: !!T.glow });
        });
        return sleep(dur * 0.85, st);
      }
      case 'pillar': { // a column bursting up under the target (Flare Blitz, Fire Spin, Geyser-like moves)
        const f0 = pt('target.feet'), dur = ms(step.ms || 620), c = col(step.color), c2 = col(step.color2, T.c2), w = (step.w || 0.4) * st.size(cx.target, cx.tlook), H = (step.h || 1.5) * st.size(cx.target, cx.tlook);
        addShape(st, dur, (g, k) => {
          const up = Math.min(1, k / 0.35), fade = k > 0.65 ? 1 - (k - 0.65) / 0.35 : 1, hh = H * EASE.decel(up);
          g.globalCompositeOperation = T.glow ? 'lighter' : 'source-over'; g.globalAlpha = 0.7 * fade;
          const gr = g.createLinearGradient(0, f0.y, 0, f0.y - hh); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = gr; g.fillRect(Math.round(f0.x - w / 2), Math.round(f0.y - hh), Math.round(w), Math.round(hh));
          g.globalAlpha = 0.9 * fade; g.fillStyle = c2; g.fillRect(Math.round(f0.x - w / 6), Math.round(f0.y - hh), Math.max(1, Math.round(w / 3)), Math.round(hh));
          g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
          if (R() < 0.8) addPart(st, { x: f0.x + (R() - 0.5) * w, y: f0.y, vy: -90 - R() * 60, life: 420, size: 1, size2: 0, c: c2, shape: step.p || shape, glow: !!T.glow });
        });
        return sleep(dur * 0.7, st);
      }
      case 'vortex': { // particles spiralling round the target, closing in and rising
        const ctr = pt(step.pos || 'target.center'), dur = ms(step.ms || 760), count = n(step.count, 18), c = col(step.color), c2 = col(step.color2, T.c2), rad = Math.max(10, (step.r || 0.65) * st.size(cx.target, cx.tlook)), dir = cx.mg[2] % 2 ? 1 : -1;
        const seeds = Array.from({ length: count }, () => [R() * Math.PI * 2, 0.6 + R() * 0.5, R()]);
        addShape(st, dur, (g, k) => {
          g.globalCompositeOperation = T.glow ? 'lighter' : 'source-over';
          // The funnel: three faint turning rings, narrower toward the top, so the shape reads on a small screen too.
          const env = Math.sin(Math.PI * Math.min(1, k * 1.2));
          g.strokeStyle = c2; g.lineWidth = 1;
          for (let j = 0; j < 3; j++) {
            const rj = rad * (1 - 0.55 * k) * (1 - j * 0.25), yj = Math.max(rj * 0.25 + 1, ctr.y + rad * 0.4 - j * rad * 0.45), turn = dir * k * Math.PI * 3 + j;
            g.globalAlpha = 0.45 * env; g.beginPath(); g.ellipse(Math.round(ctr.x), Math.round(yj), Math.max(2, rj), Math.max(1, rj * 0.25), 0, turn, turn + Math.PI * 1.4); g.stroke();
          }
          for (const [a0, rr, ph] of seeds) {
            const a = a0 + dir * k * Math.PI * 4 * rr, r = rad * rr * (1 - 0.55 * k), y = ctr.y + rad * 0.5 - k * rad * 1.1 * rr + Math.sin(a) * r * 0.25;
            g.globalAlpha = Math.sin(Math.PI * Math.min(1, k * 1.2)) * (0.6 + ph * 0.4); g.fillStyle = ph > 0.5 ? c : c2;
            const x = ctr.x + Math.cos(a) * r, yy = Math.max(1, y), s = ph > 0.75 ? 3 : 2, a2 = a - dir * 0.35, x2 = ctr.x + Math.cos(a2) * r * 1.04, y2 = Math.max(1, y + rad * 0.04 + Math.sin(a2) * r * 0.25 - Math.sin(a) * r * 0.25);
            g.fillRect(Math.round(x - s / 2), Math.round(yy - s / 2), s, s); g.globalAlpha *= 0.5; g.fillRect(Math.round(x2), Math.round(y2), 1, 1);
          }
          g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
        });
        return sleep(dur * 0.8, st);
      }
      case 'crescent': { // a crescent blade flying at the target, turning as it goes (out and back for a boomerang)
        const from = pt(step.from || 'user.center'), to = pt(step.to || 'target.center'), dur = ms(step.ms || 360), c = col(step.color, '#ffffff'), c2 = col(step.color2, T.c2), count = step.count || 1, size = (step.size || 5) * Math.min(1.4, scale);
        for (let i = 0; i < count; i++) {
          const off = (i - (count - 1) / 2) * 6;
          addShape(st, dur, (g, k) => {
            let e = EASE.linear(k); if (step.back) e = k < 0.5 ? EASE.decel(k * 2) : 1 - EASE.accel((k - 0.5) * 2);
            const x = from.x + (to.x - from.x) * e, y = from.y + (to.y - from.y) * e + off + Math.sin(e * Math.PI) * -8 * (step.arc ?? 0.5), rot = k * Math.PI * (step.spin ?? 6);
            g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(rot);
            g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, size, -1.1, 1.1); g.stroke();
            g.strokeStyle = c2; g.lineWidth = 1; g.beginPath(); g.arc(-1, 0, size - 1.5, -0.9, 0.9); g.stroke();
            g.restore();
            if (R() < 0.35) addPart(st, { x, y, life: 200, size: 1, c: cx.trail, shape: 'dot', glow: !!T.glow });
          }, i * ms(70));
        }
        return sleep(dur + (count - 1) * ms(70), st);
      }
      case 'meteor': { // rocks (or stars, or fireballs) falling from the sky onto the target
        const ctr = pt('target.center'), count = Math.max(1, Math.round((step.count || 4) * (calm ? 0.5 : 1))), dur = ms(step.ms || 520), c = col(step.color), c2 = col(step.color2, T.c2), size = (step.size || 3) * 1.3 * Math.min(1.4, scale), from = pt('target.center').x > st.w / 2 ? -1 : 1;
        for (let i = 0; i < count; i++) {
          const tx = ctr.x + (R() - 0.5) * st.size(cx.target, cx.tlook) * 0.8, ty = ctr.y + (R() - 0.5) * 8, sx = tx + from * (30 + (cx.mg[3] / 255) * 25 + R() * 25), sy = Math.max(-size, ty - 70), delay = i * ms(step.stagger || 110);
          addShape(st, dur, (g, k) => {
            const e = 0.4 * k + 0.6 * k * k, x = sx + (tx - sx) * e, y = sy + (ty - sy) * e;
            if (step.round) { // a glowing moon
              g.globalCompositeOperation = 'lighter'; g.fillStyle = rgba(c, 0.35); g.beginPath(); g.arc(Math.round(x), Math.round(y), size + 2, 0, Math.PI * 2); g.fill(); g.globalCompositeOperation = 'source-over';
              g.fillStyle = c; g.beginPath(); g.arc(Math.round(x), Math.round(y), size, 0, Math.PI * 2); g.fill();
              g.fillStyle = c2; g.beginPath(); g.arc(Math.round(x - size / 3), Math.round(y - size / 3), Math.max(1, size / 3), 0, Math.PI * 2); g.fill();
            } else {
              g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(Math.round(x - size), Math.round(y - size + 1), Math.round(size * 2), Math.round(size * 2));
              g.fillStyle = c; g.fillRect(Math.round(x - size), Math.round(y - size), Math.round(size * 2), Math.round(size * 2));
              g.fillStyle = c2; g.fillRect(Math.round(x - size), Math.round(y - size), Math.max(1, Math.round(size)), 1);
            }
            if (step.fire !== false && R() < 0.7) addPart(st, { x, y, vx: -from * 10, vy: -20, life: 260, size: 1, size2: 0, c: step.trail ? col(step.trail) : '#ffb347', shape: 'flame', glow: true });
          }, delay);
          addShape(st, 1, () => { for (let j = 0; j < 6; j++) addPart(st, { x: tx, y: ty, vx: (R() - 0.5) * 120, vy: -40 - R() * 60, ay: 220, life: 380, size: 1, c, shape: 'rock' }); }, delay + dur);
        }
        return sleep(dur + (count - 1) * ms(step.stagger || 110), st);
      }
      case 'skybolt': { // lightning from the sky onto the target (Thunder)
        const to = pt('target.center'), from = { x: to.x + (cx.mg[3] % 2 ? -1 : 1) * (24 + R() * 20), y: -2 }, dur = ms(step.ms || 520), c = col(step.color, '#fff27a');
        addShape(st, dur, (g, k) => {
          if (k > 0.3 && Math.floor(k * 7) % 2) return; // strikes, then flickers
          const r = rng(cx.seed + Math.floor(k * 7)); let px = from.x, py = from.y; const segs = 9;
          g.globalCompositeOperation = 'lighter';
          for (let i = 1; i <= segs; i++) { const t = i / segs, nx = from.x + (to.x - from.x) * t + (i < segs ? (r() - 0.5) * 12 : 0), ny = from.y + (to.y - from.y) * t; g.strokeStyle = c; g.lineWidth = 3; g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke(); g.strokeStyle = '#ffffff'; g.lineWidth = 1; g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke(); px = nx; py = ny; }
          g.globalCompositeOperation = 'source-over';
        });
        if (!calm) { st.tint = { c: '#ffffff', a: 0.22, ms: ms(220), t0: now() }; wake(st); }
        return sleep(dur * 0.8, st);
      }
      case 'ghosts': { // afterimages: faint copies of the Pokémon itself, along its rush
        const side = who(step.who || 'user'), img = st.getImg(side); if (!img || calm) return Promise.resolve();
        const b = st.box(side), a = st.point(side, 'center'), t2 = st.point(who(step.to || 'target'), 'center'), count = step.count || 3, dur = ms(step.ms || 320);
        for (let i = 1; i <= count; i++) {
          const f = (i / (count + 1)) * (step.dist || 0.35);
          addShape(st, dur, (g, k) => { g.globalAlpha = 0.35 * (1 - k) * (1 - i / (count + 2)); g.imageSmoothingEnabled = false; try { g.drawImage(img, Math.round(b.x + (t2.x - a.x) * f), Math.round(b.y + (t2.y - a.y) * f), Math.round(b.w), Math.round(b.h)); } catch (_) { /* not loaded */ } g.globalAlpha = 1; }, i * ms(40));
        }
        return Promise.resolve();
      }
      case 'icon': { // a small pixel picture that pops on the target: a fist, a boot, a note, a gear, a bone, a chain link
        const at = pt(step.pos || 'target.center'), bmp = ICONS[step.icon] || ICONS.fist, c = col(step.color, '#ffffff'), dur = ms(step.ms || 360), px = Math.max(1, Math.round((step.px || 2) * Math.min(1.4, scale) * 0.9));
        const count = step.count || 1;
        for (let i = 0; i < count; i++) {
          const ox = (R() - 0.5) * (count > 1 ? 16 : 0), oy = (R() - 0.5) * (count > 1 ? 10 : 0);
          addShape(st, dur, (g, k) => {
            const s = k < 0.3 ? 0.4 + EASE.back(k / 0.3) * 0.6 : 1, a = k > 0.6 ? 1 - (k - 0.6) / 0.4 : 1, p2 = Math.max(1, Math.round(px * s)), w = bmp[0].length * p2, hgt = bmp.length * p2;
            const x0 = Math.round(at.x + ox - w / 2), y0 = Math.round(at.y + oy - hgt / 2 - k * 4);
            g.globalAlpha = a;
            for (let yy = 0; yy < bmp.length; yy++) for (let xx = 0; xx < bmp[yy].length; xx++) if (bmp[yy][xx] === 'X') { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x0 + xx * p2 + 1, y0 + yy * p2 + 1, p2, p2); g.fillStyle = c; g.fillRect(x0 + xx * p2, y0 + yy * p2, p2, p2); }
            g.globalAlpha = 1;
          }, i * ms(90));
        }
        return sleep(dur * 0.6, st);
      }
      default: return Promise.resolve();
    }
  }

  // ---------------------------------------------------------------- what a move is (release 14a)
  // Every move gets its own move DNA from its own data (name, type, power, accuracy, PP, priority), so no two moves
  // share a recipe and a move added later gets one too; and its name says how it is delivered (a punch, a whip, a
  // beam, a lob, a wave ...). The type paints it, the move DNA varies its counts, curves and timing, and the
  // Pokémon's DNA makes it its own.
  const WORDS = [
    ['muddy water', 'wave'], ['sludge wave', 'wave'], ['double edge', 'rush'], ['thunder shock', 'bolt'], ['mud slap', 'mud'], ['crabhammer', 'fist'], ['metal sound', 'sound'], ['powder snow', 'frost'],
    ['leaf storm', 'vortex'], ['petal blizzard', 'petals'], ['shuriken', 'blade'], ['waterfall', 'rush'], ['earth power', 'erupt'], ['eruption', 'erupt'],
    ['lava', 'erupt'], ['blades', 'blade'], ['sword', 'blade'],
    ['thunderbolt', 'bolt'], ['thunder punch', 'fist'], ['fire punch', 'fist'], ['ice punch', 'fist'], ['punch', 'fist'], ['hammer', 'fist'], ['chop', 'chop'], ['slap', 'chop'],
    ['kick', 'kick'], ['stomp', 'kick'], ['fang', 'fang'], ['bite', 'fang'], ['crunch', 'fang'], ['claw', 'claw'], ['slash', 'claw'], ['swipe', 'claw'], ['scratch', 'claw'],
    ['scissor', 'cross'], ['cross', 'cross'], ['cutter', 'blade'], ['razor', 'blade'], ['edge', 'blade'], ['cut', 'blade'], ['tail', 'tail'], ['vine', 'vine'], ['whip', 'vine'],
    ['wrap', 'vine'], ['bind', 'vine'], ['horn', 'horn'], ['drill', 'drill'], ['peck', 'peck'], ['wing', 'wing'], ['headbutt', 'head'], ['head', 'head'], ['slam', 'slam'],
    ['body', 'slam'], ['tackle', 'slam'], ['rush', 'rush'], ['crash', 'rush'], ['take down', 'rush'], ['bonemerang', 'boomerang'], ['bone', 'bone'], ['throw', 'throw'],
    ['meteor', 'meteor'], ['rock', 'rocks'], ['stone', 'rocks'], ['earthquake', 'quake'], ['bulldoze', 'quake'], ['magnitude', 'quake'], ['mud', 'mud'], ['sludge', 'sludge'],
    ['acid', 'sludge'], ['smog', 'smog'], ['mist', 'smog'], ['bubble', 'bubbles'], ['hydro', 'jet'], ['aqua', 'jet'], ['water', 'jet'], ['jet', 'jet'], ['spray', 'jet'],
    ['surf', 'wave'], ['wave', 'wave'], ['whirlpool', 'vortex'], ['twister', 'vortex'], ['tornado', 'vortex'], ['spin', 'vortex'], ['storm', 'storm'], ['blizzard', 'storm'],
    ['hurricane', 'storm'], ['wind', 'gust'], ['gust', 'gust'], ['air', 'gust'], ['spore', 'spore'], ['powder', 'spore'], ['petal', 'petals'], ['blossom', 'petals'],
    ['leaf', 'leaves'], ['seed', 'seeds'], ['drain', 'drain'], ['absorb', 'drain'], ['leech', 'drain'], ['kiss', 'kiss'], ['charm', 'kiss'], ['thunder', 'skybolt'],
    ['bolt', 'bolt'], ['shock', 'bolt'], ['spark', 'bolt'], ['flare', 'flare'], ['blaze', 'flare'], ['inferno', 'flare'], ['flame', 'flame'], ['fire', 'flame'], ['ember', 'embers'],
    ['icicle', 'icicle'], ['ice', 'frost'], ['frost', 'frost'], ['freeze', 'frost'], ['shadow', 'shadow'], ['night', 'shadow'], ['dark', 'shadow'], ['psycho', 'psy'],
    ['psychic', 'psy'], ['psy', 'psy'], ['dragon', 'dragon'], ['gear', 'gears'], ['chain', 'chain'], ['iron', 'metal'], ['metal', 'metal'], ['steel', 'metal'],
    ['voice', 'sound'], ['roar', 'sound'], ['sing', 'sound'], ['screech', 'sound'], ['boom', 'sound'], ['growl', 'sound'], ['chatter', 'sound'], ['dance', 'dance'],
    ['aurora', 'aurora'], ['moon', 'moon'], ['solar', 'solar'], ['sun', 'solar'], ['swift', 'stars'], ['star', 'stars'], ['beam', 'beam'], ['ray', 'beam'], ['cannon', 'cannon'],
    ['blast', 'blast'], ['pulse', 'pulse'], ['bomb', 'bomb'], ['ball', 'orb'], ['sphere', 'orb'], ['orb', 'orb'], ['shot', 'shot'], ['bullet', 'shot'], ['spikes', 'spikes'],
    ['charge', 'charge'], ['power', 'charge'], ['focus', 'charge'], ['energy', 'charge'],
  ];
  const meaningCache = new Map();
  function meaning(m) {
    if (!m || !m.slug) return '';
    if (meaningCache.has(m.slug)) return meaningCache.get(m.slug);
    const name = ` ${(m.name || m.slug).toLowerCase().replace(/[-_]/g, ' ')} `;
    const hit = WORDS.find(([w]) => name.includes(' ' + w));
    const out = hit ? hit[1] : '';
    meaningCache.set(m.slug, out);
    return out;
  }
  function moveGenes(m) { const r = rng(hash(`${m.slug}|${m.type}|${m.power}|${m.acc}|${m.pp}|${m.prio}`)); return Array.from({ length: 8 }, () => Math.floor(r() * 256)); }
  // The move's own recipe from what it is; null when its name says nothing the rules below don't already cover.
  function semantic(m, cx) {
    const what = meaning(m), mg = cx.mg || moveGenes(m), power = m.power || 0, big = power >= 90, T = cx.type, contact = !!(m.flags && m.flags.contact), between = (a, b) => a + (mg[0] % (b - a + 1));
    const coat = T.glow && m.type !== 'normal' ? [{ do: 'aura', on: 'user', color: 'type', ms: 200 }] : [];
    const lunge = (dist, ms, extra) => Object.assign({ do: 'lunge', dist, ms }, extra || {});
    if (m.cls === 'status' && (!['kiss', 'sound', 'spore', 'charge', 'spikes', 'gust'].includes(what) || (what === 'charge' && m.target !== 'self'))) return null;
    if (contact && ['jet', 'flame', 'embers', 'bolt', 'frost', 'shadow', 'orb', 'dragon', 'gust', 'wave', 'psy', 'bubbles', 'smog', 'seeds', 'leaves', 'icicle', 'pulse', 'beam', 'shot', 'bomb', 'blast', 'cannon', 'erupt'].includes(what))
      return [...coat, { do: 'ghosts', count: 2, dist: 0.3 }, { at: '<', do: 'lunge', dist: 0.32, ms: 300, style: 'dash' }];
    if (!contact && m.cls !== 'status' && ['fist', 'chop', 'kick', 'head', 'slam', 'fang', 'bone', 'rush', 'horn', 'drill', 'peck', 'wing'].includes(what)) return [{ do: 'projectile', size: 3, ms: 360 }];
    if (!contact && ['claw', 'cross'].includes(what)) return [{ do: 'crescent', count: what === 'cross' ? 2 : 1, ms: 340, size: 6 }];
    switch (what) {
      case 'fist': case 'chop': case 'kick': case 'head': case 'slam': case 'claw': case 'fang': case 'cross': case 'bone':
        return [...coat, lunge(what === 'slam' ? 0.3 : what === 'head' ? 0.3 : 0.22, what === 'slam' ? 360 : 280, what === 'slam' ? { style: 'heavy' } : what === 'kick' ? { style: 'bounce' } : {})];
      case 'rush': return [...coat, { do: 'ghosts', count: 3, dist: 0.4 }, { at: '<', do: 'lunge', dist: 0.36, ms: 300, style: 'dash' }];
      case 'horn': case 'drill': return [...coat, { do: 'ghosts', count: 2, dist: 0.3 }, { at: '<', do: 'lunge', dist: 0.32, ms: 280, style: 'dash' }, ...(what === 'drill' ? [{ at: '<', do: 'vortex', pos: 'user.center', count: 10, r: 0.4, ms: 300, color: 'type.secondary' }] : [])];
      case 'peck': return [lunge(0.14, 140), lunge(0.16, 140), lunge(0.18, 160)];
      case 'tail': return contact ? [lunge(0.16, 240), { at: '<', do: 'crescent', from: 'user.center', count: 1, size: 7, ms: 300, spin: 2 }] : [{ do: 'crescent', count: 1, size: 7, ms: 340, spin: 3 }];
      case 'wing': return [...coat, lunge(0.2, 300, { style: 'swoop' }), { at: '<', do: 'stream', count: 4, p: 'feather', color: 'user.pal', size: 1, ms: 360, spread: 14 }];
      case 'blade': return [{ do: 'crescent', count: between(2, 3), ms: 340, size: 5, color: m.type === 'normal' ? '#ffffff' : 'type.secondary' }];
      case 'boomerang': return [{ do: 'crescent', count: 1, ms: 700, size: 6, back: true, spin: 10, color: '#f2ecd8' }];
      case 'throw': return contact ? null : [{ do: 'projectile', size: 3, ms: 380, arc: -0.45, ease: 'linear' }];
      case 'vine': return [{ do: 'vine', ms: 520 }, ...(mg[4] % 2 ? [{ at: '<', do: 'vine', ms: 520, curl: -0.4 }] : [])];
      case 'chain': return [{ do: 'chain', ms: 520 }];
      case 'meteor': return [{ do: 'charge', pos: 'user.head', ms: 300 }, { do: 'meteor', count: between(4, 6), size: 3 }];
      case 'rocks': return contact ? null : [{ do: 'meteor', count: between(3, 5), size: 2.5, fire: false, color: '#9a8662', color2: '#c8b48a', stagger: 90 }];
      case 'quake': return [{ do: 'shakeStage', amp: big ? 3 : 2, ms: 560 }, { at: '<', do: 'ring', pos: 'target.feet', on: 'target', color: '#b08a50', r1: 1.3, flat: true, times: 2 }, { at: '<', do: 'rise', on: 'target', p: 'rock', color: '#b08a50', count: big ? 14 : 9, size: 2 }];
      case 'mud': case 'sludge': return [{ do: 'stream', count: between(2, 3), size: 3, ms: 440, arc: -0.5, ease: 'linear', p: 'drop', stagger: 120 }];
      case 'smog': return [{ do: 'stream', count: 3, p: 'wisp', size: 3, ms: 520, wobble: 3 }, { do: 'vortex', count: 14, ms: 640, color: 'type' }];
      case 'bubbles': return [{ do: 'stream', count: between(5, 7), p: 'bubble', size: 2, ms: 520, wobble: 4, spread: 12, stagger: 60 }];
      case 'jet': return [{ do: 'charge', ms: 260, count: 10 }, { do: 'beam', width: big ? 5 : 3, ms: big ? 640 : 480 }, { at: '<', do: 'fall', on: 'target', p: 'drop', count: 10 }];
      case 'wave': return [{ do: 'wave', ms: big ? 760 : 640, h: big ? 0.7 : 0.5 }];
      case 'vortex': return [{ do: 'vortex', count: big ? 26 : 18, ms: 800 }];
      case 'storm': { const kind = { ice: 'hail', water: 'rain', rock: 'sand', ground: 'sand' }[m.type]; return [...(kind ? [{ do: 'weather', kind, ms: 700, count: 26 }] : []), { at: kind ? '<' : undefined, do: 'vortex', count: 22, ms: 760 }]; }
      case 'gust': return [{ do: 'stream', count: between(3, 5), p: 'feather', size: 2, ms: 420, wobble: 4, spread: 14 }, { do: 'vortex', count: 12, ms: 520, r: 0.5, color: '#e6f2ff' }];
      case 'spore': return [{ do: 'fall', on: 'target', p: 'dust', color: m.ail ? 'status' : 'type', count: 20, size: 1 }, { at: '<', do: 'vortex', count: 10, ms: 600, r: 0.5, color: 'type.secondary' }];
      case 'petals': return [{ do: 'stream', count: 4, p: 'leaf', color: '#ff9ad8', color2: '#ffffff', size: 2, ms: 460 }, { do: 'vortex', count: 24, ms: 820, color: '#ff9ad8', color2: '#ffe0f0' }];
      case 'leaves': return [{ do: 'stream', count: between(3, 5), p: 'leaf', size: 2, ms: 400, spread: 16, stagger: 70 }];
      case 'seeds': return [{ do: 'stream', count: between(4, 6), p: 'dot', size: 2, ms: 340, stagger: 60, ease: 'linear' }];
      case 'kiss': return [{ do: 'stream', from: 'user.mouth', count: 3, p: 'heart', color: '#ff7ab6', color2: '#ffd0e8', size: 2, ms: 520, arc: -0.3 }];
      case 'drain': return [{ do: 'projectile', size: 3, ms: 380 }];
      case 'skybolt': return [{ do: 'charge', pos: 'user.head', ms: 260, count: 10, color: '#fff27a' }, { do: 'skybolt' }];
      case 'bolt': return [{ do: 'charge', ms: 220, count: 10 }, { do: big ? 'bolt' : 'projectile', size: 2, ms: big ? 560 : 320 }];
      case 'flare': return [...coat, { do: 'stream', count: 3, size: 3, ms: 340 }, { do: 'pillar', h: big ? 1.8 : 1.3 }, { at: '<', do: 'vortex', count: 14, ms: 600, color: 'type.secondary' }];
      case 'flame': return big ? [{ do: 'charge', ms: 260 }, { do: 'beam', width: 4, ms: 600 }] : [{ do: 'stream', count: between(3, 5), size: 3, ms: 380, grow: true, stagger: 80 }];
      case 'embers': return [{ do: 'stream', count: between(5, 7), size: 1, ms: 340, stagger: 50, spread: 10 }];
      case 'icicle': return [{ do: 'stream', count: between(3, 5), p: 'shard', size: 2, ms: 320, stagger: 70, ease: 'linear' }];
      case 'frost': return [{ do: 'charge', ms: 240, color: '#e6fbff', count: 10 }, { do: big ? 'beam' : 'stream', count: 3, width: 3, size: 2, ms: big ? 560 : 380 }];
      case 'shadow': return [{ do: 'rise', on: 'target', p: 'wisp', color: 'type', count: 10, size: 2 }, { do: 'projectile', size: 4, ms: 420, grow: true }];
      case 'psy': return [{ do: 'ring', pos: 'user.head', on: 'user', color: 'type', r1: 0.5, times: 2 }, { do: 'ring', pos: 'target.center', color: 'type', r1: 1, times: 3, gap: 110 }, { at: '<', do: 'tint', color: 'type', alpha: 0.12, ms: 500 }];
      case 'dragon': return [{ do: 'stream', count: between(5, 7), size: 3, ms: 460, wobble: 6, stagger: 50, grow: true }];
      case 'gears': return [{ do: 'icon', icon: 'gear', pos: 'user.center', color: '#c4ccdc', ms: 300 }, { do: 'projectile', size: 3, ms: 360 }];
      case 'metal': return [{ do: 'flash', who: 'user', color: '#e6eef8' }, ...(contact ? [lunge(0.24, 280)] : [{ do: 'stream', count: 3, p: 'shard', size: 2, ms: 340 }])];
      case 'sound': return [{ do: 'ring', pos: 'user.mouth', on: 'user', color: 'type', r1: 1.2, times: 3, gap: 100 }, { at: '<', do: 'icon', icon: 'note', pos: 'user.head', color: 'type.secondary', count: 3, ms: 520 }];
      case 'aurora': return [{ do: 'wave', ms: 700, h: 0.9, color: '#9fe8ff', color2: '#ff9ad8' }];
      case 'moon': return [{ do: 'meteor', count: 1, size: 4, round: true, color: '#fff6c8', color2: '#ffffff', trail: '#ff9ad8', ms: 640 }];
      case 'solar': return [{ do: 'charge', ms: 520, count: 18, color: '#fff27a', glowR: 6 }, { do: 'beam', width: 5, ms: 640, color: '#fff27a', color2: '#ffffff' }];
      case 'stars': return [{ do: 'stream', count: between(5, 7), p: 'star', color: '#fff27a', color2: '#ffffff', size: 2, ms: 420, wobble: 3, stagger: 50 }];
      case 'beam': return [{ do: 'charge', ms: big ? 340 : 240 }, { do: 'beam', width: big ? 5 : 3, ms: big ? 680 : 520 }];
      case 'cannon': return [{ do: 'charge', ms: 320, glowR: 6 }, { do: 'shake', who: 'user', amp: 2, ms: 160 }, { at: '<', do: 'projectile', size: 5, ms: 360, grow: true }];
      case 'blast': return [{ do: 'charge', ms: 300 }, { do: 'projectile', size: 4, ms: 360, grow: true }, { do: 'pillar', h: 1.2, w: 0.5, ms: 480 }];
      case 'pulse': return [{ do: 'ring', pos: 'user.mouth', on: 'user', color: 'type', r1: 0.5, times: 2 }, { do: 'stream', count: 3, size: 3, ms: 400, grow: true }];
      case 'bomb': return [{ do: 'projectile', size: 4, ms: 480, arc: -0.6, ease: 'linear' }];
      case 'orb': return [{ do: 'charge', ms: 240 }, { do: 'projectile', size: 4, ms: 420, grow: true }];
      case 'shot': return [{ do: 'stream', count: between(2, 4), size: 2, ms: 300, ease: 'linear', stagger: 70 }];
      case 'spikes': return [{ do: 'meteor', count: 3, size: 1, fire: false, color: '#c4ccdc', color2: '#ffffff', ms: 420 }];
      case 'charge': return m.cls === 'status' ? [{ do: 'charge', pos: 'user.center', ms: 420, count: 18, r: 1 }, { at: '<', do: 'aura', on: 'user', color: 'type', ms: 500 }]
        : contact ? [{ do: 'charge', pos: 'user.center', ms: 300, count: 14, r: 1 }, { do: 'ghosts', count: 3, dist: 0.4 }, { at: '<', do: 'lunge', dist: 0.36, ms: 300, style: 'dash' }]
        : [{ do: 'charge', ms: 320, count: 16 }, { do: 'projectile', size: 4, ms: 400, grow: true }];
      case 'erupt': return [{ do: 'charge', pos: 'user.feet', ms: 260, count: 10 }, { do: 'shakeStage', amp: 1, ms: 300 }, { at: '<', do: 'pillar', h: big ? 1.8 : 1.4 }];
      default: return null;
    }
  }
  // What a hit from it looks like, on top of the burst every hit has.
  function semanticImpact(m, cx) {
    switch (meaning(m)) {
      case 'fist': case 'chop': return [{ at: '<', do: 'icon', icon: 'fist', color: '#ffffff' }];
      case 'kick': return [{ at: '<', do: 'icon', icon: 'boot', color: '#ffffff' }];
      case 'bone': case 'boomerang': return [{ at: '<', do: 'icon', icon: 'bone', color: '#f2ecd8' }];
      case 'gears': return [{ at: '<', do: 'icon', icon: 'gear', color: '#c4ccdc', count: 2 }];
      case 'chain': return [{ at: '<', do: 'icon', icon: 'link', color: '#c4ccdc', count: 3 }];
      case 'sound': return [{ at: '<', do: 'icon', icon: 'note', color: 'type.secondary', count: 2 }];
      case 'kiss': return [{ at: '<', do: 'icon', icon: 'heart', color: '#ff7ab6', count: 2 }];
      case 'stars': return [{ at: '<', do: 'icon', icon: 'star', color: '#fff27a', count: 2 }];
      case 'claw': case 'blade': case 'cross': return [{ at: '<', do: 'slash', pos: 'target.center', count: meaning(m) === 'cross' ? 2 : 3, angle: meaning(m) === 'cross' ? 0.8 : undefined }];
      case 'horn': case 'drill': case 'peck': return [{ at: '<', do: 'burst', p: 'spark', color: '#ffffff', count: 8, speed: 90 }];
      case 'mud': case 'sludge': case 'bubbles': case 'jet': case 'wave': return [{ at: '<', do: 'burst', p: 'drop', color: 'type.secondary', count: 10, speed: 70, gravity: 200 }];
      case 'flare': case 'flame': case 'embers': return [{ at: '<', do: 'rise', on: 'target', p: 'flame', color: 'type', count: 8 }];
      case 'frost': case 'icicle': return [{ at: '<', do: 'burst', p: 'shard', color: '#e6fbff', count: 8, speed: 40, life: 700 }];
      case 'rocks': case 'meteor': case 'quake': case 'erupt': return [{ at: '<', do: 'burst', p: 'rock', color: '#9a8662', count: 8, speed: 80, gravity: 220 }];
      case 'shadow': return [{ at: '<', do: 'rise', on: 'target', p: 'wisp', color: 'type', count: 8 }];
      case 'leaves': case 'petals': return [{ at: '<', do: 'burst', p: 'leaf', color: meaning(m) === 'petals' ? '#ff9ad8' : 'type', count: 10, speed: 60 }];
      default: return [];
    }
  }

  // ---------------------------------------------------------------- recipes from rules
  // A move's flags (contact, punch, bite, slicing, sound, bullet, pulse, wind, dance, powder) come with the data when
  // the build has them (release 13d); until then the move's kind, type and power decide.
  function recipeFor(move, cx) {
    const m = move || {}, f = m.flags || {}, phys = m.cls === 'physical', spec = m.cls === 'special', power = m.power || 0, T = cx.type;
    if (OVERRIDES[m.slug]) return OVERRIDES[m.slug](cx, m);
    if (!(m.special && (m.special.startsWith('weather:') || m.special.startsWith('terrain:') || ['protect', 'reflect', 'light_screen', 'attract'].includes(m.special)))) {
      const own = semantic(m, cx);
      if (own) return own;
    }
    const steps = [];
    if (m.cls === 'status' || (!phys && !spec)) {
      if (m.special && m.special.startsWith('weather:')) return [{ do: 'weather', kind: m.special.slice(8) }];
      if (m.special && m.special.startsWith('terrain:')) return [{ do: 'tint', color: 'type', alpha: 0.2, ms: 600, calmOk: true }, { at: '<', do: 'fall', on: 'target', p: 'dot' }, { at: '<', do: 'fall', on: 'user', p: 'dot' }];
      if (m.special === 'protect') return [{ do: 'aura', on: 'user', color: '#9fe8ff', ms: 600 }];
      if (m.special === 'reflect' || m.special === 'light_screen') return [{ do: 'ring', pos: 'user.center', on: 'user', color: m.special === 'reflect' ? '#ffd27a' : '#ffb0e8', r1: 0.8, times: 2 }];
      if (m.special === 'attract') return [{ do: 'stream', from: 'user.center', count: 4, p: 'heart', color: '#ff7ab6', color2: '#ffd0e8', size: 2, ms: 600, arc: -0.3 }, { do: 'burst', pos: 'target.head', p: 'heart', color: '#ff7ab6', count: 6, speed: 30 }];
      if (f.powder) return [{ do: 'fall', on: 'target', p: 'dust', color: m.ail ? 'status' : 'type', count: 18, size: 1 }, ...(m.ail ? [{ at: '<', do: 'ring', pos: 'target.center', color: 'status' }] : [])];
      if (f.sound) return [{ do: 'ring', pos: 'user.mouth', on: 'user', color: 'type', r1: 1.1, times: 3, gap: 120 }];
      if (f.dance) return [{ do: 'lunge', who: 'user', to: 'user', dist: 0, style: 'round', ms: 260 }, { at: '<', do: 'aura', on: 'user', color: 'type', ms: 700 }, { at: '<', do: 'orbit', on: 'user', color: 'type.secondary', count: 8, ms: 700 }];
      if (m.on_self || m.self) {
        const up = (m.stats || []).some((s) => s[1] > 0), heal = m.heal > 0;
        if (heal) return [{ do: 'aura', on: 'user', color: '#7fe8a0', ms: 700 }, { at: '<', do: 'rise', on: 'user', color: '#c8ffd8', p: 'star', count: 12 }];
        return [{ do: 'aura', on: 'user', color: up ? 'type' : 'user.pal', ms: 650 }, { at: '<', do: 'rise', on: 'user', color: 'type.secondary', count: 10 }];
      }
      if (m.ail) return [{ do: 'projectile', from: 'user.mouth', p: 'dot', size: 2, ms: 360 }, { do: 'ring', pos: 'target.center', color: 'status', times: 2 }, { at: '<', do: 'orbit', on: 'target', color: 'status', count: 6, ms: 600 }];
      if ((m.stats || []).length) return [{ do: 'ring', pos: 'user.center', on: 'user', color: 'type', r1: 0.5 }, { do: 'fall', on: 'target', color: '#6a6a8a', p: 'dot', count: 10 }];
      return [{ do: 'aura', on: 'user', color: 'type', ms: 500 }];
    }
    const contact = !!f.contact;
    const big = power >= 90, huge = power >= 120;
    // Moves that hit everything around: the ground shakes (Earthquake, Bulldoze, Magnitude).
    if (phys && !contact && m.type === 'ground' && /all/i.test(m.target || '')) return [{ do: 'shakeStage', amp: big ? 3 : 2, ms: 520 }, { at: '<', do: 'rise', on: 'target', p: 'rock', color: '#b08a50', count: big ? 14 : 9, size: 2 }];
    if (f.charge) steps.push({ do: 'aura', on: 'user', color: 'type', ms: 420 }, { do: 'ring', pos: 'user.center', on: 'user', color: 'type.secondary', r1: 0.6, times: 2 });
    if (contact) {
      if (f.punch) steps.push({ do: 'lunge', dist: 0.22, ms: 280 });
      else if (f.bite) steps.push({ do: 'lunge', dist: 0.2, ms: 300 });
      else steps.push({ do: 'lunge', dist: big ? 0.26 : 0.18, ms: big ? 340 : 280 });
      if (T.glow && power >= 60) steps.unshift({ do: 'aura', on: 'user', color: 'type', ms: 260 });
      return steps;
    }
    if (phys) { // shots, thrown things, rocks falling on the target
      if (['rock', 'ground'].includes(m.type) && !f.bullet) return [{ do: 'fall', on: 'target', p: 'rock', count: big ? 12 : 7, size: big ? 3 : 2 }];
      return [{ do: f.bullet || m.hits ? 'stream' : 'projectile', count: m.hits ? 3 : 1, size: 2, ms: 300, ease: 'linear', arc: m.type === 'ground' ? -0.3 : 0 }];
    }
    // Special moves.
    if (f.sound) return [{ do: 'ring', pos: 'user.mouth', on: 'user', color: 'type', r1: 1.2, times: 3, gap: 110 }, { at: '<', do: 'stream', count: 3, p: 'ring', size: 2, ms: 420 }];
    if (f.pulse) return [{ do: 'ring', pos: 'user.mouth', on: 'user', color: 'type', r1: 0.5, times: 2 }, { do: 'stream', count: 3, size: 3, ms: 400, grow: true }];
    if (f.wind || m.type === 'flying') return [{ do: 'stream', count: 5, p: 'feather', size: 2, ms: 420, wobble: 4, spread: 12 }];
    if (T.m === 'jag') return [{ do: big ? 'bolt' : 'projectile', size: 2, ms: big ? 560 : 320 }, ...(big ? [{ at: '<', do: 'tint', color: '#ffffff', alpha: 0.18, ms: 200 }] : [])];
    if (big) return [{ do: 'aura', on: 'user', color: 'type', ms: 280 }, { do: 'beam', width: huge ? 5 : 3, ms: huge ? 700 : 520 }];
    if (power >= 60) return [{ do: 'stream', count: 4, stagger: 80, size: 3, ms: 360, grow: true }];
    return [{ do: 'projectile', size: 3, ms: 360 }];
  }
  // The landing: sized by power, a critical hit and how effective it was.
  function impactFor(move, cx, hit) {
    const m = move || {}, power = m.power || 40, f = m.flags || {};
    const steps = [];
    const own = semanticImpact(m, cx);
    if (f.contact && !own.length) {
      if (f.bite) steps.push({ do: 'bite', pos: 'target.center' });
      else if (f.slicing) steps.push({ do: 'slash', pos: 'target.center', color: '#ffffff' });
      else if (f.punch) steps.push({ do: 'burst', pos: 'target.center', p: 'star', color: '#ffffff', count: 6, speed: 50 });
    } else if (f.bite) steps.push({ do: 'bite', pos: 'target.center' });
    steps.push(...own);
    steps.push({ at: '<', do: 'burst', count: Math.round(6 + power / 12), speed: 50 + power / 2 });
    steps.push({ at: '<', do: 'burst', count: Math.round(3 + power / 30), speed: 35 + power / 4, p: cx.impact, color: 'user.pal', size: 1 });
    steps.push({ at: '<', do: 'shake', who: 'target', amp: hit.crit ? 4 : power >= 90 ? 3 : 2, ms: 240 });
    steps.push({ at: '<', do: 'flash', who: 'target', times: hit.crit ? 2 : 1 });
    if (hit.crit) steps.push({ at: '<', do: 'shakeStage', amp: 2 }, { at: '<', do: 'tint', color: '#ffffff', alpha: 0.2, ms: 180 });
    if (hit.eff > 1) steps.push({ at: '<', do: 'ring', pos: 'target.center', color: '#ffd166', r1: 0.9, times: 2 });
    if (m.special === 'ohko') steps.push({ at: '<', do: 'ring', pos: 'target.center', color: '#ffffff', r1: 1.4, times: 3 }, { at: '<', do: 'tint', color: '#ffffff', alpha: 0.3, ms: 260 });
    // Draining moves send the stolen health back; recoil hurts the user.
    if ((m.drain || 0) > 0) steps.push({ do: 'stream', from: 'target.center', to: 'user.center', count: 4, p: 'dot', color: '#7fe8a0', color2: '#d8ffe0', size: 2, ms: 420, arc: -0.2 });
    if ((m.drain || 0) < 0) steps.push({ do: 'flash', who: 'user', color: '#ff5a5a' });
    return steps;
  }
  // Hand-made recipes (release 13f grows this list); each gets the context and the move.
  const OVERRIDES = {};

  // ---------------------------------------------------------------- running a recipe
  async function run(st, steps, cx) {
    st.running++; st.skip = false;
    try {
      // Steps run one after another; a step marked '<' starts with the one before it.
      let group = [], groupStart = Promise.resolve();
      const all = [];
      for (const step of steps) {
        if (st.skip) break;
        if (step.at !== '<') { groupStart = Promise.all(group); group = []; await groupStart; }
        const p = groupStart.then(() => (st.skip ? null : P(st, step, cx)));
        group.push(p); all.push(p);
      }
      await Promise.all(all);
    } finally { st.running--; }
  }

  // The context: who is who, how the move and the Pokémon look, the tempo and the size.
  function context(st, o) {
    const T = TYPE[o.type] || TYPE.normal, u = o.userMon || {}, t = o.targetMon || {}, ulook = o.ulook || null;
    const fl = FLAIR[u.pers] || {};
    const nature = (u.nature || '').toLowerCase();
    // Its DNA and its kind's: every number below comes from them, its traits and its picture.
    const g = genes(u.dna, `${u.sp}:${u.id}:${u.gender}:${u.size}:${u.pers}`);
    const kind = kindGenes(o.kind || null, u.sp);
    let tempo = (QUICK.has(nature) ? 1.12 : SLOW.has(nature) ? 0.9 : 1) * (fl.tempo || 1) * kind.tempo * (0.88 + (g[0] / 255) * 0.24) * (settings.speed === 'fast' ? 2 : 1);
    if (o.lab) tempo *= o.lab;
    const sizeMul = (0.85 + 0.3 * ((u.size ?? 128) / 255)) * (0.9 + (g[1] / 255) * 0.2);
    const seed = hash(`${u.dna || u.sp || ''}:${o.move || ''}`);
    const mg = o.moveData && o.moveData.slug ? moveGenes(o.moveData) : [128, 128, 128, 128, 128, 128, 128, 128];
    const R = rng(seed);
    const pal = ulook && ulook.pal ? ulook.pal : null;
    // The trail takes the Pokémon's own colour (which one, and how much, from its genes), nudged toward the type so the
    // move stays readable; females a touch lighter, shinies sparkle; a hue turn of its own for each move.
    const own = pal ? pal[g[12] % 2 ? 1 : 2] : T.c2;
    let trail = pal ? mix(own, T.c2, 0.2 + (g[7] / 255) * 0.5) : T.c2;
    if (u.gender === 'f') trail = mix(trail, '#ffffff', 0.18);
    const hueTurn = ((g[2] / 255) - 0.5) * 36 + (R() - 0.5) * 8;
    const type = { ...T, c: shiftHue(T.c, hueTurn * 0.4), c2: shiftHue(T.c2, hueTurn) };
    const motif = MOTIFS[(g[15] + kind.g[0]) % MOTIFS.length];
    const flair = fl.extra || ['', 'hop', 'sparkle', 'ring', 'pose', 'jitter', '', 'drip'][g[9] % 8];
    return {
      st, type, user: o.user, target: o.target, ulook, tlook: o.tlook || null, trail, rand: R, seed, tempo: tempo * (0.94 + (mg[5] / 255) * 0.12), g, mg,
      scale: sizeMul * (fl.size || 1), build: ulook ? ulook.shape : 'round', body: kind.body, shiny: !!u.shiny, ail: o.ail, flair,
      spread: 0.6 + (g[3] / 255) * 0.9, arcBias: ((g[4] / 255) - 0.5) * 0.3, wobble: (g[5] / 255) * 3, density: 0.75 + (g[6] / 255) * 0.6,
      burstRot: (g[10] / 255) * Math.PI * 2, beamAdd: (g[11] % 3) - 1, ringExtra: g[13] % 2, impact: IMPACTS[(g[14] + kind.g[1]) % IMPACTS.length],
      motif, motifColor: pal ? pal[(g[15] >> 2) % 4 === 3 ? 0 : (g[15] >> 2) % 3] : T.c2,
    };
  }
  // A little flourish from the Pokémon's personality before the move.
  function flourish(st, cx) {
    if (settings.calm) return null;
    switch (cx.flair) {
      case 'hop': return { do: 'lunge', who: 'user', to: 'user', dist: 0, style: 'round', ms: 220 };
      case 'jitter': return { do: 'shake', who: 'user', amp: 1, ms: 180 };
      case 'sparkle': return { do: 'burst', pos: 'user.head', p: 'star', color: '#fff6a0', count: 4, speed: 20 };
      case 'pose': return { do: 'aura', on: 'user', color: 'user.pal', ms: 260 };
      case 'drip': return { do: 'fall', on: 'user', p: 'drop', color: '#8ac8ff', count: 3 };
      case 'ring': return { do: 'ring', pos: 'user.head', on: 'user', color: 'type.secondary', r1: 0.3 };
      default: return null;
    }
  }

  // ---------------------------------------------------------------- the public face
  const api = {
    settings, TYPE, recipeFor, impactFor, OVERRIDES, genes, kindGenes, meaning, moveGenes, get tier() { return tier; },
    stage(field, getImg) { return createStage(field, getImg); },
    // A move being used: its own animation (wind-up, travel); the landing waits for the hit.
    async move(st, o) {
      if (!st || settings.speed === 'skip') return;
      st.measure();
      const cx = context(st, o);
      const steps = recipeFor(o.moveData, cx);
      const fl = flourish(st, cx);
      await run(st, fl ? [fl, ...steps] : steps, cx);
    },
    async impact(st, o) {
      if (!st) return;
      st.measure();
      const cx = context(st, o);
      if (settings.speed === 'skip') { await run(st, [{ do: 'flash', who: 'target' }], cx); return; }
      await run(st, impactFor(o.moveData, cx, { crit: o.crit, eff: o.eff || 1 }), cx);
    },
    async status(st, o) { if (!st || settings.speed === 'skip') return; const cx = context(st, Object.assign({ type: 'normal' }, o)); await run(st, [{ do: 'ring', pos: 'target.center', color: 'status', times: 2 }, { at: '<', do: 'orbit', on: 'target', color: 'status', count: 6, ms: 500 }], cx); },
    async stat(st, o) { if (!st || settings.speed === 'skip') return; const cx = context(st, Object.assign({ type: 'normal' }, o)); await run(st, o.up ? [{ do: 'rise', on: 'target', color: '#ffd166', p: 'star', count: 10 }] : [{ do: 'fall', on: 'target', color: '#7a8ab0', p: 'dot', count: 10 }], cx); },
    async faint(st, img) { if (!st || !img) return; await moveSprite(img, settings.calm ? 200 : 520, (k, im) => { im.style.translate = `0 ${(EASE.accel(k) * 40).toFixed(1)}px`; im.style.opacity = String(1 - k); }, st); img.style.opacity = ''; },
    async sendIn(st, img) { if (!st || !img || settings.speed === 'skip' || settings.calm) return; await moveSprite(img, 320, (k, im) => { const e = EASE.back(k); im.style.scale = (0.2 + 0.8 * e).toFixed(3); im.style.opacity = String(Math.min(1, k * 2)); }, st); img.style.opacity = ''; },
    // Tap the stage: the effect running now jumps to its end.
    finish(st) { if (!st) return; st.skip = true; st.parts.length = 0; st.shapes.length = 0; st.tint = null; if (st.onSkip) st.onSkip(); },
  };
  root.WAFX = api;
})(typeof window !== 'undefined' ? window : globalThis);
