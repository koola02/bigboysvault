//! The Grand Tournament (release 19f; the owner, 23 Nov 2026: "grand tournaments, more than 1 player can participate,
//! with rewards etc, not limited to that, so think harder").
//!
//! The Concord: long ago the champions of the three Hearths met once a year in the Concord Games. A trainer who carries
//! all three Hearth Marks is called to the Grand Tournament, held every week at all three arenas at once. Each enters a
//! team of three; the bracket is everyone else who entered that week (their teams, played by the game, so players
//! battle each other without having to be online together), filled with the Concord's own champions when too few have
//! entered. Every Pokémon in it fights at the challenger's own level, so it's the team and the choices that win, not
//! the grind. Four rounds (Round Of Sixteen, Quarterfinal, Semifinal, Final), one run a week, a loss ends it; the
//! week's standings (champions first, then how far each got) are on the Concord Herald's board for everyone.

use super::*;

pub const GRAND_ROUNDS: [&str; 4] = ["Round Of Sixteen", "Quarterfinal", "Semifinal", "Final"];
pub const WEEK: i64 = 7 * 86_400;
pub fn grand_week(now: i64) -> i64 {
    now.div_euclid(WEEK)
}
/// A trainer's run in this week's Grand Tournament.
#[derive(Clone, Debug, Default, Serialize, Deserialize, PartialEq)]
pub struct GrandRun {
    pub week: i64,
    /// The team entered (their ids) and when.
    pub team: Vec<u64>,
    /// Rounds won (4: champion).
    pub won: u32,
    pub out: bool,
}
/// The Concord's own champions, who fill the bracket.
const CONCORD: [(&str, [&str; 3]); 6] = [
    ("Concord Champion Aurelia", ["dragonite", "gardevoir", "arcanine"]),
    ("Concord Champion Thane", ["metagross", "gyarados", "lucario"]),
    ("Concord Champion Isolde", ["milotic", "togekiss", "salamence"]),
    ("Concord Champion Corvin", ["tyranitar", "starmie", "scizor"]),
    ("Concord Champion Wren", ["garchomp", "alakazam", "blastoise"]),
    ("Concord Champion Halloran", ["charizard", "snorlax", "jolteon"]),
];

/// The Marks the Grand Tournament asks for (release 23a): the old Concord's three Hearths. The Far Hearths' Marks
/// (Rime, Gloam, Spark) are earned in Regions 4 to 6 but never needed here.
pub const GRAND_MARKS: [&str; 3] = ["root", "forge", "tide"];
pub fn grand_marks(save: &Save) -> usize {
    GRAND_MARKS.iter().filter(|m| save.marks.contains(**m)).count()
}
/// Enter this week (needs all three Marks): three different Pokémon from the team.
pub fn grand_register(save: &mut Save, ids: &[u64], now: i64) -> Out {
    if !ARENAS.iter().any(|a| a.map == save.map) {
        return Err("The Concord Herald is in the battle arenas.".into());
    }
    if grand_marks(save) < GRAND_MARKS.len() {
        return Err(format!("The Grand Tournament is for trainers who carry the three old Hearth Marks: Root, Forge and Tide. You have {}.", grand_marks(save)));
    }
    let week = grand_week(now);
    if save.grand.as_ref().is_some_and(|g| g.week == week && (g.won > 0 || g.out)) {
        return Err("Your team is already battling this week.".into());
    }
    let mut ids = ids.to_vec();
    ids.dedup();
    if ids.len() != 3 || ids.iter().any(|i| !save.party.contains(i)) {
        return Err("Choose three different Pokémon from your team.".into());
    }
    save.grand = Some(GrandRun { week, team: ids.clone(), won: 0, out: false });
    let names = ids.iter().filter_map(|i| save.mon(*i)).map(|m| m.call().to_string()).collect::<Vec<_>>().join(", ");
    Ok(vec![json!({ "t": "grand_entered", "text": format!("Your team is entered: {names}. Other trainers will meet it this week!") })])
}
/// The team as other trainers will meet it (stored for the week).
pub fn grand_snapshot(save: &Save) -> Vec<Mon> {
    save.grand.as_ref().map(|g| g.team.iter().filter_map(|i| save.mon(*i)).cloned().map(|mut m| { m.hp = m.max_hp(); m.status.clear(); m.tag.clear(); m }).collect()).unwrap_or_default()
}
/// Store an entry (the web side calls this after `grand_register`).
pub fn grand_store(c: &Connection, member: i64, name: &str, team: &[Mon], now: i64) -> rusqlite::Result<()> {
    grand_tables(c)?;
    c.execute("INSERT OR REPLACE INTO wild_grand(week, member, name, team, at) VALUES (?1, ?2, ?3, ?4, ?5)", rusqlite::params![grand_week(now), member, name, serde_json::to_string(team).unwrap_or_default(), now])?;
    Ok(())
}
fn grand_tables(c: &Connection) -> rusqlite::Result<()> {
    c.execute_batch(
        "CREATE TABLE IF NOT EXISTS wild_grand(week INTEGER NOT NULL, member INTEGER NOT NULL, name TEXT NOT NULL, team TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(week, member));
         CREATE TABLE IF NOT EXISTS wild_grand_result(week INTEGER NOT NULL, member INTEGER NOT NULL, name TEXT NOT NULL, won INTEGER NOT NULL, done INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(week, member));",
    )
}
/// This week's four opponents for a trainer: other entrants (in an order fixed for the week), then the Concord's own.
pub fn grand_foes(c: &Connection, member: i64, now: i64) -> rusqlite::Result<Vec<(String, Vec<Mon>)>> {
    grand_tables(c)?;
    let week = grand_week(now);
    let mut st = c.prepare("SELECT member, name, team FROM wild_grand WHERE week=?1 AND member<>?2")?;
    let mut rows: Vec<(i64, String, String)> = st.query_map(rusqlite::params![week, member], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))?.collect::<Result<_, _>>()?;
    let key = |m: i64| (m as u64 ^ (week as u64).wrapping_mul(0x9E37_79B9_7F4A_7C15) ^ member as u64).wrapping_mul(0xBF58_476D_1CE4_E5B9);
    rows.sort_by_key(|r| key(r.0));
    let mut out: Vec<(String, Vec<Mon>)> = rows.into_iter().filter_map(|(_, name, team)| serde_json::from_str::<Vec<Mon>>(&team).ok().filter(|t| !t.is_empty()).map(|t| (name, t))).take(4).collect();
    let mut i = (week as usize + member as usize) % CONCORD.len();
    while out.len() < 4 {
        let (name, kinds) = CONCORD[i % CONCORD.len()];
        let mut rng = Rng::seeded(week as u64 * 31 + i as u64);
        out.push((name.to_string(), kinds.iter().map(|k| Mon::new(k, 50, false, &mut rng)).collect()));
        i += 1;
    }
    Ok(out)
}
/// The next round: the opponent's team at the trainer's own level. `save.grand_foes` holds the bracket (the web side
/// reads it from the database first).
pub fn grand_battle(save: &mut Save, mon: u64, now: i64) -> Out {
    if save.battle.is_some() {
        return Err("Finish the battle first.".into());
    }
    if !ARENAS.iter().any(|a| a.map == save.map) {
        return Err("The Grand Tournament is held in the battle arenas.".into());
    }
    let week = grand_week(now);
    let run = save.grand.clone().filter(|g| g.week == week).ok_or("Enter your team with the Concord Herald first.")?;
    if run.out {
        return Err("Your team is out of this week's Grand Tournament. A new one starts next week!".into());
    }
    if run.won >= 4 {
        return Err("You're this week's Grand Champion! A new tournament starts next week.".into());
    }
    let (name, team) = save.grand_foes.get(run.won as usize).cloned().ok_or("The bracket isn't ready. Try again.")?;
    let lv = save.party.iter().filter_map(|i| save.mon(*i)).map(|m| m.level).max().unwrap_or(30).max(30);
    let mut team: Vec<Mon> = team.into_iter().map(|mut m| {
        m.level = lv;
        m.xp = xp_for(&m.data().growth, lv);
        m.gear.retain(|g| tool_of(g).is_some());
        m.hp = m.max_hp();
        m.status.clear();
        m
    }).collect();
    let first = team.remove(0);
    let s = first.data();
    let tier = tier_key(&sp_tier(s)).to_string();
    let round = GRAND_ROUNDS[run.won as usize];
    let arena_id = ARENAS.iter().find(|a| a.map == save.map).map_or("greenfire", |a| a.id);
    let appear = json!({ "t": "appear", "sp": first.sp, "shiny": first.shiny, "tier": tier, "text": format!("{name} sent out {}!", first.call()), "trainer": name, "team": 3 });
    let ace = team.last().map(|m| m.sp.clone()).unwrap_or_default();
    let mut ev = start_special(save, first, arena_id, &tier, mon, "grand", "", appear)?;
    ev.insert(0, json!({ "t": "text", "text": format!("The Grand Tournament, {round}: {name} wants to battle!") }));
    if let Some(b) = save.battle.as_mut() {
        b.bench = team;
        b.opp = Some(Opponent { id: "grand".into(), name: name.clone(), title: name.clone(), the: name, ace, after: "The Concord saw that. Good luck in the next round!".into(), kind: "grand".into() });
    }
    Ok(ev)
}
/// A round won: the next, or the Grand Championship.
pub fn grand_won(save: &mut Save, now: i64, rng: &mut Rng, ev: &mut Vec<Value>) {
    let week = grand_week(now);
    let Some(mut run) = save.grand.clone().filter(|g| g.week == week) else { return };
    run.won += 1;
    save.ap += 30;
    ev.push(json!({ "t": "ap", "n": 30, "text": "+30 Arena Points." }));
    if run.won >= 4 {
        save.money += 15_000;
        save.ap += 300;
        ev.push(json!({ "t": "badge", "key": "grand", "name": "Grand Champion", "text": "You won the Grand Tournament! The Concord will remember this week." }));
        ev.push(json!({ "t": "coins", "n": 15_000, "text": "You got 15000 coins." }));
        ev.push(json!({ "t": "ap", "n": 300, "text": "+300 Arena Points." }));
        let kind = &TOOL_KINDS[rng.below(TOOL_KINDS.len() as u32) as usize];
        give_tool(save, &tool_key(kind.key, 5), ev);
    } else {
        ev.push(json!({ "t": "text", "text": format!("On to the {}! Talk to the Concord Herald when you're ready.", GRAND_ROUNDS[run.won as usize]) }));
    }
    ev.push(json!({ "t": "grand_result", "won": run.won, "done": run.won >= 4 }));
    save.grand = Some(run);
}
pub fn grand_lost(save: &mut Save, now: i64, ev: &mut Vec<Value>) {
    let week = grand_week(now);
    if let Some(mut run) = save.grand.clone().filter(|g| g.week == week) {
        run.out = true;
        ev.push(json!({ "t": "grand_result", "won": run.won, "done": true }));
        save.grand = Some(run);
    }
}
/// Record how far a trainer got this week (the web side, on a `grand_result` event).
pub fn grand_record(c: &Connection, member: i64, name: &str, won: u32, done: bool, now: i64) -> rusqlite::Result<()> {
    grand_tables(c)?;
    c.execute("INSERT OR REPLACE INTO wild_grand_result(week, member, name, won, done, at) VALUES (?1, ?2, ?3, ?4, ?5, ?6)", rusqlite::params![grand_week(now), member, name, won, done, now])?;
    Ok(())
}
/// This week's standings: entrants, then results (furthest first, earliest first).
pub fn grand_board(c: &Connection, now: i64) -> rusqlite::Result<Value> {
    grand_tables(c)?;
    let week = grand_week(now);
    let entrants: i64 = c.query_row("SELECT COUNT(*) FROM wild_grand WHERE week=?1", [week], |r| r.get(0))?;
    let mut st = c.prepare("SELECT name, won, done FROM wild_grand_result WHERE week=?1 ORDER BY won DESC, at LIMIT 20")?;
    let rows = st.query_map([week], |r| Ok(json!({ "name": r.get::<_, String>(0)?, "won": r.get::<_, u32>(1)?, "done": r.get::<_, bool>(2)? })))?.collect::<Result<Vec<_>, _>>()?;
    Ok(json!({ "week": week, "entrants": entrants, "ends": (week + 1) * WEEK, "results": rows, "rounds": GRAND_ROUNDS }))
}
/// The run as the game shows it.
pub fn grand_view(save: &Save, now: i64) -> Value {
    let week = grand_week(now);
    let g = save.grand.clone().filter(|g| g.week == week);
    json!({ "entered": g.is_some(), "team": g.as_ref().map(|g| g.team.clone()).unwrap_or_default(), "won": g.as_ref().map_or(0, |g| g.won), "out": g.as_ref().is_some_and(|g| g.out), "marks": grand_marks(save), "need": GRAND_MARKS.len(), "rounds": GRAND_ROUNDS })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_concord_teams_are_real() {
        for (_, kinds) in CONCORD {
            for k in kinds {
                assert!(species(k).is_some(), "{k}");
            }
        }
    }

    #[test]
    fn players_meet_each_others_teams_at_their_own_level() {
        let c = Connection::open_in_memory().unwrap();
        let mut rng = Rng::seeded(51);
        let now = 3 * WEEK + 100;
        // Another trainer enters a team.
        let mut other = Save { map: "arena_valley".into(), name: "Hayme".into(), ..Save::default() };
        for g in &GYMS {
            other.marks.insert(g.mark.into());
        }
        let ids: Vec<u64> = ["pikachu", "eevee", "machop"].iter().map(|k| { let (id, _) = other.add_mon(Mon::new(k, 20, false, &mut rng)); id }).collect();
        other.party = ids.clone();
        grand_register(&mut other, &ids, now).unwrap();
        grand_store(&c, 4, "Hayme", &grand_snapshot(&other), now).unwrap();
        // Ours: no Marks, no entry.
        let mut me = Save { map: "arena_valley".into(), name: "Me".into(), ..Save::default() };
        let mine: Vec<u64> = ["charmander", "squirtle", "bulbasaur"].iter().map(|k| { let (id, _) = me.add_mon(Mon::new(k, 45, false, &mut rng)); id }).collect();
        me.party = mine.clone();
        assert!(grand_register(&mut me, &mine, now).unwrap_err().contains("Hearth Marks"));
        // Release 23a: the Far Hearths' Marks don't count; the old Concord's three do.
        for m in ["rime", "gloam", "spark"] {
            me.marks.insert(m.into());
        }
        assert!(grand_register(&mut me, &mine, now).is_err(), "the Rime, Gloam and Spark Marks alone aren't enough");
        for g in &GYMS {
            me.marks.insert(g.mark.into());
        }
        grand_register(&mut me, &mine, now).unwrap();
        grand_store(&c, 8, "Me", &grand_snapshot(&me), now).unwrap();
        me.grand_foes = grand_foes(&c, 8, now).unwrap();
        assert_eq!(me.grand_foes.len(), 4);
        assert_eq!(me.grand_foes[0].0, "Hayme", "the other player comes first, the Concord fills the rest");
        assert!(me.grand_foes[1].0.starts_with("Concord Champion"));
        grand_battle(&mut me, mine[0], now).unwrap();
        let b = me.battle.as_ref().unwrap();
        assert_eq!(b.wild.sp, "pikachu");
        assert_eq!(b.wild.level, 45, "at the challenger's level");
        me.battle = None;
        let mut ev = vec![];
        for _ in 0..4 {
            grand_won(&mut me, now, &mut rng, &mut ev);
        }
        assert!(ev.iter().any(|e| e["name"] == "Grand Champion"));
        assert!(grand_battle(&mut me, mine[0], now).unwrap_err().contains("Grand Champion"));
        grand_record(&c, 8, "Me", 4, true, now).unwrap();
        let board = grand_board(&c, now).unwrap();
        assert_eq!(board["entrants"], 2);
        assert_eq!(board["results"][0]["name"], "Me");
    }
}
