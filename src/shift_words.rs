//! What is left of the Shift Desk's lists (src/desk.rs): how its attendance is worded, for the code of the Google Sheet the desk is in now. No people, no
//! addresses, no schedules (the owner, 19 Dec 2026: "remove the names/email from the website as well").

use rusqlite::{Connection, OptionalExtension};

/// The lists were dropped on 19 Dec 2026. Pieces of older versions of them could still lie in the unused parts of the file, so it is written anew once
/// (`user_version` says it was), with only what is in use. If that can't be done now, it is tried at the next start.
pub fn migrate(c: &Connection) -> rusqlite::Result<()> {
    c.execute_batch("CREATE TABLE IF NOT EXISTS shift_words(who INTEGER PRIMARY KEY, text TEXT NOT NULL)")?;
    if c.query_row("PRAGMA user_version", [], |r| r.get::<_, i64>(0))? < 1 {
        match c.execute_batch("VACUUM; PRAGMA user_version=1; PRAGMA wal_checkpoint(TRUNCATE);") {
            Ok(()) => eprintln!("the database is written anew"),
            Err(e) => eprintln!("the database is not written anew yet: {e}"),
        }
    }
    Ok(())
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
    fn what_was_deleted_is_not_in_the_file_any_more_and_the_rest_is() {
        let file = std::env::temp_dir().join(format!("shift-words-{}.db", std::process::id()));
        let left = || std::fs::read(&file).unwrap().windows(10).filter(|w| w == b"SECRETMARK").count();
        let c = Connection::open(&file).unwrap();
        c.execute_batch("PRAGMA journal_mode=WAL; PRAGMA secure_delete=OFF; CREATE TABLE other(x); CREATE TABLE old(x)").unwrap();
        for _ in 0..50 {
            c.execute("INSERT INTO old VALUES(?1)", ["SECRETMARK".repeat(900)]).unwrap();
        }
        c.execute_batch("INSERT INTO other VALUES('stays'); DROP TABLE old; PRAGMA wal_checkpoint(TRUNCATE)").unwrap();
        assert!(left() > 0);
        migrate(&c).unwrap();
        c.execute("INSERT INTO shift_words VALUES(4, 'Crew')", []).unwrap();
        migrate(&c).unwrap();
        assert_eq!((left(), read(&c, 4).unwrap(), read(&c, 5).unwrap()), (0, "Crew".into(), String::new()));
        assert_eq!(c.query_row("SELECT x FROM other", [], |r| r.get::<_, String>(0)).unwrap(), "stays");
        forget(&c, 4).unwrap();
        assert_eq!(read(&c, 4).unwrap(), "");
        drop(c);
        let _ = std::fs::remove_file(&file);
    }
}
