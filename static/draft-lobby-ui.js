// The lobby's windows (release 169; the owner, 11 Dec 2026: "exactly like this ... menu screens and selection menu windows. The only difference is the characters
// showing in the character menu"): the menu (game modes and the character side by side), Game Modes, Character Selection, after the owner's own pictures
// (GPTcode/art/lobby/ref); and the public chat at the side ("Add a public chat option on side of the screen as well"). Only real numbers are shown; what isn't
// made yet says Coming Soon. Everything is measured in --u, set from the game's own shape.
const PIC = '/static/draft-lobby/', V = 1;
const GAMES = { casual: { go: 'field', name: 'CASUAL MATCH' }, training: { go: 'training', name: 'TRAINING' }, ranked: { name: 'RANKED ARENA' }, cup: { name: 'TOURNAMENT' }, arcade: { name: 'ARCADE CLASH' } };
const LATER = ['Yuna', 'Kairi', 'Emissary', 'Spearman', 'Greatsword', 'Warlock', 'Monk'];
const I = (d, more = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" ${more}>${d}</svg>`, P_ = (d) => `<path d="${d}"/>`;
const PAD = I('<rect x="2" y="7" width="20" height="11" rx="5.500"/><path class="k" d="M7 10.500v4M5 12.500h4M15.500 11.500h.01M18 13.500h.01"/>'), HELM = I(P_('M12 2 5 6v8l3 3v-5l4-2 4 2v5l3-3V6z')), GEAR = I('<circle cx="12" cy="12" r="3.400"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>', 'class="line"'), OUT = I(P_('M10 4H4v16h6M9 12h12M17 8l4 4-4 4'), 'class="line"'), WIFI = I(P_('M2 9a15 15 0 0 1 20 0M5.500 13a10 10 0 0 1 13 0M9 16.800a5 5 0 0 1 6 0M12 20h.01'), 'class="line"'), BARS = I(P_('M3 20v-4M9 20v-8M15 20V8M21 20V4'), 'class="line"'), PEOPLE = I('<circle cx="9" cy="8" r="3.500"/><circle cx="17" cy="9" r="2.600"/><path d="M2 20c0-4 3-6.500 7-6.500s7 2.500 7 6.500zM17 13c3 0 5 2 5 5h-4"/>'), LOCK = I('<rect x="5" y="11" width="14" height="10" rx="2"/><path class="o" d="M8 11V8a4 4 0 0 1 8 0v3"/>'), TALK = I(P_('M3 4h18v12H10l-5 4v-4H3z')), COIN = I('<circle cx="12" cy="12" r="9"/><circle class="o" cx="12" cy="12" r="5.500"/>'), GEM = I(P_('M12 2l7 6-7 14L5 8z')), SHIELD = I(P_('M12 3l8 3v6c0 5-3.500 8-8 9.500C7.500 20 4 17 4 12V6z')), CROWN = I(P_('M3 18h18l1-11-6 4-4-7-4 7-6-4z'));
const ST = { health: ['HEALTH', P_('M12 20C6 16 3 13 3 9c0-3 2-5 4.600-5C9.400 4 11 5 12 7c1-2 2.600-3 4.400-3C19 4 21 6 21 9c0 4-3 7-9 11z')], attack: ['ATTACK', P_('M20 3 9 14l-3-1-1 2 4 4 2-1-1-3L21 4z')], defense: ['DEFENSE', P_('M12 3l8 3v6c0 5-3.500 8-8 9.500C7.500 20 4 17 4 12V6z')], speed: ['SPEED', P_('M13 2 5 13h6l-2 9 9-13h-6z')], power: ['SKILLS', P_('M12 2l2.500 7.500L22 12l-7.500 2.500L12 22l-2.500-7.500L2 12l7.500-2.500z')] };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function createLobbyUI({ root, CHARS, me, pickChar, go, place, stats, show, say, ping, settings, hideMe }) {
  const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
  const win = el('<div class="dl" role="dialog" aria-modal="true" aria-label="Game Lobby" tabindex="-1" hidden></div>'), cover = el('<div class="dl-wait" hidden><b>LOADING</b><i></i></div>'), chat = el(`<div class="dl-chat" hidden>
    <button type="button" class="dl-chat-b" aria-expanded="false" aria-label="Public Chat">${TALK}<span>CHAT</span><em hidden></em></button>
    <div class="dl-chat-in" hidden><div class="dl-chat-top"><b>PUBLIC CHAT</b><span></span><button type="button" class="dl-x" aria-label="Close Chat">✕</button></div><div class="dl-chat-list" role="log" aria-live="polite"><p>No Messages Yet. Say Hi!</p></div>
    <form><input type="text" maxlength="160" autocomplete="off" enterkeyhint="send" placeholder="Say Something" aria-label="Your Message"><button type="submit">SEND</button></form></div></div>`), toast = el('<div class="dl-toast" role="status" hidden></div>');
  root.append(win, chat, toast, cover);
  let screen = '', mode = 'casual', pick = null, news = { name: '', on: 1 }, turning = null, dims = [0, 0], tT = 0;
  const FIGHT = () => CHARS.filter((c) => c.model), role = (c) => { const s = stats() && stats().STATS[c.id]; return s ? s.kind[0] : 'Fighter'; };
  const face = (c) => (c.face ? `<img src="${c.face}" alt="" draggable="false">` : '');
  function tell(t) { toast.textContent = t; toast.hidden = false; clearTimeout(tT); tT = setTimeout(() => { toast.hidden = true; }, 1800); }
  const soon = (n) => tell(`${n}: Coming Soon`);
  // ---------------------------------------------------------------- pieces
  const frame = (cls, inner) => `<section class="dl-panel ${cls}"><i class="c1"></i><i class="c2"></i><i class="c3"></i><i class="c4"></i>${inner}</section>`;
  const who = () => esc(news.name || 'Player');
  const slots = (n) => `<span class="dl-slot on">${face(me())}</span>` + Array.from({ length: n }, () => '<button type="button" class="dl-slot" data-soon="Party" aria-label="Invite">+</button>').join('');
  const money = () => `<span class="dl-coin">${COIN}0</span><span class="dl-gem">${GEM}0</span>`;
  const statRows = (c, n) => { const s = stats() && stats().STATS[c.id]; if (!s) return ''; return Object.keys(ST).map((k) => `<div class="dl-st">${I(ST[k][1])}<span>${ST[k][0]}</span><i role="img" aria-label="${s[k]} Of 10">${Array.from({ length: n }, (_, j) => `<u class="${j < Math.round((s[k] * n) / 10) ? 'on' : ''}"></u>`).join('')}</i></div>`).join(''); };
  const art = (c) => { const s = stats() && stats().STATS[c.id]; return s ? esc(s.art) : ''; };
  // ---------------------------------------------------------------- the menu (picture 5)
  function home() {
    const c = pick;
    return `<header class="dl-top"><div class="dl-me"><span class="dl-av">${face(me())}</span><div><b>${who()}</b><span class="dl-lvl">LVL 1<i></i></span><span class="dl-rank">${CROWN}UNRANKED</span></div></div><div class="dl-money">${money()}<button type="button" class="dl-plus" data-soon="Shop" aria-label="Get More">+</button></div>
      <nav class="dl-tabs"><button type="button" class="on" data-open="games">${PAD}GAMES</button><button type="button" data-open="chars">${HELM}CHARACTERS</button><div class="dl-sub"><button type="button" class="on" data-close>LOBBY</button><button type="button" data-soon="Tournament">TOURNAMENT</button><button type="button" data-soon="Shop">SHOP</button></div></nav>
      <div class="dl-sys"><span class="dl-ping">${BARS}<em>${ping()}ms</em></span><span class="dl-wifi">${WIFI}</span><button type="button" class="dl-gear" data-settings aria-label="Settings">${GEAR}</button><a class="dl-exit" href="/arcade">${OUT}EXIT</a></div></header>
    <main class="dl-two"><div><h3>GAME MODES</h3>${frame('', `<h2>SELECT GAME MODE</h2><div class="dl-modes">
        ${bar('ranked', 'RANKED MATCH', '5v5', 'QUEUE', 'gold')}${bar('casual', 'CASUAL MATCH', 'Battle Map · Everyone Online', 'FIND MATCH', 'blue')}
        ${trio()}<div class="dl-pair">${bar('arcade', 'ARCADE / CUSTOM', '1v1 / 3v3 Mini-Modes')}${bar('training', 'TRAINING / PRACTICE', 'You And A Practice Enemy')}</div></div>`)}</div>
      <div><h3>CHARACTER SELECTION</h3>${frame('', `<h2>SELECT CHARACTER</h2><button type="button" class="dl-x" data-close aria-label="Close">✕</button>
        <div class="dl-hero"><div class="dl-ring">${fig(c)}</div><div class="dl-about"><p><b>${esc(c.name.toUpperCase())}</b> - ${esc(role(c).toUpperCase())}</p>${statRows(c, 6)}<p class="dl-role">${SHIELD}${art(c).toUpperCase()}</p></div></div>
        <div class="dl-row"><button type="button" class="dl-arrow" data-slide="-1" aria-label="Back">‹</button><div class="dl-slide">${FIGHT().map((x) => `<button type="button" class="dl-mini ${x === c ? 'on' : ''}" data-pick="${esc(x.id)}">${face(x)}<span>${x === c ? 'SELECTED' : esc(x.name.toUpperCase())}</span></button>`).join('')}${LATER.map((n) => `<button type="button" class="dl-mini no" data-soon="${n}">${LOCK}<span>${n.toUpperCase()}</span></button>`).join('')}</div><button type="button" class="dl-arrow" data-slide="1" aria-label="More">›</button></div>`)}</div></main>
    <footer class="dl-foot"><div class="dl-party">${PEOPLE}<b>PARTY: 1 / 5</b>${slots(4)}</div><div class="dl-find"><button type="button" class="dl-gold" data-play>FIND MATCH</button><small>${GAMES[mode].name} · ${news.on} ONLINE</small></div><div class="dl-right"><button type="button" class="dl-chatb" data-talk>${TALK}CHAT</button><button type="button" class="dl-quick" data-soon="Quick Team">${PEOPLE}QUICK TEAM</button></div></footer>`;
  }
  // (the owner, 11 Dec 2026: "1v1 to 5v5 and battle royal rather") the team games and the last one standing
  const trio = () => `<div class="dl-trio">${['1v1', '2v2', '3v3', '4v4', '5v5', 'Battle Royale'].map((n) => `<button type="button" data-soon="${n}"><b>${n.toUpperCase()}</b><small>COMING SOON</small></button>`).join('')}</div>`;
  const bar = (id, t, s, b, k) => `<div class="dl-bar ${mode === id ? 'on' : ''}" data-mode="${id}" role="button" tabindex="0" style="background-image:url(${PIC}ui_bar_${id}.webp?v=${V})"><div><b>${t}</b><small>${s}</small></div>${b ? `<span class="dl-go ${k}">${b}</span>` : ''}${GAMES[id].go ? '' : '<em class="dl-soon">COMING SOON</em>'}</div>`;
  // the character, really there and moving: until it has loaded, its picture
  const fig = (c) => `<div class="dl-fig" data-c="${esc(c.id)}"><canvas></canvas>${face(c)}</div>`;
  // ---------------------------------------------------------------- Game Modes (picture 3)
  const card = (id, hue, t, s, tag, b) => `<article class="dl-card ${hue} ${mode === id ? 'on' : ''}" data-mode="${id}" role="button" tabindex="0"><i class="c1"></i><i class="c2"></i><i class="c3"></i><i class="c4"></i><div class="pic" style="background-image:url(${PIC}ui_${id}.webp?v=${V})"></div><div class="tx"><h2>${t}</h2><p>${s}</p>${tag}<button type="button" class="dl-cut" data-start="${id}">${b}</button></div></article>`;
  function games() {
    const on = `<span class="tag">${PEOPLE}Players: ${news.on} Online</span>`, later = '<span class="tag">COMING SOON</span>';
    return `<header class="dl-top g"><div class="dl-title"><b>GAME LOBBY</b><span class="dl-pre">PRE-MATCH</span><small>${who()} [LV.1]</small></div><nav class="dl-nav"><button type="button" class="on">GAME MODES</button><button type="button" data-open="chars">CHARACTERS</button><button type="button" data-talk>LOBBY CHAT</button><button type="button" data-soon="Store">STORE</button><button type="button" data-settings>SETTINGS</button></nav><div class="dl-sys"><span class="dl-on-n">ONLINE: ${news.on}</span><span class="dl-slots">${slots(3)}</span><div class="dl-money">${money()}</div></div></header>
    <main class="dl-gm"><div class="dl-cards">${card('ranked', 'blue', 'RANKED ARENA', '5v5 Competitive Mode • Matchmaking', later, 'READY')}${card('casual', 'teal', 'CASUAL LOUNGE', 'Unranked Fun • Quick Match', on, 'JOIN QUICK PLAY')}${card('cup', 'violet', 'TOURNAMENT BRACKET', 'Championship Series • Live Bracket', later, 'REGISTER NOW')}${card('arcade', 'orange', 'ARCADE CLASH', 'Special Event • Mini-Games & Brawl', later, 'ENTER ARCADE')}</div>${trio()}</main>
    <footer class="dl-foot g"><div class="dl-party box"><span>${PEOPLE}PARTY (1/4) • <em>[LOBBY_READY]</em></span><div>${slots(3)}</div></div><div class="dl-right"><button type="button" class="dl-cut" data-start="training">TRAINING</button><button type="button" class="dl-big" data-play><b>FIND MATCH</b><small>${GAMES[mode].name}</small></button><div class="dl-quit"><small>${ping()}ms</small><button type="button" data-close>QUIT TO LOBBY</button></div></div></footer>`;
  }
  // ---------------------------------------------------------------- Character Selection (picture 4)
  function chars() {
    const c = pick, cell = (x) => `<button type="button" class="dl-cell ${x === c ? 'on' : ''}" data-pick="${esc(x.id)}">${face(x)}<span>${SHIELD}${esc(x.name.toUpperCase())}</span></button>`, no = (n) => `<button type="button" class="dl-cell no" ${n ? `data-soon="${n}"` : 'disabled'}>${LOCK}${n ? `<span>${n.toUpperCase()}</span>` : ''}</button>`, f = FIGHT();
    return `<header class="dl-head"><div class="dl-wing l"><span class="dl-av">${face(me())}</span><b>${who()}</b></div><div class="dl-plate"><b>CHARACTER SELECTION</b><small>LOBBY: PRE-MATCH</small></div><div class="dl-wing r"><b>TEAM 1/4 READY</b>${slots(3)}</div></header><div class="dl-clock">${news.on} ONLINE</div>
    <main>${frame('dl-select', `<div class="dl-left"><div class="dl-name"><b>${esc(c.name.toUpperCase())}</b> / ${esc(role(c).toUpperCase())}<small>${SHIELD}${c === me() ? 'YOUR FIGHTER' : 'TAP CONFIRM TO PLAY'}</small></div><div class="dl-stand"></div>${fig(c)}</div>
      <div class="dl-rightside"><div class="dl-grid">${f.map(cell).join('')}${LATER.map(no).join('')}${Array.from({ length: Math.max(0, 18 - f.length - LATER.length) }, () => no('')).join('')}</div><div class="dl-stats">${statRows(c, 10)}<p>${I(ST.power[1])}SKILL: ${art(c).toUpperCase()}</p></div>
      <div class="dl-acts"><button type="button" class="dl-back" data-open="home">BACK</button><button type="button" class="dl-gold two" data-confirm>CONFIRM CHARACTER<br>READY UP</button><button type="button" class="dl-back" data-soon="Skins">CUSTOMIZE / SKINS</button></div></div>`)}</main><div class="dl-strip"><em>LOBBY</em> SELECT YOUR FIGHTER</div>`;
  }
  // ----------------------------------------------------------------
  const SCREENS = { home, games, chars };
  function draw() {
    const keep = win.querySelector('.dl-slide'), x = keep ? keep.scrollLeft : 0; win.className = `dl s-${screen} ${shape()}`; win.innerHTML = SCREENS[screen]();
    const row = win.querySelector('.dl-slide'); if (row) { row.scrollLeft = x; const on = row.querySelector('.on'); if (!keep && on) row.scrollLeft = Math.max(0, on.offsetLeft - 60); }
    live();
  }
  function live() {
    const f = win.querySelector('.dl-fig'); if (!f) { if (turning) show(null); turning = null; return; }
    const c = pick, cv = f.querySelector('canvas'), im = f.querySelector('img');
    const t = { c, canvas: cv, yaw: turning && turning.c === c ? turning.yaw : 0.18, full: screen === 'chars', clear: true, ready: () => { if (im) im.remove(); f.classList.add('on'); } };
    if (turning && turning.c === c && turning.p) { t.p = turning.p; t.list = turning.list; t.n = turning.n; t.gap = turning.gap; Object.assign(turning, t); turning.on = false; } else { turning = t; show(t); }
    let held = null; f.addEventListener('pointerdown', (e) => { held = e.clientX; try { f.setPointerCapture(e.pointerId); } catch (_) { /* gone */ } }); f.addEventListener('pointermove', (e) => { if (held == null || !turning) return; turning.yaw += (e.clientX - held) * 0.012; held = e.clientX; }); for (const ev of ['pointerup', 'pointercancel']) f.addEventListener(ev, () => { held = null; });
  }
  function open(name) { pick = pick || me(); if (screen === '') pick = FIGHT().includes(me()) ? me() : FIGHT()[0] || me(); screen = name; win.hidden = false; root.classList.add('dl-on'); setChat(false); draw(); win.focus({ preventScroll: true }); if (hideMe) hideMe(true); }
  function close() { if (!screen) return; screen = ''; win.hidden = true; win.textContent = ''; root.classList.remove('dl-on'); if (turning) { turning = null; show(null); } if (hideMe) hideMe(false); }
  function start(id) { const g = GAMES[id]; if (!g.go) { soon(g.name); return; } mode = id; if (pick && pick !== me()) pickChar(pick); go(g.go); }
  function choose(id) { if (!GAMES[id].go) { soon(GAMES[id].name); return; } mode = id; draw(); }
  win.addEventListener('click', (e) => {
    const b = e.target.closest('[data-open],[data-close],[data-soon],[data-pick],[data-mode],[data-start],[data-play],[data-confirm],[data-talk],[data-settings],[data-slide]'); if (!b || !win.contains(b)) return; const d = b.dataset;
    if ('start' in d) start(d.start); else if ('mode' in d) { if (e.target.closest('.dl-go')) start(d.mode); else choose(d.mode); } else if ('open' in d) open(d.open); else if ('close' in d) close(); else if ('soon' in d) soon(d.soon);
    else if ('pick' in d) { pick = CHARS.find((c) => c.id === d.pick) || pick; if (screen === 'home' && pick !== me()) pickChar(pick); draw(); } else if ('play' in d) start(mode); else if ('confirm' in d) { if (pick !== me()) pickChar(pick); close(); } else if ('talk' in d) { close(); talk(); } else if ('settings' in d) { close(); settings(); } else if ('slide' in d) { const r = win.querySelector('.dl-slide'); r.scrollBy({ left: +d.slide * r.clientWidth * 0.7, behavior: 'smooth' }); }
  });
  win.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[role="button"]')) { e.preventDefault(); e.target.click(); } });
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
  // ----------------------------------------------------------------
  // a phone on its side, or a tablet (`roomy`), has the bigger words; upright, one thing goes under another
  const tall = () => dims[1] > dims[0], small = () => !tall() && (dims[1] <= 480 || dims[0] < 1250), shape = () => `${small() ? 'short' : ''} ${small() && dims[1] > 560 ? 'roomy' : ''} ${tall() ? 'tall' : ''}`;
  let touch = false;
  function resize(w, h, coarse) {
    dims = [w, h]; touch = coarse; const u = tall() ? w / 800 : small() ? Math.min(h / 640, w / 1380) : Math.min(h / 1125, w / 2000); root.style.setProperty('--u', `${u.toFixed(4)}px`);
    if (screen) { win.className = `dl s-${screen} ${shape()}`; } chat.classList.toggle('short', h <= 480);
  }
  return {
    open, close, isOpen: () => !!screen, resize, talk, chat: hear, refresh: () => screen && draw(),
    news(n) { const was = news.on; news = n; if (screen && was !== n.on) draw(); chat.querySelector('.dl-chat-top span').textContent = `${n.on} Online`; },
    place(p) { chat.hidden = p !== 'lobby'; if (p === 'lobby') setChat(!touch && dims[0] >= 1000); else setChat(false); },
    wait(v) { cover.hidden = !v; },
  };
}
