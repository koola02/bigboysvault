// Game Access: the Draft Game's library (release 65). Every character, building, tree, prop and ground an admin
// uploads, with how the game reads it. Saved as it changes (POST /admin/game-access/library).
(() => {
  const box = document.getElementById('gxLib');
  if (!box) return;
  const $ = (id) => document.getElementById(id);
  let lib = { assets: [] };
  try { lib = JSON.parse(box.dataset.lib || '{}'); } catch (_) { /* a fresh library */ }
  lib.assets = lib.assets || [];

  const KINDS = [['character', 'Character', 'Characters'], ['building', 'Building', 'Buildings'], ['tree', 'Tree', 'Trees'], ['prop', 'Prop', 'Props'], ['ground', 'Ground', 'Grounds']];
  const DIRS8 = [['down', 'Down'], ['up', 'Up'], ['left', 'Left'], ['right', 'Right'], ['down-right', 'Down-Right'], ['down-left', 'Down-Left'], ['up-right', 'Up-Right'], ['up-left', 'Up-Left']];
  // (release 66: a row can be seen from above: raised 25 degrees or high 50)
  const DIRS = [...DIRS8, ...DIRS8.map(([k, l]) => [`${k}@25`, `${l}, Raised`]), ...DIRS8.map(([k, l]) => [`${k}@50`, `${l}, High`]), ['none', 'Not Used']];
  const SIZE = { character: 1.25, building: 5, tree: 3, prop: 1, ground: 4 };
  const CYCLE = [1, 5, 6, 7, 2, 8, 9, 10];
  // The sheet layouts a character can have.
  const LAYOUTS = {
    single: { label: 'Single Picture', cols: 1, rows: 1, dirs: ['down'], walk: [], run: [], idle: 0, fps: 8 },
    game4: { label: 'Game Sheet: 4 Directions', cols: 12, rows: 4, dirs: ['down', 'up', 'left', 'right'], walk: CYCLE, run: CYCLE, idle: 0, fps: 10 },
    game8: { label: 'Game Sheet: 8 Directions', cols: 12, rows: 8, dirs: ['down', 'up', 'left', 'right', 'down-right', 'down-left', 'up-right', 'up-left'], walk: CYCLE, run: CYCLE, idle: 0, fps: 10 },
    game8run3: { label: 'Game Sheet: 8 Directions, Run, 3 Heights', cols: 20, rows: 24, dirs: [...DIRS8.map(([k]) => k), ...DIRS8.map(([k]) => `${k}@25`), ...DIRS8.map(([k]) => `${k}@50`)], walk: CYCLE, run: [12, 13, 14, 15, 16, 17, 18, 19], idle: 0, fps: 10 },
    rpg: { label: 'RPG Sheet: 3 × 4', cols: 3, rows: 4, dirs: ['down', 'left', 'right', 'up'], walk: [0, 1, 2, 1], run: [0, 1, 2, 1], idle: 1, fps: 6 },
    custom: { label: 'Custom' },
  };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function layoutOf(a) {
    for (const [k, L] of Object.entries(LAYOUTS)) {
      if (k === 'custom') continue;
      if (a.cols === L.cols && a.rows === L.rows && same(a.dirs, L.dirs) && same(a.walk, L.walk) && a.idle === L.idle) return k;
    }
    return 'custom';
  }
  // A new picture: the layout guessed from its shape (a sheet of 64 × 80 frames, 12 across).
  function guessLayout(w, h) {
    const r = w / h;
    if (Math.abs(r - (12 * 64) / (4 * 80)) < 0.02) return 'game4';
    if (Math.abs(r - (12 * 64) / (8 * 80)) < 0.02) return 'game8';
    if (Math.abs(r - (20 * 64) / (24 * 80)) < 0.02) return 'game8run3';
    return 'single';
  }
  const proper = (s) => s.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').trim().replace(/\s+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()).slice(0, 40) || 'New Upload';
  const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

  // ------------------------------------------------------------------ saving
  let timer = 0;
  function save() {
    clearTimeout(timer);
    $('gxSaved').textContent = 'Saving…';
    timer = setTimeout(async () => {
      try {
        const r = await fetch('/admin/game-access/library', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(lib), credentials: 'same-origin' });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || 'That didn\'t save. Try again.');
        $('gxSaved').textContent = 'Saved';
      } catch (e) { $('gxSaved').textContent = e.message; }
    }, 600);
  }

  async function send(file) {
    const fd = new FormData(); fd.append('file', file);
    const r = await fetch('/admin/game-access/upload', { method: 'POST', body: fd, credentials: 'same-origin' });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || 'That didn\'t upload. Try again.');
    return j;
  }

  // ------------------------------------------------------------------ uploading
  $('gxFile').addEventListener('change', async (ev) => {
    const files = [...ev.target.files]; ev.target.value = '';
    const kind = $('gxKind').value;
    for (const [i, f] of files.entries()) {
      $('gxMsg').textContent = files.length > 1 ? `Uploading ${i + 1} Of ${files.length}…` : 'Uploading…';
      try {
        const j = await send(f);
        const a = { id: newId(), kind, name: proper(f.name), url: j.url || '', w: j.w || 0, h: j.h || 0, model: j.model || '', size: SIZE[kind] };
        if (kind === 'character') Object.assign(a, structuredClone(LAYOUTS[j.url ? guessLayout(j.w, j.h) : 'single']));
        delete a.label;
        lib.assets.unshift(a);
      } catch (e) { $('gxMsg').textContent = `${f.name}: ${e.message}`; return; }
    }
    $('gxMsg').textContent = files.length > 1 ? `${files.length} Uploaded` : 'Uploaded';
    show = 'all'; drawFilter(); draw(); save();
  });

  // ------------------------------------------------------------------ the list
  let show = 'all';
  function drawFilter() {
    const f = $('gxFilter'); f.textContent = '';
    for (const [k, , many] of [['all', '', 'All'], ...KINDS]) {
      const n = k === 'all' ? lib.assets.length : lib.assets.filter((a) => a.kind === k).length;
      const b = document.createElement('button'); b.type = 'button'; b.textContent = `${many} (${n})`; b.setAttribute('aria-pressed', String(show === k));
      b.addEventListener('click', () => { show = k; drawFilter(); draw(); });
      f.append(b);
    }
  }

  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  function field(label, input) { const l = el('label', 'gx-field'); l.append(el('span', null, label), input); return l; }
  function num(v, step, min, max, on) { const i = el('input'); i.type = 'number'; i.step = step; i.min = min; i.max = max; i.value = v; i.inputMode = 'decimal'; i.addEventListener('change', () => on(Number(i.value))); return i; }
  function text(v, on, ph) { const i = el('input'); i.type = 'text'; i.value = v; if (ph) i.placeholder = ph; i.addEventListener('change', () => on(i.value)); return i; }
  function select(opts, v, on) { const s = el('select'); for (const [k, l] of opts) { const o = el('option', null, l); o.value = k; s.append(o); } s.value = v; s.addEventListener('change', () => on(s.value)); return s; }
  const frames = (s) => String(s).split(/[\s,]+/).filter(Boolean).map(Number).filter((n) => Number.isInteger(n) && n >= 0);

  const previews = [];
  function draw() {
    previews.length = 0;
    const list = $('gxList'); list.textContent = '';
    const items = lib.assets.filter((a) => show === 'all' || a.kind === show);
    if (!items.length) { list.append(el('p', 'dash-none', show === 'all' ? 'Nothing uploaded yet.' : 'None yet.')); return; }
    for (const a of items) list.append(card(a));
  }

  function card(a) {
    const c = el('article', 'gx-card');
    const pic = el('div', 'gx-pic');
    if (a.url) {
      const cv = el('canvas'); cv.width = 160; cv.height = 160; pic.append(cv);
      const im = new Image(); im.src = a.url; previews.push({ a, im, cv });
    } else pic.append(el('span', 'gx-3d', '3D Model'));
    if (a.model) pic.append(el('span', 'gx-badge', '3D'));
    const body = el('div', 'gx-body');
    const top = el('div', 'gx-row');
    top.append(field('Name', text(a.name, (v) => { a.name = v.trim().slice(0, 40); save(); })));
    top.append(field('Kind', select(KINDS.map(([k, l]) => [k, l]), a.kind, (v) => {
      a.kind = v; a.size = SIZE[v];
      if (v === 'character') Object.assign(a, structuredClone(LAYOUTS[a.url ? guessLayout(a.w, a.h) : 'single'])), delete a.label;
      drawFilter(); draw(); save();
    })));
    top.append(field(a.kind === 'ground' ? 'Squares Per Picture' : 'Height In Squares', num(a.size, 0.05, 0.2, 30, (v) => { a.size = v; save(); })));
    body.append(top);
    if (a.kind === 'character') {
      // how far one walking cycle (two steps) and one running cycle carry them: the game moves them by their steps
      const st = el('div', 'gx-row');
      st.append(field('Walk Stride (Squares)', num(a.stride || 0, 0.01, 0, 10, (v) => { a.stride = v; save(); })));
      st.append(field('Run Stride (Squares)', num(a.runStride || 0, 0.01, 0, 10, (v) => { a.runStride = v; save(); })));
      body.append(st);
    }
    if (a.kind === 'character' && a.url) {
      const lay = layoutOf(a), more = el('div', 'gx-row gx-sheet');
      body.append(el('div', 'gx-row').appendChild(field('Sheet Layout', select(Object.entries(LAYOUTS).map(([k, L]) => [k, L.label]), lay, (v) => {
        if (v !== 'custom') { const L = structuredClone(LAYOUTS[v]); delete L.label; Object.assign(a, L); }
        draw(); save();
      }))).parentNode);
      if (lay === 'custom') {
        more.append(field('Columns', num(a.cols, 1, 1, 32, (v) => { a.cols = v; fixDirs(a); draw(); save(); })));
        more.append(field('Rows', num(a.rows, 1, 1, 32, (v) => { a.rows = v; fixDirs(a); draw(); save(); })));
        more.append(field('Walk Frames', text(a.walk.join(', '), (v) => { a.walk = frames(v); save(); }, '1, 2, 3')));
        more.append(field('Run Frames', text(a.run.join(', '), (v) => { a.run = frames(v); save(); }, 'Same As Walk')));
        more.append(field('Standing Frame', num(a.idle, 1, 0, 31, (v) => { a.idle = v; save(); })));
        more.append(field('Frames A Second', num(a.fps, 1, 1, 30, (v) => { a.fps = v; save(); })));
        body.append(more);
        const dirs = el('div', 'gx-row gx-dirs');
        a.dirs.forEach((d, i) => dirs.append(field(`Row ${i + 1}`, select(DIRS, d, (v) => { a.dirs[i] = v; save(); }))));
        body.append(dirs);
      }
    }
    const acts = el('div', 'gx-acts');
    acts.append(fileButton(a.url ? 'Replace Picture' : 'Add Picture', 'image/png,image/jpeg,image/webp', async (f) => { const j = await send(f); if (!j.url) throw new Error('Choose a picture.'); Object.assign(a, { url: j.url, w: j.w, h: j.h }); }));
    acts.append(fileButton(a.model ? 'Replace 3D Model' : 'Add 3D Model', '.glb,model/gltf-binary', async (f) => { const j = await send(f); if (!j.model) throw new Error('Choose a .glb model.'); a.model = j.model; }));
    if (a.model && a.url) { const b = el('button', 'btn sm ghost', 'Remove 3D Model'); b.type = 'button'; b.addEventListener('click', () => { a.model = ''; draw(); save(); }); acts.append(b); }
    const del = el('button', 'btn sm ghost gx-del', 'Delete'); del.type = 'button';
    del.addEventListener('click', () => { if (!confirm(`Delete ${a.name}?`)) return; lib.assets = lib.assets.filter((x) => x !== a); drawFilter(); draw(); save(); });
    acts.append(del);
    body.append(acts);
    c.append(pic, body);
    return c;
  }
  function fixDirs(a) {
    a.cols = Math.max(1, Math.min(32, a.cols | 0)); a.rows = Math.max(1, Math.min(32, a.rows | 0));
    a.dirs = a.dirs.slice(0, a.rows); while (a.dirs.length < a.rows) a.dirs.push(a.dirs.length ? 'none' : 'down');
  }
  function fileButton(label, accept, use) {
    const l = el('label', 'btn sm ghost'); const i = el('input'); i.type = 'file'; i.accept = accept; i.hidden = true;
    i.addEventListener('change', async () => {
      const f = i.files[0]; i.value = ''; if (!f) return;
      $('gxMsg').textContent = 'Uploading…';
      try { await use(f); $('gxMsg').textContent = 'Uploaded'; draw(); save(); } catch (e) { $('gxMsg').textContent = e.message; }
    });
    l.append(i, document.createTextNode(label));
    return l;
  }

  // ------------------------------------------------------------------ previews: a character walks towards you
  function frame(now) {
    for (const p of previews) {
      const { a, im, cv } = p; if (!im.complete || !im.naturalWidth) continue;
      const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height);
      let sx = 0, sy = 0, sw = im.naturalWidth, sh = im.naturalHeight;
      if (a.kind === 'character' && (a.cols > 1 || a.rows > 1)) {
        sw = im.naturalWidth / a.cols; sh = im.naturalHeight / a.rows;
        const row = Math.max(0, a.dirs.indexOf('down'));
        const list = a.walk.length ? a.walk : [a.idle];
        const f = list[Math.floor((now / 1000) * a.fps) % list.length];
        sx = f * sw; sy = row * sh;
      }
      const s = Math.min(cv.width / sw, cv.height / sh) * 0.96, w = sw * s, h = sh * s;
      g.imageSmoothingQuality = 'high';
      if (a.kind === 'ground') { const pat = g.createPattern(im, 'repeat'); g.save(); g.scale(cv.width / im.naturalWidth / 2, cv.width / im.naturalWidth / 2); g.fillStyle = pat; g.fillRect(0, 0, im.naturalWidth * 2, im.naturalHeight * 2); g.restore(); }
      else g.drawImage(im, sx, sy, sw, sh, (cv.width - w) / 2, cv.height - h, w, h);
    }
    requestAnimationFrame(frame);
  }

  drawFilter(); draw(); requestAnimationFrame(frame);
})();
