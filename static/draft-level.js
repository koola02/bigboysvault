// Levels in a battle, as this player sees and feels them (the owner, 13 Dec 2026: "Level up / xp system on all characters ... Level 1 all stats is -3. All attacks are available. Level 2 ... +1 on all stats ... No max level").
// The server keeps them (src/draft_level.rs): XP for beating somebody (the more, the better their KDA), for helping, for the practice enemy, a great deal for a titan and twice that from ten minutes on, and a level every five
// minutes. Level 4 is the character as they are; `plus` is how much every stat is above or below that, for draft-stats.js.
// (the owner, 15 Dec 2026: "Attacks upgrade do not unlock based on the match clock, they unlock strictly through your Hero Level ... caps at Level 15 ... an indicator will show up above the attack button/s. The player will
// manual click that to upgrade or unlock") So now: XP alone, fifteen levels, each of them a point for the basic attack, the second or the super, which is locked until level 3. What an upgrade does: static/draft-kits.js.
// (the owner, 19 Dec 2026: "during level ups there should be no need to level up basic attack obviously, it grows automatically ... only skills are supposed to have manual levelling") the basic attack grows by itself with every level from the fourth on; a
// point, at level 2 and at every odd one, is for the second attack or the super.
// Here: the badge and the bar of XP under the health, what has just given XP, Level Up, and over each attack's button the arrow that spends a point, the dots that count them, the lock on the super.
import { tune } from '/static/draft-tune.js?v=201';
const START = 3, WHY = ['Kill', 'Assist', 'Titan', 'Free Level', 'Kill', 'Creep', 'Tower'];
// how often each can be upgraded: basic, second, super (the same in src/draft_level.rs, as is `can`)
export const RANKS = [6, 6, 3], NAMES = ['Basic Attack', 'Second Attack', 'Super Attack'], points = (l) => 1 + (l >= 2 ? 1 : 0) + Math.floor((l - 1) / 2);
export const superAt = (r = 0) => tune('rule.superat', 3) + tune('rule.supermore', 4) * r;
const can = (m, r, i) => !!m && i > 0 && r[1] + r[2] < points(m[1]) && r[i] < RANKS[i] && m[1] >= (i === 2 ? superAt(r[2]) : 1);

// `btns`: the three attacks' buttons; `act`: asks the server; `off`: nobody can spend anything just now (the battle is over)
export function createLevel({ root, hear, onUp = () => {}, btns = [], act = () => {}, off = () => false }) {
  const el = (cls, html) => { const e = document.createElement('div'); e.className = cls; e.innerHTML = html; e.hidden = true; root.append(e); return e; };
  const badge = el('lv-me', '<b>1</b>'), bar = el('lv-xp', '<i></i>'), gain = el('lv-gain', ''), up = el('lv-up', '<span>Level Up</span><b></b><small>All Stats +1</small>');
  badge.setAttribute('role', 'status'); bar.setAttribute('role', 'meter'); bar.setAttribute('aria-label', 'XP'); bar.setAttribute('aria-valuemin', '0'); let all = new Map(), me = 0, seen = null, was = 0, upT = 0;
  const level = (k) => (all.get(k) || [0, 0])[1] || 0, full = (m) => (!m ? 0 : m[3] ? Math.max(0, Math.min(1, m[2] / m[3])) : 1);      // (the highest level: all of it)
  function say(id, why, n) { const p = document.createElement('p'); p.className = why === 2 ? 'big' : ''; p.textContent = `+${n} XP · ${WHY[why] || ''}`; gain.hidden = false; gain.prepend(p); while (gain.children.length > 3) gain.lastChild.remove(); setTimeout(() => { p.remove(); if (!gain.children.length) gain.hidden = true; }, 2600); }
  // (fallen: not over the countdown, but as soon as they are back)
  let more = 0; function rise(l) {
    clearTimeout(upT); const d = document.getElementById('dgDown'); if (d && !d.hidden) { upT = setTimeout(() => { if (was) rise(was); }, 250); return; }
    up.querySelector('b').textContent = l; up.querySelector('small').textContent = `All Stats +${more}${l > 3 ? ' · Stronger Basic Attack' : ''}`; more = 0; up.hidden = true; void up.offsetWidth; up.hidden = false; upT = setTimeout(() => { up.hidden = true; }, 2200); hear('power_ready', { vol: 0.8, rate: 1.15 }); onUp(l);
  }
  // ---------------------------------------------------------------- the attack points
  // what has been asked for and the server hasn't said yet: [to what, when]; so the arrow goes at once, and is there again if nothing came of it
  const asked = [null, null, null], own = [0, 0, 0]; let drawn = '', hinted = 0;
  const ranks = (k = me) => { const m = all.get(k); return m && m.length > 6 ? (k === me ? own : [m[4], m[5], m[6]]) : null; };
  const ups = btns.map((b, i) => {
    if (!i) return { b };      // (the basic attack: nothing to press)
    const u = document.createElement('button'), dots = document.createElement('span'); u.type = 'button'; u.className = `lv-plus p${i}`; u.hidden = true; u.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4l8 8.500h-4.700V20H8.700v-7.500H4z"/></svg>';
    dots.className = 'lv-dots'; dots.hidden = true; dots.innerHTML = '<i></i>'.repeat(RANKS[i]); dots.setAttribute('aria-hidden', 'true'); b.append(dots); b.parentNode.append(u);
    u.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); raise(i); }); u.addEventListener('click', (e) => { if (e.detail === 0) raise(i); }); u.addEventListener('contextmenu', (e) => e.preventDefault());
    return { b, u, dots };
  });
  if (btns[2]) { const s = document.createElement('span'); s.className = 'lv-lock'; s.hidden = true; s.setAttribute('aria-hidden', 'true'); s.innerHTML = '<svg viewBox="0 0 24 24"><path d="M7 10V7.500a5 5 0 0 1 10 0V10h.500A1.500 1.500 0 0 1 19 11.500v7a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 5 18.500v-7A1.500 1.500 0 0 1 6.500 10zm2.300 0h5.400V7.500a2.700 2.700 0 0 0-5.400 0z"/></svg>'; btns[2].append(s); ups[2].lock = s; }
  const hint = document.createElement('p'); hint.className = 'dg-dry'; hint.hidden = true; hint.setAttribute('role', 'status'); root.append(hint);
  function raise(i) {
    const m = all.get(me); if (off() || !can(m, own, i)) return false; own[i] += 1; asked[i] = [own[i], performance.now()]; act({ do: 'up', n: i, t: own[i] }); hear('power_ready', { vol: 0.9, rate: 1 + 0.1 * i });
    const { b } = ups[i] || {}; if (b) { b.classList.remove('lv-did'); void b.offsetWidth; b.classList.add('lv-did'); setTimeout(() => b.classList.remove('lv-did'), 700); } paint(); return true;
  }
  function paint() {
    const m = all.get(me), on = !!m && m.length > 6, open = on && !off(), t = on ? `${own}|${m[1]}|${open}|${superAt()}|${superAt(own[2])}` : ''; if (t === drawn) return; drawn = t;
    ups.forEach(({ b, u, dots, lock }, i) => {
      if (!u) return;
      const c = open && can(m, own, i), shut = on && i === 2 && !own[2]; if (c && u.hidden) { u.classList.remove('in'); void u.offsetWidth; u.classList.add('in'); } u.hidden = !c; if (c) u.setAttribute('aria-label', shut ? `Unlock ${NAMES[i]}` : `Upgrade ${NAMES[i]}`);
      dots.hidden = !on || shut; [...dots.children].forEach((d, n) => d.classList.toggle('on', n < own[i])); if (lock) { lock.hidden = !shut; b.classList.toggle('locked', shut); }
    });
  }
  const locked = () => { const r = ranks(); return !!r && !r[2]; };
  // the super pressed while it is locked
  function why() { const m = all.get(me); if (!m) return; clearTimeout(hinted); hint.textContent = can(m, own, 2) ? 'Tap The Arrow To Unlock' : m[1] < superAt() ? `Super Unlocks At Level ${superAt()}` : 'No Attack Point Left'; hint.hidden = true; void hint.offsetWidth; hint.hidden = false; hinted = setTimeout(() => { hint.hidden = true; }, 1100); hear('ui_tap', { vol: 0.6, rate: 0.6 }); }

  // the server's news: nothing while there is no battle
  function take(n, k) {
    if (!n) { if (all.size || !badge.hidden) { all = new Map(); was = more = 0; seen = null; badge.hidden = bar.hidden = gain.hidden = up.hidden = true; gain.textContent = ''; asked.fill(null); own.fill(0); paint(); } return; }
    me = k; all = new Map(n.all.map((x) => [x[0], x])); const m = all.get(me); if (!m) { paint(); return; } const [, l, into, need] = m;
    if (m.length > 6) own[0] = m[4]; for (let i = 1; i < 3 && m.length > 6; i++) { const a = asked[i], r = m[4 + i]; if (a && r < a[0] && performance.now() - a[1] < 4000) continue; asked[i] = null; own[i] = r; } paint();
    if (badge.hidden) badge.hidden = bar.hidden = false; const b = badge.firstChild, t = String(l); if (b.textContent !== t) { b.textContent = t; badge.setAttribute('aria-label', `Level ${t}`); } const xp = need ? `${Math.floor(into)}/${need}` : 'max';
    if (bar.dataset.n !== xp) { bar.dataset.n = xp; bar.setAttribute('aria-valuemax', need || 1); bar.setAttribute('aria-valuenow', need ? Math.floor(into) : 1); bar.firstChild.style.setProperty('--v', full(m).toFixed(3)); }
    const last = n.gains.length ? n.gains[n.gains.length - 1][0] : 0; if (seen == null || last < seen) seen = was ? 0 : last; for (const [id, why, xp] of n.gains) if (id > seen) say(id, why, xp); seen = Math.max(seen, last);
    if (was && l > was) { more += l - was; rise(l); } was = l;
  }
  return { take, level, ranks, raise, locked, why, can: (i) => !off() && can(all.get(me), own, i), part: (k) => full(all.get(k)), plus: (k = me) => (level(k) ? level(k) - START - 1 : 0), info: () => ({ me, all: [...all.values()] }) };
}
