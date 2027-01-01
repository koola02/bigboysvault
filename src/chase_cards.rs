//! The cards somebody is chasing (src/chase.rs): sections with a name, and in each the photos of cards, with a price and a note typed by hand.
//! The photos are files of their own beside the database; `file` is their name without its ending. A card can be in several sections (`also`): then they
//! share one photo, which is deleted with the last of them.

use rusqlite::{params, Connection, OptionalExtension};

/// The most cards one person can keep here, so the photos can't fill the disk the site lives on.
pub const MOST: i64 = 10_000;
/// The most sections.
pub const SECTIONS: i64 = 50;

pub fn migrate(c: &Connection) -> rusqlite::Result<()> {
    c.execute_batch(
        "CREATE TABLE IF NOT EXISTS chase_sections(id INTEGER PRIMARY KEY AUTOINCREMENT, who INTEGER NOT NULL, name TEXT NOT NULL);
         CREATE TABLE IF NOT EXISTS chase_cards(id INTEGER PRIMARY KEY AUTOINCREMENT, who INTEGER NOT NULL, section INTEGER NOT NULL, file TEXT NOT NULL, price REAL, note TEXT NOT NULL DEFAULT '');
         CREATE INDEX IF NOT EXISTS idx_chase_cards ON chase_cards(who, section, id);
         CREATE TABLE IF NOT EXISTS chase_hunt(who INTEGER PRIMARY KEY, rev INTEGER NOT NULL, list TEXT NOT NULL);",
    )?;
    // When it came out, as 2026-12-31, or nothing. A few words on what it is ("Japan Exclusive"), to filter by. And whether the price is in dollars (1) or pesos (0): it is kept as it was typed.
    if c.query_row("SELECT COUNT(*) FROM pragma_table_info('chase_cards') WHERE name='released'", [], |r| r.get::<_, i64>(0))? == 0 {
        c.execute_batch("ALTER TABLE chase_cards ADD COLUMN released TEXT NOT NULL DEFAULT ''; ALTER TABLE chase_cards ADD COLUMN usd INTEGER NOT NULL DEFAULT 0; ALTER TABLE chase_cards ADD COLUMN about TEXT NOT NULL DEFAULT ''")?;
    }
    Ok(())
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct Card {
    pub id: i64,
    pub price: Option<f64>,
    pub note: String,
    pub released: String,
    pub usd: bool,
    pub about: String,
    /// The other sections it is in as well.
    pub also: Vec<i64>,
}

#[derive(Debug, Clone, PartialEq, serde::Serialize)]
pub struct Section {
    pub id: i64,
    pub name: String,
    pub cards: Vec<Card>,
}

/// The sections in the order they were made, the newest card first in each.
pub fn all(c: &Connection, who: i64) -> rusqlite::Result<Vec<Section>> {
    let mut st = c.prepare("SELECT id, name FROM chase_sections WHERE who=?1 ORDER BY id")?;
    let mut out = st.query_map([who], |r| Ok(Section { id: r.get(0)?, name: r.get(1)?, cards: vec![] }))?.collect::<Result<Vec<_>, _>>()?;
    let mut at: std::collections::HashMap<String, Vec<i64>> = Default::default();
    for x in c.prepare("SELECT DISTINCT file, section FROM chase_cards WHERE who=?1 ORDER BY section")?.query_map([who], |r| Ok((r.get(0)?, r.get(1)?)))? {
        let (file, section) = x?;
        at.entry(file).or_default().push(section);
    }
    let mut st = c.prepare("SELECT id, price, note, released, usd, about, file FROM chase_cards WHERE who=?1 AND section=?2 ORDER BY id DESC")?;
    for s in &mut out {
        let also = |file: String| at.get(&file).map(|l| l.iter().copied().filter(|x| *x != s.id).collect()).unwrap_or_default();
        s.cards = st.query_map([who, s.id], |r| Ok(Card { id: r.get(0)?, price: r.get(1)?, note: r.get(2)?, released: r.get(3)?, usd: r.get(4)?, about: r.get(5)?, also: also(r.get(6)?) }))?.collect::<Result<Vec<_>, _>>()?;
    }
    Ok(out)
}

/// A new section (`id` 0), or another name for one that is there. False: there is no such section, or there are too many.
pub fn name_section(c: &Connection, who: i64, id: i64, name: &str) -> rusqlite::Result<bool> {
    if id == 0 {
        return Ok(c.execute("INSERT INTO chase_sections(who, name) SELECT ?1, ?2 WHERE (SELECT COUNT(*) FROM chase_sections WHERE who=?1) < ?3", params![who, name, SECTIONS])? == 1);
    }
    Ok(c.execute("UPDATE chase_sections SET name=?3 WHERE id=?2 AND who=?1", params![who, id, name])? == 1)
}

/// Of these photos, those no card has any more.
fn unused(c: &Connection, who: i64, mut files: Vec<String>) -> rusqlite::Result<Vec<String>> {
    files.sort();
    files.dedup();
    let mut st = c.prepare("SELECT 1 FROM chase_cards WHERE who=?1 AND file=?2")?;
    let mut out = vec![];
    for f in files {
        if !st.exists(params![who, f])? {
            out.push(f);
        }
    }
    Ok(out)
}

/// The section goes with the cards in it. The photos to delete come back: those of cards that are in no other section.
pub fn remove_section(c: &Connection, who: i64, id: i64) -> rusqlite::Result<Vec<String>> {
    let t = c.unchecked_transaction()?;
    let files = t.prepare("DELETE FROM chase_cards WHERE who=?1 AND section=?2 RETURNING file")?.query_map([who, id], |r| r.get(0))?.collect::<Result<Vec<_>, _>>()?;
    t.execute("DELETE FROM chase_sections WHERE who=?1 AND id=?2", [who, id])?;
    let files = unused(&t, who, files)?;
    t.commit()?;
    Ok(files)
}

/// Is there room for one more card in this section?
pub fn room(c: &Connection, who: i64, section: i64) -> rusqlite::Result<Option<bool>> {
    c.query_row("SELECT (SELECT COUNT(*) FROM chase_cards WHERE who=?1) < ?3 FROM chase_sections WHERE who=?1 AND id=?2", params![who, section, MOST], |r| r.get(0)).optional()
}

/// False: the section was removed meanwhile.
pub fn add(c: &Connection, who: i64, section: i64, file: &str) -> rusqlite::Result<bool> {
    Ok(c.execute("INSERT INTO chase_cards(who, section, file) SELECT ?1, id, ?3 FROM chase_sections WHERE who=?1 AND id=?2", params![who, section, file])? == 1)
}

/// The same cards in another section as well, each with its price, its note and all, in the order given. How many were added: one that is there already
/// is not, nor one that is gone. Nothing: there is no room for them.
pub fn also(c: &Connection, who: i64, ids: &[i64], section: i64) -> rusqlite::Result<Option<usize>> {
    let t = c.unchecked_transaction()?;
    let mut st = t.prepare(
        "INSERT INTO chase_cards(who, section, file, price, note, released, usd, about) SELECT who, ?3, file, price, note, released, usd, about FROM chase_cards a WHERE who=?1 AND id=?2
         AND EXISTS(SELECT 1 FROM chase_sections WHERE who=?1 AND id=?3) AND NOT EXISTS(SELECT 1 FROM chase_cards b WHERE b.who=?1 AND b.section=?3 AND b.file=a.file)",
    )?;
    let mut n = 0;
    // (the newest is shown first, so the last one goes in first)
    for id in ids.iter().rev() {
        n += st.execute([who, *id, section])?;
    }
    drop(st);
    if t.query_row("SELECT COUNT(*) FROM chase_cards WHERE who=?1", [who], |r| r.get::<_, i64>(0))? > MOST {
        return Ok(None);
    }
    t.commit()?;
    Ok(Some(n))
}

pub fn file(c: &Connection, who: i64, id: i64) -> rusqlite::Result<Option<String>> {
    c.query_row("SELECT file FROM chase_cards WHERE who=?1 AND id=?2", [who, id], |r| r.get(0)).optional()
}

/// Whole sections put in by hand (src/chase.rs, `handed_in`): of each its name, and its photos in the order they are shown. Into a section of that name
/// that is there already they are added.
#[derive(serde::Deserialize)]
pub struct Ready {
    pub section: String,
    pub cards: Vec<New>,
}

#[derive(serde::Deserialize)]
pub struct New {
    /// Its old number, for a card that is put back: that is its place among the others.
    pub id: Option<i64>,
    pub file: String,
    pub note: String,
    #[serde(default)]
    pub released: String,
    pub price: Option<f64>,
    #[serde(default)]
    pub usd: bool,
    #[serde(default)]
    pub about: String,
}

pub fn take_in(c: &Connection, who: i64, l: &[Ready]) -> rusqlite::Result<()> {
    let t = c.unchecked_transaction()?;
    for r in l {
        let there = t.query_row("SELECT id FROM chase_sections WHERE who=?1 AND name=?2 ORDER BY id LIMIT 1", params![who, r.section], |x| x.get::<_, i64>(0)).optional()?;
        let section = match there {
            Some(id) => id,
            None => {
                t.execute("INSERT INTO chase_sections(who, name) VALUES(?1, ?2)", params![who, r.section])?;
                t.last_insert_rowid()
            }
        };
        // (the newest is shown first, so the last one goes in first)
        for x in r.cards.iter().rev() {
            t.execute(
                "INSERT INTO chase_cards(id, who, section, file, note, released, price, usd, about) VALUES(CASE WHEN EXISTS(SELECT 1 FROM chase_cards WHERE id=?9) THEN NULL ELSE ?9 END, ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
                params![who, section, x.file, x.note, x.released, x.price, x.usd, x.about, x.id],
            )?;
        }
    }
    t.commit()
}

/// Its price, its note, what it is in a few words, when it came out and the section it is in. False: there is no such card, or no such section.
pub fn change(c: &Connection, who: i64, id: i64, (price, usd): (Option<f64>, bool), note: &str, about: &str, released: &str, section: i64) -> rusqlite::Result<bool> {
    Ok(c.execute("UPDATE chase_cards SET price=?3, note=?4, section=?5, released=?6, usd=?7, about=?8 WHERE who=?1 AND id=?2 AND EXISTS(SELECT 1 FROM chase_sections WHERE who=?1 AND id=?5)", params![who, id, price, note, section, released, usd, about])? == 1)
}

/// The photos to delete come back: those of cards that are in no other section.
pub fn remove(c: &Connection, who: i64, ids: &[i64]) -> rusqlite::Result<Vec<String>> {
    let t = c.unchecked_transaction()?;
    let mut files = vec![];
    for id in ids {
        files.extend(t.query_row("DELETE FROM chase_cards WHERE who=?1 AND id=?2 RETURNING file", [who, *id], |r| r.get::<_, String>(0)).optional()?);
    }
    let files = unused(&t, who, files)?;
    t.commit()?;
    Ok(files)
}

/// The account is deleted: this too. The photos to delete come back.
pub fn forget(c: &Connection, who: i64) -> rusqlite::Result<Vec<String>> {
    let files = c.prepare("DELETE FROM chase_cards WHERE who=?1 RETURNING file")?.query_map([who], |r| r.get(0))?.collect::<Result<Vec<_>, _>>()?;
    c.execute("DELETE FROM chase_sections WHERE who=?1", [who])?;
    c.execute("DELETE FROM chase_hunt WHERE who=?1", [who])?;
    Ok(files)
}

/// Card Hunt: what somebody looks for in the shops and groups of other sites, one tap each (static/card-hunt.js). Kept as one list.
#[derive(Debug, Clone, PartialEq, serde::Serialize, serde::Deserialize)]
pub struct Hunt {
    /// Goes up with every change, so an old page can't write over a newer list. 0: nothing was changed yet.
    pub rev: i64,
    pub finds: Vec<Find>,
    pub groups: Vec<Group>,
}

/// One thing to look for, in each of the ways sellers write it, and the most to pay in pesos.
#[derive(Debug, Clone, PartialEq, serde::Serialize, serde::Deserialize)]
pub struct Find {
    pub name: String,
    pub words: Vec<String>,
    pub max: Option<f64>,
}

#[derive(Debug, Clone, PartialEq, serde::Serialize, serde::Deserialize)]
pub struct Group {
    pub name: String,
    pub url: String,
}

/// The list; before the first change, searches for the packs of sleeves (the owner's trainer, 2 Jan 2027).
pub fn hunt(c: &Connection, who: i64) -> rusqlite::Result<Hunt> {
    let kept = c.query_row("SELECT rev, list FROM chase_hunt WHERE who=?1", [who], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?))).optional()?;
    if let Some((rev, list)) = kept {
        let h = serde_json::from_str::<Hunt>(&list).unwrap_or(Hunt { rev, finds: vec![], groups: vec![] });
        return Ok(Hunt { rev, ..h });
    }
    let find = |name: &str, words: &[&str]| Find { name: name.into(), words: words.iter().map(|w| w.to_string()).collect(), max: None };
    Ok(Hunt {
        rev: 0,
        finds: vec![
            find("Pokémon Center Sleeves", &["pokemon center sleeves", "pokemon center card sleeves"]),
            find("ETB Sleeves", &["etb sleeves", "pokemon etb sleeves"]),
            find("UPC Sleeves", &["ultra premium collection sleeves", "upc sleeves"]),
            find("Any Pokémon Sleeves", &["pokemon sleeves sealed", "pokemon card sleeves"]),
        ],
        groups: vec![],
    })
}

/// More searches at the end of the list; not those whose name is there already.
pub fn add_finds(c: &Connection, who: i64, more: Vec<Find>) -> rusqlite::Result<bool> {
    let mut h = hunt(c, who)?;
    for f in more {
        if !h.finds.iter().any(|x| x.name == f.name) {
            h.finds.push(f);
        }
    }
    keep_hunt(c, who, &h)
}

/// Keeps the list. False: it was changed somewhere else since (`rev`).
pub fn keep_hunt(c: &Connection, who: i64, h: &Hunt) -> rusqlite::Result<bool> {
    let list = serde_json::to_string(h).unwrap_or_default();
    Ok(if h.rev == 0 {
        c.execute("INSERT OR IGNORE INTO chase_hunt(who, rev, list) VALUES(?1, 1, ?2)", params![who, list])?
    } else {
        c.execute("UPDATE chase_hunt SET rev=rev+1, list=?3 WHERE who=?1 AND rev=?2", params![who, h.rev, list])?
    } == 1)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn what_is_hunted_is_kept_and_an_old_page_does_not_write_over_it() {
        let c = Connection::open_in_memory().unwrap();
        migrate(&c).unwrap();
        let first = hunt(&c, 1).unwrap();
        assert_eq!((first.rev, first.finds.len(), first.groups.len()), (0, 4, 0));
        let mut h = Hunt { finds: vec![Find { name: "A Card".into(), words: vec!["a card".into()], max: Some(500.0) }], ..first.clone() };
        assert!(keep_hunt(&c, 1, &h).unwrap());
        h.rev = 1;
        assert_eq!(hunt(&c, 1).unwrap(), h);
        assert!(!keep_hunt(&c, 1, &first).unwrap(), "the page from before");
        assert!(keep_hunt(&c, 1, &h).unwrap() && !keep_hunt(&c, 1, &h).unwrap());
        assert_eq!((hunt(&c, 1).unwrap().rev, hunt(&c, 2).unwrap()), (2, first.clone()));
        let more = |name: &str| vec![Find { name: name.into(), words: vec!["x".into()], max: None }];
        assert!(add_finds(&c, 1, more("B Card")).unwrap() && add_finds(&c, 1, more("B Card")).unwrap());
        assert_eq!(hunt(&c, 1).unwrap().finds.iter().map(|f| f.name.as_str()).collect::<Vec<_>>(), ["A Card", "B Card"]);
        forget(&c, 1).unwrap();
        assert_eq!(hunt(&c, 1).unwrap(), first);
        assert!(add_finds(&c, 1, more("B Card")).unwrap());
        assert_eq!(hunt(&c, 1).unwrap().finds.len(), 5, "beside the first ones");
    }

    #[test]
    fn each_person_has_their_own_sections_and_cards() {
        let c = Connection::open_in_memory().unwrap();
        migrate(&c).unwrap();
        assert!(name_section(&c, 1, 0, "Chase Cards").unwrap() && name_section(&c, 1, 0, "Later").unwrap() && name_section(&c, 2, 0, "Theirs").unwrap());
        let s = |who| all(&c, who).unwrap();
        let (a, b, other) = (s(1)[0].id, s(1)[1].id, s(2)[0].id);
        assert!(add(&c, 1, a, "one").unwrap() && add(&c, 1, a, "two").unwrap());
        assert!(!add(&c, 1, other, "x").unwrap(), "not in somebody else's section");
        let two = s(1)[0].cards[0].id;
        assert_eq!(file(&c, 1, two).unwrap().as_deref(), Some("two"), "the newest comes first");
        assert_eq!(file(&c, 2, two).unwrap(), None);
        assert!(change(&c, 1, two, (Some(1250.5), true), "Near Mint", "Japan Exclusive", "2026-01-30", b).unwrap());
        assert!(!change(&c, 1, two, (None, false), "", "", "", other).unwrap() && !change(&c, 2, two, (None, false), "", "", "", other).unwrap());
        assert_eq!(s(1)[1].cards, [Card { id: two, price: Some(1250.5), note: "Near Mint".into(), released: "2026-01-30".into(), usd: true, about: "Japan Exclusive".into(), also: vec![] }]);
        assert!(name_section(&c, 1, b, "Soon").unwrap() && !name_section(&c, 2, b, "No").unwrap());
        assert_eq!(s(1)[1].name, "Soon");
        assert_eq!(remove(&c, 2, &[two]).unwrap(), Vec::<String>::new());
        assert_eq!(remove_section(&c, 2, a).unwrap(), Vec::<String>::new());
        assert_eq!(remove_section(&c, 1, a).unwrap(), ["one"]);
        assert_eq!(remove(&c, 1, &[two]).unwrap(), ["two"]);
        assert_eq!(room(&c, 1, b).unwrap(), Some(true));
        assert_eq!(room(&c, 1, other).unwrap(), None);
        add(&c, 1, b, "three").unwrap();
        assert_eq!(forget(&c, 1).unwrap(), ["three"]);
        assert!(s(1).is_empty() && s(2).len() == 1);
        take_in(&c, 1, &serde_json::from_str::<Vec<Ready>>(r#"[{"section":"Sleeves","cards":[{"file":"f1","note":"First","price":5,"released":"2025-02-03"},{"file":"f2","note":"Second","price":null}]}]"#).unwrap()).unwrap();
        assert_eq!(s(1)[0].cards.iter().map(|x| x.note.as_str()).collect::<Vec<_>>(), ["First", "Second"]);
        assert_eq!((s(1)[0].cards[0].price, s(1)[0].cards[0].released.as_str()), (Some(5.0), "2025-02-03"));

        // one card in two sections: the photo is there until the last of them is gone
        name_section(&c, 1, 0, "Chasing").unwrap();
        let (list, chasing, first, second) = (s(1)[0].id, s(1)[1].id, s(1)[0].cards[0].id, s(1)[0].cards[1].id);
        let to = |who, ids: &[i64], section| also(&c, who, ids, section).unwrap();
        assert_eq!((to(1, &[first], chasing), to(1, &[first], chasing), to(1, &[first], list)), (Some(1), Some(0), Some(0)));
        assert_eq!((to(1, &[first], other), to(2, &[first], other)), (Some(0), Some(0)));
        assert_eq!((s(1)[0].cards[0].also.as_slice(), s(1)[1].cards[0].also.as_slice(), s(1)[0].cards[1].also.len()), (&[chasing][..], &[list][..], 0));
        assert_eq!((s(1)[1].cards[0].note.as_str(), s(1)[1].cards[0].price), ("First", Some(5.0)));
        assert_eq!(remove(&c, 1, &[first]).unwrap(), Vec::<String>::new());
        assert_eq!(s(1)[1].cards[0].also.len(), 0);
        // put back, in its old place
        let back = |id: i64| serde_json::from_str::<Vec<Ready>>(&format!(r#"[{{"section":"Sleeves","cards":[{{"id":{id},"file":"f1","note":"First","price":null}}]}}]"#)).unwrap();
        remove(&c, 1, &[second]).unwrap();
        take_in(&c, 1, &back(first)).unwrap();
        assert_eq!((s(1).len(), s(1)[0].cards[0].id, s(1)[0].cards[0].also.as_slice()), (2, first, &[chasing][..]));
        take_in(&c, 1, &back(first)).unwrap();
        assert_eq!(s(1)[0].cards.len(), 2, "a number that is taken: the next one");
        assert_eq!(remove_section(&c, 1, chasing).unwrap(), Vec::<String>::new());
        assert_eq!(remove_section(&c, 1, list).unwrap(), ["f1"]);

        // many at once
        name_section(&c, 1, 0, "Many").unwrap();
        name_section(&c, 1, 0, "Picked").unwrap();
        let (many, picked) = (s(1)[0].id, s(1)[1].id);
        for f in ["m1", "m2", "m3"] {
            add(&c, 1, many, f).unwrap();
        }
        let ids = s(1)[0].cards.iter().map(|x| x.id).collect::<Vec<_>>();
        assert_eq!((to(1, &ids[1..2], picked), to(1, &ids, picked)), (Some(1), Some(2)), "only those that are not there yet");
        assert_eq!(remove(&c, 1, &ids).unwrap(), Vec::<String>::new());
        let ids = s(1)[1].cards.iter().map(|x| x.id).collect::<Vec<_>>();
        assert_eq!(remove(&c, 2, &ids).unwrap(), Vec::<String>::new());
        assert_eq!(remove(&c, 1, &ids).unwrap(), ["m1", "m2", "m3"]);
        // no more than there is room for, and then none of them
        c.execute("WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM n WHERE x<?1) INSERT INTO chase_cards(who, section, file) SELECT 1, ?2, 'x'||x FROM n", params![MOST - 1, many]).unwrap();
        let ids = s(1)[0].cards.iter().take(2).map(|x| x.id).collect::<Vec<_>>();
        assert_eq!((to(1, &ids, picked), s(1)[1].cards.len(), to(1, &ids[..1], picked)), (None, 0, Some(1)));
    }
}
