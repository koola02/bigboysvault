//! Wild Adventures (the owner, 21 Nov 2026): a small Pokémon-style RPG inside Vault Arcade, at /arcade/wild-adventures.
//! An unofficial fan project, free to play only.
//!
//! The browser draws the world and moves the trainer (static/wild.js). Everything that is worth something is decided
//! here, on the server, so it can't be changed from the browser: which wild Pokémon appears (from the area's list, the
//! owner's rarity chances and the time of day in Manila), every turn of a battle, whether a catch works, experience,
//! levels, new moves, evolutions, coins, items and badges. A trainer's whole game is one row (`wild_saves`), so it follows
//! them to any device.
//!
//! The Pokémon, their real base stats, moves and evolutions come from data/wild.json (built by tools/wild_data.py from
//! PokeAPI), and the regions and who lives where from data/wild_regions.json.

use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{BTreeMap, BTreeSet, HashMap};
use std::sync::LazyLock;

// ---------------------------------------------------------------- the data

#[derive(Deserialize, Clone, Debug)]
pub struct Evo {
    pub kind: String,
    pub into: String,
    #[serde(default)]
    pub level: u32,
    #[serde(default)]
    pub item: String,
    #[serde(default)]
    pub time: String,
}

#[derive(Deserialize, Clone, Debug)]
pub struct Species {
    pub id: u32,
    pub name: String,
    pub types: Vec<String>,
    /// HP, Attack, Defense, Sp. Atk, Sp. Def, Speed.
    pub stats: [u32; 6],
    pub catch: u32,
    pub exp: u32,
    pub growth: String,
    pub legend: bool,
    pub evolves: Vec<Evo>,
    pub tier: String,
    pub shiny_tier: String,
    pub learn: Vec<(u32, String)>,
}

#[derive(Deserialize, Clone, Debug)]
pub struct Move {
    pub name: String,
    #[serde(rename = "type")]
    pub kind: String,
    pub cls: String,
    pub power: u32,
    pub acc: u32,
    pub pp: u32,
    pub prio: i32,
    pub ail: String,
    pub ail_ch: u32,
    pub crit: u32,
    pub drain: i32,
    pub heal: i32,
    pub flinch: u32,
    pub hits: [u32; 2],
    pub stats: Vec<(String, i32)>,
    pub stat_ch: u32,
    #[serde(rename = "self")]
    pub on_self: bool,
    pub special: String,
}

#[derive(Deserialize, Clone, Debug)]
pub struct Wild {
    pub p: String,
    pub w: u32,
    #[serde(default)]
    pub time: String,
    #[serde(default)]
    pub level: u32,
}

#[derive(Deserialize, Clone, Debug)]
pub struct Area {
    pub id: String,
    pub name: String,
    pub unlock: u32,
    pub levels: [u32; 2],
    pub wild: Vec<Wild>,
}

#[derive(Deserialize, Clone, Debug)]
pub struct Region {
    pub id: String,
    pub name: String,
    pub areas: Vec<Area>,
}

#[derive(Deserialize, Debug)]
pub struct Data {
    pub species: HashMap<String, Species>,
    pub moves: HashMap<String, Move>,
    pub types: HashMap<String, HashMap<String, f64>>,
    pub regions: Vec<Region>,
    pub starters: Vec<String>,
}

/// The game's data, as the browser gets it too (`GET /arcade/wild-adventures/data`).
pub const DATA_JSON: &str = include_str!("../data/wild.json");
pub static DATA: LazyLock<Data> = LazyLock::new(|| serde_json::from_str(DATA_JSON).expect("data/wild.json"));

fn species(slug: &str) -> Option<&'static Species> {
    DATA.species.get(slug)
}
fn mv(slug: &str) -> Option<&'static Move> {
    DATA.moves.get(slug)
}
pub fn area(id: &str) -> Option<&'static Area> {
    DATA.regions.iter().flat_map(|r| r.areas.iter()).find(|a| a.id == id)
}

/// The owner's rarity chances (21 Nov 2026), in tenths of a percent: Common 70%, Uncommon 22%, Rare 5%, Very Rare 1%,
/// Ultra Rare 0.9%, Impossible 0.1%.
pub const TIERS: [(&str, u32); 6] = [("common", 700), ("uncommon", 220), ("rare", 50), ("very_rare", 10), ("ultra_rare", 9), ("impossible", 1)];

/// How much harder a catch is for each rarity (the owner: "capture chance should depend on ... Pokémon rarity").
fn rarity_catch(tier: &str) -> f64 {
    match tier {
        "common" => 1.0,
        "uncommon" => 0.9,
        "rare" => 0.75,
        "very_rare" => 0.6,
        "ultra_rare" => 0.4,
        _ => 0.25,
    }
}

/// A shiny shares its rarity with other Pokémon; it turns up this often next to them (its own `w` times this).
const SHINY_SHARE: f64 = 0.05;

// ---------------------------------------------------------------- items and the shop

/// (key, name, price in coins). Coins are only for this game: there is nothing to buy with real money.
pub const ITEMS: [(&str, &str, u32); 14] = [
    ("poke-ball", "Poké Ball", 200),
    ("great-ball", "Great Ball", 600),
    ("ultra-ball", "Ultra Ball", 1200),
    ("master-ball", "Master Ball", 2500),
    ("potion", "Potion", 300),
    ("super-potion", "Super Potion", 700),
    ("full-heal", "Full Heal", 600),
    ("revive", "Revive", 1500),
    ("leaf-stone", "Leaf Stone", 2100),
    ("fire-stone", "Fire Stone", 2100),
    ("water-stone", "Water Stone", 2100),
    ("thunder-stone", "Thunder Stone", 2100),
    ("moon-stone", "Moon Stone", 2100),
    ("sun-stone", "Sun Stone", 2100),
];

fn item_name(key: &str) -> &'static str {
    ITEMS.iter().find(|i| i.0 == key).map(|i| i.1).unwrap_or("Item")
}
fn ball_bonus(key: &str) -> Option<f64> {
    match key {
        "poke-ball" => Some(1.0),
        "great-ball" => Some(1.5),
        "ultra-ball" => Some(2.0),
        // The best ball in the shop (the owner, 21 Nov 2026): twice an Ultra Ball, not a sure thing.
        "master-ball" => Some(4.0),
        _ => None,
    }
}

/// Badges (the owner's achievements, 21 Nov 2026): (key, name, what earns it).
pub const BADGES: [(&str, &str, &str); 5] = [
    ("beginner", "Beginner Badge", "Your first capture"),
    ("collector", "Collector Badge", "10 Pokémon caught"),
    ("explorer", "Explorer Badge", "25 Pokémon caught"),
    ("rare_hunter", "Rare Hunter Badge", "Your first Rare (or rarer) capture"),
    ("veteran", "Battle Veteran Badge", "100 battles"),
];

/// The trainer looks to choose from (static/wild.js draws them).
pub const LOOKS: [&str; 9] = ["ash", "misty", "brock", "gary", "may", "dawn", "serena", "jessie", "james"];

// ---------------------------------------------------------------- randomness

/// A small random number maker. Seeded from the system for real games, from a number in tests.
pub struct Rng(u64);
impl Rng {
    pub fn new() -> Self {
        use rand_core::{OsRng, RngCore};
        Rng(OsRng.next_u64() | 1)
    }
    pub fn seeded(s: u64) -> Self {
        Rng(s.wrapping_mul(0x9E37_79B9_7F4A_7C15) | 1)
    }
    fn next(&mut self) -> u64 {
        let mut x = self.0;
        x ^= x >> 12;
        x ^= x << 25;
        x ^= x >> 27;
        self.0 = x;
        x.wrapping_mul(0x2545_F491_4F6C_DD1D)
    }
    /// 0 up to (not including) n.
    pub fn below(&mut self, n: u32) -> u32 {
        if n == 0 {
            0
        } else {
            (self.next() % u64::from(n)) as u32
        }
    }
    /// lo to hi, both included.
    pub fn range(&mut self, lo: u32, hi: u32) -> u32 {
        lo + self.below(hi.saturating_sub(lo) + 1)
    }
    pub fn chance(&mut self, percent: u32) -> bool {
        self.below(100) < percent
    }
    fn unit(&mut self) -> f64 {
        (self.next() >> 11) as f64 / (1u64 << 53) as f64
    }
}

// ---------------------------------------------------------------- a Pokémon

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Mon {
    pub id: u64,
    pub sp: String,
    #[serde(default)]
    pub shiny: bool,
    pub level: u32,
    pub xp: u64,
    pub hp: u32,
    /// "", "par", "brn", "psn", "slp", "frz".
    #[serde(default)]
    pub status: String,
    #[serde(default)]
    pub sleep: u32,
    pub ivs: [u32; 6],
    /// (move, PP left).
    pub moves: Vec<(String, u32)>,
    #[serde(default)]
    pub friend: u32,
    #[serde(default)]
    pub ball: String,
    #[serde(default)]
    pub caught: i64,
    #[serde(default)]
    pub area: String,
}

/// Experience needed to reach a level, by growth rate (the main games' formulas).
pub fn xp_for(growth: &str, level: u32) -> u64 {
    let n = i64::from(level.max(1));
    if n <= 1 {
        return 0;
    }
    let n3 = n * n * n;
    let v = match growth {
        "fast" => 4 * n3 / 5,
        "slow" => 5 * n3 / 4,
        "medium_slow" => 6 * n3 / 5 - 15 * n * n + 100 * n - 140,
        "erratic" => {
            if n <= 50 {
                n3 * (100 - n) / 50
            } else if n <= 68 {
                n3 * (150 - n) / 100
            } else if n <= 98 {
                n3 * ((1911 - 10 * n) / 3) / 500
            } else {
                n3 * (160 - n) / 100
            }
        }
        "fluctuating" => {
            if n <= 15 {
                n3 * ((n + 1) / 3 + 24) / 50
            } else if n <= 36 {
                n3 * (n + 14) / 50
            } else {
                n3 * (n / 2 + 32) / 50
            }
        }
        _ => n3,
    };
    v.max(0) as u64
}

impl Mon {
    pub fn data(&self) -> &'static Species {
        species(&self.sp).expect("known species")
    }
    /// The stat (0 HP .. 5 Speed) at this level, with this Pokémon's own strengths (IVs).
    pub fn stat(&self, i: usize) -> u32 {
        let b = self.data().stats[i];
        let core = (2 * b + self.ivs[i]) * self.level / 100;
        if i == 0 {
            core + self.level + 10
        } else {
            core + 5
        }
    }
    pub fn max_hp(&self) -> u32 {
        self.stat(0)
    }
    pub fn fainted(&self) -> bool {
        self.hp == 0
    }
    /// A Pokémon of this kind at this level, with the last four moves it would know.
    pub fn new(sp: &str, level: u32, shiny: bool, rng: &mut Rng) -> Mon {
        let s = species(sp).expect("known species");
        let ivs = [rng.below(32), rng.below(32), rng.below(32), rng.below(32), rng.below(32), rng.below(32)];
        let mut known: Vec<String> = vec![];
        for (lv, m) in &s.learn {
            if *lv <= level && mv(m).is_some() && !known.contains(m) {
                known.push(m.clone());
            }
        }
        if known.is_empty() {
            known.push("tackle".into());
        }
        let keep = known.split_off(known.len().saturating_sub(4));
        let moves = keep.into_iter().map(|m| { let pp = mv(&m).map_or(10, |x| x.pp); (m, pp) }).collect();
        let mut m = Mon { id: 0, sp: sp.into(), shiny, level, xp: xp_for(&s.growth, level), hp: 0, status: String::new(), sleep: 0, ivs, moves, friend: 70, ball: String::new(), caught: 0, area: String::new() };
        m.hp = m.max_hp();
        m
    }
    /// Back to full: HP, PP and no status.
    pub fn heal(&mut self) {
        self.hp = self.max_hp();
        self.status.clear();
        self.sleep = 0;
        for (m, pp) in self.moves.iter_mut() {
            *pp = mv(m).map_or(10, |x| x.pp);
        }
    }
}

// ---------------------------------------------------------------- a trainer's save

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct Save {
    pub look: String,
    pub name: String,
    pub started: i64,
    pub starter: String,
    #[serde(default)]
    pub intro: bool,
    pub money: u64,
    pub xp: u64,
    pub map: String,
    pub x: i32,
    pub y: i32,
    #[serde(default)]
    pub dir: String,
    pub mons: Vec<Mon>,
    /// The ids of the team, in order (at most 6).
    pub party: Vec<u64>,
    pub next_id: u64,
    pub items: BTreeMap<String, u32>,
    pub seen: BTreeSet<String>,
    pub caught: BTreeSet<String>,
    #[serde(default)]
    pub shiny_caught: BTreeSet<String>,
    /// (badge, when).
    pub badges: Vec<(String, i64)>,
    pub battles: u32,
    pub wins: u32,
    pub catches: u32,
    #[serde(default)]
    pub last_encounter: i64,
    #[serde(default)]
    pub battle: Option<Battle>,
    /// Moves a Pokémon wants to learn while it already knows four: (Pokémon id, move).
    #[serde(default)]
    pub learn: Vec<(u64, String)>,
}

/// The trainer's level from their experience: level n at 50·n·(n−1) points (2 at 100, 5 at 1,000, 10 at 4,500).
pub fn trainer_level(xp: u64) -> u32 {
    let mut n = 1u32;
    while 50 * u64::from(n + 1) * u64::from(n) <= xp && n < 100 {
        n += 1;
    }
    n
}
pub fn trainer_xp_for(level: u32) -> u64 {
    50 * u64::from(level) * u64::from(level.saturating_sub(1))
}

/// Where a new trainer starts: in front of Pinewood Village's Poké Center.
pub const HOME: (&str, i32, i32) = ("valley", 30, 45);

impl Save {
    pub fn level(&self) -> u32 {
        trainer_level(self.xp)
    }
    fn mon(&self, id: u64) -> Option<&Mon> {
        self.mons.iter().find(|m| m.id == id)
    }
    fn mon_mut(&mut self, id: u64) -> Option<&mut Mon> {
        self.mons.iter_mut().find(|m| m.id == id)
    }
    /// The first team member that can still fight.
    fn lead(&self) -> Option<u64> {
        self.party.iter().copied().find(|id| self.mon(*id).is_some_and(|m| !m.fainted()))
    }
    fn add_mon(&mut self, mut m: Mon) -> (u64, bool) {
        self.next_id += 1;
        m.id = self.next_id;
        let id = m.id;
        self.mons.push(m);
        let in_party = self.party.len() < 6;
        if in_party {
            self.party.push(id);
        }
        (id, in_party)
    }
    fn badge(&mut self, key: &str, now: i64, ev: &mut Vec<Value>) {
        if self.badges.iter().any(|b| b.0 == key) {
            return;
        }
        self.badges.push((key.into(), now));
        if let Some(b) = BADGES.iter().find(|b| b.0 == key) {
            ev.push(json!({ "t": "badge", "key": key, "name": b.1, "text": format!("You earned the {}!", b.1) }));
        }
    }
    fn give_trainer_xp(&mut self, n: u64, ev: &mut Vec<Value>) {
        let before = self.level();
        self.xp += n;
        let after = self.level();
        if after > before {
            ev.push(json!({ "t": "trainer_level", "level": after, "text": format!("You reached Trainer Level {after}!") }));
            for a in DATA.regions.iter().flat_map(|r| r.areas.iter()) {
                if a.unlock > before && a.unlock <= after {
                    ev.push(json!({ "t": "unlock", "area": a.id, "text": format!("{} is open to you now.", a.name) }));
                }
            }
        }
    }
    fn heal_all(&mut self) {
        let ids = self.party.clone();
        for id in ids {
            if let Some(m) = self.mon_mut(id) {
                m.heal();
            }
        }
    }
}

// ---------------------------------------------------------------- time of day

/// Night in Manila (6 PM to 6 AM): some Pokémon only come out then.
pub fn is_night(now: i64) -> bool {
    let h = (now + 8 * 3600).rem_euclid(86_400) / 3600;
    !(6..18).contains(&h)
}

// ---------------------------------------------------------------- encounters

/// Who appears in an area: first a rarity by the owner's chances, then a Pokémon of that rarity from the area's list
/// (a shiny counts with its own rarity). A rarity the area has nobody for falls back to the next more common one.
pub fn roll_encounter(area: &Area, night: bool, rng: &mut Rng) -> Option<(String, bool, u32, &'static str)> {
    let mut by_tier: HashMap<&str, Vec<(String, bool, f64, u32)>> = HashMap::new();
    for w in &area.wild {
        if (w.time == "day" && night) || (w.time == "night" && !night) {
            continue;
        }
        let Some(s) = species(&w.p) else { continue };
        if s.tier != "evolve" {
            by_tier.entry(tier_key(&s.tier)).or_default().push((w.p.clone(), false, f64::from(w.w), w.level));
        }
        by_tier.entry(tier_key(&s.shiny_tier)).or_default().push((w.p.clone(), true, f64::from(w.w) * SHINY_SHARE, w.level));
    }
    if by_tier.is_empty() {
        return None;
    }
    let roll = rng.below(1000);
    let mut acc = 0;
    let mut picked = 0;
    for (i, (_, chance)) in TIERS.iter().enumerate() {
        acc += chance;
        if roll < acc {
            picked = i;
            break;
        }
    }
    // Nobody of that rarity here: the next more common rarity that has someone (then rarer ones, if none are more common).
    let order: Vec<usize> = (0..=picked).rev().chain(picked + 1..TIERS.len()).collect();
    let tier = order.into_iter().map(|i| TIERS[i].0).find(|t| by_tier.contains_key(t))?;
    let list = &by_tier[tier];
    let total: f64 = list.iter().map(|x| x.2).sum();
    let mut r = rng.unit() * total;
    let mut choice = &list[0];
    for x in list {
        if r < x.2 {
            choice = x;
            break;
        }
        r -= x.2;
    }
    let level = if choice.3 > 0 { choice.3 } else { rng.range(area.levels[0], area.levels[1]) };
    Some((choice.0.clone(), choice.1, level.max(1), tier))
}

fn tier_key(t: &str) -> &'static str {
    TIERS.iter().map(|x| x.0).find(|k| *k == t).unwrap_or("impossible")
}

// ---------------------------------------------------------------- battles

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
pub struct Side {
    /// Stat stages: Attack, Defense, Sp. Atk, Sp. Def, Speed, Accuracy, Evasion (−6 to +6).
    pub stages: [i32; 7],
    #[serde(default)]
    pub confused: u32,
    #[serde(default)]
    pub seeded: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Battle {
    pub wild: Mon,
    pub area: String,
    pub tier: String,
    /// The Pokémon of the trainer's that is out.
    pub mine: u64,
    pub me: Side,
    pub foe: Side,
    /// Everyone who fought, for the experience.
    pub fought: Vec<u64>,
    pub runs: u32,
    pub turn: u32,
    /// The trainer's Pokémon fainted: they must send out another before anything else.
    #[serde(default)]
    pub must_switch: bool,
}

fn stage_mult(s: i32) -> f64 {
    let s = s.clamp(-6, 6);
    if s >= 0 {
        (2 + s) as f64 / 2.0
    } else {
        2.0 / (2 - s) as f64
    }
}
fn acc_mult(s: i32) -> f64 {
    let s = s.clamp(-6, 6);
    if s >= 0 {
        (3 + s) as f64 / 3.0
    } else {
        3.0 / (3 - s) as f64
    }
}
const STAGE_NAMES: [&str; 7] = ["Attack", "Defense", "Sp. Atk", "Sp. Def", "Speed", "accuracy", "evasiveness"];
fn stage_index(k: &str) -> Option<usize> {
    ["atk", "def", "spa", "spd", "spe", "acc", "eva"].iter().position(|x| *x == k)
}

/// How well a move's type hits these types (0, ¼ … 4).
pub fn effectiveness(attack: &str, defend: &[String]) -> f64 {
    defend.iter().map(|d| DATA.types.get(attack).and_then(|row| row.get(d)).copied().unwrap_or(1.0)).product()
}

fn speed_of(m: &Mon, side: &Side) -> f64 {
    let mut s = f64::from(m.stat(5)) * stage_mult(side.stages[4]);
    if m.status == "par" {
        s *= 0.5;
    }
    s
}

fn display(m: &Mon, wild: bool) -> String {
    let n = &m.data().name;
    if wild {
        format!("The wild {n}")
    } else {
        n.clone()
    }
}

/// One Pokémon uses one move on the other. `me` tells whose it is (for the screen). Returns true if the target fainted.
#[allow(clippy::too_many_arguments)]
fn use_move(user: &mut Mon, us: &mut Side, target: &mut Mon, them: &mut Side, slug: &str, me: bool, moved_first: bool, rng: &mut Rng, ev: &mut Vec<Value>) -> (bool, bool) {
    let who = if me { "me" } else { "foe" };
    let other = if me { "foe" } else { "me" };
    let uname = display(user, !me);
    let tname = display(target, me);
    let mut flinched = false;
    // Sleep, freeze, paralysis and confusion can stop a move.
    match user.status.as_str() {
        "slp" => {
            if user.sleep > 0 {
                user.sleep -= 1;
                ev.push(json!({ "t": "text", "text": format!("{uname} is fast asleep.") }));
                return (false, false);
            }
            user.status.clear();
            ev.push(json!({ "t": "status", "side": who, "status": "" , "text": format!("{uname} woke up!") }));
        }
        "frz" => {
            if rng.chance(20) {
                user.status.clear();
                ev.push(json!({ "t": "status", "side": who, "status": "", "text": format!("{uname} thawed out!") }));
            } else {
                ev.push(json!({ "t": "text", "text": format!("{uname} is frozen solid!") }));
                return (false, false);
            }
        }
        "par" if rng.chance(25) => {
            ev.push(json!({ "t": "text", "text": format!("{uname} is paralyzed! It can't move!") }));
            return (false, false);
        }
        _ => {}
    }
    if us.confused > 0 {
        us.confused -= 1;
        if us.confused == 0 {
            ev.push(json!({ "t": "text", "text": format!("{uname} snapped out of its confusion!") }));
        } else {
            ev.push(json!({ "t": "text", "text": format!("{uname} is confused!") }));
            if rng.below(3) == 0 {
                let d = raw_damage(user.level, 40, f64::from(user.stat(1)) * stage_mult(us.stages[0]), f64::from(user.stat(2)) * stage_mult(us.stages[1]), rng);
                user.hp = user.hp.saturating_sub(d.max(1));
                ev.push(json!({ "t": "hit", "side": who, "hp": user.hp, "max": user.max_hp(), "text": "It hurt itself in its confusion!" }));
                return (false, false);
            }
        }
    }
    let Some(m) = mv(slug) else { return (false, false) };
    ev.push(json!({ "t": "move", "side": who, "move": slug, "type": m.kind, "cls": m.cls, "text": format!("{uname} used {}!", m.name) }));
    if m.special == "splash" {
        ev.push(json!({ "t": "text", "text": "But nothing happened!" }));
        return (false, false);
    }
    // Accuracy (0 never misses). A move aimed at the user always lands.
    let aims_at_target = !(m.cls == "status" && m.on_self && m.ail.is_empty());
    if aims_at_target && m.acc > 0 {
        let p = f64::from(m.acc) * acc_mult(us.stages[5]) / acc_mult(them.stages[6]);
        if rng.unit() * 100.0 >= p {
            ev.push(json!({ "t": "miss", "side": who, "text": format!("{uname}'s attack missed!") }));
            return (false, false);
        }
    }
    let mut fainted = false;
    let mut dealt = 0u32;
    if m.cls != "status" || !m.special.is_empty() && m.special != "leech_seed" {
        let eff = if m.special.is_empty() || m.special == "struggle" { effectiveness(&m.kind, &target.data().types) } else { 1.0 };
        if eff == 0.0 {
            ev.push(json!({ "t": "text", "text": format!("It doesn't affect {tname}...") }));
            return (false, false);
        }
        let hits = if m.hits[1] > 1 { rng.range(m.hits[0], m.hits[1]) } else { 1 };
        let mut crit_any = false;
        let mut n = 0;
        for _ in 0..hits {
            n += 1;
            let mut d = match m.special.as_str() {
                "fixed20" => 20,
                "fixed40" => 40,
                "level" => user.level,
                "half" => (target.hp / 2).max(1),
                _ => {
                    let physical = m.cls == "physical" || m.special == "struggle";
                    let (ai, di) = if physical { (1, 2) } else { (3, 4) };
                    let crit = rng.below(match m.crit { 0 => 16, 1 => 8, 2 => 4, _ => 2 }) == 0;
                    crit_any |= crit;
                    let a_stage = if crit { us.stages[ai - 1].max(0) } else { us.stages[ai - 1] };
                    let d_stage = if crit { them.stages[di - 1].min(0) } else { them.stages[di - 1] };
                    let a = f64::from(user.stat(ai)) * stage_mult(a_stage);
                    let dd = f64::from(target.stat(di)) * stage_mult(d_stage);
                    let power = if m.special == "struggle" { 50 } else { m.power.max(1) };
                    let mut x = f64::from(raw_damage(user.level, power, a, dd, rng));
                    if crit {
                        x *= 1.5;
                    }
                    if m.special != "struggle" && user.data().types.contains(&m.kind) {
                        x *= 1.5;
                    }
                    x *= eff;
                    if physical && user.status == "brn" {
                        x *= 0.5;
                    }
                    (x.floor() as u32).max(1)
                }
            };
            d = d.min(target.hp);
            target.hp -= d;
            dealt += d;
            ev.push(json!({ "t": "hit", "side": other, "hp": target.hp, "max": target.max_hp(), "eff": eff }));
            if target.hp == 0 {
                break;
            }
        }
        if crit_any {
            ev.push(json!({ "t": "text", "text": "A critical hit!" }));
        }
        if m.special.is_empty() || m.special == "struggle" {
            if eff > 1.0 {
                ev.push(json!({ "t": "text", "text": "It's super effective!" }));
            } else if eff < 1.0 {
                ev.push(json!({ "t": "text", "text": "It's not very effective..." }));
            }
        }
        if hits > 1 {
            ev.push(json!({ "t": "text", "text": format!("It hit {n} times!") }));
        }
        // Drain heals the user; a negative drain is recoil.
        if m.drain > 0 && dealt > 0 && user.hp > 0 {
            let back = ((dealt as i64 * i64::from(m.drain) / 100).max(1)) as u32;
            user.hp = (user.hp + back).min(user.max_hp());
            ev.push(json!({ "t": "heal", "side": who, "hp": user.hp, "max": user.max_hp(), "text": format!("{tname} had its energy drained!") }));
        } else if (m.drain < 0 || m.special == "struggle") && dealt > 0 {
            let r = if m.special == "struggle" { (user.max_hp() / 4).max(1) } else { ((dealt as i64 * i64::from(-m.drain) / 100).max(1)) as u32 };
            user.hp = user.hp.saturating_sub(r);
            ev.push(json!({ "t": "hit", "side": who, "hp": user.hp, "max": user.max_hp(), "text": format!("{uname} is hit with recoil!") }));
        }
        fainted = target.hp == 0;
        if !fainted && moved_first && m.flinch > 0 && rng.chance(m.flinch) {
            flinched = true;
        }
    }
    if m.special == "leech_seed" {
        if target.data().types.iter().any(|t| t == "grass") {
            ev.push(json!({ "t": "text", "text": format!("It doesn't affect {tname}...") }));
        } else if them.seeded {
            ev.push(json!({ "t": "text", "text": format!("{tname} is already seeded!") }));
        } else {
            them.seeded = true;
            ev.push(json!({ "t": "text", "text": format!("{tname} was seeded!") }));
        }
    }
    // Healing moves.
    if m.heal > 0 && user.hp > 0 {
        if user.hp == user.max_hp() {
            ev.push(json!({ "t": "text", "text": format!("{uname}'s HP is full!") }));
        } else {
            user.hp = (user.hp + user.max_hp() * m.heal as u32 / 100).min(user.max_hp());
            ev.push(json!({ "t": "heal", "side": who, "hp": user.hp, "max": user.max_hp(), "text": format!("{uname} regained health!") }));
        }
    }
    // Status conditions and confusion.
    if !m.ail.is_empty() && !fainted && (m.ail_ch >= 100 || m.ail_ch == 0 && m.cls == "status" || rng.chance(m.ail_ch)) {
        let types = &target.data().types;
        if m.ail == "conf" {
            if them.confused == 0 {
                them.confused = rng.range(2, 5);
                ev.push(json!({ "t": "text", "text": format!("{tname} became confused!") }));
            } else if m.cls == "status" {
                ev.push(json!({ "t": "text", "text": format!("{tname} is already confused!") }));
            }
        } else if !target.status.is_empty() {
            if m.cls == "status" {
                ev.push(json!({ "t": "text", "text": "But it failed!" }));
            }
        } else {
            let immune = match m.ail.as_str() {
                "brn" => types.iter().any(|t| t == "fire"),
                "par" => types.iter().any(|t| t == "electric") || (m.kind == "electric" && types.iter().any(|t| t == "ground")),
                "psn" => types.iter().any(|t| t == "poison" || t == "steel"),
                "frz" => types.iter().any(|t| t == "ice"),
                "slp" => false,
                _ => true,
            };
            if immune {
                if m.cls == "status" {
                    ev.push(json!({ "t": "text", "text": format!("It doesn't affect {tname}...") }));
                }
            } else {
                target.status = m.ail.clone();
                if m.ail == "slp" {
                    target.sleep = rng.range(1, 3);
                }
                let word = match m.ail.as_str() {
                    "par" => "is paralyzed! It may be unable to move!",
                    "brn" => "was burned!",
                    "psn" => "was poisoned!",
                    "slp" => "fell asleep!",
                    _ => "was frozen solid!",
                };
                ev.push(json!({ "t": "status", "side": other, "status": m.ail, "text": format!("{tname} {word}") }));
            }
        }
    }
    // Stat changes.
    if !m.stats.is_empty() && (m.stat_ch >= 100 || rng.chance(m.stat_ch)) && (m.on_self || !fainted) {
        let (side, mon_name, side_key) = if m.on_self { (us, uname.clone(), who) } else { (them, tname.clone(), other) };
        for (k, ch) in &m.stats {
            let Some(i) = stage_index(k) else { continue };
            let before = side.stages[i];
            side.stages[i] = (before + ch).clamp(-6, 6);
            let text = if side.stages[i] == before {
                format!("{mon_name}'s {} won't go any {}!", STAGE_NAMES[i], if *ch > 0 { "higher" } else { "lower" })
            } else {
                let how = match ch.abs() {
                    1 => "",
                    2 => " sharply",
                    _ => " drastically",
                };
                format!("{mon_name}'s {}{how} {}!", STAGE_NAMES[i], if *ch > 0 { "rose" } else { "fell" })
            };
            ev.push(json!({ "t": "stat", "side": side_key, "up": *ch > 0, "text": text }));
        }
    }
    (fainted, flinched)
}

fn raw_damage(level: u32, power: u32, a: f64, d: f64, rng: &mut Rng) -> u32 {
    let base = ((2.0 * f64::from(level) / 5.0 + 2.0).floor() * f64::from(power) * a / d.max(1.0)).floor() / 50.0 + 2.0;
    let roll = f64::from(rng.range(85, 100)) / 100.0;
    (base.floor() * roll).floor().max(1.0) as u32
}

/// Poison, burn and Leech Seed at the end of a turn. Returns true if the Pokémon fainted.
fn end_of_turn(m: &mut Mon, side: &Side, other: &mut Mon, who: &str, wild: bool, ev: &mut Vec<Value>) -> bool {
    if m.hp == 0 {
        return false;
    }
    let name = display(m, wild);
    if m.status == "psn" || m.status == "brn" {
        let d = (m.max_hp() / 8).max(1).min(m.hp);
        m.hp -= d;
        let what = if m.status == "psn" { "is hurt by poison!" } else { "is hurt by its burn!" };
        ev.push(json!({ "t": "hit", "side": who, "hp": m.hp, "max": m.max_hp(), "text": format!("{name} {what}") }));
    }
    if side.seeded && m.hp > 0 && other.hp > 0 {
        let d = (m.max_hp() / 8).max(1).min(m.hp);
        m.hp -= d;
        other.hp = (other.hp + d).min(other.max_hp());
        let oside = if who == "me" { "foe" } else { "me" };
        ev.push(json!({ "t": "hit", "side": who, "hp": m.hp, "max": m.max_hp(), "text": format!("{name}'s health is sapped by Leech Seed!") }));
        ev.push(json!({ "t": "heal", "side": oside, "hp": other.hp, "max": other.max_hp() }));
    }
    m.hp == 0
}

/// The wild Pokémon picks a move it still has PP for (Struggle when it has none).
fn wild_move(w: &mut Mon, rng: &mut Rng) -> String {
    let usable: Vec<usize> = (0..w.moves.len()).filter(|i| w.moves[*i].1 > 0).collect();
    if usable.is_empty() {
        return "struggle".into();
    }
    let i = usable[rng.below(usable.len() as u32) as usize];
    w.moves[i].1 -= 1;
    w.moves[i].0.clone()
}

/// What a trainer does in a battle.
#[derive(Deserialize, Debug, Clone)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum Action {
    Fight { slot: usize },
    Catch { ball: String },
    Item { item: String },
    Run,
    Switch { mon: u64 },
}

pub type Out = Result<Vec<Value>, String>;

/// Starts a battle in an area. The caller has checked the area is open to this trainer.
pub fn start_battle(save: &mut Save, area_id: &str, now: i64, rng: &mut Rng) -> Out {
    if save.battle.is_some() {
        return Ok(vec![]);
    }
    let a = area(area_id).ok_or("There's no such place.")?;
    if a.unlock > save.level() {
        return Err(format!("Reach Trainer Level {} to explore {}.", a.unlock, a.name));
    }
    let lead = save.lead().ok_or("Your Pokémon need rest. Visit the Poké Center in Pinewood Village.")?;
    let (sp, shiny, level, tier) = roll_encounter(a, is_night(now), rng).ok_or("Nothing lives here.")?;
    let wild = Mon::new(&sp, level, shiny, rng);
    save.seen.insert(sp.clone());
    save.last_encounter = now;
    let name = wild.data().name.clone();
    let mut ev = vec![json!({ "t": "appear", "sp": sp, "shiny": shiny, "tier": tier, "text": format!("A wild {}{name} appeared!", if shiny { "shiny " } else { "" }) })];
    let lead_name = save.mon(lead).map(|m| m.data().name.clone()).unwrap_or_default();
    ev.push(json!({ "t": "send", "mon": lead, "text": format!("Go! {lead_name}!") }));
    save.battle = Some(Battle { wild, area: a.id.clone(), tier: tier.into(), mine: lead, me: Side::default(), foe: Side::default(), fought: vec![lead], runs: 0, turn: 0, must_switch: false });
    Ok(ev)
}

/// One turn of a battle. Everything that happens comes back as a list of events, in order, for the screen to play.
pub fn act(save: &mut Save, action: Action, now: i64, rng: &mut Rng) -> Out {
    let mut b = save.battle.clone().ok_or("You're not in a battle.")?;
    let mut ev = vec![];
    b.turn += 1;
    let mine_idx = save.mons.iter().position(|m| m.id == b.mine).ok_or("Your Pokémon isn't here.")?;

    if b.must_switch && !matches!(action, Action::Switch { .. }) {
        return Err("Choose a Pokémon to send out.".into());
    }
    // What the trainer does first (everything but Fight happens before the wild Pokémon moves).
    let mut my_move: Option<String> = None;
    match action {
        Action::Run => {
            b.runs += 1;
            let mine = &save.mons[mine_idx];
            let ms = speed_of(mine, &b.me);
            let fs = speed_of(&b.wild, &b.foe).max(1.0);
            let odds = (ms * 128.0 / fs + 30.0 * f64::from(b.runs)) as u32 % 256;
            if ms >= fs || rng.below(256) < odds {
                ev.push(json!({ "t": "end", "result": "ran", "text": "Got away safely!" }));
                save.battles += 1;
                save.battle = None;
                return Ok(ev);
            }
            ev.push(json!({ "t": "text", "text": "Can't escape!" }));
        }
        Action::Catch { ball } => {
            let bonus = ball_bonus(&ball).ok_or("That isn't a ball.")?;
            take_item(save, &ball)?;
            ev.push(json!({ "t": "throw", "ball": ball, "text": format!("You threw a {}!", item_name(&ball)) }));
            let w = &b.wild;
            let max = f64::from(w.max_hp());
            let status = match w.status.as_str() {
                "slp" | "frz" => 2.0,
                "par" | "brn" | "psn" => 1.5,
                _ => 1.0,
            };
            let a = ((3.0 * max - 2.0 * f64::from(w.hp)) * f64::from(w.data().catch) * bonus / (3.0 * max)) * status * rarity_catch(&b.tier);
            let (shakes, caught) = if a >= 255.0 {
                (3, true)
            } else {
                let p = 1_048_560.0 / (16_711_680.0 / a.max(0.1)).sqrt().sqrt();
                let mut s = 0;
                while s < 4 && f64::from(rng.below(65_536)) < p {
                    s += 1;
                }
                (s.min(3), s == 4)
            };
            ev.push(json!({ "t": "shake", "shakes": shakes, "caught": caught }));
            if caught {
                let mut mon = b.wild.clone();
                mon.status.clear();
                mon.ball = ball.clone();
                mon.caught = now;
                mon.area = b.area.clone();
                mon.friend = 70;
                let sp = mon.sp.clone();
                let shiny = mon.shiny;
                let name = mon.data().name.clone();
                let lvl = mon.level;
                let (_, in_party) = save.add_mon(mon);
                save.caught.insert(sp.clone());
                if shiny {
                    save.shiny_caught.insert(sp.clone());
                }
                save.catches += 1;
                save.battles += 1;
                ev.push(json!({ "t": "caught", "sp": sp, "text": format!("Gotcha! {name} was caught!") }));
                if !in_party {
                    ev.push(json!({ "t": "text", "text": format!("Your team is full, so {name} was sent to Storage.") }));
                }
                let coins = u64::from(lvl) * 10;
                save.money += coins;
                ev.push(json!({ "t": "coins", "n": coins, "text": format!("You got {coins} coins.") }));
                save.give_trainer_xp(u64::from(lvl) * 12 + tier_bonus(&b.tier), &mut ev);
                save.badge("beginner", now, &mut ev);
                if save.caught.len() >= 10 {
                    save.badge("collector", now, &mut ev);
                }
                if save.caught.len() >= 25 {
                    save.badge("explorer", now, &mut ev);
                }
                if !matches!(b.tier.as_str(), "common" | "uncommon") {
                    save.badge("rare_hunter", now, &mut ev);
                }
                battle_badges(save, now, &mut ev);
                ev.push(json!({ "t": "end", "result": "caught" }));
                save.battle = None;
                return Ok(ev);
            }
            let why = ["Oh no! The Pokémon broke free!", "Aww! It appeared to be caught!", "Aargh! Almost had it!", "Shoot! It was so close, too!"][shakes.min(3) as usize];
            ev.push(json!({ "t": "text", "text": why }));
        }
        Action::Item { item } => {
            let mine = &mut save.mons[mine_idx];
            let text = use_on(mine, &item)?;
            let hp = mine.hp;
            let max = mine.max_hp();
            take_item(save, &item)?;
            ev.push(json!({ "t": "heal", "side": "me", "hp": hp, "max": max, "status_cleared": item == "full-heal", "text": text }));
        }
        Action::Switch { mon } => {
            if !save.party.contains(&mon) {
                return Err("That Pokémon isn't on your team.".into());
            }
            let m = save.mon(mon).ok_or("That Pokémon isn't on your team.")?;
            if m.fainted() {
                return Err("That Pokémon has fainted.".into());
            }
            if mon == b.mine {
                return Err("It's already out.".into());
            }
            let forced = b.must_switch;
            let name = m.data().name.clone();
            b.mine = mon;
            b.me = Side::default();
            b.must_switch = false;
            if !b.fought.contains(&mon) {
                b.fought.push(mon);
            }
            ev.push(json!({ "t": "send", "mon": mon, "text": format!("Go! {name}!") }));
            if forced {
                save.battle = Some(b);
                return Ok(ev);
            }
        }
        Action::Fight { slot } => {
            let mine = &mut save.mons[mine_idx];
            if mine.moves.iter().all(|x| x.1 == 0) {
                my_move = Some("struggle".into());
            } else {
                let m = mine.moves.get_mut(slot).ok_or("Pick a move.")?;
                if m.1 == 0 {
                    return Err("There's no PP left for that move.".into());
                }
                m.1 -= 1;
                my_move = Some(m.0.clone());
            }
        }
    }

    // The fight itself: who goes first, then the other.
    let mine_idx = save.mons.iter().position(|m| m.id == b.mine).ok_or("Your Pokémon isn't here.")?;
    let mut mine = save.mons[mine_idx].clone();
    let mut wild = b.wild.clone();
    let foe_move = wild_move(&mut wild, rng);
    let mut someone_fainted = false;
    let mut order: Vec<bool> = vec![false]; // false: the wild one
    if let Some(m) = &my_move {
        let mp = mv(m).map_or(0, |x| x.prio);
        let fp = mv(&foe_move).map_or(0, |x| x.prio);
        let mine_first = mp > fp || (mp == fp && (speed_of(&mine, &b.me) > speed_of(&wild, &b.foe) || (speed_of(&mine, &b.me) == speed_of(&wild, &b.foe) && rng.chance(50))));
        order = if mine_first { vec![true, false] } else { vec![false, true] };
    }
    let mut flinch_next = false;
    for (i, &is_me) in order.iter().enumerate() {
        if mine.hp == 0 || wild.hp == 0 {
            break;
        }
        if flinch_next {
            let n = display(if is_me { &mine } else { &wild }, !is_me);
            ev.push(json!({ "t": "text", "text": format!("{n} flinched and couldn't move!") }));
            flinch_next = false;
            continue;
        }
        let first = i == 0 && order.len() == 2;
        let (fainted, flinched) = if is_me {
            use_move(&mut mine, &mut b.me, &mut wild, &mut b.foe, my_move.as_deref().unwrap_or("struggle"), true, first, rng, &mut ev)
        } else {
            use_move(&mut wild, &mut b.foe, &mut mine, &mut b.me, &foe_move, false, first, rng, &mut ev)
        };
        flinch_next = flinched;
        someone_fainted |= fainted || mine.hp == 0 || wild.hp == 0;
    }
    if !someone_fainted {
        end_of_turn(&mut mine, &b.me, &mut wild, "me", false, &mut ev);
        end_of_turn(&mut wild, &b.foe, &mut mine, "foe", true, &mut ev);
    }
    save.mons[mine_idx] = mine.clone();
    b.wild = wild.clone();

    if wild.hp == 0 {
        ev.push(json!({ "t": "faint", "side": "foe", "text": format!("The wild {} fainted!", wild.data().name) }));
        win(save, &b, now, rng, &mut ev);
        save.battle = None;
        return Ok(ev);
    }
    if mine.hp == 0 {
        ev.push(json!({ "t": "faint", "side": "me", "text": format!("{} fainted!", mine.data().name) }));
        if save.lead().is_some() {
            b.must_switch = true;
            ev.push(json!({ "t": "switch_needed" }));
        } else {
            // Everyone fainted. The trainer stays where they are and has to walk back to the Poké Center to heal
            // (the owner, 21 Nov 2026: "dont instantly return the character back ... It has to walk all the way back").
            // No wild Pokémon will fight them until then (`start_battle` needs a Pokémon that can fight).
            let lost = save.money / 10;
            save.money -= lost;
            save.battles += 1;
            ev.push(json!({ "t": "end", "result": "lost", "text": format!("You have no more Pokémon that can fight! You dropped {lost} coins. Walk back to the Poké Center in Pinewood Village to heal your team.") }));
            save.battle = None;
            return Ok(ev);
        }
    }
    save.battle = Some(b);
    Ok(ev)
}

fn tier_bonus(tier: &str) -> u64 {
    match tier {
        "uncommon" => 10,
        "rare" => 40,
        "very_rare" => 100,
        "ultra_rare" => 400,
        "impossible" => 1000,
        _ => 0,
    }
}

fn battle_badges(save: &mut Save, now: i64, ev: &mut Vec<Value>) {
    if save.battles >= 100 {
        save.badge("veteran", now, ev);
    }
}

fn take_item(save: &mut Save, item: &str) -> Result<(), String> {
    let n = save.items.get_mut(item).filter(|n| **n > 0).ok_or_else(|| format!("You don't have a {}.", item_name(item)))?;
    *n -= 1;
    if *n == 0 {
        save.items.remove(item);
    }
    Ok(())
}

/// A healing item on one Pokémon. Returns what happened, or why it can't be used.
fn use_on(m: &mut Mon, item: &str) -> Result<String, String> {
    let name = m.data().name.clone();
    match item {
        "potion" | "super-potion" => {
            if m.fainted() {
                return Err(format!("{name} has fainted. Use a Revive."));
            }
            if m.hp == m.max_hp() {
                return Err(format!("{name}'s HP is already full."));
            }
            let amount = if item == "potion" { 20 } else { 50 };
            let before = m.hp;
            m.hp = (m.hp + amount).min(m.max_hp());
            Ok(format!("{name} got back {} HP.", m.hp - before))
        }
        "full-heal" => {
            if m.status.is_empty() || m.fainted() {
                return Err(format!("{name} doesn't need that."));
            }
            m.status.clear();
            m.sleep = 0;
            Ok(format!("{name} is healthy again."))
        }
        "revive" => {
            if !m.fainted() {
                return Err(format!("{name} hasn't fainted."));
            }
            m.hp = (m.max_hp() / 2).max(1);
            m.status.clear();
            Ok(format!("{name} is ready to fight again!"))
        }
        _ => Err("That can't be used here.".into()),
    }
}

/// The wild Pokémon fainted: experience for everyone who fought, coins, and the trainer's experience.
fn win(save: &mut Save, b: &Battle, now: i64, rng: &mut Rng, ev: &mut Vec<Value>) {
    save.battles += 1;
    save.wins += 1;
    let w = &b.wild;
    let total = u64::from(w.data().exp) * u64::from(w.level) / 7;
    let alive: Vec<u64> = b.fought.iter().copied().filter(|id| save.mon(*id).is_some_and(|m| !m.fainted())).collect();
    let share = (total / alive.len().max(1) as u64).max(1);
    for id in alive {
        gain_xp(save, id, share, now, rng, ev);
    }
    let coins = u64::from(w.level) * 12;
    save.money += coins;
    ev.push(json!({ "t": "coins", "n": coins, "text": format!("You got {coins} coins.") }));
    save.give_trainer_xp(u64::from(w.level) * 8, ev);
    battle_badges(save, now, ev);
    ev.push(json!({ "t": "end", "result": "won" }));
}

/// Experience for one Pokémon: levels, new moves (asked about when it knows four already) and evolution.
pub fn gain_xp(save: &mut Save, id: u64, n: u64, now: i64, _rng: &mut Rng, ev: &mut Vec<Value>) {
    let Some(m) = save.mon_mut(id) else { return };
    let name = m.data().name.clone();
    m.xp += n;
    m.friend = (m.friend + 2).min(255);
    ev.push(json!({ "t": "xp", "mon": id, "n": n, "xp": m.xp, "text": format!("{name} gained {n} Exp. Points!") }));
    let mut learned: Vec<String> = vec![];
    while m.level < 100 && m.xp >= xp_for(&m.data().growth, m.level + 1) {
        let old_max = m.max_hp();
        m.level += 1;
        m.hp = (m.hp + m.max_hp().saturating_sub(old_max)).min(m.max_hp());
        m.friend = (m.friend + 5).min(255);
        ev.push(json!({ "t": "level", "mon": id, "level": m.level, "hp": m.hp, "max": m.max_hp(), "text": format!("{name} grew to Lv. {}!", m.level) }));
        let lv = m.level;
        for (l, mvk) in m.data().learn.clone() {
            if l == lv && mv(&mvk).is_some() && !m.moves.iter().any(|x| x.0 == mvk) {
                learned.push(mvk);
            }
        }
    }
    let mut asks = vec![];
    for mvk in learned {
        let m = save.mon_mut(id).expect("still here");
        let mname = mv(&mvk).map(|x| x.name.clone()).unwrap_or_default();
        if m.moves.len() < 4 {
            let pp = mv(&mvk).map_or(10, |x| x.pp);
            m.moves.push((mvk.clone(), pp));
            ev.push(json!({ "t": "learned", "mon": id, "move": mvk, "text": format!("{name} learned {mname}!") }));
        } else if !m.moves.iter().any(|x| x.0 == mvk) {
            asks.push((id, mvk.clone()));
            ev.push(json!({ "t": "learn_ask", "mon": id, "move": mvk, "text": format!("{name} wants to learn {mname}, but it already knows four moves.") }));
        }
    }
    save.learn.extend(asks);
    evolve_by_level(save, id, now, ev);
}

/// Evolves a Pokémon that has reached its level (or is friendly enough), at the right time of day.
fn evolve_by_level(save: &mut Save, id: u64, now: i64, ev: &mut Vec<Value>) {
    let Some(m) = save.mon(id) else { return };
    let night = is_night(now);
    let into = m.data().evolves.iter().find(|e| {
        let time_ok = e.time.is_empty() || (e.time == "night") == night;
        time_ok && ((e.kind == "level" && m.level >= e.level) || (e.kind == "friend" && m.friend >= 160))
    });
    if let Some(e) = into.cloned() {
        evolve(save, id, &e.into, now, ev);
    }
}

fn evolve(save: &mut Save, id: u64, into: &str, _now: i64, ev: &mut Vec<Value>) {
    let Some(new_sp) = species(into) else { return };
    let Some(m) = save.mon_mut(id) else { return };
    let from = m.data().name.clone();
    let old_max = m.max_hp();
    m.sp = into.to_string();
    m.hp = (m.hp + m.max_hp().saturating_sub(old_max)).min(m.max_hp());
    let lv = m.level;
    let mut new_moves = vec![];
    for (l, mvk) in &new_sp.learn {
        if *l == lv && mv(mvk).is_some() && !m.moves.iter().any(|x| &x.0 == mvk) {
            new_moves.push(mvk.clone());
        }
    }
    ev.push(json!({ "t": "evolve", "mon": id, "from": from, "into": into, "id": new_sp.id, "text": format!("Congratulations! Your {from} evolved into {}!", new_sp.name) }));
    for mvk in new_moves {
        let m = save.mon_mut(id).expect("still here");
        let mname = mv(&mvk).map(|x| x.name.clone()).unwrap_or_default();
        if m.moves.len() < 4 {
            let pp = mv(&mvk).map_or(10, |x| x.pp);
            m.moves.push((mvk.clone(), pp));
            ev.push(json!({ "t": "learned", "mon": id, "move": mvk, "text": format!("{} learned {mname}!", new_sp.name) }));
        } else {
            save.learn.push((id, mvk.clone()));
            ev.push(json!({ "t": "learn_ask", "mon": id, "move": mvk, "text": format!("{} wants to learn {mname}, but it already knows four moves.", new_sp.name) }));
        }
    }
    save.caught.insert(into.to_string());
    save.seen.insert(into.to_string());
}

// ---------------------------------------------------------------- outside battles

/// A new character, or a changed look or name.
pub fn set_character(save: &mut Save, look: &str, name: &str, now: i64) -> Result<(), String> {
    if !LOOKS.contains(&look) {
        return Err("Choose a character.".into());
    }
    let name: String = name.chars().filter(|c| !c.is_control()).collect::<String>().split_whitespace().collect::<Vec<_>>().join(" ");
    let n = name.chars().count();
    if !(2..=16).contains(&n) {
        return Err("Your trainer name needs 2 to 16 letters.".into());
    }
    save.look = look.into();
    save.name = name;
    if save.started == 0 {
        save.started = now;
        save.map = HOME.0.into();
        save.x = HOME.1;
        save.y = HOME.2 + 2;
        save.dir = "down".into();
        save.money = 3000;
    }
    Ok(())
}

pub fn choose_starter(save: &mut Save, sp: &str, now: i64, rng: &mut Rng) -> Out {
    if save.look.is_empty() {
        return Err("Choose your character first.".into());
    }
    if !save.starter.is_empty() {
        return Err("You already have a partner.".into());
    }
    if !DATA.starters.iter().any(|s| s == sp) {
        return Err("Choose one of the three.".into());
    }
    let mut m = Mon::new(sp, 5, false, rng);
    m.caught = now;
    m.ball = "poke-ball".into();
    m.area = "village".into();
    m.friend = 120;
    let name = m.data().name.clone();
    save.add_mon(m);
    save.starter = sp.into();
    save.seen.insert(sp.into());
    save.caught.insert(sp.into());
    *save.items.entry("poke-ball".into()).or_default() += 5;
    *save.items.entry("potion".into()).or_default() += 3;
    Ok(vec![json!({ "t": "text", "text": format!("{name} joined your team!") })])
}

/// Buying at the Pokémart. Coins only: nothing here costs real money.
pub fn buy(save: &mut Save, item: &str, qty: u32) -> Out {
    let (_, name, price) = *ITEMS.iter().find(|i| i.0 == item).ok_or("That isn't sold here.")?;
    if !(1..=99).contains(&qty) {
        return Err("Buy 1 to 99 at a time.".into());
    }
    let cost = u64::from(price) * u64::from(qty);
    if cost > save.money {
        return Err("You don't have enough coins.".into());
    }
    let have = save.items.get(item).copied().unwrap_or(0);
    if have + qty > 999 {
        return Err("Your bag can't hold that many.".into());
    }
    save.money -= cost;
    save.items.insert(item.into(), have + qty);
    Ok(vec![json!({ "t": "text", "text": format!("You bought {qty} × {name}.") })])
}

/// An item from the bag on a Pokémon, outside a battle: healing, or an evolution stone.
pub fn use_item(save: &mut Save, item: &str, id: u64, now: i64) -> Out {
    if save.battle.is_some() {
        return Err("Finish the battle first.".into());
    }
    if save.items.get(item).copied().unwrap_or(0) == 0 {
        return Err(format!("You don't have a {}.", item_name(item)));
    }
    let m = save.mon_mut(id).ok_or("That Pokémon isn't yours.")?;
    if item.ends_with("-stone") {
        let e = m.data().evolves.iter().find(|e| e.kind == "item" && e.item == item).cloned();
        let Some(e) = e else {
            return Err(format!("It won't have any effect on {}.", m.data().name));
        };
        take_item(save, item)?;
        let mut ev = vec![];
        evolve(save, id, &e.into, now, &mut ev);
        return Ok(ev);
    }
    let text = use_on(m, item)?;
    take_item(save, item)?;
    Ok(vec![json!({ "t": "text", "text": text })])
}

/// The answer to "wants to learn": forget one of the four (0–3), or keep them all (None).
pub fn answer_learn(save: &mut Save, id: u64, mvk: &str, forget: Option<usize>) -> Out {
    let i = save.learn.iter().position(|x| x.0 == id && x.1 == mvk).ok_or("There's nothing to learn.")?;
    save.learn.remove(i);
    let m = save.mon_mut(id).ok_or("That Pokémon isn't yours.")?;
    let name = m.data().name.clone();
    let new_name = mv(mvk).map(|x| x.name.clone()).unwrap_or_default();
    let Some(f) = forget else {
        return Ok(vec![json!({ "t": "text", "text": format!("{name} did not learn {new_name}.") })]);
    };
    let old = m.moves.get(f).ok_or("Choose a move to forget.")?.0.clone();
    let old_name = mv(&old).map(|x| x.name.clone()).unwrap_or_default();
    m.moves[f] = (mvk.to_string(), mv(mvk).map_or(10, |x| x.pp));
    Ok(vec![json!({ "t": "text", "text": format!("{name} forgot {old_name} and learned {new_name}!") })])
}

/// The team, in a new order or with Pokémon in and out of Storage: 1 to 6 of the trainer's own Pokémon.
pub fn set_party(save: &mut Save, ids: &[u64]) -> Result<(), String> {
    if save.battle.is_some() {
        return Err("Finish the battle first.".into());
    }
    if ids.is_empty() || ids.len() > 6 {
        return Err("Your team holds 1 to 6 Pokémon.".into());
    }
    let mut seen = BTreeSet::new();
    for id in ids {
        if save.mon(*id).is_none() || !seen.insert(*id) {
            return Err("That team isn't right.".into());
        }
    }
    save.party = ids.to_vec();
    Ok(())
}

pub fn heal_at_center(save: &mut Save) -> Out {
    if save.battle.is_some() {
        return Err("Finish the battle first.".into());
    }
    save.heal_all();
    Ok(vec![json!({ "t": "text", "text": "Your Pokémon are fighting fit!" })])
}

// ---------------------------------------------------------------- what the browser sees

fn mon_view(m: &Mon) -> Value {
    let s = m.data();
    let next = if m.level >= 100 { m.xp } else { xp_for(&s.growth, m.level + 1) };
    json!({
        "id": m.id, "sp": m.sp, "dex": s.id, "name": s.name, "shiny": m.shiny, "level": m.level, "hp": m.hp, "max": m.max_hp(),
        "status": m.status, "xp": m.xp, "xp_from": xp_for(&s.growth, m.level), "xp_next": next,
        "stats": [m.stat(0), m.stat(1), m.stat(2), m.stat(3), m.stat(4), m.stat(5)],
        "moves": m.moves.iter().map(|(k, pp)| { let d = mv(k); json!({ "key": k, "name": d.map(|x| x.name.clone()), "type": d.map(|x| x.kind.clone()), "pp": pp, "max": d.map_or(0, |x| x.pp), "power": d.map_or(0, |x| x.power), "cls": d.map(|x| x.cls.clone()) }) }).collect::<Vec<_>>(),
        "friend": m.friend, "ball": m.ball, "caught": m.caught, "area": m.area, "types": s.types,
    })
}

/// Everything the game screen needs about a trainer.
pub fn view(save: &Save, now: i64) -> Value {
    let party: Vec<Value> = save.party.iter().filter_map(|id| save.mon(*id)).map(mon_view).collect();
    let storage: Vec<Value> = save.mons.iter().filter(|m| !save.party.contains(&m.id)).map(mon_view).collect();
    let level = save.level();
    json!({
        "look": save.look, "name": save.name, "starter": save.starter, "intro": save.intro, "money": save.money,
        "level": level, "xp": save.xp, "xp_from": trainer_xp_for(level), "xp_next": trainer_xp_for(level + 1),
        "map": save.map, "x": save.x, "y": save.y, "dir": save.dir,
        "party": party, "storage": storage, "items": save.items, "seen": save.seen, "caught": save.caught, "shiny_caught": save.shiny_caught,
        "badges": save.badges.iter().map(|(k, at)| json!({ "key": k, "at": at })).collect::<Vec<_>>(),
        "battles": save.battles, "wins": save.wins, "catches": save.catches,
        "battle": save.battle.as_ref().map(battle_view),
        "learn": save.learn.iter().map(|(id, m)| json!({ "mon": id, "move": m })).collect::<Vec<_>>(),
        "night": is_night(now),
    })
}

fn battle_view(b: &Battle) -> Value {
    json!({ "wild": mon_view(&b.wild), "area": b.area, "tier": b.tier, "mine": b.mine, "must_switch": b.must_switch })
}

// ---------------------------------------------------------------- saving

pub fn migrate(c: &Connection) -> rusqlite::Result<()> {
    c.execute_batch(
        "CREATE TABLE IF NOT EXISTS wild_saves(
           member_id INTEGER PRIMARY KEY, data TEXT NOT NULL, caught INTEGER NOT NULL DEFAULT 0, level INTEGER NOT NULL DEFAULT 1,
           created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);",
    )
}

pub fn load(c: &Connection, member: i64) -> rusqlite::Result<Save> {
    let raw: Option<String> = c.query_row("SELECT data FROM wild_saves WHERE member_id=?1", [member], |r| r.get(0)).optional()?;
    Ok(raw.and_then(|r| serde_json::from_str(&r).ok()).unwrap_or_default())
}

pub fn store(c: &Connection, member: i64, save: &Save, now: i64) -> rusqlite::Result<()> {
    let data = serde_json::to_string(save).unwrap_or_default();
    c.execute(
        "INSERT INTO wild_saves(member_id, data, caught, level, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?5)
         ON CONFLICT(member_id) DO UPDATE SET data=excluded.data, caught=excluded.caught, level=excluded.level, updated_at=excluded.updated_at",
        params![member, data, save.caught.len() as i64, save.level(), now],
    )?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn trainer(rng: &mut Rng) -> Save {
        let mut s = Save::default();
        set_character(&mut s, "ash", "Red", 1).unwrap();
        choose_starter(&mut s, "charmander", 1, rng).unwrap();
        s
    }

    #[test]
    fn the_data_is_whole() {
        assert!(DATA.species.len() > 100);
        for r in &DATA.regions {
            for a in &r.areas {
                for w in &a.wild {
                    assert!(species(&w.p).is_some(), "{} in {}", w.p, a.id);
                }
            }
        }
        for s in DATA.species.values() {
            for (_, m) in &s.learn {
                assert!(mv(m).is_some(), "{m} of {}", s.name);
            }
        }
        assert_eq!(species("pikachu").unwrap().stats, [35, 55, 40, 50, 50, 90], "real base stats");
        assert_eq!(effectiveness("water", &["fire".into(), "rock".into()]), 4.0);
        assert_eq!(effectiveness("normal", &["ghost".into()]), 0.0);
    }

    #[test]
    fn the_owners_rarities() {
        let t = |s: &str| species(s).unwrap().tier.clone();
        assert_eq!(t("pidgey"), "common", "a first stage from Generation 1");
        assert_eq!(t("pikachu"), "common");
        assert_eq!(t("tauros"), "uncommon", "never evolves");
        assert_eq!(t("aron"), "uncommon", "a first stage from Generation 3");
        assert_eq!(t("metapod"), "rare", "a middle stage");
        assert_eq!(t("pichu"), "rare", "a baby");
        assert_eq!(t("celebi"), "ultra_rare");
        assert_eq!(species("celebi").unwrap().shiny_tier, "impossible");
        assert_eq!(species("pidgey").unwrap().shiny_tier, "rare", "shiny from Generations 1-2");
        assert_eq!(species("aron").unwrap().shiny_tier, "very_rare");
        assert_eq!(t("charizard"), "evolve", "a final stage comes from evolving");
    }

    #[test]
    fn encounters_follow_the_chances() {
        let meadow = area("meadow").unwrap();
        let mut rng = Rng::seeded(7);
        let mut tiers: HashMap<&str, u32> = HashMap::new();
        let mut shiny = 0;
        for _ in 0..20_000 {
            let (sp, sh, level, tier) = roll_encounter(meadow, false, &mut rng).unwrap();
            assert!((2..=5).contains(&level));
            assert!(!["oddish", "hoothoot"].contains(&sp.as_str()) || sh, "night Pokémon don't come out by day");
            *tiers.entry(tier).or_default() += 1;
            shiny += u32::from(sh);
        }
        // The owner's chances: Common 70%, Uncommon 22%, Rare 5%. The meadow has no Legendary, so Ultra Rare and
        // Impossible fall back to Very Rare (its shinies from Generation 3 on): 1% + 0.9% + 0.1%.
        assert!((13_600..14_400).contains(&tiers["common"]), "{tiers:?}");
        assert!((4_100..4_700).contains(&tiers["uncommon"]), "{tiers:?}");
        assert!((850..1_150).contains(&tiers["rare"]), "{tiers:?}");
        assert!((300..520).contains(&tiers["very_rare"]), "{tiers:?}");
        assert!(shiny > 0 && shiny < 1_000, "{shiny}");
        // Twice as many Pokémon in every area (the owner, 21 Nov 2026).
        for (id, n) in [("meadow", 30), ("forest", 28), ("glade", 14), ("lake", 28), ("shore", 14), ("cave", 28), ("depths", 16)] {
            assert_eq!(area(id).unwrap().wild.len(), n, "{id}");
        }
        // The glade's Celebi: Ultra Rare (0.9%), and a shiny Celebi Impossible (0.1%).
        let glade = area("glade").unwrap();
        let celebi = (0..50_000).filter(|_| roll_encounter(glade, false, &mut rng).unwrap().0 == "celebi").count();
        assert!((350..650).contains(&celebi), "{celebi}");
    }

    #[test]
    fn a_whole_adventure_on_the_server() {
        let mut rng = Rng::seeded(42);
        let mut s = trainer(&mut rng);
        assert_eq!(s.party.len(), 1);
        assert_eq!(s.mons[0].sp, "charmander");
        assert_eq!(s.mons[0].level, 5);
        assert!(choose_starter(&mut s, "squirtle", 1, &mut rng).is_err(), "one starter only");
        assert!(start_battle(&mut s, "cave", 1, &mut rng).unwrap_err().contains("Trainer Level 5"), "the cave opens later");
        let mut won = 0;
        let mut caught = 0;
        for t in 0..400 {
            if s.lead() != Some(s.party[0]) {
                heal_at_center(&mut s).unwrap();
            }
            start_battle(&mut s, "meadow", 1000 + t * 10, &mut rng).unwrap();
            let mut guard = 0;
            while s.battle.is_some() && guard < 200 {
                guard += 1;
                let b = s.battle.clone().unwrap();
                let action = if guard > 40 && !b.must_switch {
                    Action::Run
                } else if b.must_switch {
                    Action::Switch { mon: s.lead().unwrap() }
                } else if b.wild.hp * 3 < b.wild.max_hp() && s.items.get("poke-ball").copied().unwrap_or(0) > 0 {
                    Action::Catch { ball: "poke-ball".into() }
                } else {
                    let me = s.mons.iter().find(|m| m.id == b.mine).unwrap();
                    Action::Fight { slot: me.moves.iter().position(|m| m.1 > 0).unwrap_or(0) }
                };
                let ev = act(&mut s, action, 1000 + t * 10, &mut rng).unwrap();
                for e in &ev {
                    match e["result"].as_str() {
                        Some("won") => won += 1,
                        Some("caught") => caught += 1,
                        _ => {}
                    }
                }
            }
            assert!(s.battle.is_none(), "every battle ends");
            while let Some((id, m)) = s.learn.first().cloned() {
                answer_learn(&mut s, id, &m, Some(0)).unwrap();
            }
            if s.items.get("poke-ball").copied().unwrap_or(0) == 0 && s.money >= 2000 {
                buy(&mut s, "poke-ball", 10).unwrap();
            }
        }
        assert!(won > 50, "won {won}");
        assert!(caught > 5, "caught {caught}");
        assert!(s.badges.iter().any(|b| b.0 == "beginner"));
        assert!(s.level() >= 5, "trainer level {}", s.level());
        let lead = s.mons.iter().find(|m| m.id == s.party[0]).unwrap();
        assert!(lead.level > 15, "the starter grew: {}", lead.level);
        assert_eq!(lead.sp, "charmeleon", "and evolved at 16");
        assert!(lead.moves.len() <= 4);
        assert!(start_battle(&mut s, "cave", 9_000, &mut rng).is_ok(), "level 5 opens the cave");
    }

    #[test]
    fn catching_is_harder_at_full_health_and_for_rarer_pokemon() {
        let mut rng = Rng::seeded(3);
        let mut tries = |sp: &str, tier: &str, weaken: bool| -> u32 {
            let mut got = 0;
            for _ in 0..400 {
                let mut s = trainer(&mut rng);
                s.items.insert("poke-ball".into(), 5);
                let mut w = Mon::new(sp, 5, false, &mut rng);
                if weaken {
                    w.hp = 1;
                }
                s.battle = Some(Battle { wild: w, area: "meadow".into(), tier: tier.into(), mine: s.party[0], me: Side::default(), foe: Side::default(), fought: vec![s.party[0]], runs: 0, turn: 0, must_switch: false });
                let ev = act(&mut s, Action::Catch { ball: "poke-ball".into() }, 5, &mut rng).unwrap();
                got += u32::from(ev.iter().any(|e| e["t"] == "caught"));
            }
            got
        };
        let full = tries("pidgey", "common", false);
        let weak = tries("pidgey", "common", true);
        let rare = tries("pidgey", "rare", true);
        assert!(weak > full, "{weak} > {full}");
        assert!(weak > rare, "{weak} > {rare}");
        let legend = tries("suicune", "ultra_rare", true);
        assert!(legend < 30, "{legend}");
    }

    #[test]
    fn losing_every_battle_leaves_the_trainer_where_they_are() {
        let mut rng = Rng::seeded(5);
        let mut s = trainer(&mut rng);
        s.map = "valley".into();
        s.x = 12;
        s.y = 30;
        s.money = 1000;
        let me = s.party[0];
        s.mons[0].hp = 1;
        let mut w = Mon::new("entei", 40, false, &mut rng);
        w.moves = vec![("bite".into(), 25)];
        s.battle = Some(Battle { wild: w, area: "meadow".into(), tier: "ultra_rare".into(), mine: me, me: Side::default(), foe: Side::default(), fought: vec![me], runs: 0, turn: 0, must_switch: false });
        let ev = act(&mut s, Action::Fight { slot: 0 }, 5, &mut rng).unwrap();
        assert!(ev.iter().any(|e| e["result"] == "lost"), "{ev:?}");
        assert_eq!((s.map.as_str(), s.x, s.y), ("valley", 12, 30), "no jump back to the village");
        assert_eq!(s.mons[0].hp, 0, "still fainted: healing is at the Poké Center");
        assert_eq!(s.money, 900);
        assert!(start_battle(&mut s, "meadow", 10, &mut rng).unwrap_err().contains("Poké Center"), "no wild battles until healed");
        heal_at_center(&mut s).unwrap();
        assert!(start_battle(&mut s, "meadow", 20, &mut rng).is_ok());
    }

    #[test]
    fn the_master_ball_costs_more_and_catches_more() {
        let price = |k: &str| ITEMS.iter().find(|i| i.0 == k).unwrap().2;
        assert!(price("master-ball") > price("ultra-ball") && price("ultra-ball") > price("great-ball") && price("great-ball") > price("poke-ball"));
        assert!(ball_bonus("master-ball") > ball_bonus("ultra-ball"));
        let mut rng = Rng::seeded(11);
        let mut got = |ball: &str| -> u32 {
            let mut n = 0;
            for _ in 0..400 {
                let mut s = trainer(&mut rng);
                s.items.insert(ball.into(), 1);
                let w = Mon::new("lapras", 10, false, &mut rng);
                s.battle = Some(Battle { wild: w, area: "lake".into(), tier: "uncommon".into(), mine: s.party[0], me: Side::default(), foe: Side::default(), fought: vec![s.party[0]], runs: 0, turn: 0, must_switch: false });
                let ev = act(&mut s, Action::Catch { ball: ball.into() }, 5, &mut rng).unwrap();
                n += u32::from(ev.iter().any(|e| e["t"] == "caught"));
            }
            n
        };
        let (great, master) = (got("great-ball"), got("master-ball"));
        assert!(master > great + 40, "master {master} vs great {great}");
    }

    #[test]
    fn the_shop_and_the_bag() {
        let mut rng = Rng::seeded(9);
        let mut s = trainer(&mut rng);
        assert_eq!(s.money, 3000);
        buy(&mut s, "great-ball", 2).unwrap();
        assert_eq!(s.money, 1800);
        assert!(buy(&mut s, "ultra-ball", 5).is_err(), "not enough coins");
        assert!(buy(&mut s, "master-ball", 1).is_err(), "not sold");
        let id = s.party[0];
        s.mons[0].hp = 3;
        use_item(&mut s, "potion", id, 1).unwrap();
        assert_eq!(s.mons[0].hp, 23.min(s.mons[0].max_hp()));
        assert_eq!(s.items["potion"], 2);
        assert!(use_item(&mut s, "leaf-stone", id, 1).is_err(), "no stone in the bag");
        s.items.insert("leaf-stone".into(), 1);
        assert!(use_item(&mut s, "leaf-stone", id, 1).is_err(), "a Charmander doesn't use a Leaf Stone");
        assert!(set_party(&mut s, &[id, id]).is_err());
        assert!(set_party(&mut s, &[999]).is_err());
    }

    #[test]
    fn levels_and_names() {
        assert_eq!(trainer_level(0), 1);
        assert_eq!(trainer_level(100), 2);
        assert_eq!(trainer_level(999), 4);
        assert_eq!(trainer_level(1000), 5);
        assert_eq!(xp_for("medium", 10), 1000);
        assert_eq!(xp_for("medium_slow", 5), 135);
        let mut s = Save::default();
        assert!(set_character(&mut s, "pikachu", "Red", 1).is_err());
        assert!(set_character(&mut s, "ash", "R", 1).is_err());
        assert!(set_character(&mut s, "ash", "  Red   Trainer ", 1).is_ok());
        assert_eq!(s.name, "Red Trainer");
        assert!(is_night(0) == false, "8 AM in Manila");
        assert!(is_night(12 * 3600), "8 PM in Manila");
    }
}
