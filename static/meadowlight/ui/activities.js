// MEADOWLIGHT — activity panels (Tutorial Part 12.10). Each opens at the bottom of the screen over the world, so the
// character stays visible doing the activity.
//
//   open('fishing', { spot, onState(state) })     cast, wait for the bite, hook it, the reel tension minigame, the
//                                                 catch card. Hold the Reel button (or Space) to reel; let go when the
//                                                 fish pulls, before the line snaps.
//   open('cooking', { onState, onDone(result) })  the recipe book (known recipes, ingredients you have and lack, cook
//                                                 with a progress ring) and the pot for trying new mixes; the dish card.
//   open('garden', { bed: 'home' | 'community' }) the bed: each plot's crop, stage, water; plant from your seeds, water,
//                                                 fertilise, harvest, keep flowers blooming, clear.
//   open('reading' | 'computer' | 'instrument' | 'timed', { title, text, seconds, icon, onDone, onCancel })
//                                                 a calm timed activity with a progress ring and a Stop button.
// Every panel returns { close(), done: Promise } and blocks movement while it is open.
import { h, H, btn, seg, clear, coinHTML, starsHTML, fmt, properCase, safe, markUi, empty, hint, put } from './dom.js';
import { icon, itemIcon } from './icons.js';
import { getItem, FISH, RARITY, CROPS } from '../game/items.js';
import { UI, GRASS } from '../core/palette.js';

const RING_C = 2 * Math.PI * 50;

export function createActivities(root, ctx, ui) {
  const game = ctx.game || null;
  let cur = null;

  const snd = (n) => ui.sound && ui.sound(n);
  function shell(kind, title, ic, { wide = false, onClose = null } = {}) {
    if (cur) cur.close();
    const el = markUi(h('div', { class: 'ml-activity' + (wide ? ' wide' : ''), role: 'dialog', 'aria-label': title }));
    const titleEl = h('h2', { class: 'ml-h2' }, title);
    const head = h('div', { class: 'ah' }, h('div', { class: 'hi', html: icon(ic) }), titleEl, btn('', { icon: 'close', cls: 'round ghost', title: 'Close', on: () => A.close() }));
    const body = h('div', { class: 'ml-col', style: { gap: '10px', minHeight: 0, flex: '1 1 auto' } });
    el.append(head, body); root.append(el);
    let resolve; const done = new Promise((r) => (resolve = r));
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); A.close(); } else if (A.onKey) A.onKey(e); };
    const keyUp = (e) => { if (A.onKeyUp) A.onKeyUp(e); };
    addEventListener('keydown', key, true); addEventListener('keyup', keyUp, true);
    const A = {
      kind, el, body, titleEl, done, update: null, onClose: null, result: null,
      close() {
        if (!el.isConnected) return;
        removeEventListener('keydown', key, true); removeEventListener('keyup', keyUp, true);
        safe(() => A.onClose && A.onClose());
        if (onClose) safe(() => onClose(A.result));
        el.classList.add('out'); setTimeout(() => el.remove(), 200);
        if (cur === A) cur = null;
        ui.popOverlay('activity'); resolve(A.result);
      },
    };
    ui.pushOverlay('activity', () => A.close());
    cur = A; return A;
  }

  // ================================================================ fishing
  function fishing({ spot = 'dock', onState = null, onClose = null } = {}) {
    const F = game && game.fishing;
    const spotId = spot && typeof spot === 'object' ? spot.id : spot;
    const sp = F ? F.spots.find((s) => s.id === spotId) : null;
    const A = shell('fishing', sp ? `Fishing · ${sp.name}` : 'Fishing', 'rod', { onClose });
    if (!F || !sp) { A.body.append(empty('fish', 'There is no fishing spot here.')); return A; }
    const S = { state: 'ready', cast: null, t: 0, holding: false, last: null };
    A.state = S;                                   // (read by the dev showcase and tests)
    const say = (s) => { S.state = s; onState && safe(() => onState(s, S.cast)); };
    const stage = h('div', { class: 'ml-fishstage' }, h('div', { class: 'wave' }));
    const float = h('div', { class: 'ml-float' });
    stage.insertAdjacentHTML('beforeend', '<svg class="ml-line" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M4 -2 Q 32 6 50 33" /></svg>');
    stage.append(float);
    const msg = h('div', { class: 'ml-h3', style: { textAlign: 'center', minHeight: '1.3em' } });
    const area = h('div', { class: 'ml-col', style: { gap: '10px' } });
    A.body.append(stage, msg, area);
    const bigBtn = (label, ic, cls, fn) => { const b = btn(label, { icon: ic, cls: 'ml-bigbtn wide ' + cls, on: fn }); return b; };

    function ready(text = 'Cast your line and wait for a bite.') {
      say('ready'); clear(area); float.className = 'ml-float'; float.style.display = 'none'; stage.querySelector('.ml-bite')?.remove();
      msg.textContent = text;
      if (!F.isOpen(sp.id)) { area.append(hint('This spot opens at a higher level.')); return; }
      const prev = safe(() => F.preview(sp.id), []);
      if (prev.length) {
        const chips = h('div', { class: 'ml-row wrap', style: { gap: '6px', justifyContent: 'center' } });
        prev.sort((a, b) => b.chance - a.chance).slice(0, 8).forEach((x) => chips.append(h('span', { class: 'ml-badge ' + (x.known ? 'blue' : ''), title: `${Math.round(x.chance * 100)}%` }, x.known ? x.name : '???')));
        area.append(h('div', { class: 'ml-label', style: { textAlign: 'center' } }, 'Might Bite Now'), chips);
      }
      area.append(bigBtn('Cast', 'rod', 'primary', cast));
    }
    function cast() {
      S.cast = F.cast(sp.id); S.t = 0;
      if (!S.cast) { msg.textContent = 'Nothing seems to be biting here right now.'; return; }
      snd('cast'); setTimeout(() => snd('splash'), 450);
      say('waiting'); clear(area); float.style.display = ''; float.className = 'ml-float bob';
      msg.textContent = 'Wait for the float to dip...';
      area.append(bigBtn('Hook It', 'hand', 'blue', hook));
    }
    function hook() {
      if (S.state !== 'waiting' && S.state !== 'bite') return;
      const r = F.hook(S.cast, S.t);
      stage.querySelector('.ml-bite')?.remove();
      if (!r.ok) { ready(r.reason === 'early' ? 'Too early! The fish was only looking.' : 'Too late! It slipped away.'); return; }
      say('reeling'); float.className = 'ml-float dip'; snd('reel'); startReel();
    }
    function startReel() {
      clear(area);
      msg.textContent = 'Hold to reel. Let go when it pulls!';
      const ten = h('div', { class: 'ml-tension' }, h('i'), h('b', null, 'Line Tension'));
      const prog = h('div', { class: 'ml-progress' }, h('i'));
      const hold = btn('Hold to Reel', { icon: 'rotate', cls: 'ml-bigbtn wide mint' });
      const down = (e) => { e.preventDefault(); S.holding = true; hold.classList.add('is-down'); };
      const up = () => { S.holding = false; hold.classList.remove('is-down'); };
      hold.addEventListener('pointerdown', down); hold.addEventListener('pointerup', up); hold.addEventListener('pointercancel', up); hold.addEventListener('pointerleave', up);
      hold.addEventListener('contextmenu', (e) => e.preventDefault());
      area.append(h('div', { class: 'ml-reel' }, ten, h('div', { class: 'ml-row between' }, h('span', { class: 'ml-label' }, 'Reeled In'), h('span', { class: 'ml-label' }, 'Landed')), prog), hold);
      S.ui = { ten, prog };
    }
    A.onKey = (e) => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault(); e.stopPropagation();
      if (e.repeat) return;
      if (S.state === 'ready') cast(); else if (S.state === 'waiting' || S.state === 'bite') hook(); else if (S.state === 'reeling') S.holding = true; else if (S.state === 'caught' || S.state === 'escaped') ready();
    };
    A.onKeyUp = (e) => { if (e.key === ' ' || e.key === 'Enter') S.holding = false; };
    A.update = (dt) => {
      if (S.state === 'waiting' || S.state === 'bite') {
        S.t += dt;
        const c = S.cast;
        if (S.state === 'waiting' && S.t >= c.biteAt) {
          say('bite'); float.className = 'ml-float dip'; msg.textContent = 'A bite! Hook it now!';
          stage.append(h('div', { class: 'ml-bite' }, '!')); snd('bite');
          if (navigator.vibrate) safe(() => navigator.vibrate(60));
        }
        if (S.state === 'bite' && S.t > c.biteAt + c.window) { F.hook(c, S.t); ready('Too late! It slipped away.'); }
      } else if (S.state === 'reeling') {
        const r = F.reel(S.cast, { dt, holding: S.holding });
        if (S.holding) { S.rs = (S.rs || 0) + dt; if (S.rs > 0.55) { S.rs = 0; snd('reel'); } }
        if (S.ui) {
          S.ui.ten.firstChild.style.width = `calc(${Math.min(1, r.tension) * 100}% - 6px)`;
          S.ui.ten.classList.toggle('hot', r.tension > 0.82);
          S.ui.prog.firstChild.style.width = (Math.min(1, r.progress) * 100) + '%';
          msg.textContent = r.pulling ? (S.holding ? 'It\'s pulling hard! Ease off!' : 'It\'s pulling... wait...') : S.holding ? 'Reeling in...' : 'Hold to reel!';
        }
        if (r.state === 'caught') landed();
        else if (r.state === 'escaped') { snd('fish_escape'); say('escaped'); float.style.display = 'none'; clear(area); msg.textContent = r.reason === 'snap' ? 'Snap! The line broke. Ease off when it pulls.' : 'It swam away. Keep the line tight.'; area.append(bigBtn('Cast Again', 'rod', 'primary', cast)); }
      }
    };
    function landed() {
      const r = F.land(S.cast); say('caught'); float.style.display = 'none'; snd('catch');
      clear(area); msg.textContent = r.first ? 'A new fish for your book!' : r.record ? 'A new record size!' : 'Got it!';
      const f = FISH[r.item], it = getItem(r.item);
      area.append(h('div', { class: 'ml-catch' }, h('div', { class: 'lic', html: itemIcon('fish', it ? it.color : f.color) }),
        h('div', null, h('div', { class: 'ml-h2', style: { fontSize: '1.15em' } }, r.name),
          h('div', { class: 'ml-row wrap', style: { gap: '6px', margin: '4px 0' } }, h('span', { class: 'ml-badge ' + ({ common: '', uncommon: 'mint', rare: 'blue', legendary: 'warn' }[r.rarity] || '') }, RARITY[r.rarity].name), r.first ? h('span', { class: 'ml-badge peach' }, 'New!') : null, r.record ? h('span', { class: 'ml-badge good' }, 'Record!') : null),
          h('div', { class: 'ml-row', style: { gap: '10px' } }, h('b', null, `${r.size} cm`), H(starsHTML(r.q)), h('span', { class: 'ml-sub' }, `+${r.xp} XP`)),
          r.toStorage ? h('div', { class: 'ml-sub' }, 'Your bag was full: it went to your home chest.') : null)),
        h('div', { class: 'ml-row' }, btn('Done', { cls: 'wide', on: () => A.close() }), btn('Cast Again', { icon: 'rod', cls: 'primary wide', on: cast })));
    }
    A.onClose = () => { if (S.cast && (S.state === 'waiting' || S.state === 'bite')) safe(() => F.hook(S.cast, -1)); onState && safe(() => onState('closed', null)); };
    ready();
    return A;
  }

  // ================================================================ cooking
  function cooking({ onState = null, onDone = null, onClose = null } = {}) {
    const C = game && game.cooking, P = game && game.profile;
    const A = shell('cooking', 'Cooking', 'pot', { wide: true, onClose });
    if (!C || !P) { A.body.append(empty('pot', 'There is no kitchen here.')); return A; }
    const S = { tab: 'book', pot: [], busy: null };
    const area = h('div', { class: 'ml-col', style: { gap: '10px', minHeight: 0, flex: '1 1 auto' } });
    A.body.style.flex = '1 1 auto';
    A.body.append(area);
    const draw = () => {
      clear(area);
      const known = C.known(), total = Object.keys(C.recipes).length;
      area.append(h('div', { class: 'ml-toolbar', style: { marginBottom: 0 } }, seg([{ id: 'book', label: 'Recipe Book', icon: 'book' }, { id: 'pot', label: 'Try Something New', icon: 'sparkle' }], S.tab, (t) => { S.tab = t; draw(); }), h('span', { class: 'ml-sub' }, `${known.length} of ${total} recipes known`)));
      if (S.tab === 'book') {
        if (!known.length) { area.append(empty('book', 'You don\'t know any recipes yet. Try mixing ingredients in the pot, buy a cookbook at Inkwell Books, or make friends who cook.')); return; }
        const grid = h('div', { class: 'ml-recipes' });
        const list = known.map((id) => C.recipes[id]).sort((a, b) => (C.canCook(b.id).ok - C.canCook(a.id).ok) || a.name.localeCompare(b.name));
        for (const r of list) {
          const chk = C.canCook(r.id), dish = getItem(r.dish);
          const miss = new Set(chk.missing.map((m) => m.id || '#' + m.tag));
          const chips = r.ingredients.map((g) => { const it = g.id ? getItem(g.id) : null; const name = it ? it.name : properCase(g.tag.replace('fish_', '') + (g.tag.startsWith('fish') ? ' fish' : '')); return h('span', { class: miss.has(g.id || '#' + g.tag) ? 'miss' : '', html: (it ? itemIcon(it.glyph, it.color) : itemIcon('fish', UI.accent3)) + (g.n > 1 ? g.n + ' × ' : '') + esc(g.id ? name : 'Any ' + name) }); });
          const b = h('div', { class: 'ml-li', style: { alignItems: 'flex-start' } }, h('div', { class: 'lic', html: itemIcon(dish.glyph, dish.color) }),
            h('div', { class: 'lt' }, h('b', null, r.name), h('div', { class: 'ml-ingr' }, chips)),
            btn('Cook', { cls: 'small ' + (chk.ok ? 'primary' : ''), disabled: !chk.ok, on: () => cookIt(r) }));
          grid.append(b);
        }
        area.append(h('div', { class: 'ml-scroll', style: { maxHeight: '46vh' } }, grid));
      } else drawPot();
    };
    function drawPot() {
      const pot = h('div', { class: 'ml-row', style: { gap: '8px', justifyContent: 'center', padding: '8px', borderRadius: '20px', background: 'var(--ml-panel2)' } });
      for (let i = 0; i < 4; i++) {
        const id = S.pot[i], it = id ? getItem(id) : null;
        const b = h('button', { type: 'button', class: 'ml-slot' + (it ? '' : ' empty'), style: { width: '68px', flex: 'none' }, 'aria-label': it ? `Remove ${it.name}` : 'Empty' });
        if (it) { b.innerHTML = itemIcon(it.glyph, it.color); b.addEventListener('click', () => { S.pot.splice(i, 1); draw(); }); }
        pot.append(b);
      }
      area.append(h('div', { class: 'ml-label' }, 'The Pot (tap an ingredient to take it out)'), pot);
      const counts = {}; for (const id of S.pot) counts[id] = (counts[id] || 0) + 1;
      const have = P.list({ kind: ['crop', 'flower', 'fish', 'ingredient', 'forage', 'dish'], sort: 'kind' });
      const grid = h('div', { class: 'ml-giftpick ml-scroll', style: { maxHeight: '28vh' } });
      const seen = new Set();
      for (const x of have) {
        if (seen.has(x.id)) continue; seen.add(x.id);
        const left = P.count(x.id) - (counts[x.id] || 0);
        const b = h('button', { type: 'button', class: 'ml-slot' + (left <= 0 ? ' locked' : ''), title: x.item.name, 'aria-label': x.item.name, html: itemIcon(x.item.glyph, x.item.color) });
        b.append(h('span', { class: 'n' }, String(Math.max(0, left))));
        b.addEventListener('click', () => { if (left > 0 && S.pot.length < 4) { S.pot.push(x.id); draw(); } });
        grid.append(b);
      }
      if (!have.length) area.append(hint('You have no ingredients. Grow, fish, forage or buy some first.'));
      else area.append(h('div', { class: 'ml-label' }, 'Your Ingredients'), grid);
      area.append(h('div', { class: 'ml-row' }, btn('Empty Pot', { icon: 'reset', disabled: !S.pot.length, on: () => { S.pot = []; draw(); } }), btn('Cook', { icon: 'pot', cls: 'primary wide', disabled: !S.pot.length, on: () => cookPot() })));
    }
    function progress(seconds, label, then) {
      clear(area);
      const ring = h('div', { class: 'ml-ring', html: `<svg viewBox="0 0 120 120"><circle class="bg" cx="60" cy="60" r="50"/><circle class="fg" cx="60" cy="60" r="50" stroke-dasharray="${RING_C}" stroke-dashoffset="${RING_C}"/></svg><div>${icon('pot')}</div>` });
      area.append(h('div', { class: 'ml-timer' }, ring, h('b', null, label)));
      onState && safe(() => onState('cooking')); snd('cook_sizzle');
      S.busy = { t: 0, dur: seconds, ring: ring.querySelector('.fg'), then };
    }
    A.update = (dt) => {
      const b = S.busy; if (!b) return;
      b.t += dt; b.ring.setAttribute('stroke-dashoffset', String(RING_C * (1 - Math.min(1, b.t / b.dur))));
      if (b.t >= b.dur) { S.busy = null; b.then(); }
    };
    function cookIt(r) { progress(Math.min(3, Math.max(1.4, r.minutes / 15)), `Cooking ${r.name}...`, () => result(C.cookRecipe(r.id))); }
    function cookPot() {
      const ids = [...S.pot];
      progress(1.6, 'Cooking...', () => { const r = C.cook(P, ids); if (r.ok) S.pot = []; result(r); });
    }
    function result(r) {
      clear(area); onState && safe(() => onState(r.ok ? 'done' : 'failed'));
      if (!r.ok) {
        area.append(h('div', { class: 'ml-catch', style: { gridTemplateColumns: 'auto 1fr' } }, h('div', { class: 'lic', style: { background: 'var(--ml-panel2)' }, html: icon('pot', { size: 44 }) }),
          h('div', null, h('div', { class: 'ml-h3' }, r.reason === 'missing' ? 'Something Is Missing' : 'Not Quite...'), h('p', { class: 'ml-p' }, r.hint || 'You don\'t have everything for that.'))),
        h('div', { class: 'ml-row' }, btn('Back', { cls: 'wide', on: () => draw() })));
        return;
      }
      const it = getItem(r.dish);
      snd('cook_done');
      onDone && safe(() => onDone(r));
      area.append(h('div', { class: 'ml-catch' }, h('div', { class: 'lic', style: { background: 'var(--ml-accent-l)' }, html: itemIcon(it.glyph, it.color) }),
        h('div', null, h('div', { class: 'ml-h2', style: { fontSize: '1.15em' } }, `${it.name}${r.n > 1 ? ' × ' + r.n : ''}`),
          h('div', { class: 'ml-row wrap', style: { gap: '6px', margin: '4px 0' } }, r.discovered ? h('span', { class: 'ml-badge peach' }, 'New Recipe!') : null, r.firstCook ? h('span', { class: 'ml-badge good' }, 'First Time!') : null, r.n > 1 ? h('span', { class: 'ml-badge mint' }, 'Fine Ingredients: 2 Portions') : null, h('span', { class: 'ml-sub' }, `+${r.xp} XP`)),
          h('p', { class: 'ml-p', style: { fontSize: '.92em' } }, it.desc))),
        h('div', { class: 'ml-row' }, btn('Eat Now', { icon: 'eat', cls: 'wide', on: () => { const e = game.eat ? game.eat(r.dish) : { ok: !!P.eat(r.dish, game.clock.total) }; if (e.ok) { snd('eat'); ui.toast(`You enjoyed the ${it.name}.`, 'good', { glyph: it.glyph, color: it.color }); } draw(); } }),
          btn('Cook More', { icon: 'pot', cls: 'primary wide', on: () => draw() })));
    }
    A.onClose = () => onState && safe(() => onState('closed'));
    draw();
    return A;
  }

  // ================================================================ gardening
  function garden({ bed = 'home', onState = null, onClose = null } = {}) {
    const G = game && game.garden, P = game && game.profile;
    if (bed && typeof bed === 'object') bed = bed.id;
    const B = G ? G.beds.find((b) => b.id === bed) : null;
    const A = shell('garden', B ? (B.owner === 'player' ? 'Your Garden' : 'Community Garden') : 'Garden', 'sprout', { wide: true, onClose });
    if (!G || !B) { A.body.append(empty('sprout', 'There is no garden bed here.')); return A; }
    const S = { sel: null };
    const area = h('div', { class: 'ml-gardenwrap' });
    A.body.append(area);
    const draw = () => {
      clear(area);
      const plots = G.list(bed), rain = safe(() => game.clock.weather === 'rain', false);
      const grid = h('div', { class: 'ml-bed' });
      for (const p of plots) {
        const b = h('button', { type: 'button', class: 'ml-plot' + (p.open ? '' : ' locked') + (p.watered ? ' wet' : '') + (S.sel === p.id ? ' on' : ''), 'aria-label': p.open ? `Plot ${p.index + 1}: ${p.crop ? CROPS[p.crop].name + ', ' + p.stageName : 'empty'}` : 'Locked plot' });
        if (!p.open) b.innerHTML = icon('lock');
        else if (p.crop) {
          const c = CROPS[p.crop];
          b.innerHTML = p.stage >= 3 ? itemIcon(c.glyph, c.variants ? c.variants[p.variant % c.variants.length] : c.color) : itemIcon('sprout', p.wilted ? GRASS.dry : GRASS.meadow);
          if (p.stage < 3) { const sz = ['42%', '52%', '62%'][p.stage]; b.firstChild.style.width = sz; b.firstChild.style.height = sz; }
          b.append(h('span', { class: 'st' }, h('i', { style: { width: (p.growth * 100) + '%', background: p.wilted ? 'var(--ml-warn)' : '' } })));
          if (p.ripe) b.append(h('span', { class: 'fl ripe', html: icon('check') }));
          else if (p.wilted) b.append(h('span', { class: 'fl dry', html: icon('info') }));
          else if (!p.watered) b.append(h('span', { class: 'fl dry', html: icon('water') }));
        } else b.innerHTML = '<span style="width:40%;height:3px;border-radius:2px;background:rgba(251,246,236,.35)"></span>';
        b.addEventListener('click', () => { if (!p.open) { ui.toast('This plot opens at a higher level.', 'info', { icon: 'lock' }); return; } S.sel = p.id; draw(); });
        grid.append(b);
      }
      const left = h('div', { class: 'ml-col' }, h('div', { class: 'ml-row wrap', style: { gap: '6px' } },
        h('span', { class: 'ml-badge ' + (B.light === 'sun' ? 'warn' : 'mint'), html: icon(B.light === 'sun' ? 'sun' : 'tree') + (B.light === 'sun' ? 'Full Sun' : 'Dappled Shade') }),
        rain ? h('span', { class: 'ml-badge blue', html: icon('rain') + 'Rain Is Watering Today' } ) : h('span', { class: 'ml-badge' }, `${G.needsWater().filter((id) => id.startsWith(bed + ':')).length} Need Water`)), grid);
      const d = h('div', { class: 'ml-detail' });
      const p = plots.find((x) => x.id === S.sel);
      if (!p) d.append(empty('sprout', 'Tap a plot to plant, water or harvest.'));
      else plotDetail(d, p);
      area.append(left, d);
    };
    function act(r, okText, kind = 'good') { if (r.ok) { if (okText) ui.toast(okText, kind, { icon: 'sprout' }); } else ui.toast(failText(r.reason), 'warn'); draw(); }
    function plotDetail(d, p) {
      if (!p.crop) {
        put(d, h('div', { class: 'ml-h3' }, `Plot ${p.index + 1}`), h('div', { class: 'ml-sub', style: { textAlign: 'center' } }, 'Choose seeds to plant.'));
        const seeds = P.list({ kind: 'seed', sort: 'name' });
        if (!seeds.length) { put(d, hint('You have no seeds. Green Basket Grocer sells vegetable seeds and Petal Post sells flower bulbs.')); return; }
        const list = h('div', { class: 'ml-list' });
        for (const s of seeds) {
          const c = CROPS[s.item.crop];
          list.append(h('button', { type: 'button', class: 'ml-li tap', style: { minHeight: '52px', padding: '6px 10px' }, on: { click: () => { const r = G.plant(p.id, s.id); if (r.ok) snd('plant_seed'); act(r, `${c.name} planted. Water it every day.`); onState && safe(() => onState('plant', p.id)); } } },
            h('div', { class: 'lic', style: { width: '38px', height: '38px' }, html: itemIcon(s.item.glyph, s.item.color) }), h('div', { class: 'lt' }, h('b', null, s.item.name), h('small', null, `${c.days} day${c.days > 1 ? 's' : ''} · likes ${c.likes === 'any' ? 'any light' : c.likes}`)), h('span', { class: 'ml-badge' }, '×' + s.n)));
        }
        put(d, list); return;
      }
      const c = CROPS[p.crop];
      put(d, h('div', { class: 'dhead ml-row' }, h('div', { class: 'big', style: { width: '56px', height: '56px' }, html: itemIcon(p.stage >= 3 ? c.glyph : 'sprout', c.color) }), h('div', null, h('div', { class: 'ml-h3', style: { textAlign: 'left' } }, c.name), h('div', { class: 'ml-sub' }, p.stageName + (p.wilted ? ' · Wilted' : '')))));
      put(d, h('div', { class: 'ml-meter', style: { height: '10px' } }, h('i', { style: { width: (p.growth * 100) + '%', background: p.wilted ? 'var(--ml-warn)' : 'var(--ml-good)' } })));
      put(d, h('div', { class: 'kv' }, h('span', null, 'Water'), h('span', null, p.watered ? 'Watered Today' : 'Thirsty')), h('div', { class: 'kv' }, h('span', null, 'Quality'), H(starsHTML(p.stars))), p.fert ? h('div', { class: 'kv' }, h('span', null, 'Fertiliser'), h('span', null, getItem(p.fert).name)) : null);
      if (p.wilted) put(d, hint('It wilted after two dry days. Water it and it will grow again.'));
      const acts = h('div', { class: 'acts' });
      if (p.ripe) acts.append(btn(c.type === 'flower' ? 'Pick' : 'Harvest', { icon: 'harvest', cls: 'primary', on: () => { const r = G.harvest(p.id); if (r.ok) { snd('harvest'); onState && safe(() => onState('harvest', p.id)); } act(r, null); } }));
      if (!p.watered && !p.ripe) acts.append(btn('Water', { icon: 'can', cls: 'mint', on: () => { const r = G.water(p.id); if (r.ok) snd('water_plant'); onState && safe(() => onState('water', p.id)); act(r, r.ok && r.plots.length > 1 ? `Watered ${r.plots.length} plots.` : null); } }));
      if (!p.fert && !p.ripe) {
        const ferts = P.list({ kind: 'fertiliser' });
        for (const f of ferts.slice(0, 2)) acts.append(btn(f.item.name.replace(/^Garden /, ''), { icon: 'sparkle', cls: 'small', title: `Use ${f.item.name}`, on: () => act(G.fertilise(p.id, f.id), `${f.item.name} worked into the soil.`) }));
      }
      if (p.ripe && c.type === 'flower') acts.append(btn(p.decorative ? 'Stop Keeping' : 'Keep Blooming', { icon: 'decorate', on: () => act(G.setDecorative(p.id, !p.decorative), p.decorative ? null : 'It will keep blooming in your garden.') }));
      acts.append(btn('Clear', { icon: 'trash', cls: 'ghost', on: async () => { const { confirmBox } = await import('./dom.js'); ui.pushOverlay('confirm', () => {}); const ok = await confirmBox(root, { title: `Clear the ${c.name}?`, text: 'The plant is removed and the plot is empty again.', ok: 'Clear', danger: true, icon: 'trash' }); ui.popOverlay('confirm'); if (ok) act(G.clear(p.id), null); } }));
      put(d, acts);
    }
    draw();
    const off = game.events && game.events.on('garden:stage', () => cur === A && draw());
    A.onClose = () => { off && off(); onState && safe(() => onState('closed')); };
    return A;
  }
  const failText = (r) => ({ locked: 'This plot opens at a higher level.', occupied: 'Something is already growing here.', 'no-seed': 'You don\'t have those seeds.', 'already-watered': 'Already watered today.', 'not-ripe': 'Not ripe yet.', 'already-fertilised': 'Already fertilised.', 'no-hoe': 'You need the garden hoe.', ripe: 'It is already ripe.' })[r] || 'That didn\'t work.';

  // ================================================================ timed activities (reading, computer, instrument...)
  function timed(kind, { title = null, text = null, seconds = 8, icon: ic = null, onDone = null, onCancel = null, onClose = null } = {}) {
    const DEF = { reading: ['Reading', 'read', 'You curl up with a good book.', 'page_turn'], read: ['Reading', 'read', 'You curl up with a good book.', 'page_turn'],
      computer: ['On the Computer', 'computer', 'Catching up on the Meadowlight news board.', 'typing'], instrument: ['Playing Music', 'music', 'A gentle tune fills the room.', 'guitar_strum'],
      eat: ['Enjoying a Meal', 'eat', 'A quiet bite at the table.', 'eat'], timed: ['Relaxing', 'sparkle', 'Taking a quiet moment.', null] }[kind] || ['Relaxing', 'sparkle', 'Taking a quiet moment.', null];
    const A = shell(kind, title || DEF[0], ic || DEF[1], { onClose });
    if (DEF[3]) snd(DEF[3]);
    const ring = h('div', { class: 'ml-ring', html: `<svg viewBox="0 0 120 120"><circle class="bg" cx="60" cy="60" r="50"/><circle class="fg" cx="60" cy="60" r="50" stroke-dasharray="${RING_C}" stroke-dashoffset="${RING_C}" style="stroke:var(--ml-accent2)"/></svg><div style="color:var(--ml-accent2-d)">${icon(ic || DEF[1])}</div>` });
    const status = h('div', { class: 'ml-sub', style: { textAlign: 'center' } }, text || DEF[2]);
    const stopBtn = btn('Stop', { icon: 'close', cls: 'wide', on: () => { stopped = true; onCancel && safe(onCancel); A.close(); } });
    A.body.append(h('div', { class: 'ml-timer' }, ring, status), stopBtn);
    let t = 0, stopped = false, finished = false;
    const fg = ring.querySelector('.fg');
    A.update = (dt) => {
      if (finished || stopped) return;
      t += dt; fg.setAttribute('stroke-dashoffset', String(RING_C * (1 - Math.min(1, t / seconds))));
      if (t >= seconds) {
        finished = true; A.result = { done: true };
        const r = onDone ? safe(() => onDone()) : null;
        status.textContent = (r && r.text) || 'All done. That was lovely.';
        clear(stopBtn.parentNode === A.body ? A.body : A.body); A.body.append(h('div', { class: 'ml-timer' }, ring, status), btn('Done', { icon: 'check', cls: 'primary wide', on: () => A.close() }));
      }
    };
    return A;
  }

  return {
    open(kind, opts = {}) {
      if (kind === 'fishing') return fishing(opts);
      if (kind === 'cooking') return cooking(opts);
      if (kind === 'garden' || kind === 'gardening') return garden(opts);
      return timed(kind, opts);
    },
    update(dt) { if (cur && cur.update) cur.update(dt); },
    get current() { return cur; },
    close() { cur && cur.close(); },
  };
}
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
