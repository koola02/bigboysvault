//! The world shared by every trainer, and the Ages a trainer can swear to (release 23j; the approved Part 2 plan: "Ages
//! and world events: Ages/Oaths at a Concord Hall: title, world colours, remarks; re-swearable after a week. Server-wide
//! world events: a Hearth flare after enough trainers beat a Warden").
//!
//! Hearth Flares. Each time a trainer beats a region's Warden (the first time or again), they count for that region
//! that day. When `FLARE_NEED` different trainers have beaten the same Warden within a day, that region's Hearth flares
//! for `FLARE_SECS`: for everyone, shinies are twice as likely there and every ball catches half as well again. A
//! region flares at most once a day.
//!
//! The Ages. At the Summit Hall in Hoshiyuki Village (where the six Wardens met each winter), the Oathkeeper lets a
//! trainer who has found enough of the world's history swear to one of five Ages, each a different answer to the
//! history's open question: what should become of the Hearths? It gives a title, a colour over the trainer's world and
//! remarks from the people they meet. Nothing else: no Age is the right one, and none closes anything off. A trainer
//! can swear again (or set their oath down) a week after their last.

use super::*;

pub const FLARE_NEED: usize = 3;
pub const FLARE_SECS: i64 = 3 * 3600;
const WINDOW: i64 = 86_400;

/// (region, member, when) for the last two days of Warden wins; and each region's flare: (from, until).
static WINS: LazyLock<std::sync::RwLock<Vec<(usize, i64, i64)>>> = LazyLock::new(Default::default);
static FLARES: LazyLock<std::sync::RwLock<[(i64, i64); 8]>> = LazyLock::new(Default::default);

pub fn world_migrate(c: &Connection) -> rusqlite::Result<()> {
    c.execute_batch("CREATE TABLE IF NOT EXISTS wild_world_wins(region INTEGER NOT NULL, member INTEGER NOT NULL, day INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY(region, member, day));")?;
    let now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_secs() as i64);
    let rows: Vec<(i64, i64, i64)> = c.prepare("SELECT region, member, at FROM wild_world_wins WHERE at > ?1")?.query_map([now - 2 * WINDOW], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))?.collect::<Result<_, _>>()?;
    if let Ok(mut w) = WINS.write() {
        *w = rows.into_iter().map(|(r, m, a)| (r as usize, m, a)).collect();
    }
    let raw: Option<String> = c.query_row("SELECT value FROM wild_config WHERE key='flares'", [], |r| r.get(0)).optional()?;
    if let (Some(v), Ok(mut f)) = (raw.and_then(|s| serde_json::from_str::<[(i64, i64); 8]>(&s).ok()), FLARES.write()) {
        *f = v;
    }
    Ok(())
}

/// The trainers' chats (release 24b; src/wild_web.rs `chat`).
pub fn chat_migrate(c: &Connection) -> rusqlite::Result<()> {
    c.execute_batch("CREATE TABLE IF NOT EXISTS wild_chat(id INTEGER PRIMARY KEY AUTOINCREMENT, a INTEGER NOT NULL, b INTEGER NOT NULL, sender INTEGER NOT NULL, text TEXT NOT NULL, at INTEGER NOT NULL); CREATE INDEX IF NOT EXISTS wild_chat_pair ON wild_chat(a, b, id);")
}

/// Whether a region's Hearth is flaring now.
pub fn flaring(region: usize, now: i64) -> bool {
    FLARES.read().ok().and_then(|f| f.get(region).copied()).is_some_and(|(from, until)| from <= now && now < until)
}
/// How many different trainers have beaten each region's Warden in the last day.
fn counts(now: i64) -> [usize; 8] {
    let mut out = [0usize; 8];
    if let Ok(w) = WINS.read() {
        for r in 0..8 {
            let mut who: Vec<i64> = w.iter().filter(|x| x.0 == r && x.2 > now - WINDOW).map(|x| x.1).collect();
            who.sort_unstable();
            who.dedup();
            out[r] = who.len();
        }
    }
    out
}

/// A trainer beat a region's Warden: count them, and light the region's Hearth when enough have. Returns the flare's
/// event when this win lit it.
pub fn warden_won(c: &Connection, region: usize, member: i64, now: i64) -> rusqlite::Result<Option<Value>> {
    if region >= 8 {
        return Ok(None);
    }
    c.execute("INSERT OR IGNORE INTO wild_world_wins(region, member, day, at) VALUES (?1, ?2, ?3, ?4)", rusqlite::params![region as i64, member, now.div_euclid(86_400), now])?;
    c.execute("DELETE FROM wild_world_wins WHERE at < ?1", [now - 7 * WINDOW])?;
    if let Ok(mut w) = WINS.write() {
        if !w.iter().any(|x| x.0 == region && x.1 == member && x.2.div_euclid(86_400) == now.div_euclid(86_400)) {
            w.push((region, member, now));
        }
        w.retain(|x| x.2 > now - 2 * WINDOW);
    }
    let last = FLARES.read().ok().map_or((0, 0), |f| f[region]);
    if counts(now)[region] < FLARE_NEED || now - last.0 < WINDOW {
        return Ok(None);
    }
    let mut all = FLARES.read().ok().map(|f| *f).unwrap_or_default();
    all[region] = (now, now + FLARE_SECS);
    c.execute("INSERT INTO wild_config(key, value) VALUES ('flares', ?1) ON CONFLICT(key) DO UPDATE SET value=excluded.value", [serde_json::to_string(&all).unwrap_or_default()])?;
    if let Ok(mut f) = FLARES.write() {
        *f = all;
    }
    let (fire, name) = HEARTHS.get(region).copied().unwrap_or(("the Hearth", "the region"));
    Ok(Some(json!({ "t": "flare", "region": region, "text": format!("Your win lit {fire}! A Hearth Flare burns over {name} for three hours: shinies twice as likely, every ball half as good again, for everyone.") })))
}
/// Each region's Hearth and the region's name, for the words.
const HEARTHS: [(&str, &str); 6] = [("the Rootfire", "Verdant Valley"), ("the Forgefire", "the Emberfall Highlands"), ("the Tidefire", "the Azure Coast"), ("the Rimefire", "the Frostveil Tundra"), ("the Gloamfire", "the Duskmire Marsh"), ("the Sparkfire", "Voltaris City")];

/// The world for the trainer's screen: flares burning now, and how near each region's is.
pub fn world_view(now: i64) -> Value {
    let n = counts(now);
    let f = FLARES.read().ok().map(|f| *f).unwrap_or_default();
    json!({
        "flares": (0..HEARTHS.len()).filter(|r| flaring(*r, now)).map(|r| json!({ "region": r, "fire": HEARTHS[r].0, "name": HEARTHS[r].1, "ends": f[r].1 - now })).collect::<Vec<_>>(),
        "progress": (0..HEARTHS.len()).map(|r| json!({ "region": r, "fire": HEARTHS[r].0, "n": n[r].min(FLARE_NEED), "need": FLARE_NEED, "lit_today": now - f[r].0 < WINDOW })).collect::<Vec<_>>(),
    })
}

// ---------------------------------------------------------------- the Ages

/// (key, name, title, colour, what it holds to, remarks people make).
pub const AGES: [(&str, &str, &str, &str, &str, [&str; 3]); 5] = [
    ("six", "The Age Of The Six", "Sworn To The Six", "#ffd166", "Bring the six Hearths together again, as the Concord was.",
        ["The Six? My grandmother would have liked you.", "You think the Wardens could meet again? I hope you're right.", "Six fires, one hall. It does sound like home."]),
    ("minute", "The Age Of The Held Minute", "Keeper Of The Minute", "#9fd0ff", "Keep the minute held, for the one who walks back.",
        ["Still waiting for them, are you? So are the clocks.", "A held minute is a promise. Not many keep those.", "You've a patient look about you. Like a stopped clock."]),
    ("embers", "The Age Of Embers", "Ember-Sworn", "#ff8a3d", "Let each Hearth burn its own way, as the North chose.",
        ["Each fire its own way. The North would drink to that.", "Ember-Sworn! You'd get on with the folk up north.", "Let them burn how they like, eh? Fair enough."]),
    ("unbound", "The Age Of The Unbound", "Unbound", "#6fe39a", "No Hearths, no Wardens: the world as it was before the fires.",
        ["Before the fires? Brave, or a little wild. Maybe both.", "The Unbound walked here first, they say. You'd know.", "You smell of tall grass and old stories."]),
    ("change", "The Age Of The Spark", "Spark-Sworn", "#b48cff", "Let the world keep changing. Nothing should stay held.",
        ["Always moving, you Spark-Sworn. The city's full of you.", "Change, change, change. Mind you don't run out of world.", "The Sparkfire never sleeps either. You'll do well."]),
];
pub const OATH_PIECES: usize = 10;
pub const OATH_WAIT: i64 = 7 * 86_400;
const OATHKEEPER: &str = "oathkeeper";

/// Swearing to an Age (or "" to set the oath down), at the Summit Hall, with the Oathkeeper.
pub fn swear(save: &mut Save, age: &str, now: i64) -> Out {
    let keeper = STORY.people.get(OATHKEEPER).and_then(|p| p.places.first()).ok_or("The Oathkeeper isn't here.")?;
    if save.map != keeper.map || (save.x - keeper.x).abs() + (save.y - keeper.y).abs() > 3 {
        return Err("Swear your oath before the Oathkeeper, at the Summit Hall in Hoshiyuki Village.".into());
    }
    if save.lore.len() < OATH_PIECES {
        return Err(format!("Find more of the world's history first: {} of {OATH_PIECES} pieces.", save.lore.len()));
    }
    if !age.is_empty() && !AGES.iter().any(|a| a.0 == age) {
        return Err("There's no such Age.".into());
    }
    if age == save.oath {
        return Err(if age.is_empty() { "You haven't sworn an oath.".into() } else { "You're already sworn to that Age.".into() });
    }
    if save.oath_at > 0 && now - save.oath_at < OATH_WAIT {
        let days = ((OATH_WAIT - (now - save.oath_at)) as f64 / 86_400.0).ceil() as i64;
        return Err(format!("An oath holds for a week. You can swear again in {days} day{}.", if days == 1 { "" } else { "s" }));
    }
    save.oath = age.to_string();
    save.oath_at = now;
    Ok(vec![match AGES.iter().find(|a| a.0 == age) {
        Some(a) => json!({ "t": "oath", "age": a.0, "text": format!("You swore to {}. People will know you as {}.", a.1, a.2) }),
        None => json!({ "t": "oath", "age": "", "text": "You set your oath down. You're your own again." }),
    }])
}
pub fn oath_view(save: &Save, now: i64) -> Value {
    let a = AGES.iter().find(|a| a.0 == save.oath);
    json!({
        "age": save.oath, "name": a.map(|a| a.1), "title": a.map(|a| a.2), "colour": a.map(|a| a.3),
        "wait": if save.oath_at > 0 { (OATH_WAIT - (now - save.oath_at)).max(0) } else { 0 },
        "need": OATH_PIECES,
    })
}
pub fn ages_catalog() -> Value {
    json!(AGES.iter().map(|a| json!({ "key": a.0, "name": a.1, "title": a.2, "colour": a.3, "holds": a.4, "remarks": a.5 })).collect::<Vec<_>>())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn three_trainers_light_a_hearth_once_a_day() {
        let c = Connection::open_in_memory().unwrap();
        c.execute_batch("CREATE TABLE wild_config(key TEXT PRIMARY KEY, value TEXT NOT NULL);").unwrap();
        world_migrate(&c).unwrap();
        let now = 1_900_000_000;
        assert!(warden_won(&c, 4, 1, now).unwrap().is_none());
        assert!(warden_won(&c, 4, 1, now + 10).unwrap().is_none(), "the same trainer counts once a day");
        assert!(warden_won(&c, 4, 2, now + 20).unwrap().is_none());
        assert!(!flaring(4, now + 30));
        let e = warden_won(&c, 4, 3, now + 30).unwrap().expect("the third lights it");
        assert!(e["text"].as_str().unwrap().contains("Gloamfire"));
        assert!(flaring(4, now + 31) && !flaring(4, now + 31 + FLARE_SECS) && !flaring(3, now + 31));
        assert!(warden_won(&c, 4, 4, now + 40).unwrap().is_none(), "once a day");
        let v = world_view(now + 60);
        assert_eq!(v["flares"][0]["region"], 4);
    }

    #[test]
    fn an_oath_needs_the_hall_the_history_and_a_week() {
        let mut s = Save::default();
        let k = STORY.people.get(OATHKEEPER).expect("the Oathkeeper is placed").places[0].clone();
        s.map = "valley".into();
        assert!(swear(&mut s, "six", 100).unwrap_err().contains("Summit Hall"));
        s.map = k.map.clone();
        s.x = k.x;
        s.y = k.y + 1;
        assert!(swear(&mut s, "six", 100).unwrap_err().contains("history"));
        for i in 0..OATH_PIECES {
            s.lore.insert(format!("p{i}"));
        }
        assert!(swear(&mut s, "six", 100).is_ok());
        assert_eq!(oath_view(&s, 100)["title"], "Sworn To The Six");
        assert!(swear(&mut s, "embers", 200).unwrap_err().contains("week"));
        assert!(swear(&mut s, "embers", 100 + OATH_WAIT).is_ok());
        assert!(swear(&mut s, "", 100 + 2 * OATH_WAIT).is_ok());
        assert!(s.oath.is_empty());
    }
}
