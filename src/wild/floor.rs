//! How worn each patch of ground is (release 20b; the owner, 23 Nov 2026: "Implement a dynamic floor activity system
//! that tracks how frequently each individual area of the map floor is stepped on by trainers. The more frequently a
//! floor area is stepped on, the lower the Pokémon encounter probability becomes. To avoid spamming on the same place.
//! Gradually goes back to normal after a few hours or days").
//!
//! Every map is cut into patches of 4 × 4 tiles. Each step a trainer reports (every trainer, together) adds to its
//! patch's wear, and wear halves every 6 hours. A wild Pokémon then turns up there 1 ÷ (1 + wear ÷ 40) as often: a patch
//! walked over 40 times lately gives half as many, 120 times a quarter, never less than a quarter. A patch walked to
//! pieces is back to normal in about a day and a half when left alone.

use rusqlite::{Connection, OptionalExtension};

/// Tiles to a side of a patch.
pub const PATCH: i32 = 4;
/// Seconds for wear to halve.
pub const HALF_LIFE: f64 = 6.0 * 3600.0;
/// Wear at which wild Pokémon turn up half as often.
pub const HALF_AT: f64 = 40.0;
/// The fewest, as a share of the usual.
pub const LEAST: f64 = 0.25;
/// Most steps one report can add (a trainer can't wear a patch faster than walking over it).
pub const MOST_STEPS: f64 = 12.0;

fn table(c: &Connection) -> rusqlite::Result<()> {
    c.execute_batch("CREATE TABLE IF NOT EXISTS wild_floor(map TEXT NOT NULL, patch INTEGER NOT NULL, wear REAL NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(map, patch));")
}
pub fn patch(x: i32, y: i32) -> i64 {
    i64::from(y.max(0) / PATCH) * 1000 + i64::from(x.max(0) / PATCH)
}
/// Wear left after `secs` seconds.
pub fn faded(wear: f64, secs: i64) -> f64 {
    wear * 0.5f64.powf(secs.max(0) as f64 / HALF_LIFE)
}
/// How often wild Pokémon turn up on ground this worn, as a share of the usual.
pub fn share(wear: f64) -> f64 {
    (1.0 / (1.0 + wear.max(0.0) / HALF_AT)).max(LEAST)
}
/// The patch's wear now.
pub fn wear(c: &Connection, map: &str, x: i32, y: i32, now: i64) -> rusqlite::Result<f64> {
    table(c)?;
    let row: Option<(f64, i64)> = c.query_row("SELECT wear, at FROM wild_floor WHERE map=?1 AND patch=?2", rusqlite::params![map, patch(x, y)], |r| Ok((r.get(0)?, r.get(1)?))).optional()?;
    Ok(row.map_or(0.0, |(w, at)| faded(w, now - at)))
}
/// A trainer walked `steps` steps onto (x, y).
pub fn walked(c: &Connection, map: &str, x: i32, y: i32, steps: f64, now: i64) -> rusqlite::Result<()> {
    if steps <= 0.0 {
        return Ok(());
    }
    let w = wear(c, map, x, y, now)? + steps.min(MOST_STEPS);
    c.execute("INSERT INTO wild_floor(map, patch, wear, at) VALUES(?1, ?2, ?3, ?4) ON CONFLICT(map, patch) DO UPDATE SET wear=excluded.wear, at=excluded.at", rusqlite::params![map, patch(x, y), w, now])?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn worn_ground_gives_fewer_pokemon_and_recovers() {
        assert!((share(0.0) - 1.0).abs() < 1e-9, "untouched ground: as usual");
        assert!((share(40.0) - 0.5).abs() < 1e-9, "40 steps lately: half as often");
        assert!((share(10_000.0) - LEAST).abs() < 1e-9, "never below a quarter");
        assert!((faded(80.0, 6 * 3600) - 40.0).abs() < 1e-6, "halves in 6 hours");
        assert!(share(faded(400.0, 36 * 3600)) > 0.85, "back to about normal in a day and a half");
        let c = Connection::open_in_memory().unwrap();
        for _ in 0..30 {
            walked(&c, "valley", 10, 10, 3.0, 1000).unwrap();
        }
        let w = wear(&c, "valley", 11, 9, 1000).unwrap();
        assert!((w - 90.0).abs() < 1e-6, "the same 4 × 4 patch: {w}");
        assert!(wear(&c, "valley", 20, 10, 1000).unwrap() == 0.0, "another patch is untouched");
        assert!(share(wear(&c, "valley", 10, 10, 1000 + 12 * 3600).unwrap()) > share(w), "it recovers");
        walked(&c, "valley", 10, 10, 500.0, 1000).unwrap();
        assert!(wear(&c, "valley", 10, 10, 1000).unwrap() <= 90.0 + MOST_STEPS + 1e-9, "one report adds at most a few steps");
    }
}
