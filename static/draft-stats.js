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
  felis: as('Assassin', { art: 'Nine Lives Blessing', hurts: 0, gives: '60% Healing For A Teammate', does: 'Nearly Stops An Enemy, Then Stuns For 1 Second' }),
  reaper: as('Assassin', { art: 'Thousand Crow Requiem', hurts: 1, does: 'Slows Enemies For 3 Seconds' }),
  ray: { kind: ['Assassin', 'Attacker'], health: 5, attack: 8, power: 8, defense: 5, speed: 8, art: 'White Thunder Judgment', hurts: 1, does: 'Freezes Enemies For 1 Second' },
};
export const SHOWN = [['health', 'Health'], ['defense', 'Defense'], ['speed', 'Speed'], ['attack', 'Basic Attack'], ['power', 'Skills Damage']];
// how hard somebody hits, by weapon or by super power
export const might = (id, power) => { const s = STATS[id]; return s ? 0.75 + 0.05 * (power ? s.power : s.attack) : 1; };
export const POWER = 35, powerOf = (id) => Math.round(POWER * might(id, true));
// how much of a full bar (100) one point of damage takes from somebody: their defense, and how much health a full bar is
export const taken = (id) => { const s = STATS[id]; return s ? ((1.2 - 0.04 * s.defense) * 100) / (70 + 6 * s.health) : 1; };
// the Mourning Reaper's crows also hold back whoever they strike: how many seconds, and how much of their speed is left
export const slowing = (id) => (id === 'reaper' ? 3 : 0), SLOWED = 0.5;
// (release 149, the owner: "super slow down") and whoever Felis's black cat holds
export const CAUGHT = 0.2;
// the samurai's swords throw back whoever they strike (release 134): how far, in map squares
export const pushing = (id) => (id === 'russguy' ? 2.6 : id === 'taurion' ? 3.2 : 0);
// how fast somebody runs, beside what a 5 was (release 147, the owner's: a 10 runs as an 8 did, a 9 as a 7.5, ... a 5 as a 5.5, a 4 as a 5, and so on down)
export const pace = (id) => { const s = STATS[id]; return s ? 1 + 0.06 * (3 + s.speed / 2 - 5) : 1; };
