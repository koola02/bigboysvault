//! Things to break (release 19c; the owner, 23 Nov 2026: "make destructibles, with tools that can be used like an
//! attack of a pokemon, an actual tool that can be bought from the market").
//!
//! Brambles, cracked boulders, ice blocks and driftwood crates stand in the world (beside the roads, each with a little
//! something inside once a day) and in the gyms (in the way). Each breaks to a Pokémon on the team that knows a fitting
//! attack, or to a tool from the Pokémart (one use each). The server checks the trainer stands by it and what breaks
//! it; a broken one stays broken while the trainer is on its map, and comes back two hours later once they've left.

use super::*;

/// A kind: (key, name, the tool that breaks it, the move types that do).
pub const BREAK_KINDS: [(&str, &str, &str, &[&str]); 4] = [
    ("bramble", "Thorny Bramble", "bramble-shears", &["grass", "bug", "steel", "fire", "dark"]),
    ("boulder", "Cracked Boulder", "rock-hammer", &["fighting", "rock", "ground", "steel"]),
    ("ice", "Ice Block", "ice-pick", &["fire", "fighting", "rock", "steel"]),
    ("crate", "Driftwood Crate", "pry-bar", &["fighting", "normal", "water", "rock"]),
];
/// How long a broken one stays gone once the trainer has left its map.
pub const BREAK_RESPAWN: i64 = 2 * 3600;

/// One thing to break: its id, map, tile, kind, and whether it holds a find (world ones do; gym ones don't).
pub struct Breakable {
    pub id: &'static str,
    pub map: &'static str,
    pub x: i32,
    pub y: i32,
    pub kind: &'static str,
    pub loot: bool,
}
const fn b(id: &'static str, map: &'static str, x: i32, y: i32, kind: &'static str) -> Breakable {
    Breakable { id, map, x, y, kind, loot: true }
}
/// The world's (beside a road in most wild places; picked so one tile can never cut a path) and the gyms' (release
/// 19d adds those).
pub static BREAKABLES: LazyLock<Vec<Breakable>> = LazyLock::new(|| {
    let mut v = vec![
        b("valley_creek", "valley", 25, 115, "crate"),
        b("valley_forest", "valley", 132, 25, "bramble"),
        b("valley_lake", "valley", 54, 70, "crate"),
        b("valley_meadow", "valley", 124, 78, "bramble"),
        b("valley_orchard", "valley", 68, 120, "bramble"),
        b("valley_ridge", "valley", 66, 46, "boulder"),
        b("emberfall_ash_steppe", "emberfall", 168, 38, "boulder"),
        b("emberfall_charred_woods", "emberfall", 13, 94, "bramble"),
        b("emberfall_ember_springs", "emberfall", 169, 106, "boulder"),
        b("emberfall_magma_pass", "emberfall", 58, 84, "boulder"),
        b("emberfall_solstice", "emberfall", 82, 18, "boulder"),
        b("azure_crystal_reef", "azure", 127, 118, "crate"),
        b("azure_dunes", "azure", 83, 55, "crate"),
        b("azure_moonlit", "azure", 137, 127, "bramble"),
        b("azure_palm_jungle", "azure", 123, 34, "bramble"),
        b("azure_tide_pools", "azure", 180, 98, "boulder"),
        b("azure_wailmer_bay", "azure", 96, 86, "crate"),
    ];
    v.extend(gym_breakables());
    v
});
pub fn breakable(id: &str) -> Option<&'static Breakable> {
    BREAKABLES.iter().find(|x| x.id == id)
}
fn kind_of(kind: &str) -> &'static (&'static str, &'static str, &'static str, &'static [&'static str]) {
    BREAK_KINDS.iter().find(|k| k.0 == kind).unwrap_or(&BREAK_KINDS[0])
}
/// Broken right now (for this trainer).
pub fn is_broken(save: &Save, x: &Breakable, now: i64) -> bool {
    save.broken.get(x.id).is_some_and(|t| now - t < BREAK_RESPAWN || save.map == x.map)
}
/// The best move a Pokémon has for breaking this kind: (move name, its type, its power).
pub fn breaker_move(m: &Mon, kind: &str) -> Option<(String, String, u32)> {
    let k = kind_of(kind);
    m.moves.iter().filter_map(|(key, _)| mv(key)).filter(|d| d.power > 0 && k.3.contains(&d.kind.as_str())).max_by_key(|d| d.power).map(|d| (d.name.clone(), d.kind.clone(), d.power))
}
/// Break one: with a Pokémon on the team (`mon`) or a tool from the bag (`tool`).
pub fn break_it(save: &mut Save, id: &str, mon: u64, tool: &str, now: i64, rng: &mut Rng) -> Out {
    if save.battle.is_some() {
        return Err("Finish the battle first.".into());
    }
    let x = breakable(id).ok_or("There's nothing here to break.")?;
    if save.map != x.map || (save.x - x.x).abs() + (save.y - x.y).abs() > 2 {
        return Err("Walk up to it first.".into());
    }
    if is_broken(save, x, now) {
        return Err("It's already broken.".into());
    }
    let k = kind_of(x.kind);
    let (text, ty) = if !tool.is_empty() {
        if tool != k.2 {
            return Err(format!("That won't break a {}.", k.1));
        }
        if save.items.get(tool).copied().unwrap_or(0) == 0 {
            return Err(format!("You have no {} left. The Pokémart sells them.", item_name(tool)));
        }
        if let Some(c) = save.items.get_mut(tool) {
            *c -= 1;
        }
        let left = save.items.get(tool).copied().unwrap_or(0);
        (format!("You used the {}! The {} broke apart. ({left} use{} left)", item_name(tool), k.1, if left == 1 { "" } else { "s" }), k.3[0].to_string())
    } else {
        let m = save.mon(mon).filter(|_| save.party.contains(&mon)).ok_or("Choose a Pokémon from your team.")?;
        if m.fainted() {
            return Err(format!("{} has fainted.", m.call()));
        }
        let (name, ty, _) = breaker_move(m, x.kind).ok_or_else(|| format!("{} knows no move that could break a {}.", m.call(), k.1))?;
        (format!("{} used {name}! The {} broke apart.", m.call(), k.1), ty)
    };
    save.broken.insert(x.id.to_string(), now);
    let mut ev = vec![json!({ "t": "break", "id": x.id, "kind": x.kind, "type": ty, "text": text })];
    // Once a day, a find inside (world ones only).
    let day = now.div_euclid(86_400);
    if x.loot && save.loot_day.get(x.id) != Some(&day) {
        save.loot_day.insert(x.id.to_string(), day);
        let coins = u64::from(rng.range(120, 320));
        save.money += coins;
        ev.push(json!({ "t": "coins", "n": coins, "text": format!("You found {coins} coins inside.") }));
        if rng.below(10) < 3 {
            let pool = ["potion", "super-potion", "great-ball", "antidote", "paralyze-heal", "revive", "ultra-ball", "elixir"];
            let it = pool[rng.below(pool.len() as u32) as usize];
            *save.items.entry(it.to_string()).or_insert(0) += 1;
            ev.push(json!({ "t": "found", "item": it, "text": format!("There was a {} too!", item_name(it)) }));
        }
    }
    Ok(ev)
}
fn item_name(key: &str) -> String {
    ITEMS.iter().find(|i| i.0 == key).map(|i| i.1.to_string()).or_else(|| RARE_ITEMS.iter().find(|i| i.0 == key).map(|i| i.1.to_string())).unwrap_or_else(|| key.replace('-', " "))
}
/// The ones broken now, for the game screen.
pub fn broken_view(save: &Save, now: i64) -> Vec<&'static str> {
    BREAKABLES.iter().filter(|x| is_broken(save, x, now)).map(|x| x.id).collect()
}
/// The kinds and where everything stands (for the game's data).
pub fn break_catalog() -> Value {
    json!({
        "kinds": BREAK_KINDS.iter().map(|k| json!({ "key": k.0, "name": k.1, "tool": k.2, "types": k.3 })).collect::<Vec<_>>(),
        "list": BREAKABLES.iter().map(|x| json!({ "id": x.id, "map": x.map, "x": x.x, "y": x.y, "kind": x.kind })).collect::<Vec<_>>(),
    })
}
/// The gyms' (release 19d).
fn gym_breakables() -> Vec<Breakable> {
    vec![]
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn things_break_to_a_fitting_move_or_tool_and_come_back_later() {
        let mut rng = Rng::seeded(71);
        let mut s = Save { map: "valley".into(), x: 66, y: 47, ..Save::default() };
        let mut m = Mon::new("machop", 20, false, &mut rng);
        m.moves = vec![("karate-chop".into(), 25), ("leer".into(), 30)];
        let (id, _) = s.add_mon(m);
        s.party = vec![id];
        assert!(break_it(&mut s, "valley_forest", id, "", 1000, &mut rng).unwrap_err().contains("Walk up"));
        let ev = break_it(&mut s, "valley_ridge", id, "", 1000, &mut rng).unwrap();
        assert!(ev[0]["text"].as_str().unwrap().contains("Karate Chop"), "{ev:?}");
        assert!(ev.iter().any(|e| e["t"] == "coins"), "a find inside, once a day");
        assert!(break_it(&mut s, "valley_ridge", id, "", 1001, &mut rng).unwrap_err().contains("already"));
        // It stays broken while the trainer is on the map; back two hours after they've left.
        assert!(is_broken(&s, breakable("valley_ridge").unwrap(), 1000 + BREAK_RESPAWN + 5));
        s.map = "cave".into();
        assert!(!is_broken(&s, breakable("valley_ridge").unwrap(), 1000 + BREAK_RESPAWN + 5));
        // A Machop can't cut a bramble; shears can, one use each.
        s.map = "valley".into();
        s.x = 68;
        s.y = 121;
        assert!(break_it(&mut s, "valley_orchard", id, "", 2000, &mut rng).unwrap_err().contains("knows no move"));
        assert!(break_it(&mut s, "valley_orchard", 0, "rock-hammer", 2000, &mut rng).unwrap_err().contains("won't break"));
        s.items.insert("bramble-shears".into(), 1);
        break_it(&mut s, "valley_orchard", 0, "bramble-shears", 2000, &mut rng).unwrap();
        assert_eq!(s.items["bramble-shears"], 0);
    }
}
