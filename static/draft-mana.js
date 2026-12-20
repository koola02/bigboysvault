// Mana (the owner, 14 Dec 2026: "deep dive on how mana works on moba games and apply it perfectly on our game with our current numbers"). As in League of Legends, Dota 2 and Mobile Legends:
//   the basic attack is free; the second attack and the super each cost mana, paid the moment they go off; without enough of it they don't go off; it comes back by itself, slowly, fighting or not, quickly at one's own
//   base (a tenth of it a second, as League's) and whole after a fall; every level more of it, and more of it back, the costs staying what they are; when there is room for more, the part that is full stays the part
//   that is full (Dota's). From full, each of them has its second and its super nearly twice, as a mage or a marksman there has at level 1; after that, about one in three. The Heal button and Retreat are free, as Mobile
//   Legends' battle spells and Recall; so is all that goes on after the button (Kairi's four balls and his beam, the samurai's stop, sending a shadow).
// P.mp: how much of it is left, 0 to 1. The same numbers for the AI players: src/draft_bot.rs (KITS, `mana`), and a check there that they are.
import { tune } from '/static/draft-tune.js?v=201';
// how much at level 1, how much comes back in 5 seconds, what the second attack costs, what the super costs
export const MANA = {
  kaede: [100, 3, 20, 35],
  russguy: [80, 2.5, 15, 30],
  taurion: [80, 2.5, 15, 30],
  ray: [120, 4, 30, 45],
  emissary: [120, 4, 30, 45],
  yuna: [120, 4.5, 25, 45],
  nerea: [100, 3, 20, 35],
  felis: [100, 3, 20, 35],
  reaper: [100, 3, 20, 35],
};
export const MORE = 10, HOME = 10;      // per cent: so much more with each level; so much of all of it a second at one's own base
const of = (id) => MANA[id] || MANA.kaede, level = (n) => 1 + (Math.max(0, n - 1) * tune('rule.manalevel', MORE)) / 100;
export const most = (id, lv = 1) => Math.max(1, tune(`c.${id}.mana`, of(id)[0]) * level(lv)), back = (id, lv = 1) => (tune(`c.${id}.regen`, of(id)[1]) * level(lv)) / 5;
export const cost = (id, part) => (part === 'second' || part === 'skill' ? tune(`c.${id}.mana2`, of(id)[2]) : part === 'power' ? tune(`c.${id}.mana3`, of(id)[3]) : 0);

// `lv`: this player's level now; `home`: whether they stand on their own base; `after`: the health's own bar, under which this one is; `btns`: the second attack's button and the super's
export function createMana({ P, lv, bag = () => null, home, after, root, btns, hear }) {
  const bar = document.createElement('div'), says = document.createElement('p'); bar.className = 'dg-mp'; bar.id = 'dgMana'; bar.hidden = true; bar.append(document.createElement('i')); bar.setAttribute('role', 'meter'); bar.setAttribute('aria-label', 'Mana'); bar.setAttribute('aria-valuemin', '0'); after.after(bar);
  says.className = 'dg-dry'; says.hidden = true; says.setAttribute('role', 'status'); says.textContent = 'Not Enough Mana'; root.append(says); let saysT = 0, was = '', full = -1;
  const all = () => most(P.c.id, lv()) + (bag() ? bag().mana() : 0), has = () => P.mp * all(), can = (what) => has() + 1e-6 >= Math.min(all(), cost(P.c.id, what));
  return {
    can, has, all,
    pay(what) { P.mp = Math.max(0, P.mp - cost(P.c.id, what) / all()); },
    // pressed without enough
    short() { clearTimeout(saysT); says.hidden = true; void says.offsetWidth; says.hidden = false; saysT = setTimeout(() => { says.hidden = true; }, 1100); hear('ui_tap', { vol: 0.6, rate: 0.6 }); },
    step(dt, off) {
      if (bar.hidden !== off) bar.hidden = off; if (off) { P.mp = 1; says.hidden = true; } else if (!P.down && P.mp < 1) P.mp = Math.min(1, P.mp + ((back(P.c.id, lv()) + (bag() ? bag().regen() / 5 : 0)) / all() + (home() ? tune('base.mana', HOME) / 100 : 0)) * dt);
      const m = Math.round(all()), n = Math.min(m, Math.floor(has() + 0.001)), t = `${n}/${m}`; if (t !== was) { was = t; bar.dataset.n = t; bar.setAttribute('aria-valuemax', m); bar.setAttribute('aria-valuenow', n); } const v = Math.round(P.mp * 500) / 500; if (v !== full) { full = v; bar.style.setProperty('--v', v); }
      for (const [b, what] of btns) { const dry = !off && !can(what); if (b.classList.contains('dry') !== dry) b.classList.toggle('dry', dry); }
    },
  };
}
