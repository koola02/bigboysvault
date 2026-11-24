//! The knowledge base (release 18m; the owner, 22 Nov 2026: "add a knowledge base for each pokemons rarity, encounter,
//! capture rates, level of encounters, etc. only accesible from the menu of admins"). For each Pokémon: its rarity and
//! its shiny rarity, the lowest level it can be met at, every place it lives with how often it is met there (plain and
//! shiny) and at what levels, and the chance each ball catches it. Plus the tables the game plays by.
//!
//! The encounter numbers are not worked out on paper: the game's own encounter roll is run many times for every place
//! (by day and by night, with today's rarity chances), so they are what players meet. A place's numbers are for the
//! place itself; on some ground the game also mixes in the region's earlier places of that ground (release 16a).

use super::*;

/// Rolls a place: by day and by night each.
const ROLLS: u32 = 3000;
/// Share of the game's day that is night (20:00 to 05:00).
const NIGHT_SHARE: f64 = 9.0 / 24.0;

static CACHE: LazyLock<std::sync::Mutex<Option<(String, Value)>>> = LazyLock::new(|| std::sync::Mutex::new(None));

/// The catch chance of one throw at full HP or a quarter of it, without status or special balls (the game's formula:
/// `catch_chance`).
pub fn catch_preview(family: &str, tier: &str, level: u32, hp_part: f64) -> f64 {
    let p = base_catch(family, tier, hp_part) * level_catch(level);
    let p = if family == "poke" { p.min(base_catch("master", tier, hp_part) * level_catch(level)) } else { p };
    let p = if matches!(tier, "ultra_rare" | "legendary" | "shiny_legendary" | "divine" | "special") { p.min(0.99) } else { p };
    p.clamp(0.0, 1.0)
}

#[derive(Default)]
struct Seen {
    plain: f64,
    shiny: f64,
    lo: u32,
    hi: u32,
    day: bool,
    night: bool,
}

/// The whole knowledge base (kept until the rarity chances change).
pub fn knowledge() -> Value {
    let key = format!("{:?}|{}", rarity_chances(), tier_rev());
    if let Ok(c) = CACHE.lock() {
        if let Some((k, v)) = c.as_ref() {
            if *k == key {
                return v.clone();
            }
        }
    }
    let v = build();
    if let Ok(mut c) = CACHE.lock() {
        *c = Some((key, v.clone()));
    }
    v
}

fn build() -> Value {
    let mut rng = Rng::seeded(0x0CB0_11ED);
    // Per Pokémon: its places.
    let mut places: HashMap<String, Vec<Value>> = HashMap::new();
    let mut lowest_seen: HashMap<String, u32> = HashMap::new();
    for (ri, region) in DATA.regions.iter().enumerate() {
        for area in &region.areas {
            if area.wild.is_empty() {
                continue;
            }
            let mut seen: HashMap<String, Seen> = HashMap::new();
            for night in [false, true] {
                let share = if night { NIGHT_SHARE } else { 1.0 - NIGHT_SHARE };
                for _ in 0..ROLLS {
                    let Some((sp, shiny, lv, tier)) = roll_encounter_with(area, night, 1.0, &mut rng) else { continue };
                    let (sp, lv, _) = legal_wild(&sp, lv, shiny, tier, &mut rng);
                    let e = seen.entry(sp).or_insert(Seen { lo: u32::MAX, ..Seen::default() });
                    let w = share / f64::from(ROLLS);
                    if shiny { e.shiny += w } else { e.plain += w }
                    e.lo = e.lo.min(lv);
                    e.hi = e.hi.max(lv);
                    if night { e.night = true } else { e.day = true }
                }
            }
            for (sp, e) in seen {
                let low = lowest_seen.entry(sp.clone()).or_insert(u32::MAX);
                *low = (*low).min(e.lo);
                places.entry(sp).or_default().push(json!({
                    "area": area.id, "name": area.name, "region": ri, "secret": area.secret, "hidden": area.hidden, "unlock": area.unlock,
                    "chance": (e.plain * 10000.0).round() / 100.0, "shiny": (e.shiny * 1_000_000.0).round() / 10000.0,
                    "lv": [e.lo, e.hi], "time": if e.day && e.night { "" } else if e.night { "night" } else { "day" },
                }));
            }
        }
    }
    let balls = ["poke", "great", "ultra", "master"];
    // Release 23c: Megas are listed too, under their own names and rarity.
    let mut mons: Vec<Value> = DATA.species.iter().map(|(k, s)| {
        let tier = tier_key(&sp_tier(s));
        let stier = tier_key(&sp_shiny_tier(s));
        let lv = lowest_seen.get(k).copied().unwrap_or_else(|| min_level(k)).max(min_level(k));
        // (release 33a: the catch chances by its rarity before the new rarities: catching is as it was)
        let catch = |t: &str| balls.iter().map(|b| json!([(catch_preview(b, t, lv, 1.0) * 1000.0).round() / 10.0, (catch_preview(b, t, lv, 0.25) * 1000.0).round() / 10.0])).collect::<Vec<_>>();
        let mut pl = places.remove(k).unwrap_or_default();
        pl.sort_by(|a, b| b["chance"].as_f64().unwrap_or(0.0).total_cmp(&a["chance"].as_f64().unwrap_or(0.0)));
        json!({
            "key": k, "id": s.id, "num": if s.num > 0 { s.num } else { s.id }, "name": mega_name(s), "mega": !s.mega.is_empty(), "types": s.types, "gen": s.gen,
            "tier": tier, "shiny_tier": stier, "legend": s.legend, "myth": s.myth, "baby": s.baby, "from": s.from,
            "min_level": min_level(k), "catch_level": lv, "catch": catch(&catch_tier(k, false)), "shiny_catch": catch(&catch_tier(k, true)), "places": pl,
        })
    }).collect();
    mons.sort_by_key(|m| (m["num"].as_u64().unwrap_or(0), m["key"].as_str().unwrap_or("").to_string()));
    let chances = rarity_chances();
    let tiers: Vec<Value> = TIERS.iter().enumerate().map(|(i, (k, name, _))| {
        let range = |r: usize| { let (lo, hi) = rarity_range(k); json!([lo + if r > 0 { r as u32 } else { 0 }, hi + 3 * r as u32]) };
        json!({ "key": k, "name": name, "chance": f64::from(chances[i]) / 10.0,
            "levels": (0..DATA.regions.len()).map(range).collect::<Vec<_>>(),
            "catch_full": balls.iter().map(|b| (base_catch(b, k, 1.0) * 1000.0).round() / 10.0).collect::<Vec<_>>(),
            "catch_quarter": balls.iter().map(|b| (base_catch(b, k, 0.25) * 1000.0).round() / 10.0).collect::<Vec<_>>() })
    }).collect();
    let level_bands: Vec<Value> = [(1, 10), (11, 20), (21, 30), (31, 40), (41, 50), (51, 60), (61, 70), (71, 80), (81, 90), (91, 100)].iter().map(|(a, b)| json!({ "from": a, "to": b, "mult": level_catch(*a) })).collect();
    json!({
        "mons": mons, "tiers": tiers, "level_bands": level_bands, "shiny_rate": SHINY_RATE, "night_share": NIGHT_SHARE,
        "regions": DATA.regions.iter().map(|r| r.name.clone()).collect::<Vec<_>>(), "rolls": ROLLS * 2,
    })
}

/// The levels a rarity adds in the first region (`rarity_level`'s table).
fn rarity_range(tier: &str) -> (u32, u32) {
    match tier {
        "common" => (1, 3),
        "uncommon" => (3, 5),
        "rare" => (6, 10),
        "very_rare" => (8, 12),
        "ultra_rare" => (11, 15),
        "legendary" => (16, 20),
        "shiny_legendary" => (21, 30),
        _ => (31, 35),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_knowledge_base_has_every_pokemon_and_its_places() {
        let kb = knowledge();
        let mons = kb["mons"].as_array().unwrap();
        assert!(mons.len() > 100, "{}", mons.len());
        eprintln!("kb: {} kinds", mons.len());
        let pidgey = mons.iter().find(|m| m["key"] == "pidgey").unwrap();
        let places = pidgey["places"].as_array().unwrap();
        assert!(places.iter().any(|p| p["area"] == "meadow" && p["chance"].as_f64().unwrap() > 0.0), "{places:?}");
        let ray = mons.iter().find(|m| m["key"] == "rayquaza").unwrap();
        assert_eq!(ray["min_level"], 50);
        assert!(ray["places"].as_array().unwrap().iter().all(|p| p["lv"][0].as_u64().unwrap() >= 50), "never under 50: {ray}");
        assert_eq!(kb["tiers"].as_array().unwrap().len(), 7, "the owner's seven rarities");
        // The chances add up to 100%.
        for k in ["chance"] {
            let sum: f64 = kb["tiers"].as_array().unwrap().iter().map(|t| t[k].as_f64().unwrap()).sum();
            assert!((sum - 100.0).abs() < 0.5, "{k} adds up to {sum}");
        }
        // A master ball beats a Poké Ball on the same Pokémon.
        let c = &pidgey["catch"];
        assert!(c[3][0].as_f64().unwrap() >= c[0][0].as_f64().unwrap());
    }
}

#[cfg(test)]
mod save_guard_tests {
    use super::*;

    /// Release 18m: a save that can't be read fails the request instead of turning into a new game, and looking at it
    /// from a list shows a new one without breaking the list.
    #[test]
    fn an_unreadable_save_is_never_swapped_for_a_blank_one() {
        let c = Connection::open_in_memory().unwrap();
        c.execute_batch("CREATE TABLE wild_saves(member_id INTEGER PRIMARY KEY, data TEXT NOT NULL, caught INTEGER NOT NULL DEFAULT 0, level INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);").unwrap();
        c.execute("INSERT INTO wild_saves(member_id, data, created_at, updated_at) VALUES (7, '{\"look\":\"brock\",\"riding\":null}', 0, 0)", []).unwrap();
        assert!(load(&c, 7).is_err(), "unreadable: the request fails");
        assert_eq!(peek(&c, 7).unwrap().look, "", "only to look at: shown as new");
        assert!(load(&c, 8).is_ok(), "no save yet: a new game");
    }
}
