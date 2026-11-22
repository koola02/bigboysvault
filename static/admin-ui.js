// Shared admin helpers (toast + Undo, bottom sheet, deferred deletes) and the card manager:
// one-tap photo swap, selection checkboxes, and bulk edits with Undo.
window.Admin = (() => {
  const safe = (fn) => { try { return fn(); } catch (_) { return null; } };
  let toastEl = document.getElementById('toast');
  if (!toastEl) { toastEl = document.createElement('div'); toastEl.id = 'toast'; toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); toastEl.setAttribute('aria-live', 'polite'); toastEl.hidden = true; document.body.appendChild(toastEl); }
  let timer;

  /** Show a toast. opts: { kind: 'ok'|'err', undo: fn, ms } */
  function toast(msg, opts = {}) {
    clearTimeout(timer);
    toastEl.className = 'toast ' + (opts.kind || '');
    toastEl.textContent = msg;
    if (opts.undo) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'toast-undo'; b.textContent = 'Undo';
      b.onclick = () => { clearTimeout(timer); toastEl.hidden = true; opts.undo(); };
      toastEl.appendChild(b);
    }
    toastEl.hidden = false;
    timer = setTimeout(() => (toastEl.hidden = true), opts.ms || (opts.kind === 'err' ? 8000 : 2600));
  }

  async function send(url, init) {
    let r;
    try { r = await fetch(url, { method: 'POST', credentials: 'same-origin', ...init, headers: { Accept: 'application/json', ...(init.headers || {}) } }); }
    catch (_) { throw new Error('No connection. Nothing changed; try again.'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) throw new Error(j.error || 'That didn’t save. Try again in a moment.');
    return j;
  }
  /** POST a FormData, a plain object (form-encoded), or nothing. */
  const post = (url, body) => body instanceof FormData ? send(url, { body })
    : send(url, { body: body ? new URLSearchParams(body) : undefined, headers: body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {} });
  const postJSON = (url, obj) => send(url, { body: JSON.stringify(obj), headers: { 'Content-Type': 'application/json' } });

  // Suggested prices by condition live in /static/pricing.js (window.Price), shared with the sellers' page.
  const P = () => window.Price || { suggest: () => null, line: () => null, graded: () => false, sealed: () => false, share: () => null };

  // Resize on the device: fast uploads, handles HEIC and rotation.
  async function resize(file, max = 1600) {
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
    catch (_) { bmp = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = URL.createObjectURL(file); }); }
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('encode'))), 'image/jpeg', 0.86));
  }

  /** Delete-with-undo: hide now, really delete after 6s unless the user taps Undo. */
  const pending = new Set();
  function undoable({ hide, show, commit, label }) {
    hide();
    const job = { done: false };
    const run = async () => {
      if (job.done) return; job.done = true; pending.delete(job);
      try { await commit(); } catch (e) { show(); toast(e.message, { kind: 'err' }); }
    };
    job.run = run; pending.add(job);
    const t = setTimeout(run, 6000);
    toast(label, { ms: 6000, undo: () => { clearTimeout(t); job.done = true; pending.delete(job); show(); } });
  }
  addEventListener('pagehide', () => pending.forEach((j) => j.run && j.run()));

  /* ---------- bottom sheet: slides up on phones, centered card on big screens ---------- */
  const sheet = (() => {
    let root, titleEl, saveBtn, bodyEl, onSave = null, lastFocus = null;
    function ensure() {
      if (root) return;
      root = document.createElement('div'); root.className = 'sheet'; root.hidden = true;
      root.innerHTML = '<div class="sheet-bg" data-close></div><div class="sheet-panel" role="dialog" aria-modal="true" aria-labelledby="adminSheetTitle"><header class="sheet-h"><button class="linkbtn" type="button" data-close>Cancel</button><h2 id="adminSheetTitle"></h2><button class="linkbtn strong" type="button" data-save>Save</button></header><div class="sheet-body"></div></div>';
      document.body.appendChild(root);
      titleEl = root.querySelector('h2'); saveBtn = root.querySelector('[data-save]'); bodyEl = root.querySelector('.sheet-body');
      root.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); });
      addEventListener('keydown', (e) => {
        if (root.hidden || !root.classList.contains('open')) return;
        if (e.key === 'Escape') { close(); return; }
        if (e.key !== 'Tab') return;
        // While the sheet is open, Tab goes round the things inside it and never into the page behind.
        const panel = root.querySelector('.sheet-panel');
        const all = [...panel.querySelectorAll('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])')].filter((n) => !n.disabled && n.getClientRects().length);
        if (!all.length) return;
        const first = all[0], last = all[all.length - 1], at = document.activeElement;
        if (!panel.contains(at)) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
        else if (e.shiftKey && at === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
      });
      saveBtn.addEventListener('click', save);
    }
    async function save() {
      if (!onSave) return; saveBtn.disabled = true; const t = saveBtn.textContent; saveBtn.textContent = 'Working…';
      try { await onSave(); } catch (err) { toast(err.message, { kind: 'err' }); }
      finally { saveBtn.disabled = false; saveBtn.textContent = t; }
    }
    function open(title, node, handler, label = 'Save') {
      ensure(); lastFocus = document.activeElement; titleEl.textContent = title; saveBtn.textContent = label; saveBtn.hidden = !handler;
      bodyEl.replaceChildren(node); onSave = handler; root.hidden = false; document.body.style.overflow = 'hidden';
      requestAnimationFrame(() => root.classList.add('open'));
      setTimeout(() => (node.querySelector('input,textarea,select,button') || saveBtn).focus({ preventScroll: true }), 260);
    }
    function close() {
      if (!root || root.hidden) return;
      root.classList.remove('open'); document.body.style.overflow = '';
      setTimeout(() => { root.hidden = true; bodyEl.replaceChildren(); }, 280);
      // Back to the button that opened the sheet, if it's still on the page.
      if (lastFocus?.isConnected && lastFocus.getClientRects().length) lastFocus.focus({ preventScroll: true });
      lastFocus = null;
    }
    return { open, close, save };
  })();

  return { toast, post, postJSON, resize, undoable, safe, sheet,
    suggest: (nm, cond) => P().suggest(nm, cond), sugLine: (host, o) => P().line(host, o), isGraded: (c) => P().graded(c), isSealed: (c) => P().sealed(c) };
})();

// ----- card manager -----
(() => {
  const A = window.Admin;
  const root = document.getElementById('cardsRoot'); if (!root) return;
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, txt) => { const n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; };

  /* ----- per-row: delete with undo, one-tap photo swap ----- */
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-del]'); if (!b) return;
    const row = b.closest('.crow'); const id = b.dataset.del;
    A.undoable({
      label: `Deleted “${row.dataset.title}”`,
      hide: () => { row.style.height = row.offsetHeight + 'px'; requestAnimationFrame(() => row.classList.add('gone')); },
      show: () => { row.classList.remove('gone'); row.style.height = ''; },
      commit: async () => { await A.post('/admin/delete/' + id); row.remove(); },
    });
  });
  document.addEventListener('change', async (e) => {
    const inp = e.target.closest('input[data-photo]'); if (!inp || !inp.files[0]) return;
    const thumb = inp.closest('.thumb'); thumb.classList.add('busy');
    try {
      const blob = await A.resize(inp.files[0]);
      const fd = new FormData(); fd.set('photo', blob, 'card.jpg');
      const j = await A.post('/admin/photo/' + inp.dataset.photo, fd);
      let img = thumb.querySelector('img');
      if (!img) { img = document.createElement('img'); img.alt = ''; thumb.prepend(img); thumb.querySelector('.thumb-empty')?.remove(); }
      img.src = j.src + '?t=' + Date.now();
      A.toast('Photo Updated ✓', { kind: 'ok' });
    } catch (err) { A.toast(err.message, { kind: 'err' }); }
    finally { thumb.classList.remove('busy'); inp.value = ''; }
  });

  /* ----- selection ----- */
  const sel = new Set(); let allMatching = false; let lastId = null;
  const wrap = () => $('rows-wrap');
  const boxes = () => [...document.querySelectorAll('[data-sel]')];
  const total = () => +(wrap()?.dataset.total || 0);
  const selCount = () => (allMatching ? total() : sel.size);

  function sync() {
    for (const b of boxes()) { b.checked = allMatching || sel.has(+b.dataset.sel); b.closest('.crow').classList.toggle('sel', b.checked); }
    const n = selCount(); $('selCount').textContent = `${n.toLocaleString()} Selected`; $('selbar').hidden = n === 0;
    document.body.classList.toggle('has-sel', n > 0);
    const all = $('selAll'), vis = boxes();
    if (all) { all.checked = vis.length > 0 && vis.every((b) => b.checked); all.indeterminate = !all.checked && vis.some((b) => b.checked); }
    const note = $('selNote');
    if (note) {
      if (allMatching) { note.hidden = false; note.replaceChildren(document.createTextNode(`All ${total().toLocaleString()} matching cards are selected. `), btn('Clear Selection', clear)); }
      else if (all?.checked && total() > vis.length) { note.hidden = false; note.replaceChildren(document.createTextNode(`${vis.length} cards on this page are selected. `), btn(`Select All ${total().toLocaleString()}`, () => { allMatching = true; sync(); })); }
      else note.hidden = true;
    }
  }
  const btn = (txt, fn) => { const b = el('button', 'linkbtn inline', txt); b.type = 'button'; b.onclick = fn; return b; };
  function clear() { sel.clear(); allMatching = false; lastId = null; sync(); }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-sel]'); if (!b) return;
    const id = +b.dataset.sel;
    if (e.shiftKey && lastId != null) {          // shift-click selects a range, like a file manager
      const vis = boxes(), a = vis.findIndex((x) => +x.dataset.sel === lastId), z = vis.findIndex((x) => +x.dataset.sel === id);
      if (a >= 0 && z >= 0) for (let i = Math.min(a, z); i <= Math.max(a, z); i++) b.checked ? sel.add(+vis[i].dataset.sel) : sel.delete(+vis[i].dataset.sel);
    }
    if (allMatching && !b.checked) { allMatching = false; boxes().forEach((x) => x !== b && sel.add(+x.dataset.sel)); }
    b.checked ? sel.add(id) : sel.delete(id); lastId = id; sync();
  });
  document.addEventListener('change', (e) => {
    if (e.target.id !== 'selAll') return;
    const on = e.target.checked; boxes().forEach((b) => (on ? sel.add(+b.dataset.sel) : sel.delete(+b.dataset.sel)));
    if (!on) allMatching = false; sync();
  });
  document.addEventListener('htmx:afterSwap', () => { lastId = null; sync(); });

  /* ----- bulk actions ----- */
  // A tile can stand for several copies of the same card: act on every copy.
  const copiesOf = (id) => { const b = document.querySelector(`[data-sel="${id}"]`); return (b?.dataset.ids || String(id)).split(',').filter(Boolean).map(Number); };
  const target = () => (allMatching ? { scope: { q: wrap().dataset.q || '', binder: wrap().dataset.binder || '' } } : { ids: [...sel].flatMap(copiesOf) });
  async function refreshList() {
    const html = await (await fetch(location.pathname + location.search, { credentials: 'same-origin' })).text();
    const fresh = new DOMParser().parseFromString(html, 'text/html').getElementById('rows-wrap');
    if (fresh) { wrap().replaceWith(fresh); sync(); }
  }
  async function run(body, say) {
    const j = await A.postJSON('/admin/bulk', { ...target(), ...body });
    const msg = say(j);
    if (j.undo && j.n) A.toast(msg, { kind: 'ok', ms: 9000, undo: async () => {
      try { await A.postJSON('/admin/bulk', { action: 'restore', snapshot: j.undo }); await refreshList(); A.toast('Undone ✓', { kind: 'ok' }); } catch (e) { A.toast(e.message, { kind: 'err' }); }
    } });
    else A.toast(msg, { kind: 'ok' });
    await refreshList();
  }
  const plural = (n, w = 'card') => `${n.toLocaleString()} ${w}${n === 1 ? '' : 's'}`;
  const binderList = () => [...document.querySelectorAll('#ab option')].filter((o) => o.value).map((o) => [o.value, o.textContent]);
  function segment(opts, onPick, first) {
    const wrapEl = el('div', 'seg seg-wide'); let cur = first || opts[0][0];
    const draw = () => wrapEl.querySelectorAll('button').forEach((b) => { const on = b.dataset.v === cur; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    for (const [v, t] of opts) { const b = el('button', null, t); b.type = 'button'; b.dataset.v = v; b.onclick = () => { cur = v; draw(); onPick(v); }; wrapEl.append(b); }
    draw(); return wrapEl;
  }

  function binderSheet() {
    let mode = 'add'; const picked = new Set(); const node = el('div', 'sheet-form');
    const hint = el('p', 'hint show', 'Pick the binders to add these cards to.');
    node.append(segment([['add', 'Add To'], ['remove', 'Remove From'], ['move', 'Move To']], (v) => { mode = v; hint.textContent = { add: 'Pick the binders to add these cards to.', remove: 'Pick the binders to take these cards out of.', move: 'These cards will be in only the binders you pick.' }[v]; }), hint);
    const pills = el('div', 'pills');
    for (const [h, t] of binderList()) { const lab = el('label', 'pill'); const i = el('input'); i.type = 'checkbox'; i.onchange = () => (i.checked ? picked.add(h) : picked.delete(h)); lab.append(i, el('span', null, t)); pills.append(lab); }
    node.append(pills);
    A.sheet.open(`Binders · ${plural(selCount())}`, node, async () => {
      if (!picked.size) throw new Error('Pick at least one binder.');
      await run({ action: 'binder', mode, binders: [...picked] }, (j) => `Updated ${plural(j.n)}`); A.sheet.close();
    }, 'Apply');
  }

  function gradeSheet() {
    const node = el('div', 'sheet-form'); const chips = el('div', 'chips'); const inp = el('input'); inp.type = 'text'; inp.placeholder = 'Or Type Your Own'; inp.className = 'sheet-input';
    for (const g of ['Near Mint', 'LP-NM', 'Lightly Played', 'MP-LP', 'Moderately Played', 'HP-MP', 'Damaged-HP', 'Sealed', 'PSA 10', 'PSA 9', 'CGC 10', 'CGC 9.5', 'BGS 9.5']) { const b = el('button', null, g); b.type = 'button'; b.onclick = () => { inp.value = g; chips.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); }; chips.append(b); }
    const clearBtn = el('button', 'pbtn danger', 'Clear Grade'); clearBtn.type = 'button'; clearBtn.onclick = () => { inp.value = ''; A.sheet.save(); };
    node.append(el('p', 'hint show', 'Sets the grade or condition on every selected card.'), chips, inp, clearBtn);
    A.sheet.open(`Grade · ${plural(selCount())}`, node, async () => { await run({ action: 'grade', text: inp.value }, (j) => `Updated ${plural(j.n)}`); A.sheet.close(); }, 'Apply');
  }

  function valueSheet() {
    let mode = 'set'; const node = el('div', 'sheet-form'); const inp = el('input'); inp.type = 'text'; inp.inputMode = 'decimal'; inp.className = 'sheet-input'; inp.placeholder = '₱ amount';
    const hint = el('p', 'hint show', 'Every selected card gets exactly this value. It stays until you change it: the nightly market update leaves it alone.');
    const lab = el('label', 'sf-label'); lab.append(el('span', 'sf-l', 'Amount'), inp);
    node.append(segment([['set', 'Set To'], ['up', 'Raise %'], ['down', 'Lower %'], ['market', 'Market Today']], (v) => {
      mode = v; lab.hidden = v === 'market'; inp.placeholder = v === 'set' ? '₱ Amount' : '% Change';
      hint.textContent = { set: 'Every selected card gets exactly this value. It stays until you change it: the nightly market update leaves it alone.',
        up: 'Raises every value by this percentage. The new values stay until you change them.', down: 'Lowers every value by this percentage. The new values stay until you change them.',
        market: 'Looks up today’s market price for cards added with a card number, and sets the suggested price for each card’s condition. These then follow the market every night. Graded and sealed cards keep your price. Up to 40 at a time.' }[v];
    }), lab, hint);
    A.sheet.open(`Value · ${plural(selCount())}`, node, async () => {
      const n = parseFloat(inp.value.replace(/[^0-9.]/g, ''));
      if (mode === 'market') {
        await run({ action: 'market' }, (j) => j.n ? `Updated ${plural(j.n)} to today’s price for their condition${j.skipped ? ` · ${j.skipped} skipped (graded, sealed, or no card number)` : ''}${j.capped ? ' · run again for the rest' : ''}` : 'None of the selected cards could be priced from the market (graded, sealed, or no card number).');
      } else {
        if (!isFinite(n)) throw new Error('Enter a number.');
        await run(mode === 'set' ? { action: 'set_value', number: n } : { action: 'adjust_value', number: mode === 'up' ? n : -n }, (j) => `Updated ${plural(j.n)}`);
      }
      A.sheet.close();
    }, 'Apply');
  }

  function bulkDelete() {
    const n = selCount();
    const go = () => {
      const rows = boxes().filter((b) => b.checked).map((b) => b.closest('.crow'));
      const body = { ...target(), action: 'delete' };
      A.undoable({
        label: `Deleted ${plural(n)}`,
        hide: () => rows.forEach((r) => { r.style.height = r.offsetHeight + 'px'; requestAnimationFrame(() => r.classList.add('gone')); }),
        show: () => rows.forEach((r) => { r.classList.remove('gone'); r.style.height = ''; }),
        commit: async () => { await A.postJSON('/admin/bulk', body); clear(); await refreshList(); },
      });
    };
    if (n < 10) return go();
    const node = el('div', 'sheet-form'); node.append(el('p', 'confirm', `Delete ${plural(n)}? You’ll have a few seconds to undo.`));
    A.sheet.open('Delete Cards', node, async () => { A.sheet.close(); go(); }, `Delete ${plural(n)}`);
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-bulk]'); if (!b) return;
    ({ binder: binderSheet, grade: gradeSheet, value: valueSheet, delete: bulkDelete, clear })[b.dataset.bulk]();
  });
  sync();
})();
