//! The Draft Game together (release 108; the owner, 8 Dec 2026: "make this a multiplayer. I will be able to see other
//! online character in the game"): who has the game open right now, and where their character stands.
//!
//! Each open game sends its own character's place several times a second (`POST /arcade/draft-game/live`) and gets
//! everybody else's back: one short question and answer, nothing held open, so a new release never cuts anyone off for
//! more than a moment. Nothing is written down: it is all forgotten when a game closes (or falls silent for 8 seconds).
//! Anybody signed in may play (release 174), as with the game's page. The page's side is static/draft-net.js.

use crate::admin::{power, Power};
use crate::community::{fail, ok};
use crate::draft_war::{One, War};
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
/// How many games one person may have open.
const SCREENS: usize = 3;
const MOVES: [&str; 4] = ["stand", "walk", "run", "jump"];
/// The floor's edges, in map squares (as in static/draft-game.js).
const EDGE: (f64, f64) = (-42.0, 98.0);
/// And along its length (13 Dec 2026: the map is twice as long as it is wide).
const EDGE_Y: (f64, f64) = (-112.0, 168.0);

/// One of the White Emissary's shadows (12 Dec 2026), as its own player's game moves it: which one (0 to 3), where (x, y, z), which way it faces,
/// what it does (0 stands, 1 runs), its health, how many attacks it has made, and which one the last was.
pub type Shade = (u8, f64, f64, f64, f64, u8, f64, u32, u8);
/// How many shadows there are to call.
const SHADES: usize = 4;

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
    /// The shadows it has called, and whose shadows it has just hit: whose, which one, how hard.
    pub sh: Vec<Shade>,
    pub shits: Vec<(u32, u8, f64)>,
    /// Which parts of the enemy's base it has just struck (13 Dec 2026): a stair's shield (0 left, 1 middle, 2 right) or the fountain (3), and how hard.
    pub bh: Vec<(u8, f64)>,
    /// How many it has just beaten of those who aren't players (the practice enemy, the titans).
    pub nk: u32,
    /// Where it is (release 169): the lobby, the battle map, or training by itself. Only those in the same place meet.
    pub r: String,
    /// Something to say in the lobby's public chat, and the last line already heard.
    pub say: String,
    pub seen: u64,
    /// Something done about a match (release 172): made, invited to, joined, left, begun.
    pub act: Option<Act>,
    /// The match lobby is open, so it wants to know who is online.
    pub want: bool,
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

/// What somebody does about a match: `what` is make, invite, join, no, leave, team, start or set (my character is chosen).
#[derive(Deserialize, Debug, Default, Clone)]
#[serde(default)]
pub struct Act {
    #[serde(rename = "do")]
    pub what: String,
    pub mode: String,
    /// Whom (invite), which match (join, no), which side (team).
    pub k: u32,
    pub n: u32,
    pub t: u8,
}

/// The kinds of match: how many a side (0: no sides), and how many in all.
fn kind(mode: &str) -> Option<(usize, usize)> {
    Some(match mode {
        "casual" => (0, 10),
        "1v1" => (1, 2),
        "2v2" => (2, 4),
        "3v3" => (3, 6),
        "4v4" => (4, 8),
        "5v5" => (5, 10),
        "royale" => (0, 20),
        _ => return None,
    })
}

/// A match being got together in the lobby, or under way (release 172). Whoever made it invites the others; kept only while somebody is in it.
struct Match {
    mode: String,
    host: u32,
    /// Who is in it, and on which side.
    mem: Vec<(u32, u8)>,
    inv: Vec<u32>,
    /// Started: everybody is choosing a character, since then; and who has chosen.
    pick: Option<Instant>,
    set: Vec<u32>,
    began: bool,
}

impl Match {
    fn side(&self, t: u8) -> usize {
        self.mem.iter().filter(|m| m.1 == t).count()
    }
    fn has(&self, k: u32) -> bool {
        self.mem.iter().any(|m| m.0 == k)
    }
    /// Choosing is over when everybody has, or the time is up; with too few left, it is back to its lobby.
    fn check(&mut self, now: Instant) {
        let Some(t) = self.pick.filter(|_| !self.began) else { return };
        if !self.ready() {
            self.pick = None;
            self.set.clear();
        } else if now.saturating_duration_since(t) >= PICK || self.mem.iter().all(|m| self.set.contains(&m.0)) {
            self.began = true;
        }
    }
    /// Enough of them to begin? The casual one is the battle map everybody plays on, so one is enough.
    fn ready(&self) -> bool {
        match kind(&self.mode) {
            Some((0, _)) => self.mode == "casual" || self.mem.len() >= 2,
            Some(_) => self.side(0) > 0 && self.side(1) > 0,
            None => false,
        }
    }
}

/// How long everybody has to choose a character once a match is started.
const PICK: Duration = Duration::from_secs(45);

/// A match's own battle: `m12` is match 12's.
fn match_room(r: &str) -> Option<u32> {
    r.strip_prefix('m').filter(|n| !n.is_empty() && n.len() < 10 && n.bytes().all(|b| b.is_ascii_digit())).and_then(|n| n.parse().ok())
}

fn simple(s: &str, max: usize) -> String {
    s.chars().filter(|c| c.is_ascii_alphanumeric() || *c == '_').take(max).collect()
}

impl Live {
    /// Only sensible values get through to the others.
    fn clean(mut self) -> Live {
        let num = |v: f64, lo: f64, hi: f64| if v.is_finite() { (v.clamp(lo, hi) * 1000.0).round() / 1000.0 } else { 0.0_f64.clamp(lo, hi) };
        self.x = num(self.x, EDGE.0, EDGE.1);
        self.y = num(self.y, EDGE_Y.0, EDGE_Y.1);
        self.z = num(self.z, 0.0, 20.0);
        self.f = num(self.f, -10.0, 10.0);
        self.c = simple(&self.c, 16);
        self.w = simple(&self.w, 20);
        self.emo = simple(&self.emo, 24);
        self.say = line(&self.say);
        if !ROOMS.contains(&self.r.as_str()) && match_room(&self.r).is_none() {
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
        self.sh.truncate(SHADES);
        for x in &mut self.sh {
            *x = (x.0.min(3), num(x.1, EDGE.0, EDGE.1), num(x.2, EDGE_Y.0, EDGE_Y.1), num(x.3, 0.0, 20.0), num(x.4, -10.0, 10.0), x.5.min(1), num(x.6, 0.0, 100.0), x.7, x.8.min(9));
        }
        self.shits.truncate(MOST);
        self.shits.retain(|x| usize::from(x.1) < SHADES);
        for x in &mut self.shits {
            x.2 = num(x.2, 0.0, 60.0);
        }
        self.bh.truncate(MOST);
        self.bh.retain(|x| x.0 < 4);
        for x in &mut self.bh {
            x.1 = num(x.1, 0.0, 60.0);
        }
        self.nk = self.nk.min(4);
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
    /// Their picture in the game ('' none): beside their name in the list of who is online.
    pic: String,
    at: Instant,
    checked: Instant,
    /// How much it has been hit by the others, all told: its own game takes that off its health.
    hurt: f64,
    /// How much each of its shadows has been hit by the others, all told.
    shurt: [f64; SHADES],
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
    matches: HashMap<u32, Match>,
    last_match: u32,
    /// Each battle's bases, kills and winner (src/draft_war.rs), by the place it is fought in.
    wars: HashMap<String, War>,
}

impl Stage {
    fn new() -> Stage {
        Stage { began: Instant::now(), last: 0, players: HashMap::new(), chat: Default::default(), lines: 0, matches: HashMap::new(), last_match: 0, wars: HashMap::new() }
    }
    fn tidy(&mut self, now: Instant) {
        self.players.retain(|_, p| now.saturating_duration_since(p.at) < GONE);
        // whoever has gone is out of their match; the next one in it looks after it; an empty one is over
        let here: std::collections::HashSet<u32> = self.players.values().map(|p| p.k).collect();
        for m in self.matches.values_mut() {
            m.mem.retain(|x| here.contains(&x.0));
            m.inv.retain(|x| here.contains(x));
            if let Some(first) = m.mem.first().copied().filter(|_| !m.has(m.host)) {
                m.host = first.0;
            }
        }
        self.matches.retain(|_, m| !m.mem.is_empty());
        for m in self.matches.values_mut() {
            m.check(now);
        }
    }
    fn match_of(&self, k: u32) -> Option<u32> {
        self.matches.iter().find(|(_, m)| m.has(k)).map(|(n, _)| *n)
    }
    fn leave(&mut self, k: u32) {
        for m in self.matches.values_mut() {
            m.mem.retain(|x| x.0 != k);
            if let Some(first) = m.mem.first().copied().filter(|_| m.host == k) {
                m.host = first.0;
            }
        }
        self.matches.retain(|_, m| !m.mem.is_empty());
    }
    /// Does what `me` asks about a match, if they may.
    fn act(&mut self, me: u32, a: &Act, now: Instant) {
        match a.what.as_str() {
            "make" if kind(&a.mode).is_some() => {
                self.leave(me);
                self.last_match = self.last_match.wrapping_add(1);
                self.matches.insert(self.last_match, Match { mode: a.mode.clone(), host: me, mem: vec![(me, 0)], inv: Vec::new(), pick: None, set: Vec::new(), began: false });
            }
            "join" => {
                let Some(m) = self.matches.get(&a.n) else { return };
                let (_, most) = kind(&m.mode).unwrap_or((0, 0));
                if m.began || m.pick.is_some() || m.has(me) || !m.inv.contains(&me) || m.mem.len() >= most {
                    return;
                }
                self.leave(me);
                if let Some(m) = self.matches.get_mut(&a.n) {
                    m.inv.retain(|x| *x != me);
                    let t = u8::from(kind(&m.mode).is_some_and(|k| k.0 > 0) && m.side(1) < m.side(0));
                    m.mem.push((me, t));
                }
            }
            "no" => {
                if let Some(m) = self.matches.get_mut(&a.n) {
                    m.inv.retain(|x| *x != me);
                }
            }
            "leave" => self.leave(me),
            "invite" | "team" | "start" | "set" => {
                let known = self.players.values().any(|p| p.k == a.k);
                let Some(m) = self.match_of(me).and_then(|n| self.matches.get_mut(&n)).filter(|m| !m.began) else { return };
                let (side, _) = kind(&m.mode).unwrap_or((0, 0));
                match a.what.as_str() {
                    "set" if m.pick.is_some() => {
                        if !m.set.contains(&me) {
                            m.set.push(me);
                        }
                        m.check(now);
                    }
                    _ if m.pick.is_some() => {}
                    "invite" if m.host == me && known && a.k != me && !m.has(a.k) && !m.inv.contains(&a.k) => m.inv.push(a.k),
                    "team" if a.t < 2 && side > 0 && m.side(a.t) < side => {
                        for x in m.mem.iter_mut().filter(|x| x.0 == me) {
                            x.1 = a.t;
                        }
                    }
                    "start" if m.host == me && m.ready() => m.pick = Some(now),
                    _ => {}
                }
            }
            _ => {}
        }
    }
    /// Those on the same side as `k` in their match, themselves too (nobody, where there are no sides).
    fn side_of(&self, k: u32) -> Vec<u32> {
        let Some(m) = self.match_of(k).and_then(|n| self.matches.get(&n)).filter(|m| m.began && kind(&m.mode).is_some_and(|x| x.0 > 0)) else { return Vec::new() };
        let t = m.mem.iter().find(|x| x.0 == k).map_or(0, |x| x.1);
        m.mem.iter().filter(|x| x.1 == t).map(|x| x.0).collect()
    }
    /// Which side somebody is on in the battle `room`; everybody is on the first one in the casual game.
    fn team(&self, room: &str, k: u32) -> u8 {
        match_room(room).and_then(|n| self.matches.get(&n)).and_then(|m| m.mem.iter().find(|x| x.0 == k)).map_or(0, |x| x.1)
    }
    /// The battle goes on a moment: what `me` did to the enemy's base and to others, what the bases' powers do, who has fallen. Gives what the page is told of it.
    fn war(&mut self, me: u32, room: &str, struck: &[(u8, f64)], beaten: u32, hurt: &[u32], now: Instant) -> Option<Value> {
        if room == "lobby" || room == "training" {
            return None;
        }
        let here: std::collections::HashSet<&String> = self.players.values().map(|p| &p.s.r).collect();
        self.wars.retain(|r, _| here.contains(r));
        let casual = room == "field";
        let sides = casual || match_room(room).and_then(|n| self.matches.get(&n)).and_then(|m| kind(&m.mode)).is_some_and(|k| k.0 > 0);
        let mut all: Vec<One> = self.players.values().filter(|p| p.s.r == room).map(|p| One { k: p.k, side: self.team(room, p.k), x: p.s.x, y: p.s.y, alive: p.s.h.unwrap_or(100.0) > 0.0 }).collect();
        all.sort_by_key(|o| o.k);
        let w = self.wars.entry(room.to_string()).or_insert_with(|| War::new(0, sides));
        for k in hurt {
            w.hurt(me, *k, now);
        }
        if let Some(o) = all.iter().find(|o| o.k == me) {
            for (part, d) in struck {
                w.strike(o, *part, *d, now);
            }
            if beaten > 0 {
                w.beat(o, beaten);
            }
        }
        let blows = w.step(&all, casual, now);
        let mut told = w.told();
        let count = |k: u32| w.counts.get(&k).copied().unwrap_or_default();
        let kd: Vec<Value> = all.iter().filter_map(|o| self.players.values().find(|p| p.k == o.k).map(|p| { let c = count(o.k); json!([o.k, p.name, p.s.c, o.side, c.kills, c.deaths, c.assists]) })).collect();
        told["kd"] = json!(kd);
        told["side"] = json!(all.iter().find(|o| o.k == me).map_or(0, |o| o.side));
        for (k, d) in blows {
            if let Some(q) = self.players.values_mut().find(|q| q.k == k) {
                q.hurt += d;
            }
        }
        Some(told)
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
    fn join(&mut self, id: String, who: Option<i64>, name: String, pic: String, now: Instant) -> bool {
        self.tidy(now);
        // one person on a few screens at most: the one heard from longest ago makes room
        while who.is_some() && self.players.values().filter(|p| p.who == who).count() >= SCREENS {
            let Some(old) = self.players.iter().filter(|(_, p)| p.who == who).min_by_key(|(_, p)| p.at).map(|(id, _)| id.clone()) else { break };
            self.players.remove(&old);
        }
        if self.players.len() >= MOST {
            return false;
        }
        self.last = self.last.wrapping_add(1);
        self.players.insert(id, Player { k: self.last, who, name, pic, at: now, checked: now, hurt: 0.0, shurt: [0.0; SHADES], slow: 0, push: (0, 0.0, 0.0), spoke: None, s: Live::default() });
        true
    }
    /// Takes one game's news and gives it everybody else's.
    fn tick(&mut self, id: &str, mut s: Live, now: Instant) -> Option<Value> {
        self.tidy(now);
        let began = self.began;
        let ms = |t: Instant| t.saturating_duration_since(began).as_millis() as u64;
        let t = ms(now);
        let k = self.players.get(id)?.k;
        // a match's battle is for those in it, once it has begun
        if match_room(&s.r).is_some_and(|n| !self.matches.get(&n).is_some_and(|m| m.began && m.has(k))) {
            s.r = "lobby".into();
        }
        if let Some(a) = s.act.take() {
            self.act(k, &a, now);
        }
        let safe = if match_room(&s.r).is_some() { self.side_of(k) } else { Vec::new() };
        let p = self.players.get_mut(id)?;
        let (hits, slowed, thrown) = (std::mem::take(&mut s.hits), std::mem::take(&mut s.slow), std::mem::take(&mut s.push));
        let shits = std::mem::take(&mut s.shits);
        let (struck, beaten) = (std::mem::take(&mut s.bh), std::mem::take(&mut s.nk));
        let (said, seen, p_want) = (std::mem::take(&mut s.say), s.seen, s.want);
        p.at = now;
        p.s = s;
        let (me, slow, push, room, name) = (p.k, p.slow, p.push, p.s.r.clone(), p.name.clone());
        let shurt = p.shurt;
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
        let mut met = Vec::new();
        for (k, d) in hits {
            if let Some(q) = self.players.values_mut().find(|q| q.k == k && k != me && q.s.r == room && !safe.contains(&k)) {
                q.hurt += d;
                met.push(k);
            }
        }
        for (k, i, d) in shits {
            if let Some(q) = self.players.values_mut().find(|q| q.k == k && k != me && q.s.r == room && !safe.contains(&k)) {
                q.shurt[usize::from(i)] += d;
            }
        }
        for k in slowed {
            if let Some(q) = self.players.values_mut().find(|q| q.k == k && k != me && q.s.r == room && !safe.contains(&k)) {
                q.slow = q.slow.wrapping_add(1);
            }
        }
        for (k, x, y) in thrown {
            if let Some(q) = self.players.values_mut().find(|q| q.k == k && k != me && q.s.r == room && !safe.contains(&k)) {
                q.push = (q.push.0.wrapping_add(1), x, y);
            }
        }
        let war = self.war(me, &room, &struck, beaten, &met, now);
        let hurt = self.players.get(id).map_or(0.0, |p| p.hurt);
        let mut others: Vec<&Player> = self.players.values().filter(|p| p.k != me && !p.s.c.is_empty() && p.s.r == room && room != "training").collect();
        others.sort_by_key(|p| p.k);
        let people: Vec<Value> =
            others.iter().map(|p| json!({ "k": p.k, "n": p.name, "c": p.s.c, "x": p.s.x, "y": p.s.y, "z": p.s.z, "f": p.s.f, "m": p.s.m, "w": p.s.w, "g": p.s.g, "emo": p.s.emo, "h": p.s.h, "sl": p.slow, "ct": p.s.ct, "sh": p.s.sh, "t": ms(p.at) })).collect();
        let chat: Vec<Value> = self.chat.iter().filter(|c| c.0 > seen || seen > self.lines).map(|c| json!({ "i": c.0, "k": c.1, "n": c.2, "t": c.3 })).collect();
        let of = |k: u32| self.players.values().find(|p| p.k == k);
        let game = self.match_of(me).and_then(|n| self.matches.get(&n).map(|m| (n, m))).map(|(n, m)| {
            let mem: Vec<Value> = m.mem.iter().filter_map(|x| of(x.0).map(|p| json!({ "k": p.k, "n": p.name, "c": p.s.c, "t": x.1 }))).collect();
            json!({ "n": n, "mode": m.mode, "host": m.host, "began": m.began, "ready": m.ready(), "mem": mem, "inv": m.inv, "pick": m.pick.map(|t| PICK.saturating_sub(now.saturating_duration_since(t)).as_secs()), "set": m.set })
        });
        let asks: Vec<Value> = self.matches.iter().filter(|(_, m)| !m.began && m.pick.is_none() && m.inv.contains(&me)).map(|(n, m)| json!({ "n": n, "mode": m.mode, "by": of(m.host).map(|p| p.name.clone()).unwrap_or_default() })).collect();
        let all: Vec<Value> = if p_want {
            let mut l: Vec<&Player> = self.players.values().filter(|p| p.k != me && !p.s.c.is_empty()).collect();
            l.sort_by_key(|p| p.k);
            l.iter().map(|p| json!({ "k": p.k, "n": p.name, "p": p.pic, "c": p.s.c, "r": if p.s.r == "lobby" { "lobby" } else { "battle" }, "m": self.match_of(p.k) })).collect()
        } else {
            Vec::new()
        };
        Some(json!({ "id": id, "k": me, "game": game, "asks": asks, "all": all, "n": name, "on": self.players.len(), "chat": chat, "kept": kept, "t": t, "hurt": hurt, "shurt": shurt, "slow": slow, "push": [push.0, push.1, push.2], "people": people, "war": war }))
    }
}

static STAGE: LazyLock<Mutex<Stage>> = LazyLock::new(|| Mutex::new(Stage::new()));
fn stage() -> std::sync::MutexGuard<'static, Stage> {
    STAGE.lock().unwrap_or_else(|e| e.into_inner())
}

/// Somebody has another name or picture now (src/draft_profile.rs): on every screen they have the game open on.
pub fn renamed(who: Option<i64>, name: &str, pic: &str) {
    for p in stage().players.values_mut().filter(|p| p.who == who) {
        (p.name, p.pic) = (name.into(), pic.into());
    }
}

/// `POST /arcade/draft-game/live`: my character's place in, everybody else's out.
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
        let who = match power(&app, &h) {
            Power::Admin(who) => Some(who),
            _ => crate::community::current(&app, &h).await?.map(|m| Some(m.id)),
        };
        let Some(who) = who else {
            stage().players.remove(&id);
            return Ok(fail(StatusCode::NOT_FOUND, "Not found."));
        };
        if !stage().recheck(&id, who, Instant::now()) {
            let p = with_db(&app, move |c| marcuru_rs::game_profile::of(c, who)).await?;
            id = format!("{}{}", marcuru_rs::members::temp_password(), marcuru_rs::members::temp_password());
            if !stage().join(id.clone(), who, p.name, p.pic, Instant::now()) {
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
        assert!(s.join("aaa".into(), Some(1), "Ana".into(), String::new(), t) && s.join("bbb".into(), Some(2), "Ben".into(), String::new(), t));
        let alone = s.tick("aaa", at(10.0), t).unwrap();
        assert_eq!(alone["people"].as_array().unwrap().len(), 0, "Ben's game hasn't said where he is yet");
        let seen = s.tick("bbb", at(20.0), t).unwrap();
        assert_eq!((seen["people"][0]["n"].as_str(), seen["people"][0]["x"].as_f64(), seen["people"].as_array().unwrap().len()), (Some("Ana"), Some(10.0), 1));
        assert!(!seen["people"].to_string().contains("aaa"));
        // the same person on two screens is two characters
        assert!(s.join("ccc".into(), Some(1), "Ana".into(), String::new(), t));
        assert_eq!(s.tick("ccc", at(30.0), t).unwrap()["people"].as_array().unwrap().len(), 2);
    }

    #[test]
    fn a_silent_game_is_gone_and_the_stage_has_room_for_so_many() {
        let (mut s, t) = (Stage::new(), Instant::now());
        s.join("aaa".into(), None, "Vault".into(), String::new(), t);
        s.tick("aaa", at(1.0), t);
        s.join("bbb".into(), Some(2), "Ben".into(), String::new(), t);
        let later = t + GONE + Duration::from_millis(1);
        assert!(s.tick("aaa", at(1.0), later).is_none(), "it has to join again");
        for i in 0..MOST {
            assert!(s.join(format!("p{i}"), None, "Vault".into(), String::new(), later));
        }
        assert!(!s.join("one too many".into(), None, "Vault".into(), String::new(), later));
    }

    #[test]
    fn one_person_has_only_so_many_games_open() {
        let (mut s, t) = (Stage::new(), Instant::now());
        for i in 0..6u64 {
            assert!(s.join(format!("p{i}"), Some(1), "Ana".into(), String::new(), t + Duration::from_millis(i)));
        }
        s.join("b".into(), Some(2), "Ben".into(), String::new(), t);
        assert!(s.players.len() == SCREENS + 1 && s.players.contains_key("p5") && !s.players.contains_key("p0"));
    }

    #[test]
    fn a_secret_belongs_to_one_person_and_is_looked_up_again() {
        let (mut s, t) = (Stage::new(), Instant::now());
        s.join("aaa".into(), Some(1), "Ana".into(), String::new(), t);
        assert!(s.known("aaa", t) && !s.known("bbb", t) && !s.known("", t));
        let later = t + CHECK + Duration::from_millis(1);
        assert!(!s.known("aaa", later));
        assert!(!s.recheck("aaa", Some(2), later) && !s.recheck("aaa", None, later), "somebody else's");
        assert!(s.recheck("aaa", Some(1), later) && s.known("aaa", later));
    }

    #[test]
    fn a_hit_reaches_whoever_it_was_meant_for_and_nobody_hits_themselves() {
        let (mut s, t) = (Stage::new(), Instant::now());
        s.join("aaa".into(), Some(1), "Ana".into(), String::new(), t);
        s.join("bbb".into(), Some(2), "Ben".into(), String::new(), t);
        s.tick("bbb", at(20.0), t);
        let a = s.tick("aaa", Live { hits: vec![(2, 12.0), (2, 9e9), (1, 30.0), (77, 5.0)], h: Some(80.0), ..at(10.0) }.clean(), t).unwrap();
        assert_eq!(a["hurt"].as_f64(), Some(0.0));
        let b = s.tick("bbb", at(20.0), t).unwrap();
        assert_eq!((b["hurt"].as_f64(), b["people"][0]["h"].as_f64()), (Some(72.0), Some(80.0)), "12, and no more than 60");
        assert_eq!(s.tick("aaa", at(10.0), t).unwrap()["hurt"].as_f64(), Some(0.0));
        assert_eq!(s.tick("aaa", at(10.0), t).unwrap()["people"][0]["h"].as_f64(), Some(100.0), "not said: unhurt");
    }

    #[test]
    fn a_shadow_is_seen_by_the_others_and_its_own_game_hears_how_hard_it_was_hit() {
        let (mut s, t) = (Stage::new(), Instant::now());
        s.join("aaa".into(), Some(1), "A".into(), String::new(), t);
        s.join("bbb".into(), Some(2), "B".into(), String::new(), t);
        s.tick("aaa", Live { sh: vec![(2, 5.0, 1e9, 0.0, 1.0, 7, 80.0, 3, 1)], ..at(1.0) }.clean(), t).unwrap();
        let b = s.tick("bbb", Live { shits: vec![(1, 2, 9.0), (1, 2, 1e9), (1, 9, 5.0), (2, 2, 5.0)], ..at(2.0) }.clean(), t).unwrap();
        assert_eq!(b["people"][0]["sh"], json!([[2, 5.0, EDGE_Y.1, 0.0, 1.0, 1, 80.0, 3, 1]]));
        assert_eq!(s.tick("aaa", at(1.0), t).unwrap()["shurt"], json!([0.0, 0.0, 69.0, 0.0]));
        assert_eq!(s.tick("bbb", at(2.0), t).unwrap()["shurt"], json!([0.0, 0.0, 0.0, 0.0]));
    }
    #[test]
    fn whoever_is_slowed_hears_of_it_and_so_do_the_others() {
        let (mut s, t) = (Stage::new(), Instant::now());
        s.join("aaa".into(), Some(1), "Ana".into(), String::new(), t);
        s.join("bbb".into(), Some(2), "Ben".into(), String::new(), t);
        s.tick("bbb", at(20.0), t);
        let a = s.tick("aaa", Live { slow: vec![2, 1, 77], ..at(10.0) }.clean(), t).unwrap();
        assert_eq!((a["slow"].as_u64(), a["people"][0]["sl"].as_u64()), (Some(0), Some(1)), "nobody slows themselves");
        let b = s.tick("bbb", at(20.0), t).unwrap();
        assert_eq!((b["slow"].as_u64(), b["people"][0]["sl"].as_u64()), (Some(1), Some(0)));
    }

    #[test]
    fn whoever_is_thrown_back_hears_how_far() {
        let (mut s, t) = (Stage::new(), Instant::now());
        s.join("aaa".into(), Some(1), "Ana".into(), String::new(), t);
        s.join("bbb".into(), Some(2), "Ben".into(), String::new(), t);
        s.tick("bbb", at(20.0), t);
        let a = s.tick("aaa", Live { push: vec![(2, 99.0, f64::NAN), (1, 1.0, 1.0), (77, 1.0, 1.0)], ..at(10.0) }.clean(), t).unwrap();
        assert_eq!(a["push"], json!([0, 0.0, 0.0]), "nobody throws themselves");
        assert_eq!(s.tick("bbb", at(20.0), t).unwrap()["push"], json!([1, 3.0, 0.0]), "never further than 3");
    }

    #[test]
    fn a_base_is_taken_stair_by_stair_and_its_power_strikes_back() {
        let (mut s, t) = (Stage::new(), Instant::now());
        s.join("aaa".into(), Some(1), "Ana".into(), String::new(), t);
        let on = |x: f64, y: f64, bh: Vec<(u8, f64)>| Live { x, y, bh, ..at(1.0) }.clean();
        // the casual game: the dark base (28, -91) is the enemy's. Its middle stair, from its foot
        let a = s.tick("aaa", on(38.5, -76.0, vec![(1, 60.0), (9, 60.0)]), t).unwrap();
        assert_eq!((a["war"]["st"][1].clone(), a["war"]["won"].clone(), a["war"]["bl"][1][1].clone()), (json!([1000.0, 940.0, 1000.0]), Value::Null, json!([1, 1])));
        // on its floor: the fountain can be hurt, and the power strikes
        s.tick("aaa", on(28.0, -83.0, vec![(3, 50.0)]), t).unwrap();
        s.tick("aaa", on(28.0, -83.0, vec![]), t + Duration::from_millis(600)).unwrap();
        let a = s.tick("aaa", on(28.0, -83.0, vec![]), t + Duration::from_millis(1200)).unwrap();
        assert_eq!((a["war"]["f"][1].as_f64(), a["hurt"].as_f64(), a["war"]["shots"][0].clone()), (Some(1950.0), Some(24.0), json!([1, 1, 1])));
        // fallen: it counts
        let a = s.tick("aaa", Live { h: Some(0.0), ..on(28.0, -83.0, vec![]) }, t + Duration::from_millis(1300)).unwrap();
        assert_eq!((a["war"]["score"].clone(), a["war"]["kd"][0][5].as_u64()), (json!([0, 1]), Some(1)));
        // no war in the lobby
        assert!(s.tick("aaa", Live { r: "lobby".into(), ..at(1.0) }.clean(), t).unwrap()["war"].is_null());
    }

    #[test]
    fn only_those_in_the_same_place_meet() {
        let (mut s, t) = (Stage::new(), Instant::now());
        for (id, k) in [("aaa", 1), ("bbb", 2), ("ccc", 3)] {
            s.join(id.into(), Some(k), id.into(), String::new(), t);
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
    fn a_match_is_made_invited_to_and_begun() {
        let (mut s, t) = (Stage::new(), Instant::now());
        for (id, who) in [("aaa", 1), ("bbb", 2), ("ccc", 3)] {
            s.join(id.into(), Some(who), id.into(), String::new(), t);
            s.tick(id, at(1.0), t);
        }
        let does = |what: &str, k: u32, n: u32| Live { r: "lobby".into(), want: true, act: Some(Act { what: what.into(), mode: "1v1".into(), k, n, t: 1 }), ..at(1.0) }.clean();
        let a = s.tick("aaa", does("make", 0, 0), t).unwrap();
        assert_eq!((a["game"]["mode"].as_str(), a["game"]["host"].as_u64(), a["game"]["ready"].as_bool(), a["all"].as_array().unwrap().len()), (Some("1v1"), Some(1), Some(false), 2));
        // nobody gets in without being asked, only its maker asks, and it can't begin alone
        s.tick("bbb", does("join", 0, 1), t);
        s.tick("aaa", does("start", 0, 0), t);
        assert_eq!((s.matches[&1].mem.len(), s.matches[&1].began), (1, false));
        s.tick("aaa", does("invite", 2, 0), t);
        assert_eq!(s.tick("bbb", at(1.0), t).unwrap()["asks"][0]["by"].as_str(), Some("aaa"));
        s.tick("bbb", does("join", 0, 1), t);
        s.tick("bbb", does("invite", 3, 0), t);
        s.tick("bbb", does("start", 0, 0), t);
        assert!(s.matches[&1].mem == vec![(1, 0), (2, 1)] && s.matches[&1].inv.is_empty() && !s.matches[&1].began, "a guest asks nobody in and begins nothing");
        s.tick("aaa", does("invite", 3, 0), t);
        s.tick("ccc", does("join", 0, 1), t);
        assert_eq!(s.matches[&1].mem.len(), 2, "full");
        // started, everybody chooses a character first
        let a = s.tick("aaa", does("start", 0, 0), t).unwrap();
        assert_eq!((a["game"]["began"].as_bool(), a["game"]["pick"].as_u64()), (Some(false), Some(45)));
        s.tick("bbb", does("set", 0, 0), t);
        assert!(!s.matches[&1].began, "one of them is still choosing");
        assert!(s.tick("aaa", does("set", 0, 0), t).unwrap()["game"]["began"].as_bool().unwrap());
        // its battle is theirs alone
        let room = |id: &str, s: &mut Stage| s.tick(id, Live { r: "m1".into(), hits: vec![(3, 9.0), (2, 9.0)], ..at(1.0) }.clean(), t).unwrap();
        room("bbb", &mut s);
        assert_eq!(room("aaa", &mut s)["people"].as_array().unwrap().len(), 1);
        assert_eq!(room("ccc", &mut s)["people"].as_array().unwrap().len(), 0, "not in it: the lobby");
        assert_eq!(room("bbb", &mut s)["hurt"].as_f64(), Some(9.0));
        // left by both, it is over
        s.tick("aaa", does("leave", 0, 0), t);
        assert_eq!(s.matches[&1].host, 2);
        s.tick("bbb", does("leave", 0, 0), t);
        assert!(s.matches.is_empty());
    }

    #[test]
    fn a_side_never_hurts_its_own() {
        let (mut s, t) = (Stage::new(), Instant::now());
        for (id, who) in [("aaa", 1), ("bbb", 2), ("ccc", 3)] {
            s.join(id.into(), Some(who), id.into(), String::new(), t);
        }
        s.matches.insert(7, Match { mode: "2v2".into(), host: 1, mem: vec![(1, 0), (2, 0), (3, 1)], inv: vec![], pick: None, set: vec![], began: true });
        let on = |hits: Vec<(u32, f64)>| Live { r: "m7".into(), hits, ..at(1.0) }.clean();
        for id in ["bbb", "ccc", "aaa"] {
            s.tick(id, on(if id == "aaa" { vec![(2, 9.0), (3, 9.0)] } else { vec![] }), t);
        }
        assert_eq!((s.tick("bbb", on(vec![]), t).unwrap()["hurt"].as_f64(), s.tick("ccc", on(vec![]), t).unwrap()["hurt"].as_f64()), (Some(0.0), Some(9.0)));
        // the time to choose runs out: it begins anyway; but not with a side empty
        for (mem, begins) in [(vec![(1, 0), (2, 1)], true), (vec![(1, 0), (2, 0)], false)] {
            let mut m = Match { mode: "2v2".into(), host: 1, mem, inv: vec![], pick: Some(t), set: vec![], began: false };
            m.check(t + PICK);
            assert_eq!((m.began, m.pick.is_some()), (begins, begins));
        }
        // two of them gone quiet: the one left has it
        let later = t + GONE + Duration::from_millis(1);
        s.players.get_mut("ccc").unwrap().at = later;
        s.tidy(later);
        assert_eq!((s.matches[&7].host, s.matches[&7].mem.len()), (3, 1));
    }

    #[test]
    fn the_public_chat_reaches_everybody_once() {
        let (mut s, t) = (Stage::new(), Instant::now());
        s.join("aaa".into(), Some(1), "Ana".into(), String::new(), t);
        s.join("bbb".into(), Some(2), "Ben".into(), String::new(), t);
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
        assert_eq!((l.c.as_str(), l.x, l.y, l.z, l.f, l.m.as_str(), l.emo.as_str()), ("kaebde", 0.0, EDGE_Y.1, 0.0, 0.0, "stand", "scriptwave"));
        assert_eq!((l.w.as_str(), l.ct), ("bkatanabandagreatdea", -3));
    }
}
