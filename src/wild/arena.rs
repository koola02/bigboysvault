//! The battle arenas (release 19e; the owner, 23 Nov 2026: "make battle arenas per region ... inside a town ... in
//! battle arenas, npcs can be challenged, there can be tournaments, daily tournaments, grand tournaments, more than 1
//! player can participate, with rewards").
//!
//! Each region has one, beside its gym: Greenfire Arena (Pinewood's Victory Row), Cinder Ring (Cinderpeak Town) and
//! Tidebreak Arena (Azureport City). In each:
//! - **The Ladder**: five challengers by rank (Novice, Adept, Veteran, Master, Paragon), beaten in order, once each
//!   for Arena Points (AP) and coins, then a rematch a game day.
//! - **The Daily Cup**: eight trainers, three rounds, a new field every real day (the same field for everyone, its
//!   teams as strong as the trainer's own). One run a day per arena; a loss ends it. The day's champions go on the
//!   arena's board for every player to see.
//! - **The AP Exchange**: Arena Points for Poké Tools too rare to buy (Very Rare, Ultra Rare, Epic, any kind).
//! - Other trainers in the arena can be challenged to a live battle, as anywhere (release 10h).
//! The Grand Tournament, for trainers with all three Hearth Marks, is release 19f.
//! Release 23a: Frostspire Arena (Snowcrest's Hearth Row), Wisplight Arena (Murkhollow Town) and the Voltage Dome
//! (downtown Voltaris), tiers 4 to 6.

use super::*;

pub struct Arena {
    pub id: &'static str,
    pub map: &'static str,
    pub name: &'static str,
    /// 1, 2, 3: rewards grow with the region.
    pub tier: u64,
    pub ladder: [&'static str; 5],
}
pub const ARENAS: [Arena; 6] = [
    Arena { id: "greenfire", map: "arena_valley", name: "Greenfire Arena", tier: 1, ladder: ["gf_novice", "gf_adept", "gf_veteran", "gf_master", "gf_paragon"] },
    Arena { id: "cinderring", map: "arena_ember", name: "Cinder Ring", tier: 2, ladder: ["cr_novice", "cr_adept", "cr_veteran", "cr_master", "cr_paragon"] },
    Arena { id: "tidebreak", map: "arena_azure", name: "Tidebreak Arena", tier: 3, ladder: ["tb_novice", "tb_adept", "tb_veteran", "tb_master", "tb_paragon"] },
    Arena { id: "frostspire", map: "arena_frost", name: "Frostspire Arena", tier: 4, ladder: ["fs_novice", "fs_adept", "fs_veteran", "fs_master", "fs_paragon"] },
    Arena { id: "wisplight", map: "arena_mire", name: "Wisplight Arena", tier: 5, ladder: ["wl_novice", "wl_adept", "wl_veteran", "wl_master", "wl_paragon"] },
    Arena { id: "voltdome", map: "arena_volt", name: "Voltage Dome", tier: 6, ladder: ["vd_novice", "vd_adept", "vd_veteran", "vd_master", "vd_paragon"] },
];
pub const LADDER_RANKS: [&str; 5] = ["Novice", "Adept", "Veteran", "Master", "Paragon"];
/// The ladders' challengers (the same trainer battles as the gyms').
pub const ARENA_LADDER: [Blocker; 30] = [
    Blocker { id: "gf_novice", name: "Novice Pell", secret: "", mon: "pidgeotto", level: 18, team: &[("rattata", 16)], before: "First rung of the Greenfire Ladder! Everyone starts here. Even the Paragons did.", after: "You'll climb fast. Adept Wren is next." },
    Blocker { id: "gf_adept", name: "Adept Wren", secret: "", mon: "raticate", level: 22, team: &[("butterfree", 20), ("pikachu", 20)], before: "Adepts fight with their heads, not just their fists. Ready to think?", after: "Clever. Veteran Moss won't make it so easy." },
    Blocker { id: "gf_veteran", name: "Veteran Moss", secret: "", mon: "fearow", level: 26, team: &[("gloom", 24), ("nidorino", 24)], before: "I've been on this ladder since before Victory Row had a name. Show me something new.", after: "Something new indeed. Master Juniper's watching you now." },
    Blocker { id: "gf_master", name: "Master Juniper", secret: "", mon: "dodrio", level: 31, team: &[("persian", 29), ("ivysaur", 29), ("beedrill", 29)], before: "A Master doesn't lose to luck. Only to someone better. Which are you?", after: "Better. The Paragon will see you now." },
    Blocker { id: "gf_paragon", name: "Paragon Sorrel", secret: "", mon: "venusaur", level: 36, team: &[("pidgeot", 36), ("raichu", 34), ("butterfree", 34)], before: "The Paragon of Greenfire. Beat me and the valley will tell your story.", after: "The valley will tell it well. Come back and keep me sharp." },
    Blocker { id: "cr_novice", name: "Novice Coal", secret: "", mon: "ponyta", level: 34, team: &[("geodude", 32)], before: "Welcome to the Cinder Ring! It's hot down here. Hope you can stand it.", after: "You can. Adept Flint is up next." },
    Blocker { id: "cr_adept", name: "Adept Flint", secret: "", mon: "machoke", level: 38, team: &[("growlithe", 36), ("onix", 36)], before: "Struck flint makes sparks. Let's make some.", after: "Bright sparks. Veteran Ember is waiting." },
    Blocker { id: "cr_veteran", name: "Veteran Ember", secret: "", mon: "rapidash", level: 42, team: &[("graveler", 40), ("sandslash", 40)], before: "The Ring remembers every champion. Want to be one of them?", after: "It'll remember you. Master Basalt next." },
    Blocker { id: "cr_master", name: "Master Basalt", secret: "", mon: "golem", level: 46, team: &[("magmar", 44), ("marowak", 44), ("hitmonlee", 44)], before: "Basalt cools slow and breaks hard. So do I.", after: "Broken. The Paragon awaits you." },
    Blocker { id: "cr_paragon", name: "Paragon Ignis", secret: "", mon: "charizard", level: 50, team: &[("rhydon", 48), ("ninetales", 48), ("primeape", 48)], before: "Paragon of the Cinder Ring. My fire's burned through every challenger this year. You're next.", after: "Not you, it seems. Come back and burn brighter." },
    Blocker { id: "tb_novice", name: "Novice Marlo", secret: "", mon: "seadra", level: 48, team: &[("golduck", 46)], before: "Tidebreak's first rung! The tide's coming in. Are you?", after: "Riding high. Adept Isla's next." },
    Blocker { id: "tb_adept", name: "Adept Isla", secret: "", mon: "electabuzz", level: 52, team: &[("starmie", 50), ("seaking", 50)], before: "Water and lightning. Pick your poison!", after: "You picked well. Veteran Fen won't be so kind." },
    Blocker { id: "tb_veteran", name: "Veteran Fen", secret: "", mon: "slowbro", level: 56, team: &[("jynx", 54), ("dewgong", 54)], before: "Slow and steady wins the tide. Let's see.", after: "Faster and steadier. Master Caspian next." },
    Blocker { id: "tb_master", name: "Master Caspian", secret: "", mon: "lapras", level: 60, team: &[("raichu", 58), ("cloyster", 58), ("tentacruel", 58)], before: "I've sailed every sea on this coast. None of them beat me. Will you?", after: "A new sea, then. The Paragon is yours to face." },
    Blocker { id: "tb_paragon", name: "Paragon Maris", secret: "", mon: "blastoise", level: 65, team: &[("gyarados", 62), ("jolteon", 62), ("starmie", 62), ("lapras", 62)], before: "Paragon of Tidebreak. The tide turns for no one. Turn it, if you can.", after: "You turned it. Come back; I'll be turning it back." },
    Blocker { id: "fs_novice", name: "Novice Tove", secret: "", mon: "bewear", level: 56, team: &[("komala", 54)], before: "First rung of the Frostspire! Everybody slips on the ice at first. Let's see if you do.", after: "No slipping at all. Adept Kalle is next." },
    Blocker { id: "fs_adept", name: "Adept Kalle", secret: "", mon: "toxapex", level: 60, team: &[("lycanroc", 58), ("ribombee", 58)], before: "Up here we say: dress warm and battle smart. I only did one of those today.", after: "Smart enough to beat me. Veteran Inga won't go easy." },
    Blocker { id: "fs_veteran", name: "Veteran Inga", secret: "", mon: "golisopod", level: 64, team: &[("mudsdale", 62), ("salazzle", 62)], before: "Twenty winters on this ladder. I don't feel the cold any more. Do you?", after: "You don't either. Master Halvard is watching." },
    Blocker { id: "fs_master", name: "Master Halvard", secret: "", mon: "dragapult", level: 68, team: &[("tsareena", 66), ("toucannon", 66), ("vikavolt", 66)], before: "A blizzard doesn't stop for anyone. Neither do I.", after: "The storm passed. The Paragon will see you now." },
    Blocker { id: "fs_paragon", name: "Paragon Liv", secret: "", mon: "cinderace", level: 74, team: &[("decidueye", 72), ("inteleon", 72), ("grimmsnarl", 72)], before: "Paragon of the Frostspire. The view from the top is cold and lonely. Come and take it from me.", after: "It's yours. Keep it warm for me; I'll be back for it." },
    Blocker { id: "wl_novice", name: "Novice Pip", secret: "", mon: "lokix", level: 68, team: &[("dachsbun", 66)], before: "W-welcome to Wisplight Arena! The lights in here move on their own. That's normal. I think.", after: "You weren't scared at all! Adept Rue is next." },
    Blocker { id: "wl_adept", name: "Adept Rue", secret: "", mon: "pawmot", level: 72, team: &[("bellibolt", 70), ("tinkaton", 70)], before: "In the fog you battle by ear. Listen closely!", after: "You heard every move coming. Veteran Corin is next." },
    Blocker { id: "wl_veteran", name: "Veteran Corin", secret: "", mon: "garganacl", level: 76, team: &[("revavroom", 74), ("orthworm", 74)], before: "Salt keeps the marsh from swallowing this arena. And me from losing. Usually.", after: "Not usually enough. Master Thessaly is waiting." },
    Blocker { id: "wl_master", name: "Master Thessaly", secret: "", mon: "annihilape", level: 80, team: &[("kilowattrel", 78), ("dondozo", 78), ("espathra", 78)], before: "The will-o'-wisps gather to watch the good battles. Let's give them one.", after: "They're all watching you now. The Paragon is next." },
    Blocker { id: "wl_paragon", name: "Paragon Noctis", secret: "", mon: "baxcalibur", level: 86, team: &[("meowscarada", 84), ("skeledirge", 84), ("quaquaval", 84)], before: "Paragon of Wisplight. In the marsh, the last light standing wins. Mine has never gone out.", after: "Until tonight. Come back and keep my light burning." },
    Blocker { id: "vd_novice", name: "Novice Jax", secret: "", mon: "electabuzz", level: 80, team: &[("magneton", 78)], before: "Welcome to the Voltage Dome! Everything here is wired: the lights, the seats, me!", after: "Power cut! Adept Nova is next." },
    Blocker { id: "vd_adept", name: "Adept Nova", secret: "", mon: "starmie", level: 84, team: &[("porygon2", 82), ("lanturn", 82)], before: "I ran a thousand battles on my laptop last night. You lose in nine hundred of them.", after: "Must have been one of the other hundred. Veteran Brix next." },
    Blocker { id: "vd_veteran", name: "Veteran Brix", secret: "", mon: "aggron", level: 88, team: &[("skarmory", 86), ("forretress", 86)], before: "Steel and concrete. That's what this city is made of. That's what I'm made of.", after: "Cracked my concrete. Master Celeste is up next." },
    Blocker { id: "vd_master", name: "Master Celeste", secret: "", mon: "gardevoir", level: 92, team: &[("alakazam", 90), ("espeon", 90), ("manectric", 90)], before: "I can see three moves ahead. Can you see four?", after: "You saw five. The Paragon waits at the top." },
    Blocker { id: "vd_paragon", name: "Paragon Zane", secret: "", mon: "dragonite", level: 98, team: &[("metagross", 96), ("snorlax", 96), ("raichu", 96), ("salamence", 96)], before: "Paragon of the Voltage Dome, top of the last ladder. Beat me, and there's nowhere higher to climb.", after: "Nowhere higher... except a rematch. Come back any day." },
];
pub fn arena(id: &str) -> Option<&'static Arena> {
    ARENAS.iter().find(|a| a.id == id)
}
pub fn arena_of(trainer: &str) -> Option<(&'static Arena, usize)> {
    ARENAS.iter().find_map(|a| a.ladder.iter().position(|x| *x == trainer).map(|i| (a, i)))
}
/// Before a ladder battle: in the arena, and the rung below beaten.
pub fn arena_ready(save: &Save, trainer: &str) -> Result<(), String> {
    let Some((a, i)) = arena_of(trainer) else { return Ok(()) };
    if save.map != a.map {
        return Err(format!("That battle happens in the {}.", a.name));
    }
    if i > 0 && !save.beaten.contains(a.ladder[i - 1]) {
        return Err(format!("Climb the ladder in order: beat the {} first.", LADDER_RANKS[i - 1]));
    }
    Ok(())
}
/// After a ladder win (`first`: the first time).
pub fn arena_reward(save: &mut Save, trainer: &str, first: bool, ev: &mut Vec<Value>) {
    let Some((a, i)) = arena_of(trainer) else { return };
    let ap = [10, 15, 20, 30, 50][i] * a.tier / if first { 1 } else { 3 };
    let coins = 200 * (i as u64 + 1) * a.tier / if first { 1 } else { 3 };
    save.ap += ap;
    save.money += coins;
    ev.push(json!({ "t": "ap", "n": ap, "text": format!("+{ap} Arena Points.") }));
    ev.push(json!({ "t": "coins", "n": coins, "text": format!("You got {coins} coins.") }));
}

/// The AP Exchange's prices (Very Rare, Ultra Rare, Epic tools of any kind).
pub const AP_PRICES: [u64; 3] = [300, 800, 2_000];
pub fn ap_buy(save: &mut Save, key: &str) -> Out {
    if !ARENAS.iter().any(|a| a.map == save.map) {
        return Err("The AP Exchange is in the battle arenas.".into());
    }
    let (_, tier) = tool_of(key).ok_or("There's no such tool.")?;
    if tier < 3 {
        return Err("The Poké Tool Shops sell that tier for coins.".into());
    }
    let price = AP_PRICES[tier - 3];
    if save.ap < price {
        return Err(format!("That costs {price} Arena Points, and you have {}.", save.ap));
    }
    save.ap -= price;
    *save.tools.entry(key.to_string()).or_insert(0) += 1;
    Ok(vec![json!({ "t": "text", "text": format!("You got a {} for {price} Arena Points.", tool_name(key)) })])
}

// ---------------------------------------------------------------- the Daily Cup

/// A trainer's run in today's cup at one arena.
#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct CupRun {
    pub day: i64,
    /// Rounds won (3: champion).
    pub won: u32,
    pub out: bool,
}
const CUP_NAMES: [&str; 24] = ["Rowan", "Tamsin", "Oberon", "Linnea", "Cassius", "Wilder", "Saffi", "Bram", "Odette", "Kestrel", "Ines", "Torvald", "Juno", "Perrin", "Maeve", "Anselm", "Briar", "Calla", "Dorian", "Elowen", "Fitz", "Greer", "Hollis", "Ivo"];
const CUP_CLASSES: [&str; 6] = ["Ace Trainer", "Ranger", "Duelist", "Strategist", "Wanderer", "Champion Hopeful"];
/// Today's three opponents at an arena: the same for everyone (seeded by the day and the arena), their Pokémon from the
/// arena's region, three each.
pub fn cup_field(a: &Arena, day: i64) -> Vec<(String, Vec<String>)> {
    let mut rng = Rng::seeded((day as u64).wrapping_mul(0x9E37_79B9).wrapping_add(a.tier * 7919));
    let region = (a.tier - 1) as usize;
    let mut pool: Vec<String> = DATA.regions.get(region).map(|r| r.areas.iter().filter(|x| !x.secret).flat_map(|x| x.wild.iter().map(|w| w.p.clone())).collect()).unwrap_or_default();
    pool.sort();
    pool.dedup();
    pool.retain(|k| species(k).is_some_and(|s| !s.legend && !s.myth && s.mega.is_empty()));
    (0..3)
        .map(|_| {
            let name = format!("{} {}", CUP_CLASSES[rng.below(CUP_CLASSES.len() as u32) as usize], CUP_NAMES[rng.below(CUP_NAMES.len() as u32) as usize]);
            let team = (0..3).map(|_| pool.get(rng.below(pool.len().max(1) as u32) as usize).cloned().unwrap_or_else(|| "rattata".into())).collect();
            (name, team)
        })
        .collect()
}
/// Battle today's next cup round (the teams as strong as the trainer's best, a little more each round).
pub fn cup_battle(save: &mut Save, arena_id: &str, mon: u64, now: i64, rng: &mut Rng) -> Out {
    if save.battle.is_some() {
        return Err("Finish the battle first.".into());
    }
    let a = arena(arena_id).ok_or("There's no such arena.")?;
    if save.map != a.map {
        return Err(format!("The Daily Cup is held in the {}.", a.name));
    }
    let day = now.div_euclid(86_400);
    let run = save.cup.get(a.id).filter(|r| r.day == day).cloned().unwrap_or(CupRun { day, ..CupRun::default() });
    if run.out {
        return Err("You're out of today's cup. A new cup starts tomorrow!".into());
    }
    if run.won >= 3 {
        return Err("You won today's cup! A new cup starts tomorrow.".into());
    }
    let (name, kinds) = cup_field(a, day).swap_remove(run.won as usize);
    let top = save.party.iter().filter_map(|i| save.mon(*i)).map(|m| m.level).max().unwrap_or(5);
    let lv = (top + run.won).clamp(8, 100);
    let mut team: Vec<Mon> = kinds.iter().map(|k| { let (sp, l) = legal_trainer_mon(k, lv); Mon::new(&sp, l, false, rng) }).collect();
    let first = team.remove(0);
    let s = first.data();
    let tier = tier_key(&sp_tier(s)).to_string();
    let round = ["Quarterfinal", "Semifinal", "Final"][run.won as usize];
    save.cup.insert(a.id.to_string(), run.clone());
    let appear = json!({ "t": "appear", "sp": first.sp, "shiny": false, "tier": tier, "text": format!("{name} sent out {}!", s.name), "trainer": name, "team": 3 });
    let mut ev = start_special(save, first, a.id, &tier, mon, &format!("cup:{}", a.id), "", appear)?;
    ev.insert(0, json!({ "t": "text", "text": format!("The Daily Cup {round}: {name} wants to battle with 3 Pokémon!") }));
    if let Some(b) = save.battle.as_mut() {
        b.bench = team;
        b.opp = Some(Opponent { id: format!("cup:{}", a.id), name: name.clone(), title: name.clone(), the: name, ace: kinds[2].clone(), after: "Good battle! Good luck in the next round.".into(), kind: "cup".into() });
    }
    Ok(ev)
}
/// A cup round won: the next round, or the cup.
pub fn cup_won(save: &mut Save, arena_id: &str, now: i64, rng: &mut Rng, ev: &mut Vec<Value>) {
    let Some(a) = arena(arena_id) else { return };
    let day = now.div_euclid(86_400);
    let mut run = save.cup.get(a.id).filter(|r| r.day == day).cloned().unwrap_or(CupRun { day, ..CupRun::default() });
    run.won += 1;
    let ap = 10 * a.tier;
    save.ap += ap;
    ev.push(json!({ "t": "ap", "n": ap, "text": format!("+{ap} Arena Points.") }));
    if run.won >= 3 {
        let coins = 2_000 * a.tier;
        let bonus = 60 * a.tier;
        save.money += coins;
        save.ap += bonus;
        ev.push(json!({ "t": "badge", "key": "cup", "name": format!("{} Daily Cup Champion", a.name), "text": format!("You won today's Daily Cup at the {}!", a.name) }));
        ev.push(json!({ "t": "coins", "n": coins, "text": format!("You got {coins} coins.") }));
        ev.push(json!({ "t": "ap", "n": bonus, "text": format!("+{bonus} Arena Points.") }));
        // A Poké Tool: Rare most days, rarer at the bigger arenas.
        let roll = rng.below(100);
        let tier = match (a.tier, roll) {
            (1, 0..=79) | (2, 0..=49) | (3, 0..=29) => 2,
            (1, _) | (2, 50..=89) | (3, 30..=79) | (4, 0..=19) => 3,
            (2, _) | (3, 80..=94) | (4, 20..=89) | (5, 0..=79) | (6, 0..=69) => 4,
            _ => 5,
        };
        let kind = &TOOL_KINDS[rng.below(TOOL_KINDS.len() as u32) as usize];
        give_tool(save, &tool_key(kind.key, tier), ev);
        ev.push(json!({ "t": "cup_champion", "arena": a.id }));
    } else {
        let next = ["Quarterfinal", "Semifinal", "Final"][run.won as usize];
        ev.push(json!({ "t": "text", "text": format!("On to the {next}! Talk to the steward when you're ready.") }));
    }
    save.cup.insert(a.id.to_string(), run);
}
/// A cup round lost: out until tomorrow.
pub fn cup_lost(save: &mut Save, arena_id: &str, now: i64) {
    let day = now.div_euclid(86_400);
    let mut run = save.cup.get(arena_id).filter(|r| r.day == day).cloned().unwrap_or(CupRun { day, ..CupRun::default() });
    run.out = true;
    save.cup.insert(arena_id.to_string(), run);
}
/// The arenas as the game shows them: AP, today's run at each, today's field.
pub fn arenas_view(save: &Save, now: i64) -> Value {
    let day = now.div_euclid(86_400);
    json!({
        "ap": save.ap, "prices": AP_PRICES,
        "arenas": ARENAS.iter().map(|a| {
            let run = save.cup.get(a.id).filter(|r| r.day == day).cloned().unwrap_or_default();
            json!({ "id": a.id, "map": a.map, "name": a.name, "ladder": a.ladder, "cup": { "won": run.won, "out": run.out, "field": cup_field(a, day).iter().map(|(n, t)| json!({ "name": n, "team": t })).collect::<Vec<_>>() } })
        }).collect::<Vec<_>>(),
    })
}
/// Record a cup champion on the arena's board (shared by every player).
pub fn record_cup(c: &Connection, member: i64, name: &str, arena: &str, team: &[String], now: i64) -> rusqlite::Result<()> {
    c.execute_batch("CREATE TABLE IF NOT EXISTS wild_cup(day INTEGER NOT NULL, arena TEXT NOT NULL, member INTEGER NOT NULL, name TEXT NOT NULL, team TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(day, arena, member));")?;
    c.execute("INSERT OR IGNORE INTO wild_cup(day, arena, member, name, team, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)", rusqlite::params![now.div_euclid(86_400), arena, member, name, team.join(","), now])?;
    Ok(())
}
/// Today's champions at an arena, first first.
pub fn cup_board(c: &Connection, arena: &str, now: i64) -> rusqlite::Result<Vec<Value>> {
    c.execute_batch("CREATE TABLE IF NOT EXISTS wild_cup(day INTEGER NOT NULL, arena TEXT NOT NULL, member INTEGER NOT NULL, name TEXT NOT NULL, team TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(day, arena, member));")?;
    let mut st = c.prepare("SELECT name, team, at FROM wild_cup WHERE day=?1 AND arena=?2 ORDER BY at LIMIT 30")?;
    let rows = st.query_map(rusqlite::params![now.div_euclid(86_400), arena], |r| Ok(json!({ "name": r.get::<_, String>(0)?, "team": r.get::<_, String>(1)?.split(',').filter(|x| !x.is_empty()).map(str::to_string).collect::<Vec<_>>(), "at": r.get::<_, i64>(2)? })))?;
    rows.collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_ladder_team_is_real_and_legal() {
        let mut bad = vec![];
        for t in &ARENA_LADDER {
            for (sp, lv) in t.team.iter().chain(std::iter::once(&(t.mon, t.level))) {
                if species(sp).is_none() {
                    bad.push(format!("{} has an unknown {sp}", t.id));
                } else if *lv < min_level(sp) {
                    bad.push(format!("{}'s {sp} at Lv. {lv} is under its lowest level {}", t.id, min_level(sp)));
                }
            }
        }
        assert!(bad.is_empty(), "{bad:#?}");
    }

    #[test]
    fn the_ladder_goes_in_order_and_the_cup_is_one_run_a_day() {
        let mut rng = Rng::seeded(61);
        let mut s = Save { map: "arena_valley".into(), ..Save::default() };
        let (id, _) = s.add_mon(Mon::new("charmander", 30, false, &mut rng));
        s.party = vec![id];
        assert!(arena_ready(&s, "gf_adept").unwrap_err().contains("Novice"));
        assert!(arena_ready(&s, "gf_novice").is_ok());
        let mut ev = vec![];
        arena_reward(&mut s, "gf_novice", true, &mut ev);
        assert_eq!(s.ap, 10);
        // The field is the same for everyone today, and changes tomorrow.
        let a = arena("greenfire").unwrap();
        assert_eq!(cup_field(a, 100), cup_field(a, 100));
        assert_ne!(cup_field(a, 100), cup_field(a, 101));
        let now = 100 * 86_400 + 50;
        cup_battle(&mut s, "greenfire", id, now, &mut rng).unwrap();
        assert!(s.battle.as_ref().unwrap().opp.as_ref().is_some_and(|o| o.kind == "cup"));
        s.battle = None;
        let mut ev = vec![];
        cup_won(&mut s, "greenfire", now, &mut rng, &mut ev);
        cup_won(&mut s, "greenfire", now, &mut rng, &mut ev);
        cup_won(&mut s, "greenfire", now, &mut rng, &mut ev);
        assert!(ev.iter().any(|e| e["t"] == "cup_champion"), "{ev:?}");
        assert!(cup_battle(&mut s, "greenfire", id, now, &mut rng).unwrap_err().contains("won today's cup"));
        cup_lost(&mut s, "cinderring", now);
        s.map = "arena_ember".into();
        assert!(cup_battle(&mut s, "cinderring", id, now, &mut rng).unwrap_err().contains("out of today's cup"));
        assert!(cup_battle(&mut s, "cinderring", id, now + 86_400, &mut rng).is_ok(), "a new cup tomorrow");
        s.battle = None;
        s.ap = 1_000;
        assert!(ap_buy(&mut s, "power_band@rare").is_err(), "Rare is sold for coins");
        ap_buy(&mut s, "power_band@ultra_rare").unwrap();
        assert_eq!(s.ap, 200);
    }
}
