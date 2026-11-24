// Wild Adventures: the Pokémon on the battle field (release 28b; the owner, 24 Nov 2026: "all enemy pokemon look like
// they are flying because true orientation and position is not kept due to the painted battle background, there
// should be a 3d feel to it. pokemon animations are also lacking from battles and the pokemon itself is too low
// quality").
//
// Each Pokémon is the high-resolution Pokémon HOME picture (512 × 512, shiny too; the old pixel picture when there is
// none, as for the costume Pokémon), stood on its own spot on the ground: the foe further back and smaller, yours in
// front, turned to face it. Where its feet really are is measured from the picture itself (its lowest solid row), so
// it stands on the ground and its shadow instead of hanging in the air; one that flies hovers above its shadow, one
// that floats a little. Its size follows its real height. Then it lives: it breathes, a flier bobs, a serpent sways; it
// lunges when it attacks, flashes and recoils when hit, and sinks when it faints (static/wild.css `.staged`).
(function (root) {
  const HD = (base, id, shiny) => `${base}/other/home/${shiny ? 'shiny/' : ''}${id}.png`;
  // Where each side stands, as parts of the field: across, down, and how near (the scale of things there).
  const SPOT = { foe: { x: 0.70, y: 0.62, k: 0.72, pw: 0.30 }, me: { x: 0.27, y: 0.94, k: 1.0, pw: 0.42 } };
  const boxes = new Map(), flipped = new Map();
  // Ours faces the foe: the HD picture turned round once, as a picture of its own (the battle's own effects move and
  // stretch the picture freely, which a turn made in style would undo).
  function turned(url) {
    if (flipped.has(url)) return flipped.get(url);
    const p = new Promise((ok, no) => {
      const im = new Image();
      im.onload = () => {
        try {
          const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
          const g = c.getContext('2d'); g.translate(c.width, 0); g.scale(-1, 1); g.drawImage(im, 0, 0);
          c.toBlob((b) => (b ? ok(URL.createObjectURL(b)) : no()), 'image/png');
        } catch (e) { no(e); }
      };
      im.onerror = no;
      im.src = url;
    });
    flipped.set(url, p);
    p.catch(() => flipped.delete(url));
    return p;
  }
  // The picture's solid part: its box inside the picture (once for each picture).
  function measure(img) {
    const key = img.currentSrc || img.src;
    if (boxes.has(key)) return boxes.get(key);
    const W = img.naturalWidth, H = img.naturalHeight;
    let b = { x0: 0, y0: 0, x1: W - 1, y1: H - 1, w: W, h: H };
    try {
      const k = Math.min(1, 160 / Math.max(W, H)), cw = Math.max(1, Math.round(W * k)), ch = Math.max(1, Math.round(H * k));
      const c = document.createElement('canvas'); c.width = cw; c.height = ch;
      const g = c.getContext('2d'); g.drawImage(img, 0, 0, cw, ch);
      const d = g.getImageData(0, 0, cw, ch).data;
      let x0 = cw, y0 = ch, x1 = -1, y1 = -1;
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (d[(y * cw + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 >= 0) b = { x0: x0 / k, y0: y0 / k, x1: (x1 + 1) / k, y1: (y1 + 1) / k, w: W, h: H };
    } catch (_) { /* a picture that can't be read: the whole of it */ }
    boxes.set(key, b);
    return b;
  }

  // Its DNA's own ways (release 28d): how fast and how deep it breathes, how high it bobs, how far it sways.
  function nuance(img, dna) {
    const g = typeof dna === 'string' && /^[0-9a-f]{32}$/i.test(dna) ? [0, 2, 4, 6].map((i) => parseInt(dna.slice(i, i + 2), 16) / 255) : [0.5, 0.5, 0.5, 0.5];
    const by = 1.016 + g[1] * 0.022;
    img.style.setProperty('--bd', `${(2.3 + g[0] * 1.5).toFixed(2)}s`);
    img.style.setProperty('--by', by.toFixed(4));
    img.style.setProperty('--bx', (1 + (by - 1) * 0.42).toFixed(4));
    img.style.setProperty('--hv', `${(-3 - g[2] * 4).toFixed(1)}%`);
    img.style.setProperty('--sw', `${(1 + g[3] * 1.6).toFixed(2)}deg`);
  }
  // field: the battle field; o.species(dex) its data, o.kind(dex) how it gets about ('fly', 'float', 'walk' ...),
  // o.body(dex) its body ('serpent' ...).
  function mount(field, o = {}) {
    const shadows = { foe: el('wb-shadow foe'), me: el('wb-shadow me') };
    const plats = { foe: field.querySelector('.wb-plat.foe'), me: field.querySelector('.wb-plat.me') };
    field.prepend(shadows.foe, shadows.me);
    const on = new Map();
    function el(cls) { const d = document.createElement('div'); d.className = cls; d.setAttribute('aria-hidden', 'true'); return d; }
    // Puts a Pokémon in the picture: `mon` {dex, shiny, sp, max (Dynamax), dna}; `fallback()` its old picture,
    // `still()` the old still one should that fail too.
    function set(img, mon, side, fallback, still) {
      const info = { mon, side, hd: false };
      on.set(img, info);
      const spotted = mon.sp === 'spinda' && mon.dna; // (Spinda's spots are painted on its own picture)
      const n = parseInt(String(mon.dex).replace('female/', ''), 10);
      const tryHd = !spotted && n > 0 && n < 30000;
      img.onload = () => { info.box = measure(img); const b = info.box; img.dataset.box = info.hd ? [b.x0, b.y0, b.x1, b.y1, b.w, b.h].map((v) => Math.round(v)).join(',') : ''; place(img); img.style.visibility = ''; };
      img.style.visibility = 'hidden'; // (release 29f: shown once its picture has come)
      img.onerror = () => {
        if (info.hd) { info.hd = false; img.classList.remove('hd'); img.dataset.box = ''; img.src = fallback(); return; }
        img.onerror = null; if (still) img.src = still();
      };
      info.hd = tryHd;
      img.classList.add('staged');
      img.classList.toggle('hd', tryHd);
      if (!tryHd) { img.src = fallback(); return; }
      const url = HD(o.base || '', mon.dex, mon.shiny);
      const turn = () => turned(url).then((u) => { if (on.get(img) === info) img.src = u; }, () => { if (on.get(img) === info) { info.hd = false; img.classList.remove('hd'); img.src = fallback(); } });
      // Release 28f (the owner: "In the battle my pokemon is facing me instead of the opponent"): yours is seen from
      // behind, facing the foe (animated, in 3D); one with no picture from behind has its front picture turned round.
      // Release 29g (the owner: "why does my squirtle look very bad and pixelated when i use it in battle"): the animated
      // pictures (from behind, and the Megas' from the front) are drawn at the Pokémon's true size, so a small one's is
      // tiny (Squirtle's is 62 × 53) and was blown up five to eight times. One is used only when it is large enough to
      // stay clear where it is shown; otherwise the sharp picture, turned to face the foe.
      // (at least seven tenths of its shown height from behind; a Mega, whose pictures are large, at least half)
      const big = (im, part = 0.7) => { const bx = measure(im); return Math.max(1, bx.y1 - bx.y0) >= tallOf(info) * part; };
      if (side === 'me' && o.back) {
        const b = new Image();
        b.onload = () => { if (on.get(img) !== info) return; if (big(b)) img.src = b.src; else turn(); };
        b.onerror = turn;
        b.src = `${o.back}/${n}${mon.shiny ? '-shiny' : ''}.gif`;
      } else if (side === 'me') turn();
      else if (n > 1025 && o.anim) {
        // (release 29g, the owner: "mega evolution pokemons look like still images": a Mega or another form moves, from
        // its animated picture, when it has one large enough)
        const a = new Image();
        a.onload = () => { if (on.get(img) !== info) return; img.src = big(a, 0.5) ? a.src : url; };
        a.onerror = () => { if (on.get(img) === info) img.src = url; };
        a.src = `${o.anim}/${n}${mon.shiny ? '-shiny' : ''}.gif`;
      } else img.src = url;
    }
    // How tall it stands on the field, in screen pixels.
    function tallOf(info) {
      const H = field.getBoundingClientRect().height || 300, sp = SPOT[info.side], s = (o.species && o.species(info.mon.dex)) || {};
      const metres = s.height ? s.height / 10 : 0.6;
      // How tall it stands: by its real height (a Pikachu small, a Wailord huge), nearer things larger.
      let tall = H * Math.min(0.52, Math.max(0.16, 0.19 + 0.105 * Math.log2(1 + metres))) * sp.k;
      if (info.mon.max) tall *= 1.35;
      // Release 28d: its own size (0.8 to 1.2 times its kind's, as its own height).
      return tall * (0.8 + 0.4 * ((info.mon.size ?? 128) / 255));
    }
    function place(img) {
      const info = on.get(img); if (!info || !info.box) return;
      const F = field.getBoundingClientRect(); if (!F.width || !F.height) return;
      const W = F.width, H = F.height, sp = SPOT[info.side];
      // Its height (tallOf), a touch stockier or leaner by its heft (release 28d); and its own rhythm from its DNA.
      const tall = tallOf(info);
      const wide = 0.95 + 0.1 * ((info.mon.heft ?? 128) / 255);
      nuance(img, info.mon.dna);
      const b = info.box, visH = Math.max(1, b.y1 - b.y0), visW = Math.max(1, b.x1 - b.x0);
      let k = tall / visH;
      k = Math.min(k, (W * (info.side === 'me' ? 0.5 : 0.42)) / visW);
      const w = b.w * k * wide, h = b.h * k, cx = ((b.x0 + b.x1) / 2) * k * wide;
      const kind = (o.kind && o.kind(info.mon.dex)) || 'walk', body = (o.body && o.body(info.mon.dex)) || '';
      const lift = (kind === 'fly' ? 0.12 : kind === 'float' ? 0.05 : 0) * H * sp.k;
      const ax = W * sp.x, ay = H * sp.y;
      const left = ax - cx, top = ay - b.y1 * k - lift;
      Object.assign(img.style, { left: `${left}px`, top: `${top}px`, width: `${w}px`, height: `${h}px` });
      img.classList.toggle('flier', lift > 0);
      img.classList.toggle('serpent', !lift && body === 'serpent');
      // Its shadow on the ground under it (smaller and fainter the higher it is), and its spot.
      const sw = Math.max(18, visW * k * wide * (lift ? 0.6 : 0.85)), sh = Math.max(6, sw * 0.24);
      Object.assign(shadows[info.side].style, { left: `${ax - sw / 2}px`, top: `${ay - sh / 2}px`, width: `${sw}px`, height: `${sh}px`, opacity: lift ? '0.32' : '0.55' });
      shadows[info.side].classList.toggle('flier', lift > 0);
      const p = plats[info.side];
      if (p) { const pw = W * sp.pw, ph = pw * 0.26; Object.assign(p.style, { left: `${ax - pw / 2}px`, top: `${ay - ph / 2}px`, width: `${pw}px`, height: `${ph}px`, right: 'auto', bottom: 'auto', maxWidth: 'none' }); }
    }
    const ro = window.ResizeObserver ? new ResizeObserver(() => on.forEach((_, img) => place(img))) : null;
    if (ro) ro.observe(field);
    return { set, place, stop: () => ro && ro.disconnect() };
  }

  root.WAStage = { mount, HD };
})(window);
