// The check before every release: does the site work on a phone, a tablet and a computer?
//
// It opens the site in a real browser at three sizes and walks the path a buyer takes: home, The Vault, a search,
// a card (in its window and on its own page), the cart, and "Send order". Then it looks at the other main pages.
// On every page it checks: the page opened, nothing sticks out sideways, no script broke, nothing failed to load,
// and every word is easy to read: never smaller than 12px, never too dim against what is behind it (4.5 to 1, or 3 to
// 1 for big words; the owner, 18 Nov 2026: "fix contrast so everything is easy to read").
//
//   node tests/browser/smoke.mjs                         the local site, http://localhost:3000
//   node tests/browser/smoke.mjs https://www.bigboysvault.com
//   node tests/browser/smoke.mjs http://localhost:3000 --order
//
// Without --order nothing is written: the cart stays in the test browser, and "Send order" only has to send a
// visitor who isn't logged in to the log-in page. With --order (a local copy only, never the live site) it also
// joins as a throwaway trainer, sends the order, looks for it under My orders, and cancels it again.
//
// Needs Node 18+, `npm install` in this folder once (puppeteer-core), and Chrome: found by itself in the usual
// places, or named with CHROME=/path/to/chrome. Ends with code 1 when any check fails.
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';

const args = process.argv.slice(2);
const BASE = (args.find((a) => /^https?:\/\//.test(a)) || 'http://localhost:3000').replace(/\/+$/, '');
const ORDER = args.includes('--order');
const LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE);
if (ORDER && !LOCAL) { console.error('--order writes a test trainer and a test order: only for a local copy.'); process.exit(2); }

const chrome = () => {
  const guesses = [
    process.env.CHROME,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  ];
  const found = guesses.find((p) => p && fs.existsSync(p));
  if (!found) { console.error('Chrome not found. Set CHROME to its path.'); process.exit(2); }
  return found;
};

const SIZES = {
  phone: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  tablet: { width: 820, height: 1180, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  computer: { width: 1440, height: 900 },
};
/** How many cards from The Vault to try before saying none can be bought. */
const TRIES = 6;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0, passed = 0;
const say = (ok, size, what, more = '') => { ok ? passed++ : failed++; console.log(`${ok ? '  ok ' : 'FAIL '} ${size.padEnd(8)} ${what}${more ? '  ·  ' + more : ''}`); };
const note = (size, what) => console.log(`  --  ${size.padEnd(8)} ${what}`);

const browser = await puppeteer.launch({ executablePath: chrome(), headless: 'new', args: ['--no-sandbox'] });
const hardStop = setTimeout(() => { console.log('FAIL  the whole check took too long (15 minutes)'); process.exit(1); }, 900000);

for (const [size, viewport] of Object.entries(SIZES)) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport(viewport);
  page.on('dialog', (d) => d.accept().catch(() => {}));
  let broke = [];
  page.on('pageerror', (e) => broke.push('script: ' + String(e.message).slice(0, 140)));
  page.on('response', (r) => {
    const u = r.url();
    if (!u.startsWith(BASE) || r.status() < 400) return;
    const path = u.slice(BASE.length);
    // A local copy has the live cards but not their photos; sending an order while logged out is meant to be refused.
    if ((LOCAL && path.startsWith('/uploads/')) || (r.status() === 401 && path.startsWith('/cart/checkout'))) return;
    broke.push(`${r.status()} ${path.slice(0, 90)}`);
  });

  // Every word on the screen: big enough (12px or more) and bright enough against what is behind it. The colour behind
  // is worked out from the word's own box and the boxes around it, see-through ones blended in; words lying over a
  // picture are skipped (a picture has no one colour). Answers what is wrong, as short notes naming the words.
  const readable = (within = 'body') => page.evaluate((root) => {
    const parse = (c) => { const m = /rgba?\(([^)]+)\)/.exec(c || ''); if (!m) return null; const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 }; };
    const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    const lum = (c) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
    const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const over = (top, under) => ({ r: top.r * top.a + under.r * (1 - top.a), g: top.g * top.a + under.g * (1 - top.a), b: top.b * top.a + under.b * (1 - top.a), a: 1 });
    const pageBg = parse(getComputedStyle(document.documentElement).backgroundColor) || { r: 11, g: 13, b: 20, a: 1 };
    // The colour behind an element: its own and its parents', blended, down to the first solid one. None: a picture.
    const behind = (el) => {
      const layers = [];
      for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
        const cs = getComputedStyle(n);
        if (cs.backgroundImage && cs.backgroundImage !== 'none') return null;
        const c = parse(cs.backgroundColor);
        if (c && c.a > 0) { layers.push(c); if (c.a >= 0.999) break; }
      }
      let bg = pageBg; for (let i = layers.length - 1; i >= 0; i--) bg = over(layers[i], bg);
      return bg;
    };
    const pics = [...document.querySelectorAll('img, video, canvas, picture')].map((n) => n.getBoundingClientRect()).filter((q) => q.width > 4 && q.height > 4);
    const meets = (r, q) => r.left < q.right && r.right > q.left && r.top < q.bottom && r.bottom > q.top;
    const out = [], seen = new Set(), top = document.querySelector(root) || document.body;
    const walk = document.createTreeWalker(top, NodeFilter.SHOW_TEXT);
    for (let t = walk.nextNode(); t; t = walk.nextNode()) {
      const words = t.data.replace(/\s+/g, ' ').trim();
      const el = t.parentElement;
      if (!words || !/[\p{L}\p{N}₱]/u.test(words) || !el || seen.has(el)) continue;
      seen.add(el);
      // Not words a person reads: drawings, scripts, closed lists, words for screen readers only, switched-off buttons.
      if (el.closest('svg, script, style, noscript, template, option, .sr, :disabled, [aria-disabled="true"]')) continue;
      const range = document.createRange(); range.selectNodeContents(t);
      const r = [...range.getClientRects()].find((x) => x.width > 1 && x.height > 1);
      if (!r || r.right < 0) continue; // not drawn, or parked off the screen (the skip link)
      const cs = getComputedStyle(el);
      if (cs.visibility !== 'visible') continue;
      let seenAt = 1; for (let n = el; n && n.nodeType === 1; n = n.parentElement) seenAt *= Number(getComputedStyle(n).opacity);
      if (seenAt < 0.1) continue; // fading in or out
      const size = parseFloat(cs.fontSize), cls = typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/)[0] : '';
      const what = `“${words.slice(0, 36)}” (${el.tagName.toLowerCase()}${cls})`;
      if (size < 11.95) out.push(`too small, ${Math.round(size * 10) / 10}px: ${what}`);
      if (pics.some((q) => meets(r, q))) continue; // words over a picture
      const fg = parse(cs.color), bg = behind(el);
      if (!fg || fg.a === 0 || !bg) continue;
      const ink = over({ ...over(fg, bg), a: seenAt }, bg);
      const big = size >= 24 || (size >= 18.66 && Number(cs.fontWeight) >= 700), need = big ? 3 : 4.5, got = ratio(ink, bg);
      if (got < need) out.push(`too dim, ${got.toFixed(1)} to 1: ${what}`);
    }
    return out;
  }, within);
  const hard = (list) => (list.length ? `hard to read: ${list.slice(0, 6).join(' | ')}${list.length > 6 ? ` (+${list.length - 6} more)` : ''}` : '');

  // Opens a page and checks the things every page must get right.
  const open = async (path, name, extra) => {
    broke = [];
    let status = 0;
    try { status = (await page.goto(BASE + path, { waitUntil: 'networkidle2', timeout: 60000 }))?.status() ?? 0; } catch (e) { say(false, size, name, 'did not open: ' + String(e.message).slice(0, 80)); return false; }
    await sleep(400);
    const seen = await page.evaluate(() => {
      const de = document.documentElement;
      const out = [...document.querySelectorAll('body *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > innerWidth + 2 && getComputedStyle(e).position !== 'fixed'; }).slice(0, 3).map((e) => e.tagName.toLowerCase() + '.' + String(e.className).split(' ')[0]);
      return { frame: !!document.querySelector('header.hd') && !!document.querySelector('main'), sideways: de.scrollWidth > innerWidth + 1, out, bar: innerWidth >= 700 || !!document.querySelector('nav.bt') };
    });
    const problems = [];
    if (status !== 200) problems.push('answered ' + status);
    if (!seen.frame) problems.push('no header or no page body');
    if (seen.sideways) problems.push('sticks out sideways: ' + seen.out.join(', '));
    if (!seen.bar) problems.push('no bar of tabs at the bottom');
    if (extra) { const why = await extra(); if (why) problems.push(why); }
    const unread = hard(await readable().catch(() => []));
    if (unread) problems.push(unread);
    if (broke.length) problems.push(broke.slice(0, 4).join(' | '));
    say(!problems.length, size, name, problems.join('; '));
    return !problems.length;
  };
  const count = (sel) => page.evaluate((s) => document.querySelectorAll(s).length, sel);
  const text = (sel) => page.evaluate((s) => document.querySelector(s)?.textContent.trim() || '', sel);
  const shown = (sel) => page.evaluate((s) => { const e = document.querySelector(s); return !!e && !e.hidden && e.getClientRects().length > 0; }, sel);
  // Taps the way a person does: with the thing in the middle of the screen, never under the bar at the bottom.
  const tap = async (sel) => { await page.$eval(sel, (e) => e.scrollIntoView({ block: 'center' })); await sleep(250); await page.click(sel); };
  const until = async (fn, ms = 20000) => { const end = Date.now() + ms; while (Date.now() < end) { if (await fn()) return true; await sleep(250); } return false; };

  // 1. Home: the feed. On a phone the tabs at the bottom share the bar evenly, with no empty slot (the stylesheet's
  // version number not being raised once left a gap where an old tab had been).
  await open('/', 'Home', async () => {
    if (!(await count('main .post, main .stories, main .box'))) return 'the feed is empty';
    return page.evaluate(() => {
      const bar = document.querySelector('nav.bt');
      if (!bar || innerWidth >= 700) return '';
      const w = bar.getBoundingClientRect().width, tabs = [...bar.children].map((t) => t.getBoundingClientRect().width);
      const used = tabs.reduce((a, b) => a + b, 0);
      return used >= w - 12 && tabs.every((t) => Math.abs(t - tabs[0]) < 2) ? '' : `the tabs at the bottom leave a gap (${Math.round(used)} of ${Math.round(w)}px used)`;
    });
  });

  // 2. Every card for sale (/all, once The Vault): the card finder loads and shows cards.
  let cards = [], word = '';
  await open('/all', 'Every card for sale', async () => {
    if (!(await until(() => count('.fd-grid a.card')))) return 'no cards showed (the card finder did not load)';
    cards = await page.evaluate((n) => [...document.querySelectorAll('.fd-grid a.card')].slice(0, n).map((a) => a.getAttribute('href')).filter(Boolean), TRIES);
    word = (await text('.fd-grid a.card .card-t')).split(/[^A-Za-z]+/).find((w) => w.length > 3) || '';
    return cards.length ? '' : 'the first card has no link';
  });

  // 3. A card opens in its window from The Vault, and closes again.
  if (cards.length) {
    broke = [];
    await tap('.fd-grid a.card');
    const opened = await until(async () => (await shown('.cardwin')) && /₱/.test(await text('.cardwin .price, .cardwin .worth')), 15000);
    let closed = false;
    let unread = '';
    if (opened) { await sleep(600); unread = hard(await readable('.cardwin').catch(() => [])); await page.click('.cardwin [data-cw-x]'); closed = await until(async () => !(await shown('.cardwin')), 8000); }
    say(opened && closed && !broke.length && !unread, size, 'A card opens in its window', !opened ? 'the window or its price did not show' : !closed ? 'the window did not close' : unread || broke.slice(0, 3).join(' | '));
  }

  // 4. Searching finds cards.
  if (word) await open('/search?q=' + encodeURIComponent(word), `Search for “${word}”`, async () => ((await until(() => count('.fd-grid a.card'))) ? '' : 'the search found nothing'));

  // 5. A card's own page: its name, its price, and Add to cart where a thumb can reach it.
  if (cards.length) await open(cards[0], 'A card’s page', async () => {
    if (!/₱/.test(await text('main .price, main .worth'))) return 'no price'; // a vault card's price, or a store card's
    if (!(await count('main h1'))) return 'no name';
    if (!(await count('main button.cart-add'))) return '';
    // Is the button on screen, with nothing lying over it? A phone must show it before any scrolling.
    const onTop = () => page.evaluate(() => { const b = document.querySelector('main button.cart-add'), r = b.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return r.top >= 0 && r.bottom <= innerHeight && !!hit && b.contains(hit); });
    if (size === 'phone') return (await onTop()) ? '' : 'Add to cart is hidden until you scroll';
    await page.$eval('main button.cart-add', (b) => b.scrollIntoView({ block: 'center' }));
    await sleep(250);
    return (await onTop()) ? '' : 'something lies over Add to cart';
  });

  // 6. The cart. The first card that can really be bought is used: a copy held by someone's open order can't be.
  // The cart: from a tablet up, its own button in the header (19 Nov 2026); on a phone, a row in the Menu, which opens first.
  const openCart = async () => {
    if (await shown('.hd-cart')) { await page.click('.hd-cart'); return; }
    if (!(await shown('#cartFab'))) {
      const at = await page.evaluate(() => { const b = [...document.querySelectorAll('[data-menu-toggle]')].find((x) => x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden'); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      if (at) { await page.mouse.click(at.x, at.y); await until(() => shown('#cartFab'), 3000); }
    }
    await page.click('#cartFab');
  };
  let bought = '', why = 'none of them has an Add to cart button';
  for (const href of cards) {
    await page.goto(BASE + href, { waitUntil: 'networkidle2', timeout: 60000 }).catch(() => {});
    await page.evaluate(() => { try { localStorage.removeItem('bbv:cart'); } catch (_) {} });
    await page.reload({ waitUntil: 'networkidle2' }).catch(() => {});
    if (!(await count('main button.cart-add'))) continue;
    broke = [];
    await tap('main button.cart-add');
    if (!(await until(async () => (await text('#cartN')) === '1', 8000))) { why = 'the cart did not count the card'; break; }
    await openCart();
    if (!(await until(() => shown('#cartDrawer'), 8000))) { why = 'the cart did not open'; break; }
    // The cart asks the site whether each line can still be bought: wait for that answer to settle.
    await sleep(1800);
    const line = await page.evaluate(() => ({ off: !!document.querySelector('#cartList .cart-line.off'), ready: /^Send order/i.test(document.getElementById('cartGo').textContent.trim()) && !document.getElementById('cartGo').disabled }));
    if (line.off) { why = 'every card tried is held by an open order'; continue; }
    if (!line.ready) { why = '“Send order” is not ready'; break; }
    if (broke.length) { why = broke.slice(0, 3).join(' | '); break; }
    bought = href;
    break;
  }
  if (cards.length) say(!!bought, size, 'Add to cart, open the cart', bought ? '' : `${why} (tried up to ${TRIES} cards)`);

  if (bought) {
    await Promise.all([page.waitForNavigation({ timeout: 20000 }).catch(() => null), page.click('#cartGo')]);
    const atLogin = new URL(page.url()).pathname === '/login';
    say(atLogin, size, 'Send order asks a visitor to log in', atLogin ? '' : 'went to ' + page.url().slice(BASE.length));
    if (atLogin && ORDER) {
      const name = 'Smoke' + Math.random().toString(36).slice(2, 8);
      await page.goto(BASE + '/join', { waitUntil: 'networkidle2' });
      await page.type('input[name="name"]', name);
      await page.type('input[name="password"]', 'smoke-test-' + name);
      // The Terms And Conditions box must be ticked before Create My Trainer works.
      await page.$eval('#joinAgree', (b) => { b.scrollIntoView({ block: 'center' }); b.click(); });
      await Promise.all([page.waitForNavigation({ timeout: 30000 }).catch(() => null), page.$eval('#joinGo', (b) => { b.scrollIntoView({ block: 'center' }); b.click(); })]);
      await page.goto(BASE + bought, { waitUntil: 'networkidle2' });
      if (!(await shown('#cartDrawer'))) await openCart().catch(() => {});
      const again = await until(() => shown('#cartDrawer'), 10000);
      let sent = false;
      if (again && (await until(async () => !(await page.evaluate(() => document.getElementById('cartGo').disabled)), 10000))) {
        await page.click('#cartGo');
        sent = await until(async () => /Order sent/i.test(await text('.cart-toast')) || (await text('#cartN')) === '0', 15000);
      }
      let listed = false;
      if (sent) { await page.goto(BASE + '/me/orders?tab=buying', { waitUntil: 'networkidle2' }); listed = (await count('.st-order')) > 0; }
      say(sent && listed, size, `A new trainer (${name}) sends the order`, !again ? 'the cart did not come back after joining' : !sent ? 'the order was not sent' : !listed ? 'the order is not under My orders' : '');
      // Hand the card back, so the next run (and the next buyer on this copy) can order it.
      if (listed && (await count('[data-vcancel]'))) {
        // The site asks "Cancel this order?" in its own box (the browser's own box is only the fallback).
        await tap('[data-vcancel]');
        const sure = await page.waitForSelector('.bbv-ask .bbv-ask-acts .btn:last-child', { timeout: 4000 }).catch(() => null);
        if (sure) await Promise.all([page.waitForNavigation({ timeout: 15000 }).catch(() => null), sure.click()]);
        else await page.waitForNavigation({ timeout: 15000 }).catch(() => null);
        if (await count('[data-vcancel]')) note(size, 'The test order could not be cancelled; cancel it under My orders');
      }
    }
  }

  // 7. The other places a visitor goes.
  let store = '', trainer = '';
  for (const [path, name] of [['/stores', 'Stores'], ['/store/vault', 'The vault’s store'], ['/trainers', 'Trainers'], ['/vouches', 'Vouches'], ['/ask', 'Ask the Vault'], ['/chat', 'Vault chat'], ['/login', 'Log in'], ['/join', 'Register']]) {
    await open(path, name);
    if (path === '/stores') store = await page.evaluate(() => [...document.querySelectorAll('.seller-card a.svh-name, .seller-card .st-card-nm a')].map((a) => a.getAttribute('href')).find((h) => h && h !== '/store/vault') || '');
    if (path === '/trainers') trainer = await page.evaluate(() => document.querySelector('.trn-grid .trn-name a')?.getAttribute('href') || '');
  }
  // A trainer's store, and a trainer's page: what a visitor sees of the people selling.
  if (store) await open(store, 'A trainer’s store');
  if (trainer) await open(trainer, 'A trainer’s page');
  await ctx.close();
}

// 8. The site says it is well.
try {
  const r = await fetch(BASE + '/healthz');
  const j = await r.json();
  say(r.ok && j.ok === true, 'server', '/healthz', r.ok && j.ok === true ? '' : JSON.stringify(j).slice(0, 120));
} catch (e) { say(false, 'server', '/healthz', String(e.message).slice(0, 100)); }

// 9. Scan a card is a signed-in seller's page: a visitor is sent to log in, and comes back to it after.
try {
  const r = await fetch(BASE + '/me/scan', { redirect: 'manual' });
  const to = r.headers.get('location') || '';
  const good = r.status >= 300 && r.status < 400 && to.includes('/login?next=/me/scan');
  say(good, 'server', 'Scan a card asks a visitor to log in', good ? '' : `${r.status} ${to}`.slice(0, 120));
} catch (e) { say(false, 'server', 'Scan a card asks a visitor to log in', String(e.message).slice(0, 100)); }

clearTimeout(hardStop);
await browser.close();
console.log(`\n${failed ? 'NOT READY' : 'READY'}: ${passed} passed, ${failed} failed  (${BASE})`);
process.exit(failed ? 1 : 0);
