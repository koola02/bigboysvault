//! Vault War's AI players (the owner, 14 Dec 2026): "Could you add or fill the enemy slots with ai so i can still play even if no active
//! players", "I mean fill per slot. Either with a team mate or enemy slot. One at a time. Not automatically".
//!
//! Whoever makes a match puts them in an empty place, one at a time. The server plays them, so that everybody sees the same: they are players like the
//! others in src/draft_live.rs, known by their number (`AI` and up). They run round rocks and up the stairs by src/draft_walk.bin (made by
//! tests/browser/walkmap.mjs), fight whoever is near, go along one of the two lanes with
//! their side's creeps to take the enemy's towers and then the fountain, and go home to heal when they are badly hurt. Under an enemy tower they wait for creeps to go first.
//!
//! How they fight (the owner, the same day: "Ai players dont use all their attacks ... Deep dive on how realistic players use all their attack necessary
//! and accordingly. Example their team fight: Yuna uses her heal to the lowest health in her team"): each has the basic attack, the second and the super of
//! its character, with the page's own times, reaches, damage and waits. `pick` says whom it goes for (near, hurt, already being fought by its side), `choose`
//! when a skill is worth it (a super for more than one enemy, for whoever it would finish, or for whoever is held fast; never on somebody a basic attack would
//! finish), and `go_on` plays it out. As people do, it needs a moment to notice and to decide, and it may miss whoever keeps moving.
//! Emisari's shadows: src/draft_bot_shades.rs.

use crate::draft_bot_shades::{Shadow, ALONE, GREAT, MONK, SPEAR, TOGETHER, WARLOCK};
use crate::draft_kits::{BASIC, SECOND, SHADE, SUPER};
use crate::draft_live::Live;
use crate::draft_shop::{fx, spell, Stats, FLASHED, FREED, GOLDEN, INSPIRED, SHIELDED, VENGEFUL, WINDY};
use crate::draft_tune as tune;
use crate::draft_creep::LANES;
use crate::draft_plan::{ACROSS, ALONG, TOWERS};
use crate::draft_war::{far as reach_of_tower, laid_open, next, seen, to_tower, AT, FLOOR, FOOT};
use std::collections::VecDeque;
use std::time::{Duration, Instant};

/// Their numbers begin here: nobody else gets this far.
pub const AI: u32 = 3_000_000_000;
pub fn is(k: u32) -> bool {
    k >= AI
}

const X0: f64 = ACROSS.0;
const Y0: f64 = ALONG.0;
const W: usize = (ACROSS.1 - ACROSS.0) as usize;
const N: usize = W * (ALONG.1 - ALONG.0) as usize;
static WALK: &[u8; N * 2] = include_bytes!("draft_walk.bin");
const WAYS: [(i32, i32); 8] = [(1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1), (0, -1), (1, -1)];

/// How long they lie there, as a player does.
const AWAY: Duration = Duration::from_secs(10);
/// How far off they see somebody to fight, how far a teammate in a fight can be to be helped, and when they go home to heal.
const SEE: f64 = 17.0;
const HELP: f64 = 32.0;
const WEAK: f64 = 28.0;
/// Their blows on a tower or a fountain, beside those on people.
const ON_BASE: f64 = 1.0;
/// How long a skill takes to come back, once it is over (static/draft-game.js AGAIN, RELOAD).
const AGAIN: f64 = 15.0;
const RELOAD: f64 = 20.0;
/// Of those whose super is one great blow (static/draft-stats.js `reload`).
const RELOAD_BLOW: f64 = 40.0;
/// What one of the samurai's slashes takes, and one of the mage's big balls (static/draft-stats.js PLAIN).
const SLASH: f64 = 8.0;
const ORB: f64 = 12.0;
/// What a level counts for in health and defense: static/draft-stats.js `hardy`.
pub fn hardy(level: f64) -> f64 {
    level * tune::within("rule.levelhard", 50.0, 0.0, 1000.0) / 100.0
}
/// How long somebody fallen at this level is away: static/draft-game.js `AWAY`.
/// Late in a battle they lie there longer: from the fifteenth minute on a little more with each, until it is so much more (the owner, 18 Dec 2026, "Mechanics: 15"). The same sum in static/draft-game.js.
pub fn late(secs: u64) -> f64 {
    let gone = secs as f64 / 60.0 - tune::within("base.latefrom", 15.0, 0.0, 600.0);
    1.0 + tune::within("base.awaylate", 30.0, 0.0, 1000.0) / 100.0 * (gone / 10.0).clamp(0.0, 1.0)
}
pub fn away(level: f64) -> Duration {
    let own = tune::within("base.away", AWAY.as_secs_f64(), 0.0, 600.0);
    Duration::from_secs_f64(own.max((own + tune::within("base.awaymore", 2.0, 0.0, 600.0) * (level - 1.0).max(0.0)).min(tune::within("base.awaymost", 40.0, 0.0, 600.0))))
}
/// One map square in metres: what the admins set is in metres.
const METRE: f64 = 1.36;

/// A character as an AI plays it: the blows of its basic attack (the move, how hard, how long till the next), how far off it likes to use it; what a point of
/// damage takes from it, and how fast it runs (static/draft-stats.js: taken, pace).
struct Kit {
    id: &'static str,
    name: &'static str,
    basic: &'static [(&'static str, f64, f64)],
    far: f64,
    taken: f64,
    speed: f64,
    /// Its stats as the page has them (static/draft-stats.js): attack (the middle of both), defense, health, speed. A level is one more of each.
    stats: [f64; 4],
    /// What the page says its first basic blow, its second attack and its super take (static/draft-stats.js ownOf): the admins' numbers are beside these.
    said: [f64; 3],
    /// Its mana at level 1, how much comes back in 5 seconds, what its second attack and its super cost (static/draft-mana.js MANA).
    mana: [f64; 4],
}
impl Kit {
    /// What the admins changed of this character (src/draft_tune.rs), as the AI plays it: how much harder its basic blows, its second and its super are, how much more it takes, how much faster it runs, and strikes.
    fn set(&self) -> [f64; 6] {
        let of = |key: &str, own: f64| tune::stat(self.id, key).unwrap_or(own);
        let [_, d, h, s] = self.stats;
        let taken = |d: f64, h: f64| (1.2 - 0.04 * d).max(0.2) * 100.0 / (70.0 + 6.0 * h);
        let pace = |s: f64| 1.0 + 0.06 * (s / 2.0 - 2.0);
        let (hit, health) = (tune::part("ai.hit"), tune::within("ai.health", 100.0, 1.0, 10_000.0) / 100.0);
        let part = |key: &str, i: usize| if self.said[i] > 0.0 { of(key, self.said[i]) / self.said[i] * hit } else { hit };
        [
            part("basic", 0),
            part("second", 1),
            part("power", 2),
            taken(of("defense", d), of("health", h)) / taken(d, h) / health / self.bar(),
            pace(of("speed", s)) / pace(s) * tune::part("ai.run") * tune::part(&format!("c.{}.run", self.id)),
            (tune::part("ai.fast") * tune::part(&format!("c.{}.fast", self.id))).max(0.05),
        ]
    }
    /// So much harder it hits, so much more it takes, so much faster it runs, `plus` stats above or below its own: the page's `harder`, `taken`, `pace`.
    fn levelled(&self, plus: f64) -> (f64, f64, f64) {
        let [a, d, h, s] = self.stats;
        let taken = |p: f64| (1.2 - 0.04 * (d + p)).max(0.2) * 100.0 / (70.0 + 6.0 * (h + p));
        let pace = |p: f64| (1.0 + 0.06 * ((s + p) / 2.0 - 2.0)).min(1.5);
        ((0.75 + 0.05 * (a + plus)) / (0.75 + 0.05 * a), taken(plus) / taken(0.0), pace(plus) / pace(0.0))
    }
    /// Its mana at this level, how much of it comes back a second, what its second attack and its super cost: the page's sums (static/draft-mana.js). `plus`: -3 at level 1.
    fn mana(&self, plus: f64) -> [f64; 4] {
        let [all, back, two, sup] = self.mana;
        let level = 1.0 + (plus + 3.0).max(0.0) * tune::within("rule.manalevel", 10.0, 0.0, 1000.0) / 100.0;
        let all = (self.own("mana", all) * level).max(1.0);
        [all, self.own("regen", back) * level / 5.0, self.own("mana2", two).min(all), self.own("mana3", sup).min(all)]
    }
    /// How far one of its attacks reaches, in map squares: the admins' number, or the game's own.
    fn reach(&self, key: &str, own: f64) -> f64 {
        tune::stat(self.id, key).map_or(own, |m| (m / METRE).max(1.0))
    }
    /// How much longer its health bar is than the game's own (the page's `bar`, static/draft-stats.js).
    fn bar(&self) -> f64 {
        tune::within(&format!("c.{}.hp", self.id), 115.0, 1.0, 1e6) / 100.0
    }
    fn own(&self, key: &str, own: f64) -> f64 {
        tune::within(&format!("c.{}.{key}", self.id), own, 0.0, 10_000.0)
    }
    /// How far off it uses its basic attack, in map squares: no further than a person with the same character can (the owner has set it for people, in metres; or the game's own, static/draft-stats.js FARS), so that nobody is shot by an AI player
    /// from where they could not shoot back. Where nothing is set it keeps to the distance it likes, if that is less.
    fn arm(&self) -> f64 {
        let people = match self.id {
            "russguy" => 1.4,
            "taurion" => 2.0,
            "reaper" => 1.6,
            "nerea" => 13.24,
            _ => 22.0,
        };
        tune::stat(self.id, "basicFar").map_or(self.far.min(people), |m| (m / METRE).clamp(1.0, SEE))
    }
    /// Does it fight with a blade, close by?
    fn blade(&self) -> bool {
        self.far < 3.0
    }
}
const KITS: [Kit; 9] = [
    Kit { id: "kaede", name: "AI Kaede", basic: &[("attack_aim", 4.0, 0.67)], far: 15.0, taken: 1.0, speed: 5.0, stats: [6.0, 5.0, 5.0, 5.0], said: [4.0, 32.0, 45.0], mana: [100.0, 3.0, 20.0, 35.0] },
    Kit {
        id: "russguy",
        name: "AI Uzuke",
        basic: &[("attack_cut1", 9.0, 0.7), ("attack_cut2", 9.0, 0.7), ("attack_cut3", 10.0, 0.7), ("attack_cut4", 12.0, 0.75), ("attack_cut5", 18.0, 1.5)],
        far: 1.4,
        taken: 0.91,
        speed: 5.4,
        stats: [5.5, 6.0, 6.0, 5.0],
        said: [9.0, SLASH, 45.0], mana: [80.0, 2.5, 15.0, 30.0],
    },
    Kit { id: "felis", name: "AI Sora", basic: &[("attack_throw1", 10.0, 1.1), ("attack_throw2", 10.0, 1.1)], far: 13.0, taken: 1.11, speed: 5.4, stats: [6.0, 4.0, 4.0, 7.0], said: [10.0, 10.0, 10.0], mana: [100.0, 3.0, 20.0, 35.0] },
    Kit { id: "reaper", name: "AI Kurohime", basic: &[("attack_swing1", 6.0, 0.64), ("attack_swing2", 6.0, 0.64)], far: 1.5, taken: 1.11, speed: 5.5, stats: [6.0, 4.0, 4.0, 7.0], said: [4.0, 10.0, 45.0], mana: [100.0, 3.0, 20.0, 35.0] },
    Kit {
        id: "taurion",
        name: "AI Taurion",
        basic: &[("attack_cut1", 9.0, 0.9), ("attack_cut2", 9.0, 0.9), ("attack_cut3", 10.0, 0.9), ("attack_cut4", 13.0, 0.95), ("attack_cut5", 19.0, 1.9)],
        far: 1.9,
        taken: 0.746,
        speed: 5.4,
        stats: [6.0, 8.0, 8.0, 5.0],
        said: [9.0, 0.0, 45.0], mana: [80.0, 2.5, 15.0, 30.0],
    },
    Kit { id: "yuna", name: "AI Yuna", basic: &[("attack_shear1", 8.0, 1.4)], far: 12.0, taken: 0.86, speed: 4.8, stats: [4.0, 6.0, 7.0, 4.0], said: [5.0, 0.0, 0.0], mana: [120.0, 4.5, 25.0, 45.0] },
    Kit { id: "ray", name: "AI Kairi", basic: &[("attack_volt", 10.8, 1.2)], far: 13.0, taken: 1.04, speed: 5.0, stats: [5.5, 4.0, 5.0, 5.0], said: [6.0, ORB, 10.0], mana: [120.0, 4.0, 30.0, 45.0] },
    Kit { id: "emissary", name: "AI Emisari", basic: &[("attack_fan", 10.0, 1.7)], far: 12.0, taken: 1.0, speed: 5.0, stats: [5.5, 5.0, 5.0, 5.0], said: [5.0, 0.0, 0.0], mana: [120.0, 4.0, 30.0, 45.0] },
    // (the owner, 20 Dec 2026) Nerea, the Tide Archer: two arrows and a third that hits harder
    Kit { id: "nerea", name: "AI Nerea", basic: &[("attack_loose1", 7.0, 0.9), ("attack_loose2", 7.0, 0.9), ("attack_loose3", 10.5, 1.0)], far: 13.0, taken: 1.04, speed: 5.0, stats: [6.0, 4.0, 5.0, 5.0], said: [7.0, tide::FULL, tide::SEVENTH], mana: [100.0, 3.0, 20.0, 35.0] },
];
/// Nerea's two skills in numbers, the same as on the page (static/draft-nerea.js TIDE and WAVES; VaultWarUnity docs/NEREA-DESIGN.md).
pub mod tide {
    /// Moonpull: what a tap takes and what a full draw does, how long that is, how far both go, how fast; how far beside its line it touches; what is left of it after each body, and at least; how fast she is meanwhile.
    pub const TAP: f64 = 12.0;
    pub const FULL: f64 = 28.0;
    pub const DRAW: f64 = 0.9;
    pub const FAR: (f64, f64) = (10.0, 19.12);
    pub const FAST: (f64, f64) = (34.0, 48.0);
    pub const WIDE: f64 = 0.45;
    pub const THROUGH: (f64, f64) = (0.85, 0.55);
    pub const SLOW: f64 = 0.65;
    pub const AGAIN: f64 = 12.0;
    /// The Seventh Wave: when the arrow leaves, how fast it is, how long the sea is still before the last one; what the small ones take, how wide, how many of them one body can meet; what the seventh takes, how wide, how far it drags.
    pub const SEND: f64 = 1.15;
    pub const FLY: f64 = 22.0;
    pub const STILL: f64 = 0.3;
    pub const SMALL: f64 = 6.0;
    pub const SMALL_WIDE: f64 = 1.2;
    pub const MOST: u8 = 2;
    pub const SEVENTH: f64 = 34.0;
    pub const SEVENTH_WIDE: f64 = 2.9;
    pub const DRAG: f64 = 2.2;
    /// How much of a full draw `t` seconds are.
    pub fn drawn(t: f64) -> f64 {
        (t / DRAW).clamp(0.0, 1.0)
    }
    pub fn between(a: (f64, f64), k: f64) -> f64 {
        a.0 + (a.1 - a.0) * k
    }
}
fn kit(id: &str) -> &'static Kit {
    KITS.iter().find(|k| k.id == id).unwrap_or(&KITS[0])
}
/// Who an AI can be.
pub fn cast() -> impl Iterator<Item = &'static str> {
    KITS.iter().map(|k| k.id).filter(|id| *id != "nerea" || crate::draft::nerea())
}
pub fn name(id: &str) -> &'static str {
    KITS.iter().find(|k| k.id == id).map_or("AI Player", |k| k.name)
}
/// Somebody's Defense, of ten, before the admins' (static/draft-stats.js).
pub fn defense(id: &str) -> f64 {
    kit(id).stats[1]
}
/// How much of a full bar somebody as `id` loses by one point of damage, `plus` stats above its own.
pub fn taken(id: &str, plus: f64) -> f64 {
    let k = kit(id);
    k.taken * k.levelled(hardy(plus)).1 / k.bar()
}

/// Whom a blow is for: a player, or one of somebody's shadows.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Ref {
    P(u32),
    S(u32, u8),
}
/// Somebody who can be struck, and how much harm they can still take.
#[derive(Clone, Copy, Debug)]
pub struct Mark {
    pub who: Ref,
    pub x: f64,
    pub y: f64,
    pub left: f64,
}
/// Somebody in the battle, as an AI sees them.
#[derive(Clone, Copy, Debug, Default)]
pub struct Body {
    pub k: u32,
    pub side: u8,
    pub x: f64,
    pub y: f64,
    pub alive: bool,
    pub hp: f64,
    /// How much of a full bar a point of damage takes from them.
    pub taken: f64,
    /// Somebody's cat or blade holds them.
    pub held: bool,
    /// Which way they look, the number of the last thing they did, and whether that was a skill (1 the second attack, 2 the super): what a good player gets out of the way of.
    pub f: f64,
    pub g: u32,
    pub cast: u8,
}
/// What somebody's last move was, by its name: 2 a super, 1 a second attack that comes flying or running at one, 0 anything else.
pub fn cast_of(emo: &str) -> u8 {
    if emo.starts_with("attack_power") {
        2
    } else if ["attack_laser", "attack_orb", "attack_string", "attack_pounce", "attack_omni", "attack_call", "attack_bend", "attack_tide"].iter().any(|s| emo.starts_with(s)) {
        1
    } else {
        0
    }
}
/// Somebody's shadow.
#[derive(Clone, Copy, Debug)]
pub struct Dark {
    pub by: u32,
    pub kind: u8,
    pub side: u8,
    pub x: f64,
    pub y: f64,
    pub hp: f64,
}

/// What a power does to an AI player besides the damage. (A person's own game does it to them, as it sees the power: static/draft-3d.js.)
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Fate {
    /// It can do nothing for so long.
    Hold(f64),
    /// Yuna's string: pulled to her, who stands there.
    Haul(f64, f64),
    /// Slower for so long: how much of its speed is left.
    Drag(f64, f64),
    /// Yuna's angel stays with it for so long.
    Mend(f64, f64),
}
impl Fate {
    /// For how long it goes on.
    pub fn lasts(&self) -> f64 {
        match *self {
            Fate::Hold(t) | Fate::Drag(t, _) | Fate::Mend(t, _) => t,
            Fate::Haul(..) => 1.0,
        }
    }
}

/// What is on its way: when it lands, on whom (or round where, or which part of the base), how hard, where they were then.
struct Shot {
    at: f64,
    to: Aim,
    d: f64,
    spot: (f64, f64),
    wide: f64,
    extra: Extra,
    /// Which of its attacks it is of (src/draft_kits.rs).
    kind: u8,
}
#[derive(Clone, Copy, PartialEq)]
enum Aim {
    One(Ref),
    Round,
    Part(u8),
}
/// What else it does where it lands: slows, throws back so far (from where), stuns for so long, or brings the Reaper there.
#[derive(Clone, Copy, PartialEq)]
enum Extra {
    None,
    Push(f64, (f64, f64)),
    Stun(f64),
    Crows,
    /// Nerea's waves: one of the six (nobody meets more than two of one arrow's, and which arrow it is: when it was sent), and the seventh, which drags whoever is in it so far to its middle.
    Wave(f64),
    Ebb(f64),
}
/// Nerea's drawn arrow in the air: where it is, which way, how far it still goes, how fast, what it takes from the next it meets, and whom it has met.
struct Arrow {
    at: (f64, f64),
    way: f64,
    left: f64,
    fast: f64,
    d: f64,
    least: f64,
    had: Vec<Ref>,
}
/// What its blows have done this moment.
#[derive(Default)]
pub struct Out {
    /// On whom, how hard, and which of its attacks it is of: what kind of harm that is, and what else it does, is in src/draft_kits.rs.
    pub hits: Vec<(Ref, f64, u8)>,
    pub base: Vec<(u8, f64)>,
    pub slow: Vec<u32>,
    pub push: Vec<(u32, f64, f64)>,
    /// In so many seconds, this happens to that player (only an AI player needs telling).
    pub fates: Vec<(u32, f64, Fate)>,
    /// It uses its charm (src/draft_live.rs `charm`), and which way it goes with it.
    pub charm: Option<(f64, f64)>,
}

/// What it stands in: its number and side, everybody there and their shadows, the towers, whether there are sides at all, and whether the battle is on.
#[derive(Clone, Copy)]
pub struct Scene<'a> {
    pub k: u32,
    pub side: u8,
    pub all: &'a [Body],
    pub dark: &'a [Dark],
    /// What is left of the towers, and whom each is after.
    pub towers: [[f64; 4]; 2],
    pub aims: [[u32; 4]; 2],
    pub sides: bool,
    pub fight: bool,
    /// Where the jungle's titans are.
    pub beasts: &'a [(f64, f64)],
    /// Its level's: how much every stat of its is above or below its own (src/draft_level.rs: the first level is three below).
    pub plus: f64,
    /// How often its attacks have been upgraded (no battle with levels: nothing is said).
    pub ranks: Option<crate::draft_level::Ranks>,
    /// What it carries, and what that does besides.
    pub bag: Stats,
    pub gifts: Gifts,
    /// How much longer the fallen lie there by now.
    pub late: f64,
    /// The Ape Titan, where he is.
    pub ape: Option<crate::draft_ape::Sight>,
}
/// What only its own side of things can do with what it carries: the Giant Heart, the Phoenix Plate, the Endless Spring; and somebody near with a Winter Plate.
#[derive(Clone, Copy, Default)]
pub struct Gifts {
    pub heart: bool,
    pub phoenix: bool,
    pub spring: bool,
    pub cold: bool,
    /// Its charm, if that is ready; and how much less it heals just now (a part of one).
    pub charm: Option<&'static str>,
    pub cut: f64,
}
/// What the others have done to it, all told (src/draft_live.rs Player): hurt, slowed, thrown back, its shadows hurt; and what holds it now: Sora's cat.
#[derive(Clone, Copy, Default)]
pub struct Told {
    pub hurt: f64,
    pub slow: u32,
    pub push: (u32, f64, f64),
    pub shurt: [f64; 4],
    pub cat: bool,
    /// Or the samurai's blade.
    pub pin: bool,
    /// What its own blows have given back (src/draft_shop.rs), how often something has slowed it, how much (%) and for how long the last time.
    pub mend: f64,
    pub chill: u32,
    pub cold: (f64, f64),
    /// How often a teammate's Guardian Link has put a shield on it; how much, and for how long, the last time.
    pub cover: (u32, f64, f64),
}

/// A skill that is going on.
#[derive(Clone, Copy, PartialEq, Debug)]
enum What {
    /// Standing still until it has left its hand: a super that bursts, a cat, an angel, the sign that calls a shadow.
    Sign(f64),
    /// Emisari: the sign that calls one shadow (which), or all four.
    Call(usize),
    /// Kaede: her laser.
    Laser,
    /// Uzuke: six slashes.
    Omni,
    /// Kairi: four big balls; and his super, with the beam.
    Orbs,
    Storm,
    /// Kurohime: her scythe.
    Scythe,
    /// Sora: the leap, and the claws.
    Pounce,
    Claws,
    /// Yuna: her string.
    Thread,
    /// Nerea: the bow is being drawn, for so long.
    Bend(f64),
}
struct Doing {
    what: What,
    /// Its second attack (or its super)?
    two: bool,
    t: f64,
    who: Ref,
    was: (f64, f64),
    from: (f64, f64),
    to: (f64, f64),
    f: f64,
    n: usize,
    next: f64,
    on: bool,
}

pub struct Brain {
    /// In the casual game: whose AI player it is. It leaves with them.
    pub owner: u32,
    hp: f64,
    hurt: f64,
    shurt: [f64; 4],
    slow: u32,
    push: u32,
    /// Seconds it has been playing: everything below that waits, waits for a moment of it.
    t: f64,
    slowed: f64,
    thrown: (f64, f64),
    drag: (f64, f64),
    held: f64,
    caught: Option<f64>,
    /// Until when her angel heals it, and how much better than plain.
    mending: (f64, f64),
    haul: Option<((f64, f64), (f64, f64), f64)>,
    fates: Vec<(f64, Fate)>,
    down: Option<Instant>,
    weak: bool,
    placed: bool,
    last: Option<Instant>,
    ready: f64,
    still: f64,
    struck: f64,
    n: usize,
    /// When its second attack, its super and its Heal are back.
    two: f64,
    sup: f64,
    /// How much mana it has left, and what it is by now: Kit::mana.
    mp: f64,
    mana: [f64; 4],
    heal: f64,
    healing: (f64, f64),
    /// Whom it is after, and when it looks round again.
    after: Option<Ref>,
    look: f64,
    /// It has begun to go home by Recall, then: five seconds on the spot, as a person's (static/draft-war.js GOING).
    recall: Option<f64>,
    /// When it next thinks about a skill.
    think: f64,
    doing: Option<Doing>,
    /// Sora's cat: whom it holds, for how long now, and till when she is the stronger for it. Taurion is grown till then. Whom the samurai's super holds, till when.
    cat: Option<(u32, f64, f64)>,
    grown: f64,
    pin: Option<(u32, f64)>,
    /// Her shadows, and whether it was all four she called.
    called: Option<bool>,
    shades: Vec<Shadow>,
    /// Everybody's number, place and speed a moment ago.
    moved: Vec<(u32, f64, f64, f64, f64)>,
    path: VecDeque<usize>,
    goal: usize,
    search: f64,
    shots: Vec<Shot>,
    /// Nerea's drawn arrows in the air; whom her small waves have met, and of which arrow.
    arrows: Vec<Arrow>,
    wet: Vec<(Ref, f64)>,
    dice: u32,
    turn: f64,
    mend: f64,
    chill: u32,
    /// So much slower (a part of one), till when.
    chilled: (f64, f64),
    /// A shield on it: till when, and how much is left of it; when its battle spell and its Phoenix Plate are back; till when the spell's own light is on it.
    cover: (f64, f64),
    covered: Option<u32>,
    /// What its charm has put on it, till when.
    charmed: (f64, u8),
    spell: f64,
    rebirth: f64,
    glow: (f64, u8),
    /// The last thing each enemy did; getting out of the way of one: from when till when, and which way; since when it is off the ground in a jump, and when it may jump again.
    acts: Vec<(u32, u32)>,
    dodge: Option<(f64, f64, f64)>,
    leap: Option<f64>,
    hop: f64,
    /// Nothing holds or slows it till then (Purify).
    loose: f64,
    /// Its side is behind the other (src/draft_war.rs `gaps`): the Ape Titan is its way back.
    pub late: bool,
    /// The Ape Titan's last attack it has seen, and when it begins to get out of the way of each blow of it (never: it hasn't seen it coming).
    seen: (u32, [f64; 3]),
    /// The lane it has gone over to, till when; since when there has been nothing for it to do where it is.
    over_to: Option<(usize, f64)>,
    /// The lane it is on now, and till when it stays there.
    on: Option<(usize, f64)>,
    idle: Option<f64>,
    /// What somebody of its side has last said, where, and till when it goes by it.
    said: Option<(u8, (f64, f64), f64)>,
    /// It only minds somebody's character, and does nothing by itself (src/draft_live.rs, `stand`).
    pub asleep: bool,
}

pub(crate) fn cell(x: f64, y: f64) -> usize {
    let i = ((x - X0).floor().clamp(1.0, W as f64 - 2.0)) as usize;
    let j = ((y - Y0).floor().clamp(1.0, (N / W) as f64 - 2.0)) as usize;
    j * W + i
}
pub(crate) fn middle(c: usize) -> (f64, f64) {
    ((c % W) as f64 + X0 + 0.5, (c / W) as f64 + Y0 + 0.5)
}
pub(crate) fn high(x: f64, y: f64) -> f64 {
    f64::from(WALK[cell(x, y)]) / 10.0
}
pub(crate) fn open(c: usize) -> u8 {
    WALK[N + c]
}
/// Is there nothing tall between the two?
pub(crate) fn clear(a: (f64, f64), b: (f64, f64)) -> bool {
    let (from, to, l) = (high(a.0, a.1) + 1.1, high(b.0, b.1) + 0.9, (b.0 - a.0).hypot(b.1 - a.1));
    let n = l.ceil().max(1.0) as usize;
    (1..n).all(|i| {
        let u = i as f64 / n as f64;
        high(a.0 + (b.0 - a.0) * u, a.1 + (b.1 - a.1) * u) < from + (to - from) * u
    })
}

/// Whose lane is which: everybody of a side in turn, the left one and the right one, so that both sides are on both of them. (By their number alone a whole side went down
/// one lane and the other side down the other, when they had been put in by turns.) The fallen count too: nobody changes lanes because somebody else fell.
fn lane_of(k: u32, side: u8, all: &[Body]) -> usize {
    all.iter().filter(|o| o.side == side && o.k < k && !crate::draft_creep::is(o.k)).count() % 2
}

/// How far (x, y) is from a line.
fn off_line(l: &[(f64, f64)], x: f64, y: f64) -> f64 {
    l.windows(2)
        .map(|w| {
            let ((a, b), (u, v)) = (w[0], (w[1].0 - w[0].0, w[1].1 - w[0].1));
            let t = (((x - a) * u + (y - b) * v) / (u * u + v * v).max(1e-9)).clamp(0.0, 1.0);
            (x - a - u * t).hypot(y - b - v * t)
        })
        .fold(f64::MAX, f64::min)
}
/// Is this square the titans' ground: between the two lanes, off the safe way across and away from the bases' feet? Worked out once.
pub(crate) fn den(c: usize) -> bool {
    use crate::draft_plan::{CROSSING, LEFT, RIGHT};
    static DEN: std::sync::OnceLock<Vec<bool>> = std::sync::OnceLock::new();
    DEN.get_or_init(|| {
        let across = |l: &[(f64, f64)], y: f64| l.iter().min_by(|a, b| (a.1 - y).abs().total_cmp(&(b.1 - y).abs())).map_or(28.0, |p| p.0);
        (0..N)
            .map(|c| {
                let (x, y) = middle(c);
                x > across(&LEFT, y) && x < across(&RIGHT, y) && off_line(&LEFT, x, y).min(off_line(&RIGHT, x, y)) > 3.6 && off_line(&CROSSING, x, y) > 3.2 && AT.iter().all(|b| (x - b.0).hypot(y - b.1) > 20.5)
            })
            .collect()
    })[c]
        // (the Ape Titan's ring in the middle is his alone)
        && !crate::draft_ape::ring(middle(c).0, middle(c).1)
}

/// What a step over the titans' ground costs more than one on a lane (which is ten): six times as far round by the lanes is still better.
const DEAR: u32 = 50;
/// The shortest way from one square to another, without the first, by the lanes and the safe way across rather than over the titans' ground. Empty: there is none.
pub(crate) fn way(from: usize, to: usize, free: &dyn Fn(usize) -> bool) -> VecDeque<usize> {
    let mut back = vec![u32::MAX; N];
    let mut cost = vec![u32::MAX; N];
    let mut heap = std::collections::BinaryHeap::new();
    let left = |c: usize| {
        let (a, b) = ((c % W).abs_diff(to % W) as u32, (c / W).abs_diff(to / W) as u32);
        10 * a.max(b) + 4 * a.min(b)
    };
    cost[from] = 0;
    heap.push((std::cmp::Reverse(left(from)), from));
    while let Some((_, c)) = heap.pop() {
        if c == to {
            break;
        }
        for (n, (dx, dy)) in WAYS.iter().enumerate() {
            if (open(c) >> n) & 1 == 0 {
                continue;
            }
            let t = (c as i32 + dx + dy * W as i32) as usize;
            let g = cost[c] + if n % 2 == 1 { 14 } else { 10 } + if open(t) == 255 { 0 } else { 6 } + if den(t) { DEAR } else { 0 };
            if g < cost[t] && free(t) {
                cost[t] = g;
                back[t] = c as u32;
                heap.push((std::cmp::Reverse(g + left(t)), t));
            }
        }
    }
    let mut l = VecDeque::new();
    let mut c = to;
    while c != from {
        if back[c] == u32::MAX {
            return VecDeque::new();
        }
        l.push_front(c);
        c = back[c] as usize;
    }
    l
}

/// An enemy as it sees them this moment: where, how much harm they can still take, how they are moving, whether they are held fast.
#[derive(Clone, Copy)]
struct Foe {
    m: Mark,
    v: (f64, f64),
    held: bool,
    /// How far its body goes from its middle (the Ape Titan's alone counts).
    wide: f64,
}
impl Foe {
    fn at(&self) -> (f64, f64) {
        (self.m.x, self.m.y)
    }
    /// A player. (The other side's creeps, src/draft_creep.rs, are told to it as bodies like theirs: it strikes those that are near, and keeps its skills for people.)
    fn person(&self) -> bool {
        matches!(self.m.who, Ref::P(k) if !crate::draft_creep::is(k) && !crate::draft_ape::is(k))
    }
    fn ape(&self) -> bool {
        matches!(self.m.who, Ref::P(k) if crate::draft_ape::is(k))
    }
    /// Somebody to use a skill on: a player, or the Ape Titan.
    fn great(&self) -> bool {
        self.person() || self.ape()
    }
    /// How far off it is, from there.
    fn off(&self, at: (f64, f64)) -> f64 {
        (gap(at, self.at()) - self.wide).max(0.0)
    }
}
pub(crate) fn gap(a: (f64, f64), b: (f64, f64)) -> f64 {
    (a.0 - b.0).hypot(a.1 - b.1)
}
pub(crate) fn toward(a: (f64, f64), b: (f64, f64)) -> f64 {
    (b.1 - a.1).atan2(b.0 - a.0)
}
pub(crate) fn turned(a: f64) -> f64 {
    a.sin().atan2(a.cos())
}
/// A new move, as the pages hear of it.
fn act(me: &mut Live, what: &str) {
    me.g = me.g.wrapping_add(1);
    me.emo = what.into();
}
fn digits(mut n: u64, least: usize) -> String {
    let mut s = Vec::new();
    while n > 0 || s.len() < least {
        s.push(char::from_digit((n % 36) as u32, 36).unwrap_or('0'));
        n /= 36;
    }
    s.iter().rev().collect()
}
/// Where a move is aimed, in its name (static/draft-net.js: `spot`).
fn at_spot(what: &str, (x, y): (f64, f64)) -> String {
    let n = |v: f64| digits(((v + 500.0) * 10.0).round().clamp(0.0, 46655.0) as u64, 3);
    format!("{what}_{}_{}", n(x), n(y))
}
/// Whom Yuna sends her string or her angel to, in its name (static/draft-net.js: `to`).
fn at_who(what: &str, heal: bool, k: u32) -> String {
    format!("{what}_{}_{}", if heal { 'h' } else { 's' }, digits(u64::from(k), 1))
}

/// A super that bursts where it comes down: how long until it leaves the hand, how long the whole move is, how long it flies that far, how wide it bursts there, how far it goes.
struct Burst {
    send: f64,
    busy: f64,
    fly: fn(f64) -> f64,
    wide: fn(f64) -> f64,
    far: f64,
}
fn burst_of(id: &str) -> Option<Burst> {
    Some(match id {
        "kaede" => Burst { send: 1.3, busy: 1.8, fly: |d| 0.95 * (d / 12.5).clamp(0.5, 1.7), wide: |d| 2.35 * (d / 6.5).clamp(1.15, 1.6) + 0.25, far: 20.0 },
        "russguy" => Burst { send: 0.66, busy: 1.6, fly: |d| 0.6 + (d * 0.026).min(0.62), wide: |_| 2.05, far: 16.0 },
        "taurion" => Burst { send: 1.3, busy: 1.9, fly: |d| 0.38 + (d * 0.032).min(0.8), wide: |_| 6.5, far: 16.0 },
        "reaper" => Burst { send: 1.3, busy: 1.5, fly: |d| 1.25 * (d / 13.0).clamp(0.35, 1.7), wide: |_| 2.0, far: 17.0 },
        "nerea" => Burst { send: tide::SEND, busy: 1.6, fly: |d| d / tide::FLY + tide::STILL, wide: |_| tide::SEVENTH_WIDE - 0.35, far: 17.5 },
        _ => return None,
    })
}

/// The battle spell each takes: to slip away or finish somebody, to strike faster, to give the blows back, to be free again, or a shield.
fn spell_of(id: &str) -> &'static str {
    match id {
        "kaede" | "felis" | "ray" | "nerea" => "flicker",
        "reaper" => "inspire",
        "russguy" | "taurion" => "vengeance",
        "yuna" => "purify",
        _ => "aegis",
    }
}
/// The Ape Titan's last health: below this whoever has come to take him from the others strikes with all they have; below that everybody goes for him and nobody else.
const KEPT: f64 = 900.0;
const FINISH: f64 = 350.0;
/// How fast it leaves the ground in a jump.
const UP: f64 = 7.5;
/// What it has to go by this moment, worked out once.
struct Now<'a> {
    kit: &'static Kit,
    /// How far off it uses its basic attack (Kit::arm).
    far: f64,
    k: u32,
    side: u8,
    sides: bool,
    foes: &'a [Foe],
    /// Its own side, without itself, those who stand.
    mates: &'a [Body],
    /// How much harder than plain its basic blows, its second and its super are, how fast it strikes.
    hits: [f64; 3],
    /// How much better than plain her angel heals.
    mend: f64,
    quick: f64,
    /// How far it can run this moment, and how long the moment is.
    go: f64,
    dt: f64,
    free: &'a dyn Fn(usize) -> bool,
    towers: [[f64; 4]; 2],
    aims: [[u32; 4]; 2],
    ape: Option<crate::draft_ape::Sight>,
    /// Where it is, and its own lane.
    at: (f64, f64),
    /// How far its level has brought it (src/draft_level.rs).
    plus: f64,
    lane: usize,
    /// Its own side's creeps, the enemy's, and how far a tower strikes.
    wave: &'a [(f64, f64)],
    theirs: &'a [(f64, f64)],
    tower: f64,
    hp: f64,
}
impl Now<'_> {
    /// The enemy's standing tower whose reach this place is in, if any.
    fn under(&self, p: (f64, f64)) -> Option<usize> {
        let b = usize::from(1 - self.side);
        (0..4).filter(|_| self.sides).find(|i| self.towers[b][*i] > 0.0 && to_tower(b, *i, p.0, p.1) < self.tower + 0.6)
    }
    /// Is this the moment to go at that tower? There are creeps of this side before it and it is after somebody else; or nobody is there to keep it, and it is whole enough
    /// (with somebody of its side beside it, a little less will do) to stand a few of its blows.
    fn covered(&self, i: usize) -> bool {
        let b = usize::from(1 - self.side);
        let near = |p: (f64, f64)| to_tower(b, i, p.0, p.1) < self.tower - 0.5;
        if self.aims[b][i] != self.k && self.wave.iter().any(|c| near(*c)) {
            return true;
        }
        let kept = self.foes.iter().filter(|f| f.person() && to_tower(b, i, f.m.x, f.m.y) < self.tower + 6.0).count();
        let with = self.mates.iter().filter(|m| m.hp > 50.0 && to_tower(b, i, m.x, m.y) < self.tower + 4.0).count();
        with + 1 > kept && self.hp > if with > 0 { 50.0 } else { 62.0 } && (kept == 0 || with > kept)
    }
    fn foe(&self, r: Ref) -> Option<&Foe> {
        self.foes.iter().find(|f| f.m.who == r)
    }
    fn round(&self, at: (f64, f64), far: f64) -> usize {
        self.foes.iter().filter(|f| f.person() && gap(f.at(), at) < far).count()
    }
    /// Can somebody go straight from one place to the other?
    fn ok(&self, a: (f64, f64), b: (f64, f64)) -> bool {
        let c = cell(b.0, b.1);
        open(c) != 0 && (self.free)(c) && (high(a.0, a.1) - high(b.0, b.1)).abs() < 0.8
    }
    /// How far it gets on the way there.
    fn till(&self, a: (f64, f64), b: (f64, f64)) -> (f64, f64) {
        let n = (gap(a, b) / 0.4).ceil().max(1.0) as usize;
        let mut at = a;
        for i in 1..=n {
            let u = i as f64 / n as f64;
            let to = (a.0 + (b.0 - a.0) * u, a.1 + (b.1 - a.1) * u);
            if !self.ok(at, to) {
                break;
            }
            at = to;
        }
        at
    }
}

impl Brain {
    pub fn new(owner: u32, k: u32) -> Brain {
        Brain {
            owner,
            hp: 100.0,
            hurt: 0.0,
            shurt: [0.0; 4],
            slow: 0,
            push: 0,
            t: 0.0,
            slowed: 0.0,
            thrown: (0.0, 0.0),
            drag: (0.0, 1.0),
            held: 0.0,
            caught: None,
            mending: (0.0, 1.0),
            haul: None,
            fates: Vec::new(),
            down: None,
            weak: false,
            placed: false,
            last: None,
            ready: 0.0,
            still: 0.0,
            struck: -9.0,
            n: 0,
            two: 0.0,
            sup: 0.0,
            mp: 1.0,
            mana: [100.0, 0.6, 20.0, 35.0],
            heal: 0.0,
            healing: (0.0, 0.0),
            after: None,
            look: 0.0,
            think: 0.0,
            recall: None,
            doing: None,
            cat: None,
            grown: 0.0,
            pin: None,
            called: None,
            shades: Vec::new(),
            moved: Vec::new(),
            path: VecDeque::new(),
            goal: 0,
            search: 0.0,
            shots: Vec::new(),
            arrows: Vec::new(),
            wet: Vec::new(),
            dice: k.wrapping_mul(2_654_435_761) | 1,
            turn: 1.0,
            mend: 0.0,
            chill: 0,
            chilled: (0.0, 0.0),
            cover: (0.0, 0.0),
            covered: None,
            charmed: (0.0, 0),
            spell: 12.0,
            rebirth: 0.0,
            glow: (0.0, 0),
            acts: Vec::new(),
            dodge: None,
            leap: None,
            hop: 0.0,
            loose: 0.0,
            late: false,
            seen: (0, [f64::MAX; 3]),
            over_to: None,
            on: None,
            idle: None,
            said: None,
            asleep: false,
        }
    }
    fn chance(&mut self) -> f64 {
        self.dice ^= self.dice << 13;
        self.dice ^= self.dice >> 17;
        self.dice ^= self.dice << 5;
        f64::from(self.dice) / f64::from(u32::MAX)
    }
    /// In so many seconds this happens to it (a power's other effects: `Fate`).
    pub fn fate(&mut self, after: f64, what: Fate) {
        self.fates.push((self.t + after, what));
    }
    /// It goes on with somebody's character from where that stands, as it is.
    #[allow(clippy::too_many_arguments)]
    pub fn take_up(&mut self, s: &Live, hurt: f64, shurt: [f64; 4], slow: u32, push: u32, mend: f64, chill: u32, fell: Option<Instant>, now: Instant) {
        (self.hp, self.mp, self.placed) = (s.h.unwrap_or(100.0), s.mp.unwrap_or(100.0) / 100.0, true);
        (self.hurt, self.shurt, self.slow, self.push, self.mend, self.chill) = (hurt, shurt, slow, push, mend, chill);
        self.covered = None;
        let wait = |v: f64| if v.is_finite() { v.clamp(0.0, 600.0) } else { 0.0 };
        (self.two, self.sup, self.heal) = (wait(s.cd[0]), wait(s.cd[1]), wait(s.cd[2]));
        self.down = if self.hp <= 0.0 { fell.or(Some(now)) } else { None };
        self.last = Some(now);
    }
    /// How long until its second skill, its super and Heal are ready; how much of what has struck it it has felt; since when it lies there; when it last moved; whether it is time to again.
    pub fn waits(&self) -> [f64; 3] {
        [self.two, self.sup, self.heal].map(|v| ((v - self.t).max(0.0) * 10.0).round() / 10.0)
    }
    pub fn hurt_so_far(&self) -> f64 {
        self.hurt
    }
    pub fn fallen(&self) -> Option<Instant> {
        self.down
    }
    pub fn moved_at(&self) -> Option<Instant> {
        self.last
    }
    pub fn due(&self, now: Instant) -> bool {
        self.last.is_none_or(|l| now.saturating_duration_since(l) >= Duration::from_millis(45))
    }
    /// Somebody of its side has said with one tap what to do (src/draft_war.rs): 0 attack there, 1 help there, 2 go back, 3 come to a titan; for so many seconds.
    pub fn signal(&mut self, what: u8, at: (f64, f64), secs: f64) {
        if what < 4 && secs > 0.0 {
            self.said = Some((what, at, self.t + secs));
        }
    }
    /// Is it held fast, for the others to see?
    /// What it is at, in a few words, for the checks.
    #[cfg(test)]
    pub fn state(&self) -> String {
        format!("weak {} recall {:?} heal {:.0} doing {:?} hold {:.1} path {} goal {} idle {:?} on {:?} said {:?} after {:?}", self.weak, self.recall.map(|r| (self.t - r).round()), self.healing.0 - self.t, self.doing.as_ref().map(|d| (matches!(d.what, What::Sign(_)), matches!(d.what, What::Orbs), matches!(d.what, What::Storm), (d.t * 10.0).round() / 10.0)), self.still - self.t, self.path.len(), self.goal, self.idle.map(|i| (self.t - i).round()), self.on, self.said, self.after)
    }
    pub fn held(&self) -> bool {
        self.t < self.held || self.haul.is_some()
    }
    /// Nothing of what it was doing, or of what was done to it, goes on.
    fn quiet(&mut self, me: &mut Live) {
        (self.doing, self.cat, self.pin, self.called, self.haul, self.caught) = (None, None, None, None, None, None);
        (self.thrown, self.grown, self.held, self.mending, self.healing, self.drag) = ((0.0, 0.0), 0.0, 0.0, (0.0, 1.0), (0.0, 0.0), (0.0, 1.0));
        self.shots.clear();
        self.arrows.clear();
        self.shades.clear();
        self.fates.clear();
        self.path.clear();
        me.sh.clear();
        (me.ct, me.z) = (0, 0.0);
    }
    /// Back at its own base, whole.
    fn home(&mut self, me: &mut Live, k: u32, side: u8) {
        let (bx, by, way) = AT[usize::from(side.min(1))];
        let a = f64::from(k % 5) * 0.22 - 0.44;
        (me.x, me.y, me.f, me.m) = (bx + a.sin() * 9.3, by + way * a.cos() * 9.3, way * std::f64::consts::FRAC_PI_2, "stand".into());
        (self.hp, self.mp, self.weak, self.down) = (100.0, 1.0, false, None);
        self.quiet(me);
    }
    /// The battle begins again: everybody from their own base.
    pub fn again(&mut self) {
        self.placed = false;
    }
    /// `d` further on the way to a square.
    fn walk(&mut self, me: &mut Live, to: usize, d: f64, free: &dyn Fn(usize) -> bool) {
        let here = cell(me.x, me.y);
        if here != to && (self.path.is_empty() || self.goal != to) && self.t >= self.search {
            self.path = way(here, to, free);
            if self.path.is_empty() {
                // (whoever it is after stands where no way goes: as near to them as there is one)
                let (x, y) = middle(to);
                let spots = [2.0, 4.0, 6.0, 9.0].iter().flat_map(|r| (0..4).map(move |i| { let a = toward((x, y), middle(here)) + [0.0, 0.8, -0.8, 3.1][i]; cell(x + a.cos() * r, y + a.sin() * r) }));
                self.path = spots.filter(|c| *c != here && open(*c) != 0 && free(*c)).map(|c| way(here, c, free)).find(|l| !l.is_empty()).unwrap_or_default();
            }
            if self.path.is_empty() {
                // (thrown, pulled or leapt on to a square by a wall that no way leads out of: first to the nearest open ground)
                let (x, y) = middle(here);
                let off = (1..=6).flat_map(|r| (0..16).map(move |i| { let a = f64::from(i) * std::f64::consts::FRAC_PI_8; cell(x + a.cos() * f64::from(r), y + a.sin() * f64::from(r)) })).find(|c| *c != here && open(*c) == 255 && free(*c) && !way(*c, to, free).is_empty());
                self.path = off.into_iter().collect();
            }
            self.goal = to;
            self.search = self.t + 0.7;
        }
        let mut left = d;
        while left > 1e-6 {
            // straight on over open ground, rather than from square to square
            while self.path.len() > 1 {
                let (x, y) = middle(self.path[1]);
                let (mx, my) = (me.x, me.y);
                if (x - mx).hypot(y - my) < 4.0 && (0..=6).all(|i| open(cell(mx + (x - mx) * f64::from(i) / 6.0, my + (y - my) * f64::from(i) / 6.0)) == 255) {
                    self.path.pop_front();
                } else {
                    break;
                }
            }
            let Some(c) = self.path.front().copied() else { break };
            if !free(c) {
                self.path.clear();
                break;
            }
            let (x, y) = middle(c);
            let l = (x - me.x).hypot(y - me.y);
            me.m = "run".into();
            if l > 0.05 {
                me.f = (y - me.y).atan2(x - me.x);
            }
            if l <= left {
                (me.x, me.y) = (x, y);
                left -= l;
                self.path.pop_front();
            } else {
                me.x += (x - me.x) / l * left;
                me.y += (y - me.y) / l * left;
                break;
            }
        }
    }
    /// A few steps that way over open ground; false: it can't.
    fn side_step(&mut self, me: &mut Live, a: f64, d: f64, free: &dyn Fn(usize) -> bool) -> bool {
        let (x, y) = (me.x + a.cos() * d, me.y + a.sin() * d);
        let c = cell(x, y);
        let good = open(c) == 255 && open(cell(me.x, me.y)) == 255 && free(c) && (!den(c) || den(cell(me.x, me.y)));
        if good {
            (me.x, me.y, me.f, me.m) = (x, y, a, "run".into());
            self.path.clear();
        }
        good
    }
    /// How everybody has been moving, smoothed: whom a slow power would miss.
    fn watch(&mut self, all: &[Body], dt: f64) {
        self.moved.retain(|m| all.iter().any(|o| o.k == m.0));
        for o in all {
            match self.moved.iter_mut().find(|m| m.0 == o.k) {
                Some(m) if dt > 0.001 => {
                    let (vx, vy, u) = ((o.x - m.1) / dt, (o.y - m.2) / dt, (dt * 4.0).min(1.0));
                    let v = if vx.hypot(vy) > 15.0 { (0.0, 0.0) } else { (m.3 + (vx - m.3) * u, m.4 + (vy - m.4) * u) };
                    *m = (o.k, o.x, o.y, v.0, v.1);
                }
                Some(_) => {}
                None => self.moved.push((o.k, o.x, o.y, 0.0, 0.0)),
            }
        }
    }

    /// A moment goes by.
    pub fn step(&mut self, me: &mut Live, s: &Scene, told: &Told, now: Instant) -> Out {
        let mut out = Out::default();
        let (k, side, towers, sides) = (s.k, s.side.min(1), s.towers, s.sides);
        let kit = kit(&me.c);
        let dt = self.last.map_or(0.0, |t| now.saturating_duration_since(t).as_secs_f64()).min(0.4);
        self.last = Some(now);
        self.t += dt;
        let t = self.t;
        let hurt = (told.hurt - self.hurt).max(0.0);
        self.hurt = told.hurt;
        for i in 0..4 {
            let d = told.shurt[i] - self.shurt[i];
            self.shurt[i] = told.shurt[i];
            if let Some(q) = self.shades.iter_mut().find(|q| d > 0.0 && q.kind == i) {
                q.hurt(d);
            }
        }
        if !self.placed {
            self.placed = true;
            self.home(me, k, side);
            (self.ready, self.two, self.sup) = (t + 1.5, t + 3.0, t + 8.0 + f64::from(k % 5));
        }
        if told.slow != self.slow {
            self.slow = told.slow;
            self.slowed = t + tune::within("c.reaper.slow", 3.0, 0.0, 60.0);
        }
        if told.push.0 != self.push {
            self.push = told.push.0;
            self.thrown = (told.push.1, told.push.2);
        }
        self.watch(s.all, dt);
        me.m = "stand".into();
        // fallen: it lies there, and comes back at its own base
        if let Some(d) = self.down {
            me.h = Some(0.0);
            self.fates.clear();
            if now.saturating_duration_since(d) >= away(s.plus + 4.0).mul_f64(s.late) {
                self.home(me, k, side);
                me.h = Some(100.0);
            }
            return out;
        }
        // its mana comes back by itself, and quickly at home
        self.mana = kit.mana(s.plus);
        self.mana[0] += s.bag.mana;
        self.mana[1] += s.bag.regen / 5.0;
        self.mp = (self.mp + (self.mana[1] / self.mana[0] + if s.gifts.spring { fx("spring", "gives") / 100.0 / fx("spring", "each").max(0.1) } else { 0.0 } + if sides && seen(usize::from(side), me.x, me.y).0 < FLOOR { tune::within("base.mana", 10.0, 0.0, 100.0) / 100.0 } else { 0.0 }) * dt).min(1.0);
        me.mp = Some((self.mp * 100.0).round());
        let grown = t < self.grown;
        let one = if grown { 1.0 } else { 0.0 };
        let (hard, _, fast) = kit.levelled(s.plus + one);
        let frail = kit.levelled(hardy(s.plus) + one).1;
        let [basic, second, power, soft, quick_run, quick] = kit.set();
        // (the samurai in his six slashes, and the Reaper with her scythe, let less through)
        let shield = match &self.doing {
            Some(d) if d.what == What::Omni => 1.5,
            Some(d) if d.what == What::Scythe => 1.3,
            _ => 1.0,
        };
        if hurt > 0.0 {
            (self.struck, self.healing.0) = (t, 0.0);
        }
        // (more health: every point of damage is less of the whole)
        let body = (70.0 + 6.0 * (kit.stats[2] + s.plus)).max(10.0);
        let frail = frail * body / (body + s.bag.hp);
        let mut harm = hurt * kit.taken * frail * soft / shield;
        // (frozen in gold: nothing, not a tower's shot either)
        if t < self.charmed.0 && self.charmed.1 == GOLDEN {
            harm = 0.0;
        }
        // (what there was before it came here is not for it)
        if self.covered.is_some_and(|c| c != told.cover.0) && told.cover.1 > 0.0 {
            self.cover = (t + told.cover.2, told.cover.1);
        }
        self.covered = Some(told.cover.0);
        if t < self.cover.0 {
            let held = harm.min(self.cover.1);
            self.cover.1 -= held;
            harm -= held;
        }
        self.hp -= harm;
        let mend = (told.mend - self.mend).max(0.0);
        self.mend = told.mend;
        if self.hp > 0.0 {
            self.hp = (self.hp + mend * kit.taken * frail * (1.0 - s.gifts.cut)).min(100.0);
        }
        if told.chill != self.chill {
            self.chill = told.chill;
            let part = (told.cold.0 / 100.0).clamp(0.0, 0.95);
            if t >= self.chilled.1 || part >= self.chilled.0 {
                self.chilled = (part, t + told.cold.1);
            }
        }
        if s.gifts.phoenix && self.hp > 0.0 && self.hp < fx("phoenix", "below") && t >= self.rebirth {
            (self.rebirth, self.cover) = (t + fx("phoenix", "each"), (t + fx("phoenix", "secs"), fx("phoenix", "shield")));
        }
        me.bf = if t < self.glow.0 { self.glow.1 } else if t < self.cover.0 && self.cover.1 > 0.0 { SHIELDED } else { 0 };
        if t < self.charmed.0 {
            me.bf = self.charmed.1;
        }
        if self.hp > 0.0 {
            let (mut more, mut home) = (0.0, 0.0);
            if sides && seen(usize::from(side), me.x, me.y).0 < FLOOR {
                home = tune::get("base.mend", 10.0);
            }
            if s.gifts.heart && t - self.struck > fx("giant", "after") {
                more += fx("giant", "heals");
            }
            if t < self.mending.0 {
                more += tune::get("c.yuna.heal", 12.0) * self.mending.1;
            }
            if t < self.healing.0 {
                more += self.healing.1;
            }
            if self.cat.is_some_and(|c| t >= c.1) {
                more += tune::get("c.felis.drain", 5.0);
            }
            // (the fountain heals as ever; all the rest less, with a wound)
            self.hp = (self.hp + (home + more * (1.0 - s.gifts.cut)) * dt).min(100.0);
        }
        if self.hp <= 0.0 {
            self.down = Some(now);
            me.h = Some(0.0);
            let again = self.doing.is_some();
            self.quiet(me);
            // (what was cut short has been used)
            if again {
                (self.two, self.sup) = (self.two.max(t + AGAIN), self.sup.max(t + 8.0));
            }
            return out;
        }
        me.h = Some(self.hp.ceil());
        if !s.fight {
            if self.doing.is_some() || !self.shades.is_empty() {
                self.quiet(me);
            }
            return out;
        }
        let free = |_: usize| true;
        let foe = usize::from(1 - side);
        let inside = laid_open(&towers[foe]);
        // whoever is safe in their own base, its fountain still shut off, is let be
        let there = |x: f64, y: f64| !sides || inside || seen(foe, x, y).0 > FOOT;
        let moved = &self.moved;
        let speed = |k: u32| moved.iter().find(|m| m.0 == k).map_or((0.0, 0.0), |m| (m.3, m.4));
        let mut foes: Vec<Foe> = s
            .all
            .iter()
            .filter(|o| o.k != k && o.alive && (!sides || o.side != side) && there(o.x, o.y))
            .map(|o| Foe { m: Mark { who: Ref::P(o.k), x: o.x, y: o.y, left: o.hp / o.taken.max(0.05) }, v: speed(o.k), held: o.held, wide: 0.0 })
            .collect();
        foes.extend(
            s.dark
                .iter()
                .filter(|o| o.by != k && o.hp > 0.0 && (!sides || o.side != side) && there(o.x, o.y))
                .map(|o| Foe { m: Mark { who: Ref::S(o.by, o.kind), x: o.x, y: o.y, left: o.hp }, v: (0.0, 0.0), held: false, wide: 0.0 }),
        );
        // the Ape Titan: only when their side goes for him; and with its own base lying open the first of them stays to keep it
        let keeps = laid_open(&towers[usize::from(side)]) && !s.all.iter().any(|o| o.side == side && o.alive && is(o.k) && o.k < k);
        let ape = s.ape.map(|a| crate::draft_ape::Sight { go: a.go && !keeps, ..a });
        if let Some(a) = ape.filter(|a| a.go) {
            foes.push(Foe { m: Mark { who: Ref::P(crate::draft_ape::K), x: a.at.0, y: a.at.1, left: a.left }, v: (0.0, 0.0), held: false, wide: crate::draft_ape::WIDE });
        }
        let mates: Vec<Body> = s.all.iter().filter(|o| sides && o.k != k && o.side == side && o.alive && !crate::draft_creep::is(o.k)).copied().collect();
        let creeps = |own: bool| s.all.iter().filter(|o| crate::draft_creep::is(o.k) && (o.side == side) == own).map(|o| (o.x, o.y)).collect::<Vec<_>>();
        let (wave, theirs) = (creeps(true), creeps(false));

        // what it has thrown lands, unless they are out of the way by then
        let (landed, flying): (Vec<Shot>, Vec<Shot>) = std::mem::take(&mut self.shots).into_iter().partition(|x| t >= x.at);
        self.shots = flying;
        for x in landed {
            let d = x.d * hard;
            let hit: Vec<Foe> = match x.to {
                Aim::Part(p) => {
                    out.base.push((p, d * tune::get("ai.base", ON_BASE * 100.0) / 100.0));
                    Vec::new()
                }
                Aim::One(r) => foes.iter().filter(|f| f.m.who == r && gap(f.at(), x.spot) <= x.wide + f.wide).copied().collect(),
                Aim::Round if matches!(x.extra, Extra::Wave(_)) => {
                    let Extra::Wave(one) = x.extra else { continue };
                    let wet = &mut self.wet;
                    wet.retain(|w| one - w.1 < 10.0);
                    let mut l = Vec::new();
                    for f in foes.iter().filter(|f| gap(f.at(), x.spot) <= x.wide + 0.24 + f.wide) {
                        if wet.iter().filter(|w| **w == (f.m.who, one)).count() < usize::from(tide::MOST) {
                            wet.push((f.m.who, one));
                            l.push(*f);
                        }
                    }
                    l
                }
                Aim::Round => foes.iter().filter(|f| gap(f.at(), x.spot) <= x.wide + 0.35 + f.wide).copied().collect(),
            };
            for f in &hit {
                out.hits.push((f.m.who, d, x.kind));
                let Ref::P(q) = f.m.who else { continue };
                match x.extra {
                    Extra::Push(far, from) => {
                        let a = toward(from, f.at());
                        out.push.push((q, a.cos() * far, a.sin() * far));
                    }
                    Extra::Stun(s) => out.fates.push((q, 0.0, Fate::Hold(s))),
                    Extra::Crows => out.slow.push(q),
                    // (the water runs back to the middle, and nobody past it)
                    Extra::Ebb(far) => {
                        let (a, l) = (toward(f.at(), x.spot), (gap(f.at(), x.spot) - 0.3).clamp(0.0, far));
                        if l > 0.05 && !crate::draft_ape::is(q) {
                            out.push.push((q, a.cos() * l, a.sin() * l));
                        }
                    }
                    Extra::Wave(_) | Extra::None => {}
                }
            }
            // the Reaper comes down where her crows do, a step short of it
            if x.extra == Extra::Crows {
                let a = toward((me.x, me.y), x.spot);
                let to = (x.spot.0 - a.cos() * 0.8, x.spot.1 - a.sin() * 0.8);
                if open(cell(to.0, to.1)) != 0 && free(cell(to.0, to.1)) {
                    (me.x, me.y, me.f) = (to.0, to.1, a);
                    self.path.clear();
                }
                self.think = t;
            }
            // the samurai's blade holds whoever it came down on for a second
            if kit.id == "russguy" && x.to == Aim::Round {
                if let Some(Ref::P(q)) = hit.iter().filter(|f| f.person()).min_by(|a, b| gap(a.at(), x.spot).total_cmp(&gap(b.at(), x.spot))).map(|f| f.m.who) {
                    self.pin = Some((q, t + 1.0));
                }
            }
        }

        // Nerea's drawn arrows fly on, through whoever is in their way; rock stops them
        for mut a in std::mem::take(&mut self.arrows) {
            let go = (a.fast * dt).min(a.left);
            let (c, s) = (a.way.cos(), a.way.sin());
            let to = (a.at.0 + c * go, a.at.1 + s * go);
            let on = |f: &Foe| (f.m.x - a.at.0) * c + (f.m.y - a.at.1) * s;
            let mut l: Vec<Foe> = foes.iter().filter(|f| !a.had.contains(&f.m.who) && (-0.3..go + 0.1).contains(&on(f)) && ((f.m.y - a.at.1) * c - (f.m.x - a.at.0) * s).abs() < tide::WIDE + 0.24 + f.wide).copied().collect();
            l.sort_by(|p, q| on(p).total_cmp(&on(q)));
            for f in l {
                out.hits.push((f.m.who, a.d * hard, SECOND));
                a.had.push(f.m.who);
                a.d = (a.d * tide::THROUGH.0).max(a.least);
            }
            a.left -= go;
            if a.left > 0.05 && high(to.0, to.1) < high(a.at.0, a.at.1) + 1.2 {
                a.at = to;
                self.arrows.push(a);
            }
        }

        // Emisari's shadows go on by themselves
        if !self.shades.is_empty() {
            let (marks, mut hits) = (foes.iter().map(|f| f.m).collect::<Vec<_>>(), Vec::new());
            let ok = |a: (f64, f64), b: (f64, f64)| open(cell(b.0, b.1)) != 0 && free(cell(b.0, b.1)) && (high(a.0, a.1) - high(b.0, b.1)).abs() < 0.8;
            for q in &mut self.shades {
                q.step((me.x, me.y), &marks, dt, &ok, &mut hits);
                out.hits.extend(hits.drain(..).map(|(r, d)| (r, d * hard, SHADE + q.kind as u8)));
            }
            self.shades.retain(|q| q.hp > 0.0 && q.left > 0.0);
        }
        me.sh = self.shades.iter().map(|q| (q.kind as u8, q.x, q.y, 0.0, q.f, u8::from(q.run), q.hp, q.n, q.act)).collect();
        let soon = 1.0 - s.bag.cd / 100.0;
        let (again, reload) = (kit.own("again", if kit.id == "nerea" { tide::AGAIN } else { AGAIN }) * soon, kit.own("reload", if matches!(kit.id, "kaede" | "russguy" | "taurion" | "reaper" | "nerea") { RELOAD_BLOW } else { RELOAD }) * soon);
        let cool = |kind: u8| s.ranks.map_or(1.0, |r| crate::draft_kits::sooner(kit.id, kind, r));
        let (again, reload) = (again * cool(1), reload * cool(2));
        // (its super is still locked)
        if s.ranks.is_some_and(|r| r[2] < 1.0) {
            self.sup = self.sup.max(t + 0.5);
        }
        if let Some(all) = self.called.filter(|_| self.shades.is_empty()) {
            self.called = None;
            if all {
                self.sup = t + reload;
            } else {
                self.two = t + again;
            }
        }
        // Sora's cat holds on to whom she sent it
        me.ct = self.pin.filter(|p| t < p.1).map_or(0, |p| i64::from(p.0));
        if let Some((q, from, next)) = self.cat {
            let gone = !foes.iter().any(|f| f.m.who == Ref::P(q));
            if gone || t - from >= 5.0 {
                self.cat = None;
                self.sup = t + reload;
            } else if t >= from {
                me.ct = i64::from(q);
                if t >= next {
                    out.hits.push((Ref::P(q), 10.0 * power * hard, SUPER));
                    self.cat = Some((q, from, next + 1.0));
                }
            }
        }

        // what others' powers do to it
        let (due, later): (Vec<_>, Vec<_>) = std::mem::take(&mut self.fates).into_iter().partition(|f| t >= f.0);
        self.fates = later;
        for (_, f) in due {
            match f {
                Fate::Hold(s) => self.held = self.held.max(t + s),
                Fate::Haul(x, y) => {
                    let a = toward((x, y), (me.x, me.y));
                    self.haul = Some(((me.x, me.y), (x + a.cos() * 0.75, y + a.sin() * 0.75), t));
                }
                Fate::Drag(s, left) => self.drag = (t + s, left),
                Fate::Mend(s, more) => self.mending = (t + s, more),
            }
        }
        match (told.cat, self.caught) {
            (true, None) => self.caught = Some(t),
            (false, Some(_)) => self.caught = None,
            _ => {}
        }
        let cat = self.caught.map(|c| t - c);
        // (Purify: free of it all, when somebody is there to make use of it)
        if spell_of(kit.id) == "purify" && t >= self.spell && (t + 0.3 < self.held || t + 0.5 < self.drag.0 || t + 0.5 < self.slowed || cat.is_some()) && foes.iter().any(|f| f.person() && gap(f.at(), (me.x, me.y)) < 14.0) && self.chance() < 0.3 {
            let secs = spell("purify", "secs");
            (self.spell, self.glow, self.loose) = (t + spell("purify", "wait"), (t + secs, FREED), t + secs);
            (self.held, self.drag.0, self.slowed, self.chilled.1) = (t, t, t, t);
        }
        if cat.is_some_and(|c| (3.0..3.0 + tune::within("c.felis.stun", 2.0, 0.0, 60.0)).contains(&c)) || told.pin {
            self.held = self.held.max(t + 0.15);
        }
        if let Some((a, b, from)) = self.haul {
            let u = ((t - from) / 0.85).min(1.0);
            let to = (a.0 + (b.0 - a.0) * u, a.1 + (b.1 - a.1) * u);
            if open(cell(to.0, to.1)) != 0 && free(cell(to.0, to.1)) {
                (me.x, me.y) = to;
            }
            self.path.clear();
            if u >= 1.0 {
                self.haul = None;
            }
            self.stop(me, again, reload);
            return out;
        }
        if t < self.held && t >= self.loose {
            self.leap = None;
            self.stop(me, again, reload);
            return out;
        }
        // thrown back, as far as the land lets it
        if self.thrown.0.hypot(self.thrown.1) > 0.03 {
            let u = 1.0 - (-7.0 * dt).exp();
            let (x, y) = (me.x + self.thrown.0 * u, me.y + self.thrown.1 * u);
            if open(cell(x, y)) != 0 && free(cell(x, y)) && (high(x, y) - high(me.x, me.y)).abs() < 0.5 {
                (me.x, me.y) = (x, y);
            }
            self.thrown = (self.thrown.0 * (1.0 - u), self.thrown.1 * (1.0 - u));
            self.path.clear();
            return out;
        }

        let mut pace = kit.speed * fast * quick_run * (1.0 + s.bag.go / 100.0);
        pace *= if t < self.chilled.1 { 1.0 - self.chilled.0 } else { 1.0 };
        let on = |bit: u8| t < self.glow.0 && self.glow.1 == bit;
        pace *= if on(FREED) { 1.0 + spell("purify", "power") / 100.0 } else { 1.0 };
        let quick = quick * (1.0 + s.bag.spd / 100.0) * if on(INSPIRED) { 1.0 + spell("inspire", "power") / 100.0 } else { 1.0 } * if s.gifts.cold { 1.0 - (fx("winter", "slow") / 100.0).min(0.9) } else { 1.0 };
        pace *= if t < self.slowed { 1.0 - tune::within("c.reaper.hold", 50.0, 0.0, 100.0) / 100.0 } else { 1.0 };
        pace *= if t < self.drag.0 { self.drag.1 } else { 1.0 };
        pace *= cat.map_or(1.0, |c| (0.5 - c * 0.07).max(0.3));
        pace *= if self.doing.as_ref().is_some_and(|d| d.what == What::Storm && d.t > 0.78) { 1.8 } else { 1.0 };
        pace *= if self.doing.as_ref().is_some_and(|d| matches!(d.what, What::Bend(_))) { tide::SLOW } else { 1.0 };
        let anger = if self.cat.is_some() { 1.0 + tune::get("c.felis.fury", 20.0) / 100.0 } else { 1.0 };
        let dark = if self.called == Some(true) { 1.0 + tune::get("c.emissary.fan", 60.0) / 100.0 } else { 1.0 };
        let n = Now { kit, far: kit.arm(), k, side, sides, foes: &foes, mates: &mates, hits: [basic * anger * dark, second, power], mend: s.ranks.map_or(1.0, |r| crate::draft_kits::grown(2, r)), quick, go: dt * pace, dt, free: &free, towers, aims: s.aims, ape, at: (me.x, me.y), plus: s.plus, lane: lane_of(k, side, s.all), wave: &wave, theirs: &theirs, tower: reach_of_tower(), hp: self.hp };
        self.beware(s.all, (me.x, me.y), side);
        if self.go_on(me, &n, &mut out, again, reload) {
            self.leap = None;
            return out;
        }
        if t >= self.still {
            self.magic(me, &n, s.plus);
            if let Some(id) = s.gifts.charm {
                out.charm = self.charm(me, &n, id);
            }
            if !self.from_the_ape(me, &n) && !self.out_of_the_way(me, &n) && !self.away_from(me, &n, s.beasts) {
                self.fight(me, &n, inside, &mut out);
            }
        }
        // off the ground, as high as anybody jumps (static/draft-game.js)
        if self.doing.is_none() {
            let z = self.leap.map_or(0.0, |l| UP * (t - l) - 12.0 * (t - l) * (t - l));
            if z > 0.0 {
                me.m = "jump".into();
            } else if self.leap.is_some_and(|l| t - l > 0.1) {
                self.leap = None;
            }
            me.z = z.max(0.0);
        }
        out
    }

    /// What the enemies do: somebody's skill, coming its way, is something to get out of the way of, after the moment anybody needs to see it, and not every time.
    fn beware(&mut self, all: &[Body], at: (f64, f64), side: u8) {
        self.acts.retain(|a| all.iter().any(|o| o.k == a.0));
        for o in all.iter().filter(|o| o.side != side && o.alive && !crate::draft_creep::is(o.k)) {
            let new = match self.acts.iter_mut().find(|a| a.0 == o.k) {
                Some(a) => std::mem::replace(&mut a.1, o.g) != o.g,
                None => {
                    self.acts.push((o.k, o.g));
                    false
                }
            };
            let (d, way) = (gap((o.x, o.y), at), toward((o.x, o.y), at));
            if new && o.cast > 0 && self.dodge.is_none() && (d < 5.0 || (d < 24.0 && turned(way - o.f).abs() < 0.5)) && self.chance() < if o.cast == 2 { 0.75 } else { 0.55 } {
                let from = self.t + 0.16 + 0.24 * self.chance();
                let left = if self.chance() < 0.5 { 1.0 } else { -1.0 };
                self.dodge = Some((from, from + 0.62, way + left * if d < 5.0 { 0.9 } else { std::f64::consts::FRAC_PI_2 }));
            }
        }
    }
    /// Off the ground, unless it has only just been.
    fn spring(&mut self) {
        if self.leap.is_none() && self.t >= self.hop {
            self.leap = Some(self.t);
            self.hop = self.t + 2.5 + 3.0 * self.chance();
        }
    }
    /// Is it getting out of the way of something? Then it does nothing else.
    fn out_of_the_way(&mut self, me: &mut Live, n: &Now) -> bool {
        let Some((from, till, way)) = self.dodge else { return false };
        if self.t >= till || self.doing.is_some() {
            self.dodge = None;
            return false;
        }
        if self.t < from {
            return false;
        }
        self.spring();
        if !self.side_step(me, way, n.go, n.free) {
            self.dodge = Some((from, till, way + std::f64::consts::PI));
        }
        true
    }
    /// The Ape Titan strikes, and it stands where a blow of that will come down: out of it, once it has had the moment anybody needs to see it (from the attack's beginning; of a later blow, from when he has aimed it); and over what runs along the
    /// ground, if it is still there. One in ten of his blows it doesn't see coming.
    fn from_the_ape(&mut self, me: &mut Live, n: &Now) -> bool {
        let Some((b, ago)) = n.ape.and_then(|a| a.blow) else { return false };
        if b.n != self.seen.0 {
            let mut sees = [f64::MAX; 3];
            for (q, sees) in b.blows().iter().zip(&mut sees) {
                let quick = if q.aim > 0.0 { 0.25 } else { 0.45 } + 0.2 * self.chance();
                if self.chance() >= 0.1 {
                    *sees = self.t - ago + q.aim + quick;
                }
            }
            self.seen = (b.n, sees);
        }
        let at = (me.x, me.y);
        if self.doing.is_some() {
            return false;
        }
        let Some(i) = (0..b.blows().len()).find(|i| self.t >= self.seen.1[*i] && b.comes(*i, ago, at, 0.5)) else { return false };
        let q = b.blows()[i];
        if q.jump && (q.t - 0.3..q.t).contains(&ago) && self.leap.is_none() {
            self.leap = Some(self.t);
            self.hop = self.t + 2.0;
        }
        let way = q.out_of(at);
        let _ = [0.0, 0.6, -0.6, 1.2, -1.2].iter().any(|a| self.side_step(me, way + a, n.go, n.free));
        true
    }
    /// A titan at its heels: off their ground, the shortest way to the lanes, and over its blows when it is close.
    fn away_from(&mut self, me: &mut Live, n: &Now, beasts: &[(f64, f64)]) -> bool {
        let at = (me.x, me.y);
        let near = beasts.iter().map(|b| gap(*b, at)).fold(f64::MAX, f64::min);
        if near > 11.0 || !den(cell(at.0, at.1)) || self.doing.is_some() {
            return false;
        }
        if near < 5.0 {
            self.spring();
        }
        use crate::draft_plan::CROSSING;
        let Some(to) = LANES[usize::from(n.side)].iter().flat_map(|l| l.iter()).chain(CROSSING.iter()).min_by(|a, b| gap(**a, at).total_cmp(&gap(**b, at))) else { return false };
        self.walk(me, cell(to.0, to.1), n.go, n.free);
        true
    }
    /// Its charm, when it is the moment for it: which way it goes, if it goes anywhere. What it does to the others: src/draft_live.rs `charm`.
    fn charm(&mut self, me: &mut Live, n: &Now, id: &str) -> Option<(f64, f64)> {
        let (t, at) = (self.t, (me.x, me.y));
        let (hit, m) = (t - self.struck < 0.7, |what: &str| fx(id, what) / METRE);
        let target = self.after.and_then(|r| n.foe(r)).copied().filter(Foe::person);
        match id {
            "hourglass" if hit && self.hp < 25.0 && n.round(at, 6.0) > 0 => {
                self.charmed = (t + fx(id, "secs"), GOLDEN);
                self.held = self.held.max(self.charmed.0);
            }
            "wind" if hit && self.hp < 45.0 && n.round(at, 7.0) > 0 => self.charmed = (t + fx(id, "secs"), WINDY),
            "repel" if hit && (n.round(at, m("near")) > 1 || (self.hp < 40.0 && n.round(at, m("near")) > 0)) => {}
            "frostnova" if n.round(at, m("near") * 0.85) > usize::from(!self.weak && target.is_none()) => {}
            "link" if n.round(at, 10.0) > 0 && ((hit && self.hp < 55.0) || n.mates.iter().any(|q| q.k != n.k && q.alive && q.hp < 50.0 && gap((q.x, q.y), at) < m("far"))) => {}
            "rush" if !self.weak && self.hp > 40.0 => {
                let f = target.filter(|f| (n.far.min(m("far")) + 0.4..m("far") + 1.5).contains(&gap(at, f.at())) && n.under(f.at()).is_none())?;
                let way = toward(at, f.at());
                let to = n.till(at, (at.0 + way.cos() * m("far"), at.1 + way.sin() * m("far")));
                (me.x, me.y) = to;
                self.path.clear();
                return Some((way.cos(), way.sin()));
            }
            _ => return None,
        }
        Some((0.0, 0.0))
    }
    /// Its battle spell, when it is the moment for it: each the one that suits it, as a good player of it would take.
    fn magic(&mut self, me: &mut Live, n: &Now, plus: f64) {
        let (t, at, id) = (self.t, (me.x, me.y), spell_of(n.kit.id));
        if t < self.spell {
            return;
        }
        let hit = t - self.struck < 0.7;
        let target = self.after.and_then(|r| n.foe(r)).copied().filter(Foe::great);
        let close = n.foes.iter().filter(|f| f.person()).min_by(|a, b| gap(at, a.at()).total_cmp(&gap(at, b.at()))).copied();
        let bit = match id {
            "aegis" if hit && self.hp < 55.0 && n.round(at, 20.0) > 0 => {
                self.cover = (t + spell(id, "secs"), spell(id, "power") + spell(id, "more") * (plus + 3.0));
                SHIELDED
            }
            "vengeance" if hit && self.hp < 65.0 && n.round(at, 5.0) > 0 => VENGEFUL,
            "inspire" if !self.weak && self.hp > 25.0 && target.is_some_and(|f| f.m.left > 22.0 && f.off(at) < n.far + 0.5) => INSPIRED,
            "flicker" => {
                let far = spell(id, "power") / METRE;
                // out of somebody's reach, towards home; or after whoever one more blow would finish
                let flee = self.hp < 42.0 && hit && close.is_some_and(|f| gap(at, f.at()) < 5.5);
                let last = target.filter(|f| self.hp > 35.0 && f.m.left < 14.0 && (n.far + 0.4..n.far + far).contains(&gap(at, f.at())) && n.under(f.at()).is_none());
                let way = match (flee, last) {
                    (true, _) => close.map(|f| toward(f.at(), at)),
                    (_, Some(f)) => Some(toward(at, f.at())),
                    _ => None,
                };
                let Some(way) = way else { return };
                // (the freest of a few ways)
                let Some(to) = [0.0, 0.5, -0.5, 1.0, -1.0].iter().map(|a| n.till(at, (at.0 + (way + a).cos() * far, at.1 + (way + a).sin() * far))).find(|p| gap(at, *p) > far * 0.7 && (!den(cell(p.0, p.1)) || den(cell(at.0, at.1)))) else { return };
                (me.x, me.y) = to;
                self.path.clear();
                FLASHED
            }
            _ => return,
        };
        self.spell = t + spell(id, "wait");
        self.glow = (t + spell(id, "secs"), bit);
        me.bf = bit;
    }

    /// A skill broken off: its wait begins.
    fn stop(&mut self, me: &mut Live, again: f64, reload: f64) {
        let Some(d) = self.doing.take() else { return };
        me.z = 0.0;
        if d.what == What::Storm {
            act(me, "neutral");
        }
        // (the bow let down again: nothing is spent)
        if matches!(d.what, What::Bend(_)) {
            act(me, "attack_ease");
            self.mp = (self.mp + self.mana[2] / self.mana[0]).min(1.0);
            self.two = self.t + 0.5;
            return;
        }
        // (broken off before Nerea's great arrow has left the string: there is no wave)
        if me.c == "nerea" && !d.two && d.t < tide::SEND {
            self.shots.retain(|x| x.kind != SUPER);
        }
        self.over(&d, again, reload);
    }
    fn over(&mut self, d: &Doing, again: f64, reload: f64) {
        if d.two {
            self.two = self.t + again;
        } else {
            self.sup = self.t + reload;
        }
    }
    /// Is there mana for it? (2 its second attack, 3 its super)
    fn can(&self, i: usize) -> bool {
        self.mp * self.mana[0] + 1e-6 >= self.mana[i]
    }
    fn begin(&mut self, me: &mut Live, what: What, two: bool, who: Ref, to: (f64, f64)) {
        let from = (me.x, me.y);
        if gap(from, to) > 0.05 {
            me.f = toward(from, to);
        }
        self.mp = (self.mp - self.mana[if two { 2 } else { 3 }] / self.mana[0]).max(0.0);
        self.path.clear();
        self.healing.0 = 0.0;
        self.doing = Some(Doing { what, two, t: 0.0, who, was: from, from, to, f: me.f, n: 0, next: 0.0, on: false });
    }

    /// The skill it is in the middle of goes on. True: it does nothing else meanwhile.
    fn go_on(&mut self, me: &mut Live, n: &Now, out: &mut Out, again: f64, reload: f64) -> bool {
        let Some(mut d) = self.doing.take() else { return false };
        let was = d.t;
        d.t += n.dt;
        let (t, at) = (d.t, (me.x, me.y));
        let passed = |x: f64| was < x && t >= x;
        let [_, second, power] = n.hits;
        let (mut done, mut busy) = (false, true);
        // turning to whom it is for, only so fast
        let face = |me: &mut Live, to: (f64, f64), most: f64| me.f = turned(me.f + turned(toward((me.x, me.y), to) - me.f).clamp(-most, most));
        // whoever a beam from it touches
        let beam = |f: f64, far: f64, wide: f64| -> Vec<Foe> {
            let (c, s) = (f.cos(), f.sin());
            let on = |f: &&Foe| {
                let (x, y) = (f.m.x - at.0, f.m.y - at.1);
                let along = x * c + y * s;
                along > 0.0 && along < far && (y * c - x * s).abs() < wide + f.wide && clear(at, f.at())
            };
            n.foes.iter().filter(on).copied().collect()
        };
        // whom it is for, if it can be reached from here, or else whoever is nearest to where it is looking
        let whom = |who: Ref, face: f64, far: f64| {
            let can = |f: &&Foe| gap(at, f.at()) < far && clear(at, f.at());
            let off = |f: &Foe| turned(toward(at, f.at()) - face).abs() * 6.0 + gap(at, f.at()) * 0.2 + if f.person() { 0.0 } else { 5.0 };
            n.foe(who).filter(can).or_else(|| n.foes.iter().filter(can).min_by(|a, b| off(a).total_cmp(&off(b)))).copied()
        };
        match d.what {
            What::Sign(end) => done = t >= end,
            What::Call(kind) => {
                let all = kind > 3;
                if passed(if all { 0.75 } else { 0.5 }) {
                    let secs = if all { tune::get("c.emissary.all", 10.0) } else { tune::get("c.emissary.secs", 7.0) };
                    let more = if all { 1.0 + tune::get("c.emissary.more", 20.0) / 100.0 } else { 1.0 };
                    for i in if all { 0..4 } else { kind..kind + 1 } {
                        let a = me.f + 0.7 + if all { i as f64 * std::f64::consts::FRAC_PI_2 } else { 0.0 };
                        let beside = (at.0 + a.cos() * 1.15, at.1 + a.sin() * 1.15);
                        let to = n.till(at, if all || i == GREAT { beside } else { d.to });
                        self.shades.retain(|q| q.kind != i);
                        self.shades.push(Shadow::new(i, to, me.f, if all { TOGETHER } else { ALONE }, secs, more));
                    }
                    self.called = Some(all);
                }
                done = t >= if all { 1.35 } else { 0.85 };
            }
            What::Laser => {
                let far = n.kit.reach("secondFar", 24.0);
                if t < 0.62 {
                    if let Some(f) = n.foe(d.who) {
                        face(me, f.at(), 9.0 * n.dt);
                    }
                } else {
                    let f = whom(d.who, me.f, far);
                    if let Some(f) = f {
                        d.who = f.m.who;
                        face(me, f.at(), 1.3 * n.dt);
                    }
                    // right on the mark at first, and the burn once a second
                    if t >= 0.75 && t >= d.next {
                        let l = beam(me.f, far, 0.6);
                        for f in &l {
                            let dead = !d.on && f.m.who == d.who;
                            out.hits.push((f.m.who, if dead { 32.0 } else { 6.4 } * second, SECOND));
                        }
                        if !l.is_empty() {
                            (d.on, d.next) = (true, t + 1.0);
                        }
                    }
                    // (or nobody is left to burn)
                    done = t >= 5.62 || (f.is_none() && t > 1.5);
                }
            }
            What::Omni => {
                // out through them, and home again, six times; `9`: home
                const DASH: [(f64, f64); 6] = [(0.33, 0.0), (0.9, 9.0), (1.45, -1.2), (2.0, 9.0), (2.56, 1.2), (3.13, 9.0)];
                const CUT: [f64; 6] = [0.47, 1.05, 1.58, 2.22, 2.7, 3.3];
                for (i, (s, a)) in DASH.iter().enumerate() {
                    if passed(*s) {
                        let to = if *a > 8.0 {
                            d.from
                        } else {
                            // through whom he is after, or else to that side of where he looked
                            let a = n.foe(d.who).filter(|f| gap(d.from, f.at()) < 5.4).map_or(d.f + a, |f| toward(d.from, f.at()));
                            (d.from.0 + a.cos() * 5.4, d.from.1 + a.sin() * 5.4)
                        };
                        let here = (me.x, me.y);
                        let to = n.till(here, to);
                        (d.was, d.to) = (here, to);
                        if gap(here, to) > 0.05 {
                            me.f = toward(here, to);
                        }
                        (me.x, me.y, me.m) = (to.0, to.1, "run".into());
                    }
                    if passed(CUT[i]) {
                        for f in n.foes {
                            let (a, b, p) = (d.was, d.to, f.at());
                            let l = gap(a, b).max(0.01);
                            let u = (((p.0 - a.0) * (b.0 - a.0) + (p.1 - a.1) * (b.1 - a.1)) / (l * l)).clamp(0.0, 1.0);
                            if gap(p, (a.0 + (b.0 - a.0) * u, a.1 + (b.1 - a.1) * u)) < 1.3 + f.wide {
                                out.hits.push((f.m.who, SLASH * second, SECOND));
                            }
                        }
                    }
                }
                done = t >= 4.0;
            }
            What::Orbs => {
                if let Some(f) = n.foe(d.who) {
                    face(me, f.at(), 6.0 * n.dt);
                }
                if t >= 1.0 && t >= d.next && d.n < 4 {
                    match whom(d.who, me.f, n.kit.reach("secondFar", 20.0)) {
                        Some(f) => {
                            let (go, l) = ([0.411, 0.411, 0.309, 0.309][d.n], gap(at, f.at()));
                            (d.who, me.f) = (f.m.who, toward(at, f.at()));
                            d.n += 1;
                            act(me, &format!("attack_orb{}", d.n));
                            d.next = t + 0.62;
                            let stun = Extra::Stun(tune::within("c.ray.stun", 0.5, 0.0, 60.0));
                            self.shots.push(Shot { at: self.t + go + l / 24.0, to: Aim::One(f.m.who), d: ORB * second, spot: f.at(), wide: 1.6, extra: stun, kind: SECOND });
                        }
                        // they are behind something: after them
                        None => busy = false,
                    }
                }
                done = t >= 7.0 || (d.n >= 4 && t >= d.next);
            }
            What::Storm => {
                let end = 0.78 + tune::get("c.ray.secs", 8.0);
                if t < 1.5 {
                    if let Some(f) = n.foe(d.who) {
                        face(me, f.at(), 6.0 * n.dt);
                    }
                } else {
                    let far = n.kit.reach("powerFar", 23.0);
                    // (badly hurt, the lightning is for getting away)
                    if let Some(f) = whom(d.who, me.f, far - 2.0).filter(|_| !self.weak) {
                        d.who = f.m.who;
                        if !d.on {
                            me.f = toward(at, f.at());
                            act(me, "attack_beam");
                            (d.on, d.next) = (true, t + 0.3);
                        }
                        face(me, f.at(), 2.4 * n.dt);
                        while t >= d.next {
                            d.next += 0.25;
                            out.hits.extend(beam(me.f, far, 0.7).iter().map(|f| (f.m.who, 2.5 * power, SUPER)));
                        }
                    } else {
                        if d.on {
                            act(me, "neutral");
                            d.on = false;
                        }
                        busy = false;
                    }
                }
                if t >= end {
                    // (a moment, for every page to hear that it is over)
                    act(me, "neutral");
                    self.still = self.t + 0.3;
                    done = true;
                }
            }
            What::Scythe => {
                if t >= d.next {
                    d.next = t + 0.5;
                    d.n += 1;
                    act(me, if d.n % 2 == 1 { "attack_reap1" } else { "attack_reap2" });
                    let far = n.kit.reach("secondFar", 2.1) + 0.35;
                    for f in n.foes.iter().filter(|f| f.off(at) < far) {
                        out.hits.push((f.m.who, 10.0 * second, SECOND));
                        self.hp = (self.hp + tune::get("c.reaper.steal", 2.0)).min(100.0);
                    }
                }
                done = t >= tune::get("c.reaper.reap", 5.0);
                busy = false;
            }
            What::Pounce => {
                const UP: f64 = 0.36;
                const AIR: f64 = 1.067;
                if passed(UP) {
                    (d.from, d.to) = (at, at);
                    if let Some(f) = n.foe(d.who) {
                        let (l, a) = (gap(at, f.at()), toward(at, f.at()));
                        let far = (l - 0.9 - f.wide).clamp(0.0, n.kit.reach("secondFar", 27.0));
                        let to = (at.0 + a.cos() * far, at.1 + a.sin() * far);
                        me.f = a;
                        if open(cell(to.0, to.1)) != 0 && (n.free)(cell(to.0, to.1)) {
                            d.to = to;
                        }
                    }
                }
                if t > UP {
                    let s = (t - UP).min(AIR);
                    let u = s / AIR;
                    (me.x, me.y) = (d.from.0 + (d.to.0 - d.from.0) * u, d.from.1 + (d.to.1 - d.from.1) * u);
                    (me.z, me.m) = ((12.8 * s - 12.0 * s * s).max(0.0), "jump".into());
                    if u >= 1.0 {
                        me.z = 0.0;
                        act(me, "attack_scratch");
                        (d.what, d.t) = (What::Claws, 0.0);
                    }
                }
            }
            What::Claws => {
                if let Some(f) = n.foe(d.who) {
                    face(me, f.at(), 8.0 * n.dt);
                }
                for x in [0.2, 0.46, 0.76] {
                    if passed(x) {
                        out.hits.extend(n.foes.iter().filter(|f| f.off(at) < 1.9).map(|f| (f.m.who, 10.0 * second, SECOND)));
                    }
                }
                done = t >= 0.95;
            }
            What::Thread => {
                if passed(0.6) {
                    let far = n.kit.reach("secondFar", 14.0) + 1.5;
                    if let Some(f) = n.foe(d.who).filter(|f| gap(at, f.at()) < far && clear(at, f.at())) {
                        me.f = toward(at, f.at());
                        if let Ref::P(q) = f.m.who {
                            out.fates.push((q, 0.0, Fate::Hold(1.3)));
                            out.fates.push((q, 0.4, Fate::Haul(me.x, me.y)));
                        }
                    }
                }
                done = t >= 2.05;
            }
            What::Bend(long) => {
                // (she walks on meanwhile, slowly, and stays turned to them)
                busy = false;
                if let Some(f) = n.foe(d.who) {
                    d.to = f.at();
                    d.was = f.v;
                }
                if t >= long {
                    let k = tide::drawn(t);
                    let (far, fast) = (n.kit.reach("secondFar", tide::FAR.1) * tide::between((tide::FAR.0 / tide::FAR.1, 1.0), k), tide::between(tide::FAST, k));
                    // ahead of whoever runs, by half of it: who turns round is missed
                    let lead = gap(at, d.to) / fast * 0.5 + 0.05;
                    let to = (d.to.0 + d.was.0 * lead, d.to.1 + d.was.1 * lead);
                    me.f = toward(at, to);
                    let end = (at.0 + me.f.cos() * far, at.1 + me.f.sin() * far);
                    act(me, &at_spot("attack_tide", end));
                    let harm = tide::between((tide::TAP, tide::FULL), k) * second;
                    self.arrows.push(Arrow { at, way: me.f, left: far, fast, d: harm, least: harm * tide::THROUGH.1, had: Vec::new() });
                    self.still = self.t + 0.25;
                    self.ready = self.ready.max(self.t + 0.5);
                    done = true;
                }
            }
        }
        if done {
            // (the cat's and the shadows' waits begin when those are gone)
            if !matches!(d.what, What::Call(_)) && !(n.kit.id == "felis" && !d.two) {
                self.over(&d, again, reload);
            }
            self.think = self.t + 0.25;
            return false;
        }
        self.doing = Some(d);
        busy
    }

    /// Whom it goes for: near, with little health left, already fought by its own side, or at a weak teammate; and it doesn't change its mind every moment.
    fn pick(&mut self, at: (f64, f64), n: &Now) -> Option<Foe> {
        let old = self.after.and_then(|r| n.foe(r)).copied().filter(|f| gap(at, f.at()) < SEE + 3.0);
        // (the Ape Titan, when their side goes for him: before the creeps, and after whoever of the others is at them)
        // (who has come to take him from the others goes for nothing else at the very end)
        let end = n.ape.is_some_and(|a| a.left < FINISH * if self.late { 2.0 } else { 1.0 });
        let ape = n.foes.iter().find(|f| f.ape() && gap(at, f.at()) < SEE + 3.0).filter(|_| end || n.round(at, 6.5) == 0).copied();
        if ape.is_some() {
            (self.after, self.look) = (ape.map(|f| f.m.who), self.t + 0.25);
            return ape;
        }
        if self.t < self.look && old.is_some() {
            return old;
        }
        let blade = n.kit.blade();
        let score = |f: &Foe| {
            let p = f.at();
            let mut v = gap(at, p) * if blade { 1.1 } else { 0.7 } + f.m.left * 0.06;
            v -= 1.5 * n.mates.iter().filter(|m| gap((m.x, m.y), p) < 6.0).count().min(3) as f64;
            for (yes, d) in [
                (f.held, 3.0),
                (f.m.left < 20.0, 4.0),
                (n.mates.iter().any(|m| m.hp < 45.0 && gap((m.x, m.y), p) < 5.0), 3.0),
                (self.after == Some(f.m.who), 2.0),
                (!f.person(), -6.0),
                (!clear(at, p), -2.5),
            ] {
                v -= if yes { d } else { 0.0 };
            }
            v
        };
        // (under their own tower they are let be, unless it has creeps to strike, or one more blow or two is enough)
        let safe = |f: &&Foe| n.under(f.at()).is_none_or(|i| n.covered(i) || (f.person() && f.m.left < 18.0) || gap(at, f.at()) < n.far && n.under(at).is_none());
        // (over the titans' ground nobody is followed, but for a blow or two that finishes them)
        let here = den(cell(at.0, at.1));
        let led = |f: &&Foe| !n.sides || here || !den(cell(f.m.x, f.m.y)) || gap(at, f.at()) < n.far + 0.4 || (f.person() && f.m.left < 15.0 && gap(at, f.at()) < 7.0);
        let best = n.foes.iter().filter(|f| !f.ape() && gap(at, f.at()) < if f.person() { SEE } else { 13.0 }).filter(safe).filter(led).min_by(|a, b| score(a).total_cmp(&score(b))).copied();
        self.after = best.map(|f| f.m.who);
        self.look = self.t + 0.25 + 0.2 * self.chance();
        best
    }

    /// The best place for a power that bursts, and what it is worth: how many it would catch (the share of its harm they would feel), more for whoever it would
    /// finish or who is held fast, less for whoever runs; next to nothing for somebody a basic attack would finish. With it: the place, a little ahead of whoever runs.
    fn worth(at: (f64, f64), n: &Now, b: &Burst, harm: f64) -> Option<(f64, Ref, (f64, f64))> {
        let far = n.kit.reach("powerFar", b.far);
        let mut best: Option<(f64, Ref, (f64, f64))> = None;
        for f in n.foes.iter().filter(|f| f.great() && gap(at, f.at()) < far && clear(at, f.at())) {
            let d = gap(at, f.at());
            let (wide, secs, run) = ((b.wide)(d), b.send + (b.fly)(d), f.v.0.hypot(f.v.1));
            // ahead of whoever runs, as far as the burst forgives it
            let lead = if f.held || run < 1.0 { 0.0 } else { (run * secs * 0.6).min(wide + 1.5) / run };
            let spot = (f.m.x + f.v.0 * lead, f.m.y + f.v.1 * lead);
            let v: f64 = n
                .foes
                .iter()
                .filter(|q| gap(q.at(), f.at()) < wide)
                .map(|q| {
                    if q.m.left < 10.0 || !q.great() {
                        return 0.15;
                    }
                    let sure = if q.held { 1.3 } else { 1.0 - (q.v.0.hypot(q.v.1) * secs / (wide + 5.0)).min(0.6) };
                    ((q.m.left / harm.max(1.0)).min(1.0) + if q.m.left <= harm { 0.6 } else { 0.0 }) * sure
                })
                .sum();
            if best.is_none_or(|b| v > b.0) {
                best = Some((v, f.m.who, spot));
            }
        }
        best
    }

    /// Is it time for one of its skills? Then it begins.
    fn choose(&mut self, me: &mut Live, n: &Now, target: Option<Foe>, out: &mut Out) -> bool {
        let (t, at, id) = (self.t, (me.x, me.y), n.kit.id);
        if t < self.think {
            return false;
        }
        // it looks again in a moment: nobody presses a button the very instant it lights up
        self.think = t + 0.25 + 0.25 * self.chance();
        let (two, sup) = (t >= self.two && self.can(2), t >= self.sup && self.can(3));
        if !two && !sup {
            return false;
        }
        // the longer it has had it, the less it waits for a perfect moment
        let long = |since: f64, secs: f64| ((t - since) / secs).clamp(0.0, 1.0);
        let (tired_two, tired) = (long(self.two, 7.0), long(self.sup, 12.0));
        let low = self.hp < 40.0;
        let near = |far: f64| n.round(at, far);

        // her team comes first for Yuna: her angel goes to whoever of them has the least health left
        if id == "yuna" && sup {
            let far = n.kit.reach("powerFar", 22.0);
            let secs = tune::within("c.yuna.secs", 5.0, 0.0, 60.0);
            let all = || n.mates.iter().map(|m| (m.k, m.hp, (m.x, m.y))).chain([(n.k, self.hp, at)]).filter(|m| gap(at, m.2) < far);
            if let Some((q, hp, p)) = all().min_by(|a, b| a.1.total_cmp(&b.1)) {
                if hp < if n.round(p, 12.0) > 0 { 60.0 + 12.0 * tired } else { 40.0 } {
                    self.begin(me, What::Sign(1.35), false, Ref::P(q), p);
                    act(me, &at_who("attack_power", true, q));
                    let after = 1.52 + 0.025 * gap(at, p);
                    if q == n.k {
                        self.fate(after, Fate::Mend(secs, n.mend));
                    } else {
                        out.fates.push((q, after, Fate::Mend(secs, n.mend)));
                    }
                    return true;
                }
            }
            // nobody needs it: an enemy is caught with it, when one of her team is there to finish them
            let whole = all().all(|m| m.1 > 75.0);
            let prey = target.filter(|f| whole && gap(at, f.at()) < far && clear(at, f.at()) && f.m.left > 12.0 && f.m.left < 60.0);
            if let Some((f, Ref::P(q))) = prey.filter(|f| n.mates.iter().any(|m| gap((m.x, m.y), f.at()) < 9.0)).map(|f| (f, f.m.who)) {
                self.begin(me, What::Sign(1.35), false, f.m.who, f.at());
                act(me, &at_who("attack_power", false, q));
                out.fates.push((q, 1.52 + 0.025 * gap(at, f.at()), Fate::Drag(secs, 1.0 - tune::within("c.yuna.slow", 80.0, 0.0, 100.0) / 100.0)));
                return true;
            }
        }
        let keep = n.ape.is_some_and(|a| a.steal && a.left > KEPT);
        // a power that bursts
        if let Some(b) = burst_of(id).filter(|_| sup && !self.weak && !(keep && target.is_some_and(|f| f.ape()))) {
            let harm = n.kit.said[2] * n.hits[2];
            if let Some((_, who, (x, y))) = Brain::worth(at, n, &b, harm).filter(|w| w.0 >= 1.25 - 0.65 * tired - if low { 0.3 } else { 0.0 }) {
                let most = n.kit.reach("powerFar", b.far);
                let l = gap(at, (x, y));
                let u = if l > most { most / l } else { 1.0 };
                let (l, spot) = (l.min(most), (at.0 + (x - at.0) * u, at.1 + (y - at.1) * u));
                let extra = match id {
                    "russguy" => Extra::Push(2.6, spot),
                    "taurion" => Extra::Push(3.2, spot),
                    "reaper" => Extra::Crows,
                    "nerea" => Extra::Ebb(tune::within("c.nerea.drag", tide::DRAG * METRE, 0.0, 20.0) / METRE),
                    _ => Extra::None,
                };
                let lands = b.send + (b.fly)(l);
                self.begin(me, What::Sign(if id == "reaper" { lands + 0.1 } else { b.busy }), false, who, spot);
                act(me, &at_spot("attack_power", spot));
                self.shots.push(Shot { at: t + lands, to: Aim::Round, d: harm, spot, wide: (b.wide)(l), extra, kind: SUPER });
                // (six waves after her arrow, one at each seventh of its way)
                if id == "nerea" {
                    for i in 1..=6 {
                        let u = f64::from(i) / 7.0;
                        let p = (at.0 + (spot.0 - at.0) * u, at.1 + (spot.1 - at.1) * u);
                        self.shots.push(Shot { at: t + tide::SEND + l * u / tide::FLY + 0.05, to: Aim::Round, d: tide::SMALL * n.hits[2], spot: p, wide: tide::SMALL_WIDE, extra: Extra::Wave(t), kind: SUPER });
                    }
                }
                return true;
            }
        }
        // (come to take the Ape Titan from the others: the strong attacks are for the last of him)
        let Some(f) = target.filter(Foe::great).filter(|f| !keep || !f.ape()) else { return false };
        let Ref::P(q) = f.m.who else { return false };
        let (d, see, left, held) = (f.off(at), clear(at, f.at()), f.m.left, f.held);
        let far = n.kit.reach("secondFar", 24.0);
        match id {
            // the laser: from afar, at somebody worth five seconds of it, with nobody at her throat
            "kaede" if two && see && d < far - 2.0 && (d > 4.0 || held || tired_two > 0.8) && left > 14.0 => {
                self.begin(me, What::Laser, true, f.m.who, f.at());
                act(me, "attack_laser");
                return true;
            }
            // six slashes: into two or more, or into one who won't outlive them; they also shield him
            "russguy" if two && see && d < 4.8 && (near(5.5) >= 2 || left < 80.0 || low || held || tired_two > 0.5) && left > 12.0 => {
                self.begin(me, What::Omni, true, f.m.who, f.at());
                act(me, "attack_omni");
                return true;
            }
            // he grows as the fight begins, not on the way to it
            "taurion" if two && d < 6.5 && !self.weak && (left > 22.0 || near(8.0) >= 2) => {
                self.begin(me, What::Sign(0.9), true, f.m.who, f.at());
                act(me, "attack_grow");
                self.grown = t + 0.3 + tune::get("c.taurion.grow", 10.0);
                return true;
            }
            "felis" => {
                // the cat for somebody with health enough to be worth it: it holds them, and she gets her own health back
                if sup && self.cat.is_none() && !f.ape() && see && d < n.kit.reach("powerFar", 14.0) && left > 22.0 && (left > 45.0 || low || tired > 0.4) {
                    self.begin(me, What::Sign(1.2), false, f.m.who, f.at());
                    act(me, "attack_power");
                    self.cat = Some((q, t + 1.2, t + 2.2));
                    return true;
                }
                // the leap: on whoever the cat holds, or to finish somebody; not into a crowd, and not onto somebody beside her
                let friends = n.mates.iter().filter(|m| gap((m.x, m.y), f.at()) < 8.0).count();
                let alone = n.round(f.at(), 6.0) <= 1 + friends;
                let cat = self.cat.is_some_and(|c| c.0 == q && t - c.1 > 1.6);
                if two && !self.weak && d > 1.0 && d < 18.0 && (cat || held || left < 34.0 || (self.cat.is_none() && self.hp > 45.0 && ((alone && tired_two > 0.3) || tired_two >= 1.0))) {
                    self.begin(me, What::Pounce, true, f.m.who, f.at());
                    act(me, "attack_pounce");
                    return true;
                }
            }
            // her scythe when somebody is beside her: she lets less harm in with it, and gets her health back
            "reaper" if two && d < 2.8 && (left > 14.0 || near(3.0) >= 2) => {
                self.begin(me, What::Scythe, true, f.m.who, f.at());
                return true;
            }
            // the string: to bring somebody to her team, or to finish them; or, with somebody at her for a while, because it holds them
            "yuna" if two && see && (d > 3.5 || tired_two > 0.3) && d < n.kit.reach("secondFar", 14.0) - 0.5 && !held && (self.hp > 35.0 || d < 3.5) && (left < 35.0 || tired_two > 0.7 || n.mates.iter().any(|m| gap((m.x, m.y), at) < 9.0)) => {
                self.begin(me, What::Thread, true, f.m.who, f.at());
                act(me, &at_who("attack_string", false, q));
                return true;
            }
            // the drawn arrow: at somebody well off, best with a second one behind them; a short draw at whoever is close already, for it slows them
            "nerea" if two && see && d < far - 3.0 && left > 10.0 => {
                let a = toward(at, f.at());
                let behind = n.foes.iter().filter(|q| q.m.who != f.m.who && q.great() && { let (x, y) = (q.m.x - at.0, q.m.y - at.1); let on = x * a.cos() + y * a.sin(); on > 1.0 && on < far && (y * a.cos() - x * a.sin()).abs() < 1.2 }).count();
                if behind > 0 || held || d < 6.0 || left < 45.0 || tired_two > 0.25 {
                    self.begin(me, What::Bend(if d < 5.0 { 0.45 } else { tide::DRAW }), true, f.m.who, f.at());
                    act(me, "attack_bend");
                    return true;
                }
            }
            "ray" => {
                if two && see && d < 16.0 && left > 18.0 && !self.weak {
                    self.begin(me, What::Orbs, true, f.m.who, f.at());
                    act(me, "attack_orbs");
                    return true;
                }
                // the lightning: at two or more, after the big balls, or, badly hurt, to get away on it
                let good = see && d < 19.0 && left > 15.0 && (near(16.0) >= 2 || held || left < 60.0 || !two || tired > 0.4);
                if sup && (good || (self.weak && near(9.0) > 0)) {
                    self.begin(me, What::Storm, false, f.m.who, f.at());
                    act(me, "attack_power");
                    return true;
                }
            }
            "emissary" if d < 17.0 && self.shades.is_empty() => {
                // all four when it matters: for more than one of them, or for her life, or for somebody still strong
                if sup && d < 11.0 && (near(11.0) >= 2 || self.hp < 55.0 || left > 40.0 || tired > 0.5) {
                    self.begin(me, What::Call(4), false, f.m.who, f.at());
                    act(me, "attack_power");
                    return true;
                }
                // or the one that suits: her guard when somebody is at her, the Monk to finish the weak, the Spearman after whoever is far or runs
                if two && left > 10.0 {
                    let kind = if self.hp < 45.0 || near(4.5) > 0 {
                        GREAT
                    } else if left < 40.0 && d < 10.0 {
                        MONK
                    } else if d > 10.0 || f.v.0.hypot(f.v.1) > 3.5 {
                        SPEAR
                    } else if self.chance() < 0.5 {
                        WARLOCK
                    } else {
                        MONK
                    };
                    let u = ((d - if kind == WARLOCK { 5.0 } else { 1.6 }) / d.max(0.1)).clamp(0.05, 1.0);
                    let spot = (at.0 + (f.m.x - at.0) * u, at.1 + (f.m.y - at.1) * u);
                    self.begin(me, What::Call(kind), true, f.m.who, spot);
                    act(me, &at_spot("attack_call", spot));
                    return true;
                }
            }
            _ => {}
        }
        false
    }

    /// Where it goes and whom it strikes, when no skill is going on that keeps it.
    fn fight(&mut self, me: &mut Live, n: &Now, inside: bool, out: &mut Out) {
        let (t, side, foe) = (self.t, usize::from(n.side), usize::from(1 - n.side));
        let at = (me.x, me.y);
        let own = seen(side, me.x, me.y).0;
        let (friends, enemies) = (1 + n.mates.iter().filter(|m| gap((m.x, m.y), at) < 13.0).count(), n.round(at, 13.0));
        // badly hurt, or hurt and outnumbered, it goes home to heal; or hurt, out of mana and nobody near
        let dry = !self.can(2) && enemies == 0 && (self.hp < 55.0 || self.mp < 0.12);
        self.weak = if self.weak { self.hp < 90.0 || self.mp < 0.8 } else { n.sides && (self.hp < WEAK || dry || (self.hp < 50.0 && enemies > friends)) };
        let plain = self.doing.is_none();
        // the Heal button, once nobody is at it
        if plain && t >= self.heal && self.hp < 78.0 && t - self.struck > 1.5 && enemies == 0 && (!n.sides || own > FLOOR) {
            let secs = tune::within("rule.healsecs", 5.0, 0.1, 60.0);
            self.healing = (t + secs, (100.0 - self.hp) * tune::get("rule.heal", 30.0) / 100.0 / secs);
            self.heal = t + secs + tune::get("rule.healwait", 30.0);
            act(me, "heal");
        }
        let target = self.pick(at, n);
        if plain && self.choose(me, n, target, out) {
            return;
        }
        let near = target.map(|f| gap(at, f.at()));
        // her Warlock takes her place when somebody is at her
        if n.kit.id == "emissary" && plain && self.hp < 45.0 && near.is_some_and(|d| d < 3.0) {
            if let Some(q) = self.shades.iter_mut().find(|q| q.kind == WARLOCK && gap((q.x, q.y), at) > 4.0) {
                ((me.x, me.y), (q.x, q.y)) = ((q.x, q.y), at);
                act(me, "swap");
                self.path.clear();
                if self.called == Some(false) {
                    self.shades.clear();
                }
                return;
            }
        }
        // a tower is after it, or nobody of its side is there before it any more: out of its reach
        if let Some(i) = n.under(at).filter(|i| !n.covered(*i) && target.is_none_or(|f| !f.person() || f.m.left >= 18.0)) {
            let (x, y) = TOWERS[foe][i];
            let a = toward((x, y), at);
            let to = (x + a.cos() * (n.tower + 3.0), y + a.sin() * (n.tower + 3.0));
            // (no room there: the nearest place on a lane that it doesn't reach)
            let out = || LANES[side].iter().flat_map(|l| l.iter()).filter(|q| open(cell(q.0, q.1)) == 255 && n.under(**q).is_none()).min_by(|p, q| gap(**p, at).total_cmp(&gap(**q, at))).copied();
            let to = if open(cell(to.0, to.1)) == 255 && !den(cell(to.0, to.1)) { to } else { out().unwrap_or(to) };
            self.walk(me, cell(to.0, to.1), n.go, n.free);
            return;
        }
        self.said = self.said.filter(|q| t < q.2);
        let back = n.sides && self.said.is_some_and(|q| q.0 == 2);
        if (self.weak || back) && near.is_none_or(|d| own > 9.5 || d > n.far) {
            let (x, y, way) = AT[side];
            let a = (me.y - y).atan2(me.x - x);
            // far from home and nobody near: by Recall
            if self.weak && own > 24.0 && n.round(at, 15.0) == 0 && t - self.struck > 2.0 && n.under(at).is_none() && plain {
                let since = *self.recall.get_or_insert(t);
                if since >= t {
                    act(me, "retreat");
                } else if t - since >= 5.0 {
                    self.recall = None;
                    self.path.clear();
                    let a = f64::from(n.k % 5) * 0.22 - 0.44;
                    (me.x, me.y, me.f) = (x + a.sin() * 9.3, y + way * a.cos() * 9.3, way * std::f64::consts::FRAC_PI_2);
                    act(me, "arrived");
                }
                return;
            }
            self.recall = None;
            if own > 9.0 {
                self.walk(me, cell(x + a.cos() * 8.5, y + a.sin() * 8.5), n.go, n.free);
            }
            return;
        }
        self.recall = None;
        let lane = self.settled(n);
        let way = &LANES[side][lane];
        let along = |p: (f64, f64)| way.iter().enumerate().map(|(i, q)| (i, gap(*q, p))).min_by(|a, b| a.1.total_cmp(&b.1)).unwrap_or((0, 0.0));
        let here = along(at);
        let post = next(&n.towers[side], lane).map_or(2, |i| along(TOWERS[side][i]).0 + 2);
        if n.sides && enemies >= friends + 2 && own > 20.0 && here.0 > post && near.is_none_or(|d| d > 2.5) {
            let back = way[here.0.saturating_sub(3).max(1)];
            self.walk(me, cell(back.0, back.1), n.go, n.free);
            return;
        }
        // (not alone: the base's own power makes short work of one; with somebody beside it, creeps before it, or hardly anybody left to keep it. Who is in already stays while it lasts)
        let keepers = n.foes.iter().filter(|f| f.person()).count();
        let within = seen(foe, at.0, at.1).0 < 14.0;
        let storm = inside && (within || friends >= 2 || keepers <= 1 || n.mates.is_empty() || n.wave.iter().any(|c| seen(foe, c.0, c.1).0 < 26.0)) && !self.behind(at, way, n);
        // Up there the fountain wins the battle, not whoever comes back to life beside it: those only when they are more, or right at it.
        if storm && within && enemies <= friends && near.is_none_or(|d| d > 2.5) {
            self.at_fountain(me, n, foe);
            return;
        }
        if let Some(f) = target {
            let (d, to) = (f.off(at), f.at());
            let blade = n.kit.blade();
            // (not from the very end of their reach at the Ape Titan: from inside his ring, where their side stands)
            let far = if f.ape() && !blade { n.far.min(8.0) } else { n.far * if t < self.grown { 1.5 } else { 1.0 } };
            if d <= far + 0.3 && (blade || clear(at, to)) && (!f.ape() || crate::draft_ape::inside(at)) {
                if plain {
                    me.f = toward(at, to);
                    self.strike(me, n, Aim::One(f.m.who), to, d);
                }
                // between its throws it doesn't stand still to be hit, and it keeps whoever has come close off
                if !blade && t >= self.still {
                    if self.chance() < n.dt * 0.8 {
                        self.turn = -self.turn;
                    }
                    let close = n.foes.iter().map(|q| gap(at, q.at())).fold(f64::MAX, f64::min);
                    let off = if close < 4.0 { 2.8 } else if d < far * 0.5 { 2.1 } else { 1.5 };
                    if !self.side_step(me, toward(at, to) + self.turn * off, n.go * 0.85, n.free) {
                        self.turn = -self.turn;
                    }
                }
            } else {
                self.walk(me, cell(to.0, to.1), n.go, n.free);
            }
            return;
        }
        if !n.sides {
            // everybody for themselves: to whoever is nearest, however far
            if let Some(f) = n.foes.iter().filter(|f| f.person()).min_by(|a, b| gap(at, a.at()).total_cmp(&gap(at, b.at()))) {
                self.walk(me, cell(f.m.x, f.m.y), n.go, n.free);
            }
            return;
        }
        // their side goes for the Ape Titan: to his ring
        if let Some(a) = n.ape.filter(|a| a.go) {
            self.walk(me, cell(a.at.0, a.at.1), n.go, n.free);
            return;
        }
        // the others are at him, and its side is behind: ready by the road, outside his ring, to come in when he is low
        if n.ape.is_some_and(|a| a.near) {
            use crate::draft_plan::CROSSING;
            let far = |q: &(f64, f64)| gap(*q, crate::draft_ape::MID);
            if let Some(q) = CROSSING.iter().filter(|q| (14.5..19.0).contains(&far(q))).min_by(|a, b| gap(**a, at).total_cmp(&gap(**b, at))) {
                if gap(*q, at) > 3.0 {
                    self.walk(me, cell(q.0, q.1), n.go, n.free);
                }
                return;
            }
        }
        // somebody of its side has called: there, unless that is inside a base still shut
        if let Some((_, to, _)) = self.said.filter(|q| q.0 != 2 && gap(q.1, at) > 4.0 && (n.free)(cell(q.1 .0, q.1 .1))) {
            self.walk(me, cell(to.0, to.1), n.go, n.free);
            return;
        }
        // a teammate in a fight, or a hurt one when Yuna's angel is ready: there
        let quiet = !n.theirs.iter().any(|c| gap(*c, at) < 25.0) && !n.wave.iter().any(|c| gap(*c, at) < 12.0);
        let angel = n.kit.id == "yuna" && t >= self.sup;
        let needs = |m: &&Body| {
            let hurt = angel && m.hp < 55.0 && seen(side, m.x, m.y).0 > FOOT;
            let l = gap((m.x, m.y), at);
            l > 3.0 && l < HELP + if hurt { 12.0 } else { 0.0 } + if quiet { 12.0 } else { 0.0 } && (l < 15.0 || !den(cell(m.x, m.y))) && (hurt || n.round((m.x, m.y), 11.0) > 0) && (n.free)(cell(m.x, m.y))
        };
        let how = |m: &Body| m.hp * 0.2 + gap((m.x, m.y), at);
        if let Some(m) = n.mates.iter().filter(needs).min_by(|a, b| how(a).total_cmp(&how(b))) {
            self.walk(me, cell(m.x, m.y), n.go, n.free);
            return;
        }
        // the enemy's base lies open: up to the fountain, along its lane
        if storm {
            self.at_fountain(me, n, foe);
            return;
        }
        // the next tower of its lane, once creeps have gone before it
        let part = next(&n.towers[foe], lane);
        if let Some(i) = part.filter(|i| to_tower(foe, *i, at.0, at.1) < n.tower + 6.0 && n.covered(*i)) {
            let p = TOWERS[foe][i];
            let reach = 1.32 + n.far.clamp(1.4, 11.0);
            if gap(at, p) <= reach + 0.4 {
                if plain {
                    me.f = toward(at, p);
                    self.strike(me, n, Aim::Part(i as u8), p, gap(at, p));
                }
            } else {
                let a = toward(p, at);
                // (a little nearer than it has to be: else it might already stand on the very square it goes to)
                let l = (reach - 1.6).max(2.3);
                self.walk(me, cell(p.0 + a.cos() * l, p.1 + a.sin() * l), n.go, n.free);
            }
            return;
        }
        // Along it, in front: a step before the foremost of its own creeps, to be the first at whatever comes; with none there, on up the lane as far as the enemy's tower reaches, or up to whoever
        // keeps it, so long as its side is as many there; else back by its own tower. (The owner, 16 Dec 2026: "They wait inside their tower for no reason ... They wait for the creeps to move forward and tail them".)
        let front = n.wave.iter().map(|c| along(*c)).filter(|c| c.1 < 9.0).map(|c| c.0).max();
        let on = |p: (f64, f64)| along(p).1 < 12.0;
        let rivals = n.foes.iter().filter(|f| f.person() && on(f.at())).count();
        let ours = 1 + n.mates.iter().filter(|m| m.hp > 40.0 && on((m.x, m.y))).count();
        let edge = part.map_or(way.len().saturating_sub(if inside { 6 } else { 2 }), |i| way.iter().position(|q| to_tower(foe, i, q.0, q.1) < n.tower + 1.5).unwrap_or(way.len()).saturating_sub(1)).min(way.len() - 2);
        let bold = self.hp > 45.0 && rivals <= ours + usize::from(front.is_some());
        let mut to = match front {
            Some(i) if bold => i + if n.kit.blade() { 2 } else { 1 },
            Some(i) => i.saturating_sub(1),
            None if bold => edge,
            None => post,
        }
        .max(post);
        if bold && front.is_some_and(|i| i < here.0) && here.0 >= post {
            // (it doesn't walk back to meet its creeps: it keeps what it has)
            to = to.max(here.0.min(edge));
        }
        if part.is_none_or(|i| !n.covered(i)) {
            to = to.min(edge);
        }
        // nothing to strike, nobody to meet, for a while: over to the other lane, if there is more to do there; till then up and down a little, never rooted to the spot
        let still = here.1 < 4.0 && here.0.abs_diff(to) < 2;
        self.idle = if still { self.idle.or(Some(t)) } else if here.0.abs_diff(to) > 5 { None } else { self.idle };
        if self.idle.is_some_and(|i| t - i > 9.0) && self.over_to.is_none_or(|o| t >= o.1) {
            let other = &LANES[side][1 - lane];
            let there = |p: (f64, f64)| other.iter().map(|q| gap(*q, p)).fold(f64::MAX, f64::min) < 12.0;
            let (a, b) = (n.mates.iter().filter(|m| there((m.x, m.y))).count(), n.foes.iter().filter(|f| f.person() && there(f.at())).count());
            let work = b > 0 || n.theirs.iter().any(|c| there(*c)) || n.wave.iter().any(|c| there(*c));
            if work && a <= b + 1 && next(&n.towers[foe], 1 - lane).is_some() {
                self.over_to = Some((1 - lane, t + 25.0));
            }
            self.idle = None;
        }
        if still {
            to = to.saturating_sub([0, 2, 1, 3][((t / 2.2) as usize + n.k as usize) % 4]).max(1);
        }
        let to = to.min(way.len() - 2);
        // (first on to the lane by the shortest way, then along it)
        let step = if here.1 > 9.0 { here.0.max(1).min(to.max(1)) } else if here.0 < to { (here.0 + 2).min(to) } else { here.0.saturating_sub(2).max(to) };
        let p = way[step];
        let wide = [0.0, 1.4, -1.4, 0.7, -0.7][n.k as usize % 5];
        let p = if open(cell(p.0 + wide, p.1)) == 255 { (p.0 + wide, p.1) } else { p };
        if gap(at, p) > 1.8 {
            self.walk(me, cell(p.0, p.1), n.go, n.free);
        }
    }
    /// Up to the enemy's fountain, each at its own side of it, and at it.
    fn at_fountain(&mut self, me: &mut Live, n: &Now, foe: usize) {
        let (bx, by, way) = AT[foe];
        let a = f64::from(n.k % 5) * 0.5 - 1.0;
        let (x, y) = (bx + a.sin() * 7.3, by + way * a.cos() * 7.3);
        if gap((me.x, me.y), (x, y)) >= 1.6 {
            self.walk(me, cell(x, y), n.go, n.free);
        } else if self.doing.is_none() {
            me.f = toward((me.x, me.y), (bx, by));
            self.strike(me, n, Aim::Part(4), (bx, by), 4.0);
        }
    }
    /// The lane it is on, and it stays there for a good while: it doesn't turn back half way because the other one looks worse now. (Seen on film, 16 Dec 2026: one ran from lane to lane and back for a minute, and struck nobody.)
    /// It leaves one only with a teammate on it to keep it, from the base, or when it has nothing more to do there.
    fn settled(&mut self, n: &Now) -> usize {
        let (side, foe) = (usize::from(n.side), usize::from(1 - n.side));
        let (now, till) = *self.on.get_or_insert((n.lane, 0.0));
        let want = self.lane(n);
        if want == now {
            return now;
        }
        let by = |l: usize| n.mates.iter().filter(|m| LANES[side][l].iter().any(|q| gap(*q, (m.x, m.y)) < 10.0)).count();
        let done = next(&n.towers[foe], now).is_none() || laid_open(&n.towers[foe]);
        // (back to its own lane only when that has nobody)
        if !done && want == n.lane && by(want) > 0 && self.together(n).is_none() {
            return now;
        }
        let home = seen(side, n.at.0, n.at.1).0 < 22.0;
        // (two on one lane never leave it together, each counting on the other: the one who was put in first stays)
        let kept = n.mates.iter().any(|m| (!is(m.k) || m.k < n.k) && m.hp > 30.0 && LANES[side][now].iter().any(|q| gap(*q, (m.x, m.y)) < 10.0));
        if done || (self.t >= till && (home || kept) && n.round(n.at, 15.0) == 0) {
            self.on = Some((want, self.t + 40.0));
            return want;
        }
        now
    }
    /// The lane it plays on: its own, or the other one when that needs it more: its side's tower there is being struck, with nobody by it, or its own is done.
    fn lane(&self, n: &Now) -> usize {
        let (own, side, foe) = (n.lane, usize::from(n.side), usize::from(1 - n.side));
        let pressed = |l: usize| next(&n.towers[side], l).is_some_and(|i| n.theirs.iter().filter(|c| to_tower(side, i, c.0, c.1) < n.tower).count() >= 3 && !n.mates.iter().any(|m| to_tower(side, i, m.x, m.y) < n.tower + 8.0));
        // (one goes to keep it, not everybody: the first of them who is well enough; and nobody when somebody is already nearer to it)
        let mine = |l: usize| next(&n.towers[side], l).is_some_and(|i| { let p = TOWERS[side][i]; !n.mates.iter().any(|m| m.hp > 45.0 && gap((m.x, m.y), p) < 40.0) });
        if pressed(own) {
            own
        } else if let Some((l, _)) = self.over_to.filter(|o| self.t < o.1) {
            l
        } else if let Some(l) = self.together(n) {
            l
        } else if (pressed(1 - own) && mine(1 - own)) || (laid_open(&n.towers[foe]) && next(&n.towers[foe], own).is_some()) {
            1 - own
        } else {
            own
        }
    }
    /// Once they are grown (level 6) a side goes together, as good teams do after the first minutes: down the lane where the enemy's towers have the least left; one of them, the one who was put in
    /// first, keeps the other lane. With fewer than three nobody does.
    fn together(&self, n: &Now) -> Option<usize> {
        let mut all: Vec<u32> = n.mates.iter().map(|m| m.k).filter(|k| is(*k)).chain([n.k]).collect();
        all.sort_unstable();
        let foe = usize::from(1 - n.side);
        // (the base lies open: everybody, down the lane that is free)
        if laid_open(&n.towers[foe]) && all.len() > 1 {
            return (0..2).find(|l| next(&n.towers[foe], *l).is_none());
        }
        if n.plus < 2.0 || all.len() < 3 || all[0] == n.k {
            return None;
        }
        let left = |l: usize| n.towers[foe][l * 2].max(0.0) + n.towers[foe][l * 2 + 1].max(0.0);
        (0..2).filter(|l| next(&n.towers[foe], *l).is_some()).min_by(|a, b| left(*a).total_cmp(&left(*b)))
    }
    /// Is it still on its own half, with the whole lane before it?
    fn behind(&self, at: (f64, f64), way: &[(f64, f64)], n: &Now) -> bool {
        let half = way.len() * 2 / 3;
        let near = |l: &[(f64, f64)]| l.iter().map(|q| gap(*q, at)).fold(f64::MAX, f64::min);
        seen(usize::from(1 - n.side), at.0, at.1).0 > 34.0 && near(&way[..half]) < near(&way[half..])
    }
    /// Its basic attack, if it is ready.
    fn strike(&mut self, me: &mut Live, n: &Now, to: Aim, spot: (f64, f64), d: f64) {
        let (t, l) = (self.t, n.kit.basic);
        if t < self.ready {
            return;
        }
        // (a chain of cuts begins again after a pause)
        if t - self.ready > 1.2 {
            self.n = 0;
        }
        let i = self.n % l.len();
        let (mv, hit, rest) = l[i];
        self.n += 1;
        self.healing.0 = 0.0;
        act(me, mv);
        let (blade, quick) = (n.kit.blade(), n.quick.max(1.0));
        let after = if n.kit.id == "nerea" { (if i == 2 { 0.4 } else { 0.3 }) / quick + d / 38.0 } else if !blade { 0.25 + d * 0.03 } else if n.kit.id == "taurion" { 0.45 / quick } else { 0.28 / quick };
        let extra = if blade && l.len() > 2 && i + 1 == l.len() { Extra::Push(1.8, (me.x, me.y)) } else { Extra::None };
        self.shots.push(Shot { at: t + after, to, d: hit * n.hits[0], spot, wide: if blade { 1.1 } else { 1.5 }, extra, kind: BASIC });
        let more = 1.0 + 0.5 * self.chance();
        (self.still, self.ready) = (t + if blade { 0.45 } else { 0.3 } / quick, t + rest * more / n.quick);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const SHUT: [[f64; 4]; 2] = [[1000.0; 4]; 2];
    fn body(k: u32, side: u8, x: f64, y: f64, hp: f64) -> Body {
        Body { k, side, x, y, alive: true, hp, taken: 1.0, held: false, f: 0.0, g: 0, cast: 0 }
    }
    fn scene(k: u32, all: &[Body]) -> Scene<'_> {
        Scene { k, side: 0, all, dark: &[], towers: SHUT, aims: [[0; 4]; 2], sides: true, fight: true, beasts: &[], plus: 0.0, ranks: None, bag: Stats::default(), gifts: Gifts::default(), late: 1.0, ape: None }
    }

    #[test]
    fn their_mana_is_the_pages() {
        let page = include_str!("../static/draft-mana.js");
        for k in &KITS {
            let n: Vec<String> = k.mana.iter().map(f64::to_string).collect();
            assert!(page.contains(&format!("{}: [{}],", k.id, n.join(", "))), "{}: {n:?}", k.id);
        }
        let of = |plus: f64| kit("kaede").mana(plus);
        assert_eq!((of(-3.0), of(-1.0)[0], of(-1.0)[2]), ([100.0, 0.6, 20.0, 35.0], 120.0, 20.0), "level 1; two levels up a fifth more, for the same cost");
    }

    /// From full it has both of its powers nearly twice; then it has to wait, or go home.
    #[test]
    fn its_powers_cost_mana_and_stop_without_it() {
        let mut b = Brain::new(1, AI + 1);
        let mut me = Live { c: "kaede".into(), ..Default::default() };
        let pay = |b: &mut Brain, me: &mut Live, two: bool| b.begin(me, What::Sign(1.0), two, Ref::P(9), (5.0, 5.0));
        assert!(b.can(2) && b.can(3));
        pay(&mut b, &mut me, true);
        pay(&mut b, &mut me, false);
        pay(&mut b, &mut me, true);
        assert!(b.can(2) && !b.can(3), "25 left: {}", b.mp);
        pay(&mut b, &mut me, true);
        assert!(!b.can(2) && b.mp >= 0.0);
        b.home(&mut me, AI + 1, 0);
        assert!(b.can(3), "whole again after a fall");
    }

    #[test]
    fn a_level_counts_for_them_as_for_everybody() {
        for k in &KITS {
            assert!(k.levelled(0.0) == (1.0, 1.0, 1.0));
            let ((hard, frail, fast), up) = (k.levelled(-3.0), k.levelled(3.0));
            // (the page's own numbers for the first level: static/draft-stats.js)
            assert!((0.84..0.86).contains(&hard) && (1.33..1.39).contains(&frail) && fast < 1.0, "{} {hard} {frail} {fast}", k.id);
            assert!(up.0 > 1.0 && up.1 < 1.0 && up.2 > 1.0);
        }
    }

    #[test]
    fn an_ai_follows_what_its_side_says_for_a_while() {
        let t = Instant::now();
        let mut me = Live { c: "taurion".into(), ..Live::default() };
        let all = [body(AI + 1, 0, 28.0, 30.0, 100.0)];
        let s = scene(AI + 1, &all);
        let mut b = Brain::new(1, AI + 1);
        b.step(&mut me, &s, &Told::default(), t);
        let go = |b: &mut Brain, me: &mut Live, from: u64, n: u64| for i in from..from + n {
            b.step(me, &s, &Told::default(), t + std::time::Duration::from_millis(100 * i));
        };
        go(&mut b, &mut me, 1, 100);
        let was = (me.x, me.y);
        // (some way back on its own lane)
        let to = *LANES[0][0].iter().filter(|q| (11.0..16.0).contains(&gap(**q, was)) && q.1 > was.1).min_by(|a, b| gap(**a, was).total_cmp(&gap(**b, was))).unwrap();
        b.signal(1, to, 10.0);
        go(&mut b, &mut me, 101, 95);
        assert!(gap((me.x, me.y), to) < 8.0 && gap(was, to) > 11.0, "{was:?} {to:?} {:?}", (me.x, me.y));
        // "retreat": on its way home
        let here = seen(0, me.x, me.y).0;
        b.signal(2, (0.0, 0.0), 6.0);
        go(&mut b, &mut me, 196, 30);
        let then = seen(0, me.x, me.y).0;
        assert!(then < here - 6.0 || then < 10.0, "{here} {then}");
    }

    #[test]
    fn both_sides_are_on_both_lanes_however_they_were_put_in() {
        for by in [|i: u32| (i % 2) as u8, |i: u32| u8::from(i >= 5), |i: u32| u8::from(i % 4 > 1)] {
            let all: Vec<Body> = (0..10).map(|i| body(AI + 1 + i, by(i), 0.0, 0.0, 100.0)).collect();
            for side in [0, 1] {
                let left = all.iter().filter(|o| o.side == side && lane_of(o.k, side, &all) == 0).count();
                let of = all.iter().filter(|o| o.side == side).count();
                assert!(left * 2 == of || left * 2 == of + 1, "{left} of {of}");
            }
        }
    }

    #[test]
    fn an_ai_goes_along_its_lane_with_the_creeps_takes_its_towers_then_the_fountain_fights_falls_and_comes_back() {
        for (i, c) in cast().enumerate() {
            let k = AI + 1 + i as u32;
            // (one before it, fallen, gives it the other lane)
            let lane = i % 2;
            let before: Vec<Body> = (0..lane as u32).map(|j| Body { alive: false, ..body(j + 1, 0, 28.0, 112.0, 0.0) }).collect();
            let (mut now, mut b, mut base) = (Instant::now(), Brain::new(1, k), [0.0; 5]);
            let mut me = Live { c: c.into(), ..Default::default() };
            let mut s = scene(k, &[]);
            // two of them keep it and no creep has gone before: it waits out of the tower's reach, on its lane
            let p = TOWERS[1][lane * 2];
            let keep: Vec<Body> = [body(9001, 1, p.0, p.1 - 6.0, 100.0), body(9002, 1, p.0 + 2.0, p.1 - 6.0, 100.0)].into_iter().chain(before.iter().copied()).collect();
            for j in 0..700 {
                now += Duration::from_millis(100);
                assert!(b.step(&mut me, &Scene { all: &keep, towers: s.towers, ..s }, &Told::default(), now).base.is_empty());
                assert!((0..4).all(|i| to_tower(1, i, me.x, me.y) > reach_of_tower()), "{c} alone under a tower after {j}");
            }
            let off = LANES[0][lane].iter().map(|q| gap(*q, (me.x, me.y))).fold(f64::MAX, f64::min);
            assert!(off < 5.0 && seen(0, me.x, me.y).0 > 40.0, "{c} {off:.1} off lane {lane}, at {:.0}, {:.0}", me.x, me.y);
            // with creeps at the tower it takes it, and the next
            s.towers = [[300.0; 4]; 2];
            for _ in 0..4000 {
                now += Duration::from_millis(100);
                let up = next(&s.towers[1], lane);
                let there: Vec<Body> = up.map(|i| TOWERS[1][i]).into_iter().flat_map(|p| (0..3).map(move |q| body(crate::draft_creep::FIRST + q, 0, p.0 + 4.0 * (28.0 - p.0).signum(), p.1 + f64::from(q), 100.0))).chain(before.iter().copied()).collect();
                let scene = Scene { all: &there, towers: s.towers, ..s };
                for (p, d) in b.step(&mut me, &scene, &Told::default(), now).base {
                    base[usize::from(p)] += d;
                    if p < 4 {
                        // (a last throw may still be on its way to the one that is down)
                        assert!(Some(usize::from(p)) == up || s.towers[1][usize::from(p)] <= 0.0);
                        s.towers[1][usize::from(p)] -= d;
                    }
                }
            }
            assert!(laid_open(&s.towers[1]) && base[4] > 100.0, "{c} {:?} {base:?} at {:.0}, {:.0}", s.towers, me.x, me.y);
            assert!(seen(1, me.x, me.y).0 < FLOOR);
            // somebody near: it fights them, not its own
            let there = [body(1, 1, me.x + 1.0, me.y, 100.0), body(2, 0, me.x + 0.5, me.y, 100.0)];
            s.all = &there;
            let mut hit = 0.0;
            for _ in 0..60 {
                now += Duration::from_millis(100);
                let o = b.step(&mut me, &s, &Told::default(), now);
                for (q, d, _) in o.hits {
                    assert_eq!(q, Ref::P(1));
                    hit += d;
                }
                assert!(o.slow.iter().chain(o.push.iter().map(|p| &p.0)).all(|q| *q == 1));
                assert!(o.fates.iter().all(|f| (f.0 == 2) == matches!(f.2, Fate::Mend(..))));
            }
            // (not for long: one who has got a few steps off from them goes on at the fountain)
            assert!(hit > 5.0, "{c} {hit}");
            let (dead, none) = (Told { hurt: 5000.0, ..Default::default() }, Scene { all: &[], ..s });
            b.step(&mut me, &none, &dead, now);
            assert_eq!(me.h, Some(0.0));
            assert!(me.sh.is_empty() && me.ct == 0);
            // (level 4: ten seconds, and two more for each of its three levels)
            for i in 0..161 {
                now += Duration::from_millis(100);
                b.step(&mut me, &none, &dead, now);
                assert!(i > 155 || me.h == Some(0.0));
            }
            assert!(me.h == Some(100.0) && seen(0, me.x, me.y).0 < FLOOR);
        }
    }

    /// One against two who come at it, for a minute: what it did, and what it did to them.
    fn minute(c: &str, left: f64) -> (Vec<String>, f64, Vec<Fate>) {
        let k = AI + 1;
        let (mut now, mut b) = (Instant::now(), Brain::new(1, k));
        let mut me = Live { c: c.into(), ..Default::default() };
        let mut all = [body(1, 1, 0.0, 0.0, left), body(2, 1, 0.0, 0.0, left), body(3, 0, 0.0, 0.0, 100.0)];
        let s = scene(k, &[]);
        b.step(&mut me, &s, &Told::default(), now);
        // (in the middle of the field, where the land is open)
        let spot = (0..W * 212).map(middle).filter(|p| p.0 > 10.0 && p.0 < 46.0 && p.1 > 10.0 && p.1 < 46.0 && (-8..9).all(|i| (-8..9).all(|j| open(cell(p.0 + f64::from(i), p.1 + f64::from(j))) == 255))).next().unwrap_or((28.0, 28.0));
        (me.x, me.y) = spot;
        let (mut moves, mut harm, mut fates, mut g) = (Vec::new(), 0.0, Vec::new(), me.g);
        for i in 0..600 {
            now += Duration::from_millis(100);
            for (j, o) in all.iter_mut().enumerate().take(2) {
                let (dx, dy) = (me.x - o.x, me.y - o.y);
                let l = dx.hypot(dy);
                if i == 0 {
                    (o.x, o.y) = (spot.0 + 7.0, spot.1 + 3.0 * j as f64);
                } else if l > 2.0 + j as f64 {
                    (o.x, o.y) = (o.x + dx / l * 0.3, o.y + dy / l * 0.3);
                }
            }
            (all[2].x, all[2].y) = (spot.0 - 3.0, spot.1);
            let o = b.step(&mut me, &scene(k, &all), &Told::default(), now);
            assert!(o.hits.iter().all(|h| h.0 == Ref::P(1) || h.0 == Ref::P(2)), "{c} never its own");
            harm += o.hits.iter().map(|h| h.1).sum::<f64>();
            fates.extend(o.fates.iter().map(|f| f.2));
            if me.g != g {
                g = me.g;
                moves.push(me.emo.clone());
            }
        }
        (moves, harm, fates)
    }

    /// The owner sets how far a basic attack goes for people: it holds for the AI players too, whoever they are, whether it is less than they like or more.
    #[test]
    fn its_basic_attack_goes_no_further_than_a_persons() {
        for (c, metres) in cast().flat_map(|c| if kit(c).blade() { [(c, 2.0), (c, 3.0)] } else { [(c, 8.0), (c, 15.0)] }) {
            tune::only_here(c, "basicFar", metres);
            let k = AI + 1;
            let (mut now, mut b) = (Instant::now(), Brain::new(1, k));
            let mut me = Live { c: c.into(), ..Default::default() };
            b.step(&mut me, &scene(k, &[]), &Told::default(), now);
            let spot = (0..W * 212).map(middle).filter(|p| p.0 > 10.0 && p.0 < 46.0 && p.1 > 10.0 && p.1 < 60.0 && (-1..16).all(|i| (-2..3).all(|j| open(cell(p.0 + f64::from(j), p.1 + f64::from(i))) == 255))).next().unwrap();
            (me.x, me.y, b.two, b.sup) = (spot.0, spot.1, 1e9, 1e9);
            let there = [body(1, 1, spot.0, spot.1 + 14.0, 100.0)];
            let (mut furthest, mut g) = (0.0f64, me.g);
            for _ in 0..150 {
                now += Duration::from_millis(50);
                (b.two, b.sup) = (1e9, 1e9);
                b.step(&mut me, &scene(k, &there), &Told::default(), now);
                if me.g != g && kit(c).basic.iter().any(|a| a.0 == me.emo) {
                    furthest = furthest.max(gap((me.x, me.y), (there[0].x, there[0].y)));
                }
                g = me.g;
            }
            let most = metres / METRE;
            assert!(furthest > most - 1.2 && furthest < most + 0.7, "{c}, {metres} m: struck from {furthest:.1} squares, people reach {most:.1}");
            tune::only_here(c, "basicFar", f64::NAN);
        }
        // nothing set: as it likes, but never beyond the game's own
        assert!(cast().all(|c| kit(c).arm() <= kit(c).far) && kit("taurion").arm() == 1.9 && kit("ray").arm() == 13.0);
    }

    #[test]
    fn each_uses_all_three_of_its_attacks() {
        for (c, two) in [("kaede", "attack_laser"), ("russguy", "attack_omni"), ("felis", "attack_pounce"), ("reaper", "attack_reap1"), ("taurion", "attack_grow"), ("yuna", "attack_string_s_"), ("ray", "attack_orb4"), ("emissary", "attack_call_"), ("nerea", "attack_tide_")] {
            let (moves, harm, fates) = minute(c, 90.0);
            let n = |s: &str| moves.iter().filter(|m| m.starts_with(s)).count();
            println!("{c}: {harm:.0} {moves:?}");
            assert!((2..=4).contains(&n(two).min(if matches!(c, "reaper" | "nerea") { 4 } else { 9 })), "{c} its second, each time it is back: {moves:?}");
            // (Yuna's is for the hurt: nobody is, here; those two are nearly whole)
            if c != "yuna" {
                assert!((1..=3).contains(&n("attack_power")), "{c} its super: {moves:?}");
            }
            assert!(n(KITS.iter().find(|k| k.id == c).unwrap().basic[0].0) >= 4, "{c} its basic: {moves:?}");
            assert!(harm > 150.0 && harm < 1700.0, "{c} {harm}");
            assert!(c != "ray" || fates.iter().any(|f| matches!(f, Fate::Hold(_))));
            assert!(moves.iter().all(|m| m.len() <= 24), "{moves:?}");
        }
    }

    /// Nerea's drawn arrow goes through everybody in its line, less through each; her seventh wave drags whoever is in it to its middle, and nobody meets more than two of the six.
    #[test]
    fn nereas_arrow_goes_through_and_her_wave_gathers() {
        let k = AI + 1;
        let (mut now, mut b) = (Instant::now(), Brain::new(1, k));
        let mut me = Live { c: "nerea".into(), ..Default::default() };
        b.step(&mut me, &scene(k, &[]), &Told::default(), now);
        let spot = (0..W * 212).map(middle).filter(|p| p.0 > 10.0 && p.0 < 46.0 && p.1 > 10.0 && p.1 < 60.0 && (-1..16).all(|i| (-2..3).all(|j| open(cell(p.0 + f64::from(j), p.1 + f64::from(i))) == 255))).next().unwrap();
        (me.x, me.y) = spot;
        // three in one line, ten squares off and a little behind each other
        let all: Vec<Body> = (0..3).map(|i| Body { hp: 100.0, ..body(1 + i, 1, spot.0, spot.1 + 10.0 + 1.5 * f64::from(i), 100.0) }).collect();
        let (mut tide, mut sup, mut drags, mut free) = (Vec::new(), Vec::new(), Vec::new(), None);
        for _ in 0..400 {
            now += Duration::from_millis(100);
            (me.x, me.y) = spot;
            let o = b.step(&mut me, &scene(k, &all), &Told::default(), now);
            if me.emo.starts_with("attack_bend") && free.is_none() {
                // (a stun breaks the draw: nothing spent)
                let mp = b.mp;
                b.held = b.t + 0.3;
                free = Some(mp);
            } else if let Some(mp) = free.filter(|m| *m >= 0.0 && me.emo == "attack_ease") {
                assert!(b.mp > mp + 0.15 && b.two < b.t + 0.6 && tide.is_empty(), "{mp} {}", b.mp);
                free = Some(-1.0);
            }
            tide.extend(o.hits.iter().filter(|h| h.2 == SECOND).copied());
            sup.extend(o.hits.iter().filter(|h| h.2 == SUPER).copied());
            drags.extend(o.push);
        }
        assert_eq!(free, Some(-1.0), "it was broken off once");
        let first: Vec<f64> = tide.iter().take(3).map(|h| h.1).collect();
        assert!((first[0] - tide::FULL).abs() < 0.5 && (first[1] / first[0] - 0.85).abs() < 0.01 && (first[2] / first[1] - 0.85).abs() < 0.01, "{first:?}");
        assert!(tide.len() >= 6, "{tide:?}");
        let of = |q: u32, d: f64| sup.iter().filter(|h| h.0 == Ref::P(q) && (h.1 - d).abs() < 0.01).count();
        let casts = of(2, tide::SEVENTH);
        assert!(casts >= 1 && (1..=3).all(|q| of(q, tide::SMALL) <= casts * usize::from(tide::MOST)), "{sup:?}");
        // the outer ones to the middle, not past it
        assert!(drags.iter().any(|d| d.0 == 1 && d.2 > 0.5) && drags.iter().any(|d| d.0 == 3 && d.2 < -0.5) && drags.iter().all(|d| d.1.hypot(d.2) <= tide::DRAG + 1e-9), "{drags:?}");
    }

    /// A stun before her great arrow has left the string: no wave comes of it, and its wait begins all the same. After that nothing stops it.
    #[test]
    fn a_stun_in_time_stops_nereas_wave() {
        for (when, comes) in [(0.6, false), (1.3, true)] {
            let k = AI + 1;
            let (mut now, mut b) = (Instant::now(), Brain::new(1, k));
            let mut me = Live { c: "nerea".into(), ..Default::default() };
            b.step(&mut me, &scene(k, &[]), &Told::default(), now);
            let spot = (0..W * 212).map(middle).filter(|p| p.0 > 10.0 && p.0 < 46.0 && p.1 > 10.0 && p.1 < 60.0 && (-1..16).all(|i| (-2..3).all(|j| open(cell(p.0 + f64::from(j), p.1 + f64::from(i))) == 255))).next().unwrap();
            let all: Vec<Body> = (0..3).map(|i| body(1 + i, 1, spot.0, spot.1 + 9.0 + f64::from(i), 100.0)).collect();
            (b.two, b.sup, me.x, me.y) = (999.0, 0.0, spot.0, spot.1);
            let (mut from, mut hits, mut held) = (None, 0, false);
            for _ in 0..100 {
                now += Duration::from_millis(50);
                (me.x, me.y) = spot;
                let o = b.step(&mut me, &scene(k, &all), &Told::default(), now);
                if from.is_none() && me.emo.starts_with("attack_power") {
                    from = Some(b.t);
                }
                hits += o.hits.iter().filter(|h| h.2 == SUPER).count();
                if !held && from.is_some_and(|f| b.t >= f + when) {
                    (b.held, held) = (b.t + 0.5, true);
                }
                if held && from.is_some_and(|f| b.t > f + 3.0) {
                    break;
                }
            }
            assert!(held && (hits > 0) == comes && b.sup > b.t + 30.0, "{when}: {hits} hits, ready in {:.0}", b.sup - b.t);
        }
    }

    #[test]
    fn yuna_heals_whoever_of_her_team_has_the_least_health_left() {
        let k = AI + 1;
        let (mut now, mut b) = (Instant::now(), Brain::new(1, k));
        let mut me = Live { c: "yuna".into(), ..Default::default() };
        let mut healed = Vec::new();
        for i in 0..900 {
            now += Duration::from_millis(100);
            let at = (me.x, me.y);
            // two are hurt, one of them worse; somebody is at them; an enemy is worse off still
            let all = [body(k, 0, at.0, at.1, 100.0), body(2, 0, at.0 + 3.0, at.1, 55.0), body(3, 0, at.0 - 3.0, at.1, if i < 450 { 22.0 } else { 100.0 }), body(4, 1, at.0 + 5.0, at.1, 9.0), body(5, 0, at.0, at.1 - 60.0, 1.0)];
            for f in b.step(&mut me, &scene(k, if i == 0 { &[] } else { &all }), &Told::default(), now).fates {
                if matches!(f.2, Fate::Mend(..)) {
                    healed.push((i, f.0));
                    assert_eq!(me.emo, format!("attack_power_h_{}", f.0));
                }
            }
        }
        assert!(healed.len() >= 3, "{healed:?}");
        assert!(healed.iter().all(|h| h.1 == if h.0 < 450 { 3 } else { 2 }), "{healed:?}");
    }

    #[test]
    fn what_others_do_to_it_holds_it_pulls_it_and_heals_it() {
        let k = AI + 1;
        let (mut now, mut b) = (Instant::now(), Brain::new(1, k));
        let mut me = Live { c: "kaede".into(), ..Default::default() };
        let s = scene(k, &[]);
        let mut go = |b: &mut Brain, me: &mut Live, n: usize, told: Told| {
            for _ in 0..n {
                now += Duration::from_millis(100);
                b.step(me, &s, &told, now);
            }
        };
        go(&mut b, &mut me, 80, Told::default());
        let at = (me.x, me.y);
        b.fate(0.0, Fate::Hold(1.0));
        go(&mut b, &mut me, 8, Told::default());
        assert!(gap(at, (me.x, me.y)) < 0.8, "held");
        go(&mut b, &mut me, 10, Told::default());
        assert!(gap(at, (me.x, me.y)) > 1.0, "and free again");
        let her = (me.x, me.y);
        go(&mut b, &mut me, 12, Told::default());
        b.fate(0.0, Fate::Haul(her.0, her.1));
        go(&mut b, &mut me, 10, Told::default());
        assert!(gap(her, (me.x, me.y)) < 1.4, "pulled to her");
        let hurt = Told { hurt: 60.0, ..Default::default() };
        go(&mut b, &mut me, 1, hurt);
        let low = me.h.unwrap();
        b.fate(0.0, Fate::Mend(2.0, 1.0));
        go(&mut b, &mut me, 10, hurt);
        assert!(me.h.unwrap() > low + 8.0, "{low} {:?}", me.h);
        // Sora's cat: slower, and after three seconds it can't move at all
        let cat = Told { cat: true, ..hurt };
        go(&mut b, &mut me, 33, cat);
        let at = (me.x, me.y);
        go(&mut b, &mut me, 10, cat);
        assert!(gap(at, (me.x, me.y)) < 0.01);
    }
}
