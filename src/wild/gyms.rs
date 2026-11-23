//! The gyms (release 19d; the owner, 23 Nov 2026: "make a gym for every region similar to how pokemon games do it with
//! destructibles etc and trainer and gym leaders. with rewards ... inside a town").
//!
//! The lore (our own): the three regions each keep a Hearth, the fire that gives the land its nature: the Rootfire of
//! Verdant Valley (growth and patience), the Forgefire of the Emberfall Highlands (resolve and memory) and the Tidefire
//! of the Azure Coast (change and song). Their keepers, the Hearthwardens, test trainers in the old Warden Halls, now
//! gyms, and give a Mark to those who pass: the Root Mark, the Forge Mark and the Tide Mark. Each hall is a climb from
//! the door to its Warden: things to break (release 19c) and two gym trainers who stand in the way until beaten.
//! The Warden battles only those who beat both. Beating a Warden the first time gives the Mark, coins, Trainer Exp. and
//! a Poké Tool too rare to buy; after that, once a game day, a rematch at the trainer's own strength.
//!
//! Release 23a (the owner, 23 Nov 2026: "continue with Regions 4–6: each region's gym ..."): the Far Hearths, the three
//! the old Concord never reached. The Rimefire under the Frostveil Tundra (endurance: it teaches you to outlast the
//! storm), the Gloamfire under Duskmire Marsh (memory: it keeps what the world forgets, which is why the marsh's ghosts
//! linger) and the Sparkfire under Voltaris City (invention: the city was built on it and never stops building). Their
//! Wardens keep Rimehold Gym (Snowcrest's Hearth Row), Gloamhall Gym (Murkhollow Town) and Sparkworks Gym (downtown
//! Voltaris), and give the Rime, Gloam and Spark Marks. The Grand Tournament still asks for the first three Marks
//! (src/wild/grand.rs `GRAND_MARKS`), the old Concord's own.

use super::*;

pub struct Gym {
    pub id: &'static str,
    pub map: &'static str,
    pub name: &'static str,
    pub warden: &'static str,
    pub trainers: [&'static str; 2],
    pub mark: &'static str,
    pub mark_name: &'static str,
    /// The tools its things to break need (the gym's guide hands a few out).
    pub tools: &'static [&'static str],
    pub trainer_coins: u64,
    pub warden_coins: u64,
    pub warden_txp: u64,
    /// The Poké Tool its Warden gives the first time.
    pub prize: &'static str,
}
pub const GYMS: [Gym; 6] = [
    Gym { id: "rootwood", map: "gym_valley", name: "Rootwood Gym", warden: "warden_maren", trainers: ["rootwood_1", "rootwood_2"], mark: "root", mark_name: "Root Mark", tools: &["bramble-shears"], trainer_coins: 600, warden_coins: 3_000, warden_txp: 300, prize: "emblem_grass@very_rare" },
    Gym { id: "cinderforge", map: "gym_ember", name: "Cinderforge Gym", warden: "warden_idris", trainers: ["cinderforge_1", "cinderforge_2"], mark: "forge", mark_name: "Forge Mark", tools: &["rock-hammer"], trainer_coins: 1_000, warden_coins: 6_000, warden_txp: 500, prize: "power_band@ultra_rare" },
    Gym { id: "tidecall", map: "gym_azure", name: "Tidecall Gym", warden: "warden_coralie", trainers: ["tidecall_1", "tidecall_2"], mark: "tide", mark_name: "Tide Mark", tools: &["ice-pick", "pry-bar"], trainer_coins: 1_500, warden_coins: 10_000, warden_txp: 800, prize: "ward_charm@legendary" },
    Gym { id: "rimehold", map: "gym_frost", name: "Rimehold Gym", warden: "warden_sigrun", trainers: ["rimehold_1", "rimehold_2"], mark: "rime", mark_name: "Rime Mark", tools: &["ice-pick"], trainer_coins: 2_000, warden_coins: 14_000, warden_txp: 1_100, prize: "emblem_ice@legendary" },
    Gym { id: "gloamhall", map: "gym_mire", name: "Gloamhall Gym", warden: "warden_morrow", trainers: ["gloamhall_1", "gloamhall_2"], mark: "gloam", mark_name: "Gloam Mark", tools: &["bramble-shears", "pry-bar"], trainer_coins: 2_500, warden_coins: 18_000, warden_txp: 1_400, prize: "emblem_ghost@legendary" },
    Gym { id: "sparkworks", map: "gym_volt", name: "Sparkworks Gym", warden: "warden_vesna", trainers: ["sparkworks_1", "sparkworks_2"], mark: "spark", mark_name: "Spark Mark", tools: &["pry-bar", "rock-hammer"], trainer_coins: 3_000, warden_coins: 24_000, warden_txp: 1_800, prize: "emblem_electric@legendary" },
];
/// The gyms' trainers and Wardens (the same trainer battles as the secret places' blockade trainers).
pub const GYM_TRAINERS: [Blocker; 18] = [
    Blocker { id: "rootwood_1", name: "Gardener Ivy", secret: "", mon: "breloom", level: 24, team: &[("gloom", 22), ("paras", 22)], before: "The Root Mark is earned slowly, the way a tree grows. My Pokémon have had all summer to grow!", after: "Patience... I thought I had more of it than you. Go on up." },
    Blocker { id: "rootwood_2", name: "Beekeeper Hollis", secret: "", mon: "beedrill", level: 27, team: &[("butterfree", 25), ("ivysaur", 25)], before: "Everything in this hall hums with the Rootfire. Can you hear it? My Pokémon can!", after: "The hive's gone quiet. The Warden is just ahead." },
    Blocker { id: "warden_maren", name: "Hearthwarden Maren", secret: "", mon: "venusaur", level: 32, team: &[("parasect", 29), ("scyther", 30), ("vileplume", 31)], before: "I keep the Rootfire, oldest of the three Hearths. It burns in every seed and root of this valley. The Root Mark goes to trainers whose Pokémon grow with them, not merely stronger. Show me what you've grown.", after: "Your team has deep roots. The Root Mark is yours, and the Rootfire will remember your name." },
    Blocker { id: "cinderforge_1", name: "Smith Bertram", secret: "", mon: "magmar", level: 38, team: &[("graveler", 36), ("bronzong", 37)], before: "In Cinderpeak we test steel with fire. Let's test you.", after: "Tempered well. Mind the next anvil." },
    Blocker { id: "cinderforge_2", name: "Forgehand Ash", secret: "", mon: "rhydon", level: 42, team: &[("lairon", 38), ("ninetales", 38)], before: "The Forgefire remembers every battle ever fought on this mountain. It'll remember this one too.", after: "It'll remember you won, as well. Up you go." },
    Blocker { id: "warden_idris", name: "Hearthwarden Idris", secret: "", mon: "arcanine", level: 46, team: &[("magcargo", 43), ("steelix", 44), ("golem", 44)], before: "The Forgefire has burned in this mountain for a thousand years, through every eruption and every war. It doesn't go out because it doesn't give up. Neither should you. Show me resolve to match my fire.", after: "You didn't crack under the heat. The Forge Mark is yours. Carry the fire with you." },
    Blocker { id: "tidecall_1", name: "Sailor Brine", secret: "", mon: "kingler", level: 50, team: &[("tentacruel", 48), ("pelipper", 49)], before: "The tide never fights the shore. It just keeps coming. Ready?", after: "Swept out to sea... Go on, then." },
    Blocker { id: "tidecall_2", name: "Diver Nerissa", secret: "", mon: "lanturn", level: 52, team: &[("cloyster", 50), ("dewgong", 50)], before: "The Warden taught me that whoever changes fastest wins. Let's see who changes faster!", after: "You changed with every turn. She'll like you." },
    Blocker { id: "warden_coralie", name: "Hearthwarden Coralie", secret: "", mon: "gyarados", level: 58, team: &[("starmie", 55), ("lapras", 56), ("vaporeon", 56)], before: "The Tidefire is a song the sea carries. It's never the same twice, and neither is any battle. Show me you can change with the tide.", after: "You read the tide like an old sailor. Take the Tide Mark. With all three Marks, the Concord will call you." },
    Blocker { id: "rimehold_1", name: "Skier Annika", secret: "", mon: "frosmoth", level: 60, team: &[("eiscue", 58), ("crabominable", 58)], before: "The Rimefire never rushes. Snow falls one flake at a time, and it still buries mountains. Ready?", after: "Buried... Go on up. Mind the ice." },
    Blocker { id: "rimehold_2", name: "Ice Carver Bjorn", secret: "", mon: "copperajah", level: 63, team: &[("arctozolt", 61), ("drednaw", 61)], before: "I carve ice for a living. One wrong stroke and the whole statue cracks. Let's see if you crack.", after: "Not a single crack. The Warden is waiting." },
    Blocker { id: "warden_sigrun", name: "Hearthwarden Sigrun", secret: "", mon: "primarina", level: 66, team: &[("frosmoth", 63), ("corviknight", 64), ("hatterene", 64)], before: "The Rimefire sleeps under the snow, the stillest of the six Hearths. It teaches one thing: to endure. Every storm ends, and the trainer still standing wins. Show me you can outlast mine.", after: "You held your ground like the mountains do. The Rime Mark is yours. The north won't forget you." },
    Blocker { id: "gloamhall_1", name: "Medium Ophelia", secret: "", mon: "houndstone", level: 72, team: &[("brambleghast", 70), ("sinistcha", 70)], before: "The marsh remembers everyone who ever got lost in it. Some of them are watching us now. Shall we give them a show?", after: "Even the ghosts are clapping. Go on through." },
    Blocker { id: "gloamhall_2", name: "Bog Warden Silas", secret: "", mon: "clodsire", level: 75, team: &[("toedscruel", 73), ("grafaiai", 73)], before: "Fog hides the path, not the way. You have to feel for it. Let's see you feel for this one.", after: "You found the way. The Warden is just past the candles." },
    Blocker { id: "warden_morrow", name: "Hearthwarden Morrow", secret: "", mon: "ceruledge", level: 78, team: &[("houndstone", 75), ("kingambit", 76), ("glimmora", 76)], before: "The Gloamfire burns low and blue under the marsh. It keeps what the rest of the world forgets: lost lights, old names, the ones who never came home. That's why the dead linger here. They're remembered. Show me something worth remembering.", after: "I'll remember this one. Take the Gloam Mark. Wherever you go, the Gloamfire will keep a light on for you." },
    Blocker { id: "sparkworks_1", name: "Engineer Dov", secret: "", mon: "magneton", level: 84, team: &[("electrode", 82), ("manectric", 82)], before: "Everything in Voltaris runs on the Sparkfire. Even me! Especially after coffee. Let's go!", after: "Short-circuited! Up the stairs, then." },
    Blocker { id: "sparkworks_2", name: "Scientist Lyra", secret: "", mon: "alakazam", level: 88, team: &[("hypno", 86), ("porygon2", 86)], before: "My guess: you won't get past me. Let's run the test.", after: "Guess proven wrong. Fascinating! The Warden is next." },
    Blocker { id: "warden_vesna", name: "Hearthwarden Vesna", secret: "", mon: "ampharos", level: 92, team: &[("jolteon", 89), ("metagross", 90), ("raichu", 90)], before: "They built a whole city on top of the Sparkfire and called it progress. The Sparkfire never minded. It loves new things: new ideas, new ways to win. So surprise me.", after: "Now that was new! The Spark Mark is yours. All six Hearths will know your name soon enough." },
];
pub fn gym(id: &str) -> Option<&'static Gym> {
    GYMS.iter().find(|g| g.id == id)
}
/// The gym a trainer or Warden belongs to.
pub fn gym_of(trainer: &str) -> Option<&'static Gym> {
    GYMS.iter().find(|g| g.warden == trainer || g.trainers.contains(&trainer))
}
/// Before a gym battle: the trainer must be in the hall, and a Warden only takes on those who beat both trainers.
pub fn gym_ready(save: &Save, trainer: &str) -> Result<(), String> {
    let Some(g) = gym_of(trainer) else { return Ok(()) };
    if save.map != g.map {
        return Err(format!("That battle happens in the {}.", g.name));
    }
    if g.warden == trainer && !g.trainers.iter().all(|t| save.beaten.contains(*t)) {
        return Err("Beat both of my trainers first, then come and find me.".into());
    }
    Ok(())
}
/// After beating a gym's trainer or Warden (`first`: the first time).
pub fn gym_reward(save: &mut Save, trainer: &str, first: bool, ev: &mut Vec<Value>) {
    let Some(g) = gym_of(trainer) else { return };
    let warden = g.warden == trainer;
    if warden {
        // Release 23j: counted toward the region's Hearth Flare (src/wild/world.rs); the server records it.
        ev.push(json!({ "t": "warden_won", "region": GYMS.iter().position(|x| x.id == g.id).unwrap_or(99) }));
    }
    let coins = if warden { g.warden_coins } else { g.trainer_coins } / if first { 1 } else { 3 };
    save.money += coins;
    ev.push(json!({ "t": "coins", "n": coins, "text": format!("You got {coins} coins.") }));
    if warden && first {
        save.marks.insert(g.mark.to_string());
        ev.push(json!({ "t": "badge", "key": g.mark, "name": g.mark_name, "text": format!("You earned the {}!", g.mark_name) }));
        give_tool(save, g.prize, ev);
        ev.push(json!({ "t": "txp", "n": g.warden_txp, "text": format!("Trainer Exp. +{}.", g.warden_txp) }));
        save.give_trainer_xp(g.warden_txp, ev);
    }
}
/// The gym's guide hands out the tools its things to break need: three of each, once a real day.
pub fn gym_kit(save: &mut Save, id: &str, now: i64) -> Out {
    let g = gym(id).ok_or("There's no such gym.")?;
    if save.map != g.map {
        return Err(format!("The guide is in the {}.", g.name));
    }
    let day = now.div_euclid(86_400);
    if save.kit_day.get(g.id) == Some(&day) {
        return Ok(vec![json!({ "t": "text", "text": "I've already given you today's tools. Use them well!" })]);
    }
    save.kit_day.insert(g.id.to_string(), day);
    let mut names = vec![];
    for t in g.tools {
        *save.items.entry((*t).to_string()).or_insert(0) += 3;
        names.push(ITEMS.iter().find(|i| i.0 == *t).map_or(*t, |i| i.1));
    }
    let list = names.iter().map(|n| format!("3 × {n}")).collect::<Vec<_>>().join(", ");
    Ok(vec![json!({ "t": "text", "text": format!("Here are some tools for this hall: {list}. Come back tomorrow if you run out.") })])
}
/// The Marks as the game shows them.
pub fn marks_view(save: &Save) -> Value {
    json!(GYMS.iter().map(|g| json!({ "key": g.mark, "name": g.mark_name, "gym": g.name, "got": save.marks.contains(g.mark) })).collect::<Vec<_>>())
}
/// The gyms' things to break: two in each hall, in the way (no find inside).
pub fn gym_breakables() -> Vec<Breakable> {
    let g = |id: &'static str, map: &'static str, x: i32, y: i32, kind: &'static str| Breakable { id, map, x, y, kind, loot: false };
    vec![
        g("gym_valley_1", "gym_valley", 7, 17, "bramble"),
        g("gym_valley_2", "gym_valley", 3, 9, "bramble"),
        g("gym_ember_1", "gym_ember", 7, 17, "boulder"),
        g("gym_ember_2", "gym_ember", 3, 9, "boulder"),
        g("gym_azure_1", "gym_azure", 7, 17, "ice"),
        g("gym_azure_2", "gym_azure", 3, 9, "crate"),
        g("gym_frost_1", "gym_frost", 7, 17, "ice"),
        g("gym_frost_2", "gym_frost", 3, 9, "ice"),
        g("gym_mire_1", "gym_mire", 7, 17, "bramble"),
        g("gym_mire_2", "gym_mire", 3, 9, "crate"),
        g("gym_volt_1", "gym_volt", 7, 17, "crate"),
        g("gym_volt_2", "gym_volt", 3, 9, "boulder"),
    ]
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_gym_team_is_real_and_legal() {
        let mut bad = vec![];
        for t in &GYM_TRAINERS {
            for (sp, lv) in t.team.iter().chain(std::iter::once(&(t.mon, t.level))) {
                if species(sp).is_none() {
                    bad.push(format!("{} has an unknown {sp}", t.id));
                } else if *lv < min_level(sp) {
                    bad.push(format!("{}'s {sp} at Lv. {lv} is under its lowest level {}", t.id, min_level(sp)));
                }
            }
            assert!(blocker(t.id).is_some());
        }
        assert!(bad.is_empty(), "{bad:#?}");
        for g in &GYMS {
            assert!(tool_of(g.prize).is_some(), "{} prize", g.id);
        }
    }

    #[test]
    fn a_warden_waits_for_both_trainers_and_gives_the_mark_once() {
        let mut rng = Rng::seeded(81);
        let mut s = Save { map: "gym_valley".into(), ..Save::default() };
        let (id, _) = s.add_mon(Mon::new("charmander", 40, false, &mut rng));
        s.party = vec![id];
        assert!(gym_ready(&s, "warden_maren").unwrap_err().contains("both"));
        s.beaten.insert("rootwood_1".into());
        s.beaten.insert("rootwood_2".into());
        assert!(gym_ready(&s, "warden_maren").is_ok());
        s.map = "valley".into();
        assert!(gym_ready(&s, "rootwood_1").is_err(), "only in the hall");
        s.map = "gym_valley".into();
        let mut ev = vec![];
        gym_reward(&mut s, "warden_maren", true, &mut ev);
        assert!(s.marks.contains("root"));
        assert_eq!(s.tools["emblem_grass@very_rare"], 1);
        assert_eq!(s.money, 3_000);
        let mut ev = vec![];
        gym_reward(&mut s, "warden_maren", false, &mut ev);
        assert_eq!(s.money, 4_000, "a rematch gives a third");
        assert_eq!(s.tools["emblem_grass@very_rare"], 1, "the prize only once");
        let ev = gym_kit(&mut s, "rootwood", 1000).unwrap();
        assert_eq!(s.items["bramble-shears"], 3, "{ev:?}");
        gym_kit(&mut s, "rootwood", 2000).unwrap();
        assert_eq!(s.items["bramble-shears"], 3, "once a day");
    }
}
