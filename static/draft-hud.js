// What lies over a battle (the owner, 15 Dec 2026, with three pictures of Mobile Legends): "Upper left corner mini map", "At the top is the game time then on the side are team kill score ... on its left are the profile pics of my
// teammates with a tiny health bar (death cooldown appears as well just like in reference). Right are the enemy which only shows when they die still in cooldown"; and, right under the score, whoever is being fought.
// The score itself, the clock and the K D A: static/draft-war.js; the gold, which opens the shop: static/draft-shop.js; everybody's bar over their head, this player's too: static/draft-game.js; the looks: static/draft-hud.css.
import { BASES } from '/static/draft-bases.js?v=206';
import { TOWERS } from '/static/draft-land.js?v=202';
import { tune } from '/static/draft-tune.js?v=201';
const X0 = -42, Y0 = -112, WIDE = 140, LONG = 280;      // (the piece of the land in static/draft-shop/map.webp, a picture of the battle map itself from straight above)
const SIGHT = 24, FIGHT = 5, TINT = { me: '#ffd83a', mate: '#4fe06a', foe: '#ff4d57' };

export function createHud({ root, P, CHARS, on, net, view3d, war, sideOf, away, whole, hear = () => {} }) {
  const el = (tag, cls, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
  const map = el('div', 'vh-map', '<i></i><canvas></canvas>'), mates = el('div', 'vh-row mates'), foes = el('div', 'vh-row foes'), duel = el('div', 'vh-duel', '<span></span><i><u></u></i><b></b>'); map.setAttribute('role', 'img'); map.setAttribute('aria-label', 'Map');
  for (const e of [map, mates, foes, duel]) { e.hidden = true; root.append(e); }
  const cv = map.lastChild, g = cv.getContext('2d'), fell = new Map(), pics = new Map(), shown = { mates: '', foes: '' }; let against = null, wait = 0;
  const faceOf = (id) => (CHARS.find((c) => c.id === id) || {}).face || '', secs = (k) => Math.max(1, Math.ceil(away(k) - (performance.now() - fell.get(k)) / 1000));
  // a round face, cut once for each size
  function round(id, r) {
    const key = `${id}|${r}`, had = pics.get(key); if (had) return had; const url = faceOf(id); if (!url) return null; const c = document.createElement('canvas'), im = new Image(); c.width = c.height = r * 2; pics.set(key, c);
    im.onload = () => { const q = c.getContext('2d'), s = Math.min(im.naturalWidth, im.naturalHeight); q.beginPath(); q.arc(r, r, r, 0, 7); q.clip(); q.drawImage(im, (im.naturalWidth - s) / 2, 0, s, s, 0, 0, r * 2, r * 2); }; im.src = url; return c;
  }
  // ---------------------------------------------------------------- the map: one's own base always at its lower end. Enemies are on it while somebody of this side is near them, as in those games
  function draw(list, side) {
    const R = Math.min(2, window.devicePixelRatio || 1), w = Math.round(cv.offsetWidth * R), h = Math.round(cv.offsetHeight * R); if (!w || !h) return; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; pics.clear(); }
    const turn = side === 1, u = w / 75, V = view3d(), W = war().info().w, at = (x, y) => { const a = (x - X0) / WIDE, b = (y - Y0) / LONG; return turn ? [(1 - a) * w, (1 - b) * h] : [a * w, b * h]; }; map.classList.toggle('turn', turn); g.clearRect(0, 0, w, h);
    const dot = (x, y, r, c) => { const [a, b] = at(x, y); g.beginPath(); g.arc(a, b, r * u, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = 0.8 * u; g.strokeStyle = 'rgba(5,8,18,.75)'; g.stroke(); };
    const tower = (x, y, c) => { const [a, b] = at(x, y), s = 1.15 * u; g.beginPath(); g.moveTo(a - s * 2.2, b + s * 2.6); g.lineTo(a - s * 1.3, b - s * 0.8); g.lineTo(a - s * 2, b - s * 2.6); g.lineTo(a, b - s * 1.7); g.lineTo(a + s * 2, b - s * 2.6); g.lineTo(a + s * 1.3, b - s * 0.8); g.lineTo(a + s * 2.2, b + s * 2.6); g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = 0.9 * u; g.strokeStyle = '#fff'; g.stroke(); };
    const mark = (x, y, r, c) => { const [a, b] = at(x, y), s = r * u; g.beginPath(); g.moveTo(a, b - s * 1.25); g.lineTo(a + s, b); g.lineTo(a, b + s * 1.25); g.lineTo(a - s, b); g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = u; g.strokeStyle = '#fff'; g.stroke(); };
    if (W && W.bases) { for (const [b, l, t, x, y] of TOWERS) if (W.tw[b][l * 2 + t] > 0) tower(x, y, b === side ? '#2f9dff' : '#ff3a48'); BASES.forEach((B, b) => { if (W.f[b] > 0) mark(B.x, B.y, 3.6, b === side ? '#1c7fe6' : '#d9202f'); }); }
    const eyes = [P, ...list.filter((o) => sideOf(o.k) === 'mate' && !o.e.dead).map((o) => o.e)], seen = (e) => eyes.some((q) => Math.hypot(q.x - e.x, q.y - e.y) < SIGHT);
    for (const s of V.titanList()) if (s.u.hp > 0) mark(s.e.x, s.e.y, 2.7, '#a545ff');
    for (const s of V.creeps().list()) if (s.side === 'mate' || seen(s.e)) dot(s.e.x, s.e.y, 1.35, s.side === 'mate' ? '#8fd0ff' : '#ff8087');
    const face = (id, x, y, c, r) => { const [a, b] = at(x, y), s = Math.round(r * u), p = round(id, s), X = Math.max(s, Math.min(w - s, a)), Y = Math.max(s, Math.min(h - s, b)); if (p) g.drawImage(p, X - s, Y - s); g.beginPath(); g.arc(X, Y, s, 0, 7); g.lineWidth = 1.7 * u; g.strokeStyle = c; g.stroke(); };
    for (const o of list) { const s = sideOf(o.k); if (o.e.dead || (s !== 'mate' && !seen(o.e))) continue; face(o.e.c.id, o.e.x, o.e.y, s === 'mate' ? TINT.mate : TINT.foe, 5); }
    // (a small point beside this player's face: which way they look)
    if (!P.down) { const [a, b] = at(P.x, P.y), yaw = V.cam.yaw + (turn ? Math.PI : 0), dx = -Math.sin(yaw), dy = -Math.cos(yaw), r = 10.5 * u; g.beginPath(); g.moveTo(a + dx * r, b + dy * r); g.lineTo(a + (dx * 0.45 - dy * 0.42) * r, b + (dy * 0.45 + dx * 0.42) * r); g.lineTo(a + (dx * 0.45 + dy * 0.42) * r, b + (dy * 0.45 - dx * 0.42) * r); g.closePath(); g.fillStyle = TINT.me; g.fill(); }
    face(P.c.id, P.x, P.y, P.down ? '#8b93a6' : TINT.me, 5.4);
    // the signals: a ring that opens, in its own colour, where it is meant
    for (const c of calls) { const t = (performance.now() - c.t) / 1000, [a, b] = at(c.x, c.y), s = SAY[c.i], k = (t % 1.2) / 1.2; g.globalAlpha = Math.max(0, 1 - k) * Math.min(1, 6 - t); g.beginPath(); g.arc(a, b, (5 + 13 * k) * u, 0, 7); g.lineWidth = 2.6 * u; g.strokeStyle = s[1]; g.stroke(); g.globalAlpha = Math.max(0, Math.min(1, 6 - t)); g.beginPath(); g.arc(a, b, 7.6 * u, 0, 7); g.lineWidth = 2 * u; g.stroke(); g.globalAlpha = 1; }
  }
  // ---------------------------------------------------------------- one tap, and one's own side knows (the owner, 15 Dec 2026: "Quick team signals. One tap for Attack, Help, Retreat, help me with titan or Enemy missing, shown on the small map"); src/draft_war.rs
  const SAY = [['Attack', '#ff6a4d', 'Attack!', '<path d="M4 20l6-6M3 17l4 4M20 3l-1 5-8.500 8.500-4-4L15 4z"/>'], ['Help', '#5fe07a', 'Help Me!', '<path d="M12 4v10M12 18.500v1.200" stroke-width="3.400"/>'], ['Retreat', '#58b8ff', 'Retreat!', '<path d="M10 6L4 12l6 6M4.500 12H15a5 5 0 0 1 5 5v2"/>'], ['Help With Titan', '#c58bff', 'Help Me With A Titan!', '<path d="M5 3c-1 4 1 6 3 7M19 3c1 4-1 6-3 7M7 11a5 5 0 0 1 10 0v4l-2 2v3H9v-3l-2-2zM10 13.500h.01M14 13.500h.01"/>'], ['Enemy Missing', '#ffd24a', 'Enemy Missing!', '<path d="M8 8.500a4 4 0 1 1 5.500 3.700c-1.200.6-1.500 1.200-1.500 2.600M12 19v.4" stroke-width="2.600"/>']];
  // (15 Dec 2026, evening: "Compressed attack retreat etc notif into one button and will expand once click and hold - put it right below the mini map") one button under the map. Pressed, the five come out beside it: slide to one and let
  // go, or let go on the button and tap one; they go in again by themselves, or with a press anywhere else
  const sig = el('div', 'vh-sig', `<button type="button" class="vh-call" aria-label="Team Signals" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4h3l8 4.500v-13L7 10zM18.500 9a4.200 4.200 0 0 1 0 6"/></svg></button><div class="vh-five" hidden>${SAY.map((s, i) => `<button type="button" data-i="${i}" style="--c:${s[1]}" aria-label="${s[0]}"><svg viewBox="0 0 24 24" aria-hidden="true">${s[3]}</svg></button>`).join('')}</div>`), heard = el('div', 'vh-heard'); heard.setAttribute('role', 'status'); sig.hidden = heard.hidden = true; root.append(sig, heard);
  let calls = [], last = null, quiet = 0;
  const main = sig.firstChild, five = sig.lastChild, KEEP = 4000; let held = null, shutT = 0, picked = null;
  const light = (b) => { if (picked === b) return; if (picked) picked.classList.remove('on'); picked = b; if (b) { b.classList.add('on'); hear('ui_tap', { vol: 0.5 }); } };
  function unfold(v) { clearTimeout(shutT); light(null); five.hidden = !v; main.setAttribute('aria-expanded', v); sig.classList.toggle('open', v); if (v) shutT = setTimeout(() => { if (held == null) unfold(false); }, KEEP); else held = null; }
  const under = (e) => { const b = document.elementFromPoint(e.clientX, e.clientY); return b && b.closest('.vh-five button'); };
  sig.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('button'); e.stopPropagation(); if (!b) return; e.preventDefault(); if (b !== main) { signal(+b.dataset.i); unfold(false); return; } if (!five.hidden) { unfold(false); return; }
    unfold(true); held = e.pointerId; try { sig.setPointerCapture(e.pointerId); } catch (_) { /* gone already */ }
  });
  sig.addEventListener('pointermove', (e) => { if (e.pointerId === held) light(under(e)); });
  const loose = (e) => { if (e.pointerId !== held) return; const b = e.type === 'pointerup' ? under(e) : null; held = null; if (b) { signal(+b.dataset.i); unfold(false); } else unfold(true); };
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) sig.addEventListener(ev, loose);
  sig.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || e.detail !== 0) return; if (b === main) unfold(five.hidden); else { signal(+b.dataset.i); unfold(false); } });
  addEventListener('pointerdown', (e) => { if (!five.hidden && held == null && !sig.contains(e.target)) unfold(false); }, true);
  function signal(i) {
    if (!on() || !net() || performance.now() < quiet) return; quiet = performance.now() + tune('rule.signal', 2) * 1000; let at = P;
    if (i === 3) { const l = view3d().titanList().filter((s) => s.u.hp > 0).map((s) => s.e).sort((a, b) => Math.hypot(a.x - P.x, a.y - P.y) - Math.hypot(b.x - P.x, b.y - P.y)); if (l[0]) at = l[0]; }
    net().act({ do: 'signal', t: i, x: +at.x.toFixed(1), y: +at.y.toFixed(1) });
  }
  function listen(list) {
    const now = performance.now(), W = war().info().w, l = W.sg || [], top = l.length ? l[l.length - 1][0] : 0; if (last == null || (top && top < last)) last = last == null ? top : 0;
    for (const [id, k, i, x, y] of l) { if (id <= last || !SAY[i]) continue; const mine = k === W.me, o = list.find((q) => q.k === k), q = W.kd.find((z) => z[0] === k); calls = calls.filter((c) => c.k !== k); calls.push({ k, i, x, y, t: now });
      const p = document.createElement('p'), f = document.createElement('i'), b = document.createElement('b'), t = document.createElement('span'); f.style.backgroundImage = `url(${faceOf(o ? o.e.c.id : mine ? P.c.id : q ? q[2] : '')})`; b.textContent = mine ? 'You' : (q && q[1]) || 'Player'; t.textContent = SAY[i][2]; t.style.color = SAY[i][1]; p.append(f, b, t); heard.hidden = false; heard.append(p); while (heard.children.length > 2) heard.firstChild.remove(); setTimeout(() => { p.remove(); if (!heard.children.length) heard.hidden = true; }, 4000);
      hear(i === 2 || i === 4 ? 'power_charge' : 'power_ready', { vol: mine ? 0.35 : 0.8, rate: [1.25, 1.5, 0.8, 1, 1.1][i] }); }
    last = Math.max(last, top); calls = calls.filter((c) => now - c.t < 6000); const wait = now < quiet; if (sig.was !== wait) { sig.was = wait; sig.classList.toggle('wait', wait); }
  }
  // ---------------------------------------------------------------- the faces at the sides of the score
  function row(box, what, list) {
    const k = list.map((o) => `${o.k}:${o.e.c.id}`).join(); if (shown[what] !== k) { shown[what] = k; box.innerHTML = list.map((o) => `<span role="img" style="background-image:url(${faceOf(o.e.c.id)})"><b></b><i><u></u></i></span>`).join(''); }
    list.forEach((o, i) => { const e = box.children[i], d = !!o.e.dead, n = d ? String(secs(o.k)) : '', v = d ? 0 : Math.max(0, Math.min(1, o.hp / 100)); if (e.was === `${n}|${v}`) return; e.was = `${n}|${v}`; e.classList.toggle('dead', d); e.firstChild.textContent = n; e.lastChild.firstChild.style.transform = `scaleX(${v.toFixed(3)})`; e.setAttribute('aria-label', d ? `${o.name}, Back In ${n}` : `${o.name}, ${Math.round(v * 100)}% Health`); });
    if (box.hidden !== !list.length) box.hidden = !list.length;
  }
  function step(dt) {
    const go = on(); if (map.hidden === go) { map.hidden = !go; if (!go) { mates.hidden = foes.hidden = duel.hidden = sig.hidden = heard.hidden = true; unfold(false); heard.textContent = ''; calls = []; last = null; fell.clear(); against = null; } } if (!go || (wait -= dt) > 0) return;
    sig.hidden = !war().info().w.bases; wait = 0.08; const list = net() ? net().others() : [], now = performance.now(), by = (a, b) => a.k - b.k;
    for (const o of list) if (!o.e.dead) fell.delete(o.k); else if (!fell.has(o.k)) fell.set(o.k, now);
    row(mates, 'mates', list.filter((o) => sideOf(o.k) === 'mate').sort(by).slice(0, 4)); row(foes, 'foes', list.filter((o) => o.e.dead && sideOf(o.k) === 'foe').sort(by).slice(0, 5));
    // whoever this player has just struck: how much is left of them
    const o = (against && now < against.till && list.find((q) => q.k === against.k && !q.e.dead)) || null; if (duel.hidden === !!o) duel.hidden = !o;
    if (o) { const all = whole(o.e.c.id), v = Math.max(0, Math.min(1, o.hp / 100)), s = `${o.e.c.id}|${Math.ceil(v * all)}`; if (duel.was !== s) { duel.was = s; duel.firstChild.style.backgroundImage = `url(${faceOf(o.e.c.id)})`; duel.children[1].firstChild.style.transform = `scaleX(${v.toFixed(3)})`; duel.lastChild.textContent = `${Math.ceil(v * all)}/${all}`; duel.setAttribute('aria-label', `${o.name}, ${duel.lastChild.textContent} Health`); } }
    listen(list); draw(list, war().side() === 1 ? 1 : 0);
  }
  return { signal, unfold, calls: () => calls.map((c) => [c.k, c.i]), step, struck(k) { if (typeof k === 'number') against = { k, till: performance.now() + FIGHT * 1000 }; }, info: () => ({ mates: mates.hidden ? 0 : mates.children.length, foes: foes.hidden ? 0 : foes.children.length, duel: duel.hidden ? '' : duel.lastChild.textContent, turned: map.classList.contains('turn') }) };
}
