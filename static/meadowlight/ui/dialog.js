// MEADOWLIGHT — conversations and shops (Tutorial Part 12.9).
//
//   talk(npc, opts) -> Promise (resolves when the player says Bye)
//     A speech box at the bottom: the villager's name plate (with their friendship level), a drawn portrait, hearts,
//     the line typed out (tap to finish it at once), then choices: Chat · Gift · Request · Shop (if they run one) · Bye.
//     Friendship moments list their rewards; a new request appears as an offer card (Accept / Not Now); a request that
//     can be handed in shows Hand Over.
//     opts: { place, shopId, onLine(line, kind), onClose() }  (onLine lets the NPC runtime animate the face)
//   shop(shopId, opts) -> Promise (resolves when closed)
//     A sheet with Buy / Sell (and Services at the salon): today's stock with prices from game.shop, locked items
//     shown with the level they open at, the keeper's friendship discount already in the price, and the shop's buying
//     prices for what you carry. opts: { ignoreHours, onService(serviceId) }
//   portraitHTML(look, size) -> an SVG portrait drawn from a villager's look (hair colour, skin, eyes, outfit colour)
import { h, H, btn, seg, clear, coinHTML, heartsHTML, fmt, properCase, safe, markUi, hhmm, empty, hint, put } from './dom.js';
import { icon, itemIcon } from './icons.js';
import { thumbImg } from './thumbs.js';
import { HAIR, SKIN, EYES, CLOTH, CREAM, INK, BLUSH, LIP, mixHex, shadeHex } from '../core/palette.js';
import { getItem, sellPrice } from '../game/items.js';

// ---------------------------------------------------------------- portraits
export function portraitHTML(look = {}, size = 64) {
  const hair = look.hairColor || HAIR[2], skin = look.skin || SKIN[1], eye = look.eyes || EYES[1];
  const cols = (look.outfit && look.outfit.colors) || [CLOTH.sky];
  const bg = mixHex(toHex(cols[0]), CREAM, 0.55), shirt = toHex(cols[0]), hairD = shadeHex(hair, 0.82), skinD = shadeHex(skin, 0.9);
  const s = String(look.hair || '').toLowerCase(), extra = String((look.outfit && look.outfit.extra) || '').toLowerCase();
  const long = /long|wave|braid|loose/.test(s), bun = /bun/.test(s), tail = /ponytail|tail/.test(s), short = /short|spiky|crop|buzz/.test(s) && !long, bob = /bob/.test(s);
  const beard = /beard/.test(s), glasses = /glasses/.test(extra) || /glasses/.test(s), elder = /grey|silver|white/.test(s);
  let back = '';
  if (long) back = `<path d="M17 30c-2 14 1 26 4 32h22c3-6 6-18 4-32z" fill="${hairD}"/>`;
  else if (bob) back = `<path d="M15.5 30c-1 8 0 14 2.5 17h28c2.5-3 3.5-9 2.5-17z" fill="${hairD}"/>`;
  if (tail) back += `<path d="M44 16c8 2 10 12 6 22-2-6-5-10-8-12z" fill="${hairD}"/>`;
  const bunEl = bun ? `<circle cx="32" cy="9.5" r="7" fill="${hair}"/>` : '';
  const fringe = short
    ? `<path d="M16 29c-1-11 6-18 16-18s17 7 16 18c-3-4-7-6-10-6-3 2-8 3-13 2-3 0-6 2-9 4z" fill="${hair}"/>`
    : `<path d="M15.5 31c-1-12 6.5-19.5 16.5-19.5S49.5 19 48.5 31c-4-6-8-8-12-8.5-2 2.5-6 4-10 4.2-4 .3-8 1.8-11 4.3z" fill="${hair}"/>`;
  const face = `<ellipse cx="32" cy="32" rx="14" ry="15.5" fill="${skin}"/><path d="M18.5 36c1 7 6.5 11.5 13.5 11.5S44.5 43 45.5 36c-2 4-7 7-13.5 7s-11.5-3-13.5-7z" fill="${skinD}" opacity=".35"/>`;
  const eyes = `<ellipse cx="26" cy="34" rx="2.6" ry="3.3" fill="${eye}"/><ellipse cx="38" cy="34" rx="2.6" ry="3.3" fill="${eye}"/><circle cx="26.9" cy="32.8" r="1" fill="${CREAM}"/><circle cx="38.9" cy="32.8" r="1" fill="${CREAM}"/>` +
    `<path d="M22.8 30.5c1.5-1 4.5-1.2 6.2-.4M35 30.1c1.7-.8 4.7-.6 6.2.4" stroke="${hairD}" stroke-width="1.2" fill="none" stroke-linecap="round"/>`;
  const blush = `<ellipse cx="22.5" cy="39" rx="2.8" ry="1.5" fill="${BLUSH}" opacity=".45"/><ellipse cx="41.5" cy="39" rx="2.8" ry="1.5" fill="${BLUSH}" opacity=".45"/>`;
  const mouth = beard ? `<path d="M19.5 37c1 9 6 13.5 12.5 13.5S43.5 46 44.5 37c-3 3-7 4.5-12.5 4.5S22.5 40 19.5 37z" fill="${hair}"/><path d="M29.5 42.5c1.5 1 3.5 1 5 0" stroke="${INK}" stroke-width="1.3" fill="none" stroke-linecap="round"/>`
    : `<path d="M29 41c1.8 1.6 4.2 1.6 6 0" stroke="${shadeHex(LIP[2], 0.9)}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;
  const specs = glasses ? `<g fill="none" stroke="${INK}" stroke-width="1.2"><circle cx="26" cy="34" r="4.6"/><circle cx="38" cy="34" r="4.6"/><path d="M30.6 34h2.8"/></g>` : '';
  const body = `<path d="M12 64c0-9 8.5-14 20-14s20 5 20 14z" fill="${shirt}"/><path d="M27 50.5l5 4 5-4" fill="none" stroke="${CREAM}" stroke-width="1.6" opacity=".8"/>`;
  const neck = `<rect x="28" y="44" width="8" height="8" rx="3" fill="${skinD}"/>`;
  void elder;
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true" style="display:block"><rect width="64" height="64" fill="${bg}"/>${back}${bunEl}${body}${neck}${face}${blush}${eyes}${mouth}${fringe}${specs}</svg>`;
}
const toHex = (c) => (!c ? CLOTH.sky : c[0] === '#' ? c : CLOTH[c] || CLOTH.sky);

export function createDialogs(root, ctx, ui) {
  const game = ctx.game || null;
  let talkState = null;            // the open conversation (typewriter)

  // ================================================================ conversation
  function talk(npc, opts = {}) {
    if (!game || !game.npcs) return Promise.resolve();
    const id = typeof npc === 'string' ? npc : npc && npc.id;
    const v0 = safe(() => game.npcs.get(id), null); if (!v0) return Promise.resolve();
    if (talkState) talkState.close();
    return new Promise((resolve) => {
      const wrap = markUi(h('div', { class: 'ml-talk', role: 'dialog', 'aria-label': `Talking with ${v0.name}` }));
      const plateName = h('span', null, v0.name.split(' ')[0]), plateTier = h('small', null, '');
      const plate = h('div', { class: 'ml-plate' }, plateName, plateTier);
      const portrait = h('div', { class: 'ml-portrait', html: portraitHTML(v0.look, 96) });
      const line = h('div', { class: 'ml-talk-line', 'aria-live': 'polite' });
      const meta = h('div', { class: 'ml-talk-meta' });
      const extra = h('div', { class: 'ml-col', style: { gap: '8px' } });
      const choices = h('div', { class: 'ml-choices' });
      const text = h('div', { class: 'ml-talk-text' }, line, meta, extra, choices);
      wrap.append(h('div', { class: 'ml-talk-box' }, plate, portrait, text));
      root.append(wrap);
      const S = talkState = { full: '', shown: 0, speed: 46, done: true, wrap, close: () => bye() };
      ui.pushOverlay('talk', () => bye());
      const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); bye(); } else if ((e.key === 'Enter' || e.key === ' ') && !S.done) { e.preventDefault(); finishLine(); } };
      addEventListener('keydown', key, true);
      line.addEventListener('click', () => finishLine());

      function sayLine(t, kind = 'chat') {
        S.full = String(t || ''); S.shown = 0; S.done = false; line.textContent = '';
        ui.sound && ui.sound('typing');
        if (root.classList.contains('reduce-motion')) finishLine();
        opts.onLine && safe(() => opts.onLine(S.full, kind));
      }
      function finishLine() { S.shown = S.full.length; S.done = true; line.textContent = S.full; line.append(h('span', { class: 'caret' })); }
      S.tick = (dt) => { if (S.done) return; S.shown = Math.min(S.full.length, S.shown + dt * S.speed); line.textContent = S.full.slice(0, Math.floor(S.shown)); if (S.shown >= S.full.length) finishLine(); };
      function header() {
        const v = safe(() => game.npcs.get(id), v0);
        plateTier.textContent = v.tierName;
        put(clear(meta), H(heartsHTML(v.points / 200)), v.jobTitle ? h('span', { class: 'ml-sub' }, properCase(v.jobTitle.split(' (')[0])) : null);
        return v;
      }
      function menu() {
        const v = header();
        clear(choices);
        choices.append(btn('Chat', { icon: 'chat', on: () => doTalk() }), btn('Gift', { icon: 'gift', on: () => giftPicker() }));
        if (v.request) choices.append(btn('Request', { icon: 'scroll', on: () => showRequest() }));
        const shopId = opts.shopId || shopOf(id);
        if (shopId) choices.append(btn('Shop', { icon: 'shop', cls: 'blue', on: () => { bye(); shop(shopId, opts); } }));
        choices.append(btn('Bye', { icon: 'hand', cls: 'ghost', on: () => bye() }));
      }
      function doTalk() {
        clear(extra);
        const r = safe(() => game.npcs.talk(id, { place: opts.place || null }), null);
        if (!r) { sayLine('...'); menu(); return; }
        sayLine(r.line, r.kind);
        if (r.kind === 'event' && r.rewards && r.rewards.length) extra.append(rewardsCard(r.rewards));
        if (r.kind === 'delivery') { extra.append(h('div', { class: 'ml-offer' }, h('div', { class: 'lic', html: icon('check') }), h('div', null, h('b', null, 'Delivered!'), h('div', { class: 'ml-sub', html: `${esc(r.thanks)} ${coinHTML(r.coins)}` })))); }
        if (r.kind === 'greet' && r.request) extra.append(offerCard(r.request, true));
        if (r.kind === 'request' && r.request) extra.append(offerCard(r.request, false, r.ready));
        menu();
      }
      function offerCard(req, isNew, ready = false) {
        const it = req.item && req.item[0] !== '#' ? getItem(req.item) : null;
        const card = h('div', { class: 'ml-offer' }, h('div', { class: 'lic', html: it ? itemIcon(it.glyph, it.color) : icon(req.type === 'deliver' ? 'gift' : 'scroll') }),
          h('div', { class: 'ml-grow' }, h('b', null, isNew ? 'A Favour: ' + req.what : req.what), h('div', { class: 'ml-sub' }, `Until day ${req.expires} · Reward: coins and friendship`)));
        const row = h('div', { class: 'ml-row', style: { flex: 'none' } });
        if (isNew) row.append(btn('Not Now', { cls: 'small ghost', on: () => { game.npcs.dropRequest(id); clear(extra); menu(); } }), btn('Accept', { cls: 'small mint', icon: 'check', on: () => { clear(extra); ui.toast(`Favour accepted: ${req.what}`, 'good', { icon: 'scroll' }); menu(); } }));
        else if (ready) row.append(btn('Hand Over', { cls: 'small primary', icon: 'gift', on: () => handOver() }));
        card.append(row);
        return card;
      }
      function showRequest() {
        clear(extra);
        const req = safe(() => game.npcs.requestOf(id), null);
        if (!req) { sayLine('I don\'t need anything right now. Thank you for asking!'); menu(); return; }
        const ready = safe(() => game.npcs.canComplete(id), false);
        sayLine(req.text); extra.append(offerCard(req, false, ready));
        if (!ready && req.type !== 'deliver') extra.append(hint('Bring it here when you have it.'));
        menu();
      }
      function handOver() {
        const r = game.npcs.completeRequest(id);
        clear(extra);
        if (r.ok) { sayLine(r.line, 'thanks'); ui.toast(`Favour done! +${fmt(r.coins)} coins`, 'coin', { icon: 'coin' }); }
        else sayLine(r.reason === 'missing' ? 'Hmm, it looks like you don\'t have it yet.' : 'Oh! Never mind.');
        menu();
      }
      function giftPicker() {
        clear(extra); clear(choices);
        const P = game.profile;
        const list = P.list({ sort: 'kind' }).filter((x) => x.item && !['tool', 'bag', 'permit', 'book', 'furniture', 'clothing', 'seed', 'fertiliser'].includes(x.item.kind));
        const v = header();
        if (v.giftedToday) { sayLine('You already gave me something today! Save it for tomorrow.'); menu(); return; }
        if (!list.length) { extra.append(hint('You have nothing to give right now. Flowers, dishes, fish and finds all make good gifts.')); menu(); return; }
        const grid = h('div', { class: 'ml-giftpick ml-scroll' });
        for (const x of list) {
          const b = h('button', { type: 'button', class: 'ml-slot', 'aria-label': x.item.name, title: x.item.name, html: itemIcon(x.item.glyph, x.item.color) });
          if (x.n > 1) b.append(h('span', { class: 'n' }, x.n));
          b.addEventListener('click', () => give(x));
          grid.append(b);
        }
        extra.append(h('div', { class: 'ml-label' }, 'Choose a Gift'), grid);
        choices.append(btn('Back', { icon: 'back', cls: 'ghost', on: () => { clear(extra); menu(); } }));
      }
      function give(x) {
        const r = game.npcs.give(id, x.id, x.q);
        clear(extra);
        if (r.ok) {
          sayLine(r.line, 'gift:' + r.reaction);
          const label = { love: 'Loved it!', like: 'Liked it', neutral: 'Thankful', dislike: 'Not their favourite' }[r.reaction];
          extra.append(h('div', { class: 'ml-row' }, h('span', { class: 'ml-badge ' + ({ love: 'bad', like: 'peach', neutral: '', dislike: 'blue' }[r.reaction] || ''), html: icon(r.reaction === 'love' || r.reaction === 'like' ? 'heart' : 'smile') + label }), r.gained ? h('span', { class: 'ml-sub' }, `+${r.gained} friendship`) : null));
        } else sayLine(r.line || 'Oh, maybe another time.');
        menu();
      }
      function rewardsCard(list) {
        const rows = list.map((rw) => {
          const it = rw.type === 'item' ? getItem(rw.id) : rw.type === 'recipe' ? getItem(rw.id) : null;
          const txt = rw.type === 'recipe' ? `Recipe: ${rw.name}` : rw.type === 'coins' ? `${fmt(rw.n)} coins` : rw.type === 'title' ? `Title: ${properCase(String(rw.id).replace(/^title_/, ''))}` : `${rw.n > 1 ? rw.n + ' × ' : ''}${rw.name || properCase(rw.id)}`;
          const ic = rw.type === 'recipe' ? icon('pot') : rw.type === 'coins' ? icon('coin') : rw.type === 'furniture' ? icon('sofa') : rw.type === 'clothing' ? icon('shirt') : it ? itemIcon(it.glyph, it.color) : icon('gift');
          return h('span', { class: 'ml-badge peach', style: { minHeight: '30px', padding: '3px 10px 3px 4px' }, html: ic.replace('class="ml-ico', 'style="width:20px;height:20px" class="ml-ico').replace('class="ml-glyph', 'style="width:22px;height:22px" class="ml-glyph') + esc(txt) });
        });
        return h('div', { class: 'ml-offer', style: { background: 'var(--ml-accent-l)' } }, h('div', { class: 'lic', html: icon('gift') }), h('div', null, h('b', null, 'A Gift for You'), h('div', { class: 'ml-row wrap', style: { gap: '6px', marginTop: '4px' } }, rows)));
      }
      function bye() {
        if (!wrap.isConnected) return;
        removeEventListener('keydown', key, true);
        wrap.classList.add('out'); setTimeout(() => wrap.remove(), 200);
        if (talkState === S) talkState = null;
        ui.popOverlay('talk');
        opts.onClose && safe(() => opts.onClose());
        resolve();
      }
      doTalk();
    });
  }
  const shopOf = (npcId) => { const S = safe(() => game.shop.shops, {}); for (const [sid, s] of Object.entries(S || {})) if (s.keeper === npcId) return sid; return null; };

  // ================================================================ shop window
  function shop(shopId, opts = {}) {
    if (!game || !game.shop || !game.shop.shops[shopId] && shopId !== 'crate') return Promise.resolve();
    return new Promise((resolve) => {
      const G = game.shop, P = game.profile, def = shopId === 'crate' ? G.crate : G.shops[shopId];
      const scrim = markUi(h('div', { class: 'ml-scrim' })), sheet = markUi(h('div', { class: 'ml-sheet', role: 'dialog', 'aria-label': def.name }));
      const coins = h('span', { class: 'ml-chip', style: { minHeight: '40px', boxShadow: 'none', background: 'var(--ml-panel2)' }, html: coinHTML(P.coins) });
      const keeper = def.keeper ? safe(() => game.npcs.get(def.keeper), null) : null;
      const head = h('div', { class: 'ml-sheet-head' }, h('div', { class: 'hi', html: keeper ? portraitHTML(keeper.look, 40) : icon(shopId === 'crate' ? 'box' : 'shop') }),
        h('div', { class: 'ml-grow' }, h('h2', { class: 'ml-h2' }, def.name), h('div', { class: 'ml-sub' }, keeper ? `${keeper.name}${tierDiscount(keeper)}` : shopId === 'crate' ? 'Sell from your doorstep' : '')), coins,
        btn('', { icon: 'close', cls: 'round ghost', title: 'Close', on: () => close() }));
      head.firstChild.style.overflow = 'hidden';
      const bodyEl = h('div', { class: 'ml-sheet-body', style: { display: 'flex', flexDirection: 'column' } });
      sheet.append(head, h('div', { class: 'ml-sheet-main' }, bodyEl));
      root.append(scrim, sheet);
      scrim.addEventListener('click', () => close());
      ui.pushOverlay('shop', () => close());
      const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
      addEventListener('keydown', key, true);
      const services = G.services(shopId);
      const modes = [...(def.sells || def.pool ? [{ id: 'buy', label: 'Buy', icon: 'buy' }] : []), ...(def.buys && def.buys.length ? [{ id: 'sell', label: 'Sell', icon: 'coin' }] : []), ...(services.length ? [{ id: 'services', label: 'Services', icon: 'sparkle' }] : [])];
      const S = { mode: modes[0] ? modes[0].id : 'buy', sel: null, qty: 1 };
      const draw = () => {
        coins.innerHTML = coinHTML(P.coins);
        const sc = bodyEl.querySelector('.ml-scroll'), top = sc ? sc.scrollTop : 0;
        clear(bodyEl);
        const open = opts.ignoreHours || G.isOpen(shopId);
        const bar = h('div', { class: 'ml-toolbar' }, modes.length > 1 ? seg(modes, S.mode, (m) => { S.mode = m; S.sel = null; S.qty = 1; draw(); }) : null,
          !open && def.hours ? h('span', { class: 'ml-badge bad', style: { minHeight: '32px' } }, `Closed · Opens at ${hhmm(def.hours[0] * 60)}`) : null);
        bodyEl.append(bar);
        if (S.mode === 'services') return drawServices(open);
        const rows = S.mode === 'buy' ? G.stock(shopId) : P.list({ sort: 'value' }).filter((x) => x.item && G.sellQuote(x.id, x.q, shopId) > 0).map((x) => ({ id: x.id, key: x.id + '|' + x.q, q: x.q, n: x.n, name: x.item.name, kind: x.item.kind, glyph: x.item.glyph, color: x.item.color, price: G.sellQuote(x.id, x.q, shopId), desc: x.item.desc }));
        const grid = h('div', { class: 'ml-inv', style: { gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))' } });
        for (const r of rows) {
          const k = r.key || r.id;
          const b = h('button', { type: 'button', class: 'ml-slot ml-card3' + (S.sel === k ? ' on' : '') + (r.locked || r.owned ? ' locked' : ''), 'aria-label': `${r.name}, ${r.price} coins` });
          if (r.kind === 'furniture') b.append(thumbImg(r.id.replace(/^furniture:/, ''), { size: 160 }));
          else b.insertAdjacentHTML('beforeend', itemIcon(r.glyph, r.color));
          b.append(h('span', { class: 'nm' }, r.name));
          b.append(h('span', { class: 'pr', html: r.locked ? `${icon('lock')} Lv ${r.unlock}` : r.owned ? 'Owned' : coinHTML(r.price) }));
          if (S.mode === 'sell' && r.n > 1) b.append(h('span', { class: 'n', style: { top: '6px', bottom: 'auto' } }, '×' + r.n));
          if (S.mode === 'sell' && r.q > 1) b.append(h('span', { class: 'q', html: icon('star').repeat(r.q) }));
          b.addEventListener('click', () => { S.sel = S.sel === k ? null : k; S.qty = 1; draw(); });
          grid.append(b);
        }
        const d = h('div', { class: 'ml-detail' });
        const r = rows.find((x) => (x.key || x.id) === S.sel);
        if (!rows.length) d.append(empty(S.mode === 'buy' ? 'shop' : 'coin', S.mode === 'buy' ? 'Nothing on the shelves today.' : 'You carry nothing this shop buys.'));
        else if (!r) { d.classList.add('is-empty'); d.append(empty('info', S.mode === 'buy' ? 'Tap something to see it and buy it.' : 'Tap something you carry to sell it.')); }
        else drawDetail(d, r, open);
        bodyEl.append(h('div', { class: 'ml-split', style: { flex: '1 1 auto', minHeight: 0 } }, h('div', { class: 'ml-scroll' }, grid), d));
        const s2 = bodyEl.querySelector('.ml-scroll'); if (s2) s2.scrollTop = top;
      };
      function drawDetail(d, r, open) {
        const it = getItem(r.id) || {};
        const big = h('div', { class: 'big' });
        if (r.kind === 'furniture') big.append(thumbImg(r.id.replace(/^furniture:/, ''), { size: 192 })); else big.innerHTML = itemIcon(r.glyph, r.color);
        d.append(h('div', { class: 'dhead' }, big, h('div', { class: 'dt' }, h('div', { class: 'ml-h3' }, r.name), r.locked ? h('div', { class: 'ml-row wrap dbadges' }, h('span', { class: 'ml-badge warn' }, `Level ${r.unlock}`)) : null)));
        if (r.desc) d.append(h('p', { class: 'ml-p' }, r.desc));
        const stackable = (it.stack || 1) > 1;
        if (S.mode === 'buy') {
          if (r.locked) { d.append(hint(`Opens at level ${r.unlock}.`)); return; }
          if (r.owned) { d.append(hint('You already have this.')); return; }
          const max = stackable ? Math.max(1, Math.min(99, Math.floor(P.coins / Math.max(1, r.price)))) : 1;
          S.qty = Math.min(S.qty, max);
          if (stackable) d.append(qtyRow(max));
          d.append(h('div', { class: 'kv' }, h('span', null, 'Price'), h('span', { html: coinHTML(r.price) + (S.qty > 1 ? ' <span class="ml-sub">each</span>' : '') })));
          if (S.qty > 1) d.append(h('div', { class: 'kv' }, h('span', null, 'Total'), h('span', { html: coinHTML(r.price * S.qty) })));
          const can = open && P.coins >= r.price * S.qty;
          d.append(h('div', { class: 'acts', style: { gridTemplateColumns: '1fr' } }, btn(open ? `Buy${S.qty > 1 ? ' ' + S.qty : ''}` : 'Closed', { icon: 'buy', cls: 'primary', disabled: !can, on: () => {
            const res = G.buy(shopId, r.id, S.qty, { ignoreHours: !!opts.ignoreHours });
            if (res.ok) { ui.sound && ui.sound('ui_buy'); ui.toast(`Bought ${res.n > 1 ? res.n + ' ' : ''}${r.name}.`, 'good', { glyph: r.glyph, color: r.color, quiet: true }); } else ui.toast(reasonText(res.reason), 'warn');
            draw();
          } })));
          if (open && P.coins < r.price) d.append(h('div', { class: 'ml-sub', style: { textAlign: 'center' } }, `You need ${fmt(r.price - P.coins)} more coins.`));
        } else {
          const max = r.n;
          S.qty = Math.min(S.qty, max);
          if (max > 1) d.append(qtyRow(max));
          d.append(h('div', { class: 'kv' }, h('span', null, 'Pays'), h('span', { html: coinHTML(r.price) + ' <span class="ml-sub">each</span>' })));
          if (S.qty > 1) d.append(h('div', { class: 'kv' }, h('span', null, 'Total'), h('span', { html: coinHTML(r.price * S.qty) })));
          d.append(h('div', { class: 'acts', style: { gridTemplateColumns: '1fr' } }, btn(open ? `Sell${S.qty > 1 ? ' ' + S.qty : ''}` : 'Closed', { icon: 'coin', cls: 'mint', disabled: !open, on: () => {
            const res = G.sell(r.id, S.qty, r.q, shopId, { ignoreHours: !!opts.ignoreHours });
            if (res.ok) ui.toast(`Sold for ${fmt(res.earned)} coins.`, 'coin', { icon: 'coin' }); else ui.toast(reasonText(res.reason), 'warn');
            if (P.count(r.id, r.q) === 0) S.sel = null; S.qty = 1; draw();
          } })));
        }
      }
      function qtyRow(max) {
        const n = h('b', { style: { minWidth: '3ch', textAlign: 'center', fontSize: '1.15em' } }, String(S.qty));
        const setQ = (v) => { S.qty = Math.max(1, Math.min(max, v)); draw(); };
        return h('div', { class: 'ml-row', style: { justifyContent: 'center' } }, btn('', { icon: 'minus', cls: 'round', title: 'Fewer', on: () => setQ(S.qty - 1) }), n, btn('', { icon: 'plus', cls: 'round', title: 'More', on: () => setQ(S.qty + 1) }), btn('Max', { cls: 'small', on: () => setQ(max) }));
      }
      function drawServices(open) {
        const list = h('div', { class: 'ml-list' });
        for (const sv of services) {
          list.append(h('div', { class: 'ml-li' }, h('div', { class: 'lic', html: icon(sv.id === 'recolour' ? 'palette' : sv.id === 'restyle' ? 'hair' : 'sparkle') }), h('div', { class: 'lt' }, h('b', null, properCase(sv.name)), h('small', { html: coinHTML(sv.price) })),
            btn(open ? 'Book' : 'Closed', { cls: 'primary small', disabled: !open || P.coins < sv.price, on: async () => {
              const res = G.buyService(shopId, sv.id);
              if (!res.ok) { ui.toast(reasonText(res.reason), 'warn'); return; }
              close();
              if (opts.onService) opts.onService(sv.id);
              else {
                const tab = sv.id === 'recolour' ? 'colors' : sv.id === 'restyle' ? 'hair' : 'face';
                const out = await ui.openCreator({ tab, title: properCase(sv.name), only: sv.id === 'makeover' ? null : [tab] });
                if (out && out.appearance) { if (ctx.setAppearance) ctx.setAppearance(out.appearance); else safe(() => { ctx.appearance = out.appearance; }); }
              }
            } })));
        }
        bodyEl.append(h('div', { class: 'ml-scroll', style: { flex: '1 1 auto' } }, list));
      }
      function close() {
        if (!sheet.isConnected) return;
        removeEventListener('keydown', key, true);
        sheet.classList.add('out'); scrim.classList.add('out'); setTimeout(() => { sheet.remove(); scrim.remove(); }, 200);
        ui.popOverlay('shop'); resolve();
      }
      draw();
    });
  }
  const tierDiscount = (k) => (k.tier >= 4 ? ' · 10% friend discount' : k.tier >= 3 ? ' · 5% friend discount' : '');
  const reasonText = (r) => ({ closed: 'The shop is closed now.', coins: 'Not enough coins.', locked: 'That opens at a higher level.', owned: 'You already have this.', 'not-carried': 'You don\'t have that.', 'not-bought-here': 'This shop doesn\'t buy that.', 'not-sold-here': 'That isn\'t sold here today.' })[r] || 'That didn\'t work.';

  return {
    talk, shop,
    update(dt) { if (talkState && talkState.tick) talkState.tick(dt); },
    get talking() { return !!talkState; },
  };
}
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
