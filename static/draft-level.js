// Levels in a battle, as this player sees and feels them (the owner, 13 Dec 2026: "Level up / xp system on all characters ... Level 1 all stats is -3. All attacks are available. Level 2 ... +1 on all stats ... No max level").
// The server keeps them (src/draft_level.rs): XP for beating somebody (the more, the better their KDA), for helping, for the practice enemy, a great deal for a titan and twice that from ten minutes on, and a level every five
// minutes. Level 4 is the character as they are; `plus` is how much every stat is above or below that, for draft-stats.js.
// Here: the badge and the bar of XP under the health, what has just given XP, and Level Up.
const START = 3, WHY = ['Kill', 'Assist', 'Titan', '5 Minutes', 'Kill', 'Creep'];

export function createLevel({ root, hear, onUp = () => {} }) {
  const el = (cls, html) => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; e.hidden = true; root.append(e); return e; };
  const badge = el('lv-me', '<b>1</b>'), bar = el('lv-xp', '<i></i>'), gain = el('lv-gain', ''), up = el('lv-up', '<span>Level Up</span><b></b><small>All Stats +1</small>');
  badge.setAttribute('role', 'status'); bar.setAttribute('role', 'meter'); bar.setAttribute('aria-label', 'XP'); bar.setAttribute('aria-valuemin', '0'); let all = new Map(), me = 0, seen = null, was = 0, upT = 0;
  const level = (k) => (all.get(k) || [0, 0])[1] || 0;
  function say(id, why, n) { const p = document.createElement('p'); p.className = why === 2 ? 'big' : ''; p.textContent = `+${n} XP · ${WHY[why] || ''}`; gain.hidden = false; gain.prepend(p); while (gain.children.length > 3) gain.lastChild.remove(); setTimeout(() => { p.remove(); if (!gain.children.length) gain.hidden = true; }, 2600); }
  // (fallen: not over the countdown, but as soon as they are back)
  let more = 0; function rise(l) {
    clearTimeout(upT); const d = document.getElementById('dgDown'); if (d && !d.hidden) { upT = setTimeout(() => { if (was) rise(was); }, 250); return; }
    up.querySelector('b').textContent = l; up.querySelector('small').textContent = `All Stats +${more}`; more = 0; up.hidden = true; void up.offsetWidth; up.hidden = false; upT = setTimeout(() => { up.hidden = true; }, 2200); hear('power_ready', { vol: 0.8, rate: 1.15 }); onUp(l);
  }
  // the server's news: nothing while there is no battle
  function take(n, k) {
    if (!n) { if (all.size || !badge.hidden) { all = new Map(); was = more = 0; seen = null; badge.hidden = bar.hidden = gain.hidden = up.hidden = true; gain.textContent = ''; } return; }
    me = k; all = new Map(n.all.map((x) => [x[0], x])); const m = all.get(me); if (!m) return; const [, l, into, need] = m;
    if (badge.hidden) badge.hidden = bar.hidden = false; const b = badge.firstChild, t = String(l); if (b.textContent !== t) { b.textContent = t; badge.setAttribute('aria-label', `Level ${t}`); } const xp = `${Math.floor(into)}/${need}`;
    if (bar.dataset.n !== xp) { bar.dataset.n = xp; bar.setAttribute('aria-valuemax', need); bar.setAttribute('aria-valuenow', Math.floor(into)); bar.firstChild.style.setProperty('--v', Math.max(0, Math.min(1, into / need)).toFixed(3)); }
    const last = n.gains.length ? n.gains[n.gains.length - 1][0] : 0; if (seen == null || last < seen) seen = was ? 0 : last; for (const [id, why, xp] of n.gains) if (id > seen) say(id, why, xp); seen = Math.max(seen, last);
    if (was && l > was) { more += l - was; rise(l); } was = l;
  }
  return { take, level, part: (k) => { const m = all.get(k); return m ? Math.max(0, Math.min(1, m[2] / m[3])) : 0; }, plus: (k = me) => (level(k) ? level(k) - START - 1 : 0), info: () => ({ me, all: [...all.values()] }) };
}
