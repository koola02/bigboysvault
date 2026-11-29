//! Three characters for every player (release 26d).
//!
//! The owner, 23 Nov 2026: "Let's add an option for each players to have 3 characters they can switch easily. Main
//! character stays and progress etc, the 2 characters starts new, with seemless switch character load mechanism, saving
//! is handled automatically."
//!
//! The character being played is always the player's row in `wild_saves`, exactly as before, so everything that reads a
//! trainer's game (trades, battles with other trainers, chat, the boards, the vault team's tools) keeps working as it
//! did. The other two wait in `wild_chars`. Switching parks the one playing and brings the other in, in one locked
//! step; every move a player makes is saved the moment it happens, so nothing is ever left to save by hand. Each save
//! knows its own character (`Save::slot`: 0 the main character, 1 and 2 the others); a house belongs to one character.

use super::*;

/// How many characters a player has.
pub const SLOTS: u8 = 3;

pub fn migrate(c: &Connection) -> rusqlite::Result<()> {
    c.execute_batch(
        "CREATE TABLE IF NOT EXISTS wild_chars(
           member_id INTEGER NOT NULL, slot INTEGER NOT NULL, data TEXT NOT NULL,
           created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY(member_id, slot));",
    )?;
    // A house belongs to one character (every house bought before this is the main character's).
    let has_slot: bool = c.prepare("SELECT 1 FROM pragma_table_info('wild_houses') WHERE name='slot'")?.exists([])?;
    if !has_slot {
        c.execute_batch("ALTER TABLE wild_houses ADD COLUMN slot INTEGER NOT NULL DEFAULT 0;")?;
    }
    retire_looks(c)
}

/// Release 63b: every character already saved in a retired look (Ash, Misty, Brock), the one playing and the waiting
/// ones, is changed to the original trainer who replaced it. Only the look changes; a save that can't be read is left.
fn retire_looks(c: &Connection) -> rusqlite::Result<()> {
    for table in ["wild_saves", "wild_chars"] {
        let rows: Vec<(i64, String)> = {
            let mut st = c.prepare(&format!("SELECT rowid, data FROM {table} WHERE json_valid(data) AND json_extract(data, '$.look') IN ('ash', 'misty', 'brock')"))?;
            let rows = st.query_map([], |r| Ok((r.get(0)?, r.get(1)?)))?.collect::<rusqlite::Result<_>>()?;
            rows
        };
        for (rowid, raw) in rows {
            let Ok(mut v) = serde_json::from_str::<Value>(&raw) else { continue };
            let Some(old) = v.get("look").and_then(Value::as_str).map(str::to_string) else { continue };
            v["look"] = Value::from(super::current_look(&old));
            c.execute(&format!("UPDATE {table} SET data=?1 WHERE rowid=?2"), params![v.to_string(), rowid])?;
            tracing::info!("wild: a character in {table} changed from {old} to {}", super::current_look(&old));
        }
    }
    Ok(())
}

/// The name of a character's place in the list.
pub fn label(slot: u8) -> String {
    if slot == 0 { "Main Character".into() } else { format!("Character {}", slot + 1) }
}

/// Which character a player is playing now.
pub fn active_slot(c: &Connection, member: i64) -> rusqlite::Result<u8> {
    Ok(peek(c, member)?.slot)
}

/// A waiting character's save as stored (None: never played).
fn parked(c: &Connection, member: i64, slot: u8) -> rusqlite::Result<Option<Save>> {
    let raw: Option<String> = c.query_row("SELECT data FROM wild_chars WHERE member_id=?1 AND slot=?2", params![member, slot], |r| r.get(0)).optional()?;
    raw.map(|r| {
        serde_json::from_str::<Save>(&r).map_err(|e| {
            tracing::error!("wild character {slot} of member {member} can't be read: {e}");
            rusqlite::Error::FromSqlConversionFailure(0, rusqlite::types::Type::Text, Box::new(e))
        })
    })
    .transpose()
}

/// Any one of a player's characters, only to look at (a house shows who lives in it): the one playing or a waiting one.
pub fn peek_char(c: &Connection, member: i64, slot: u8) -> rusqlite::Result<Save> {
    let now = peek(c, member)?;
    if now.slot == slot {
        return Ok(now);
    }
    Ok(match parked(c, member, slot) {
        Ok(Some(mut s)) => {
            upgrade(&mut s);
            s.slot = slot;
            s
        }
        _ => Save { slot, ..Save::default() },
    })
}

/// A player's three characters, for the Characters screen.
pub fn list(c: &Connection, member: i64) -> rusqlite::Result<Value> {
    let playing = peek(c, member)?;
    let mut out = vec![];
    for slot in 0..SLOTS {
        let s = if slot == playing.slot { Some(playing.clone()) } else { parked(c, member, slot).ok().flatten() };
        let card = match s {
            Some(mut s) if !s.look.is_empty() => {
                upgrade(&mut s);
                let place = travel::map_region(&s.map).and_then(|r| REGION_NAMES.get(r).copied()).unwrap_or("");
                json!({ "slot": slot, "label": label(slot), "new": false, "name": s.name, "look": s.look, "level": s.level(),
                        "caught": s.caught.len(), "badges": s.badges.len(), "place": place, "starter": !s.starter.is_empty(),
                        "playing": slot == playing.slot })
            }
            _ => json!({ "slot": slot, "label": label(slot), "new": true, "playing": slot == playing.slot }),
        };
        out.push(card);
    }
    // Trades on offer (a switch calls them off: they name Pokémon of the character that offered them).
    let open_trades: i64 = c
        .query_row("SELECT COUNT(*) FROM wild_trades WHERE (from_id=?1 OR to_id=?1) AND status IN ('offered','accepted')", [member], |r| r.get(0))
        .unwrap_or(0);
    Ok(json!({ "characters": out, "playing": playing.slot, "open_trades": open_trades }))
}

/// Switches to another character: the one playing waits, the other comes in (a new one starts from the beginning).
/// Run inside a locked transaction. Err: why not (nothing is changed then).
pub fn switch(c: &Connection, member: i64, to: u8, now: i64) -> rusqlite::Result<Result<Save, String>> {
    if to >= SLOTS {
        return Ok(Err("Choose one of your three characters.".into()));
    }
    let cur = load(c, member)?;
    if cur.slot == to {
        return Ok(Ok(cur));
    }
    if pvp::busy(c, member)? {
        return Ok(Err("Finish your battle with the other trainer first.".into()));
    }
    // The other character first: one that can't be read is never swapped for a new one, and nothing moves.
    let mut next = match parked(c, member, to) {
        Ok(Some(s)) => s,
        Ok(None) => Save::default(),
        Err(_) => return Ok(Err("That character can't be loaded just now. The vault team has been told.".into())),
    };
    upgrade(&mut next);
    home_heal(&mut next, now);
    next.slot = to;
    // Newer than anything the game has seen, so a late answer about the other character never shows over this one.
    next.rev = next.rev.max(cur.rev) + 1;
    let data = serde_json::to_string(&cur).unwrap_or_default();
    c.execute(
        "INSERT INTO wild_chars(member_id, slot, data, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?4)
         ON CONFLICT(member_id, slot) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at",
        params![member, cur.slot, data, now],
    )?;
    c.execute("DELETE FROM wild_chars WHERE member_id=?1 AND slot=?2", params![member, to])?;
    store(c, member, &next, now)?;
    Ok(Ok(next))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn db() -> Connection {
        let c = Connection::open_in_memory().unwrap();
        super::super::migrate(&c).unwrap();
        c
    }

    /// The owner's rules: the main character keeps everything; the other two start new; switching back and forth loses
    /// nothing; each keeps its own Pokémon, coins, place and houses.
    #[test]
    fn three_characters_switch_without_losing_anything() {
        let c = db();
        let now = 1_800_000_000;
        let mut rng = Rng::seeded(26);
        let mut main = super::super::tests::trainer(&mut rng);
        main.money = 12_345;
        main.map = "azure".into();
        let main_mons = main.mons.len();
        store(&c, 7, &main, now).unwrap();
        c.execute("INSERT INTO wild_houses(house, owner, claimed) VALUES (3, 7, 1)", []).unwrap();
        let l = list(&c, 7).unwrap();
        assert_eq!(l["playing"], 0);
        assert_eq!(l["characters"][0]["label"], "Main Character");
        assert_eq!(l["characters"][1]["new"], true);

        // To Character 2: a new game.
        let two = switch(&c, 7, 1, now).unwrap().unwrap();
        assert!(two.look.is_empty() && two.mons.is_empty() && two.slot == 1);
        assert!(two.rev > main.rev);
        let mut two = load(&c, 7).unwrap();
        assert_eq!(two.slot, 1);
        two.look = "red".into();
        two.name = "Second".into();
        two.money = 50;
        store(&c, 7, &two, now).unwrap();
        // The main character waits, whole.
        let l = list(&c, 7).unwrap();
        assert_eq!((l["playing"].as_u64(), l["characters"][0]["new"].as_bool(), l["characters"][1]["name"].as_str()), (Some(1), Some(false), Some("Second")));
        assert_eq!(peek_char(&c, 7, 0).unwrap().money, 12_345);

        // Back to the main character: everything as it was.
        let back = switch(&c, 7, 0, now).unwrap().unwrap();
        assert_eq!((back.slot, back.money, back.mons.len(), back.map.as_str()), (0, 12_345, main_mons, "azure"));
        // Character 2 kept its own.
        assert_eq!(peek_char(&c, 7, 1).unwrap().money, 50);
        // Character 3 is new; the main character's house isn't theirs.
        switch(&c, 7, 2, now).unwrap().unwrap();
        assert_eq!(load(&c, 7).unwrap().slot, 2);
        assert!(switch(&c, 7, 3, now).unwrap().is_err());
        let n: i64 = c.query_row("SELECT COUNT(*) FROM wild_chars WHERE member_id=7", [], |r| r.get(0)).unwrap();
        assert_eq!(n, 2, "the two waiting characters are kept");
        // Switching to the one playing changes nothing.
        let same = switch(&c, 7, 2, now).unwrap().unwrap();
        assert_eq!(same.slot, 2);
    }

    /// A waiting character that can't be read is never swapped for a new one: the switch is refused and nothing moves.
    #[test]
    fn a_broken_character_is_never_replaced() {
        let c = db();
        let mut rng = Rng::seeded(3);
        let main = super::super::tests::trainer(&mut rng);
        store(&c, 9, &main, 1).unwrap();
        c.execute("INSERT INTO wild_chars(member_id, slot, data, created_at, updated_at) VALUES (9, 1, 'not a save', 1, 1)", []).unwrap();
        assert!(switch(&c, 9, 1, 2).unwrap().is_err());
        assert_eq!(load(&c, 9).unwrap().slot, 0);
        let raw: String = c.query_row("SELECT data FROM wild_chars WHERE member_id=9 AND slot=1", [], |r| r.get(0)).unwrap();
        assert_eq!(raw, "not a save");
    }

    /// Release 63b: characters already saved as Ash, Misty or Brock, playing or waiting, become Kai, Coral and Tobin;
    /// nothing else in the save changes, other looks stay, and an old page sending "ash" gets Kai.
    #[test]
    fn retired_looks_become_the_original_trainers() {
        let c = db();
        let mut rng = Rng::seeded(5);
        let mut main = super::super::tests::trainer(&mut rng);
        main.look = "ash".into();
        main.money = 4321;
        store(&c, 11, &main, 1).unwrap();
        let mut two = main.clone();
        two.look = "misty".into();
        two.slot = 1;
        c.execute("INSERT INTO wild_chars(member_id, slot, data, created_at, updated_at) VALUES (11, 1, ?1, 1, 1)", [serde_json::to_string(&two).unwrap()]).unwrap();
        let mut other = main.clone();
        other.look = "may".into();
        store(&c, 12, &other, 1).unwrap();
        c.execute("INSERT INTO wild_chars(member_id, slot, data, created_at, updated_at) VALUES (12, 1, 'not a save', 1, 1)", []).unwrap();
        retire_looks(&c).unwrap();
        let raw: String = c.query_row("SELECT data FROM wild_saves WHERE member_id=11", [], |r| r.get(0)).unwrap();
        let s: Save = serde_json::from_str(&raw).unwrap();
        assert_eq!((s.look.as_str(), s.money, s.mons.len()), ("kaiarden", 4321, main.mons.len()));
        assert_eq!(peek_char(&c, 11, 1).unwrap().look, "coral");
        assert_eq!(load(&c, 12).unwrap().look, "may");
        let raw: String = c.query_row("SELECT data FROM wild_chars WHERE member_id=12 AND slot=1", [], |r| r.get(0)).unwrap();
        assert_eq!(raw, "not a save");
        // a save read before the change is brought up to date too, and an old page's choice is taken as the new one
        let mut late = main.clone();
        late.look = "brock".into();
        upgrade(&mut late);
        assert_eq!(late.look, "tobin");
        let mut fresh = Save::default();
        set_character(&mut fresh, "ash", "Red", 1).unwrap();
        assert_eq!(fresh.look, "kaiarden");
        assert!(set_character(&mut fresh, "joy", "Red", 1).is_err());
    }
}
