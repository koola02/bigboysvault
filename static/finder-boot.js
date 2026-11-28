// Starts the card finder (Rust compiled to WebAssembly). Until it's ready, or if it can't run, the server's page works as normal.
const slot = document.getElementById('finder');

// The finder's version is set once, in base.html (<meta name="finder-v">), so every page loads the same files.
const FV = document.querySelector('meta[name="finder-v"]')?.content || '12';

// (release 54, the owner) Stores > Search: "Search" over the field; the filters as plain words in one line (Sold By |
// Condition | Finish | Language | Price), each opening its options under it, one at a time, a tap elsewhere or Escape
// closing it; Sort By on that line at the right; and under it the filters in use as tags with an x that takes each off.
function dropdowns() {
  const tools = document.querySelector('.fd-search .fd-tools'); if (!tools) return;
  const rowsBox = tools.querySelector('.fd-f-rows'), sold = tools.querySelector('.fd-sold');
  if (rowsBox && sold) rowsBox.prepend(sold);
  const rename = (el, from, to) => { if (!el) return; for (const n of el.childNodes) if (n.nodeType === 3 && n.nodeValue.trim() === from) n.nodeValue = to; };
  rename(tools.querySelector('.fd-adv-h'), 'Advanced Search', 'Search');
  rename(tools.querySelector('.fd-go'), 'Confirm', 'Search');
  const sortRow = tools.querySelector('.fd-sort')?.closest('.fd-frow');
  rename(sortRow?.querySelector('.fd-flabel'), 'Sort', 'Sort By');
  const rows = [...tools.querySelectorAll('.fd-sold, .fd-frow')].filter((r) => r !== sortRow);
  const close = (except) => rows.forEach((r) => { if (r !== except) { r.classList.remove('open'); r.querySelector('.fd-flabel')?.setAttribute('aria-expanded', 'false'); } });
  const range = () => [...tools.querySelectorAll('.fd-range input[type=range]')];
  const priceOn = () => { const [lo, hi] = range(); return !!lo && !!hi && (Number(lo.value) > 0 || Number(hi.value) < 100); };
  rows.forEach((row) => {
    const lab = row.querySelector('.fd-flabel'); if (!lab) return;
    lab.setAttribute('role', 'button'); lab.tabIndex = 0; lab.setAttribute('aria-expanded', 'false');
    const flip = () => { const on = !row.classList.contains('open'); close(row); row.classList.toggle('open', on); lab.setAttribute('aria-expanded', String(on)); };
    lab.addEventListener('click', flip);
    lab.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.fd-search .fd-sold, .fd-search .fd-frow, .fd-search .fd-tags')) close(null); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(null); });

  // the tags: one per filter in use, built afresh whenever the finder changes what's on
  const tags = document.createElement('div'); tags.className = 'fd-tags'; tags.hidden = true; tags.setAttribute('aria-label', 'Filters In Use');
  tools.append(tags);
  let said = '';
  const sync = () => {
    const list = [];
    rows.forEach((row) => {
      const lab = row.querySelector('.fd-flabel'); let n = 0;
      if (row.classList.contains('fd-sold')) {
        row.querySelectorAll('.fd-b.on').forEach((b) => { if (b.querySelector('.fd-b-all')) return; n++; list.push({ t: b.querySelector('.fd-b-t')?.textContent.trim() || 'Store', off: () => (row.querySelector('.fd-b .fd-b-all')?.closest('.fd-b') || b).click() }); });
      } else if (row.querySelector('.fd-price')) {
        if (priceOn()) { n = 1; const v = [...row.querySelectorAll('.fd-p-v')].map((o) => o.textContent.trim()); list.push({ t: `${v[0]}–${v[1]}`, off: () => { const [lo, hi] = range(); lo.value = '0'; lo.dispatchEvent(new Event('input', { bubbles: true })); hi.value = '100'; hi.dispatchEvent(new Event('input', { bubbles: true })); } }); }
      } else {
        row.querySelectorAll('.fd-chip.on').forEach((c) => { n++; list.push({ t: c.textContent.trim(), off: () => c.click() }); });
      }
      if (lab) lab.dataset.n = String(n);
    });
    // a filter picked from the menus shows as a tag, so the search field doesn't show it twice
    const chipWords = new Set([...tools.querySelectorAll('.fd-chip.on')].map((c) => c.textContent.trim()));
    tools.querySelectorAll('.fd-field .fd-tok').forEach((t) => t.classList.toggle('dup', chipWords.has((t.firstChild?.nodeValue || '').trim())));
    // with only menu picks in the field (shown as tags), it still reads as an empty search box
    const box = tools.querySelector('.fd-field input[type=text]');
    if (box && !tools.querySelector('.fd-field .fd-tok:not(.dup)') && box.placeholder !== 'Type a condition, finish or Pokémon') box.placeholder = 'Type a condition, finish or Pokémon';
    const say = list.map((x) => x.t).join('|');
    if (say === said) return; said = say;
    tags.replaceChildren(...list.map((x) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'fd-tag'; b.setAttribute('aria-label', `Take Off ${x.t}`);
      b.append(x.t); const i = document.createElement('i'); i.setAttribute('aria-hidden', 'true'); i.textContent = '✕'; b.append(i);
      b.addEventListener('click', (e) => { e.stopPropagation(); x.off(); });
      return b;
    }));
    tags.hidden = list.length === 0;
  };
  let queued = false;
  const later = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; sync(); }); } };
  new MutationObserver((ms) => { if (ms.some((m) => !tags.contains(m.target))) later(); }).observe(tools, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class'] });
  tools.addEventListener('input', later);
  sync();
}

async function run() {
  try {
    const finder = await import(`/static/wasm/finder.js?v=${FV}`);
    await finder.default({ module_or_path: `/static/wasm/finder_bg.wasm?v=${FV}` });
    // The vault's cards and every store's card for sale now (/cards.tsv is the vault's alone, for the AI tools and binders).
    await finder.start('finder', '/vault.tsv');
    // The Search tab means "I want to type": put the cursor in the box.
    if (location.pathname === '/search' && !location.search) document.querySelector('form.search input')?.focus({ preventScroll: true });
    // (release 50) Stores' Search part: its options open and ready to use.
    if (location.pathname === '/stores/search') { document.querySelector('.fd-search details.fd-filters')?.setAttribute('open', ''); document.querySelector('.fd-search .fd-adv input')?.focus({ preventScroll: true }); dropdowns(); }
  } catch (e) {
    console.debug('Card finder unavailable, using the server page', e);
    try { navigator.sendBeacon('/oops', `card finder: ${String(e?.stack ?? e?.message ?? e).slice(0, 220)} | ${navigator.userAgent.slice(0, 90)}`); } catch (_) {}
  }
}

if (slot && typeof WebAssembly === 'object' && !navigator.connection?.saveData) {
  if (document.prerendering) document.addEventListener('prerenderingchange', run, { once: true });
  else run();
}
