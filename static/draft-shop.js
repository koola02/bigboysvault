// The shop, as this player sees and feels it (the owner, 14 Dec 2026: "Items shop would be right below the menu button / Gold coins display right below the personal scores"). The server keeps the gold and everybody's
// bag, and works out every blow between players and on creeps with them (src/draft_shop.rs); what there is to buy: static/draft-items.js. Here: the gold and what has just given some, the window, and what the bag does
// that only this player's own game can: moving, attack speed, shorter waits, mana, more health, titans' blows, and the passives that are a matter of time. Open anywhere, as Mobile Legends' shop is.
import { ITEMS, SLOTS, BACK, BEST } from '/static/draft-items.js?v=204';
import { tune, onTune } from '/static/draft-tune.js?v=201';
import { kitOf, stronger, chanceOf, critHit, grown } from '/static/draft-kits.js?v=202';
const V = 1, NONE = { atk: 0, mag: 0, spd: 0, def: 0, mdef: 0, hp: 0, move: 0, mana: 0, regen: 0, cd: 0, steal: 0, crit: 0, vamp: 0 };
export const pic = (id) => `/static/draft-shop/${id}.webp?v=${V}`;
export const STAT = { atk: ['Physical Damage', '%'], mag: ['Magic Damage', '%'], spd: ['Attack Speed', '%'], crit: ['Critical Chance', '%'], def: ['Defense', ''], mdef: ['Magic Defense', ''], hp: ['Health', ''], move: ['Movement Speed', '%'], mana: ['Mana', ''], regen: ['Mana Back In 5 Seconds', ''], cd: ['Shorter Waits', '%'], steal: ['Health Back From Basic Hits', '%'], vamp: ['Health Back From Skills', '%'] };
const KINDS = [['best', 'Best For You'], ['attack', 'Attack'], ['magic', 'Magic'], ['defense', 'Defense'], ['mana', 'Mana'], ['boots', 'Boots'], ['charm', 'Charms'], ['against', 'Against Them']];
const WHY = ['Kill', 'Shadow', 'Titan', 'Tower Destroyed', 'Kill', 'Creep', 'Sold', 'Creep Nearby', 'Assist', 'Comeback Gold'], of = (id) => ITEMS.findIndex((i) => i.id === id), num = (n) => Math.floor(n).toLocaleString('en-US');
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
// (the owner, 18 Dec 2026, "Shop: 1, 3": no upgraded item twice, one of a family that saves at the last moment or grows, and one charm beside the six, on finished boots. The same rule as the server's)
const many = (b, f) => b.filter((i) => f(ITEMS[i])).length, charmed = (i) => ITEMS[i].kind === 'charm', full3 = (x) => x.kind === 'boots' && x.tier === 3;
export const fits = (b) => b.length - many(b, (x) => x.kind === 'charm') <= SLOTS && many(b, (x) => x.kind === 'charm') <= Math.min(1, many(b, full3)) && many(b, (x) => x.kind === 'boots') <= 1 && many(b, (x) => x.group === 'lifeline') <= 1 && many(b, (x) => x.group === 'glory') <= 1 && b.every((i, n) => ITEMS[i].tier < 2 || b.indexOf(i) === n);
export function sum(bag, soul = 0) { const s = { ...NONE }; for (const i of bag) for (const k in gives[i]) s[k] += gives[i][k]; s.cd = Math.min(40, s.cd); if (soul > 0) { s.mag += soul; if (bag.includes(of('glory')) && soul >= fx('glory', 'at')) s.move += fx('glory', 'fast'); } return s; }
// what this player buys as each character, if they have put a list of their own together (the lobby's "Edit Build"): kept on this device
const BUILD = 'draftBuild', builds = () => { try { return JSON.parse(localStorage.getItem(BUILD)) || {}; } catch (_) { return {}; } };
export const buildOf = (id) => { const l = builds()[id]; return Array.isArray(l) && l.length && l.every((x) => of(x) >= 0) && fits(l.map(of)) ? l : null; };
export function keepBuild(id, l) { const b = builds(); if (l && l.length) b[id] = l; else delete b[id]; try { localStorage.setItem(BUILD, JSON.stringify(b)); } catch (_) { /* private browsing */ } }
export const listOf = (id) => buildOf(id) || BEST[id] || BEST.kaede;

// `foes`: where everybody on the other side is, [k, metres away]; `spells`: the battle spells (static/draft-spells.js), which have their say in the same sums
// `dash(metres)`: the player that far the way they move, if there is room: gives back which way; `show(id)`: how a charm looks as it is used; `team()`: everybody, [{k, name, c, foe}]; `can()`: free to do something
export function createShop({ root, P, on, act, hear, foes, spells, mend, who, ranks = () => null, spellBtn = null, can = () => true, dash = () => null, show = () => {}, team = () => [], level = () => 1 }) {
  const el = (tag, cls, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
  // (the owner, 15 Dec 2026: "Upper right corner gold coins - which is clickable and will show item shop")
  const btn = el('button', 'sh-gold', `<img src="${pic('coin')}" alt="" draggable="false"><b>0</b>`), purse = btn, news = el('div', 'sh-news'), win = el('div', 'sh'), ask = el('button', 'sh-ask');
  btn.type = ask.type = 'button'; btn.id = 'dgShop'; btn.setAttribute('aria-haspopup', 'dialog');  win.setAttribute('role', 'dialog'); win.setAttribute('aria-label', 'Shop');
  for (const e of [btn, news, ask, win]) { e.hidden = true; root.append(e); }
  let all = new Map(), me = 0, gold = 0, bag = [], mine = { ...NONE }, seen = null, kind = 'best', pick = -1, from = -1, saw = '', asked = '', shield = null, hurtT = 99, springT = 0, kept = null, phoenix = 0, chillT = 0, drawn = '', soul = 0, cut = new Map(), worth = new Map(), charms = new Map(), undoTill = 0, ended = null, left = 0, at = Date.now(), gold2 = 0, windy = 0, lastT = 0;
  const has = (id, b = bag) => b.includes(of(id)), bagOf = (k) => (k === me ? bag : all.get(k) || []);
  onTune(() => { mine = sum(bag, soul); drawn = ''; asked = '-'; draw(); });
  // ---------------------------------------------------------------- the news from the server
  function take(n, k) {
    if (!n) { if (!btn.hidden) { close(); all = new Map(); gold = 0; bag = []; mine = { ...NONE }; seen = ended = null; shield = null; soul = left = gold2 = windy = undoTill = 0; cut = new Map(); worth = new Map(); charms = new Map(); asked = saw = ''; charmBtn.hidden = true; for (const e of [btn, news, ask]) e.hidden = true; news.textContent = ''; } return; }
    me = k; if (btn.hidden) { btn.hidden = false; if (!kept) kept = ITEMS.map((x) => Object.assign(new Image(), { src: pic(x.id) })); } all = new Map(n.all); const b = all.get(me) || []; const so = n.soul || 0; if (b.join() !== bag.join() || so !== soul) { bag = b; soul = so; mine = sum(bag, soul); }
    cut = new Map(n.cut || []); worth = new Map(n.bo || []); charms = new Map(n.ch || []); undoTill = n.un > 0 ? performance.now() + n.un * 1000 : 0; if (charms.has(me) && left < charms.get(me) - 2) left = charms.get(me);
    { const l = n.sd || [], top = l.length ? l[l.length - 1][0] : 0; if (ended == null) ended = top; for (const [id, by, whom, g] of l) if (id > ended) fallen1(by, whom, g); ended = Math.max(ended, top); }
    if (Math.floor(n.g) !== gold || purse.lastChild.textContent === '') { gold = Math.floor(n.g); purse.lastChild.textContent = num(gold); btn.setAttribute('aria-label', `${num(gold)} Gold. Open The Shop`); }
    const last = n.gains.length ? n.gains[n.gains.length - 1][0] : 0; if (seen == null) seen = last; for (const [id, why, g] of n.gains) if (id > seen) say(why, g); seen = Math.max(seen, last); draw(); offer();
  }
  // somebody's streak is over: for everybody to see (the owner, 18 Dec 2026, "Mechanics: 1")
  const banner = el('div', 'sh-down'); banner.hidden = true; banner.setAttribute('role', 'status'); root.append(banner); let bannerT = 0;
  function fallen1(by, whom, g) { const n = (k) => { const q = team().find((x) => x.k === k); return k === me ? 'You' : (q && q.name) || 'A Player'; }; banner.innerHTML = `<b>Shutdown!</b><span></span><i><img src="${pic('coin')}" alt="">+${num(g)}</i>`; banner.children[1].textContent = `${n(by)} Stopped ${n(whom)}`; banner.hidden = false; banner.classList.remove('in'); void banner.offsetWidth; banner.classList.add('in'); clearTimeout(bannerT); bannerT = setTimeout(() => { banner.hidden = true; }, 3200); hear('power_ready', { vol: 0.9, rate: 0.75 }); }
  function say(why, g) {
    const p = el('p', why === 0 || why === 2 ? 'big' : ''); p.textContent = `+${g} ${WHY[why] || ''}`; news.hidden = false; news.prepend(p); while (news.children.length > 3) news.lastChild.remove(); setTimeout(() => { p.remove(); if (!news.children.length) news.hidden = true; }, 2400); hear('ui_tap', { vol: 0.5, rate: 1.7 });
    if (why === 5 && has('demon')) P.mp = Math.min(1, P.mp + fx('demon', 'gives') / 100);
  }
  // ---------------------------------------------------------------- the next thing on the list that can be bought: one tap, without the window, as those games have it
  const list = () => listOf(who()).map(of);
  // the big thing on the list they are on their way to, and how much of it is there already (what its pieces cost, and the gold)
  const goal = () => { const i = list().find((x) => !bag.includes(x) && fits([...price(bag, x)[1]])); if (i === undefined) return null; const all = cost(i), pay = price(bag, i)[0]; return { i, k: Math.max(0, Math.min(1, (all - pay + Math.min(gold, pay)) / all)) }; };
  function next() { for (const i of list()) { if (bag.includes(i) || (ITEMS[i].kind === 'boots' && bag.some((b) => ITEMS[b].kind === 'boots' && ITEMS[b].tier === 3))) continue; const parts = [i], walk = (n, b) => { for (const f of ITEMS[n].from) { const x = of(f), at = b.indexOf(x); if (at >= 0) b.splice(at, 1); else { parts.push(x); walk(x, b); } } }; walk(i, [...bag]); return parts.sort((a, b) => cost(b) - cost(a)).find((x) => { const [pay, b] = price(bag, x); return pay <= gold && fits(b); }) ?? -1; } return -1; }
  function offer() { const i = win.hidden && on() ? next() : -1, g = i < 0 ? null : goal(), t = i < 0 ? '' : `${i}|${g ? `${g.i}|${Math.round(g.k * 20)}` : ''}`; if (t === asked) return; asked = t; ask.hidden = i < 0; if (i >= 0) { ask.dataset.i = i; ask.innerHTML = `<img src="${pic(ITEMS[i].id)}" alt="" draggable="false"><span>${num(price(bag, i)[0])}</span>${g && g.i !== i ? `<i class="sh-goal" style="--p:${g.k.toFixed(2)}"><img src="${pic(ITEMS[g.i].id)}" alt="" draggable="false"></i>` : ''}`; ask.setAttribute('aria-label', `Buy ${ITEMS[i].name}${g && g.i !== i ? `, A Part Of ${ITEMS[g.i].name}, ${Math.round(g.k * 100)}% There` : ''}`); } }
  function buy(i) { const [pay, b] = price(bag, i); if (pay > gold || !fits(b)) { hear('ui_tap', { vol: 0.6, rate: 0.6 }); return; } gold -= pay; bag = b; all.set(me, b); mine = sum(b, soul); from = -1; undoTill = performance.now() + tune('gold.undo', 10) * 1000; purse.lastChild.textContent = num(gold); act({ do: 'buy', n: i }); hear('power_ready', { vol: 0.6, rate: 1.4 }); asked = '-'; draw(); offer(); }
  function sell(at) { if (at < 0 || at >= bag.length) return; act({ do: 'sell', n: at }); bag = bag.filter((_, i) => i !== at); if (!fits(bag)) bag = bag.filter((i) => !charmed(i)); all.set(me, bag); mine = sum(bag, soul); from = -1; undoTill = 0; hear('ui_tap', { vol: 0.8, rate: 1.2 }); draw(); }
  function undo() { if (performance.now() > undoTill) return; undoTill = 0; act({ do: 'undo' }); hear('ui_tap', { vol: 0.8, rate: 0.8 }); asked = '-'; draw(true); }
  // ---------------------------------------------------------------- the charm on the boots: one button, over the battle spell's (the owner, 18 Dec 2026, "Shop: 1")
  const charmBtn = el('button', 'dg-b dg-charm', '<img class="dg-art" alt="" draggable="false"><span class="dg-wait" hidden></span><small class="dg-cap"></small>'); charmBtn.type = 'button'; charmBtn.hidden = true; if (spellBtn) spellBtn.after(charmBtn); else root.append(charmBtn);
  const charmOf = (b) => { const i = b.find(charmed); return i === undefined ? '' : ITEMS[i].id; }, kinder = (b) => (b.includes(of('shepherd')) ? 1 + fx('shepherd', 'more') / 100 : 1);
  function useCharm() {
    const id = charmOf(bag); if (!id || charmBtn.hidden) return; if (left > 0 || !can() || gold2 > 0) { hear('ui_tap', { vol: 0.6, rate: 0.6 }); return; } let way = null;
    if (id === 'rush' && !(way = dash(fx(id, 'far')))) { hear('ui_tap', { vol: 0.6, rate: 0.6 }); return; }
    if (id === 'hourglass') gold2 = fx(id, 'secs'); else if (id === 'wind') windy = fx(id, 'secs'); else if (id === 'link') shield = { has: (fx(id, 'shield') + fx(id, 'more') * Math.max(0, level() - 1)) * kinder(bag), left: fx(id, 'secs') };
    left = fx(id, 'wait'); at = Date.now(); act({ do: 'charm', x: way ? +way[0].toFixed(3) : 0, y: way ? +way[1].toFixed(3) : 0 }); show(id); hear('power_charge', { vol: 0.9, rate: { hourglass: 0.7, wind: 1.5, repel: 0.9, frostnova: 1.2, link: 1.35, rush: 1.6 }[id] || 1 });
  }
  function stepCharm(dt) {
    const t = Date.now(); if (left > 0) left = Math.max(0, left - (t - at) / 1000); at = t; gold2 = P.down ? 0 : Math.max(0, gold2 - dt); windy = P.down ? 0 : Math.max(0, windy - dt);
    const id = on() ? charmOf(bag) : ''; if (charmBtn.hidden === !!id) charmBtn.hidden = !id; if (!id) { charmBtn.was = ''; return; } if (charmBtn.was !== id) { charmBtn.was = id; const x = ITEMS[of(id)]; charmBtn.firstChild.src = pic(id); charmBtn.setAttribute('aria-label', x.name); charmBtn.lastChild.textContent = x.name.replace(/ Charm$/, '').replace('Guardian ', ''); }
    const s = Math.ceil(left), w = charmBtn.children[1]; charmBtn.classList.toggle('wait', s > 0); charmBtn.classList.toggle('lit', gold2 > 0 || windy > 0); w.hidden = s <= 0; if (s > 0) { w.style.setProperty('--p', (1 - left / Math.max(0.1, fx(id, 'wait'))).toFixed(3)); if (w.textContent !== String(s)) w.textContent = s; }
  }
  // ---------------------------------------------------------------- what is good against those on the other side (the owner, "Shop: 5"): what they heal, how often they hit critically, how much of their harm is magic
  function against() {
    const l = team().filter((q) => q.foe), out = []; if (!l.length) return out; const b = (q) => all.get(q.k) || [], s = (q) => sum(b(q)), phys = l.reduce((a, q) => a + [0, 1, 2].reduce((m, k) => m + (100 - kitOf(q.c, k).magic), 0) / 300, 0) / l.length, own = [0, 1, 2].reduce((m, k) => m + kitOf(who(), k).magic, 0) / 300;
    const heal = l.filter((q) => /^(yuna|felis)$/.test(q.c) || s(q).steal + s(q).vamp >= 10 || b(q).includes(of('giant'))), crit = l.filter((q) => chanceOf(q.c, 0, s(q).crit) >= 40), fat = l.filter((q) => s(q).hp >= 30 || q.c === 'taurion');
    const add = (id, why, names) => { if (!out.some((x) => x[0] === of(id))) out.push([of(id), why, names.map((q) => q.name).slice(0, 2).join(', ')]); };
    if (heal.length) { add(own > 0.5 ? 'plague' : 'mortal', 'They Heal A Lot', heal); add('thorn', 'They Heal A Lot', heal); } if (crit.length) add('bulwark', 'Critical Hits', crit); if (phys < 0.5) { add('guard', 'Mostly Magic Damage', l); add(own > 0.5 ? 'tough' : 'hexblade', 'Mostly Magic Damage', l); } else { add('thorn', 'Mostly Physical Damage', l); add('wind', 'Mostly Physical Damage', l); } if (fat.length) add(own > 0.5 ? 'pierce' : 'relentless', 'Much Health', fat); return out.slice(0, 8);
  }
  // ---------------------------------------------------------------- the window
  const tile = (i, at) => { const t = ITEMS[i], [pay, b] = price(bag, i), got = bag.includes(i); return `<button type="button" class="sh-it ${t.kind} ${at === pick ? 'on' : ''} ${pay <= gold && fits(b) ? '' : 'off'} ${got ? 'got' : ''}" data-i="${i}" aria-label="${t.name}, ${num(pay)} Gold"><img src="${pic(t.id)}" alt="" loading="lazy" draggable="false"><span>${t.name}</span><b>${num(pay)}</b></button>`; };
  const back = () => Math.min(100, Math.max(0, tune('gold.back', BACK)));
  function details(i) {
    if (i < 0) return '<p class="sh-tip">Tap An Item To See What It Does</p>'; const t = ITEMS[i], [pay, b] = price(bag, i), ok = fits(b), into = ITEMS.map((x, n) => (x.from.includes(t.id) ? n : -1)).filter((n) => n >= 0), mini = (n) => `<button type="button" class="${bag.includes(n) ? 'got' : ''}" data-i="${n}" aria-label="${ITEMS[n].name}"><img src="${pic(ITEMS[n].id)}" alt="" draggable="false"></button>`;
    return `<div class="sh-top ${t.kind}"><img src="${pic(t.id)}" alt="" draggable="false"><div><h3>${t.name}</h3><small>${num(cost(i))} Gold</small></div></div>
      ${t.beats ? `<p class="sh-beats">Good Against: <b>${t.beats}</b></p>` : ''}<ul>${Object.entries(gives[i]).map(([k, v]) => `<li><b>+${v}${STAT[k][1]}</b> ${STAT[k][0]}</li>`).join('')}</ul>${t.does ? `<p>${says(t)}</p>` : ''}${t.kind === 'charm' ? `<p>Ready Again After <b>${Math.round(fx(t.id, 'wait'))}</b> Seconds. Goes On Finished Boots, Beside Your Six Items</p>` : ''}${t.id === 'lantern' || t.id === 'glory' ? `<p>Gathered So Far: <b>+${soul}%</b></p>` : ''}
      <div class="sh-ways">${t.from.length ? `<div class="sh-way"><small>Upgrade From</small><span>${t.from.map((f) => mini(of(f))).join('')}</span></div>` : ''}${into.length ? `<div class="sh-way"><small>Upgrades Into</small><span>${into.map(mini).join('')}</span></div>` : ''}</div>
      ${from >= 0 ? `<button type="button" class="sh-go sell" data-sell="${from}">Sell For ${num((cost(i) * back()) / 100)}</button>` : `<button type="button" class="sh-go ${pay <= gold && ok ? '' : 'off'}" data-buy="${i}">${!ok ? (t.kind === 'boots' && many(bag, (x) => x.kind === 'boots') ? 'You Already Have Boots' : bag.includes(i) ? 'You Already Have This' : t.kind === 'charm' ? (bag.some(charmed) ? 'You Already Have A Charm' : 'Finished Boots Come First') : t.group && t.group !== 'wound' && many(bag, (x) => x.group === t.group) ? 'Only One Of This Kind' : 'Your Bag Is Full') : pay > gold ? `${num(pay - gold)} More Gold Needed` : `Buy For ${num(pay)}`}</button>`}`;
  }
  function draw(force) {
    if (win.hidden) return; const ans = kind === 'against' ? against() : [], rows = kind === 'against' ? [['', ans.map((x) => x[0])]] : kind === 'best' ? [['', list()]] : [['Start With', 1], ['Upgrade To', 2], ['Strongest', 3]].map(([n, t]) => [n, ITEMS.map((x, i) => (x.kind === kind && x.tier === t ? i : -1)).filter((i) => i >= 0)]).filter((r) => r[1].length);
    const back1 = performance.now() < undoTill, now = JSON.stringify([kind, pick, from, bag, back1, soul, ans, rows.map((r) => r[1].map((i) => { const [p, b] = price(bag, i); return [p, p <= gold && fits(b)]; })), pick >= 0 && price(bag, pick)[0] > gold ? gold : 0]); win.querySelector('.sh-have b') && (win.querySelector('.sh-have b').textContent = num(gold)); if (now === drawn && !force) return; if (win.querySelector('button:active') && !force) return; drawn = now;
    const was = win.querySelector('.sh-list'), top = was && was.dataset.k === kind ? was.scrollTop : 0;
    win.innerHTML = `<div class="sh-in"><header><h2>Shop</h2><span class="sh-have"><img src="${pic('coin')}" alt=""><b>${num(gold)}</b></span><button type="button" class="sh-x" data-shut>Done</button></header>
      <nav role="tablist">${KINDS.map(([k, n]) => `<button type="button" role="tab" aria-selected="${k === kind}" data-k="${k}">${n}</button>`).join('')}</nav>
      <main><div class="sh-list" data-k="${kind}">${rows.map(([n, l]) => `${n ? `<h4>${n}</h4>` : ''}<div class="sh-grid">${l.map((i) => tile(i, i)).join('')}</div>`).join('')}${kind === 'against' ? (ans.length ? `<ul class="sh-ans">${ans.map(([i, why, n]) => `<li><img src="${pic(ITEMS[i].id)}" alt=""><b>${why}</b><span></span></li>`).join('')}</ul>` : '<p class="sh-tip">No Enemies Here Yet</p>') : ''}</div><aside>${details(pick)}</aside></main>
      <footer><small>Your Items</small>${[...bag.map((i, n) => [i, n]).filter((x) => !charmed(x[0])), ...Array(SLOTS).fill(null)].slice(0, SLOTS).concat([bag.map((i, n) => [i, n]).find((x) => charmed(x[0])) || null]).map((x, at) => [x, at]).map(([x, at]) => [x ? x[1] : -1, at]).map(([n, at]) => (n < 0 ? `<i${at === SLOTS ? ' class="sh-ch" title="Charm"' : ''}></i>` : `<button type="button" class="${ITEMS[bag[n]].kind} ${from === n ? 'on' : ''}" data-at="${n}" aria-label="${ITEMS[bag[n]].name}"><img src="${pic(ITEMS[bag[n]].id)}" alt="" draggable="false"></button>`)).join('')}${back1 ? '<button type="button" class="sh-undo" data-undo>Undo Last Buy</button>' : ''}</footer></div>`; if (kind === 'against') win.querySelectorAll('.sh-ans span').forEach((e, i) => { e.textContent = ans[i][2]; });
    win.querySelector('.sh-list').scrollTop = top;
  }
  function open() { if (btn.hidden || !on()) return; win.hidden = false; from = -1; if (pick < 0) pick = list().find((i) => !bag.includes(i)) ?? -1; drawn = ''; draw(true); offer(); hear('ui_tap'); }
  function close() { if (win.hidden) return; win.hidden = true; win.textContent = ''; asked = '-'; offer(); }
  const press = (b, fn) => { b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fn(e); }); b.addEventListener('click', (e) => { if (e.detail === 0) fn(e); }); };
  press(btn, open); press(charmBtn, useCharm); charmBtn.addEventListener('contextmenu', (e) => e.preventDefault()); press(ask, () => buy(+ask.dataset.i)); for (const ev of ['pointerdown', 'touchmove', 'wheel']) win.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  win.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) { if (e.target === win) close(); return; } const d = b.dataset; if ('shut' in d) { close(); return; } if ('undo' in d) { undo(); return; }
    if (d.k) { kind = d.k; hear('ui_tap'); } else if (d.i) { pick = +d.i; from = -1; hear('ui_tap'); } else if (d.at) { from = +d.at; pick = bag[from]; hear('ui_tap'); } else if (d.buy) buy(+d.buy); else if (d.sell) sell(+d.sell); draw(true);
  });
  addEventListener('keydown', (e) => { if (e.target instanceof HTMLInputElement || e.repeat) return; if (e.key === 'Escape' && !win.hidden) { e.preventDefault(); e.stopPropagation(); close(); } else if ((e.key === 'b' || e.key === 'B') && on()) { if (win.hidden) open(); else close(); } else if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && on() && !charmBtn.hidden) useCharm(); }, true);
  // ---------------------------------------------------------------- what the bag does here
  const inspired = (k) => (k === me ? spells.is('inspire') : !!(spells.bits(k) & 1));
  return {
    take, open, close, isOpen: () => !win.hidden, buy, sell, has, stats: () => mine, pace: () => 1 + mine.move / 100, soon: () => 1 - mine.cd / 100, mana: () => mine.mana, regen: () => mine.regen,
    // how fast somebody's basic attacks go, beside their own speed; `cold`: an enemy with a Winter Plate stands close to this player (the server slows the AI players)
    haste: (k = me) => (1 + sum(bagOf(k)).spd / 100) * (inspired(k) ? 1 + tune('spell.inspire.power', 70) / 100 : 1) * (k === me && chillT > 0 ? 1 - most('winter', 'slow', 0.9) : 1),
    // a blow of this player's on what the server doesn't work out with the bag: titans, stairs, the fountain; and the health it gives back
    harder: (kind) => stronger(P.c.id, kind, mine.atk, mine.mag) * grown(kind, ranks()) * (has('orb') ? 1 + (kitOf(P.c.id, kind).magic / 100) * fx('orb', 'all') / 100 : 1), steals: (d, kind) => { if (kind && d > 0 && mine.vamp > 0) mend((d * mine.vamp) / 100); if (!kind && d > 0) mend((d * mine.steal) / 100 + (spells.is('inspire') ? spells.n('inspire', 'heal') : 0)); },
    // a blow on this player: their items' health (every blow is less of the whole), their defense against titans and the like, the shield first of all
    frail: (t, k = me) => t / (1 + (sum(bagOf(k)).hp * t) / 100), armour: () => 100 / (100 + mine.def),
    absorb(d) { if (gold2 > 0) return 0; hurtT = 0; if (!shield || shield.left <= 0) return d; const a = Math.min(d, shield.has); shield.has -= a; if (shield.has <= 0) shield = null; return d - a; },
    cover(n, secs) { shield = { has: n, left: secs }; }, covered: () => !!shield, tough: () => (has('tough') ? 1 - most('tough', 'short') : 1), 
    // is this one critical (static/draft-kits.js)? then so many times as hard
    lucky: (kind) => (Math.random() * 100 < chanceOf(P.c.id, kind, mine.crit) ? critHit(kind, has('fury') ? fx('fury', 'harder') : 0) : 1),
    // frozen in gold: nothing hurts or holds them, and they can do nothing; `bits`: what the others are told of it (64 gold, 128 wind); how much of a heal comes through with a wound; whose healing is cut, and what each is worth to whoever stops them
    frozen: () => gold2, bits: () => (gold2 > 0 ? 64 : 0) | (windy > 0 ? 128 : 0), heals: (d) => d * (1 - (cut.get(me) || 0)), wounded: (k = me) => cut.get(k) || 0, worth: (k) => worth.get(k) || 0, kindly: (k) => kinder(bagOf(k)), useCharm, undo, bagOf: (k) => bagOf(k).map((i) => ITEMS[i]), charmWait: (k) => (k === me ? Math.ceil(left) : charms.get(k) || 0), again() { left = gold2 = windy = 0; },
    step(dt) {
      stepCharm(dt); hurtT += dt; if (shield && (shield.left -= dt) <= 0) shield = null; phoenix = Math.max(0, phoenix - dt); if (btn.hidden) return; if (!on()) { close(); return; }
      if (P.down) return; if (has('giant') && hurtT > fx('giant', 'after') && P.hp > 0 && P.hp < 100) P.hp = Math.min(100, P.hp + fx('giant', 'heals') * dt * (1 - (cut.get(me) || 0)));
      if (has('phoenix') && phoenix <= 0 && P.hp > 0 && P.hp < fx('phoenix', 'below')) { phoenix = fx('phoenix', 'each'); shield = { has: fx('phoenix', 'shield'), left: fx('phoenix', 'secs') }; hear('power_ready', { vol: 0.8 }); }
      if (has('spring') && (springT += dt) >= fx('spring', 'each')) { springT = 0; P.mp = Math.min(1, P.mp + fx('spring', 'gives') / 100); } chillT = Math.max(0, chillT - dt); const near = fx('winter', 'near'); if (foes().some(([k, m]) => m < near && has('winter', bagOf(k)))) chillT = 0.2;
    },
    info: () => ({ gold, bag: bag.map((i) => ITEMS[i].id), shield, all: [...all], next: next(), soul, left, charm: charmOf(bag), undo: performance.now() < undoTill, against: against().map((x) => ITEMS[x[0]].id) }),
  };
}

// ---------------------------------------------------------------- in the lobby: what to buy as this character, in order, put together by the player (the owner, 18 Dec 2026, "Shop: 6"). Six items and a charm; kept on this device
export function editBuild({ root, id, name, hear = () => {}, done = () => {} }) {
  const box = document.createElement('div'); box.className = 'sh sh-build'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', `Build For ${name}`); let l = [...listOf(id)], look1 = l[0], note = '';
  const items = ITEMS.filter((i) => i.tier === 3), by = [['attack', 'Attack'], ['magic', 'Magic'], ['defense', 'Defense'], ['mana', 'Mana'], ['boots', 'Boots'], ['charm', 'Charms']], esc1 = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function draw() {
    const was = box.querySelector('.sh-list'), top = was ? was.scrollTop : 0, x = ITEMS[of(look1)], g = x ? Object.entries(gives[of(look1)]) : [];
    box.innerHTML = `<div class="sh-in"><header><h2>Build For ${esc1(name)}</h2><span class="sh-have"></span><button type="button" class="sh-x" data-done>Done</button></header><main><div class="sh-list">${by.map(([k, n]) => `<h4>${n}</h4><div class="sh-grid">${items.filter((i) => i.kind === k).map((i) => `<button type="button" class="sh-it ${i.kind} ${l.includes(i.id) ? 'got' : ''} ${i.id === look1 ? 'on' : ''}" data-i="${i.id}" aria-label="${i.name}"><img src="${pic(i.id)}" alt="" loading="lazy" draggable="false"><span>${i.name}</span><b>${num(cost(of(i.id)))}</b></button>`).join('')}</div>`).join('')}</div>
      <aside>${x ? `<div class="sh-top ${x.kind}"><img src="${pic(x.id)}" alt=""><div><h3>${x.name}</h3><small>${num(cost(of(x.id)))} Gold</small></div></div>${x.beats ? `<p class="sh-beats">Good Against: <b>${x.beats}</b></p>` : ''}<ul>${g.map(([k, v]) => `<li><b>+${v}${STAT[k][1]}</b> ${STAT[k][0]}</li>`).join('')}</ul>${x.does ? `<p>${says(x)}</p>` : ''}<button type="button" class="sh-go ${l.includes(x.id) ? 'sell' : ''}" data-turn="${x.id}">${l.includes(x.id) ? 'Take Out' : 'Put In'}</button>` : ''}<p class="sh-note" role="status">${note}</p></aside></main>
      <footer><small>In This Order</small>${l.map((i, n) => `<button type="button" class="${ITEMS[of(i)].kind}" data-i="${i}" aria-label="${n + 1}: ${ITEMS[of(i)].name}"><img src="${pic(i)}" alt=""></button>`).join('')}<button type="button" class="sh-undo" data-own>Use The Game's List</button></footer></div>`; box.querySelector('.sh-list').scrollTop = top;
  }
  function turn(i) {
    note = ''; if (l.includes(i)) l = l.filter((x) => x !== i); else { const x = ITEMS[of(i)]; let m = [...l]; if (x.kind === 'boots') m = m.filter((y) => ITEMS[of(y)].kind !== 'boots'); if (x.kind === 'charm') m = m.filter((y) => ITEMS[of(y)].kind !== 'charm'); if (x.kind === 'boots') m.unshift(i); else m.push(i); if (!fits(m.map(of))) { note = x.kind === 'charm' ? 'Choose Boots First' : x.group === 'lifeline' || x.group === 'glory' ? 'Only One Of This Kind' : 'Six Items At Most: Take One Out First'; hear('ui_tap', { vol: 0.6, rate: 0.6 }); draw(); return; } l = m; }
    if (!fits(l.map(of))) l = l.filter((y) => ITEMS[of(y)].kind !== 'charm'); keepBuild(id, l); hear('ui_tap'); draw();
  }
  box.addEventListener('click', (e) => { const b = e.target.closest('button'); e.stopPropagation(); if (!b) return; const d = b.dataset; if ('done' in d) { box.remove(); done(); hear('ui_tap'); } else if (d.i) { look1 = d.i; note = ''; hear('ui_tap'); draw(); } else if (d.turn) turn(d.turn); else if ('own' in d) { keepBuild(id, null); l = [...listOf(id)]; look1 = l[0]; note = "The Game's List Is Back"; hear('ui_tap'); draw(); } });
  for (const ev of ['pointerdown', 'touchmove', 'wheel']) box.addEventListener(ev, (e) => e.stopPropagation(), { passive: true }); draw(); root.append(box); return box;
}
