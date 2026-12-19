//! The Shift Desk (the owner, 18 Dec 2026: "Build a space first where i can insert all the list and info. To access, add it in the menu but only Hayme can
//! see"): one trainer's own lists for planning a team's shifts: the people with their days and hours, the queues, the counts for the report, and notes.
//! The site only keeps them, for that trainer alone (src/desk.rs); nothing of them is in this project, which is public.
//!
//! All of it is one text, kept whole: a save says which one it started from (`rev`), so that a page left open on another device never writes over newer
//! lists, and the ones before are kept a while, to go back.

use rusqlite::{params, Connection, OptionalExtension, Transaction, TransactionBehavior};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, HashSet};

/// How many of them are kept.
const KEPT: i64 = 30;
const PEOPLE: usize = 600;
const LINES: usize = 60;
const NOTES: usize = 40_000;
const LONG: usize = 20_000;
/// How many shifts' reports are kept.
const SHIFTS: usize = 40;

pub fn migrate(c: &Connection) -> rusqlite::Result<()> {
    c.execute_batch("CREATE TABLE IF NOT EXISTS shift_desk(who INTEGER NOT NULL, rev INTEGER NOT NULL, data TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(who, rev))")
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Default)]
#[serde(default)]
pub struct Person {
    pub id: u32,
    pub name: String,
    /// What they are called in the other system, if anything else.
    pub alias: String,
    /// A shift lead, not an agent.
    pub lead: bool,
    /// What an agent always does when they have a shift: "chat" (Live Chat), "fpoc", or "" (the queues).
    pub task: String,
    /// Their name where the messages are sent, for mentioning them.
    pub tag: String,
    /// Their working days: 1 Sunday, 2 Monday, 4 Tuesday ... 64 Saturday, added up.
    pub days: u8,
    /// "AM", "PM", or "" when it isn't known.
    pub shift: String,
    /// Their team leader.
    pub team: String,
    /// Not working for now: kept, and left out of every count.
    pub off: bool,
    /// Their own hours, when they aren't their shift's: minutes after midnight.
    pub from: Option<u16>,
    pub to: Option<u16>,
}

/// Something pasted and kept as it is: a list, rules, how a thing is done.
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Default)]
#[serde(default)]
pub struct Pasted {
    pub id: u32,
    pub name: String,
    /// What it is, or what to do with it.
    pub about: String,
    pub text: String,
}

/// What is typed in by hand for one shift's report: names, one on each line.
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Default)]
#[serde(default)]
pub struct Alloc {
    pub leaves: String,
    pub vr: String,
    pub rdot: String,
    pub lates: String,
    pub ob: String,
    pub fyi: String,
    /// Nothing: as it begins each time (`Starts`).
    pub huddle: Option<String>,
    pub backlog: Option<String>,
    pub notable: Option<String>,
    /// The report as it was changed by hand, if it was.
    pub edit: Option<Edit>,
    /// The endorsement, the same way.
    pub ends: Option<Edit>,
    /// The attendance in sentences, the same way; how it is worded is in `Starts`.
    pub narr: Option<Edit>,
}

/// A report changed by hand: how it was made (`base`), and how it reads since. What changes in it afterwards is found with the two (static/shift-desk.js `carry`).
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Default)]
#[serde(default)]
pub struct Edit {
    pub base: String,
    pub text: String,
}

/// What is in those boxes before anything is typed.
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Default)]
#[serde(default)]
pub struct Starts {
    pub huddle: String,
    pub backlog: String,
    pub notable: String,
    /// The wording of the attendance, with blanks that are filled in (static/shift-desk.js `narrate`).
    pub narrative: String,
}

/// A message that is sent with a shift's report under it: to whom, what is on top (with blanks that are filled in, static/shift-desk.js `fill`), and whether the
/// report comes from the tasks on, or whole.
#[derive(Serialize, Deserialize, Debug, Clone, PartialEq, Default)]
#[serde(default)]
pub struct Message {
    pub id: u32,
    pub name: String,
    pub top: String,
    pub tasks: bool,
}

/// When a shift begins and ends, in minutes after midnight.
#[derive(Serialize, Deserialize, Debug, Clone, Copy, PartialEq)]
pub struct Hours {
    pub lead: bool,
    pub pm: bool,
    pub from: u16,
    pub to: u16,
}

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
#[serde(default)]
pub struct Desk {
    pub people: Vec<Person>,
    pub queues: Vec<String>,
    /// What is counted at the end of a shift.
    pub counts: Vec<String>,
    pub hours: Vec<Hours>,
    pub notes: String,
    pub boxes: Vec<Pasted>,
    /// Which of the shift leads it belongs to (0: not said): their shift is the one the report is for.
    pub me: u32,
    /// For each shift ("2026-12-21 PM"), what was typed in for its report; the last ones.
    pub alloc: BTreeMap<String, Alloc>,
    pub messages: Vec<Message>,
    pub starts: Starts,
}
impl Default for Desk {
    fn default() -> Desk {
        let h = |lead, pm, from: u16, to: u16| Hours { lead, pm, from: from * 60, to: to * 60 };
        Desk { people: vec![], queues: vec![], counts: vec![], hours: vec![h(false, false, 8, 20), h(false, true, 20, 8), h(true, false, 7, 19), h(true, true, 19, 7)], notes: String::new(), boxes: vec![], me: 0, alloc: BTreeMap::new(), messages: vec![], starts: Starts::default() }
    }
}

fn line(s: &str) -> String {
    s.split_whitespace().collect::<Vec<_>>().join(" ").chars().filter(|c| !c.is_control()).take(80).collect::<String>().trim().to_string()
}
fn lines(l: &[String]) -> Vec<String> {
    let mut seen = HashSet::new();
    l.iter().map(|s| line(s)).filter(|s| !s.is_empty() && seen.insert(s.to_lowercase())).take(LINES).collect()
}

/// Several lines, as they were written.
fn whole(s: &str, most: usize) -> String {
    s.replace("\r\n", "\n").chars().filter(|c| !c.is_control() || *c == '\n' || *c == '\t').take(most).collect()
}

impl Desk {
    /// Tidied, and everybody with a number of their own; or what is wrong with it, in plain words.
    pub fn clean(mut self) -> Result<Desk, String> {
        if self.people.len() > PEOPLE {
            return Err(format!("That's more than {PEOPLE} people. Remove some first."));
        }
        const MOST: u32 = 1_000_000;
        let (mut names, mut ids) = (HashSet::new(), HashSet::new());
        let mut last = self.people.iter().map(|p| p.id).filter(|id| *id < MOST).max().unwrap_or(0);
        for p in &mut self.people {
            (p.name, p.alias, p.team, p.tag) = (line(&p.name), line(&p.alias), line(&p.team), line(p.tag.trim_start_matches('@')));
            if p.name.is_empty() {
                return Err("Somebody on the list has no name.".into());
            }
            if !names.insert(p.name.to_lowercase()) {
                return Err(format!("{} is on the list twice.", p.name));
            }
            p.days &= 127;
            if p.lead || !["chat", "fpoc"].contains(&p.task.as_str()) {
                p.task.clear();
            }
            if !matches!((p.from, p.to), (Some(a), Some(b)) if a < 1440 && b < 1440) {
                (p.from, p.to) = (None, None);
            }
            if !["AM", "PM"].contains(&p.shift.as_str()) {
                p.shift.clear();
            }
            if p.id == 0 || p.id >= MOST || !ids.insert(p.id) {
                last += 1;
                p.id = last;
                ids.insert(last);
            }
        }
        if !self.people.iter().any(|p| p.lead && p.id == self.me) {
            self.me = 0;
        }
        self.people.sort_by_key(|p| p.name.to_lowercase());
        (self.queues, self.counts) = (lines(&self.queues), lines(&self.counts));
        self.messages.truncate(LINES);
        for (i, m) in self.messages.iter_mut().enumerate() {
            (m.id, m.name, m.top) = (i as u32 + 1, line(&m.name), whole(&m.top, 4000));
        }
        for a in self.alloc.values_mut() {
            for t in [&mut a.leaves, &mut a.vr, &mut a.rdot, &mut a.lates, &mut a.ob] {
                *t = whole(t, 6000);
            }
            a.fyi = whole(&a.fyi, LONG);
            for t in [&mut a.huddle, &mut a.backlog, &mut a.notable].into_iter().flatten() {
                *t = whole(t, LONG);
            }
            for e in [&mut a.edit, &mut a.ends, &mut a.narr] {
                *e = e.take().map(|e| Edit { base: whole(&e.base, LONG), text: whole(&e.text, LONG) }).filter(|e| !e.text.trim().is_empty() && e.text != e.base);
            }
        }
        for t in [&mut self.starts.huddle, &mut self.starts.backlog, &mut self.starts.notable, &mut self.starts.narrative] {
            *t = whole(t, 6000);
        }
        self.alloc.retain(|k, a| k.len() == 13 && k.is_ascii() && (a.edit.is_some() || a.ends.is_some() || a.narr.is_some() || a.huddle.is_some() || a.backlog.is_some() || a.notable.is_some() || ![&a.leaves, &a.vr, &a.rdot, &a.lates, &a.ob, &a.fyi].iter().all(|t| t.trim().is_empty())));
        while self.alloc.len() > SHIFTS {
            self.alloc.pop_first();
        }
        let given = std::mem::take(&mut self.hours);
        self.hours = Desk::default().hours.iter().map(|h| given.iter().find(|x| x.lead == h.lead && x.pm == h.pm && x.from < 1440 && x.to < 1440).copied().unwrap_or(*h)).collect();
        self.notes = whole(&self.notes, NOTES);
        self.boxes.retain(|b| !(b.about.trim().is_empty() && b.text.trim().is_empty()));
        if self.boxes.len() > LINES {
            return Err(format!("That's more than {LINES} boxes. Remove some first."));
        }
        let mut next = self.boxes.iter().map(|b| b.id).filter(|id| *id < MOST).max().unwrap_or(0);
        for b in &mut self.boxes {
            (b.name, b.about, b.text) = (line(&b.name), whole(&b.about, 4000), whole(&b.text, NOTES));
            if b.name.is_empty() {
                b.name = "No Name".into();
            }
            if b.id == 0 || b.id >= MOST {
                next += 1;
                b.id = next;
            }
        }
        Ok(self)
    }
}

/// What was asked of whoever looks after the site, to be done to the lists the next time they are opened (src/desk.rs `inbox`): so that nobody's name has to
/// be in this project for it.
#[derive(Deserialize, Debug, Default)]
#[serde(default)]
pub struct Inbox {
    pub people: Vec<Patch>,
    pub me: Option<u32>,
    pub messages: Option<Vec<Message>>,
    pub starts: Option<Starts>,
    /// What to say when it is done.
    pub note: String,
}
/// Changes to somebody: only to the one with this number and this name.
#[derive(Deserialize, Debug, Default)]
#[serde(default)]
pub struct Patch {
    pub id: u32,
    pub name: String,
    pub task: Option<String>,
    pub tag: Option<String>,
    pub remove: bool,
}
impl Inbox {
    pub fn apply(&self, desk: &mut Desk) {
        for x in &self.people {
            let is = |p: &Person| p.id == x.id && p.name == x.name;
            if x.remove {
                desk.people.retain(|p| !is(p));
            } else if let Some(p) = desk.people.iter_mut().find(|p| is(p)) {
                p.task = x.task.clone().unwrap_or(std::mem::take(&mut p.task));
                p.tag = x.tag.clone().unwrap_or(std::mem::take(&mut p.tag));
            }
        }
        desk.me = self.me.unwrap_or(desk.me);
        if let Some(m) = &self.messages {
            desk.messages = m.clone();
        }
        if let Some(s) = &self.starts {
            let d = &mut desk.starts;
            for (to, from) in [(&mut d.huddle, &s.huddle), (&mut d.backlog, &s.backlog), (&mut d.notable, &s.notable), (&mut d.narrative, &s.narrative)] {
                if !from.is_empty() {
                    *to = from.clone();
                }
            }
        }
    }
}

/// The lists as they are now, which ones those are, and whether there are any before.
pub fn read(c: &Connection, who: i64) -> rusqlite::Result<(i64, Desk, bool)> {
    let now: Option<(i64, String)> = c.query_row("SELECT rev, data FROM shift_desk WHERE who=?1 ORDER BY rev DESC LIMIT 1", [who], |r| Ok((r.get(0)?, r.get(1)?))).optional()?;
    let Some((rev, data)) = now else { return Ok((0, Desk::default(), false)) };
    let before: i64 = c.query_row("SELECT COUNT(*) FROM shift_desk WHERE who=?1 AND rev<?2", [who, rev], |r| r.get(0))?;
    let desk = serde_json::from_str(&data).map_err(|e| rusqlite::Error::ToSqlConversionFailure(Box::new(e)))?;
    Ok((rev, desk, before > 0))
}

/// Keeps `desk`, if nothing newer than `rev` is there. False: there is.
pub fn save(c: &Connection, who: i64, rev: i64, desk: &Desk, at: i64) -> rusqlite::Result<bool> {
    let data = serde_json::to_string(desk).map_err(|e| rusqlite::Error::ToSqlConversionFailure(Box::new(e)))?;
    let tx = Transaction::new_unchecked(c, TransactionBehavior::Immediate)?;
    let (now, old, _) = read(&tx, who)?;
    if now != rev {
        return Ok(false);
    }
    if old != *desk {
        tx.execute("INSERT INTO shift_desk(who, rev, data, at) VALUES(?1, ?2, ?3, ?4)", params![who, rev + 1, data, at])?;
        tx.execute("DELETE FROM shift_desk WHERE who=?1 AND rev<=?2", [who, rev + 1 - KEPT])?;
    }
    tx.commit()?;
    Ok(true)
}

/// Back to the lists before `rev`. They get a number of their own, so that a page still showing `rev` can't write over them. False: something newer is there, or nothing is before it.
pub fn undo(c: &Connection, who: i64, rev: i64, at: i64) -> rusqlite::Result<bool> {
    let tx = Transaction::new_unchecked(c, TransactionBehavior::Immediate)?;
    let (now, _, before) = read(&tx, who)?;
    if now != rev || !before {
        return Ok(false);
    }
    tx.execute("DELETE FROM shift_desk WHERE who=?1 AND rev=?2", [who, rev])?;
    tx.execute("UPDATE shift_desk SET rev=?2, at=?3 WHERE who=?1 AND rev=(SELECT MAX(rev) FROM shift_desk WHERE who=?1)", [who, rev + 1, at])?;
    tx.commit()?;
    Ok(true)
}

/// The trainer's account is deleted: their lists too.
pub fn forget(c: &Connection, who: i64) -> rusqlite::Result<()> {
    c.execute("DELETE FROM shift_desk WHERE who=?1", [who]).map(|_| ())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn with(names: &[&str]) -> Desk {
        Desk { people: names.iter().map(|n| Person { name: n.to_string(), days: 255, shift: "pm?".into(), ..Default::default() }).collect(), ..Default::default() }
    }

    #[test]
    fn lists_are_tidied_and_a_name_is_there_once() {
        let d = with(&["  Misty   Lake ", "Ash Oak"]).clean().unwrap();
        assert_eq!(d.people.iter().map(|p| (p.name.as_str(), p.days, p.shift.as_str())).collect::<Vec<_>>(), [("Ash Oak", 127, ""), ("Misty Lake", 127, "")]);
        assert!(d.people[0].id > 0 && d.people[0].id != d.people[1].id);
        assert_eq!(d.clone().clean().unwrap(), d, "their numbers stay");
        let own = |from, to| Desk { people: vec![Person { name: "Ash".into(), from, to, ..Default::default() }], ..Default::default() }.clean().unwrap().people[0].from;
        assert_eq!((own(Some(420), Some(1140)), own(Some(420), None), own(Some(420), Some(1440))), (Some(420), None, None));
        // (a list kept before there were own hours)
        assert_eq!(serde_json::from_str::<Desk>(r#"{"people":[{"id":1,"name":"Ash"}]}"#).unwrap().people[0].to, None);
        assert!(with(&["Ash Oak", "ash  oak"]).clean().unwrap_err().contains("twice"));
        assert!(with(&[" "]).clean().is_err());
        let mut d = with(&["Ash", "Misty", "Extra"]).clean().unwrap();
        d.people[0].lead = true;
        let i: Inbox = serde_json::from_str(r#"{"people":[{"id":2,"name":"Misty","task":"chat"},{"id":3,"name":"Somebody Else","remove":true},{"id":1,"name":"Extra","remove":true}],"me":1}"#).unwrap();
        (d.people[0].id, d.people[1].id, d.people[2].id) = (1, 3, 2);
        i.apply(&mut d);
        let d = d.clean().unwrap();
        assert_eq!((d.people.iter().map(|p| (p.name.as_str(), p.task.as_str())).collect::<Vec<_>>(), d.me), (vec![("Ash", ""), ("Extra", ""), ("Misty", "chat")], 1), "only whoever has that number and that name");
        let b = Desk { boxes: vec![Pasted { name: " A  List ".into(), text: "One\tTwo\r\n\n  Three".into(), ..Default::default() }, Pasted::default()], ..Default::default() }.clean().unwrap().boxes;
        assert_eq!(b, [Pasted { id: 1, name: "A List".into(), about: String::new(), text: "One\tTwo\n\n  Three".into() }], "kept as it was pasted");
        let day = |n: u32| (format!("2026-{:02}-{:02} PM", n / 28 + 1, n % 28 + 1), Alloc { vr: "Ash\r\nMisty".into(), ..Default::default() });
        let a = Desk { alloc: (0..70).map(day).chain([("nonsense".into(), day(1).1), ("2026-12-01 AM".into(), Alloc::default())]).collect(), ..Default::default() }.clean().unwrap().alloc;
        assert_eq!((a.len(), a.last_key_value().unwrap().0.as_str(), a.values().next().unwrap().vr.as_str()), (SHIFTS, "2026-03-14 PM", "Ash\nMisty"), "the last ones stay");
        let by_hand = |base: &str, text: &str| Desk { alloc: [("2026-12-21 PM".to_string(), Alloc { edit: Some(Edit { base: base.into(), text: text.into() }), ..Default::default() })].into(), ..Default::default() }.clean().unwrap().alloc;
        assert_eq!((by_hand("One", "Two")["2026-12-21 PM"].edit.clone(), by_hand("One", "One").len(), by_hand("One", " ").len()), (Some(Edit { base: "One".into(), text: "Two".into() }), 0, 0), "a report changed by hand stays, and only then");
        let q = Desk { queues: vec![" One ".into(), "one".into(), "".into(), "Two".into()], hours: vec![], ..Default::default() }.clean().unwrap();
        assert_eq!((q.queues, q.hours.len()), (vec!["One".to_string(), "Two".into()], 4));
    }

    #[test]
    fn an_older_page_never_writes_over_newer_lists_and_there_is_a_way_back() {
        let c = Connection::open_in_memory().unwrap();
        migrate(&c).unwrap();
        assert_eq!(read(&c, 4).unwrap(), (0, Desk::default(), false));
        let (a, b) = (with(&["Ash"]).clean().unwrap(), with(&["Ash", "Misty"]).clean().unwrap());
        assert!(save(&c, 4, 0, &a, 1).unwrap());
        assert!(!save(&c, 4, 0, &b, 2).unwrap(), "it began from nothing, and something is there");
        assert!(save(&c, 4, 1, &b, 2).unwrap() && save(&c, 4, 2, &b, 3).unwrap());
        assert_eq!(read(&c, 4).unwrap(), (2, b.clone(), true), "the same again is no new one");
        assert_eq!(read(&c, 5).unwrap().0, 0, "somebody else has none of it");
        assert!(undo(&c, 4, 2, 4).unwrap());
        assert_eq!(read(&c, 4).unwrap(), (3, a.clone(), false));
        assert!(!save(&c, 4, 2, &b, 5).unwrap() && !undo(&c, 4, 3, 5).unwrap());
        for rev in 3..50 {
            assert!(save(&c, 4, rev, &Desk { notes: rev.to_string(), ..a.clone() }, 6).unwrap());
        }
        assert_eq!(c.query_row("SELECT COUNT(*) FROM shift_desk", [], |r| r.get::<_, i64>(0)).unwrap(), KEPT);
        forget(&c, 4).unwrap();
        assert_eq!(read(&c, 4).unwrap().0, 0);
    }
}
