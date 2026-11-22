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

pub mod abilities;
pub mod engine;
pub mod pvp;
pub use engine::{effectiveness, Field, Foe, Side};
use engine::speed_of;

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
    /// "m" or "f" for a gender-only evolution (Gallade, Froslass, Vespiquen ...).
    #[serde(default)]
    pub gender: String,
}

/// A cosmetic form a Pokémon can be born with (Unown's letters, Vivillon's wings ...): its key, name and picture.
#[derive(Deserialize, Clone, Debug)]
pub struct Form {
    pub key: String,
    pub name: String,
    pub img: String,
}
fn genderless() -> i32 {
    -1
}

#[derive(Deserialize, Clone, Debug)]
pub struct Species {
    /// Its picture's number (a Mega has its own, 10033 on).
    pub id: u32,
    /// Its signature moves (release 18c, tools/wild_signatures.py): it always knows them from the level it learns them.
    #[serde(default)]
    pub sig: Vec<String>,
    /// The kind it evolves from ("" for the first of its line), and whether it is a baby (release 18h).
    #[serde(default)]
    pub from: String,
    #[serde(default)]
    pub baby: bool,
    /// The Pokédex number shown (a Mega shows its Pokémon's).
    #[serde(default)]
    pub num: u32,
    /// For a Mega Evolution or Primal Reversion, the Pokémon it comes from (release 12f).
    #[serde(default)]
    pub mega: String,
    /// Its generation (1 Kanto … 9 Paldea; a Mega its Pokémon's): which region it lives in.
    #[serde(default)]
    pub gen: u32,
    /// Eighths female (−1 genderless), whether the female looks different, the female form with its own stats
    /// (Meowstic ...), and its cosmetic forms (release 13b).
    #[serde(default = "genderless")]
    pub gender_rate: i32,
    #[serde(default)]
    pub gdiff: bool,
    /// Height in tenths of a metre.
    #[serde(default)]
    pub height: u32,
    #[serde(default)]
    pub female_form: String,
    #[serde(default)]
    pub forms: Vec<Form>,
    pub name: String,
    pub types: Vec<String>,
    /// HP, Attack, Defense, Sp. Atk, Sp. Def, Speed.
    pub stats: [u32; 6],
    pub catch: u32,
    pub exp: u32,
    pub growth: String,
    pub legend: bool,
    #[serde(default)]
    pub myth: bool,
    /// Its kind ("Bird Pokémon") and its Pokédex entry (release 16h: the secret places' stories tell them).
    #[serde(default)]
    pub genus: String,
    #[serde(default)]
    pub entry: String,
    #[serde(default)]
    pub shape: String,
    /// Weight in tenths of a kilogram (Low Kick, Heavy Slam …).
    #[serde(default)]
    pub weight: u32,
    /// Its key (filled in when the data loads).
    #[serde(default)]
    pub slug: String,
    /// Training points it gives when beaten (release 11g).
    #[serde(default)]
    pub ev: [u32; 6],
    pub evolves: Vec<Evo>,
    pub tier: String,
    pub shiny_tier: String,
    pub learn: Vec<(u32, String)>,
    /// Its kind's abilities by slot, and the hidden one (release 10e).
    #[serde(default)]
    pub abilities: Vec<String>,
    #[serde(default)]
    pub hidden: String,
}

#[derive(Deserialize, Clone, Debug)]
pub struct AbilityInfo {
    pub name: String,
    pub text: String,
}

#[derive(Deserialize, Clone, Debug)]
pub struct Move {
    /// Its key (filled in when the data loads).
    #[serde(default)]
    pub slug: String,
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
    /// Its shape (contact, punch, bite ...; release 18d, for the abilities that go by it).
    #[serde(default)]
    pub flags: std::collections::HashMap<String, u8>,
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
    #[serde(default)]
    pub hidden: bool,
    /// Every Pokémon of the place as likely as the others, whatever its rarity (Pinewood, 21 Nov 2026).
    #[serde(default)]
    pub tied: bool,
    /// The lowest rarity that turns up here (the owner's plan, 22 Nov 2026: Regions 6 and 7 Rare and up, Region 8 Epic
    /// and up); empty for every rarity.
    #[serde(default)]
    pub min_tier: String,
    /// A secret place (release 16h): Epic and rarer Pokémon more often (`secret_chances`).
    #[serde(default)]
    pub secret: bool,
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
    #[serde(default)]
    pub abilities: HashMap<String, AbilityInfo>,
    pub regions: Vec<Region>,
    pub starters: Vec<String>,
}

/// The game's data, as the browser gets it too (`GET /arcade/wild-adventures/data`).
pub const DATA_JSON: &str = include_str!("../data/wild.json");
pub static DATA: LazyLock<Data> = LazyLock::new(|| {
    let mut d: Data = serde_json::from_str(DATA_JSON).expect("data/wild.json");
    for (k, m) in d.moves.iter_mut() {
        m.slug.clone_from(k);
    }
    for (k, s) in d.species.iter_mut() {
        s.slug.clone_from(k);
    }
    d
});

// ---------------------------------------------------------------- the owner's rarity form (release 12e)
//
// The owner (21 Nov 2026): "I think there's a confusion with the rarity labels of the pokemon. Could you provide a form
// I can edit". Game Access › Pokémon Rarity sets any kind's rarity and its shiny's; the changes live in `wild_config`
// ('tier_overrides') and win over the data's, everywhere (encounters, labels, the Pokédex, trades, the lab).
static TIER_OVERRIDES: LazyLock<std::sync::RwLock<HashMap<String, (String, String)>>> = LazyLock::new(Default::default);
static TIER_REV: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
/// A kind's rarity now (the owner's, or the data's).
pub fn sp_tier(s: &Species) -> String {
    TIER_OVERRIDES.read().ok().and_then(|o| o.get(&s.slug).map(|x| x.0.clone())).unwrap_or_else(|| s.tier.clone())
}
/// Its shiny's rarity now.
pub fn sp_shiny_tier(s: &Species) -> String {
    TIER_OVERRIDES.read().ok().and_then(|o| o.get(&s.slug).map(|x| x.1.clone())).unwrap_or_else(|| s.shiny_tier.clone())
}
/// Bumped on every change, so browsers fetch the data again.
pub fn tier_rev() -> u64 {
    TIER_REV.load(std::sync::atomic::Ordering::Relaxed)
}
fn load_tier_overrides(c: &Connection) -> rusqlite::Result<()> {
    let raw: Option<String> = c.query_row("SELECT value FROM wild_config WHERE key='tier_overrides'", [], |r| r.get(0)).optional()?;
    if let Some(map) = raw.and_then(|s| serde_json::from_str::<HashMap<String, (String, String)>>(&s).ok()) {
        if let Ok(mut o) = TIER_OVERRIDES.write() {
            *o = map;
        }
    }
    let rev: Option<String> = c.query_row("SELECT value FROM wild_config WHERE key='tier_rev'", [], |r| r.get(0)).optional()?;
    TIER_REV.store(rev.and_then(|s| s.parse().ok()).unwrap_or(0), std::sync::atomic::Ordering::Relaxed);
    Ok(())
}
/// Sets rarities: (kind, rarity, shiny rarity); a kind set back to the data's own drops out of the overrides.
pub fn set_tiers(c: &Connection, changes: &[(String, String, String)]) -> Result<usize, String> {
    let ok = |t: &str| TIERS.iter().any(|x| x.0 == t);
    let mut map = TIER_OVERRIDES.read().map(|o| o.clone()).unwrap_or_default();
    let mut n = 0;
    for (slug, t, st) in changes {
        let s = species(slug).ok_or("One of those Pokémon wasn't found. Reload the page and try again.")?;
        if !ok(t) || !ok(st) {
            return Err("Choose one of the eight rarities.".into());
        }
        if *t == s.tier && *st == s.shiny_tier {
            map.remove(slug);
        } else {
            map.insert(slug.clone(), (t.clone(), st.clone()));
        }
        n += 1;
    }
    let rev = tier_rev() + 1;
    c.execute("INSERT INTO wild_config(key, value) VALUES ('tier_overrides', ?1) ON CONFLICT(key) DO UPDATE SET value=excluded.value", [serde_json::to_string(&map).unwrap_or_default()]).map_err(|e| e.to_string())?;
    c.execute("INSERT INTO wild_config(key, value) VALUES ('tier_rev', ?1) ON CONFLICT(key) DO UPDATE SET value=excluded.value", [rev.to_string()]).map_err(|e| e.to_string())?;
    if let Ok(mut o) = TIER_OVERRIDES.write() {
        *o = map;
    }
    TIER_REV.store(rev, std::sync::atomic::Ordering::Relaxed);
    Ok(n)
}
/// The game's data for browsers with the owner's rarities in it.
pub fn data_json() -> String {
    static BASE: LazyLock<Value> = LazyLock::new(|| serde_json::from_str(DATA_JSON).unwrap_or(Value::Null));
    static CACHE: LazyLock<std::sync::Mutex<(u64, String)>> = LazyLock::new(|| std::sync::Mutex::new((u64::MAX, String::new())));
    let rev = tier_rev();
    if let Ok(c) = CACHE.lock() {
        if c.0 == rev {
            return c.1.clone();
        }
    }
    let mut v = BASE.clone();
    if let (Ok(o), Some(sp)) = (TIER_OVERRIDES.read(), v.get_mut("species").and_then(|x| x.as_object_mut())) {
        for (slug, (t, st)) in o.iter() {
            if let Some(e) = sp.get_mut(slug) {
                e["tier"] = json!(t);
                e["shiny_tier"] = json!(st);
            }
        }
    }
    let out = serde_json::to_string(&v).unwrap_or_default();
    if let Ok(mut c) = CACHE.lock() {
        *c = (rev, out.clone());
    }
    out
}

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
/// The rarities, their names and their chances in thousandths (the owner's table, 21 Nov 2026: Common 50%, Uncommon 25%,
/// Rare 15%, Very Rare 5%, Ultra Rare 3%, Legendary / Mythical 1%, Shiny Legendary / Mythical 0.9%, Divine 0.1%). The
/// chance is for the rarity, not for one Pokémon: Pokémon of the same rarity in a place share it. Admins can change the
/// chances (`set_rarity`).
pub const TIERS: [(&str, &str, u32); 8] = [
    ("common", "Common", 500), ("uncommon", "Uncommon", 250), ("rare", "Rare", 150), ("very_rare", "Very Rare", 50),
    ("ultra_rare", "Ultra Rare", 30), ("legendary", "Epic", 10), ("shiny_legendary", "Celestial", 9),
    ("divine", "Divine", 1),
];
static RARITY: LazyLock<std::sync::RwLock<[u32; 8]>> = LazyLock::new(|| std::sync::RwLock::new(TIERS.map(|t| t.2)));
/// The chances in use (thousandths, in `TIERS` order).
pub fn rarity_chances() -> [u32; 8] {
    RARITY.read().map(|r| *r).unwrap_or(TIERS.map(|t| t.2))
}
pub fn tier_label(t: &str) -> &'static str {
    TIERS.iter().find(|x| x.0 == t).map_or("Common", |x| x.1)
}
/// Admins set the chances (thousandths that add up to 1,000); kept in `wild_config`.
pub fn set_rarity(c: &Connection, v: [u32; 8]) -> Result<(), String> {
    if v.iter().sum::<u32>() != 1000 {
        return Err("The chances must add up to 100%.".into());
    }
    c.execute("INSERT INTO wild_config(key, value) VALUES ('rarity', ?1) ON CONFLICT(key) DO UPDATE SET value=excluded.value", [serde_json::to_string(&v).unwrap_or_default()]).map_err(|e| e.to_string())?;
    if let Ok(mut r) = RARITY.write() {
        *r = v;
    }
    Ok(())
}
fn load_rarity(c: &Connection) -> rusqlite::Result<()> {
    let raw: Option<String> = c.query_row("SELECT value FROM wild_config WHERE key='rarity'", [], |r| r.get(0)).optional()?;
    if let Some(v) = raw.and_then(|s| serde_json::from_str::<[u32; 8]>(&s).ok()).filter(|v| v.iter().sum::<u32>() == 1000) {
        if let Ok(mut r) = RARITY.write() {
            *r = v;
        }
    }
    Ok(())
}

/// How much harder a catch is for each rarity (the owner: "capture chance should depend on ... Pokémon rarity").
/// Inside a rarity, a shiny turns up a twentieth as often as a plain Pokémon (shinies stay special even where they share
/// a rarity with plain ones).
const SHINY_SHARE: f64 = 0.05;

/// Catching (release 17a; the owner, 22 Nov 2026: "Revise the entire Poké Ball catch-rate system. Capture probability
/// must consider three factors: rarity, remaining HP, level"). The owner's tables: for each ball and rarity, the chance
/// in percent at full health, at half and at a quarter of it. Rows: Common, Uncommon, Rare, Super Rare (the game's
/// Ultra Rare, the rarity under Epic), Epic, Celestial, Divine. Every special ball (Quick, Timer, Dusk ...) and the
/// Heal, Friend and Luxury Balls start from the Poké Ball's row. The species' own catch rate no longer counts:
/// Legendary and Mythical Pokémon follow their rarity like every other (rule 11).
/// Release 17c (the owner, 22 Nov 2026, after testing: "Lower the catch rates of ALL Poké Balls"): the second tables.
const CATCH_TABLE: [(&str, [[f64; 3]; 7]); 4] = [
    ("master", [[95.0, 99.0, 100.0], [85.0, 95.0, 99.0], [65.0, 80.0, 90.0], [40.0, 60.0, 80.0], [20.0, 35.0, 55.0], [10.0, 20.0, 35.0], [3.0, 10.0, 20.0]]),
    ("ultra", [[75.0, 85.0, 95.0], [60.0, 75.0, 85.0], [40.0, 55.0, 70.0], [25.0, 40.0, 55.0], [10.0, 20.0, 35.0], [4.0, 10.0, 20.0], [1.0, 4.0, 10.0]]),
    ("great", [[55.0, 70.0, 85.0], [40.0, 55.0, 70.0], [25.0, 40.0, 55.0], [12.0, 25.0, 40.0], [5.0, 12.0, 22.0], [2.0, 5.0, 12.0], [0.5, 2.0, 5.0]]),
    ("poke", [[35.0, 50.0, 70.0], [25.0, 35.0, 50.0], [12.0, 22.0, 35.0], [5.0, 12.0, 22.0], [2.0, 5.0, 12.0], [0.5, 2.0, 5.0], [0.1, 0.5, 2.0]]),
];
/// Which table a ball uses.
fn ball_family(ball: &str) -> &'static str {
    match ball {
        "master-ball" => "master",
        "ultra-ball" => "ultra",
        "great-ball" => "great",
        _ => "poke",
    }
}
/// A rarity's row. Very Rare (between Rare and Super Rare; not in the owner's table) is halfway between the two (my call).
fn catch_row(family: &str, tier: &str) -> [f64; 3] {
    let t = CATCH_TABLE.iter().find(|x| x.0 == family).map_or(&CATCH_TABLE[3].1, |x| &x.1);
    match tier {
        "common" => t[0],
        "uncommon" => t[1],
        "rare" => t[2],
        "very_rare" => [0, 1, 2].map(|k: usize| (t[2][k] + t[3][k]) / 2.0),
        "ultra_rare" => t[3],
        "legendary" => t[4],
        "shiny_legendary" => t[5],
        _ => t[6],
    }
}
/// The table's chance (0..1) for the Pokémon's health now (`hp_part`, 0..1 of its HP), worked out rather than looked
/// up: straight lines between the owner's three points (full, half, a quarter); under a quarter it keeps rising gently,
/// by up to 40% of the half-to-quarter step at the last HP (rule 2, lower HP is easier; my call how much).
pub fn base_catch(family: &str, tier: &str, hp_part: f64) -> f64 {
    let [full, half, quarter] = catch_row(family, tier);
    let f = hp_part.clamp(0.0, 1.0);
    let pct = if f >= 0.5 {
        half + (full - half) * (f - 0.5) / 0.5
    } else if f >= 0.25 {
        quarter + (half - quarter) * (f - 0.25) / 0.25
    } else {
        quarter + (quarter - half) * 0.4 * (0.25 - f) / 0.25
    };
    (pct / 100.0).clamp(0.0, 1.0)
}
/// The owner's level multiplier: the higher the wild Pokémon's level, the harder (rule 1).
pub fn level_catch(level: u32) -> f64 {
    // Release 17c: the owner's second table.
    match level {
        0..=10 => 1.0,
        11..=20 => 0.85,
        21..=30 => 0.7,
        31..=40 => 0.6,
        41..=50 => 0.5,
        51..=60 => 0.4,
        61..=70 => 0.3,
        71..=80 => 0.25,
        81..=90 => 0.2,
        _ => 0.15,
    }
}
/// A bonus of `k` on a chance `p`, counted as `k` tries: 1 - (1 - p)^k. It never passes 100%, a small chance grows by
/// about k times, and a large one closes in on certain without reaching it.
fn boosted(p: f64, k: f64) -> f64 {
    if k <= 1.0 {
        p
    } else {
        1.0 - (1.0 - p).powf(k)
    }
}
/// The chance this throw catches (0..1), worked out afresh for every throw (rule 10) from the wild Pokémon's rarity, its
/// HP now and its level (rule 6): the table's chance × the level multiplier (the owner's example: Epic, Lv. 50, half its
/// HP, Master Ball: 80% × 0.6 = 48%). Only then the bonuses (rule 7): the special ball's own (Quick, Timer, Dusk, Net,
/// Dive, Nest, Repeat, Level; release 11e) and a Pokémon asleep or frozen (×2) or paralysed, burnt or poisoned (×1.5),
/// kept from before (my call). A special ball never beats a Master Ball thrown at the same Pokémon (rule 5); Super Rare
/// and rarer are never certain, even in a Master Ball (rule 4); never over 100% (rule 8).
pub fn catch_chance(save: &Save, b: &Battle, ball: &str, now: i64) -> Option<f64> {
    ball_bonus(ball)?;
    let w = &b.wild;
    let part = f64::from(w.hp) / f64::from(w.max_hp().max(1));
    let lvl = level_catch(w.level);
    let status = match w.status.as_str() {
        "slp" | "frz" => 2.0,
        "par" | "brn" | "psn" | "tox" => 1.5,
        _ => 1.0,
    };
    let family = ball_family(ball);
    let special = if family == "poke" { ball_mult(save, b, ball, now).unwrap_or(1.0) } else { 1.0 };
    let mut p = boosted(base_catch(family, &b.tier, part) * lvl, special * status);
    if family == "poke" {
        p = p.min(boosted(base_catch("master", &b.tier, part) * lvl, status));
    }
    if matches!(b.tier.as_str(), "ultra_rare" | "legendary" | "shiny_legendary" | "divine") {
        p = p.min(0.99);
    }
    Some(p.clamp(0.0, 1.0))
}

// ---------------------------------------------------------------- items and the shop

/// (key, name, price in coins). Coins are only for this game: there is nothing to buy with real money.
pub const ITEMS: [(&str, &str, u32); 42] = [
    ("poke-ball", "Poké Ball", 200),
    ("great-ball", "Great Ball", 600),
    ("ultra-ball", "Ultra Ball", 1200),
    ("master-ball", "Master Ball", 4500), // the owner, 22 Nov 2026 (was 2,500)
    // The special balls (release 11e, the compendium's table).
    ("quick-ball", "Quick Ball", 1000),
    ("timer-ball", "Timer Ball", 1000),
    ("dusk-ball", "Dusk Ball", 1000),
    ("net-ball", "Net Ball", 1000),
    ("dive-ball", "Dive Ball", 1000),
    ("nest-ball", "Nest Ball", 1000),
    ("repeat-ball", "Repeat Ball", 1000),
    ("level-ball", "Level Ball", 1200),
    ("heal-ball", "Heal Ball", 300),
    ("friend-ball", "Friend Ball", 600),
    ("luxury-ball", "Luxury Ball", 3000),
    // Training items (release 11g).
    ("ability-capsule", "Ability Capsule", 8000),
    ("everstone", "Everstone", 1500),
    ("adamant-mint", "Adamant Mint", 4000),
    ("jolly-mint", "Jolly Mint", 4000),
    ("modest-mint", "Modest Mint", 4000),
    ("timid-mint", "Timid Mint", 4000),
    ("bold-mint", "Bold Mint", 4000),
    ("calm-mint", "Calm Mint", 4000),
    ("serious-mint", "Serious Mint", 4000),
    ("potion", "Potion", 300),
    ("super-potion", "Super Potion", 700),
    ("hyper-potion", "Hyper Potion", 1500),
    ("full-restore", "Full Restore", 3000),
    // Cures for one status problem each, and PP (release 18a; the owner, 22 Nov 2026: "if a pokemon is poisoned,
    // antidote automatically appears").
    ("antidote", "Antidote", 200),
    ("paralyze-heal", "Paralyze Heal", 300),
    ("burn-heal", "Burn Heal", 300),
    ("ice-heal", "Ice Heal", 300),
    ("awakening", "Awakening", 300),
    ("full-heal", "Full Heal", 600),
    ("elixir", "Elixir", 1800),
    ("revive", "Revive", 1500),
    ("leaf-stone", "Leaf Stone", 2100),
    ("fire-stone", "Fire Stone", 2100),
    ("water-stone", "Water Stone", 2100),
    ("thunder-stone", "Thunder Stone", 2100),
    ("moon-stone", "Moon Stone", 2100),
    ("sun-stone", "Sun Stone", 2100),
];

fn item_name(key: &str) -> &'static str {
    ITEMS.iter().find(|i| i.0 == key).map(|i| i.1).or_else(|| RARE_ITEMS.iter().find(|i| i.0 == key).map(|i| i.1)).unwrap_or("Item")
}
fn ball_bonus(key: &str) -> Option<f64> {
    match key {
        // The Great, Ultra and Master Balls' strength is in their own rows of the catch table (release 17a).
        "poke-ball" | "heal-ball" | "friend-ball" | "luxury-ball" | "great-ball" | "ultra-ball" | "master-ball" => Some(1.0),
        "quick-ball" | "timer-ball" | "dusk-ball" | "net-ball" | "dive-ball" | "nest-ball" | "repeat-ball" | "level-ball" => Some(1.0),
        _ => None,
    }
}

/// A ball's multiplier in this battle (release 11e, the compendium's table): Quick 5× on the first turn, Timer up to
/// 4× as turns pass, Dusk 3× at night or underground, Net 3.5× on Water and Bug, Dive 3.5× by the water, Nest up to
/// 4× on low levels, Repeat 3.5× on a kind already caught, Level up to 8× when the trainer's Pokémon is higher.
pub fn ball_mult(save: &Save, b: &Battle, ball: &str, now: i64) -> Option<f64> {
    let w = &b.wild;
    let is = |t: &str| w.data().types.iter().any(|x| x == t);
    let mine = save.mon(b.mine).map_or(1, |m| m.level);
    let plain = ball_bonus(ball)?;
    Some(match ball {
        "quick-ball" => if b.turn <= 1 { 5.0 } else { 1.0 },
        "timer-ball" => (1.0 + f64::from(b.turn.saturating_sub(1)) * 1229.0 / 4096.0).min(4.0),
        "dusk-ball" => if is_night(now) || matches!(b.area.as_str(), "cave" | "depths") { 3.0 } else { 1.0 },
        "net-ball" => if is("water") || is("bug") { 3.5 } else { 1.0 },
        "dive-ball" => if matches!(b.area.as_str(), "lake" | "shore") { 3.5 } else { 1.0 },
        "nest-ball" => if w.level < 30 { (f64::from(41 - w.level) / 10.0).max(1.0) } else { 1.0 },
        "repeat-ball" => if save.caught.contains(&w.sp) { 3.5 } else { 1.0 },
        "level-ball" => if mine >= w.level * 4 { 8.0 } else if mine >= w.level * 2 { 4.0 } else if mine > w.level { 2.0 } else { 1.0 },
        _ => plain,
    })
}

/// Critical captures (release 11e): likelier the more kinds the trainer has caught; one shake, then caught or not.
pub fn critical_capture_mult(kinds: usize) -> f64 {
    let m = match kinds {
        0..=30 => 1229.0,
        31..=150 => 2048.0,
        151..=300 => 2867.0,
        301..=450 => 3277.0,
        451..=600 => 3686.0,
        _ => 4096.0,
    };
    m / 4096.0
}

/// Badges (the owner's achievements, 21 Nov 2026): (key, name, what earns it).
pub const BADGES: [(&str, &str, &str); 6] = [
    ("beginner", "Beginner Badge", "Your first capture"),
    ("collector", "Collector Badge", "10 Pokémon caught"),
    ("explorer", "Explorer Badge", "25 Pokémon caught"),
    ("rare_hunter", "Rare Hunter Badge", "Your first Rare (or rarer) capture"),
    ("veteran", "Battle Veteran Badge", "100 battles"),
    ("legend_trainer", "Legendary Trainer Badge", "Trainer Level 100"),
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
    /// Stat points from the Training Center (HP, Attack, Defense, Sp. Atk, Sp. Def, Speed).
    #[serde(default)]
    pub bonus: [u32; 6],
    /// At the Training Center: it can't battle or walk with the trainer.
    #[serde(default)]
    pub away: bool,
    /// Its nature (+10% to one stat, −10% to another). Pokémon from before release 10e get theirs from their number.
    #[serde(default)]
    pub nature: String,
    /// Which of its kind's abilities it has (by slot). Pokémon from before 10e get theirs from their number.
    #[serde(default)]
    pub aslot: Option<u8>,
    /// Items it found as a Buddy (release 10l).
    #[serde(default)]
    pub found: u32,
    /// Training points per stat (release 11g: 252 a stat, 510 in all), a Mint's nature, and an Everstone held.
    #[serde(default)]
    pub evs: [u32; 6],
    #[serde(default)]
    pub mint: String,
    #[serde(default)]
    pub everstone: bool,
    // ------------------------------------------------------------ who it is (release 13b; the owner, 22 Nov 2026:
    // "add in more unique identifiers ... even gender matters")
    /// "m", "f" or "" (genderless).
    #[serde(default)]
    pub gender: String,
    /// Height and weight, 0–255 each: 128 is ordinary; 0 is the smallest it can be (×0.8), 255 the biggest (×1.2).
    #[serde(default = "mid")]
    pub size: u8,
    #[serde(default = "mid")]
    pub heft: u8,
    /// Its personality (an index into `PERSONALITIES`): the title it goes by and how it moves in battle.
    #[serde(default)]
    pub pers: u8,
    /// It has its kind's hidden ability (1 wild Pokémon in 150).
    #[serde(default)]
    pub ha: bool,
    /// Its cosmetic form (Unown's letter, Vivillon's wings ...), "" for none.
    #[serde(default)]
    pub form: String,
    /// The trainer who first caught it, the level it was met at (0 unknown) and its nickname.
    #[serde(default)]
    pub ot: String,
    #[serde(default)]
    pub met: u32,
    #[serde(default)]
    pub nick: String,
    /// Its DNA (release 13d; the owner, 22 Nov 2026: "a unique dna for each pokemon ... each unique animation must be
    /// birthed from each unique dna"): 128 bits, 32 hex digits, fixed at birth and kept through evolution and trades.
    /// Every gene of its battle animations is read from it (static/wild-fx.js).
    #[serde(default)]
    pub dna: String,
    /// Its parents, for a Pokémon hatched from an egg (release 18h): "Pikachu ♂ & Pikachu ♀".
    #[serde(default)]
    pub parents: String,
    /// In a trainer battle: its trainer's name, so every line reads "Hayme's Pikachu" for both (release 10h).
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub tag: String,
}

/// Experience a Pokémon needs from one level to the next, the same for every Pokémon. The owner's table of 21 Nov 2026
/// (100 at Lv. 1 to 250 at Lv. 10 … 7,000–9,000 at 91–99), raised by half the same day (release 10f: "increase level up
/// requirement per stage"): 150 at Lv. 1 to 375 at Lv. 10, 450–750 for 11–20, … 10,500–13,500 for 91–99. Lv. 100 is the top.
const MON_BANDS: [(u32, u32, u64, u64); 10] = [
    (1, 10, 150, 375), (11, 20, 450, 750), (21, 30, 900, 1350), (31, 40, 1500, 2100), (41, 50, 2250, 3000),
    (51, 60, 3150, 4200), (61, 70, 4500, 5700), (71, 80, 6000, 7500), (81, 90, 7800, 9750), (91, 99, 10500, 13500),
];
/// The same for the trainer: the owner's table (100–500 for Lv. 1–10 … 12,100–15,000 for 91–99), raised by half.
const TRAINER_BANDS: [(u32, u32, u64, u64); 10] = [
    (1, 10, 150, 750), (11, 20, 900, 1800), (21, 30, 1950, 3000), (31, 40, 3150, 4500), (41, 50, 4650, 6000),
    (51, 60, 6150, 8250), (61, 70, 8400, 10500), (71, 80, 10650, 13500), (81, 90, 13650, 18000), (91, 99, 18150, 22500),
];
/// The tables of release 10a–10e, only to carry saves over to the new ones (keeping each level and its share).
const MON_BANDS_V2: [(u32, u32, u64, u64); 10] = [
    (1, 10, 100, 250), (11, 20, 300, 500), (21, 30, 600, 900), (31, 40, 1000, 1400), (41, 50, 1500, 2000),
    (51, 60, 2100, 2800), (61, 70, 3000, 3800), (71, 80, 4000, 5000), (81, 90, 5200, 6500), (91, 99, 7000, 9000),
];
const TRAINER_BANDS_V2: [(u32, u32, u64, u64); 10] = [
    (1, 10, 100, 500), (11, 20, 600, 1200), (21, 30, 1300, 2000), (31, 40, 2100, 3000), (41, 50, 3100, 4000),
    (51, 60, 4100, 5500), (61, 70, 5600, 7000), (71, 80, 7100, 9000), (81, 90, 9100, 12000), (91, 99, 12100, 15000),
];
/// Every gain of experience, Pokémon and trainer, is 60% of the owner's first tables (release 10f: "Decrease
/// percentage of gains on all").
pub const GAIN: f64 = 0.6;
/// Experience from `level` to the next, on a table of bands (straight lines inside each band, to the nearest 10).
fn band_need(bands: &[(u32, u32, u64, u64)], level: u32) -> u64 {
    let Some(&(lo, hi, a, b)) = bands.iter().find(|x| (x.0..=x.1).contains(&level)) else { return 0 };
    let v = a as f64 + (b as f64 - a as f64) * f64::from(level - lo) / f64::from((hi - lo).max(1));
    ((v / 10.0).round() * 10.0) as u64
}
fn totals(bands: &[(u32, u32, u64, u64)]) -> [u64; 101] {
    let mut out = [0u64; 101];
    for l in 1..100 {
        out[l + 1] = out[l] + band_need(bands, l as u32);
    }
    out
}
static MON_TOTAL: LazyLock<[u64; 101]> = LazyLock::new(|| totals(&MON_BANDS));
static TRAINER_TOTAL: LazyLock<[u64; 101]> = LazyLock::new(|| totals(&TRAINER_BANDS));
static MON_TOTAL_V2: LazyLock<[u64; 101]> = LazyLock::new(|| totals(&MON_BANDS_V2));
static TRAINER_TOTAL_V2: LazyLock<[u64; 101]> = LazyLock::new(|| totals(&TRAINER_BANDS_V2));

/// Experience to reach a level (the growth rate no longer matters: one curve for every Pokémon).
pub fn xp_for(_growth: &str, level: u32) -> u64 {
    MON_TOTAL[level.clamp(1, 100) as usize]
}
/// Experience from this level to the next.
pub fn mon_need(level: u32) -> u64 {
    band_need(&MON_BANDS, level)
}

/// The main games' curves, used before 21 Nov 2026: only to carry old saves over to the new curve.
fn old_xp_for(growth: &str, level: u32) -> u64 {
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
    /// The stat (0 HP .. 5 Speed) at this level, with this Pokémon's own strengths (IVs), its nature and its training.
    pub fn stat(&self, i: usize) -> u32 {
        let b = self.data().stats[i];
        // Training points: a quarter of them, as in the games (release 11g).
        let core = (2 * b + self.ivs[i] + self.evs[i] / 4) * self.level / 100;
        if i == 0 {
            core + self.level + 10 + self.bonus[i]
        } else {
            (f64::from(core + 5) * engine::nature_mult(self.eff_nature(), i)).floor() as u32 + self.bonus[i]
        }
    }
    /// The nature its stats follow: a Mint's, if it had one (release 11g).
    pub fn eff_nature(&self) -> &str {
        if self.mint.is_empty() { self.nature() } else { &self.mint }
    }
    pub fn nature(&self) -> &str {
        if self.nature.is_empty() {
            engine::NATURES[(engine::mix(self.id ^ 0x5eed) % 25) as usize].0
        } else {
            &self.nature
        }
    }
    /// Its ability ("" for a kind without one in the data). It keeps its slot when it evolves; one with its kind's
    /// hidden ability keeps that.
    pub fn ability(&self) -> &str {
        if self.ha && !self.data().hidden.is_empty() {
            return &self.data().hidden;
        }
        let list = &self.data().abilities;
        if list.is_empty() {
            return "";
        }
        let slot = self.aslot.map_or((engine::mix(self.id) % 2) as usize, usize::from);
        &list[slot % list.len()]
    }
    pub fn max_hp(&self) -> u32 {
        self.stat(0)
    }
    /// Its own height in tenths of a metre and weight in tenths of a kilogram (its kind's, ×0.8 to ×1.2).
    pub fn height(&self) -> u32 {
        scaled(self.data().height, self.size)
    }
    pub fn weight(&self) -> u32 {
        scaled(self.data().weight, self.heft).max(1)
    }
    /// The name it goes by: its nickname, or its kind's.
    pub fn call(&self) -> &str {
        if self.nick.is_empty() { &self.data().name } else { &self.nick }
    }
    /// Its characteristic, from its best hidden strength (as in the games).
    pub fn characteristic(&self) -> &'static str {
        characteristic(&self.ivs, self.id)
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
        let mut keep = known.split_off(known.len().saturating_sub(4));
        // Its signature moves, once it is the level to know them (release 18c), in place of its weakest others.
        for sig in &s.sig {
            let ready = s.learn.iter().any(|(lv, m)| m == sig && *lv <= level) && mv(sig).is_some();
            if !ready || keep.contains(sig) {
                continue;
            }
            if keep.len() < 4 {
                keep.push(sig.clone());
            } else if let Some(i) = (0..keep.len()).filter(|i| !s.sig.contains(&keep[*i])).min_by_key(|i| mv(&keep[*i]).map_or(0, |x| x.power)) {
                keep[i] = sig.clone();
            }
        }
        let moves = keep.into_iter().map(|m| { let pp = mv(&m).map_or(10, |x| x.pp); (m, pp) }).collect();
        let nature = engine::NATURES[rng.below(25) as usize].0.to_string();
        let aslot = Some(rng.below(s.abilities.len().max(1) as u32) as u8);
        let gender = roll_gender(s.gender_rate, rng.below(8)).to_string();
        // A female whose kind has a female form of its own (Meowstic ...) is that form.
        let sp = if gender == "f" && !s.female_form.is_empty() && species(&s.female_form).is_some() { s.female_form.clone() } else { sp.to_string() };
        let size = (rng.below(129) + rng.below(128)) as u8;
        let heft = (u32::from(size) / 2 + (rng.below(65) + rng.below(64))) as u8;
        let pers = rng.below(PERSONALITIES.len() as u32) as u8;
        let form = if s.forms.is_empty() { String::new() } else { s.forms[rng.below(s.forms.len() as u32) as usize].key.clone() };
        let dna = birth_dna(rng);
        let mut m = Mon { id: 0, sp, shiny, level, xp: xp_for(&s.growth, level), hp: 0, status: String::new(), sleep: 0, ivs, moves, friend: 70, ball: String::new(), caught: 0, area: String::new(), bonus: [0; 6], away: false, nature, aslot, found: 0, evs: [0; 6], mint: String::new(), everstone: false, tag: String::new(), gender, size, heft, pers, ha: false, form, ot: String::new(), met: level, nick: String::new(), dna, parents: String::new() };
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
    /// Every region open whatever the Trainer Level (the owner, 21 Nov 2026: "Allow me to enter all region so I can
    /// check"); set in Game Access › Open All Regions.
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub pass: bool,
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
    /// Evolutions waiting for the trainer's answer (the owner, 21 Nov 2026: "There should be no force evolution"):
    /// (Pokémon id, what it would become).
    #[serde(default)]
    pub evolutions: Vec<(u64, String)>,
    /// Pokémon staying at the trainer's house in Pinewood (release 10i; they are `away` while there).
    #[serde(default)]
    pub home: Vec<u64>,
    /// Extra room bought at the house (the owner, 22 Nov 2026): 0, 1 (+5, from Trainer Level 15) or 2 (+5 more, Level 30).
    #[serde(default)]
    pub home_rooms: u32,
    /// When the Pokémon at the house last healed (release 16b: they heal while they stay).
    #[serde(default)]
    pub home_at: i64,
    /// Trainer battles fought and won (release 10h).
    #[serde(default)]
    pub pvp_battles: u32,
    #[serde(default)]
    pub pvp_wins: u32,
    /// A wild Pokémon standing on the map, before the trainer engages it.
    #[serde(default)]
    pub pending: Option<Pending>,
    /// The Pokémon walking with the trainer (0: none), steps toward its next reward, and when steps last came in.
    #[serde(default)]
    pub buddy: u64,
    #[serde(default)]
    pub buddy_left: u32,
    #[serde(default)]
    pub walk_at: i64,
    #[serde(default)]
    pub steps: u64,
    /// Pokémon at the Training Center, and how many trainings have been collected (the first are free).
    #[serde(default)]
    pub daycare: Vec<Training>,
    #[serde(default)]
    pub trainings: u32,
    /// The Pokémon on the trainer's card (empty: their rarest five).
    #[serde(default)]
    pub favorites: Vec<u64>,
    /// The rare shelf's rotation and what this trainer bought from it.
    #[serde(default)]
    pub rare_rot: i64,
    #[serde(default)]
    pub rare_bought: BTreeMap<String, u32>,
    /// Notes waiting for the trainer (a trade finished while they were away).
    #[serde(default)]
    pub inbox: Vec<String>,
    /// Anti-farming: the Manila day, and how many of each kind were beaten or caught that day.
    #[serde(default)]
    pub farm_day: i64,
    #[serde(default)]
    pub farm: BTreeMap<String, u32>,
    /// Places discovered (for the discovery rewards), and Pokédex milestones reached.
    #[serde(default)]
    pub visited: BTreeSet<String>,
    #[serde(default)]
    pub milestones: BTreeSet<usize>,
    /// Steps walked with a Buddy (for the walking rewards).
    #[serde(default)]
    pub buddy_steps: u64,
    /// The starter Pokémon's number (filled in the first time it's needed), and Pokémon sent to the lab.
    #[serde(default)]
    pub starter_id: u64,
    #[serde(default)]
    pub transferred: u32,
    /// Steps walked since a party Pokémon got a burn, poison or paralysis (they wear off at `AIL_STEPS`).
    #[serde(default)]
    pub ail_steps: u32,
    /// The Buddy's finds (release 10l): the last report, and today's count (Manila day).
    #[serde(default)]
    pub forage_at: i64,
    #[serde(default)]
    pub find_day: i64,
    #[serde(default)]
    pub finds_today: u32,
    /// The save's format: 2 from the new experience curves (21 Nov 2026).
    #[serde(default)]
    pub v: u32,
    /// Which Verdant Valley the saved position is on: 2 is the big one (release 16e).
    #[serde(default)]
    pub valley_v: u32,
    /// Which Emberfall Highlands and Obsidian Cavern: 2 is the big ones (release 16f).
    #[serde(default)]
    pub highlands_v: u32,
    /// Which Azure Coast: 2 is the big one (release 16g).
    #[serde(default)]
    pub coast_v: u32,
    /// Which house each Pokémon at home stays at (release 17f: a house in each region).
    #[serde(default)]
    pub home_house: BTreeMap<u64, u32>,
    /// Trainers beaten at the secret places, and puzzles solved there (release 16h).
    #[serde(default)]
    pub beaten: BTreeSet<String>,
    #[serde(default)]
    pub flags: BTreeSet<String>,
    /// How many times each secret place's featured Pokémon has been caught (a new one is drawn each time).
    #[serde(default)]
    pub secret_round: BTreeMap<String, u32>,
    /// Riding a Pokémon across water or lava (release 18g): "surf:ID" or "lava:ID", "" on foot.
    #[serde(default)]
    pub riding: String,
    /// The day each blockade trainer was last beaten (release 18g: a rematch once a day).
    #[serde(default)]
    pub rematch: BTreeMap<String, i64>,
    /// Breeding (release 18h): when the pair now at each house came together (the egg is ready an hour later).
    #[serde(default)]
    pub breed: BTreeMap<u32, i64>,
    /// When the position was last saved (release 18j: walking speed is checked), and until when a jump is allowed
    /// (a house tunnel just used).
    #[serde(default)]
    pub pos_at: i64,
    /// Counts every change (release 18j): the game keeps the newest save when answers arrive out of order.
    #[serde(default)]
    pub rev: u64,
    #[serde(default)]
    pub jump_until: i64,
    /// The houses this trainer owns, as last read (for the house tunnel; filled by the web side).
    #[serde(skip)]
    pub houses_owned: Vec<u32>,
}

/// The trainer's level from their experience (the owner's table). Trainer Level measures the whole adventure;
/// a Pokémon's level measures that Pokémon's strength.
pub fn trainer_level(xp: u64) -> u32 {
    let mut n = 1u32;
    while n < 100 && TRAINER_TOTAL[n as usize + 1] <= xp {
        n += 1;
    }
    n
}
pub fn trainer_xp_for(level: u32) -> u64 {
    TRAINER_TOTAL[level.clamp(1, 100) as usize]
}
/// Before 21 Nov 2026: level n at 50·n·(n−1). Only to carry old saves over.
fn old_trainer_xp_for(level: u32) -> u64 {
    50 * u64::from(level) * u64::from(level.saturating_sub(1))
}

/// The trainer's rank (the owner's table).
pub fn rank(level: u32) -> &'static str {
    match level {
        0..=10 => "Beginner",
        11..=20 => "Rising Trainer",
        21..=30 => "Skilled Trainer",
        31..=40 => "Advanced Trainer",
        41..=50 => "Expert Trainer",
        51..=60 => "Veteran Trainer",
        61..=70 => "Master Trainer",
        71..=80 => "Elite Trainer",
        81..=90 => "Champion Class",
        _ => "Legendary Trainer",
    }
}

/// What each Trainer Level brings (the owner's list): (level, name, what it opens, whether it's in the game yet).
pub const LEVEL_REWARDS: [(u32, &str, &str, bool); 8] = [
    (5, "Beginner Explorer", "Emberstone Cave and trading open.", true),
    (10, "Rising Trainer", "More Storage (150 Pokémon instead of 60) and Emberstone Depths.", true),
    (20, "Skilled Trainer", "The advanced Training Center: a 4th training place and 48-hour training.", true),
    (30, "Expert Trainer", "Rare Pokémon encounter zones.", false),
    (40, "Veteran Trainer", "Special trainer cosmetics.", false),
    (50, "Master Trainer", "Advanced regional challenges.", false),
    (75, "Elite Trainer", "Exclusive exploration areas.", false),
    (100, "Legendary Trainer", "An exclusive title, badge and profile frame.", true),
];

/// Pokémon a trainer can keep in Storage: 60, then 150 from Trainer Level 10.
pub fn storage_cap(trainer_level: u32) -> usize {
    if trainer_level >= 10 { 150 } else { 60 }
}

// ---------------------------------------------------------------- experience from wild Pokémon (the owner's table)

/// Region 1's experience for beating a wild Pokémon, by its level: the middle of each of the owner's ranges
/// (Lv. 2–5: 20–40, Lv. 3–8: 35–65, … Lv. 80–100: 1,200–1,800). Its rarity then places it within the range.
const WILD_XP: [(f64, f64); 13] = [
    (3.5, 30.0), (5.5, 50.0), (9.0, 80.0), (13.0, 115.0), (18.5, 160.0), (24.0, 215.0), (30.5, 275.0),
    (37.0, 350.0), (45.0, 440.0), (54.0, 565.0), (62.5, 725.0), (75.0, 1025.0), (90.0, 1500.0),
];
fn wild_base(level: u32) -> f64 {
    let l = f64::from(level);
    if l <= WILD_XP[0].0 {
        return (WILD_XP[0].1 * l / WILD_XP[0].0).max(20.0);
    }
    for w in WILD_XP.windows(2) {
        let ((l0, x0), (l1, x1)) = (w[0], w[1]);
        if l <= l1 {
            return x0 + (x1 - x0) * (l - l0) / (l1 - l0);
        }
    }
    1500.0 + (l - 90.0) * 30.0
}
fn rarity_xp(tier: &str) -> f64 {
    match tier {
        "common" => 0.8,
        "uncommon" => 0.95,
        "rare" => 1.1,
        "very_rare" => 1.2,
        "ultra_rare" => 1.3,
        "legendary" => 1.4,
        "shiny_legendary" => 1.45,
        "divine" => 1.5,
        _ => 1.0,
    }
}
/// Each region after the first gives 15% more than the one before it.
fn region_xp(area_id: &str) -> f64 {
    let i = DATA.regions.iter().position(|r| r.areas.iter().any(|a| a.id == area_id)).unwrap_or(0);
    1.0 + 0.15 * i as f64
}
/// Experience for beating one wild Pokémon: its level, its rarity and its region.
pub fn wild_xp(level: u32, tier: &str, area_id: &str) -> u64 {
    (wild_base(level) * rarity_xp(tier) * region_xp(area_id) * GAIN).round().max(1.0) as u64
}
/// Much less for beating a Pokémon far below your own (level gap protection).
fn gap_factor(mine: u32, theirs: u32) -> f64 {
    let gap = i64::from(mine) - i64::from(theirs);
    if gap <= 5 { 1.0 } else { (1.0 - 0.12 * (gap - 5) as f64).max(0.1) }
}
// ---------------------------------------------------------------- levels that make sense (release 18h)
//
// The owner, 22 Nov 2026: "i just caught a rayquaza that is level 26 that should never happen, it should be level 50
// minimum same logic applies for all. dragonite that is level 20 below cant appear because in evolution, it doesnt
// occur at level 20." The lowest level each kind can be met at: Legendary and Mythical Pokémon 50; a kind that evolves
// by level, the level it evolves at (and never under the kind before it); one that evolves by a stone, friendship or a
// trade, ten more than the kind before it and at least 16; babies and first stages any level.

static MIN_LEVELS: LazyLock<HashMap<String, u32>> = LazyLock::new(|| {
    let mut out = HashMap::new();
    for k in DATA.species.keys() {
        min_level_of(k, &mut out, 0);
    }
    out
});
fn min_level_of(k: &str, memo: &mut HashMap<String, u32>, depth: u32) -> u32 {
    if let Some(v) = memo.get(k) {
        return *v;
    }
    let Some(s) = species(k) else { return 1 };
    let v = if s.legend || s.myth {
        50
    } else if !s.mega.is_empty() && depth < 8 {
        min_level_of(&s.mega.clone(), memo, depth + 1)
    } else if s.from.is_empty() || depth >= 8 {
        1
    } else {
        let pre = species(&s.from);
        let before = min_level_of(&s.from.clone(), memo, depth + 1);
        let e = pre.and_then(|p| p.evolves.iter().find(|e| e.into == k));
        match e {
            Some(e) if e.kind == "level" && e.level > 0 => e.level.max(before),
            _ if pre.is_some_and(|p| p.baby) => before,
            _ => (before + 10).max(16),
        }
    };
    memo.insert(k.to_string(), v);
    v
}
/// The lowest level a kind can be met at.
pub fn min_level(sp: &str) -> u32 {
    MIN_LEVELS.get(sp).copied().unwrap_or(1)
}
/// A level the kind can really be at: under its lowest, its lowest (and a little above).
pub fn legal_level(sp: &str, level: u32, rng: &mut Rng) -> u32 {
    let m = min_level(sp);
    if level >= m { level } else { (m + rng.below(3)).min(100) }
}
/// A wild Pokémon at a level it can be (release 18h). A rare find (Ultra Rare and rarer, every Legendary and Mythical
/// Pokémon) keeps its kind and is raised to its lowest level; an everyday one a few levels short is raised, one far
/// short is met as the kind of its line that can be that level (its rarity follows).
pub fn legal_wild<'a>(sp: &str, level: u32, shiny: bool, tier: &'a str, rng: &mut Rng) -> (String, u32, &'a str) {
    let rare = matches!(tier, "ultra_rare" | "legendary" | "shiny_legendary" | "divine") || species(sp).is_some_and(|s| s.legend || s.myth);
    if rare {
        return (sp.to_string(), legal_level(sp, level, rng), tier);
    }
    let (k, l) = legal_trainer_mon(sp, level);
    if k == sp {
        return (k, l, tier);
    }
    let t = species(&k).map_or(tier, |s| tier_key(&if shiny { sp_shiny_tier(s) } else { sp_tier(s) }));
    (k, l, t)
}

/// A trainer's Pokémon at a level it can be: a few levels short, raised; far short, the kind it was before.
pub fn legal_trainer_mon(sp: &str, level: u32) -> (String, u32) {
    let mut k = sp.to_string();
    for _ in 0..4 {
        let m = min_level(&k);
        if level >= m {
            return (k, level);
        }
        if m - level <= 6 {
            return (k, m);
        }
        match species(&k).map(|s| s.from.clone()).filter(|f| !f.is_empty()) {
            Some(f) => k = f,
            None => return (k, m),
        }
    }
    let m = min_level(&k);
    (k, level.max(m))
}

/// The game's day (Manila time).
pub fn game_day(now: i64) -> i64 {
    (now + 8 * 3600).div_euclid(86_400)
}
/// Beating the same kind again and again in one day gives less and less (anti-farming).
fn farm_factor(save: &mut Save, sp: &str, now: i64) -> f64 {
    let day = (now + 8 * 3600).div_euclid(86_400);
    if save.farm_day != day {
        save.farm_day = day;
        save.farm.clear();
    }
    let n = save.farm.entry(sp.to_string()).or_default();
    *n += 1;
    match *n {
        0..=10 => 1.0,
        11..=25 => 0.6,
        26..=50 => 0.3,
        _ => 0.1,
    }
}

/// Experience for the battling Pokémon (100%) and, by EXP Share, half for every other Pokémon on the team that can
/// fight; each with the level gap protection against the beaten Pokémon's level.
fn share_xp(save: &mut Save, battler: u64, base: u64, foe_level: u32, now: i64, rng: &mut Rng, ev: &mut Vec<Value>) {
    // EXP Share (the owner, 21 Nov 2026): the battler gets it all; half of it is divided among the rest of the team
    // ("The 50% xp that non battling pokemon gain should be divided. Not 50% xp per each").
    let others: Vec<u64> = save.party.iter().copied().filter(|id| *id != battler && save.mon(*id).is_some_and(|m| !m.fainted())).collect();
    let each = if others.is_empty() { 0.0 } else { 0.5 / others.len() as f64 };
    for (id, share) in std::iter::once((battler, 1.0)).chain(others.into_iter().map(|id| (id, each))) {
        let Some(m) = save.mon(id) else { continue };
        // A very loyal Pokémon learns a little faster (×1.2, the compendium's Affection).
        let bond = if m.friend >= 220 { 1.2 } else { 1.0 };
        let n = ((base as f64) * share * bond * gap_factor(m.level, foe_level)).round().max(1.0) as u64;
        gain_xp(save, id, n, now, rng, ev);
    }
}

/// Takes experience back from a Pokémon (the vault's team, to correct a mistake): its level follows the experience
/// down, never below Lv. 1; moves it learned stay. Returns (level, experience).
pub fn take_xp(save: &mut Save, id: u64, n: u64) -> Result<(u32, u64), String> {
    let m = save.mon_mut(id).ok_or("No such Pokémon.")?;
    m.xp = m.xp.saturating_sub(n);
    let l = level_for("", m.xp).max(1);
    if l < m.level {
        m.level = l;
    }
    m.hp = m.hp.min(m.max_hp());
    Ok((m.level, m.xp))
}

/// Trainer experience (the owner's list).
/// Trainer experience: the owner's list (10, 100, 15, 150, 100, 200, 500) at 60% (release 10f).
pub const TXP_DEFEAT_WILD: u64 = 6;
/// Trainer XP for beating a wild Pokémon, per level of it (the owner, 21 Nov 2026: more for stronger ones; at least
/// `TXP_DEFEAT_WILD`), and for walking: `TXP_WALK` every `TXP_WALK_STEPS` steps.
pub const TXP_PER_WILD_LEVEL: u64 = 3;
pub const TXP_WALK: u64 = 10;
pub const TXP_WALK_STEPS: u64 = 150;
pub const TXP_NEW_SPECIES: u64 = 60;
pub const TXP_DUPLICATE: u64 = 9;
pub const TXP_DEFEAT_TRAINER: u64 = 90;
pub const TXP_NEW_PLACE: u64 = 60;
pub const TXP_HIDDEN_PLACE: u64 = 120;
pub const TXP_DEX_MILESTONE: u64 = 300;
/// Pokédex milestones: species caught.
const DEX_MILESTONES: [usize; 9] = [10, 25, 50, 75, 100, 150, 200, 250, 300];

/// Where a new trainer starts: in front of Pinewood Village's Poké Center.
pub const HOME: (&str, i32, i32) = ("valley", 110, 119);
/// Release 16e: Verdant Valley grew to 176 × 150 and Pinewood Village moved as a whole by this much (static/wild-map.js
/// `VALLEY_SHIFT`); the old village block was x ≥ 18, y ≥ 37.
pub const VALLEY_SHIFT: (i32, i32) = (80, 74);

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
            ev.push(json!({ "t": "trainer_level", "level": after, "rank": rank(after), "text": format!("You reached Trainer Level {after}! ({})", rank(after)) }));
            for r in LEVEL_REWARDS.iter().filter(|r| r.0 > before && r.0 <= after) {
                ev.push(json!({ "t": "reward", "level": r.0, "text": format!("{}: {}", r.1, r.2) }));
            }
            if after >= 100 && !self.badges.iter().any(|b| b.0 == "legend_trainer") {
                self.badges.push(("legend_trainer".into(), 0));
            }
            for a in DATA.regions.iter().flat_map(|r| r.areas.iter()) {
                if a.unlock > before && a.unlock <= after {
                    ev.push(json!({ "t": "unlock", "area": a.id, "text": format!("{} is open to you now.", a.name) }));
                }
            }
        }
    }
    /// The team and the Buddy (who may come from Storage): the Pokémon walking with the trainer.
    fn walking_with(&self) -> Vec<u64> {
        let mut ids = self.party.clone();
        if self.buddy != 0 && !ids.contains(&self.buddy) && self.mon(self.buddy).is_some_and(|m| !m.away) {
            ids.push(self.buddy);
        }
        ids
    }
}

// ---------------------------------------------------------------- time of day

/// The game's own clock (the owner, 21 Nov 2026: a day lasts about an hour, night only 15 minutes): every hour, the
/// last 15 minutes are night. Night Pokémon and evolutions that need the night follow it; the Training Center keeps
/// real time.
pub const DAY_SECS: i64 = 3600;
/// The game's clock (release 18i; the owner, 22 Nov 2026: "i think its running too slow"; it was 45 minutes of day and
/// 15 of night every real hour): a game day is 24 real minutes, one real minute a game hour, one real second a game
/// minute. Night is 20:00 to 05:00. Outbreaks and the coast's tides keep their real-hour clock (`DAY_SECS`).
pub const GAME_DAY_SECS: i64 = 1440;
pub const NIGHT_FROM: i64 = 20;
pub const NIGHT_TO: i64 = 5;
/// The game's time of day: (hour, minute).
pub fn game_time(now: i64) -> (i64, i64) {
    let s = now.rem_euclid(GAME_DAY_SECS);
    (s / 60, s % 60)
}
pub fn is_night(now: i64) -> bool {
    let (h, _) = game_time(now);
    h >= NIGHT_FROM || h < NIGHT_TO
}

// ---------------------------------------------------------------- encounters

/// Who appears in an area: first a rarity by the owner's chances, then a Pokémon of that rarity from the area's list
/// (a shiny counts with its own rarity). A rarity the area has nobody for falls back to the next more common one.
/// Shinies are met half as often as their rarity's chance (release 17c, the owner, 22 Nov 2026: "Shiny is half of their
/// rarity chances. Shiny charm doubles the chance"): a rarity made of shinies (Divine; most of Very Rare) is met half as
/// often, its label unchanged; with the Shiny Charm, twice that, so back to the rarity's own chance.
pub const SHINY_RATE: f64 = 0.5;
pub fn roll_encounter(area: &Area, night: bool, rng: &mut Rng) -> Option<(String, bool, u32, &'static str)> {
    roll_encounter_with(area, night, 1.0, rng)
}

/// Kinds caught for the Shiny Charm (release 11f): shinies twice as likely after that.
pub const CHARM_KINDS: usize = 50;
pub fn has_charm(save: &Save) -> bool {
    save.caught.len() >= CHARM_KINDS
}

/// This game hour's mass outbreak (release 11f): one place, one of its everyday Pokémon, the same for every trainer.
/// (area id, species)
pub fn outbreak(now: i64) -> Option<(String, String)> {
    let hour = now.div_euclid(DAY_SECS);
    let areas: Vec<&Area> = DATA.regions.iter().flat_map(|r| r.areas.iter()).filter(|a| !a.tied && !a.hidden && !a.wild.is_empty()).collect();
    if areas.is_empty() {
        return None;
    }
    let mut rng = Rng::seeded(hour as u64 ^ 0x5EED_0B7E);
    let a = areas[rng.below(areas.len() as u32) as usize];
    // Release 18h: only kinds that can really be the place's levels (or a few short).
    let top = a.levels[1];
    let pool: Vec<&Wild> = a.wild.iter().filter(|w| w.time.is_empty() && min_level(&w.p) <= w.level.max(top) + 6 && species(&w.p).is_some_and(|s| matches!(tier_key(&sp_tier(s)), "common" | "uncommon" | "rare"))).collect();
    if pool.is_empty() {
        return None;
    }
    Some((a.id.clone(), pool[rng.below(pool.len() as u32) as usize].p.clone()))
}

/// An encounter with a shiny multiplier (the Shiny Charm doubles shiny chances).
pub fn roll_encounter_with(area: &Area, night: bool, shiny_mult: f64, rng: &mut Rng) -> Option<(String, bool, u32, &'static str)> {
    if area.tied {
        // Pinewood: one of its Pokémon, each as likely; a shiny as rarely as the Shiny Legendary / Mythical tier.
        let list: Vec<&Wild> = area.wild.iter().filter(|w| !((w.time == "day" && night) || (w.time == "night" && !night)) && species(&w.p).is_some()).collect();
        if list.is_empty() {
            return None;
        }
        let w = list[rng.below(list.len() as u32) as usize];
        let shiny = f64::from(rng.below(1000)) < f64::from(rarity_chances()[6]) * shiny_mult;
        let s = species(&w.p)?;
        let tier = tier_key(&if shiny { sp_shiny_tier(s) } else { sp_tier(s) });
        let level = if w.level > 0 { w.level } else { rng.range(area.levels[0], area.levels[1]) }.max(rarity_level(tier, region_index(&area.id), rng));
        return Some((w.p.clone(), shiny, level.max(1), tier));
    }
    let mut by_tier: HashMap<&str, Vec<(String, bool, f64, u32)>> = HashMap::new();
    for w in &area.wild {
        if (w.time == "day" && night) || (w.time == "night" && !night) {
            continue;
        }
        let Some(s) = species(&w.p) else { continue };
        // Each Pokémon of the place, plain under its rarity and shiny under its shiny rarity (only the rarities the
        // place has: Rare and up in Regions 6 and 7, Epic and up in Region 8).
        let low = TIERS.iter().position(|t| t.0 == area.min_tier).unwrap_or(0);
        let ok = |t: &str| TIERS.iter().position(|x| x.0 == t).unwrap_or(0) >= low;
        let plain = tier_key(&sp_tier(s));
        if ok(plain) {
            by_tier.entry(plain).or_default().push((w.p.clone(), false, f64::from(w.w), w.level));
        }
        let shiny_t = tier_key(&sp_shiny_tier(s));
        if !ok(shiny_t) {
            continue;
        }
        by_tier.entry(shiny_t).or_default().push((w.p.clone(), true, f64::from(w.w) * SHINY_SHARE * shiny_mult, w.level));
    }
    if by_tier.is_empty() {
        return None;
    }
    // A rarity first. A place that has no Pokémon of some rarity shares that chance out among the rarities it has
    // (in proportion), so every roll is a real Pokémon of this place.
    let chances = if area.secret { secret_chances() } else { rarity_chances() };
    let shiny_part = |t: &str| {
        let l = &by_tier[t];
        let all: f64 = l.iter().map(|x| x.2).sum();
        if all > 0.0 { l.iter().filter(|x| x.1).map(|x| x.2).sum::<f64>() / all } else { 0.0 }
    };
    // The Shiny Charm (the owner's rules of 22 Nov 2026 make whole rarities shinies): those rarities grow by the charm.
    let have: Vec<(usize, u32)> = TIERS
        .iter()
        .enumerate()
        .filter(|(_, t)| by_tier.contains_key(t.0))
        .map(|(i, t)| (i, if (shiny_mult - 1.0).abs() > 1e-9 { (f64::from(chances[i]) * (1.0 + (shiny_mult - 1.0) * shiny_part(t.0))).round() as u32 } else { chances[i] }))
        .collect();
    let total: u32 = have.iter().map(|x| x.1).sum();
    let tier = if total == 0 {
        TIERS[have[0].0].0
    } else {
        let mut r = rng.below(total);
        let mut picked = have[0].0;
        for (i, c) in &have {
            if r < *c {
                picked = *i;
                break;
            }
            r -= c;
        }
        TIERS[picked].0
    };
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
    let level = if choice.3 > 0 { choice.3 } else { rng.range(area.levels[0], area.levels[1]) }.max(rarity_level(tier, region_index(&area.id), rng));
    Some((choice.0.clone(), choice.1, level.max(1), tier))
}

/// The lowest level a wild Pokémon of a rarity is met at (the owner, 22 Nov 2026): in Region 1 Common 1-3, Uncommon 3-5,
/// Rare 6-10, Very Rare 8-12 (between Rare and Ultra Rare; not in the owner's list), Ultra Rare 11-15, Epic 16-20,
/// Celestial 21-30, Divine 31 and up (31-35); each region after the first adds 1 to 3 levels more (Region 2: +1-3,
/// Region 3: +2-6 ...). The area's own levels still count when they are higher.
pub fn rarity_level(tier: &str, region: usize, rng: &mut Rng) -> u32 {
    let (lo, hi) = match tier {
        "common" => (1, 3),
        "uncommon" => (3, 5),
        "rare" => (6, 10),
        "very_rare" => (8, 12),
        "ultra_rare" => (11, 15),
        "legendary" => (16, 20),
        "shiny_legendary" => (21, 30),
        _ => (31, 35),
    };
    let r = region as u32;
    rng.range(lo, hi) + if r > 0 { rng.range(r, 3 * r) } else { 0 }
}
/// Which region an area is in (0 for the first).
pub fn region_index(area_id: &str) -> usize {
    DATA.regions.iter().position(|r| r.areas.iter().any(|a| a.id == area_id)).unwrap_or(0)
}

/// The kinds of ground and the types met on each (the owner, 22 Nov 2026: "biomes should only spawn matching pokemon
/// types"). The game says which ground a step was on (static/wild-map.js `biome`); every region has its own version
/// (scorched grass, charred clearings and hot springs in the highlands; dunes, palm groves and the reef on the coast).
pub const BIOMES: [(&str, &[&str]); 5] = [
    ("grass", &["grass", "flying", "ground"]),
    ("forest", &["bug", "fairy", "poison", "dragon", "psychic"]),
    ("water", &["water", "fairy", "electric", "ice"]),
    ("cave", &["fire", "rock", "steel", "dark", "ghost", "psychic"]),
    ("road", &["normal", "fighting"]),
];
pub fn biome_types(biome: &str) -> Option<&'static [&'static str]> {
    BIOMES.iter().find(|b| b.0 == biome).map(|b| b.1)
}
/// The region's own types, met twice as often on any ground where they belong (Region 2's fire and rock, Region 3's sea).
fn region_types(region: usize) -> &'static [&'static str] {
    match region {
        1 => &["fire", "rock", "ground", "fighting"],
        2 => &["water", "flying", "ice", "poison"],
        _ => &[],
    }
}
/// The wild list for one kind of ground in a place: every Pokémon of its region's places that are open as early as
/// this one or earlier (so a later place's Pokémon don't turn up sooner), whose type belongs on that ground. The place's
/// own Pokémon count double, so each place keeps its character; so do the region's own types. None when the ground is
/// unknown or nothing fits (the place's own list is used then).
pub fn biome_area(a: &Area, biome: &str) -> Option<Area> {
    let types = biome_types(biome)?;
    let region = DATA.regions.iter().find(|r| r.areas.iter().any(|x| x.id == a.id))?;
    let theme = region_types(region_index(&a.id));
    let mut seen: HashMap<(String, String), usize> = HashMap::new();
    let mut wild: Vec<Wild> = Vec::new();
    for other in region.areas.iter().filter(|x| x.unlock <= a.unlock && !x.tied && (!x.secret || x.id == a.id)) {
        for w in &other.wild {
            let Some(s) = species(&w.p) else { continue };
            if !s.types.iter().any(|t| types.contains(&t.as_str())) {
                continue;
            }
            let mut weight = w.w.max(1);
            if other.id == a.id {
                weight *= 2;
            }
            if s.types.iter().any(|t| theme.contains(&t.as_str())) {
                weight *= 2;
            }
            let key = (w.p.clone(), w.time.clone());
            match seen.get(&key) {
                Some(&i) => wild[i].w = wild[i].w.max(weight),
                None => {
                    seen.insert(key, wild.len());
                    wild.push(Wild { p: w.p.clone(), w: weight, time: w.time.clone(), level: if other.id == a.id { w.level } else { 0 } });
                }
            }
        }
    }
    if wild.is_empty() {
        return None;
    }
    let mut out = a.clone();
    out.wild = wild;
    Some(out)
}

fn tier_key(t: &str) -> &'static str {
    TIERS.iter().map(|x| x.0).find(|k| *k == t).unwrap_or("common")
}

// ---------------------------------------------------------------- battles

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
    /// The weather (release 10e).
    #[serde(default)]
    pub field: Field,
    /// A blockade trainer's battle (release 16h): their id. One on one: no catching, running or switching.
    #[serde(default)]
    pub npc: String,
    /// A secret place's featured Pokémon (release 16h): the place's id.
    #[serde(default)]
    pub legend: String,
    /// A trainer's Pokémon still to come, in the order they'd send them (release 18b; the owner, 22 Nov 2026: "make the
    /// enemy npc have 2/3/4/5 pokemons not just 1").
    #[serde(default)]
    pub bench: Vec<Mon>,
    /// The trainer's Pokémon that fainted.
    #[serde(default)]
    pub foe_down: u32,
    /// The trainer switched last turn (they don't switch twice running).
    #[serde(default)]
    pub foe_switched: bool,
}

impl Battle {
    /// Who the other side is, for the words on screen.
    pub fn foe_kind(&self) -> Foe {
        if self.npc.is_empty() { Foe::Wild } else { Foe::Trainer }
    }
}

/// How well one Pokémon can hit another: its best damaging move's power × type effectiveness × same-type bonus.
fn threat(user: &Mon, target: &Mon) -> f64 {
    let types = &target.data().types;
    user.moves.iter().filter_map(|(k, pp)| mv(k).filter(|m| *pp > 0 && m.power > 0)).map(|m| {
        let stab = if user.data().types.iter().any(|t| *t == m.kind) { 1.5 } else { 1.0 };
        f64::from(m.power.min(150)) * engine::effectiveness(&m.kind, types) * stab
    }).fold(0.0, f64::max)
}
/// A trainer's choice of who to send next: the one that hits hardest and is hit least, healthy ones first; their ace
/// (`ace`, the kind) is kept for last.
fn best_next(bench: &[Mon], against: &Mon, ace: &str) -> usize {
    let score = |m: &Mon| (threat(m, against) + 1.0) / (threat(against, m) + 20.0) * (0.5 + f64::from(m.hp) / f64::from(m.max_hp().max(1)));
    let others = bench.iter().any(|m| m.hp > 0 && m.sp != ace);
    (0..bench.len()).filter(|i| bench[*i].hp > 0 && (!others || bench[*i].sp != ace)).max_by(|a, b| score(&bench[*a]).total_cmp(&score(&bench[*b]))).unwrap_or(0)
}

/// What a trainer does in a battle.
#[derive(Deserialize, Debug, Clone)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum Action {
    Fight { slot: usize },
    Catch { ball: String },
    Item {
        item: String,
        /// Which Pokémon on the team (release 18a); 0 for the one out.
        #[serde(default)]
        mon: u64,
    },
    Run,
    Switch { mon: u64 },
}

pub type Out = Result<Vec<Value>, String>;

/// One turn of a battle. Everything that happens comes back as a list of events, in order, for the screen to play.
pub fn act(save: &mut Save, action: Action, now: i64, rng: &mut Rng) -> Out {
    let mut ev = act_turn(save, action, now, rng)?;
    if save.battle.is_none() {
        after_battle(save, &mut ev);
    }
    Ok(ev)
}

/// Conditions after a battle (the owner, 21 Nov 2026: "Status effects don't seem to go away"): sleeping and frozen
/// Pokémon wake up and thaw when the battle ends (confusion already ends with it). Burn, poison and paralysis stay
/// until the Pokémon Center, a Full Heal, or `AIL_STEPS` steps of walking (`buddy_walk`).
fn after_battle(save: &mut Save, ev: &mut Vec<Value>) {
    let ids = save.party.clone();
    for id in ids {
        if let Some(m) = save.mon_mut(id) {
            let what = match m.status.as_str() {
                "slp" => "woke up",
                "frz" => "thawed out",
                _ => continue,
            };
            m.status.clear();
            m.sleep = 0;
            let name = m.data().name.clone();
            ev.push(json!({ "t": "cured", "mon": id, "text": format!("{name} {what}!") }));
        }
    }
}

/// Steps of walking that wear off a burn, poison or paralysis outside battles.
pub const AIL_STEPS: u32 = 40;

fn act_turn(save: &mut Save, action: Action, now: i64, rng: &mut Rng) -> Out {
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
        Action::Run if !b.npc.is_empty() => return Err("You can't run from a trainer battle!".into()),
        Action::Run => {
            b.runs += 1;
            let mine = &save.mons[mine_idx];
            if abilities::traps(&b.wild, mine) {
                return Err(format!("{} can't escape: the wild {}'s {}!", mine.data().name, b.wild.data().name, abilities::title(b.wild.ability())));
            }
            let ms = speed_of(mine, &b.me, &b.field);
            let fs = speed_of(&b.wild, &b.foe, &b.field).max(1.0);
            let odds = (ms * 128.0 / fs + 30.0 * f64::from(b.runs)) as u32 % 256;
            if ms >= fs || abilities::has(mine, "run-away") || rng.below(256) < odds {
                ev.push(json!({ "t": "end", "result": "ran", "text": "Got away safely!" }));
                save.battles += 1;
                save.battle = None;
                return Ok(ev);
            }
            ev.push(json!({ "t": "text", "text": "Can't escape!" }));
        }
        Action::Catch { ball } => {
            if !b.npc.is_empty() {
                return Err("You can't catch another trainer's Pokémon!".into());
            }
            let chance = catch_chance(save, &b, &ball, now).ok_or("That isn't a ball.")?;
            let stored = save.mons.iter().filter(|m| !save.party.contains(&m.id)).count();
            if save.party.len() >= 6 && stored >= storage_cap(save.level()) {
                return Err(format!("Your Storage is full ({} Pokémon). Trainer Level 10 gives you room for 150.", storage_cap(save.level())));
            }
            take_item(save, &ball)?;
            ev.push(json!({ "t": "throw", "ball": ball, "text": format!("You threw a {}!", item_name(&ball)) }));
            // One draw against the chance decides it (release 17a). The shakes are only for show: a near miss shakes more;
            // a critical capture (likelier the more kinds caught) shakes once. A miss leaves the Pokémon as it was (rule 9).
            let caught = rng.unit() < chance;
            let crit_cap = rng.unit() < 0.1 * critical_capture_mult(save.caught.len()) * chance;
            let shakes = if crit_cap {
                1
            } else if caught {
                3
            } else {
                let q = chance.powf(0.25);
                let mut s = 0;
                while s < 3 && rng.unit() < q {
                    s += 1;
                }
                s
            };
            ev.push(json!({ "t": "shake", "shakes": shakes, "caught": caught, "crit": crit_cap }));
            if caught {
                let new_species = !save.caught.contains(&b.wild.sp);
                if new_species && save.caught.len() + 1 == CHARM_KINDS {
                    ev.push(json!({ "t": "text", "text": format!("That's {CHARM_KINDS} kinds caught! Professor Oak sent you the Shiny Charm: shiny Pokémon are twice as likely now.") }));
                }
                let mut mon = b.wild.clone();
                mon.status.clear();
                mon.ball = ball.clone();
                mon.caught = now;
                mon.area = b.area.clone();
                mon.ot.clone_from(&save.name);
                mon.friend = if ball == "friend-ball" { 150 } else { 70 };
                if ball == "heal-ball" {
                    mon.heal();
                }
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
                if !b.legend.is_empty() {
                    *save.secret_round.entry(b.legend.clone()).or_default() += 1;
                }
                let tier = if shiny { mon_tier_shiny(&sp) } else { mon_tier(&sp) };
                ev.push(json!({ "t": "caught", "sp": sp, "tier": tier, "text": format!("Gotcha! {name} was caught! ({})", tier_label(tier)) }));
                if !in_party {
                    ev.push(json!({ "t": "text", "text": format!("Your team is full, so {name} was sent to Storage.") }));
                }
                let coins = u64::from(lvl) * 6;
                save.money += coins;
                ev.push(json!({ "t": "coins", "n": coins, "text": format!("You got {coins} coins.") }));
                // A catch is worth half the experience of beating it (the owner, 21 Nov 2026).
                let ff = farm_factor(save, &b.wild.sp, now);
                let base = ((wild_xp(lvl, &b.tier, &b.area) as f64) * 0.5 * ff).round() as u64;
                share_xp(save, b.mine, base.max(1), lvl, now, rng, &mut ev);
                let txp = if new_species { TXP_NEW_SPECIES } else { TXP_DUPLICATE };
                ev.push(json!({ "t": "txp", "n": txp, "text": format!("+{txp} Trainer XP ({})", if new_species { "a new species" } else { "caught before" }) }));
                save.give_trainer_xp(txp, &mut ev);
                for m in DEX_MILESTONES {
                    if save.caught.len() >= m && save.milestones.insert(m) {
                        ev.push(json!({ "t": "txp", "n": TXP_DEX_MILESTONE, "text": format!("Pokédex milestone: {m} species! +{TXP_DEX_MILESTONE} Trainer XP") }));
                        save.give_trainer_xp(TXP_DEX_MILESTONE, &mut ev);
                    }
                }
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
        Action::Item { item, mon } => {
            // Any Pokémon on the team (release 18a): the one out, or one waiting (a Revive brings one back to send out).
            let target = if mon == 0 { b.mine } else { mon };
            if target != b.mine && !save.party.contains(&target) {
                return Err("That Pokémon isn't on your team.".into());
            }
            let idx = save.mons.iter().position(|m| m.id == target).ok_or("That Pokémon isn't on your team.")?;
            let had = !save.mons[idx].status.is_empty();
            let text = use_on(&mut save.mons[idx], &item)?;
            let (hp, max, cleared) = (save.mons[idx].hp, save.mons[idx].max_hp(), had && save.mons[idx].status.is_empty());
            take_item(save, &item)?;
            if target == b.mine {
                ev.push(json!({ "t": "heal", "side": "me", "hp": hp, "max": max, "status_cleared": cleared, "text": text }));
            } else {
                ev.push(json!({ "t": "text", "text": text }));
            }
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
            if let Some(old) = save.mons.iter_mut().find(|x| x.id == b.mine) {
                abilities::on_leave(old);
            }
            b.mine = mon;
            b.me = Side::default();
            b.must_switch = false;
            if !b.fought.contains(&mon) {
                b.fought.push(mon);
            }
            ev.push(json!({ "t": "send", "mon": mon, "text": format!("Go! {name}!") }));
            let fk = b.foe_kind();
            if let Some(m) = save.mon_mut(mon) {
                engine::on_entry(m, &mut b.me, &mut b.field, 0, true, fk, &mut ev);
            }
            let new = save.mon(mon).expect("checked").clone();
            abilities::on_enter(&new, true, &b.wild, &mut b.foe, &mut b.field, fk, &mut ev);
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

    // The fight itself, by the battle engine: who goes first, each move, then the end of the turn.
    let mine_idx = save.mons.iter().position(|m| m.id == b.mine).ok_or("Your Pokémon isn't here.")?;
    let mut mine = save.mons[mine_idx].clone();
    // A trainer switches (release 18b) when the one out is in trouble against yours and one waiting would do better:
    // that takes their turn. Never twice running, and not every time (half the time it stays and fights).
    let switched = !b.npc.is_empty() && !b.foe_switched && foe_switch(&mut b, &mine, rng, &mut ev);
    b.foe_switched = switched;
    let fk = b.foe_kind();
    let mut wild = b.wild.clone();
    let foe_move = if switched { None } else { Some(engine::pick_move(&mut wild, &b.foe, &mine, &b.me, &b.field, rng)) };
    engine::run_turn(&mut mine, &mut b.me, my_move.as_deref(), &mut wild, &mut b.foe, foe_move.as_deref(), &mut b.field, fk, rng, &mut ev);
    save.mons[mine_idx] = mine.clone();
    b.wild = wild.clone();

    // Roar or Whirlwind: in a wild battle the battle is over (the games' rule).
    if b.npc.is_empty() && ((b.foe.forced_out && wild.hp > 0) || (b.me.forced_out && mine.hp > 0)) {
        let text = if b.foe.forced_out { format!("The wild {} was blown away!", wild.data().name) } else { format!("{} was blown away! The battle is over.", mine.data().name) };
        ev.push(json!({ "t": "end", "result": "ran", "text": text }));
        save.battles += 1;
        save.battle = None;
        return Ok(ev);
    }
    if wild.hp == 0 {
        if let Some(t) = blocker(&b.npc) {
            ev.push(json!({ "t": "faint", "side": "foe", "text": format!("The {}'s {} fainted!", t.name, wild.data().name) }));
            b.foe_down += 1;
            if b.bench.iter().any(|m| m.hp > 0) {
                // Experience and coins for this one; the trainer sends out the next (the one best against yours).
                beat_one(save, &b, now, rng, &mut ev);
                b.fought = vec![b.mine];
                if mine.hp > 0 {
                    let i = best_next(&b.bench, &mine, t.mon);
                    let next = b.bench.remove(i);
                    send_foe(&mut b, next, &mine, t.name, &mut ev);
                }
                if mine.hp == 0 {
                    ev.push(json!({ "t": "faint", "side": "me", "text": format!("{} fainted!", mine.data().name) }));
                    if save.lead().is_some() {
                        b.must_switch = true;
                        ev.push(json!({ "t": "switch_needed" }));
                    } else {
                        save.battles += 1;
                        ev.push(json!({ "t": "end", "result": "lost", "text": format!("The {} won this time. Heal up and try again!", t.name) }));
                        save.battle = None;
                        return Ok(ev);
                    }
                }
                save.battle = Some(b);
                return Ok(ev);
            }
            save.beaten.insert(t.id.to_string());
            save.rematch.insert(t.id.to_string(), game_day(now));
            ev.push(json!({ "t": "text", "text": format!("You beat the {}! \"{}\"", t.name, t.after) }));
            // Release 18g (the owner: Trainer Exp. from winning against game trainers and other trainers).
            ev.push(json!({ "t": "txp", "n": TXP_DEFEAT_TRAINER, "text": format!("Trainer Exp. +{TXP_DEFEAT_TRAINER} for beating the {}.", t.name) }));
            save.give_trainer_xp(TXP_DEFEAT_TRAINER, &mut ev);
            win(save, &b, now, rng, &mut ev);
            save.battle = None;
            return Ok(ev);
        }
        ev.push(json!({ "t": "faint", "side": "foe", "text": format!("The wild {} fainted!", wild.data().name) }));
        win(save, &b, now, rng, &mut ev);
        save.battle = None;
        return Ok(ev);
    }
    if mine.hp == 0 {
        ev.push(json!({ "t": "faint", "side": "me", "text": format!("{} fainted!", mine.data().name) }));
        if let Some(t) = blocker(&b.npc) {
            // Release 18b: the next of yours goes in; when none can fight, the trainer wins. Nothing is lost.
            if save.lead().is_some() {
                b.must_switch = true;
                ev.push(json!({ "t": "switch_needed" }));
                save.battle = Some(b);
                return Ok(ev);
            }
            save.battles += 1;
            ev.push(json!({ "t": "end", "result": "lost", "text": format!("The {} won this time. Heal up and try again!", t.name) }));
            save.battle = None;
            return Ok(ev);
        }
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

/// The status problems each cure takes away (release 18a).
pub fn cures(item: &str) -> &'static [&'static str] {
    match item {
        "antidote" => &["psn", "tox"],
        "paralyze-heal" => &["par"],
        "burn-heal" => &["brn"],
        "ice-heal" => &["frz"],
        "awakening" => &["slp"],
        "full-heal" | "full-restore" => &["psn", "tox", "par", "brn", "frz", "slp"],
        _ => &[],
    }
}
const STATUS_WORDS: [(&str, &str); 6] = [("psn", "poisoned"), ("tox", "badly poisoned"), ("par", "paralyzed"), ("brn", "burned"), ("frz", "frozen"), ("slp", "asleep")];

/// A healing item on one Pokémon. Returns what happened, or why it can't be used.
fn use_on(m: &mut Mon, item: &str) -> Result<String, String> {
    let name = m.data().name.clone();
    match item {
        "potion" | "super-potion" | "hyper-potion" => {
            if m.fainted() {
                return Err(format!("{name} has fainted. Use a Revive."));
            }
            if m.hp == m.max_hp() {
                return Err(format!("{name}'s HP is already full."));
            }
            let amount = match item { "potion" => 20, "super-potion" => 50, _ => 120 };
            let before = m.hp;
            m.hp = (m.hp + amount).min(m.max_hp());
            Ok(format!("{name} got back {} HP.", m.hp - before))
        }
        "antidote" | "paralyze-heal" | "burn-heal" | "ice-heal" | "awakening" | "full-heal" => {
            if m.fainted() {
                return Err(format!("{name} has fainted. Use a Revive."));
            }
            if m.status.is_empty() {
                return Err(format!("{name} doesn't need that."));
            }
            if !cures(item).contains(&m.status.as_str()) {
                let was = STATUS_WORDS.iter().find(|x| x.0 == m.status).map_or("unwell", |x| x.1);
                return Err(format!("{name} is {was}. A {} won't cure that.", item_name(item)));
            }
            m.status.clear();
            m.sleep = 0;
            Ok(format!("{name} is healthy again."))
        }
        "full-restore" => {
            if m.fainted() {
                return Err(format!("{name} has fainted. Use a Revive."));
            }
            if m.hp == m.max_hp() && m.status.is_empty() {
                return Err(format!("{name} doesn't need that."));
            }
            m.hp = m.max_hp();
            m.status.clear();
            m.sleep = 0;
            Ok(format!("{name} is fully healed."))
        }
        "elixir" | "max-elixir" => {
            let full = m.moves.iter().all(|(k, pp)| *pp >= mv(k).map_or(0, |x| x.pp));
            if full {
                return Err(format!("{name}'s moves have all their PP."));
            }
            for (k, pp) in &mut m.moves {
                let top = mv(k).map_or(*pp, |x| x.pp);
                *pp = if item == "elixir" { (*pp + 10).min(top) } else { top };
            }
            Ok(format!("{name}'s moves got their PP back."))
        }
        "revive" | "max-revive" => {
            if !m.fainted() {
                return Err(format!("{name} hasn't fainted."));
            }
            m.hp = if item == "revive" { (m.max_hp() / 2).max(1) } else { m.max_hp() };
            m.status.clear();
            Ok(format!("{name} is ready to fight again!"))
        }
        "max-potion" => {
            if m.fainted() {
                return Err(format!("{name} has fainted. Use a Revive."));
            }
            if m.hp == m.max_hp() {
                return Err(format!("{name}'s HP is already full."));
            }
            m.hp = m.max_hp();
            Ok(format!("{name}'s HP is full again."))
        }
        _ => Err("That can't be used here.".into()),
    }
}

/// The items that would do something for this Pokémon now, the most fitting first (release 18a; the owner: "When
/// clicking on a pokemon from the team menu there should be an option of using items accordingly and with logic like
/// if a pokemon is poisoned, antidote automatically appears"). Each with why: cure, revive, heal, pp, evolve, level,
/// train. The game shows the ones in the bag.
pub fn item_uses(m: &Mon) -> Vec<(&'static str, &'static str)> {
    let mut out: Vec<(&'static str, &'static str)> = vec![];
    if m.fainted() {
        out.extend(["revive", "max-revive"].map(|k| (k, "revive")));
        return out;
    }
    // A cure for just this problem first, then the ones that cure everything.
    if !m.status.is_empty() {
        for k in ["antidote", "paralyze-heal", "burn-heal", "ice-heal", "awakening"] {
            if cures(k).contains(&m.status.as_str()) {
                out.push((k, "cure"));
            }
        }
        out.push(("full-heal", "cure"));
        out.push(("full-restore", "cure"));
    }
    // HP: the smallest that heals it all first, then the rest from small to large.
    let missing = m.max_hp().saturating_sub(m.hp);
    if missing > 0 {
        let mut heals: Vec<(&'static str, u32)> = vec![("potion", 20), ("super-potion", 50), ("hyper-potion", 120), ("max-potion", u32::MAX)];
        if m.status.is_empty() {
            heals.push(("full-restore", u32::MAX));
        }
        let first = heals.iter().position(|h| h.1 >= missing).unwrap_or(heals.len() - 1);
        let order: Vec<usize> = std::iter::once(first).chain((0..heals.len()).filter(|i| *i != first)).collect();
        for i in order {
            out.push((heals[i].0, "heal"));
        }
    }
    if use_on(&mut m.clone(), "elixir").is_ok() {
        out.extend([("elixir", "pp"), ("max-elixir", "pp")]);
    }
    for e in m.data().evolves.iter().filter(|e| e.kind == "item" && e.item.ends_with("-stone") && gender_ok(e, m)) {
        if let Some(k) = ITEMS.iter().map(|i| i.0).chain(RARE_ITEMS.iter().map(|i| i.0)).find(|k| *k == e.item) {
            out.push((k, "evolve"));
        }
    }
    if m.level < 100 && !m.away {
        out.push(("rare-candy", "level"));
    }
    if m.data().abilities.len() >= 2 {
        out.push(("ability-capsule", "train"));
    }
    out.push(("everstone", "train"));
    for (k, nat) in MINTS {
        if m.eff_nature() != nat {
            out.push((k, "train"));
        }
    }
    let mut seen = std::collections::HashSet::new();
    out.retain(|x| seen.insert(x.0));
    out
}

/// The wild Pokémon fainted: experience for everyone who fought, coins, and the trainer's experience.
fn win(save: &mut Save, b: &Battle, now: i64, rng: &mut Rng, ev: &mut Vec<Value>) {
    save.battles += 1;
    save.wins += 1;
    beat_one(save, b, now, rng, ev);
    battle_badges(save, now, ev);
    ev.push(json!({ "t": "end", "result": "won" }));
}

/// A trainer's Pokémon comes out (release 18b): its entry, its ability.
fn send_foe(b: &mut Battle, next: Mon, mine: &Mon, trainer: &str, ev: &mut Vec<Value>) {
    let fk = b.foe_kind();
    let mut old = std::mem::replace(&mut b.wild, next);
    if old.hp > 0 {
        abilities::on_leave(&mut old);
        b.bench.push(old);
    }
    b.foe = Side::default();
    ev.push(json!({ "t": "foe_send", "mon": mon_view(&b.wild), "left": b.bench.iter().filter(|m| m.hp > 0).count() + 1, "down": b.foe_down, "text": format!("The {trainer} sent out {}!", b.wild.data().name) }));
    let mut w = b.wild.clone();
    engine::on_entry(&mut w, &mut b.foe, &mut b.field, 1, false, fk, ev);
    b.wild = w;
    abilities::on_enter(&b.wild, false, mine, &mut b.me, &mut b.field, fk, ev);
}

/// Whether the trainer switches this turn, and the switch.
fn foe_switch(b: &mut Battle, mine: &Mon, rng: &mut Rng, ev: &mut Vec<Value>) -> bool {
    if b.wild.hp == 0 || !b.bench.iter().any(|m| m.hp > 0) {
        return false;
    }
    let (theirs, ours) = (threat(&b.wild, mine), threat(mine, &b.wild));
    // In trouble: yours hits it super effectively and it can't hit back as hard.
    let trouble = ours >= 2.0 * 60.0 && ours > theirs * 1.5;
    if !trouble || rng.unit() >= 0.5 {
        return false;
    }
    let i = best_next(&b.bench, mine, blocker(&b.npc).map_or("", |t| t.mon));
    let cand = &b.bench[i];
    if threat(mine, cand) >= ours || cand.hp * 2 < cand.max_hp() {
        return false;
    }
    let trainer = blocker(&b.npc).map_or("trainer", |t| t.name);
    ev.push(json!({ "t": "foe_back", "text": format!("The {trainer} withdrew {}!", b.wild.data().name) }));
    let next = b.bench.remove(i);
    send_foe(b, next, mine, trainer, ev);
    true
}

/// Experience, coins and Trainer Exp. for beating one Pokémon.
fn beat_one(save: &mut Save, b: &Battle, now: i64, rng: &mut Rng, ev: &mut Vec<Value>) {
    let w = &b.wild;
    // The owner's table (level, rarity, region), less for beating the same kind over and over.
    let ff = farm_factor(save, &w.sp, now);
    let base = ((wild_xp(w.level, &b.tier, &b.area) as f64) * ff).round().max(1.0) as u64;
    share_xp(save, b.mine, base, w.level, now, rng, ev);
    gain_evs(save, b.mine, w.data().ev);
    // Coins went down with experience (release 10f): 7 a level of the Pokémon beaten (was 12).
    let coins = u64::from(w.level) * 7;
    save.money += coins;
    ev.push(json!({ "t": "coins", "n": coins, "text": format!("You got {coins} coins.") }));
    // Trainer XP by the beaten Pokémon's level, less for the same kind over and over (like the Pokémon's XP).
    let txp = ((u64::from(w.level) * TXP_PER_WILD_LEVEL) as f64 * ff).round().max(TXP_DEFEAT_WILD as f64) as u64;
    ev.push(json!({ "t": "txp", "n": txp, "text": format!("Trainer Exp. +{txp}.") }));
    save.give_trainer_xp(txp, ev);
}

/// Experience for one Pokémon: levels, new moves (asked about when it knows four already) and evolution.
pub fn gain_xp(save: &mut Save, id: u64, n: u64, now: i64, rng: &mut Rng, ev: &mut Vec<Value>) {
    gain_xp_with(save, id, n, now, rng, ev, true);
}

/// The same, with or without evolving at once.
fn gain_xp_with(save: &mut Save, id: u64, n: u64, now: i64, _rng: &mut Rng, ev: &mut Vec<Value>, ask: bool) {
    let Some(m) = save.mon_mut(id) else { return };
    let name = m.data().name.clone();
    m.xp += n;
    m.friend = (m.friend + if m.ball == "luxury-ball" { 4 } else { 2 }).min(255);
    ev.push(json!({ "t": "xp", "mon": id, "n": n, "xp": m.xp, "text": format!("{name} gained {n} Exp. Points!") }));
    let mut learned: Vec<String> = vec![];
    let mut leveled = false;
    while m.level < 100 && m.xp >= xp_for(&m.data().growth, m.level + 1) {
        let old_max = m.max_hp();
        m.level += 1;
        leveled = true;
        m.hp = (m.hp + m.max_hp().saturating_sub(old_max)).min(m.max_hp());
        m.friend = (m.friend + if m.ball == "luxury-ball" { 10 } else { 5 }).min(255);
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
    if ask && leveled {
        offer_evolution(save, id, now, ev);
    }
}

/// Evolves a Pokémon that has reached its level (or is friendly enough), at the right time of day.
/// A Pokémon that reached its level (or is friendly enough) at the right time of day may evolve: the trainer is asked
/// (yes or not now). Asked again at its next level if they say no.
fn offer_evolution(save: &mut Save, id: u64, now: i64, ev: &mut Vec<Value>) {
    let Some(into) = evolution_ready(save, id, now) else { return };
    ask_evolution(save, id, &into, ev);
}
fn ask_evolution(save: &mut Save, id: u64, into: &str, ev: &mut Vec<Value>) {
    let Some(m) = save.mon(id) else { return };
    let name = m.data().name.clone();
    let into_name = species(into).map(|s| s.name.clone()).unwrap_or_default();
    if !save.evolutions.iter().any(|e| e.0 == id) {
        save.evolutions.push((id, into.to_string()));
    }
    ev.push(json!({ "t": "evolve_ask", "mon": id, "into": into, "text": format!("{name} is ready to evolve into {into_name}!") }));
}

/// The trainer's answer to an evolution: yes evolves it now; no leaves it as it is.
pub fn evolve_answer(save: &mut Save, id: u64, yes: bool, now: i64) -> Out {
    let i = save.evolutions.iter().position(|e| e.0 == id).ok_or("Nothing is evolving.")?;
    let (_, into) = save.evolutions.remove(i);
    let m = save.mon(id).ok_or("That Pokémon isn't yours.")?;
    let name = m.data().name.clone();
    if !yes {
        return Ok(vec![json!({ "t": "text", "text": format!("{name} did not evolve.") })]);
    }
    if m.away {
        return Err("Collect it from the Training Center first.".into());
    }
    if !m.data().evolves.iter().any(|e| e.into == into) {
        return Err(format!("{name} can't evolve into that."));
    }
    let mut ev = vec![];
    evolve(save, id, &into, now, &mut ev);
    Ok(ev)
}

/// The vault's team puts a Pokémon right (21 Nov 2026: corrections the owner asked for): its kind (to undo an
/// evolution), its experience (its level follows, up or down), and the trainer's experience.
pub fn admin_set(save: &mut Save, mons: &[(u64, Option<u64>, Option<String>)], trainer_xp: Option<u64>) -> Result<Value, String> {
    let mut out = vec![];
    for (id, xp, sp) in mons {
        if let Some(sp) = sp {
            species(sp).ok_or("No such Pokémon kind.")?;
        }
        let m = save.mon_mut(*id).ok_or("No such Pokémon.")?;
        if let Some(sp) = sp {
            m.sp = sp.clone();
        }
        if let Some(xp) = xp {
            m.xp = *xp;
            m.level = level_for("", m.xp).max(1);
        }
        m.hp = m.hp.min(m.max_hp());
        out.push(json!({ "mon": id, "sp": m.sp, "level": m.level, "xp": m.xp }));
        let id = *id;
        save.evolutions.retain(|e| e.0 != id);
    }
    if let Some(x) = trainer_xp {
        save.xp = x;
    }
    Ok(json!({ "mons": out, "trainer_level": save.level(), "trainer_xp": save.xp }))
}

fn evolve(save: &mut Save, id: u64, into: &str, _now: i64, ev: &mut Vec<Value>) {
    let female = save.mon(id).is_some_and(|m| m.gender == "f");
    let into = match species(into) {
        Some(s) if female && !s.female_form.is_empty() && species(&s.female_form).is_some() => s.female_form.as_str(),
        _ => into,
    };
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

// ---------------------------------------------------------------- wild Pokémon seen on the map first

/// A wild Pokémon standing on the map, before the trainer decides to battle it (the owner, 21 Nov 2026: "show the wild
/// pokemon first in the map and trainer will click A button if they will decide to battle against it and choose which
/// pokemon in the party to battle against it").
#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Pending {
    pub wild: Mon,
    pub area: String,
    pub tier: String,
    pub at: i64,
}

/// A wild Pokémon appears on the map. It replaces one still standing there; nothing happens until the trainer engages.
pub fn spawn(save: &mut Save, area_id: &str, biome: &str, now: i64, rng: &mut Rng) -> Out {
    if save.battle.is_some() {
        return Err("Finish the battle first.".into());
    }
    let place = area(area_id).ok_or("There's no such place.")?;
    // Release 18j: only where the trainer is (the region of the map they're on), and a secret place only when it's open
    // (its trainers beaten, at night, at low tide, its puzzle solved).
    if map_region(&save.map).is_some_and(|r| r != region_index(&place.id)) {
        return Err("Nothing here right now.".into());
    }
    if place.secret {
        let sec = secret(&place.id).ok_or("Nothing here right now.")?;
        secret_ready(save, sec, now).map_err(|_| "Nothing here right now.".to_string())?;
    }
    // The kind of ground decides the types (release 16a); Pinewood, where every Pokémon is as likely, keeps its own.
    let pooled = if place.tied { None } else { biome_area(place, biome) };
    let a = pooled.as_ref().unwrap_or(place);
    if a.unlock > save.level() && !save.pass {
        return Err(format!("Reach Trainer Level {} to explore {}.", a.unlock, a.name));
    }
    save.lead().ok_or("Your Pokémon need rest. Walk back to the Poké Center in Pinewood Village.")?;
    let mult = SHINY_RATE * if has_charm(save) { 2.0 } else { 1.0 };
    // A mass outbreak here this hour: four in ten of the Pokémon met are that one, shiny one time in ten.
    let burst = outbreak(now).filter(|(aid, _)| *aid == a.id);
    let (sp, shiny, level, tier) = match burst {
        Some((_, osp)) if rng.chance(40) => {
            let s = species(&osp).ok_or("Nothing lives here.")?;
            let shiny = rng.unit() < 0.1 * mult;
            let lv = place.wild.iter().find(|w| w.p == osp).map_or(0, |w| w.level);
            let tier = tier_key(&if shiny { sp_shiny_tier(s) } else { sp_tier(s) });
            let level = if lv > 0 { lv } else { rng.range(a.levels[0], a.levels[1]) }.max(rarity_level(tier, region_index(&a.id), rng));
            (osp.clone(), shiny, level.max(1), tier)
        }
        _ => roll_encounter_with(a, is_night(now), mult, rng).ok_or("Nothing lives here.")?,
    };
    let (sp, level, tier) = legal_wild(&sp, level, shiny, tier, rng);
    let mut wild = Mon::new(&sp, level, shiny, rng);
    // Its kind's hidden ability, 1 time in 150 (the owner, 22 Nov 2026).
    if rng.below(HIDDEN_ABILITY_ODDS) == 0 && !wild.data().hidden.is_empty() {
        wild.ha = true;
    }
    save.seen.insert(sp.clone());
    save.last_encounter = now;
    let name = wild.data().name.clone();
    let text = format!("A wild {}{name} appeared!", if shiny { "shiny " } else { "" });
    save.pending = Some(Pending { wild, area: a.id.clone(), tier: tier.into(), at: now });
    Ok(vec![json!({ "t": "spot", "sp": sp, "shiny": shiny, "tier": tier, "level": level, "text": text })])
}

/// The trainer walked away: the wild Pokémon goes back into the grass.
pub fn leave(save: &mut Save) -> Out {
    save.pending = None;
    Ok(vec![])
}

/// The trainer chose to battle the wild Pokémon on the map, sending out `mon` first.
pub fn engage(save: &mut Save, mon: u64, _now: i64) -> Out {
    if save.battle.is_some() {
        return Ok(vec![]);
    }
    let p = save.pending.clone().ok_or("The wild Pokémon is gone.")?;
    if !save.party.contains(&mon) {
        return Err("Choose a Pokémon from your team.".into());
    }
    let m = save.mon(mon).ok_or("Choose a Pokémon from your team.")?;
    if m.fainted() {
        return Err(format!("{} has fainted. Choose another Pokémon.", m.data().name));
    }
    let mine_name = m.data().name.clone();
    let name = p.wild.data().name.clone();
    let mut ev = vec![json!({ "t": "appear", "sp": p.wild.sp, "shiny": p.wild.shiny, "tier": p.tier, "text": format!("You challenged the wild {}{name}!", if p.wild.shiny { "shiny " } else { "" }) })];
    ev.push(json!({ "t": "send", "mon": mon, "text": format!("Go! {mine_name}!") }));
    let mut b = Battle { wild: p.wild, area: p.area, tier: p.tier, mine: mon, me: Side::default(), foe: Side::default(), fought: vec![mon], runs: 0, turn: 0, must_switch: false, field: Field::default(), npc: String::new(), legend: String::new(), bench: vec![], foe_down: 0, foe_switched: false };
    let mine = save.mon(mon).expect("checked").clone();
    abilities::on_enter(&b.wild, false, &mine, &mut b.me, &mut b.field, Foe::Wild, &mut ev);
    abilities::on_enter(&mine, true, &b.wild, &mut b.foe, &mut b.field, Foe::Wild, &mut ev);
    save.battle = Some(b);
    save.pending = None;
    Ok(ev)
}

// ---------------------------------------------------------------- the Pokémon Buddy

/// How often the game reports steps (a reward comes at least every 100 steps).
pub const BUDDY_STEPS: u32 = 100;
/// Walking rewards for the Buddy (the owner, 21 Nov 2026): every 100 steps 5 XP, every 500 another 30, every 1,000
/// another 75, every 2,500 another 200, every 5,000 another 450, every 10,000 another 1,000.
/// Lowered on 21 Nov 2026 (release 10f, the owner: "Xp gain on walking is still super easy"): about 40% of the first table.
pub const WALK_REWARDS: [(u64, u64); 6] = [(100, 2), (500, 12), (1000, 30), (2500, 80), (5000, 180), (10000, 400)];

/// The Pokémon that walks with the trainer on the map (0: none).
pub fn set_buddy(save: &mut Save, id: u64) -> Out {
    if id == 0 {
        save.buddy = 0;
        return Ok(vec![json!({ "t": "text", "text": "Your Buddy is resting." })]);
    }
    let m = save.mon(id).ok_or("That Pokémon isn't yours.")?;
    if m.away {
        return Err(format!("{} is at the Training Center.", m.data().name));
    }
    let name = m.data().name.clone();
    save.buddy = id;
    save.buddy_left = 0;
    Ok(vec![json!({ "t": "text", "text": format!("{name} is your Buddy now. It earns experience as you walk together.") })])
}

/// Steps walked with the Buddy. No more than a trainer could walk since the last report counts.
pub fn buddy_walk(save: &mut Save, steps: u32, now: i64, rng: &mut Rng) -> Out {
    let since = if save.walk_at == 0 { 60 } else { (now - save.walk_at).clamp(0, 600) };
    save.walk_at = now;
    let steps = steps.min(since as u32 * 9 + 30).min(400);
    let before_steps = save.steps;
    save.steps += u64::from(steps);
    let mut cured = vec![];
    // Walking gives the trainer XP too (the owner, 21 Nov 2026), with or without a Buddy.
    let walk_txp = (save.steps / TXP_WALK_STEPS - before_steps / TXP_WALK_STEPS) * TXP_WALK;
    if walk_txp > 0 {
        cured.push(json!({ "t": "txp", "n": walk_txp }));
        save.give_trainer_xp(walk_txp, &mut cured);
    }
    if save.battle.is_none() {
        let with = save.walking_with();
        let sick = with.iter().any(|id| save.mon(*id).is_some_and(|m| !m.status.is_empty()));
        if sick {
            save.ail_steps += steps;
            if save.ail_steps >= AIL_STEPS {
                save.ail_steps = 0;
                let ids = with;
                for id in ids {
                    if let Some(m) = save.mon_mut(id) {
                        let word = match m.status.as_str() {
                            "brn" => "burn",
                            "psn" | "tox" => "poison",
                            "par" => "paralysis",
                            "slp" => "sleepiness",
                            "frz" => "ice",
                            _ => continue,
                        };
                        m.status.clear();
                        m.sleep = 0;
                        let name = m.data().name.clone();
                        cured.push(json!({ "t": "cured", "mon": id, "text": format!("{name}'s {word} wore off.") }));
                    }
                }
            }
        } else {
            save.ail_steps = 0;
        }
    }
    if save.mon(save.buddy).filter(|m| !m.away).is_none() {
        return Ok(cured);
    }
    let before = save.buddy_steps;
    let after = before + u64::from(steps);
    save.buddy_steps = after;
    save.buddy_left = (after % u64::from(BUDDY_STEPS)) as u32;
    let gain: u64 = WALK_REWARDS.iter().map(|(n, xp)| (after / n - before / n) * xp).sum();
    let mut ev = cured;
    if gain > 0 {
        let id = save.buddy;
        gain_xp(save, id, gain, now, rng, &mut ev);
    }
    Ok(ev)
}

// ---------------------------------------------------------------- the Pokémon Training Center

/// How long a Pokémon can train, in hours (the owner's list; 48 from Trainer Level 20, the advanced Training Center).
pub const TRAIN_HOURS: [u32; 6] = [1, 3, 6, 12, 24, 48];
pub fn train_hours(trainer_level: u32) -> Vec<u32> {
    TRAIN_HOURS.iter().copied().filter(|h| *h < 48 || trainer_level >= 20).collect()
}
/// What it trains: Attack, Defense or Speed gain stat points; Balanced gains a quarter more experience.
pub const FOCUS: [&str; 4] = ["attack", "defense", "speed", "balanced"];
/// The first trainings are free; then each level gained costs this many coins.
pub const FREE_TRAININGS: u32 = 3;
pub const FEE_PER_LEVEL: u64 = 100;
/// Stat points one stat can get from training, at most.
const MAX_POINTS: u32 = 60;

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Training {
    pub mon: u64,
    pub start: i64,
    pub hours: u32,
    pub focus: String,
    pub level: u32,
}

/// Training places: one, two at Trainer Level 5, three at Level 10, four at Level 20 (the advanced Training Center).
pub fn train_slots(trainer_level: u32) -> usize {
    1 + usize::from(trainer_level >= 5) + usize::from(trainer_level >= 10) + usize::from(trainer_level >= 20)
}
/// The highest level training can bring a Pokémon to: the trainer's progress decides it.
pub fn train_cap(trainer_level: u32) -> u32 {
    (10 + 5 * trainer_level).min(100)
}
/// Experience an hour for a Pokémon of this level.
fn train_rate(level: u32, focus: &str) -> f64 {
    // 30% of a level an hour (release 16b, the owner: "increase xp etc gain per hr"; 15% since release 10f).
    let base = mon_need(level) as f64 * 0.30;
    if focus == "balanced" {
        base * 1.25
    } else {
        base
    }
}
fn level_for(growth: &str, xp: u64) -> u32 {
    let mut l = 1;
    while l < 100 && xp >= xp_for(growth, l + 1) {
        l += 1;
    }
    l
}

/// Leaves a Pokémon at the Training Center.
pub fn deposit(save: &mut Save, id: u64, hours: u32, focus: &str, now: i64) -> Out {
    if save.battle.is_some() {
        return Err("Finish the battle first.".into());
    }
    if !train_hours(save.level()).contains(&hours) {
        return Err(if hours == 48 { "48-hour training opens at Trainer Level 20.".into() } else { "Choose how long to train.".into() });
    }
    if !FOCUS.contains(&focus) {
        return Err("Choose what to train.".into());
    }
    if save.daycare.len() >= train_slots(save.level()) {
        return Err("Every training place is in use. Collect a Pokémon first.".into());
    }
    let cap = train_cap(save.level());
    let m = save.mon(id).ok_or("That Pokémon isn't yours.")?;
    let name = m.data().name.clone();
    if m.away {
        return Err(format!("{name} is already training."));
    }
    if m.level >= cap {
        return Err(format!("{name} is at the training limit (Lv. {cap}). Raise your Trainer Level to train it further."));
    }
    if save.party.contains(&id) && !save.party.iter().any(|p| *p != id && save.mon(*p).is_some_and(|x| !x.fainted())) {
        return Err("Keep at least one Pokémon that can fight on your team.".into());
    }
    let level = m.level;
    save.party.retain(|p| *p != id);
    if save.buddy == id {
        save.buddy = 0;
    }
    if let Some(m) = save.mon_mut(id) {
        m.away = true;
    }
    save.daycare.push(Training { mon: id, start: now, hours, focus: focus.into(), level });
    let what = if focus == "balanced" { "a bit of everything".to_string() } else { title_case(focus) };
    Ok(vec![json!({ "t": "text", "text": format!("{name} started {hours} hour{} of training: {what}.", if hours == 1 { "" } else { "s" }) })])
}

fn title_case(s: &str) -> String {
    let mut c = s.chars();
    c.next().map(|f| f.to_uppercase().chain(c).collect()).unwrap_or_default()
}

/// What training has done so far: (hours trained, experience, stat points).
fn training_so_far(t: &Training, m: &Mon, cap: u32, now: i64) -> (f64, u64, u32) {
    let hours = ((now - t.start).max(0) as f64 / 3600.0).min(f64::from(t.hours));
    // A daily limit (the owner, 21 Nov 2026): two and a half levels' worth for each day of training at most.
    let days = (f64::from(t.hours) / 24.0).ceil().max(1.0);
    let limit = mon_need(t.level) as f64 * 3.0 * days; // three levels' worth a day (release 16b; was one and a half)
    let xp = (train_rate(t.level, &t.focus) * hours).min(limit) as u64;
    let room = xp_for(&m.data().growth, cap).saturating_sub(m.xp);
    let points = if t.focus == "balanced" { 0 } else { (hours.floor() as u32) * 4 }; // 4 stat points an hour (release 16b)
    (hours, xp.min(room), points)
}

/// Collects a Pokémon from the Training Center (early collection keeps what it learned so far). Pays the fee, brings it
/// back to the team (or Storage when the team is full), and reports what training did. Evolution is offered, not forced.
pub fn claim(save: &mut Save, id: u64, now: i64, rng: &mut Rng) -> Out {
    let i = save.daycare.iter().position(|t| t.mon == id).ok_or("That Pokémon isn't training.")?;
    let t = save.daycare[i].clone();
    let cap = train_cap(save.level());
    let m = save.mon(id).ok_or("That Pokémon isn't yours.")?.clone();
    let (hours, xp, points) = training_so_far(&t, &m, cap, now);
    let to_level = level_for(&m.data().growth, m.xp + xp).max(m.level);
    let gained = to_level - m.level;
    let fee = if save.trainings >= FREE_TRAININGS { u64::from(gained) * FEE_PER_LEVEL } else { 0 };
    if fee > save.money {
        return Err(format!("The fee is {fee} coins ({gained} level{} gained), and you have {}.", if gained == 1 { "" } else { "s" }, save.money));
    }
    save.money -= fee;
    save.trainings += 1;
    save.daycare.remove(i);
    let mut ev = vec![];
    let stat = match t.focus.as_str() {
        "attack" => Some(1),
        "defense" => Some(2),
        "speed" => Some(5),
        _ => None,
    };
    let mut added = 0;
    if let Some(m) = save.mon_mut(id) {
        m.away = false;
        if let Some(s) = stat {
            let before = m.bonus[s];
            m.bonus[s] = (before + points).min(MAX_POINTS);
            added = m.bonus[s] - before;
        }
    }
    if xp > 0 {
        gain_xp_with(save, id, xp, now, rng, &mut ev, false);
    }
    if save.party.len() < 6 {
        save.party.push(id);
    }
    let name = m.data().name.clone();
    let early = hours < f64::from(t.hours);
    ev.insert(0, json!({
        "t": "report", "mon": id, "name": name, "from_level": t.level, "to_level": to_level, "xp": xp,
        "hours": (hours * 10.0).round() / 10.0, "planned": t.hours, "focus": t.focus, "points": added, "fee": fee, "early": early,
        "in_party": save.party.contains(&id),
    }));
    if let Some(into) = evolution_ready(save, id, now) {
        let into_name = species(&into).map(|s| s.name.clone()).unwrap_or_default();
        ev.push(json!({ "t": "evolve_ready", "mon": id, "into": into, "text": format!("{name} is ready to evolve into {into_name}!") }));
    }
    Ok(ev)
}

/// The kind a Pokémon can evolve into right now by level or friendship, if any.
fn evolution_ready(save: &Save, id: u64, now: i64) -> Option<String> {
    let m = save.mon(id)?;
    let night = is_night(now);
    m.data().evolves.iter().find(|e| {
        let time_ok = e.time.is_empty() || (e.time == "night") == night;
        !m.everstone && time_ok && gender_ok(e, m) && ((e.kind == "level" && m.level >= e.level) || (e.kind == "friend" && m.friend >= 160))
    }).map(|e| e.into.clone())
}

/// The trainer said yes to an evolution the Training Center offered.
pub fn evolve_now(save: &mut Save, id: u64, now: i64) -> Out {
    let m = save.mon(id).ok_or("That Pokémon isn't yours.")?;
    if m.away {
        return Err("Collect it from the Training Center first.".into());
    }
    let into = evolution_ready(save, id, now).ok_or_else(|| format!("{} isn't ready to evolve.", m.data().name))?;
    let mut ev = vec![];
    evolve(save, id, &into, now, &mut ev);
    Ok(ev)
}

/// Start over: the trainer's whole game is wiped, to choose a character and a starter again.
pub fn reset(save: &mut Save) -> Out {
    *save = Save::default();
    save.v = SAVE_V;
    Ok(vec![])
}

/// Starts a battle in an area at once, with the first Pokémon that can fight (used by tests).
pub fn start_battle(save: &mut Save, area_id: &str, now: i64, rng: &mut Rng) -> Out {
    if save.battle.is_some() {
        return Ok(vec![]);
    }
    spawn(save, area_id, "", now, rng)?;
    let lead = save.lead().ok_or("Your Pokémon need rest. Walk back to the Poké Center in Pinewood Village.")?;
    engage(save, lead, now)
}

// ---------------------------------------------------------------- discovering places (the owner, 21 Nov 2026)

/// The Pokémon that gets discovery experience: the Buddy, else the first on the team.
fn walker(save: &Save) -> Option<u64> {
    if save.mon(save.buddy).is_some_and(|m| !m.away) { Some(save.buddy) } else { save.party.first().copied() }
}

/// The trainer walked into a place: the first time, Trainer XP (100, a hidden place 200) and Pokémon XP (100, hidden
/// 250), and 500 Pokémon XP more for the first place in a new region. Places not open to them yet don't count.
pub fn visit(save: &mut Save, area_id: &str, now: i64, rng: &mut Rng) -> Out {
    let Some((ri, a)) = DATA.regions.iter().enumerate().find_map(|(i, r)| r.areas.iter().find(|a| a.id == area_id).map(|a| (i, a))) else {
        return Err("There's no such place.".into());
    };
    if (a.unlock > save.level() && !save.pass) || save.visited.contains(area_id) {
        return Ok(vec![]);
    }
    // Release 18j: only a place in the region the trainer is in.
    if map_region(&save.map).is_some_and(|r| r != ri) {
        return Ok(vec![]);
    }
    let new_region = !DATA.regions[ri].areas.iter().any(|x| save.visited.contains(&x.id));
    save.visited.insert(area_id.to_string());
    // Pokémon experience for a discovery: the owner's 100 / 250 / 500 at 60% (release 10f).
    let (txp, pxp) = if a.hidden { (TXP_HIDDEN_PLACE, 150) } else { (TXP_NEW_PLACE, 60) };
    let mut ev = vec![json!({ "t": "discover", "area": a.id, "hidden": a.hidden, "text": format!("{} {}! +{txp} Trainer XP", if a.hidden { "You found a hidden place:" } else { "You discovered" }, a.name) })];
    save.give_trainer_xp(txp, &mut ev);
    let bonus = if new_region { 300 } else { 0 };
    if new_region {
        ev.push(json!({ "t": "discover", "region": DATA.regions[ri].id, "text": format!("A new region: {}!", DATA.regions[ri].name) }));
    }
    if let Some(id) = walker(save) {
        gain_xp(save, id, pxp + bonus, now, rng, &mut ev);
    }
    Ok(ev)
}

// ---------------------------------------------------------------- the rare shelf at the Pokémart

/// The rare shelf (the owner, 21 Nov 2026: "Rotating inventory on the item shop for the rare items - atleast one rare item
/// per rotation - price them accordingly"): (key, name, price, how many one trainer can buy while it's on the shelf).
pub const RARE_ITEMS: [(&str, &str, u32, u32); 8] = [
    ("rare-candy", "Rare Candy", 4800, 3),
    ("max-elixir", "Max Elixir", 4000, 3),
    ("max-potion", "Max Potion", 2500, 5),
    ("max-revive", "Max Revive", 4000, 3),
    ("dusk-stone", "Dusk Stone", 3000, 2),
    ("dawn-stone", "Dawn Stone", 3000, 2),
    ("shiny-stone", "Shiny Stone", 3000, 2),
    ("ice-stone", "Ice Stone", 3000, 2),
];
/// The shelf changes every 6 hours.
pub const ROTATION_SECS: i64 = 6 * 3600;
/// Items on the shelf at once.
const SHELF: usize = 3;

pub fn rotation(now: i64) -> i64 {
    now.div_euclid(ROTATION_SECS)
}

/// What's on the rare shelf now: the same for everyone, new every rotation.
pub fn rare_shelf(now: i64) -> Vec<(&'static str, &'static str, u32, u32)> {
    let mut rng = Rng::seeded(rotation(now) as u64 ^ 0x5EED);
    let mut pool: Vec<usize> = (0..RARE_ITEMS.len()).collect();
    let mut out = vec![];
    while out.len() < SHELF && !pool.is_empty() {
        let i = rng.below(pool.len() as u32) as usize;
        out.push(RARE_ITEMS[pool.remove(i)]);
    }
    out
}

// ---------------------------------------------------------------- the Pokémon a trainer shows on their card

/// How rare a Pokémon is, for ordering (higher is rarer); a shiny counts by its shiny rarity.
fn rarity_rank(m: &Mon) -> u8 {
    let s = m.data();
    match (if m.shiny { sp_shiny_tier(s) } else { sp_tier(s) }).as_str() {
        "divine" => 8,
        "shiny_legendary" => 7,
        "legendary" => 6,
        "ultra_rare" => 5,
        "very_rare" => 4,
        "rare" => 3,
        "uncommon" => 2,
        _ => 1,
    }
}

/// The 5 Pokémon on a trainer's card (the owner, 21 Nov 2026: "each trainer can display their 5 favorite pokemons -
/// existing pokemon will be the default - rarity first"): the ones they chose, else their rarest (then highest level).
pub fn shown(save: &Save) -> Vec<&Mon> {
    let chosen: Vec<&Mon> = save.favorites.iter().filter_map(|id| save.mon(*id)).collect();
    if !chosen.is_empty() {
        return chosen;
    }
    let mut all: Vec<&Mon> = save.mons.iter().collect();
    all.sort_by(|a, b| rarity_rank(b).cmp(&rarity_rank(a)).then(b.level.cmp(&a.level)).then(a.id.cmp(&b.id)));
    all.truncate(5);
    all
}

pub fn set_favorites(save: &mut Save, ids: &[u64]) -> Out {
    if ids.len() > 5 {
        return Err("Your card shows up to 5 Pokémon.".into());
    }
    let mut seen = BTreeSet::new();
    for id in ids {
        if save.mon(*id).is_none() || !seen.insert(*id) {
            return Err("Choose your own Pokémon.".into());
        }
    }
    save.favorites = ids.to_vec();
    Ok(vec![])
}

// ---------------------------------------------------------------- trading

/// Trainer Level needed to trade (the owner, 21 Nov 2026).
pub const TRADE_MIN_LEVEL: u32 = 5;
/// An offer stays open this long.
pub const TRADE_HOURS: i64 = 24;

/// What a Pokémon counts as for trading. Only like for like (the owner, 21 Nov 2026): Legendary for Legendary, Mythical
/// for Mythical, shiny for shiny, shiny Legendary for shiny Legendary, and ordinary for ordinary.
pub fn trade_class(m: &Mon) -> &'static str {
    let s = m.data();
    match (s.myth, s.legend && !s.myth, m.shiny) {
        (true, _, true) => "Shiny Mythical",
        (true, _, false) => "Mythical",
        (_, true, true) => "Shiny Legendary",
        (_, true, false) => "Legendary",
        (_, _, true) => "Shiny",
        _ => "Ordinary",
    }
}

/// The coins a trainer pays for the Pokémon they receive, by its rarity (the owner: "cost to each trade per rarity").
pub fn trade_fee(m: &Mon) -> u64 {
    let s = m.data();
    match (if m.shiny { sp_shiny_tier(s) } else { sp_tier(s) }).as_str() {
        "divine" => 15_000,
        "shiny_legendary" => 10_000,
        "legendary" => 7_500,
        "ultra_rare" => 5_000,
        "very_rare" => 1_000,
        "rare" => 500,
        "uncommon" => 200,
        _ => 100,
    }
}

/// What the offer was made on: if either Pokémon changes before the trade (levels up, evolves), the trade is off.
pub fn snapshot(m: &Mon) -> String {
    format!("{}|{}|{}", m.sp, m.level, m.shiny)
}

/// Whether this trainer may put this Pokémon in a trade. `locked`: their Pokémon already in another open trade.
pub fn can_trade(save: &Save, id: u64, locked: &[u64]) -> Result<(), String> {
    if save.level() < TRADE_MIN_LEVEL {
        return Err(format!("Trading opens at Trainer Level {TRADE_MIN_LEVEL}."));
    }
    let m = save.mon(id).ok_or("That Pokémon isn't there any more.")?;
    let name = &m.data().name;
    if m.away {
        return Err(format!("{name} is at the Training Center."));
    }
    if locked.contains(&id) {
        return Err(format!("{name} is already in another trade."));
    }
    if save.battle.as_ref().is_some_and(|b| b.mine == id || b.fought.contains(&id)) {
        return Err(format!("{name} is in a battle."));
    }
    if save.mons.len() < 2 {
        return Err("A trainer keeps at least one Pokémon.".into());
    }
    Ok(())
}

/// Like for like, or why not.
pub fn check_pair(give: &Mon, want: &Mon) -> Result<(), String> {
    let (a, b) = (trade_class(give), trade_class(want));
    if a != b {
        let what = |c: &str| if c == "Ordinary" { "an ordinary Pokémon".to_string() } else { format!("a {c} Pokémon") };
        return Err(format!("{} is {}, so it can only be traded for {}. {} is {}.", give.data().name, what(a).trim_start_matches("a ").trim_start_matches("an "), what(a), want.data().name, what(b)));
    }
    Ok(())
}

fn take_mon(save: &mut Save, id: u64) -> Option<Mon> {
    let i = save.mons.iter().position(|m| m.id == id)?;
    let m = save.mons.remove(i);
    save.party.retain(|p| *p != id);
    save.favorites.retain(|p| *p != id);
    if save.buddy == id {
        save.buddy = 0;
    }
    if save.party.is_empty() {
        if let Some(first) = save.mons.iter().find(|m| !m.away) {
            save.party.push(first.id);
        }
    }
    Some(m)
}

/// Swaps two Pokémon between two trainers, both paying their fee. A Pokémon that evolves by trading evolves on arrival.
/// Returns the note each trainer finds in their game afterwards.
pub fn execute_trade(a: &mut Save, give: u64, b: &mut Save, want: u64, a_name: &str, b_name: &str, now: i64) -> Result<(String, String), String> {
    let ga = a.mon(give).ok_or("The offered Pokémon isn't there any more.")?.clone();
    let wb = b.mon(want).ok_or("The asked-for Pokémon isn't there any more.")?.clone();
    check_pair(&ga, &wb)?;
    let (fee_a, fee_b) = (trade_fee(&wb), trade_fee(&ga));
    if a.money < fee_a {
        return Err(format!("{a_name} needs {fee_a} coins for the trade fee."));
    }
    if b.money < fee_b {
        return Err(format!("{b_name} needs {fee_b} coins for the trade fee."));
    }
    a.money -= fee_a;
    b.money -= fee_b;
    let mut to_b = take_mon(a, give).expect("checked");
    let mut to_a = take_mon(b, want).expect("checked");
    for m in [&mut to_a, &mut to_b] {
        m.caught = now;
        m.friend = 70;
    }
    let (ida, _) = a.add_mon(to_a);
    let (idb, _) = b.add_mon(to_b);
    let mut notes = vec![];
    for (save, id, other) in [(&mut *a, ida, b_name), (&mut *b, idb, a_name)] {
        let (name, sp, shiny, into) = {
            let m = save.mon(id).expect("just added");
            (m.data().name.clone(), m.sp.clone(), m.shiny, m.data().evolves.iter().find(|e| e.kind == "trade" && gender_ok(e, m)).map(|e| e.into.clone()))
        };
        save.seen.insert(sp.clone());
        save.caught.insert(sp.clone());
        if shiny {
            save.shiny_caught.insert(sp);
        }
        let mut note = format!("Trade complete! {other} sent you {name}.");
        if let Some(into) = into {
            let mut ev = vec![];
            ask_evolution(save, id, &into, &mut ev);
            let new = species(&into).map(|s| s.name.clone()).unwrap_or_default();
            note.push_str(&format!(" {name} can evolve into {new}: you choose in the game."));
        }
        notes.push(note);
    }
    Ok((notes[0].clone(), notes[1].clone()))
}

pub fn trade_migrate(c: &Connection) -> rusqlite::Result<()> {
    c.execute_batch(
        "CREATE TABLE IF NOT EXISTS wild_trades(
           id INTEGER PRIMARY KEY AUTOINCREMENT, from_id INTEGER NOT NULL, to_id INTEGER NOT NULL,
           give INTEGER NOT NULL, want INTEGER NOT NULL, give_snap TEXT NOT NULL, want_snap TEXT NOT NULL,
           status TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '');
         CREATE INDEX IF NOT EXISTS idx_wild_trades_from ON wild_trades(from_id, status);
         CREATE INDEX IF NOT EXISTS idx_wild_trades_to ON wild_trades(to_id, status);",
    )
}

/// A trainer's Pokémon in open trades (they can't be offered again or sent to train).
pub fn locked_mons(c: &Connection, member: i64) -> rusqlite::Result<Vec<u64>> {
    let mut st = c.prepare(
        "SELECT give FROM wild_trades WHERE from_id=?1 AND status IN ('offered','accepted')
         UNION SELECT want FROM wild_trades WHERE to_id=?1 AND status IN ('offered','accepted')",
    )?;
    let v = st.query_map([member], |r| r.get::<_, i64>(0))?.collect::<Result<Vec<_>, _>>()?;
    Ok(v.into_iter().map(|x| x as u64).collect())
}

/// Offers older than a day close by themselves.
pub fn expire_trades(c: &Connection, now: i64) -> rusqlite::Result<usize> {
    c.execute("UPDATE wild_trades SET status='expired', updated=?1 WHERE status IN ('offered','accepted') AND created < ?2", params![now, now - TRADE_HOURS * 3600])
}

// ---------------------------------------------------------------- who may play (the owner, 21 Nov 2026)

/// Wild Adventures is for the vault's admins, and for trainers an admin let in after they asked.
pub fn access_migrate(c: &Connection) -> rusqlite::Result<()> {
    c.execute_batch(
        "CREATE TABLE IF NOT EXISTS wild_access(
           member_id INTEGER PRIMARY KEY, status TEXT NOT NULL, asked_at INTEGER NOT NULL DEFAULT 0,
           decided_at INTEGER NOT NULL DEFAULT 0, decided_by INTEGER NOT NULL DEFAULT 0);
         CREATE TABLE IF NOT EXISTS wild_access_log(
           id INTEGER PRIMARY KEY, at INTEGER NOT NULL, member_id INTEGER NOT NULL DEFAULT 0, who TEXT NOT NULL DEFAULT '',
           what TEXT NOT NULL, path TEXT NOT NULL DEFAULT '');
         CREATE TABLE IF NOT EXISTS wild_admin_log(
           id INTEGER PRIMARY KEY, at INTEGER NOT NULL, admin_id INTEGER NOT NULL DEFAULT 0, admin_name TEXT NOT NULL DEFAULT '',
           what TEXT NOT NULL);",
    )
}

/// Every change an admin makes on the Game Access tab (release 17b; the owner, 22 Nov 2026: "Add notification and logs
/// when any of the admin made changes on the game access tab in Admin Manager"): written here (the newest 2,000 kept)
/// and shown on the tab as Admin Changes, and every other admin is told in their bell (the "staff" kind, so it follows
/// their notification settings). `admin` 0 is the owner's key (no member account).
pub fn log_admin(c: &Connection, at: i64, admin: i64, what: &str) -> rusqlite::Result<()> {
    let who: String = if admin == 0 {
        "The Owner's Key".into()
    } else {
        c.query_row("SELECT name FROM members WHERE id=?1", [admin], |r| r.get(0)).optional()?.unwrap_or_else(|| format!("Admin {admin}"))
    };
    c.execute("INSERT INTO wild_admin_log(at, admin_id, admin_name, what) VALUES (?1, ?2, ?3, ?4)", params![at, admin, who, what])?;
    c.execute("DELETE FROM wild_admin_log WHERE id <= (SELECT MAX(id) FROM wild_admin_log) - 2000", [])?;
    let others: Vec<i64> = c.prepare("SELECT id FROM members WHERE role='admin' AND blocked=0 AND id<>?1 ORDER BY id")?.query_map([admin], |r| r.get(0))?.collect::<Result<_, _>>()?;
    let line = format!("Wild Adventures, Game Access: {who} {what}");
    for a in others {
        crate::sellers::notify_from(c, a, admin, "staff", "", &line, "/admin/wild-access#adminLog")?;
    }
    Ok(())
}

/// The newest admin changes: (when, admin's name, what).
pub fn admin_log(c: &Connection, n: u32) -> rusqlite::Result<Vec<(i64, String, String)>> {
    let mut st = c.prepare("SELECT at, admin_name, what FROM wild_admin_log ORDER BY id DESC LIMIT ?1")?;
    let rows = st.query_map([n], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))?.collect();
    rows
}

/// What a set of chances changed, for the admin log: "Common 50% to 45%, Rare 15% to 20%" (tenths of a percent in).
pub fn describe_chances(names: &[&str], before: &[u32], after: &[u32]) -> String {
    let pct = |v: u32| { let s = format!("{:.1}", f64::from(v) / 10.0); format!("{}%", s.trim_end_matches(".0")) };
    let parts: Vec<String> = names.iter().zip(before.iter().zip(after)).filter(|(_, (a, b))| a != b).map(|(n, (a, b))| format!("{n} {} to {}", pct(*a), pct(*b))).collect();
    if parts.is_empty() { "no change".into() } else { parts.join(", ") }
}

/// What a rarity form's changes do, for the admin log: "Pikachu Rare to Epic (shiny Very Rare to Celestial)"; read before
/// they are saved.
pub fn describe_tier_changes(changes: &[(String, String, String)]) -> String {
    let mut parts = vec![];
    for (slug, t, st) in changes {
        let Some(s) = species(slug) else { continue };
        let (was, was_shiny) = (sp_tier(s), sp_shiny_tier(s));
        let mut bits = vec![];
        if was != *t {
            bits.push(format!("{} to {}", tier_label(&was), tier_label(t)));
        }
        if was_shiny != *st {
            bits.push(format!("shiny {} to {}", tier_label(&was_shiny), tier_label(st)));
        }
        if !bits.is_empty() {
            parts.push(format!("{} {}", s.name, bits.join(", ")));
        }
    }
    let n = parts.len();
    if n == 0 {
        return "no change".into();
    }
    if n > 8 {
        parts.truncate(8);
        parts.push(format!("and {} more", n - 8));
    }
    parts.join("; ")
}

/// The access log (the owner, 21 Nov 2026: "Log authentication attempts and unauthorized access attempts"): turned
/// away from the game, and sign-ins that worked or didn't. `who` is a one-way hash of the device, never its address.
/// Only the newest 5,000 lines are kept.
pub fn log_access(c: &Connection, at: i64, member: i64, who: &str, what: &str, path: &str) -> rusqlite::Result<()> {
    c.execute("INSERT INTO wild_access_log(at, member_id, who, what, path) VALUES (?1, ?2, ?3, ?4, ?5)", params![at, member, who, what, path])?;
    c.execute("DELETE FROM wild_access_log WHERE id <= (SELECT MAX(id) FROM wild_access_log) - 5000", [])?;
    Ok(())
}

/// The newest lines of the access log: (when, member id, their name or "", device, what, address).
pub fn access_log(c: &Connection, n: u32) -> rusqlite::Result<Vec<(i64, i64, String, String, String, String)>> {
    let mut st = c.prepare("SELECT l.at, l.member_id, COALESCE(m.name, ''), l.who, l.what, l.path FROM wild_access_log l LEFT JOIN members m ON m.id = l.member_id ORDER BY l.id DESC LIMIT ?1")?;
    let rows = st.query_map([n], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?, r.get(5)?)))?.collect();
    rows
}

/// "granted", "requested", "denied", or "" (never asked).
pub fn access_status(c: &Connection, member: i64) -> rusqlite::Result<String> {
    Ok(c.query_row("SELECT status FROM wild_access WHERE member_id=?1", [member], |r| r.get(0)).optional()?.unwrap_or_default())
}

/// A trainer asks to play. Returns false when they already may (nothing to ask).
pub fn request_access(c: &Connection, member: i64, now: i64) -> rusqlite::Result<bool> {
    if access_status(c, member)? == "granted" {
        return Ok(false);
    }
    c.execute(
        "INSERT INTO wild_access(member_id, status, asked_at) VALUES (?1, 'requested', ?2)
         ON CONFLICT(member_id) DO UPDATE SET status='requested', asked_at=excluded.asked_at",
        params![member, now],
    )?;
    Ok(true)
}

/// An admin's answer: "grant", "deny" or "revoke".
pub fn decide_access(c: &Connection, member: i64, what: &str, admin: i64, now: i64) -> rusqlite::Result<bool> {
    let status = match what {
        "grant" => "granted",
        "deny" => "denied",
        "revoke" => "denied",
        _ => return Ok(false),
    };
    c.execute(
        "INSERT INTO wild_access(member_id, status, decided_at, decided_by) VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT(member_id) DO UPDATE SET status=excluded.status, decided_at=excluded.decided_at, decided_by=excluded.decided_by",
        params![member, status, now, admin],
    )?;
    Ok(true)
}

/// Requests waiting for an answer (for the number on the Vault Manager's tab).
pub fn access_waiting(c: &Connection) -> i64 {
    c.query_row("SELECT COUNT(*) FROM wild_access WHERE status='requested'", [], |r| r.get(0)).unwrap_or(0)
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
    m.ot.clone_from(&save.name);
    m.area = "village".into();
    m.friend = 120;
    let name = m.data().name.clone();
    save.add_mon(m);
    save.starter_id = save.mons.iter().map(|m| m.id).max().unwrap_or(0);
    save.starter = sp.into();
    save.seen.insert(sp.into());
    save.caught.insert(sp.into());
    *save.items.entry("poke-ball".into()).or_default() += 5;
    *save.items.entry("potion".into()).or_default() += 3;
    Ok(vec![json!({ "t": "text", "text": format!("{name} joined your team!") })])
}

/// Buying at the Pokémart: the shelf, or the rare shelf while an item is on it. Coins only: nothing costs real money.
pub fn buy(save: &mut Save, item: &str, qty: u32, now: i64) -> Out {
    if !(1..=99).contains(&qty) {
        return Err("Buy 1 to 99 at a time.".into());
    }
    let rare = RARE_ITEMS.iter().find(|i| i.0 == item);
    let (name, price) = match (ITEMS.iter().find(|i| i.0 == item), rare) {
        (Some(i), _) => (i.1, i.2),
        (None, Some(r)) => {
            if !rare_shelf(now).iter().any(|x| x.0 == item) {
                return Err(format!("{} isn't on the shelf right now. The rare shelf changes every 6 hours.", r.1));
            }
            if save.rare_rot != rotation(now) {
                save.rare_rot = rotation(now);
                save.rare_bought.clear();
            }
            let bought = save.rare_bought.get(item).copied().unwrap_or(0);
            if bought + qty > r.3 {
                return Err(if bought >= r.3 { format!("{} is sold out for you until the shelf changes.", r.1) } else { format!("You can buy {} more {} until the shelf changes.", r.3 - bought, r.1) });
            }
            (r.1, r.2)
        }
        _ => return Err("That isn't sold here.".into()),
    };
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
    if rare.is_some() {
        *save.rare_bought.entry(item.into()).or_default() += qty;
    }
    Ok(vec![json!({ "t": "text", "text": format!("You bought {qty} × {name}.") })])
}

/// Training points from beating a Pokémon (release 11g): its yield, at most 252 a stat and 510 in all.
pub fn gain_evs(save: &mut Save, id: u64, yield_: [u32; 6]) {
    if let Some(m) = save.mon_mut(id) {
        for (i, y) in yield_.iter().enumerate() {
            let room = 510u32.saturating_sub(m.evs.iter().sum());
            let add = (*y).min(252 - m.evs[i].min(252)).min(room);
            m.evs[i] += add;
        }
    }
}

/// The Mints (release 11g): each sets the nature its stats follow.
pub const MINTS: [(&str, &str); 7] = [
    ("adamant-mint", "Adamant"), ("jolly-mint", "Jolly"), ("modest-mint", "Modest"), ("timid-mint", "Timid"),
    ("bold-mint", "Bold"), ("calm-mint", "Calm"), ("serious-mint", "Serious"),
];

/// An item from the bag on a Pokémon, outside a battle: healing, a Rare Candy, or an evolution stone.
pub fn use_item(save: &mut Save, item: &str, id: u64, now: i64, rng: &mut Rng) -> Out {
    if save.battle.is_some() {
        return Err("Finish the battle first.".into());
    }
    let taking_back = item == "everstone" && save.mon(id).is_some_and(|m| m.everstone);
    if save.items.get(item).copied().unwrap_or(0) == 0 && !taking_back {
        return Err(format!("You don't have any {}s.", item_name(item)));
    }
    if item == "rare-candy" {
        let m = save.mon(id).ok_or("That Pokémon isn't yours.")?;
        if m.level >= 100 {
            return Err(format!("{} is already Lv. 100.", m.data().name));
        }
        if m.away {
            return Err(format!("{} is at the Training Center.", m.data().name));
        }
        let need = xp_for(&m.data().growth, m.level + 1).saturating_sub(m.xp).max(1);
        take_item(save, item)?;
        let mut ev = vec![];
        gain_xp(save, id, need, now, rng, &mut ev);
        return Ok(ev);
    }
    // The Ability Capsule, Mints and the Everstone (release 11g).
    if item == "ability-capsule" || item == "everstone" || MINTS.iter().any(|x| x.0 == item) {
        let m = save.mon_mut(id).ok_or("That Pokémon isn't yours.")?;
        let name = m.data().name.clone();
        let text = if item == "ability-capsule" {
            let list = m.data().abilities.clone();
            if list.len() < 2 {
                return Err(format!("{name} has only one ability."));
            }
            let now_slot = m.aslot.map_or((engine::mix(m.id) % 2) as usize, usize::from) % list.len();
            m.aslot = Some(((now_slot + 1) % 2) as u8);
            format!("{name}'s ability became {}!", abilities::title(m.ability()))
        } else if item == "everstone" {
            if m.everstone {
                m.everstone = false;
                *save.items.entry("everstone".into()).or_default() += 1;
                return Ok(vec![json!({ "t": "text", "text": format!("{name} gave back its Everstone. It can evolve again.") })]);
            }
            m.everstone = true;
            format!("{name} is holding an Everstone. It won't evolve by level or friendship (stones still work). Use another on it to take it back.")
        } else {
            let nat = MINTS.iter().find(|x| x.0 == item).map(|x| x.1).unwrap_or("Serious");
            if m.eff_nature() == nat {
                return Err(format!("{name}'s stats already follow {nat}."));
            }
            m.mint = nat.to_string();
            format!("{name}'s stats now follow the {nat} nature.")
        };
        take_item(save, item)?;
        return Ok(vec![json!({ "t": "text", "text": text })]);
    }
    let m = save.mon_mut(id).ok_or("That Pokémon isn't yours.")?;
    if item.ends_with("-stone") {
        let e = m.data().evolves.iter().find(|e| e.kind == "item" && e.item == item && gender_ok(e, m)).cloned();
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
        if save.mon(*id).is_some_and(|m| m.away) {
            return Err("That Pokémon is at the Training Center.".into());
        }
    }
    save.party = ids.to_vec();
    Ok(())
}

// ---------------------------------------------------------------- Nurse Joy (release 11c)
//
// The owner (21 Nov 2026): healing and reviving cost a fee; the six team places with their HP, which need healing, the
// total before paying; no charge for a Pokémon at full HP; not enough coins, no healing. Healing restores all HP and
// clears every condition. Fees follow the coins a win gives (7 a level of the Pokémon beaten).

/// Coins to heal one Pokémon: a fainted one 10 a level; a hurt one up to 4 a level by the HP it lost (at least 5);
/// at full HP nothing (a condition alone is cleared for free).
pub fn heal_fee(m: &Mon) -> u64 {
    let max = u64::from(m.max_hp().max(1));
    if m.hp == 0 {
        return u64::from(m.level) * 10;
    }
    let lost = max - u64::from(m.hp.min(m.max_hp()));
    if lost == 0 {
        return 0;
    }
    (u64::from(m.level) * 4 * lost).div_ceil(max).max(5)
}

/// What Nurse Joy shows: the team (and a Buddy from Storage), each with its HP, condition and fee.
pub fn heal_quote(save: &Save) -> Out {
    let slots: Vec<Value> = save
        .walking_with()
        .iter()
        .filter_map(|id| save.mon(*id))
        .map(|m| {
            json!({ "id": m.id, "name": m.data().name, "dex": m.data().id, "shiny": m.shiny, "level": m.level, "hp": m.hp, "max": m.max_hp(),
                    "status": m.status, "fainted": m.hp == 0, "needs": m.hp < m.max_hp() || !m.status.is_empty(), "fee": heal_fee(m), "buddy": m.id == save.buddy && !save.party.contains(&m.id) })
        })
        .collect();
    Ok(vec![json!({ "t": "quote", "slots": slots, "money": save.money })])
}

/// Heals the chosen Pokémon (all of them that need it when none are named) once the fee is paid.
pub fn heal_at_center(save: &mut Save, chosen: &[u64]) -> Out {
    if save.battle.is_some() {
        return Err("Finish the battle first.".into());
    }
    let with = save.walking_with();
    let ids: Vec<u64> = with.iter().copied().filter(|id| chosen.is_empty() || chosen.contains(id)).filter(|id| save.mon(*id).is_some_and(|m| m.hp < m.max_hp() || !m.status.is_empty())).collect();
    if ids.is_empty() {
        return Ok(vec![json!({ "t": "text", "text": "Your Pokémon are already fighting fit!" })]);
    }
    let total: u64 = ids.iter().filter_map(|id| save.mon(*id)).map(heal_fee).sum();
    if save.money < total {
        return Err(format!("Healing costs {total} coins and you have {}. Win some battles and come back!", save.money));
    }
    save.money -= total;
    for id in &ids {
        if let Some(m) = save.mon_mut(*id) {
            m.heal();
        }
    }
    let text = if total == 0 { "Your Pokémon are fighting fit!".to_string() } else { format!("That's {total} coins. Your Pokémon are fighting fit!") };
    Ok(vec![json!({ "t": "healed", "paid": total, "mons": ids, "text": text })])
}

// ---------------------------------------------------------------- Professor Oak's transfers (release 11c)
//
// The owner (21 Nov 2026): a trainer can send a Pokémon they own to the lab for good, for coins. Not the team, a
// house's yard, training, a trade offer, a battle, the Buddy or the starter; shiny and Rare-or-rarer Pokémon need the
// trainer to say they understand; a confirmation first; never paid twice (each request is saved alone, and a second
// one finds the Pokémon gone).

/// Coins for a transfer: by rarity (a shiny counts its shiny rarity), plus a bonus at Lv. 50, 75 and 100.
pub fn transfer_reward(m: &Mon) -> u64 {
    let tier = if m.shiny { mon_tier_shiny(&m.sp) } else { mon_tier(&m.sp) };
    let base = match tier {
        "common" => 20,
        "uncommon" => 100,
        "rare" => 500,
        "very_rare" => 1000,
        "ultra_rare" => 2000,
        "legendary" => 5000,
        "shiny_legendary" => 10000,
        "divine" => 20000,
        _ => 20,
    };
    let bonus = match m.level {
        100.. => 5000,
        75..=99 => 2500,
        50..=74 => 1000,
        _ => 0,
    };
    base + bonus
}

/// Shiny, or Rare and rarer: the trainer must say they understand before it goes.
pub fn transfer_needs_notice(m: &Mon) -> bool {
    let tier = if m.shiny { mon_tier_shiny(&m.sp) } else { mon_tier(&m.sp) };
    m.shiny || !matches!(tier, "common" | "uncommon")
}

/// The trainer's starter Pokémon (or what it evolved into): the oldest of the trainer's Pokémon from its line.
pub fn starter_id(save: &Save) -> u64 {
    if save.starter_id != 0 {
        return save.starter_id;
    }
    if save.starter.is_empty() {
        return 0;
    }
    let mut line = vec![save.starter.clone()];
    let mut i = 0;
    while i < line.len() {
        if let Some(s) = species(&line[i]) {
            for e in &s.evolves {
                if !line.contains(&e.into) {
                    line.push(e.into.clone());
                }
            }
        }
        i += 1;
    }
    save.mons.iter().filter(|m| line.contains(&m.sp)).map(|m| m.id).min().unwrap_or(0)
}

/// Why a Pokémon can't go to the lab now, if it can't.
pub fn transfer_block(save: &Save, m: &Mon, locked: &[u64]) -> Option<&'static str> {
    if save.party.contains(&m.id) {
        Some("On your team")
    } else if m.id == save.buddy {
        Some("Your Buddy")
    } else if m.id == starter_id(save) {
        Some("Your starter")
    } else if save.home.contains(&m.id) {
        Some("In your house's yard")
    } else if m.away {
        Some("Training")
    } else if locked.contains(&m.id) {
        Some("In a trade offer")
    } else {
        None
    }
}

/// What Professor Oak shows: every Pokémon not on the team, with its reward and why it can't go if it can't.
pub fn transfer_list(save: &Save, locked: &[u64]) -> Out {
    let list: Vec<Value> = save
        .mons
        .iter()
        .filter(|m| !save.party.contains(&m.id))
        .map(|m| {
            json!({ "id": m.id, "name": m.data().name, "dex": m.data().id, "shiny": m.shiny, "level": m.level, "tier": if m.shiny { mon_tier_shiny(&m.sp) } else { mon_tier(&m.sp) },
                    "reward": transfer_reward(m), "notice": transfer_needs_notice(m), "blocked": transfer_block(save, m, locked) })
        })
        .collect();
    Ok(vec![json!({ "t": "transfers", "mons": list })])
}

/// Sends one Pokémon to the lab for good and pays its reward. `sure`: the confirmation; `notice_ok`: the trainer
/// said they understand it is shiny or rare.
pub fn transfer(save: &mut Save, id: u64, sure: bool, notice_ok: bool, locked: &[u64]) -> Out {
    if save.battle.is_some() {
        return Err("Finish the battle first.".into());
    }
    let m = save.mon(id).ok_or("That Pokémon isn't yours (it may already be at the lab).")?;
    if let Some(why) = transfer_block(save, m, locked) {
        return Err(format!("{} can't go to the lab: {}.", m.data().name, why.to_lowercase()));
    }
    if !sure {
        return Err("Confirm the transfer first.".into());
    }
    if transfer_needs_notice(m) && !notice_ok {
        return Err("This one is shiny or rare. Tick the box to say you understand it can't come back.".into());
    }
    let reward = transfer_reward(m);
    let name = m.data().name.clone();
    if save.starter_id == 0 {
        save.starter_id = starter_id(save);
    }
    save.mons.retain(|x| x.id != id);
    save.favorites.retain(|x| *x != id);
    save.learn.retain(|x| x.0 != id);
    save.evolutions.retain(|x| x.0 != id);
    save.money += reward;
    save.transferred += 1;
    Ok(vec![json!({ "t": "transferred", "mon": id, "reward": reward, "text": format!("{name} went to Professor Oak's lab. You got {reward} coins!") })])
}

// ---------------------------------------------------------------- what the browser sees

fn mon_view(m: &Mon) -> Value {
    let s = m.data();
    let next = if m.level >= 100 { m.xp } else { xp_for(&s.growth, m.level + 1) };
    json!({
        "id": m.id, "sp": m.sp, "dex": s.id, "num": if s.num > 0 { s.num } else { s.id }, "name": s.name, "shiny": m.shiny, "level": m.level, "hp": m.hp, "max": m.max_hp(),
        "status": m.status, "xp": m.xp, "xp_from": xp_for(&s.growth, m.level), "xp_next": next,
        "stats": [m.stat(0), m.stat(1), m.stat(2), m.stat(3), m.stat(4), m.stat(5)],
        "moves": m.moves.iter().map(|(k, pp)| { let d = mv(k); json!({ "key": k, "name": d.map(|x| x.name.clone()), "type": d.map(|x| x.kind.clone()), "pp": pp, "max": d.map_or(0, |x| x.pp), "power": d.map_or(0, |x| x.power), "cls": d.map(|x| x.cls.clone()), "sig": s.sig.contains(k) }) }).collect::<Vec<_>>(),
        "friend": m.friend, "ball": m.ball, "caught": m.caught, "area": m.area, "types": s.types, "away": m.away, "bonus": m.bonus,
        "class": trade_class(m), "fee": trade_fee(m), "tier": if m.shiny { sp_shiny_tier(s) } else { sp_tier(s) }, "shape": s.shape,
        "uses": item_uses(m).iter().map(|(k, why)| json!([k, why])).collect::<Vec<_>>(),
        "skills": skills(m), "carry": can_carry(m),
        "found": m.found, "evs": m.evs, "mint": m.mint, "everstone": m.everstone, "nature": m.nature(), "nature_up": engine::NATURES.iter().find(|n| n.0 == m.eff_nature()).map_or(0, |n| if n.1 == n.2 { 0 } else { n.1 }),
        "nature_down": engine::NATURES.iter().find(|n| n.0 == m.eff_nature()).map_or(0, |n| if n.1 == n.2 { 0 } else { n.2 }),
        "ability": abilities::title(m.ability()), "ability_text": DATA.abilities.get(m.ability()).map_or("", |a| a.text.as_str()),
        "ability_played": abilities::PLAYED.contains(&m.ability()), "knack": (abilities::knack(m) * 100.0).round() as u32,
        "ha": m.ha && !s.hidden.is_empty(), "gender": m.gender, "nick": m.nick, "call": m.call(), "pic": pic(m), "form": m.form, "form_name": form_name(m),
        "title": PERSONALITIES[usize::from(m.pers) % PERSONALITIES.len()].1, "pers": PERSONALITIES[usize::from(m.pers) % PERSONALITIES.len()].0,
        "characteristic": m.characteristic(), "height": m.height(), "weight": m.weight(), "size": m.size, "heft": m.heft, "size_class": size_class(m.size),
        "ot": m.ot, "met": m.met, "parents": m.parents, "idno": id_no(m.id), "judge": m.ivs.map(judge), "dna": m.dna,
    })
}

/// A Pokémon in short, for other trainers to see (cards, trades).
pub fn mon_mini(m: &Mon) -> Value {
    let s = m.data();
    json!({ "id": m.id, "sp": m.sp, "dex": s.id, "name": s.name, "level": m.level, "shiny": m.shiny, "types": s.types, "class": trade_class(m), "fee": trade_fee(m), "tier": if m.shiny { sp_shiny_tier(s) } else { sp_tier(s) }, "gender": m.gender, "nick": m.nick, "pic": pic(m), "size": m.size, "title": PERSONALITIES[usize::from(m.pers) % PERSONALITIES.len()].1, "dna": m.dna })
}

/// Everything the game screen needs about a trainer.
pub fn view(save: &Save, now: i64) -> Value {
    let party: Vec<Value> = save.party.iter().filter_map(|id| save.mon(*id)).map(mon_view).collect();
    let storage: Vec<Value> = save.mons.iter().filter(|m| !save.party.contains(&m.id) && !m.away).map(mon_view).collect();
    let cap = train_cap(save.level());
    let daycare: Vec<Value> = save.daycare.iter().filter_map(|t| {
        let m = save.mon(t.mon)?;
        let (hours, xp, points) = training_so_far(t, m, cap, now);
        let level_now = level_for(&m.data().growth, m.xp + xp).max(m.level);
        Some(json!({ "mon": mon_view(m), "start": t.start, "hours": t.hours, "focus": t.focus, "level": t.level, "done_hours": (hours * 10.0).round() / 10.0, "ends": t.start + i64::from(t.hours) * 3600, "xp": xp, "level_now": level_now, "points": points }))
    }).collect();
    let level = save.level();
    json!({
        "look": save.look, "name": save.name, "starter": save.starter, "intro": save.intro, "money": save.money,
        "level": level, "xp": save.xp, "xp_from": trainer_xp_for(level), "xp_next": trainer_xp_for(level + 1),
        "map": save.map, "x": save.x, "y": save.y, "dir": save.dir,
        "party": party, "storage": storage, "items": save.items, "seen": save.seen, "caught": save.caught, "shiny_caught": save.shiny_caught,
        "badges": save.badges.iter().map(|(k, at)| json!({ "key": k, "at": at })).collect::<Vec<_>>(),
        "battles": save.battles, "wins": save.wins, "catches": save.catches,
        "battle": save.battle.as_ref().map(battle_view),
        "pending": save.pending.as_ref().map(|p| json!({ "wild": mon_view(&p.wild), "area": p.area, "tier": p.tier })),
        "buddy": save.buddy, "buddy_left": save.buddy_left, "buddy_every": BUDDY_STEPS, "steps": save.steps,
        "favorites": save.favorites, "shown": shown(save).iter().map(|m| m.id).collect::<Vec<_>>(),
        "rare": json!({ "shelf": rare_shelf(now).iter().map(|r| json!({ "key": r.0, "name": r.1, "price": r.2, "left": r.3.saturating_sub(if save.rare_rot == rotation(now) { save.rare_bought.get(r.0).copied().unwrap_or(0) } else { 0 }) })).collect::<Vec<_>>(), "ends": (rotation(now) + 1) * ROTATION_SECS }),
        "inbox": save.inbox, "trade_min": TRADE_MIN_LEVEL, "pass": save.pass,
        "rev": save.rev, "riding": save.riding, "travel_level": TRAVEL_TRAINER_LEVEL, "travel_mon_level": TRAVEL_MON_LEVEL,
        "towns": TOWNS.iter().map(|t| json!({ "id": t.0, "name": t.1, "region": REGION_NAMES.get(t.2).copied().unwrap_or(""), "map": t.3, "x": t.4, "y": t.5, "open": town_open(save, t.0) })).collect::<Vec<_>>(),
        "rank": rank(level), "rewards": LEVEL_REWARDS.iter().map(|r| json!({ "level": r.0, "name": r.1, "text": r.2, "live": r.3, "reached": level >= r.0 })).collect::<Vec<_>>(),
        "home": save.home.iter().filter_map(|id| save.mon(*id)).map(mon_view).collect::<Vec<_>>(),
        "home_house": save.home_house,
        "finds_today": save.finds_today, "finds_a_day": FINDS_A_DAY,
        "storage_cap": storage_cap(level), "visited": save.visited, "buddy_steps": save.buddy_steps, "pvp_battles": save.pvp_battles, "pvp_wins": save.pvp_wins,
        "evolutions": save.evolutions.iter().filter_map(|(id, into)| { let m = save.mon(*id)?; let s = species(into)?; Some(json!({ "mon": id, "into": into, "name": m.data().name, "into_name": s.name, "dex": m.data().id, "into_dex": s.id, "shiny": m.shiny })) }).collect::<Vec<_>>(),
        "daycare": daycare, "train": json!({ "slots": train_slots(save.level()), "cap": cap, "free_left": FREE_TRAININGS.saturating_sub(save.trainings), "fee_per_level": FEE_PER_LEVEL, "hours": train_hours(level), "now": now }),
        "learn": save.learn.iter().map(|(id, m)| json!({ "mon": id, "move": m })).collect::<Vec<_>>(),
        "night": is_night(now),
        "outbreak": outbreak(now).map(|(aid, sp)| json!({ "area": aid, "area_name": area(&aid).map(|a| a.name.clone()).unwrap_or_default(), "sp": sp, "name": species(&sp).map(|s| s.name.clone()).unwrap_or_default(), "dex": species(&sp).map_or(0, |s| s.id), "ends": (now.div_euclid(DAY_SECS) + 1) * DAY_SECS - now })),
        "shiny_charm": has_charm(save), "charm_kinds": CHARM_KINDS,
        "secrets": secrets_view(save, now),
    })
}

fn battle_view(b: &Battle) -> Value {
    json!({ "foe_left": b.bench.iter().filter(|m| m.hp > 0).count() + usize::from(b.wild.hp > 0), "foe_down": b.foe_down,
        "wild": mon_view(&b.wild), "area": b.area, "tier": b.tier, "npc": b.npc, "trainer": blocker(&b.npc).map(|t| t.name), "legend": b.legend, "mine": b.mine, "must_switch": b.must_switch, "turn": b.turn, "weather": b.field.weather,
        "me_confused": b.me.confused > 0, "foe_confused": b.foe.confused > 0, "me_love": b.me.infatuated, "foe_love": b.foe.infatuated,
        "me_stages": b.me.stages, "foe_stages": b.foe.stages, "me_seeded": b.me.seeded, "foe_seeded": b.foe.seeded, "field": engine::field_view(&b.field) })
}

// ---------------------------------------------------------------- secret places (release 16h)
//
// The owner's plan (22 Nov 2026): three secret places in every region; Team Rocket (or, on the coast, a pirate crew of
// the game's own, the Blacktide Crew) blocking the way into one, all of whom must be beaten one on one; a story in
// another; one open only at night, at low tide, or once a puzzle is solved. Inside, Epic and rarer Pokémon turn up more
// often, and each place has a featured Legendary or Mythical Pokémon. The owner: "the nine picks shouldnt be locked,
// there must be an engine that randomizes them within the game but they must stay aligned within the biome and any story
// connected in it must perfectly be consistent". So each place's pick comes from the Legendary and Mythical Pokémon of
// its region's generations whose types belong to the place, drawn for each trainer from their own seed, and it stays
// the same until they catch it; then the place draws another (never the same one twice running). Every line of the
// story is filled in from the picked Pokémon's own record (its name, its kind, its type and its Pokédex entry), so the
// story always matches the Pokémon that appears.

/// A secret place: its id (an area of the data, `secret`), name, region (0, 1, 2), how it opens (blockade, story,
/// night, tide, puzzle), the types its featured Pokémon may have, the featured Pokémon's level, the trainers who block
/// it, and the Trainer Level it asks for.
pub struct Secret {
    pub id: &'static str,
    pub name: &'static str,
    pub region: usize,
    pub kind: &'static str,
    pub types: &'static [&'static str],
    pub level: u32,
    pub trainers: &'static [&'static str],
    pub unlock: u32,
}
pub const SECRETS: [Secret; 9] = [
    Secret { id: "old_mill", name: "Old Mill Hideout", region: 0, kind: "blockade", types: &["water", "electric", "ice"], level: 40, trainers: &["rocket_mill_1", "rocket_mill_2", "rocket_mill_3"], unlock: 8 },
    Secret { id: "clockwork_grove", name: "Clockwork Grove", region: 0, kind: "story", types: &["psychic", "grass", "fairy", "bug"], level: 40, trainers: &[], unlock: 8 },
    Secret { id: "starfall_meadow", name: "Starfall Meadow", region: 0, kind: "night", types: &["flying", "fairy", "psychic"], level: 40, trainers: &[], unlock: 8 },
    Secret { id: "ember_sanctum", name: "Ember Sanctum", region: 1, kind: "blockade", types: &["fire", "rock", "ground", "steel"], level: 50, trainers: &["rocket_sanctum_1", "rocket_sanctum_2", "rocket_sanctum_3"], unlock: 15 },
    Secret { id: "wishing_spring", name: "Wishing Spring", region: 1, kind: "story", types: &["water", "psychic", "fairy"], level: 50, trainers: &[], unlock: 15 },
    Secret { id: "mirror_halls", name: "Mirror Halls", region: 1, kind: "puzzle", types: &["psychic", "ghost", "dark", "ice", "steel"], level: 50, trainers: &[], unlock: 15 },
    Secret { id: "blacktide_cove", name: "Blacktide Cove", region: 2, kind: "blockade", types: &["water", "dark", "flying", "electric"], level: 60, trainers: &["pirate_deckhand", "pirate_gunner", "pirate_captain"], unlock: 25 },
    Secret { id: "silent_lighthouse", name: "Silent Lighthouse", region: 2, kind: "puzzle", types: &["psychic", "fairy", "normal", "dragon", "fire"], level: 60, trainers: &[], unlock: 25 },
    Secret { id: "diamond_grotto", name: "Diamond Grotto", region: 2, kind: "tide", types: &["rock", "ground", "steel", "fairy"], level: 60, trainers: &[], unlock: 25 },
];
pub fn secret(id: &str) -> Option<&'static Secret> {
    SECRETS.iter().find(|s| s.id == id)
}
/// The generations of each region's Pokémon.
pub fn region_gens(region: usize) -> &'static [u32] {
    match region {
        0 => &[1, 2],
        1 => &[3, 4],
        _ => &[5, 6],
    }
}

// ---------------------------------------------------------------- where the trainer is (release 18j)
//
// The game's browser tells the server where the trainer walks; the server checks it (the owner's first rule: "no
// cheating from the browser"). On one map, no faster than running allows (with room for a slow connection); to another
// map only through the doorways that join them; any jump right after Fly, Dig, the house tunnel or the way out.

/// The maps joined by doorways and paths.
const MAP_LINKS: [(&str, &str); 5] = [("valley", "training"), ("valley", "cave"), ("valley", "azure"), ("cave", "emberfall"), ("emberfall", "obsidian")];
pub const MAPS: [&str; 6] = ["valley", "cave", "training", "emberfall", "obsidian", "azure"];
/// The region a map belongs to.
pub fn map_region(map: &str) -> Option<usize> {
    match map {
        "valley" | "cave" | "training" => Some(0),
        "emberfall" | "obsidian" => Some(1),
        "azure" => Some(2),
        _ => None,
    }
}
/// A step to (map, x, y) now: allowed, or why not (the position isn't changed then).
pub fn move_to(save: &mut Save, map: &str, x: i32, y: i32, now: i64) -> Result<(), String> {
    if !MAPS.contains(&map) {
        return Err("There's no such place.".into());
    }
    let free = now <= save.jump_until || save.pos_at == 0;
    if !free {
        if map == save.map {
            let far = (x - save.x).abs() + (y - save.y).abs();
            let secs = (now - save.pos_at).clamp(0, 3600);
            if i64::from(far) > 20 + 12 * secs {
                return Err("Too far.".into());
            }
        } else if !MAP_LINKS.iter().any(|(a, b)| (*a == map && *b == save.map) || (*b == map && *a == save.map)) {
            return Err("Too far.".into());
        }
    }
    save.map = map.into();
    save.x = x;
    save.y = y;
    save.pos_at = now;
    Ok(())
}
/// Through your own house's door to another of your houses (release 17f): the jump that follows is allowed.
pub fn house_go(save: &mut Save, house: u32, houses: &[u32], now: i64) -> Out {
    if save.battle.is_some() {
        return Err("Finish the battle first.".into());
    }
    if !houses.contains(&house) {
        return Err("That isn't your house.".into());
    }
    save.jump_until = now + 30;
    save.riding.clear();
    save.pending = None;
    Ok(vec![])
}

// ---------------------------------------------------------------- travel (release 18g)
//
// The owner, 22 Nov 2026: a Flying Pokémon whose DNA is enough to carry the trainer can fly them to any town of any
// region they have explored and may enter, from its Lv. 30; a Water Pokémon carries them across water and a Fire one
// across lava the same way; a Ground Pokémon (even a Dugtrio) digs to any town like Fly. Trainer Level 20 at least.

/// The towns to fly or dig to: (place, name, region, map, x, y), the spot in front of their Poké Center or their square.
pub const TOWNS: [(&str, &str, usize, &str, i32, i32); 5] = [
    ("village", "Pinewood Village", 0, "valley", 106, 118),
    ("cinderpeak", "Cinderpeak Town", 1, "emberfall", 10, 33),
    ("emberfall", "Emberfall Village", 1, "emberfall", 34, 16),
    ("azureport", "Azureport City", 2, "azure", 7, 86),
    ("seabreeze", "Seabreeze Village", 2, "azure", 13, 131),
];
pub const TRAVEL_TRAINER_LEVEL: u32 = 20;
pub const TRAVEL_MON_LEVEL: u32 = 30;

/// Whether this one Pokémon is big and strong enough to carry its trainer: its own weight (at least 25 kg) and height
/// (at least 0.9 m), which differ from one of its kind to the next (they come from its size and heft, set at birth).
pub fn can_carry(m: &Mon) -> bool {
    m.weight() >= 250 && m.height() >= 9
}
/// What it can do for its trainer away from battles: "fly", "dig", "surf", "lava" (Lv. 30 and up; carrying ones only
/// if they can carry; digging needs no size).
pub fn skills(m: &Mon) -> Vec<&'static str> {
    if m.level < TRAVEL_MON_LEVEL || m.fainted() {
        return vec![];
    }
    let t = &m.data().types;
    let is = |k: &str| t.iter().any(|x| x == k);
    let carry = can_carry(m);
    let mut out = vec![];
    if is("flying") && carry {
        out.push("fly");
    }
    if is("ground") {
        out.push("dig");
    }
    if is("water") && carry {
        out.push("surf");
    }
    if is("fire") && carry {
        out.push("lava");
    }
    out
}
fn town_open(save: &Save, town: &str) -> bool {
    save.visited.iter().any(|v| v == town) && area(town).is_none_or(|a| a.unlock <= save.level() || save.pass)
}
fn skilled<'a>(save: &'a Save, mon: u64, skill: &str) -> Result<&'a Mon, String> {
    if save.level() < TRAVEL_TRAINER_LEVEL {
        return Err(format!("Travelling with Pokémon opens at Trainer Level {TRAVEL_TRAINER_LEVEL}. You're Trainer Level {}.", save.level()));
    }
    if !save.party.contains(&mon) {
        return Err("Choose a Pokémon from your team.".into());
    }
    let m = save.mon(mon).ok_or("Choose a Pokémon from your team.")?;
    if !skills(m).contains(&skill) {
        let name = m.call().to_string();
        let what = match skill { "fly" => "fly you", "dig" => "dig you a tunnel", "surf" => "carry you across water", _ => "carry you across lava" };
        return Err(if m.level < TRAVEL_MON_LEVEL { format!("{name} can {what} from Lv. {TRAVEL_MON_LEVEL}.") } else { format!("{name} can't {what}.") });
    }
    Ok(m)
}
/// Fly or Dig to a town.
pub fn travel(save: &mut Save, mon: u64, town: &str, now: i64) -> Out {
    if save.battle.is_some() {
        return Err("Finish the battle first.".into());
    }
    let skill = save.mon(mon).map(|m| if skills(m).contains(&"fly") { "fly" } else { "dig" }).unwrap_or("fly");
    let name = skilled(save, mon, skill)?.call().to_string();
    let t = TOWNS.iter().find(|t| t.0 == town).ok_or("There's no such town.")?;
    if !town_open(save, town) {
        return Err(format!("You haven't been to {} yet.", t.1));
    }
    save.map = t.3.into();
    save.x = t.4;
    save.y = t.5;
    save.dir = "down".into();
    save.riding.clear();
    save.pending = None;
    save.pos_at = now;
    let text = if skill == "fly" { format!("{name} flew you to {}!", t.1) } else { format!("{name} dug a tunnel to {}!", t.1) };
    Ok(vec![json!({ "t": "travel", "how": skill, "map": t.3, "x": t.4, "y": t.5, "text": text })])
}
/// Ride across water ("surf") or lava ("lava").
pub fn ride(save: &mut Save, mon: u64, kind: &str) -> Out {
    if !matches!(kind, "surf" | "lava") {
        return Err("Ride across what?".into());
    }
    let name = skilled(save, mon, kind)?.call().to_string();
    save.riding = format!("{kind}:{mon}");
    Ok(vec![json!({ "t": "ride", "kind": kind, "mon": mon, "text": format!("{name} is carrying you{}!", if kind == "surf" { " across the water" } else { " over the lava" }) })])
}
/// The riding kept with a step, if it still holds.
pub fn keep_riding(save: &mut Save, ride: &str) {
    let ok = ride.split_once(':').is_some_and(|(k, id)| id.parse::<u64>().is_ok_and(|id| skilled(save, id, k).is_ok()));
    save.riding = if ok { ride.to_string() } else { String::new() };
}
/// Back to the Poké Center of the region (release 18g; the owner: "a non-admin player is getting stuck"): from any
/// spot, out of a wild or game trainer's battle (nothing is lost), off any ride.
pub fn rescue(save: &mut Save, now: i64) -> Out {
    save.battle = None;
    save.pending = None;
    save.riding.clear();
    let (map, x, y) = match save.map.as_str() {
        "emberfall" | "obsidian" => ("emberfall", CINDERPEAK_CENTER.0, CINDERPEAK_CENTER.1),
        "azure" => ("azure", AZUREPORT_CENTER.0, AZUREPORT_CENTER.1),
        _ => (HOME.0, HOME.1, HOME.2 + 2),
    };
    save.map = map.into();
    save.x = x;
    save.y = y;
    save.dir = "down".into();
    save.pos_at = now;
    Ok(vec![json!({ "t": "travel", "how": "rescue", "map": map, "x": x, "y": y, "text": "You're at the Poké Center." })])
}

/// A trainer who blocks a secret place. Their team (release 18b): the ones in `team` first, their ace (`mon`) last.
pub struct Blocker {
    pub id: &'static str,
    pub name: &'static str,
    pub secret: &'static str,
    pub mon: &'static str,
    pub level: u32,
    pub team: &'static [(&'static str, u32)],
    pub before: &'static str,
    pub after: &'static str,
}
pub const BLOCKERS: [Blocker; 9] = [
    Blocker { id: "rocket_mill_1", name: "Team Rocket Grunt", secret: "old_mill", mon: "arbok", level: 22, team: &[("raticate", 20)], before: "This mill is Team Rocket property now. Scram, or my Arbok will make you!", after: "Ugh... Fine, go on. The others won't be so easy." },
    Blocker { id: "rocket_mill_2", name: "Team Rocket Grunt", secret: "old_mill", mon: "golbat", level: 22, team: &[("koffing", 19), ("ekans", 19)], before: "Something is hiding behind the waterwheel, and the boss wants it. You won't get in my way!", after: "How did a kid beat me? The Admin will deal with you." },
    Blocker { id: "rocket_mill_3", name: "Team Rocket Admin", secret: "old_mill", mon: "houndoom", level: 24, team: &[("grimer", 21), ("raticate", 21), ("koffing", 22)], before: "So you're the one causing trouble. Team Rocket doesn't give up what it finds!", after: "Team Rocket is blasting off... Keep the old mill, then. We'll be back!" },
    Blocker { id: "rocket_sanctum_1", name: "Team Rocket Grunt", secret: "ember_sanctum", mon: "mightyena", level: 30, team: &[("stunky", 28), ("croagunk", 29)], before: "The sanctum's flame will power our new machine. Turn around!", after: "My Mightyena... Go on, if you can stand the heat." },
    Blocker { id: "rocket_sanctum_2", name: "Team Rocket Grunt", secret: "ember_sanctum", mon: "skuntank", level: 34, team: &[("sableye", 30), ("glameow", 30), ("seviper", 31)], before: "Nobody gets past me. Skuntank, show them!", after: "Phew... That's it, I'm calling the Admin." },
    Blocker { id: "rocket_sanctum_3", name: "Team Rocket Admin", secret: "ember_sanctum", mon: "honchkrow", level: 35, team: &[("crawdaunt", 31), ("houndoom", 31), ("sharpedo", 32), ("absol", 33)], before: "You followed us all the way up here? Then you'll leave the way you came!", after: "The flame wasn't worth this. Team Rocket, pull out!" },
    Blocker { id: "pirate_deckhand", name: "Blacktide Deckhand", secret: "blacktide_cove", mon: "basculin", level: 40, team: &[("frillish", 38), ("carracosta", 39), ("scraggy", 39)], before: "Arr, this cove belongs to the Blacktide Crew! Walk the plank, landlubber!", after: "Ye fight like a sea storm. The gunner'll stop ye!" },
    Blocker { id: "pirate_gunner", name: "Blacktide Gunner", secret: "blacktide_cove", mon: "clawitzer", level: 41, team: &[("swanna", 39), ("seismitoad", 40), ("barbaracle", 40), ("malamar", 40)], before: "The Captain's treasure stays buried. Clawitzer, fire!", after: "Out of shots... The Captain won't be pleased." },
    Blocker { id: "pirate_captain", name: "Blacktide Captain", secret: "blacktide_cove", mon: "krookodile", level: 44, team: &[("liepard", 41), ("galvantula", 41), ("jellicent", 42), ("zoroark", 42)], before: "So, a young trainer wants my cove. Win, and the chart is yours. Lose, and swim home!", after: "A fair fight, fairly lost. The chart is yours, sailor. Mind what sleeps in the deep pool." },
];
pub fn blocker(id: &str) -> Option<&'static Blocker> {
    BLOCKERS.iter().find(|b| b.id == id)
}

/// Low tide on the coast (release 16h): fifteen minutes of every game hour, after the half hour, a sandbar shows.
pub fn is_low_tide(now: i64) -> bool {
    (1800..2700).contains(&now.rem_euclid(DAY_SECS))
}

/// The Legendary and Mythical Pokémon a secret place may feature: of its region's generations, a type the place has,
/// not a Mega or another form (by number order, so the draw is the same everywhere).
pub fn secret_candidates(sec: &Secret) -> Vec<&'static Species> {
    let gens = region_gens(sec.region);
    let mut list: Vec<&'static Species> = DATA
        .species
        .values()
        .filter(|s| (s.legend || s.myth) && gens.contains(&s.gen) && s.mega.is_empty() && (!s.slug.contains('-') || s.slug == "ho-oh"))
        .filter(|s| s.types.iter().any(|t| sec.types.contains(&t.as_str())))
        .collect();
    list.sort_by_key(|s| s.id);
    list
}
/// This trainer's featured Pokémon at a secret place: drawn from their own seed and the place's round; never the same
/// one twice running when there is a choice.
pub fn secret_pick(save: &Save, sec: &Secret) -> Option<&'static Species> {
    let list = secret_candidates(sec);
    if list.is_empty() {
        return None;
    }
    let draw = |round: u32| -> usize {
        let mut h: u64 = 0xcbf2_9ce4_8422_2325;
        for b in format!("{}|{}|{}|{}", save.started, save.name, sec.id, round).bytes() {
            h ^= u64::from(b);
            h = h.wrapping_mul(0x0100_0000_01b3);
        }
        (h % list.len() as u64) as usize
    };
    let round = save.secret_round.get(sec.id).copied().unwrap_or(0);
    let mut i = draw(round);
    if round > 0 && list.len() > 1 && i == draw(round - 1) {
        i = (i + 1 + (round as usize % (list.len() - 1))) % list.len();
        if i == draw(round - 1) {
            i = (i + 1) % list.len();
        }
    }
    Some(list[i])
}

/// What a type feels like when its Pokémon is near (for the stories).
fn type_feel(t: &str) -> &'static str {
    match t {
        "fire" => "the air shimmers with heat",
        "water" => "the water ripples though there is no wind",
        "electric" => "your hair stands on end and the air crackles",
        "ice" => "your breath turns to frost",
        "psychic" => "a calm voice speaks inside your head",
        "grass" => "every leaf turns to watch you",
        "fairy" => "soft pink light dances in the air",
        "dragon" => "the ground trembles under something ancient",
        "ghost" => "the shadows lean the wrong way",
        "dark" => "the light dims around you",
        "steel" => "metal rings somewhere far off",
        "rock" => "pebbles roll uphill",
        "ground" => "the earth hums under your feet",
        "flying" => "a great wind sweeps past",
        "bug" => "a thousand wings whisper at once",
        "poison" => "a sweet, strange smell drifts by",
        "fighting" => "you feel watched by something very strong",
        _ => "everything goes very still",
    }
}
fn cap_first(s: &str) -> String {
    let mut c = s.chars();
    c.next().map(|f| f.to_uppercase().collect::<String>() + c.as_str()).unwrap_or_default()
}
/// A secret place's story, told with its featured Pokémon: hand-written for each place, its details taken from the
/// Pokémon's own record, so the story and the Pokémon always agree.
pub fn secret_story(sec: &Secret, s: &Species) -> Vec<String> {
    let name = &s.name;
    let kind = if s.genus.is_empty() { "Pokémon".to_string() } else { s.genus.clone() };
    let feel = type_feel(s.types.first().map_or("", |t| t.as_str()));
    let entry = s.entry.replace('\n', " ");
    let book = format!("The old books say: \"{entry}\"");
    let lines: Vec<String> = match sec.id {
        "old_mill" => vec![
            "With Team Rocket gone, the old mill is quiet. Its waterwheel has not turned in years.".into(),
            format!("Behind the wheel, in the dark of the millrace, {feel}."),
            format!("{name}, the {kind}, was hiding here all along. Team Rocket was after it!"),
            book,
            format!("Free at last, {name} wants to see the trainer who chased them away."),
        ],
        "clockwork_grove" => vec![
            "An old clock stands among the trees, its hands stopped at a minute to midnight.".into(),
            format!("You touch its face. The hands begin to turn backwards, and {feel}."),
            format!("Out of the turning light steps {name}, the {kind}."),
            book,
            format!("{name} looks at you as if it has waited a long time to meet you. It wants to see what you can do!"),
        ],
        "starfall_meadow" => vec![
            "Up on this hill the stars feel close enough to touch.".into(),
            "A star falls... and keeps falling, right toward you. It lands in the grass, soft as a feather.".into(),
            format!("The light fades, {feel}, and where it landed stands {name}, the {kind}."),
            book,
            format!("{name} turns to you, bright as the star it came with. It wants a battle!"),
        ],
        "ember_sanctum" => vec![
            "Team Rocket wanted the sanctum's flame. Now it burns on, as it has for a thousand years.".into(),
            format!("As you step close, the flame flares up and {feel}."),
            format!("From the heart of the fire comes {name}, the {kind}, keeper of this place."),
            book,
            format!("{name} will not let just anyone near the flame. Show it you are worthy!"),
        ],
        "wishing_spring" => vec![
            "A spring of perfectly still water, its floor glittering with old coins.".into(),
            format!("You toss in a coin of your own and make a wish. The surface stirs, and {feel}."),
            format!("From the bottom of the spring rises {name}, the {kind}!"),
            book,
            format!("It seems your wish was heard. {name} wants to know if you deserve it!"),
        ],
        "mirror_halls" => vec![
            "The last mirror turns, and every reflection in the hall lines up at once.".into(),
            format!("Your reflection steps away from you. It is not your reflection any more, and {feel}."),
            format!("Out of the glass comes {name}, the {kind}."),
            book,
            format!("{name} has watched you solve the mirrors. Now it wants to test you itself!"),
        ],
        "blacktide_cove" => vec![
            "The Blacktide Crew's chest holds no gold, only an old sea chart with one mark on it: the cove's deepest pool.".into(),
            format!("You kneel by the pool. The surface goes dark, and {feel}."),
            format!("Up from the deep rises {name}, the {kind}. The pirates never dared to wake it."),
            book,
            format!("{name} looks you over. It wants to see if you are braver than the pirates were!"),
        ],
        "silent_lighthouse" => vec![
            "The last note rings out. For the first time in years, the lighthouse shines again.".into(),
            format!("Its beam sweeps the sea and stops on the rocks below. There, {feel}."),
            format!("{name}, the {kind}, has come to the light!"),
            book,
            format!("{name} heard your song across the sea. It wants to meet the one who sang it!"),
        ],
        "diamond_grotto" => vec![
            "At low tide the grotto's walls glitter like a night sky full of stars.".into(),
            format!("In the deepest chamber, {feel}."),
            format!("From among the diamonds comes {name}, the {kind}!"),
            book,
            format!("The tide will turn soon. {name} wants its battle before the sea comes back!"),
        ],
        _ => vec![format!("{name}, the {kind}, appears!")],
    };
    lines.into_iter().map(|l| cap_first(&l)).collect()
}

/// Whether a secret place's featured Pokémon can be met now, and why not.
pub fn secret_ready(save: &Save, sec: &Secret, now: i64) -> Result<(), String> {
    if save.level() < sec.unlock && !save.pass {
        return Err(format!("Something stirs here, but it waits for a stronger trainer. Come back at Trainer Level {}.", sec.unlock));
    }
    match sec.kind {
        "blockade" if !sec.trainers.iter().all(|t| save.beaten.contains(*t)) => Err("Beat everyone guarding this place first.".into()),
        "night" if !is_night(now) => Err("Nothing here but grass and quiet. Come back at night, when the stars are out.".into()),
        "tide" if !is_low_tide(now) => Err("The sea fills the grotto. Come back at low tide.".into()),
        "puzzle" if !save.flags.contains(sec.id) => Err("Something here is waiting to be solved.".into()),
        _ => Ok(()),
    }
}

/// The story at a secret place (release 16h): its lines, told with this trainer's featured Pokémon, and whether a
/// battle can start now.
pub fn secret_tell(save: &Save, id: &str, now: i64) -> Out {
    let sec = secret(id).ok_or("There's nothing here.")?;
    let s = secret_pick(save, sec).ok_or("There's nothing here.")?;
    Ok(match secret_ready(save, sec, now) {
        Ok(()) => vec![json!({ "t": "story", "secret": sec.id, "lines": secret_story(sec, s), "ready": true, "sp": s.slug, "dex": s.id })],
        Err(why) => vec![json!({ "t": "story", "secret": sec.id, "lines": [why], "ready": false })],
    })
}

/// Battle a secret place's featured Pokémon (it can be caught by the usual rules).
pub fn secret_battle(save: &mut Save, id: &str, mon: u64, now: i64, rng: &mut Rng) -> Out {
    if save.battle.is_some() {
        return Err("Finish the battle first.".into());
    }
    let sec = secret(id).ok_or("There's nothing here.")?;
    secret_ready(save, sec, now)?;
    let s = secret_pick(save, sec).ok_or("There's nothing here.")?;
    let wild = Mon::new(&s.slug, legal_level(&s.slug, sec.level, rng), false, rng);
    let tier = tier_key(&sp_tier(s)).to_string();
    let text = format!("{} appeared!", s.name);
    start_special(save, wild, sec.id, &tier, mon, "", sec.id, json!({ "t": "appear", "sp": s.slug, "shiny": false, "tier": tier, "text": text }))
}

/// Battle a trainer who blocks a secret place: one on one, their single Pokémon against the one chosen.
pub fn challenge(save: &mut Save, id: &str, mon: u64, now: i64, rng: &mut Rng) -> Out {
    if save.battle.is_some() {
        return Err("Finish the battle first.".into());
    }
    let t = blocker(id).ok_or("There's nobody here to battle.")?;
    // Release 18g: once beaten, a rematch once a day, their team as strong as yours (for Trainer Exp.).
    let rematch = save.beaten.contains(t.id);
    if rematch && save.rematch.get(t.id) == Some(&game_day(now)) {
        return Err(format!("The {} has battled you today already. Come back tomorrow!", t.name));
    }
    let top = save.party.iter().filter_map(|i| save.mon(*i)).map(|m| m.level).max().unwrap_or(5);
    let lift = if rematch { top.saturating_sub(t.level) } else { 0 };
    // Their whole team (release 18b): the first comes out, the rest wait; their ace comes last.
    let mut team: Vec<Mon> = t.team.iter().chain(std::iter::once(&(t.mon, t.level))).map(|(sp, lv)| { let (k, l) = legal_trainer_mon(sp, (*lv + lift).min(100)); Mon::new(&k, l, false, rng) }).collect();
    let first = team.remove(0);
    let s = first.data();
    let tier = tier_key(&sp_tier(s)).to_string();
    let n = team.len() + 1;
    let text = format!("The {} sent out {}!", t.name, s.name);
    let appear = json!({ "t": "appear", "sp": first.sp, "shiny": false, "tier": tier, "text": text, "trainer": t.name, "team": n });
    let mut ev = start_special(save, first, t.secret, &tier, mon, t.id, "", appear)?;
    ev.insert(0, json!({ "t": "text", "text": format!("The {} wants to battle with {n} Pokémon!", t.name) }));
    if let Some(b) = save.battle.as_mut() {
        b.bench = team;
    }
    Ok(ev)
}

fn start_special(save: &mut Save, wild: Mon, area: &str, tier: &str, mon: u64, npc: &str, legend: &str, appear: Value) -> Out {
    if !save.party.contains(&mon) {
        return Err("Choose a Pokémon from your team.".into());
    }
    let m = save.mon(mon).ok_or("Choose a Pokémon from your team.")?;
    if m.fainted() {
        return Err(format!("{} has fainted. Choose another Pokémon.", m.data().name));
    }
    let mine_name = m.data().name.clone();
    let mut ev = vec![appear];
    ev.push(json!({ "t": "send", "mon": mon, "text": format!("Go! {mine_name}!") }));
    let mut b = Battle { wild, area: area.into(), tier: tier.into(), mine: mon, me: Side::default(), foe: Side::default(), fought: vec![mon], runs: 0, turn: 0, must_switch: false, field: Field::default(), npc: npc.into(), legend: legend.into(), bench: vec![], foe_down: 0, foe_switched: false };
    let mine = save.mon(mon).expect("checked").clone();
    let fk = b.foe_kind();
    abilities::on_enter(&b.wild, false, &mine, &mut b.me, &mut b.field, fk, &mut ev);
    abilities::on_enter(&mine, true, &b.wild, &mut b.foe, &mut b.field, fk, &mut ev);
    save.battle = Some(b);
    save.pending = None;
    Ok(ev)
}

/// A puzzle solved at a secret place (the game checks the answer; only the puzzles' own flags can be set).
pub fn solve(save: &mut Save, id: &str) -> Out {
    let sec = secret(id).filter(|s| s.kind == "puzzle").ok_or("There's no puzzle here.")?;
    save.flags.insert(sec.id.to_string());
    Ok(vec![json!({ "t": "text", "text": "Solved!" })])
}

/// The secret places as the game sees them: which are open, who is beaten.
pub fn secrets_view(save: &Save, now: i64) -> Value {
    json!({
        "beaten": save.beaten, "flags": save.flags, "low_tide": is_low_tide(now),
        "places": SECRETS.iter().map(|s| json!({ "id": s.id, "name": s.name, "kind": s.kind, "unlock": s.unlock, "ready": secret_ready(save, s, now).is_ok() })).collect::<Vec<_>>(),
        "trainers": BLOCKERS.iter().map(|b| json!({ "id": b.id, "name": b.name, "secret": b.secret, "before": b.before, "after": b.after, "beaten": save.beaten.contains(b.id), "rematch": save.beaten.contains(b.id) && save.rematch.get(b.id) != Some(&game_day(now)) })).collect::<Vec<_>>(),
    })
}

/// Rarity chances in a secret place (the owner's plan: Epic and rarer more often, "not too high"): Epic 5.5%, Celestial
/// 1.75%, Divine 0.25%, the rest shared out among the others as everywhere. In ten-thousandths.
pub fn secret_chances() -> [u32; 8] {
    let base = rarity_chances();
    let mut v = [0u32; 8];
    let (epic, cel, div) = (550u32, 175u32, 25u32);
    let low: u32 = base[..5].iter().sum();
    let rest = 10_000 - epic - cel - div;
    for i in 0..5 {
        v[i] = if low > 0 { (u64::from(base[i]) * u64::from(rest) / u64::from(low)) as u32 } else { 0 };
    }
    v[5] = epic;
    v[6] = cel;
    v[7] = div;
    v
}

// ---------------------------------------------------------------- saving

pub fn migrate(c: &Connection) -> rusqlite::Result<()> {
    trade_migrate(c)?;
    access_migrate(c)?;
    pvp::migrate(c)?;
    houses_migrate(c)?;
    c.execute_batch("CREATE TABLE IF NOT EXISTS wild_config(key TEXT PRIMARY KEY, value TEXT NOT NULL);")?;
    load_rarity(c)?;
    load_item_rarity(c)?;
    load_tier_overrides(c)?;
    c.execute_batch(
        "CREATE TABLE IF NOT EXISTS wild_saves(
           member_id INTEGER PRIMARY KEY, data TEXT NOT NULL, caught INTEGER NOT NULL DEFAULT 0, level INTEGER NOT NULL DEFAULT 1,
           created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);",
    )
}

pub fn load(c: &Connection, member: i64) -> rusqlite::Result<Save> {
    let raw: Option<String> = c.query_row("SELECT data FROM wild_saves WHERE member_id=?1", [member], |r| r.get(0)).optional()?;
    let mut s: Save = raw.and_then(|r| serde_json::from_str(&r).ok()).unwrap_or_default();
    upgrade(&mut s);
    home_heal(&mut s, std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_secs() as i64));
    Ok(s)
}

/// Release 16e: a position saved on the old valley moves to the big one, once. In Pinewood Village it moves with the
/// village (by `VALLEY_SHIFT`), so the player stands where they stood; out in the old meadow, lake or forest, which
/// were rebuilt, they wake at home in the village. Other maps are untouched.
pub fn move_to_big_valley(s: &mut Save) {
    if s.valley_v >= 2 {
        return;
    }
    // A position outside the old 96 × 76 valley can only be on the new one already.
    if s.map == "valley" && s.x < 96 && s.y < 76 {
        if s.x >= 18 && s.y >= 37 {
            s.x += VALLEY_SHIFT.0;
            s.y += VALLEY_SHIFT.1;
        } else {
            s.x = HOME.1;
            s.y = HOME.2 + 2;
            s.dir = "down".into();
        }
    }
    s.valley_v = 2;
}

/// Release 16f: the Emberfall Highlands grew to 200 × 150 around Cinderpeak Town and Emberfall Village, which kept
/// their tiles (everything west of x 50, and the village up to its crater gate). A position saved there stays; one in
/// the old Magma Pass or Solstice Crater, which were rebuilt, moves to Cinderpeak's Poké Center; one in the old Obsidian
/// Cavern (40 × 30, rebuilt at 100 × 72) moves to its entrance. Once; positions already outside the old maps are new ones.
pub const CINDERPEAK_CENTER: (i32, i32) = (10, 34);
pub const OBSIDIAN_ENTRANCE: (i32, i32) = (49, 68);
pub fn move_to_big_highlands(s: &mut Save) {
    if s.highlands_v >= 2 {
        return;
    }
    let kept = |x: i32, y: i32| x < 50 || (x <= 66 && y <= 25);
    if s.map == "emberfall" && s.x < 96 && s.y < 72 && !kept(s.x, s.y) {
        (s.x, s.y) = CINDERPEAK_CENTER;
        s.dir = "down".into();
    }
    if s.map == "obsidian" && s.x < 40 && s.y < 30 {
        (s.x, s.y) = OBSIDIAN_ENTRANCE;
        s.dir = "up".into();
    }
    s.highlands_v = 2;
}

/// Release 16g: the Azure Coast grew to 210 × 150 north and east of Azureport City and Seabreeze Village, which moved
/// as a block (everything west of x 42) down by `COAST_SHIFT`. A position saved there moves with them; one on the old
/// bay, reef or island, which were rebuilt, moves to Azureport's Poké Center. Once; positions already outside the old
/// 92 × 72 map are new ones.
pub const COAST_SHIFT: i32 = 78;
pub const AZUREPORT_CENTER: (i32, i32) = (7, 86);
pub fn move_to_big_coast(s: &mut Save) {
    if s.coast_v >= 2 {
        return;
    }
    if s.map == "azure" && s.x < 92 && s.y < 72 {
        if s.x < 42 {
            s.y += COAST_SHIFT;
        } else {
            (s.x, s.y) = AZUREPORT_CENTER;
            s.dir = "down".into();
        }
    }
    s.coast_v = 2;
}

/// Pokémon staying at the trainer's house heal (the owner, 22 Nov 2026: "Add healing power for pokemons left there,
/// just assign hp per min"): 5% of their HP every minute, so full in 20 minutes; a fainted one is back on its feet after
/// its first minute; its condition clears once it's full. Counted in whole minutes from `home_at`, so nothing is lost
/// between visits and the same time never heals twice.
pub const HOME_HEAL_PER_MIN: f64 = 0.05;
pub fn home_heal(s: &mut Save, now: i64) {
    if s.home.is_empty() || s.home_at <= 0 {
        s.home_at = now;
        return;
    }
    let whole = (now - s.home_at).max(0) / 60;
    if whole == 0 {
        return;
    }
    s.home_at += whole * 60;
    for id in s.home.clone() {
        if let Some(m) = s.mon_mut(id) {
            let max = m.max_hp();
            let add = (f64::from(max) * HOME_HEAL_PER_MIN * whole as f64).ceil() as u32; // rounded up: full within 20 minutes
            m.hp = (m.hp + add).min(max);
            if m.hp == max {
                m.status.clear();
                m.sleep = 0;
            }
        }
    }
}

/// A save from before the new experience curves keeps every level, and the same share of the way to the next one.
/// The newest save format: 3 (release 10f, the level tables raised by half).
pub const SAVE_V: u32 = 8;

/// Trainer XP owed for what a trainer did before release 12e (the owner, 21 Nov 2026: "corrective action based on the
/// adjustment of the trainer xp"): 10 for every 150 steps walked, and for each wild win the new 3 a level less the 6 it
/// gave then, the level taken as the middle of the level ranges of the wild places the trainer has been to.
pub fn txp_owed(s: &Save) -> (u64, u64, u32) {
    let walk = (s.steps / TXP_WALK_STEPS) * TXP_WALK;
    let mids: Vec<f64> = s.visited.iter().filter_map(|id| area(id)).filter(|a| !a.wild.is_empty()).map(|a| f64::from(a.levels[0] + a.levels[1]) / 2.0).collect();
    let lvl = if mids.is_empty() { 4.0 } else { mids.iter().sum::<f64>() / mids.len() as f64 };
    let per_win = (lvl * TXP_PER_WILD_LEVEL as f64 - TXP_DEFEAT_WILD as f64).max(0.0);
    (walk, (per_win * f64::from(s.wins)).round() as u64, lvl.round() as u32)
}

/// The signature moves a trainer's Pokémon are the level for and don't know (release 18c): learned at once with room,
/// else asked about.
pub fn offer_signatures(s: &mut Save) {
    for m in s.mons.iter_mut() {
        let sp = m.data();
        for sig in &sp.sig {
            let ready = sp.learn.iter().any(|(lv, x)| x == sig && *lv <= m.level) && mv(sig).is_some();
            if !ready || m.moves.iter().any(|x| &x.0 == sig) {
                continue;
            }
            if m.moves.len() < 4 {
                m.moves.push((sig.clone(), mv(sig).map_or(10, |x| x.pp)));
            } else if !s.learn.iter().any(|x| x.0 == m.id && &x.1 == sig) {
                s.learn.push((m.id, sig.clone()));
            }
        }
    }
}

/// Carries an older save over to today's level tables: every Pokémon and the trainer keep their level and their share
/// of the way to the next one.
pub fn upgrade(s: &mut Save) {
    move_to_big_valley(s);
    move_to_big_highlands(s);
    move_to_big_coast(s);
    if s.v >= SAVE_V {
        return;
    }
    if s.v == 3 {
        // Version 3 → 4: the Trainer XP owed under the new rules, once.
        if !s.starter.is_empty() {
            let (walk, wins, _) = txp_owed(s);
            let mut ev = vec![];
            s.give_trainer_xp(walk + wins, &mut ev);
        }
        s.v = 4;
    }
    if s.v == 4 {
        // Version 4 → 5 (release 13b): every Pokémon it already has gets who it is, decided once from its own number,
        // so nothing it has changes; the trainer is its original trainer, the level it was met at unknown.
        let name = s.name.clone();
        for m in s.mons.iter_mut() {
            give_identity(m, &name);
        }
        s.v = 5;
    }
    if s.v == 5 {
        // Version 5 → 6 (release 13d): every Pokémon it already has gets its DNA, once, from what it already is.
        for m in s.mons.iter_mut() {
            if m.dna.is_empty() {
                m.dna = dna_of_old(m);
            }
        }
        s.v = 6;
    }
    if s.v == 6 || s.v == 7 {
        // Version 6 → 7 (release 18c): a Pokémon caught before signature moves came that is the level to know its own
        // learns it now if it has room, or is asked about it (it wants to learn ..., like any new move). Version 8
        // (release 18f): the same for the new signature moves made for every other kind.
        offer_signatures(s);
        s.v = SAVE_V;
        return;
    }
    if s.v >= SAVE_V {
        return;
    }
    if s.v < 2 {
        // Before 21 Nov 2026: each kind's growth curve, and the trainer at 50·n·(n−1).
        for m in s.mons.iter_mut() {
            let g = species(&m.sp).map(|x| x.growth.clone()).unwrap_or_default();
            let (from, to) = (old_xp_for(&g, m.level), old_xp_for(&g, m.level + 1));
            let frac = if to > from { (m.xp.saturating_sub(from)) as f64 / (to - from) as f64 } else { 0.0 };
            m.xp = MON_TOTAL_V2[m.level.clamp(1, 100) as usize] + (frac.clamp(0.0, 0.99) * band_need(&MON_BANDS_V2, m.level) as f64) as u64;
        }
        let mut lvl = 1u32;
        while lvl < 100 && old_trainer_xp_for(lvl + 1) <= s.xp {
            lvl += 1;
        }
        let (from, to) = (old_trainer_xp_for(lvl), old_trainer_xp_for(lvl + 1));
        let frac = if to > from { (s.xp.saturating_sub(from)) as f64 / (to - from) as f64 } else { 0.0 };
        s.xp = TRAINER_TOTAL_V2[lvl as usize] + (frac.clamp(0.0, 0.99) * band_need(&TRAINER_BANDS_V2, lvl) as f64) as u64;
    }
    // Release 10a–10e tables to today's.
    for m in s.mons.iter_mut() {
        let l = m.level.clamp(1, 100);
        let need = band_need(&MON_BANDS_V2, l).max(1);
        let frac = (m.xp.saturating_sub(MON_TOTAL_V2[l as usize])) as f64 / need as f64;
        m.xp = MON_TOTAL[l as usize] + (frac.clamp(0.0, 0.99) * mon_need(l) as f64) as u64;
    }
    if let Some(b) = s.battle.as_mut() {
        b.wild.xp = xp_for("", b.wild.level);
    }
    if let Some(p) = s.pending.as_mut() {
        p.wild.xp = xp_for("", p.wild.level);
    }
    let mut lvl = 1u32;
    while lvl < 100 && TRAINER_TOTAL_V2[lvl as usize + 1] <= s.xp {
        lvl += 1;
    }
    let need = band_need(&TRAINER_BANDS_V2, lvl).max(1);
    let frac = (s.xp.saturating_sub(TRAINER_TOTAL_V2[lvl as usize])) as f64 / need as f64;
    s.xp = TRAINER_TOTAL[lvl as usize] + (frac.clamp(0.0, 0.99) * band_need(&TRAINER_BANDS, lvl) as f64) as u64;
    s.v = 3;
    upgrade(s);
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
        // The owner's rules (22 Nov 2026); the keys stay: legendary is Epic, shiny_legendary is Celestial.
        let t = |s: &str| { let x = species(s).unwrap(); (x.tier.as_str(), x.shiny_tier.as_str()) };
        assert_eq!(t("pidgey"), ("common", "rare"), "a first stage; shiny: Rare");
        assert_eq!(t("eevee"), ("common", "rare"));
        assert_eq!(t("pichu"), ("common", "rare"), "a baby is a first stage");
        assert_eq!(t("metapod"), ("uncommon", "very_rare"), "a second stage; shiny: Very Rare");
        assert_eq!(t("charizard"), ("uncommon", "very_rare"), "a final stage");
        assert_eq!(t("tauros"), ("uncommon", "very_rare"), "never evolves");
        assert_eq!(t("pikachu"), ("rare", "very_rare"), "one of the owner's four");
        assert_eq!(t("bulbasaur"), ("rare", "very_rare"));
        assert_eq!(t("charizard-mega-x"), ("ultra_rare", "legendary"), "a Mega: Ultra Rare; shiny: Epic");
        assert_eq!(t("dragonite"), ("legendary", "legendary"), "a pseudo-legendary: Epic, shiny or not");
        assert_eq!(t("lapras"), ("legendary", "legendary"), "a special rare kind: Epic");
        assert_eq!(t("celebi"), ("shiny_legendary", "divine"), "Mythical: Celestial; shiny: Divine");
        assert_eq!(t("mewtwo"), ("shiny_legendary", "divine"));
        assert_eq!(t("mewtwo-mega-x"), ("shiny_legendary", "divine"), "a Legendary's Mega: Celestial; shiny: Divine");
        assert_eq!(t("kyogre-primal"), ("shiny_legendary", "divine"));
        assert_eq!(tier_label("legendary"), "Epic");
        assert_eq!(tier_label("shiny_legendary"), "Celestial");
        assert_eq!(species("charizard-mega-x").unwrap().num, 6, "a Mega shows its Pokémon's number");
        assert!(DATA.species.values().all(|s| TIERS.iter().any(|x| x.0 == s.tier) && TIERS.iter().any(|x| x.0 == s.shiny_tier)), "every kind has a real rarity");
        assert!(DATA.species.values().filter(|s| s.legend).all(|s| s.tier == "shiny_legendary" && s.shiny_tier == "divine"), "every Legendary and Mythical: Celestial, shiny Divine");
    }

    /// The owner's check (22 Nov 2026): every Pokémon of a region's generations can really turn up there, Legendary,
    /// Mythical and Mega ones included, and every wild place gives every rarity its chance.
    #[test]
    fn every_pokemon_of_a_region_can_turn_up_there() {
        let gens: [(&str, &[u32]); 3] = [("verdant", &[1, 2]), ("emberfall", &[3, 4]), ("azure", &[5, 6])];
        for (rid, g) in gens {
            let r = DATA.regions.iter().find(|r| r.id == rid).unwrap();
            let wild: Vec<&Area> = r.areas.iter().filter(|a| !a.tied && !a.wild.is_empty()).collect();
            let found = |sp: &str| wild.iter().any(|a| a.wild.iter().any(|w| w.p == sp));
            // (Megas come with Region 5; a female form turns up as its kind's females.)
            for (slug, s) in DATA.species.iter().filter(|(k, s)| g.contains(&s.gen) && s.mega.is_empty() && !DATA.species.values().any(|b| &b.female_form == *k)) {
                assert!(found(slug), "{slug} (Generation {}) can't turn up in {rid}", s.gen);
                if s.legend {
                    assert!(wild.iter().all(|a| a.wild.iter().any(|w| &w.p == slug)), "{slug} is in every wild place of {rid}");
                }
            }
            for a in &wild {
                assert!(a.wild.iter().all(|w| species(&w.p).is_some_and(|s| g.contains(&s.gen))), "only {rid}'s generations in {}", a.id);
                let mut rng = Rng::seeded(11);
                let mut tiers: HashMap<&str, u32> = HashMap::new();
                for _ in 0..100_000 {
                    *tiers.entry(roll_encounter(a, false, &mut rng).unwrap().3).or_default() += 1;
                }
                // Every rarity but Ultra Rare (Megas only, in Regions 5-8); its share goes to the others in proportion.
                assert!(a.wild.iter().all(|w| species(&w.p).is_some_and(|s| s.mega.is_empty())), "no Megas wild in {rid}");
                let weights: Vec<f64> = if a.secret { secret_chances().iter().map(|x| f64::from(*x)).collect() } else { TIERS.iter().map(|t| f64::from(t.2)).collect() };
                let rest: f64 = TIERS.iter().zip(&weights).filter(|(t, _)| t.0 != "ultra_rare").map(|(_, w)| w).sum();
                for (t, w) in TIERS.iter().zip(&weights) {
                    let want = if t.0 == "ultra_rare" { 0.0 } else { 100_000.0 * w / rest };
                    let got = f64::from(*tiers.get(t.0).unwrap_or(&0));
                    assert!((got - want).abs() < want * 0.15 + 30.0, "{} {}: {got} vs {want}", a.id, t.0);
                }
            }
        }
    }

    #[test]
    fn each_kind_of_ground_only_brings_its_own_types() {
        // The owner, 22 Nov 2026: "biomes should only spawn matching pokemon types".
        let mut rng = Rng::seeded(61);
        for region in &DATA.regions {
            for a in region.areas.iter().filter(|a| !a.tied && !a.wild.is_empty()) {
                for (biome, types) in BIOMES {
                    let pooled = biome_area(a, biome).unwrap_or_else(|| panic!("{}: nothing for {biome}", a.id));
                    for _ in 0..300 {
                        let Some((sp, ..)) = roll_encounter_with(&pooled, false, 1.0, &mut rng) else { continue };
                        let s = species(&sp).unwrap();
                        assert!(s.types.iter().any(|t| types.contains(&t.as_str())), "{} on {biome} in {}: {:?}", sp, a.id, s.types);
                    }
                    // Nothing from a place that opens later in the region.
                    let later: std::collections::HashSet<&str> = region.areas.iter().filter(|x| x.unlock > a.unlock).flat_map(|x| x.wild.iter().map(|w| w.p.as_str())).collect();
                    let earlier: std::collections::HashSet<&str> = region.areas.iter().filter(|x| x.unlock <= a.unlock).flat_map(|x| x.wild.iter().map(|w| w.p.as_str())).collect();
                    assert!(pooled.wild.iter().all(|w| earlier.contains(w.p.as_str()) || !later.contains(w.p.as_str())), "{} {biome}", a.id);
                }
            }
        }
        assert!(biome_area(area("meadow").unwrap(), "lava").is_none(), "an unknown ground keeps the place's own list");
    }

    #[test]
    fn every_rarity_has_its_lowest_level_and_later_regions_add_more() {
        let mut rng = Rng::seeded(31);
        for _ in 0..500 {
            assert!((1..=3).contains(&rarity_level("common", 0, &mut rng)));
            assert!((31..=35).contains(&rarity_level("divine", 0, &mut rng)));
            assert!((12..=18).contains(&rarity_level("ultra_rare", 1, &mut rng)), "Region 2 adds 1-3");
            assert!((18..=26).contains(&rarity_level("legendary", 2, &mut rng)), "Region 3 adds 2-6");
        }
        assert_eq!(region_index("meadow"), 0);
        assert_eq!(region_index("emberfall"), 1);
    }

    #[test]
    fn encounters_follow_the_chances() {
        let meadow = area("meadow").unwrap();
        let mut rng = Rng::seeded(7);
        let mut tiers: HashMap<&str, u32> = HashMap::new();
        let mut legends = std::collections::HashSet::new();
        for _ in 0..20_000 {
            let (sp, sh, level, tier) = roll_encounter(meadow, false, &mut rng).unwrap();
            // The meadow's levels (2-10), raised to the rarity's own lowest level in Region 1 (the owner, 22 Nov 2026).
            let (lo, hi) = match tier { "common" => (1, 3), "uncommon" => (3, 5), "rare" => (6, 10), "very_rare" => (8, 12), "ultra_rare" => (11, 15), "legendary" => (16, 20), "shiny_legendary" => (21, 30), _ => (31, 35) };
            assert!(level >= lo.max(2) && level <= hi.max(10), "{tier}: {level}");
            *tiers.entry(tier).or_default() += 1;
            if tier == "shiny_legendary" || tier == "divine" {
                assert!(species(&sp).unwrap().legend, "{sp}");
                legends.insert((sp, sh));
            }
        }
        // The owner's chances (50, 25, 15, 5, 3, 1, 0.9, 0.1); no Megas in Region 1, so Ultra Rare's share is spread.
        let rest: f64 = TIERS.iter().filter(|t| t.0 != "ultra_rare").map(|t| f64::from(t.2)).sum();
        for t in TIERS.iter() {
            let want = if t.0 == "ultra_rare" { 0.0 } else { 20_000.0 * f64::from(t.2) / rest };
            let got = f64::from(*tiers.get(t.0).unwrap_or(&0));
            assert!((got - want).abs() < want * 0.15 + 20.0, "{}: {got} vs {want} {tiers:?}", t.0);
        }
        assert!(legends.len() > 5, "many Legendary kinds turn up in the meadow: {legends:?}");
        // Admins can change the chances; they must add up to 100%.
        let c = Connection::open_in_memory().unwrap();
        migrate(&c).unwrap();
        assert!(set_rarity(&c, [500, 250, 150, 50, 30, 10, 9, 2]).is_err());
        set_rarity(&c, [400, 300, 200, 50, 30, 10, 9, 1]).unwrap();
        assert_eq!(rarity_chances()[0], 400);
        set_rarity(&c, TIERS.map(|t| t.2)).unwrap();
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
        for t in 0..700 {
            if s.lead() != Some(s.party[0]) {
                // The Center's fee (release 11c) is given back, so the run is the same as before.
                let fee: u64 = s.walking_with().iter().filter_map(|id| s.mon(*id)).map(heal_fee).sum();
                s.money += fee;
                heal_at_center(&mut s, &[]).unwrap();
            }
            start_battle(&mut s, "meadow", 1000 + t * 600, &mut rng).unwrap();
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
                let ev = act(&mut s, action, 1000 + t * 600, &mut rng).unwrap();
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
            while let Some((id, _)) = s.evolutions.first().cloned() {
                evolve_answer(&mut s, id, true, 1000 + t * 600).unwrap();
            }
            if s.items.get("poke-ball").copied().unwrap_or(0) == 0 && s.money >= 2000 {
                buy(&mut s, "poke-ball", 10, 0).unwrap();
            }
        }
        assert!(won > 50, "won {won}");
        assert!(caught >= 3, "caught {caught}");
        assert!(s.badges.iter().any(|b| b.0 == "beginner"));
        assert!(s.level() >= 5, "trainer level {}", s.level());
        let lead = s.mons.iter().find(|m| m.id == s.party[0]).unwrap();
        // Slower since release 10f (gains at 60%, levels half as much again): about Lv. 13 after 700 battles.
        assert!(lead.level >= 8, "the starter grew: {}", lead.level);
        assert!(lead.moves.len() <= 4);
        let r = start_battle(&mut s, "cave", 9_000, &mut rng);
        assert!(r.is_ok(), "level 5 opens the cave: {:?}", r.err());
    }

    #[test]
    fn catching_is_harder_at_full_health_and_for_rarer_pokemon() {
        let mut rng = Rng::seeded(3);
        let mut tries = |sp: &str, tier: &str, weaken: bool| -> u32 {
            let mut got = 0;
            for _ in 0..400 {
                let mut s = trainer(&mut rng);
                s.items.insert("poke-ball".into(), 5);
                // Lv. 20: above the low-level bonus (release 11e), so health and rarity are what change.
                let mut w = Mon::new(sp, 20, false, &mut rng);
                if weaken {
                    w.hp = 1;
                }
                s.battle = Some(Battle { wild: w, area: "meadow".into(), tier: tier.into(), mine: s.party[0], me: Side::default(), foe: Side::default(), fought: vec![s.party[0]], runs: 0, turn: 0, must_switch: false, field: Field::default(), npc: String::new(), legend: String::new(), bench: vec![], foe_down: 0, foe_switched: false });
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
        // Shinies half as often in play (release 17c): the charm brings them back to their rarity's chance.
        assert!((SHINY_RATE - 0.5).abs() < 1e-9);
        // A Super Rare Legendary at its last HP in a plain Poké Ball: the owner's table says 50% at a quarter of its
        // health against a Common's 95% (release 17a), so clearly harder, about half as often, but possible.
        let legend = tries("suicune", "ultra_rare", true);
        assert!(legend > 10 && legend * 4 < weak * 3, "{legend} vs {weak}");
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
        s.battle = Some(Battle { wild: w, area: "meadow".into(), tier: "ultra_rare".into(), mine: me, me: Side::default(), foe: Side::default(), fought: vec![me], runs: 0, turn: 0, must_switch: false, field: Field::default(), npc: String::new(), legend: String::new(), bench: vec![], foe_down: 0, foe_switched: false });
        let ev = act(&mut s, Action::Fight { slot: 0 }, 5, &mut rng).unwrap();
        assert!(ev.iter().any(|e| e["result"] == "lost"), "{ev:?}");
        assert_eq!((s.map.as_str(), s.x, s.y), ("valley", 12, 30), "no jump back to the village");
        assert_eq!(s.mons[0].hp, 0, "still fainted: healing is at the Poké Center");
        assert_eq!(s.money, 900);
        assert!(start_battle(&mut s, "meadow", 10, &mut rng).unwrap_err().contains("Poké Center"), "no wild battles until healed");
        heal_at_center(&mut s, &[]).unwrap();
        assert!(s.money < 900, "reviving costs coins (release 11c)");
        assert!(start_battle(&mut s, "meadow", 20, &mut rng).is_ok());
    }

    #[test]
    fn the_master_ball_costs_more_and_catches_more() {
        let price = |k: &str| ITEMS.iter().find(|i| i.0 == k).unwrap().2;
        assert!(price("master-ball") > price("ultra-ball") && price("ultra-ball") > price("great-ball") && price("great-ball") > price("poke-ball"));
        assert_eq!(price("master-ball"), 4500, "the owner, 22 Nov 2026");
        let mut rng = Rng::seeded(11);
        let mut got = |ball: &str| -> u32 {
            let mut n = 0;
            for _ in 0..400 {
                let mut s = trainer(&mut rng);
                s.items.insert(ball.into(), 1);
                let w = Mon::new("lapras", 10, false, &mut rng);
                s.battle = Some(Battle { wild: w, area: "lake".into(), tier: "uncommon".into(), mine: s.party[0], me: Side::default(), foe: Side::default(), fought: vec![s.party[0]], runs: 0, turn: 0, must_switch: false, field: Field::default(), npc: String::new(), legend: String::new(), bench: vec![], foe_down: 0, foe_switched: false });
                let ev = act(&mut s, Action::Catch { ball: ball.into() }, 5, &mut rng).unwrap();
                n += u32::from(ev.iter().any(|e| e["t"] == "caught"));
            }
            n
        };
        let (great, master) = (got("great-ball"), got("master-ball"));
        assert!(master > great + 40, "master {master} vs great {great}");
    }

    #[test]
    fn a_master_ball_catches_epic_to_divine_pokemon() {
        // The owner, 22 Nov 2026: "Despite throwing a lot of master ball to an epic to a divine pokemon - theyre uncachable".
        let mut rng = Rng::seeded(12);
        let mut rate = |sp: &str, tier: &str, ball: &str, hp_part: f64| -> f64 {
            let mut n = 0;
            for _ in 0..600 {
                let mut s = trainer(&mut rng);
                s.items.insert(ball.into(), 1);
                let mut w = Mon::new(sp, 40, false, &mut rng);
                w.hp = ((f64::from(w.max_hp()) * hp_part).round() as u32).max(1);
                s.battle = Some(Battle { wild: w, area: "meadow".into(), tier: tier.into(), mine: s.party[0], me: Side::default(), foe: Side::default(), fought: vec![s.party[0]], runs: 0, turn: 0, must_switch: false, field: Field::default(), npc: String::new(), legend: String::new(), bench: vec![], foe_down: 0, foe_switched: false });
                let ev = act(&mut s, Action::Catch { ball: ball.into() }, 5, &mut rng).unwrap();
                n += u32::from(ev.iter().any(|e| e["t"] == "caught"));
            }
            f64::from(n) / 600.0
        };
        // Lv. 40 (×0.6, release 17c): Divine at full health 3% × 0.6 = 1.8%; at a quarter 20% × 0.6 = 12%; Epic at a
        // quarter 55% × 0.6 = 33%; Divine at a quarter in an Ultra Ball 10% × 0.6 = 6%.
        let divine_full = rate("mewtwo", "divine", "master-ball", 1.0);
        let divine_low = rate("mewtwo", "divine", "master-ball", 0.25);
        let epic_low = rate("dragonite", "legendary", "master-ball", 0.25);
        let ultra_low = rate("mewtwo", "divine", "ultra-ball", 0.25);
        assert!(divine_full < 0.05, "Divine, full health, Master Ball: {divine_full}");
        assert!((0.07..0.18).contains(&divine_low), "Divine, a quarter of its health, Master Ball: {divine_low}");
        assert!((0.26..0.40).contains(&epic_low), "Epic, a quarter of its health, Master Ball: {epic_low}");
        assert!((0.02..0.11).contains(&ultra_low) && ultra_low < divine_low, "Divine, a quarter of its health, Ultra Ball: {ultra_low}");
    }

    #[test]
    fn saved_positions_move_to_the_big_valley_once() {
        let mut s = Save { map: "valley".into(), x: 30, y: 47, ..Default::default() };
        move_to_big_valley(&mut s);
        assert_eq!((s.x, s.y), (110, 121), "in the village: moved with it");
        move_to_big_valley(&mut s);
        assert_eq!((s.x, s.y), (110, 121), "only once");
        let mut out = Save { map: "valley".into(), x: 12, y: 20, ..Default::default() };
        move_to_big_valley(&mut out);
        assert_eq!((out.x, out.y), (HOME.1, HOME.2 + 2), "out in the old wild: home");
        let mut cave = Save { map: "cave".into(), x: 12, y: 20, ..Default::default() };
        move_to_big_valley(&mut cave);
        assert_eq!((cave.x, cave.y, cave.valley_v), (12, 20, 2), "other maps untouched");
        let mut already = Save { map: "valley".into(), x: 150, y: 60, ..Default::default() };
        move_to_big_valley(&mut already);
        assert_eq!((already.x, already.y), (150, 60), "already on the big valley: left alone");
        let new = Save::default();
        assert_eq!(new.valley_v, 0, "a new save is marked when it is first loaded, before it has a position");
        assert!(region_index("orchard") == 0 && region_index("ridge") == 0 && region_index("creek") == 0, "the new places are Region 1's");
    }

    #[test]
    fn saved_positions_move_to_the_big_highlands_once() {
        let mut town = Save { map: "emberfall".into(), x: 24, y: 40, ..Default::default() };
        move_to_big_highlands(&mut town);
        assert_eq!((town.x, town.y), (24, 40), "Cinderpeak kept its tiles");
        let mut village = Save { map: "emberfall".into(), x: 58, y: 20, ..Default::default() };
        move_to_big_highlands(&mut village);
        assert_eq!((village.x, village.y), (58, 20), "so did Emberfall Village");
        let mut pass = Save { map: "emberfall".into(), x: 70, y: 50, ..Default::default() };
        move_to_big_highlands(&mut pass);
        assert_eq!((pass.x, pass.y), CINDERPEAK_CENTER, "the old pass was rebuilt");
        move_to_big_highlands(&mut pass);
        assert_eq!(pass.highlands_v, 2);
        let mut cave = Save { map: "obsidian".into(), x: 20, y: 26, ..Default::default() };
        move_to_big_highlands(&mut cave);
        assert_eq!((cave.x, cave.y), OBSIDIAN_ENTRANCE);
        let mut fresh = Save { map: "emberfall".into(), x: 150, y: 100, ..Default::default() };
        move_to_big_highlands(&mut fresh);
        assert_eq!((fresh.x, fresh.y), (150, 100), "already on the big map");
        assert!(["charred_woods", "ash_steppe", "ember_springs"].iter().all(|a| region_index(a) == 1), "Region 2's new places");
    }

    #[test]
    fn saved_positions_move_to_the_big_coast_once() {
        let mut town = Save { map: "azure".into(), x: 7, y: 8, ..Default::default() };
        move_to_big_coast(&mut town);
        assert_eq!((town.x, town.y), (7, 86), "Azureport moved down with its block");
        move_to_big_coast(&mut town);
        assert_eq!((town.x, town.y), (7, 86), "once");
        let mut bay = Save { map: "azure".into(), x: 60, y: 10, ..Default::default() };
        move_to_big_coast(&mut bay);
        assert_eq!((bay.x, bay.y), AZUREPORT_CENTER, "the old bay was rebuilt");
        let mut fresh = Save { map: "azure".into(), x: 150, y: 120, ..Default::default() };
        move_to_big_coast(&mut fresh);
        assert_eq!((fresh.x, fresh.y), (150, 120), "already on the big coast");
        assert!(["dunes", "palm_jungle", "tide_pools"].iter().all(|a| region_index(a) == 2), "Region 3's new places");
    }

    #[test]
    fn secret_places_pick_a_fitting_pokemon_and_tell_a_matching_story() {
        let mut rng = Rng::seeded(41);
        let mut s = trainer(&mut rng);
        s.started = 12345;
        for sec in &SECRETS {
            let c = secret_candidates(sec);
            assert!(!c.is_empty(), "{} has Pokémon to feature", sec.id);
            assert!(c.iter().all(|p| (p.legend || p.myth) && region_gens(sec.region).contains(&p.gen) && p.types.iter().any(|t| sec.types.contains(&t.as_str()))), "{}: Legendary or Mythical, its region's, its types", sec.id);
            let pick = secret_pick(&s, sec).unwrap();
            assert_eq!(secret_pick(&s, sec).unwrap().slug, pick.slug, "the same until it is caught");
            let story = secret_story(sec, pick);
            assert!(story.iter().any(|l| l.contains(&pick.name)) && story.iter().any(|l| l.contains(&pick.entry.replace('\n', " "))), "{}: the story names {} and quotes its entry", sec.id, pick.name);
            if c.len() > 1 {
                *s.secret_round.entry(sec.id.to_string()).or_default() += 1;
                assert_ne!(secret_pick(&s, sec).unwrap().slug, pick.slug, "{}: caught, so another one next time", sec.id);
            }
            assert!(area(sec.id).is_some_and(|a| a.secret && a.hidden), "{} is a secret area in the data", sec.id);
            assert_eq!(region_index(sec.id), sec.region);
        }
        // Different trainers, different picks somewhere (it is not one fixed list).
        let mut other = s.clone();
        other.name = "Somebody Else".into();
        other.secret_round.clear();
        s.secret_round.clear();
        assert!(SECRETS.iter().any(|sec| secret_pick(&s, sec).unwrap().slug != secret_pick(&other, sec).unwrap().slug));
        // The odds: Epic 5.5%, Celestial 1.75%, Divine 0.25%.
        let c = secret_chances();
        let total: u32 = c.iter().sum();
        assert!((9_990..=10_000).contains(&total) && c[5] == 550 && c[6] == 175 && c[7] == 25);
    }

    #[test]
    fn trainers_bring_a_team_and_both_sides_switch() {
        // Release 18b: 2 to 5 Pokémon a trainer, the ace last; you may switch any time; each one beaten pays; the next
        // comes out; the trainer is beaten only when all are down.
        assert!(BLOCKERS.iter().all(|t| (2..=5).contains(&(t.team.len() + 1))), "2 to 5 each");
        assert!(BLOCKERS.iter().any(|t| t.team.len() + 1 == 5), "some bring 5");
        assert!(BLOCKERS.iter().all(|t| t.team.iter().all(|(sp, _)| species(sp).is_some())));
        let mut rng = Rng::seeded(77);
        let mut s = trainer(&mut rng);
        let (second, _) = s.add_mon(Mon::new("pikachu", 20, false, &mut rng));
        s.party.push(second);
        let mon = s.party[0];
        let ev = challenge(&mut s, "rocket_mill_3", mon, 5, &mut rng).unwrap();
        assert!(ev[0]["text"].as_str().unwrap().contains("4 Pokémon"), "{:?}", ev[0]);
        assert_eq!(s.battle.as_ref().unwrap().bench.len(), 3);
        assert_eq!(s.battle.as_ref().unwrap().bench.last().unwrap().sp, "houndoom", "the ace comes last");
        let ev = act(&mut s, Action::Switch { mon: second }, 5, &mut rng).unwrap();
        assert!(ev.iter().any(|e| e["t"] == "send"), "switching is open in a trainer battle");
        s.mons.iter_mut().for_each(|m| { m.level = 90; m.hp = m.max_hp(); m.moves = vec![("tackle".into(), 35)]; });
        let (mut sent, mut done, coins0, mut sends) = (0, false, s.money, Vec::<String>::new());
        for _ in 0..80 {
            let ev = act(&mut s, Action::Fight { slot: 0 }, 5, &mut rng).unwrap();
            sent += ev.iter().filter(|e| e["t"] == "foe_send").count();
            sends.extend(ev.iter().filter(|e| e["t"] == "foe_send").map(|e| e["mon"]["sp"].as_str().unwrap_or("").to_string()));
            if ev.iter().any(|e| e["t"] == "end") {
                done = true;
                break;
            }
            assert!(!s.beaten.contains("rocket_mill_3"), "not beaten while any is left");
        }
        assert!(done && s.beaten.contains("rocket_mill_3"), "all four beaten");
        assert!(sent >= 3, "the next one came out each time ({sent})");
        assert!(!sends.iter().take(sends.len().saturating_sub(1)).any(|s| s == "houndoom"), "the ace last: {sends:?}");
        assert!(s.money > coins0 + 4 * 7 * 15, "each one beaten pays");
    }

    #[test]
    fn signature_moves_are_known_and_play_their_own_rules() {
        // Release 18c: a Pokémon knows its signature move once it is the level; the rules of a few.
        let mut rng = Rng::seeded(180);
        assert!(species("mewtwo").unwrap().sig.contains(&"psystrike".to_string()));
        for _ in 0..5 {
            let m = Mon::new("mewtwo", 50, false, &mut rng);
            assert!(m.moves.iter().any(|x| x.0 == "psystrike"), "{:?}", m.moves);
            let c = Mon::new("charizard", 36, false, &mut rng);
            assert!(c.moves.iter().any(|x| x.0 == "blast-burn"), "{:?}", c.moves);
        }
        // Blast Burn: the user must recharge next turn.
        let (mut a, mut b) = (Mon::new("charizard", 50, false, &mut rng), Mon::new("snorlax", 50, false, &mut rng));
        let (mut sa, mut sb, mut f) = (Side::default(), Side::default(), Field::default());
        let mut ev = vec![];
        for _ in 0..10 {
            if sa.recharge { break; }
            b.hp = b.max_hp();
            engine::use_move(&mut a, &mut sa, &mut b, &mut sb, &mut f, "blast-burn", true, true, Foe::Wild, &mut rng, &mut ev);
        }
        assert!(sa.recharge, "after a hit it must recharge");
        let mut ev = vec![];
        engine::use_move(&mut a, &mut sa, &mut b, &mut sb, &mut f, "flamethrower", true, true, Foe::Wild, &mut rng, &mut ev);
        assert!(ev.iter().any(|e| e["text"].as_str().is_some_and(|t| t.contains("must recharge"))) && !sa.recharge);
        // Eruption is weaker the less HP the user has; Judgment takes the user's type.
        let er = mv("eruption").unwrap();
        a.hp = a.max_hp() / 2;
        assert_eq!(engine::played_as(er, &a, &sa, &b, &f, &mut rng).unwrap().power, 150 * a.hp / a.max_hp());
        let arc = Mon::new("arceus", 50, false, &mut rng);
        assert_eq!(engine::played_as(mv("judgment").unwrap(), &arc, &sa, &b, &f, &mut rng).unwrap().kind, arc.data().types[0]);
        // King's Shield: a touch lowers the attacker's Attack.
        let mut aeg = Mon::new("aegislash", 50, false, &mut rng);
        let (mut s1, mut s2) = (Side::default(), Side::default());
        let mut ev = vec![];
        engine::use_move(&mut aeg, &mut s1, &mut a, &mut s2, &mut f, "kings-shield", true, true, Foe::Wild, &mut rng, &mut ev);
        assert!(s1.protect && s1.shield == "kings");
        let mut ev = vec![];
        engine::use_move(&mut a, &mut s2, &mut aeg, &mut s1, &mut f, "tackle", false, false, Foe::Wild, &mut rng, &mut ev);
        assert_eq!(s2.stages[0], -1, "{ev:?}");
        // A Pokémon caught before: offered its signature (learned with room, else asked).
        let mut s = trainer(&mut rng);
        let (pk, _) = s.add_mon(Mon::new("pikachu", 55, false, &mut rng));
        s.mon_mut(pk).unwrap().moves = vec![("thunder-shock".into(), 30), ("growl".into(), 40), ("quick-attack".into(), 30), ("thunderbolt".into(), 15)];
        offer_signatures(&mut s);
        assert!(s.learn.contains(&(pk, "volt-tackle".to_string())));
    }

    /// A Pokémon of some kind that has this ability.
    fn with_ability(a: &str, level: u32, rng: &mut Rng) -> Mon {
        let (slug, s) = DATA.species.iter().find(|(_, s)| s.abilities.iter().any(|x| x == a) || s.hidden == a).expect("a kind with it");
        let mut m = Mon::new(slug, level, false, rng);
        match s.abilities.iter().position(|x| x == a) {
            Some(i) => m.aslot = Some(i as u8),
            None => m.ha = true,
        }
        assert_eq!(m.ability(), a);
        m
    }

    #[test]
    fn more_abilities_play_and_each_pokemon_has_its_own_strength() {
        // Release 18d.
        let mut rng = Rng::seeded(184);
        // Every Pokémon's strength is its own, 90% to 110%, from its DNA.
        let ks: Vec<f64> = (0..40).map(|_| abilities::knack(&Mon::new("charmander", 5, false, &mut rng))).collect();
        assert!(ks.iter().all(|k| (0.9..=1.1).contains(k)));
        assert!(ks.windows(2).any(|w| (w[0] - w[1]).abs() > 1e-6), "not all alike");
        let mut c = Mon::new("charmander", 5, false, &mut rng);
        c.dna = "0".repeat(28) + "ffff";
        assert!((abilities::tune(&c, 1.5) - 1.55).abs() < 1e-9 && (abilities::tune(&c, 1.0) - 1.0).abs() < 1e-12);
        // Contrary turns a drop into a rise.
        let con = with_ability("contrary", 30, &mut rng);
        assert_eq!(abilities::stage_change(&con, -1), 1);
        // Moxie: a knockout raises its Attack.
        let mox = with_ability("moxie", 30, &mut rng);
        let (mut side, mut ev) = (Side::default(), vec![]);
        abilities::on_ko(&mox, &mut side, "It", "me", &mut ev);
        assert_eq!(side.stages[0], 1);
        // Regenerator: a third of its HP back when it leaves.
        let mut reg = with_ability("regenerator", 30, &mut rng);
        reg.hp = 1;
        abilities::on_leave(&mut reg);
        assert_eq!(reg.hp, 1 + reg.max_hp() / 3);
        // Pixilate: a Normal move becomes Fairy, and stronger.
        let pix = with_ability("pixilate", 30, &mut rng);
        let tackle = mv("tackle").unwrap();
        let x = engine::played_as(tackle, &pix, &Side::default(), &mox, &Field::default(), &mut rng).unwrap();
        assert_eq!(x.kind, "fairy");
        assert!(x.power > tackle.power);
        // Truant: every other turn it loafs.
        let mut tru = with_ability("truant", 30, &mut rng);
        let mut target = Mon::new("snorlax", 30, false, &mut rng);
        let (mut s1, mut s2, mut f) = (Side::default(), Side::default(), Field::default());
        let mut ev = vec![];
        engine::use_move(&mut tru, &mut s1, &mut target, &mut s2, &mut f, "tackle", true, true, Foe::Wild, &mut rng, &mut ev);
        let mut ev = vec![];
        engine::use_move(&mut tru, &mut s1, &mut target, &mut s2, &mut f, "tackle", true, true, Foe::Wild, &mut rng, &mut ev);
        assert!(ev.iter().any(|e| e["text"].as_str().is_some_and(|t| t.contains("loafing"))), "{ev:?}");
        // Soundproof: sound moves don't touch it.
        let sp = with_ability("soundproof", 30, &mut rng);
        let sound = DATA.moves.values().find(|m| m.flags.contains_key("sound") && m.cls != "status").expect("a sound move");
        assert!(matches!(abilities::absorbs_move(&sp, sound), abilities::Absorb::Immune));
        assert!(abilities::PLAYED.len() >= 175, "{}", abilities::PLAYED.len());
        // Release 18f: every kind has a signature move of its own, and no two kinds share a made one.
        assert!(DATA.species.values().all(|s| !s.sig.is_empty()));
        let made: Vec<&String> = DATA.species.values().flat_map(|s| s.sig.iter()).filter(|k| k.starts_with("made-")).collect();
        let mut names: Vec<&str> = made.iter().map(|k| mv(k).unwrap().name.as_str()).collect();
        names.sort_unstable();
        names.dedup();
        assert!(names.len() >= 600);
        let b = Mon::new("snorlax", 40, false, &mut rng);
        assert!(b.moves.iter().any(|x| species("snorlax").unwrap().sig.contains(&x.0)), "{:?}", b.moves);
    }

    #[test]
    fn travel_with_pokemon_and_the_way_out_when_stuck() {
        // Release 18g.
        let mut rng = Rng::seeded(187);
        let mut s = trainer(&mut rng);
        let (pid, _) = s.add_mon(Mon::new("pidgeot", 36, false, &mut rng));
        let (dug, _) = s.add_mon(Mon::new("dugtrio", 31, false, &mut rng));
        let (lap, _) = s.add_mon(Mon::new("lapras", 30, false, &mut rng));
        let (pid2, _) = s.add_mon(Mon::new("pidgey", 40, false, &mut rng));
        s.party = vec![pid, dug, lap, pid2];
        s.mon_mut(pid).unwrap().heft = 128;
        s.mon_mut(pid).unwrap().size = 128;
        assert!(skills(s.mon(pid).unwrap()).contains(&"fly"), "a Pidgeot carries its trainer");
        assert!(!skills(s.mon(pid2).unwrap()).contains(&"fly"), "a Pidgey is too small, whatever its level");
        assert_eq!(skills(s.mon(dug).unwrap()), vec!["dig"], "even a Dugtrio digs");
        assert!(skills(s.mon(lap).unwrap()).contains(&"surf"));
        s.visited = ["village".to_string(), "cinderpeak".to_string()].into_iter().collect();
        assert!(travel(&mut s, pid, "village", 1000).is_err(), "Trainer Level 20 first");
        s.xp = trainer_xp_for(20);
        travel(&mut s, pid, "village", 1000).unwrap();
        assert_eq!((s.map.as_str(), s.x, s.y), ("valley", 106, 118));
        assert!(travel(&mut s, dug, "azureport", 1000).is_err(), "only places already explored");
        travel(&mut s, dug, "cinderpeak", 1000).unwrap();
        assert_eq!(s.map, "emberfall");
        s.mon_mut(lap).unwrap().level = 29;
        assert!(ride(&mut s, lap, "surf").is_err(), "Lv. 30");
        s.mon_mut(lap).unwrap().level = 30;
        ride(&mut s, lap, "surf").unwrap();
        assert_eq!(s.riding, format!("surf:{lap}"));
        keep_riding(&mut s, &format!("surf:{pid}"));
        assert!(s.riding.is_empty(), "a Pidgeot doesn't surf");
        // Stuck: back to the region's Poké Center, out of any battle.
        s.map = "azure".into();
        s.x = 1;
        s.y = 1;
        s.battle = Some(Battle { wild: Mon::new("pidgey", 3, false, &mut rng), area: "meadow".into(), tier: "common".into(), mine: pid, me: Side::default(), foe: Side::default(), fought: vec![pid], runs: 0, turn: 0, must_switch: false, field: Field::default(), npc: String::new(), legend: String::new(), bench: vec![], foe_down: 0, foe_switched: false });
        rescue(&mut s, 1000).unwrap();
        assert!(s.battle.is_none());
        assert_eq!((s.x, s.y), AZUREPORT_CENTER);
    }

    #[test]
    fn levels_that_make_sense() {
        // Release 18h: no Lv. 24 Rayquaza, no Lv. 20 Dragonite.
        assert_eq!(min_level("rayquaza"), 50);
        assert_eq!(min_level("dragonite"), 55);
        assert_eq!(min_level("dragonair"), 30);
        assert_eq!(min_level("salamence"), 50);
        assert_eq!(min_level("pikachu"), 1, "Pichu's friendship evolution sets no minimum");
        assert!(min_level("raichu") >= 16 && min_level("alakazam") >= 26);
        assert_eq!(min_level("pidgey"), 1);
        let mut rng = Rng::seeded(188);
        assert!((50..=52).contains(&legal_level("rayquaza", 24, &mut rng)));
        assert_eq!(legal_level("pidgey", 3, &mut rng), 3);
        // Every game trainer's team is at a level it can be.
        for t in BLOCKERS {
            for (sp, lv) in t.team.iter().chain(std::iter::once(&(t.mon, t.level))) {
                assert!(*lv >= min_level(sp), "{} has a Lv. {lv} {sp} (lowest {})", t.id, min_level(sp));
            }
        }
        assert_eq!(legal_trainer_mon("weezing", 21), ("koffing".to_string(), 21), "far short: the kind before");
        assert_eq!(legal_trainer_mon("arbok", 18), ("arbok".to_string(), 22), "a little short: raised");
        // Every wild place's every kind, met many times, is never under its lowest.
        let mut rng = Rng::seeded(189);
        for _ in 0..3000 {
            let a = &DATA.regions[rng.below(DATA.regions.len() as u32) as usize];
            let area = &a.areas[rng.below(a.areas.len() as u32) as usize];
            if let Some((sp, sh, lv, tier)) = roll_encounter_with(area, false, 1.0, &mut rng) {
                let (sp, lv, _) = legal_wild(&sp, lv, sh, tier, &mut rng);
                assert!(lv >= min_level(&sp), "{sp} at {lv}");
                assert!(lv <= area.levels[1].max(60) + 30, "{sp} at {lv} in {}", area.id);
            }
        }
        let (k, l, _) = legal_wild("pidgeot", 9, false, "uncommon", &mut rng);
        assert_eq!((k.as_str(), l), ("pidgey", 9), "an everyday kind far short: the one it was");
        let (k, l, _) = legal_wild("dragonite", 15, true, "legendary", &mut rng);
        assert!(k == "dragonite" && l >= 55, "a rare find keeps its kind: {k} {l}");
        {
        }
    }

    #[test]
    fn a_pair_at_a_house_has_an_egg_that_takes_after_both() {
        // Release 18h.
        let mut rng = Rng::seeded(190);
        let mut s = trainer(&mut rng);
        let mut mom = Mon::new("pikachu", 20, false, &mut rng);
        mom.gender = "f".into();
        let mut dad = Mon::new("raichu", 25, true, &mut rng);
        dad.gender = "m".into();
        dad.moves = vec![("thunderbolt".into(), 15), ("quick-attack".into(), 30)];
        mom.moves = vec![("quick-attack".into(), 30), ("growl".into(), 40)];
        let (mo, _) = s.add_mon(mom);
        let (fa, _) = s.add_mon(dad);
        s.home = vec![mo, fa];
        s.home_house = [(mo, 3), (fa, 3)].into_iter().collect();
        let houses = [3];
        assert_eq!(breed_pair(&s, 3, &houses), Some((mo, fa)), "one line, female and male");
        breed_sync(&mut s, &houses, 1000);
        assert!(hatch(&mut s, 3, &houses, 1000 + 60, &mut rng).is_err(), "an hour first");
        let ev = hatch(&mut s, 3, &houses, 1000 + BREED_SECS, &mut rng).unwrap();
        assert_eq!(ev[0]["t"], "hatch");
        let kid = s.mons.last().unwrap().clone();
        assert_eq!(kid.sp, "pichu", "the first of the line");
        assert_eq!(kid.level, 1);
        assert!(kid.parents.contains("Pikachu ♀") && kid.parents.contains("Raichu ♂"));
        assert!(kid.moves.iter().any(|x| x.0 == "quick-attack"), "a move both know: {:?}", kid.moves);
        let (m, f) = (s.mon(mo).unwrap().clone(), s.mon(fa).unwrap().clone());
        let from_parents = (0..16).filter(|i| { let b = &kid.dna[i * 2..i * 2 + 2]; b == &m.dna[i * 2..i * 2 + 2] || b == &f.dna[i * 2..i * 2 + 2] }).count();
        assert!(from_parents >= 10, "most of its DNA from its parents ({from_parents} of 16)");
        // Not two of one gender, not across lines, not Legendaries; a Ditto with anyone.
        s.mon_mut(fa).unwrap().gender = "f".into();
        assert_eq!(breed_pair(&s, 3, &houses), None);
        let (di, _) = s.add_mon(Mon::new("ditto", 30, false, &mut rng));
        s.home.push(di);
        s.home_house.insert(di, 3);
        assert!(breed_pair(&s, 3, &houses).is_some_and(|p| p.1 == di));
    }

    #[test]
    fn the_server_checks_where_the_trainer_is() {
        // Release 18j.
        let mut rng = Rng::seeded(191);
        let mut s = trainer(&mut rng);
        s.map = "valley".into();
        (s.x, s.y) = (100, 100);
        s.pos_at = 1000;
        assert!(move_to(&mut s, "valley", 110, 100, 1001).is_ok(), "walking");
        assert!(move_to(&mut s, "valley", 170, 140, 1002).is_err(), "no flying across the map");
        assert_eq!((s.x, s.y), (110, 100), "a refused step leaves the trainer where they were");
        assert!(move_to(&mut s, "emberfall", 10, 30, 1003).is_err(), "no doorway from the valley to the highlands");
        assert!(move_to(&mut s, "cave", 5, 5, 1004).is_ok() && move_to(&mut s, "emberfall", 1, 34, 1005).is_ok(), "through the cave");
        s.jump_until = 1100;
        assert!(move_to(&mut s, "azure", 7, 86, 1006).is_ok(), "right after a tunnel or Fly");
        assert!(move_to(&mut s, "nowhere", 1, 1, 2000).is_err());
        // Encounters only in the region you're in; a secret place only when it's open.
        s.map = "valley".into();
        s.xp = trainer_xp_for(30);
        assert!(spawn(&mut s, "magma_pass", "", 5000, &mut rng).is_err(), "the highlands from the valley");
        s.last_encounter = 0;
        assert!(spawn(&mut s, "old_mill", "", 5000, &mut rng).is_err(), "the Old Mill before its trainers are beaten");
        for t in ["rocket_mill_1", "rocket_mill_2", "rocket_mill_3"] {
            s.beaten.insert(t.into());
        }
        s.pending = None;
        assert!(spawn(&mut s, "old_mill", "", 5000, &mut rng).is_ok(), "open once they are");
    }

    #[test]
    fn the_end_of_the_turn_comes_even_when_one_fainted() {
        // Release 18j: the survivor's poison and the weather's countdown don't wait.
        let mut rng = Rng::seeded(192);
        let (mut a, mut b) = (Mon::new("machamp", 80, false, &mut rng), Mon::new("caterpie", 2, false, &mut rng));
        a.status = "psn".into();
        a.moves = vec![("tackle".into(), 35)];
        let (mut sa, mut sb, mut f) = (Side::default(), Side::default(), Field::default());
        f.weather = "rain".into();
        f.turns = 3;
        let hp = a.hp;
        let mut ev = vec![];
        engine::run_turn(&mut a, &mut sa, Some("tackle"), &mut b, &mut sb, Some("tackle"), &mut f, Foe::Wild, &mut rng, &mut ev);
        assert_eq!(b.hp, 0, "knocked out");
        assert!(a.hp < hp, "the poison still hurts the one standing");
        assert_eq!(f.turns, 2, "the rain still counts down");
    }

    #[test]
    fn a_trainer_switches_out_of_a_bad_matchup() {
        // Release 18b: a Charmander facing a Water Gun, with a Bulbasaur waiting, is taken back now and then.
        let mut switched = 0;
        for seed in 0..20 {
            let mut rng = Rng::seeded(900 + seed);
            let mut s = trainer(&mut rng);
            let (sq, _) = s.add_mon(Mon::new("squirtle", 8, false, &mut rng));
            s.party = vec![sq];
            s.mon_mut(sq).unwrap().moves = vec![("water-gun".into(), 25)];
            let mut ch = Mon::new("charmander", 30, false, &mut rng);
            ch.moves = vec![("scratch".into(), 35)];
            let mut bu = Mon::new("bulbasaur", 30, false, &mut rng);
            bu.moves = vec![("tackle".into(), 35)];
            s.battle = Some(Battle { wild: ch, area: "old_mill".into(), tier: "common".into(), mine: sq, me: Side::default(), foe: Side::default(), fought: vec![sq], runs: 0, turn: 0, must_switch: false, field: Field::default(), npc: "rocket_mill_1".into(), legend: String::new(), bench: vec![bu], foe_down: 0, foe_switched: false });
            for _ in 0..3 {
                s.mon_mut(sq).unwrap().hp = 999;
                let Ok(ev) = act(&mut s, Action::Fight { slot: 0 }, 5, &mut rng) else { break };
                if ev.iter().any(|e| e["t"] == "foe_back") {
                    assert_eq!(s.battle.as_ref().unwrap().wild.sp, "bulbasaur");
                    switched += 1;
                    break;
                }
            }
        }
        assert!((3..20).contains(&switched), "sometimes, not always: {switched} of 20");
    }

    #[test]
    fn blockade_trainers_block_the_way_and_stay_beaten() {
        let mut rng = Rng::seeded(42);
        let mut s = trainer(&mut rng);
        s.started = 1;
        let mon = s.party[0];
        let sec = secret("old_mill").unwrap();
        assert!(secret_ready(&s, sec, 5).is_err(), "blocked until the trainers are beaten");
        challenge(&mut s, "rocket_mill_1", mon, 5, &mut rng).unwrap();
        assert_eq!(s.battle.as_ref().unwrap().npc, "rocket_mill_1");
        assert!(act(&mut s, Action::Catch { ball: "poke-ball".into() }, 5, &mut rng).is_err(), "no catching");
        assert!(act(&mut s, Action::Run, 5, &mut rng).is_err(), "no running");
        s.battle.as_mut().unwrap().wild.hp = 1;
        s.mons.iter_mut().for_each(|m| { m.level = 60; m.hp = m.max_hp(); m.moves = vec![("tackle".into(), 35)]; });
        let mut done = false;
        for _ in 0..20 {
            let ev = act(&mut s, Action::Fight { slot: 0 }, 5, &mut rng).unwrap();
            if ev.iter().any(|e| e["t"] == "end") {
                done = true;
                break;
            }
        }
        assert!(done && s.beaten.contains("rocket_mill_1"), "beaten, and remembered");
        assert!(challenge(&mut s, "rocket_mill_1", mon, 5, &mut rng).is_err(), "once a day");
        assert!(challenge(&mut s, "rocket_mill_1", mon, 5 + 86_400, &mut rng).is_ok(), "a rematch the next day");
        s.battle = None;
        s.beaten.insert("rocket_mill_2".into());
        s.beaten.insert("rocket_mill_3".into());
        s.xp = trainer_xp_for(10);
        assert!(secret_ready(&s, sec, 5).is_ok(), "all beaten: the place opens");
        assert!(secret_tell(&s, "old_mill", 5).unwrap()[0]["ready"] == true);
        secret_battle(&mut s, "old_mill", mon, 5, &mut rng).unwrap();
        assert_eq!(s.battle.as_ref().unwrap().legend, "old_mill");
        // Night, tide and puzzle gates.
        let night = 22 * 60;
        let star = secret("starfall_meadow").unwrap();
        assert!(secret_ready(&s, star, 12 * 60).is_err() && secret_ready(&s, star, night).is_ok());
        let grotto = secret("diamond_grotto").unwrap();
        s.xp = trainer_xp_for(30);
        assert!(secret_ready(&s, grotto, 100).is_err() && secret_ready(&s, grotto, 2000).is_ok());
        let halls = secret("mirror_halls").unwrap();
        assert!(secret_ready(&s, halls, 100).is_err());
        solve(&mut s, "mirror_halls").unwrap();
        assert!(secret_ready(&s, halls, 100).is_ok());
        assert!(solve(&mut s, "old_mill").is_err(), "only puzzles can be solved");
    }

    #[test]
    fn admin_changes_are_logged_and_other_admins_are_told() {
        let c = Connection::open_in_memory().unwrap();
        c.execute_batch(crate::db::SCHEMA).unwrap();
        c.execute_batch(crate::blocks::SCHEMA).unwrap();
        c.execute_batch(crate::members::SCHEMA).unwrap();
        crate::members::migrate(&c).unwrap();
        crate::db::migrate(&c).unwrap();
        access_migrate(&c).unwrap();
        for (id, name, role) in [(1, "Boss", "admin"), (2, "Helper", "admin"), (3, "Player", "member")] {
            c.execute("INSERT INTO members(id, name, name_key, pass, created_at, updated_at) VALUES (?1, ?2, lower(?2), '', 0, 0)", params![id, name]).unwrap();
            c.execute("UPDATE members SET role=?2 WHERE id=?1", params![id, role]).unwrap();
        }
        log_admin(&c, 100, 1, "let Player in").unwrap();
        log_admin(&c, 200, 0, "gave 500 coins to Player (now 900)").unwrap();
        let log = admin_log(&c, 10).unwrap();
        assert_eq!(log[0], (200, "The Owner's Key".to_string(), "gave 500 coins to Player (now 900)".to_string()));
        assert_eq!(log[1].1, "Boss");
        let told = |m: i64| -> Vec<String> { c.prepare("SELECT message FROM notifications WHERE member_id=?1 AND kind='staff' ORDER BY id").unwrap().query_map([m], |r| r.get(0)).unwrap().map(Result::unwrap).collect() };
        assert_eq!(told(2).len(), 2, "the other admin hears of both");
        assert_eq!(told(1), vec!["Wild Adventures, Game Access: The Owner's Key gave 500 coins to Player (now 900)".to_string()], "not of their own change");
        assert!(told(3).is_empty(), "players aren't told");
        assert_eq!(describe_chances(&["Common", "Rare"], &[500, 150], &[450, 150]), "Common 50% to 45%");
        assert_eq!(describe_chances(&["Common"], &[500], &[500]), "no change");
        assert!(describe_tier_changes(&[("pikachu".into(), "legendary".into(), "very_rare".into())]).starts_with("Pikachu Rare to Epic"));
    }

    /// The owner's catch rules (22 Nov 2026), one by one.
    #[test]
    fn the_owners_catch_tables_and_rules() {
        let mut rng = Rng::seeded(31);
        let battle = |sp: &str, level: u32, tier: &str, hp_part: f64, rng: &mut Rng| {
            let mut w = Mon::new(sp, level, false, rng);
            w.hp = ((f64::from(w.max_hp()) * hp_part).round() as u32).max(1);
            Battle { wild: w, area: "meadow".into(), tier: tier.into(), mine: 1, me: Side::default(), foe: Side::default(), fought: vec![1], runs: 0, turn: 1, must_switch: false, field: Field::default(), npc: String::new(), legend: String::new(), bench: vec![], foe_down: 0, foe_switched: false }
        };
        let s = trainer(&mut rng);
        // The owner's example (release 17c): Divine, Lv. 80, a quarter of its HP, Master Ball: 20% × 0.25 = 5%.
        let ex = battle("mewtwo", 80, "divine", 0.25, &mut rng);
        let p = catch_chance(&s, &ex, "master-ball", 5).unwrap();
        assert!((p - 0.05).abs() < 0.003, "the example: {p}");
        // The tables at their points.
        assert!((base_catch("master", "common", 1.0) - 0.95).abs() < 1e-9);
        assert!((base_catch("ultra", "common", 0.25) - 0.95).abs() < 1e-9);
        assert!((base_catch("great", "shiny_legendary", 0.5) - 0.05).abs() < 1e-9);
        assert!((base_catch("poke", "divine", 1.0) - 0.001).abs() < 1e-9);
        assert!((base_catch("master", "ultra_rare", 0.25) - 0.80).abs() < 1e-9, "Super Rare is the game's Ultra Rare");
        assert!((base_catch("poke", "very_rare", 1.0) - 0.085).abs() < 1e-9, "Very Rare: halfway between Rare and Super Rare");
        assert!((level_catch(50) - 0.5).abs() < 1e-9 && (level_catch(95) - 0.15).abs() < 1e-9 && (level_catch(15) - 0.85).abs() < 1e-9);
        let tiers = ["common", "uncommon", "rare", "very_rare", "ultra_rare", "legendary", "shiny_legendary", "divine"];
        let families = ["poke", "great", "ultra", "master"];
        for f in families {
            for (i, t) in tiers.iter().enumerate() {
                for k in 0..=20 {
                    let hp = f64::from(k) / 20.0;
                    let here = base_catch(f, t, hp);
                    assert!(here <= 1.0, "rule 8");
                    // Rule 2: lower HP is never harder.
                    assert!(base_catch(f, t, (hp - 0.05).max(0.0)) >= here - 1e-12, "{f} {t} {hp}");
                    // Rule 3: rarer is never easier.
                    if i > 0 {
                        assert!(base_catch(f, tiers[i - 1], hp) >= here - 1e-12, "{f} {t} {hp}");
                    }
                }
            }
        }
        // Rule 1: a higher level is never easier, and from Lv. 11 on it gets harder.
        for l in 1..100 {
            assert!(level_catch(l + 1) <= level_catch(l));
        }
        assert!(level_catch(11) < level_catch(10) && level_catch(91) < level_catch(81));
        // Rules 4 and 5: a Master Ball is never certain from Super Rare up, even at Lv. 1 and its last HP and asleep;
        // it is the best ball, and no special ball beats it, whatever its bonus.
        for t in tiers {
            for hp in [1.0, 0.5, 0.25, 0.01] {
                for level in [1, 15, 50, 95] {
                    let mut b = battle("pidgey", level, t, hp, &mut rng);
                    b.turn = 1;
                    b.wild.status = "slp".into();
                    let master = catch_chance(&s, &b, "master-ball", 5).unwrap();
                    if matches!(t, "ultra_rare" | "legendary" | "shiny_legendary" | "divine") {
                        assert!(master < 1.0, "{t}: never certain");
                    }
                    for ball in ["poke-ball", "great-ball", "ultra-ball", "quick-ball", "nest-ball", "level-ball", "net-ball"] {
                        let other = catch_chance(&s, &b, ball, 5).unwrap();
                        assert!(other <= master + 1e-12, "{ball} {t} {hp} Lv. {level}: {other} > {master}");
                    }
                }
            }
        }
        // Each throw on its own: the share caught matches the chance; a miss doesn't hurt the Pokémon (rule 9).
        let mut n = 0;
        for _ in 0..1000 {
            let mut t = trainer(&mut rng);
            t.items.insert("master-ball".into(), 1);
            let mut b = battle("dragonite", 50, "legendary", 0.5, &mut rng);
            b.mine = t.party[0];
            b.fought = vec![t.party[0]];
            let hp = b.wild.hp;
            t.battle = Some(b);
            let ev = act(&mut t, Action::Catch { ball: "master-ball".into() }, 5, &mut rng).unwrap();
            if ev.iter().any(|e| e["t"] == "caught") {
                n += 1;
            } else {
                let after = ev.iter().find(|e| e["t"] == "shake").map(|_| t.battle.as_ref().map(|x| x.wild.hp));
                if let Some(Some(now_hp)) = after {
                    assert_eq!(now_hp, hp, "a miss leaves its HP as it was");
                }
            }
        }
        // Epic, Lv. 50, half its HP, Master Ball: 35% × 0.5 = 17.5% (release 17c).
        assert!((130..=225).contains(&n), "about 17.5% of 1,000: {n}");
    }

    #[test]
    fn a_wild_pokemon_waits_on_the_map_until_the_trainer_engages() {
        let mut rng = Rng::seeded(21);
        let mut s = trainer(&mut rng);
        let pidgey = Mon::new("pidgey", 5, false, &mut rng);
        s.add_mon(pidgey);
        let ev = spawn(&mut s, "meadow", "", 1, &mut rng).unwrap();
        assert_eq!(ev[0]["t"], "spot");
        assert!(s.pending.is_some() && s.battle.is_none(), "nothing happens yet");
        assert!(engage(&mut s, 999, 1).is_err(), "only a Pokémon from the team");
        let second = s.party[1];
        engage(&mut s, second, 1).unwrap();
        assert_eq!(s.battle.as_ref().unwrap().mine, second, "the chosen Pokémon goes out first");
        assert!(s.pending.is_none());
        s.battle = None;
        spawn(&mut s, "meadow", "", 5, &mut rng).unwrap();
        leave(&mut s).unwrap();
        assert!(s.pending.is_none() && engage(&mut s, second, 6).is_err(), "walked away: it's gone");
    }

    #[test]
    fn a_buddy_earns_experience_as_the_trainer_walks() {
        let mut rng = Rng::seeded(22);
        let mut s = trainer(&mut rng);
        let id = s.party[0];
        set_buddy(&mut s, id).unwrap();
        let xp0 = s.mons[0].xp;
        buddy_walk(&mut s, 99, 100, &mut rng).unwrap();
        assert_eq!(s.mons[0].xp, xp0, "not yet: 100 steps");
        buddy_walk(&mut s, 1, 200, &mut rng).unwrap();
        assert_eq!(s.mons[0].xp, xp0 + 2, "every 100 steps: 2");
        // To 1,000 steps: nine more hundreds (18), the 500 and the 1,000 marks (12 + 12 + 30).
        for k in 0..9 {
            buddy_walk(&mut s, 100, 300 + 60 * k, &mut rng).unwrap();
        }
        assert_eq!(s.buddy_steps, 1000);
        assert_eq!(s.mons[0].xp, xp0 + 2 + 18 + 12 + 12 + 30);
        // More steps than anyone could walk count only as many as could be walked (a second: 9 + 30).
        let before = s.buddy_steps;
        buddy_walk(&mut s, 400, 300 + 60 * 8 + 1, &mut rng).unwrap();
        assert_eq!(s.buddy_steps - before, 39);
        assert!(set_buddy(&mut s, 999).is_err());
    }

    #[test]
    fn the_training_center() {
        let mut rng = Rng::seeded(23);
        let mut s = trainer(&mut rng);
        let starter = s.party[0];
        assert!(deposit(&mut s, starter, 3, "attack", 0).unwrap_err().contains("at least one"), "the last Pokémon stays");
        let (pid, _) = s.add_mon(Mon::new("pidgey", 5, false, &mut rng));
        assert!(deposit(&mut s, pid, 2, "attack", 0).is_err(), "only the owner's hours");
        set_buddy(&mut s, pid).unwrap();
        deposit(&mut s, pid, 24, "speed", 0).unwrap();
        assert!(!s.party.contains(&pid) && s.buddy == 0, "it can't battle or walk while training");
        assert!(set_party(&mut s, &[starter, pid]).is_err());
        let (rat, _) = s.add_mon(Mon::new("rattata", 4, false, &mut rng));
        assert!(deposit(&mut s, rat, 1, "attack", 0).unwrap_err().contains("training place"), "one place at first");
        // A full day later: levels up to the cap (Trainer Level 1: Lv. 15), Speed points, and free (the first three).
        let speed0 = s.mons.iter().find(|m| m.id == pid).unwrap().stat(5);
        let ev = claim(&mut s, pid, 24 * 3600, &mut rng).unwrap();
        let r = &ev[0];
        assert_eq!(r["t"], "report");
        // A day's training: three levels' worth at most (the daily limit since release 16b), free (the first three).
        assert_eq!((r["from_level"].as_u64(), r["to_level"].as_u64(), r["fee"].as_u64()), (Some(5), Some(7), Some(0)), "{r}");
        assert_eq!(r["xp"].as_u64(), Some(mon_need(5) * 3));
        assert_eq!(r["points"].as_u64(), Some(60), "4 an hour, up to the most a stat can have");
        let p = s.mons.iter().find(|m| m.id == pid).unwrap();
        assert_eq!(p.level, 7);
        assert_eq!(p.sp, "pidgey", "evolution is offered, not done");
        assert!(p.stat(5) >= speed0 + 48);
        assert!(s.party.contains(&pid));
        // After three free trainings, each level gained costs coins.
        s.trainings = FREE_TRAININGS;
        deposit(&mut s, rat, 12, "balanced", 100).unwrap();
        let money = s.money;
        let ev = claim(&mut s, rat, 100 + 12 * 3600, &mut rng).unwrap();
        let gained = ev[0]["to_level"].as_u64().unwrap() - ev[0]["from_level"].as_u64().unwrap();
        assert!(gained >= 1);
        assert_eq!(s.money, money - gained * FEE_PER_LEVEL);
        assert_eq!(train_slots(5), 2);
        assert_eq!(train_slots(20), 4, "the advanced Training Center");
        assert!(!train_hours(19).contains(&48) && train_hours(20).contains(&48));
        assert_eq!(train_cap(10), 60);
    }

    #[test]
    fn training_offers_evolution() {
        let mut rng = Rng::seeded(24);
        let mut s = trainer(&mut rng);
        let (cat, _) = s.add_mon(Mon::new("caterpie", 6, false, &mut rng));
        deposit(&mut s, cat, 24, "balanced", 0).unwrap();
        let ev = claim(&mut s, cat, 24 * 3600, &mut rng).unwrap();
        assert!(ev.iter().any(|e| e["t"] == "evolve_ready" && e["into"] == "metapod"), "{ev:?}");
        evolve_now(&mut s, cat, 24 * 3600).unwrap();
        assert_eq!(s.mons.iter().find(|m| m.id == cat).unwrap().sp, "metapod");
        assert!(evolve_now(&mut s, cat, 24 * 3600).is_err(), "Metapod evolves at 10");
    }

    #[test]
    fn start_over_wipes_the_game() {
        let mut rng = Rng::seeded(25);
        let mut s = trainer(&mut rng);
        s.money = 50_000;
        reset(&mut s).unwrap();
        assert!(s.look.is_empty() && s.starter.is_empty() && s.mons.is_empty() && s.money == 0);
        set_character(&mut s, "misty", "Misty", 9).unwrap();
        choose_starter(&mut s, "squirtle", 9, &mut rng).unwrap();
        assert_eq!(s.mons[0].sp, "squirtle");
    }

    #[test]
    fn the_rare_shelf_rotates_and_has_limits() {
        let a = rare_shelf(0);
        assert_eq!(a.len(), 3);
        assert_eq!(rare_shelf(ROTATION_SECS - 1), a, "the same all through a rotation");
        let changes = (1..20).filter(|i| rare_shelf(i * ROTATION_SECS) != a).count();
        assert!(changes > 10, "{changes}");
        let mut rng = Rng::seeded(31);
        let mut s = trainer(&mut rng);
        s.money = 100_000;
        let (key, _, price, limit) = rare_shelf(1000)[0];
        let off = RARE_ITEMS.iter().find(|x| !rare_shelf(1000).iter().any(|y| y.0 == x.0)).unwrap().0;
        assert!(buy(&mut s, off, 1, 1000).unwrap_err().contains("isn't on the shelf"), "only what's on the shelf");
        buy(&mut s, key, limit, 1000).unwrap();
        assert_eq!(s.money, 100_000 - u64::from(price * limit));
        assert!(buy(&mut s, key, 1, 1000).unwrap_err().contains("sold out"), "one trainer's share per rotation");
        // A Rare Candy: one level.
        s.items.insert("rare-candy".into(), 1);
        let id = s.party[0];
        let lv = s.mons[0].level;
        use_item(&mut s, "rare-candy", id, 1000, &mut rng).unwrap();
        assert_eq!(s.mons[0].level, lv + 1);
    }

    #[test]
    fn the_card_shows_the_rarest_until_chosen() {
        let mut rng = Rng::seeded(32);
        let mut s = trainer(&mut rng);
        let (pidgey, _) = s.add_mon(Mon::new("pidgey", 5, false, &mut rng));
        let (metapod, _) = s.add_mon(Mon::new("metapod", 7, false, &mut rng));
        let (shiny, _) = s.add_mon(Mon::new("metapod", 7, true, &mut rng));
        let ids: Vec<u64> = shown(&s).iter().map(|m| m.id).collect();
        assert_eq!(ids[0], shiny, "a shiny Metapod (Very Rare) first");
        assert_eq!(ids[1], s.party[0], "then the starter (Rare)");
        assert_eq!(ids[2], metapod, "then Uncommon");
        set_favorites(&mut s, &[pidgey]).unwrap();
        assert_eq!(shown(&s).iter().map(|m| m.id).collect::<Vec<_>>(), vec![pidgey]);
        assert!(set_favorites(&mut s, &[1, 2, 3, 4, 5, 6]).is_err());
    }

    #[test]
    fn trades_are_like_for_like_with_fees_and_trade_evolution() {
        let mut rng = Rng::seeded(33);
        let mut a = trainer(&mut rng);
        let mut b = trainer(&mut rng);
        a.money = 5000;
        b.money = 5000;
        let (machoke, _) = a.add_mon(Mon::new("machoke", 30, false, &mut rng));
        let (pidgey, _) = b.add_mon(Mon::new("pidgey", 10, false, &mut rng));
        let (celebi, _) = b.add_mon(Mon::new("celebi", 30, false, &mut rng));
        let (suicune, _) = a.add_mon(Mon::new("suicune", 30, false, &mut rng));
        let (shiny, _) = b.add_mon(Mon::new("rattata", 5, true, &mut rng));
        assert!(can_trade(&a, machoke, &[]).unwrap_err().contains("Trainer Level 5"));
        a.xp = trainer_xp_for(5);
        b.xp = trainer_xp_for(5);
        assert!(can_trade(&a, machoke, &[machoke]).unwrap_err().contains("another trade"));
        let am = |s: &Save, id| s.mons.iter().find(|m| m.id == id).unwrap().clone();
        assert!(check_pair(&am(&a, suicune), &am(&b, celebi)).is_err(), "Legendary for Mythical: no");
        assert!(check_pair(&am(&a, machoke), &am(&b, shiny)).is_err(), "ordinary for shiny: no");
        assert!(check_pair(&am(&a, machoke), &am(&b, pidgey)).is_ok());
        assert_eq!(trade_class(&am(&b, celebi)), "Mythical");
        assert_eq!(trade_class(&am(&a, suicune)), "Legendary");
        assert_eq!(trade_class(&am(&b, shiny)), "Shiny");
        let (fee_a, fee_b) = (trade_fee(&am(&b, pidgey)), trade_fee(&am(&a, machoke)));
        let (na, nb) = execute_trade(&mut a, machoke, &mut b, pidgey, "Ash", "Misty", 99).unwrap();
        assert_eq!((a.money, b.money), (5000 - fee_a, 5000 - fee_b));
        assert!(a.mons.iter().any(|m| m.sp == "pidgey") && !a.mons.iter().any(|m| m.sp == "machoke"));
        assert!(b.mons.iter().any(|m| m.sp == "machoke"), "no evolution without the trainer's yes");
        assert!(nb.contains("can evolve into Machamp"), "{nb}");
        let got = b.mons.iter().find(|m| m.sp == "machoke").unwrap().id;
        assert_eq!(b.evolutions, vec![(got, "machamp".to_string())]);
        evolve_answer(&mut b, got, true, 100).unwrap();
        assert!(b.mons.iter().any(|m| m.sp == "machamp"), "yes: Machoke evolves");
        assert!(na.contains("Misty sent you Pidgey"), "{na}");
        assert!(b.caught.contains("machamp"));
    }

    #[test]
    fn the_items_that_fit_a_pokemon_come_first() {
        // Release 18a: a poisoned Pokémon is offered the Antidote first; a fainted one only Revives; the smallest Potion
        // that heals it all leads; a cure won't work on the wrong problem.
        let mut rng = Rng::seeded(18);
        let mut s = trainer(&mut rng);
        let id = s.party[0];
        let m = s.mon_mut(id).unwrap();
        m.status = "psn".into();
        m.level = 40;
        m.hp = m.max_hp() - 30;
        let uses = item_uses(s.mon(id).unwrap());
        assert_eq!(uses[0], ("antidote", "cure"), "{uses:?}");
        assert!(uses.iter().position(|u| u.0 == "super-potion") < uses.iter().position(|u| u.0 == "potion"), "50 heals 30 HP, so first: {uses:?}");
        assert!(!uses.iter().any(|u| u.0 == "burn-heal"));
        s.items.insert("burn-heal".into(), 1);
        assert!(use_item(&mut s, "burn-heal", id, 1, &mut rng).is_err(), "a Burn Heal won't cure poison");
        s.items.insert("antidote".into(), 1);
        use_item(&mut s, "antidote", id, 1, &mut rng).unwrap();
        assert!(s.mon(id).unwrap().status.is_empty());
        s.mon_mut(id).unwrap().hp = 0;
        let uses = item_uses(s.mon(id).unwrap());
        assert_eq!(uses, vec![("revive", "revive"), ("max-revive", "revive")]);
    }

    #[test]
    fn evolution_waits_for_the_trainer() {
        let mut rng = Rng::seeded(31);
        let mut s = trainer(&mut rng);
        let (cat, _) = s.add_mon(Mon::new("caterpie", 6, false, &mut rng));
        let need = xp_for("", 7) - s.mon(cat).unwrap().xp;
        let mut ev = vec![];
        gain_xp(&mut s, cat, need, 1, &mut rng, &mut ev);
        assert!(ev.iter().any(|e| e["t"] == "evolve_ask"), "{ev:?}");
        assert_eq!(s.mon(cat).unwrap().sp, "caterpie", "nothing happens by itself");
        // Not now: it stays, and is asked again at its next level.
        evolve_answer(&mut s, cat, false, 1).unwrap();
        assert!(s.evolutions.is_empty());
        assert!(evolve_answer(&mut s, cat, true, 1).is_err(), "nothing to answer");
        let mut ev = vec![];
        gain_xp(&mut s, cat, 5, 1, &mut rng, &mut ev);
        assert!(!ev.iter().any(|e| e["t"] == "evolve_ask"), "not asked without a new level");
        let need = xp_for("", 8) - s.mon(cat).unwrap().xp;
        gain_xp(&mut s, cat, need, 1, &mut rng, &mut vec![]);
        evolve_answer(&mut s, cat, true, 1).unwrap();
        assert_eq!(s.mon(cat).unwrap().sp, "metapod");
        // The vault's team can undo one.
        let r = admin_set(&mut s, &[(cat, Some(xp_for("", 5)), Some("caterpie".into()))], Some(10)).unwrap();
        assert_eq!((s.mon(cat).unwrap().sp.as_str(), s.mon(cat).unwrap().level, s.xp), ("caterpie", 5, 10), "{r}");
    }

    #[test]
    fn the_shop_and_the_bag() {
        let mut rng = Rng::seeded(9);
        let mut s = trainer(&mut rng);
        assert_eq!(s.money, 3000);
        buy(&mut s, "great-ball", 2, 0).unwrap();
        assert_eq!(s.money, 1800);
        assert!(buy(&mut s, "ultra-ball", 5, 0).is_err(), "not enough coins");
        assert!(buy(&mut s, "master-ball", 1, 0).is_err(), "not sold");
        let id = s.party[0];
        s.mons[0].hp = 3;
        use_item(&mut s, "potion", id, 1, &mut rng).unwrap();
        assert_eq!(s.mons[0].hp, 23.min(s.mons[0].max_hp()));
        assert_eq!(s.items["potion"], 2);
        assert!(use_item(&mut s, "leaf-stone", id, 1, &mut rng).is_err(), "no stone in the bag");
        s.items.insert("leaf-stone".into(), 1);
        assert!(use_item(&mut s, "leaf-stone", id, 1, &mut rng).is_err(), "a Charmander doesn't use a Leaf Stone");
        assert!(set_party(&mut s, &[id, id]).is_err());
        assert!(set_party(&mut s, &[999]).is_err());
    }

    #[test]
    fn levels_and_names() {
        // The owner's tables: a Pokémon needs 100 at Lv. 1 to 250 at Lv. 10, 300 at 11 … 9,000 at 99.
        assert_eq!(mon_need(1), 150);
        assert_eq!(mon_need(10), 380);
        assert_eq!(mon_need(11), 450);
        assert_eq!(mon_need(20), 750);
        assert_eq!(mon_need(99), 13500);
        assert_eq!(xp_for("medium", 2), 150);
        assert_eq!(xp_for("slow", 3), xp_for("fast", 3), "one curve for every Pokémon");
        // The trainer: 100 at Lv. 1 to 500 at Lv. 10, 12,100–15,000 at the top.
        assert_eq!(trainer_level(0), 1);
        assert_eq!(trainer_level(149), 1);
        assert_eq!(trainer_level(150), 2);
        assert_eq!(band_need(&TRAINER_BANDS, 10), 750);
        assert_eq!(band_need(&TRAINER_BANDS, 91), 18150);
        assert_eq!(trainer_level(trainer_xp_for(100) + 1_000_000), 100, "Lv. 100 is the top");
        assert_eq!((rank(1), rank(15), rank(55), rank(100)), ("Beginner", "Rising Trainer", "Veteran Trainer", "Legendary Trainer"));
        let mut s = Save::default();
        assert!(set_character(&mut s, "pikachu", "Red", 1).is_err());
        assert!(set_character(&mut s, "ash", "R", 1).is_err());
        assert!(set_character(&mut s, "ash", "  Red   Trainer ", 1).is_ok());
        assert_eq!(s.name, "Red Trainer");
        // The game's clock (release 18i): a day every 24 minutes, night 20:00 to 05:00.
        assert_eq!(game_time(14 * 60 + 20), (14, 20));
        assert!(!is_night(5 * 60) && !is_night(19 * 60 + 59) && is_night(20 * 60) && is_night(4 * 60 + 59) && is_night(0));
        assert_eq!(game_time(GAME_DAY_SECS), (0, 0), "a new day every 24 minutes");
        // Pinewood: Starly, Rattata, Pidgey and Caterpie, each about a quarter.
        let village = area("village").unwrap();
        let mut rng2 = Rng::seeded(5);
        let mut n: HashMap<String, u32> = HashMap::new();
        let mut shinies = 0;
        for _ in 0..8000 {
            let (sp, sh, _, _) = roll_encounter(village, false, &mut rng2).unwrap();
            *n.entry(sp).or_default() += 1;
            shinies += u32::from(sh);
        }
        assert!(shinies < 160, "about 0.9% shiny: {shinies}");
        assert_eq!(n.len(), 4, "{n:?}");
        assert!(n.values().all(|c| (1700..2300).contains(c)), "{n:?}");
    }

    #[test]
    fn wild_experience_follows_the_owners_table() {
        // Region 1, by level, a common one at the low end and a rare one higher in the range.
        let common = wild_xp(4, "common", "meadow");
        let rare = wild_xp(4, "rare", "meadow");
        // The owner's table at 60% (release 10f).
        assert!((12..=24).contains(&common) && (12..=27).contains(&rare) && rare > common, "{common} {rare}");
        assert!((36..=60).contains(&wild_xp(9, "uncommon", "lake")));
        assert!((108..=150).contains(&wild_xp(24, "common", "cave")) || (108..=156).contains(&wild_xp(24, "uncommon", "cave")));
        assert!((720..=1080).contains(&wild_xp(90, "uncommon", "depths")));
        // Level gap protection, and anti-farming over one day.
        assert_eq!(gap_factor(10, 8), 1.0);
        assert!(gap_factor(40, 3) <= 0.1 + 1e-9);
        let mut s = Save::default();
        let f: Vec<f64> = (0..60).map(|_| farm_factor(&mut s, "pidgey", 1000)).collect();
        assert_eq!((f[0], f[10], f[30], f[59]), (1.0, 0.6, 0.3, 0.1));
        assert_eq!(farm_factor(&mut s, "pidgey", 1000 + 86_400), 1.0, "a new day");
        // EXP Share: the battler gets it all, the rest of the team half.
        let mut rng = Rng::seeded(71);
        let mut s = trainer(&mut rng);
        let (b, _) = s.add_mon(Mon::new("pidgey", 5, false, &mut rng));
        let xp = |s: &Save, id| s.mons.iter().find(|m| m.id == id).unwrap().xp;
        let (a0, b0) = (xp(&s, s.party[0]), xp(&s, b));
        let lead = s.party[0];
        share_xp(&mut s, lead, 40, 5, 1, &mut rng, &mut vec![]);
        assert_eq!((xp(&s, lead) - a0, xp(&s, b) - b0), (40, 20));
        // Four others: the half is divided, 5 each; a fainted one gets nothing and isn't counted.
        let more: Vec<u64> = (0..3).map(|_| s.add_mon(Mon::new("rattata", 5, false, &mut rng)).0).collect();
        let fainted = s.add_mon(Mon::new("rattata", 5, false, &mut rng)).0;
        s.mon_mut(fainted).unwrap().hp = 0;
        let before: Vec<u64> = [lead, b, more[0], more[1], more[2], fainted].iter().map(|id| xp(&s, *id)).collect();
        share_xp(&mut s, lead, 40, 5, 1, &mut rng, &mut vec![]);
        let got: Vec<u64> = [lead, b, more[0], more[1], more[2], fainted].iter().zip(&before).map(|(id, x)| xp(&s, *id) - x).collect();
        assert_eq!(got, vec![40, 5, 5, 5, 5, 0]);
        // Taking experience back lowers the level with it.
        let (l, x) = take_xp(&mut s, b, 10_000).unwrap();
        assert_eq!((l, x), (1, 0));
    }

    #[test]
    fn discoveries_and_old_saves() {
        let mut rng = Rng::seeded(72);
        let mut s = trainer(&mut rng);
        let ev = visit(&mut s, "village", 1, &mut rng).unwrap();
        assert!(ev.iter().any(|e| e["region"] == "verdant"), "a new region");
        assert_eq!(s.xp, TXP_NEW_PLACE);
        assert!(visit(&mut s, "village", 2, &mut rng).unwrap().is_empty(), "once only");
        visit(&mut s, "glade", 3, &mut rng).unwrap();
        assert_eq!(s.xp, TXP_NEW_PLACE + TXP_HIDDEN_PLACE);
        assert!(visit(&mut s, "cave", 4, &mut rng).unwrap().is_empty(), "not open yet: no reward");
        // A save from before keeps its levels and its share of the way to the next one.
        let mut old = trainer(&mut rng);
        old.v = 0;
        old.mons[0].level = 16;
        old.mons[0].xp = old_xp_for("medium_slow", 16) + (old_xp_for("medium_slow", 17) - old_xp_for("medium_slow", 16)) / 2;
        old.xp = old_trainer_xp_for(5) + 200;
        upgrade(&mut old);
        assert!(old.mons[0].xp.abs_diff(xp_for("", 16) + mon_need(16) / 2) <= 3, "{}", old.mons[0].xp);
        assert_eq!(old.mons[0].level, 16);
        assert_eq!(old.level(), 5);
        assert_eq!(old.v, SAVE_V);
        // A save of release 10a–10e (version 2) too.
        let mut v2 = trainer(&mut rng);
        v2.v = 2;
        v2.mons[0].level = 10;
        v2.mons[0].xp = MON_TOTAL_V2[10] + band_need(&MON_BANDS_V2, 10) / 2;
        v2.xp = TRAINER_TOTAL_V2[6] + band_need(&TRAINER_BANDS_V2, 6) / 2;
        upgrade(&mut v2);
        assert!(v2.mons[0].xp.abs_diff(xp_for("", 10) + mon_need(10) / 2) <= 3);
        assert_eq!((v2.mons[0].level, v2.level()), (10, 6));
        assert!(v2.xp.abs_diff(trainer_xp_for(6) + band_need(&TRAINER_BANDS, 6) / 2) <= 3);
    }


}

/// A trainer battle's rewards for one trainer (release 10h): Trainer XP for a win, Exp. for each Pokémon that knocked
/// one out, and the battle counted. Returns the lines for the results screen.
pub fn pvp_reward(save: &mut Save, txp: u64, mons: &[(u64, u64)], won: bool, now: i64, rng: &mut Rng) -> Vec<String> {
    save.pvp_battles += 1;
    if won {
        save.pvp_wins += 1;
    }
    let mut ev = vec![];
    if txp > 0 {
        ev.push(json!({ "t": "txp", "n": txp, "text": format!("+{txp} Trainer XP for winning") }));
        save.give_trainer_xp(txp, &mut ev);
    }
    for (id, n) in mons {
        gain_xp(save, *id, *n, now, rng, &mut ev);
    }
    ev.iter().filter(|e| matches!(e["t"].as_str(), Some("txp" | "xp" | "level" | "trainer_level" | "reward" | "evolve_ask" | "learned"))).filter_map(|e| e["text"].as_str().map(str::to_string)).collect()
}

// ---------------------------------------------------------------- Pinewood's houses (release 10i)

/// The houses (the owner, 21 Nov 2026: "Each residential house can only be owned by ONE trainer"): (number, name,
/// price in coins, region: 0 Verdant Valley, 1 the Emberfall Highlands, 2 the Azure Coast). A trainer may own one house
/// in each region (release 17f, the owner, 22 Nov 2026: "Allow each player to buy one house each region"; it was one
/// house a trainer). Every region from Region 3 on has houses for sale (the owner); a new region adds its own here when
/// its map is built.
pub const HOUSES: [(u32, &str, u64, usize); 16] = [
    (1, "Wooden House", 6000, 0), (2, "Suburban Home", 8000, 0), (3, "Countryside Cottage", 4000, 0), (4, "Family House", 10000, 0),
    (5, "Minimalist House", 9000, 0), (6, "Garden House", 7000, 0), (7, "Picket Fence House", 6500, 0), (8, "Patio House", 7500, 0),
    // Emberfall Village's houses (release 15b; the owner, 22 Nov 2026: moved up from Cinderpeak, "Those houses are
    // claimable"), built of the highlands' own stone.
    (9, "Stone House", 8000, 1), (10, "Red Roof House", 8500, 1), (11, "Mountain Lodge", 9500, 1), (12, "Old Farmhouse", 7500, 1),
    // The Azure Coast's beach houses on Seaside Lane, by Wailmer Bay (release 17f).
    (13, "Beach Cottage", 9000, 2), (14, "Surfer's Shack", 8000, 2), (15, "Coral House", 10000, 2), (16, "Lighthouse View", 11000, 2),
];
/// A house's name and region.
pub fn house_info(id: u32) -> Option<(&'static str, u64, usize)> {
    HOUSES.iter().find(|h| h.0 == id).map(|h| (h.1, h.2, h.3))
}
/// The regions' names, for the houses.
pub const REGION_NAMES: [&str; 3] = ["Verdant Valley", "Emberfall Highlands", "Azure Coast"];
/// Pokémon that can stay at a house (each house the trainer owns holds this many, more with the room bought).
pub const HOME_MAX: usize = 5;
/// Room for 5 more Pokémon at the house (the owner, 22 Nov 2026): (Trainer Level it opens at, price in coins; my call
/// on the prices, near what the houses cost).
pub const HOME_ROOMS: [(u32, u64); 2] = [(15, 6000), (30, 12000)];
/// How many Pokémon the trainer's house holds now.
pub fn home_cap(save: &Save) -> usize {
    HOME_MAX + 5 * (save.home_rooms.min(HOME_ROOMS.len() as u32) as usize)
}
/// The next extra room the trainer can buy: (Trainer Level it opens at, price), or none when it has all of it.
pub fn home_next_room(save: &Save) -> Option<(u32, u64)> {
    HOME_ROOMS.get(save.home_rooms as usize).copied()
}
/// Buying room for 5 more Pokémon at the house.
pub fn house_room(save: &mut Save) -> Result<String, String> {
    let (lvl, price) = home_next_room(save).ok_or("Your house has all the room it can have.")?;
    if save.level() < lvl {
        return Err(format!("Room for 5 more Pokémon opens at Trainer Level {lvl}."));
    }
    if save.money < price {
        return Err(format!("Room for 5 more costs {price} coins. You have {}.", save.money));
    }
    save.money -= price;
    save.home_rooms += 1;
    Ok(format!("Your house has room for {} Pokémon now.", home_cap(save)))
}

pub fn houses_migrate(c: &Connection) -> rusqlite::Result<()> {
    c.execute_batch("CREATE TABLE IF NOT EXISTS wild_houses(house INTEGER PRIMARY KEY, owner INTEGER NOT NULL, claimed INTEGER NOT NULL);")?;
    // Release 17f: one house in each region. The first table allowed one house a trainer (owner UNIQUE): copied over,
    // every house and owner kept.
    let sql: String = c.query_row("SELECT sql FROM sqlite_master WHERE type='table' AND name='wild_houses'", [], |r| r.get(0))?;
    if sql.contains("UNIQUE") {
        c.execute_batch(
            "SAVEPOINT houses_17f;
             CREATE TABLE wild_houses_17f(house INTEGER PRIMARY KEY, owner INTEGER NOT NULL, claimed INTEGER NOT NULL);
             INSERT INTO wild_houses_17f(house, owner, claimed) SELECT house, owner, claimed FROM wild_houses;
             DROP TABLE wild_houses;
             ALTER TABLE wild_houses_17f RENAME TO wild_houses;
             RELEASE houses_17f;",
        )?;
    }
    c.execute_batch("CREATE INDEX IF NOT EXISTS idx_wild_houses_owner ON wild_houses(owner);")
}

// ---------------------------------------------------------------- breeding (release 18h)
//
// The owner, 22 Nov 2026: "male and female of the same pokemon can breed and dnas and traits etc can mix and match".
// A male and a female of one line (or any Pokémon with a Ditto) staying at the same house have an egg after an hour
// together; the trainer hatches it there. Legendary, Mythical and baby Pokémon don't breed. The baby is the first of
// the mother's line (with a Ditto, the other parent's), Lv. 1, and takes after both: each byte of its DNA from one
// parent or the other (one in ten its own), each hidden strength from one or its own, its nature from one of them
// (always the Everstone holder's), its ability slot from one of them, a hidden ability from its mother six times in
// ten, its size and heft between theirs, a personality like one of theirs, the moves both know that its line learns,
// its mother's ball and form. Shiny parents make a shiny baby likelier.

pub const BREED_SECS: i64 = 3600;

/// The first of a kind's line.
pub fn line_root(sp: &str) -> String {
    let mut k = sp.to_string();
    for _ in 0..6 {
        match species(&k) {
            Some(s) if !s.mega.is_empty() => k = s.mega.clone(),
            Some(s) if !s.from.is_empty() => k = s.from.clone(),
            _ => break,
        }
    }
    k
}
fn can_breed(m: &Mon) -> bool {
    let s = m.data();
    !s.legend && !s.myth && !s.baby && s.mega.is_empty() && !m.fainted()
}
/// The pair at one house that can have an egg: (mother, father), the mother being the one whose line the baby takes.
pub fn breed_pair(save: &Save, house: u32, houses: &[u32]) -> Option<(u64, u64)> {
    let here: Vec<&Mon> = home_at(save, house, houses).iter().filter_map(|id| save.mon(*id)).filter(|m| can_breed(m)).collect();
    for a in &here {
        for b in &here {
            if a.id == b.id {
                continue;
            }
            let (da, db) = (a.sp == "ditto", b.sp == "ditto");
            if da && !db {
                return Some((b.id, a.id));
            }
            if !da && !db && a.gender == "f" && b.gender == "m" && line_root(&a.sp) == line_root(&b.sp) {
                return Some((a.id, b.id));
            }
        }
    }
    None
}
/// Keeps each house's pairing time right: a pair that just came together starts its hour; none, no hour.
pub fn breed_sync(save: &mut Save, houses: &[u32], now: i64) {
    for h in houses {
        match breed_pair(save, *h, houses) {
            Some(_) => {
                save.breed.entry(*h).or_insert(now);
            }
            None => {
                save.breed.remove(h);
            }
        }
    }
    save.breed.retain(|h, _| houses.contains(h));
}
/// What the house shows about breeding: the pair, and when the egg is ready (0: now).
pub fn breed_status(save: &Save, house: u32, houses: &[u32], now: i64) -> Value {
    let Some((mo, fa)) = breed_pair(save, house, houses) else { return Value::Null };
    let since = save.breed.get(&house).copied().unwrap_or(now);
    let name = |id: u64| save.mon(id).map(|m| format!("{}{}", m.call(), match m.gender.as_str() { "m" => " ♂", "f" => " ♀", _ => "" })).unwrap_or_default();
    json!({ "mother": name(mo), "father": name(fa), "ready_in": (since + BREED_SECS - now).max(0) })
}
fn mix_byte(a: u8, b: u8, rng: &mut Rng) -> u8 {
    match rng.below(20) {
        0..=8 => a,
        9..=17 => b,
        _ => rng.below(256) as u8,
    }
}
/// The baby of these two (Lv. 1).
pub fn breed_child(mother: &Mon, father: &Mon, shiny_mult: f64, rng: &mut Rng) -> Mon {
    let line_of = if mother.sp == "ditto" { father } else { mother };
    let root = line_root(&line_of.sp);
    let parents_shiny = u32::from(mother.shiny) + u32::from(father.shiny);
    let shiny = f64::from(rng.below(1000)) < f64::from(rarity_chances()[6]) * shiny_mult * (1.0 + f64::from(parents_shiny));
    let mut c = Mon::new(&root, 1, shiny, rng);
    // DNA: each byte from one parent or the other, one in ten its own.
    let bytes = |d: &str| -> Vec<u8> { (0..16).map(|i| d.get(i * 2..i * 2 + 2).and_then(|h| u8::from_str_radix(h, 16).ok()).unwrap_or(0)).collect() };
    let (ma, fb, own) = (bytes(&mother.dna), bytes(&father.dna), bytes(&c.dna));
    c.dna = (0..16).map(|i| { let x = mix_byte(ma[i], fb[i], rng); format!("{:02x}", if rng.below(10) == 0 { own[i] } else { x }) }).collect();
    for i in 0..6 {
        c.ivs[i] = match rng.below(5) { 0 | 1 => mother.ivs[i], 2 | 3 => father.ivs[i], _ => c.ivs[i] };
    }
    c.nature = if mother.everstone { mother.nature.clone() } else if father.everstone { father.nature.clone() } else {
        match rng.below(10) { 0..=3 => mother.nature.clone(), 4..=6 => father.nature.clone(), _ => c.nature.clone() }
    };
    let slot_parent = if rng.below(2) == 0 { line_of } else if line_of.id == mother.id { father } else { mother };
    if slot_parent.sp != "ditto" {
        c.aslot = slot_parent.aslot;
    }
    c.ha = line_of.ha && rng.below(10) < 6;
    let mid = |a: u8, b: u8| -> u8 { ((u32::from(a) + u32::from(b)) / 2) as u8 };
    c.size = (i32::from(mid(mother.size, father.size)) + rng.below(41) as i32 - 20).clamp(0, 255) as u8;
    c.heft = (i32::from(mid(mother.heft, father.heft)) + rng.below(41) as i32 - 20).clamp(0, 255) as u8;
    c.pers = match rng.below(5) { 0 | 1 => mother.pers, 2 | 3 => father.pers, _ => c.pers };
    if !line_of.form.is_empty() && c.data().forms.iter().any(|f| f.key == line_of.form) {
        c.form = line_of.form.clone();
    }
    // Moves both parents know that the baby's line can learn (it grows into them).
    let learnable: Vec<String> = DATA.species.iter().filter(|(k, _)| line_root(k) == root).flat_map(|(_, s)| s.learn.iter().map(|x| x.1.clone())).collect();
    for (k, _) in &mother.moves {
        if father.moves.iter().any(|x| &x.0 == k) && learnable.contains(k) && !c.moves.iter().any(|x| &x.0 == k) && mv(k).is_some() {
            if c.moves.len() >= 4 {
                c.moves.remove(0);
            }
            c.moves.push((k.clone(), mv(k).map_or(10, |x| x.pp)));
        }
    }
    c.ball = mother.ball.clone();
    c.friend = 120;
    c.area = line_of.area.clone();
    let tag = |m: &Mon| format!("{}{}", m.data().name, match m.gender.as_str() { "m" => " ♂", "f" => " ♀", _ => "" });
    c.parents = format!("{} & {}", tag(mother), tag(father));
    c.hp = c.max_hp();
    c
}
/// Hatch the egg at a house: the baby joins the team (or Storage).
pub fn hatch(save: &mut Save, house: u32, houses: &[u32], now: i64, rng: &mut Rng) -> Out {
    if !houses.contains(&house) {
        return Err("That isn't your house.".into());
    }
    breed_sync(save, houses, now);
    let (mo, fa) = breed_pair(save, house, houses).ok_or("No pair at this house can have an egg.")?;
    let since = save.breed.get(&house).copied().unwrap_or(now);
    if now < since + BREED_SECS {
        return Err(format!("The egg isn't ready yet ({} min).", (since + BREED_SECS - now + 59) / 60));
    }
    let stored = save.mons.iter().filter(|m| !save.party.contains(&m.id)).count();
    if save.party.len() >= 6 && stored >= storage_cap(save.level()) {
        return Err("Your Storage is full. Make room first.".into());
    }
    let mult = SHINY_RATE * if has_charm(save) { 2.0 } else { 1.0 };
    let (mother, father) = (save.mon(mo).expect("checked").clone(), save.mon(fa).expect("checked").clone());
    let mut child = breed_child(&mother, &father, mult, rng);
    child.caught = now;
    child.ot = save.name.clone();
    child.met = 1;
    let name = child.data().name.clone();
    let shiny = child.shiny;
    let sp = child.sp.clone();
    let (id, in_party) = save.add_mon(child);
    save.caught.insert(sp.clone());
    save.seen.insert(sp.clone());
    save.breed.insert(house, now);
    let mut ev = vec![json!({ "t": "hatch", "mon": id, "sp": sp, "shiny": shiny, "text": format!("The egg hatched! It's {}{name}!", if shiny { "a shiny " } else { "" }) })];
    ev.push(json!({ "t": "text", "text": if in_party { format!("{name} joined your team.") } else { format!("{name} went to your Storage.") } }));
    Ok(ev)
}

/// Which of the trainer's houses each Pokémon at home stays at (release 17f): its own house, or, for one left before
/// there could be several houses, the trainer's first.
pub fn home_house_of(save: &Save, mon: u64, houses: &[u32]) -> Option<u32> {
    save.home_house.get(&mon).copied().filter(|h| houses.contains(h)).or_else(|| houses.iter().min().copied())
}
/// The trainer's Pokémon staying at one of their houses.
pub fn home_at(save: &Save, house: u32, houses: &[u32]) -> Vec<u64> {
    save.home.iter().copied().filter(|m| home_house_of(save, *m, houses) == Some(house)).collect()
}

/// A Pokémon goes to stay at its trainer's house: it stays theirs, but can't battle, walk, trade or train until it
/// comes back (like one at the Training Center).
pub fn house_leave(save: &mut Save, id: u64, locked: &[u64], house: u32, houses: &[u32]) -> Out {
    if !houses.contains(&house) {
        return Err("That isn't your house.".into());
    }
    if home_at(save, house, houses).len() >= home_cap(save) {
        return Err(format!("This house has room for {} Pokémon. Bring one back first.", home_cap(save)));
    }
    if save.battle.is_some() {
        return Err("Finish the battle first.".into());
    }
    let m = save.mon(id).ok_or("That Pokémon isn't yours.")?;
    let name = m.data().name.clone();
    if m.away {
        return Err(format!("{name} is away already."));
    }
    if locked.contains(&id) {
        return Err(format!("{name} is in a trade."));
    }
    if save.party.contains(&id) && save.party.len() <= 1 {
        return Err("Keep at least one Pokémon on your team.".into());
    }
    save.party.retain(|x| *x != id);
    if save.buddy == id {
        save.buddy = 0;
    }
    save.mon_mut(id).expect("checked").away = true;
    save.home.push(id);
    save.home_house.insert(id, house);
    Ok(vec![json!({ "t": "text", "text": format!("{name} is staying at your house.") })])
}

/// A Pokémon comes back from the house: to the team if there's room, else to Storage.
pub fn house_take(save: &mut Save, id: u64) -> Out {
    let i = save.home.iter().position(|x| *x == id).ok_or("That Pokémon isn't at your house.")?;
    save.home.remove(i);
    save.home_house.remove(&id);
    let m = save.mon_mut(id).ok_or("That Pokémon isn't yours.")?;
    m.away = false;
    let name = m.data().name.clone();
    let text = if save.party.len() < 6 {
        save.party.push(id);
        format!("{name} rejoined your team.")
    } else {
        format!("{name} went to your Storage.")
    };
    Ok(vec![json!({ "t": "text", "text": text })])
}

/// A Pokémon at a house, as everyone sees it in the yard.
pub fn home_mini(m: &Mon) -> Value {
    let s = m.data();
    json!({ "id": m.id, "sp": m.sp, "dex": s.id, "name": s.name, "level": m.level, "shiny": m.shiny, "shape": s.shape })
}

#[cfg(test)]
mod house_tests {
    use super::*;

    #[test]
    fn a_house_in_each_region_each_with_its_own_pokemon() {
        let c = Connection::open_in_memory().unwrap();
        c.execute_batch("CREATE TABLE wild_houses(house INTEGER PRIMARY KEY, owner INTEGER NOT NULL UNIQUE, claimed INTEGER NOT NULL); INSERT INTO wild_houses VALUES (3, 7, 1);").unwrap();
        houses_migrate(&c).unwrap();
        c.execute("INSERT INTO wild_houses VALUES (9, 7, 2)", []).unwrap();
        let n: i64 = c.query_row("SELECT COUNT(*) FROM wild_houses WHERE owner=7", [], |r| r.get(0)).unwrap();
        assert_eq!(n, 2, "the old one kept; a second, in another region, now allowed");
        houses_migrate(&c).unwrap();
        assert!((1..=3).all(|r| HOUSES.iter().filter(|h| h.3 == r - 1).count() >= 4), "every region has houses for sale");
        assert_eq!(house_info(13).unwrap().2, 2);
        let mut rng = Rng::seeded(51);
        let mut s = Save::default();
        set_character(&mut s, "ash", "Red", 1).unwrap();
        choose_starter(&mut s, "charmander", 1, &mut rng).unwrap();
        let ids: Vec<u64> = std::iter::once(s.party[0]).chain((0..4).map(|_| s.add_mon(Mon::new("pidgey", 5, false, &mut rng)).0)).collect();
        s.home = vec![ids[1]];
        assert_eq!(home_at(&s, 3, &[3, 9]), vec![ids[1]], "a Pokémon left before stays at the first house");
        house_leave(&mut s, ids[2], &[], 9, &[3, 9]).unwrap();
        assert_eq!(home_at(&s, 9, &[3, 9]), vec![ids[2]], "each house has its own");
        assert!(house_leave(&mut s, ids[3], &[], 13, &[3, 9]).is_err(), "only at one's own house");
        house_take(&mut s, ids[2]).unwrap();
        assert!(!s.home_house.contains_key(&ids[2]));
    }

    #[test]
    fn the_house_gets_room_for_five_more_at_trainer_levels_15_and_30() {
        let mut s = Save::default();
        s.money = 100_000;
        assert_eq!(home_cap(&s), 5);
        assert!(house_room(&mut s).unwrap_err().contains("Trainer Level 15"), "too early");
        s.xp = trainer_xp_for(15);
        assert!(house_room(&mut s).is_ok());
        assert_eq!((home_cap(&s), s.money), (10, 94_000));
        assert!(house_room(&mut s).unwrap_err().contains("Trainer Level 30"));
        s.xp = trainer_xp_for(30);
        house_room(&mut s).unwrap();
        assert_eq!(home_cap(&s), 15);
        assert!(house_room(&mut s).is_err(), "no more after two");
    }

    #[test]
    fn pokemon_heal_at_the_house_five_percent_a_minute() {
        let mut rng = Rng::seeded(93);
        let mut s = Save::default();
        set_character(&mut s, "ash", "Red", 1).unwrap();
        choose_starter(&mut s, "charmander", 1, &mut rng).unwrap();
        let extra = Mon::new("rattata", 20, false, &mut rng);
        let (id, _) = s.add_mon(extra);
        home_heal(&mut s, 1000);
        house_leave(&mut s, id, &[], 1, &[1]).unwrap();
        let max = s.mon(id).unwrap().max_hp();
        s.mon_mut(id).unwrap().hp = 0;
        s.mon_mut(id).unwrap().status = "psn".into();
        home_heal(&mut s, 1030);
        assert_eq!(s.mon(id).unwrap().hp, 0, "not a whole minute yet");
        home_heal(&mut s, 1060 + 30);
        let one = s.mon(id).unwrap().hp;
        assert!(one >= 1 && one <= max / 10, "one minute: {one} of {max}");
        home_heal(&mut s, 1000 + 20 * 60 + 5);
        assert_eq!(s.mon(id).unwrap().hp, max, "full in 20 minutes");
        assert!(s.mon(id).unwrap().status.is_empty(), "its condition clears once it's full");
    }

    #[test]
    fn pokemon_stay_at_the_house_and_come_back() {
        let mut rng = Rng::seeded(91);
        let mut s = Save::default();
        set_character(&mut s, "ash", "Red", 1).unwrap();
        choose_starter(&mut s, "charmander", 1, &mut rng).unwrap();
        let lead = s.party[0];
        assert!(house_leave(&mut s, lead, &[], 1, &[1]).unwrap_err().contains("at least one"), "the team keeps one");
        let ids: Vec<u64> = (0..6).map(|_| s.add_mon(Mon::new("pidgey", 5, false, &mut rng)).0).collect();
        set_buddy(&mut s, ids[0]).unwrap();
        for id in &ids[..5] {
            house_leave(&mut s, *id, &[], 1, &[1]).unwrap();
        }
        assert_eq!(s.home.len(), 5);
        assert_eq!(s.buddy, 0, "the Buddy stays home too");
        assert!(house_leave(&mut s, ids[5], &[], 1, &[1]).unwrap_err().contains("room for 5"));
        assert!(s.mons.iter().filter(|m| s.home.contains(&m.id)).all(|m| m.away), "they can't battle, walk or trade");
        assert!(house_leave(&mut s, ids[0], &[], 1, &[1]).is_err(), "not twice");
        assert!(house_leave(&mut s, ids[5], &[ids[5]], 1, &[1]).is_err());
        house_take(&mut s, ids[2]).unwrap();
        assert!(!s.mon(ids[2]).unwrap().away && s.home.len() == 4);
        assert!(house_take(&mut s, ids[2]).is_err(), "not twice");
        assert_eq!(s.mons.len(), 7, "nothing copied");
    }
}

/// A kind's rarity, plain and shiny.
pub fn mon_tier(sp: &str) -> &'static str {
    species(sp).map_or("common", |s| tier_key(&sp_tier(s)))
}
pub fn mon_tier_shiny(sp: &str) -> &'static str {
    species(sp).map_or("common", |s| tier_key(&sp_shiny_tier(s)))
}

// ---------------------------------------------------------------- the Buddy finds things (release 10l)
//
// The owner (21 Nov 2026): a Buddy walking with its trainer finds items where wild Pokémon live (tall grass, reeds,
// the cave's gravel), half as often as a wild Pokémon turns up there; each item has a rarity; what it finds depends on
// the Buddy. Each rarity also holds coins (1, 5, 25 … ×5 a rarity) and bundles of the rarer… lower rarities' items
// (twice as many for each rarity below: an Uncommon find can be 2 Poké Balls). At most 20 finds a day.

/// Item rarities: (key, name, chance in thousandths). Admins can change the chances (`set_item_rarity`).
pub const ITEM_TIERS: [(&str, &str, u32); 6] = [
    ("common", "Common", 500), ("uncommon", "Uncommon", 250), ("rare", "Rare", 150), ("very_rare", "Very Rare", 70),
    ("ultra_rare", "Ultra Rare", 25), ("legendary", "Epic", 5),
];
/// Each rarity's own items.
pub const ITEM_POOLS: [&[&str]; 6] = [
    &["poke-ball", "potion", "antidote", "paralyze-heal", "burn-heal", "ice-heal", "awakening"],
    &["great-ball", "super-potion", "full-heal", "heal-ball", "friend-ball", "everstone"],
    &["ultra-ball", "revive", "hyper-potion", "elixir", "leaf-stone", "fire-stone", "water-stone", "thunder-stone", "moon-stone", "sun-stone", "quick-ball", "timer-ball", "dusk-ball", "net-ball", "dive-ball", "nest-ball", "repeat-ball"],
    &["max-potion", "max-revive", "full-restore", "max-elixir", "dusk-stone", "dawn-stone", "shiny-stone", "ice-stone", "level-ball", "luxury-ball", "adamant-mint", "jolly-mint", "modest-mint", "timid-mint", "bold-mint", "calm-mint", "serious-mint"],
    &["rare-candy", "ability-capsule"],
    &["master-ball"],
];
/// Finds a day (Manila day), so walking back and forth can't farm them.
pub const FINDS_A_DAY: u32 = 20;
static ITEM_RARITY: LazyLock<std::sync::RwLock<[u32; 6]>> = LazyLock::new(|| std::sync::RwLock::new(ITEM_TIERS.map(|t| t.2)));
pub fn item_rarity_chances() -> [u32; 6] {
    ITEM_RARITY.read().map(|r| *r).unwrap_or(ITEM_TIERS.map(|t| t.2))
}
pub fn set_item_rarity(c: &Connection, v: [u32; 6]) -> Result<(), String> {
    if v.iter().sum::<u32>() != 1000 {
        return Err("The chances must add up to 100%.".into());
    }
    c.execute("INSERT INTO wild_config(key, value) VALUES ('item_rarity', ?1) ON CONFLICT(key) DO UPDATE SET value=excluded.value", [serde_json::to_string(&v).unwrap_or_default()]).map_err(|e| e.to_string())?;
    if let Ok(mut r) = ITEM_RARITY.write() {
        *r = v;
    }
    Ok(())
}
fn load_item_rarity(c: &Connection) -> rusqlite::Result<()> {
    let raw: Option<String> = c.query_row("SELECT value FROM wild_config WHERE key='item_rarity'", [], |r| r.get(0)).optional()?;
    if let Some(v) = raw.and_then(|s| serde_json::from_str::<[u32; 6]>(&s).ok()).filter(|v| v.iter().sum::<u32>() == 1000) {
        if let Ok(mut r) = ITEM_RARITY.write() {
            *r = v;
        }
    }
    Ok(())
}
/// An item's rarity (for the Bag and the Pokémart).
pub fn item_tier(key: &str) -> &'static str {
    ITEM_POOLS.iter().position(|p| p.contains(&key)).map_or("common", |i| ITEM_TIERS[i].0)
}
fn healing(key: &str) -> bool {
    matches!(key, "potion" | "super-potion" | "hyper-potion" | "full-heal" | "full-restore" | "revive" | "max-potion" | "max-revive" | "antidote" | "paralyze-heal" | "burn-heal" | "ice-heal" | "awakening" | "elixir" | "max-elixir")
}
fn stone(key: &str) -> bool {
    key.ends_with("-stone")
}

/// What one find is: (item key or "coins", how many, rarity index), for this Buddy.
fn roll_find(buddy: &Mon, rng: &mut Rng) -> (String, u64, usize) {
    // Luck: a friendly, higher-level Buddy moves some of Common's chance to the rarer ones.
    let mut ch = item_rarity_chances().map(f64::from);
    let luck = (if buddy.friend >= 220 { 100.0 } else if buddy.friend >= 150 { 50.0 } else { 0.0 }) + f64::from(buddy.level.min(100)) / 2.0;
    let moved = luck.min(ch[0] * 0.5);
    ch[0] -= moved;
    let rest: f64 = ch[1..].iter().sum();
    if rest > 0.0 {
        for c in ch[1..].iter_mut() {
            *c += moved * *c / rest;
        }
    }
    let total: f64 = ch.iter().sum();
    let mut r = rng.unit() * total;
    let mut t = 0;
    for (i, c) in ch.iter().enumerate() {
        if r < *c {
            t = i;
            break;
        }
        r -= c;
    }
    // Inside the rarity: half its own items, a fifth coins, the rest a bundle of a lower rarity's item (twice as many
    // for each rarity down). Ground and Rock Buddies find stones twice as often; Fairy and Normal ones, healing items.
    let types = &buddy.data().types;
    let digger = types.iter().any(|x| x == "ground" || x == "rock");
    let healer = types.iter().any(|x| x == "fairy" || x == "normal");
    let weight = |k: &str| if (digger && stone(k)) || (healer && healing(k)) { 2.0 } else { 1.0 };
    let pick = |list: &[&'static str], rng: &mut Rng| -> &'static str {
        let tot: f64 = list.iter().map(|k| weight(k)).sum();
        let mut r = rng.unit() * tot;
        for k in list {
            if r < weight(k) {
                return k;
            }
            r -= weight(k);
        }
        list[0]
    };
    let roll = rng.unit();
    if roll < 0.5 || t == 0 && roll < 0.8 {
        (pick(ITEM_POOLS[t], rng).to_string(), 1, t)
    } else if roll < 0.7 || t == 0 {
        ("coins".to_string(), 5u64.pow(t as u32), t)
    } else {
        let lower = rng.below(t as u32) as usize;
        (pick(ITEM_POOLS[lower], rng).to_string(), 2u64.pow((t - lower) as u32), t)
    }
}

/// Steps the Buddy walked where wild Pokémon live (`kind`: "grass", "reeds", "cave" or "town" for Pinewood's grass):
/// each may turn up something, half as often as a wild Pokémon would there. Returns what was found.
pub fn forage(save: &mut Save, steps: u32, kind: &str, now: i64, rng: &mut Rng) -> Out {
    // No more steps than could have been walked since the last report.
    let since = if save.forage_at == 0 { 30 } else { (now - save.forage_at).clamp(0, 120) };
    save.forage_at = now;
    let steps = steps.min(since as u32 * 9 + 10).min(60);
    let Some(buddy) = save.mon(save.buddy).filter(|m| !m.away).cloned() else { return Ok(vec![]) };
    if save.battle.is_some() {
        return Ok(vec![]);
    }
    let day = (now + 8 * 3600).div_euclid(86_400);
    if save.find_day != day {
        save.find_day = day;
        save.finds_today = 0;
    }
    // A tenth of a wild Pokémon's chance a step there (the owner, 21 Nov 2026, was half): grass and reeds 12% → 1.2%,
    // Pinewood's grass 6% → 0.6%, the cave 5% → 0.5%.
    let mut chance = match kind {
        "plain" => 0.004,
        "town" => 0.006,
        "cave" => 0.005,
        _ => 0.012,
    };
    if buddy.ability() == "pickup" {
        chance *= 1.5;
    }
    if kind == "reeds" && buddy.data().types.iter().any(|t| t == "water") {
        chance *= 1.25;
    }
    let name = buddy.data().name.clone();
    let mut ev = vec![];
    for _ in 0..steps {
        if save.finds_today >= FINDS_A_DAY {
            break;
        }
        if rng.unit() >= chance {
            continue;
        }
        let (key, n, t) = roll_find(&buddy, rng);
        save.finds_today += 1;
        let (tier, label) = (ITEM_TIERS[t].0, ITEM_TIERS[t].1);
        let what = if key == "coins" {
            save.money += n;
            format!("{n} coin{}", if n == 1 { "" } else { "s" })
        } else {
            *save.items.entry(key.clone()).or_insert(0) += n as u32;
            let iname = item_name(&key);
            if n == 1 { format!("a {iname}") } else { format!("{n} {iname}s") }
        };
        if let Some(m) = save.mon_mut(buddy.id) {
            m.found += 1;
        }
        ev.push(json!({ "t": "found", "item": key, "n": n, "tier": tier, "text": format!("{name} found {what}! ({label})") }));
        if save.finds_today == FINDS_A_DAY {
            ev.push(json!({ "t": "text", "text": format!("{name} looks tired. It will look for more tomorrow.") }));
        }
    }
    Ok(ev)
}

#[cfg(test)]
mod forage_tests {
    use super::*;

    #[test]
    fn a_buddy_finds_things() {
        let mut rng = Rng::seeded(101);
        let mut s = Save::default();
        set_character(&mut s, "ash", "Red", 1).unwrap();
        choose_starter(&mut s, "charmander", 1, &mut rng).unwrap();
        assert!(forage(&mut s, 50, "grass", 100, &mut rng).unwrap().is_empty(), "no Buddy, no finds");
        let id = s.party[0];
        set_buddy(&mut s, id).unwrap();
        // Many steps over a long day: about 3% a step, never more than 20.
        let mut found = 0;
        let mut t = 1000;
        for _ in 0..30 {
            t += 10;
            found += forage(&mut s, 60, "grass", t, &mut rng).unwrap().iter().filter(|e| e["t"] == "found").count();
        }
        assert!((6..=20).contains(&found), "{found}");
        assert!(s.finds_today <= FINDS_A_DAY);
        assert_eq!(s.mon(id).unwrap().found as usize, found);
        // Impossible speeds count only as many steps as could be walked.
        let mut s2 = s.clone();
        s2.find_day = -1;
        s2.items.clear();
        forage(&mut s2, 60, "grass", t, &mut rng).unwrap();
        assert!(s2.finds_today <= 10, "60 steps sent at once, none walked since: 10 counted at most");
        // The rolls: every rarity holds its own items, coins (×5 a rarity) and doubled bundles of lower ones.
        let b = s.mon(id).unwrap().clone();
        let mut tiers = [0u32; 6];
        let mut seen_bundle = false;
        for _ in 0..20_000 {
            let (k, n, t) = roll_find(&b, &mut rng);
            tiers[t] += 1;
            if k == "coins" {
                assert_eq!(n, 5u64.pow(t as u32));
            } else if n > 1 {
                seen_bundle = true;
                let lower = ITEM_POOLS.iter().position(|p| p.contains(&k.as_str())).unwrap();
                assert!(lower < t && n == 2u64.pow((t - lower) as u32), "{k} ×{n} at {t}");
            }
        }
        assert!(seen_bundle);
        assert!((9_000..11_000).contains(&tiers[0]), "{tiers:?}");
        assert!(tiers[5] > 20 && tiers[5] < 250, "Master Ball tier about 0.5%: {tiers:?}");
        assert_eq!(item_tier("master-ball"), "legendary");
        assert_eq!(item_tier("great-ball"), "uncommon");
    }
}

#[cfg(test)]
mod status_wears_off_tests {
    use super::*;

    #[test]
    fn conditions_end() {
        let mut rng = Rng::seeded(7);
        let mut s = Save::default();
        set_character(&mut s, "ash", "Red", 1).unwrap();
        choose_starter(&mut s, "charmander", 1, &mut rng).unwrap();
        let id = s.party[0];
        s.mon_mut(id).unwrap().status = "slp".into();
        let mut ev = vec![];
        after_battle(&mut s, &mut ev);
        assert!(s.mon(id).unwrap().status.is_empty() && ev.len() == 1, "asleep: wakes when the battle ends");
        s.mon_mut(id).unwrap().status = "brn".into();
        let mut ev = vec![];
        after_battle(&mut s, &mut ev);
        assert_eq!(s.mon(id).unwrap().status, "brn", "a burn stays after the battle");
        buddy_walk(&mut s, 20, 100, &mut rng).unwrap();
        assert_eq!(s.mon(id).unwrap().status, "brn");
        let ev = buddy_walk(&mut s, 25, 110, &mut rng).unwrap();
        assert!(s.mon(id).unwrap().status.is_empty(), "40 steps of walking: the burn wore off");
        assert!(ev.iter().any(|e| e["t"] == "cured"));
    }
}

#[cfg(test)]
mod exact_rules_tests {
    use super::engine::{multi_hits, poke_round};
    use super::*;

    #[test]
    fn the_games_rounding_and_odds() {
        assert_eq!(poke_round(61, 2048), 30, "30.5 rounds down");
        assert_eq!(poke_round(41, 3072), 31, "30.75 rounds up");
        assert_eq!(poke_round(20, 6144), 30);
        let mut rng = Rng::seeded(3);
        let mut n = [0u32; 6];
        for _ in 0..20_000 {
            n[multi_hits(&mut rng) as usize] += 1;
        }
        assert!((6_500..7_500).contains(&n[2]) && (6_500..7_500).contains(&n[3]), "{n:?}");
        assert!((2_600..3_400).contains(&n[4]) && (2_600..3_400).contains(&n[5]), "{n:?}");
    }
}

#[cfg(test)]
mod buddy_condition_tests {
    use super::*;

    #[test]
    fn a_buddy_from_storage_heals_too() {
        let mut rng = Rng::seeded(9);
        let mut s = Save::default();
        set_character(&mut s, "ash", "Red", 1).unwrap();
        choose_starter(&mut s, "charmander", 1, &mut rng).unwrap();
        let mut extra = Mon::new("rattata", 5, false, &mut rng);
        extra.id = 999;
        extra.hp = extra.max_hp();
        extra.status = "psn".into();
        s.mons.push(extra);
        set_buddy(&mut s, 999).unwrap();
        assert!(!s.party.contains(&999), "the Buddy is in Storage");
        buddy_walk(&mut s, 45, 100, &mut rng).unwrap();
        assert!(s.mon(999).unwrap().status.is_empty(), "walking wore the Buddy's poison off");
        s.mon_mut(999).unwrap().status = "brn".into();
        s.money = 1000;
        heal_at_center(&mut s, &[]).unwrap();
        assert!(s.mon(999).unwrap().status.is_empty(), "the Pokémon Center heals the Buddy");
    }
}

#[cfg(test)]
mod joy_and_oak_tests {
    use super::*;

    fn game() -> (Save, Rng) {
        let mut rng = Rng::seeded(21);
        let mut s = Save::default();
        set_character(&mut s, "ash", "Red", 1).unwrap();
        choose_starter(&mut s, "bulbasaur", 1, &mut rng).unwrap();
        (s, rng)
    }

    #[test]
    fn nurse_joy_charges_for_healing() {
        let (mut s, mut rng) = game();
        let id = s.party[0];
        // Full HP: nothing to pay; a condition alone is cleared for free.
        s.mon_mut(id).unwrap().status = "psn".into();
        s.money = 0;
        let ev = heal_at_center(&mut s, &[]).unwrap();
        assert_eq!(ev[0]["paid"], 0);
        assert!(s.mon(id).unwrap().status.is_empty());
        // Hurt: a fee; not enough coins, no healing.
        let max = s.mon(id).unwrap().max_hp();
        s.mon_mut(id).unwrap().hp = max / 2;
        let fee = heal_fee(s.mon(id).unwrap());
        assert!(fee >= 5);
        assert!(heal_at_center(&mut s, &[]).is_err());
        assert_eq!(s.mon(id).unwrap().hp, max / 2, "not healed");
        s.money = 100;
        heal_at_center(&mut s, &[]).unwrap();
        assert_eq!(s.money, 100 - fee);
        assert_eq!(s.mon(id).unwrap().hp, max);
        // Fainted: reviving costs 10 a level.
        s.mon_mut(id).unwrap().hp = 0;
        assert_eq!(heal_fee(s.mon(id).unwrap()), u64::from(s.mon(id).unwrap().level) * 10);
        let _ = &mut rng;
    }

    #[test]
    fn professor_oak_takes_pokemon_for_coins() {
        let (mut s, mut rng) = game();
        let starter = s.party[0];
        let mut a = Mon::new("rattata", 52, false, &mut rng);
        a.hp = 1;
        let (a_id, _) = s.add_mon(a);
        // On the team: not allowed. In Storage: allowed, after confirming; paid once.
        assert!(transfer(&mut s, a_id, true, false, &[]).is_err(), "on the team");
        s.party.retain(|x| *x != a_id);
        assert!(transfer(&mut s, a_id, false, false, &[]).is_err(), "needs the confirmation");
        assert!(transfer(&mut s, a_id, true, false, &[a_id]).is_err(), "in a trade offer");
        let before = s.money;
        let reward = transfer_reward(s.mon(a_id).unwrap());
        assert_eq!(reward, 20 + 1000, "Common, and Lv. 50–74");
        transfer(&mut s, a_id, true, false, &[]).unwrap();
        assert_eq!(s.money, before + reward);
        assert!(s.mon(a_id).is_none());
        assert!(transfer(&mut s, a_id, true, false, &[]).is_err(), "never twice");
        assert_eq!(s.money, before + reward);
        // The starter never goes, even from Storage.
        s.party.retain(|x| *x != starter);
        assert!(transfer(&mut s, starter, true, true, &[]).is_err());
        // Shiny: needs the notice.
        let mut sh = Mon::new("pidgey", 5, true, &mut rng);
        sh.hp = 1;
        let (sh_id, _) = s.add_mon(sh);
        s.party.retain(|x| *x != sh_id);
        assert!(transfer(&mut s, sh_id, true, false, &[]).is_err());
        transfer(&mut s, sh_id, true, true, &[]).unwrap();
    }
}

#[cfg(test)]
mod ball_tests {
    use super::*;

    #[test]
    fn the_special_balls() {
        let mut rng = Rng::seeded(5);
        let mut s = Save::default();
        set_character(&mut s, "ash", "Red", 1).unwrap();
        choose_starter(&mut s, "squirtle", 1, &mut rng).unwrap();
        let mut w = Mon::new("magikarp", 5, false, &mut rng);
        w.hp = w.max_hp();
        let mine = s.party[0];
        let mut b = Battle { wild: w, area: "lake".into(), tier: "common".into(), mine, me: Side::default(), foe: Side::default(), fought: vec![mine], runs: 0, turn: 1, must_switch: false, field: Field::default(), npc: String::new(), legend: String::new(), bench: vec![], foe_down: 0, foe_switched: false };
        assert_eq!(ball_mult(&s, &b, "quick-ball", 100), Some(5.0));
        assert_eq!(ball_mult(&s, &b, "net-ball", 100), Some(3.5), "Water");
        assert_eq!(ball_mult(&s, &b, "dive-ball", 100), Some(3.5), "by the lake");
        assert_eq!(ball_mult(&s, &b, "nest-ball", 100), Some(3.6), "Lv. 5");
        b.turn = 11;
        assert_eq!(ball_mult(&s, &b, "quick-ball", 100), Some(1.0));
        assert_eq!(ball_mult(&s, &b, "timer-ball", 100), Some(4.0));
        assert_eq!(ball_mult(&s, &b, "dusk-ball", 22 * 60), Some(3.0), "night");
        assert_eq!(ball_mult(&s, &b, "repeat-ball", 100), Some(1.0));
        s.caught.insert("magikarp".into());
        assert_eq!(ball_mult(&s, &b, "repeat-ball", 100), Some(3.5));
        assert!(ball_mult(&s, &b, "potion", 100).is_none());
        assert!(critical_capture_mult(600) > critical_capture_mult(10));
    }
}

#[cfg(test)]
mod outbreak_tests {
    use super::*;

    #[test]
    fn outbreaks_and_the_shiny_charm() {
        // The same outbreak for the whole hour, often a different one the next.
        let (a1, s1) = outbreak(3600 * 10 + 5).unwrap();
        assert_eq!(outbreak(3600 * 10 + 3000), Some((a1.clone(), s1.clone())));
        let distinct: std::collections::HashSet<_> = (0..40).filter_map(|h| outbreak(h * DAY_SECS)).collect();
        assert!(distinct.len() > 10, "{}", distinct.len());
        assert!(area(&a1).unwrap().wild.iter().any(|w| w.p == s1));
        // In the outbreak's place, its Pokémon turns up far more often.
        let mut rng = Rng::seeded(4);
        let mut s = Save::default();
        set_character(&mut s, "ash", "Red", 1).unwrap();
        choose_starter(&mut s, "charmander", 1, &mut rng).unwrap();
        let h = (0..200).map(|h| h * DAY_SECS + 60).find(|t| outbreak(*t).is_some_and(|(a, _)| area(&a).is_some_and(|x| x.unlock <= 1))).unwrap();
        let (aid, osp) = outbreak(h).unwrap();
        let mut hits = 0;
        for i in 0..400 {
            s.pending = None;
            let ev = spawn(&mut s, &aid, "", h + i, &mut rng).unwrap();
            hits += u32::from(ev[0]["sp"] == osp.as_str());
        }
        assert!(hits > 140, "{hits} of 400");
        // The Shiny Charm at 50 kinds: more shinies in the meadow.
        let meadow = area("meadow").unwrap();
        let count = |m: f64, rng: &mut Rng| (0..20_000).filter(|_| roll_encounter_with(meadow, false, m, rng).unwrap().1).count();
        let (plain, charm) = (count(1.0, &mut rng), count(2.0, &mut rng));
        assert!(charm as f64 > plain as f64 * 1.4, "{plain} {charm}");
    }
}

#[cfg(test)]
mod training_tests {
    use super::*;

    #[test]
    fn training_points_and_items() {
        let mut rng = Rng::seeded(8);
        let mut s = Save::default();
        set_character(&mut s, "ash", "Red", 1).unwrap();
        choose_starter(&mut s, "charmander", 1, &mut rng).unwrap();
        let id = s.party[0];
        s.mon_mut(id).unwrap().level = 50;
        let before = s.mon(id).unwrap().stat(5);
        for _ in 0..200 {
            gain_evs(&mut s, id, [0, 0, 0, 0, 0, 2]);
        }
        let m = s.mon(id).unwrap();
        assert_eq!(m.evs[5], 252, "at most 252 a stat");
        assert!(m.stat(5) > before, "Speed went up");
        gain_evs(&mut s, id, [252, 252, 252, 0, 0, 0]);
        assert_eq!(s.mon(id).unwrap().evs.iter().sum::<u32>(), 510, "510 in all");
        // A Mint changes the nature the stats follow.
        s.items.insert("adamant-mint".into(), 1);
        use_item(&mut s, "adamant-mint", id, 0, &mut rng).unwrap();
        assert_eq!(s.mon(id).unwrap().eff_nature(), "Adamant");
        // An Everstone stops a level evolution; using another takes it back.
        s.items.insert("everstone".into(), 1);
        use_item(&mut s, "everstone", id, 0, &mut rng).unwrap();
        assert!(s.mon(id).unwrap().everstone);
        assert!(evolution_ready(&s, id, 0).is_none(), "Charmander Lv. 50 holding an Everstone");
        use_item(&mut s, "everstone", id, 0, &mut rng).unwrap();
        assert!(!s.mon(id).unwrap().everstone);
        assert_eq!(s.items.get("everstone"), Some(&1));
    }
}

#[cfg(test)]
mod trainer_xp_tests {
    use super::*;

    #[test]
    fn walking_gives_trainer_xp() {
        let mut rng = Rng::seeded(3);
        let mut s = Save::default();
        set_character(&mut s, "ash", "Red", 1).unwrap();
        choose_starter(&mut s, "charmander", 1, &mut rng).unwrap();
        s.buddy = 0;
        let before = s.xp;
        let mut t = 1000;
        for _ in 0..5 {
            t += 30;
            buddy_walk(&mut s, 60, t, &mut rng).unwrap();
        }
        assert_eq!(s.xp - before, 20, "300 steps without a Buddy: 2 × 10 Trainer XP (10 every 150)");
    }
}

#[cfg(test)]
mod tier_form_tests {
    use super::*;

    #[test]
    fn the_owners_rarities_win_and_the_xp_is_corrected() {
        let c = Connection::open_in_memory().unwrap();
        migrate(&c).unwrap();
        let before = mon_tier("wingull");
        set_tiers(&c, &[("wingull".into(), "rare".into(), "very_rare".into())]).unwrap();
        assert_eq!(mon_tier("wingull"), "rare");
        assert_eq!(mon_tier_shiny("wingull"), "very_rare");
        assert!(data_json().contains("\"tier\":\"rare\""));
        let p = species("wingull").unwrap();
        set_tiers(&c, &[("wingull".into(), p.tier.clone(), p.shiny_tier.clone())]).unwrap();
        assert_eq!(mon_tier("wingull"), before, "set back to the data's own");
        assert!(set_tiers(&c, &[("wingull".into(), "mythic".into(), "rare".into())]).is_err());
        // A version 3 save gets the Trainer XP owed once.
        let mut rng = Rng::seeded(2);
        let mut s = Save::default();
        set_character(&mut s, "ash", "Red", 1).unwrap();
        choose_starter(&mut s, "charmander", 1, &mut rng).unwrap();
        s.v = 3;
        s.steps = 1500;
        s.wins = 10;
        s.visited.insert("meadow".into());
        let xp = s.xp;
        upgrade(&mut s);
        let lvl = f64::from(area("meadow").unwrap().levels[0] + area("meadow").unwrap().levels[1]) / 2.0;
        let wins = ((lvl * 3.0 - 6.0).max(0.0) * 10.0).round() as u64;
        assert_eq!(s.xp - xp, 100 + wins, "10 per 150 steps, and the difference for each win");
        let again = s.xp;
        upgrade(&mut s);
        assert_eq!(s.xp, again, "only once");
    }
}

#[cfg(test)]
mod min_tier_tests {
    use super::*;

    #[test]
    fn rarest_only_places_skip_the_lower_rarities() {
        let mut a = area("meadow").unwrap().clone();
        let mut rng = Rng::seeded(9);
        for (min, lowest) in [("rare", 2usize), ("legendary", 5usize)] {
            a.min_tier = min.into();
            for _ in 0..20_000 {
                let (_, _, _, t) = roll_encounter(&a, false, &mut rng).unwrap();
                assert!(TIERS.iter().position(|x| x.0 == t).unwrap() >= lowest, "{t} in a {min}-and-up place");
            }
        }
    }
}

// ---------------------------------------------------------------- who a Pokémon is (release 13b)

/// Hidden abilities in the wild: 1 in this many (the owner, 22 Nov 2026).
pub const HIDDEN_ABILITY_ODDS: u32 = 150;
/// The personalities a Pokémon can have, and the title it goes by ("Pikachu the Joyful"), after the games' marks.
pub const PERSONALITIES: [(&str, &str); 28] = [
    ("rowdy", "the Rowdy"), ("absent-minded", "the Spacey"), ("jittery", "the Anxious"), ("excited", "the Giddy"), ("charismatic", "the Radiant"),
    ("calm", "the Serene"), ("intense", "the Feisty"), ("zoned-out", "the Daydreamer"), ("joyful", "the Joyful"), ("angry", "the Furious"),
    ("smiley", "the Beaming"), ("teary", "the Teary-Eyed"), ("upbeat", "the Chipper"), ("peeved", "the Grumpy"), ("intellectual", "the Scholar"),
    ("ferocious", "the Rampaging"), ("crafty", "the Opportunist"), ("scowling", "the Stern"), ("kindly", "the Kindhearted"), ("flustered", "the Easily Flustered"),
    ("pumped-up", "the Driven"), ("zero-energy", "the Apathetic"), ("prideful", "the Arrogant"), ("unsure", "the Reluctant"), ("humble", "the Humble"),
    ("thorny", "the Pompous"), ("vigor", "the Lively"), ("slump", "the Worn-Out"),
];
const CHARACTERISTICS: [[&str; 5]; 6] = [
    ["Loves to eat", "Takes plenty of siestas", "Nods off a lot", "Scatters things often", "Likes to relax"],
    ["Proud of its power", "Likes to thrash about", "A little quick tempered", "Likes to fight", "Quick tempered"],
    ["Sturdy body", "Capable of taking hits", "Highly persistent", "Good endurance", "Good perseverance"],
    ["Highly curious", "Mischievous", "Thoroughly cunning", "Often lost in thought", "Very finicky"],
    ["Strong willed", "Somewhat vain", "Strongly defiant", "Hates to lose", "Somewhat stubborn"],
    ["Likes to run", "Alert to sounds", "Impetuous and silly", "Somewhat of a clown", "Quick to flee"],
];
fn mid() -> u8 {
    128
}
/// "f" for the first `rate` eighths, "m" for the rest, "" for a genderless kind (rate −1).
fn roll_gender(rate: i32, eighth: u32) -> &'static str {
    match rate {
        r if r < 0 => "",
        r if (eighth as i32) < r => "f",
        _ => "m",
    }
}
fn scaled(base: u32, by: u8) -> u32 {
    (f64::from(base) * (0.8 + 0.4 * f64::from(by) / 255.0)).round() as u32
}
/// XXS to XXL, as the games show sizes.
pub fn size_class(size: u8) -> &'static str {
    match size {
        0 => "XXS",
        1..=30 => "XS",
        31..=95 => "S",
        96..=160 => "M",
        161..=224 => "L",
        225..=254 => "XL",
        255 => "XXL",
    }
}
/// The characteristic, from the highest hidden strength (ties broken from its number, in the games' stat order
/// HP, Attack, Defense, Speed, Sp. Atk, Sp. Def) and that strength's value.
fn characteristic(ivs: &[u32; 6], id: u64) -> &'static str {
    // Our stat order is HP, Attack, Defense, Sp. Atk, Sp. Def, Speed; the games' rows are HP, Atk, Def, SpA, SpD, Spe.
    let order = [0usize, 1, 2, 5, 3, 4];
    let best = ivs.iter().copied().max().unwrap_or(0);
    let start = (engine::mix(id ^ 0xC4A2) % 6) as usize;
    let stat = (0..6).map(|k| order[(start + k) % 6]).find(|&i| ivs[i] == best).unwrap_or(0);
    CHARACTERISTICS[stat][(best % 5) as usize]
}
/// The games' judge, for each hidden strength.
fn judge(iv: u32) -> &'static str {
    match iv {
        31 => "Best",
        30 => "Fantastic",
        26..=29 => "Very Good",
        16..=25 => "Pretty Good",
        1..=15 => "Decent",
        _ => "No Good",
    }
}
/// Its ID number, six digits from its own number.
pub fn id_no(id: u64) -> String {
    format!("{:06}", engine::mix(id ^ 0x1D) % 1_000_000)
}
/// The picture to show: its cosmetic form's, the female one where the kind looks different, or its kind's.
pub fn pic(m: &Mon) -> String {
    let s = m.data();
    if let Some(f) = s.forms.iter().find(|f| f.key == m.form) {
        return f.img.clone();
    }
    if m.gender == "f" && s.gdiff && s.id < 10_000 {
        return format!("female/{}", s.id);
    }
    s.id.to_string()
}
fn form_name(m: &Mon) -> String {
    m.data().forms.iter().find(|f| f.key == m.form).map(|f| f.name.clone()).unwrap_or_default()
}
/// A gender-only evolution only for that gender.
fn gender_ok(e: &Evo, m: &Mon) -> bool {
    e.gender.is_empty() || e.gender == m.gender
}
/// Who a Pokémon it already had is, decided once from its own number (save version 5).
fn give_identity(m: &mut Mon, trainer: &str) {
    let Some(s) = species(&m.sp) else { return };
    let h = |salt: u64| engine::mix(m.id ^ salt ^ (m.caught as u64).rotate_left(17));
    m.gender = roll_gender(s.gender_rate, (h(0x6E) % 8) as u32).to_string();
    if m.gender == "f" && !s.female_form.is_empty() && species(&s.female_form).is_some() {
        m.sp = s.female_form.clone();
    }
    m.size = ((h(0x51) % 129) + (h(0x52) % 128)) as u8;
    m.heft = (u64::from(m.size) / 2 + (h(0x57) % 65) + (h(0x58) % 64)) as u8;
    m.pers = (h(0x9E) % PERSONALITIES.len() as u64) as u8;
    if !s.forms.is_empty() {
        m.form = s.forms[(h(0xF0) % s.forms.len() as u64) as usize].key.clone();
    }
    if m.ot.is_empty() {
        m.ot = trainer.to_string();
    }
}
/// The trainer names one of their Pokémon (up to 12 letters, numbers, spaces and - ' .); "" gives it back its kind's name.
pub fn set_nickname(save: &mut Save, id: u64, name: &str) -> Out {
    let name = name.split_whitespace().collect::<Vec<_>>().join(" ");
    if name.chars().count() > 12 {
        return Err("Nicknames can be up to 12 characters.".into());
    }
    if !name.chars().all(|c| c.is_alphanumeric() || " -'.♂♀".contains(c)) {
        return Err("Nicknames can use letters, numbers, spaces and - ' . only.".into());
    }
    let m = save.mon_mut(id).ok_or("That Pokémon isn't yours.")?;
    let kind = m.data().name.clone();
    m.nick = if name == kind { String::new() } else { name };
    let text = if m.nick.is_empty() { format!("Nickname removed. It's called {kind} again.") } else { format!("{kind} is now called {}.", m.nick) };
    Ok(vec![json!({ "t": "text", "text": text })])
}

#[cfg(test)]
mod identity_tests {
    use super::*;

    #[test]
    fn every_pokemon_is_someone() {
        let mut rng = Rng::seeded(5);
        let (mut f, mut n) = (0, 0);
        for _ in 0..4000 {
            let m = Mon::new("pikachu", 10, false, &mut rng);
            n += 1;
            f += u32::from(m.gender == "f");
            assert!(matches!(m.gender.as_str(), "m" | "f"));
        }
        assert!((1700..2300).contains(&f), "Pikachu are half female: {f} of {n}");
        assert_eq!(Mon::new("magnemite", 10, false, &mut rng).gender, "", "Magnemite has no gender");
        assert!((0..50).all(|_| Mon::new("nidoran-f", 5, false, &mut rng).gender == "f"));
        assert!((0..50).all(|_| Mon::new("tauros", 5, false, &mut rng).gender == "m"));
        // A female Meowstic is Meowstic's female form; Unown are born with a letter.
        let girls: Vec<Mon> = (0..60).map(|_| Mon::new("meowstic", 30, false, &mut rng)).filter(|m| m.gender == "f").collect();
        assert!(!girls.is_empty() && girls.iter().all(|m| m.sp == "meowstic-female"));
        let u = Mon::new("unown", 10, false, &mut rng);
        assert!(!u.form.is_empty() && pic(&u).starts_with("201"));
        // Size: its own height and weight, within ×0.8–×1.2 of its kind's; weight counts for Low Kick.
        let s = species("snorlax").unwrap();
        for _ in 0..200 {
            let m = Mon::new("snorlax", 30, false, &mut rng);
            assert!(m.weight() >= s.weight * 8 / 10 && m.weight() <= s.weight * 12 / 10 + 1);
        }
        assert_eq!(size_class(0), "XXS");
        assert_eq!(size_class(255), "XXL");
        assert!(!Mon::new("pidgey", 5, false, &mut rng).characteristic().is_empty());
    }

    #[test]
    fn gender_only_evolutions_and_the_old_pokemon() {
        let mut rng = Rng::seeded(6);
        let mut s = Save::default();
        set_character(&mut s, "ash", "Red", 1).unwrap();
        choose_starter(&mut s, "charmander", 1, &mut rng).unwrap();
        let kirlia = |g: &str, rng: &mut Rng| { let mut m = Mon::new("kirlia", 25, false, rng); m.gender = g.into(); m };
        let (he, _) = s.add_mon(kirlia("m", &mut rng));
        let (she, _) = s.add_mon(kirlia("f", &mut rng));
        let dawn = |m: &Mon| m.data().evolves.iter().any(|e| e.kind == "item" && e.item == "dawn-stone" && gender_ok(e, m));
        assert!(dawn(s.mon(he).unwrap()), "a male Kirlia can become Gallade");
        assert!(!dawn(s.mon(she).unwrap()), "a female Kirlia can't");
        // An old save: every Pokémon gets who it is, once, the same every time.
        let mut old = s.clone();
        old.v = 4;
        for m in old.mons.iter_mut() {
            m.gender.clear();
            m.pers = 0;
            m.ot.clear();
        }
        let mut again = old.clone();
        upgrade(&mut old);
        upgrade(&mut again);
        assert!(old.mons.iter().all(|m| !m.gender.is_empty() && m.ot == "Red"));
        assert_eq!(old.mons.iter().map(|m| (m.gender.clone(), m.size, m.pers)).collect::<Vec<_>>(), again.mons.iter().map(|m| (m.gender.clone(), m.size, m.pers)).collect::<Vec<_>>());
        // Nicknames.
        let id = old.party[0];
        set_nickname(&mut old, id, "Blaze").unwrap();
        assert_eq!(old.mon(id).unwrap().call(), "Blaze");
        assert!(set_nickname(&mut old, id, "A name far too long").is_err());
        set_nickname(&mut old, id, "").unwrap();
        assert_eq!(old.mon(id).unwrap().call(), "Charmander");
    }

    #[test]
    fn attract_needs_opposite_genders() {
        let mut rng = Rng::seeded(8);
        let mut field = engine::Field::default();
        let mut a = Mon::new("clefairy", 30, false, &mut rng);
        let mut b = Mon::new("rattata", 30, false, &mut rng);
        a.moves = vec![("attract".into(), 15)];
        for (ga, gb, works) in [("f", "m", true), ("m", "m", false), ("f", "", false)] {
            a.gender = ga.into();
            b.gender = gb.into();
            let (mut sa, mut sb) = (engine::Side::default(), engine::Side::default());
            let mut ev = vec![];
            engine::use_move(&mut a, &mut sa, &mut b, &mut sb, &mut field, "attract", true, true, engine::Foe::Wild, &mut rng, &mut ev);
            assert_eq!(sb.infatuated, works, "{ga} on {gb}: {ev:?}");
        }
    }
}

// ---------------------------------------------------------------- DNA (release 13d)

static DNA_BIRTHS: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
/// A newborn's DNA: two 64-bit halves from the system's secure randomness (so the game's own random numbers, and with
/// them every battle and encounter, are untouched), each mixed with a count of every birth since the server started.
fn birth_dna(_rng: &mut Rng) -> String {
    use rand_core::{OsRng, RngCore};
    let n = DNA_BIRTHS.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
    let a = engine::mix(OsRng.next_u64() ^ n.rotate_left(32));
    let b = engine::mix(OsRng.next_u64() ^ n.wrapping_mul(0x9E37_79B9_7F4A_7C15));
    format!("{a:016x}{b:016x}")
}
/// DNA for a Pokémon caught before DNA existed: worked out once from everything it already is (its number, when it
/// was caught, its kind, its hidden strengths, size, personality and nature), so it is the same however often asked.
pub fn dna_of_old(m: &Mon) -> String {
    let kind = m.sp.bytes().fold(0xcbf2_9ce4_8422_2325u64, |h, b| (h ^ u64::from(b)).wrapping_mul(0x0100_0000_01b3));
    let ivs = m.ivs.iter().fold(0u64, |h, v| h.wrapping_mul(37).wrapping_add(u64::from(*v)));
    let me = u64::from(m.size) | u64::from(m.heft) << 8 | u64::from(m.pers) << 16 | u64::from(m.shiny) << 24;
    let nat = m.nature.bytes().fold(7u64, |h, b| h.wrapping_mul(31).wrapping_add(u64::from(b)));
    let a = engine::mix(m.id ^ (m.caught as u64).rotate_left(21) ^ kind);
    let b = engine::mix(ivs ^ me.rotate_left(40) ^ nat ^ a.rotate_left(13));
    format!("{a:016x}{b:016x}")
}

#[cfg(test)]
mod dna_tests {
    use super::*;

    #[test]
    fn every_pokemon_has_its_own_dna() {
        let mut rng = Rng::seeded(1);
        let mut seen = std::collections::HashSet::new();
        for i in 0..5000 {
            let m = Mon::new(["pikachu", "magikarp", "unown", "meowstic"][i % 4], 10, i % 7 == 0, &mut rng);
            assert_eq!(m.dna.len(), 32);
            assert!(m.dna.bytes().all(|b| b.is_ascii_hexdigit()));
            assert!(seen.insert(m.dna.clone()), "two Pokémon share DNA");
        }
        // The same game random numbers twice still give different DNA.
        let (mut a, mut b) = (Rng::seeded(9), Rng::seeded(9));
        assert_ne!(Mon::new("pidgey", 5, false, &mut a).dna, Mon::new("pidgey", 5, false, &mut b).dna);
        // Old Pokémon get theirs once, always the same; evolving keeps it.
        let mut s = Save::default();
        set_character(&mut s, "ash", "Red", 1).unwrap();
        choose_starter(&mut s, "charmander", 1, &mut rng).unwrap();
        let mut old = s.clone();
        old.v = 5;
        for m in old.mons.iter_mut() {
            m.dna.clear();
        }
        let mut again = old.clone();
        upgrade(&mut old);
        upgrade(&mut again);
        assert!(old.mons.iter().all(|m| m.dna.len() == 32));
        assert_eq!(old.mons[0].dna, again.mons[0].dna);
        let before = old.mons[0].dna.clone();
        let id = old.mons[0].id;
        let mut ev = vec![];
        evolve(&mut old, id, "charmeleon", 0, &mut ev);
        assert_eq!(old.mons[0].sp, "charmeleon");
        assert_eq!(old.mons[0].dna, before, "evolving keeps its DNA");
    }
}
