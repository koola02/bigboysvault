// What kind of harm each attack does, and what else it does to whoever it strikes (the owner, 15 Dec 2026: "Mage support magic damage, Marksman fighter physical damage, Assassin tank etc could have magic and physical damage,
// Tank defense against physical and magic ... add details to each character's attack like 40% pure magic damage with % slow effect, magic defense penetration ... add higher crit chance to marksman and assassin").
// The shares follow the real ones (League of Legends' 173 champions: of their skills' damage a mage's is 97% magic, a support's 86%, a marksman's mostly physical, an assassin's, a fighter's and a tank's some of both; slows are
// 30 to 50% for a second and a half, 25% critical chance for an item): GPTcode/docs/balance/roles.py. One list for the page and the server: src/draft_kits.rs reads it out of this file, so what stands between the marks is plain JSON.
// mdef: Magic Defense, of 10, as the Defense stat is (static/draft-stats.js) for physical harm; crit: how many basic hits in a hundred are critical.
// An attack: magic: how much of its harm is magic, %, the rest is physical; pen, mpen: so much of their Defense or Magic Defense doesn't count, %; slow, secs: so much slower, %, for so long; breaks, mbreaks, weak, lasts: they have so much
// less Defense, so much less Magic Defense, and hit so much softer, %, for so long; finish, under: so much harder, %, on somebody with less than so much health, %; crits: how many of a second attack's or a super's blows in a hundred are critical (a basic attack's is `crit`; the owner: "basic 2nd super can have low crit chance").
// rules: a critical basic hit is critdamage %, a critical skill critskill %, of a plain one; crititems: so much of the chance items give, %, counts for skills.
// Every one of them can be set by the admins (static/draft-adjust.js): `kit.kaede.second.magic`, `kit.spear.pen`, `c.kaede.crit`, `c.kaede.mdefense`.
import { tune, onTune } from '/static/draft-tune.js?v=201';
export const DATA = /*{*/ {
  "rules": {"critdamage": 175, "physskill": 50, "magbasic": 50, "critskill": 150, "crititems": 50, "upbasic": 4, "upsecond": 6, "upsuper": 12, "coolsecond": 4, "coolsuper": 8},
  "people": {
    "kaede": {"mdef": 4, "crit": 30, "basic": {}, "second": {"magic": 30, "pen": 15, "breaks": 15, "lasts": 3, "crits": 12}, "power": {"magic": 40, "slow": 30, "secs": 1.5, "crits": 8}},
    "russguy": {"mdef": 5, "crit": 5, "basic": {"pen": 10}, "second": {"breaks": 20, "lasts": 3, "crits": 5}, "power": {"magic": 20, "slow": 40, "secs": 1.5, "crits": 5}},
    "taurion": {"mdef": 8, "crit": 5, "basic": {"magic": 20, "weak": 10, "lasts": 2}, "second": {}, "power": {"magic": 70, "slow": 30, "secs": 1.5, "weak": 20, "lasts": 3, "crits": 5}},
    "felis": {"mdef": 5, "crit": 20, "basic": {"magic": 50, "mpen": 10}, "second": {"magic": 30, "finish": 25, "under": 40, "crits": 20}, "power": {"magic": 100, "mpen": 15, "crits": 10}},
    "reaper": {"mdef": 4, "crit": 25, "basic": {"pen": 10}, "second": {"magic": 40, "breaks": 15, "lasts": 2, "crits": 15}, "power": {"magic": 70, "finish": 20, "under": 40, "crits": 10}},
    "ray": {"mdef": 6, "crit": 5, "basic": {"magic": 100}, "second": {"magic": 100, "mbreaks": 20, "lasts": 3, "crits": 5}, "power": {"magic": 100, "mpen": 20, "crits": 5}},
    "emissary": {"mdef": 6, "crit": 5, "basic": {"magic": 100, "slow": 15, "secs": 1}, "second": {}, "power": {}},
    "yuna": {"mdef": 8, "crit": 5, "basic": {"magic": 100, "weak": 10, "lasts": 2}, "second": {}, "power": {}},
    "nerea": {"mdef": 4, "crit": 20, "basic": {"pen": 10}, "second": {"magic": 20, "slow": 30, "secs": 1.5, "crits": 10}, "power": {"magic": 50, "slow": 40, "secs": 1.5, "crits": 10}}
  },
  "shades": [["spear", {"pen": 20, "crits": 5}], ["great", {"weak": 15, "lasts": 2, "crits": 5}], ["warlock", {"magic": 100, "slow": 20, "secs": 1, "crits": 5}], ["monk", {"magic": 50, "crits": 5}]]
} /*}*/;
export const PARTS = ['basic', 'second', 'power'], FIELDS = ['magic', 'pen', 'mpen', 'slow', 'secs', 'breaks', 'mbreaks', 'weak', 'lasts', 'finish', 'under', 'crits'], RULES = DATA.rules, SHADE = DATA.shades.map((s) => s[0]);
// which attack a blow is, as the server hears it: 0 the basic one, 1 the second, 2 the super, 3 and up one of Emisari's shadows
const own = (id, kind) => (kind > 2 ? (DATA.shades[kind - 3] || DATA.shades[0])[1] : (DATA.people[id] || {})[PARTS[kind]] || {}), name = (id, kind) => (kind > 2 ? `kit.${SHADE[kind - 3]}` : `kit.${id}.${PARTS[kind]}`);
let known = new Map(); onTune(() => { known = new Map(); });
export function kitOf(id, kind = 0) { const k = name(id, kind); let o = known.get(k); if (!o) { const l = own(id, kind); o = {}; for (const f of FIELDS) o[f] = tune(`${k}.${f}`, l[f] || 0); o.magic = Math.min(100, o.magic); known.set(k, o); } return o; }
export const ownKit = (id, kind, f) => own(id, kind)[f] || 0, kitKey = name;
export const rule = (k) => tune(`rule.${k}`, RULES[k]), critOwn = (id) => (DATA.people[id] || {}).crit || 0, mdefOwn = (id) => (DATA.people[id] || {}).mdef ?? 5;
export const critOf = (id) => tune(`c.${id}.crit`, critOwn(id)), mdefOf = (id) => tune(`c.${id}.mdefense`, mdefOwn(id));
// (the owner, 15 Dec 2026: attack points) how much harder an attack upgraded so often is, and how much of its wait is left: `r`: [basic, second, super], null where there are no levels. The server has the same sums
const times = (r, free, k) => 1 + (Math.max(0, r - free) * rule(k)) / 100;
export const grown = (kind, r) => (!r ? 1 : kind === 0 ? times(r[0], 0, 'upbasic') : kind === 2 ? times(r[2], 1, 'upsuper') : times(r[1], 1, 'upsecond') * (kind > 2 ? times(r[2], 1, 'upsuper') : 1));
export const quiet = (id, kind) => id === 'yuna' || id === 'emissary' || (id === 'taurion' && kind === 1);
export const sooner = (id, kind, r) => (!r ? 1 : Math.max(0.2, 1 - (Math.max(0, r[kind] - 1) * rule(kind === 1 ? 'coolsecond' : 'coolsuper') * (quiet(id, kind) ? 2 : 1)) / 100));
// how many of this attack's blows in a hundred are critical, with so much more chance from items, and how much of a plain one such a blow is (`more`: the Berserker Edge's)
export const chanceOf = (id, kind, items = 0) => { if (!kind) return critOf(id) + items; const c = kitOf(id, kind).crits; return c > 0 ? c + (items * rule('crititems')) / 100 : 0; }, critHit = (kind, more = 0) => (rule(kind ? 'critskill' : 'critdamage') + more) / 100;
// how much harder a blow is for so much more physical (`atk`) and magic (`mag`) power, %: all of the one counts for basic attacks and a part of it for skills, the other way round for the other
export const stronger = (id, kind, atk, mag) => { const m = kitOf(id, kind).magic / 100; return 1 + ((1 - m) * atk * (kind ? rule('physskill') / 100 : 1) + m * mag * (kind ? 1 : rule('magbasic') / 100)) / 100; };
// what is said about an attack, in a few words each: [what it is (for its colour), the words]
const CALLED = ['Spearman', 'Greatsword', 'Warlock', 'Monk'], n = (v) => String(+(+v).toFixed(1));
export function says(id, kind, harms = true) {
  // (Emisari's second attack is one of her four shadows: what each of them does)
  if (id === 'emissary' && kind === 1) return SHADE.map((_, i) => { const l = says(id, 3 + i).filter((x) => x[0] !== 'phys' && x[0] !== 'crit'), many = l.length ? l : [['phys', '100% Physical']]; return [many[0][0], `${CALLED[i]}: ${many.map((x) => x[1]).join(', ')}`]; });
  const k = kitOf(id, kind), l = [];
  if (harms) { if (k.magic < 100) l.push(['phys', `${n(100 - k.magic)}% Physical`]); if (k.magic > 0) l.push(['mag', `${n(k.magic)}% Magic`]); if (chanceOf(id, kind) > 0) l.push(['crit', `${n(chanceOf(id, kind))}% Critical`]); }
  if (k.pen > 0) l.push(['pen', `Ignores ${n(k.pen)}% Defense`]); if (k.mpen > 0) l.push(['pen', `Ignores ${n(k.mpen)}% Magic Defense`]);
  if (k.slow > 0 && k.secs > 0) l.push(['slow', `Slows ${n(k.slow)}%, ${n(k.secs)}s`]);
  if (k.lasts > 0) { if (k.breaks > 0) l.push(['weak', `-${n(k.breaks)}% Defense, ${n(k.lasts)}s`]); if (k.mbreaks > 0) l.push(['weak', `-${n(k.mbreaks)}% Magic Defense, ${n(k.lasts)}s`]); if (k.weak > 0) l.push(['weak', `They Hit ${n(k.weak)}% Softer, ${n(k.lasts)}s`]); }
  if (k.finish > 0 && k.under > 0) l.push(['crit', `+${n(k.finish)}% Below ${n(k.under)}% Health`]);
  return l;
}
