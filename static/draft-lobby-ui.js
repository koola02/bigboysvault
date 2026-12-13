// The lobby's windows, one at a time (release 172; the owner, 11 Dec 2026: "this should be 1 window at a time. Main first window option to select what game. Ranked locked,
// Casual, Custom > after clicking this 1v1 to 5v5 and battle royale choices will expand. Then next is a whole window for match lobby like in the picture. The players online
// will be displayed in the right and the person who create the lobby can invite them"; "Characters stay at the character tab ... characters picking is once the
// start button is clicked"; the match lobby's places after their picture 6: two sides and a VS), in the look of the owner's pictures (GPTcode/art/lobby/ref); and the public chat at
// the side of the screen. The matches themselves are kept by the server (src/draft_live.rs). Everything is measured in --u, set from the game's own shape.
// each kind of match: its name, how many a side (0: no sides), how many in all
export const MODES = { casual: ['CASUAL MATCH', 0, 10], '1v1': ['1V1', 1, 2], '2v2': ['2V2', 2, 4], '3v3': ['3V3', 3, 6], '4v4': ['4V4', 4, 8], '5v5': ['5V5', 5, 10], royale: ['BATTLE ROYALE', 0, 20] };
const I = (d, more = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" ${more}>${d}</svg>`, P_ = (d) => `<path d="${d}"/>`;
const LOCK = I('<rect x="5" y="11" width="14" height="10" rx="2"/><path class="o" d="M8 11V8a4 4 0 0 1 8 0v3"/>'), TALK = I(P_('M3 4h18v12H10l-5 4v-4H3z')), CROWN = I(P_('M3 18h18l1-11-6 4-4-7-4 7-6-4z')), GEAR = I('<circle cx="12" cy="12" r="3.400"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>', 'class="line"'), BACK = I(P_('M15 4l-8 8 8 8'), 'class="line"');
const SWAP = I(P_('M4 8h14l-4-4M20 16H6l4 4'), 'class="line"'), PAD = I('<path fill-rule="evenodd" d="M7.500 7h9A5.500 5.500 0 0 1 16.500 18c-1.500 0-2-2-3-2h-3c-1 0-1.500 2-3 2a5.500 5.500 0 0 1 0-11zM6 11v1H5v1.500h1v1h1.500v-1h1V12h-1v-1zM15.500 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2zM17.500 13a1 1 0 1 0 0 2 1 1 0 0 0 0-2z"/>'), HELM = I(P_('M12 2 5 6v8l3 3v-5l4-2 4 2v5l3-3V6z'));
// (the owner: "The pics inside the ranked casual custom boxes replace them with just symbols")
const SIGN = {
  ranked: '<svg class="sign" viewBox="0 0 64 64" aria-hidden="true"><path d="M18 8h28v6h10v6c0 8-5 13-12 14-2 5-5 8-9 9v7h8v6H21v-6h8v-7c-4-1-7-4-9-9-7-1-12-6-12-14v-6h10zm0 12h-4c0 4 2 7 4 8zm28 0v8c2-1 4-4 4-8z" fill-rule="evenodd"/></svg>',
  casual: '<svg class="sign" viewBox="0 0 64 64" aria-hidden="true"><path d="M20 18h24c10 0 16 10 17 24 0 6-8 8-12 2l-4-6H19l-4 6c-4 6-12 4-12-2 1-14 7-24 17-24zm-2 7v4h-4v4h4v4h4v-4h4v-4h-4v-4zm27 0a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm-6 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" fill-rule="evenodd"/></svg>',
  custom: '<svg class="sign" viewBox="0 0 64 64" aria-hidden="true"><g transform="translate(64 0) scale(-1 1)"><path d="M8 6l10 2 28 29 4-4 4 4-6 6 8 8-5 5-8-8-6 6-4-4 4-4L8 17z"/></g><path class="top" d="M8 6l10 2 28 29 4-4 4 4-6 6 8 8-5 5-8-8-6 6-4-4 4-4L8 17z"/></svg>',
};
const ST = { health: ['HEALTH', P_('M12 20C6 16 3 13 3 9c0-3 2-5 4.600-5C9.400 4 11 5 12 7c1-2 2.600-3 4.400-3C19 4 21 6 21 9c0 4-3 7-9 11z')], defense: ['DEFENSE', P_('M12 3l8 3v6c0 5-3.500 8-8 9.500C7.500 20 4 17 4 12V6z')], speed: ['SPEED', P_('M13 2 5 13h6l-2 9 9-13h-6z')] };
// (release 176; the owner, 11 Dec 2026: "add basic attack second attack super attack info in the lobby character menu")
const AT = { basic: ['BASIC ATTACK', P_('M20 3 9 14l-3-1-1 2 4 4 2-1-1-3L21 4z')], second: ['SECOND ATTACK', P_('M13 2 5 13h6l-2 9 9-13h-6z')], power: ['SUPER ATTACK', P_('M12 2l2.500 7.500L22 12l-7.500 2.500L12 22l-2.500-7.500L2 12l7.500-2.500z')] };
const CAMERA = I(P_('M4 7h4l1.500-2.500h5L16 7h4v12H4z') + '<circle cx="12" cy="13" r="3.400"/>', 'class="line"'), PEN = I(P_('M4 20l1-4L16 5l3 3L8 19z'), 'class="line"'), MAN = I('<circle cx="12" cy="8" r="4"/>' + P_('M4 21c0-5 3.500-7.500 8-7.500s8 2.500 8 7.500z'));
// each character's colour, as on the cards that hang in the lobby (GPTcode/3d/out/lobby/html/make.mjs)
const HUE = { kaede: '#ff9ccf', russguy: '#ff8a4c', felis: '#7dffb0', reaper: '#9a86ff', taurion: '#f5c04a', yuna: '#7fd4ff', ray: '#8fa8ff', emissary: '#e9eeff' };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function createLobbyUI({ root, CHARS, me, pickChar, go, place, stats, show, say, act, settings, hideMe }) {
  const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
  const win = el('<div class="dl" role="dialog" aria-modal="true" aria-label="Game Lobby" tabindex="-1" hidden></div>'), cover = el('<div class="dl-wait" hidden><b>LOADING</b><i></i></div>'), chat = el(`<div class="dl-chat" hidden>
    <button type="button" class="dl-chat-b" aria-expanded="false" aria-label="Public Chat">${TALK}<span>CHAT</span><em hidden></em></button>
    <div class="dl-chat-in" hidden><div class="dl-chat-top"><b>PUBLIC CHAT</b><span></span><button type="button" class="dl-x" aria-label="Close Chat">✕</button></div><div class="dl-chat-list" role="log" aria-live="polite"><p>No Messages Yet. Say Hi!</p></div>
    <form><input type="text" maxlength="160" autocomplete="off" enterkeyhint="send" placeholder="Say Something" aria-label="Your Message"><button type="submit">SEND</button></form></div></div>`), toast = el('<div class="dl-toast" role="status" hidden></div>'), asked = el('<div class="dl-ask" role="alertdialog" aria-label="Invitation" hidden></div>');
  root.append(win, chat, toast, asked, cover);
  // (the owner, 13 Dec 2026: "Game menu in the lobby should separate from the yellow menu ... at the low right above the existing button there. Then chat icon is right above the directional button on the left side") the games have a
  // button of their own, over the one that turns the camera; the yellow Menu is the player's own window (`mine`)
  const gameB = el(`<button type="button" class="dl-game-b" aria-haspopup="dialog" hidden>${PAD}<span>GAME MENU</span></button>`); (root.querySelector('.dg-btns') || root).append(gameB); gameB.addEventListener('click', () => open()); for (const ev of ['contextmenu']) gameB.addEventListener(ev, (e) => e.preventDefault());
  let screen = '', open6 = false, news = { name: '', on: 1, k: 0, game: null, asks: [], all: [] }, turning = null, dims = [0, 0], tT = 0, making = '', saw = '', look = null, ends = 0;
  const done = new Set();      // matches left behind: never gone back into
  const FIGHT = () => CHARS.filter((c) => c.model), stat = (c) => stats() && stats().STATS[c.id], role = (c) => (stat(c) ? stat(c).kind.join(' / ') : 'Fighter'), byId = (id) => CHARS.find((c) => c.id === id) || CHARS[0];
  const face = (c) => (c && c.face ? `<img src="${c.face}" alt="" draggable="false">` : '');
  function tell(t) { toast.textContent = t; toast.hidden = false; clearTimeout(tT); tT = setTimeout(() => { toast.hidden = true; }, 2200); }
  const game = () => (news.game && !done.has(news.game.n) ? news.game : null);
  const corners = '<i class="c1"></i><i class="c2"></i><i class="c3"></i><i class="c4"></i>', panel = (cls, title, inner) => `<section class="dl-p ${cls}">${corners}<h2>${title}</h2>${inner}</section>`;

  const tabs = (on) => `<header class="dl-h"><nav class="dl-tabs" role="tablist"><button type="button" role="tab" aria-selected="${on === 'games'}" data-tab="games">${PAD}GAMES</button><button type="button" role="tab" aria-selected="${on === 'chars'}" data-tab="chars">${HELM}CHARACTERS</button></nav><span class="sp"></span><span class="dl-live">${news.on} ONLINE</span><button type="button" class="dl-i" data-settings aria-label="Settings">${GEAR}</button><button type="button" class="dl-i" data-close aria-label="Close">✕</button></header>`;
  // ---------------------------------------------------------------- the yellow Menu: who I am in the game ("show their profile pic | upload a photo, in game name | edit, id number, characters and skin own way below")
  let prof = null, naming = false, busy = '', wrong = '', typed = null;
  const URL_ = '/arcade/draft-game/profile';
  async function know() { try { const r = await fetch(URL_); if (r.ok) { prof = await r.json(); if (screen === 'mine' && !naming) draw(); } } catch (_) { /* it asks again when the window is opened */ } }
  async function change(body, what) {
    busy = what; wrong = ''; draw(); let j = null; try { const r = await fetch(URL_, { method: 'POST', body }); j = await r.json().catch(() => null); if (r.ok && j && j.ok) { prof = j; naming = false; typed = null; tell(what === 'name' ? 'Name Saved' : 'Photo Saved'); } else wrong = (j && j.error) || 'That Didn\'t Work. Try Again'; } catch (_) { wrong = 'No Connection. Try Again'; }
    busy = ''; if (screen === 'mine') { draw(); if (naming) { const q = win.querySelector('.dl-nm input'); if (q) q.focus({ preventScroll: true }); } }
  }
  // a photo is made small and square here already, whatever the phone gives (so a big one is sent in a moment)
  async function photo(file) {
    let out = file; try { const u = URL.createObjectURL(file), im = new Image(); await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = u; }); const s = Math.min(im.naturalWidth, im.naturalHeight), z = Math.min(640, s), c = document.createElement('canvas'); c.width = c.height = z; c.getContext('2d').drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, z, z); URL.revokeObjectURL(u); out = (await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.9))) || file; } catch (_) { /* sent as it is: the server looks at it */ }
    const f = new FormData(); f.append('photo', out, 'photo.jpg'); change(f, 'photo');
  }
  function mine() {
    const p = prof || { name: news.name || '', pic: '', id: '' }, l = FIGHT();
    return `<header class="dl-h"><h1>PROFILE</h1><span class="sp"></span><span class="dl-live">${news.on} ONLINE</span><button type="button" class="dl-i" data-settings aria-label="Settings">${GEAR}</button><button type="button" class="dl-i" data-close aria-label="Close">✕</button></header>
    <main class="dl-mine"><section class="dl-me">
      <div class="dl-pic"><button type="button" data-photo aria-label="Upload A Photo">${p.pic ? `<img src="${esc(p.pic)}" alt="" draggable="false">` : MAN}${busy === 'photo' ? '<u></u>' : ''}</button><button type="button" class="dl-teal" data-photo ${busy ? 'disabled' : ''}>${CAMERA}${busy === 'photo' ? 'UPLOADING' : p.own ? 'CHANGE PHOTO' : 'UPLOAD PHOTO'}</button><input type="file" accept="image/*" hidden></div>
      <div class="dl-id"><small>IN-GAME NAME</small>${naming ? `<form class="dl-nm"><input type="text" maxlength="16" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done" aria-label="In-Game Name" value="${esc(typed == null ? p.name : typed)}"><button type="submit" class="dl-teal" ${busy ? 'disabled' : ''}>${busy === 'name' ? 'SAVING' : 'SAVE'}</button><button type="button" data-unname>CANCEL</button></form>` : `<div class="dl-nm"><b>${esc(p.name || '...')}</b><button type="button" class="dl-teal" data-name ${prof ? '' : 'disabled'}>${PEN}EDIT</button></div>`}<p class="dl-bad" role="alert">${esc(wrong)}</p><small>ID NUMBER</small><b class="dl-no">${esc(p.id || '...')}</b></div></section>
      <section class="dl-own"><h3>CHARACTERS <em>${l.length}</em></h3><div class="dl-cells">${l.map((x) => `<button type="button" class="${x === me() ? 'on' : ''}" data-own="${esc(x.id)}">${face(x)}<span>${esc(x.name.toUpperCase())}</span></button>`).join('')}</div></section>
      <section class="dl-own"><h3>SKINS <em>0</em></h3><p>No Skins Yet. The Ones You Get Show Here.</p></section></main>`;
  }
  // ---------------------------------------------------------------- the first window: which game
  function games() {
    const six = Object.keys(MODES).filter((m) => m !== 'casual').map((m) => `<button type="button" data-make="${m}">${MODES[m][0]}</button>`).join('');
    return `${tabs('games')}
    <main class="dl-games ${open6 ? 'six' : ''}">
      <button type="button" class="dl-g blue locked" data-locked>${corners}${SIGN.ranked}<span class="lk">${LOCK}</span><span class="tx"><b>RANKED</b><small>LOCKED</small></span></button>
      <button type="button" class="dl-g teal" data-make="casual">${corners}${SIGN.casual}<span class="tx"><b>CASUAL</b><small>Battle Map With Everyone</small></span></button>
      <div class="dl-g orange">${corners}${open6 ? '' : SIGN.custom}<button type="button" class="tx" data-six aria-expanded="${open6}"><b>CUSTOM</b><small>${open6 ? 'Pick One' : '1v1 To 5v5 · Battle Royale'}</small></button>${open6 ? `<div class="dl-six">${six}</div>` : ''}</div>
    </main>`;
  }
  // ---------------------------------------------------------------- the next: the match's own lobby, two sides and a VS, whoever is online at the right
  function match() {
    const g = game(), mode = g ? g.mode : making, M = MODES[mode] || MODES.casual, mine = !g || g.host === news.k, mem = g ? g.mem : [{ k: news.k, n: news.name || 'You', c: me().id, t: 0 }], my = mem.find((x) => x.k === news.k) || mem[0];
    const seat = (x, t) => (x ? `<div class="dl-sq on ${x.k === news.k ? 'me' : ''}"><span>${face(x.k === news.k ? me() : byId(x.c))}${g && g.host === x.k ? `<em>${CROWN}</em>` : ''}</span><b>${esc(x.n || 'Player')}</b></div>` : M[1] && g && my && my.t !== t ? `<button type="button" class="dl-sq" data-team="${t}" aria-label="Move To This Side"><span>?<em>${SWAP}</em></span><b></b></button>` : '<div class="dl-sq"><span>?</span><b></b></div>');
    // the places of a side: two rows, as in the picture, the outer one first
    const side = (t) => { const l = mem.filter((x) => x.t === t), n = M[1], out = n < 3 ? [] : Array.from({ length: n }, (_, i) => i).filter((i) => i % 2 === 0), inn = Array.from({ length: n }, (_, i) => i).filter((i) => !out.includes(i)), col = (is) => (is.length ? `<div>${is.map((i) => seat(l[i], t)).join('')}</div>` : ''); return `<div class="dl-side ${t ? 'red' : 'blu'}">${t ? col(inn) + col(out) : col(out) + col(inn)}</div>`; };
    const seats = M[1] ? `<div class="dl-vs">${side(0)}<i>VS</i>${side(1)}</div>` : `<div class="dl-all ${M[2] > 10 ? 'many' : ''}">${Array.from({ length: M[2] }, (_, i) => seat(mem[i], 0)).join('')}</div>`;
    const inIt = new Set(mem.map((x) => x.k)), inv = new Set(g ? g.inv : []), list = news.all.map((x) => { const st = inIt.has(x.k) ? 'JOINED' : inv.has(x.k) ? 'INVITED' : ''; return `<div class="dl-who"><span>${x.p ? `<img src="${esc(x.p)}" alt="" draggable="false">` : face(byId(x.c))}</span><div><b>${esc(x.n || 'Player')}</b><small class="${x.r}">${x.r === 'lobby' ? 'In The Lobby' : 'In A Battle'}</small></div>${st ? `<em>${st}</em>` : mine && g ? `<button type="button" data-invite="${x.k}">INVITE</button>` : ''}</div>`; }).join('');
    return `<header class="dl-h"><button type="button" class="dl-i" data-leave aria-label="Back">${BACK}</button><h1>${M[0]}</h1><span class="sp"></span><span class="dl-live">${mem.length} / ${M[2]} PLAYERS</span></header>
    <main class="dl-match"><div class="dl-field">${seats}<div class="dl-f">${mine ? `<button type="button" class="dl-gold ${g && g.ready ? '' : 'off'}" data-start>START GAME</button>` : '<p>WAITING FOR THE HOST TO START</p>'}</div></div>
      <aside class="dl-online"><h2>PLAYERS ONLINE</h2><div class="dl-list">${list || '<p>Nobody Else Is Online Right Now.</p>'}</div></aside></main>`;
  }
  // ---------------------------------------------------------------- choosing a character: its own tab; and once a match is started, everybody in it, with a clock
  const attacks = (c) => { const m = stats(), l = m && m.ATTACKS[c.id]; return l ? `<div class="dl-atks">${Object.keys(AT).map((k) => `<div class="dl-atk ${k}">${I(AT[k][1])}<div><small>${AT[k][0]}</small><b>${esc(l[k][0].toUpperCase())}</b><p>${esc(l[k][2])}</p></div><span>${l[k][4] ? `<b>${l[k][4][0]}</b><small>${l[k][4][1]}</small>` : `<b>${m.damageOf(c.id, k)}</b><small>DAMAGE${l[k][3] ? ` ${esc(l[k][3].toUpperCase())}` : ''}</small>`}</span></div>`).join('')}</div>` : ''; };
  const body = (button, under = '') => { const c = look || me(), s = stat(c); return `<main class="dl-chars">${panel('', '', `<div class="dl-left"><div class="dl-name"><b>${esc(c.name.toUpperCase())}</b><small>${esc(role(c).toUpperCase())}</small></div><div class="dl-stand"></div><div class="dl-fig"><canvas></canvas>${face(c)}</div></div>
      <div class="dl-right"><div class="dl-cells">${FIGHT().map((x) => `<button type="button" class="${x === c ? 'on' : ''}" data-look="${esc(x.id)}">${face(x)}<span>${esc(x.name.toUpperCase())}</span></button>`).join('')}</div><div class="dl-stats">${s ? Object.keys(ST).map((k) => `<div class="dl-st">${I(ST[k][1])}<span>${ST[k][0]}</span><i role="img" aria-label="${s[k]} Of 10">${Array.from({ length: 10 }, (_, j) => `<u class="${j < s[k] ? 'on' : ''}"></u>`).join('')}</i></div>`).join('') : ''}</div>${attacks(c)}${under}${button}</div>`)}</main>`; };
  const chars = () => tabs('chars') + body(`<button type="button" class="dl-gold" data-confirm>${(look || me()) === me() ? 'SELECTED' : 'SELECT CHARACTER'}</button>`);
  // ---------------------------------------------------------------- one by one (the owner, 13 Dec 2026: "1 at a time. Left side then right side then left .. until everyone picked their role. Once the character is picked,
  // it's no longer available for pick. 60 secs each picking. Once picking is done another 60 secs"): the two sides at the edges, the characters between them; the server says whose turn it is and who has what
  const has = (g, k) => { const x = (g.picks || []).find((p) => p[0] === k); return x ? x[1] : ''; }, sideOf = (g, k) => (g.mem.find((x) => x.k === k) || {}).t;
  const free = (g, id) => { const by = (c) => g.picks.filter((p) => p[1] === c).map((p) => p[0]); return !by(id).length || (FIGHT().every((c) => by(c.id).length) && !by(id).some((k) => sideOf(g, k) === sideOf(g, news.k))); };
  const card = (c, n = '') => `<div class="dl-hc" style="--m:${HUE[c.id] || '#9ff4ff'}"><span>${face(c)}</span><div><b>${esc(c.name.toUpperCase())}</b><i></i><small>${esc(role(c).split(' / ')[0].toUpperCase())}</small></div>${n ? `<em>${esc(n)}</em>` : ''}</div>`;
  function draft(g, M) {
    const over = g.phase === 'wait', my = has(g, news.k), turn = g.mem.find((x) => x.k === g.turn), mineNow = !!turn && turn.k === news.k, c = look && free(g, look.id) ? look : !my && free(g, me().id) ? me() : null, next = g.order.filter((k) => !has(g, k) && k !== g.turn);
    const seats = (t) => `<div class="dl-team ${t ? 'red' : 'blu'}">${g.mem.filter((x) => x.t === t).sort((a, b) => g.order.indexOf(a.k) - g.order.indexOf(b.k)).map((x) => { const id = has(g, x.k), now = x.k === g.turn; return `<div class="dl-seat ${now ? 'now' : ''} ${id ? 'ok' : ''} ${x.k === news.k ? 'me' : ''}" style="--m:${HUE[id] || '#7fb6c8'}"><span>${id ? face(byId(id)) : '?'}</span><div><b>${esc(x.n || 'Player')}</b><small>${id ? esc(byId(id).name) : now ? 'Picking' : next[0] === x.k ? 'Next' : 'Waiting'}</small></div></div>`; }).join('')}</div>`;
    const cells = FIGHT().map((x) => { const o = g.picks.filter((p) => p[1] === x.id), gone = !free(g, x.id); return `<button type="button" class="${x === c && !my ? 'on' : ''} ${gone ? 'gone' : ''} ${o.length ? (sideOf(g, o[0][0]) ? 'red' : 'blu') : ''}" data-look="${esc(x.id)}" ${gone || my ? 'disabled' : ''} aria-label="${esc(x.name)}${gone ? ', Taken' : ''}">${face(x)}<span>${esc(x.name.toUpperCase())}</span></button>`; }).join('');
    return `<header class="dl-h"><h1>${over ? 'GET READY' : 'PICK YOUR CHARACTER'}</h1><small>${M[0]}</small><span class="sp"></span><b class="dl-clock">${said()}</b></header>
    <main class="dl-draft">${seats(0)}<div class="dl-mid">${over ? `<h2>THE MATCH BEGINS SOON</h2><div class="dl-own1">${card(byId(my))}${attacks(byId(my))}</div>` : `<h2 class="${mineNow ? 'you' : ''}">${mineNow ? 'YOUR TURN' : `${esc((turn && turn.n) || 'Player')} IS PICKING`}</h2><div class="dl-cells">${cells}</div><button type="button" class="dl-gold ${mineNow && c ? '' : 'off'}" data-take>${my ? 'PICKED' : mineNow ? (c ? `PICK ${esc(c.name.toUpperCase())}` : 'CHOOSE ONE') : 'WAIT FOR YOUR TURN'}</button>`}</div>${seats(1)}</main>`;
  }
  // ---------------------------------------------------------------- the match's loading screen, side against side, ten seconds ("Match screen shows team vs team pick. Like this in the picture": the cards that hang in the lobby), the battle loaded behind it
  let heading = false, shown = null;
  function versus() {
    const g = shown; if (!g) return ''; const M = MODES[g.mode] || MODES['1v1'], cs = (l) => l.map((x) => card(byId(has(g, x.k) || (x.k === news.k ? me().id : x.c)), x.n || 'Player')).join('');
    const side = (t) => { const l = g.mem.filter((x) => x.t === t).sort((a, b) => g.order.indexOf(a.k) - g.order.indexOf(b.k)); return `<section class="dl-holo ${t ? 'red' : 'blu'} n${l.length}">${cs(l)}</section>`; };
    return `<main class="dl-versus ${M[1] ? '' : 'all'}"><h1>${M[0]}</h1>${M[1] ? `${side(0)}<i class="dl-vsm">VS</i>${side(1)}` : `<section class="dl-holo blu nall">${cs(g.mem)}</section>`}<footer><b>LOADING</b><u><i></i></u></footer></main>`;
  }
  // ---------------------------------------------------------------- in the battle: each side's kills, the clock, and who has just beaten whom
  const board = el('<div class="dl-board" hidden><div class="sc"><b class="blu"></b><span><i></i><small></small></span><b class="red"></b></div><p></p></div>'); root.append(board); let fed = 0, feedT = 0;
  const time = (n) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
  function count(g) {
    const f = g && g.fight, on = !!f && /^m/.test(place()) && !screen && !f.over; board.hidden = !on; if (!on) return; const sides = MODES[g.mode][1] > 0, q = (s) => board.querySelector(s), put = (e, t) => { if (e.textContent !== t) e.textContent = t; }, mine = sideOf(g, news.k), my = f.tally.find((x) => x[0] === news.k);
    put(q('.blu'), String(sides ? f.score[0] : my ? my[4] : 0)); put(q('.red'), sides ? String(f.score[1]) : String(Math.max(0, ...f.tally.filter((x) => x[0] !== news.k).map((x) => x[4])))); put(q('i'), time(f.time)); put(q('small'), `FIRST TO ${f.goal}`); q('.blu').classList.toggle('me', !sides || mine === 0); q('.red').classList.toggle('me', sides && mine === 1); q('i').classList.toggle('hot', f.time <= 30);
    const l = f.feed[f.feed.length - 1]; if (l && l[0] !== fed) { fed = l[0]; const who = (k) => { const x = f.tally.find((t) => t[0] === k); return `<b class="${x && x[3] && sides ? 'red' : 'blu'}">${esc(x ? x[1] : 'Player')}</b>`; }; q('p').innerHTML = `${who(l[1])} Defeated ${who(l[2])}`; q('p').classList.add('on'); clearTimeout(feedT); feedT = setTimeout(() => q('p').classList.remove('on'), 3200); }
  }
  // ---------------------------------------------------------------- how it ended (the owner, 13 Dec 2026: "create a victory and loss match result for after the game or when the game ends. With kill counts and kda and mvp"): counted by the server (src/draft_live.rs, Fight)
  let ended = null, told = '', after = 0;
  const kda = (x) => ((x[4] + x[6]) / Math.max(1, x[5])).toFixed(1);
  function result() {
    const g = ended; if (!g) return ''; const M = MODES[g.mode] || MODES['1v1'], f = g.fight, sides = M[1] > 0, mine = f.tally.find((x) => x[0] === news.k), best = f.tally.find((x) => x[0] === f.over.mvp), won = sides ? (f.over.win < 0 ? 0 : mine && f.over.win === mine[3] ? 1 : -1) : f.over.mvp === news.k ? 1 : -1;
    const row = (x) => `<tr class="${x[0] === news.k ? 'me' : ''}"><th><span>${face(byId(x[2]))}</span><div><b>${esc(x[1] || 'Player')}</b><small>${esc(byId(x[2]).name)}</small></div>${x[0] === f.over.mvp ? `<em>${CROWN}MVP</em>` : ''}</th><td>${x[4]}</td><td>${x[5]}</td><td>${x[6]}</td><td>${kda(x)}</td><td>${x[7]}</td></tr>`;
    const list = (l, cls, title, n) => `<section class="dl-tab ${cls}"><h3><b>${title}</b>${n == null ? '' : `<span>${n}</span>`}</h3><table><thead><tr><th></th><td>Kills</td><td>Deaths</td><td>Assists</td><td>KDA</td><td>Damage</td></tr></thead><tbody>${l.sort((a, b) => b[4] - a[4] || b[6] - a[6] || a[5] - b[5]).map(row).join('')}</tbody></table></section>`;
    const tabs2 = sides ? [0, 1].map((t) => list(f.tally.filter((x) => x[3] === t), t ? 'red' : 'blu', mine && mine[3] === t ? 'YOUR TEAM' : 'ENEMY TEAM', f.score[t])).sort((a) => (/YOUR/.test(a) ? -1 : 1)).join('') : list([...f.tally], 'blu', 'PLAYERS');
    return `<main class="dl-result ${won > 0 ? 'won' : won < 0 ? 'lost' : 'even'} n${Math.max(f.tally.filter((x) => !x[3]).length, f.tally.filter((x) => x[3]).length)}"><header><h1>${won > 0 ? 'VICTORY' : won < 0 ? 'DEFEAT' : 'DRAW'}</h1>${sides ? `<p><b class="blu">${f.score[0]}</b><i>-</i><b class="red">${f.score[1]}</b></p>` : ''}</header>
      <div class="dl-out">${best ? `<aside><h2>${CROWN}MVP</h2>${card(byId(best[2]), best[1] || 'Player')}<p>${best[4]} / ${best[5]} / ${best[6]}</p></aside>` : ''}<div class="dl-tabs2">${tabs2}</div></div><button type="button" class="dl-gold" data-home>BACK TO LOBBY</button></main>`;
  }
  function home() { if (screen !== 'result') return; after = ended ? ended.n : 0; shut(); go('lobby'); }
  async function toBattle(g, to) {
    heading = true; shown = g; ends = performance.now() + g.left * 1000; open('versus');
    try { await go(to); } catch (err) { console.error(err); } heading = false; if (place() !== to) { shut(); tell('The Battle Didn\'t Load'); }
  }
  function pick() {
    const g = game(); if (!g) return ''; const M = MODES[g.mode]; if (g.phase === 'turn' || g.phase === 'wait') return draft(g, M); const set = new Set(g.set), sure = set.has(news.k);
    return `<header class="dl-h"><h1>CHARACTER SELECTION</h1><small>${M[0]}</small><span class="sp"></span><b class="dl-clock">0:45</b><span class="sp"></span><span class="dl-live">${set.size} / ${g.mem.length} READY</span></header>${body(`<button type="button" class="dl-gold ${sure ? 'off' : ''}" data-set>${sure ? 'READY' : 'CONFIRM CHARACTER'}</button>`, `<div class="dl-crew">${g.mem.map((x) => `<span class="${set.has(x.k) ? 'ok' : ''} ${M[1] ? (x.t ? 'red' : 'blu') : ''}" title="${esc(x.n)}">${face(x.k === news.k ? me() : byId(x.c))}</span>`).join('')}</div>`)}`;
  }
  const clock = () => Math.max(0, Math.ceil((ends - performance.now()) / 1000)), said = () => { const n = clock(); return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };
  setInterval(() => { const c = screen === 'pick' && win.querySelector('.dl-clock'); if (c) { c.textContent = said(); c.classList.toggle('hot', clock() <= 10); }
    if (screen === 'versus') { const left = (ends - performance.now()) / 1000, bar = win.querySelector('.dl-versus u i'); if (bar) bar.style.transform = `scaleX(${Math.min(heading ? 0.94 : 1, Math.max(0.03, 1 - left / 10)).toFixed(3)})`; if (left <= 0 && !heading) shut(); }
    if (screen === 'result') { const b = win.querySelector('[data-home]'), n = clock(); if (b) b.textContent = `BACK TO LOBBY ${n}`; if (n <= 0) home(); } }, 200);
  const SCREENS = { games, chars, match, pick, mine, versus, result };
  function draw() {
    const was = win.querySelector('.dl-list'), top = was ? was.scrollTop : 0; win.className = `dl s-${screen} ${dims[1] > dims[0] ? 'tall' : ''}`; win.innerHTML = SCREENS[screen](); const l = win.querySelector('.dl-list'); if (l) l.scrollTop = top; live();
  }
  // the character in the window, really there and moving: until it has loaded, its picture
  function live() {
    const f = win.querySelector('.dl-fig'); if (!f) { if (turning) show(null); turning = null; return; }
    const c = look || me(), cv = f.querySelector('canvas'), im = f.querySelector('img'), t = { c, canvas: cv, yaw: turning && turning.c === c ? turning.yaw : 0.18, full: true, clear: true, ready: () => { if (im) im.remove(); } };
    if (turning && turning.c === c && turning.p) { Object.assign(turning, t); turning.on = false; } else { turning = t; show(t); }
    let held = null; f.addEventListener('pointerdown', (e) => { held = e.clientX; try { f.setPointerCapture(e.pointerId); } catch (_) { /* gone */ } }); f.addEventListener('pointermove', (e) => { if (held == null || !turning) return; turning.yaw += (e.clientX - held) * 0.012; held = e.clientX; }); for (const ev of ['pointerup', 'pointercancel']) f.addEventListener(ev, () => { held = null; });
  }
  function open(name) { const g = game(), w = name || (g && !g.began ? (g.pick != null ? 'pick' : 'match') : 'games'); if (!screen) open6 = false; if (w !== screen) look = null; screen = w; if (w === 'mine') { naming = false; typed = null; wrong = ''; know(); } win.hidden = false; root.classList.add('dl-on'); setChat(false); draw(); win.focus({ preventScroll: true }); hideMe(true); }
  function shut() { if (!screen) return; screen = ''; making = ''; look = null; win.hidden = true; win.textContent = ''; root.classList.remove('dl-on'); if (turning) { turning = null; show(null); } hideMe(false); }
  function leave() { const g = news.game; if (g) done.add(g.n); making = ''; act({ do: 'leave' }); }
  function make(mode) { making = mode; act({ do: 'make', mode }); open('match'); }
  win.addEventListener('click', (e) => {
    const b = e.target.closest('[data-make],[data-six],[data-locked],[data-close],[data-leave],[data-tab],[data-look],[data-confirm],[data-set],[data-team],[data-invite],[data-start],[data-settings],[data-photo],[data-name],[data-unname],[data-own],[data-take],[data-home]'); if (!b) { return; } const d = b.dataset;
    if ('home' in d) { home(); return; }
    if ('photo' in d) { if (!busy) win.querySelector('.dl-pic input').click(); return; } if ('name' in d) { naming = true; typed = null; wrong = ''; draw(); const q = win.querySelector('.dl-nm input'); q.focus({ preventScroll: true }); q.select(); return; } if ('unname' in d) { naming = false; wrong = ''; draw(); return; }
    if ('own' in d) { open('chars'); look = byId(d.own); draw(); return; }
    if ('make' in d) make(d.make); else if ('six' in d) { open6 = !open6; draw(); } else if ('locked' in d) tell('Ranked Is Locked'); else if ('close' in d) shut(); else if ('settings' in d) { shut(); settings(); }
    else if ('leave' in d) { leave(); open6 = false; open('games'); }
    else if ('tab' in d) { if (d.tab !== screen) { open6 = false; open(d.tab); } }
    else if ('look' in d) { const g = game(); if (screen === 'pick' && g && g.set.includes(news.k)) return; look = byId(d.look); draw(); }
    else if ('take' in d) { const g = game(), c = look || me(); if (!g || g.turn !== news.k) { if (g && !has(g, news.k)) tell('Wait For Your Turn'); return; } if (!free(g, c.id)) { tell('Choose One First'); return; } act({ do: 'set', c: c.id }); b.disabled = true; }
    else if ('confirm' in d) { if (look && look !== me()) { pickChar(look); tell(`${look.name} Selected`); } look = null; draw(); }
    else if ('set' in d) { if (look && look !== me()) pickChar(look); look = null; act({ do: 'set' }); draw(); }
    else if ('team' in d) act({ do: 'team', t: +d.team });
    else if ('invite' in d) { act({ do: 'invite', k: +d.invite }); b.disabled = true; b.textContent = '...'; }
    else if ('start' in d) { const g = game(); if (!g) return; if (g.ready) act({ do: 'start' }); else tell(g.mem.length < 2 ? 'Invite Someone First' : 'Each Team Needs A Player'); }
  });
  win.addEventListener('change', (e) => { if (e.target.type === 'file' && e.target.files[0]) photo(e.target.files[0]); });
  win.addEventListener('submit', (e) => { e.preventDefault(); const t = e.target.querySelector('input').value.trim(); if (busy) return; if (prof && t === prof.name) { naming = false; draw(); return; } const f = new FormData(); f.append('name', t); typed = t; change(f, 'name'); });
  for (const ev of ['keydown', 'keyup']) win.addEventListener(ev, (e) => { if (e.target instanceof HTMLInputElement) { e.stopPropagation(); if (ev === 'keydown' && e.key === 'Escape') { naming = false; wrong = ''; draw(); win.focus({ preventScroll: true }); } } });
  // ---------------------------------------------------------------- invitations, and a match beginning
  asked.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return; const n = +asked.dataset.n; asked.hidden = true;
    if (b.dataset.yes == null) { act({ do: 'no', n }); done.add(n); return; }
    const a = news.asks.find((x) => x.n === n); if (news.game) done.add(news.game.n); making = a ? a.mode : 'casual'; act({ do: 'join', n }); if (place() !== 'lobby') await go('lobby'); making = making || (a ? a.mode : 'casual'); open('match');
  });
  let quiet = 0, lost = 0;
  function heard(n) {
    const old = news; news = { ...news, ...n, asks: n.asks || [], all: n.all || [] }; const g = game(); if (g) making = '';
    const a = news.asks.find((x) => !done.has(x.n)); if (a) { asked.dataset.n = a.n; const t = `<p><b>${esc(a.by || 'A Player')}</b> Invites You To ${MODES[a.mode] ? MODES[a.mode][0] : 'A Match'}</p><button type="button" data-yes>JOIN</button><button type="button">NO</button>`; if (asked.dataset.t !== t) { asked.dataset.t = t; asked.innerHTML = t; } } asked.hidden = !a;
    chat.querySelector('.dl-chat-top span').textContent = `${news.on} Online`;
    { const my = g && g.picks && has(g, news.k); if (my && me().id !== my) { look = null; pickChar(byId(my)); } }      // (theirs from now on, also if their time ran out)
    if (g && g.pick != null && !g.began) ends = Math.abs(ends - performance.now() - g.pick * 1000) > 1500 ? performance.now() + g.pick * 1000 : ends;
    if (g && !g.began && after) { if (after === g.n && place() === 'lobby' && !screen) { after = 0; open('match'); } else if (after !== g.n) after = 0; }      // (the same people, for another one)
    count(g); if (g && g.began && g.fight && g.fight.over) { const id = `${g.n}:${g.fight.tally.map((x) => x.slice(4, 8)).join()}`; if (told !== id && (/^m/.test(place()) || heading)) { if (heading) return; told = id; ended = g; ends = performance.now() + 30000; open('result'); } return; }
    if (g && g.began) { if (screen === 'pick' && look && look !== me()) pickChar(look);      // (the time ran out: whoever they were looking at)
      const to = g.mode === 'casual' ? 'field' : `m${g.n}`; if (place() !== to) { if (heading) return; if (g.phase === 'load') toBattle(g, to); else { shut(); go(to); } } else if (g.mode === 'casual') { done.add(g.n); act({ do: 'leave' }); } return; }
    if (/^m/.test(place()) && !g) { if (++lost > 4) { lost = 0; go('lobby'); tell('The Match Is Over'); } } else lost = 0;      // (the phone was put away a while: the match went on without them)
    if (g && g.pick != null && screen !== 'pick') open('pick'); else if (g && g.pick == null && screen === 'pick') { open('match'); tell('Not Enough Players'); }
    if ((screen === 'match' || screen === 'pick') && !g) { if (!making) { open6 = false; open('games'); if (old.game) tell('The Match Lobby Closed'); } else if (++quiet > 12) { quiet = 0; making = ''; } } else quiet = 0;
    const now = JSON.stringify([news.on, news.k, news.game && { ...news.game, pick: 0, left: 0, fight: 0 }, news.all, news.name]); if (screen === 'mine') { const o = win.querySelector('.dl-live'); if (o) o.textContent = `${news.on} ONLINE`; } else if (screen && screen !== 'versus' && screen !== 'result' && now !== saw && !win.querySelector('button:active')) draw(); saw = now;
  }
  // ---------------------------------------------------------------- the public chat
  const cb = chat.querySelector('.dl-chat-b'), cin = chat.querySelector('.dl-chat-in'), list = chat.querySelector('.dl-chat-list'), form = chat.querySelector('form'), input = chat.querySelector('input'), badge = cb.querySelector('em'); let unread = 0, openChat = false, first = true;
  function setChat(v) { openChat = v; cin.hidden = !v; cb.hidden = v; cb.setAttribute('aria-expanded', String(v)); if (v) { unread = 0; badge.hidden = true; list.scrollTop = list.scrollHeight; } else if (document.activeElement === input) input.blur(); }
  function talk() { if (place() !== 'lobby') return; setChat(true); input.focus({ preventScroll: true }); }
  cb.addEventListener('click', () => { setChat(true); if (!matchMedia('(pointer: coarse)').matches) input.focus({ preventScroll: true }); }); chat.querySelector('.dl-x').addEventListener('click', () => setChat(false));
  form.addEventListener('submit', (e) => { e.preventDefault(); const t = input.value.trim(); if (t) say(t); input.value = ''; if (!t) input.blur(); });
  for (const ev of ['keydown', 'keyup']) chat.addEventListener(ev, (e) => { e.stopPropagation(); if (ev === 'keydown' && e.key === 'Escape') { setChat(false); } });
  for (const ev of ['touchmove', 'wheel']) chat.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
  function hear(lines) {
    const low = list.scrollHeight - list.scrollTop - list.clientHeight < 40;
    for (const l of lines) { const hint = list.querySelector('p:not([data-k])'); if (hint) hint.remove(); const p = document.createElement('p'); p.dataset.k = l.k; const b = document.createElement('b'); b.textContent = `${l.n || 'Player'}: `; b.style.color = l.mine ? '#ffd67a' : `hsl(${(l.k * 67) % 360} 85% 76%)`; p.append(b, l.t); list.append(p); if (!l.mine && !openChat && !first) unread++; }
    while (list.children.length > 80) list.firstChild.remove(); first = false; if (low || lines.some((l) => l.mine)) list.scrollTop = list.scrollHeight; badge.textContent = unread > 9 ? '9+' : unread; badge.hidden = !unread;
  }
  let touch = false;
  function resize(w, h, coarse) { dims = [w, h]; touch = coarse; root.style.setProperty('--u', `${(h > w ? w / 800 : Math.min(h / 640, w / 1380)).toFixed(4)}px`); if (screen) win.classList.toggle('tall', h > w); chat.classList.toggle('short', h <= 480); }
  return {
    open, game: () => news.game, close: () => { if (screen === 'versus') return; if (screen === 'result') { home(); return; } if (screen === 'match' || screen === 'pick') leave(); shut(); }, shut, versus: () => screen === 'versus', peek(g) { if (g.fight) { ended = g; ends = performance.now() + 30000; open('result'); return; } shown = g; heading = true; ends = performance.now() + 10000; open('versus'); setTimeout(() => { heading = false; }, 9000); },      // (peek: to look at the loading screen by itself)
    isOpen: () => !!screen, wants: () => screen === 'match', resize, talk, chat: hear, news: heard, leave,
    // on the same side in a match's battle: 'mate', 'foe', or neither
    side(k) { const g = news.game; if (!g || !g.began || !/^m/.test(place())) return ''; const a = g.mem.find((x) => x.k === news.k), b = g.mem.find((x) => x.k === k); return !a || !b ? '' : MODES[g.mode][1] && a.t === b.t ? 'mate' : 'foe'; },
    spot() { const g = news.game, i = g ? g.mem.findIndex((x) => x.k === news.k) : 0; return g && i >= 0 ? { t: g.mem[i].t, i: MODES[g.mode][1] ? g.mem.filter((x) => x.t === g.mem[i].t).findIndex((x) => x.k === news.k) : i, of: g.mem.length, sides: MODES[g.mode][1] } : null; },
    label() { const g = news.game; return g && MODES[g.mode] ? MODES[g.mode][0] : 'MATCH'; },
    mine: () => open('mine'), place(p) { gameB.hidden = chat.hidden = p !== 'lobby'; if (p === 'lobby') setChat(!touch && dims[0] >= 1000); else setChat(false); },
    wait(v) { cover.hidden = !v; },
  };
}
