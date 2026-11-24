//! Houses (releases 10i-17f) and breeding (release 18h). (Split out of src/wild.rs in release 18l; nothing in it changed.)

use super::*;

// ---------------------------------------------------------------- Pinewood's houses (release 10i)

/// The houses (the owner, 21 Nov 2026: "Each residential house can only be owned by ONE trainer"): (number, name,
/// price in coins, region: 0 Verdant Valley, 1 the Emberfall Highlands, 2 the Azure Coast). A trainer may own one house
/// in each region (release 17f, the owner, 22 Nov 2026: "Allow each player to buy one house each region"; it was one
/// house a trainer). Every region from Region 3 on has houses for sale (the owner); a new region adds its own here when
/// its map is built. Release 20d (the owner, 23 Nov 2026: "Upper region would be progressively more expensive than the
/// previous regions"): every house of a region costs more than any house of the region before (Verdant Valley 4,000-10,000,
/// the Emberfall Highlands 11,000-15,000, the Azure Coast 16,000-22,000, the Frostveil Tundra 24,000-30,000).
pub const HOUSES: [(u32, &str, u64, usize); 28] = [
    (1, "Wooden House", 6000, 0), (2, "Suburban Home", 8000, 0), (3, "Countryside Cottage", 4000, 0), (4, "Family House", 10000, 0),
    (5, "Minimalist House", 9000, 0), (6, "Garden House", 7000, 0), (7, "Picket Fence House", 6500, 0), (8, "Patio House", 7500, 0),
    // Emberfall Village's houses (release 15b; the owner, 22 Nov 2026: moved up from Cinderpeak, "Those houses are
    // claimable"), built of the highlands' own stone.
    (9, "Stone House", 12_000, 1), (10, "Red Roof House", 13_000, 1), (11, "Mountain Lodge", 15_000, 1), (12, "Old Farmhouse", 11_000, 1),
    // The Azure Coast's beach houses on Seaside Lane, by Wailmer Bay (release 17f).
    (13, "Beach Cottage", 18_000, 2), (14, "Surfer's Shack", 16_000, 2), (15, "Coral House", 20_000, 2), (16, "Lighthouse View", 22_000, 2),
    // The Frostveil Tundra's chalets on Chalet Row, west of Snowcrest Town (release 20c).
    (17, "Snowdrift Chalet", 26_000, 3), (18, "Ski Lodge", 28_000, 3), (19, "Frostpine Cabin", 24_000, 3), (20, "Aurora Chalet", 30_000, 3),
    // Duskmire Marsh's Willow Row, south of Murkhollow (release 21a).
    (21, "Willow House", 33_000, 4), (22, "Moss Cottage", 31_000, 4), (23, "Lantern House", 35_000, 4), (24, "Heron Hall", 37_000, 4),
    // Voltaris City's modern homes in Voltaris Heights (release 22a).
    (25, "Glass House", 40_000, 5), (26, "Sky Loft", 42_000, 5), (27, "Solar Villa", 44_000, 5), (28, "Garden Penthouse", 46_000, 5),
];
/// A house's name and region.
pub fn house_info(id: u32) -> Option<(&'static str, u64, usize)> {
    HOUSES.iter().find(|h| h.0 == id).map(|h| (h.1, h.2, h.3))
}
/// The regions' names, for the houses.
pub const REGION_NAMES: [&str; 8] = ["Verdant Valley", "Emberfall Highlands", "Azure Coast", "Frostveil Tundra", "Duskmire Marsh", "Voltaris City", "Solstice Desert", "Celestial Highlands"];
/// Pokémon that can stay at a house (each house the trainer owns holds this many, more with the room bought).
pub const HOME_MAX: usize = 5;
/// Room for 5 more Pokémon at the house (the owner, 22 Nov 2026): (Trainer Level it opens at, price in coins; my call
/// on the prices, near what the houses cost).
pub const HOME_ROOMS: [(u32, u64); 3] = [(20, 6000), (40, 12000), (60, 20000)];
/// Release 20g (the owner, 23 Nov 2026: "Add a new rule in buying a house in each region. Catch atleast certain amount of
/// pokemon to be eligible. Harder as the region progresses. And higher level to add more pokemon slots to leave"): the
/// Pokémon a trainer must have caught (all catches, not kinds) to buy a house in each region, by region; the extra rooms
/// above now open at Trainer Level 20, 40 and 60 (were 15 and 30; a third added). Rooms already bought are kept.
pub const HOUSE_CATCHES: [u32; 8] = [10, 25, 50, 80, 120, 170, 230, 300];
pub fn house_catches(region: usize) -> u32 {
    HOUSE_CATCHES.get(region).copied().unwrap_or(300)
}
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
            Some(s) if !s.dynamax.is_empty() => k = s.dynamax.clone(), // release 26c: a Dynamax Pokémon's egg is its Pokémon's
            Some(s) if !s.variant.is_empty() => k = s.variant.clone(), // release 32a: so is another form's
            Some(s) if !s.from.is_empty() => k = s.from.clone(),
            _ => break,
        }
    }
    k
}
pub(crate) fn can_breed(m: &Mon) -> bool {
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
pub(crate) fn mix_byte(a: u8, b: u8, rng: &mut Rng) -> u8 {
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
        assert!((1..=4).all(|r| HOUSES.iter().filter(|h| h.3 == r - 1).count() >= 4), "every region has houses for sale");
        assert!(HOUSE_CATCHES.windows(2).all(|w| w[1] > w[0]), "release 20g: more catches for each region's houses");
        assert!(HOME_ROOMS.windows(2).all(|w| w[1].0 > w[0].0), "each extra room at a higher Trainer Level");
        for r in 1..=HOUSES.iter().map(|h| h.3).max().unwrap() {
            let dearest_before = HOUSES.iter().filter(|h| h.3 == r - 1).map(|h| h.2).max().unwrap();
            let cheapest = HOUSES.iter().filter(|h| h.3 == r).map(|h| h.2).min().unwrap();
            assert!(cheapest > dearest_before, "region {r}: every house dearer than the region before ({cheapest} vs {dearest_before})");
        }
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
    fn the_house_gets_room_for_five_more_at_trainer_levels_20_40_and_60() {
        // Release 20g: were 15 and 30.
        let mut s = Save::default();
        s.money = 100_000;
        assert_eq!(home_cap(&s), 5);
        s.xp = trainer_xp_for(15);
        assert!(house_room(&mut s).unwrap_err().contains("Trainer Level 20"), "too early");
        s.xp = trainer_xp_for(20);
        assert!(house_room(&mut s).is_ok());
        assert_eq!((home_cap(&s), s.money), (10, 94_000));
        assert!(house_room(&mut s).unwrap_err().contains("Trainer Level 40"));
        s.xp = trainer_xp_for(40);
        house_room(&mut s).unwrap();
        assert_eq!(home_cap(&s), 15);
        assert!(house_room(&mut s).unwrap_err().contains("Trainer Level 60"));
        s.xp = trainer_xp_for(60);
        house_room(&mut s).unwrap();
        assert_eq!(home_cap(&s), 20);
        assert!(house_room(&mut s).is_err(), "no more after three");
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
        set_buddy(&mut s, ids[0], 0).unwrap();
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
