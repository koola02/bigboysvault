//! What the admins set in the game's own menu instead of the game's numbers (the owner, 14 Dec 2026: "add all titans and shadows in the
//! character admin menu where we can adjust their stats/ damage", "add titan and fountain damage and other things that could deal damage",
//! "and their movement speed and attack speed. Anything that can be adjusted").
//!
//! One list of names and numbers (`base.fountain`: 3000), kept in one setting. A number that isn't in it is the game's own, which stays
//! where it always was, beside what it is for: `get("base.fountain", FOUNTAIN)`. Every game that is open hears from the live answers
//! (src/draft_live.rs, `tv`) that something has been changed, and fetches it all again (static/draft-tune.js). The characters' own stats
//! are kept apart, as before (src/draft.rs, `person`); changing one of those counts as a change here too.

use crate::{with_db, App, Res};
use axum::extract::State;
use axum::http::{HeaderMap, StatusCode};
use axum::Json;
use serde_json::{json, Value};
use std::collections::BTreeMap;
use std::sync::atomic::{AtomicU32, Ordering};
use std::sync::RwLock;

const KEY: &str = "draft_tune";
/// No more names than this, and no number bigger than this.
const MANY: usize = 2000;
const MOST: f64 = 1_000_000.0;

type Map = BTreeMap<String, f64>;
static NOW: RwLock<Map> = RwLock::new(BTreeMap::new());
// One more with each change, as long as the server runs: from the clock at the start, so that a game still open from before notices too.
/// The characters' own stats that are set (src/draft.rs), for the AI players.
static PEOPLE: RwLock<BTreeMap<String, Map>> = RwLock::new(BTreeMap::new());
static TURN: AtomicU32 = AtomicU32::new(0);

/// The number `key` goes by: the admins', or the game's own.
pub fn get(key: &str, own: f64) -> f64 {
    NOW.read().ok().and_then(|m| m.get(key).copied()).unwrap_or(own)
}
/// (for the long measurements: a number as if the admins had set it)
#[cfg(test)]
pub fn put(key: &str, v: f64) {
    NOW.write().unwrap().insert(key.into(), v);
}
#[cfg(test)]
thread_local! {
    static HERE: std::cell::RefCell<Map> = const { std::cell::RefCell::new(BTreeMap::new()) };
}
/// (for a check: one of a character's stats as if the admins had set it, for this check alone; not a number: no more)
#[cfg(test)]
pub fn only_here(id: &str, key: &str, v: f64) {
    HERE.with_borrow_mut(|h| if v.is_nan() { h.remove(&format!("{id}.{key}")) } else { h.insert(format!("{id}.{key}"), v) });
}
/// The same, between these two whatever was set: where the server's own sums would break.
pub fn within(key: &str, own: f64, least: f64, most: f64) -> f64 {
    get(key, own).clamp(least, most)
}
/// So many hundredths (100: as the game has it).
pub fn part(key: &str) -> f64 {
    within(key, 100.0, 0.0, 10_000.0) / 100.0
}
pub fn turn() -> u32 {
    TURN.load(Ordering::Relaxed)
}
/// Something about the characters or these numbers has changed: every open game asks for it again.
pub fn changed() {
    TURN.fetch_add(1, Ordering::Relaxed);
}

/// The characters' stats have been read again.
pub fn people(all: Value) {
    let of = |v: &Value| v.as_object().map(|o| o.iter().filter_map(|(k, v)| v.as_f64().map(|n| (k.clone(), n))).collect::<Map>()).unwrap_or_default();
    if let (Some(o), Ok(mut now)) = (all.as_object(), PEOPLE.write()) {
        *now = o.iter().map(|(id, v)| (id.clone(), of(v))).collect();
    }
}
/// One of a character's stats, if the admins set it.
pub fn stat(id: &str, key: &str) -> Option<f64> {
    #[cfg(test)]
    if let Some(v) = HERE.with_borrow(|h| h.get(&format!("{id}.{key}")).copied()) {
        return Some(v);
    }
    PEOPLE.read().ok()?.get(id)?.get(key).copied()
}

fn named(k: &str) -> bool {
    !k.is_empty() && k.len() <= 48 && k.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'.' || b == b'_')
}
fn clean(m: Map) -> Map {
    m.into_iter().filter(|(k, v)| named(k) && v.is_finite()).map(|(k, v)| (k, (v.clamp(0.0, MOST) * 1000.0).round() / 1000.0)).take(MANY).collect()
}
fn read(c: &rusqlite::Connection) -> rusqlite::Result<Map> {
    Ok(clean(marcuru_rs::blocks::setting(c, KEY)?.and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default()))
}
/// `new`: what is changed; a name without a number goes back to the game's own.
fn write(c: &rusqlite::Connection, new: &BTreeMap<String, Option<f64>>) -> rusqlite::Result<Map> {
    let tx = rusqlite::Transaction::new_unchecked(c, rusqlite::TransactionBehavior::Immediate)?;
    let mut m = read(&tx)?;
    for (k, v) in new {
        match v {
            Some(v) => m.insert(k.clone(), *v),
            None => m.remove(k),
        };
    }
    let m = clean(m);
    marcuru_rs::blocks::set_setting(&tx, KEY, &serde_json::to_string(&m).unwrap_or_else(|_| "{}".into()))?;
    tx.commit()?;
    Ok(m)
}

/// The balance of 15 Dec 2026 (GPTcode/docs/balance): the owner said yes to new numbers, also where they had set their own. Those go by the game's own from
/// now on, once; everything else they set stays. What was set before is kept beside it, whole, in `draft_tune_before`.
const NEW: [&str; 9] = ["gold.second", "creep.every", "rule.kill", "base.blow", "base.away", "c.kaede.reload", "c.russguy.reload", "c.taurion.reload", "c.reaper.reload"];
const BEFORE: &str = "draft_tune_before";
fn rebalance(c: &rusqlite::Connection) -> rusqlite::Result<()> {
    let tx = rusqlite::Transaction::new_unchecked(c, rusqlite::TransactionBehavior::Immediate)?;
    if marcuru_rs::blocks::setting(&tx, BEFORE)?.is_some() {
        return Ok(());
    }
    let mut m = read(&tx)?;
    let people: Value = serde_json::from_str(&crate::draft::rebalance(&tx)?).unwrap_or_default();
    marcuru_rs::blocks::set_setting(&tx, BEFORE, &json!({ "set": &m, "people": people }).to_string())?;
    m.retain(|k, _| !NEW.contains(&k.as_str()) && !(k.starts_with("c.") && k.ends_with(".hp")));
    marcuru_rs::blocks::set_setting(&tx, KEY, &serde_json::to_string(&m).unwrap_or_else(|_| "{}".into()))?;
    tx.commit()
}

/// (the owner, 15 Dec 2026: "Study each attacks and make their attacks balance", src/draft_kits.rs) Kairi's small ball goes by the game's own number again, once: two at a time, 8 each, it
/// took more than a marksman's shots. What was set for everybody is kept beside it, whole, in `draft_kits_before`.
const KITS: &str = "draft_kits_before";
fn kits(c: &rusqlite::Connection) -> rusqlite::Result<()> {
    let tx = rusqlite::Transaction::new_unchecked(c, rusqlite::TransactionBehavior::Immediate)?;
    if marcuru_rs::blocks::setting(&tx, KITS)?.is_some() {
        return Ok(());
    }
    marcuru_rs::blocks::set_setting(&tx, KITS, &crate::draft::own_ball(&tx)?)?;
    tx.commit()
}

/// (the owner, 15 Dec 2026: "Set xp levels mark based on our numbers", levels from XP alone) What a level takes goes by the game's own numbers, once. What was set is kept beside it in `draft_levels_before`.
const LEVELS: &str = "draft_levels_before";
fn levels(c: &rusqlite::Connection) -> rusqlite::Result<()> {
    let tx = rusqlite::Transaction::new_unchecked(c, rusqlite::TransactionBehavior::Immediate)?;
    if marcuru_rs::blocks::setting(&tx, LEVELS)?.is_some() {
        return Ok(());
    }
    let mut m = read(&tx)?;
    marcuru_rs::blocks::set_setting(&tx, LEVELS, &serde_json::to_string(&m).unwrap_or_else(|_| "{}".into()))?;
    m.retain(|k, _| !["rule.need", "rule.needmore", "rule.mark"].contains(&k.as_str()));
    marcuru_rs::blocks::set_setting(&tx, KEY, &serde_json::to_string(&m).unwrap_or_else(|_| "{}".into()))?;
    tx.commit()
}

/// At the start: what was set before.
pub fn load(c: &rusqlite::Connection) {
    if let Err(e) = rebalance(c) {
        eprintln!("draft_tune: the new balance could not be put in: {e}");
    }
    if let Err(e) = kits(c) {
        eprintln!("draft_tune: the kinds of harm could not be put in: {e}");
    }
    if let Err(e) = levels(c) {
        eprintln!("draft_tune: what a level takes could not be put in: {e}");
    }
    if let (Ok(m), Ok(mut now)) = (read(c), NOW.write()) {
        *now = m;
    }
    if let Ok(v) = crate::draft::set_stats(c) {
        people(v);
    }
    TURN.store(std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(1, |d| d.as_secs() as u32), Ordering::Relaxed);
}

/// For the page: all that is set.
pub fn all() -> Value {
    json!({ "v": turn(), "set": NOW.read().map(|m| m.clone()).unwrap_or_default() })
}

/// `GET /arcade/draft-game/tune`: everything the admins have set, the characters' own stats too, for a game that is already open.
pub async fn read_all(State(app): State<App>) -> Res {
    let mut v = all();
    v["people"] = with_db(&app, |c| crate::draft::set_stats(c)).await?;
    Ok(crate::draft::ok(v))
}

/// `POST /arcade/draft-game/tune`: `{"set": {"base.fountain": 3000, "tower.outer": null}}`, from the game's menu (admins only).
pub async fn save(State(app): State<App>, h: HeaderMap, Json(body): Json<Value>) -> Res {
    if let Some(r) = crate::draft::may_change(&app, &h) {
        return Ok(r);
    }
    let new: Option<BTreeMap<String, Option<f64>>> = body.get("set").and_then(|s| serde_json::from_value(s.clone()).ok());
    let Some(new) = new.filter(|n| n.len() <= MANY && n.iter().all(|(k, v)| named(k) && v.is_none_or(|v| v.is_finite() && (0.0..=MOST).contains(&v)))) else {
        return Ok(crate::draft::fail(StatusCode::BAD_REQUEST, "One of the numbers isn't right."));
    };
    let m = with_db(&app, move |c| Ok(write(c, &new)?)).await?;
    if let Ok(mut now) = NOW.write() {
        *now = m;
    }
    changed();
    Ok(crate::draft::ok(json!({ "ok": true, "v": turn(), "set": all()["set"] })))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_new_balance_comes_in_once_and_keeps_what_was_set() {
        let c = rusqlite::Connection::open_in_memory().unwrap();
        c.execute_batch("CREATE TABLE settings(key TEXT PRIMARY KEY, value TEXT)").unwrap();
        let put = |k: &str, v: &str| marcuru_rs::blocks::set_setting(&c, k, v).unwrap();
        let set = r#"{"base.blow":15.0,"creep.star":0.5,"gold.second":0.5,"rule.kill":200.0,"rule.needmore":100.0}"#;
        put(KEY, set);
        put("draft_people", r#"{"ray":{"name":"Kairi","size":1.3,"stats":{"basic":8.0,"second":15.0,"power":20.0}},"felis":{"name":"Sora","size":1.2,"stats":{"second":15.0}}}"#);
        rebalance(&c).unwrap();
        assert_eq!(read(&c).unwrap(), BTreeMap::from([("creep.star".to_string(), 0.5), ("rule.needmore".to_string(), 100.0)]), "the rest of theirs stays");
        assert_eq!(crate::draft::set_stats(&c).unwrap(), json!({ "ray": { "basic": 8.0 }, "felis": { "second": 15.0 } }));
        let before: Value = serde_json::from_str(&marcuru_rs::blocks::setting(&c, BEFORE).unwrap().unwrap()).unwrap();
        assert_eq!((before["set"]["gold.second"].as_f64(), before["people"]["ray"]["stats"]["power"].as_f64()), (Some(0.5), Some(20.0)));
        // the kinds of harm: only Kairi's ball, once
        kits(&c).unwrap();
        assert_eq!(crate::draft::set_stats(&c).unwrap(), json!({ "ray": {}, "felis": { "second": 15.0 } }));
        assert!(marcuru_rs::blocks::setting(&c, KITS).unwrap().unwrap().contains("\"basic\":8"));
        kits(&c).unwrap();
        // what a level takes: the game's own, once
        levels(&c).unwrap();
        assert_eq!(read(&c).unwrap().get("rule.needmore"), None);
        // what they set from now on is theirs
        write(&c, &BTreeMap::from([("gold.second".to_string(), Some(3.0))])).unwrap();
        rebalance(&c).unwrap();
        assert_eq!(read(&c).unwrap().get("gold.second"), Some(&3.0));
    }

    #[test]
    fn what_is_set_is_kept_and_goes_back_to_the_games_own() {
        let c = rusqlite::Connection::open_in_memory().unwrap();
        c.execute_batch("CREATE TABLE settings(key TEXT PRIMARY KEY, value TEXT)").unwrap();
        let set = |l: &[(&str, Option<f64>)]| l.iter().map(|(k, v)| (k.to_string(), *v)).collect::<BTreeMap<_, _>>();
        write(&c, &set(&[("base.fountain", Some(3000.0)), ("titan.snout.run", Some(150.12345))])).unwrap();
        assert_eq!(read(&c).unwrap(), BTreeMap::from([("base.fountain".to_string(), 3000.0), ("titan.snout.run".to_string(), 150.123)]));
        // one more doesn't lose the rest, and an empty one is the game's own again
        write(&c, &set(&[("base.fountain", None), ("rule.kill", Some(90.0))])).unwrap();
        assert_eq!(read(&c).unwrap().keys().cloned().collect::<Vec<_>>(), ["rule.kill", "titan.snout.run"]);
        // what is no name or no number never gets in
        assert!(named("t.a_1") && !named("") && !named("A") && !named("a b") && !named(&"a".repeat(49)));
        assert_eq!(clean(BTreeMap::from([("a".into(), f64::NAN), ("b".into(), -5.0), ("c d".into(), 1.0)])), BTreeMap::from([("b".to_string(), 0.0)]));
        // nothing set: the game's own
        assert_eq!((get("nobody.set.this", 24.0), part("nor.this"), within("nor.that", 5.0, 0.0, 3.0)), (24.0, 1.0, 3.0));
    }
}
