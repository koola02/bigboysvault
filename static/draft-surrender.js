// Surrender (the owner, 13 Dec 2026): the one way out of a battle. In the Menu; in a match between two sides it is the side's to decide: whoever asks has voted for it, the others are asked in a small window
// while they play on, and half of them is enough; with four or five on a side nobody asks in the first five minutes, until the ninth all must agree, then all but one (the owner, 18 Dec 2026). A vote that fails can't be asked for again for five minutes. The server counts (src/draft_surrender.rs). In the casual game, and where there are no sides,
// it is only that player who goes: the battle is everybody's.
const LONG = 30;

export function createSurrender({ root, act, kind, hear, exit, close, nameOf }) {
  const el = (tag, cls, html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; e.innerHTML = html; return e; }, esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const box = el('div', 'su-vote'), note = el('div', 'su-note'); box.hidden = note.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Surrender Vote'); note.setAttribute('role', 'status'); root.append(box, note);
  let now = null, me = 0, got = 0, shown = '', failed = null, entry = null, noteT = 0, tick = 0;
  // what the server says of this side, and whose page this is; nothing: no match between sides
  function take(s, k, over) {
    me = k; if (!s || over) { now = null; failed = null; draw(); entryDraw(); return; } got = performance.now();
    if (failed != null && s.failed !== failed) { say('Vote Failed. The Match Goes On'); hear('ui_tap'); } const was = now && now.poll; failed = s.failed; now = s; if (s.poll && !was) hear('power_ready', { vol: 0.5 }); draw(); entryDraw();
  }
  function say(t) { note.textContent = t; note.hidden = false; clearTimeout(noteT); noteT = setTimeout(() => { note.hidden = true; }, 4200); }
  const left = (n) => Math.max(0, Math.ceil(n - (performance.now() - got) / 1000)), clock = (n) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
  // ---------------------------------------------------------------- the vote: small, along the top, so that everybody can play on
  function draw() {
    const p = now && now.poll; box.hidden = !p; clearInterval(tick); if (!p) { shown = ''; return; } tick = setInterval(time, 250);
    const voted = p.yes.includes(me) || p.no.includes(me), k = JSON.stringify([p.by, p.yes, p.no, now.n, now.need]); if (k !== shown) {
      shown = k; const pips = [...p.yes.map(() => 'yes'), ...p.no.map(() => 'no'), ...Array(Math.max(0, now.n - p.yes.length - p.no.length)).fill('')];
      box.innerHTML = `<p><b>${p.by === me ? 'You Want' : `${esc(nameOf(p.by) || 'A Teammate')} Wants`} To Surrender</b><span>${p.yes.length} Of ${now.need} Votes</span></p><div class="su-pips" role="img" aria-label="${p.yes.length} For, ${p.no.length} Against">${pips.map((c) => `<i class="${c}"></i>`).join('')}</div>${voted ? `<p class="su-wait">${p.no.includes(me) ? 'You Voted No' : 'You Voted Yes'}</p>` : '<div class="su-acts"><button type="button" data-v="0">Play On</button><button type="button" class="yes" data-v="1">Surrender</button></div>'}<div class="su-time"><u></u></div>`;
    } time();
  }
  function time() { const p = now && now.poll, u = box.querySelector('.su-time u'); if (p && u) u.style.transform = `scaleX(${Math.max(0, (p.left - (performance.now() - got) / 1000) / LONG).toFixed(3)})`; }
  const press = (b, fn) => { b.addEventListener('pointerdown', (e) => { const q = e.target.closest('button'); if (q) { e.preventDefault(); e.stopPropagation(); fn(q); } }); b.addEventListener('click', (e) => { const q = e.target.closest('button'); if (q && e.detail === 0) fn(q); }); };
  press(box, (q) => { hear('ui_tap'); act({ do: 'vote', t: +q.dataset.v }); for (const b of box.querySelectorAll('button')) b.disabled = true; });
  // ---------------------------------------------------------------- in the Menu
  function row() { entry = el('div', 'su-row'); entry.dataset.step = ''; entryDraw(); return entry; }
  // kind(): 'sides', a match between two sides; 'all', everybody for themselves; 'casual'; 'over', decided already
  function entryDraw() {
    if (!entry) return; const K = kind(), sides = K === 'sides', s = entry.dataset.step, wait = now ? left(now.wait) : 0, vote = now && now.poll, n = now ? now.n : 1, need = now ? now.need : 1; let h;
    if (K === 'over') h = '<button type="button" data-do="yes">Back To Lobby</button>';
    else if (vote) h = '<p>Your Team Is Voting</p>';
    else if (wait > 0) h = now.failed ? `<p>Your Team Voted To Play On. Surrender Comes Back In <b>${clock(wait)}</b></p>` : `<p>You Can Surrender In <b>${clock(wait)}</b></p>`;
    else if (s === 'ask') h = `<p><b>${sides ? 'Surrender The Match?' : 'Surrender And Go Back To The Lobby?'}</b> ${!sides ? 'The Others Play On Without You' : n === 1 ? 'You Lose The Match' : need === 1 ? 'One Vote Ends It: Your Team Loses' : `Your Team Votes: ${need} Of ${n} Must Agree`}</p><button type="button" data-do="no">Play On</button><button type="button" class="yes" data-do="yes">Surrender</button>`;
    else h = '<button type="button" class="yes" data-do="ask">Surrender</button>';
    if (entry.was !== h) { entry.was = h; entry.innerHTML = h; }
  }
  root.addEventListener('click', (e) => {
    const b = e.target.closest('.su-row [data-do]'); if (!b || !entry) return; const d = b.dataset.do; hear('ui_tap'); if (d === 'ask') { entry.dataset.step = 'ask'; entryDraw(); const y = entry.querySelector('[data-do="no"]'); if (y) y.focus({ preventScroll: true }); }
    else if (d === 'no') { entry.dataset.step = ''; entryDraw(); } else { entry.dataset.step = ''; close(); if (kind() === 'sides') act({ do: 'surrender' }); else exit(); }
  });
  setInterval(() => { if (entry && entry.isConnected) entryDraw(); }, 500);
  return { take, row, info: () => ({ now, vote: !box.hidden, note: note.hidden ? '' : note.textContent }) };
}
