//! Poké Tools (release 19b; the owner, 23 Nov 2026: "poke tools that can uplift a pokemon it can have different tiers
//! and such. max of 3 can be equipped to a pokemon, this can be bought from a Poke Tool shop building").
//!
//! A tool is a kind (what it does) and a tier (how much): the six breedable rarities, Common to Epic. A Pokémon wears up
//! to three, never two of one kind; worn tools travel with it into every battle (wild, trainers, other players). The
//! Poké Tool Shops in Pinewood Village, Cinderpeak Town and Azureport City sell Common to Rare, each its own emblems;
//! three alike make one of the next tier there (an uplift, for a fee). Rarer tools come from gyms and arenas.
//! Owned tools are kept as `"kind@tier"` keys: unworn in `Save::tools`, worn in `Mon::gear`.

use super::*;

/// The tiers, weakest first (the rarity keys; "legendary" is shown as Epic).
pub const TOOL_TIERS: [&str; 6] = ["common", "uncommon", "rare", "very_rare", "ultra_rare", "legendary"];
/// A Pokémon wears at most this many.
pub const MAX_GEAR: usize = 3;
/// The tiers a shop sells (Common, Uncommon, Rare) and their prices, and Rare from this Trainer Level.
pub const TOOL_PRICES: [u64; 3] = [800, 2_000, 5_000];
pub const RARE_TOOL_LEVEL: u32 = 15;
/// The fee to uplift three of a tier into one of the next (Common→Uncommon … Ultra Rare→Epic).
pub const UPLIFT_FEES: [u64; 5] = [1_000, 3_000, 8_000, 20_000, 50_000];

/// What a kind does.
#[derive(Clone, Copy, PartialEq)]
pub enum Effect {
    /// One stat, by its index (0 HP … 5 Speed), up by a percentage.
    Stat(usize),
    /// Critical hits more often (percentage points).
    Crit,
    /// HP back at the end of each turn (percentage of its HP).
    Mend,
    /// A chance to shrug off a status condition or confusion.
    Ward,
    /// More experience from battles.
    Xp,
    /// Moves of one type stronger.
    Emblem(&'static str),
}
/// The percentages by tier for each effect.
const STAT_PCT: [f64; 6] = [4.0, 6.0, 9.0, 12.0, 15.0, 20.0];
const CRIT_PCT: [f64; 6] = [3.0, 4.0, 6.0, 8.0, 10.0, 13.0];
const MEND_PCT: [f64; 6] = [2.0, 3.0, 4.0, 5.0, 6.0, 8.0];
const WARD_PCT: [f64; 6] = [10.0, 15.0, 20.0, 25.0, 30.0, 40.0];
const XP_PCT: [f64; 6] = [5.0, 8.0, 12.0, 16.0, 20.0, 25.0];
const EMBLEM_PCT: [f64; 6] = [5.0, 8.0, 12.0, 16.0, 20.0, 25.0];

pub struct ToolKind {
    pub key: &'static str,
    pub name: &'static str,
    pub effect: Effect,
}
pub const TYPES18: [&str; 18] = ["normal", "fire", "water", "grass", "electric", "ice", "fighting", "poison", "ground", "flying", "psychic", "bug", "rock", "ghost", "dragon", "dark", "steel", "fairy"];
const EMBLEM_NAMES: [&str; 18] = ["Normal Emblem", "Fire Emblem", "Water Emblem", "Grass Emblem", "Electric Emblem", "Ice Emblem", "Fighting Emblem", "Poison Emblem", "Ground Emblem", "Flying Emblem", "Psychic Emblem", "Bug Emblem", "Rock Emblem", "Ghost Emblem", "Dragon Emblem", "Dark Emblem", "Steel Emblem", "Fairy Emblem"];
const EMBLEM_KEYS: [&str; 18] = ["emblem_normal", "emblem_fire", "emblem_water", "emblem_grass", "emblem_electric", "emblem_ice", "emblem_fighting", "emblem_poison", "emblem_ground", "emblem_flying", "emblem_psychic", "emblem_bug", "emblem_rock", "emblem_ghost", "emblem_dragon", "emblem_dark", "emblem_steel", "emblem_fairy"];

/// Every kind: ten for stats and battle, and an emblem for each type.
pub static TOOL_KINDS: LazyLock<Vec<ToolKind>> = LazyLock::new(|| {
    let mut v = vec![
        ToolKind { key: "vital_core", name: "Vital Core", effect: Effect::Stat(0) },
        ToolKind { key: "power_band", name: "Power Band", effect: Effect::Stat(1) },
        ToolKind { key: "guard_plate", name: "Guard Plate", effect: Effect::Stat(2) },
        ToolKind { key: "focus_lens", name: "Focus Lens", effect: Effect::Stat(3) },
        ToolKind { key: "calm_charm", name: "Calm Charm", effect: Effect::Stat(4) },
        ToolKind { key: "swift_anklet", name: "Swift Anklet", effect: Effect::Stat(5) },
        ToolKind { key: "keen_scope", name: "Keen Scope", effect: Effect::Crit },
        ToolKind { key: "mend_moss", name: "Mend Moss", effect: Effect::Mend },
        ToolKind { key: "ward_charm", name: "Ward Charm", effect: Effect::Ward },
        ToolKind { key: "lucky_bell", name: "Lucky Bell", effect: Effect::Xp },
    ];
    for i in 0..18 {
        v.push(ToolKind { key: EMBLEM_KEYS[i], name: EMBLEM_NAMES[i], effect: Effect::Emblem(TYPES18[i]) });
    }
    v
});

/// The kind and tier of a `"kind@tier"` key.
pub fn tool_of(key: &str) -> Option<(&'static ToolKind, usize)> {
    let (k, t) = key.split_once('@')?;
    let kind = TOOL_KINDS.iter().find(|x| x.key == k)?;
    let tier = TOOL_TIERS.iter().position(|x| *x == t)?;
    Some((kind, tier))
}
pub fn tool_key(kind: &str, tier: usize) -> String {
    format!("{kind}@{}", TOOL_TIERS[tier.min(5)])
}
/// "Rare Power Band".
pub fn tool_name(key: &str) -> String {
    tool_of(key).map_or_else(|| key.to_string(), |(k, t)| format!("{} {}", tier_label(TOOL_TIERS[t]), k.name))
}
fn pct(effect: Effect, tier: usize) -> f64 {
    let t = tier.min(5);
    match effect {
        Effect::Stat(_) => STAT_PCT[t],
        Effect::Crit => CRIT_PCT[t],
        Effect::Mend => MEND_PCT[t],
        Effect::Ward => WARD_PCT[t],
        Effect::Xp => XP_PCT[t],
        Effect::Emblem(_) => EMBLEM_PCT[t],
    }
}
const STAT_WORDS: [&str; 6] = ["HP", "Attack", "Defense", "Sp. Atk", "Sp. Def", "Speed"];
/// What a tool does, in words: "+9% Attack".
pub fn tool_text(key: &str) -> String {
    let Some((k, t)) = tool_of(key) else { return String::new() };
    let p = pct(k.effect, t);
    match k.effect {
        Effect::Stat(i) => format!("+{p}% {}", STAT_WORDS[i]),
        Effect::Crit => format!("+{p}% critical hit chance"),
        Effect::Mend => format!("Heals {p}% of its HP each turn"),
        Effect::Ward => format!("{p}% chance to shrug off a status condition"),
        Effect::Xp => format!("+{p}% Exp. from battles"),
        Effect::Emblem(ty) => format!("+{p}% power for {} moves", engine_title(ty)),
    }
}
fn engine_title(s: &str) -> String {
    let mut c = s.chars();
    c.next().map_or_else(String::new, |f| f.to_uppercase().collect::<String>() + c.as_str())
}
/// The sum of one effect over what a Pokémon wears, as a fraction (0.09 for 9%).
fn worn(m: &Mon, want: impl Fn(Effect) -> bool) -> f64 {
    m.gear.iter().filter_map(|k| tool_of(k)).filter(|(k, _)| want(k.effect)).map(|(k, t)| pct(k.effect, t) / 100.0).sum()
}
pub fn gear_stat_mult(m: &Mon, i: usize) -> f64 {
    if m.gear.is_empty() { 1.0 } else { 1.0 + worn(m, |e| e == Effect::Stat(i)) }
}
pub fn gear_crit(m: &Mon) -> f64 {
    worn(m, |e| e == Effect::Crit)
}
pub fn gear_mend(m: &Mon) -> f64 {
    worn(m, |e| e == Effect::Mend)
}
pub fn gear_ward(m: &Mon) -> f64 {
    worn(m, |e| e == Effect::Ward)
}
pub fn gear_xp(m: &Mon) -> f64 {
    1.0 + worn(m, |e| e == Effect::Xp)
}
pub fn gear_emblem(m: &Mon, ty: &str) -> f64 {
    if m.gear.is_empty() { 1.0 } else { 1.0 + worn(m, |e| matches!(e, Effect::Emblem(t) if t == ty)) }
}

/// The shops: their map and their emblems (every type is sold somewhere).
pub const TOOL_SHOPS: [(&str, &str, [&str; 6]); 8] = [
    ("tools_valley", "Pinewood Poké Tools", ["normal", "grass", "bug", "flying", "poison", "electric"]),
    ("tools_ember", "Cinderpeak Poké Tools", ["fire", "rock", "ground", "steel", "fighting", "dragon"]),
    ("tools_azure", "Azureport Poké Tools", ["water", "ice", "psychic", "fairy", "ghost", "dark"]),
    // Release 23a: the far regions' shops, each with its region's emblems.
    ("tools_frost", "Snowcrest Poké Tools", ["ice", "steel", "water", "fairy", "flying", "normal"]),
    ("tools_mire", "Murkhollow Poké Tools", ["ghost", "poison", "dark", "water", "bug", "grass"]),
    ("tools_volt", "Voltaris Poké Tools", ["electric", "steel", "psychic", "normal", "fighting", "fire"]),
    // Release 39: the desert's and the sky's own shops.
    ("tools_sun", "Sunspire Poké Tools", ["ground", "rock", "fire", "fighting", "bug", "dragon"]),
    ("tools_halo", "Haloreach Poké Tools", ["fairy", "flying", "psychic", "dragon", "steel", "normal"]),
];
const EVERY_SHOP: [&str; 10] = ["vital_core", "power_band", "guard_plate", "focus_lens", "calm_charm", "swift_anklet", "keen_scope", "mend_moss", "ward_charm", "lucky_bell"];
fn shop_at(save: &Save) -> Option<&'static (&'static str, &'static str, [&'static str; 6])> {
    TOOL_SHOPS.iter().find(|s| s.0 == save.map)
}
/// Release 31c (the owner: "poke tools shop should be beside market place"): every Pokémart has a Poké Tools counter
/// beside its Market, with its region's tool shop's stock (a region with no tool shop: every kind).
pub fn mart_tool_shop(map: &str) -> Option<&'static (&'static str, &'static str, [&'static str; 6])> {
    let shop = match map {
        "valley" => "tools_valley",
        "emberfall" => "tools_ember",
        "azure" => "tools_azure",
        "frostveil" => "tools_frost",
        "duskmire" => "tools_mire",
        "voltaris" => "tools_volt",
        _ => return None,
    };
    TOOL_SHOPS.iter().find(|s| s.0 == shop)
}
fn mart_kinds(map: &str) -> Vec<&'static str> {
    match mart_tool_shop(map) {
        Some(s) => shop_kinds(s.0),
        None => EVERY_SHOP.iter().copied().chain(EMBLEM_KEYS.iter().copied()).collect(),
    }
}
/// Buy several at once (1 to 20), at the shop the trainer stands in or at a Pokémart's Poké Tools counter.
pub fn tool_buy_n(save: &mut Save, key: &str, qty: u32, at_mart: bool) -> Out {
    if !(1..=20).contains(&qty) {
        return Err("Buy 1 to 20 at a time.".into());
    }
    let (kind, tier) = tool_of(key).ok_or("There's no such tool.")?;
    let sold = if at_mart { mart_kinds(&save.map) } else { shop_at(save).map(|s| shop_kinds(s.0)).ok_or("Poké Tools are sold at the Poké Tool Shop and the Pokémart.")? };
    if !sold.contains(&kind.key) {
        return Err("That one isn't sold here.".into());
    }
    if tier > 2 {
        return Err("Tools rarer than Rare aren't sold. Gyms and arenas give them, or uplift three alike.".into());
    }
    if tier == 2 && save.level() < RARE_TOOL_LEVEL {
        return Err(format!("Rare tools are sold from Trainer Level {RARE_TOOL_LEVEL}."));
    }
    let price = TOOL_PRICES[tier] * u64::from(qty);
    if save.money < price {
        return Err(format!("That costs {price} coins, and you have {}.", save.money));
    }
    save.money -= price;
    *save.tools.entry(key.to_string()).or_insert(0) += qty;
    let name = tool_name(key);
    Ok(vec![json!({ "t": "text", "text": if qty == 1 { format!("You bought a {name}.") } else { format!("You bought {qty} {name}s.") } })])
}
/// The kinds a shop sells.
pub fn shop_kinds(shop: &str) -> Vec<&'static str> {
    let Some(s) = TOOL_SHOPS.iter().find(|s| s.0 == shop) else { return vec![] };
    EVERY_SHOP.iter().copied().chain(s.2.iter().map(|t| EMBLEM_KEYS[TYPES18.iter().position(|x| x == t).unwrap_or(0)])).collect()
}

/// Buy one tool at the shop the trainer stands in.
pub fn tool_buy(save: &mut Save, key: &str) -> Out {
    let shop = shop_at(save).ok_or("Poké Tools are sold at the Poké Tool Shop.")?;
    let (kind, tier) = tool_of(key).ok_or("There's no such tool.")?;
    if !shop_kinds(shop.0).contains(&kind.key) {
        return Err(format!("The {} doesn't sell that one.", shop.1));
    }
    if tier > 2 {
        return Err("Tools rarer than Rare aren't sold. Gyms and arenas give them, or uplift three alike.".into());
    }
    if tier == 2 && save.level() < RARE_TOOL_LEVEL {
        return Err(format!("Rare tools are sold from Trainer Level {RARE_TOOL_LEVEL}."));
    }
    let price = TOOL_PRICES[tier];
    if save.money < price {
        return Err(format!("That costs {price} coins, and you have {}.", save.money));
    }
    save.money -= price;
    *save.tools.entry(key.to_string()).or_insert(0) += 1;
    Ok(vec![json!({ "t": "text", "text": format!("You bought a {}.", tool_name(key)) })])
}
/// Three alike make one of the next tier (at a shop, for a fee).
pub fn tool_uplift(save: &mut Save, key: &str) -> Out {
    shop_at(save).ok_or("Uplifting is done at the Poké Tool Shop.")?;
    let (kind, tier) = tool_of(key).ok_or("There's no such tool.")?;
    if tier >= 5 {
        return Err("Epic is the highest tier.".into());
    }
    if save.tools.get(key).copied().unwrap_or(0) < 3 {
        return Err(format!("Uplifting takes three {}s you aren't wearing.", tool_name(key)));
    }
    let fee = UPLIFT_FEES[tier];
    if save.money < fee {
        return Err(format!("The fee is {fee} coins, and you have {}.", save.money));
    }
    save.money -= fee;
    take_tool(save, key, 3);
    let up = tool_key(kind.key, tier + 1);
    *save.tools.entry(up.clone()).or_insert(0) += 1;
    Ok(vec![json!({ "t": "text", "text": format!("Three became one: a {}!", tool_name(&up)) })])
}
fn take_tool(save: &mut Save, key: &str, n: u32) {
    if let Some(c) = save.tools.get_mut(key) {
        *c = c.saturating_sub(n);
        if *c == 0 {
            save.tools.remove(key);
        }
    }
}
/// Put a tool on a Pokémon (three at most, never two of one kind).
pub fn tool_equip(save: &mut Save, mon: u64, key: &str) -> Out {
    if save.battle.is_some() {
        return Err("Finish the battle first.".into());
    }
    let (kind, _) = tool_of(key).ok_or("There's no such tool.")?;
    if save.tools.get(key).copied().unwrap_or(0) == 0 {
        return Err("You don't have that tool.".into());
    }
    let m = save.mon(mon).ok_or("That Pokémon isn't yours.")?;
    if m.gear.len() >= MAX_GEAR {
        return Err(format!("{} already wears {MAX_GEAR} tools. Take one off first.", m.call()));
    }
    if m.gear.iter().any(|g| tool_of(g).is_some_and(|(k, _)| k.key == kind.key)) {
        return Err(format!("{} already wears a {}.", m.call(), kind.name));
    }
    take_tool(save, key, 1);
    let m = save.mon_mut(mon).expect("checked");
    m.gear.push(key.to_string());
    let name = m.call().to_string();
    m.hp = m.hp.min(m.max_hp());
    Ok(vec![json!({ "t": "text", "text": format!("{name} put on the {}.", tool_name(key)) })])
}
/// Take a tool off (back to the bag).
pub fn tool_unequip(save: &mut Save, mon: u64, key: &str) -> Out {
    if save.battle.is_some() {
        return Err("Finish the battle first.".into());
    }
    let m = save.mon_mut(mon).ok_or("That Pokémon isn't yours.")?;
    let i = m.gear.iter().position(|g| g == key).ok_or("It isn't wearing that tool.")?;
    m.gear.remove(i);
    m.hp = m.hp.min(m.max_hp());
    let name = m.call().to_string();
    *save.tools.entry(key.to_string()).or_insert(0) += 1;
    Ok(vec![json!({ "t": "text", "text": format!("{name} took off the {}.", tool_name(key)) })])
}
/// Give a tool (gyms, arenas).
pub fn give_tool(save: &mut Save, key: &str, ev: &mut Vec<Value>) {
    if tool_of(key).is_none() {
        return;
    }
    *save.tools.entry(key.to_string()).or_insert(0) += 1;
    ev.push(json!({ "t": "tool", "key": key, "text": format!("You got a {}!", tool_name(key)) }));
}
/// Every kind and its effect at every tier, and the shops (for the game's data).
pub fn tool_catalog() -> Value {
    let marts: serde_json::Map<String, Value> = ["valley", "emberfall", "azure", "frostveil", "duskmire", "voltaris"].iter().map(|m| (m.to_string(), json!(mart_kinds(m)))).collect();
    json!({
        "tiers": TOOL_TIERS, "max": MAX_GEAR, "prices": TOOL_PRICES, "rare_level": RARE_TOOL_LEVEL, "uplift": UPLIFT_FEES,
        "kinds": TOOL_KINDS.iter().map(|k| json!({
            "key": k.key, "name": k.name,
            "kind": match k.effect { Effect::Stat(_) => "stat", Effect::Crit => "crit", Effect::Mend => "mend", Effect::Ward => "ward", Effect::Xp => "xp", Effect::Emblem(_) => "emblem" },
            "stat": match k.effect { Effect::Stat(i) => i as i64, _ => -1 },
            "type": match k.effect { Effect::Emblem(t) => t, _ => "" },
            "texts": (0..6).map(|t| tool_text(&tool_key(k.key, t))).collect::<Vec<_>>(),
        })).collect::<Vec<_>>(),
        "shops": TOOL_SHOPS.iter().map(|s| json!({ "map": s.0, "name": s.1, "kinds": shop_kinds(s.0) })).collect::<Vec<_>>(),
        "marts": marts,
        "every": mart_kinds(""),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn rich(rng: &mut Rng) -> Save {
        let mut s = Save { money: 1_000_000, map: "tools_valley".into(), xp: 5_000_000, ..Save::default() };
        let (id, _) = s.add_mon(Mon::new("bulbasaur", 30, false, rng));
        s.party = vec![id];
        s
    }

    #[test]
    fn tools_are_bought_at_their_shop_and_worn_three_at_most() {
        let mut rng = Rng::seeded(91);
        let mut s = rich(&mut rng);
        let id = s.party[0];
        assert!(tool_buy(&mut s, "emblem_fire@common").is_err(), "Pinewood sells no Fire Emblem");
        assert!(tool_buy(&mut s, "power_band@very_rare").is_err(), "not sold above Rare");
        for k in ["power_band@common", "guard_plate@common", "swift_anklet@uncommon", "lucky_bell@common", "power_band@uncommon"] {
            tool_buy(&mut s, k).unwrap();
        }
        let before = s.mon(id).unwrap().stat(1);
        tool_equip(&mut s, id, "power_band@common").unwrap();
        let after = s.mon(id).unwrap().stat(1);
        assert_eq!(after, (f64::from(before) * 1.04).floor() as u32, "a Common Power Band: +4% Attack");
        assert!(tool_equip(&mut s, id, "power_band@uncommon").unwrap_err().contains("already wears a Power Band"));
        tool_equip(&mut s, id, "guard_plate@common").unwrap();
        tool_equip(&mut s, id, "swift_anklet@uncommon").unwrap();
        assert!(tool_equip(&mut s, id, "lucky_bell@common").unwrap_err().contains("3 tools"));
        tool_unequip(&mut s, id, "power_band@common").unwrap();
        assert_eq!(s.mon(id).unwrap().stat(1), before);
        assert_eq!(s.tools["power_band@common"], 1);
        s.map = "valley".into();
        assert!(tool_buy(&mut s, "power_band@common").is_err(), "only in the shop");
    }

    #[test]
    fn three_alike_uplift_into_one_of_the_next_tier() {
        let mut rng = Rng::seeded(92);
        let mut s = rich(&mut rng);
        for _ in 0..3 {
            tool_buy(&mut s, "keen_scope@rare").unwrap();
        }
        let money = s.money;
        tool_uplift(&mut s, "keen_scope@rare").unwrap();
        assert_eq!(s.tools.get("keen_scope@rare"), None);
        assert_eq!(s.tools["keen_scope@very_rare"], 1);
        assert_eq!(s.money, money - UPLIFT_FEES[2]);
        assert!(tool_uplift(&mut s, "keen_scope@very_rare").is_err(), "needs three");
        assert_eq!(tool_name("keen_scope@very_rare"), "Very Rare Keen Scope");
        assert_eq!(tool_text("emblem_fire@legendary"), "+25% power for Fire moves");
    }

    #[test]
    fn worn_tools_work_in_battle_and_for_experience() {
        let mut rng = Rng::seeded(93);
        let mut m = Mon::new("charmander", 30, false, &mut rng);
        m.gear = vec!["emblem_fire@legendary".into(), "lucky_bell@rare".into(), "mend_moss@uncommon".into()];
        assert!((gear_emblem(&m, "fire") - 1.25).abs() < 1e-9);
        assert!((gear_emblem(&m, "water") - 1.0).abs() < 1e-9);
        assert!((gear_xp(&m) - 1.12).abs() < 1e-9);
        assert!((gear_mend(&m) - 0.03).abs() < 1e-9);
        assert_eq!(gear_crit(&m), 0.0);
    }

    #[test]
    fn several_tools_are_bought_at_once_at_the_shop_or_the_pokemart() {
        let mut rng = Rng::seeded(95);
        let mut s = rich(&mut rng);
        let money = s.money;
        tool_buy_n(&mut s, "lucky_bell@common", 5, false).unwrap();
        assert_eq!(s.tools["lucky_bell@common"], 5);
        assert_eq!(s.money, money - 5 * TOOL_PRICES[0]);
        s.map = "valley".into();
        assert!(tool_buy_n(&mut s, "lucky_bell@common", 1, false).is_err(), "not outside a shop");
        tool_buy_n(&mut s, "emblem_grass@uncommon", 2, true).unwrap(); // (Pinewood's Pokémart: Pinewood's stock)
        assert!(tool_buy_n(&mut s, "emblem_fire@common", 1, true).is_err(), "Pinewood sells no Fire Emblem");
        s.map = "solstice".into();
        tool_buy_n(&mut s, "emblem_fire@common", 1, true).unwrap(); // (no tool shop in that region: every kind)
        assert!(tool_buy_n(&mut s, "power_band@common", 21, true).is_err());
    }

    #[test]
    fn a_lucky_bell_adds_its_bonus_after_a_won_fight_and_says_so() {
        // (release 31c: the owner found no bonus; it was there but never said)
        let mut rng = Rng::seeded(94);
        let mut s = rich(&mut rng);
        let id = s.party[0];
        let before = s.mon(id).unwrap().xp;
        let mut ev = vec![];
        crate::wild::levels::share_xp(&mut s, id, 100, 30, 1, &mut rng, &mut ev);
        let plain = s.mon(id).unwrap().xp - before;
        s.mon_mut(id).unwrap().gear = vec!["lucky_bell@legendary".into()];
        let mid = s.mon(id).unwrap().xp;
        let mut ev = vec![];
        crate::wild::levels::share_xp(&mut s, id, 100, 30, 1, &mut rng, &mut ev);
        let with = s.mon(id).unwrap().xp - mid;
        assert_eq!(with, plain + (plain as f64 * 0.25).round() as u64, "an Epic Lucky Bell: +25% ({plain} -> {with})");
        let e = ev.iter().find(|e| e["t"] == "xp").expect("an xp event");
        assert_eq!(e["bonus"].as_u64(), Some(with - plain));
        assert!(e["text"].as_str().unwrap().contains("Lucky Bell"), "{e}");
    }
}
