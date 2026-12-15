// The shop, as this player sees and feels it (the owner, 14 Dec 2026: "Items shop would be right below the menu button / Gold coins display right below the personal scores"). The server keeps the gold and everybody's
// bag, and works out every blow between players and on creeps with them (src/draft_shop.rs); what there is to buy: static/draft-items.js. Here: the gold and what has just given some, the window, and what the bag does
// that only this player's own game can: moving, attack speed, shorter waits, mana, more health, titans' blows, and the passives that are a matter of time. Open anywhere, as Mobile Legends' shop is.
import { ITEMS, SLOTS, BACK, BEST } from '/static/draft-items.js?v=203';
import { tune, onTune } from '/static/draft-tune.js?v=201';
import { kitOf, stronger, chanceOf, critHit, grown } from '/static/draft-kits.js?v=201';
const V = 1, NONE = { atk: 0, mag: 0, spd: 0, def: 0, mdef: 0, hp: 0, move: 0, mana: 0, regen: 0, cd: 0, steal: 0, crit: 0 };
export const pic = (id) => `/static/draft-shop/${id}.webp?v=${V}`;
export const STAT = { atk: ['Physical Damage', '%'], mag: ['Magic Damage', '%'], spd: ['Attack Speed', '%'], crit: ['Critical Chance', '%'], def: ['Defense', ''], mdef: ['Magic Defense', ''], hp: ['Health', ''], move: ['Movement Speed', '%'], mana: ['Mana', ''], regen: ['Mana Back In 5 Seconds', ''], cd: ['Shorter Waits', '%'], steal: ['Health Back From Basic Hits', '%'] };
const KINDS = [['best', 'Best For You'], ['attack', 'Attack'], ['magic', 'Magic'], ['defense', 'Defense'], ['mana', 'Mana'], ['boots', 'Boots']];
const WHY = ['Kill', 'Shadow', 'Titan', 'Tower Destroyed', 'Kill', 'Creep', 'Sold', 'Creep Nearby', 'Assist'], of = (id) => ITEMS.findIndex((i) => i.id === id), num = (n) => Math.floor(n).toLocaleString('en-US');
// one of the numbers in what an item does, what an item gives, and what it says it does: all as the admins have them (static/draft-adjust.js)
export const fx = (id, k) => { const i = ITEMS[of(id)]; return tune(`item.${id}.${k}`, (i.fx && i.fx[k]) || 0); };
let gives = []; onTune(() => { gives = ITEMS.map((i) => { const o = {}; for (const k in STAT) { const v = tune(`item.${i.id}.${k}`, i.stats[k] || 0); if (v > 0) o[k] = v; } return o; }); });
const says = (i) => i.does.replace(/\{(\w+)\}/g, (_, k) => fx(i.id, k)), most = (id, k, top = 1) => Math.min(top, fx(id, k) / 100);
export const cost = (i) => Math.round(Math.max(1, tune(`item.${ITEMS[i].id}.cost`, ITEMS[i].cost)));
// what is left to pay for `i` with this in the bag, and the bag after: the same sum as the server's
export function price(bag, i) {
  const b = [...bag], take = (i) => { let left = cost(i); for (const f of ITEMS[i].from) { const n = of(f), at = b.indexOf(n); if (at >= 0) { b.splice(at, 1); left -= cost(n); } else left -= cost(n) - take(n); } return Math.max(0, left); };
  const pay = take(i); b.push(i); return [pay, b];
}
export const fits = (b) => b.length <= SLOTS && b.filter((i) => ITEMS[i].kind === 'boots').length <= 1 && b.every((i, n) => ITEMS[i].tier < 3 || b.indexOf(i) === n);
export function sum(bag) { const s = { ...NONE }; for (const i of bag) for (const k in gives[i]) s[k] += gives[i][k]; s.cd = Math.min(40, s.cd); return s; }

// `foes`: where everybody on the other side is, [k, metres away]; `spells`: the battle spells (static/draft-spells.js), which have their say in the same sums
export function createShop({ root, P, on, act, hear, foes, spells, mend, who, ranks = () => null }) {
  const el = (tag, cls, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
  // (the owner, 15 Dec 2026: "Upper right corner gold coins - which is clickable and will show item shop")
  const btn = el('button', 'sh-gold', `<img src="${pic('coin')}" alt="" draggable="false"><b>0</b>`), purse = btn, news = el('div', 'sh-news'), win = el('div', 'sh'), ask = el('button', 'sh-ask');
  btn.type = ask.type = 'button'; btn.id = 'dgShop'; btn.setAttribute('aria-haspopup', 'dialog');  win.setAttribute('role', 'dialog'); win.setAttribute('aria-label', 'Shop');
  for (const e of [btn, news, ask, win]) { e.hidden = true; root.append(e); }
  let all = new Map(), me = 0, gold = 0, bag = [], mine = { ...NONE }, seen = null, kind = 'best', pick = -1, from = -1, saw = '', asked = '', shield = null, hurtT = 99, springT = 0, kept = null, phoenix = 0, chillT = 0, drawn = '';
  const has = (id, b = bag) => b.includes(of(id)), bagOf = (k) => (k === me ? bag : all.get(k) || []);
  onTune(() => { mine = sum(bag); drawn = ''; asked = '-'; draw(); });
  // ---------------------------------------------------------------- the news from the server
  function take(n, k) {
    if (!n) { if (!btn.hidden) { close(); all = new Map(); gold = 0; bag = []; mine = { ...NONE }; seen = null; shield = null; asked = saw = ''; for (const e of [btn, news, ask]) e.hidden = true; news.textContent = ''; } return; }
    me = k; if (btn.hidden) { btn.hidden = false; if (!kept) kept = ITEMS.map((x) => Object.assign(new Image(), { src: pic(x.id) })); } all = new Map(n.all); const b = all.get(me) || []; if (b.join() !== bag.join()) { bag = b; mine = sum(bag); }
    if (Math.floor(n.g) !== gold || purse.lastChild.textContent === '') { gold = Math.floor(n.g); purse.lastChild.textContent = num(gold); btn.setAttribute('aria-label', `${num(gold)} Gold. Open The Shop`); }
    const last = n.gains.length ? n.gains[n.gains.length - 1][0] : 0; if (seen == null) seen = last; for (const [id, why, g] of n.gains) if (id > seen) say(why, g); seen = Math.max(seen, last); draw(); offer();
  }
  function say(why, g) {
    const p = el('p', why === 0 || why === 2 ? 'big' : ''); p.textContent = `+${g} ${WHY[why] || ''}`; news.hidden = false; news.prepend(p); while (news.children.length > 3) news.lastChild.remove(); setTimeout(() => { p.remove(); if (!news.children.length) news.hidden = true; }, 2400); hear('ui_tap', { vol: 0.5, rate: 1.7 });
    if (why === 5 && has('demon')) P.mp = Math.min(1, P.mp + fx('demon', 'gives') / 100);
  }
  // ---------------------------------------------------------------- the next thing on the list that can be bought: one tap, without the window, as those games have it
  const list = () => (BEST[who()] || BEST.kaede).map(of);
  function next() { for (const i of list()) { if (bag.includes(i) || (ITEMS[i].kind === 'boots' && bag.some((b) => ITEMS[b].kind === 'boots' && ITEMS[b].tier === 3))) continue; const parts = [i], walk = (n, b) => { for (const f of ITEMS[n].from) { const x = of(f), at = b.indexOf(x); if (at >= 0) b.splice(at, 1); else { parts.push(x); walk(x, b); } } }; walk(i, [...bag]); return parts.sort((a, b) => cost(b) - cost(a)).find((x) => { const [pay, b] = price(bag, x); return pay <= gold && fits(b); }) ?? -1; } return -1; }
  function offer() { const i = win.hidden && on() ? next() : -1, t = i < 0 ? '' : String(i); if (t === asked) return; asked = t; ask.hidden = i < 0; if (i >= 0) { ask.dataset.i = i; ask.innerHTML = `<img src="${pic(ITEMS[i].id)}" alt="" draggable="false"><span>${num(price(bag, i)[0])}</span>`; ask.setAttribute('aria-label', `Buy ${ITEMS[i].name}`); } }
  function buy(i) { const [pay, b] = price(bag, i); if (pay > gold || !fits(b)) { hear('ui_tap', { vol: 0.6, rate: 0.6 }); return; } gold -= pay; bag = b; all.set(me, b); mine = sum(b); from = -1; purse.lastChild.textContent = num(gold); act({ do: 'buy', n: i }); hear('power_ready', { vol: 0.6, rate: 1.4 }); asked = '-'; draw(); offer(); }
  function sell(at) { if (at < 0 || at >= bag.length) return; act({ do: 'sell', n: at }); bag = bag.filter((_, i) => i !== at); all.set(me, bag); mine = sum(bag); from = -1; hear('ui_tap', { vol: 0.8, rate: 1.2 }); draw(); }
  // ---------------------------------------------------------------- the window
  const tile = (i, at) => { const t = ITEMS[i], [pay, b] = price(bag, i), got = bag.includes(i); return `<button type="button" class="sh-it ${t.kind} ${at === pick ? 'on' : ''} ${pay <= gold && fits(b) ? '' : 'off'} ${got ? 'got' : ''}" data-i="${i}" aria-label="${t.name}, ${num(pay)} Gold"><img src="${pic(t.id)}" alt="" loading="lazy" draggable="false"><span>${t.name}</span><b>${num(pay)}</b></button>`; };
  const back = () => Math.min(100, Math.max(0, tune('gold.back', BACK)));
  function details(i) {
    if (i < 0) return '<p class="sh-tip">Tap An Item To See What It Does</p>'; const t = ITEMS[i], [pay, b] = price(bag, i), ok = fits(b), into = ITEMS.map((x, n) => (x.from.includes(t.id) ? n : -1)).filter((n) => n >= 0), mini = (n) => `<button type="button" class="${bag.includes(n) ? 'got' : ''}" data-i="${n}" aria-label="${ITEMS[n].name}"><img src="${pic(ITEMS[n].id)}" alt="" draggable="false"></button>`;
    return `<div class="sh-top ${t.kind}"><img src="${pic(t.id)}" alt="" draggable="false"><div><h3>${t.name}</h3><small>${num(cost(i))} Gold</small></div></div>
      <ul>${Object.entries(gives[i]).map(([k, v]) => `<li><b>+${v}${STAT[k][1]}</b> ${STAT[k][0]}</li>`).join('')}</ul>${t.does ? `<p>${says(t)}</p>` : ''}
      <div class="sh-ways">${t.from.length ? `<div class="sh-way"><small>Upgrade From</small><span>${t.from.map((f) => mini(of(f))).join('')}</span></div>` : ''}${into.length ? `<div class="sh-way"><small>Upgrades Into</small><span>${into.map(mini).join('')}</span></div>` : ''}</div>
      ${from >= 0 ? `<button type="button" class="sh-go sell" data-sell="${from}">Sell For ${num((cost(i) * back()) / 100)}</button>` : `<button type="button" class="sh-go ${pay <= gold && ok ? '' : 'off'}" data-buy="${i}">${!ok ? (t.kind === 'boots' ? 'You Already Have Boots' : bag.includes(i) ? 'You Already Have This' : 'Your Bag Is Full') : pay > gold ? `${num(pay - gold)} More Gold Needed` : `Buy For ${num(pay)}`}</button>`}`;
  }
  function draw(force) {
    if (win.hidden) return; const rows = kind === 'best' ? [['', list()]] : [['Start With', 1], ['Upgrade To', 2], ['Strongest', 3]].map(([n, t]) => [n, ITEMS.map((x, i) => (x.kind === kind && x.tier === t ? i : -1)).filter((i) => i >= 0)]).filter((r) => r[1].length);
    const now = JSON.stringify([kind, pick, from, bag, rows.map((r) => r[1].map((i) => { const [p, b] = price(bag, i); return [p, p <= gold && fits(b)]; })), pick >= 0 && price(bag, pick)[0] > gold ? gold : 0]); win.querySelector('.sh-have b') && (win.querySelector('.sh-have b').textContent = num(gold)); if (now === drawn && !force) return; if (win.querySelector('button:active') && !force) return; drawn = now;
    const was = win.querySelector('.sh-list'), top = was && was.dataset.k === kind ? was.scrollTop : 0;
    win.innerHTML = `<div class="sh-in"><header><h2>Shop</h2><span class="sh-have"><img src="${pic('coin')}" alt=""><b>${num(gold)}</b></span><button type="button" class="sh-x" data-shut>Done</button></header>
      <nav role="tablist">${KINDS.map(([k, n]) => `<button type="button" role="tab" aria-selected="${k === kind}" data-k="${k}">${n}</button>`).join('')}</nav>
      <main><div class="sh-list" data-k="${kind}">${rows.map(([n, l]) => `${n ? `<h4>${n}</h4>` : ''}<div class="sh-grid">${l.map((i) => tile(i, i)).join('')}</div>`).join('')}</div><aside>${details(pick)}</aside></main>
      <footer><small>Your Items</small>${Array.from({ length: SLOTS }, (_, n) => (bag[n] == null ? '<i></i>' : `<button type="button" class="${ITEMS[bag[n]].kind} ${from === n ? 'on' : ''}" data-at="${n}" aria-label="${ITEMS[bag[n]].name}"><img src="${pic(ITEMS[bag[n]].id)}" alt="" draggable="false"></button>`)).join('')}</footer></div>`;
    win.querySelector('.sh-list').scrollTop = top;
  }
  function open() { if (btn.hidden || !on()) return; win.hidden = false; from = -1; if (pick < 0) pick = list().find((i) => !bag.includes(i)) ?? -1; drawn = ''; draw(true); offer(); hear('ui_tap'); }
  function close() { if (win.hidden) return; win.hidden = true; win.textContent = ''; asked = '-'; offer(); }
  const press = (b, fn) => { b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fn(e); }); b.addEventListener('click', (e) => { if (e.detail === 0) fn(e); }); };
  press(btn, open); press(ask, () => buy(+ask.dataset.i)); for (const ev of ['pointerdown', 'touchmove', 'wheel']) win.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  win.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) { if (e.target === win) close(); return; } const d = b.dataset; if ('shut' in d) { close(); return; }
    if (d.k) { kind = d.k; hear('ui_tap'); } else if (d.i) { pick = +d.i; from = -1; hear('ui_tap'); } else if (d.at) { from = +d.at; pick = bag[from]; hear('ui_tap'); } else if (d.buy) buy(+d.buy); else if (d.sell) sell(+d.sell); draw(true);
  });
  addEventListener('keydown', (e) => { if (e.target instanceof HTMLInputElement || e.repeat) return; if (e.key === 'Escape' && !win.hidden) { e.preventDefault(); e.stopPropagation(); close(); } else if ((e.key === 'b' || e.key === 'B') && on()) { if (win.hidden) open(); else close(); } }, true);
  // ---------------------------------------------------------------- what the bag does here
  const inspired = (k) => (k === me ? spells.is('inspire') : !!(spells.bits(k) & 1));
  return {
    take, open, close, isOpen: () => !win.hidden, buy, sell, has, stats: () => mine, pace: () => 1 + mine.move / 100, soon: () => 1 - mine.cd / 100, mana: () => mine.mana, regen: () => mine.regen,
    // how fast somebody's basic attacks go, beside their own speed; `cold`: an enemy with a Winter Plate stands close to this player (the server slows the AI players)
    haste: (k = me) => (1 + sum(bagOf(k)).spd / 100) * (inspired(k) ? 1 + tune('spell.inspire.power', 70) / 100 : 1) * (k === me && chillT > 0 ? 1 - most('winter', 'slow', 0.9) : 1),
    // a blow of this player's on what the server doesn't work out with the bag: titans, stairs, the fountain; and the health it gives back
    harder: (kind) => stronger(P.c.id, kind, mine.atk, mine.mag) * grown(kind, ranks()) * (has('orb') ? 1 + (kitOf(P.c.id, kind).magic / 100) * fx('orb', 'all') / 100 : 1), steals: (d, kind) => { if (!kind && d > 0) mend((d * mine.steal) / 100 + (spells.is('inspire') ? spells.n('inspire', 'heal') : 0)); },
    // a blow on this player: their items' health (every blow is less of the whole), their defense against titans and the like, the shield first of all
    frail: (t, k = me) => t / (1 + (sum(bagOf(k)).hp * t) / 100), armour: () => 100 / (100 + mine.def),
    absorb(d) { hurtT = 0; if (!shield || shield.left <= 0) return d; const a = Math.min(d, shield.has); shield.has -= a; if (shield.has <= 0) shield = null; return d - a; },
    cover(n, secs) { shield = { has: n, left: secs }; }, covered: () => !!shield, tough: () => (has('tough') ? 1 - most('tough', 'short') : 1), 
    // is this one critical (static/draft-kits.js)? then so many times as hard
    lucky: (kind) => (Math.random() * 100 < chanceOf(P.c.id, kind, mine.crit) ? critHit(kind, has('fury') ? fx('fury', 'harder') : 0) : 1),
    step(dt) {
      hurtT += dt; if (shield && (shield.left -= dt) <= 0) shield = null; phoenix = Math.max(0, phoenix - dt); if (btn.hidden) return; if (!on()) { close(); return; }
      if (P.down) return; if (has('giant') && hurtT > fx('giant', 'after') && P.hp > 0 && P.hp < 100) P.hp = Math.min(100, P.hp + fx('giant', 'heals') * dt);
      if (has('phoenix') && phoenix <= 0 && P.hp > 0 && P.hp < fx('phoenix', 'below')) { phoenix = fx('phoenix', 'each'); shield = { has: fx('phoenix', 'shield'), left: fx('phoenix', 'secs') }; hear('power_ready', { vol: 0.8 }); }
      if (has('spring') && (springT += dt) >= fx('spring', 'each')) { springT = 0; P.mp = Math.min(1, P.mp + fx('spring', 'gives') / 100); } chillT = Math.max(0, chillT - dt); const near = fx('winter', 'near'); if (foes().some(([k, m]) => m < near && has('winter', bagOf(k)))) chillT = 0.2;
    },
    info: () => ({ gold, bag: bag.map((i) => ITEMS[i].id), shield, all: [...all], next: next() }),
  };
}
