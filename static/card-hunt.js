/* Card Hunt (templates/card_hunt.html, src/chase.rs): what one trainer looks for, with a link into the search of each site, newest first and in the
   Philippines. The links open those sites as the trainer themselves: nothing is read from them here. */
(() => {
  const list = document.getElementById('chList'), top = document.getElementById('chNew'); if (!list) return;
  const toast = (m, bad) => window.bbvToast && window.bbvToast(m, bad);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const btn = (text, cls, go) => { const b = el('button', `btn ${cls}`.trim(), text); b.type = 'button'; b.onclick = go; return b; };
  const field = (name, type, val, max) => { const l = el('label', '', name), i = el(type === 'area' ? 'textarea' : 'input'); if (type !== 'area') i.type = type; i.value = val; i.maxLength = max; l.append(i); l.box = i; return l; };
  let hunt = null; const way = {};      // way: which spelling is chosen, by the name of the search

  // How each site is asked. Facebook takes its filters for posts as a packed list: the newest first, and only the groups and pages one is in.
  const pack = (o) => encodeURIComponent(btoa(JSON.stringify(Object.fromEntries(Object.entries(o).map(([k, name]) => [`${k}:0`, JSON.stringify({ name, args: '' })])))));
  const NEW = pack({ recent_posts: 'recent_posts' }), MINE = pack({ recent_posts: 'recent_posts', rp_author: 'my_groups_and_pages_posts' }), q = encodeURIComponent;
  const SITES = [
    ['Marketplace', '', (w, m) => `https://www.facebook.com/marketplace/search?query=${q(w)}&sortBy=creation_time_descend&daysSinceListed=7&exact=true${m ? `&maxPrice=${m}` : ''}`],
    ['My Groups', '', (w) => `https://www.facebook.com/search/posts?q=${q(w)}&filters=${MINE}`],
    ['Facebook PH', '', (w) => `https://www.facebook.com/search/posts?q=${q(/\b(ph|philippines)\b/i.test(w) ? w : `${w} ph`)}&filters=${NEW}`],      // (posts can't be asked for by country)
    ['Carousell', 'carousell', (w, m) => `https://www.carousell.ph/search/${q(w)}?sort_by=3${m ? `&price_end=${m}` : ''}`],
    ['Shopee', 'shopee', (w, m) => `https://shopee.ph/search?keyword=${q(w)}&sortBy=ctime&locations=-1${m ? `&maxPrice=${m}` : ''}`],
  ];
  const out = (text, cls, href) => { const a = el('a', cls, text); if (href) { a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer'; } return a; };
  const links = (w, m) => { const g = el('div', 'ch-go'); g.append(...SITES.map(([name, cls, to]) => out(name, cls, w && to(w.replace(/\//g, ' '), m && Math.round(m))))); return g; };
  const peso = (t) => { const s = t.replace(/[₱,\s]/g, ''); return !s ? null : /^\d+(\.\d+)?$/.test(s) && Number(s) >= 1 ? Number(s) : NaN; };

  async function ask(body) {
    let r; try { r = await fetch('/me/card-hunt/data', { method: body ? 'POST' : 'GET', credentials: 'same-origin', headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body) }); } catch (_) { throw new Error('No connection. Please try again.'); }
    const j = await r.json().catch(() => ({})); if (!r.ok || !j.finds) throw new Error(j.error || (r.status === 404 ? 'Please log in again.' : 'That didn’t work. Please try again.'));
    hunt = j; draw();
  }
  function dialog(title, parts, save, remove) {
    const d = el('dialog', 'float cc-dlg'), f = el('form', 'float-panel'), h = el('h2', 'h2', title), close = () => { d.close(); d.remove(); }, acts = el('div', 'cc-acts'), ok = btn('Save', ''); ok.type = 'submit'; f.noValidate = true; d.setAttribute('aria-label', title); d.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    const go = async (next, said) => { ok.disabled = true; try { await ask(next); close(); toast(said); } catch (x) { ok.disabled = false; toast(x.message, true); } };
    acts.append(ok, ...(remove ? [btn('Remove', 'bad', async () => { if (await window.bbvConfirm(remove[0], { yes: 'Remove' })) go(remove[1](), 'Removed'); })] : []), btn('Cancel', 'ghost', close)); f.append(h, ...parts, acts); d.append(f); document.body.append(d);
    f.onsubmit = (e) => { e.preventDefault(); const next = save(); if (next) go(next, 'Saved'); }; d.showModal(); h.tabIndex = -1; h.focus();
  }
  const put = (k, i, x) => ({ ...hunt, [k]: i < 0 ? [x, ...hunt[k]] : hunt[k].map((y, n) => (n === i ? x : y)) }), drop = (k, i) => ({ ...hunt, [k]: hunt[k].filter((_, n) => n !== i) });
  function edit(f, i) {
    const n = field('Name', 'text', f.name, 80), w = field('Search Words, One Spelling Per Line', 'area', f.words.join('\n'), 900), m = field('Highest Price (₱)', 'text', f.max ? f.max.toLocaleString('en-US') : '', 14); m.box.inputMode = 'decimal';
    dialog('Edit Search', [n, w, m], () => { const words = [...new Set(w.box.value.split('\n').map((x) => x.trim()).filter(Boolean))], max = peso(m.box.value); if (!words.length) { toast('Please type what to search for.', true); return null; } if (Number.isNaN(max)) { toast('Please type the price in numbers, like 500.', true); return null; } return put('finds', i, { name: n.box.value.trim() || words[0], words, max }); }, [`Remove “${f.name}”?`, () => drop('finds', i)]);
  }
  function group(g, i) {
    const u = field('Link Of The Group', 'url', g ? g.url : '', 300), n = field('Name', 'text', g ? g.name : '', 80); u.box.placeholder = 'https://www.facebook.com/groups/…';
    dialog(g ? 'Edit Group' : 'Add Group', [u, n], () => { const url = u.box.value.trim().replace(/^(https?:\/\/)?(?=([a-z]+\.)?facebook\.com\/)/i, 'https://'), name = n.box.value.trim(); if (!name) { toast('Please type the name of the group.', true); return null; } return g ? put('groups', i, { name, url }) : { ...hunt, groups: [...hunt.groups, { name, url }] }; }, g && [`Remove “${g.name}”?`, () => drop('groups', i)]);
  }
  // Its newest posts first. A link that was shared from the app doesn't say which group it is, and opens as it is.
  const newest = (u) => { const m = /\/groups\/([\w.-]+)/.exec(u); return m ? `https://www.facebook.com/groups/${m[1]}/?sorting_setting=CHRONOLOGICAL` : u; };

  const box = (title, ...tools) => { const b = el('div', 'cc-box ch-box'), h = el('div', 'cc-h'); h.append(el('h2', 'h2', title), ...tools); b.append(h); return b; };
  function draw() {
    const g = box('My Facebook Groups', btn('Add Group', 'sm', () => group(null, -1)));
    hunt.groups.forEach((x, i) => { const r = el('div', 'cc-h'), a = el('div', 'ch-go'); a.style.flex = '1'; a.append(out(x.name, '', newest(x.url))); r.append(a, btn('Edit', 'ghost sm', () => group(x, i))); g.append(r); });
    list.replaceChildren(...hunt.finds.map((f, i) => {
      const at = Math.min(way[f.name] || 0, f.words.length - 1), b = box(f.name, ...(f.max ? [el('span', 'ch-max', `Up To ₱${f.max.toLocaleString('en-US')}`)] : []), btn('Edit', 'ghost sm', () => edit(f, i)));
      if (f.words.length > 1) { const w = el('div', 'ch-ways'); w.setAttribute('role', 'group'); w.setAttribute('aria-label', 'Spelling'); w.append(...f.words.map((t, n) => { const c = el('button', 'cc-tab', t); c.type = 'button'; c.setAttribute('aria-pressed', n === at); c.onclick = () => { way[f.name] = n; draw(); }; return c; })); b.append(w); }
      b.append(links(f.words[at], f.max)); return b;
    }), g);
  }
  // Anything else: typed here, and kept with Save Search.
  function quick() {
    const plain = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); let first = ''; try { first = plain(decodeURIComponent(location.hash.slice(1))).slice(0, 80); } catch (_) { /* (no text of ours) */ }
    const b = el('div', 'cc-box'), r = el('form', 'ch-row'), w = field('Search For', 'search', first, 80), m = field('Highest Price (₱)', 'text', '', 14), keep = btn('Save Search', ''); w.box.placeholder = 'Like pikachu sleeves'; m.box.inputMode = 'decimal'; keep.type = 'submit'; let go = links('', null);
    const fresh = () => { const t = w.box.value.trim(), n = links(t, peso(m.box.value) || null); keep.disabled = !t || !hunt; go.replaceWith(n); go = n; }; w.box.oninput = m.box.oninput = fresh; r.append(w, m, keep); b.append(r, go); top.replaceChildren(b); fresh();
    r.onsubmit = async (e) => { e.preventDefault(); const t = w.box.value.trim(), max = peso(m.box.value); if (!t || !hunt) return; if (Number.isNaN(max)) { toast('Please type the price in numbers, like 500.', true); m.box.focus(); return; } keep.disabled = true; try { await ask(put('finds', -1, { name: t, words: [t], max })); w.box.value = m.box.value = ''; toast('Search Saved'); } catch (x) { toast(x.message, true); } fresh(); };
    return fresh;
  }
  const fresh = quick(); ask().then(fresh, (e) => list.replaceChildren(el('p', '', e.message)));
})();
