// Admin > The Look > Site Look (release 56, the owner, 28 Nov 2026): the site's colours, background (a colour, a
// high-resolution picture, the artwork), panels, buttons, words, header, footer and layout. Every change is shown on
// this page at once (the server turns the choices into the same stylesheet every page carries); Save keeps it for
// everyone. A control left at "Site's Own" keeps the design as it is.
(() => {
  const root = document.getElementById('siteLookForm'); if (!root) return;
  const style = document.getElementById('siteLook');
  const make = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const msg = root.querySelector('[data-lk-msg]');
  const say = (t, bad) => { msg.textContent = t || ''; msg.hidden = !t; msg.classList.toggle('bad', !!bad); };
  const choices = JSON.parse(root.dataset.choices || '{}');
  let saved = JSON.parse(root.dataset.look || '{}');
  let look = { ...saved };
  let dirty = false;

  // What can be changed, group by group: [key, kind, name, extra]
  const C = 'colour', R = 'range', S = 'select', T = 'toggle', U = 'upload';
  const GROUPS = [
    ['Page Background', [
      ['page_bg', C, 'Background Colour'],
      ['page_img', U, 'Background Picture'],
      ['page_fit', S, 'How The Picture Fits', choices.fits],
      ['page_dim', R, 'Darken The Picture', { min: 0, max: 90, def: 0, unit: '%' }],
      ['page_fixed', T, 'Keep The Picture Still While Scrolling'],
      ['art_off', T, 'Hide The Artwork'],
      ['art_strength', R, 'Artwork Strength', { min: 0, max: 300, def: 100, unit: '%' }],
      ['art_color', C, 'Artwork Colour'],
    ]],
    ['Panels', [
      ['panel_bg', C, 'Panel Colour'],
      ['panel_opacity', R, 'Panel Solidness', { min: 30, max: 100, def: 86, unit: '%' }],
      ['panel_border', C, 'Panel Edge'],
      ['panel_radius', R, 'Corner Roundness', { min: 0, max: 32, def: 8, unit: 'px' }],
      ['panel_shadow', S, 'Shadow', choices.shadows],
      ['panel_text', C, 'Words In Panels'],
      ['panel_muted', C, 'Small Words In Panels'],
    ]],
    ['Buttons', [
      ['btn_bg', C, 'Button Colour'],
      ['btn_text', C, 'Button Words'],
      ['btn_radius', R, 'Button Roundness', { min: 0, max: 32, def: 6, unit: 'px' }],
      ['demo', 'demo', 'How They Look'],
    ]],
    ['Words', [
      ['text', C, 'Words On The Page'],
      ['muted', C, 'Small Words On The Page'],
      ['link', C, 'Links And Highlights'],
      ['accent', C, 'Accent (Tabs, Badges, Lines)'],
      ['font', S, 'Font', choices.fonts],
      ['display', S, 'Headings Font', choices.fonts],
      ['size', R, 'Size Of Everything', { min: 80, max: 130, def: 100, unit: '%' }],
    ]],
    ['Header', [
      ['hd_bg', C, 'Header Colour'],
      ['hd_text', C, 'Header Words'],
      ['hd_size', R, 'Header Word Size', { min: 12, max: 22, def: 15, unit: 'px' }],
    ]],
    ['Footer And Phone Bar', [
      ['ft_bg', C, 'Footer Colour'],
      ['ft_text', C, 'Footer Words'],
      ['ft_size', R, 'Footer Word Size', { min: 10, max: 20, def: 12, unit: 'px' }],
      ['bt_bg', C, 'Phone Bar Colour'],
      ['bt_text', C, 'Phone Bar Words'],
    ]],
    ['Layout', [
      ['width', R, 'Page Width', { min: 900, max: 1800, def: 1664, unit: 'px' }],
      ['gap', R, 'Space Between Panels', { min: 0, max: 40, def: 16, unit: 'px' }],
    ]],
  ];
  const draws = [];   // each control's "show the value" function, for Undo and Reset
  const undoBtn = (name, fn) => { const b = make('button', 'lk-undo', '↺'); b.type = 'button'; b.title = 'Back To The Site’s Own'; b.setAttribute('aria-label', `${name}: Back To The Site’s Own`); b.addEventListener('click', fn); return b; };
  const change = (k, v) => { if (v === '' || v == null) delete look[k]; else look[k] = v; dirty = true; preview(); };

  function control([k, kind, name, extra]) {
    const f = make('div', `lk-f lk-${kind}`); f.dataset.k = k;
    const label = make('span', 'lk-l', name); const box = make('span', 'lk-in');
    if (kind === C) {
      const pick = make('input'); pick.type = 'color'; pick.setAttribute('aria-label', name);
      const code = make('input', 'lk-hex'); code.type = 'text'; code.maxLength = 7; code.placeholder = 'Site’s Own'; code.spellcheck = false; code.setAttribute('aria-label', `${name} Code`);
      const show = () => { const v = look[k] || ''; code.value = v; pick.value = v || '#3a64b8'; f.classList.toggle('set', !!v); };
      pick.addEventListener('input', () => { code.value = pick.value; f.classList.add('set'); change(k, pick.value); });
      code.addEventListener('change', () => { let v = code.value.trim(); if (v && !v.startsWith('#')) v = `#${v}`; if (v && !/^#[0-9a-f]{6}$/i.test(v)) { say(`${name}: use a colour code like #1d2a4f.`, true); show(); return; } say(''); change(k, v.toLowerCase()); show(); });
      box.append(pick, code, undoBtn(name, () => { change(k, ''); show(); }));
      draws.push(show);
    } else if (kind === R) {
      const r = make('input'); r.type = 'range'; r.min = extra.min; r.max = extra.max; r.setAttribute('aria-label', name);
      const out = make('output');
      const show = () => { const v = look[k]; r.value = v ?? extra.def; out.textContent = v == null ? 'Site’s Own' : `${v}${extra.unit}`; f.classList.toggle('set', v != null); };
      r.addEventListener('input', () => { look[k] = Number(r.value); out.textContent = `${r.value}${extra.unit}`; f.classList.add('set'); dirty = true; preview(); });
      box.append(r, out, undoBtn(name, () => { change(k, null); show(); }));
      draws.push(show);
    } else if (kind === S) {
      const sel = make('select'); sel.setAttribute('aria-label', name);
      (extra || []).forEach(([v, n]) => { const o = make('option', '', n); o.value = v; sel.append(o); });
      const show = () => { sel.value = look[k] ?? (k === 'page_fit' ? 'cover' : ''); };
      sel.addEventListener('change', () => change(k, sel.value));
      box.append(sel); draws.push(show);
    } else if (kind === T) {
      const lab = make('label', 'lk-tog-l'); const cb = make('input'); cb.type = 'checkbox';
      const show = () => { cb.checked = !!look[k]; };
      cb.addEventListener('change', () => change(k, cb.checked || null));
      lab.append(cb, make('span', '', name)); f.append(lab); draws.push(show); return f;
    } else if (kind === U) {
      const thumb = make('span', 'lk-thumb');
      const pick = make('label', 'btn sm', 'Upload Picture'); const file = make('input'); file.type = 'file'; file.accept = 'image/jpeg,image/png,image/webp'; file.hidden = true; pick.append(file);
      const none = make('button', 'btn ghost sm', 'Remove'); none.type = 'button';
      const show = () => { thumb.style.backgroundImage = look.page_img ? `url("${look.page_img_m || look.page_img}")` : ''; thumb.classList.toggle('empty', !look.page_img); none.hidden = !look.page_img; };
      file.addEventListener('change', async () => {
        const f0 = file.files[0]; file.value = ''; if (!f0) return;
        if (f0.size > 40 * 1024 * 1024) { say('That picture is over 40 MB. Please use a smaller one.', true); return; }
        say('Uploading the picture… big ones take a few seconds.');
        const fd = new FormData(); fd.append('photo', f0);
        try {
          const r = await fetch('/admin/look/background', { method: 'POST', credentials: 'same-origin', headers: { Accept: 'application/json' }, body: fd });
          const j = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(j.error || 'That picture didn’t upload.');
          look.page_img = j.img; look.page_img_m = j.img_m; dirty = true; show(); preview();
          say(`Picture ready (${j.w} × ${j.h}). Save to put it on the site.`);
        } catch (e) { say(e.message, true); }
      });
      none.addEventListener('click', () => { delete look.page_img; delete look.page_img_m; dirty = true; show(); preview(); });
      box.classList.add('lk-up-in'); box.append(thumb, pick, none);
      f.append(label, box, make('small', 'lk-hint', 'JPEG, PNG or WebP, up to 40 MB. Kept sharp: up to 3840 pixels wide, with a lighter copy for phones.'));
      draws.push(show); return f;
    } else if (kind === 'demo') {
      const a = make('button', 'btn', 'Visit Store'); a.type = 'button'; const b = make('button', 'btn ghost', 'Message'); b.type = 'button';
      box.append(a, b);
    }
    f.append(label, box);
    return f;
  }

  const host = root.querySelector('[data-lk-groups]');
  GROUPS.forEach(([title, items], i) => {
    const d = make('details', 'lk-g'); if (i === 0) d.open = true;
    d.append(make('summary', '', title));
    const grid = make('div', 'lk-grid'); items.forEach((it) => grid.append(control(it)));
    d.append(grid); host.append(d);
  });
  const drawAll = () => draws.forEach((fn) => fn());
  drawAll();

  // The page shows the choices at once: the server makes the stylesheet (the same one every page will carry).
  let timer = 0, seq = 0;
  async function send(preview) {
    const r = await fetch('/admin/look/site', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ look, preview }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'That didn’t work. Please try again.');
    return j;
  }
  function preview() {
    clearTimeout(timer);
    const n = ++seq;
    timer = setTimeout(async () => { try { const j = await send(true); if (n === seq && style) style.textContent = j.css; } catch (e) { say(e.message, true); } }, 180);
  }
  root.querySelector('[data-lk-save]').addEventListener('click', async (e) => {
    const b = e.currentTarget; b.disabled = true; say('Saving…');
    try { const j = await send(false); saved = j.look || {}; look = { ...saved }; dirty = false; if (style) style.textContent = j.css; drawAll(); say('Saved. Every page now has this look.'); }
    catch (err) { say(err.message, true); }
    b.disabled = false;
  });
  root.querySelector('[data-lk-undo-all]').addEventListener('click', () => { look = { ...saved }; dirty = false; drawAll(); preview(); say('Back to what was saved.'); });
  root.querySelector('[data-lk-default]').addEventListener('click', async () => {
    const sure = window.bbvConfirm ? await window.bbvConfirm('Put the whole site back to its own design? Every choice here is cleared (an uploaded picture stays in the uploads).', { yes: 'Back To The Site’s Own', no: 'Keep My Look' }) : confirm('Put the whole site back to its own design?');
    if (!sure) return;
    look = {}; drawAll();
    try { const j = await send(false); saved = {}; dirty = false; if (style) style.textContent = j.css; say('The site is back to its own design.'); } catch (e) { say(e.message, true); }
  });
  window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
})();
