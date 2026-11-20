// Account Settings › Manage Binders (templates/me_collection.html): the binders of a person's own page and their cards.
// Each change saves at once and the page comes back where it was.
(() => {
  const root = document.getElementById('meCol'); if (!root) return;
  const say = (msg, bad) => {
    let t = document.querySelector('.me-toast');
    if (!t) { t = document.createElement('div'); t.className = 'me-toast'; t.setAttribute('role', 'status'); document.body.append(t); }
    t.textContent = msg; t.classList.toggle('bad', !!bad); t.classList.add('on');
    clearTimeout(say.t); say.t = setTimeout(() => t.classList.remove('on'), bad ? 5000 : 2400);
  };
  async function send(url, body) {
    let r;
    try { r = await fetch(url, { method: 'POST', credentials: 'same-origin', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) }); } catch (_) { throw new Error('No connection. Please try again.'); }
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) { location.href = '/login?next=/me/collection'; throw new Error('Please log in again.'); }
    if (!r.ok) throw new Error(j.error || 'That didn’t save. Please try again.');
    return j;
  }
  const sure = (q, opt) => (window.bbvConfirm ? window.bbvConfirm(q, opt) : Promise.resolve(confirm(q)));
  // A binder's background colour (the owner, 20 Nov 2026): a row of colours that suit the site, None, and Any Color.
  // `onPick(hex)` hears the choice ("" for none). The server darkens a colour too light for the site's light words.
  const BCOLS = [['', 'None'], ['#1e2a44', 'Midnight'], ['#2b4566', 'Sky'], ['#18383a', 'Teal'], ['#1f3a2e', 'Forest'], ['#3a2f1c', 'Bronze'], ['#5a4a1e', 'Gold'], ['#4a1c1c', 'Crimson'], ['#3d1f2b', 'Wine'], ['#2f2240', 'Plum'], ['#2a2f3a', 'Slate']];
  function bcolPicker(box, current, onPick) {
    box.replaceChildren(); box.setAttribute('role', 'radiogroup'); box.setAttribute('aria-label', 'Background Color');
    let value = (current || '').toLowerCase();
    const swatches = [];
    const mark = () => swatches.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.v === value || (b.dataset.v === 'any' && value && !BCOLS.some(([v]) => v === value)))));
    const choose = (v) => { value = v; mark(); onPick(v); };
    BCOLS.forEach(([v, name]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'bcol-sw' + (v ? '' : ' bcol-none'); b.dataset.v = v;
      b.setAttribute('role', 'radio'); b.setAttribute('aria-label', name); b.title = name;
      if (v) b.style.setProperty('--sw', v);
      b.addEventListener('click', () => choose(v));
      swatches.push(b); box.append(b);
    });
    // Any colour at all: the browser's own colour picker.
    const any = document.createElement('label'); any.className = 'bcol-sw bcol-any'; any.dataset.v = 'any'; any.title = 'Any Color'; any.setAttribute('role', 'radio'); any.setAttribute('aria-label', 'Any Color');
    const inp = document.createElement('input'); inp.type = 'color'; inp.value = value && /^#[0-9a-f]{6}$/.test(value) ? value : '#2b4566';
    inp.addEventListener('input', () => { any.style.setProperty('--sw', inp.value); choose(inp.value.toLowerCase()); });
    if (value && !BCOLS.some(([v]) => v === value)) any.style.setProperty('--sw', value);
    any.append(inp); swatches.push(any); box.append(any);
    mark();
  }
  // Each binder's Edit form gets the colour row; the choice goes in its hidden "color" field.
  root.querySelectorAll('[data-bcol]').forEach((box) => {
    const field = box.closest('form').elements.color;
    bcolPicker(box, box.dataset.bcol, (v) => { field.value = v; });
  });
  // Back on the page at the binder that changed.
  const reload = (hash) => { if (hash) history.replaceState(null, '', `${location.pathname}#${hash}`); location.reload(); };

  // A new binder.
  const nf = root.querySelector('[data-new]');
  nf.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = nf.querySelector('button'); btn.disabled = true;
    try { const j = await send('/me/collection', { title: nf.elements.title.value }); say('Binder Added ✓'); reload(`b${j.id}`); }
    catch (err) { say(err.message, true); btn.disabled = false; }
  });
  if (location.hash === '#new') setTimeout(() => nf.elements.title.focus(), 50);

  root.addEventListener('click', async (e) => {
    const t = e.target;
    const sec = t.closest('[data-b]'), bid = sec?.dataset.b;
    if (t.closest('[data-b-edit]')) { const f = sec.querySelector('[data-b-form]'); f.hidden = !f.hidden; if (!f.hidden) f.elements.title.focus(); return; }
    if (t.closest('[data-cancel]')) { t.closest('form').hidden = true; return; }
    const mv = t.closest('[data-b-move]');
    if (mv) { try { await send(`/me/collection/${bid}`, { action: 'move', by: Number(mv.dataset.bMove) }); reload(`b${bid}`); } catch (err) { say(err.message, true); } return; }
    const del = t.closest('[data-b-del]');
    if (del) {
      const n = Number(del.dataset.n) || 0, name = sec.querySelector('h2').firstChild.textContent.trim();
      const q = n ? `Delete “${name}” and the ${n} card${n === 1 ? '' : 's'} in it? This can’t be undone.` : `Delete “${name}”?`;
      if (!(await sure(q, { yes: 'Delete', no: 'Keep It' }))) return;
      try { await send(`/me/collection/${bid}`, { action: 'delete' }); say('Binder Deleted'); reload(); } catch (err) { say(err.message, true); }
      return;
    }
    const li = t.closest('[data-c]');
    if (li && t.closest('[data-c-edit]')) {
      const f = li.querySelector('[data-c-form]'); f.hidden = !f.hidden;
      if (!f.hidden) { if (bid) f.elements.binder.value = bid; f.elements.title.focus(); }
      return;
    }
    if (li && t.closest('[data-c-del]')) {
      const name = li.querySelector('.mcol-t').textContent.trim();
      if (!(await sure(`Take “${name}” out of your collection?`, { yes: 'Remove', no: 'Keep It' }))) return;
      try { await send(`/me/cards/${li.dataset.c}`, { action: 'remove' }); say('Card Removed'); li.remove(); } catch (err) { say(err.message, true); }
    }
  });

  root.addEventListener('submit', async (e) => {
    const bf = e.target.closest('[data-b-form]'), cf = e.target.closest('[data-c-form]');
    if (!bf && !cf) return;
    e.preventDefault();
    try {
      if (bf) {
        const bid = bf.closest('[data-b]').dataset.b;
        await send(`/me/collection/${bid}`, { action: 'edit', title: bf.elements.title.value, description: bf.elements.description.value, color: bf.elements.color.value });
        say('Saved ✓'); reload(`b${bid}`);
      } else {
        const li = cf.closest('[data-c]'), to = cf.elements.binder.value;
        if (!to) { say('Make a binder first, then put the card in it.', true); return; }
        await send(`/me/collection/cards/${li.dataset.c}`, { title: cf.elements.title.value, binder: Number(to) });
        say('Saved ✓'); reload(`b${to}`);
      }
    } catch (err) { say(err.message, true); }
  });
})();
