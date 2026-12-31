/* Chase Card (templates/chase_card.html, src/chase.rs): photos of the cards one trainer is after, in sections they name themselves, each with a price
   and a note. Every change answers with everything as it is then, and the page is drawn from that. */
(() => {
  const list = document.getElementById('ccList'), add = document.getElementById('ccNew'); if (!list) return;
  const toast = (m, bad) => window.bbvToast && window.bbvToast(m, bad);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const btn = (text, cls, go) => { const b = el('button', `btn ${cls}`.trim(), text); b.type = 'button'; b.onclick = go; return b; };
  const money = (p) => `₱${p.toLocaleString('en-PH', { minimumFractionDigits: p % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
  const photo = (id, small) => `/me/chase-card/card/${id}${small ? '?small' : ''}`;
  let sections = [], busy = null;      // busy: the section photos are going up to, and how far they are
  let folded = new Set(); try { folded = new Set(JSON.parse(localStorage.getItem('bbv:chase-folded') || '[]')); } catch (_) {}

  async function ask(where, body) {
    let r; try { r = await fetch(`/me/chase-card/${where}`, { method: where === 'data' ? 'GET' : 'POST', credentials: 'same-origin', headers: { Accept: 'application/json', ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}) }, body: body && (body instanceof FormData ? body : JSON.stringify(body)) }); } catch (_) { throw new Error('No connection. Please try again.'); }
    const j = await r.json().catch(() => ({})); if (!r.ok || !j.sections) throw new Error(j.error || (r.status === 404 ? 'Please log in again.' : 'That didn’t work. Please try again.'));
    sections = j.sections; draw();
  }

  // Made smaller on the phone first, so it goes up quickly. What the browser can't open goes up as it is.
  async function shrink(f) {
    const url = URL.createObjectURL(f);
    try {
      const i = new Image(); i.src = url; await i.decode(); const k = Math.min(1, 1600 / Math.max(i.naturalWidth, i.naturalHeight)), c = el('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height); return await new Promise((done) => c.toBlob((b) => done(b || f), 'image/jpeg', .88));
    } catch (_) { return f; } finally { URL.revokeObjectURL(url); }
  }
  async function upload(id, files) {
    if (busy || !files.length) return; let done = 0, bad = ''; busy = { id, n: 1, of: files.length }; draw();
    for (const f of files) {
      try { const d = new FormData(); d.append('photo', await shrink(f), 'card.jpg'); await ask(`section/${id}/photo`, d); done++; } catch (e) { bad = e.message; }
      if (busy.n < busy.of) busy.n++; draw();
    }
    busy = null; draw(); const left = files.length - done; if (left) toast(files.length > 1 ? `${left} of ${files.length} photos didn’t go up. ${bad}` : bad, true); else toast(done > 1 ? `${done} Photos Added` : 'Photo Added');
  }

  function dialog(title) {
    const d = el('dialog', 'float cc-dlg'), f = el('form', 'float-panel'), h = el('h2', 'h2', title), close = () => { d.close(); d.remove(); }; f.noValidate = true; f.append(h); d.append(f); d.setAttribute('aria-label', title); document.body.append(d); d.addEventListener('cancel', (e) => { e.preventDefault(); close(); }); return { d, f, close };
  }
  function nameOf(s) {
    const { d, f, close } = dialog(s ? 'Rename Section' : 'New Section'), l = el('label', '', 'Name'), i = el('input'), save = btn('Save', ''), acts = el('div', 'cc-acts'); i.type = 'text'; i.maxLength = 60; i.value = s ? s.name : ''; save.type = 'submit'; l.append(i); acts.append(save, btn('Cancel', 'ghost', close)); f.append(l, acts);
    f.onsubmit = async (e) => { e.preventDefault(); if (!i.value.trim()) { i.focus(); return; } save.disabled = true; try { await ask(`section/${s ? s.id : 0}`, { name: i.value }); close(); toast(s ? 'Renamed' : 'Section Added'); if (!s) list.lastElementChild.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (x) { save.disabled = false; toast(x.message, true); } };
    d.showModal(); i.focus(); i.select();
  }
  async function takeOut(c) {
    if (!await window.bbvConfirm('Remove this? The photo, its price and its note are deleted for good.', { yes: 'Remove' })) return false;
    try { await ask(`card/${c.id}/remove`); toast('Removed'); return true; } catch (e) { toast(e.message, true); return false; }
  }
  function open(c, s) {
    const { d, f, close } = dialog(s.name), big = el('img', 'cc-big'), p = el('label', '', 'Price'), row = el('span', 'cc-price'), pi = el('input'), n = el('label', '', 'Note'), ni = el('textarea'), w = el('label', '', 'Section'), wi = el('select'), acts = el('div', 'cc-acts'), save = btn('Save', ''); save.type = 'submit';
    big.src = photo(c.id); big.alt = c.note || 'Photo'; pi.type = 'text'; pi.inputMode = 'decimal'; pi.maxLength = 16; pi.value = c.price == null ? '' : c.price.toLocaleString('en-PH', { maximumFractionDigits: 2 }); row.append('₱', pi); p.append(row); ni.maxLength = 1000; ni.value = c.note; n.append(ni);
    sections.forEach((x) => { const o = el('option', '', x.name); o.value = x.id; o.selected = x.id === s.id; wi.append(o); }); w.append(wi); w.hidden = sections.length < 2;
    acts.append(save, btn('Remove', 'bad', async () => { if (await takeOut(c)) close(); }), btn('Close', 'ghost', close)); f.append(big, p, n, w, acts);
    f.onsubmit = async (e) => {
      e.preventDefault(); const t = pi.value.replace(/[₱,\s]/g, ''); if (t && !/^(\d+\.?\d*|\.\d+)$/.test(t)) { toast('Please type the price in numbers, like 1500.', true); pi.focus(); return; }
      save.disabled = true; try { await ask(`card/${c.id}`, { price: t ? Number(t) : null, note: ni.value, section: Number(wi.value) }); close(); toast('Saved'); } catch (x) { save.disabled = false; toast(x.message, true); }
    };
    d.showModal(); d.querySelector('.float-panel').scrollTop = 0;
  }

  function card(c, s) {
    const n = el('div', 'cc-card'), o = el('button', 'cc-open'), i = el('img'), x = el('button', 'cc-x', '✕'); n.dataset.id = c.id; o.type = x.type = 'button'; i.src = photo(c.id, true); i.alt = c.note || 'Photo'; i.loading = 'lazy'; o.append(i);
    if (c.price != null) o.append(el('b', '', money(c.price))); if (c.note) o.append(el('span', 'cc-note', c.note)); if (c.price == null && !c.note) o.append(el('span', 'cc-none', 'Add Price And Note')); o.onclick = () => open(c, s); x.setAttribute('aria-label', 'Remove'); x.onclick = () => takeOut(c); n.append(o, x); return n;
  }
  function adder(s) {
    const on = busy && busy.id === s.id, l = el('label', `cc-add${busy ? ' busy' : ''}`), i = el('input'); i.type = 'file'; i.accept = 'image/*'; i.multiple = true; i.disabled = !!busy; i.onchange = () => upload(s.id, [...i.files]); l.append(el('span', '', on ? '…' : '+'), on ? `Adding ${busy.n} Of ${busy.of}` : 'Add Photos', i); return l;
  }
  function draw() {
    add.disabled = false; list.replaceChildren(...sections.map((s) => {
      const b = el('div', 'cc-box'), h = el('div', 'cc-h'), g = el('div', 'cc-grid'), k = s.cards.length, t = el('h2', 'h2'), f = el('button', 'cc-fold'), shut = folded.has(s.id); f.type = 'button'; f.append(el('i', '', shut ? '▸' : '▾'), s.name); f.setAttribute('aria-expanded', !shut); f.onclick = () => { if (shut) folded.delete(s.id); else folded.add(s.id); try { localStorage.setItem('bbv:chase-folded', JSON.stringify([...folded])); } catch (_) {} draw(); }; t.append(f); h.append(t, el('small', '', `${k} ${k === 1 ? 'Photo' : 'Photos'}`), btn('Rename', 'ghost sm', () => nameOf(s)));
      if (sections.length > 1) h.append(btn('Remove Section', 'ghost sm', async () => { if (await window.bbvConfirm(k ? `Remove “${s.name}”? The ${k === 1 ? 'photo in it is' : `${k} photos in it are`} deleted for good.` : `Remove “${s.name}”?`, { yes: 'Remove' })) ask(`section/${s.id}/remove`).then(() => toast('Section Removed'), (e) => toast(e.message, true)); }));
      b.append(h); if (!shut) { g.append(adder(s), ...s.cards.map((c) => card(c, s))); b.append(g); } return b;
    }));
  }
  add.onclick = () => nameOf(null); ask('data').catch((e) => list.replaceChildren(el('p', '', e.message)));
})();
