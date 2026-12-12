// The characters' specialties and stats (release 126, the owner's numbers, 8 Dec 2026), each out of 10. A 5 in attack, power, defense or
// speed is what everybody had before. `art` is the super power's name, `does` what it
// does besides the damage (or, where it doesn't hurt, the healing) that goes by the Power stat.
// Whoever isn't listed yet has no stats to show and plays as before.
// (release 157, the owner's table, 10 Dec 2026) each role has its own base stats, and each character takes their role's: attack is Basic Attack, power is Skills
// Damage (the super and the second skill)
export const ROLES = {
  Marksman: { health: 5, defense: 5, speed: 5, attack: 6, power: 6 },
  Mage: { health: 5, defense: 5, speed: 5, attack: 4, power: 7 },
  Support: { health: 7, defense: 6, speed: 4, attack: 3, power: 5 },
  Assassin: { health: 4, defense: 4, speed: 7, attack: 5, power: 7 },
  Fighter: { health: 6, defense: 6, speed: 5, attack: 5, power: 6 },
  Tank: { health: 8, defense: 8, speed: 4, attack: 3, power: 4 },
};
const as = (role, o) => ({ kind: [role], ...ROLES[role], ...o });
export const STATS = {
  kaede: as('Marksman', { art: 'Eternal Lotus Bloom', hurts: 1, does: '' }),
  russguy: as('Fighter', { art: "Oni's Earthbreaker", hurts: 1, does: 'Pushes Enemies Back' }),
  // (release 166, the owner, 11 Dec 2026: "super abrupt and heavy hitting attacks"; the sun with "high aoe, about 10x of usuke's super attack")
  taurion: as('Fighter', { attack: 6, art: 'Solar Incarnation', hurts: 1, does: 'Burns Everyone In A Huge Ring, Pushes Enemies Back' }),
  // (the owner, 12 Dec 2026: "a mage") high power, low defense; the quickest runner of them all only while his super lasts
  ray: as('Mage', { defense: 4, art: 'White Thunder Judgment', hurts: 1, does: '80% Faster For 8 Seconds, With A Beam To Hold Or Tap' }),
  felis: as('Assassin', { art: 'Nine Lives Reaping', hurts: 1, gives: 'Drains 10 Health A Second For 5 Seconds', does: 'Slows One Enemy, Then Stuns Them For 2 Seconds · Gives Sora 5 Health A Second And 20% Stronger, Faster Basic Attacks' }),
  yuna: as('Support', { art: 'Guardian Angel', gives: 'Heals A Teammate 12 Health A Second For 5 Seconds', does: 'Or Slows An Enemy By 80% For 5 Seconds · Aimed At Nobody, Her Angel Heals Yuna' }),
  emissary: as('Mage', { art: 'Court Of Shadows', does: 'All Four Shadows Fight For 10 Seconds · Her Fan Grows And Hits 60% Harder' }),
  reaper: as('Assassin', { art: 'Thousand Crow Requiem', hurts: 1, does: 'Slows Enemies For 3 Seconds' }),
};
// how hard somebody hits, by weapon or by super power
const might = (id, power, plus = 0) => { const s = STATS[id]; return s ? 0.75 + 0.05 * ((power ? s.power : s.attack) + plus) : 1; };      // `plus`: so much more of every stat, for now (Taurion grown)
// what each move takes from whoever it hits, before whose it is
const HARM = { attack_palm: 5, attack_aim: 4, attack_throw1: 9, attack_throw2: 9, attack_shear1: 5, attack_shear2: 5, attack_swing1: 4, attack_swing2: 4, attack_draw: 7, attack_cut1: 9, attack_cut2: 9, attack_cut3: 10, attack_cut4: 12, attack_cut5: 18, attack_dash1: 9, attack_dash2: 9, attack_dash3: 14, attack_leap1: 24, attack_leap2: 34, attack_heavy: 28, attack_reap1: 8, attack_reap2: 8, attack_laser: 30, attack_power: 35 };
// Sora's claws, each of the samurai's six slashes (the owner, 11 Dec 2026) and what Sora's cat drains in a second, are what they are
// (the owner, 12 Dec 2026) Kairi's: 5 a small ball, 20 a big one; his beam, what a second of it takes
const PLAIN = { attack_scratch: 10, attack_omni: 20, attack_fan: 5, attack_volt: 5, attack_orb1: 20, attack_orb2: 20, attack_orb3: 20, attack_orb4: 20, attack_beam: 12, attack_zap: 12 }, OWN = { felis: { attack_power: 10 } };
// (release 157) the super and the second skills go by Skills Damage, the rest by Basic Attack
const SKILLED = new Set(['attack_power', 'attack_laser', 'attack_reap1', 'attack_reap2', 'attack_scratch']);
// which of a character's three attacks a move is (release 178: the samurai's second is his six slashes; what the button makes when it is held is Taurion's second, and the samurai's basic)
const SECOND = new Set(['attack_laser', 'attack_reap1', 'attack_reap2', 'attack_scratch', 'attack_heavy', 'attack_leap2', 'attack_omni', 'attack_string', 'attack_call', 'attack_orb1', 'attack_orb2', 'attack_orb3', 'attack_orb4']);
const partOf = (id, mv) => (mv === 'attack_power' || mv === 'attack_beam' || mv === 'attack_zap' ? 'power' : SECOND.has(mv) && !(id === 'russguy' && mv !== 'attack_omni') && id !== 'taurion' ? 'second' : 'basic');
// (release 176; the owner, 11 Dec 2026: "add basic attack second attack super attack info in the lobby character menu") each character's three: its
// name, the move its number is, what it does, and what its number is
export const ATTACKS = {
  kaede: { basic: ['Bubble Shot', 'attack_aim', 'Fast Shots From Far Away'], second: ['Lotus Laser', 'attack_laser', 'A 5 Second Beam, Strongest Right On Target'], power: ['Eternal Lotus Bloom', 'attack_power', 'Bursts On Everyone Near The Mark'] },
  russguy: { basic: ['Katana Combo', 'attack_cut1', '5 Cuts In A Row, Hold For One Heavy Cut'], second: ['Omni Slash', 'attack_omni', '6 Slashes All Around Him, 50% More Defense', 'A Slash'], power: ["Oni's Earthbreaker", 'attack_power', 'Pushes Enemies Back'] },
  taurion: { basic: ['Axe Combo', 'attack_cut1', '5 Blows In A Row, Hold For One Heavy Blow'], second: ['Titan Form', 'attack_grow', '1.8 Times Bigger, All Stats +1, But Easier To Hit', '', ['10', 'SECONDS']], power: ['Solar Incarnation', 'attack_power', 'Burns Everyone In A Huge Ring'] },
  yuna: { basic: ['Twin Shears', 'attack_shear1', 'Two Scissors Fly Out, Cross And Come Back', 'A Touch'], second: ["Angel's Thread", 'attack_string', 'Wraps Around An Enemy, Pulls Them All The Way To Her', '', ['100%', 'CLOSER']], power: ['Guardian Angel', 'attack_power', 'Her Angel Heals A Teammate, Or Slows An Enemy 80%', '', ['12', 'HEALTH A SECOND']] },
  emissary: { basic: ['Moon Fan', 'attack_fan', 'Flies Round Through The Mark And Back, 10 On The Mark', 'A Touch'], second: ['Shadow Ally', 'attack_call', 'Hold To Pick One Of Four, Each With Its Own Ability', '', ['7', 'SECONDS']], power: ['Court Of Shadows', 'attack_power', 'Tap: Switch With The Warlock. Hold: Send The Spearman', '', ['10', 'SECONDS']] },
  ray: { basic: ['Twin Sparks', 'attack_volt', 'Two Electric Balls, One From Each Hand', 'A Ball'], second: ['Four Thunders', 'attack_orb1', '4 Big Balls: Hands And Feet. Each Stuns Half A Second', 'A Ball'], power: ['White Thunder Judgment', 'attack_beam', '8 Seconds: 80% Faster. Hold For A Beam, Tap For Bursts', 'A Second'] },
  felis: { basic: ['Dark Matter', 'attack_throw1', 'Thrown From Far Away'], second: ['Pounce', 'attack_scratch', 'Leaps At An Enemy And Claws 3 Times', 'A Claw'], power: ['Nine Lives Reaping', 'attack_power', 'Drains 5 Seconds, Stuns, Heals Sora', 'A Second'] },
  reaper: { basic: ['Butcher Knife', 'attack_swing1', 'Two Quick Swings'], second: ['Shadow Scythe', 'attack_reap1', '5 Seconds: Steals Health, Better Defense', 'A Swing'], power: ['Thousand Crow Requiem', 'attack_power', 'Slows Enemies For 3 Seconds'] },
};
// the game's own numbers, and what the owner set instead of them
const FIRST = Object.fromEntries(Object.entries(STATS).map(([id, s]) => [id, { ...s }])), EDIT = {};
const own = (id, mv) => (OWN[id] && OWN[id][mv]) || PLAIN[mv] || (HARM[mv] || 10) * might(id, SKILLED.has(mv));
export const ownOf = (id, part) => Math.round(own(id, ATTACKS[id][part][1]));
// what the owner set for a character (kept by the server): the rest stays the game's own
export function apply(id, e) {
  if (!STATS[id]) return; EDIT[id] = e || {}; Object.assign(STATS[id], FIRST[id]);
  if (e && e.roles && e.roles.length) STATS[id].kind = e.roles; for (const k of ['health', 'defense', 'speed']) if (e && e[k] != null) STATS[id][k] = e[k];
}
export const gameOwn = (id) => FIRST[id];
// (the owner, 13 Dec 2026: "Under basic 2nd and super is option to adjust their damage and distance") how far each attack reaches, in map squares (METRE: how many metres one is): where what is thrown can
// go, how far she leaps, how far his dash goes, how far a blade reaches from the middle of whoever holds it. One that goes nowhere (Taurion grown, all four shadows) isn't here. `LEAST`, `MOST`: what it can be set to, in metres
export const METRE = 1.36, LEAST = 1, MOST = 60, MOST_NEAR = 20;
const FARS = {
  kaede: { basic: 22, second: 24, power: 22 }, russguy: { basic: 1, second: 5.41, power: 21 }, taurion: { basic: 1.6, power: 21 }, yuna: { basic: 22, second: 14, power: 22 }, emissary: { basic: 22, second: 22 },
  ray: { basic: 22, second: 22, power: 24 }, felis: { basic: 22, second: 27, power: 14 }, reaper: { basic: 1.4, second: 1.9, power: 22 },
};
const metres = (n) => Math.round(n * METRE * 10) / 10, setFar = (id, part) => { const v = EDIT[id] && EDIT[id][`${part}Far`]; return v == null ? null : v; };
export const farOwn = (id, part) => (FARS[id] && FARS[id][part] ? metres(FARS[id][part]) : null);
export const farOf = (id, part) => (farOwn(id, part) == null ? null : setFar(id, part) ?? farOwn(id, part));
export const mostFar = (id, part) => (FARS[id][part] < 6 ? MOST_NEAR : MOST);
// the same in map squares, for the game; `farther`: how much more than the game's own (0: as it always was)
export const reachOf = (id, part) => { const own = (FARS[id] && FARS[id][part]) || 22, v = farOwn(id, part) == null ? null : setFar(id, part); return v == null ? own : v / METRE; };
export const farther = (id, part) => reachOf(id, part) - ((FARS[id] && FARS[id][part]) || 22);
// whose distance a move goes by: the super's, the second attack's or the basic one's
export const farPart = (mv) => (/^attack_(power|beam|zap)$/.test(mv) ? 'power' : /^attack_(laser|pounce|scratch|reap\d|omni|string|call|orbs|orb\d|grow)$/.test(mv) ? 'second' : 'basic');
// what one of a character's attacks is said to take, and what a move of theirs really takes: where the owner set a number, every hit of that attack goes with it
export const damageOf = (id, part) => (EDIT[id] && EDIT[id][part] != null ? EDIT[id][part] : ownOf(id, part));
export function dealt(id, mv, plus = 0) { if (plus) return dealt(id, mv) * (might(id, SKILLED.has(mv), plus) / might(id, SKILLED.has(mv))); const part = partOf(id, mv), n = own(id, mv); return EDIT[id] && EDIT[id][part] != null && ATTACKS[id] ? (n * EDIT[id][part]) / own(id, ATTACKS[id][part][1]) : n; }
// how much of a full bar (100) one point of damage takes from somebody: their defense, and how much health a full bar is
export const taken = (id, plus = 0) => { const s = STATS[id]; return s ? ((1.2 - 0.04 * (s.defense + plus)) * 100) / (70 + 6 * (s.health + plus)) : 1; };
// the Mourning Reaper's crows also hold back whoever they strike: how many seconds, and how much of their speed is left
export const slowing = (id) => (id === 'reaper' ? 3 : 0), SLOWED = 0.5;
// the samurai's swords throw back whoever they strike (release 134): how far, in map squares
export const pushing = (id) => (id === 'russguy' ? 2.6 : id === 'taurion' ? 3.2 : 0);
// how fast somebody runs, beside what a 5 was (release 147, the owner's: a 10 runs as an 8 did, a 9 as a 7.5, ... a 5 as a 5.5, a 4 as a 5, and so on down)
export const pace = (id, plus = 0) => { const s = STATS[id]; return s ? 1 + 0.06 * (3 + (s.speed + plus) / 2 - 5) : 1; };
