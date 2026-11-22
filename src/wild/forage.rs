//! What the Buddy finds (release 10l). (Split out of src/wild.rs in release 18l; nothing in it changed.)

use super::*;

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
pub(crate) static ITEM_RARITY: LazyLock<std::sync::RwLock<[u32; 6]>> = LazyLock::new(|| std::sync::RwLock::new(ITEM_TIERS.map(|t| t.2)));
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
pub(crate) fn load_item_rarity(c: &Connection) -> rusqlite::Result<()> {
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
pub(crate) fn healing(key: &str) -> bool {
    matches!(key, "potion" | "super-potion" | "hyper-potion" | "full-heal" | "full-restore" | "revive" | "max-potion" | "max-revive" | "antidote" | "paralyze-heal" | "burn-heal" | "ice-heal" | "awakening" | "elixir" | "max-elixir")
}
pub(crate) fn stone(key: &str) -> bool {
    key.ends_with("-stone")
}

/// What one find is: (item key or "coins", how many, rarity index), for this Buddy.
pub(crate) fn roll_find(buddy: &Mon, rng: &mut Rng) -> (String, u64, usize) {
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
        set_buddy(&mut s, id, 0).unwrap();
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
