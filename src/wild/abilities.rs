//! Abilities (release 10e, the owner's battle engine brief, 21 Nov 2026). Every Pokémon has one of its kind's abilities
//! (data/wild.json, from PokeAPI). The ones below do something in battle; any other shows its name and description but
//! has no effect yet. To add one: give it a line in the function for the moment it acts (entering battle, a move's
//! power, a stat, an immunity, contact, the end of a turn) and a test.

use super::engine::{name_of, Field, Foe, Side, STAGE_NAMES};
use super::{Mon, Move, Rng, DATA};
use serde_json::{json, Value};

pub fn has(m: &Mon, a: &str) -> bool {
    m.ability() == a
}

/// The ability's name as the games write it ("Swift Swim").
pub fn title(slug: &str) -> String {
    DATA.abilities.get(slug).map_or_else(|| slug.split('-').map(|w| { let mut c = w.chars(); c.next().map_or(String::new(), |f| f.to_uppercase().chain(c).collect()) }).collect::<Vec<_>>().join(" "), |a| a.name.clone())
}

/// Every ability the engine plays (for tests and the Pokémon's page).
pub const PLAYED: &[&str] = &[
    "rivalry", "cute-charm", "overgrow", "blaze", "torrent", "swarm", "guts", "huge-power", "pure-power", "hustle", "technician", "adaptability", "sniper",
    "super-luck", "tinted-lens", "compound-eyes", "keen-eye", "levitate", "thick-fat", "water-absorb", "volt-absorb", "flash-fire",
    "lightning-rod", "storm-drain", "sap-sipper", "motor-drive", "sturdy", "battle-armor", "shell-armor", "filter", "solid-rock",
    "multiscale", "marvel-scale", "intimidate", "clear-body", "white-smoke", "full-metal-body", "hyper-cutter", "big-pecks",
    "inner-focus", "own-tempo", "insomnia", "vital-spirit", "immunity", "limber", "water-veil", "magma-armor", "static",
    "flame-body", "poison-point", "effect-spore", "rough-skin", "iron-barbs", "speed-boost", "shed-skin", "rain-dish", "ice-body",
    "drizzle", "drought", "sand-stream", "snow-warning", "swift-swim", "chlorophyll", "sand-rush", "slush-rush", "early-bird",
    "serene-grace", "skill-link", "rock-head", "shield-dust", "sheer-force", "scrappy", "stench", "sand-veil", "snow-cloak",
    "prankster", "run-away", "wonder-guard", "oblivious", "leaf-guard", "hydration", "unaware", "magic-guard", "no-guard",
    "quick-feet", "heatproof", "sand-force", "steadfast", "poison-heal", "fluffy", "weak-armor", "competitive", "simple",
];

// ------------------------------------------------------------------ numbers in the damage formula

/// The attacking stat (Huge Power, Hustle, Guts).
/// Rivalry (release 13b): stronger against its own gender, weaker against the other; nothing if either has none.
pub fn rivalry(user: &Mon, target: &Mon) -> f64 {
    if user.ability() != "rivalry" || user.gender.is_empty() || target.gender.is_empty() {
        return 1.0;
    }
    if user.gender == target.gender { 1.25 } else { 0.75 }
}

pub fn attack_mult(user: &Mon, physical: bool) -> f64 {
    match user.ability() {
        "huge-power" | "pure-power" if physical => 2.0,
        "hustle" if physical => 1.5,
        "guts" if physical && !user.status.is_empty() => 1.5,
        _ => 1.0,
    }
}

/// A move's power (Overgrow and its kin at a third of HP or less, Technician, Flash Fire, Sheer Force, Sand Force).
pub fn power_mult(user: &Mon, us: &Side, m: &Move, field: &Field) -> f64 {
    let pinch = user.hp * 3 <= user.max_hp();
    let kind = m.kind.as_str();
    match user.ability() {
        "overgrow" if pinch && kind == "grass" => 1.5,
        "blaze" if pinch && kind == "fire" => 1.5,
        "torrent" if pinch && kind == "water" => 1.5,
        "swarm" if pinch && kind == "bug" => 1.5,
        "technician" if m.power > 0 && m.power <= 60 => 1.5,
        "flash-fire" if us.flash && kind == "fire" => 1.5,
        "sheer-force" if has_secondary(m) => 1.3,
        "sand-force" if field.weather == "sand" && matches!(kind, "rock" | "ground" | "steel") => 1.3,
        _ => 1.0,
    }
}

/// The defending stat (Marvel Scale).
pub fn defense_mult(target: &Mon, physical: bool) -> f64 {
    if physical && has(target, "marvel-scale") && !target.status.is_empty() {
        1.5
    } else {
        1.0
    }
}

/// The last multiplier: Tinted Lens, Filter / Solid Rock, Multiscale, Thick Fat, Heatproof, Fluffy.
pub fn final_mult(user: &Mon, target: &Mon, m: &Move, eff: f64) -> f64 {
    let mut x = 1.0;
    if has(user, "tinted-lens") && eff < 1.0 {
        x *= 2.0;
    }
    match target.ability() {
        "filter" | "solid-rock" if eff > 1.0 => x *= 0.75,
        "multiscale" if target.hp == target.max_hp() => x *= 0.5,
        "thick-fat" if m.kind == "fire" || m.kind == "ice" => x *= 0.5,
        "heatproof" if m.kind == "fire" => x *= 0.5,
        "fluffy" => {
            if m.cls == "physical" {
                x *= 0.5;
            }
            if m.kind == "fire" {
                x *= 2.0;
            }
        }
        _ => {}
    }
    x
}

/// Extra critical-hit stages (Super Luck), and Pokémon that can't be hit critically.
pub fn crit_bonus(user: &Mon) -> u32 {
    u32::from(has(user, "super-luck"))
}
pub fn no_crit(target: &Mon) -> bool {
    matches!(target.ability(), "battle-armor" | "shell-armor")
}

/// Accuracy: Compound Eyes, Hustle, and Sand Veil / Snow Cloak in their weather.
pub fn accuracy_mult(user: &Mon, target: &Mon, m: &Move, field: &Field) -> f64 {
    let mut x = 1.0;
    if has(user, "compound-eyes") {
        x *= 1.3;
    }
    if has(user, "hustle") && m.cls == "physical" {
        x *= 0.8;
    }
    match target.ability() {
        "sand-veil" if field.weather == "sand" => x *= 0.8,
        "snow-cloak" if field.weather == "hail" => x *= 0.8,
        _ => {}
    }
    x
}

/// Speed in weather (Swift Swim, Chlorophyll, Sand Rush, Slush Rush), and Quick Feet with a status.
pub fn speed_mult(m: &Mon, field: &Field) -> f64 {
    match (m.ability(), field.weather.as_str()) {
        ("swift-swim", "rain") | ("chlorophyll", "sun") | ("sand-rush", "sand") | ("slush-rush", "hail") => 2.0,
        ("quick-feet", _) if !m.status.is_empty() => 1.5,
        _ => 1.0,
    }
}

/// No Guard: every move by or against it lands.
pub fn always_hits(user: &Mon, target: &Mon) -> bool {
    has(user, "no-guard") || has(target, "no-guard")
}

/// Magic Guard: only attacks hurt it (no poison, burn, weather, Leech Seed, recoil or Rough Skin).
pub fn only_attacks_hurt(m: &Mon) -> bool {
    has(m, "magic-guard")
}

/// Unaware: the other side's stat stages don't count.
pub fn ignores_stages(m: &Mon) -> bool {
    has(m, "unaware")
}

/// Simple doubles stat changes.
pub fn stage_change(m: &Mon, ch: i32) -> i32 {
    if has(m, "simple") { ch * 2 } else { ch }
}

/// Prankster: status moves go first.
pub fn priority_bonus(m: &Mon, mv: &Move) -> i32 {
    i32::from(has(m, "prankster") && mv.cls == "status")
}

/// Serene Grace doubles the chance of a move's extra effects.
pub fn chance_mult(user: &Mon) -> u32 {
    if has(user, "serene-grace") { 2 } else { 1 }
}

/// A move with an extra effect on the target (a status or a stat drop by chance, or a flinch).
pub fn has_secondary(m: &Move) -> bool {
    m.cls != "status" && ((!m.ail.is_empty() && m.ail_ch > 0) || m.flinch > 0 || (!m.stats.is_empty() && !m.on_self && m.stat_ch > 0))
}
/// Extra effects of a damaging move don't happen (Shield Dust on the target, Sheer Force on the user).
pub fn no_secondary(user: &Mon, target: &Mon) -> bool {
    has(target, "shield-dust") || has(user, "sheer-force")
}

// ------------------------------------------------------------------ moves that an ability takes

pub enum Absorb {
    None,
    /// It doesn't affect the Pokémon (Levitate).
    Immune,
    /// It heals a quarter of its HP instead (Water Absorb, Volt Absorb).
    Heal,
    /// One of its stats rises instead (Lightning Rod, Storm Drain, Sap Sipper, Motor Drive): the stage index.
    Boost(usize),
    /// Flash Fire: its own Fire moves get stronger.
    Flash,
}

pub fn absorbs(target: &Mon, kind: &str) -> Absorb {
    match (target.ability(), kind) {
        ("levitate", "ground") => Absorb::Immune,
        ("water-absorb", "water") | ("volt-absorb", "electric") => Absorb::Heal,
        ("lightning-rod", "electric") | ("storm-drain", "water") => Absorb::Boost(2),
        ("sap-sipper", "grass") => Absorb::Boost(0),
        ("motor-drive", "electric") => Absorb::Boost(4),
        ("flash-fire", "fire") => Absorb::Flash,
        _ => Absorb::None,
    }
}

// ------------------------------------------------------------------ statuses and stat drops it prevents

pub fn blocks_status(m: &Mon, ail: &str, field: &Field) -> bool {
    if has(m, "leaf-guard") && field.weather == "sun" && ail != "conf" {
        return true;
    }
    matches!(
        (m.ability(), ail),
        ("insomnia" | "vital-spirit", "slp") | ("immunity", "psn" | "tox") | ("limber", "par") | ("water-veil", "brn") | ("magma-armor", "frz") | ("own-tempo" | "oblivious", "conf")
    )
}

/// A stat stage (0 Attack … 6 evasion) the other side can't lower.
pub fn blocks_drop(m: &Mon, stage: usize) -> bool {
    match m.ability() {
        "clear-body" | "white-smoke" | "full-metal-body" => true,
        "hyper-cutter" => stage == 0,
        "big-pecks" => stage == 1,
        "keen-eye" => stage == 5,
        _ => false,
    }
}

// ------------------------------------------------------------------ moments in a battle

/// A Pokémon comes into battle: Intimidate, and the weather abilities.
pub fn on_enter(m: &Mon, mine: bool, other: &Mon, them: &mut Side, field: &mut Field, foe: Foe, ev: &mut Vec<Value>) {
    let name = name_of(m, mine, foe);
    let ab = title(m.ability());
    match m.ability() {
        "intimidate" if other.hp > 0 => {
            let oname = name_of(other, !mine, foe);
            if blocks_drop(other, 0) || matches!(other.ability(), "inner-focus" | "own-tempo" | "oblivious" | "scrappy") {
                ev.push(json!({ "t": "text", "text": format!("{name}'s {ab}! {oname}'s Attack wasn't lowered!") }));
            } else if them.stages[0] > -6 {
                them.stages[0] = (them.stages[0] - stage_change(other, 1)).max(-6);
                let side = if mine { "foe" } else { "me" };
                ev.push(json!({ "t": "stat", "side": side, "stages": them.stages, "up": false, "text": format!("{name}'s {ab} cuts {}'s Attack!", lower_the(&oname)) }));
                competitive(other, them, &oname, side, ev);
            }
        }
        "drizzle" => {
            set_weather(field, "rain", Some(format!("{name}'s {ab} made it rain!")), ev);
        }
        "drought" => {
            set_weather(field, "sun", Some(format!("{name}'s {ab} intensified the sun's rays!")), ev);
        }
        "sand-stream" => {
            set_weather(field, "sand", Some(format!("{name}'s {ab} whipped up a sandstorm!")), ev);
        }
        "snow-warning" => {
            set_weather(field, "hail", Some(format!("{name}'s {ab} made it hail!")), ev);
        }
        _ => {}
    }
}

/// Weather for five turns. `said` replaces the usual words (when an ability brings it).
pub fn set_weather(field: &mut Field, w: &str, said: Option<String>, ev: &mut Vec<Value>) -> bool {
    if field.weather == w {
        return false;
    }
    field.weather = w.to_string();
    field.turns = 5;
    let text = said.unwrap_or_else(|| {
        match w {
            "rain" => "It started to rain!",
            "sun" => "The sunlight turned harsh!",
            "sand" => "A sandstorm kicked up!",
            _ => "It started to hail!",
        }
        .to_string()
    });
    ev.push(json!({ "t": "weather", "weather": w, "text": text }));
    true
}

/// A physical move (one that touches) hit a Pokémon: Static, Flame Body, Poison Point, Effect Spore, Rough Skin.
pub fn on_contact(attacker: &mut Mon, a_side: &mut Side, a_mine: bool, defender: &Mon, field: &Field, foe: Foe, rng: &mut Rng, ev: &mut Vec<Value>) {
    if attacker.hp == 0 {
        return;
    }
    let dname = name_of(defender, !a_mine, foe);
    let aname = name_of(attacker, a_mine, foe);
    let key = if a_mine { "me" } else { "foe" };
    let ab = title(defender.ability());
    // Cute Charm (release 13b): a touch may make an attacker of the opposite gender fall in love.
    if defender.ability() == "cute-charm" {
        let opposite = !attacker.gender.is_empty() && !defender.gender.is_empty() && attacker.gender != defender.gender;
        if opposite && !a_side.infatuated && !has(attacker, "oblivious") && rng.chance(30) {
            a_side.infatuated = true;
            ev.push(json!({ "t": "infatuated", "side": key, "text": format!("{}'s {ab} made {} fall in love!", dname, lower_the(&aname)) }));
        }
        return;
    }
    let ail = match defender.ability() {
        "static" if rng.chance(30) => "par",
        "flame-body" if rng.chance(30) => "brn",
        "poison-point" if rng.chance(30) => "psn",
        "effect-spore" if !attacker.data().types.iter().any(|t| t == "grass") && rng.chance(30) => ["psn", "par", "slp"][rng.below(3) as usize],
        "rough-skin" | "iron-barbs" if !only_attacks_hurt(attacker) => {
            let d = (attacker.max_hp() / 8).max(1).min(attacker.hp);
            attacker.hp -= d;
            ev.push(json!({ "t": "hit", "side": key, "hp": attacker.hp, "max": attacker.max_hp(), "text": format!("{aname} was hurt by {}'s {ab}!", lower_the(&dname)) }));
            return;
        }
        _ => return,
    };
    if super::engine::inflict(attacker, a_side, ail, "", field, &aname, key, false, rng, ev) {
        ev.push(json!({ "t": "text", "text": format!("({}'s {ab})", dname) }));
    }
}

/// The end of a turn: weather that hurts or heals, Speed Boost, Shed Skin, Hydration.
pub fn end_turn(m: &mut Mon, us: &mut Side, field: &Field, mine: bool, foe: Foe, rng: &mut Rng, ev: &mut Vec<Value>) {
    if m.hp == 0 {
        return;
    }
    let name = name_of(m, mine, foe);
    let key = if mine { "me" } else { "foe" };
    let types = m.data().types.clone();
    let ab = m.ability().to_string();
    match field.weather.as_str() {
        _ if only_attacks_hurt(m) => {}
        "sand" if !types.iter().any(|t| t == "rock" || t == "ground" || t == "steel") && !matches!(ab.as_str(), "sand-veil" | "sand-rush" | "sand-stream" | "overcoat") => {
            let d = (m.max_hp() / 16).max(1).min(m.hp);
            m.hp -= d;
            ev.push(json!({ "t": "hit", "side": key, "hp": m.hp, "max": m.max_hp(), "text": format!("{name} is buffeted by the sandstorm!") }));
        }
        "hail" if ab == "ice-body" => heal_16(m, &name, key, &title(&ab), ev),
        "hail" if !types.iter().any(|t| t == "ice") && !matches!(ab.as_str(), "snow-cloak" | "slush-rush" | "overcoat") => {
            let d = (m.max_hp() / 16).max(1).min(m.hp);
            m.hp -= d;
            ev.push(json!({ "t": "hit", "side": key, "hp": m.hp, "max": m.max_hp(), "text": format!("{name} is pelted by hail!") }));
        }
        "rain" if ab == "rain-dish" => heal_16(m, &name, key, &title(&ab), ev),
        _ => {}
    }
    if m.hp == 0 {
        return;
    }
    if ab == "speed-boost" && us.stages[4] < 6 {
        us.stages[4] += 1;
        ev.push(json!({ "t": "stat", "side": key, "stages": us.stages, "up": true, "text": format!("{name}'s {} raised its {}!", title(&ab), STAGE_NAMES[4]) }));
    }
    if !m.status.is_empty() && (ab == "shed-skin" && rng.below(3) == 0 || ab == "hydration" && field.weather == "rain") {
        m.status.clear();
        m.sleep = 0;
        ev.push(json!({ "t": "status", "side": key, "status": "", "text": format!("{name}'s {} cured its status!", title(&ab)) }));
    }
}

/// Competitive: when the other side lowers one of its stats, its Sp. Atk rises sharply.
pub fn competitive(m: &Mon, side: &mut Side, name: &str, key: &str, ev: &mut Vec<Value>) {
    if has(m, "competitive") && m.hp > 0 && side.stages[2] < 6 {
        side.stages[2] = (side.stages[2] + 2).min(6);
        ev.push(json!({ "t": "stat", "side": key, "stages": side.stages, "up": true, "text": format!("{name}'s {} sharply raised its {}!", title("competitive"), STAGE_NAMES[2]) }));
    }
}

/// Weak Armor: hit by a physical move, its Defense falls and its Speed rises sharply.
pub fn weak_armor(m: &Mon, side: &mut Side, name: &str, key: &str, ev: &mut Vec<Value>) {
    if has(m, "weak-armor") && m.hp > 0 {
        side.stages[1] = (side.stages[1] - 1).max(-6);
        side.stages[4] = (side.stages[4] + 2).min(6);
        ev.push(json!({ "t": "stat", "side": key, "stages": side.stages, "up": true, "text": format!("{name}'s {}: its Defense fell and its Speed rose sharply!", title("weak-armor")) }));
    }
}

fn heal_16(m: &mut Mon, name: &str, key: &str, ab: &str, ev: &mut Vec<Value>) {
    if m.hp < m.max_hp() {
        m.hp = (m.hp + (m.max_hp() / 16).max(1)).min(m.max_hp());
        ev.push(json!({ "t": "heal", "side": key, "hp": m.hp, "max": m.max_hp(), "text": format!("{name}'s {ab} restored its HP.") }));
    }
}

/// "The wild Pidgey" in the middle of a sentence: "the wild Pidgey".
pub fn lower_the(s: &str) -> String {
    match s.strip_prefix("The ") {
        Some(rest) => format!("the {rest}"),
        None => s.to_string(),
    }
}
