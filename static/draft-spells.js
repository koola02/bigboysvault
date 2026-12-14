// The battle spells (the owner, 14 Dec 2026: "The button is right beside the jump / A character can choose a battle spell after picking before the match loading for 10s"): which one this player carries, the button, its
// wait, and what it does to them. Their numbers: static/draft-items.js, and the Adjust menu. What a spell does to a blow is worked out by the server, which is told which are on (`bits`): 1 Inspire, 2 Vengeance,
// 4 a shield, 8 Sprint, 16 Purify, 32 just after a Flicker. How they look on everybody: static/draft-auras.js.
import { SPELLS } from '/static/draft-items.js?v=201';
import { tune } from '/static/draft-tune.js?v=201';
export const BITS = { inspire: 1, vengeance: 2, aegis: 4, sprint: 8, purify: 16, flicker: 32 }, spellPic = (id) => `/static/draft-shop/spell_${id}.webp?v=1`;
const KEEP = 'draftSpell', own = (id) => SPELLS.find((s) => s.id === id) || SPELLS[0];
const get = () => { try { return own(localStorage.getItem(KEEP)).id; } catch (_) { return SPELLS[0].id; } }; let mine = get();
export const chosen = () => mine; export function choose(id) { mine = own(id).id; try { localStorage.setItem(KEEP, mine); } catch (_) { /* private browsing */ } }
export const n = (id, what) => { const s = own(id); return tune(`spell.${id}.${what}`, s[what] ?? ((s.fx && s.fx[what]) || 0)); };
const says = (id) => own(id).does.replace(/\{(\w+)\}/g, (_, k) => n(id, k));
// the six to choose from (the lobby's: static/draft-lobby-ui.js)
export const choices = () => `<section class="sp-pick"><div role="radiogroup" aria-label="Battle Spell">${SPELLS.map((s) => `<button type="button" role="radio" aria-checked="${s.id === mine}" data-spell="${s.id}"><img src="${spellPic(s.id)}" alt="" draggable="false"><b>${s.name}</b></button>`).join('')}</div><p><b>${own(mine).name}:</b> ${says(mine)}. <i>Ready Again After ${Math.round(n(mine, 'wait'))} Seconds</i></p></section>`;

// `flash(metres)`: the player to as far as that on their way, if there is anywhere to stand; `free()`: nothing holds them any more; `cover(amount, secs)`: the shield; `others(k)`: what is on somebody else
export function createSpells({ btn, P, can, hear, flash, free, cover, others, level }) {
  const img = btn.querySelector('img'), wait = btn.querySelector('.dg-wait'); let left = 0, on = '', go = 0, was = '', at = Date.now();
  const is = (id) => on === id && go > 0;
  function cast() {
    if (left > 0 || !can()) { hear('ui_tap', { vol: 0.6, rate: 0.6 }); return; } const id = mine, secs = n(id, 'secs');
    if (id === 'flicker' && !flash(n(id, 'power'))) { hear('ui_tap', { vol: 0.6, rate: 0.6 }); return; } if (id === 'purify' || id === 'sprint') free(); if (id === 'aegis') cover(n(id, 'power') + n(id, 'more') * Math.max(0, level() - 1), secs);
    on = id; go = secs; left = n(id, 'wait'); at = Date.now(); hear(id === 'flicker' ? 'power_throw' : 'power_charge', { vol: 0.8, rate: { flicker: 1.5, inspire: 1.2, sprint: 1.5, aegis: 0.9, purify: 1.35, vengeance: 0.7 }[id] });
  }
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); cast(); }); btn.addEventListener('click', (e) => { if (e.detail === 0) cast(); }); btn.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('keydown', (e) => { if (e.repeat || e.target instanceof HTMLInputElement || (e.key !== 'r' && e.key !== 'R') || btn.hidden) return; cast(); });
  return {
    is, n, bits: (k) => (k == null ? (go > 0 ? BITS[on] : 0) : others(k)), cast, left: () => left,
    // Sprint and Purify: faster, and nothing holds them
    pace: () => (is('sprint') ? 1 + n('sprint', 'power') / 100 : is('purify') ? 1 + n('purify', 'power') / 100 : 1), steady: () => is('purify'), light: () => is('sprint') || is('purify'),
    again() { left = go = 0; },      // (a new battle)
    step(dt, shown, covered) {
      const t = Date.now(), d = Math.max(0, (t - at) / 1000); at = t; if (left > 0) left = Math.max(0, left - d); if (go > 0 && ((go -= dt) <= 0 || P.down || (on === 'aegis' && !covered))) go = 0;
      if (btn.hidden === shown) btn.hidden = !shown; if (!shown) return; if (was !== mine) { was = mine; img.src = spellPic(mine); btn.setAttribute('aria-label', own(mine).name); btn.querySelector('.dg-cap').textContent = own(mine).name; }
      btn.classList.toggle('lit', go > 0); btn.classList.toggle('wait', left > 0); const s = Math.ceil(left); wait.hidden = s <= 0; if (s > 0) { wait.style.setProperty('--p', (1 - left / Math.max(0.1, n(mine, 'wait'))).toFixed(3)); if (wait.textContent !== String(s)) wait.textContent = s; }
    },
    info: () => ({ mine, left, on: go > 0 ? on : '', go }),
  };
}
