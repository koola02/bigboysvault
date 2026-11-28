// Starts the card finder (Rust compiled to WebAssembly). Until it's ready, or if it can't run, the server's page works as normal.
const slot = document.getElementById('finder');

// The finder's version is set once, in base.html (<meta name="finder-v">), so every page loads the same files.
const FV = document.querySelector('meta[name="finder-v"]')?.content || '12';

async function run() {
  try {
    const finder = await import(`/static/wasm/finder.js?v=${FV}`);
    await finder.default({ module_or_path: `/static/wasm/finder_bg.wasm?v=${FV}` });
    // The vault's cards and every store's card for sale now (/cards.tsv is the vault's alone, for the AI tools and binders).
    await finder.start('finder', '/vault.tsv');
    // The Search tab means "I want to type": put the cursor in the box.
    if (location.pathname === '/search' && !location.search) document.querySelector('form.search input')?.focus({ preventScroll: true });
    // (release 50) Stores' Search part: its options open and ready to use.
    if (location.pathname === '/stores/search') { document.querySelector('.fd-search details.fd-filters')?.setAttribute('open', ''); document.querySelector('.fd-search .fd-adv input')?.focus({ preventScroll: true }); }
  } catch (e) {
    console.debug('Card finder unavailable, using the server page', e);
    try { navigator.sendBeacon('/oops', `card finder: ${String(e?.stack ?? e?.message ?? e).slice(0, 220)} | ${navigator.userAgent.slice(0, 90)}`); } catch (_) {}
  }
}

if (slot && typeof WebAssembly === 'object' && !navigator.connection?.saveData) {
  if (document.prerendering) document.addEventListener('prerenderingchange', run, { once: true });
  else run();
}
