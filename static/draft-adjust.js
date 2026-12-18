// Everything the admins can set that isn't one of a character's own stats (the owner, 14 Dec 2026: "Could you add all titans and shadows in the character admin menu where we can adjust their stats/ damage etc",
// "Add titan and fountain damage and other things that could deal damage", "And their movement speed", "And attack speed. Anything that can be adjusted"). Only the admins' menu fetches this
// (static/draft-game.js, showAdjust). What is set is kept by the server for everybody (static/draft-tune.js, src/draft_tune.rs); a box that says the game's own number keeps nothing.
import { tune, save } from '/static/draft-tune.js?v=201';
import { SHADES, KEYS, holds } from '/static/draft-shades.js?v=216';
import { TITANS, BITE, LEVELS, FAROFF, healthOwn, harmOwn, sightOwn } from '/static/draft-titans.js?v=224';
import { CREEPS } from '/static/draft-creeps.js?v=204';
import { ITEMS, SPELLS, BACK } from '/static/draft-items.js?v=204';
import { STAT } from '/static/draft-shop.js?v=207';
import { RULES, SHADE, kitKey, ownKit, critOwn, mdefOwn } from '/static/draft-kits.js?v=202';
import { MANA, MORE, HOME } from '/static/draft-mana.js?v=201';
import { SHADOWS, LEAST, shadowFarOwn, shadowHits, shadowFar, shadowMost, shadowWas, pushOwn } from '/static/draft-stats.js?v=232';
// its own pictures, opened before the lobby is (static/draft-game.js, allHere)
export const PICTURES = [...TITANS.map((K) => `/static/draft-titans/${K.id}-face.webp?v=1`), ...CREEPS.map((K) => `/static/draft-creeps/${K.id}-face.webp?v=1`)];

// a box: [what the server calls it, what it says, the game's own number, the least, the most]
const FAST = [25, 400];
const BLOWS = {
  bigeye: ['Grab And Bite', 'Flying Belly Flop', 'Head Slam', 'Double Slap', 'Crawling Head Snap', 'Flying Grab', 'Wild Swings'], snout: ['Lunge Bite', 'Arm Sweep', 'Rear And Slam', 'Snap Combo', 'Trample', 'Long Pounce', 'Double Backhand'],
  longhair: ['Flying Punch', 'Stomp', 'Leaping Bite', 'Back-Claw Combo', 'Crawling Bite', 'Sky Pounce', 'Spinning Backfist'], smiling: ['Stamp', 'Both Hands Down', 'Scoop', 'Clap', 'Crawling Bite', 'Belly Flop', 'Kick'],
};
// the numbers in what an item or a battle spell does, and the most of each (the owner, 15 Dec 2026: "Add the items to the adjustable menu as well ... including price damage speed etc")
const DOES = { wait: ['Ready Again (Seconds)', 600], push: ['Pushes Them (Metres)', 20], far: ['How Far (Metres)', 50], hit: ['Damage', 1000], kill: ['More For A Kill (%)', 100], help: ['More For An Assist (%)', 100], top: ['At Most', 1000], cut: ['They Heal Less (%)', 100], fast: ['Faster (%)', 200], at: ['From This Much Gathered (%)', 1000], short: ['Slows And Stuns Shorter (%)', 100], gives: ['Mana Given Back (%)', 100], more: ['More Damage (%)', 1000], below: ['Below This Health (%)', 100], every: ['Twice Every ... Hits', 100, 1], skip: ['Defense Ignored (%)', 100], next: ['Next Hit Harder (%)', 1000], all: ['More Magic Power (%)', 1000], each: ['Every ... Seconds', 600, 0.5],
  bolt: ['Lightning Damage', 1000], slow: ['Slower (%)', 90], secs: ['Lasts (Seconds)', 60], thorns: ['Damage Given Back (%)', 100], less: ['Less From Skills (%)', 100], after: ['Not Hit For (Seconds)', 600], heals: ['Health Back A Second', 100], shield: ['Shield', 1000], near: ['Within (Metres)', 50], guard: ['More Defense', 1000], harder: ['Critical Hits Harder (%)', 1000], heal: ['Health Back Each Hit', 100] };
const CAP = { cd: 40, steal: 100, move: 200, spd: 400, regen: 1000, crit: 100, vamp: 100 }, BOX = { vamp: 'Health Back From Skills (%)', atk: 'Physical Damage (%)', mag: 'Magic Damage (%)', spd: 'Attack Speed (%)', crit: 'Critical Chance (%)', def: 'Defense', mdef: 'Magic Defense', hp: 'Health', move: 'Run Speed (%)', mana: 'Mana', regen: 'Mana Back In 5 Seconds', cd: 'Shorter Waits (%)', steal: 'Health Back (%)' };
const does = (what, x) => Object.entries(x.fx || {}).map(([k, v]) => { const [label, most, least = 0] = DOES[k]; return [`${what}.${x.id}.${k}`, what === 'spell' && k === 'more' ? 'More Each Level' : label, v, least, most]; });
const ware = (i) => ({ id: i.id, name: i.name, pic: `/static/draft-shop/${i.id}.webp?v=1`, cells: [F([`item.${i.id}.cost`, 'Price (Gold)', i.cost, 1, 100000]), ...Object.keys(STAT).map((k) => F([`item.${i.id}.${k}`, BOX[k], i.stats[k] || 0, 0, CAP[k] || 1000])), ...does('item', i).map((x) => F(x))] });
const one = (n) => (n >= 100 ? Math.round(n) : Math.round(n * 10) / 10);
// what one character's powers do, besides the damage
const OWN = {
  kaede: [], russguy: [['c.russguy.push', 'Super Pushes Them Back (Metres)', pushOwn('russguy'), 0, 20], ['c.russguy.guard', 'More Defense In Omni Slash (%)', 50, 0, 900]],
  taurion: [['c.taurion.push', 'Super Pushes Them Back (Metres)', pushOwn('taurion'), 0, 20], ['c.taurion.grow', 'Titan Form Lasts (Seconds)', 10, 1, 60], ['c.taurion.size', 'Titan Form Size (Times)', 1.8, 1, 3]],
  felis: [['c.felis.drain', 'Super Drains For (Seconds)', 5, 1, 30], ['c.felis.stun', 'Super Stuns For (Seconds)', 2, 0, 20], ['c.felis.back', 'Super Heals Her (Health A Second)', 5, 0, 100], ['c.felis.fury', 'Faster, Harder Basic In Her Super (%)', 20, 0, 400]],
  reaper: [['c.reaper.slow', 'Super Slows Them For (Seconds)', 3, 0, 30], ['c.reaper.hold', 'Super Slows Them By (%)', 50, 0, 95], ['c.reaper.reap', 'Scythe Lasts (Seconds)', 5, 1, 60], ['c.reaper.steal', 'Scythe Steals (Health A Hit)', 2, 0, 100], ['c.reaper.guard', 'More Defense With The Scythe (%)', 30, 0, 900]],
  yuna: [['c.yuna.heal', 'Angel Heals (Health A Second)', 12, 0, 100], ['c.yuna.slow', 'Angel Slows An Enemy By (%)', 80, 0, 95], ['c.yuna.secs', 'Angel Stays (Seconds)', 5, 1, 30]],
  ray: [['c.ray.secs', 'Super Lasts (Seconds)', 8, 1, 60], ['c.ray.faster', 'Faster In His Super (%)', 80, 0, 300], ['c.ray.stun', 'Big Balls Stun For (Seconds)', 0.5, 0, 10]],
  emissary: [['c.emissary.secs', 'One Shadow Stays (Seconds)', 7, 1, 60], ['c.emissary.all', 'All Four Stay (Seconds)', 10, 1, 60], ['c.emissary.more', 'Shadows Hit Harder In Her Super (%)', 20, 0, 400], ['c.emissary.fan', 'Fan Hits Harder In Her Super (%)', 60, 0, 400]],
};
// what a character has besides its stats and attacks
const powers = (id) => [[`c.${id}.jump`, 'Jump Height (%)', 100, 0, 400], ...(OWN[id] || [])];

// ---------------------------------------------------------------- one list for each stat, everybody under one another
// (the owner, 14 Dec 2026: "redesign the in game adjusment menu into easier to compare with others. Like maybe instead of per character make it per stat ... And then the characters are listed vertically with their stat",
// "It can be 3 per tab as well as long as it is listed that way", "make sure that everything is included") [what it is called, its groups]; a group: {title, note, cols, rows: [{pic, name, cells}]}, a cell as `F` makes it, or none;
// `loose`: rows whose boxes differ from one another, each with its own label
const F = ([key, label, own, min, max, now, was], unit = '') => ({ key, label, own, min, max, val: now ? now() : tune(key, own), was, unit });
const ROLES = ['Marksman', 'Mage', 'Support', 'Assassin', 'Fighter', 'Tank'], PARTS = ['basic', 'second', 'power'];
function lists({ CHARS, STATS, portrait, cmOf, MIN_CM, MAX_CM }) {
  const people = (cells, some = () => true) => CHARS.filter(some).map((c) => ({ id: c.id, pic: portrait(c), name: c.name, cells: cells(c) })), has = (c) => !!STATS.STATS[c.id];
  const stat = (c, k, label) => ({ who: c, key: k, label, own: STATS.gameOwn(c.id)[k], min: 1, max: 10, val: STATS.STATS[c.id][k] });
  const harm = (c, k) => { const a = STATS.ATTACKS[c.id]; return a && !a[k][4] ? { who: c, key: k, label: 'Damage', own: STATS.ownOf(c.id, k), min: 0, max: 999, val: STATS.damageOf(c.id, k), unit: a[k][3] || '' } : null; };
  const far = (c, k) => { const v = STATS.ATTACKS[c.id] ? STATS.farOf(c.id, k) : null; return v == null ? null : { who: c, key: `${k}Far`, label: 'Distance', own: STATS.farOwn(c.id, k), min: STATS.leastFar(c.id, k), max: STATS.mostFar(c.id, k), val: v }; };
  const speeds = (k) => [F([`${k}.run`, 'Movement', 100, ...FAST]), F([`${k}.fast`, 'Attack Speed', 100, ...FAST])];
  const titans = (cells) => TITANS.map((K) => ({ id: `titan.${K.id}`, pic: `/static/draft-titans/${K.id}-face.webp?v=1`, name: K.name, cells: cells(K, `titan.${K.id}`) }));
  const shadows = (cells) => SHADES.map((S, i) => ({ id: `shade.${KEYS[i]}`, pic: `/static/draft-shades/${S.id}.webp?v=1`, name: S.name, cells: cells(`shade.${KEYS[i]}`, KEYS[i], i) }));
  const creeps = (cells) => CREEPS.map((K) => ({ id: `creep.${K.id}`, pic: `/static/draft-creeps/${K.id}-face.webp?v=1`, name: K.name, cells: cells(K, `creep.${K.id}`) }));
  const rows = (...l) => l.map((x) => ({ name: x[1], cells: [F(x)] })), three = ['Basic', 'Second', 'Super'], HERS = "Emisari's Shadows";
  // (the owner, 15 Dec 2026: "Mage support magic damage, Marksman fighter physical damage ... 40% pure magic damage with % slow effect") what each attack's harm is and what else it does (static/draft-kits.js)
  const kinds = [['magic', 'Magic Part', 'Per Cent Of The Damage. The Rest Is Physical', 100], ['pen', 'Defense Ignored', 'Per Cent', 100], ['mpen', 'Magic Defense Ignored', 'Per Cent', 100], ['slow', 'Slows Them', 'Per Cent', 95], ['secs', 'Slows Them For', 'Seconds', 20], ['breaks', 'Takes Off Their Defense', 'Per Cent', 100], ['mbreaks', 'Takes Off Their Magic Defense', 'Per Cent', 100], ['weak', 'They Hit Softer', 'Per Cent', 95], ['lasts', 'Less Defense And Softer Hits For', 'Seconds', 30], ['finish', 'Harder On The Weak', 'Per Cent', 1000], ['under', 'The Weak: Below This Health', 'Per Cent', 100]];
  const kit = (id, k, f, most) => F([`${kitKey(id, k)}.${f}`, three[k] || f, ownKit(id, k, f), 0, most]);
  return [
    ['health', 'Health', [
      { title: 'Characters', note: '1 To 10', cols: ['Health', 'Defense', 'Magic Defense'], rows: people((c) => [stat(c, 'health', 'Health'), stat(c, 'defense', 'Defense'), F([`c.${c.id}.mdefense`, 'Magic Defense', mdefOwn(c.id), 0, 10])], has) },
      { title: 'Health Bar', note: `When Full. ${STATS.BAR * 2}: Twice As Much Damage To Fall`, cols: ['Health Bar'], rows: people((c) => [F([`c.${c.id}.hp`, 'Health Bar', STATS.BAR, 10, 10000])], has) },
      { title: 'Levels', note: '100: As Much As The Other Stats', cols: ['Per Cent'], rows: rows(['rule.levelhard', 'Health And Defense From Levels (%)', STATS.HARDY, 0, 200]) },
      { title: 'Titans', note: 'Damage They Can Take, At Level 2', cols: ['Health'], rows: titans((K, k) => [F([`${k}.health`, 'Health', healthOwn(K), 1, 100000])]) },
      { title: 'Creeps', note: 'In The First Wave. Defense 1 To 10', cols: ['Health', 'Defense', 'Size (Metres)'], rows: creeps((K, k) => [F([`${k}.health`, 'Health', K.health, 1, 100000]), F([`${k}.defense`, 'Defense', K.defense, 0, 25]), F([`${k}.size`, 'Size', K.size, 0.3, 8])]) },
      { title: HERS, note: 'Damage They Can Take', cols: ['Health'], rows: shadows((k, _, i) => [F([`${k}.health`, 'Health', holds(i), 1, 9999])]) },
      { title: 'Towers And Fountain', note: 'Damage They Can Take', cols: ['Health'], rows: rows(['tower.outer', 'The Outer Tower Of A Lane', 1000, 1, 100000], ['tower.inner', 'The Tower By The Base', 1500, 1, 100000], ['base.fountain', 'Fountain', 2000, 1, 100000]) },
      { title: 'AI Players', note: 'Beside The Character They Play', cols: ['Health (%)'], rows: rows(['ai.health', 'AI Players', 100, 10, 1000]) },
    ]],
    ['speed', 'Speed', [
      { title: 'Characters', note: 'Speed 1 To 10. 100% Is The Game’s Own', cols: ['Speed', 'Movement (%)', 'Basic Attack (%)'], rows: people((c) => [has(c) ? stat(c, 'speed', 'Speed') : null, ...speeds(`c.${c.id}`)]) },
      { title: 'Titans', note: '100% Is The Game’s Own', cols: ['Movement (%)', 'Attack (%)'], rows: titans((_, k) => speeds(k)) },
      { title: 'Creeps', note: '100% Is The Game’s Own', cols: ['Movement (%)', 'Attack (%)'], rows: creeps((_, k) => speeds(k)) },
      { title: HERS, note: '100% Is The Game’s Own', cols: ['Movement (%)', 'Attack (%)'], rows: shadows((k) => speeds(k)) },
      { title: 'AI Players', note: 'Beside The Character They Play', cols: ['Movement (%)', 'Attack (%)'], rows: [{ name: 'AI Players', cells: speeds('ai') }] },
    ]],
    ['damage', 'Damage', [
      { title: 'Characters', note: 'Damage A Hit', cols: three, rows: people((c) => PARTS.map((k) => harm(c, k)), has) },
      { title: 'Creeps', note: 'Damage A Hit, In The First Wave', cols: ['Damage'], rows: creeps((K, k) => [F([`${k}.hit`, 'Damage', K.hit, 0, 999])]) },
      { title: HERS, note: 'Damage A Hit', cols: ['Damage'], rows: shadows((k, s, i) => [F([`${k}.hit`, 'Damage', SHADOWS[i][2], 0, 999, () => shadowHits(s), () => shadowWas(s)], SHADOWS[i][4])]) },
      { title: 'Towers', note: 'Whoever Comes Near First: Characters, Shadows And Creeps', cols: ['Damage'], rows: rows(['tower.hit', 'On A Character, At The Start', 7, 0, 999], ['tower.hitmore', 'More Each Minute', 0.4, 0, 100], ['tower.hitmost', 'At Most', 16, 0, 999], ['tower.heat', 'Harder With Each Hit On The Same One (%)', 15, 0, 1000], ['tower.heatmost', 'Harder At Most (%)', 60, 0, 10000], ['tower.creep', 'On A Creep', 14, 0, 9999]) },
      { title: 'Fountain', note: 'Strikes Whoever Enters The Base', cols: ['Damage'], rows: rows(['base.blow', 'Fountain, At The Start', 15, 0, 999], ['base.blowmore', 'More Each Minute', 1, 0, 100], ['base.blowmost', 'At Most', 35, 0, 999]) },
      { title: 'AI Players', note: 'Beside The Character They Play', cols: ['To Others (%)', 'To Towers (%)'], rows: [{ name: 'AI Players', cells: [F(['ai.hit', 'To Others', 100, 0, 1000]), F(['ai.base', 'To Towers And Fountain', 100, 0, 1000])] }] },
      { title: 'Titans', note: 'The Whole Attack, At Level 2', loose: true, rows: titans((K, k) => [...BLOWS[K.id].map((n, i) => F([`${k}.attack${i + 1}`, n, harmOwn(K, `attack${i + 1}`), 0, 999])), F([`${k}.eat`, 'Eating You', BITE.base, 0, 999])]) },
      { title: 'Titans', note: 'Added To Eating You Each Time The Beaten Are Back', cols: ['Damage'], rows: rows(['titan.eatmore', 'More Each Mark', BITE.more, 0, 999]) },
    ]],
    ['distance', 'Distance', [
      { title: 'Characters', note: 'Metres', cols: three, rows: people((c) => PARTS.map((k) => far(c, k)), has) },
      { title: 'Creeps', note: 'Metres', cols: ['Distance', 'Sees You From'], rows: creeps((K, k) => [F([`${k}.far`, 'Distance', K.far, 0.5, 60]), F([`${k}.see`, 'Sees You From', K.see, 1, 60])]) },
      { title: 'All Creeps', note: 'Metres', cols: ['Metres'], rows: rows(['creep.chase', 'Leave Their Path After You For', 6, 0, 200]) },
      { title: 'Towers', note: 'Metres', cols: ['Metres'], rows: rows(['tower.far', 'Strike Whoever Is Within', 19, 1, 100]) },
      { title: HERS, note: 'Metres', cols: ['Distance'], rows: shadows((k, s) => [F([`${k}.far`, 'Distance', shadowFarOwn(s), LEAST, shadowMost(s), () => shadowFar(s), () => shadowWas(`${s}Far`)])]) },
      { title: 'Titans', note: 'Metres', cols: ['Sees You From'], rows: titans((K, k) => [F([`${k}.see`, 'Sees You From', one(sightOwn(K) * 1.36), 1, 200])]) },
      { title: 'All Titans', note: 'Metres. They Never Leave The Rocky Ground', cols: ['Gives You Up Beyond'], rows: rows(['titan.lose', 'Every Titan', one(FAROFF), 5, 200]) },
    ]],
    ['waits', 'Waits', [
      { title: 'Characters', note: 'Seconds Until It Can Be Used Again', cols: ['Second', 'Super'], rows: people((c) => [F([`c.${c.id}.again`, 'Second Attack', 15, 0, 300]), F([`c.${c.id}.reload`, 'Super Attack', STATS.reload(c.id), 0, 300])]) },
      { title: 'Everybody', note: 'Seconds', cols: ['Seconds'], rows: rows(['rule.healwait', 'Heal Button Ready Again', 30, 0, 600], ['base.away', 'Back After You Fall, At Level 1', 10, 0, 120], ['base.awaymore', 'Longer Away Each Level', 2, 0, 60], ['base.awaymost', 'Away At Most', 40, 0, 300]) },
      { title: 'Fountain', note: 'Seconds', cols: ['Seconds'], rows: rows(['base.every', 'Strikes Every', 1.7, 0.2, 60]) },
      { title: 'Towers', note: 'Seconds', cols: ['Seconds'], rows: rows(['tower.every', 'Strike Every', 1.5, 0.2, 60]) },
    ]],
    ['mana', 'Mana', [
      { title: 'Characters', note: 'At Level 1', cols: ['Mana', 'Back In 5 Seconds'], rows: people((c) => [F([`c.${c.id}.mana`, 'Mana', MANA[c.id][0], 1, 9999]), F([`c.${c.id}.regen`, 'Mana Back In 5 Seconds', MANA[c.id][1], 0, 9999])], (c) => !!MANA[c.id]) },
      { title: 'What It Costs', note: 'Mana. Basic Attacks Are Free', cols: ['Second', 'Super'], rows: people((c) => [F([`c.${c.id}.mana2`, 'Second Attack Costs', MANA[c.id][2], 0, 9999]), F([`c.${c.id}.mana3`, 'Super Attack Costs', MANA[c.id][3], 0, 9999])], (c) => !!MANA[c.id]) },
      { title: 'Everybody', note: 'Per Cent', cols: ['Number'], rows: rows(['rule.manalevel', 'More Mana With Each Level (%)', MORE, 0, 1000], ['base.mana', 'Back At Your Own Base (% A Second)', HOME, 0, 100]) },
    ]],
    ['xp', 'XP', [
      { title: 'What Gives XP', note: 'To Whoever Beats Them', cols: ['XP'], rows: rows(['rule.kill', 'A Player At Level 1', 100, 0, 10000], ['rule.killlevel', 'More For Each Level Of Theirs', 15, 0, 10000], ['rule.titan', 'A Titan, Early', 300, 0, 10000], ['rule.titanlate', 'A Titan, Late', 600, 0, 10000], ['rule.tower', 'A Tower (Each Player Of The Side)', 100, 0, 10000]) },
      { title: 'Creeps', note: 'In The First Wave', cols: ['XP'], rows: creeps((K, k) => [F([`${k}.xp`, 'XP', K.xp, 0, 10000])]) },
      { title: 'More', note: 'Beside Those', cols: ['Number'], rows: rows(['rule.killkda', 'More For Each Point Of Their KDA (%)', 25, 0, 1000], ['rule.help', 'An Assist (% Of The Kill)', 40, 0, 100], ['rule.part', 'Helped Within (Seconds)', 5, 0.5, 120], ['creep.xpmore', 'More From Creeps Each Time They Get Stronger (%)', 50, 0, 10000], ['rule.late', 'A Titan Is Late From (Minutes)', 10, 0, 600], ['rule.nearmore', 'Creep XP Shared: More For Each Extra Player Near (%)', 30, 0, 100]) },
      { title: 'Player Levels', note: 'What A Level Takes', cols: ['Number'], rows: rows(['rule.need', 'XP For Level 2', 80, 1, 10000], ['rule.needmore', 'More XP For Each Next Level', 50, 0, 10000], ['rule.levelmost', 'The Highest Level', 15, 1, 100], ['rule.mark', 'A Free Level Every (Minutes, 0: Never)', 0, 0, 600]) },
      { title: 'Attack Points', note: 'For The Two Skills, At Level 2 And Every Odd Level. From Which Level', cols: ['Number'], rows: rows(['rule.superat', 'The Super Can Be Unlocked From Level', 3, 1, 100], ['rule.supermore', 'Levels Between The Super\'s Upgrades', 4, 0, 100], ['rule.superopen', 'The Super Is Open From The Start (1: Yes, 0: No)', 0, 0, 1]) },
      { title: 'What An Upgrade Does', note: 'Per Cent, Each Time', cols: ['Per Cent'], rows: rows(['rule.upbasic', 'Basic Attack Hits Harder (Six Times, Half By Half From Level 4 To 15)', RULES.upbasic, 0, 1000], ['rule.upsecond', 'Second Attack Hits Harder', RULES.upsecond, 0, 1000], ['rule.upsuper', 'Super Hits Harder', RULES.upsuper, 0, 1000], ['rule.coolsecond', 'Second Attack Waits Shorter', RULES.coolsecond, 0, 100], ['rule.coolsuper', 'Super Waits Shorter', RULES.coolsuper, 0, 100]) },
    ]],
    ['kinds', 'Damage Types', [
      { title: 'Critical Hits', note: 'How Many Blows In A Hundred', cols: three, rows: people((c) => [F([`c.${c.id}.crit`, 'Critical Chance, Basic', critOwn(c.id), 0, 100]), ...[1, 2].map((k) => kit(c.id, k, 'crits', 100))], has) },
      { title: 'For Everybody', note: 'Per Cent', cols: ['Per Cent'], rows: rows(['rule.critdamage', 'A Critical Basic Hit Is This Much Of A Hit', RULES.critdamage, 100, 1000], ['rule.critskill', 'A Critical Second Or Super Is This Much Of One', RULES.critskill, 100, 1000], ['rule.crititems', 'Critical Chance Of Items, On Second And Super', RULES.crititems, 0, 1000], ['rule.physskill', 'Physical Damage Items, On Second And Super', RULES.physskill, 0, 1000], ['rule.magbasic', 'Magic Damage Items, On Basic Attacks', RULES.magbasic, 0, 1000]) },
      ...kinds.map(([f, title, note, most]) => ({ title, note, cols: three, rows: people((c) => three.map((_, k) => kit(c.id, k, f, most)), has) })),
      { title: HERS, note: 'What Their Blows Do', loose: true, rows: shadows((_, __, i) => [...kinds, ['crits', 'Critical Chance', '', 100]].map(([f, title, , most]) => F([`kit.${SHADE[i]}.${f}`, title, ownKit('emissary', 3 + i, f), 0, most]))) },
    ]],
    ['gold', 'Gold', [
      { title: 'Everybody', note: 'Gold', cols: ['Gold'], rows: rows(['gold.start', 'At The Start', 300, 0, 100000], ['gold.second', 'Every Second', 1, 0, 10000]) },
      { title: 'For The Last Hit', note: 'Only Who Strikes Last Gets It', cols: ['Gold'], rows: rows(['gold.kill', 'A Player', 200, 0, 100000], ['gold.streak', 'More For Each Kill Of Theirs In A Row', 40, 0, 10000], ['gold.titan', 'A Titan', 300, 0, 100000], ['gold.titanshare', 'Teammates Near A Titan Get (% Of It)', 70, 0, 1000], ['gold.titannear', 'How Near To The Titan (Metres)', 25, 0, 400], ['gold.shown', 'Shown Over Their Head From', 300, 0, 100000], ['gold.shadow', 'A Shadow, Before It Vanishes', 30, 0, 100000], ['gold.shield', 'A Tower', 150, 0, 100000]) },
      { title: 'Creeps', note: 'Shared By Everybody Of That Side Standing Near', cols: ['Number'], rows: rows(['gold.melee', 'Infantry Creep', 35, 0, 100000], ['gold.caster', 'Caster Creep', 45, 0, 100000], ['gold.siege', 'Siege Creep', 90, 0, 100000], ['gold.notlast', 'If A Creep Strikes Last (%)', 60, 0, 100], ['gold.near', 'How Near To Stand (Metres)', 14, 0, 400]) },
      { title: 'More', note: 'Per Cent', cols: ['Number'], rows: rows(['gold.help', 'An Assist (% Of The Kill)', 40, 0, 1000], ['gold.creepmore', 'More From Creeps Each Time They Get Stronger (%)', 15, 0, 1000], ['gold.back', 'Back When You Sell (%)', BACK, 0, 100], ['gold.undo', 'Undo A Buy For (Seconds)', 10, 0, 600], ['gold.comeback', 'Comeback Gold, For Each Player', 100, 0, 100000]) },
    ]],
    ['items', 'Items', [['attack', 'Attack'], ['magic', 'Magic'], ['defense', 'Defense'], ['mana', 'Mana'], ['boots', 'Boots'], ['charm', 'Charms']].map(([k, title]) => ({ title, note: 'Price, And What Each One Gives', loose: true, rows: ITEMS.filter((i) => i.kind === k).sort((a, b) => a.tier - b.tier || a.cost - b.cost).map(ware) }))],
    ['spells', 'Spells', [{ title: 'Battle Spells', note: 'Seconds, And How Strong', loose: true, rows: SPELLS.map((s) => ({ id: s.id, name: s.name, pic: `/static/draft-shop/spell_${s.id}.webp?v=1`, cells: [F([`spell.${s.id}.wait`, 'Ready Again (Seconds)', s.wait, 0, 600]), F([`spell.${s.id}.secs`, 'Lasts (Seconds)', s.secs, 0, 60]), F([`spell.${s.id}.power`, { flicker: 'How Far (Metres)', aegis: 'Shield', inspire: 'Faster Attacks (%)', vengeance: 'Less And Back (%)' }[s.id] || 'Faster Running (%)', s.power, 0, 1000]), ...does('spell', s).map((x) => F(x))] })) }]],
    ['powers', 'Powers', [{ title: 'Characters', note: 'What Their Powers Do Besides The Damage', loose: true, rows: people((c) => powers(c.id).map((x) => F(x))) }]],
    ['names', 'Names', [{ title: 'Characters', note: 'Name, Height And Up To Two Roles', loose: true, rows: people((c) => {
      const s = STATS.STATS[c.id], mine = s ? s.kind.filter((r) => ROLES.includes(r)) : [], own = s ? STATS.gameOwn(c.id).kind : [];
      return [{ who: c, key: 'name', label: 'Name', text: true, val: c.name }, { who: c, key: 'cm', label: 'Height (cm)', min: MIN_CM, max: MAX_CM, step: 1, val: cmOf(c) }, ...(s ? [{ who: c, key: 'role1', label: 'Role', pick: ROLES, val: mine[0], own: own[0] }, { who: c, key: 'role2', label: 'Second Role', pick: ['None', ...ROLES], val: mine[1] || 'None', own: own[1] || 'None' }] : [])];
    }) }]],
    ['rules', 'Rules', [
      { title: 'Away Or Not Playing', note: 'An AI Plays For Them', cols: ['Number'], rows: rows(['rule.idle', 'The AI Takes Over After (Seconds, 0: Never)', 45, 0, 3600], ['rule.hold', 'They Can Come Back For (Minutes)', 2, 0, 120]) },
      { title: 'A Team That Is Behind', note: 'More XP And Gold For Each Kill', cols: ['Number'], rows: rows(['rule.behind', 'From How Many Levels Behind', 1, 0, 1000], ['rule.behindmore', 'More For Each Level (%)', 20, 0, 10000], ['rule.behindmost', 'More At Most (%)', 60, 0, 10000], ['rule.farbehind', 'Comeback Gold From How Many Levels Behind', 2, 0.1, 1000]) },
      { title: 'Surrender', note: 'Four Or Five On A Side', cols: ['Minutes'], rows: rows(['rule.surfrom', 'Not Before', 5, 0, 600], ['rule.surall', 'Everybody Must Agree Until', 9, 0, 600]) },
      { title: 'Late In A Battle', note: 'The Fallen Wait Longer', cols: ['Number'], rows: rows(['base.latefrom', 'From This Minute', 15, 0, 600], ['base.awaylate', 'Longer By Up To (%)', 30, 0, 1000]) },
      { title: 'Team Signals', note: 'Attack, Help, Retreat, Titan, Missing', cols: ['Seconds'], rows: rows(['rule.signal', 'The Next Signal After', 2, 0, 600], ['rule.signalbot', 'AI Teammates Follow It For', 10, 0, 120]) },
      { title: 'The Map', note: 'Enemies And Titans Are On It While Your Side Sees Them', cols: ['Squares'], rows: rows(['rule.sight', 'How Far Your Side Sees', 24, 0, 300]) },
      { title: 'Healing', note: 'Heal Button And Own Base', cols: ['Number'], rows: rows(['rule.heal', 'Heal Button (% Of What Is Missing)', 30, 0, 100], ['rule.healsecs', 'Heal Button Takes (Seconds)', 5, 0.2, 60], ['base.mend', 'At Your Own Base (Health A Second)', 10, 0, 100]) },
      { title: 'Creeps', note: 'In Each Wave, Each Side', cols: ['How Many'], rows: creeps((K, k) => [F([`${k}.many`, 'How Many', K.many, 0, 12])]) },
      { title: 'Creep Waves', note: 'Both Sides', cols: ['Number'], rows: rows(['creep.every', 'A Wave Every (Minutes)', 1.5, 0.2, 120], ['creep.grow', 'They Get Stronger Every (Minutes)', 2, 0.2, 120], ['creep.star', 'Stars More Each Time', 1, 0, 100], ['creep.breaker', 'Stars More Behind A Fallen Base Tower', 10, 0, 100], ['creep.tower', 'Damage To Towers And Fountain (%)', 250, 0, 10000]) },
      { title: 'Titan Levels', note: 'Health And Damage, Beside Level 2', cols: ['Strength (%)'], rows: rows(...LEVELS.map((n, i) => [`titan.l${i + 1}`, `Level ${i + 1}`, n, 1, 1000])) },
      { title: 'Titan Levels', note: 'Minutes', cols: ['Minutes'], rows: rows(['titan.mark', 'A Titan Level Every', 10, 0.5, 120], ['titan.turn', 'The Beaten Are Back Every', 5, 0.34, 120]) },
    ]],
  ];
}

let open = 'health';      // (the list last looked at)
// somebody has typed something that isn't saved yet
export const unsaved = (box) => !!box.querySelector('.dc-cell.new');
// `G`: the game's own things (static/draft-game.js): CHARS, STATS, portrait, cmOf, CM, MIN_CM, MAX_CM, `kept(c, j)`: what the server has kept of a character
export function compare(el, box, G, said = '') {
  const f = el('form', 'dc'), tabs = el('div', 'dc-tabs'), pages = {}, all = [], err = el('p', 'dg-err'), note = el('p', 'dc-said', said), undo = el('button', 'dg-no', 'Undo'), yes = el('button', 'dg-yes', 'Save'), bar = el('div', 'dg-acts dc-bar'); let busy = false;
  f.noValidate = true; tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', 'Stats'); err.hidden = true; err.setAttribute('role', 'alert'); note.setAttribute('role', 'status'); undo.type = 'button'; yes.type = 'submit'; bar.append(note, err, undo, yes);
  const turn = (k) => { open = k; for (const b of tabs.children) b.setAttribute('aria-selected', String(b.dataset.list === k)); for (const x in pages) pages[x].hidden = x !== k; };
  const shown = (c) => (c.text || c.pick ? c.val : String(one(c.val))), is = (c) => c.i.value.trim() !== shown(c);
  const count = () => { const n = all.filter(is).length; bar.classList.toggle('on', n > 0 || !err.hidden); undo.hidden = yes.hidden = !n; yes.textContent = `Save ${n} Change${n === 1 ? '' : 's'}`; if (n) note.textContent = ''; };
  const look = (c) => { c.d.classList.toggle('new', is(c)); if (c.back) c.back.hidden = c.pick ? c.i.value === c.own : c.i.value !== '' && Number(c.i.value) === one(c.own); };
  function cell(c, who, tab, loose) {
    if (!c) { const d = el('div', 'dc-cell none', '–'); d.setAttribute('aria-label', 'None'); return d; }
    const d = el(loose ? 'label' : 'div', 'dc-cell'), i = el(c.pick ? 'select' : 'input'); if (loose) d.append(el('b', null, c.label));
    if (c.pick) for (const r of c.pick) { const o = el('option', null, r); o.value = r; i.append(o); } else if (c.text) Object.assign(i, { type: 'text', maxLength: 40, autocomplete: 'off', required: true, enterKeyHint: 'done' }); else Object.assign(i, { type: 'number', min: c.min, max: c.max, step: c.step || 'any', required: true, inputMode: 'decimal', enterKeyHint: 'done' });
    i.dataset.key = c.who ? `${c.who.id}.${c.key}` : c.key; i.setAttribute('aria-label', `${who}, ${c.label}`); i.value = shown(c); d.append(i); if (c.unit) d.append(el('small', null, c.unit));
    if (c.own != null) { const b = el('button', 'dc-own', `Game: ${c.pick ? c.own : one(c.own)}`); b.type = 'button'; b.setAttribute('aria-label', `${who}, ${c.label}: Back To The Game’s Own Number`); b.addEventListener('click', (e) => { e.preventDefault(); i.value = c.pick ? c.own : one(c.own); look(c); count(); }); d.append(b); c.back = b; }
    Object.assign(c, { i, d, tab }); all.push(c); i.addEventListener('input', () => { err.hidden = true; look(c); count(); }); if (!c.text && !c.pick) i.addEventListener('focus', () => i.select()); look(c); return d;
  }
  for (const [k, label, groups] of lists(G)) {
    const b = el('button', null, label), page = pages[k] = el('div', 'dc-page'); b.type = 'button'; b.dataset.list = k; b.setAttribute('role', 'tab'); b.addEventListener('click', () => { turn(k); box.scrollTop = 0; }); tabs.append(b); page.setAttribute('role', 'tabpanel'); page.setAttribute('aria-label', label);
    for (const g of groups) {
      const s = el('section', g.loose ? 'dc-group loose' : 'dc-group'), h = el('h2', 'dc-head'), t = el('span', null, g.title); t.append(el('small', null, g.note)); h.append(t); for (const c of g.cols || []) h.append(el('b', null, c)); s.style.setProperty('--n', (g.cols || []).length); s.append(h);
      for (const r of g.rows) { const d = el('div', 'dc-row'), n = el('div', 'dc-who'); if (r.id) d.dataset.id = r.id; if (r.pic) { let p = r.pic; if (typeof p === 'string') { p = el('img', 'dg-face'); p.src = r.pic; p.alt = ''; } n.append(p); } n.append(el('span', null, r.name)); d.append(n); const into = g.loose ? el('div', 'dc-boxes') : d, bare = []; for (const c of r.cells) if (g.loose && c && c.own === 0 && c.val === 0) bare.push(c); else into.append(cell(c, r.name, k, g.loose));
        // (what it doesn't give: a box for each, when asked for)
        if (bare.length) { const b = el('button', 'dc-own dc-more', '+ Another Power'); b.type = 'button'; b.setAttribute('aria-label', `${r.name}: Another Power`); b.addEventListener('click', () => { for (const c of bare) into.append(cell(c, r.name, k, true)); b.remove(); }); n.append(b); } if (g.loose) d.append(into); s.append(d); }
      page.append(s);
    }
  }
  undo.addEventListener('click', () => { for (const c of all) { c.i.value = shown(c); look(c); } err.hidden = true; count(); });
  const wrong = (c, text) => { turn(c.tab); err.textContent = text; err.hidden = false; count(); c.i.scrollIntoView({ block: 'center' }); c.i.focus({ preventScroll: true }); };
  f.addEventListener('submit', async (e) => {
    e.preventDefault(); if (busy) return; const l = all.filter(is), bad = l.find((c) => !c.i.checkValidity() || (c.text && !c.i.value.trim())); if (!l.length) return;
    if (bad) { wrong(bad, bad.text ? 'Give A Name.' : `${bad.i.getAttribute('aria-label')}: From ${one(bad.min)} To ${one(bad.max)}.`); return; }
    busy = yes.disabled = undo.disabled = true; err.hidden = true;
    try {
      // each character that was changed, whole, as the server keeps it: only what isn't the game's own
      for (const c of G.CHARS) {
        const mine = l.filter((x) => x.who === c); if (!mine.length) continue; const of = (k) => all.find((x) => x.who === c && x.key === k), stats = { ...((c.asset && c.asset.stats) || {}) }; let name = c.name, size = c.size;
        for (const x of mine) { if (x.key === 'name') name = x.i.value.trim(); else if (x.key === 'cm') size = Math.round(Number(x.i.value)) / G.CM; else if (!x.pick) { const v = Number(x.i.value); if (v === one(x.own)) delete stats[x.key]; else stats[x.key] = v; } }
        if (mine.some((x) => x.pick)) { const roles = [...new Set([of('role1').i.value, of('role2').i.value])].filter((r) => r !== 'None'); if (roles.join() === G.STATS.gameOwn(c.id).kind.join()) delete stats.roles; else stats.roles = roles; }
        const r = await fetch('/arcade/draft-game/person', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: c.id, name, size, stats }) }), j = await r.json().catch(() => ({})); if (!r.ok || !j.ok) throw new Error(j.error || 'That could not be saved. Please try again.'); G.kept(c, j);
      }
      // the rest: one that says the game's own number goes back to that
      const o = {}; for (const c of l) if (!c.who) { const v = Number(c.i.value); o[c.key] = v === one(c.own) ? (c.was && c.was() != null ? c.own : null) : v; } if (Object.keys(o).length) await save(o);
      if (!f.isConnected) return; const y = box.scrollTop; compare(el, box, G, 'Saved'); box.scrollTop = y;
    } catch (x) { err.textContent = x instanceof TypeError ? 'No connection. Please try again.' : x.message; err.hidden = false; busy = yes.disabled = undo.disabled = false; count(); }
  });
  f.append(tabs, ...Object.values(pages), bar); box.textContent = ''; box.append(f); turn(pages[open] ? open : 'health'); count(); if (said) { bar.classList.add('on'); setTimeout(() => { note.textContent = ''; count(); }, 2500); }
}
