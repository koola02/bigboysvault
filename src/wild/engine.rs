//! The battle engine (release 10e, the owner's "Complete Pokémon Battle Calculation Engine", 21 Nov 2026).
//!
//! Everything a turn needs, worked out here on the server and never taken from the browser: stats (base stats, level,
//! individual values, nature, training), the damage formula (level, power, Attack or Sp. Atk against Defense or
//! Sp. Def, same-type bonus, the 18-type chart for one or two types, critical hits, the random roll, burn, weather,
//! abilities), the eight conditions (burn, poison, badly poisoned, paralysis, sleep, freeze, confusion, flinch), stat
//! stages, accuracy, priority and Speed, and the end of the turn. Wild battles (`super::act`) use it now; trainer
//! battles will use the same functions with `Foe::Trainer` and their own rules for items, switching and winning.
//! Abilities live in `super::abilities`.

use super::abilities::{self as ab, Absorb};
use super::{mv, Mon, Move, Rng, DATA};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

// ------------------------------------------------------------------ the two sides and the field

/// One side's battle state (it starts again when a new Pokémon comes in).
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
pub struct Side {
    /// Stat stages: Attack, Defense, Sp. Atk, Sp. Def, Speed, Accuracy, Evasion (−6 to +6).
    pub stages: [i32; 7],
    #[serde(default)]
    pub confused: u32,
    #[serde(default)]
    pub seeded: bool,
    /// Badly poisoned: turns so far (it loses 1/16 more of its HP each turn).
    #[serde(default)]
    pub toxic: u32,
    /// Extra critical-hit stages (Focus Energy).
    #[serde(default)]
    pub crit: u32,
    /// Flash Fire was set off: its Fire moves are stronger.
    #[serde(default)]
    pub flash: bool,
    /// Protect or Detect this turn, and how many times in a row (each one after the first works a third as often).
    #[serde(default)]
    pub protect: bool,
    #[serde(default)]
    pub protect_n: u32,
    /// Whole turns on the field (Fake Out works only on the first).
    #[serde(default)]
    pub turns_in: u32,
    /// Physical and special damage taken this turn (Counter, Mirror Coat).
    #[serde(default)]
    pub hurt_phys: u32,
    #[serde(default)]
    pub hurt_spec: u32,
    /// Roar or Whirlwind: it has to leave the field.
    #[serde(default)]
    pub forced_out: bool,
    /// In love with the Pokémon across (Attract, Cute Charm): half the time it can't attack (release 13b).
    #[serde(default)]
    pub infatuated: bool,
    /// It used a move that needs a turn to recharge (Blast Burn, Roar of Time ...; release 18c).
    #[serde(default)]
    pub recharge: bool,
    /// The kind of shield up this turn (King's Shield "kings", Spiky Shield "spiky", Baneful Bunker "bunker", Obstruct
    /// "obstruct"; "" for Protect).
    #[serde(default)]
    pub shield: String,
    /// Times it has been hit while out (Rage Fist).
    #[serde(default)]
    pub hits_taken: u32,
    /// Truant: it loafs around on its next turn (release 18d).
    #[serde(default)]
    pub loaf: bool,
}

/// The battlefield: the weather ("", "rain", "sun", "sand", "hail") and how many turns it has left.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
pub struct Field {
    #[serde(default)]
    pub weather: String,
    #[serde(default)]
    pub turns: u32,
    /// "", "electric", "grassy", "misty" or "psychic", and its turns left (release 11b).
    #[serde(default)]
    pub terrain: String,
    #[serde(default)]
    pub terrain_turns: u32,
    /// Trick Room's turns left: the slower move first.
    #[serde(default)]
    pub trick_room: u32,
    /// Each side's screens (turns left) and traps.
    #[serde(default)]
    pub reflect: [u32; 2],
    #[serde(default)]
    pub light: [u32; 2],
    #[serde(default)]
    pub spikes: [u32; 2],
    #[serde(default)]
    pub rocks: [bool; 2],
    #[serde(default)]
    pub tspikes: [u32; 2],
    #[serde(default)]
    pub web: [bool; 2],
}

/// On the ground: not Flying, no Levitate (traps and terrain only touch those).
pub fn grounded(m: &Mon) -> bool {
    !m.data().types.iter().any(|t| t == "flying") && !ab::has(m, "levitate")
}

/// Coming onto the field over the traps on its side. Traps never knock a Pokémon out here (it keeps 1 HP), so a team
/// never has an empty place.
#[allow(clippy::too_many_arguments)]
pub fn on_entry(m: &mut Mon, side: &mut Side, field: &mut Field, idx: usize, mine: bool, foe: Foe, ev: &mut Vec<Value>) {
    if m.hp == 0 {
        return;
    }
    let who = if mine { "me" } else { "foe" };
    let name = name_of(m, mine, foe);
    let magic = ab::has(m, "magic-guard");
    let hurt = |m: &mut Mon, d: u32, text: String, ev: &mut Vec<Value>| {
        let d = d.max(1).min(m.hp.saturating_sub(1));
        m.hp -= d;
        ev.push(json!({ "t": "hit", "side": who, "hp": m.hp, "max": m.max_hp(), "text": text }));
    };
    if field.rocks[idx] && !magic {
        let eff = effectiveness("rock", &m.data().types);
        let d = (f64::from(m.max_hp()) * eff / 8.0).floor() as u32;
        hurt(m, d, format!("Pointed stones dug into {}!", ab::lower_the(&name)), ev);
    }
    if !grounded(m) {
        return;
    }
    if field.spikes[idx] > 0 && !magic {
        let div = match field.spikes[idx] { 1 => 8, 2 => 6, _ => 4 };
        let d = m.max_hp() / div;
        hurt(m, d, format!("{name} is hurt by the spikes!"), ev);
    }
    if field.tspikes[idx] > 0 {
        let types = &m.data().types;
        if types.iter().any(|t| t == "poison") {
            field.tspikes[idx] = 0;
            ev.push(json!({ "t": "hazards", "text": format!("{name} absorbed the poison spikes!") }));
        } else if m.status.is_empty() && !types.iter().any(|t| t == "steel") && !ab::blocks_status(m, "psn", field) {
            let bad = field.tspikes[idx] >= 2;
            m.status = if bad { "tox" } else { "psn" }.into();
            side.toxic = 0;
            ev.push(json!({ "t": "status", "side": who, "status": m.status, "text": format!("{name} was {}poisoned!", if bad { "badly " } else { "" }) }));
        }
    }
    if field.web[idx] && side.stages[4] > -6 {
        side.stages[4] -= 1;
        ev.push(json!({ "t": "stat", "side": who, "stages": side.stages, "up": false, "text": format!("{name} was caught in a sticky web!") }));
    }
}

/// What a side has on it now, for the screen: screens, traps, the field's terrain and Trick Room.
pub fn field_view(f: &Field) -> Value {
    let side = |i: usize| json!({ "reflect": f.reflect[i], "light": f.light[i], "spikes": f.spikes[i], "rocks": f.rocks[i], "tspikes": f.tspikes[i], "web": f.web[i] });
    json!({ "terrain": f.terrain, "trick_room": f.trick_room, "me": side(0), "foe": side(1) })
}

/// Who the other side is, for the words on screen.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Foe {
    Wild,
    Trainer,
}

pub fn name_of(m: &Mon, mine: bool, foe: Foe) -> String {
    let n = &m.call().to_string();
    if !m.tag.is_empty() {
        return format!("{}'s {n}", m.tag);
    }
    match (mine, foe) {
        (true, _) => n.clone(),
        (false, Foe::Wild) => format!("The wild {n}"),
        (false, Foe::Trainer) => format!("The opposing {n}"),
    }
}

// ------------------------------------------------------------------ stats

/// The 25 natures: (name, stat raised, stat lowered) by index 1 Attack … 5 Speed; the same index twice is neutral.
pub const NATURES: [(&str, usize, usize); 25] = [
    ("Hardy", 1, 1), ("Lonely", 1, 2), ("Brave", 1, 5), ("Adamant", 1, 3), ("Naughty", 1, 4),
    ("Bold", 2, 1), ("Docile", 2, 2), ("Relaxed", 2, 5), ("Impish", 2, 3), ("Lax", 2, 4),
    ("Timid", 5, 1), ("Hasty", 5, 2), ("Serious", 5, 5), ("Jolly", 5, 3), ("Naive", 5, 4),
    ("Modest", 3, 1), ("Mild", 3, 2), ("Quiet", 3, 5), ("Bashful", 3, 3), ("Rash", 3, 4),
    ("Calm", 4, 1), ("Gentle", 4, 2), ("Sassy", 4, 5), ("Careful", 4, 3), ("Quirky", 4, 4),
];

pub fn nature_mult(nature: &str, stat: usize) -> f64 {
    let Some(&(_, up, down)) = NATURES.iter().find(|n| n.0 == nature) else { return 1.0 };
    if up == down {
        1.0
    } else if stat == up {
        1.1
    } else if stat == down {
        0.9
    } else {
        1.0
    }
}

/// A number mixed from a Pokémon's id: older Pokémon get their nature and ability from it, the same every time.
pub fn mix(x: u64) -> u64 {
    let mut z = x.wrapping_add(0x9E37_79B9_7F4A_7C15);
    z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
    z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
    z ^ (z >> 31)
}

pub fn stage_mult(s: i32) -> f64 {
    let s = s.clamp(-6, 6);
    if s >= 0 {
        (2 + s) as f64 / 2.0
    } else {
        2.0 / (2 - s) as f64
    }
}
pub fn acc_mult(s: i32) -> f64 {
    let s = s.clamp(-6, 6);
    if s >= 0 {
        (3 + s) as f64 / 3.0
    } else {
        3.0 / (3 - s) as f64
    }
}
pub const STAGE_NAMES: [&str; 7] = ["Attack", "Defense", "Sp. Atk", "Sp. Def", "Speed", "accuracy", "evasiveness"];
pub fn stage_index(k: &str) -> Option<usize> {
    ["atk", "def", "spa", "spd", "spe", "acc", "eva"].iter().position(|x| *x == k)
}

pub fn speed_of(m: &Mon, side: &Side, field: &Field) -> f64 {
    let mut s = f64::from(m.stat(5)) * stage_mult(side.stages[4]) * ab::speed_mult(m, field);
    if m.status == "par" && !ab::has(m, "quick-feet") {
        s *= 0.5;
    }
    s
}

// ------------------------------------------------------------------ types

/// How well a move's type hits these types (0, ¼ … 4): each defending type's multiplier, multiplied.
pub fn effectiveness(attack: &str, defend: &[String]) -> f64 {
    defend.iter().map(|d| DATA.types.get(attack).and_then(|row| row.get(d)).copied().unwrap_or(1.0)).product()
}

/// The words after a hit (the owner's wording).
pub fn eff_text(eff: f64) -> Option<&'static str> {
    if eff >= 4.0 {
        Some("It's extremely effective!")
    } else if eff > 1.0 {
        Some("It's super effective!")
    } else if eff > 0.0 && eff < 1.0 {
        Some("It's not very effective…")
    } else {
        None
    }
}

fn immune_text(target: &Mon, target_mine: bool) -> String {
    if !target.tag.is_empty() {
        format!("It doesn't affect {}'s {}!", target.tag, target.data().name)
    } else if target_mine {
        format!("It doesn't affect {}!", target.data().name)
    } else {
        "It doesn't affect the opposing Pokémon!".to_string()
    }
}

// ------------------------------------------------------------------ damage

/// Critical-hit chance by stage: about 1 in 24, then 1 in 8, 1 in 2, and every time from stage 3.
pub fn crit_chance(stage: u32) -> f64 {
    match stage {
        0 => 1.0 / 24.0,
        1 => 1.0 / 8.0,
        2 => 0.5,
        _ => 1.0,
    }
}

/// The base of the formula, with the random roll (85–100%): ((2·Level/5 + 2) · Power · A/D) / 50 + 2.
pub fn raw_damage(level: u32, power: u32, a: f64, d: f64, rng: &mut Rng) -> u32 {
    let base = ((2.0 * f64::from(level) / 5.0 + 2.0).floor() * f64::from(power) * a / d.max(1.0)).floor() / 50.0 + 2.0;
    let roll = f64::from(rng.range(85, 100)) / 100.0;
    (base.floor() * roll).floor().max(1.0) as u32
}

fn weather_mult(field: &Field, kind: &str) -> f64 {
    match (field.weather.as_str(), kind) {
        ("rain", "water") | ("sun", "fire") => 1.5,
        ("rain", "fire") | ("sun", "water") => 0.5,
        _ => 1.0,
    }
}

/// One hit of a damaging move: (damage, critical hit). Physical moves use Attack against Defense, special moves
/// Sp. Atk against Sp. Def.
#[allow(clippy::too_many_arguments)]
pub fn damage(user: &Mon, us: &Side, target: &Mon, them: &Side, field: &Field, m: &Move, eff: f64, rng: &mut Rng) -> (u32, bool) {
    damage_to(user, us, target, them, field, m, eff, 1, rng)
}

/// One hit, with the target's side (0 the trainer's, 1 the other) for its screens.
#[allow(clippy::too_many_arguments)]
pub fn damage_to(user: &Mon, us: &Side, target: &Mon, them: &Side, field: &Field, m: &Move, eff: f64, tidx: usize, rng: &mut Rng) -> (u32, bool) {
    let struggle = m.special == "struggle";
    let physical = m.cls == "physical" || struggle;
    let (ai, di) = if physical { (1, 2) } else if m.special == "vs_def" { (3, 2) } else { (3, 4) };
    let merciless = ab::has(user, "merciless") && (target.status == "psn" || target.status == "tox");
    // Release 19b: a Keen Scope adds to the chance.
    let crit = !ab::no_crit(target) && (merciless || rng.unit() < crit_chance(m.crit + us.crit + ab::crit_bonus(user)) + super::tools::gear_crit(user));
    // A critical hit ignores the attacker's lowered stats and the defender's raised ones; Unaware ignores them all.
    let mut a_stage = if crit { us.stages[ai - 1].max(0) } else { us.stages[ai - 1] };
    let mut d_stage = if crit { them.stages[di - 1].min(0) } else { them.stages[di - 1] };
    if ab::ignores_stages(target) {
        a_stage = 0;
    }
    if ab::ignores_stages(user) {
        d_stage = 0;
    }
    let a = (f64::from(user.stat(ai)) * stage_mult(a_stage) * ab::attack_mult(user, physical)).floor().max(1.0);
    let mut d = f64::from(target.stat(di)) * stage_mult(d_stage) * ab::defense_mult(target, physical);
    if !physical && field.weather == "sand" && target.data().types.iter().any(|t| t == "rock") {
        d *= 1.5;
    }
    let d = d.floor().max(1.0);
    let power = if struggle { 50 } else { m.power.max(1) };
    let mut power = ((f64::from(power) * ab::power_mult(user, us, m, field) * ab::rivalry(user, target) * super::tools::gear_emblem(user, &m.kind)).round() as u32).max(1);
    // Terrain: a grounded user's moves of its type are 30% stronger; Grassy halves ground-shaking moves and Misty
    // Dragon moves against a grounded target.
    let tmult = match (field.terrain.as_str(), m.kind.as_str()) {
        ("electric", "electric") | ("grassy", "grass") | ("psychic", "psychic") if grounded(user) => 5325,
        ("misty", "dragon") if grounded(target) => 2048,
        ("grassy", _) if grounded(target) && matches!(m.slug.as_str(), "earthquake" | "bulldoze" | "magnitude") => 2048,
        _ => 4096,
    };
    power = (poke_round(u64::from(power), tmult) as u32).max(1);
    // The games' order: base, weather, critical hit, random roll (85–100), same type, type, burn, the rest; each
    // multiplier over 4096, rounded the games' way (½ rounds down), the random roll and the type cut down.
    let base = ((((2 * user.level / 5 + 2) as f64) * f64::from(power) * a / d).floor() / 50.0).floor() as u64 + 2;
    let mut x = poke_round(base, (weather_mult(field, &m.kind) * 4096.0) as u64);
    if crit {
        x = poke_round(x, if ab::has(user, "sniper") { 9216 } else { 6144 });
    }
    x = x * u64::from(rng.range(85, 100)) / 100;
    if !struggle && (user.data().types.contains(&m.kind) || ab::has(user, "protean") || ab::has(user, "libero")) {
        x = poke_round(x, if ab::has(user, "adaptability") { 8192 } else { 6144 });
    }
    x = (x as f64 * eff).floor() as u64;
    if physical && user.status == "brn" && !ab::has(user, "guts") {
        x = poke_round(x, 2048);
    }
    // Reflect and Light Screen halve hits from their side of the damage, not critical hits.
    if !crit && !ab::has(user, "infiltrator") && ((physical && field.reflect[tidx.min(1)] > 0) || (!physical && !struggle && field.light[tidx.min(1)] > 0)) {
        x = poke_round(x, 2048);
    }
    x = poke_round(x, (ab::final_mult(user, target, m, eff) * 4096.0).round() as u64);
    let x = if eff == 0.0 { 0 } else { x.max(1) };
    ((x.min(u64::from(u32::MAX)) as u32).max(1), crit)
}

/// The games' rounding for a multiplier over 4096: exactly a half rounds down, more than a half rounds up.
pub fn poke_round(x: u64, m4096: u64) -> u64 {
    let p = x * m4096;
    p / 4096 + u64::from(p % 4096 > 2048)
}

/// How many times a 2–5 hit move hits: 2 or 3 times 35% each, 4 or 5 times 15% each.
pub fn multi_hits(rng: &mut Rng) -> u32 {
    match rng.below(100) {
        0..=34 => 2,
        35..=69 => 3,
        70..=84 => 4,
        _ => 5,
    }
}

/// Powder and spore moves: Grass types and Overcoat aren't touched by them.
pub const POWDER: [&str; 4] = ["cotton-spore", "poison-powder", "sleep-powder", "spore"];

/// Friendship in wild battles (the compendium's Affection, never in battles between trainers): how likely a very
/// loyal Pokémon is to hang on at 1 HP.
fn bond_endure(m: &Mon) -> u32 {
    if m.friend >= 220 { 15 } else if m.friend >= 180 { 10 } else { 0 }
}

// ------------------------------------------------------------------ conditions

/// Gives a Pokémon a condition, if it can have it. `kind` is the move's type (an Electric move can't paralyse a Ground
/// Pokémon). `loud`: say why when it doesn't work (a status move aimed at it). Returns whether it worked.
#[allow(clippy::too_many_arguments)]
pub fn inflict(target: &mut Mon, side: &mut Side, ail: &str, kind: &str, field: &Field, name: &str, key: &str, loud: bool, rng: &mut Rng, ev: &mut Vec<Value>) -> bool {
    if target.hp == 0 {
        return false;
    }
    if (field.terrain == "misty" || (field.terrain == "electric" && ail == "slp")) && grounded(target) {
        if loud {
            ev.push(json!({ "t": "text", "text": format!("{name} is protected by the {} Terrain!", if field.terrain == "misty" { "Misty" } else { "Electric" }) }));
        }
        return false;
    }
    if ail == "conf" {
        if ab::blocks_status(target, "conf", field) {
            if loud {
                ev.push(json!({ "t": "text", "text": format!("{name}'s {} prevents confusion!", ab::title(target.ability())) }));
            }
            return false;
        }
        if side.confused == 0 {
            if ward(target, name, rng, ev) {
                return false;
            }
            side.confused = rng.range(2, 5);
            ev.push(json!({ "t": "confused", "side": key, "text": format!("{name} became confused!") }));
            return true;
        }
        if loud {
            ev.push(json!({ "t": "text", "text": format!("{name} is already confused!") }));
        }
        return false;
    }
    if !target.status.is_empty() {
        if loud {
            ev.push(json!({ "t": "text", "text": "But it failed!" }));
        }
        return false;
    }
    if ward(target, name, rng, ev) {
        return false;
    }
    let types = &target.data().types;
    let is = |t: &str| types.iter().any(|x| x == t);
    let immune = match ail {
        "brn" => is("fire"),
        "par" => is("electric") || (kind == "electric" && is("ground")),
        "psn" | "tox" => is("poison") || is("steel"),
        "frz" => is("ice") || field.weather == "sun",
        "slp" => false,
        _ => true,
    };
    if immune || ab::blocks_status(target, ail, field) {
        if loud {
            ev.push(json!({ "t": "text", "text": format!("It doesn't affect {}…", ab::lower_the(name)) }));
        }
        return false;
    }
    target.status = ail.to_string();
    if ail == "slp" {
        target.sleep = rng.range(1, 3);
    }
    if ail == "tox" {
        side.toxic = 0;
    }
    let word = match ail {
        "par" => "is paralyzed! It may be unable to move!",
        "brn" => "was burned!",
        "psn" => "was poisoned!",
        "tox" => "was badly poisoned!",
        "slp" => "fell asleep!",
        _ => "was frozen solid!",
    };
    ev.push(json!({ "t": "status", "side": key, "status": ail, "text": format!("{name} {word}") }));
    true
}

/// Release 19b: a Ward Charm may keep a condition off.
fn ward(target: &Mon, name: &str, rng: &mut Rng, ev: &mut Vec<Value>) -> bool {
    let w = super::tools::gear_ward(target);
    if w > 0.0 && rng.unit() < w {
        ev.push(json!({ "t": "text", "text": format!("{name}'s Ward Charm kept it safe!") }));
        return true;
    }
    false
}

/// Sleep, freeze, paralysis and confusion before a move. Returns false if the Pokémon can't act this turn.
fn can_act(user: &mut Mon, us: &mut Side, who: &str, uname: &str, rng: &mut Rng, ev: &mut Vec<Value>) -> bool {
    if us.recharge {
        us.recharge = false;
        ev.push(json!({ "t": "text", "text": format!("{uname} must recharge!") }));
        return false;
    }
    if us.loaf {
        us.loaf = false;
        ev.push(json!({ "t": "text", "text": format!("{uname}'s {}: it is loafing around!", ab::title("truant")) }));
        return false;
    }
    match user.status.as_str() {
        "slp" => {
            if user.sleep > 0 {
                user.sleep = user.sleep.saturating_sub(if ab::has(user, "early-bird") { 2 } else { 1 });
                ev.push(json!({ "t": "text", "text": format!("{uname} is fast asleep.") }));
                return false;
            }
            user.status.clear();
            ev.push(json!({ "t": "status", "side": who, "status": "", "text": format!("{uname} woke up!") }));
        }
        "frz" => {
            if rng.chance(20) {
                user.status.clear();
                ev.push(json!({ "t": "status", "side": who, "status": "", "text": format!("{uname} thawed out!") }));
            } else {
                ev.push(json!({ "t": "text", "text": format!("{uname} is frozen solid!") }));
                return false;
            }
        }
        "par" if rng.chance(25) => {
            ev.push(json!({ "t": "text", "text": format!("{uname} is paralyzed! It can't move!") }));
            return false;
        }
        _ => {}
    }
    if us.infatuated {
        ev.push(json!({ "t": "text", "text": format!("{uname} is in love with the other Pokémon!") }));
        if rng.chance(50) {
            ev.push(json!({ "t": "text", "text": format!("{uname} is immobilized by love!") }));
            return false;
        }
    }
    if us.confused > 0 {
        us.confused -= 1;
        if us.confused == 0 {
            ev.push(json!({ "t": "confused", "side": who, "off": true, "text": format!("{uname} snapped out of its confusion!") }));
        } else {
            ev.push(json!({ "t": "text", "text": format!("{uname} is confused!") }));
            if rng.below(3) == 0 {
                // It hits itself: a 40-power typeless physical hit with its own Attack and Defense.
                let d = raw_damage(user.level, 40, f64::from(user.stat(1)) * stage_mult(us.stages[0]), f64::from(user.stat(2)) * stage_mult(us.stages[1]), rng);
                user.hp = user.hp.saturating_sub(d.max(1));
                ev.push(json!({ "t": "hit", "side": who, "hp": user.hp, "max": user.max_hp(), "text": "It hurt itself in its confusion!" }));
                return false;
            }
        }
    }
    true
}

// ------------------------------------------------------------------ one move

/// One Pokémon uses one move on the other. `me` tells whose it is (for the screen). Returns (the target fainted,
/// the target flinched).
#[allow(clippy::too_many_arguments)]
pub fn use_move(user: &mut Mon, us: &mut Side, target: &mut Mon, them: &mut Side, field: &mut Field, slug: &str, me: bool, moved_first: bool, foe: Foe, rng: &mut Rng, ev: &mut Vec<Value>) -> (bool, bool) {
    let who = if me { "me" } else { "foe" };
    let other = if me { "foe" } else { "me" };
    let uname = name_of(user, me, foe);
    let tname = name_of(target, !me, foe);
    if !can_act(user, us, who, &uname, rng, ev) {
        return (false, false);
    }
    if ab::has(user, "truant") {
        us.loaf = true;
    }
    let Some(base) = mv(slug) else { return (false, false) };
    // Signature moves with a rule of their own (release 18c): their type or power this time.
    let played = played_as(base, user, us, target, field, rng);
    let m: &Move = played.as_ref().unwrap_or(base);
    ev.push(json!({ "t": "move", "side": who, "move": slug, "type": m.kind, "cls": m.cls, "text": format!("{uname} used {}!", m.name) }));
    if m.special == "splash" {
        ev.push(json!({ "t": "text", "text": "But nothing happened!" }));
        return (false, false);
    }
    // Moves that change the field or the user only.
    if let Some(w) = m.special.strip_prefix("weather:") {
        if !ab::set_weather(field, w, None, ev) {
            ev.push(json!({ "t": "text", "text": "But it failed!" }));
        }
        return (false, false);
    }
    let (uidx, tidx) = if me { (0, 1) } else { (1, 0) };
    if !m.special.starts_with("protect") {
        us.protect_n = 0;
    }
    match m.special.as_str() {
        s if s.starts_with("protect") => {
            let ok = rng.unit() < (1.0 / 3f64).powi(us.protect_n as i32) && !moved_first_last(moved_first, slug);
            if ok {
                us.protect = true;
                us.shield = s.strip_prefix("protect:").unwrap_or("").to_string();
                us.protect_n += 1;
                ev.push(json!({ "t": "protect", "side": who, "text": format!("{uname} protected itself!") }));
            } else {
                us.protect_n = 0;
                ev.push(json!({ "t": "text", "text": "But it failed!" }));
            }
            return (false, false);
        }
        "reflect" | "light_screen" => {
            let (slot, name) = if m.special == "reflect" { (&mut field.reflect[uidx], "Reflect") } else { (&mut field.light[uidx], "Light Screen") };
            if *slot > 0 {
                ev.push(json!({ "t": "text", "text": "But it failed!" }));
            } else {
                *slot = 5;
                let what = if name == "Reflect" { "physical" } else { "special" };
                ev.push(json!({ "t": "field", "field": field_view(field), "text": format!("{name} made {} team stronger against {what} moves!", if me { "your" } else { "the other" }) }));
            }
            return (false, false);
        }
        "spikes" | "stealth_rock" | "toxic_spikes" | "sticky_web" => {
            let done = match m.special.as_str() {
                "spikes" if field.spikes[tidx] < 3 => { field.spikes[tidx] += 1; Some("Spikes were scattered") }
                "stealth_rock" if !field.rocks[tidx] => { field.rocks[tidx] = true; Some("Pointed stones float in the air") }
                "toxic_spikes" if field.tspikes[tidx] < 2 => { field.tspikes[tidx] += 1; Some("Poison spikes were scattered") }
                "sticky_web" if !field.web[tidx] => { field.web[tidx] = true; Some("A sticky web has been laid out") }
                _ => None,
            };
            match done {
                Some(t) => ev.push(json!({ "t": "field", "field": field_view(field), "text": format!("{t} around {}!", if me { "the other side" } else { "your team" }) })),
                None => ev.push(json!({ "t": "text", "text": "But it failed!" })),
            }
            return (false, false);
        }
        "trick_room" => {
            if field.trick_room > 0 {
                field.trick_room = 0;
                ev.push(json!({ "t": "field", "field": field_view(field), "text": "The twisted dimensions returned to normal!" }));
            } else {
                field.trick_room = 5;
                ev.push(json!({ "t": "field", "field": field_view(field), "text": format!("{uname} twisted the dimensions!") }));
            }
            return (false, false);
        }
        "defog" => {
            field.reflect[tidx] = 0;
            field.light[tidx] = 0;
            for i in 0..2 {
                field.spikes[i] = 0;
                field.rocks[i] = false;
                field.tspikes[i] = 0;
                field.web[i] = false;
            }
            ev.push(json!({ "t": "field", "field": field_view(field), "text": "The fog blew away the traps and screens!" }));
        }
        s if s.starts_with("terrain:") => {
            let t = &s["terrain:".len()..];
            if field.terrain == t {
                ev.push(json!({ "t": "text", "text": "But it failed!" }));
            } else {
                field.terrain = t.to_string();
                field.terrain_turns = 5;
                let text = match t {
                    "electric" => "An electric current ran across the battlefield!",
                    "grassy" => "Grass grew to cover the battlefield!",
                    "misty" => "Mist swirled around the battlefield!",
                    _ => "The battlefield got weird!",
                };
                ev.push(json!({ "t": "field", "field": field_view(field), "text": text }));
            }
            return (false, false);
        }
        "fake_out" if us.turns_in > 0 => {
            ev.push(json!({ "t": "text", "text": "But it failed!" }));
            return (false, false);
        }
        _ => {}
    }
    // A shield: moves aimed at a protected Pokémon stop (not those on the user, the field or the weather).
    let aims = !(m.cls == "status" && m.on_self && m.ail.is_empty()) && !matches!(m.special.as_str(), "defog");
    let through = them.protect && ab::flag(m, "contact") && (ab::has(user, "unseen-fist") || ab::has(user, "piercing-drill"));
    if through {
        ev.push(json!({ "t": "text", "text": format!("{uname}'s {} struck through the shield!", ab::title(user.ability())) }));
    }
    if aims && them.protect && !through {
        ev.push(json!({ "t": "text", "text": format!("{tname} protected itself!") }));
        // Shields that punish a touch (release 18c).
        if m.cls == "physical" && !them.shield.is_empty() && user.hp > 0 {
            shield_touch(user, us, &them.shield.clone(), who, &uname, ev);
        }
        return (false, false);
    }
    // Psychic Terrain: a grounded Pokémon can't be hit by a priority move.
    if aims && field.terrain == "psychic" && m.prio > 0 && grounded(target) {
        ev.push(json!({ "t": "text", "text": format!("{tname} is protected by the Psychic Terrain!") }));
        return (false, false);
    }
    // Attract and Captivate (release 13b): only on a Pokémon of the opposite gender.
    if m.special == "attract" || m.special == "captivate" {
        let opposite = !user.gender.is_empty() && !target.gender.is_empty() && user.gender != target.gender;
        if !opposite || (m.special == "attract" && (them.infatuated || ab::has(target, "oblivious"))) {
            ev.push(json!({ "t": "text", "text": "But it failed!" }));
            return (false, false);
        }
        if m.special == "attract" {
            them.infatuated = true;
            ev.push(json!({ "t": "infatuated", "side": other, "text": format!("{tname} fell in love!") }));
        } else {
            let before = them.stages[2];
            them.stages[2] = (them.stages[2] - 2).max(-6);
            let text = if before == -6 { format!("{tname}'s Sp. Atk won't go any lower!") } else { format!("{tname}'s Sp. Atk harshly fell!") };
            ev.push(json!({ "t": "stat", "side": other, "stat": "spa", "by": them.stages[2] - before, "text": text }));
        }
        return (false, false);
    }
    if m.special == "roar" {
        if ab::has(target, "suction-cups") {
            ev.push(json!({ "t": "text", "text": format!("{tname} anchors itself with {}!", ab::title("suction-cups")) }));
        } else {
            them.forced_out = true;
        }
        return (false, false);
    }
    // One-hit knockouts: never on a higher level, Sturdy holds, Sheer Cold never on an Ice type.
    if m.special == "ohko" {
        let ice = |x: &Mon| x.data().types.iter().any(|t| t == "ice");
        if target.level > user.level || ab::has(target, "sturdy") || (slug == "sheer-cold" && ice(target)) {
            ev.push(json!({ "t": "immune", "side": other, "text": format!("{tname} is unaffected!") }));
            return (false, false);
        }
        let base = if slug == "sheer-cold" && !ice(user) { 20 } else { 30 };
        let p = base + user.level - target.level;
        if !ab::always_hits(user, target) && rng.below(100) >= p {
            ev.push(json!({ "t": "miss", "side": who, "text": format!("{uname}'s attack missed!") }));
            return (false, false);
        }
        let d = target.hp;
        target.hp = 0;
        ev.push(json!({ "t": "hit", "side": other, "hp": 0, "max": target.max_hp(), "eff": 1.0, "crit": false, "dmg": d }));
        ev.push(json!({ "t": "text", "text": "It's a one-hit KO!" }));
        return (true, false);
    }
    if m.special == "focus_energy" {
        if us.crit >= 2 {
            ev.push(json!({ "t": "text", "text": "But it failed!" }));
        } else {
            us.crit = 2;
            ev.push(json!({ "t": "text", "text": format!("{uname} is getting pumped!") }));
        }
        return (false, false);
    }
    // Accuracy (0 never misses). A move aimed at the user always lands; so does every move with No Guard.
    let aims_at_target = !(m.cls == "status" && m.on_self && m.ail.is_empty());
    if aims_at_target && m.acc > 0 && !ab::always_hits(user, target) {
        let mut p = f64::from(m.acc) * acc_mult(us.stages[5]) / acc_mult(them.stages[6]) * ab::accuracy_mult(user, target, m, field);
        if !me && matches!(foe, Foe::Wild) && target.friend >= 200 {
            p *= 0.9;
        }
        if rng.unit() * 100.0 >= p {
            ev.push(json!({ "t": "miss", "side": who, "text": format!("{uname}'s attack missed!") }));
            return (false, false);
        }
    }
    if POWDER.contains(&slug) && (target.data().types.iter().any(|t| t == "grass") || ab::has(target, "overcoat")) {
        ev.push(json!({ "t": "immune", "side": other, "text": format!("It doesn't affect {}…", ab::lower_the(&tname)) }));
        return (false, false);
    }
    let damaging = m.cls != "status" || (!m.special.is_empty() && m.special != "leech_seed");
    let struggle = m.special == "struggle";
    // Abilities that take a move of a type (Levitate, Water Absorb, Flash Fire …).
    if aims_at_target && !struggle && (damaging || !m.ail.is_empty()) {
        let abn = ab::title(target.ability());
        match ab::absorbs_move(target, m) {
            Absorb::None => {}
            Absorb::Immune => {
                ev.push(json!({ "t": "text", "text": format!("{}'s {abn}: {}", tname, immune_text(target, !me)) }));
                return (false, false);
            }
            Absorb::Heal => {
                if target.hp < target.max_hp() {
                    target.hp = (target.hp + target.max_hp() / 4).min(target.max_hp());
                    ev.push(json!({ "t": "heal", "side": other, "hp": target.hp, "max": target.max_hp(), "text": format!("{tname} restored HP using its {abn}!") }));
                } else {
                    ev.push(json!({ "t": "text", "text": format!("{tname}'s {abn} made the move useless!") }));
                }
                return (false, false);
            }
            Absorb::Boost(i) => {
                them.stages[i] = (them.stages[i] + 1).min(6);
                ev.push(json!({ "t": "stat", "side": other, "stages": them.stages, "up": true, "text": format!("{tname}'s {abn} raised its {}!", STAGE_NAMES[i]) }));
                return (false, false);
            }
            Absorb::Flash => {
                them.flash = true;
                ev.push(json!({ "t": "text", "text": format!("{tname}'s {abn} raised the power of its Fire-type moves!") }));
                return (false, false);
            }
        }
    }
    let mut fainted = false;
    let mut flinched = false;
    let mut dealt = 0u32;
    let secondary_off = m.cls != "status" && ab::no_secondary(user, target);
    if damaging {
        let ghost_hit = |kind: &str| -> f64 {
            // Scrappy: Normal and Fighting moves hit Ghost types.
            let types: Vec<String> = target.data().types.iter().filter(|t| !(ab::has(user, "scrappy") && (kind == "normal" || kind == "fighting") && *t == "ghost")).cloned().collect();
            effectiveness(kind, &types)
        };
        let eff = if struggle { 1.0 } else if m.special == "flying_press" { ghost_hit(&m.kind) * ghost_hit("flying") } else { ghost_hit(&m.kind) };
        if eff == 0.0 {
            ev.push(json!({ "t": "immune", "side": other, "text": immune_text(target, !me) }));
            return (false, false);
        }
        if ab::has(target, "wonder-guard") && eff <= 1.0 && !struggle {
            ev.push(json!({ "t": "text", "text": format!("{tname} avoided damage with {}!", ab::title("wonder-guard")) }));
            return (false, false);
        }
        let hits = if m.hits[1] > 1 {
            if ab::has(user, "skill-link") { m.hits[1] } else if m.hits == [2, 5] { multi_hits(rng) } else { rng.range(m.hits[0], m.hits[1]) }
        } else {
            1
        };
        // A very friendly Pokémon (255) lands critical hits twice as often in wild battles.
        let bond_crit = me && matches!(foe, Foe::Wild) && user.friend >= 255;
        if bond_crit {
            us.crit += 1;
        }
        let mut toughed = false;
        let mut crit_any = false;
        let mut n = 0;
        let mut sturdy = false;
        for _ in 0..hits {
            n += 1;
            let (mut d, crit) = match m.special.as_str() {
                "fixed20" => (20, false),
                "fixed40" => (40, false),
                "level" => (user.level, false),
                "half" => ((target.hp / 2).max(1), false),
                "counter" | "mirror_coat" => {
                    let got = if m.special == "counter" { us.hurt_phys } else { us.hurt_spec };
                    if got == 0 {
                        ev.push(json!({ "t": "text", "text": "But it failed!" }));
                        return (false, false);
                    }
                    (got * 2, false)
                }
                "weight" | "weight_ratio" | "gyro" | "electro" => {
                    let p = varied_power(&m.special, user, us, target, them, field);
                    let mut m2 = m.clone();
                    m2.power = p;
                    damage_to(user, us, target, them, field, &m2, eff, tidx, rng)
                }
                _ => damage_to(user, us, target, them, field, m, eff, tidx, rng),
            };
            crit_any |= crit;
            // Sturdy: at full HP it holds on with 1 HP.
            if ab::has(target, "sturdy") && target.hp == target.max_hp() && d >= target.hp && target.hp > 1 {
                d = target.hp - 1;
                sturdy = true;
            }
            // Friendship: the trainer's very loyal Pokémon may hang on with 1 HP (wild battles only).
            if !me && matches!(foe, Foe::Wild) && d >= target.hp && target.hp > 1 && !sturdy && !toughed {
                let ch = bond_endure(target);
                if ch > 0 && rng.chance(ch) {
                    d = target.hp - 1;
                    toughed = true;
                }
            }
            d = d.min(target.hp);
            target.hp -= d;
            dealt += d;
            if m.cls == "physical" {
                them.hurt_phys += d;
            } else if m.cls == "special" {
                them.hurt_spec += d;
            }
            if d > 0 {
                them.hits_taken += 1;
            }
            ev.push(json!({ "t": "hit", "side": other, "hp": target.hp, "max": target.max_hp(), "eff": eff, "crit": crit, "dmg": d }));
            // A physical move touches: the target's ability may answer.
            if m.cls == "physical" && d > 0 {
                ab::on_contact(user, us, me, target, field, foe, rng, ev);
                ab::weak_armor(target, them, &tname, other, ev);
            }
            if target.hp == 0 || user.hp == 0 {
                break;
            }
        }
        if crit_any {
            ev.push(json!({ "t": "crit", "side": other, "text": "A critical hit!" }));
        }
        if m.special.is_empty() || struggle {
            if let Some(t) = eff_text(eff) {
                ev.push(json!({ "t": "eff", "side": other, "eff": eff, "text": t }));
            }
        }
        if hits > 1 {
            ev.push(json!({ "t": "text", "text": format!("It hit {n} times!") }));
        }
        if bond_crit {
            us.crit -= 1;
        }
        if sturdy {
            ev.push(json!({ "t": "text", "text": format!("{tname} endured the hit with {}!", ab::title("sturdy")) }));
        }
        if toughed {
            ev.push(json!({ "t": "text", "text": format!("{tname} toughed it out so you wouldn't feel sad!") }));
        }
        if m.special == "recharge" && dealt > 0 {
            us.recharge = true;
        }
        if dealt > 0 {
            ab::on_hit(target, them, m, crit_any, target.hp + dealt, &tname, other, ev);
            if target.hp == 0 {
                ab::on_ko(user, us, &uname, who, ev);
            }
        }
        // Drain heals the user; a negative drain is recoil (Rock Head and Magic Guard take none, except Struggle's).
        if m.drain > 0 && dealt > 0 && user.hp > 0 && ab::has(target, "liquid-ooze") {
            let back = ((dealt as i64 * i64::from(m.drain) / 100).max(1) as u32).min(user.hp);
            user.hp -= back;
            ev.push(json!({ "t": "hit", "side": who, "hp": user.hp, "max": user.max_hp(), "text": format!("{uname} sucked up the {}!", ab::title("liquid-ooze")) }));
        } else if m.drain > 0 && dealt > 0 && user.hp > 0 {
            let back = ((dealt as i64 * i64::from(m.drain) / 100).max(1)) as u32;
            user.hp = (user.hp + back).min(user.max_hp());
            ev.push(json!({ "t": "heal", "side": who, "hp": user.hp, "max": user.max_hp(), "text": format!("{} had its energy drained!", tname) }));
        } else if dealt > 0 && user.hp > 0 && (struggle || (m.drain < 0 && !ab::has(user, "rock-head") && !ab::only_attacks_hurt(user))) {
            let r = if struggle { (user.max_hp() / 4).max(1) } else { ((dealt as i64 * i64::from(-m.drain) / 100).max(1)) as u32 };
            user.hp = user.hp.saturating_sub(r);
            ev.push(json!({ "t": "hit", "side": who, "hp": user.hp, "max": user.max_hp(), "text": format!("{uname} is hit with recoil!") }));
        }
        // A Fire move thaws a frozen target.
        if target.status == "frz" && m.kind == "fire" && target.hp > 0 {
            target.status.clear();
            ev.push(json!({ "t": "status", "side": other, "status": "", "text": format!("{tname} thawed out!") }));
        }
        fainted = target.hp == 0;
        // Flinch: only a Pokémon that hasn't moved yet (Inner Focus stops it; Stench gives any attack 10%).
        let flinch = if m.flinch > 0 { m.flinch } else if ab::has(user, "stench") { 10 } else { 0 };
        if !fainted && moved_first && flinch > 0 && !secondary_off && !ab::has(target, "inner-focus") && rng.chance(flinch * ab::chance_mult(user)) {
            flinched = true;
        }
    }
    if m.special == "rapid_spin" && user.hp > 0 && (field.spikes[uidx] > 0 || field.rocks[uidx] || field.tspikes[uidx] > 0 || field.web[uidx] || us.seeded) {
        field.spikes[uidx] = 0;
        field.rocks[uidx] = false;
        field.tspikes[uidx] = 0;
        field.web[uidx] = false;
        us.seeded = false;
        ev.push(json!({ "t": "field", "field": field_view(field), "text": format!("{uname} blew away the traps!") }));
    }
    if m.special == "leech_seed" {
        if target.data().types.iter().any(|t| t == "grass") {
            ev.push(json!({ "t": "immune", "side": other, "text": immune_text(target, !me) }));
        } else if them.seeded {
            ev.push(json!({ "t": "text", "text": format!("{tname} is already seeded!") }));
        } else {
            them.seeded = true;
            ev.push(json!({ "t": "seeded", "side": other, "text": format!("{tname} was seeded!") }));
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
    // Conditions: certain for a status move, by chance for an attack (Serene Grace doubles it; Shield Dust and
    // Sheer Force stop it).
    if !m.ail.is_empty() && !fainted && !secondary_off {
        let lands = m.ail_ch >= 100 || (m.ail_ch == 0 && m.cls == "status") || rng.chance(m.ail_ch * ab::chance_mult(user));
        if lands {
            inflict(target, them, &m.ail, &m.kind, field, &tname, other, m.cls == "status", rng, ev);
        }
    }
    // Stat changes.
    let on_target_by_chance = !m.on_self && m.cls != "status";
    if !m.stats.is_empty() && (m.stat_ch >= 100 || rng.chance(m.stat_ch * if m.cls == "status" { 1 } else { ab::chance_mult(user) })) && (m.on_self || !fainted) && !(on_target_by_chance && secondary_off) {
        let (side, mon, mon_name, side_key) = if m.on_self { (&mut *us, &*user, uname.clone(), who) } else { (&mut *them, &*target, tname.clone(), other) };
        let mut lowered = false;
        for (k, ch) in &m.stats {
            let Some(i) = stage_index(k) else { continue };
            if !m.on_self && *ch < 0 && ab::blocks_drop(mon, i) {
                ev.push(json!({ "t": "text", "text": format!("{mon_name}'s {} prevents its {} from being lowered!", ab::title(mon.ability()), STAGE_NAMES[i]) }));
                continue;
            }
            let ch = ab::stage_change(mon, *ch);
            let before = side.stages[i];
            side.stages[i] = (before + ch).clamp(-6, 6);
            let text = if side.stages[i] == before {
                format!("{mon_name}'s {} won't go any {}!", STAGE_NAMES[i], if ch > 0 { "higher" } else { "lower" })
            } else {
                lowered |= ch < 0 && !m.on_self;
                let how = match ch.abs() {
                    1 => "",
                    2 => " sharply",
                    _ => " drastically",
                };
                format!("{mon_name}'s {}{how} {}!", STAGE_NAMES[i], if ch > 0 { "rose" } else { "fell" })
            };
            ev.push(json!({ "t": "stat", "side": side_key, "stages": side.stages, "up": ch > 0, "text": text }));
        }
        if lowered {
            ab::competitive(mon, side, &mon_name, side_key, ev);
        }
    }
    (fainted, flinched)
}

// ------------------------------------------------------------------ the turn

/// Who moves first: the higher priority (Prankster adds one to status moves), then the faster (paralysis halves
/// Speed; weather abilities double it), then a coin toss.
#[allow(clippy::too_many_arguments)]
pub fn goes_first(a: &Mon, a_side: &Side, a_move: &str, b: &Mon, b_side: &Side, b_move: &str, field: &Field, rng: &mut Rng) -> bool {
    let prio = |m: &Mon, k: &str| mv(k).map_or(0, |x| x.prio + ab::priority_bonus(m, x));
    let (ap, bp) = (prio(a, a_move), prio(b, b_move));
    if ap != bp {
        return ap > bp;
    }
    let (asp, bsp) = (speed_of(a, a_side, field), speed_of(b, b_side, field));
    if asp != bsp {
        return if field.trick_room > 0 { asp < bsp } else { asp > bsp };
    }
    rng.chance(50)
}

/// One whole turn. `a` is the trainer's side (shown as "me"), `b` the other. A side with no move (it threw a ball,
/// used an item or switched) only takes the other's. Then the end of the turn, if nobody fainted.
#[allow(clippy::too_many_arguments)]
pub fn run_turn(a: &mut Mon, a_side: &mut Side, a_move: Option<&str>, b: &mut Mon, b_side: &mut Side, b_move: Option<&str>, field: &mut Field, foe: Foe, rng: &mut Rng, ev: &mut Vec<Value>) {
    let mut order: Vec<(bool, String)> = vec![];
    match (a_move, b_move) {
        (Some(x), Some(y)) => {
            if goes_first(a, a_side, x, b, b_side, y, field, rng) {
                order = vec![(true, x.to_string()), (false, y.to_string())];
            } else {
                order = vec![(false, y.to_string()), (true, x.to_string())];
            }
        }
        (Some(x), None) => order.push((true, x.to_string())),
        (None, Some(y)) => order.push((false, y.to_string())),
        (None, None) => {}
    }
    a_side.hurt_phys = 0;
    a_side.hurt_spec = 0;
    b_side.hurt_phys = 0;
    b_side.hurt_spec = 0;
    let mut flinch_next = false;
    let mut someone_fainted = false;
    for (i, (is_a, k)) in order.iter().enumerate() {
        if a.hp == 0 || b.hp == 0 {
            break;
        }
        if flinch_next {
            let (m, side, key) = if *is_a { (&*a, &mut *a_side, "me") } else { (&*b, &mut *b_side, "foe") };
            let n = name_of(m, *is_a, foe);
            ev.push(json!({ "t": "text", "text": format!("{n} flinched and couldn't move!") }));
            // Steadfast: a flinch raises its Speed.
            if ab::has(m, "steadfast") && side.stages[4] < 6 {
                side.stages[4] += 1;
                ev.push(json!({ "t": "stat", "side": key, "stages": side.stages, "up": true, "text": format!("{n}'s {} raised its Speed!", ab::title("steadfast")) }));
            }
            flinch_next = false;
            continue;
        }
        let first = i == 0 && order.len() == 2;
        let (fainted, flinched) = if *is_a { use_move(a, a_side, b, b_side, field, k, true, first, foe, rng, ev) } else { use_move(b, b_side, a, a_side, field, k, false, first, foe, rng, ev) };
        flinch_next = flinched;
        someone_fainted |= fainted || a.hp == 0 || b.hp == 0;
    }
    // Release 18j: the end of the turn comes for whoever is still standing, even when one fainted (it used to be skipped
    // then: poison, Leech Seed, Speed Boost, and the weather, terrain and screens lasted a turn longer).
    let _ = someone_fainted;
    if a.hp > 0 {
        end_of_turn(a, a_side, b, field, true, foe, rng, ev);
    }
    if b.hp > 0 {
        end_of_turn(b, b_side, a, field, false, foe, rng, ev);
    }
    weather_tick(field, ev);
    field_tick(field, ev);
    turn_over(a_side, b_side);
}

/// Burn, poison, badly poisoned, Leech Seed, weather and end-of-turn abilities. Returns true if the Pokémon fainted.
#[allow(clippy::too_many_arguments)]
pub fn end_of_turn(m: &mut Mon, side: &mut Side, other: &mut Mon, field: &Field, mine: bool, foe: Foe, rng: &mut Rng, ev: &mut Vec<Value>) -> bool {
    if m.hp == 0 {
        return false;
    }
    let who = if mine { "me" } else { "foe" };
    let name = name_of(m, mine, foe);
    ab::end_turn(m, side, field, mine, foe, rng, ev);
    // Release 19b: Mend Moss.
    let mend = super::tools::gear_mend(m);
    if mend > 0.0 && m.hp > 0 && m.hp < m.max_hp() {
        m.hp = (m.hp + ((f64::from(m.max_hp()) * mend) as u32).max(1)).min(m.max_hp());
        ev.push(json!({ "t": "heal", "side": who, "hp": m.hp, "max": m.max_hp(), "text": format!("{name} got a little HP back from its Mend Moss.") }));
    }
    if field.terrain == "grassy" && grounded(m) && m.hp > 0 && m.hp < m.max_hp() {
        m.hp = (m.hp + (m.max_hp() / 16).max(1)).min(m.max_hp());
        ev.push(json!({ "t": "heal", "side": who, "hp": m.hp, "max": m.max_hp(), "text": format!("{name}'s HP was restored by the Grassy Terrain.") }));
    }
    if mine && matches!(foe, Foe::Wild) && m.hp > 0 && m.friend >= 220 && !m.status.is_empty() && rng.chance(20) {
        m.status.clear();
        m.sleep = 0;
        ev.push(json!({ "t": "status", "side": who, "status": "", "text": format!("{name} shook off its condition so you wouldn't worry!") }));
    }
    if m.hp > 0 && !ab::only_attacks_hurt(m) {
        let poisoned = m.status == "psn" || m.status == "tox";
        if poisoned && ab::has(m, "poison-heal") {
            if m.hp < m.max_hp() {
                m.hp = (m.hp + (m.max_hp() / 8).max(1)).min(m.max_hp());
                ev.push(json!({ "t": "heal", "side": who, "hp": m.hp, "max": m.max_hp(), "text": format!("{name}'s {} restored its HP.", ab::title("poison-heal")) }));
            }
        } else if poisoned || m.status == "brn" {
            let d = match m.status.as_str() {
                "brn" => m.max_hp() / 16,
                "tox" => {
                    side.toxic = (side.toxic + 1).min(15);
                    m.max_hp() * side.toxic / 16
                }
                _ => m.max_hp() / 8,
            };
            let d = d.max(1).min(m.hp);
            m.hp -= d;
            let what = if m.status == "brn" { "is hurt by its burn!" } else { "is hurt by poison!" };
            ev.push(json!({ "t": "hit", "side": who, "hp": m.hp, "max": m.max_hp(), "text": format!("{name} {what}") }));
        }
        if side.seeded && m.hp > 0 && other.hp > 0 {
            let d = (m.max_hp() / 8).max(1).min(m.hp);
            m.hp -= d;
            other.hp = (other.hp + d).min(other.max_hp());
            let oside = if mine { "foe" } else { "me" };
            ev.push(json!({ "t": "hit", "side": who, "hp": m.hp, "max": m.max_hp(), "text": format!("{name}'s health is sapped by Leech Seed!") }));
            ev.push(json!({ "t": "heal", "side": oside, "hp": other.hp, "max": other.max_hp() }));
        }
    }
    m.hp == 0
}

/// Terrain, Trick Room and screens count down at the end of each turn.
pub fn field_tick(field: &mut Field, ev: &mut Vec<Value>) {
    let mut changed = vec![];
    if field.terrain_turns > 0 {
        field.terrain_turns -= 1;
        if field.terrain_turns == 0 {
            changed.push(format!("The {} Terrain faded.", ab::title(&field.terrain)));
            field.terrain.clear();
        }
    }
    if field.trick_room > 0 {
        field.trick_room -= 1;
        if field.trick_room == 0 {
            changed.push("The twisted dimensions returned to normal!".to_string());
        }
    }
    for i in 0..2 {
        let whose = if i == 0 { "Your team's" } else { "The other side's" };
        if field.reflect[i] > 0 {
            field.reflect[i] -= 1;
            if field.reflect[i] == 0 {
                changed.push(format!("{whose} Reflect wore off!"));
            }
        }
        if field.light[i] > 0 {
            field.light[i] -= 1;
            if field.light[i] == 0 {
                changed.push(format!("{whose} Light Screen wore off!"));
            }
        }
    }
    for text in changed {
        ev.push(json!({ "t": "field", "field": field_view(field), "text": text }));
    }
}

/// Shields last a turn; everyone has been out one turn longer.
pub fn turn_over(a_side: &mut Side, b_side: &mut Side) {
    for s in [a_side, b_side] {
        s.protect = false;
        s.shield.clear();
        s.turns_in += 1;
    }
}

/// A signature move with a rule of its own, as it is played this time (release 18c), or None when it is as written:
/// Judgment, Techno Blast, Multi-Attack and Revelation Dance take the user's type; Weather Ball the weather's (and
/// double power); Eruption and Water Spout are weaker the less HP the user has, Crush Grip the less the target has;
/// Present is a gift of 40, 80 or 120 power; Rage Fist grows 50 for every hit the user has taken.
pub fn played_as(m: &Move, user: &Mon, us: &Side, target: &Mon, field: &Field, rng: &mut Rng) -> Option<Move> {
    let mut x = m.clone();
    // Pixilate and its kin (release 18d): Normal moves become the ability's type, 20% stronger (tuned to the Pokémon);
    // Normalize makes every move Normal.
    let ate = match user.ability() { "pixilate" => "fairy", "refrigerate" => "ice", "aerilate" => "flying", "galvanize" => "electric", "dragonize" => "dragon", "normalize" => "normal", _ => "" };
    let changed = !ate.is_empty() && m.cls != "status" && m.special.is_empty() && (m.kind == "normal" || ate == "normal");
    if changed {
        x.kind = ate.into();
        x.power = ((f64::from(m.power) * ab::tune(user, 1.2)).round() as u32).max(1);
    }
    match m.special.as_str() {
        "own_type" => x.kind = user.data().types.first().cloned().unwrap_or_else(|| "normal".into()),
        "weather_ball" => {
            let k = match field.weather.as_str() { "sun" => "fire", "rain" => "water", "sand" => "rock", "hail" => "ice", _ => "" };
            if !k.is_empty() {
                x.kind = k.into();
                x.power = 100;
            }
        }
        "eruption" => x.power = (150 * user.hp / user.max_hp().max(1)).max(1),
        "crush_grip" => x.power = (120 * target.hp / target.max_hp().max(1)).max(1),
        "present" => x.power = [40, 40, 40, 40, 40, 80, 80, 80, 120, 120][rng.below(10) as usize],
        "rage_fist" => x.power = 50 + 50 * us.hits_taken.min(6),
        _ if changed => {}
        _ => return None,
    }
    Some(x)
}

/// A touch on a shield (release 18c): King's Shield lowers the attacker's Attack, Obstruct its Defense by two, Spiky
/// Shield hurts it by an eighth of its HP, Baneful Bunker poisons it.
fn shield_touch(user: &mut Mon, us: &mut Side, shield: &str, who: &str, uname: &str, ev: &mut Vec<Value>) {
    match shield {
        "kings" | "obstruct" => {
            let (i, n) = if shield == "kings" { (0, 1) } else { (1, 2) };
            if us.stages[i] > -6 {
                us.stages[i] = (us.stages[i] - n).max(-6);
                ev.push(json!({ "t": "stat", "side": who, "stages": us.stages, "up": false, "text": format!("{uname}'s {} {}!", STAGE_NAMES[i], if n > 1 { "harshly fell" } else { "fell" }) }));
            }
        }
        "spiky" => {
            let d = (user.max_hp() / 8).max(1).min(user.hp);
            user.hp -= d;
            ev.push(json!({ "t": "hit", "side": who, "hp": user.hp, "max": user.max_hp(), "eff": 1.0, "crit": false, "dmg": d, "text": format!("{uname} was hurt by the spikes!") }));
        }
        "bunker" => {
            let immune = user.data().types.iter().any(|t| t == "poison" || t == "steel");
            if user.status.is_empty() && !immune {
                user.status = "psn".into();
                ev.push(json!({ "t": "status", "side": who, "status": "psn", "text": format!("{uname} was poisoned!") }));
            }
        }
        _ => {}
    }
}

/// A shield used when the other side has already moved this turn still counts (kept simple: it always may).
fn moved_first_last(_moved_first: bool, _slug: &str) -> bool {
    false
}

/// Power that depends on weight (Low Kick, Grass Knot; Heavy Slam, Heat Crash) or Speed (Gyro Ball, Electro Ball).
pub fn varied_power(kind: &str, user: &Mon, us: &Side, target: &Mon, them: &Side, field: &Field) -> u32 {
    // Each Pokémon's own weight (release 13b: sizes differ).
    let (wu, wt) = (f64::from(user.weight()) / 10.0, f64::from(target.weight()) / 10.0);
    match kind {
        "weight" => match wt {
            w if w < 10.0 => 20,
            w if w < 25.0 => 40,
            w if w < 50.0 => 60,
            w if w < 100.0 => 80,
            w if w < 200.0 => 100,
            _ => 120,
        },
        "weight_ratio" => match wt / wu {
            r if r > 0.5 => 40,
            r if r > 0.3335 => 60,
            r if r > 0.2501 => 80,
            r if r > 0.2001 => 100,
            _ => 120,
        },
        "gyro" => {
            let (su, st) = (speed_of(user, us, field).max(1.0), speed_of(target, them, field));
            ((25.0 * st / su).floor() as u32 + 1).min(150)
        }
        _ => {
            let (su, st) = (speed_of(user, us, field), speed_of(target, them, field));
            let r = if su <= 0.0 { 2.0 } else { st / su };
            if r > 1.0 || st <= 0.0 { 40 } else if r > 0.5 { 60 } else if r > 0.3334 { 80 } else if r > 0.25 { 120 } else { 150 }
        }
    }
}

/// The weather counts down at the end of each turn.
pub fn weather_tick(field: &mut Field, ev: &mut Vec<Value>) {
    if field.weather.is_empty() {
        return;
    }
    field.turns = field.turns.saturating_sub(1);
    if field.turns == 0 {
        let text = match field.weather.as_str() {
            "rain" => "The rain stopped.",
            "sun" => "The harsh sunlight faded.",
            "sand" => "The sandstorm subsided.",
            _ => "The hail stopped.",
        };
        field.weather.clear();
        ev.push(json!({ "t": "weather", "weather": "", "text": text }));
    }
}

// ------------------------------------------------------------------ the other side's choice

/// A computer-controlled Pokémon picks a move it has PP for (Struggle when it has none): most often the one that
/// would hurt most, sometimes another, so battles are a real fight without being the same every time.
pub fn pick_move(w: &mut Mon, ws: &Side, target: &Mon, ts: &Side, field: &Field, rng: &mut Rng) -> String {
    let usable: Vec<usize> = (0..w.moves.len()).filter(|i| w.moves[*i].1 > 0).collect();
    if usable.is_empty() {
        return "struggle".into();
    }
    let score = |i: usize| -> f64 {
        let Some(m) = mv(&w.moves[i].0) else { return 0.0 };
        let acc = if m.acc == 0 { 1.0 } else { f64::from(m.acc) / 100.0 };
        if m.cls != "status" || m.special == "fixed20" || m.special == "fixed40" || m.special == "level" || m.special == "half" {
            let eff = effectiveness(&m.kind, &target.data().types);
            if eff == 0.0 {
                return 0.0;
            }
            let stab = if w.data().types.contains(&m.kind) { 1.5 } else { 1.0 };
            let power = match m.special.as_str() {
                "fixed20" => 40.0,
                "fixed40" => 60.0,
                "level" | "half" => 60.0,
                _ => f64::from(m.power.max(1)),
            };
            let hits = f64::from((m.hits[0] + m.hits[1]).max(2)) / 2.0;
            return power * hits * eff * stab * acc * weather_mult(field, &m.kind);
        }
        // Status moves: worth something only when they'd work.
        if !m.ail.is_empty() {
            return if m.ail == "conf" { if ts.confused > 0 { 0.0 } else { 35.0 * acc } } else if target.status.is_empty() { 45.0 * acc } else { 0.0 };
        }
        if m.heal > 0 {
            return if w.hp * 2 < w.max_hp() { 70.0 } else { 0.0 };
        }
        if let Some(wthr) = m.special.strip_prefix("weather:") {
            return if field.weather == wthr { 0.0 } else { 25.0 };
        }
        if m.special == "leech_seed" {
            return if ts.seeded || target.data().types.iter().any(|t| t == "grass") { 0.0 } else { 40.0 };
        }
        if m.special == "focus_energy" {
            return if ws.crit >= 2 { 0.0 } else { 20.0 };
        }
        match m.special.as_str() {
            s if s.starts_with("protect") => return if ws.protect_n > 0 { 0.0 } else { 12.0 },
            "reflect" => return if field.reflect[1] > 0 { 0.0 } else { 26.0 },
            "light_screen" => return if field.light[1] > 0 { 0.0 } else { 26.0 },
            "spikes" => return if field.spikes[0] >= 3 { 0.0 } else { 18.0 },
            "stealth_rock" => return if field.rocks[0] { 0.0 } else { 24.0 },
            "toxic_spikes" => return if field.tspikes[0] >= 2 { 0.0 } else { 16.0 },
            "sticky_web" => return if field.web[0] { 0.0 } else { 16.0 },
            "trick_room" => return if field.trick_room > 0 { 0.0 } else { 8.0 },
            "defog" => return 4.0,
            "roar" => return 6.0,
            s if s.starts_with("terrain:") => return if field.terrain == s["terrain:".len()..] { 0.0 } else { 20.0 },
            _ => {}
        }
        // Stat moves: less useful once the stages are high.
        let room = m.stats.iter().map(|(k, ch)| stage_index(k).map_or(0, |i| if m.on_self { 6 - ws.stages[i] * ch.signum() } else { 6 + ts.stages[i] * ch.signum() })).max().unwrap_or(0);
        f64::from(room.max(0)) * 5.0
    };
    let i = if rng.chance(70) {
        // The best, ties to the earlier one.
        let mut best = usable[0];
        for &i in &usable {
            if score(i) > score(best) {
                best = i;
            }
        }
        best
    } else {
        usable[rng.below(usable.len() as u32) as usize]
    };
    w.moves[i].1 -= 1;
    w.moves[i].0.clone()
}

#[cfg(test)]
#[path = "engine_tests.rs"]
mod tests;
