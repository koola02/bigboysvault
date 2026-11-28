// Store settings, release 57 (the owner, 28 Nov 2026): the store name's font, size and colour; Store Borders; Store
// Background (a colour, any colour, or an uploaded photo); and a preview that shows every change before Save. The same
// for a seller's Store settings (#storeForm) and the vault's (#vaultStoreForm). Saving stays with store.js / the page.
(() => {
  const form = document.getElementById('storeForm') || document.getElementById('vaultStoreForm'); if (!form) return;
  const $ = (id) => document.getElementById(id);
  const draft = $('stDraft');
  const setVar = (k, v) => { if (!draft) return; if (v) draft.style.setProperty(k, v); else draft.style.removeProperty(k); };
  const hexOk = (v) => /^#[0-9a-f]{6}$/i.test(v);
  const toHex = (v) => { v = (v || '').trim().toLowerCase(); if (v && !v.startsWith('#')) v = `#${v}`; return v; };

  // the store's name, as typed (blank: the trainer's own name)
  const nameIn = $('storeName');
  if (nameIn && $('draftName')) { const paint = () => { $('draftName').textContent = nameIn.value.trim() || nameIn.dataset.fallback || ''; }; nameIn.addEventListener('input', paint); }

  // its font
  const font = $('nameFont');
  if (font) { const paint = () => setVar('--snf', font.selectedOptions[0]?.dataset.stack || ''); font.addEventListener('change', paint); }

  // its size ("Site's Own" until the slider is moved)
  const size = $('nameSize'), sizeVal = $('nameSizeVal'), sizeOut = $('nameSizeOut');
  if (size) {
    size.addEventListener('input', () => { sizeVal.value = size.value; sizeOut.textContent = `${size.value}px`; setVar('--sns', `${size.value}px`); });
    form.querySelector('[data-undo="size"]')?.addEventListener('click', () => { sizeVal.value = ''; sizeOut.textContent = 'Site’s Own'; size.value = 44; setVar('--sns', ''); });
  }

  // a colour box with its code beside it (any colour: pick it, or type its code)
  function colour(pick, code, onSet) {
    if (!pick || !code) return;
    pick.addEventListener('input', () => { code.value = pick.value; onSet(pick.value); });
    code.addEventListener('change', () => { const v = toHex(code.value); if (!v) { onSet(''); return; } if (!hexOk(v)) { code.value = ''; onSet(''); return; } code.value = v; pick.value = v; onSet(v); });
  }
  colour($('nameColor'), $('nameColorVal'), (v) => setVar('--snc', v));
  form.querySelector('[data-undo="ncolor"]')?.addEventListener('click', () => { $('nameColorVal').value = ''; setVar('--snc', ''); });

  // the avatar, as soon as it is picked
  const logo = $('logoFile');
  if (logo) logo.addEventListener('change', () => { const f = logo.files[0]; if (!f || !$('draftAv')) return; const img = document.createElement('img'); img.className = 'av'; img.alt = ''; img.src = URL.createObjectURL(f); $('draftAv').replaceChildren(img); });

  // Store Borders: the frame round the store
  const borderOf = () => form.querySelector('input[name="store_border"]:checked, input[name="border"]:checked')?.value || '';
  form.addEventListener('change', (e) => { if (e.target.name === 'store_border' || e.target.name === 'border') setVar('--sacc', borderOf()); });
  $('ownColor')?.addEventListener('input', () => setVar('--sacc', $('ownColor').value));

  // Store Background: a colour or a photo (or the site's own)
  const bgKind = () => form.querySelector('input[name="look_bg"]:checked')?.value || '';
  const paintBg = () => {
    const k = bgKind();
    $('bgColorRow').hidden = k !== 'color'; $('bgPhotoRow').hidden = k !== 'photo';
    if (draft) { draft.classList.remove('lk-bg-color', 'lk-bg-photo'); if (k) draft.classList.add(`lk-bg-${k}`); }
  };
  form.addEventListener('change', (e) => { if (e.target.name === 'look_bg') paintBg(); });
  colour($('bgColor'), $('bgColorVal'), (v) => { setVar('--sbgc', v); if ($('bgOptColour')) $('bgOptColour').style.background = v || '#1b2f57'; });
  if ($('bgColorVal') && !$('bgColorVal').value && $('bgColor')) $('bgColorVal').value = '';
  // choosing "Background Colour" with no colour yet takes the colour box's own
  form.addEventListener('change', (e) => { if (e.target.name === 'look_bg' && e.target.value === 'color' && !$('bgColorVal').value) { $('bgColorVal').value = $('bgColor').value; setVar('--sbgc', $('bgColor').value); } });
  const bgFile = $('bgFile');
  if (bgFile) bgFile.addEventListener('change', () => {
    const f = bgFile.files[0]; if (!f) return;
    const url = URL.createObjectURL(f);
    $('bgImg').src = url; $('bgPrev').hidden = false;
    if ($('bgOptPhoto')) $('bgOptPhoto').style.backgroundImage = `url("${url}")`;
    setVar('--sbg', `url("${url}")`);
    const r = form.querySelector('input[name="look_bg"][value="photo"]'); if (r && !r.checked) { r.checked = true; paintBg(); }
  });
  if ($('bgColorRow')) paintBg();
})();
