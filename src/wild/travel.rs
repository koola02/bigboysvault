//! Where the trainer is (release 18j: checked by the server) and travel with Pokémon (release 18g: Fly, Dig, riding). (Split out of src/wild.rs in release 18l; nothing in it changed.)

use super::*;

// ---------------------------------------------------------------- where the trainer is (release 18j)
//
// The game's browser tells the server where the trainer walks; the server checks it (the owner's first rule: "no
// cheating from the browser"). On one map, no faster than running allows (with room for a slow connection); to another
// map only through the doorways that join them; any jump right after Fly, Dig, the house tunnel or the way out.

/// The maps joined by doorways and paths.
pub(crate) const MAP_LINKS: [(&str, &str); 56] = [("voltaris", "lrt_west"), ("voltaris", "lrt_central"), ("voltaris", "lrt_bay"), ("lrt_train", "lrt_west"), ("lrt_train", "lrt_central"), ("lrt_train", "lrt_bay"), ("emberfall", "training_ember"), ("azure", "training_azure"), ("frostveil", "training_frost"), ("duskmire", "training_mire"), ("solstice", "training_sun"), ("celestial", "training_halo"), ("solstice", "tools_sun"), ("celestial", "tools_halo"), ("solstice", "moon_pyramid"), ("solstice", "star_pyramid"), ("solstice", "buried_city"), ("celestial", "sky_palace"), ("celestial", "seraph_halls"), ("solstice", "celestial"), ("voltaris", "solstice"), ("solstice", "solstice_ruins"), ("frostveil", "gym_frost"), ("frostveil", "arena_frost"), ("frostveil", "tools_frost"), ("duskmire", "gym_mire"), ("duskmire", "arena_mire"), ("duskmire", "tools_mire"), ("voltaris", "gym_volt"), ("voltaris", "arena_volt"), ("voltaris", "tools_volt"), ("voltaris", "genesis_lab"), ("valley", "voltaris"), ("voltaris", "training_volt"), ("voltaris", "underline"), ("frostveil", "duskmire"), ("duskmire", "mirebarrow"), ("frostveil", "cable_snowcrest"), ("frostveil", "cable_summit"), ("emberfall", "frostveil"), ("frostveil", "rimefang"), ("valley", "rocket_keep"), ("valley", "arena_valley"), ("emberfall", "arena_ember"), ("azure", "arena_azure"), ("valley", "gym_valley"), ("emberfall", "gym_ember"), ("azure", "gym_azure"), ("valley", "training"), ("valley", "cave"), ("valley", "azure"), ("cave", "emberfall"), ("emberfall", "obsidian"), ("valley", "tools_valley"), ("emberfall", "tools_ember"), ("azure", "tools_azure")];
pub const MAPS: [&str; 55] = ["lrt_west", "lrt_central", "lrt_bay", "lrt_train", "training_ember", "training_azure", "training_frost", "training_mire", "training_sun", "training_halo", "tools_sun", "tools_halo", "moon_pyramid", "star_pyramid", "buried_city", "sky_palace", "seraph_halls", "celestial", "solstice", "solstice_ruins", "training_volt", "gym_frost", "arena_frost", "tools_frost", "gym_mire", "arena_mire", "tools_mire", "gym_volt", "arena_volt", "tools_volt", "genesis_lab", "voltaris", "underline", "duskmire", "mirebarrow", "cable_snowcrest", "cable_summit", "frostveil", "rimefang", "rocket_keep", "arena_valley", "arena_ember", "arena_azure", "gym_valley", "gym_ember", "gym_azure", "valley", "cave", "training", "emberfall", "obsidian", "azure", "tools_valley", "tools_ember", "tools_azure"];
/// The region a map belongs to.
pub fn map_region(map: &str) -> Option<usize> {
    match map {
        "valley" | "cave" | "training" | "tools_valley" | "gym_valley" | "arena_valley" | "rocket_keep" => Some(0),
        "emberfall" | "obsidian" | "training_ember" | "tools_ember" | "gym_ember" | "arena_ember" => Some(1),
        "azure" | "training_azure" | "tools_azure" | "gym_azure" | "arena_azure" => Some(2),
        "frostveil" | "training_frost" | "rimefang" | "cable_snowcrest" | "cable_summit" | "gym_frost" | "arena_frost" | "tools_frost" => Some(3),
        "duskmire" | "training_mire" | "mirebarrow" | "gym_mire" | "arena_mire" | "tools_mire" => Some(4),
        "training_volt" => Some(5), // release 24c
        "solstice" | "training_sun" | "tools_sun" | "solstice_ruins" | "moon_pyramid" | "star_pyramid" | "buried_city" => Some(6), // release 26b: Region 7, the Solstice Desert (release 29c: its pyramids and the Buried City)
        "celestial" | "training_halo" | "tools_halo" | "sky_palace" | "seraph_halls" => Some(7), // release 26c: Region 8, the Celestial Highlands (release 29c: its halls)
        "voltaris" | "underline" | "gym_volt" | "arena_volt" | "tools_volt" | "genesis_lab" | "lrt_west" | "lrt_central" | "lrt_bay" | "lrt_train" => Some(5), // (release 40: the LRT)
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
pub const TOWNS: [(&str, &str, usize, &str, i32, i32); 13] = [
    // release 39: every town on the one plan; each lands by its Poké Center door
    ("village", "Pinewood Village", 0, "valley", 121, 134),
    ("cinderpeak", "Cinderpeak Town", 1, "emberfall", 42, 38),
    ("emberfall", "Emberfall Village", 1, "emberfall", 34, 16),
    ("azureport", "Azureport City", 2, "azure", 33, 97),
    ("seabreeze", "Seabreeze Village", 2, "azure", 13, 131),
    ("snowcrest", "Snowcrest Town", 3, "frostveil", 109, 130),
    ("pinehollow", "Pinehollow Village", 3, "frostveil", 30, 74),
    ("hoshiyuki", "Hoshiyuki Village", 3, "frostveil", 98, 25),
    ("murkhollow", "Murkhollow Town", 4, "duskmire", 80, 67),
    ("bogwater", "Bogwater Village", 4, "duskmire", 21, 25),
    ("voltaris", "Voltaris City", 5, "voltaris", 17, 50), // (release 45: the city square, B1)
    ("sunspire", "Sunspire City", 6, "solstice", 110, 30), // (release 29e: the city rebuilt; its square by the Poké Center)
    ("haloreach", "Haloreach", 7, "celestial", 94, 122),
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
    // Release 28e: a Mega whose own Pokémon flies still has its wings (Mega Charizard X).
    let base_flies = !m.data().mega.is_empty() && species(&m.data().mega).is_some_and(|b| b.types.iter().any(|x| x == "flying"));
    if (is("flying") || base_flies) && carry {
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
pub(crate) fn town_open(save: &Save, town: &str) -> bool {
    save.visited.iter().any(|v| v == town) && area(town).is_none_or(|a| a.unlock <= save.level() || save.pass)
}
pub(crate) fn skilled<'a>(save: &'a Save, mon: u64, skill: &str) -> Result<&'a Mon, String> {
    if save.level() < TRAVEL_TRAINER_LEVEL {
        return Err(format!("Travelling with Pokémon opens at Trainer Level {TRAVEL_TRAINER_LEVEL}. You're Trainer Level {}.", save.level()));
    }
    if !save.party.contains(&mon) {
        return Err("Choose a Pokémon from your team.".into());
    }
    let m = save.mon(mon).ok_or("Choose a Pokémon from your team.")?;
    // Release 20b (the owner: "you can only use the fly and swim with your pokemon if that pokemon is your buddy").
    if matches!(skill, "fly" | "surf") && save.buddy != mon {
        return Err(format!("Only your Buddy can {} you. Make {} your Buddy first.", if skill == "fly" { "fly" } else { "carry" }, m.call()));
    }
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
    // Release 20b: "fly" too, the trainer on the Buddy's back, steering it round the map (static/wild.js `takeOff`).
    if !matches!(kind, "surf" | "lava" | "fly") {
        return Err("Ride across what?".into());
    }
    if kind == "fly" && save.battle.is_some() {
        return Err("Finish the battle first.".into());
    }
    let name = skilled(save, mon, kind)?.call().to_string();
    save.riding = format!("{kind}:{mon}");
    save.pending = None;
    let how = match kind { "surf" => " across the water", "lava" => " over the lava", _ => " up into the sky" };
    Ok(vec![json!({ "t": "ride", "kind": kind, "mon": mon, "text": format!("{name} is carrying you{how}!") })])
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
