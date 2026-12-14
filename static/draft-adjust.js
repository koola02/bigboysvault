// Everything the admins can set that isn't one of a character's own stats (the owner, 14 Dec 2026: "Could you add all titans and shadows in the character admin menu where we can adjust their stats/ damage etc",
// "Add titan and fountain damage and other things that could deal damage", "And their movement speed", "And attack speed. Anything that can be adjusted"). Only the admins' menu fetches this
// (static/draft-game.js, showChars). What is set is kept by the server for everybody (static/draft-tune.js, src/draft_tune.rs); a box that says the game's own number keeps nothing.
import { tune, save } from '/static/draft-tune.js?v=201';
import { SHADES, KEYS, holds } from '/static/draft-shades.js?v=214';
import { TITANS, LEVELS, CHASE, healthOwn, harmOwn, sightOwn } from '/static/draft-titans.js?v=218';
import { SHADOWS, LEAST, shadowFarOwn, shadowHits, shadowFar, shadowMost, shadowWas, pushOwn } from '/static/draft-stats.js?v=228';

// a box: [what the server calls it, what it says, the game's own number, the least, the most]
const FAST = [25, 400], slow = (k) => [[`${k}.run`, 'Movement Speed (%)', 100, ...FAST], [`${k}.fast`, 'Attack Speed (%)', 100, ...FAST]];
const BLOWS = {
  bigeye: ['Grab And Bite', 'Flying Belly Flop', 'Head Slam', 'Double Slap', 'Crawling Head Snap', 'Flying Grab', 'Wild Swings'], snout: ['Lunge Bite', 'Arm Sweep', 'Rear And Slam', 'Snap Combo', 'Trample', 'Long Pounce', 'Double Backhand'],
  longhair: ['Flying Punch', 'Stomp', 'Leaping Bite', 'Back-Claw Combo', 'Crawling Bite', 'Sky Pounce', 'Spinning Backfist'], smiling: ['Stamp', 'Both Hands Down', 'Scoop', 'Clap', 'Crawling Bite', 'Belly Flop', 'Kick'],
};
const one = (n) => (n >= 100 ? Math.round(n) : Math.round(n * 10) / 10);
// what a titan is: at level 2, which is how the game has them ("All Titans" says how much weaker and stronger they are before and after)
const titan = (K) => ({ id: `titan.${K.id}`, name: K.name, pic: `/static/draft-titans/${K.id}-face.webp?v=1`, kind: 'Titans', parts: [
  ['Strength', 'At Level 2', [[`titan.${K.id}.health`, 'Health (Damage It Can Take)', healthOwn(K), 1, 100000], ...slow(`titan.${K.id}`), [`titan.${K.id}.see`, 'Sees You From (Metres)', one(sightOwn(K) * 1.36), 1, 200]]],
  ['Attacks', 'Damage Of The Whole Attack, At Level 2', [...BLOWS[K.id].map((n, i) => [`titan.${K.id}.attack${i + 1}`, n, harmOwn(K, `attack${i + 1}`), 0, 999]), [`titan.${K.id}.bite`, 'Eating You (% Of Your Health)', 100, 0, 100]]],
] });
const shade = (S, i) => { const k = KEYS[i], [, , hit, , unit, note] = SHADOWS[i], own = holds(i); return { id: `shade.${k}`, name: S.name, pic: `/static/draft-shades/${S.id}.webp?v=1`, kind: "Emisari's Shadows", parts: [
  ['Strength', S.can, [[`shade.${k}.health`, 'Health (Damage It Can Take)', own, 1, 9999], ...slow(`shade.${k}`)]],
  ['Attack', note, [[`shade.${k}.hit`, `Damage (${unit})`, hit, 0, 999, () => shadowHits(k), () => shadowWas(k)], [`shade.${k}.far`, 'Distance (Metres)', shadowFarOwn(k), LEAST, shadowMost(k), () => shadowFar(k), () => shadowWas(`${k}Far`)]]],
] }; };
const icon = (d) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" fill="#26304d"/><g fill="none" stroke="#f3c65a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${d}</g></svg>`)}`;
const SHEETS = [
  ...TITANS.map(titan),
  { id: 'titan.all', name: 'All Titans', kind: 'Titans', pic: icon('<path d="M10 38c2-9 4-13 8-15-3-9 1-14 6-14s9 5 6 14c4 2 6 6 8 15"/><path d="M20 16h.1M28 16h.1M20 20c2 2 6 2 8 0"/>'), parts: [
    ['How Strong They Are', 'Health And Damage, Beside Level 2', LEVELS.map((n, i) => [`titan.l${i + 1}`, `Level ${i + 1} (%)`, n, 1, 1000])],
    ['Levels And Coming Back', 'A Beaten Titan Is Back At The Next Level Time', [['titan.mark', 'A Level Every (Minutes)', 10, 0.5, 120]]],
    ['Chase Area', 'How Far From Their Place They Go After Anybody', CHASE.map((n, i) => [`titan.far${i + 1}`, `Level ${i + 1} (Metres)`, one(n * 1.36), 5, 200])],
  ] },
  ...SHADES.map(shade),
  { id: 'base', name: 'Bases', kind: 'The Battle', pic: icon('<path d="M9 39h30M13 39v-9h22v9M18 30v-7h12v7M24 23V10"/><path d="M24 10c-5 0-7 3-7 6M24 10c5 0 7 3 7 6"/>'), parts: [
    ['Fountain', 'It Strikes Whoever Enters The Base', [['base.fountain', 'Health', 2000, 1, 100000], ['base.blow', 'Damage (A Strike)', 24, 0, 999], ['base.every', 'Strikes Every (Seconds)', 1.7, 0.2, 60]]],
    ['Stair Shields', 'Each Of The Three', [['base.stair', 'Health', 1000, 1, 100000]]],
    ['At Your Own Base', 'Healing, And Coming Back After You Fall', [['base.mend', 'Healing (Health A Second)', 10, 0, 100], ['base.away', 'Back After (Seconds)', 10, 0, 120]]],
  ] },
  { id: 'rule', name: 'Heal And XP', kind: 'The Battle', pic: icon('<path d="M24 38C14 31 9 25 9 19c0-5 4-8 8-8 3 0 6 2 7 4 1-2 4-4 7-4 4 0 8 3 8 8 0 6-5 12-15 19z"/><path d="M24 18v10M19 23h10"/>'), parts: [
    ['Heal Button', 'For Every Character', [['rule.heal', 'Heals (% Of What Is Missing)', 30, 0, 100], ['rule.healsecs', 'Takes (Seconds)', 5, 0.2, 60], ['rule.healwait', 'Ready Again After (Seconds)', 30, 0, 600]]],
    ['XP', 'What Gives How Much', [['rule.kill', 'A Kill', 60, 0, 10000], ['rule.help', 'An Assist (% Of The Kill)', 40, 0, 100], ['rule.titan', 'A Titan, Before 10 Minutes', 300, 0, 10000], ['rule.titanlate', 'A Titan, After 10 Minutes', 600, 0, 10000]]],
    ['Levels', 'What A Level Takes', [['rule.need', 'XP For Level 2', 100, 1, 10000], ['rule.needmore', 'More XP For Each Next Level', 50, 0, 10000], ['rule.mark', 'A Free Level Every (Minutes)', 5, 0.5, 120]]],
  ] },
  { id: 'ai', name: 'AI Players', kind: 'The Battle', pic: icon('<rect x="12" y="17" width="24" height="18" rx="5"/><path d="M24 17v-6M19 25v2M29 25v2M8 24v5M40 24v5"/><circle cx="24" cy="9" r="1.5"/>'), parts: [
    ['Strength', 'Beside The Character They Play', [['ai.health', 'Health (%)', 100, 10, 1000], ['ai.hit', 'Damage (%)', 100, 0, 1000], ['ai.base', 'Damage To A Base (%)', 80, 0, 1000]]],
    ['Speed', 'Beside The Character They Play', [['ai.run', 'Movement Speed (%)', 100, ...FAST], ['ai.fast', 'Attack Speed (%)', 100, ...FAST]]],
  ] },
];
// a character's own page has these besides its stats and its attacks
const OWN = {
  kaede: [], russguy: [['c.russguy.push', 'Super Pushes Them Back (Metres)', pushOwn('russguy'), 0, 20], ['c.russguy.guard', 'More Defense In Omni Slash (%)', 50, 0, 900]],
  taurion: [['c.taurion.push', 'Super Pushes Them Back (Metres)', pushOwn('taurion'), 0, 20], ['c.taurion.grow', 'Titan Form Lasts (Seconds)', 10, 1, 60], ['c.taurion.size', 'Titan Form Size (Times)', 1.8, 1, 3]],
  felis: [['c.felis.drain', 'Super Drains For (Seconds)', 5, 1, 30], ['c.felis.stun', 'Super Stuns For (Seconds)', 2, 0, 20], ['c.felis.back', 'Super Heals Her (Health A Second)', 5, 0, 100], ['c.felis.fury', 'Faster, Harder Basic In Her Super (%)', 20, 0, 400]],
  reaper: [['c.reaper.slow', 'Super Slows Them For (Seconds)', 3, 0, 30], ['c.reaper.hold', 'Super Slows Them By (%)', 50, 0, 95], ['c.reaper.reap', 'Scythe Lasts (Seconds)', 5, 1, 60], ['c.reaper.steal', 'Scythe Steals (Health A Hit)', 2, 0, 100], ['c.reaper.guard', 'More Defense With The Scythe (%)', 30, 0, 900]],
  yuna: [['c.yuna.heal', 'Angel Heals (Health A Second)', 12, 0, 100], ['c.yuna.slow', 'Angel Slows An Enemy By (%)', 80, 0, 95], ['c.yuna.secs', 'Angel Stays (Seconds)', 5, 1, 30]],
  ray: [['c.ray.secs', 'Super Lasts (Seconds)', 8, 1, 60], ['c.ray.faster', 'Faster In His Super (%)', 80, 0, 300], ['c.ray.stun', 'Big Balls Stun For (Seconds)', 0.5, 0, 10]],
  emissary: [['c.emissary.secs', 'One Shadow Stays (Seconds)', 7, 1, 60], ['c.emissary.all', 'All Four Stay (Seconds)', 10, 1, 60], ['c.emissary.more', 'Shadows Hit Harder In Her Super (%)', 20, 0, 400], ['c.emissary.fan', 'Fan Hits Harder In Her Super (%)', 60, 0, 400]],
};
export const powers = (id) => [
  ['Speed', 'On Top Of The Speed Stat', [[`c.${id}.run`, 'Movement Speed (%)', 100, ...FAST], [`c.${id}.fast`, 'Basic Attack Speed (%)', 100, ...FAST], [`c.${id}.jump`, 'Jump Height (%)', 100, 0, 400]]],
  ['Waiting Time', 'Until It Can Be Used Again', [[`c.${id}.again`, 'Second Attack (Seconds)', 15, 0, 300], [`c.${id}.reload`, 'Super Attack (Seconds)', 20, 0, 300]]],
  ...((OWN[id] || []).length ? [['Powers', 'What They Do Besides The Damage', OWN[id]]] : []),
];

// ---------------------------------------------------------------- the boxes, and what is to be kept of them
export function boxes(el, parts, into) {
  const all = [];
  for (const [title, note, fields] of parts) {
    const f = el('fieldset', fields.length > 5 ? 'dg-hit wide' : 'dg-hit'), top = el('legend', null, title); top.append(el('small', null, note)); f.append(top); into.append(f);
    for (const [key, label, own, min, max, now, was] of fields) {
      const l = el('label'), i = el('input'), at = now ? now() : tune(key, own); Object.assign(i, { type: 'number', value: one(at), min, max, step: 'any', required: true, inputMode: 'decimal', enterKeyHint: 'done' }); i.dataset.key = key; l.append(el('b', null, label), i); f.append(l); all.push({ key, i, own, was, shows: one(at) });
    }
  }
  return {
    all, own() { for (const b of all) b.i.value = one(b.own); },
    // a box nobody touched says nothing; one that says the game's own number goes back to that
    changed() { const o = {}; for (const { key, i, own, was, shows } of all) { const v = Number(i.value); if (v === shows) continue; o[key] = v === one(own) ? (was && was() != null ? own : null) : v; } return o; },
  };
}
export { save };

export function cards(el, open) {
  const out = []; let group = null, kind = '';
  for (const S of SHEETS) {
    if (S.kind !== kind) { kind = S.kind; out.push(el('h2', 'dg-kind', kind)); group = el('div', 'dg-grid'); out.push(group); }
    const b = el('button', 'dg-card'), i = el('img', 'dg-face'); b.type = 'button'; b.dataset.id = S.id; b.setAttribute('aria-label', `Edit ${S.name}`); i.src = S.pic; i.alt = ''; b.append(i, el('span', null, S.name)); b.addEventListener('click', () => open(S)); group.append(b);
  }
  return out;
}
// the page of one of them
export function sheet(el, S, ch, back) {
  const f = el('form', 'dg-edit'), form = el('div', 'dg-form dg-hits dg-sheet'), err = el('p', 'dg-err'), b = boxes(el, S.parts, form); ch.textContent = ''; ch.scrollTop = 0; err.hidden = true; err.setAttribute('role', 'alert'); form.dataset.many = Math.min(3, S.parts.length);
  const no = el('button', 'dg-no', 'Cancel'), own = el('button', 'dg-no', 'Game Numbers'), yes = el('button', 'dg-yes', 'Save'), row = el('div', 'dg-acts three'); no.type = own.type = 'button'; yes.type = 'submit'; row.append(no, own, yes); f.append(el('h2', null, S.name), form, err, row); ch.append(f);
  no.addEventListener('click', back); own.addEventListener('click', () => { b.own(); });
  f.addEventListener('submit', async (e) => { e.preventDefault(); err.hidden = true; yes.disabled = true; try { const o = b.changed(); if (Object.keys(o).length) await save(o); back(); } catch (x) { err.textContent = x instanceof TypeError ? 'No connection. Please try again.' : x.message; err.hidden = false; yes.disabled = false; } });
  no.focus({ preventScroll: true });
}
