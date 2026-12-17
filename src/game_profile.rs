//! Who somebody is in Vault War (the owner, 13 Dec 2026: "Add an option in the yellow menu show Their profile pic | upload a
//! photo, In game name | edit, id number"). The name and the picture are the game's own: until somebody sets them they are those
//! of their trainer, and changing them never changes the trainer's. `who` is the trainer's number, 0 the vault's owner when they
//! play with the owner's key only.
use crate::members;
use rusqlite::{params, Connection, OptionalExtension};

pub fn migrate(c: &Connection) -> rusqlite::Result<()> {
    c.execute_batch("CREATE TABLE IF NOT EXISTS game_profiles(who INTEGER PRIMARY KEY, name TEXT NOT NULL DEFAULT '', name_key TEXT NOT NULL DEFAULT '', pic TEXT NOT NULL DEFAULT '')")
}

#[derive(Debug, Default, Clone, PartialEq)]
pub struct Profile {
    pub who: i64,
    pub name: String,
    pub pic: String,
    /// The picture is the game's own, not the trainer's.
    pub own_pic: bool,
}

pub fn of(c: &Connection, who: Option<i64>) -> rusqlite::Result<Profile> {
    let who = who.unwrap_or(0);
    let (site, avatar) = if who == 0 { ("Vault".to_string(), String::new()) } else { c.query_row("SELECT name, avatar FROM members WHERE id=?1", [who], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?))).optional()?.unwrap_or_default() };
    let (name, pic) = c.query_row("SELECT name, pic FROM game_profiles WHERE who=?1", [who], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?))).optional()?.unwrap_or_default();
    let own_pic = !pic.is_empty();
    let name = if name.trim().is_empty() { site } else { name };
    let name: String = name.chars().filter(|c| !c.is_control()).take(40).collect();
    Ok(Profile { who, name: if name.trim().is_empty() { "Vault".into() } else { name }, pic: if own_pic { pic } else { avatar }, own_pic })
}

/// What a name in the game may be: as a trainer's name, 2 to 16 letters, so that it fits over a head.
pub fn valid(raw: &str) -> Result<String, &'static str> {
    let name = members::valid_name(raw).map_err(|e| match e {
        e if e.contains("reserved") => "That Name Is Reserved",
        e if e.contains("2 to 24") || e.contains("at least") => "Use 2 To 16 Letters Or Numbers",
        _ => "Use Letters, Numbers, Spaces And - _ . Only",
    })?;
    if name.chars().count() > 16 {
        return Err("Use 2 To 16 Letters Or Numbers");
    }
    Ok(name)
}

/// Is this name (as `members::name_key` gives it) somebody else's, in the game or on the site?
pub fn taken(c: &Connection, who: i64, key: &str) -> rusqlite::Result<bool> {
    let taken: i64 = c.query_row("SELECT (SELECT COUNT(*) FROM game_profiles WHERE name_key=?1 AND who<>?2) + (SELECT COUNT(*) FROM members WHERE name_key=?1 AND id<>?2)", params![key, who], |r| r.get(0))?;
    Ok(taken > 0)
}

/// Gives somebody their name in the game. False when it is somebody else's, in the game or on the site.
pub fn rename(c: &Connection, who: Option<i64>, name: &str) -> rusqlite::Result<bool> {
    let (who, key) = (who.unwrap_or(0), members::name_key(name));
    if taken(c, who, &key)? {
        return Ok(false);
    }
    c.execute("INSERT INTO game_profiles(who,name,name_key) VALUES(?1,?2,?3) ON CONFLICT(who) DO UPDATE SET name=?2, name_key=?3", params![who, name, key])?;
    Ok(true)
}

/// A new picture ('' for the trainer's own again); the one there before, to be deleted.
pub fn set_pic(c: &Connection, who: Option<i64>, pic: &str) -> rusqlite::Result<String> {
    let who = who.unwrap_or(0);
    let old = c.query_row("SELECT pic FROM game_profiles WHERE who=?1", [who], |r| r.get::<_, String>(0)).optional()?.unwrap_or_default();
    c.execute("INSERT INTO game_profiles(who,pic) VALUES(?1,?2) ON CONFLICT(who) DO UPDATE SET pic=?2", params![who, pic])?;
    Ok(old)
}

/// Their trainer is gone, and so is this; the picture, to be deleted.
pub fn forget(c: &Connection, who: i64) -> rusqlite::Result<Vec<String>> {
    let pic = c.query_row("SELECT pic FROM game_profiles WHERE who=?1", [who], |r| r.get::<_, String>(0)).optional()?.filter(|p| !p.is_empty());
    c.execute("DELETE FROM game_profiles WHERE who=?1", [who])?;
    Ok(pic.into_iter().collect())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn db() -> Connection {
        let c = Connection::open_in_memory().unwrap();
        c.execute_batch("CREATE TABLE members(id INTEGER PRIMARY KEY, name TEXT, name_key TEXT, avatar TEXT)").unwrap();
        migrate(&c).unwrap();
        c.execute("INSERT INTO members VALUES(7,'Ash Ketchum','ashketchum','/uploads/t7.jpg'),(8,'Misty','misty','')", []).unwrap();
        c
    }

    #[test]
    fn until_it_is_set_it_is_the_trainers() {
        let c = db();
        assert_eq!(of(&c, Some(7)).unwrap(), Profile { who: 7, name: "Ash Ketchum".into(), pic: "/uploads/t7.jpg".into(), own_pic: false });
        assert_eq!(of(&c, None).unwrap().name, "Vault");
        assert!(rename(&c, Some(7), "RedCap").unwrap());
        assert_eq!(set_pic(&c, Some(7), "/uploads/g7-a.jpg").unwrap(), "");
        let p = of(&c, Some(7)).unwrap();
        assert_eq!((p.name.as_str(), p.pic.as_str(), p.own_pic), ("RedCap", "/uploads/g7-a.jpg", true));
        assert_eq!(c.query_row("SELECT name FROM members WHERE id=7", [], |r| r.get::<_, String>(0)).unwrap(), "Ash Ketchum", "the trainer keeps their name");
        assert_eq!(set_pic(&c, Some(7), "").unwrap(), "/uploads/g7-a.jpg", "the old picture is handed back to be deleted");
        assert_eq!(of(&c, Some(7)).unwrap().pic, "/uploads/t7.jpg");
    }

    #[test]
    fn nobody_takes_somebody_elses_name() {
        let c = db();
        assert!(!rename(&c, Some(8), "ash-ketchum").unwrap(), "a trainer's");
        assert!(rename(&c, Some(7), "Ash Ketchum").unwrap(), "their own");
        assert!(rename(&c, Some(7), "Red Cap").unwrap());
        assert!(!rename(&c, Some(8), "redcap").unwrap(), "a name in the game");
        assert!(rename(&c, None, "The Boss").unwrap());
        assert_eq!(of(&c, None).unwrap().name, "The Boss");
    }

    #[test]
    fn what_a_name_may_be() {
        assert_eq!(valid("  Red   Cap ").unwrap(), "Red Cap");
        assert!(valid("A").is_err() && valid("abcdefghijklmnopq").is_err() && valid("<b>x</b>").is_err() && valid("Admin").is_err());
    }

    #[test]
    fn it_goes_with_the_trainer() {
        let c = db();
        set_pic(&c, Some(7), "/uploads/g7-a.jpg").unwrap();
        assert_eq!(forget(&c, 7).unwrap(), ["/uploads/g7-a.jpg"]);
        assert!(!of(&c, Some(7)).unwrap().own_pic && forget(&c, 7).unwrap().is_empty());
    }
}
