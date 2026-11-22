//! The Frostveil Tundra's cable car (release 20e; the owner, 23 Nov 2026: "add a cable car. Connected to far location in the
//! region (without encounter) Trainers can ride on it. Up to two trainers at a time. Back and fort. Trainers have to climb
//! the cable car build first before riding").
//!
//! One gondola runs between Snowcrest Town's station and the station on Aurora Summit. Each station is a building with
//! its hall on the ground and the platform at the top of a long stair (static/wild-map.js `cableStation`); a trainer
//! boards only from the platform. The gondola waits `WAIT` seconds at the platform after the first trainer gets in (a
//! second may join), then crosses in `TRAVEL` seconds. It carries at most two, then it is at the other end: to go the
//! same way again it first comes back empty. No wild Pokémon on the way (`Save.cable_until`).

use super::*;
use rusqlite::Connection;

/// Seconds the gondola waits at the platform for a second trainer.
pub const WAIT: i64 = 6;
/// Seconds it takes to cross.
pub const TRAVEL: i64 = 18;
/// Trainers it carries.
pub const SEATS: usize = 2;
/// The line: (its id, the station maps at each end, their names).
pub const LINE: (&str, &str, &str, &str, &str) = ("frost", "cable_snowcrest", "cable_summit", "Snowcrest Town", "Aurora Summit");

fn table(c: &Connection) -> rusqlite::Result<()> {
    c.execute_batch("CREATE TABLE IF NOT EXISTS wild_cable(member INTEGER NOT NULL, line TEXT NOT NULL, dir TEXT NOT NULL, at INTEGER NOT NULL);")
}

/// When the gondola can next leave from `dir`'s end, given its last trip (when it started, which way), or None if it
/// can take a trainer now (`Some(0)`: join the trip about to leave).
pub fn wait_for(last: Option<(i64, &str)>, dir: &str, riders: usize, now: i64) -> Option<i64> {
    let Some((at, last_dir)) = last else { return None };
    let trip = WAIT + TRAVEL;
    if last_dir == dir && now < at + WAIT {
        return if riders < SEATS { Some(0) } else { Some(at + trip + trip - now) };
    }
    if now < at + trip {
        // On its way: across to the other end, then (if it went this way) back again.
        return Some(if last_dir == dir { at + 2 * trip - now } else { at + trip - now });
    }
    if last_dir == dir && now < at + 2 * trip {
        return Some(at + 2 * trip - now); // coming back empty
    }
    None
}

/// Boarding from the platform of the station the trainer is in.
pub fn board(c: &Connection, save: &mut Save, member: i64, now: i64) -> Result<Vec<Value>, String> {
    if save.battle.is_some() {
        return Err("Finish the battle first.".into());
    }
    let (line, a, b, an, bn) = LINE;
    let (dir, dest_map, dest_name) = if save.map == a { ("up", b, bn) } else if save.map == b { ("down", a, an) } else { return Err("Board the cable car at its station.".into()) };
    if save.y > 4 {
        return Err("Climb the stairs to the platform first.".into());
    }
    table(c).map_err(|e| e.to_string())?;
    let last: Option<(i64, String)> = c
        .query_row("SELECT at, dir FROM wild_cable WHERE line=?1 ORDER BY at DESC LIMIT 1", [line], |r| Ok((r.get(0)?, r.get(1)?)))
        .ok();
    let riders: Vec<i64> = match &last {
        Some((at, d)) if d == dir => c.prepare("SELECT member FROM wild_cable WHERE line=?1 AND at=?2 AND dir=?3").and_then(|mut s| s.query_map(rusqlite::params![line, at, dir], |r| r.get(0))?.collect()).map_err(|e| e.to_string())?,
        _ => vec![],
    };
    let start = match wait_for(last.as_ref().map(|(at, d)| (*at, d.as_str())), dir, riders.len(), now) {
        None => now,
        Some(0) if riders.contains(&member) => return Err("You're already aboard.".into()),
        Some(0) => last.as_ref().map_or(now, |l| l.0),
        Some(secs) => {
            return Err(if riders.len() >= SEATS && last.as_ref().is_some_and(|l| now < l.0 + WAIT) {
                format!("The cable car is full (two trainers). The next one leaves in about {secs} seconds.")
            } else {
                format!("The cable car is on its way. It will be here in about {secs} seconds.")
            })
        }
    };
    c.execute("INSERT INTO wild_cable(member, line, dir, at) VALUES(?1, ?2, ?3, ?4)", rusqlite::params![member, line, dir, start]).map_err(|e| e.to_string())?;
    c.execute("DELETE FROM wild_cable WHERE at < ?1", [now - 3600]).map_err(|e| e.to_string())?;
    let with: Vec<Value> = riders.iter().filter(|m| **m != member).filter_map(|m| peek(c, *m).ok()).map(|o| json!({ "name": o.name, "look": o.look })).collect();
    save.cable_until = start + WAIT + TRAVEL + 5;
    save.pending = None;
    save.riding.clear();
    let text = if with.is_empty() { format!("All aboard for {dest_name}!") } else { format!("All aboard for {dest_name}! You're riding with {}.", with[0]["name"].as_str().unwrap_or("another trainer")) };
    Ok(vec![json!({ "t": "cable", "dir": dir, "to": dest_map, "to_name": dest_name, "depart": start + WAIT, "travel": TRAVEL, "now": now, "with": with, "text": text })])
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn one_gondola_two_seats_back_and_forth() {
        assert_eq!(wait_for(None, "up", 0, 100), None, "no trips yet: it's here");
        assert_eq!(wait_for(Some((100, "up")), "up", 1, 103), Some(0), "a second trainer joins before it leaves");
        assert!(wait_for(Some((100, "up")), "up", 2, 103).unwrap() > 0, "two aboard: full");
        assert_eq!(wait_for(Some((100, "up")), "down", 0, 110), Some(100 + WAIT + TRAVEL - 110), "on its way up: the top waits for it");
        assert_eq!(wait_for(Some((100, "up")), "down", 0, 100 + WAIT + TRAVEL), None, "it's at the top now: down it goes");
        assert!(wait_for(Some((100, "up")), "up", 0, 100 + WAIT + TRAVEL + 1).unwrap() > 0, "up again: it must come back first");
        assert_eq!(wait_for(Some((100, "up")), "up", 0, 100 + 2 * (WAIT + TRAVEL)), None, "back at the bottom");
        let c = Connection::open_in_memory().unwrap();
        let mut s = Save::default();
        s.name = "A".into();
        s.map = "cable_snowcrest".into();
        s.y = 10;
        assert!(board(&c, &mut s, 1, 1000).unwrap_err().contains("stairs"), "only from the platform, at the top of the stairs");
        s.y = 2;
        let ev = board(&c, &mut s, 1, 1000).unwrap();
        assert_eq!(ev[0]["to"], "cable_summit");
        assert!(s.cable_until > 1000 + WAIT + TRAVEL, "no wild Pokémon on the way");
        let mut t = Save::default();
        t.name = "B".into();
        t.map = "cable_snowcrest".into();
        t.y = 2;
        let ev2 = board(&c, &mut t, 2, 1003).unwrap();
        assert_eq!(ev2[0]["depart"], ev[0]["depart"], "they ride together");
        let mut u = Save::default();
        u.map = "cable_snowcrest".into();
        u.y = 2;
        assert!(board(&c, &mut u, 3, 1004).unwrap_err().contains("full"), "a third waits");
        let mut d = Save::default();
        d.map = "cable_summit".into();
        d.y = 2;
        assert!(board(&c, &mut d, 4, 1010).is_err(), "the top waits while it's on its way up");
        assert!(board(&c, &mut d, 4, 1000 + WAIT + TRAVEL).is_ok(), "then down it goes");
    }
}
