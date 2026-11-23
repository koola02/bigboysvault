//! Trading between trainers. (Split out of src/wild.rs in release 18l; nothing in it changed.)

use super::*;

// ---------------------------------------------------------------- trading

/// Trainer Level needed to trade (the owner, 21 Nov 2026).
pub const TRADE_MIN_LEVEL: u32 = 5;
/// An offer stays open this long.
pub const TRADE_HOURS: i64 = 24;

/// What a Pokémon counts as for trading. Only like for like (the owner, 21 Nov 2026): Legendary for Legendary, Mythical
/// for Mythical, shiny for shiny, shiny Legendary for shiny Legendary, and ordinary for ordinary.
pub fn trade_class(m: &Mon) -> &'static str {
    let s = m.data();
    if !s.costume.is_empty() {
        return if m.shiny { "Shiny Special" } else { "Special" }; // release 27a: costume for costume
    }
    match (s.myth, s.legend && !s.myth, m.shiny) {
        (true, _, true) => "Shiny Mythical",
        (true, _, false) => "Mythical",
        (_, true, true) => "Shiny Legendary",
        (_, true, false) => "Legendary",
        (_, _, true) => "Shiny",
        _ => "Ordinary",
    }
}

/// The coins a trainer pays for the Pokémon they receive, by its rarity (the owner: "cost to each trade per rarity").
pub fn trade_fee(m: &Mon) -> u64 {
    let s = m.data();
    match (if m.shiny { sp_shiny_tier(s) } else { sp_tier(s) }).as_str() {
        // Release 28a: a third of what they were (the owner: "adjust accordingly for everything gold related").
        "divine" | "special" => 5_000,
        "shiny_legendary" => 3_300,
        "legendary" => 2_500,
        "ultra_rare" => 1_700,
        "very_rare" => 350,
        "rare" => 170,
        "uncommon" => 70,
        _ => 30,
    }
}

/// What the offer was made on: if either Pokémon changes before the trade (levels up, evolves), the trade is off.
pub fn snapshot(m: &Mon) -> String {
    format!("{}|{}|{}", m.sp, m.level, m.shiny)
}

/// Whether this trainer may put this Pokémon in a trade. `locked`: their Pokémon already in another open trade.
pub fn can_trade(save: &Save, id: u64, locked: &[u64]) -> Result<(), String> {
    if save.level() < TRADE_MIN_LEVEL {
        return Err(format!("Trading opens at Trainer Level {TRADE_MIN_LEVEL}."));
    }
    let m = save.mon(id).ok_or("That Pokémon isn't there any more.")?;
    let name = &m.data().name;
    if m.away {
        return Err(format!("{name} is at the Training Center."));
    }
    if locked.contains(&id) {
        return Err(format!("{name} is already in another trade."));
    }
    if save.battle.as_ref().is_some_and(|b| b.mine == id || b.fought.contains(&id)) {
        return Err(format!("{name} is in a battle."));
    }
    if save.mons.len() < 2 {
        return Err("A trainer keeps at least one Pokémon.".into());
    }
    Ok(())
}

/// Like for like, or why not.
pub fn check_pair(give: &Mon, want: &Mon) -> Result<(), String> {
    let (a, b) = (trade_class(give), trade_class(want));
    if a != b {
        let what = |c: &str| if c == "Ordinary" { "an ordinary Pokémon".to_string() } else { format!("a {c} Pokémon") };
        return Err(format!("{} is {}, so it can only be traded for {}. {} is {}.", give.data().name, what(a).trim_start_matches("a ").trim_start_matches("an "), what(a), want.data().name, what(b)));
    }
    Ok(())
}

pub(crate) fn take_mon(save: &mut Save, id: u64) -> Option<Mon> {
    let i = save.mons.iter().position(|m| m.id == id)?;
    let m = save.mons.remove(i);
    save.party.retain(|p| *p != id);
    save.favorites.retain(|p| *p != id);
    if save.buddy == id {
        save.buddy = 0;
    }
    if save.party.is_empty() {
        if let Some(first) = save.mons.iter().find(|m| !m.away) {
            save.party.push(first.id);
        }
    }
    Some(m)
}

/// Swaps two Pokémon between two trainers, both paying their fee. A Pokémon that evolves by trading evolves on arrival.
/// Returns the note each trainer finds in their game afterwards.
pub fn execute_trade(a: &mut Save, give: u64, b: &mut Save, want: u64, a_name: &str, b_name: &str, now: i64) -> Result<(String, String), String> {
    let ga = a.mon(give).ok_or("The offered Pokémon isn't there any more.")?.clone();
    let wb = b.mon(want).ok_or("The asked-for Pokémon isn't there any more.")?.clone();
    check_pair(&ga, &wb)?;
    let (fee_a, fee_b) = (trade_fee(&wb), trade_fee(&ga));
    if a.money < fee_a {
        return Err(format!("{a_name} needs {fee_a} coins for the trade fee."));
    }
    if b.money < fee_b {
        return Err(format!("{b_name} needs {fee_b} coins for the trade fee."));
    }
    a.money -= fee_a;
    b.money -= fee_b;
    let mut to_b = take_mon(a, give).expect("checked");
    let mut to_a = take_mon(b, want).expect("checked");
    for m in [&mut to_a, &mut to_b] {
        m.caught = now;
        m.friend = 70;
    }
    let (ida, _) = a.add_mon(to_a);
    let (idb, _) = b.add_mon(to_b);
    let mut notes = vec![];
    for (save, id, other) in [(&mut *a, ida, b_name), (&mut *b, idb, a_name)] {
        let (name, sp, shiny, into) = {
            let m = save.mon(id).expect("just added");
            (m.data().name.clone(), m.sp.clone(), m.shiny, m.data().evolves.iter().find(|e| e.kind == "trade" && gender_ok(e, m)).map(|e| e.into.clone()))
        };
        save.seen.insert(sp.clone());
        save.caught.insert(sp.clone());
        if shiny {
            save.shiny_caught.insert(sp);
        }
        let mut note = format!("Trade complete! {other} sent you {name}.");
        if let Some(into) = into {
            let mut ev = vec![];
            ask_evolution(save, id, &into, &mut ev);
            let new = species(&into).map(|s| s.name.clone()).unwrap_or_default();
            note.push_str(&format!(" {name} can evolve into {new}: you choose in the game."));
        }
        notes.push(note);
    }
    Ok((notes[0].clone(), notes[1].clone()))
}

pub fn trade_migrate(c: &Connection) -> rusqlite::Result<()> {
    c.execute_batch(
        "CREATE TABLE IF NOT EXISTS wild_trades(
           id INTEGER PRIMARY KEY AUTOINCREMENT, from_id INTEGER NOT NULL, to_id INTEGER NOT NULL,
           give INTEGER NOT NULL, want INTEGER NOT NULL, give_snap TEXT NOT NULL, want_snap TEXT NOT NULL,
           status TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '');
         CREATE INDEX IF NOT EXISTS idx_wild_trades_from ON wild_trades(from_id, status);
         CREATE INDEX IF NOT EXISTS idx_wild_trades_to ON wild_trades(to_id, status);",
    )
}

/// A trainer's Pokémon in open trades (they can't be offered again or sent to train).
pub fn locked_mons(c: &Connection, member: i64) -> rusqlite::Result<Vec<u64>> {
    let mut st = c.prepare(
        "SELECT give FROM wild_trades WHERE from_id=?1 AND status IN ('offered','accepted')
         UNION SELECT want FROM wild_trades WHERE to_id=?1 AND status IN ('offered','accepted')",
    )?;
    let v = st.query_map([member], |r| r.get::<_, i64>(0))?.collect::<Result<Vec<_>, _>>()?;
    Ok(v.into_iter().map(|x| x as u64).collect())
}

/// Offers older than a day close by themselves.
pub fn expire_trades(c: &Connection, now: i64) -> rusqlite::Result<usize> {
    c.execute("UPDATE wild_trades SET status='expired', updated=?1 WHERE status IN ('offered','accepted') AND created < ?2", params![now, now - TRADE_HOURS * 3600])
}
