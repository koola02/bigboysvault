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

  // Release 29h: a large smooth picture from the server, with its body height (`x-body`), kept for the visit.
  const hdCache = new Map();
  function hdLoad(u) {
    if (!hdCache.has(u)) {
      const p = fetch(u, { credentials: 'same-origin' }).then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        const body = parseInt(r.headers.get('x-body') || '0', 10) || 0;
        return r.blob().then((b) => ({ src: URL.createObjectURL(b), body }));
      });
      hdCache.set(u, p);
      p.catch(() => hdCache.delete(u));
    }
    return hdCache.get(u);
  }
  // Its DNA's own ways (release 28d): how fast and how deep it breathes, how high it bobs, how far it sways.
  // Release 30a: and its manner from its nature (static/wild-mons.js `traits`): how it leans (toward its foe, or away),
  // how it stands, how fast and deep it breathes, a bounce; a slightly different tone of body from its DNA.
  const MANNERS = ['fierce', 'proud', 'lazy', 'lively', 'timid', 'calm', 'steady'];
  function nuance(img, mon, side) {
    const T = root.WAMons && root.WAMons.traits ? root.WAMons.traits(mon) : null;
    const g = T ? T.g : [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5];
    const t = T || { dur: 1, depth: 1, lean: 0, hx: 1, hy: 1, lift: 0, tone: [1, 1, 0], temper: 'steady', aura: '' };
    const fwd = side === 'me' ? 1 : -1; // (forward is toward its foe)
    const by = 1 + (0.02 + g[1] * 0.025 + (img.classList.contains('mega') ? 0.016 : 0)) * t.depth;
    const v = {
      '--bd': `${((2.3 + g[0] * 1.5) * t.dur).toFixed(2)}s`, '--by': by.toFixed(4), '--bx': (1 + (by - 1) * 0.42).toFixed(4),
      '--hv': `${(-3 - g[2] * 4).toFixed(1)}%`, '--sw': `${(1 + g[3] * 1.6).toFixed(2)}deg`,
      '--fwd': String(fwd), '--lean': `${(fwd * t.lean).toFixed(2)}deg`, '--hx': String(t.hx), '--hy': String(t.hy), '--lift': `${t.lift}%`,
      '--tb': t.tone[0].toFixed(3), '--ts': t.tone[1].toFixed(3), '--th': `${t.tone[2] || 0}deg`, '--aura': t.aura || '0, 0, 0',
    };
    for (const [k, val] of Object.entries(v)) img.style.setProperty(k, val);
    MANNERS.forEach((k) => img.classList.toggle(`t-${k}`, k === t.temper));
    img.classList.toggle('tr', !!T); img.classList.toggle('aura', !!t.aura);
    return T;
  }
  // Its mark over its head every few seconds (an anger mark, a note, a sweat drop, Zs ...), as in the anime, and its
  // habit acted out every few seconds (release 30b): a fierce one charges, a timid one flinches, a lively one hops ...
  const TIC_MS = { charge: 900, flinch: 1000, hop: 900, nod: 1600, pose: 1300, float: 1800, shift: 1200 };
  function marks(field, img, info, T) {
    if (!T || info.marking || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    info.marking = true;
    const busy = () => ['hit', 'lunge-me', 'lunge-foe', 'faint'].some((c) => img.classList.contains(c));
    const pop = () => {
      if (!img.isConnected || !field.isConnected) return;
      if (T.mark && img.style.visibility !== 'hidden' && !img.classList.contains('faint') && info.box) {
        const b = info.box, L = parseFloat(img.style.left) || 0, Tp = parseFloat(img.style.top) || 0, W = parseFloat(img.style.width) || 0, H = parseFloat(img.style.height) || 0;
        const cx = L + ((b.x0 + b.x1) / 2 / (b.w || 1)) * W + (info.side === 'me' ? 1 : -1) * ((b.x1 - b.x0) / (b.w || 1)) * W * 0.22;
        const cy = Tp + (b.y0 / (b.h || 1)) * H;
        const n = T.temper === 'lazy' || T.temper === 'lively' ? 3 : T.temper === 'fierce' ? 2 : 1; // Zs and notes come in a string
        for (let i = 0; i < n; i++) setTimeout(() => {
          const d = document.createElement('div');
          d.className = `wb-mark ${T.temper}`; d.setAttribute('aria-hidden', 'true'); d.textContent = T.mark;
          Object.assign(d.style, { left: `${cx + i * (info.side === 'me' ? 14 : -14)}px`, top: `${cy - i * 10}px` });
          field.append(d); setTimeout(() => d.remove(), 1700);
        }, i * 260);
      }
      setTimeout(pop, 2600 + ((T.g[0] * 2600) | 0));
    };
    const tic = () => {
      if (!img.isConnected || !field.isConnected) return;
      if (!busy() && img.style.visibility !== 'hidden') {
        const cls = `tic-${T.tic}`; img.classList.add(cls); setTimeout(() => img.classList.remove(cls), TIC_MS[T.tic] || 1000);
      }
      setTimeout(tic, T.every[0] + ((T.g[7] * (T.every[1] - T.every[0])) | 0));
    };
    setTimeout(pop, 700 + ((T.g[1] * 900) | 0));
    setTimeout(tic, 1300 + ((T.g[2] * 1200) | 0));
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
      const was = on.get(img); if (was && was.v3) was.v3.dispose(); // (release 31a: the last one's 3D picture goes)
      const info = { mon, side, hd: false };
      on.set(img, info);
      const spotted = mon.sp === 'spinda' && mon.dna; // (Spinda's spots are painted on its own picture)
      const n = parseInt(String(mon.dex).replace('female/', ''), 10);
      const tryHd = !spotted && n > 0 && n < 30000;
      img.onload = () => {
        info.box = measure(img);
        // (release 29h: a server picture is cut to the Pokémon over all its frames; it stands on the picture's bottom and is
        // as tall as its typical body, whatever its first frame shows)
        if (info.v3 && img.src === info.v3.placeholder) info.box = info.v3.box(); // (release 31a: where its 3D body is)
        else if (info.body && img.src.startsWith('blob:')) { const W = img.naturalWidth, H = img.naturalHeight; info.box = { x0: 0, y0: Math.max(0, H - info.body), x1: W, y1: H, w: W, h: H }; }
        const b = info.box; img.dataset.box = info.hd ? [b.x0, b.y0, b.x1, b.y1, b.w, b.h].map((v) => Math.round(v)).join(',') : ''; place(img); img.style.visibility = ''; };
      img.style.visibility = 'hidden'; // (release 29f: shown once its picture has come)
      img.onerror = () => {
        if (info.hd) { info.hd = false; img.classList.remove('hd'); img.dataset.box = ''; img.src = fallback(); return; }
        img.onerror = null; if (still) img.src = still();
      };
      info.hd = tryHd;
      img.classList.add('staged'); img.classList.remove('mega');
      img.classList.toggle('hd', tryHd);
      // Release 31a (the owner: "EVERYTHING MUST BE 3D MODEL NO LOW QUALITY BLURRY AND BLOCKY SMOOTH MOVING PICTURE"):
      // its 3D model (static/wild-3d.js), drawn sharp on every screen, from behind for yours, in front for the foe, in
      // its own posture, body and moves; the pictures below only if its model can't be had at all.
      // (release 33a: the moving picture shows at once while its 3D model is still on its way, and gives way to it:
      // the owner, "my pokemon dont show on the screen" while a model came from the 3D library the first time)
      const put = (u) => { if (!info.v3 && on.get(img) === info) img.src = u; };
      const twoD = () => {
        if (!tryHd) { put(fallback()); return; }
        const url = HD(o.base || '', mon.dex, mon.shiny);
        const turn = () => turned(url).then((u) => { if (on.get(img) === info) put(u); }, () => { if (on.get(img) === info) { info.hd = false; img.classList.remove('hd'); put(fallback()); } });
        // Release 28f (the owner: "In the battle my pokemon is facing me instead of the opponent"): yours is seen from
        // behind, facing the foe (animated, in 3D); one with no picture from behind has its front picture turned round.
        // Release 29h (the owner: "why does my squirtle look very bad and pixelated when i use it in battle"; "obviously,
        // this dont apply only to squirtle and megas, scrape all back views and all pokemons too"; "check also there are
        // no pokemons showing their front when it should be showing their back"): every picture from behind was measured;
        // all are small (about 50 to 250 pixels) and a phone shows them up to ten times that, so they were blocky. Yours
        // is now always seen from behind, from its large smooth moving picture (`/hd/back/`, made by the server from the
        // small one, src/wild_web.rs `hd_pic`); the small one only if that can't be had just now (tried twice); its front
        // turned round only for the few with no picture from behind at all (24 of the newest Megas). A wild Mega or other
        // form moves the same way (`/hd/front/`); its sharp still picture, with the Mega's aura, if it has none.
        const sh = `${String(mon.dex).startsWith('female/') ? '-f' : ''}${mon.shiny ? '-shiny' : ''}`, isMega = !!(o.species && (o.species(mon.dex) || {}).mega);
        const chain = (urls, done, last) => {
          const [u, ...rest] = urls;
          if (!u) { last(); return; }
          // (a large smooth picture from the server comes with its body height, for sizing it the same in every pose)
          if (u.includes('/hd/')) {
            hdLoad(u).then((r) => { if (on.get(img) !== info) return; info.body = r.body; done(r.src); }, () => { if (on.get(img) === info) chain(rest, done, last); });
            return;
          }
          info.body = 0;
          const t = new Image();
          t.onload = () => { if (on.get(img) === info) done(t.src); };
          t.onerror = () => { if (on.get(img) === info) chain(rest, done, last); };
          t.src = u;
        };
        const show = (u) => { img.classList.remove('mega'); put(u); };
        // Release 30a (the owner: "megas as with all pokemon must show with moving animations, not just sharp images at all
        // devices"): every Pokémon in battle moves, yours and the foe, Megas too, on every screen: the large smooth moving
        // picture; the small moving one if that can't be had; for yours with no picture from behind at all, its moving
        // front turned to face the foe. A sharp still picture only for the very few with no moving picture anywhere.
        const shBack = mon.shiny ? '-shiny' : '';
        if (side === 'me' && o.hd) {
          const hd = `${o.hd}/back/${n}${sh}.png`;
          chain([hd, `${hd}?again=1`, o.back ? `${o.back}/${n}${shBack}.gif` : '', `${o.hd}/turned/${n}${sh}.png`].filter(Boolean), show, () => { img.classList.toggle('mega', isMega); turn(); });
        } else if (side === 'me') turn();
        else if (o.hd) {
          const hd = `${o.hd}/front/${n}${sh}.png`;
          chain([hd, `${hd}?again=1`, o.anim ? `${o.anim}/${n}${shBack}.gif` : ''].filter(Boolean), show, () => { img.classList.toggle('mega', isMega); put(url); });
        } else put(url);
      };
      if (root.WA3D && o.model && n > 0) {
        const T3 = root.WAMons && root.WAMons.traits ? root.WAMons.traits(mon) : null;
        let shown2 = false;
        const early = setTimeout(() => { if (!info.v3 && on.get(img) === info) { shown2 = true; twoD(); } }, 350);
        root.WA3D.battle(img, { url: `${o.model}/${n}${mon.shiny ? '-shiny' : ''}.glb`, side: side === 'me' ? 'back' : 'front', traits: T3, gender: mon.gender, costume: mon.sp, shape: ((o.species && o.species(mon.dex)) || {}).shape, max: !!mon.max }).then((v) => {
          clearTimeout(early);
          if (on.get(img) !== info) { v.dispose(); return; }
          info.v3 = v; info.hd = true; info.body = 0; img.classList.add('hd'); img.classList.remove('mega'); img.src = v.placeholder;
          v.onbox = () => { if (on.get(img) === info && info.v3 === v) { info.box = v.box(); place(img); } };
        }, () => { clearTimeout(early); if (on.get(img) === info && !shown2) twoD(); });
        return;
      }
      twoD();
    }
    // How tall it stands on the field, in screen pixels.
    function tallOf(info) {
      const H = field.getBoundingClientRect().height || 300, sp = SPOT[info.side], s = (o.species && o.species(info.mon.dex)) || {};
      const metres = s.height ? s.height / 10 : 0.6;
      // How tall it stands: by its real height (a Pikachu small, a Wailord huge), nearer things larger.
      // (release 29h, the owner: "why is squirtle bigger than charizard here tho": a steeper scale, so a big one is clearly
      // bigger: Charizard about 1.7 times Squirtle's height, where it was 1.4; the giants still capped to fit)
      let tall = H * Math.min(info.mon.max ? 0.8 : 0.58, Math.max(0.15, 0.11 + 0.19 * Math.log2(1 + metres))) * sp.k;
      if (info.mon.max) tall *= 1.8; // (release 33b, the owner: "Dynamax should appear dynamax not just ordinary pokemon version only bigger": towering, 1.35 before)
      // Release 28d: its own size (0.8 to 1.2 times its kind's, as its own height).
      // (release 30b: its size shows wide, 0.7 to 1.3 times its kind's)
      // (release 31b: a female a little smaller than a male of her kind)
      return tall * (0.7 + 0.6 * ((info.mon.size ?? 128) / 255)) * (info.mon.gender === 'f' ? 0.92 : info.mon.gender === 'm' ? 1.03 : 1);
    }
    function place(img) {
      const info = on.get(img); if (!info || !info.box) return;
      const F = field.getBoundingClientRect(); if (!F.width || !F.height) return;
      const W = F.width, H = F.height, sp = SPOT[info.side];
      // Its height (tallOf), a touch stockier or leaner by its heft (release 28d); and its own rhythm from its DNA.
      const tall = tallOf(info);
      const wide = 0.82 + 0.36 * ((info.mon.heft ?? 128) / 255); // (release 30a, 30b: its weight shows: 0.82 to 1.18 as wide)
      const T = nuance(img, info.mon, info.side);
      marks(field, img, info, T);
      const b = info.box, visH = Math.max(1, b.y1 - b.y0), visW = Math.max(1, b.x1 - b.x0);
      let k = tall / visH;
      // Release 29h (the owner: "why is squirtle bigger than charizard here tho"): its size comes from its height; the
      // width only keeps one with a great wingspan from running far off the screen (it was half the field, which on a
      // phone's narrow field shrank Mega Charizard Y, nearly all wings from behind, below Squirtle).
      k = Math.min(k, (W * (info.side === 'me' ? 0.85 : 0.6)) / visW);
      // (release 30a: and its whole reach, wings raised and all, keeps clear of the other side: yours at most 0.62 of the
      // field's height and 0.72 of its width, the foe 0.45 and 0.5; on a phone Charizard's wings swept over the foe)
      { const mx = !!info.mon.max, reachH = info.body ? b.h : visH, reachW = info.body ? b.w : visW; k = Math.min(k, (H * (info.side === 'me' ? (mx ? 0.8 : 0.62) : (mx ? 0.66 : 0.45))) / reachH, (W * (info.side === 'me' ? (mx ? 0.9 : 0.72) : (mx ? 0.72 : 0.5))) / reachW); } // (a Dynamax Pokémon fills more of the field)
      const w = b.w * k * wide, h = b.h * k, cx = ((b.x0 + b.x1) / 2) * k * wide;
      let kind = (o.kind && o.kind(info.mon.dex)) || 'walk';
      const body = (o.body && o.body(info.mon.dex)) || '';
      // Release 31b (the owner: "if they are stand they must be in the ground if flying, off the ground"): with its 3D
      // model, how it stands is read from the model itself: a flier stood on its feet (a standing Charizard) is on the
      // ground; one in flight (feet tucked up, or none) is off it; one with no feet or legs that isn't a snake floats.
      if (info.v3 && info.v3.stance) kind = info.v3.stance(kind);
      const lift = (kind === 'fly' ? 0.12 : kind === 'float' ? 0.06 : 0) * H * sp.k;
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
