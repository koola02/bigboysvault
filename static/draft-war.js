// Vault War's war for the bases, as this player lives it (the owner, 13 Dec 2026). The server keeps it (src/draft_war.rs): how much is left of each tower (two on either lane for
// each side: the owner, 15 Dec 2026, "Remove stairs shield protection and lets add towers") and of the fountains (nothing heals), whom the towers and the bases' powers are after, who has beaten whom, and who has won. Here: nobody gets into a base but by a stair; what
// this player strikes of the enemy's base; the bars, the notices, the score; Retreat; and "Victory" or "Defeat". What is drawn in the world itself: static/draft-guard.js.
import { BASES, FLOOR, FOOT, BODY, seen, stairAt, UPON } from '/static/draft-bases.js?v=207';
import { TOWERS, wild } from '/static/draft-land.js?v=203';
import { tune } from '/static/draft-tune.js?v=201';
// the parts of a side's base: 0 the left lane's outer tower, 1 its inner one, 2 and 3 the right lane's, 4 the fountain. WIDE: how far a tower's foot goes from its middle, TOP: its height
const FULL = [1000, 1500, 2000], CORE = 4, PARTS = [0, 1, 2, 3, 4], WIDE = 1.32, TOP = 4.9, GOING = 5, RAD = Math.PI / 180;
const AT = [0, 1].map((b) => [0, 1, 2, 3].map((i) => { const t = TOWERS.find((q) => q[0] === b && q[1] * 2 + q[2] === i); return [t[3], t[4]]; }));
const CALM = 12;      // (seconds before the same warning comes again, as long as it goes on)
// the letters of VICTORY and DEFEAT, cut like blades: how wide, and their outline (a hundred high)
const CUT = {
  V: [92, 'M0 0H30L46 62 62 0H92L56 100H36Z'], I: [26, 'M0 0H26V88L13 100 0 88Z'], C: [78, 'M78 0 70 24H36L26 34V66L36 76H70L78 100H24L0 76V24L24 0Z'], T: [84, 'M0 0H84L76 24H55V86L42 100 29 86V24H8Z'],
  O: [86, 'M24 0H62L86 24V76L62 100H24L0 76V24ZM36 24 26 34V66L36 76H50L60 66V34L50 24Z'], R: [86, 'M0 0H60L80 18V44L66 58 86 100H56L40 62H26V88L13 100 0 88ZM26 22V42H48L54 37V27L48 22Z'], Y: [90, 'M0 0H30L45 34 60 0H90L58 62V88L45 100 32 88V62Z'],
  D: [84, 'M0 0H56L84 26V74L56 100H0L10 88V12ZM34 24V76H48L58 66V34L48 24Z'], E: [74, 'M0 0H72L64 24H26V38H58L52 60H26V76H66L74 100H0Z'], F: [70, 'M0 0H72L64 24H26V40H58L52 62H26V86L13 100 0 86Z'], A: [92, 'M36 0H56L92 100H62L56 80H36L30 100H0ZM46 32 40 58H52Z'],
};
function word(w, id) {
  let x = 0; const l = [...w].map((c, i) => { const [wide, d] = CUT[c], s = `<g transform="translate(${x} 0)"><path style="--i:${i}" d="${d}"/></g>`; x += wide + 9; return s; }).join(''), W = x - 9;
  return `<svg class="vw-word" viewBox="-16 -14 ${W + 32} 128" role="img" aria-label="${w[0] + w.slice(1).toLowerCase()}"><defs><linearGradient id="vwA${id}" x1="0" y1="0" x2="0" y2="1"><stop class="a"/><stop class="b" offset=".46"/><stop class="c" offset=".52"/><stop class="d" offset="1"/></linearGradient></defs><g class="back">${l}</g><g class="rim">${l}</g><g class="face" fill="url(#vwA${id})" fill-rule="evenodd">${l}</g></svg>`;
}
// kills, deaths, assists (the owner, 15 Dec 2026: as in Mobile Legends)
const KDA = ['<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 2l5 1 6.500 7.500-2 2L4 7zM21 2l-5 1L5 15.500l-1.500-1L2 16l2.500 2L2 20.500 3.500 22 6 19.500 8 22l1.500-1.500-1-1.500L20 7zM15 14l2-2 2 2.500 1.500-.5L22 16l-2.500 2 2.500 2.500-1.500 1.500L18 19.500 16 22l-1.500-1.500 1-1.500L13 16z"/></svg>', '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M12 2c5.500 0 9 3.700 9 8.500 0 3-1.300 5-3.500 6.300V21h-3v-2.500h-1.500V21h-2v-2.500H9.500V21h-3v-4.200C4.300 15.500 3 13.500 3 10.500 3 5.700 6.500 2 12 2zM8.300 9.500a2.200 2.200 0 1 0 0 4.400 2.200 2.200 0 0 0 0-4.400zm7.400 0a2.200 2.200 0 1 0 0 4.400 2.200 2.200 0 0 0 0-4.400z"/></svg>', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3h2v7h1.200V2h2.100v8h1.200V3.500h2V11h1.100V6h1.900v9c0 4-2.700 7-6.500 7-3 0-4.700-1.300-6.300-4L3.500 12.300 5.300 11 8 13.500z"/></svg>'];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function createWar({ shop = null,  root, P, W, CHARS, place, view3d, hear, sendHit, sendKill, emote, where, leave, again }) {
  const el = (tag, cls, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
  let began = 0, told = '';      // (the clock: when this battle began, by this device's own clock)
  let w = null, old = null, guard = null, shown = '', listed = '', film = null, going = null, over = null, warned = {};
  // ---------------------------------------------------------------- what is on the screen
  const score = el('button', 'vw-score', '<b class="us">0</b><i role="timer">00:00</i><b class="em">0</b>'); score.type = 'button'; score.setAttribute('aria-haspopup', 'dialog');
  const list = el('button', 'vw-list'); list.type = 'button'; list.setAttribute('aria-label', 'Show All Scores');
  const note = el('div', 'vw-note'); note.setAttribute('role', 'status');
  const board = el('div', 'vw-board'); board.setAttribute('role', 'dialog'); board.setAttribute('aria-label', 'Scores');
  // (the owner, 15 Dec 2026: the five seconds without a bar, "Animation that is recalling is enough": the light round them and the button)
  const end = el('div', 'vw-end'); end.setAttribute('role', 'alertdialog');
  const bars = el('div', 'vw-bars'), back = document.getElementById('dgRetreat'); for (const e of [bars, score, list, note, board, end]) { e.hidden = true; root.append(e); } bars.hidden = false;
  const marks = [0, 1].map((b) => PARTS.map((i) => { const e = el('div', i === CORE ? 'vw-bar core' : 'vw-bar', '<i><u></u></i><b></b>'); e.hidden = true; e.setAttribute('aria-label', i === CORE ? 'Fountain' : 'Tower');      /* (the owner, 15 Dec 2026: no name on them) */ bars.append(e); return e; }));
  const press = (b, fn) => { b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fn(e); }); b.addEventListener('click', (e) => { if (e.detail === 0) fn(e); }); };
  press(score, () => show(true)); press(list, () => show(true)); press(board, (e) => { if (e.target === board || e.target.closest('[data-shut]')) show(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !board.hidden) { show(false); e.stopPropagation(); } }, true);
  const full = (i) => (w && w.full ? w.full : FULL)[i === CORE ? 2 : i % 2];      // (what a tower and a fountain have, whole: the server says)
  const left = (b, i) => (i === CORE ? w.f[b] : w.tw[b][i]), idOf = (b, i) => `${b}${i}`;
  const side = () => (w ? w.side : 0), foe = () => 1 - side(), on = () => !!w && w.bases && place() !== 'lobby';
  const face = (c) => { const q = CHARS.find((x) => x.id === c); return q && q.face ? `style="background-image:url(${esc(q.face)})"` : ''; };
  const teams = () => { const l = [...w.kd].sort((a, b) => b[4] - a[4] || b[6] - a[6] || a[5] - b[5]); return w.bases ? [l.filter((q) => q[3] === side()), l.filter((q) => q[3] !== side())] : [l.filter((q) => q[0] === w.me), l.filter((q) => q[0] !== w.me)]; };
  const kda = (q) => ((q[4] + q[6]) / Math.max(1, q[5])).toFixed(1), worth = (q) => q[4] * 3 + q[6] * 1.5 - q[5] + (q[7] || 0) / 100;      // (what somebody was worth: the best of the winners is the MVP)
  const best = () => (w.won == null ? null : [...w.kd].filter((q) => q[3] === w.won).sort((a, b) => worth(b) - worth(a))[0] || null), CROWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18h18l1-11-6 4-4-7-4 7-6-4z"/></svg>';
  function table() {
    // (the owner, 18 Dec 2026, "Shop: 5") under each name what they carry, a charm last, with how long it is not ready
    const goods = (q) => { const s = shop && shop(); if (!s || !w.bases) return ''; const l = s.bagOf(q[0]), c = l.find((i) => i.kind === 'charm'), n = c ? s.charmWait(q[0]) : 0; return `<span class="vw-bag">${l.filter((i) => i.kind !== 'charm').map((i) => `<img src="/static/draft-shop/${i.id}.webp?v=1" alt="${esc(i.name)}" title="${esc(i.name)}">`).join('')}${c ? `<i class="${n > 0 ? 'off' : ''}"><img src="/static/draft-shop/${c.id}.webp?v=1" alt="${esc(c.name)}" title="${esc(c.name)}">${n > 0 ? `<b>${n}</b>` : ''}</i>` : ''}</span>`; };
    const top = best(), row = (q) => `<tr${q[0] === w.me ? ' class="me"' : ''}><td><span class="vw-face" ${face(q[2])}></span><em>${esc(q[1] || 'Player')}</em>${q[8] ? '<small>Away</small>' : ''}${top && top[0] === q[0] ? `<small>${CROWN}MVP</small>` : ''}${goods(q)}</td><td>${q[4]}</td><td>${q[5]}</td><td>${q[6]}</td><td>${kda(q)}</td></tr>`, [a, b] = teams();
    const part = (l, cls, t, n) => (l.length ? `<table class="${cls}"><thead><tr><th scope="col">${t}${n == null ? '' : `<strong>${n}</strong>`}</th><th scope="col">Kills</th><th scope="col">Deaths</th><th scope="col">Assists</th><th scope="col">KDA</th></tr></thead><tbody>${l.map(row).join('')}</tbody></table>` : '');
    return w.bases ? part(a, 'us', 'Your Team', w.score[side()]) + part(b, 'em', 'Enemy Team', w.score[foe()]) : part([...a, ...b].sort((p, q) => q[4] - p[4]), 'us', 'Everybody');
  }
  function show(v) { if (v && !w) return; if (v) board.innerHTML = `<div class="vw-in"><header><h2>Scores</h2><button type="button" data-shut aria-label="Close">Done</button></header><div class="vw-tabs">${table()}</div></div>`; board.hidden = !v; }
  function counts() {
    if (!w) return; const [a, b] = teams(), k = JSON.stringify([w.score, w.kd, w.side]); if (k === listed) return; listed = k;
    const us = w.bases ? w.score[side()] : (a[0] || [])[4] || 0, em = w.bases ? w.score[foe()] : (a[0] || [])[5] || 0; score.children[0].textContent = us; score.children[2].textContent = em; score.setAttribute('aria-label', `Your Team ${us}, Enemy Team ${em}. Show All Scores`);
    // beside the gold only one's own; everybody's are behind the score (the owner, 14 Dec 2026)
    const q = w.kd.find((x) => x[0] === w.me); list.innerHTML = q ? `<span class="me">${KDA.map((s, i) => `${s}<b>${q[4 + i]}</b>`).join('')}</span>` : ''; list.setAttribute('aria-label', q ? `${q[4]} Kills, ${q[5]} Deaths, ${q[6]} Assists. Show All Scores` : 'Show All Scores'); if (!board.hidden) show(true);
  }
  // (while the scores are open: what the bags hold may have changed)
  let boardT = 0; const again1 = (dt) => { if (board.hidden || (boardT += dt) < 1) return; boardT = 0; const s = board.querySelector('.vw-tabs'), y = s ? s.scrollTop : 0, h = table(); if (s && s.was !== h) { s.was = h; s.innerHTML = h; s.scrollTop = y; } };
  // ---------------------------------------------------------------- notices along the top, one after another
  const lines = []; let lineT = 0;
  function say(text, kind = 'bad') { if (lines.some((l) => l[0] === text)) return; lines.push([text, kind]); if (lines.length > 4) lines.splice(1, 1); }
  function stepLines(dt) { if (lineT > 0) { lineT -= dt; if (lineT <= 0.25) note.classList.remove('in'); if (lineT > 0) return; } if (!lines.length) { note.hidden = true; return; } const [t, kind] = lines.shift(); note.textContent = t; note.className = `vw-note ${kind}`; note.hidden = false; void note.offsetWidth; note.classList.add('in'); lineT = 3.2; hear(kind === 'bad' ? 'power_ready' : 'power_charge', { vol: 0.6, rate: kind === 'bad' ? 0.6 : 1.2 }); }
  // ---------------------------------------------------------------- the news from the server
  // (a shadow: whose it is, and which one)
  function at(k) { if (!w) return null; /* (gone to the lobby while a shot was still on its way) */ if (Array.isArray(k)) { const v = view3d(), e = v && v.shadeAt(k[0] === w.me ? 0 : k[0], k[1]); return e ? { x: e.x, y: (e.z || 0) + 0.75, z: e.y } : null; } if (k === w.me) return P.down ? null : { x: P.x, y: (P.up || 0) + 0.75, z: P.y }; const q = where(k); return q ? { x: q.x, y: (q.z || 0) + 0.75, z: q.y } : null; }
  // where somebody's blow landed: the nearest of that part to them
  function nearest(b, part, x, y) {
    if (part !== CORE) { const [X, Y] = AT[b][part], d = Math.hypot(x - X, y - Y) || 1; return [X + ((x - X) / d) * (WIDE + 0.12), Y + ((y - Y) / d) * (WIDE + 0.12)]; } const B = BASES[b], [r, A] = seen(B, x, y), R = Math.min(r, BODY[B.id]);
    return [B.x + B.way * Math.cos(A * RAD) * R, B.y - B.way * Math.sin(A * RAD) * R];
  }
  function take(n, me) {
    if (!n || place() === 'lobby') { if (w) quit(); return; } n.me = me; old = w; w = n; if (n.s != null) { const b = performance.now() - n.s * 1000; if (!old || old.round !== n.round || Math.abs(b - began) > 1200 || b < began) began = b; } if (!guard && view3d()) guard = view3d().guard(); counts();
    if (!old || old.round !== n.round || old.bases !== n.bases) { if (guard && old && old.round !== n.round) { guard.mend(); lines.length = 0; stopEnd(); again(true); } else if (guard) { guard.mend(); for (const b of [0, 1]) if (n.won != null && n.won === 1 - b && !n.why) guard.destroy(b); } old = null; warned = {}; for (const m of marks.flat()) m.was = null; if (n.won != null) finish(); return; }
    const T = performance.now() / 1000; for (const b of [0, 1]) for (const i of PARTS) {
      const c = n.bl[b][i][0] - old.bl[b][i][0], by = n.bl[b][i][1], mine = b === side(); if (!c) continue;
      if (by !== me || !guard) { const q = at(by); if (q && guard) { const [x, y] = nearest(b, i, q.x, q.z); blow(b, i, x, (i === CORE ? UPON : W.heightAt(x, y)) + 0.9, y); } }
      if (mine && n.kd.some((q) => q[0] === by)) { const key = i === CORE ? 'f' : 'b', t = i === CORE ? 'An Enemy Is Attacking The Fountain' : 'An Enemy Is Attacking Your Tower'; if (T - (warned[key] || -99) > CALM) say(t); warned[key] = T; }
    }
    for (const b of [0, 1]) for (let i = 0; i < CORE; i++) if (n.tw[b][i] <= 0 && old.tw[b][i] > 0) say(b === side() ? 'The Enemy Has Destroyed Your Tower' : 'Your Team Has Destroyed An Enemy Tower', b === side() ? 'bad' : 'good');
    for (const b of [0, 1]) if (n.open[b] && !old.open[b]) say(b === side() ? 'Your Fountain Can Be Attacked' : 'The Enemy Fountain Can Be Attacked', b === side() ? 'bad' : 'good');
    { const l = old.ts.length ? old.ts[old.ts.length - 1][0] : 0, v = view3d(); if (v) for (const [id, b, i, k] of n.ts) if (id > l) { v.towers.shoot(idOf(b, i), () => { const q = at(k); return q ? [q.x, q.z, q.y] : null; }); if (k === me) hear('power_charge', { vol: 0.45, rate: 1.3 }); } }
    for (const q of n.kd) { if (q[0] === me) continue; const o = old.kd.find((x) => x[0] === q[0]); if (o && !!o[8] !== !!q[8]) say(q[8] ? `${q[1] || 'A Player'} Is Away` : `${q[1] || 'A Player'} Is Back`, (q[3] === side()) === !!q[8] ? 'bad' : 'good'); }      // (an AI plays for them meanwhile)
    if (n.bases && (n.more || [])[side()] > 0 && !((old.more || [])[side()] > 0) && T - (warned.more || -999) > 90) { warned.more = T; say(`Your Team Is Behind: Kills Give ${Math.round(n.more[side()])}% More`, 'good'); }
    const last = old.shots.length ? old.shots[old.shots.length - 1][0] : 0; for (const [id, b, k] of n.shots) if (id > last && guard) { guard.fire(b, () => at(k)); if (k === me) hear('power_charge', { vol: 0.6 }); }
    if (n.won != null && old.won == null) finish();
  }
  // ---------------------------------------------------------------- the end
  function finish() {
    const lost = 1 - w.won, won = w.won === side(); if (over) return; stopGoing(); over = { t: 0, won, lost, told: false }; if (guard && !w.why) guard.destroy(lost); film = w.why ? null : { b: BASES[lost], t: 0 };      /* (given up: nothing fell) */ lines.length = 0; lineT = Math.min(lineT, 0.2);
  }
  function tell() {
    over.told = true; show(false); const v = over.won; hear(v ? 'power_ready' : 'slam', { vol: 1, rate: v ? 1 : 0.6 });
    const bits = Array.from({ length: 22 }, (_, i) => `<i style="--x:${(Math.random() * 100).toFixed(1)}%;--s:${(0.5 + Math.random()).toFixed(2)};--d:${(-Math.random() * 6).toFixed(2)}s;--l:${(3.5 + Math.random() * 3.5).toFixed(2)}s;--r:${Math.round(Math.random() * 360)}deg"></i>`).join('');
    const cracks = '<svg class="vw-cracks" viewBox="0 0 1000 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M500 280 430 210 452 150 380 96 396 40 340 0M500 280 590 226 640 250 720 170 800 182 880 90 1000 60M500 280 560 350 540 420 620 480 606 560M500 280 400 330 340 318 250 400 180 396 90 480 0 500M430 210 330 226 270 190 160 220 0 170M590 226 600 130 660 70 650 0M560 350 700 360 780 420 900 410 1000 470"/></svg>';
    const m = best(), mvp = m ? `<div class="vw-mvp"><span class="vw-face" ${face(m[2])}></span><div><small>${CROWN}MVP</small><b>${esc(m[1] || 'Player')}</b><i>${m[4]} / ${m[5]} / ${m[6]}</i></div></div>` : '';
    end.className = `vw-end ${v ? 'won' : 'lost'}`; end.innerHTML = `<div class="vw-sky" aria-hidden="true"><div class="vw-rays"></div>${v ? '' : cracks}<div class="vw-gem"></div><div class="vw-bits">${bits}</div></div><div class="vw-say">${word(v ? 'VICTORY' : 'DEFEAT', v ? 'V' : 'D')}<p>${w.why === 'left' ? 'The Enemy Team Left' : w.why ? (v ? 'The Enemy Team Surrendered' : 'Your Team Surrendered') : v ? 'Your Team Destroyed The Enemy Fountain' : 'Your Fountain Was Destroyed'}</p>${mvp}<div class="vw-tabs">${table()}</div><div class="vw-go"><button type="button">Back To Lobby</button></div></div>`;
    end.hidden = false; press(end.querySelector('button'), () => { stopEnd(); leave(); });
  }
  function stopEnd() { over = film = null; end.hidden = true; end.innerHTML = ''; P.free = 1; }
  // ---------------------------------------------------------------- Recall: five seconds, then home; and no wait until the next. (the owner, 15 Dec 2026: "Recall can be interrupted or cancelled by simply moving or attacking or when receiving
  // damage or skills from enemy and non player characters") Coming to a halt (SETTLE) is no moving yet; whatever held them before they began doesn't count, only what is new or lasts longer
  const SETTLE = 0.3, HOLDS = ['stun', 'slow', 'caught', 'drag', 'chill'];
  function retreat() {
    if (going) { stopGoing(); return; } if (!on() || over || P.down || P.hp <= 0 || !view3d()) return; going = { t: 0, light: guard ? guard.pillar(P.x, P.up || 0, P.y, GOING, side()) : null, x: P.x, y: P.y, busy: P.busy || 0, had: HOLDS.map((k) => P[k] || 0) }; back.classList.add('lit'); hear('power_ready', { vol: 0.6, rate: 0.7 }); emote('retreat');
  }
  function stopGoing() { if (!going) return; if (going.light) going.light.stop(); going = null; back.classList.remove('lit'); }
  // struck by anybody at all: it is off
  const broken = (text) => { stopGoing(); say(text); hear('palm', { vol: 0.5 }); };
  function hurt(d) { if (going && d > 0) broken('Recall Interrupted'); }
  // they attack, or set about it
  function act() { if (going) broken('Recall Cancelled'); }
  // what has become of them since the last picture: '' nothing, 'by' somebody did something to them, 'own' they moved or attacked
  function stirred(g) {
    const had = g.had, busy = g.busy; g.had = HOLDS.map((k) => P[k] || 0); g.busy = P.busy || 0; if (P.seized || P.push || P.haul || g.had.some((v, i) => v > had[i] + 1e-6)) return 'by';
    if (g.t < SETTLE) { g.x = P.x; g.y = P.y; return P.jumped || P.z > 0 || g.busy > busy + 1e-6 ? 'own' : ''; } return g.busy > busy + 1e-6 || P.z > 0 || P.warp || P.move !== 'stand' || Math.hypot(P.x - g.x, P.y - g.y) > 0.15 ? 'own' : '';
  }
  function stepGoing(dt) {
    back.hidden = !on(); if (!going) return; if (P.down || !on()) { stopGoing(); return; } const by = stirred(going); if (by) { broken(by === 'by' ? 'Recall Interrupted' : 'Recall Cancelled'); return; } going.t += dt; if (going.light) going.light.move(P.x, P.up || 0, P.y);
    if (going.t >= GOING) { stopGoing(); again(); if (guard) guard.arrive(P.x, P.up || 0, P.y, side()); emote('arrived'); }
  }
  // ---------------------------------------------------------------- where nobody may go: into any base but by a stair (which no shield guards any more: the towers before it do). From (x, y) to where P is now
  // (`who`: the side of whoever goes there, -1 for the titans, who have none)
  function may(x, y, X, Y) {
    for (const b of BASES) { const [r] = seen(b, X, Y); if (r >= FLOOR) continue; const [q, c] = seen(b, x, y); if (q < FLOOR || (q <= FOOT && stairAt(b, c) >= 0)) continue; return false; }
    return true;
  }
  // (the shadows and the titans by the same rule as the players: `pass` from one place to the next, `open` whether they can be there at all; a titan, -1, never in a base)
  const pass = (x, y, X, Y) => !on() || may(x, y, X, Y);
  const open = (X, Y, who = side()) => !on() || who >= 0 || BASES.every((b) => seen(b, X, Y)[0] > FOOT);
  function keep(x, y) {
    if (P.free) { P.free = 0; return; } if (!on() || (x === P.x && y === P.y) || may(x, y, P.x, P.y)) return; const X = P.x, Y = P.y, put = (a, b) => { P.x = a; P.y = b; };
    if (may(x, y, X, y) && Math.abs(X - x) > 1e-4) put(X, y); else if (may(x, y, x, Y) && Math.abs(Y - y) > 1e-4) put(x, Y); else put(x, y);
    P.warp = P.pounce = P.push = P.haul = P.iai = P.lunge = null; if (P.leap) P.leap = null; const f = W.heightAt(P.x, P.y), up = P.floor + P.z; P.z = Math.max(0, up - f); P.floor = f; P.up = f + P.z;
  }
  // ---------------------------------------------------------------- what of the enemy's base can be struck from here, and where: the spot this player looks at, or else the nearest
  function targets(yaw) {
    if (!on() || over) return []; const b = foe(), B = BASES[b], [r] = seen(B, P.x, P.y), out = [], dx = -Math.sin(yaw), dy = -Math.cos(yaw), put = (i, x, y) => out.push({ part: i, x, y, z: i === CORE ? UPON : Math.max(W.heightAt(x, y), Math.min(P.up || 0, 2.4)), d: Math.max(1, Math.hypot(x - P.x, y - P.y)) });
    if (r < FLOOR) { if (w.open[b]) { let hit = null; for (let s = 0; s < 14 && !hit; s += 0.1) { const x = P.x + dx * s, y = P.y + dy * s; if (seen(B, x, y)[0] <= BODY[B.id]) hit = [x, y]; } put(CORE, ...(hit || nearest(b, CORE, P.x, P.y))); } else if ((warned.shut || 0) < performance.now()) { warned.shut = performance.now() + 25000; say('Destroy Both Towers Of A Lane First'); } }
    for (let i = 0; i < CORE; i++) if (w.tw[b][i] > 0) { const [X, Y] = AT[b][i]; if (Math.hypot(X - P.x, Y - P.y) < 42) put(i, ...nearest(b, i, P.x, P.y)); }
    return out;
  }
  // a blow lands on a tower or a fountain, seen by everybody
  function blow(b, part, x, z, y) { if (guard) guard.struck(b, part, x, z, y); const v = view3d(); if (v && part !== CORE) v.towers.flash(idOf(b, part)); }
  function hit(part, d, x, z, y) { if (!on() || over || !(d > 0)) return; sendHit(part, +d.toFixed(2)); blow(foe(), part, x, z, y); const m = marks[foe()][part]; m.felt = 4; }
  // (the owner, 14 Dec 2026: "Characters on their bases gradually heal until full health") on their own base, its stairs too: ten health a second, with the green of healing round them
  function home() { if (!on() || over || P.down) return false; const b = BASES[side()], [r, a] = seen(b, P.x, P.y); return r < FLOOR || (r <= FOOT && stairAt(b, a) >= 0); }
  function resting(dt) {
    if (!(P.hp > 0) || P.hp >= 100 || !home()) return;
    P.hp = Math.min(100, P.hp + tune('base.mend', 10) * dt); if (!P.healing) view3d().heal(0.6);
  }
  // ---------------------------------------------------------------- each moment
  const num = (v) => Math.ceil(v).toLocaleString('en-US');
  function frame(dt, vw, vh) {
    const v = view3d(); if (!w || !v) return; if (!guard) guard = v.guard(); again1(dt); stepLines(dt); stepGoing(dt); resting(dt); const hide = !on(); for (const e of [score, list]) if (e.hidden !== (place() === 'lobby')) e.hidden = place() === 'lobby'; root.classList.toggle('war', place() !== 'lobby'); root.classList.toggle('war-over', !!over); root.classList.toggle('war-slim', vw < 540); root.classList.toggle('war-tight', vw < 800); if (!over && w.s != null) { const s = Math.max(0, Math.floor((performance.now() - began) / 1000)), t = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; if (t !== told) score.children[1].textContent = told = t; }
    v.towers.set(hide ? [] : AT.flatMap((l, b) => l.map(([x, y], i) => ({ id: idOf(b, i), side: b, x, y, hp: Math.max(0, w.tw[b][i]) / full(i), dead: w.tw[b][i] <= 0, r: w.tf, hot: w.ta[b][i] === w.me }))));
    // (the owner, 15 Dec 2026: "When a player steps into the rocky ground for the first time, add a notification") once in every battle
    if (!warned.wild && !P.down && P.hp > 0 && !over && wild(P.x, P.y) < 0) { warned.wild = 1; lines.length = 0; say('Warning! Titans Territory'); }
    if (guard) guard.update(dt, hide ? null : { aim: w.aim.map((k) => (k == null || over ? null : () => at(k))) });
    // (the owner, 13 Dec 2026: "make the health bars of the stairs and fountain fixed to their location and only visible when near. And should not be visible when out of view or at the back of the base") each stays over its
    // own tower or fountain (a tower's under the top of the screen when one stands right by it), as big as it is far, and is only there for somebody near it (the fountain's: on that base's floor, where it can be struck) who can really see it: not past the edge of the screen, not through a wall
    for (let b = 0; b < 2; b++) for (const i of PARTS) {
      const m = marks[b][i], has = left(b, i), B = BASES[b]; let p = null, d = 99; if (!hide && has > 0 && !over) {
        const core = i === CORE, [x, y] = core ? [B.x, B.y] : AT[b][i], far = Math.hypot(P.x - x, P.y - y), h = core ? UPON + 1.15 : TOP + 0.55;
        if (core ? seen(B, P.x, P.y)[0] < FLOOR : far < w.tf + 8) { p = v.point(x, h, y); d = v.away(x, h, y); if (p && !core && p[1] < 0.14 && p[1] > -1.2) p = [p[0], 0.14]; if (p && (p[0] < 0.02 || p[0] > 0.98 || p[1] < 0.03 || p[1] > 0.97 || !v.sees(x, core ? h : TOP + 0.2, y))) p = null; } }
      if (m.hidden === !!p) m.hidden = !p; if (!p) continue; m.style.transform = `translate(${(p[0] * vw).toFixed(1)}px, ${(p[1] * vh).toFixed(1)}px) translate(-50%, -100%) scale(${Math.max(0.5, Math.min(1.05, 9 / d)).toFixed(3)})`;
      if (m.was !== has) { m.was = has; m.firstChild.firstChild.style.transform = `scaleX(${(has / full(i)).toFixed(4)})`; m.lastChild.textContent = num(has); m.dataset.side = b === side() ? 'us' : 'em'; }
    }
    if (over) { over.t += dt; if (film) film.t += dt; P.stun = Math.max(P.stun || 0, 0.15); if (over.t > (w && w.why ? 0.9 : 4.6) && !over.told) tell(); if (over.told) { if (over.t > 5.2) film = film && over.t > 6.4 ? null : film; } }
  }
  function quit() { stopGoing(); if (over) stopEnd(); w = old = null; listed = ''; lines.length = 0; note.hidden = true; show(false); for (const m of marks.flat()) m.hidden = true; score.hidden = list.hidden = true; root.classList.remove('war', 'war-over'); if (guard) { guard.mend(); guard.update(0.5, null); } }
  press(back, retreat);
  return { home, take, frame, keep, pass, open, targets, hit, hurt, act, retreat, quit, film: () => film, ended: () => !!over, side: () => (w && w.bases ? w.side : null), on, quick: () => on() && Math.min(...BASES.map((b) => Math.hypot(P.x - b.x, P.y - b.y))) < 60, beat: (n = 1) => { if (w && !over) sendKill(n); }, info: () => ({ w, going: going && going.t, over, line: note.hidden ? '' : note.textContent, guard: guard && guard.info() }), show };
}
