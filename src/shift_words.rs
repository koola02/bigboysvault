//! What is left of the Shift Desk's lists (src/desk.rs): how its attendance is worded, for the code of the Google Sheet the desk is in now. No people, no
//! addresses, no schedules (the owner, 19 Dec 2026: "remove the names/email from the website as well").

use rusqlite::{Connection, OptionalExtension};

/// Once: the wording is kept, and the lists go, with every older version of them, written over and not only let go of.
pub fn migrate(c: &Connection) -> rusqlite::Result<()> {
    c.execute_batch("CREATE TABLE IF NOT EXISTS shift_words(who INTEGER PRIMARY KEY, text TEXT NOT NULL)")?;
    if c.query_row("SELECT 1 FROM sqlite_master WHERE type='table' AND name='shift_desk'", [], |_| Ok(())).optional()?.is_none() {
        return Ok(());
    }
    c.execute_batch(
        "PRAGMA secure_delete=ON;
         BEGIN IMMEDIATE;
         INSERT OR REPLACE INTO shift_words(who, text) SELECT who, json_extract(data, '$.starts.narrative') FROM shift_desk d
           WHERE rev=(SELECT MAX(rev) FROM shift_desk WHERE who=d.who) AND json_valid(data) AND trim(coalesce(json_extract(data, '$.starts.narrative'), ''))<>'';
         DROP TABLE shift_desk;
         COMMIT;
         PRAGMA secure_delete=OFF;",
    )
}

pub fn read(c: &Connection, who: i64) -> rusqlite::Result<String> {
    Ok(c.query_row("SELECT text FROM shift_words WHERE who=?1", [who], |r| r.get(0)).optional()?.unwrap_or_default())
}

/// The trainer's account is deleted: this too.
pub fn forget(c: &Connection, who: i64) -> rusqlite::Result<()> {
    c.execute("DELETE FROM shift_words WHERE who=?1", [who]).map(|_| ())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_newest_wording_stays_and_every_list_goes() {
        let c = Connection::open_in_memory().unwrap();
        c.execute_batch("CREATE TABLE shift_desk(who INTEGER NOT NULL, rev INTEGER NOT NULL, data TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(who, rev))").unwrap();
        for (who, rev, data) in [(4, 1, r#"{"people":[{"name":"Ash"}],"starts":{"narrative":"Old"}}"#), (4, 2, r#"{"people":[{"name":"Ash"}],"starts":{"narrative":"Crew\n\u2022 [Lates] late"}}"#), (5, 1, r#"{"people":[]}"#), (6, 1, "not a list")] {
            c.execute("INSERT INTO shift_desk VALUES(?1, ?2, ?3, 0)", rusqlite::params![who, rev, data]).unwrap();
        }
        migrate(&c).unwrap();
        migrate(&c).unwrap();
        assert_eq!((read(&c, 4).unwrap().as_str(), read(&c, 5).unwrap().as_str()), ("Crew\n\u{2022} [Lates] late", ""));
        assert_eq!(c.query_row("SELECT COUNT(*) FROM sqlite_master WHERE name='shift_desk'", [], |r| r.get::<_, i64>(0)).unwrap(), 0);
        forget(&c, 4).unwrap();
        assert_eq!(read(&c, 4).unwrap(), "");
    }
}
