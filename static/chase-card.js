/* Chase Card (templates/chase_card.html, src/chase.rs): photos of the cards one trainer is after, in sections they name themselves, each with a price
   and a note. Every change answers with everything as it is then, and the page is drawn from that. */
(() => {
  const list = document.getElementById('ccList'), add = document.getElementById('ccNew'), coin = document.getElementById('ccMoney'), tabs = document.getElementById('ccTabs'); if (!list) return;
  const toast = (m, bad) => window.bbvToast && window.bbvToast(m, bad);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const btn = (text, cls, go) => { const b = el('button', `btn ${cls}`.trim(), text); b.type = 'button'; b.onclick = go; return b; };
  // A price is kept in the money it was typed in, and shown in the one chosen at the top. Without a rate it stays in its own.
  const inUsd = (c) => (rate ? coin.value === 'usd' : c.usd), price = (c) => (c.price == null || c.usd === inUsd(c) ? c.price : c.usd ? Math.round(c.price * rate) : Math.round(c.price / rate * 100) / 100);
  const digits = (p) => p.toLocaleString('en-US', { minimumFractionDigits: p % 1 ? 2 : 0, maximumFractionDigits: 2 }), money = (c) => (inUsd(c) ? '$' : '₱') + digits(price(c));
  const photo = (id, small) => `/me/chase-card/card/${id}${small ? '?small' : ''}`;
  const day = (d) => new Date(`${d}${'-01-01'.slice(d.length - 4)}T12:00:00`).toLocaleDateString('en-US', { year: 'numeric', ...(d.length > 4 ? { month: 'short' } : {}), ...(d.length > 7 ? { day: 'numeric' } : {}) });      // (some only have a month, or a year)
  // How a section can be sorted. What has no date or no price comes last, either way.
  const out = (c) => c.released, worth = (c) => (c.price == null ? null : c.usd && rate ? c.price * rate : c.price);
  const by = (of, up) => (a, b) => { const x = of(a) ?? '', y = of(b) ?? ''; return x === y ? 0 : x === '' ? 1 : y === '' ? -1 : (x < y ? -1 : 1) * (up ? 1 : -1); };
  const SORTS = { '': ['Last Added', null], new: ['Release Date: Newest', by(out)], old: ['Release Date: Oldest', by(out, true)], high: ['Price: Highest', by(worth)], low: ['Price: Lowest', by(worth, true)] };
  const kept = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(`bbv:chase-${k}`) || 'null'); localStorage.setItem(`bbv:chase-${k}`, JSON.stringify(v)); } catch (_) {} return null; };
  let rate = 0, sections = [], busy = null;      // busy: the section photos are going up to, and how far they are
  let picked = null;      // while cards are being selected: their numbers
  let find = '', seen = [], drawn = 0, was = '';      // what is searched for, the cards that match, how many of them are on the page, and of which list
  let shown = kept('shown'); const sorted = kept('sorted') || {}, only = kept('only') || {}; coin.value = kept('money') === 'usd' ? 'usd' : 'php'; coin.onchange = () => { kept('money', coin.value); draw(); };

  const show = (id, top) => { if (id !== shown) find = ''; shown = id; kept('shown', id); draw(); if (top && list.getBoundingClientRect().top < 0) document.getElementById('chaseCard').scrollIntoView(); };
  async function ask(where, body) {
    let r; try { r = await fetch(`/me/chase-card/${where}`, { method: where === 'data' ? 'GET' : 'POST', credentials: 'same-origin', headers: { Accept: 'application/json', ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}) }, body: body && (body instanceof FormData ? body : JSON.stringify(body)) }); } catch (_) { throw new Error('No connection. Please try again.'); }
    const j = await r.json().catch(() => ({})); if (!r.ok || !j.sections) throw new Error(j.error || (r.status === 404 ? 'Please log in again.' : 'That didn’t work. Please try again.'));
    sections = j.sections; rate = j.rate; draw();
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
  function nameOf(s, then) {
    const { d, f, close } = dialog(s ? 'Rename Section' : 'New Section'), l = el('label', '', 'Name'), i = el('input'), save = btn('Save', ''), acts = el('div', 'cc-acts'); i.type = 'text'; i.maxLength = 60; i.value = s ? s.name : ''; save.type = 'submit'; l.append(i); acts.append(save, btn('Cancel', 'ghost', close)); f.append(l, acts);
    f.onsubmit = async (e) => { e.preventDefault(); if (!i.value.trim()) { i.focus(); return; } save.disabled = true; try { await ask(`section/${s ? s.id : 0}`, { name: i.value }); close(); if (then) await then(sections[sections.length - 1]).catch((x) => toast(x.message, true)); else { toast(s ? 'Renamed' : 'Section Added'); if (!s) show(sections[sections.length - 1].id, true); } } catch (x) { save.disabled = false; toast(x.message, true); } };
    d.showModal(); i.focus(); i.select();
  }
  async function takeOut(l, s) {
    const n = l.length, lost = l.filter((c) => !c.also.length).length, on = sections.find((x) => l[0].also.includes(x.id));
    const say = n === 1 ? (lost || !on ? 'Remove this? The photo, its price and its note are deleted for good.' : `Remove this from “${s.name}”? It stays in “${on.name}”.`)
      : `Remove these ${n} cards from “${s.name}”? ${lost === n ? 'Their photos, prices and notes are deleted for good.' : lost ? `${lost} of them ${lost === 1 ? 'is' : 'are'} in no other section and ${lost === 1 ? 'is' : 'are'} deleted for good.` : 'They stay in your other sections.'}`;
    if (!await window.bbvConfirm(say, { yes: n === 1 ? 'Remove' : `Remove ${n}` })) return false;
    try { await ask('cards/remove', { cards: l.map((c) => c.id) }); toast(n === 1 ? 'Removed' : `${n} Removed`); return true; } catch (e) { toast(e.message, true); return false; }
  }
  // Into another section as well: a list to choose from stays whole while the cards that are chased are picked out of it.
  function addTo(cards, s, done = () => {}) {
    const n = cards.length, { d, f, close } = dialog(n === 1 ? 'Add To' : `Add ${n} Cards To`), l = el('div', 'cc-to'), last = kept('to'), here = { has: (id) => cards.every((c) => c.also.includes(id)) };
    const go = async (x) => { const more = cards.filter((c) => !c.also.includes(x.id)).length; await ask('cards/also', { cards: cards.map((c) => c.id), section: x.id }); kept('to', x.id); done(); toast(n === 1 ? `Added To ${x.name}` : `${more} Added To ${x.name}`); };
    const put = async (x, b) => { b.disabled = true; try { await go(x); close(); } catch (e) { b.disabled = false; toast(e.message, true); } };
    l.append(...sections.filter((x) => x.id !== s.id).sort((a, b) => (b.id === last) - (a.id === last)).map((x) => { const on = here.has(x.id), b = btn(on ? `✓ ${x.name}` : x.name, 'ghost', () => put(x, b)); b.disabled = on; return b; }), btn('+ New Section', 'ghost', () => { close(); nameOf(null, go); }));
    const acts = el('div', 'cc-acts'); acts.append(btn('Cancel', 'ghost', close)); f.append(l, acts); f.onsubmit = (e) => e.preventDefault(); d.showModal();
  }
  function open(c, s) {
    const { d, f, close } = dialog(s.name), big = el('img', 'cc-big'), p = el('label', '', 'Price'), row = el('span', 'cc-price'), pi = el('input'), a = el('label', '', 'Description'), ai = el('input'), al = el('datalist'), n = el('label', '', 'Note'), ni = el('textarea'), rough = c.released && c.released.length < 10, r = el('label', '', rough ? `Release Date (${day(c.released)})` : 'Release Date'), ri = el('input'), w = el('label', '', 'Section'), wi = el('select'), acts = el('div', 'cc-acts'), save = btn('Save', ''); save.type = 'submit';
    big.src = photo(c.id); big.alt = c.note || 'Photo'; pi.type = 'text'; pi.inputMode = 'decimal'; pi.maxLength = 16; const usd = inUsd(c), was = c.price == null ? '' : digits(price(c)); pi.value = was; row.append(usd ? '$' : '₱', pi); p.append(row); ai.type = 'text'; ai.maxLength = 60; ai.value = c.about; ai.placeholder = 'Like Japan Exclusive'; al.id = 'ccAbout'; ai.setAttribute('list', al.id); al.append(...kinds(sections.flatMap((x) => x.cards)).map(([v]) => { const o = el('option'); o.value = v; return o; })); a.append(ai, al); ni.maxLength = 1000; ni.value = c.note; n.append(ni); ri.type = 'date'; ri.value = c.released; r.append(ri);
    sections.forEach((x) => { const o = el('option', '', x.name); o.value = x.id; o.selected = x.id === s.id; wi.append(o); }); w.append(wi); w.hidden = sections.length < 2;
    acts.append(save, btn('Remove', 'bad', async () => { if (await takeOut([sections.flatMap((x) => x.cards).find((x) => x.id === c.id) || c], s)) close(); }), btn('Close', 'ghost', close)); f.append(big, btn('Add To Another Section', 'ghost', () => addTo([sections.flatMap((x) => x.cards).find((x) => x.id === c.id) || c], s)), ...(c.note ? [btn('Hunt This', 'ghost', () => { location.href = `/me/card-hunt#${encodeURIComponent(c.note.split('\n')[0].slice(0, 80))}`; })] : []), p, a, n, r, w, acts);
    f.onsubmit = async (e) => {
      e.preventDefault(); const t = pi.value.replace(/[₱$,\s]/g, ''); if (t && !/^(\d+\.?\d*|\.\d+)$/.test(t)) { toast('Please type the price in numbers, like 1500.', true); pi.focus(); return; }
      save.disabled = true; try { await ask(`card/${c.id}`, { ...(pi.value === was ? { price: c.price, usd: c.usd } : { price: t ? Number(t) : null, usd }), note: ni.value, about: ai.value, released: ri.value || (rough ? c.released : ''), section: Number(wi.value) }); close(); toast('Saved'); } catch (x) { save.disabled = false; toast(x.message, true); }
    };
    d.showModal(); const h = f.querySelector('h2'); h.tabIndex = -1; h.focus(); f.scrollTop = 0;      // (not in the first box: a phone would open its keyboard)
  }

  function card(c, s) {
    const n = el('div', 'cc-card'), o = el('button', 'cc-open'), i = el('img'), x = el('button', 'cc-x', '✕'), t = el('button', `cc-x cc-t${c.also.length ? ' on' : ''}`, c.also.length ? '✓' : '+'); n.dataset.id = c.id; o.type = x.type = t.type = 'button'; t.setAttribute('aria-label', 'Add To Another Section'); t.onclick = () => addTo([c], s); i.src = photo(c.id, true); i.alt = c.note || 'Photo'; i.loading = 'lazy'; o.append(i);
    if (c.price != null) o.append(el('b', '', money(c))); if (c.about) o.append(el('span', 'cc-about', c.about)); if (c.note) o.append(el('span', 'cc-note', c.note)); if (c.released) o.append(el('small', 'cc-day', day(c.released))); if (c.price == null && !c.note && !c.about) o.append(el('span', 'cc-none', 'Add Price And Note')); x.setAttribute('aria-label', 'Remove'); x.onclick = () => takeOut([c], s);
    if (!picked) { o.onclick = () => open(c, s); n.append(o, t, x); return n; }
    const k = el('span', 'cc-x cc-t cc-k'), mark = () => { const on = picked.has(c.id); k.textContent = on ? '✓' : ''; k.classList.toggle('on', on); n.classList.toggle('on', on); o.setAttribute('aria-pressed', on); }; n.mark = mark; mark(); o.onclick = () => { if (!picked.delete(c.id)) picked.add(c.id); mark(); bar(s); }; n.append(o, k); return n;
  }
  function adder(s) {
    const on = busy && busy.id === s.id, l = el('label', `cc-add${busy ? ' busy' : ''}`), i = el('input'); i.type = 'file'; i.accept = 'image/*'; i.multiple = true; i.disabled = !!busy; i.onchange = () => upload(s.id, [...i.files]); l.append(el('span', '', on ? '…' : '+'), on ? `Adding ${busy.n} Of ${busy.of}` : 'Add Photos', i); return l;
  }
  // What the cards are, by their description, with how many there are of each: the most first.
  const kinds = (l) => { const m = new Map(); l.forEach((c) => { if (c.about) m.set(c.about, (m.get(c.about) || 0) + 1); }); return [...m].sort((a, b) => b[1] - a[1]); };
  function choose(name, l, now, pick) { const w = el('label', 'cc-sort', name), x = el('select'); l.forEach(([v, text]) => { const o = el('option', '', text); o.value = v; x.append(o); }); x.value = now; x.onchange = () => { pick(x.value); draw(); }; w.append(x); return w; }
  // Selecting: in place of the sections, so it stays in sight too. All: those that are shown, so with a filter only those.
  function bar(s) {
    const all = seen.length && picked.size === seen.length, l = s.cards.filter((c) => picked.has(c.id)), end = () => { picked = null; draw(); };
    const every = btn(all ? 'Select None' : 'Select All', 'sm', () => { picked = new Set(all ? [] : seen.map((c) => c.id)); list.querySelectorAll('.cc-card').forEach((x) => x.mark()); bar(s); }), to = btn('Add To', 'sm', () => addTo(l, s, end)), off = btn('Remove', 'bad sm', async () => { if (await takeOut(l, s)) end(); }); to.disabled = off.disabled = !l.length;
    tabs.replaceChildren(el('b', 'cc-n', `${l.length} Selected`), every, to, off, btn('Done', 'ghost sm', end));
  }
  // Every word that is typed has to be somewhere on the card.
  const plain = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), match = (c) => { const t = plain(`${c.note} ${c.about}`); return plain(find).split(/\s+/).every((w) => t.includes(w)); }, STEP = 90; let eye = null;
  // One section at a time: the others are a tap away, and stay in sight while the page is scrolled.
  function draw() {
    add.disabled = false; coin.hidden = !rate; const s = sections.find((x) => x.id === shown) || sections[0], k = s.cards.length; shown = s.id;
    const pick = el('select', 'cc-where'); pick.setAttribute('aria-label', 'Section'); sections.forEach((x) => { const o = el('option', '', `${x.name} (${x.cards.length})`); o.value = x.id; pick.append(o); }); pick.value = s.id; pick.onchange = () => show(Number(pick.value), true); tabs.classList.toggle('many', sections.length > 4);
    tabs.replaceChildren(pick, ...sections.map((x) => { const b = el('button', 'cc-tab', x.name); b.type = 'button'; b.append(el('small', '', String(x.cards.length))); b.setAttribute('aria-pressed', x.id === s.id); b.onclick = () => show(x.id, true); return b; }));
    const b = el('div', 'cc-box'), h = el('div', 'cc-h'), g = el('div', 'cc-grid'), how = (SORTS[sorted[s.id]] || SORTS[''])[1], sorts = kinds(s.cards), just = sorts.some(([v]) => v === only[s.id]) ? only[s.id] : '', l = s.cards.filter((c) => (!just || c.about === just) && match(c)); h.append(el('h2', 'h2', s.name));
    if (k > 30) { const w = el('label', 'cc-sort cc-find', 'Search'), i = el('input'); i.type = 'search'; i.placeholder = 'Like Pikachu'; i.maxLength = 60; i.value = find; let t; i.oninput = () => { clearTimeout(t); t = setTimeout(() => { find = i.value; draw(); const n = list.querySelector('.cc-find input'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 250); }; w.append(i); h.append(w); }
    if (sorts.length) h.append(choose('Show', [['', `All (${k})`], ...sorts.map(([v, n]) => [v, `${v} (${n})`])], just, (v) => { only[s.id] = v; kept('only', only); }));
    if (k > 1) h.append(choose('Sort By', Object.entries(SORTS).map(([v, [name]]) => [v, name]), SORTS[sorted[s.id]] ? sorted[s.id] : '', (v) => { sorted[s.id] = v; kept('sorted', sorted); }));
    if (picked) { const see = new Set(l.map((c) => c.id)); picked = new Set([...picked].filter((id) => see.has(id))); } else {
    if (k) h.append(btn('Select', 'ghost sm', () => { picked = new Set(); draw(); }));
    h.append(btn('Rename', 'ghost sm', () => nameOf(s)));
    if (sections.length > 1) h.append(btn('Remove Section', 'ghost sm', async () => { const lost = s.cards.filter((c) => !c.also.length).length; if (await window.bbvConfirm(`Remove “${s.name}”?${lost ? ` The ${lost === 1 ? 'photo' : `${lost} photos`} ${lost < k ? 'that ' + (lost === 1 ? 'is' : 'are') + ' only ' : ''}in it ${lost === 1 ? 'is' : 'are'} deleted for good.` : k ? ' Its cards stay in the other sections.' : ''}`, { yes: 'Remove' })) ask(`section/${s.id}/remove`).then(() => toast('Section Removed'), (e) => toast(e.message, true)); }));
    }
    // A long list comes as it is scrolled to: a phone can't hold two thousand photos at once.
    seen = how ? l.sort(how) : l; const what = JSON.stringify([s.id, just, find, sorted[s.id]]), upTo = what === was ? Math.max(drawn, STEP) : STEP, more = el('div', 'cc-more'); was = what; drawn = 0;
    const next = (n) => { const add = seen.slice(drawn, n).map((c) => card(c, s)); drawn += add.length; g.append(...add); more.hidden = drawn >= seen.length; };
    g.append(...(picked ? [] : [adder(s)])); next(upTo); if (!seen.length && k) g.append(el('p', 'cc-empty', 'Nothing Found')); b.append(h, g, more); list.replaceChildren(b); if (eye) eye.disconnect(); eye = new IntersectionObserver((l) => { if (l.some((x) => x.isIntersecting)) { next(drawn + STEP); eye.unobserve(more); if (!more.hidden) eye.observe(more); } }, { rootMargin: '1200px' }); if (!more.hidden) eye.observe(more); if (picked) bar(s);
  }
  add.onclick = () => nameOf(null); ask('data').catch((e) => list.replaceChildren(el('p', '', e.message)));
})();
