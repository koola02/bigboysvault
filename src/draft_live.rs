//! The Draft Game together (release 108; the owner, 8 Dec 2026: "make this a multiplayer. I will be able to see other
//! online character in the game"): who has the game open right now, and where their character stands.
//!
//! Each open game sends its own character's place several times a second (`POST /arcade/draft-game/live`) and gets
//! everybody else's back: one short question and answer, nothing held open, so a new release never cuts anyone off for
//! more than a moment. Nothing is written down: it is all forgotten when a game closes (or falls silent for 8 seconds).
//! Only the vault's admins may play, as with the game's page. The page's side is static/draft-net.js.

use crate::admin::{power, Power};
use crate::community::{fail, ok};
use crate::{with_db, App, Res};
use axum::{
    extract::State,
    http::{HeaderMap, StatusCode},
    Json,
};
use serde::Deserialize;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::sync::{LazyLock, Mutex};
use std::time::{Duration, Instant};

/// Silent for this long: gone.
const GONE: Duration = Duration::from_secs(8);
/// An admin's right to be here is looked up again this often.
const CHECK: Duration = Duration::from_secs(15);
const MOST: usize = 40;
const MOVES: [&str; 4] = ["stand", "walk", "run", "jump"];
/// The floor's edges, in map squares (as in static/draft-game.js).
const EDGE: (f64, f64) = (-42.0, 98.0);

/// What an open game says about its own character.
#[derive(Deserialize, Debug, Default, Clone)]
#[serde(default)]
pub struct Live {
    /// The secret the server gave this open game; empty the first time.
    pub id: String,
    /// Which character, where (x, y on the map, z off the ground), which way it faces, what it does.
    pub c: String,
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub f: f64,
    pub m: String,
    /// The weapon in its hand, if any.
    pub w: String,
    /// The last emotion shown, and how many have been: a new number is a new one.
    pub g: u32,
    pub emo: String,
    /// Its health, 0 to 100 (release 121), and whom it has just hit: their numbers, and how hard.
    pub h: Option<f64>,
    pub hits: Vec<(u32, f64)>,
    /// Whom it has just slowed (release 126).
    pub slow: Vec<u32>,
    /// Whom it has just thrown back (release 134), and how far, east and south.
    pub push: Vec<(u32, f64, f64)>,
    /// Whom its character's spirit cat is tied to (release 135): another's number, 0 nobody, less than 0 somebody every game has.
    pub ct: i64,
    /// Where it is (release 169): the lobby, the battle map, or training by itself. Only those in the same place meet.
    pub r: String,
    /// Something to say in the lobby's public chat, and the last line already heard.
    pub say: String,
    pub seen: u64,
    /// The game is closing.
    pub bye: bool,
}

/// Where a game can be; one that doesn't say (an older page) is on the battle map.
const ROOMS: [&str; 3] = ["field", "lobby", "training"];
/// The public chat: the last lines, kept only while the site runs. How long a line may be, how many are kept, how often one person may speak.
const LINE: usize = 160;
const LINES: usize = 60;
const SPEAK: Duration = Duration::from_millis(900);

/// One line of what somebody typed: no line breaks or hidden characters, one space at a time.
fn line(s: &str) -> String {
    let plain: String = s.chars().map(|c| if c.is_whitespace() { ' ' } else { c }).filter(|c| !c.is_control() && !matches!(*c as u32, 0x200B..=0x200F | 0x202A..=0x202E | 0x2060..=0x2069 | 0xFEFF)).collect();
    plain.split(' ').filter(|w| !w.is_empty()).collect::<Vec<_>>().join(" ").chars().take(LINE).collect()
}

fn simple(s: &str, max: usize) -> String {
    s.chars().filter(|c| c.is_ascii_alphanumeric() || *c == '_').take(max).collect()
}

impl Live {
    /// Only sensible values get through to the others.
    fn clean(mut self) -> Live {
        let num = |v: f64, lo: f64, hi: f64| if v.is_finite() { (v.clamp(lo, hi) * 1000.0).round() / 1000.0 } else { 0.0_f64.clamp(lo, hi) };
        self.x = num(self.x, EDGE.0, EDGE.1);
        self.y = num(self.y, EDGE.0, EDGE.1);
        self.z = num(self.z, 0.0, 10.0);
        self.f = num(self.f, -10.0, 10.0);
        self.c = simple(&self.c, 16);
        self.w = simple(&self.w, 20);
        self.emo = simple(&self.emo, 24);
        self.say = line(&self.say);
        if !ROOMS.contains(&self.r.as_str()) {
            self.r = ROOMS[0].into();
        }
        self.ct = self.ct.clamp(-3, i64::from(u32::MAX));
        self.h = Some(num(self.h.unwrap_or(100.0), 0.0, 100.0));
        self.hits.truncate(MOST);
        self.slow.truncate(MOST);
        self.push.truncate(MOST);
        for x in &mut self.push {
            (x.1, x.2) = (num(x.1, -3.0, 3.0), num(x.2, -3.0, 3.0));
        }
        for x in &mut self.hits {
            x.1 = num(x.1, 0.0, 60.0);
        }
        if !MOVES.contains(&self.m.as_str()) {
            self.m = MOVES[0].into();
        }
        self
    }
}

struct Player {
    /// What the others know it by (never its secret).
    k: u32,
    who: Option<i64>,
    name: String,
    at: Instant,
    checked: Instant,
    /// How much it has been hit by the others, all told: its own game takes that off its health.
    hurt: f64,
    /// How many times it has been slowed.
    slow: u32,
    /// How many times it has been thrown back, and how far the last time.
    push: (u32, f64, f64),
    /// When it last spoke.
    spoke: Option<Instant>,
    s: Live,
}

struct Stage {
    began: Instant,
    last: u32,
    players: HashMap<String, Player>,
    /// The public chat: each line's number, who said it (what the others know them by, and their name), and what.
    chat: std::collections::VecDeque<(u64, u32, String, String)>,
    lines: u64,
}

impl Stage {
    fn new() -> Stage {
        Stage { began: Instant::now(), last: 0, players: HashMap::new(), chat: Default::default(), lines: 0 }
    }
    fn tidy(&mut self, now: Instant) {
        self.players.retain(|_, p| now.saturating_duration_since(p.at) < GONE);
    }
    /// Here already, and looked up lately?
    fn known(&self, id: &str, now: Instant) -> bool {
        self.players.get(id).is_some_and(|p| now.saturating_duration_since(p.checked) < CHECK)
    }
    /// Looked up again: still the same person. False if this secret isn't theirs or isn't here any more.
    fn recheck(&mut self, id: &str, who: Option<i64>, now: Instant) -> bool {
        match self.players.get_mut(id) {
            Some(p) if p.who == who => {
                p.checked = now;
                true
            }
            _ => false,
        }
    }
    fn join(&mut self, id: String, who: Option<i64>, name: String, now: Instant) -> bool {
        self.tidy(now);
        if self.players.len() >= MOST {
            return false;
        }
        self.last = self.last.wrapping_add(1);
        self.players.insert(id, Player { k: self.last, who, name, at: now, checked: now, hurt: 0.0, slow: 0, push: (0, 0.0, 0.0), spoke: None, s: Live::default() });
        true
    }
    /// Takes one game's news and gives it everybody else's.
    fn tick(&mut self, id: &str, mut s: Live, now: Instant) -> Option<Value> {
        self.tidy(now);
        let ms = |t: Instant| t.saturating_duration_since(self.began).as_millis() as u64;
        let t = ms(now);
        let p = self.players.get_mut(id)?;
        let (hits, slowed, thrown) = (std::mem::take(&mut s.hits), std::mem::take(&mut s.slow), std::mem::take(&mut s.push));
        let (said, seen) = (std::mem::take(&mut s.say), s.seen);
        p.at = now;
        p.s = s;
        let (me, hurt, slow, push, room, name) = (p.k, p.hurt, p.slow, p.push, p.s.r.clone(), p.name.clone());
        // (too soon after their last line: the page is told, and sends it again)
        let mut kept = true;
        if !said.is_empty() {
            kept = p.spoke.is_none_or(|t| now.saturating_duration_since(t) >= SPEAK);
            if kept {
                p.spoke = Some(now);
                self.lines += 1;
                self.chat.push_back((self.lines, me, name.clone(), said));
                while self.chat.len() > LINES {
                    self.chat.pop_front();
                }
            }
        }
        for (k, d) in hits {
            if let Some(q) = self.players.values_mut().find(|q| q.k == k && k != me && q.s.r == room) {
                q.hurt += d;
            }
        }
        for k in slowed {
            if let Some(q) = self.players.values_mut().find(|q| q.k == k && k != me && q.s.r == room) {
                q.slow = q.slow.wrapping_add(1);
            }
        }
        for (k, x, y) in thrown {
            if let Some(q) = self.players.values_mut().find(|q| q.k == k && k != me && q.s.r == room) {
                q.push = (q.push.0.wrapping_add(1), x, y);
            }
        }
        let mut others: Vec<&Player> = self.players.values().filter(|p| p.k != me && !p.s.c.is_empty() && p.s.r == room && room != "training").collect();
        others.sort_by_key(|p| p.k);
        let people: Vec<Value> =
            others.iter().map(|p| json!({ "k": p.k, "n": p.name, "c": p.s.c, "x": p.s.x, "y": p.s.y, "z": p.s.z, "f": p.s.f, "m": p.s.m, "w": p.s.w, "g": p.s.g, "emo": p.s.emo, "h": p.s.h, "sl": p.slow, "ct": p.s.ct, "t": ms(p.at) })).collect();
        let chat: Vec<Value> = self.chat.iter().filter(|c| c.0 > seen || seen > self.lines).map(|c| json!({ "i": c.0, "k": c.1, "n": c.2, "t": c.3 })).collect();
        Some(json!({ "id": id, "k": me, "n": name, "on": self.players.len(), "chat": chat, "kept": kept, "t": t, "hurt": hurt, "slow": slow, "push": [push.0, push.1, push.2], "people": people }))
    }
}

static STAGE: LazyLock<Mutex<Stage>> = LazyLock::new(|| Mutex::new(Stage::new()));
fn stage() -> std::sync::MutexGuard<'static, Stage> {
    STAGE.lock().unwrap_or_else(|e| e.into_inner())
}

/// `POST /arcade/draft-game/live`: my character's place in, everybody else's out (admins only).
pub async fn live(State(app): State<App>, h: HeaderMap, Json(body): Json<Live>) -> Res {
    if !crate::community::same_site(&h) {
        return Ok(fail(StatusCode::FORBIDDEN, "That request didn't come from this site."));
    }
    let mut id = body.id.clone();
    if body.bye {
        stage().players.remove(&id);
        return Ok(ok(json!({ "ok": true })));
    }
    if !stage().known(&id, Instant::now()) {
        let Power::Admin(who) = power(&app, &h) else {
            stage().players.remove(&id);
            return Ok(fail(StatusCode::NOT_FOUND, "Not found."));
        };
        if !stage().recheck(&id, who, Instant::now()) {
            let name = match who {
                Some(m) => with_db(&app, move |c| c.query_row("SELECT name FROM members WHERE id=?1", [m], |r| r.get::<_, String>(0))).await.unwrap_or_default(),
                None => String::new(),
            };
            let name = if name.trim().is_empty() { "Vault".to_string() } else { name.chars().filter(|c| !c.is_control()).take(40).collect() };
            id = format!("{}{}", marcuru_rs::members::temp_password(), marcuru_rs::members::temp_password());
            if !stage().join(id.clone(), who, name, Instant::now()) {
                return Ok(fail(StatusCode::SERVICE_UNAVAILABLE, "The game is full just now."));
            }
        }
    }
    let news = stage().tick(&id, body.clean(), Instant::now());
    Ok(match news {
        Some(v) => ok(v),
        None => fail(StatusCode::CONFLICT, "Ask again."),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn at(x: f64) -> Live {
        Live { c: "kaede".into(), x, y: 30.0, m: "walk".into(), ..Default::default() }.clean()
    }

    #[test]
    fn players_see_each_other_but_never_themselves_or_a_secret() {
        let (mut s, t) = (Stage::new(), Instant::now());
        assert!(s.join("aaa".into(), Some(1), "Ana".into(), t) && s.join("bbb".into(), Some(2), "Ben".into(), t));
        let alone = s.tick("aaa", at(10.0), t).unwrap();
        assert_eq!(alone["people"].as_array().unwrap().len(), 0, "Ben's game hasn't said where he is yet");
        let seen = s.tick("bbb", at(20.0), t).unwrap();
        assert_eq!((seen["people"][0]["n"].as_str(), seen["people"][0]["x"].as_f64(), seen["people"].as_array().unwrap().len()), (Some("Ana"), Some(10.0), 1));
        assert!(!seen["people"].to_string().contains("aaa"));
        // the same person on two screens is two characters
        assert!(s.join("ccc".into(), Some(1), "Ana".into(), t));
        assert_eq!(s.tick("ccc", at(30.0), t).unwrap()["people"].as_array().unwrap().len(), 2);
    }

    #[test]
    fn a_silent_game_is_gone_and_the_stage_has_room_for_so_many() {
        let (mut s, t) = (Stage::new(), Instant::now());
        s.join("aaa".into(), None, "Vault".into(), t);
        s.tick("aaa", at(1.0), t);
        s.join("bbb".into(), Some(2), "Ben".into(), t);
        let later = t + GONE + Duration::from_millis(1);
        assert!(s.tick("aaa", at(1.0), later).is_none(), "it has to join again");
        for i in 0..MOST {
            assert!(s.join(format!("p{i}"), None, "Vault".into(), later));
        }
        assert!(!s.join("one too many".into(), None, "Vault".into(), later));
    }

    #[test]
    fn a_secret_belongs_to_one_person_and_is_looked_up_again() {
        let (mut s, t) = (Stage::new(), Instant::now());
        s.join("aaa".into(), Some(1), "Ana".into(), t);
        assert!(s.known("aaa", t) && !s.known("bbb", t) && !s.known("", t));
        let later = t + CHECK + Duration::from_millis(1);
        assert!(!s.known("aaa", later));
        assert!(!s.recheck("aaa", Some(2), later) && !s.recheck("aaa", None, later), "somebody else's");
        assert!(s.recheck("aaa", Some(1), later) && s.known("aaa", later));
    }

    #[test]
    fn a_hit_reaches_whoever_it_was_meant_for_and_nobody_hits_themselves() {
        let (mut s, t) = (Stage::new(), Instant::now());
        s.join("aaa".into(), Some(1), "Ana".into(), t);
        s.join("bbb".into(), Some(2), "Ben".into(), t);
        s.tick("bbb", at(20.0), t);
        let a = s.tick("aaa", Live { hits: vec![(2, 12.0), (2, 9e9), (1, 30.0), (77, 5.0)], h: Some(80.0), ..at(10.0) }.clean(), t).unwrap();
        assert_eq!(a["hurt"].as_f64(), Some(0.0));
        let b = s.tick("bbb", at(20.0), t).unwrap();
        assert_eq!((b["hurt"].as_f64(), b["people"][0]["h"].as_f64()), (Some(72.0), Some(80.0)), "12, and no more than 60");
        assert_eq!(s.tick("aaa", at(10.0), t).unwrap()["hurt"].as_f64(), Some(0.0));
        assert_eq!(s.tick("aaa", at(10.0), t).unwrap()["people"][0]["h"].as_f64(), Some(100.0), "not said: unhurt");
    }

    #[test]
    fn whoever_is_slowed_hears_of_it_and_so_do_the_others() {
        let (mut s, t) = (Stage::new(), Instant::now());
        s.join("aaa".into(), Some(1), "Ana".into(), t);
        s.join("bbb".into(), Some(2), "Ben".into(), t);
        s.tick("bbb", at(20.0), t);
        let a = s.tick("aaa", Live { slow: vec![2, 1, 77], ..at(10.0) }.clean(), t).unwrap();
        assert_eq!((a["slow"].as_u64(), a["people"][0]["sl"].as_u64()), (Some(0), Some(1)), "nobody slows themselves");
        let b = s.tick("bbb", at(20.0), t).unwrap();
        assert_eq!((b["slow"].as_u64(), b["people"][0]["sl"].as_u64()), (Some(1), Some(0)));
    }

    #[test]
    fn whoever_is_thrown_back_hears_how_far() {
        let (mut s, t) = (Stage::new(), Instant::now());
        s.join("aaa".into(), Some(1), "Ana".into(), t);
        s.join("bbb".into(), Some(2), "Ben".into(), t);
        s.tick("bbb", at(20.0), t);
        let a = s.tick("aaa", Live { push: vec![(2, 99.0, f64::NAN), (1, 1.0, 1.0), (77, 1.0, 1.0)], ..at(10.0) }.clean(), t).unwrap();
        assert_eq!(a["push"], json!([0, 0.0, 0.0]), "nobody throws themselves");
        assert_eq!(s.tick("bbb", at(20.0), t).unwrap()["push"], json!([1, 3.0, 0.0]), "never further than 3");
    }

    #[test]
    fn only_those_in_the_same_place_meet() {
        let (mut s, t) = (Stage::new(), Instant::now());
        for (id, k) in [("aaa", 1), ("bbb", 2), ("ccc", 3)] {
            s.join(id.into(), Some(k), id.into(), t);
        }
        let on = |r: &str| Live { r: r.into(), ..at(10.0) }.clean();
        s.tick("bbb", on("lobby"), t);
        s.tick("ccc", on("field"), t);
        let a = s.tick("aaa", Live { hits: vec![(3, 10.0), (2, 10.0)], ..on("lobby") }, t).unwrap();
        assert_eq!((a["people"].as_array().unwrap().len(), a["people"][0]["k"].as_u64(), a["on"].as_u64()), (1, Some(2), Some(3)));
        assert_eq!(s.tick("ccc", on("field"), t).unwrap()["hurt"].as_f64(), Some(0.0), "a hit doesn't reach another place");
        // an older page doesn't say where it is: the battle map; and training is always alone
        assert_eq!(s.tick("aaa", at(10.0), t).unwrap()["people"][0]["k"].as_u64(), Some(3));
        s.tick("bbb", on("training"), t);
        assert_eq!(s.tick("aaa", on("training"), t).unwrap()["people"].as_array().unwrap().len(), 0);
    }

    #[test]
    fn the_public_chat_reaches_everybody_once() {
        let (mut s, t) = (Stage::new(), Instant::now());
        s.join("aaa".into(), Some(1), "Ana".into(), t);
        s.join("bbb".into(), Some(2), "Ben".into(), t);
        let say = |x: &str, seen: u64| Live { say: x.into(), seen, ..at(1.0) }.clean();
        let a = s.tick("aaa", say("  hi \n\u{202e}there  ", 0), t).unwrap();
        assert_eq!((a["kept"].as_bool(), a["chat"][0]["t"].as_str(), a["chat"][0]["n"].as_str()), (Some(true), Some("hi there"), Some("Ana")));
        assert_eq!(s.tick("aaa", say("again", 1), t).unwrap()["kept"].as_bool(), Some(false), "too soon");
        let b = s.tick("bbb", say("", 0), t).unwrap();
        assert_eq!((b["chat"].as_array().unwrap().len(), b["chat"][0]["k"].as_u64()), (1, Some(1)));
        assert_eq!(s.tick("bbb", say("", 1), t).unwrap()["chat"].as_array().unwrap().len(), 0, "heard already");
        for i in 0..200 {
            let u = t + SPEAK * (i + 1);
            s.tick("bbb", say(&"x".repeat(900), 1), u);
        }
        assert!(s.chat.len() <= LINES && s.chat.iter().all(|c| c.3.chars().count() <= LINE));
    }

    #[test]
    fn nonsense_never_reaches_the_others() {
        let l = Live { c: "kae<b>de".into(), x: f64::NAN, y: 9e9, z: -5.0, f: f64::INFINITY, m: "fly".into(), w: "<b>katana</b> and a great deal more".into(), emo: "<script>wave".into(), ct: -99, ..Default::default() }.clean();
        assert_eq!((l.c.as_str(), l.x, l.y, l.z, l.f, l.m.as_str(), l.emo.as_str()), ("kaebde", 0.0, EDGE.1, 0.0, 0.0, "stand", "scriptwave"));
        assert_eq!((l.w.as_str(), l.ct), ("bkatanabandagreatdea", -3));
    }
}
