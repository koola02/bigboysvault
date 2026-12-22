//! The Draft Game together (release 108; the owner, 8 Dec 2026: "make this a multiplayer. I will be able to see other
//! online character in the game"): who has the game open right now, and where their character stands.
//!
//! Each open game sends its own character's place several times a second (`POST /arcade/draft-game/live`) and gets
//! everybody else's back: one short question and answer, nothing held open, so a new release never cuts anyone off for
//! more than a moment. Nothing is written down: it is all forgotten when a game closes (or falls silent for 8 seconds).
//! Anybody signed in may play (release 174), as with the game's page. The page's side is static/draft-net.js.

use crate::draft_ape;
use crate::draft_bot::{self, Brain};
use crate::draft_creep;
use crate::draft_kits::BASIC;
use crate::draft_shop::Pair;
use crate::admin::{power, Power};
use crate::community::{fail, ok};
use crate::draft_war::{One, War};
use crate::{with_db, App, Res};
use axum::{
    extract::State,
    http::{HeaderMap, StatusCode},
    Json,
};
use marcuru_rs::game_profile::Profile;
use serde::Deserialize;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::sync::{LazyLock, Mutex};
use std::time::{Duration, Instant};

/// Silent for this long: gone.
const GONE: Duration = Duration::from_secs(8);
/// But whoever is in a match keeps their place in it this long: a phone that is busy loading the battle, or put away a moment, says nothing meanwhile. Nobody sees them while they are silent.
const HOLD: Duration = Duration::from_secs(45);
/// Once the battle has begun (the owner, 15 Dec 2026: "let players return to the same match"; "For ejected player and idle player ... Can the smart ai take over their character?"; "Lets say 45 sec of
/// inactivity rather ai will take over. Idle player will not be able to return to the same game and play again his character after 2 mins maybe. He will go straight to the lobby"): whoever loses the
/// connection, closes the game or touches nothing for this many seconds is played by an AI, with their level, their gold and what they bought (0: never); for so many minutes after that they can have
/// their character back; then it is the AI's to the end.
const IDLE: f64 = 45.0;
const KEPT: f64 = 2.0;
fn idle() -> Option<Duration> {
    // (DRAFT_IDLE: a local copy on which checks run that touch nothing for minutes)
    static OWN: LazyLock<f64> = LazyLock::new(|| std::env::var("DRAFT_IDLE").ok().and_then(|v| v.parse().ok()).unwrap_or(IDLE));
    Some(crate::draft_tune::within("rule.idle", *OWN, 0.0, 3600.0)).filter(|s| *s > 0.0).map(|s| Duration::from_secs_f64(s.max(3.0)))
}
fn kept() -> Duration {
    idle().unwrap_or_default() + Duration::from_secs_f64(crate::draft_tune::within("rule.hold", KEPT, 0.0, 120.0) * 60.0).max(GONE)
}
/// Silent for this long, somebody's place may be taken up from another page of theirs.
const LOST: Duration = Duration::from_secs(3);
/// An admin's right to be here is looked up again this often.
const CHECK: Duration = Duration::from_secs(15);
const MOST: usize = 40;
/// How many games one person may have open.
const SCREENS: usize = 3;
const MOVES: [&str; 4] = ["stand", "walk", "run", "jump"];
// The land's edges, in map squares, across and along.
use crate::draft_plan::{ACROSS as EDGE, ALONG as EDGE_Y};

/// One of the White Emissary's shadows (12 Dec 2026), as its own player's game moves it: which one (0 to 3), where (x, y, z), which way it faces,
/// what it does (0 stands, 1 runs), its health, how many attacks it has made, and which one the last was.
pub type Shade = (u8, f64, f64, f64, f64, u8, f64, u32, u8);
/// How many shadows there are to call.
const SHADES: usize = 4;
/// Who has beaten which of somebody's shadows between their last news and this: one that is gone right after a blow, with little enough left for
/// that blow to have been its end. One whose time was up gives nothing (the owner, 15 Dec 2026: "if killed before vanish").
fn beaten_shades(were: &[Shade], are: &[Shade], struck: &mut [Option<(u32, Instant)>; SHADES], now: Instant) -> Vec<u32> {
    let mut by = Vec::new();
    for q in were.iter().filter(|q| q.6 > 0.0) {
        let (i, left) = (usize::from(q.0).min(SHADES - 1), are.iter().find(|a| a.0 == q.0).map(|a| a.6));
        if left.is_some_and(|h| h > 0.0) {
            continue;
        }
        if let Some((k, t)) = struck[i].take() {
            // (a page says one that is beaten has nothing left; an AI player's is simply no more there)
            if now.saturating_duration_since(t) < Duration::from_millis(1500) && (left.is_some() || q.6 < 45.0) {
                by.push(k);
            }
        }
    }
    by
}
/// No blow is harder than this, whatever the admins set (static/draft-tune.js: 999), and nobody is thrown further.
const HARDEST: f64 = 3000.0;
const THROWN: f64 = 20.0;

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
    /// Its mana, 0 to 100 (static/draft-mana.js); one that doesn't say is full.
    pub mp: Option<f64>,
    pub hits: Vec<(u32, f64)>,
    /// Which of those were a skill's (1) and not a basic attack's (0), in the same order; and which battle spells are on this character (src/draft_shop.rs).
    pub hk: Vec<u8>,
    pub bf: u8,
    /// Whom it has just slowed (release 126).
    pub slow: Vec<u32>,
    /// Whom it has just thrown back (release 134), and how far, east and south.
    pub push: Vec<(u32, f64, f64)>,
    /// Whom its character's spirit cat is tied to (release 135): another's number, 0 nobody, less than 0 somebody every game has.
    pub ct: i64,
    /// The shadows it has called, and whose shadows it has just hit: whose, which one, how hard.
    pub sh: Vec<Shade>,
    pub shits: Vec<(u32, u8, f64)>,
    /// Which parts of the enemy's base it has just struck (13 Dec 2026): a tower (0 the left lane's outer one, 1 the one by the base, 2 and 3 the right lane's) or the fountain (4), and how hard.
    pub bh: Vec<(u8, f64)>,
    /// How many it has just beaten of those who aren't players (the practice enemy).
    pub nk: u32,
    /// The jungle's titans (src/draft_titan.rs): this player's blows on them, where those are that this game leads, those it stuns or pulls, those that turn to somebody else.
    pub tt: Vec<crate::draft_titan::Blow>,
    pub ts: Vec<crate::draft_titan::Seen>,
    pub tc: Vec<u8>,
    pub tg: Vec<(u8, u32)>,
    /// How often it has just stunned or pulled the Ape Titan (src/draft_ape.rs). Its blows on him are among `hits`, as those on the creeps are.
    pub ah: u8,
    /// The AI players those titans have just struck, and how hard: an AI has no page of its own to be struck in.
    pub th: Vec<(u32, f64)>,
    /// Where it is (release 169): the lobby, the battle map, or training by itself. Only those in the same place meet.
    pub r: String,
    /// Something to say in the lobby's public chat, and the last line already heard.
    pub say: String,
    pub seen: u64,
    /// Something done about a match (release 172): made, invited to, joined, left, begun.
    pub act: Option<Act>,
    /// The match lobby is open, so it wants to know who is online.
    pub want: bool,
    /// The game is closing; or it is only out of sight (another app, the screen off).
    pub bye: bool,
    pub hid: bool,
    /// For how many seconds this player has touched nothing; how long until their second skill, their super and Heal are ready again; and: they are back, the AI is to let go of their character.
    pub idle: f64,
    pub cd: [f64; 3],
    pub take: bool,
    /// The secret this device had in the battle it was last in: a page that has just opened asks for its place back.
    pub was: String,
}

/// Where a game can be; one that doesn't say (an older page) is on the battle map.
const ROOMS: [&str; 3] = ["field", "lobby", "training"];
/// How far east the lobby's town goes, past the battle map's edge: its town hall and hospital, to the wall round it (22 Dec 2026; the game keeps to the same, draft-3d.js).
const TOWN_EAST: f64 = 85.0;
/// The public chat: the last lines, kept only while the site runs. How long a line may be, how many are kept, how often one person may speak.
const LINE: usize = 160;
const LINES: usize = 60;
const SPEAK: Duration = Duration::from_millis(900);

/// One line of what somebody typed: no line breaks or hidden characters, one space at a time.
fn line(s: &str) -> String {
    let plain: String = s.chars().map(|c| if c.is_whitespace() { ' ' } else { c }).filter(|c| !c.is_control() && !matches!(*c as u32, 0x200B..=0x200F | 0x202A..=0x202E | 0x2060..=0x2069 | 0xFEFF)).collect();
    plain.split(' ').filter(|w| !w.is_empty()).collect::<Vec<_>>().join(" ").chars().take(LINE).collect()
}

/// What a player has just done to the creeps: how hard, slowed, thrown back.
struct Struck {
    hits: Vec<(u32, f64, u8)>,
    slow: Vec<u32>,
    push: Vec<(u32, f64, f64)>,
    /// How often they have stunned or pulled the Ape Titan.
    held: u8,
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
    /// Where on the map (signal).
    pub x: f64,
    pub y: f64,
    /// Which character (set).
    pub c: String,
}

/// The kinds of match: how many a side (0: no sides), and how many in all.
fn kind(mode: &str) -> Option<(usize, usize)> {
    Some(match mode {
        "casual" => (5, 10),
        "custom" => (5, 10),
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
    /// Started: characters are being chosen. Since when this choice has been going on (one by one: this turn's; everybody at once: all of it), and who has chosen.
    pick: Option<Instant>,
    set: Vec<u32>,
    /// With two sides they choose one by one (the owner, 13 Dec 2026: "1 at a time. Left side then right side then left .. until everyone picked their role. Once the character is
    /// picked, it's no longer available for pick. 60 secs each picking. Once picking is done another 60 secs. Then it goes to a match loading screen which last for 10 secs"):
    /// whose turns there are, in order, and what each has chosen.
    order: Vec<u32>,
    picks: Vec<(u32, String)>,
    /// All have chosen: the minute before it begins, since then.
    wait: Option<Instant>,
    /// It begins behind the loading screen, since then, until everybody's arena is ready (`rd`: whose is).
    load: Option<Instant>,
    rd: Vec<u32>,
    began: bool,
}

impl Match {
    fn side(&self, t: u8) -> usize {
        self.mem.iter().filter(|m| m.1 == t).count()
    }
    fn has(&self, k: u32) -> bool {
        self.mem.iter().any(|m| m.0 == k)
    }
    /// Two sides choose one by one, left then right. (The casual game has two sides too, but no such choosing.)
    fn sides(&self) -> bool {
        self.mode != "casual" && kind(&self.mode).is_some_and(|k| k.0 > 0)
    }
    /// Who chooses now.
    fn turn(&self) -> Option<u32> {
        self.order.iter().copied().find(|k| self.has(*k) && !self.picks.iter().any(|p| p.0 == *k)).filter(|_| self.pick.is_some() && self.wait.is_none())
    }
    /// The match is started: the first of the left side, two of the right, two of the left ...
    fn start(&mut self, now: Instant) {
        self.pick = Some(now);
        let of = |t: u8| self.mem.iter().filter(|m| m.1 == t).map(|m| m.0).collect::<Vec<_>>();
        let (l, r) = (of(0), of(1));
        // (the owner, 18 Dec 2026, "Mechanics: 9": one, two, two, two, two, one, so that the first choice of every pair isn't always the left side's)
        let (mut l, mut r) = (l.into_iter().peekable(), r.into_iter().peekable());
        self.order.clear();
        for i in 1.. {
            let right = (i / 2) % 2 == 1;
            let Some(k) = (if right { r.next().or_else(|| l.next()) } else { l.next().or_else(|| r.next()) }) else { break };
            self.order.push(k);
        }
        self.picks.clear();
        self.set.clear();
        (self.wait, self.load) = (None, None);
        self.rd.clear();
    }
    /// May `k` have this character? Nobody else's, as long as there is one left that is nobody's (there are fewer characters than ten players); after that, nobody's on their own side.
    fn free(&self, k: u32, c: &str) -> bool {
        let all = crate::draft::playable();
        let by = |x: &str| self.picks.iter().filter(|p| p.1 == x).map(|p| p.0).collect::<Vec<_>>();
        let side = |k: u32| self.mem.iter().find(|m| m.0 == k).map(|m| m.1);
        all.contains(&c) && (by(c).is_empty() || (all.iter().all(|x| !by(x).is_empty()) && by(c).iter().all(|o| side(*o) != side(k))))
    }
    /// Somebody's turn is over: they have this one.
    fn choose(&mut self, k: u32, c: &str, now: Instant) {
        self.picks.push((k, c.into()));
        self.set.push(k);
        self.pick = Some(now);
        if self.turn().is_none() {
            self.wait = Some(now);
        }
    }
    /// What time does to a match whose characters are being chosen; with too few left, it is back to its lobby. `now_as`: who is whom on their screen now (theirs if their time runs out).
    fn check(&mut self, now: Instant, now_as: &HashMap<u32, String>) {
        let Some(t) = self.pick.filter(|_| !self.began) else { return };
        let gone = |t: Instant, long: Duration| now.saturating_duration_since(t) >= long;
        if !self.ready() {
            self.pick = None;
            (self.wait, self.load) = (None, None);
            self.set.clear();
            self.picks.clear();
        } else if !self.sides() {
            // (then ten seconds for a battle spell, here too)
            if self.wait.is_none() && (gone(t, PICK) || self.mem.iter().all(|m| draft_bot::is(m.0) || self.set.contains(&m.0))) {
                self.wait = Some(now);
            } else if self.wait.is_some_and(|w| gone(w, READY)) {
                self.began = true;
                self.load = Some(now).filter(|_| self.mode != "casual");
            }
        } else if let Some(w) = self.wait {
            if gone(w, READY) {
                self.began = true;
                self.load = Some(now);
            }
        } else if let Some(k) = self.turn() {
            // (an AI player takes a moment, and then anybody who is free)
            if draft_bot::is(k) && gone(t, Duration::from_millis(900)) {
                let l: Vec<&str> = draft_bot::cast().filter(|c| self.free(k, c)).collect();
                let c = l.get((k as usize * 7 + self.picks.len() * 3) % l.len().max(1)).copied().unwrap_or("kaede");
                self.choose(k, c, now);
            } else if gone(t, TURN) {
                let had = now_as.get(&k).filter(|c| self.free(k, c)).cloned();
                let c = had.or_else(|| crate::draft::playable().iter().find(|c| self.free(k, c)).map(|c| c.to_string()));
                self.choose(k, c.as_deref().unwrap_or("kaede"), now);
            }
        } else {
            self.wait = Some(now); // (whoever was still to choose has left)
        }
    }
    /// Behind the loading screen (the owner, 14 Dec 2026: "actually make sure that the arena is full ready"): it opens when everybody who is there (`there`) has said that theirs is, a few seconds
    /// at least, so that the sides can be seen; whoever never says so doesn't keep the others for ever.
    fn opens(&mut self, now: Instant, there: &dyn Fn(u32) -> bool) {
        let Some(l) = self.load.filter(|_| self.began) else { return };
        let gone = now.saturating_duration_since(l);
        if gone >= LOAD || (gone >= LOAD_LEAST && self.mem.iter().all(|m| draft_bot::is(m.0) || self.rd.contains(&m.0) || !there(m.0))) {
            self.load = None;
        }
    }
    /// What is going on, and for how many seconds more: "turn" (one by one), "all" (everybody at once), "wait", "load".
    fn phase(&self, now: Instant) -> Option<(&'static str, u64)> {
        let left = |t: Instant, long: Duration| long.saturating_sub(now.saturating_duration_since(t)).as_millis().div_ceil(1000) as u64;
        if let Some(l) = self.load.filter(|l| self.began && now.saturating_duration_since(*l) < LOAD) {
            return Some(("load", left(l, LOAD)));
        }
        let t = self.pick.filter(|_| !self.began)?;
        Some(match self.wait {
            Some(w) => ("wait", left(w, READY)),
            None if self.sides() => ("turn", left(t, TURN)),
            None => ("all", left(t, PICK)),
        })
    }
    /// Enough of them to begin? Places that are still empty keep nobody waiting (the owner, 13 Dec 2026: "by default 5v5 slots but not blocker to continue with the game if any of
    /// slots are not filled. It can be 1 v 5, or 2 v 3 or whatever"): whoever made it may even begin alone. Only if somebody has gone since it was started, and a side with them,
    /// the others aren't taken to a battle against nobody.
    fn ready(&self) -> bool {
        !self.mem.is_empty() && !(self.sides() && self.pick.is_some() && self.mem.len() < self.order.len() && (self.side(0) == 0 || self.side(1) == 0))
    }
}

/// How long everybody has to choose a character, where all choose at once.
const PICK: Duration = Duration::from_secs(45);
/// One by one: each one's turn; the time after the last one; and the loading screen, the match on its way behind it.
const TURN: Duration = Duration::from_secs(60);
const READY: Duration = Duration::from_secs(10);
const LOAD: Duration = Duration::from_secs(75);
const LOAD_LEAST: Duration = Duration::from_secs(5);
/// Not heard of for so long while the others wait for them: their game was closed. (A phone that is loading may well be silent for a while.)
const LOAD_LOST: Duration = Duration::from_secs(20);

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
        self.x = num(self.x, EDGE.0, if self.r == "lobby" { TOWN_EAST } else { EDGE.1 });
        self.y = num(self.y, EDGE_Y.0, EDGE_Y.1);
        self.z = num(self.z, -2.0, 20.0);      // (the lobby's square before its steps and its shops lie 0.6 m lower than its cafe: 21 Dec 2026)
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
        self.mp = Some(num(self.mp.unwrap_or(100.0), 0.0, 100.0));
        self.hits.truncate(MOST);
        self.hk.truncate(MOST);
        self.slow.truncate(MOST);
        self.push.truncate(MOST);
        for x in &mut self.push {
            (x.1, x.2) = (num(x.1, -THROWN, THROWN), num(x.2, -THROWN, THROWN));
        }
        self.sh.truncate(SHADES);
        for x in &mut self.sh {
            *x = (x.0.min(3), num(x.1, EDGE.0, EDGE.1), num(x.2, EDGE_Y.0, EDGE_Y.1), num(x.3, 0.0, 20.0), num(x.4, -10.0, 10.0), x.5.min(1), num(x.6, 0.0, 100.0), x.7, x.8.min(9));
        }
        self.shits.truncate(MOST);
        self.shits.retain(|x| usize::from(x.1) < SHADES);
        for x in &mut self.shits {
            x.2 = num(x.2, 0.0, HARDEST);
        }
        self.bh.truncate(MOST);
        self.bh.retain(|x| x.0 < 5);
        for x in &mut self.bh {
            x.1 = num(x.1, 0.0, HARDEST);
        }
        self.nk = self.nk.min(4);
        self.ah = self.ah.min(4);
        self.tt.truncate(MOST);
        for x in &mut self.tt {
            *x = (x.0, num(x.1, 0.0, 100.0), num(x.2, 0.0, HARDEST), num(x.3, 0.0, 30.0), num(x.4, -THROWN, THROWN), num(x.5, -THROWN, THROWN));
        }
        self.ts.truncate(crate::draft_titan::MANY);
        for x in &mut self.ts {
            *x = (x.0, num(x.1, EDGE.0, EDGE.1), num(x.2, EDGE_Y.0, EDGE_Y.1), num(x.3, -10.0, 10.0), simple(&x.4, 16), num(x.5, 0.0, 60.0), simple(&x.6, 12), num(x.7, 0.0, 20.0), x.8);
        }
        self.tc.truncate(MOST);
        self.tg.truncate(MOST);
        self.th.truncate(MOST);
        for x in &mut self.th {
            x.1 = num(x.1, 0.0, 500.0);
        }
        for x in &mut self.hits {
            x.1 = num(x.1, 0.0, HARDEST);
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
    /// Who struck each of its shadows last, and when: whose gold it is, should it be beaten (and not just gone).
    dark: [Option<(u32, Instant)>; SHADES],
    /// How many times it has been slowed.
    slow: u32,
    /// How many times it has been thrown back, and how far the last time.
    push: (u32, f64, f64),
    /// How much health its own blows have given it back, all told; how many times a blow has slowed it, and how much (%) and for how long the last time (src/draft_shop.rs).
    mend: f64,
    chill: u32,
    cold: (f64, f64),
    /// How often a teammate's Guardian Link has put a shield on it; how much, and for how long, the last time.
    cover: (u32, f64, f64),
    /// How many of its own blows were critical, and whom the last one struck.
    crits: (u32, u32),
    /// When it last spoke.
    spoke: Option<Instant>,
    /// Which team it is on in the casual game, for as long as it is there.
    camp: Option<u8>,
    /// An AI player's mind (src/draft_bot.rs).
    bot: Option<Brain>,
    /// Their game is closed or out of sight, or it has opened again and is still on its way back into the battle: nobody sees them meanwhile.
    away: bool,
    /// The AI that plays for them, or only minds their character as long as it is too soon for that; when they were last really playing; and since when they lie there.
    stand: Option<Brain>,
    last: Instant,
    fell: Option<Instant>,
    s: Live,
}

impl Player {
    /// Has its game said anything lately?
    fn heard(&self, now: Instant) -> bool {
        self.stand.is_some() || self.here(now)
    }
    /// Is whoever it belongs to there?
    fn here(&self, now: Instant) -> bool {
        !self.away && now.saturating_duration_since(self.at) < GONE
    }
    /// The AI that moves it now, if any does.
    fn mind(&self) -> Option<&Brain> {
        self.bot.as_ref().or(self.stand.as_ref())
    }
    fn mind_mut(&mut self) -> Option<&mut Brain> {
        self.bot.as_mut().or(self.stand.as_mut())
    }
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
    /// Casual match lobbies on their way in: who is still to come, and whether their two sides are the other way round there.
    flips: Vec<(Vec<u32>, bool)>,
}

impl Stage {
    fn new() -> Stage {
        Stage { began: Instant::now(), last: 0, players: HashMap::new(), chat: Default::default(), lines: 0, matches: HashMap::new(), last_match: 0, wars: HashMap::new(), flips: Vec::new() }
    }
    fn tidy(&mut self, now: Instant) {
        self.stand(now);
        let fight: std::collections::HashSet<u32> = self.players.values().filter(|p| p.bot.is_none() && self.battling(p)).map(|p| p.k).collect();
        let held: std::collections::HashSet<u32> = self.matches.values().flat_map(|m| m.mem.iter().map(|x| x.0)).collect();
        let long = kept();
        self.players.retain(|_, p| p.bot.is_some() || now.saturating_duration_since(p.at) < if fight.contains(&p.k) { long } else if held.contains(&p.k) { HOLD } else { GONE });
        // an AI player is there for as long as the match it was put in, or in the casual game as whoever brought it
        let people: std::collections::HashMap<u32, bool> = self.players.values().filter(|p| p.bot.is_none()).map(|p| (p.k, p.s.r == "field")).collect();
        let kept: std::collections::HashSet<u32> = self.matches.values().filter(|m| m.mem.iter().any(|x| people.contains_key(&x.0))).flat_map(|m| m.mem.iter().map(|x| x.0)).collect();
        self.players.retain(|_, p| p.bot.as_ref().is_none_or(|b| kept.contains(&p.k) || (p.s.r == "field" && people.contains_key(&b.owner) && (people[&b.owner] || now.saturating_duration_since(p.at) < GONE))));
        // whoever has gone is out of their match; the next one in it looks after it; an empty one is over
        let here: std::collections::HashSet<u32> = self.players.values().map(|p| p.k).collect();
        for m in self.matches.values_mut() {
            m.mem.retain(|x| here.contains(&x.0));
            m.inv.retain(|x| here.contains(x));
            if let Some(first) = m.mem.iter().find(|x| people.contains_key(&x.0)).copied().filter(|_| !people.contains_key(&m.host) || !m.has(m.host)) {
                m.host = first.0;
            }
        }
        self.matches.retain(|_, m| m.mem.iter().any(|x| people.contains_key(&x.0)));
        let now_as: HashMap<u32, String> = self.players.values().map(|p| (p.k, p.s.c.clone())).collect();
        let last: HashMap<u32, Instant> = self.players.values().map(|p| (p.k, p.at)).collect();
        for m in self.matches.values_mut() {
            m.check(now, &now_as);
            m.opens(now, &|k| last.get(&k).is_some_and(|t| now.saturating_duration_since(*t) < LOAD_LOST));
        }
        // an AI player is called after whoever it has picked, from that moment on
        for m in self.matches.values().filter(|m| m.pick.is_some()) {
            for p in self.players.values_mut().filter(|p| draft_bot::is(p.k) && m.has(p.k)) {
                if let Some(c) = m.picks.iter().find(|x| x.0 == p.k) {
                    p.name = draft_bot::name(&c.1).into();
                }
            }
        }
        // the AI players of a custom match go to its battle as who they have chosen
        for (n, m) in self.matches.iter().filter(|(_, m)| m.began && m.mode != "casual") {
            for p in self.players.values_mut().filter(|p| p.bot.is_some() && p.s.r == "lobby" && m.has(p.k)) {
                p.s.r = format!("m{n}");
                if let Some(c) = m.picks.iter().find(|x| x.0 == p.k) {
                    p.s.c = c.1.clone();
                    p.name = draft_bot::name(&c.1).into();
                }
            }
        }
    }
    fn match_of(&self, k: u32) -> Option<u32> {
        self.matches.iter().find(|(_, m)| m.has(k)).map(|(n, _)| *n)
    }
    fn leave(&mut self, k: u32) {
        for m in self.matches.values_mut() {
            m.mem.retain(|x| x.0 != k);
            if let Some(first) = m.mem.iter().find(|x| !draft_bot::is(x.0)).copied().filter(|_| m.host == k) {
                m.host = first.0;
            }
        }
        self.matches.retain(|_, m| m.mem.iter().any(|x| !draft_bot::is(x.0)));
    }
    /// Is `me` in a match between two sides that isn't decided yet? Then there is one way out of it: to surrender (src/draft_surrender.rs).
    fn fighting(&self, me: u32) -> bool {
        self.match_of(me).is_some_and(|n| self.matches.get(&n).is_some_and(|m| m.began && m.sides()) && self.wars.get(&format!("m{n}")).is_none_or(|w| w.won.is_none()))
    }
    /// Has somebody a place in a battle that isn't over: in the casual game, or in a match that has begun?
    fn battling(&self, p: &Player) -> bool {
        if p.s.r == "field" {
            return true;
        }
        self.match_of(p.k).is_some_and(|n| self.matches.get(&n).is_some_and(|m| m.began && m.mode != "casual") && self.wars.get(&format!("m{n}")).is_none_or(|w| w.won.is_none()))
    }
    /// Whoever isn't there any more, or touches nothing, in a battle that goes on: an AI minds their character (it stands there, and what strikes it counts), after a while it plays it, and in the end it keeps it.
    fn stand(&mut self, now: Instant) {
        let Some(idle) = idle() else { return };
        let on: Vec<(String, u32)> = self.players.iter().filter(|(_, p)| p.bot.is_none() && self.battling(p)).filter(|(_, p)| match_room(&p.s.r).and_then(|n| self.matches.get(&n)).map_or(p.s.r == "field", |m| m.phase(now).is_none())).map(|(id, p)| (id.clone(), p.k)).collect();
        for (id, k) in on {
            let Some(p) = self.players.get_mut(&id) else { continue };
            let gone = now.saturating_duration_since(p.last);
            if p.stand.is_none() && (gone >= idle || !p.here(now)) {
                let mut b = Brain::new(k, k);
                b.take_up(&p.s, p.hurt, p.shurt, p.slow, p.push.0, p.mend, p.chill, p.fell, now);
                p.stand = Some(b);
                p.s.z = 0.0;
            }
            if let Some(b) = p.stand.as_mut() {
                b.asleep = gone < idle;
            }
            if gone < kept() {
                continue;
            }
            // too late: it is an AI's now. (In the casual game one that has nobody to stay for goes.)
            let room = p.s.r.clone();
            let Some(mut p) = self.players.remove(&id) else { continue };
            let next = self.players.values().find(|q| q.bot.is_none() && q.s.r == room && q.here(now)).map(|q| q.k);
            if let (Some(mut b), Some(owner)) = (p.stand.take(), next) {
                (b.owner, b.asleep) = (owner, false);
                (p.bot, p.away, p.at, p.who) = (Some(b), false, now, None);
                self.players.insert(format!("ai {k}"), p);
            }
        }
    }
    /// Their game is closing or out of sight. Whoever has a place in a battle keeps it for a while, and so does whoever is only out of sight while a match is got together; all others are gone at once.
    fn bye(&mut self, id: &str, hid: bool) {
        let Some(p) = self.players.get(id).filter(|p| p.bot.is_none()) else { return };
        if self.battling(p) || (hid && self.match_of(p.k).is_some()) {
            if let Some(p) = self.players.get_mut(id) {
                p.away = true;
                p.s.m = "stand".into();
            }
        } else {
            self.players.remove(id);
        }
    }
    /// A page has just opened, of somebody who had a place in a battle: it is theirs again, under a new secret. By the secret that device had; or, for a member, from any other device of theirs.
    fn back(&mut self, was: &str, who: Option<i64>, id: &str, now: Instant) -> bool {
        self.tidy(now);
        let free = |p: &Player| p.bot.is_none() && p.who == who && (p.away || now.saturating_duration_since(p.at) >= LOST) && self.battling(p);
        let own = self.players.get(was).filter(|p| free(p)).map(|_| was.to_string());
        let Some(old) = own.or_else(|| who.and_then(|_| self.players.iter().find(|(_, p)| free(p) && p.s.r != "field").map(|(id, _)| id.clone()))) else { return false };
        let Some(mut p) = self.players.remove(&old) else { return false };
        (p.at, p.checked, p.away) = (now, now, true);
        // (the battle takes a moment to load: not too late meanwhile)
        if let Some(i) = idle().filter(|i| now.saturating_duration_since(p.last) > *i) {
            p.last = now.checked_sub(i).unwrap_or(now);
        }
        self.players.insert(id.into(), p);
        true
    }
    /// Those of them whose game is here now.
    fn present(&self, l: Vec<u32>, now: Instant) -> Vec<u32> {
        l.into_iter().filter(|k| self.players.values().any(|p| p.k == *k && p.bot.is_none() && p.here(now))).collect()
    }
    /// Those on one side of a match.
    fn team_of(&self, n: u32, side: u8) -> Vec<u32> {
        self.matches.get(&n).map(|m| m.mem.iter().filter(|x| x.1 == side).map(|x| x.0).collect()).unwrap_or_default()
    }
    /// Does what `me` asks about a match, if they may.
    fn act(&mut self, me: u32, a: &Act, now: Instant) {
        match a.what.as_str() {
            "make" | "join" | "leave" if self.fighting(me) => {}
            // they want to give up, or vote about it: for their side only
            "surrender" | "vote" if self.fighting(me) => {
                let Some(n) = self.match_of(me) else { return };
                let (room, side) = (format!("m{n}"), self.team(&format!("m{n}"), me));
                // (an AI player has no say in it)
                // (nor has somebody who isn't here just now)
                let team: Vec<u32> = self.present(self.team_of(n, side), now).into_iter().filter(|k| !draft_bot::is(*k)).collect();
                if self.matches.get(&n).is_some_and(|m| m.phase(now).is_some()) {
                    return; // (still behind the loading screen)
                }
                if let Some(w) = self.wars.get_mut(&room) {
                    w.polls.secs = w.levels.secs(now);
                    let over = if a.what == "surrender" { w.polls.ask(side, me, &team, now) } else { w.polls.vote(side, me, a.t == 1, &team, now) };
                    if over {
                        w.give(side, "gave", now);
                    }
                }
            }
            "make" if kind(&a.mode).is_some() => {
                self.leave(me);
                self.last_match = self.last_match.wrapping_add(1);
                self.matches.insert(self.last_match, Match { mode: a.mode.clone(), host: me, mem: vec![(me, 0)], inv: Vec::new(), pick: None, set: Vec::new(), order: Vec::new(), picks: Vec::new(), wait: None, load: None, rd: vec![], began: false });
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
            // their arena is ready
            "ready" => {
                if let Some(m) = self.match_of(me).and_then(|n| self.matches.get_mut(&n)).filter(|m| m.began && m.load.is_some() && !m.rd.contains(&me)) {
                    m.rd.push(me);
                }
            }
            // an AI player in an empty place of that side, one at a time; and out again
            "ai" => {
                let Some(n) = self.match_of(me) else { return };
                let Some(m) = self.matches.get(&n).filter(|m| m.host == me && !m.began && m.pick.is_none()) else { return };
                let (side, most) = kind(&m.mode).unwrap_or((0, 0));
                let t = if side == 0 { 0 } else { a.t.min(1) };
                if m.mem.len() >= most || (side > 0 && m.side(t) >= side) {
                    return;
                }
                let there: Vec<&str> = m.mem.iter().filter_map(|x| self.players.values().find(|p| p.k == x.0)).map(|p| p.s.c.as_str()).collect();
                self.last = self.last.wrapping_add(1);
                let k = draft_bot::AI + self.last % 1_000_000_000;
                let l: Vec<&str> = draft_bot::cast().collect();
                let c = (0..l.len()).map(|i| l[(i + self.last as usize * 3) % l.len()]).find(|c| !there.contains(c)).unwrap_or(l[self.last as usize % l.len()]);
                let s = Live { c: c.into(), r: "lobby".into(), m: "stand".into(), h: Some(100.0), ..Default::default() };
                let p = Player { k, who: None, name: draft_bot::name(c).into(), pic: String::new(), at: now, checked: now, hurt: 0.0, shurt: [0.0; SHADES], dark: [None; SHADES], slow: 0, push: (0, 0.0, 0.0), mend: 0.0, chill: 0, cold: (0.0, 0.0), cover: (0, 0.0, 0.0), crits: (0, 0), spoke: None, camp: None, bot: Some(Brain::new(me, k)), away: false, stand: None, last: now, fell: None, s };
                self.players.insert(format!("ai {k}"), p);
                if let Some(m) = self.matches.get_mut(&n) {
                    m.mem.push((k, t));
                }
            }
            "unai" if draft_bot::is(a.k) => {
                if let Some(m) = self.match_of(me).and_then(|n| self.matches.get_mut(&n)).filter(|m| m.host == me && !m.began && m.pick.is_none() && m.has(a.k)) {
                    m.mem.retain(|x| x.0 != a.k);
                    self.players.retain(|_, p| p.k != a.k);
                }
            }
            "invite" | "team" | "start" | "set" => {
                let known = self.players.values().any(|p| p.k == a.k && p.bot.is_none());
                let Some(m) = self.match_of(me).and_then(|n| self.matches.get_mut(&n)).filter(|m| !m.began) else { return };
                let (side, _) = kind(&m.mode).unwrap_or((0, 0));
                match a.what.as_str() {
                    "set" if m.pick.is_some() && m.sides() => {
                        if m.turn() == Some(me) && m.free(me, &a.c) {
                            m.choose(me, &a.c, now);
                        }
                    }
                    "set" if m.pick.is_some() => {
                        if !m.set.contains(&me) {
                            m.set.push(me);
                        }
                        m.check(now, &HashMap::new());
                    }
                    _ if m.pick.is_some() => {}
                    "invite" if m.host == me && known && a.k != me && !m.has(a.k) && !m.inv.contains(&a.k) => m.inv.push(a.k),
                    "team" if a.t < 2 && side > 0 && m.side(a.t) < side => {
                        for x in m.mem.iter_mut().filter(|x| x.0 == me) {
                            x.1 = a.t;
                        }
                    }
                    "start" if m.host == me && m.ready() => m.start(now),
                    _ => {}
                }
            }
            _ => {}
        }
    }
    /// The casual game's two teams (the owner, 14 Dec 2026: "apply everything in the custom game in the casual game. Except the custom picking"):
    /// whoever comes in goes to the smaller one, and stays on it.
    fn camp(&mut self, id: &str, room: &str) {
        let Some(p) = self.players.get_mut(id) else { return };
        if room != "field" {
            p.camp = None;
            return;
        }
        if p.camp.is_some() {
            return;
        }
        let me = p.k;
        let mut n = [0, 0];
        for c in self.players.values().filter(|p| p.bot.is_none() && !p.away).filter_map(|p| p.camp) {
            n[usize::from(c)] += 1;
        }
        let small = u8::from(n[1] < n[0]);
        // out of one match lobby: friends stay together and against one another as they sat there, with the AI players they chose
        let mates = self.match_of(me).and_then(|n| self.matches.get(&n)).filter(|m| m.began && m.mode == "casual").map(|m| m.mem.clone()).unwrap_or_default();
        let seat = |k: u32| mates.iter().find(|x| x.0 == k).map(|x| x.1);
        let turned = self.flips.iter().find(|f| f.0.contains(&me)).map(|f| f.1);
        let camp = match (seat(me), turned) {
            (Some(t), Some(f)) => t ^ u8::from(f),
            (Some(t), None) => {
                let camp = if n == [0, 0] { t } else { small };
                let f = camp != t;
                self.flips.push((mates.iter().map(|x| x.0).filter(|k| !draft_bot::is(*k)).collect(), f));
                for p in self.players.values_mut() {
                    let (Some(s), Some(b)) = (seat(p.k), p.bot.as_mut()) else { continue };
                    b.owner = me;
                    p.camp = Some(s ^ u8::from(f));
                    p.s.r = "field".into();
                }
                if let Some(m) = self.match_of(me).and_then(|n| self.matches.get_mut(&n)) {
                    m.mem.retain(|x| !draft_bot::is(x.0));
                }
                camp
            }
            _ => small,
        };
        for f in &mut self.flips {
            f.0.retain(|k| *k != me);
        }
        self.flips.retain(|f| !f.0.is_empty());
        if let Some(p) = self.players.get_mut(id) {
            p.camp = Some(camp);
        }
    }
    /// The AI players in the battle `room` go on a moment (src/draft_bot.rs), whoever of the people in it asks.
    fn bots(&mut self, room: &str, now: Instant) {
        // (in the lobby they only wait)
        if room != "field" && match_room(room).is_none() {
            return;
        }
        if !self.players.values().any(|p| p.s.r == room && p.mind().is_some_and(|b| b.due(now))) {
            return;
        }
        let m = match_room(room).and_then(|n| self.matches.get(&n));
        let fight = m.is_none_or(|m| m.phase(now).is_none()) && self.wars.get(room).is_none_or(|w| w.won.is_none());
        let sides = room == "field" || m.is_some_and(Match::sides);
        let all: Vec<One> = self.players.values().filter(|p| p.s.r == room).map(|p| One { k: p.k, side: self.team(room, p.k), x: p.s.x, y: p.s.y, alive: p.s.h.unwrap_or(100.0) > 0.0 }).collect();
        let (towers, aims) = self.wars.get(room).map_or(([[1.0; 4]; 2], [[0; 4]; 2]), |w| (w.towers, w.after()));
        let plus: std::collections::HashMap<u32, f64> = self.wars.get(room).map(|w| all.iter().map(|o| (o.k, f64::from(w.levels.level(o.k)) - 4.0)).collect()).unwrap_or_default();
        let plus = |k: u32| plus.get(&k).copied().unwrap_or(-3.0);
        let side_of = |k: u32| all.iter().find(|o| o.k == k).map_or(0, |o| o.side);
        let foes = |a: u32, b: u32| a != b && (!sides || side_of(a) != side_of(b));
        // (whom Sora's cat and the samurai's blade hold: everybody's game says it of its own)
        let ties: Vec<(u32, bool)> = self.players.values().filter(|p| p.s.r == room && p.s.ct > 0 && p.s.h.unwrap_or(100.0) > 0.0).filter_map(|p| u32::try_from(p.s.ct).ok().filter(|q| foes(p.k, *q)).map(|q| (q, p.s.c == "felis"))).collect();
        let people: Vec<draft_bot::Body> = self.players.values().filter(|p| p.s.r == room).map(|p| draft_bot::Body {
            k: p.k, side: side_of(p.k), x: p.s.x, y: p.s.y, alive: p.s.h.unwrap_or(100.0) > 0.0, hp: p.s.h.unwrap_or(100.0),
            taken: draft_bot::taken(&p.s.c, plus(p.k)), held: ties.iter().any(|t| t.0 == p.k) || p.mind().is_some_and(Brain::held), f: p.s.f, g: p.s.g, cast: draft_bot::cast_of(&p.s.emo),
        }).collect();
        // (the other side's creeps are there for an AI to strike as they are for a person; its own are nobody to heal)
        let wild: Vec<draft_bot::Body> = self.wars.get(room).filter(|_| sides).map(|w| w.creeps.bodies().map(|(k, side, x, y, hp, taken)| draft_bot::Body { k, side, x, y, alive: true, hp, taken, held: false, f: 0.0, g: 0, cast: 0 }).collect()).unwrap_or_default();
        let dark: Vec<draft_bot::Dark> = self.players.values().filter(|p| p.s.r == room).flat_map(|p| p.s.sh.iter().map(|q| draft_bot::Dark { by: p.k, kind: q.0, side: side_of(p.k), x: q.1, y: q.2, hp: q.6 })).collect();
        let beasts: Vec<(f64, f64)> = self.wars.get(room).map(|w| w.titans.bodies().map(|b| (b.1, b.2)).collect()).unwrap_or_default();
        // (the Ape Titan: which sides go for him now, and what each of their AI players sees of him)
        let hps: HashMap<u32, f64> = people.iter().map(|p| (p.k, p.hp)).collect();
        if let Some(w) = self.wars.get_mut(room).filter(|w| w.ape.is_some() && sides) {
            w.plan_ape(&all, &|k| hps.get(&k).copied().unwrap_or(0.0));
        }
        let apes = [0u8, 1].map(|s| self.wars.get(room).filter(|_| sides).and_then(|w| w.ape.as_ref()).and_then(|a| a.sight(s)));
        let (mut did, mut dark_beaten) = (Vec::new(), Vec::new());
        // (they shop as they go, and what they carry counts for them as for everybody)
        let mut bags: HashMap<u32, (crate::draft_shop::Stats, draft_bot::Gifts)> = HashMap::new();
        let mut ranks: HashMap<u32, crate::draft_level::Ranks> = HashMap::new();
        let names: Vec<(u32, String)> = self.players.values().filter(|p| p.s.r == room && p.mind().is_some_and(|b| !b.asleep)).map(|p| (p.k, p.s.c.clone())).collect();
        // how much of the harm each side does is magic
        let magic = [0u8, 1].map(|s| {
            let l: Vec<f64> = self.players.values().filter(|p| p.s.r == room && side_of(p.k) == s).map(|p| (0..3).map(|i| crate::draft_kits::of(&p.s.c, i).magic).sum::<f64>() / 300.0).collect();
            if l.is_empty() { 0.5 } else { l.iter().sum::<f64>() / l.len() as f64 }
        });
        if let Some(w) = self.wars.get_mut(room).filter(|_| fight) {
            for (k, c) in &names {
                w.shop.spend(*k, c, if sides { magic[1 - usize::from(side_of(*k).min(1))] } else { 0.5 });
                w.levels.choose(*k);
                w.shop.ranks = w.levels.ranks();
                ranks.insert(*k, w.shop.ranks.get(k).copied().unwrap_or_default());
                let at = all.iter().find(|o| o.k == *k).map_or((0.0, 0.0), |o| (o.x, o.y));
                let cold = all.iter().any(|o| o.alive && foes(*k, o.k) && (o.x - at.0).hypot(o.y - at.1) < crate::draft_shop::fx("winter", "near") / 1.36 && w.shop.has(o.k, "winter"));
                bags.insert(*k, (w.shop.stats(*k), draft_bot::Gifts { heart: w.shop.has(*k, "giant"), phoenix: w.shop.has(*k, "phoenix"), spring: w.shop.has(*k, "spring"), cold, charm: w.shop.charm(*k).filter(|_| w.shop.charm_left(*k, now) <= 0.0), cut: w.shop.wounded(*k, now) }));
            }
        }
        let late = self.wars.get(room).map_or(1.0, |w| draft_bot::late(w.levels.secs(now)));
        let gaps = self.wars.get(room).map_or([0.0; 2], War::gaps);
        for p in self.players.values_mut().filter(|p| p.s.r == room) {
            let (mend, chill, cold, cover) = (p.mend, p.chill, p.cold, p.cover);
            let own = p.bot.is_some();
            let Some(b) = p.bot.as_mut().or(p.stand.as_mut()) else { continue };
            let fight = fight && !b.asleep;
            b.late = gaps[usize::from(side_of(p.k).min(1))] >= 0.3;
            let (bag, gifts) = bags.get(&p.k).copied().unwrap_or_default();
            if own {
                p.at = now;
            }
            let told = draft_bot::Told { hurt: p.hurt, slow: p.slow, push: p.push, shurt: p.shurt, cat: ties.iter().any(|t| *t == (p.k, true)), pin: ties.iter().any(|t| *t == (p.k, false)), mend, chill, cold, cover };
            let there: Vec<draft_bot::Body> = people.iter().chain(&wild).copied().collect();
            let were = p.s.sh.clone();
            let out = b.step(&mut p.s, &draft_bot::Scene { k: p.k, side: side_of(p.k), all: &there, dark: &dark, towers, aims, sides, fight, beasts: &beasts, plus: plus(p.k), ranks: ranks.get(&p.k).copied(), bag, gifts, late, ape: apes[usize::from(side_of(p.k).min(1))] }, &told, now);
            dark_beaten.extend(beaten_shades(&were, &p.s.sh, &mut p.dark, now));
            did.push((p.k, out));
        }
        self.dark_gold(room, &dark_beaten);
        let who: HashMap<u32, String> = self.players.values().filter(|p| p.s.r == room).map(|p| (p.k, p.s.c.clone())).collect();
        let state: HashMap<u32, (f64, u8)> = self.players.values().filter(|p| p.s.r == room).map(|p| (p.k, (p.s.h.unwrap_or(100.0), p.s.bf))).collect();
        for (k, mut out) in did {
            if let Some(way) = out.charm {
                self.charm(k, room, way, now);
            }
            // each blow, with what both of them carry
            let (mut back, mut mend, mut cold) = (0.0, 0.0, Vec::new());
            if let Some(w) = self.wars.get_mut(room) {
                let mine = names.iter().find(|n| n.0 == k).map_or("", |n| n.1.as_str());
                for (q, d, kind) in &mut out.hits {
                    match q {
                        draft_bot::Ref::P(q) if !draft_creep::is(*q) && !draft_ape::is(*q) && foes(k, *q) => {
                            let on = state.get(&k).map_or(0, |s| s.1);
                            let (hp, theirs) = state.get(q).copied().unwrap_or((100.0, 0));
                            let his = who.get(q).map_or("", String::as_str);
                            let b = w.shop.blow(Pair { by: k, mine, who: *q, his, plus: draft_bot::hardy(plus(*q)) }, *d, *kind, hp, on, theirs, now);
                            *d = b.hurt;
                            (back, mend) = (back + b.back, mend + b.mend);
                            if b.back > 0.0 {
                                w.hurt(*q, k, b.back, now);
                            }
                            if b.slow.0 > 0.0 {
                                cold.push((*q, b.slow));
                            }
                        }
                        _ => *d *= w.shop.harder(k, mine, *kind) * w.shop.lucky(k, mine, *kind).unwrap_or(1.0),
                    }
                }
                for (_, d) in &mut out.base {
                    *d *= w.shop.harder(k, mine, BASIC);
                }
            }
            if let Some(p) = self.players.values_mut().find(|p| p.k == k).filter(|_| back + mend > 0.0) {
                (p.hurt, p.mend) = (p.hurt + back, p.mend + mend);
            }
            // (whatever it meant to do: never to its own side, but for Yuna's angel)
            let mut to = |q: u32, own: bool, f: &mut dyn FnMut(&mut Player)| if foes(k, q) != own { self.players.values_mut().find(|p| p.k == q && p.s.r == room).map(f); };
            for (q, d, _) in &out.hits {
                match q {
                    draft_bot::Ref::P(q) => to(*q, false, &mut |p| p.hurt += d),
                    draft_bot::Ref::S(q, i) => to(*q, false, &mut |p| {
                        p.shurt[usize::from(*i).min(SHADES - 1)] += d;
                        p.dark[usize::from(*i).min(SHADES - 1)] = Some((k, now));
                    }),
                }
            }
            for q in &out.slow {
                to(*q, false, &mut |p| p.slow = p.slow.wrapping_add(1));
            }
            for (q, c) in &cold {
                to(*q, false, &mut |p| (p.chill, p.cold) = (p.chill.wrapping_add(1), *c));
            }
            for (q, x, y) in &out.push {
                to(*q, false, &mut |p| p.push = (p.push.0.wrapping_add(1), *x, *y));
            }
            for (q, after, f) in &out.fates {
                to(*q, matches!(f, draft_bot::Fate::Mend(..)), &mut |p| if let Some(b) = p.mind_mut() { b.fate(*after, *f) });
            }
            if let (Some(w), Some(o)) = (self.wars.get_mut(room), all.iter().find(|o| o.k == k)) {
                for (q, d, _) in &out.hits {
                    if let draft_bot::Ref::P(q) = q {
                        if draft_creep::is(*q) {
                            w.strike_creep(o, *q, *d);
                        } else if draft_ape::is(*q) {
                            w.strike_ape(o, *d);
                        } else if foes(k, *q) {
                            w.hurt(k, *q, *d, now);
                        }
                    }
                }
                for q in out.slow.iter().chain(cold.iter().map(|c| &c.0)).chain(out.push.iter().map(|x| &x.0)).filter(|q| !draft_creep::is(**q)) {
                    w.aid(k, *q, 0.0, now);
                }
                if let Some(a) = w.ape.as_mut().filter(|_| out.fates.iter().any(|f| draft_ape::is(f.0) && matches!(f.2, draft_bot::Fate::Hold(_) | draft_bot::Fate::Haul(..)))) {
                    a.held(k);
                }
                for (q, after, f) in &out.fates {
                    w.aid(k, *q, after + f.lasts(), now);
                }
                for q in &out.slow {
                    w.creeps.slow(o.side, *q);
                }
                for (q, x, y) in &out.push {
                    w.creeps.push(o.side, *q, *x, *y);
                }
                for (part, d) in &out.base {
                    w.strike(o, *part, *d, now);
                }
            }
        }
    }
    /// `me` uses the charm on their boots (the owner, 18 Dec 2026, "Shop: 1"), if it is ready: what it does to the others. What it does to `me` (gold, wind, the shield, the dash) is their own game's, or the AI's. `way`: where they dash.
    fn charm(&mut self, me: u32, room: &str, way: (f64, f64), now: Instant) {
        let Some(at) = self.players.values().find(|p| p.k == me && p.s.r == room).map(|p| (p.s.x, p.s.y)) else { return };
        let (safe, side) = (self.safe(me, room), self.team(room, me));
        let Some(w) = self.wars.get_mut(room).filter(|w| w.won.is_none()) else { return };
        let Some(id) = w.shop.charm_use(me, now) else { return };
        let (n, metre) = (|what: &str| crate::draft_shop::fx(id, what), 1.0 / 1.36);
        let up = |p: &Player| p.k != me && p.s.r == room && !p.s.c.is_empty() && p.s.h.unwrap_or(100.0) > 0.0;
        let far = |x: f64, y: f64| (x - at.0).hypot(y - at.1);
        let one = One { k: me, side, x: at.0, y: at.1, alive: true };
        match id {
            "repel" | "frostnova" => {
                let near = n("near") * metre;
                for p in self.players.values_mut().filter(|p| up(p) && !safe.contains(&p.k) && far(p.s.x, p.s.y) <= near && p.s.bf & crate::draft_shop::GOLDEN == 0) {
                    if id == "repel" {
                        let d = far(p.s.x, p.s.y).max(0.01);
                        let go = n("push") * metre;
                        p.push = (p.push.0.wrapping_add(1), (p.s.x - at.0) / d * go, (p.s.y - at.1) / d * go);
                    } else {
                        (p.chill, p.cold) = (p.chill.wrapping_add(1), (n("slow"), n("secs")));
                    }
                    w.aid(me, p.k, n("secs"), now);
                }
                let wild: Vec<(u32, f64, f64)> = w.creeps.bodies().filter(|c| c.1 != side && far(c.2, c.3) <= near).map(|c| (c.0, c.2, c.3)).collect();
                for (k, x, y) in wild {
                    if id == "repel" {
                        let d = far(x, y).max(0.01);
                        w.creeps.push(side, k, (x - at.0) / d * n("push") * metre, (y - at.1) / d * n("push") * metre);
                    } else {
                        w.creeps.slow(side, k);
                    }
                }
            }
            "link" => {
                let much = (n("shield") + n("more") * (f64::from(w.levels.level(me)) - 1.0)) * w.shop.kinder(me);
                let mate = self.players.values_mut().filter(|p| up(p) && safe.contains(&p.k) && far(p.s.x, p.s.y) <= n("far") * metre).min_by(|a, b| far(a.s.x, a.s.y).total_cmp(&far(b.s.x, b.s.y)));
                if let Some(p) = mate {
                    p.cover = (p.cover.0.wrapping_add(1), much, n("secs"));
                    w.aid(me, p.k, n("secs"), now);
                }
                // (an AI's own half of it; a person's game has put it on already)
                if let Some(p) = self.players.values_mut().find(|p| p.k == me && p.mind().is_some()) {
                    p.cover = (p.cover.0.wrapping_add(1), much, n("secs"));
                }
            }
            "rush" => {
                let l = way.0.hypot(way.1);
                if l < 0.01 || !l.is_finite() {
                    return;
                }
                let (dir, long) = ((way.0 / l, way.1 / l), n("far") * metre);
                // (whoever stands within a square of the way)
                let passed = |x: f64, y: f64| {
                    let t = ((x - at.0) * dir.0 + (y - at.1) * dir.1).clamp(0.0, long);
                    (x - at.0 - dir.0 * t).hypot(y - at.1 - dir.1 * t) <= 1.0
                };
                for p in self.players.values_mut().filter(|p| up(p) && !safe.contains(&p.k) && passed(p.s.x, p.s.y) && p.s.bf & crate::draft_shop::GOLDEN == 0) {
                    let d = n("hit") * crate::draft_shop::Shop::through(w.shop.stats(p.k).mdef);
                    p.hurt += d;
                    w.hurt(me, p.k, d, now);
                }
                let wild: Vec<u32> = w.creeps.bodies().filter(|c| c.1 != side && passed(c.2, c.3)).map(|c| c.0).collect();
                for k in wild {
                    w.strike_creep(&one, k, n("hit"));
                }
            }
            _ => {}
        }
    }
    /// What a person's power does to the AI players besides the harm: their own games do this to people as they see it (static/draft-3d.js), an AI has none.
    /// Yuna's string pulls and her angel slows or heals; Kairi's big balls stun whoever they hit.
    fn fates(&mut self, me: u32, room: &str, fresh: bool, hits: &[(u32, f64)], safe: &[u32]) {
        use draft_bot::Fate;
        let Some(p) = self.players.values().find(|p| p.k == me) else { return };
        let (c, emo, at) = (p.s.c.clone(), p.s.emo.clone(), (p.s.x, p.s.y));
        let mut to = |q: u32, own: bool, f: &mut dyn FnMut(&mut Brain, f64)| {
            if q == me || safe.contains(&q) != own {
                return;
            }
            if let Some(p) = self.players.values_mut().find(|p| p.k == q && p.s.r == room) {
                let far = (p.s.x - at.0).hypot(p.s.y - at.1);
                if let Some(b) = p.mind_mut().filter(|_| far < 40.0) {
                    f(b, far);
                }
            }
        };
        if c == "ray" && emo.starts_with("attack_orb") {
            let stun = crate::draft_tune::within("c.ray.stun", 0.5, 0.0, 60.0);
            for (q, _) in hits {
                to(*q, false, &mut |b, _| b.fate(0.0, Fate::Hold(stun)));
            }
        }
        let more = self.wars.get(room).and_then(|w| w.shop.ranks.get(&me)).map_or(1.0, |r| crate::draft_kits::grown(2, *r));
        let whom = |s: &str| emo.strip_prefix(s).and_then(|n| u32::from_str_radix(n, 36).ok());
        if c != "yuna" || !fresh {
            return;
        }
        let secs = crate::draft_tune::within("c.yuna.secs", 5.0, 0.0, 60.0);
        if let Some(q) = whom("attack_string_s_") {
            to(q, false, &mut |b, far| if far < 24.0 {
                b.fate(0.6, Fate::Hold(1.3));
                b.fate(1.0, Fate::Haul(at.0, at.1));
            });
        } else if let Some(q) = whom("attack_power_s_") {
            let left = 1.0 - crate::draft_tune::within("c.yuna.slow", 80.0, 0.0, 100.0) / 100.0;
            to(q, false, &mut |b, far| b.fate(1.52 + 0.025 * far, Fate::Drag(secs, left)));
        } else if let Some(q) = whom("attack_power_h_") {
            to(q, true, &mut |b, far| b.fate(1.52 + 0.025 * far, Fate::Mend(secs, more)));
        }
    }
    /// Whom `me` has just slowed, pulled, thrown back or healed (Yuna's string and her angel): that counts as help when somebody falls (src/draft_war.rs).
    fn aids(&mut self, me: u32, room: &str, fresh: bool, whom: &[u32], now: Instant) {
        let Some(p) = self.players.values().find(|p| p.k == me) else { return };
        let (yuna, emo) = (p.s.c == "yuna" && fresh, p.s.emo.clone());
        let Some(w) = self.wars.get_mut(room) else { return };
        for k in whom {
            w.aid(me, *k, 0.0, now);
        }
        if !yuna {
            return;
        }
        let k = |s: &str| emo.strip_prefix(s).and_then(|n| u32::from_str_radix(n, 36).ok());
        if let Some(q) = k("attack_string_s_") {
            w.aid(me, q, 2.0, now);
        } else if let Some(q) = k("attack_power_s_").or_else(|| k("attack_power_h_")) {
            w.aid(me, q, 1.5 + crate::draft_tune::within("c.yuna.secs", 5.0, 0.0, 60.0), now);
        }
    }
    /// One tap, and one's own side knows (src/draft_war.rs): where whoever says it stands, or the place they mean. The AI players of that side follow it for a while (src/draft_bot.rs).
    fn signal(&mut self, id: &str, s: &Live, a: &Act, now: Instant) {
        let Some(p) = self.players.get(id).filter(|p| p.s.r == s.r) else { return };
        let (k, room, side) = (p.k, p.s.r.clone(), self.team(&p.s.r, p.k));
        let num = |v: f64, lo: f64, hi: f64, own: f64| if v.is_finite() && v != 0.0 { v.clamp(lo, hi) } else { own };
        let at = (num(a.x, EDGE.0, EDGE.1, s.x), num(a.y, EDGE_Y.0, EDGE_Y.1, s.y));
        if match_room(&room).and_then(|n| self.matches.get(&n)).is_some_and(|m| m.phase(now).is_some()) {
            return;
        }
        if !self.wars.get_mut(&room).is_some_and(|w| w.signal(k, side, a.t, at, now)) {
            return;
        }
        let secs = crate::draft_tune::within("rule.signalbot", 10.0, 0.0, 120.0);
        if let Some(p) = self.wars.get_mut(&room).and_then(|w| w.ape.as_mut()).filter(|_| a.t == 3) {
            p.ask(side, at, secs);
        }
        let own: Vec<u32> = self.players.values().filter(|p| p.mind().is_some() && p.s.r == room && self.team(&room, p.k) == side).map(|p| p.k).collect();
        for p in self.players.values_mut().filter(|p| own.contains(&p.k)) {
            if let Some(b) = p.mind_mut() {
                b.signal(a.t, at, secs);
            }
        }
    }
    /// Those on the same side as `k` in the battle `room`, themselves too (nobody, where there are no sides).
    fn safe(&self, k: u32, room: &str) -> Vec<u32> {
        if room != "field" {
            // (nobody is hurt in the lobby)
            return if match_room(room).is_some() { self.side_of(k) } else { self.players.values().map(|p| p.k).collect() };
        }
        let mine = self.team(room, k);
        self.players.values().filter(|p| p.camp == Some(mine)).map(|p| p.k).collect()
    }
    /// Those on the same side as `k` in their match, themselves too (nobody, where there are no sides).
    fn side_of(&self, k: u32) -> Vec<u32> {
        let Some(m) = self.match_of(k).and_then(|n| self.matches.get(&n)).filter(|m| m.began && kind(&m.mode).is_some_and(|x| x.0 > 0)) else { return Vec::new() };
        let t = m.mem.iter().find(|x| x.0 == k).map_or(0, |x| x.1);
        m.mem.iter().filter(|x| x.1 == t).map(|x| x.0).collect()
    }
    /// Which side somebody is on in the battle `room`.
    fn team(&self, room: &str, k: u32) -> u8 {
        if room == "field" {
            return self.players.values().find(|p| p.k == k).and_then(|p| p.camp).unwrap_or(0);
        }
        match_room(room).and_then(|n| self.matches.get(&n)).and_then(|m| m.mem.iter().find(|x| x.0 == k)).map_or(0, |x| x.1)
    }
    /// The battle goes on a moment: what `me` did to the enemy's base and to others, what the bases' powers do, who has fallen. Gives what the page is told of it.
    fn war(&mut self, me: u32, room: &str, struck: &[(u8, f64)], beaten: u32, wild: crate::draft_titan::Told, hurt: &[(u32, f64)], creeps: &Struck, now: Instant) -> Option<Value> {
        if room == "lobby" || room == "training" {
            return None;
        }
        let rooms: std::collections::HashSet<&String> = self.players.values().map(|p| &p.s.r).collect();
        self.wars.retain(|r, _| rooms.contains(r));
        // (those whose own game is there and plays: not the AI players, nor whoever an AI stands in for)
        let here: std::collections::HashSet<u32> = self.players.values().filter(|p| p.s.r == room && p.mind().is_none() && p.here(now)).map(|p| p.k).collect();
        let casual = room == "field";
        let loading = match_room(room).and_then(|n| self.matches.get(&n)).is_some_and(|m| m.phase(now).is_some());
        let sides = casual || match_room(room).and_then(|n| self.matches.get(&n)).and_then(|m| kind(&m.mode)).is_some_and(|k| k.0 > 0);
        let mut all: Vec<One> = self.players.values().filter(|p| p.s.r == room && p.heard(now)).map(|p| One { k: p.k, side: self.team(room, p.k), x: p.s.x, y: p.s.y, alive: p.s.h.unwrap_or(100.0) > 0.0 }).collect();
        all.sort_by_key(|o| o.k);
        let side: HashMap<u32, u8> = self.players.values().filter(|p| p.s.r == room).map(|p| (p.k, self.team(room, p.k))).collect();
        let side = |p: &Player| side.get(&p.k).copied().unwrap_or(0);
        let shades = self.players.values().filter(|p| p.s.r == room && p.heard(now)).flat_map(|p| p.s.sh.iter().filter(|h| h.6 > 0.0).map(|h| (p.k, h.0, side(p), h.1, h.2))).collect();
        let mine = self.players.values().find(|p| p.k == me).map_or(String::new(), |p| p.s.c.clone());
        let w = self.wars.entry(room.to_string()).or_insert_with(|| War::new(0, sides));
        let round = w.round;
        // a battle everybody has left is over: whoever comes next begins a new one, with its own clock, levels and titans
        // (unless it is somebody who was in it and has only been away: it has waited for them)
        if casual && now.saturating_duration_since(w.heard) > GONE && !w.had(me) {
            *w = War::new(w.round.wrapping_add(1), sides);
        }
        w.heard = now;
        w.darken(shades);
        // (behind the loading screen nobody does anything yet)
        let open = !loading;
        for (k, d) in hurt.iter().filter(|_| open) {
            w.hurt(me, *k, *d, now);
        }
        if let Some(o) = all.iter().find(|o| o.k == me).filter(|_| open) {
            for (part, d) in struck {
                w.strike(o, *part, *d, now);
            }
            for (k, d, kind) in &creeps.hits {
                let d = d * w.shop.harder(me, &mine, *kind) * w.shop.lucky(me, &mine, *kind).unwrap_or(1.0);
                if draft_ape::is(*k) {
                    w.strike_ape(o, d);
                } else {
                    w.strike_creep(o, *k, d);
                }
            }
            if let Some(a) = w.ape.as_mut().filter(|_| creeps.held > 0) {
                a.held(me);
            }
            for k in &creeps.slow {
                w.creeps.slow(o.side, *k);
            }
            for (k, x, y) in &creeps.push {
                w.creeps.push(o.side, *k, *x, *y);
            }
            if beaten > 0 {
                w.beat(o, beaten, 0, now);
            }
            // (the titans are in every battle: the owner, 13 Dec 2026, in the Custom match too)
            if w.won.is_none() {
                let n = w.titans.take(o, wild, w.levels.secs(now), now);
                if n > 0 {
                    w.beat(o, n, n, now);
                }
            }
        }
        let mut blows = if open { w.step(&all, casual, now) } else { Vec::new() };
        if open && sides {
            blows.extend(w.creeps(&all, now));
        }
        // (his blows on people are for their own games to judge, as they show him; on those an AI plays, here)
        let air: HashMap<u32, f64> = self.players.values().filter(|p| p.s.r == room).map(|p| (p.k, p.s.z)).collect();
        let clawed: Vec<draft_ape::Hit> = if open { w.apes(&all, &|k| air.get(&k).copied().unwrap_or(0.0), now).into_iter().filter(|h| !here.contains(&h.k)).map(|h| draft_ape::Hit { d: h.d * crate::draft_shop::Shop::through(w.shop.stats(h.k).def) * w.shop.less(h.k), ..h }).collect() } else { Vec::new() };
        if let Some(n) = match_room(room).filter(|_| open && sides) {
            let team = |t: u8| self.matches.get(&n).map(|m| m.mem.iter().filter(|x| x.1 == t).map(|x| x.0).collect::<Vec<_>>()).unwrap_or_default();
            let both = [team(0), team(1)];
            let present = |k: &u32| here.contains(k);
            w.there([both[0].len(), both[1].len()], now);
            for (t, l) in both.iter().enumerate() {
                // (an AI player has no say in giving up)
                let l: Vec<u32> = l.iter().copied().filter(|k| !draft_bot::is(*k) && present(k)).collect();
                w.polls.secs = w.levels.secs(now);
                if w.won.is_none() && w.polls.step(t as u8, &l, now) {
                    w.give(t as u8, "gave", now);
                }
            }
        }
        // the casual game begins again: the teams are made even, whoever came last goes over
        if casual && w.round != round {
            loop {
                let n = |t: u8| all.iter().filter(|o| o.side == t && !draft_bot::is(o.k)).count();
                let big = u8::from(n(1) > n(0));
                if n(big) < n(1 - big) + 2 {
                    break;
                }
                let Some(o) = all.iter_mut().rev().find(|o| o.side == big && !draft_bot::is(o.k)) else { break };
                o.side = 1 - big;
                if let Some(p) = self.players.values_mut().find(|p| p.k == o.k) {
                    p.camp = Some(o.side);
                }
            }
            for b in self.players.values_mut().filter(|p| p.s.r == room).filter_map(|p| p.mind_mut()) {
                b.again();
            }
        }
        let mut told = w.told();
        // (a blow on somebody's shadow is told to whoever it belongs to)
        let blows: Vec<(u32, f64, Option<u8>)> = blows.into_iter().filter_map(|(k, d)| if crate::draft_war::is_shade(k) { w.shades.get((k - crate::draft_war::SHADE) as usize).map(|s| (s.by, d, Some(s.i))) } else { Some((k, d, None)) }).collect();
        if open {
            // (somebody's own game moves each titan: never an AI player's, who has none)
            let people: Vec<One> = all.iter().filter(|o| here.contains(&o.k)).cloned().collect();
            w.titans.step(&people, w.levels.secs(now), now);
        }
        told["ti"] = w.titans.told(me, now);
        told["cr"] = w.creeps.told();
        told["shop"] = w.shop.told(all.iter().map(|o| o.k), me, now);
        let count = |k: u32| w.counts.get(&k).copied().unwrap_or_default();
        // (whoever is away for now is still one of them: the last number says so)
        let mut in_it: Vec<(&Player, u8, u8)> = self.players.values().filter(|p| p.s.r == room).map(|p| (p, all.iter().find(|o| o.k == p.k).map_or_else(|| side(p), |o| o.side), u8::from(p.bot.is_none() && !here.contains(&p.k)))).collect();
        in_it.sort_by_key(|x| x.0.k);
        let kd: Vec<Value> = in_it.iter().map(|(p, t, off)| { let c = count(p.k); json!([p.k, p.name, p.s.c, t, c.kills, c.deaths, c.assists, c.dealt.round(), off]) }).collect();
        told["kd"] = json!(kd);
        // (the owner, 15 Dec 2026: "at the top is the game time") how many seconds this battle has gone on
        told["s"] = json!(w.levels.secs(now));
        told["lv"] = w.levels.told(all.iter().map(|o| o.k), me, now);
        if let Some((n, t)) = match_room(room).filter(|_| sides).and_then(|n| self.matches.get(&n)).and_then(|m| m.mem.iter().find(|x| x.0 == me).map(|x| (m, x.1))) {
            told["sur"] = w.polls.told(t, &n.mem.iter().filter(|x| x.1 == t && !draft_bot::is(x.0) && here.contains(&x.0)).map(|x| x.0).collect::<Vec<_>>(), now);
        }
        let mine = all.iter().find(|o| o.k == me).map_or(0, |o| o.side);
        told["side"] = json!(mine);
        told["sg"] = w.signals(mine, now);
        for h in clawed {
            if let Some(q) = self.players.values_mut().find(|q| q.k == h.k && q.s.bf & crate::draft_shop::GOLDEN == 0) {
                q.hurt += h.d;
                if h.slow.0 > 0.0 {
                    (q.chill, q.cold) = (q.chill.wrapping_add(1), h.slow);
                }
                if h.push.0.hypot(h.push.1) > 0.0 {
                    q.push = (q.push.0.wrapping_add(1), h.push.0, h.push.1);
                }
            }
        }
        for (k, d, dark) in blows {
            if let Some(q) = self.players.values_mut().find(|q| q.k == k) {
                if let Some(i) = dark {
                    q.shurt[usize::from(i).min(SHADES - 1)] += d;
                    continue;
                }
                q.hurt += d;
            }
        }
        Some(told)
    }
    /// Here already, and looked up lately?
    fn known(&self, id: &str, now: Instant) -> bool {
        self.players.get(id).is_some_and(|p| p.bot.is_none() && now.saturating_duration_since(p.checked) < CHECK)
    }
    /// Looked up again: still the same person. False if this secret isn't theirs or isn't here any more.
    fn recheck(&mut self, id: &str, who: Option<i64>, now: Instant) -> bool {
        match self.players.get_mut(id) {
            Some(p) if p.bot.is_none() && p.who == who => {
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
        if self.players.values().filter(|p| p.bot.is_none() && (p.here(now) || !self.battling(p))).count() >= MOST {
            return false;
        }
        self.last = self.last.wrapping_add(1);
        self.players.insert(id, Player { k: self.last, who, name, pic, at: now, checked: now, hurt: 0.0, shurt: [0.0; SHADES], dark: [None; SHADES], slow: 0, push: (0, 0.0, 0.0), mend: 0.0, chill: 0, cold: (0.0, 0.0), cover: (0, 0.0, 0.0), crits: (0, 0), spoke: None, camp: None, bot: None, away: false, stand: None, last: now, fell: None, s: Live::default() });
        true
    }
    /// Gold for whoever beat a shadow.
    fn dark_gold(&mut self, room: &str, by: &[u32]) {
        if let Some(w) = self.wars.get_mut(room).filter(|w| w.won.is_none()) {
            for k in by {
                w.shop.shadow(*k);
            }
        }
    }
    /// Takes one game's news and gives it everybody else's. A page that has opened again, or has been out of sight, is first told which battle it has a place in (`back`); until it is there, that place stays as it was left.
    fn tick(&mut self, id: &str, s: Live, now: Instant) -> Option<Value> {
        self.tidy(now);
        let p = self.players.get(id).filter(|p| p.bot.is_none())?;
        let room = p.s.r.clone();
        if !(p.away && s.r == "lobby" && room != "lobby" && room != "training" && self.battling(p)) {
            return self.mine(id, s, now);
        }
        let (left, camp) = (p.s.clone(), p.camp);
        let mut out = self.turn(id, s, now);
        let p = self.players.get_mut(id)?;
        if let Some(o) = out.as_mut() {
            o["back"] = json!({ "r": room, "c": left.c });
        }
        (p.s, p.camp, p.away) = (left, camp, true);
        out
    }
    /// Who plays this character, its own player or the AI that stands in? What an idle page says about it counts for nothing (it is told that an AI plays: `ai`), until somebody touches it again (`take`): then it has
    /// the character back as it stands now (`mine`).
    fn mine(&mut self, id: &str, mut s: Live, now: Instant) -> Option<Value> {
        let p = self.players.get_mut(id)?;
        let same = p.s.r == s.r && s.r != "lobby";
        if !same {
            (p.stand, p.fell) = (None, None);
        }
        let (held, was) = (p.stand.is_some(), p.away);
        p.away = false;
        if !held && !(s.take && same && was) {
            p.last = now.checked_sub(Duration::from_secs_f64(if s.idle.is_finite() { s.idle.clamp(0.0, 86_400.0) } else { 0.0 })).unwrap_or(now);
            p.fell = if s.h == Some(0.0) { p.fell.or(Some(now)) } else { None };
            return self.turn(id, s, now);
        }
        // (the AI has only minded it while nothing was heard of them for a moment: it is theirs at once)
        let take = s.take || p.stand.as_ref().is_some_and(|b| b.asleep) && idle().is_some_and(|i| s.idle < i.as_secs_f64());
        let mut keep = p.s.clone();
        (keep.say, keep.seen, keep.want, keep.act) = (std::mem::take(&mut s.say), s.seen, s.want, s.act.take());
        let mut got = Value::Null;
        if take {
            let (cd, taken, fell) = p.stand.as_ref().map_or((s.cd, p.hurt, p.fell), |b| (b.waits(), b.hurt_so_far(), b.fallen()));
            (p.stand, p.last, p.fell) = (None, now, fell);
            keep.sh.clear();
            keep.ct = 0;
            got = json!({ "x": keep.x, "y": keep.y, "f": keep.f, "h": keep.h, "mp": keep.mp, "cd": cd, "hurt": taken, "down": fell.map(|t| now.saturating_duration_since(t).as_millis() as u64) });
        }
        let mut out = self.turn(id, keep, now);
        if let Some(o) = out.as_mut() {
            if take {
                o["mine"] = got;
            } else {
                o["ai"] = json!(if self.players.get(id).and_then(|p| p.stand.as_ref()).is_some_and(|b| b.asleep) { 1 } else { 2 });
            }
        }
        out
    }
    fn turn(&mut self, id: &str, mut s: Live, now: Instant) -> Option<Value> {
        let began = self.began;
        let ms = |t: Instant| t.saturating_duration_since(began).as_millis() as u64;
        let t = ms(now);
        let k = self.players.get(id).filter(|p| p.bot.is_none())?.k;
        if let Some(a) = s.act.take() {
            match a.what.as_str() {
                "buy" | "sell" => {
                    if let Some(w) = self.wars.get_mut(&s.r).filter(|w| w.won.is_none()) {
                        if a.what == "buy" {
                            w.shop.buy(k, a.n as usize);
                        } else {
                            w.shop.sell(k, a.n as usize);
                        }
                    }
                }
                // (one of their attacks upgraded: which, and to what)
                "up" => {
                    if let Some(w) = self.wars.get_mut(&s.r).filter(|w| w.won.is_none()) {
                        w.levels.raise(k, a.n as usize, a.t);
                        w.shop.ranks = w.levels.ranks();
                    }
                }
                "undo" => {
                    if let Some(w) = self.wars.get_mut(&s.r).filter(|w| w.won.is_none()) {
                        w.shop.undo(k, now);
                    }
                }
                "charm" if s.h.unwrap_or(100.0) > 0.0 => self.charm(k, &s.r, (a.x, a.y), now),
                "signal" => self.signal(id, &s, &a, now),
                _ => self.act(k, &a, now),
            }
        }
        // a match's battle is for those in it, once it has begun
        if match_room(&s.r).is_some_and(|n| !self.matches.get(&n).is_some_and(|m| m.began && m.has(k))) {
            s.r = "lobby".into();
        }
        self.camp(id, &s.r);
        self.bots(&s.r, now);
        let safe = self.safe(k, &s.r);
        // (the owner, 14 Dec 2026: no attack goes for somebody of the same team) whom her cat or his swords hold is told to everybody, and holds them in their own game: never one of their own
        if u32::try_from(s.ct).is_ok_and(|c| safe.contains(&c)) {
            s.ct = 0;
        }
        let p = self.players.get_mut(id)?;
        // (an AI has their character: where it has just gone to stands, not where it was when their page asked)
        if p.stand.is_some() {
            s = Live { r: s.r, say: s.say, seen: s.seen, want: s.want, ..p.s.clone() };
        }
        let kinds = std::mem::take(&mut s.hk);
        let (hits, slowed, thrown) = (std::mem::take(&mut s.hits), std::mem::take(&mut s.slow), std::mem::take(&mut s.push));
        // (what is for the creeps goes to them: src/draft_creep.rs)
        let (wild_hits, hits): (Vec<_>, Vec<_>) = hits.into_iter().enumerate().map(|(i, x)| (x.0, x.1, kinds.get(i).copied().unwrap_or(0))).partition(|x: &(u32, f64, u8)| draft_creep::is(x.0) || draft_ape::is(x.0));
        let (wild_slow, slowed): (Vec<_>, Vec<_>) = slowed.into_iter().partition(|k: &u32| draft_creep::is(*k));
        let (wild_push, thrown): (Vec<_>, Vec<_>) = thrown.into_iter().partition(|x: &(u32, f64, f64)| draft_creep::is(x.0));
        let creeps = Struck { hits: wild_hits, slow: wild_slow, push: wild_push, held: std::mem::take(&mut s.ah) };
        let shits = std::mem::take(&mut s.shits);
        let (struck, beaten) = (std::mem::take(&mut s.bh), std::mem::take(&mut s.nk));
        let wild = crate::draft_titan::Told { blows: std::mem::take(&mut s.tt), seen: std::mem::take(&mut s.ts), claims: std::mem::take(&mut s.tc), gives: std::mem::take(&mut s.tg) };
        let clawed = std::mem::take(&mut s.th);
        let (said, seen, p_want) = (std::mem::take(&mut s.say), s.seen, s.want);
        p.at = now;
        let fresh = p.s.g != s.g;
        let dark = beaten_shades(&p.s.sh, &s.sh, &mut p.dark, now);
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
        let (mut met, mut chilled) = (Vec::new(), Vec::new());
        let (on, mut back, mut mend) = (self.players.get(id).map_or(0, |p| p.s.bf), 0.0, 0.0);
        let as_whom = self.players.get(id).map_or(String::new(), |p| p.s.c.clone());
        let mut lucky = None;
        for (k, d, kind) in hits {
            if let Some(q) = self.players.values_mut().find(|q| q.k == k && k != me && q.s.r == room && !safe.contains(&k)) {
                let mut b = crate::draft_shop::Blow { hurt: d, ..Default::default() };
                if let Some(w) = self.wars.get_mut(&room).filter(|_| room != "training") {
                    let plus = draft_bot::hardy(f64::from(w.levels.level(k)) - 4.0);
                    b = w.shop.blow(Pair { by: me, mine: &as_whom, who: k, his: &q.s.c, plus }, d, kind, q.s.h.unwrap_or(100.0), on, q.s.bf, now);
                    if b.back > 0.0 {
                        w.hurt(k, me, b.back, now);
                    }
                }
                q.hurt += b.hurt;
                if b.slow.0 > 0.0 {
                    (q.chill, q.cold) = (q.chill.wrapping_add(1), b.slow);
                    chilled.push(k);
                }
                if b.crit {
                    lucky = Some(k);
                }
                (back, mend) = (back + b.back, mend + b.mend);
                met.push((k, b.hurt));
            }
        }
        if let Some(p) = self.players.get_mut(id) {
            (p.hurt, p.mend) = (p.hurt + back, p.mend + mend);
            if let Some(k) = lucky {
                p.crits = (p.crits.0.wrapping_add(1), k);
            }
        }
        for (k, i, d) in shits {
            if let Some(q) = self.players.values_mut().find(|q| q.k == k && k != me && q.s.r == room && !safe.contains(&k)) {
                q.shurt[usize::from(i)] += d;
                q.dark[usize::from(i)] = Some((me, now));
            }
        }
        // (a titan's blow is nobody's: it counts for no player and gives no kill)
        for (k, d) in clawed {
            let less = self.wars.get(&room).map_or(1.0, |w| w.shop.less(k));
            if let Some(q) = self.players.values_mut().find(|q| q.k == k && k != me && q.s.r == room && q.mind().is_some()) {
                q.hurt += d * less;
            }
        }
        let helped: Vec<u32> = slowed.iter().copied().chain(chilled).chain(thrown.iter().map(|x| x.0)).collect();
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
        self.fates(me, &room, fresh, &met, &safe);
        self.aids(me, &room, fresh, &helped, now);
        let war = self.war(me, &room, &struck, beaten, wild, &met, &creeps, now);
        self.dark_gold(&room, &dark);
        let (hurt, mend, chill, cold, crits, cover) = self.players.get(id).map_or((0.0, 0.0, 0, (0.0, 0.0), (0, 0), (0, 0.0, 0.0)), |p| (p.hurt, p.mend, p.chill, p.cold, p.crits, p.cover));
        // (an AI player waiting in a Custom window stands nowhere in the lobby: every page there would load its whole character for nothing)
        let mut others: Vec<&Player> = self.players.values().filter(|p| (p.k != me || p.stand.is_some()) && (p.bot.is_none() || room != "lobby") && !p.s.c.is_empty() && p.s.r == room && room != "training" && p.heard(now)).collect();
        others.sort_by_key(|p| p.k);
        let people: Vec<Value> =
            others.iter().map(|p| json!({ "k": p.k, "ai": p.mind().is_some(), "n": p.name, "c": p.s.c, "x": p.s.x, "y": p.s.y, "z": p.s.z, "f": p.s.f, "m": p.s.m, "w": p.s.w, "g": p.s.g, "emo": p.s.emo, "h": p.s.h, "mp": p.s.mp, "bf": p.s.bf, "sl": p.slow, "ct": p.s.ct, "sh": p.s.sh, "t": ms(p.mind().and_then(Brain::moved_at).unwrap_or(p.at)) })).collect();
        let chat: Vec<Value> = self.chat.iter().filter(|c| c.0 > seen || seen > self.lines).map(|c| json!({ "i": c.0, "k": c.1, "n": c.2, "t": c.3 })).collect();
        let of = |k: u32| self.players.values().find(|p| p.k == k);
        let game = self.match_of(me).and_then(|n| self.matches.get(&n).map(|m| (n, m))).map(|(n, m)| {
            let mem: Vec<Value> = m.mem.iter().filter_map(|x| of(x.0).map(|p| json!({ "k": p.k, "n": p.name, "c": p.s.c, "t": x.1, "ai": p.bot.is_some() }))).collect();
            json!({ "n": n, "mode": m.mode, "host": m.host, "began": m.began, "ready": m.ready(), "mem": mem, "inv": m.inv, "pick": m.phase(now).filter(|_| !m.began).map(|p| p.1), "set": m.set,
                "phase": m.phase(now).map_or("", |p| p.0), "left": m.phase(now).map_or(0, |p| p.1), "turn": m.turn(), "order": m.order, "picks": m.picks, "rd": m.rd })
        });
        let asks: Vec<Value> = self.matches.iter().filter(|(_, m)| !m.began && m.pick.is_none() && m.inv.contains(&me)).map(|(n, m)| json!({ "n": n, "mode": m.mode, "by": of(m.host).map(|p| p.name.clone()).unwrap_or_default() })).collect();
        let all: Vec<Value> = if p_want {
            let mut l: Vec<&Player> = self.players.values().filter(|p| p.k != me && p.bot.is_none() && !p.s.c.is_empty() && p.here(now)).collect();
            l.sort_by_key(|p| p.k);
            l.iter().map(|p| json!({ "k": p.k, "n": p.name, "p": p.pic, "c": p.s.c, "r": if p.s.r == "lobby" { "lobby" } else { "battle" }, "m": self.match_of(p.k) })).collect()
        } else {
            Vec::new()
        };
        Some(json!({ "id": id, "k": me, "game": game, "asks": asks, "all": all, "n": name, "on": self.players.values().filter(|p| p.bot.is_none() && p.here(now)).count(), "chat": chat, "kept": kept, "t": t, "hurt": hurt, "mend": mend, "chill": chill, "cold": [cold.0, cold.1], "cover": [cover.0, cover.1, cover.2], "cr": [crits.0, crits.1], "shurt": shurt, "slow": slow, "push": [push.0, push.1, push.2], "people": people, "war": war, "tv": crate::draft_tune::turn() }))
    }
}

/// Today's game, or v2 behind its private door (src/vault_v2.rs), or Vault City behind a door of its own (the same file). They share this code and the
/// admins' numbers, and nothing else: each has its own players, chat, invitations and matches. Vault War (v2) and Vault City share one name and picture
/// a player; today's game has its own.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Game {
    Today,
    V2,
    /// Vault City (the owner, 21 Dec 2026: "Just the map, characters, profile settings etc. just leave the war itself"): its lobby only, never a match.
    City,
}

static STAGE: LazyLock<Mutex<Stage>> = LazyLock::new(|| Mutex::new(Stage::new()));
static STAGE_V2: LazyLock<Mutex<Stage>> = LazyLock::new(|| Mutex::new(Stage::new()));
static STAGE_CITY: LazyLock<Mutex<Stage>> = LazyLock::new(|| Mutex::new(Stage::new()));

impl Game {
    fn stage(self) -> std::sync::MutexGuard<'static, Stage> {
        let of: &'static Mutex<Stage> = match self {
            Game::Today => &STAGE,
            Game::V2 => &STAGE_V2,
            Game::City => &STAGE_CITY,
        };
        of.lock().unwrap_or_else(|e| e.into_inner())
    }
    /// The other game that shares this one's names and pictures: on its open screens a new name or picture shows too.
    pub fn twin(self) -> Option<Game> {
        match self {
            Game::Today => None,
            Game::V2 => Some(Game::City),
            Game::City => Some(Game::V2),
        }
    }
    /// Who is asking, if they may play: in today's game anybody signed in, and the vault's owner (nothing); in v2 and the city whoever its door lets in.
    async fn who(self, app: &App, h: &HeaderMap) -> Result<Option<Option<i64>>, (StatusCode, String)> {
        Ok(match self {
            Game::Today => match power(app, h) {
                Power::Admin(who) => Some(who),
                _ => crate::community::current(app, h).await?.map(|m| Some(m.id)),
            },
            Game::V2 | Game::City => crate::vault_v2::who(crate::vault_v2::Place::of(self), app, h).await.map(Some),
        })
    }
    /// The name and the picture somebody goes by in it.
    pub async fn profile(self, app: &App, who: Option<i64>) -> Result<Profile, (StatusCode, String)> {
        match self {
            Game::Today => with_db(app, move |c| marcuru_rs::game_profile::of(c, who)).await,
            Game::V2 | Game::City => crate::vault_v2::profile(crate::vault_v2::Place::of(self), app, who.unwrap_or(0)).await,
        }
    }
    /// What this game may ask of its stage. In Vault City nothing about matches: no act at all (no match is made, joined, started, nor anything in one),
    /// and everybody stands in its lobby, where nobody is hurt; no battle place is asked back either.
    fn allowed(self, mut s: Live) -> Live {
        if self == Game::City {
            s.act = None;
            s.r = "lobby".into();
            s.was.clear();
        }
        s
    }
    /// Somebody has another name or picture now (src/draft_profile.rs): on every screen they have this game open on.
    pub fn renamed(self, who: Option<i64>, name: &str, pic: &str) {
        for p in self.stage().players.values_mut().filter(|p| p.who == who) {
            (p.name, p.pic) = (name.into(), pic.into());
        }
    }
}

/// `POST /arcade/draft-game/live`: my character's place in, everybody else's out.
pub async fn live(State(app): State<App>, h: HeaderMap, Json(body): Json<Live>) -> Res {
    talk(Game::Today, &app, &h, body).await
}

/// One question and its answer, in any of the games.
pub async fn talk(game: Game, app: &App, h: &HeaderMap, body: Live) -> Res {
    if !crate::community::same_site(h) {
        return Ok(fail(StatusCode::FORBIDDEN, "That request didn't come from this site."));
    }
    let body = game.allowed(body);
    let mut id = body.id.clone();
    if body.bye {
        game.stage().bye(&id, body.hid);
        return Ok(ok(json!({ "ok": true })));
    }
    if !game.stage().known(&id, Instant::now()) {
        let Some(who) = game.who(app, h).await? else {
            game.stage().players.remove(&id);
            return Ok(fail(StatusCode::NOT_FOUND, "Not found."));
        };
        if !game.stage().recheck(&id, who, Instant::now()) {
            let p = game.profile(app, who).await?;
            id = format!("{}{}", marcuru_rs::members::temp_password(), marcuru_rs::members::temp_password());
            if !game.stage().back(&body.was, who, &id, Instant::now()) && !game.stage().join(id.clone(), who, p.name, p.pic, Instant::now()) {
                return Ok(fail(StatusCode::SERVICE_UNAVAILABLE, "The game is full just now."));
            }
        }
    }
    let room = body.r.clone();
    let news = game.stage().tick(&id, body.clean(), Instant::now());
    if let (Game::V2, Some(v)) = (game, &news) {
        crate::vault_v2::result(app, h, &room, &v["war"]).await;
    }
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

    /// Vault City (21 Dec 2026): no match is ever made, joined or begun there, whatever its page asks; it is a lobby of its own.
    #[test]
    fn the_city_makes_no_match_and_has_players_of_its_own() {
        let t = Instant::now();
        let asks = |what: &str| Live { r: "field".into(), want: true, was: "an old place".into(), act: Some(Act { what: what.into(), mode: "custom".into(), k: 2, n: 1, t: 1, c: "kaede".into(), ..Default::default() }), ..at(1.0) };
        let (mut city, mut war) = (Stage::new(), Stage::new());
        for s in [&mut city, &mut war] {
            assert!(s.join("aaa".into(), Some(1), "Ana".into(), String::new(), t) && s.join("bbb".into(), Some(2), "Ben".into(), String::new(), t));
        }
        for what in ["make", "invite", "join", "team", "ai", "set", "start", "ready", "surrender", "vote", "buy", "up", "signal", "charm", "leave"] {
            for k in ["aaa", "bbb"] {
                let heard = city.tick(k, Game::City.allowed(asks(what)).clean(), t).unwrap();
                assert!(heard["game"].is_null() && heard["war"].is_null() && heard["asks"].as_array().unwrap().is_empty(), "{what}: {heard}");
            }
        }
        assert!(city.matches.is_empty(), "no match was made");
        let seen = city.tick("aaa", Game::City.allowed(asks("make")).clean(), t).unwrap();
        assert_eq!((seen["people"].as_array().unwrap().len(), seen["all"][0]["r"].as_str()), (1, Some("lobby")), "both stand in its lobby");
        // the same asks in Vault War do make one
        assert!(war.tick("aaa", Game::V2.allowed(asks("make")).clean(), t).unwrap()["game"]["mode"] == "custom");
        // and its players are its own: a stage of its own
        let at = |g: Game| -> *const Stage { &*g.stage() };
        assert!(at(Game::City) != at(Game::V2) && at(Game::City) != at(Game::Today) && at(Game::City) == at(Game::City));
        assert_eq!((Game::City.twin(), Game::V2.twin(), Game::Today.twin()), (Some(Game::V2), Some(Game::City), None));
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
        let at = |x: f64| Live { r: "lobby".into(), ..at(x) };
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
        assert_eq!((b["hurt"].as_f64(), b["people"][0]["h"].as_f64()), (Some(12.0 + HARDEST), Some(80.0)), "12, and no more than the hardest");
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
        assert_eq!(s.tick("aaa", at(1.0), t).unwrap()["shurt"], json!([0.0, 0.0, 9.0 + HARDEST, 0.0]));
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
        assert_eq!(s.tick("bbb", at(20.0), t).unwrap()["push"], json!([1, THROWN, 0.0]), "never further than that");
    }

    #[test]
    fn a_lane_is_taken_tower_by_tower_then_the_base_and_its_power_strikes_back() {
        let (mut s, t) = (Stage::new(), Instant::now());
        s.join("aaa".into(), Some(1), "Ana".into(), String::new(), t);
        let on = |x: f64, y: f64, bh: Vec<(u8, f64)>| Live { x, y, bh, ..at(1.0) }.clean();
        // the casual game: the dark base (28, -56) is the enemy's. The left lane's outer tower, from out of its reach
        let a = s.tick("aaa", on(-7.0, 12.0, vec![(0, 60.0), (9, 60.0)]), t).unwrap();
        assert_eq!((a["war"]["tw"][1].clone(), a["war"]["won"].clone(), a["war"]["bl"][1][0].clone(), a["war"]["open"].clone()), (json!([940.0, 1500.0, 1000.0, 1500.0]), Value::Null, json!([1, 1]), json!([false, false])));
        for _ in 0..4 {
            s.tick("aaa", on(-7.0, 12.0, vec![(0, HARDEST)]), t).unwrap();
        }
        let w = s.wars.get_mut("field").unwrap();
        (w.towers[1][0], w.towers[1][1]) = (0.0, 0.0);
        // on its floor: the fountain can be hurt, and the power strikes
        s.tick("aaa", on(28.0, -48.0, vec![(4, 50.0)]), t).unwrap();
        s.tick("aaa", on(28.0, -48.0, vec![]), t + Duration::from_millis(600)).unwrap();
        let a = s.tick("aaa", on(28.0, -48.0, vec![]), t + Duration::from_millis(1200)).unwrap();
        assert_eq!((a["war"]["f"][1].as_f64(), a["hurt"].as_f64(), a["war"]["shots"][0].clone()), (Some(1950.0), Some(15.0), json!([1, 1, 1])));
        // fallen: it counts
        let a = s.tick("aaa", Live { h: Some(0.0), ..on(28.0, -48.0, vec![]) }, t + Duration::from_millis(1300)).unwrap();
        assert_eq!((a["war"]["score"].clone(), a["war"]["kd"][0][5].as_u64()), (json!([0, 1]), Some(1)));
        // no war in the lobby
        assert!(s.tick("aaa", Live { r: "lobby".into(), ..at(1.0) }.clean(), t).unwrap()["war"].is_null());
    }

    #[test]
    fn ai_players_go_in_one_place_at_a_time_and_play() {
        let (mut s, mut t) = (Stage::new(), Instant::now());
        s.join("aaa".into(), Some(1), "Ana".into(), String::new(), t);
        s.join("bbb".into(), Some(2), "Ben".into(), String::new(), t);
        let does = |what: &str, mode: &str, side: u8, k: u32| Live { r: "lobby".into(), want: true, act: Some(Act { what: what.into(), mode: mode.into(), t: side, k, ..Default::default() }), ..at(1.0) }.clean();
        let size = |v: &Value| v["game"]["mem"].as_array().unwrap().len();
        for mode in ["casual", "custom"] {
            s.tick("aaa", does("make", mode, 0, 0), t);
            let a = s.tick("aaa", does("ai", "", 1, 0), t).unwrap();
            assert_eq!((size(&a), a["game"]["mem"][1]["t"].as_u64(), a["game"]["mem"][1]["ai"].as_bool()), (2, Some(1), Some(true)), "one, on that side");
            let a = s.tick("aaa", does("ai", "", 0, 0), t).unwrap();
            let pal = a["game"]["mem"][2]["k"].as_u64().unwrap() as u32;
            assert_eq!((size(&a), a["on"].as_u64().unwrap() < 3, a["all"].to_string().contains("AI ")), (3, true, false), "they are not people online");
            assert_eq!(size(&s.tick("aaa", does("unai", "", 0, pal), t).unwrap()), 2, "and out again");
            for _ in 0..9 {
                s.tick("aaa", does("ai", "", 1, 0), t);
            }
            let a = s.tick("aaa", does("start", "", 0, 0), t).unwrap();
            assert_eq!(size(&a), 6, "a side is full at five");
            let n = s.match_of(1).unwrap();
            for _ in 0..400 {
                t += Duration::from_millis(100);
                let turn = s.matches.get(&n).is_some_and(|m| !draft_bot::is(m.turn().unwrap_or(draft_bot::AI)) || !m.sides());
                s.tick("aaa", if turn { Live { act: Some(Act { what: "set".into(), c: "kaede".into(), ..Default::default() }), r: "lobby".into(), ..at(1.0) }.clean() } else { Live { r: "lobby".into(), ..at(1.0) }.clean() }, t);
                s.tick("bbb", Live { r: "lobby".into(), ..at(1.0) }.clean(), t);
            }
            assert!(s.matches[&n].began);
            // (her arena is ready; an AI player's always is)
            s.tick("aaa", does("ready", "", 0, 0), t);
            s.tick("aaa", Live { r: "lobby".into(), ..at(1.0) }.clean(), t);
            assert!(s.matches[&n].load.is_none());
            let room = if mode == "casual" { "field".to_string() } else { format!("m{n}") };
            let a = s.tick("aaa", Live { r: room.clone(), x: 28.0, y: 102.0, ..at(1.0) }.clean(), t).unwrap();
            assert!(a["people"].as_array().unwrap().iter().all(|p| p["y"].as_f64().unwrap() < -43.0), "{mode}: they set out from their own base");
            // Ana stands halfway down the left lane: they come for her, and only they can hurt her
            let mut hurt = 0.0;
            for _ in 0..900 {
                t += Duration::from_millis(100);
                let a = s.tick("aaa", Live { r: room.clone(), x: -7.0, y: 22.0, ..at(1.0) }.clean(), t).unwrap();
                assert_eq!(a["people"].as_array().unwrap().len(), 5);
                // (no titan is an AI player's to move, and they have a level like everybody else)
                assert!(!a["war"]["ti"].to_string().contains("30000000") && a["war"]["lv"]["all"].as_array().unwrap().len() == 6);
                hurt = a["hurt"].as_f64().unwrap();
            }
            assert!(hurt > 50.0, "{mode} {hurt}");
            // she goes: so do they (a custom match is left by surrendering only: her AI teammates have no say)
            if mode == "custom" {
                s.tick("aaa", Live { act: Some(Act { what: "surrender".into(), ..Default::default() }), r: room.clone(), x: 28.0, y: 28.0, ..at(1.0) }.clean(), t);
                assert!(s.wars[&room].won.is_some());
            }
            for _ in 0..80 {
                t += Duration::from_millis(100);
                s.tick("aaa", Live { act: Some(Act { what: "leave".into(), ..Default::default() }), r: "lobby".into(), ..at(1.0) }.clean(), t);
            }
            assert!(s.players.values().all(|p| p.bot.is_none()), "{mode}");
            assert!(s.tick("ai 3000000003", at(1.0), t).is_none());
        }
    }

    /// A casual game with Ana on the first side and these AI players beside and against her: their numbers.
    fn casual_with(s: &mut Stage, t: &mut Instant, pals: &[&str], foes: &[&str]) -> (Vec<u32>, Vec<u32>) {
        s.join("aaa".into(), Some(1), "Ana".into(), String::new(), *t);
        let does = |what: &str, side: u8| Live { r: "lobby".into(), act: Some(Act { what: what.into(), mode: "casual".into(), t: side, ..Default::default() }), ..at(1.0) }.clean();
        s.tick("aaa", does("make", 0), *t);
        for (side, l) in [(0, pals), (1, foes)] {
            for _ in l {
                s.tick("aaa", does("ai", side), *t);
            }
        }
        s.tick("aaa", does("start", 0), *t);
        for _ in 0..400 {
            *t += Duration::from_millis(100);
            s.tick("aaa", Live { act: Some(Act { what: "set".into(), c: "kaede".into(), ..Default::default() }), ..does("", 0) }, *t);
        }
        s.tick("aaa", does("ready", 0), *t);
        let mem = s.matches[&s.match_of(1).unwrap()].mem.clone();
        let of = |side: u8| mem.iter().filter(|m| m.1 == side && draft_bot::is(m.0)).map(|m| m.0).collect::<Vec<u32>>();
        let (a, b) = (of(0), of(1));
        for (k, c) in a.iter().zip(pals).chain(b.iter().zip(foes)) {
            s.players.values_mut().find(|p| p.k == *k).unwrap().s.c = c.to_string();
        }
        s.tick("aaa", Live { r: "field".into(), x: 28.0, y: 102.0, ..at(1.0) }.clean(), *t);
        (a, b)
    }

    #[test]
    fn a_persons_charm_reaches_the_others_and_waits() {
        for (id, foe_char) in [("repel", "taurion"), ("frostnova", "taurion"), ("link", "taurion"), ("rush", "taurion")] {
            let (mut s, mut t) = (Stage::new(), Instant::now());
            let (pals, foes) = casual_with(&mut s, &mut t, &["kaede"], &[foe_char]);
            let of = |s: &Stage, k: u32| s.players.values().find(|p| p.k == k).map(|p| (p.push.0, p.chill, p.cover, p.hurt, p.s.x, p.s.y)).unwrap();
            let room = s.players["aaa"].s.r.clone();
            s.wars.get_mut(&room).unwrap().shop.wear(1, &["rapid", id]);
            let (_, _, _, _, x, y) = of(&s, if id == "link" { pals[0] } else { foes[0] });
            if let Some(p) = s.players.get_mut("aaa") {
                (p.s.x, p.s.y) = (x - 1.0, y);
            }
            let (pal, foe) = (of(&s, pals[0]), of(&s, foes[0]));
            s.charm(1, &room, (1.0, 0.0), t);
            let (pal2, foe2) = (of(&s, pals[0]), of(&s, foes[0]));
            match id {
                "repel" => assert!(foe2.0 == foe.0.wrapping_add(1) && pal2.0 == pal.0),
                "frostnova" => assert!(foe2.1 == foe.1.wrapping_add(1) && pal2.1 == pal.1),
                "link" => assert!(pal2.2.0 == 1 && pal2.2.1 >= 20.0 && foe2.2.0 == 0),
                _ => assert!(foe2.3 > foe.3 && pal2.3 == pal.3),
            }
            // not ready again: nothing more
            s.charm(1, &room, (1.0, 0.0), t + Duration::from_secs(20));
            assert_eq!((of(&s, foes[0]).0, of(&s, foes[0]).1, of(&s, foes[0]).3, of(&s, pals[0]).2), (foe2.0, foe2.1, foe2.3, pal2.2), "{id}");
        }
    }

    #[test]
    fn a_persons_powers_hold_pull_and_heal_the_ai_players() {
        let (mut s, mut t) = (Stage::new(), Instant::now());
        let (pals, foes) = casual_with(&mut s, &mut t, &["kaede"], &["taurion"]);
        let (pal, foe) = (pals[0], foes[0]);
        fn of(s: &Stage, k: u32) -> &Player {
            s.players.values().find(|p| p.k == k).unwrap()
        }
        fn b36(mut n: u32) -> String {
            let mut l = String::new();
            while n > 0 {
                l.insert(0, char::from_digit(n % 36, 36).unwrap());
                n /= 36;
            }
            l
        }
        let mut g = 0;
        // Ana walks beside somebody, and does this
        let mut go = |s: &mut Stage, beside: u32, off: f64, c: &str, emo: String, hits: Vec<(u32, f64)>, ct: i64| {
            t += Duration::from_millis(100);
            g += u32::from(!emo.is_empty());
            let (x, y) = { let p = of(s, beside); (p.s.x + off, p.s.y) };
            s.tick("aaa", Live { r: "field".into(), x, y, c: c.into(), g, emo, hits, ct, ..at(1.0) }.clean(), t);
        };
        for _ in 0..60 {
            go(&mut s, foe, 30.0, "yuna", String::new(), vec![], 0);
        }
        go(&mut s, foe, 8.0, "yuna", format!("attack_string_s_{}", b36(foe)), vec![], 0);
        let held = |s: &Stage, k: u32| of(s, k).bot.as_ref().unwrap().held();
        let mut was = false;
        for _ in 0..12 {
            go(&mut s, foe, 8.0, "yuna", String::new(), vec![], 0);
            was |= held(&s, foe);
        }
        assert!(was, "her string holds it");
        // the same at her own teammate does nothing; her angel heals him
        for _ in 0..20 {
            go(&mut s, pal, 2.0, "yuna", String::new(), vec![], 0);
        }
        go(&mut s, pal, 2.0, "yuna", format!("attack_string_s_{}", b36(pal)), vec![(pal, 50.0)], 0);
        for _ in 0..12 {
            go(&mut s, pal, 2.0, "yuna", String::new(), vec![], 0);
            assert!(!held(&s, pal));
        }
        assert_eq!(of(&s, pal).hurt, 0.0);
        s.players.values_mut().find(|p| p.k == pal).unwrap().hurt = 40.0;
        go(&mut s, pal, 2.0, "yuna", String::new(), vec![], 0);
        let low = of(&s, pal).s.h.unwrap();
        go(&mut s, pal, 2.0, "yuna", format!("attack_power_h_{}", b36(pal)), vec![], 0);
        for _ in 0..40 {
            go(&mut s, pal, 2.0, "yuna", String::new(), vec![], 0);
        }
        assert!(of(&s, pal).s.h.unwrap() > low + 15.0, "{low} {:?}", of(&s, pal).s.h);
        // Kairi's big ball stuns whoever it hits; Sora's cat, in the end, too
        go(&mut s, foe, 30.0, "ray", "attack_orb1".into(), vec![(foe, 5.0)], 0);
        go(&mut s, foe, 30.0, "ray", String::new(), vec![], 0);
        assert!(held(&s, foe));
        for _ in 0..20 {
            go(&mut s, foe, 30.0, "felis", String::new(), vec![], i64::from(foe));
        }
        assert!(!held(&s, foe));
        for _ in 0..16 {
            go(&mut s, foe, 30.0, "felis", String::new(), vec![], i64::from(foe));
        }
        assert!(held(&s, foe));
    }

    /// (16 Dec 2026, the smaller map with its narrow lanes) Nobody runs on the spot against a wall, nobody leaves the land, and the creeps of either side come up to the other's towers.
    #[test]
    fn in_a_whole_battle_nobody_gets_stuck() {
        // (how near the creeps of each side come, in both battles together: in one of them a side may be driven back all the time, and that they can get there is what counts)
        let mut near = [999.0f64; 2];
        for (pals, foes) in [(["yuna", "russguy", "kaede", "emissary"], ["felis", "reaper", "taurion", "ray"]), (["ray", "taurion", "felis", "yuna"], ["kaede", "reaper", "russguy", "emissary"])] {
            let (mut s, mut t) = (Stage::new(), Instant::now());
            let (a, b) = casual_with(&mut s, &mut t, &pals, &foes);
            let (mut was, mut worst, mut far): (HashMap<u32, (f64, f64, u32)>, u32, HashMap<u32, f64>) = (HashMap::new(), 0, HashMap::new());
            for i in 0..9000 {
                t += Duration::from_millis(100);
                s.tick("aaa", Live { r: "field".into(), x: 28.0, y: 111.0, ..at(1.0) }.clean(), t);
                for p in s.players.values().filter(|p| a.contains(&p.k) || b.contains(&p.k)) {
                    // (a leap may end in the rubble round a base, or on the very edge of a rock: then there is open ground beside it)
                    assert!((0..2).any(|b| crate::draft_war::seen(b, p.s.x, p.s.y).0 < 19.0) || [(0.0, 0.0), (1.0, 0.0), (-1.0, 0.0), (0.0, 1.0), (0.0, -1.0)].iter().any(|d| draft_bot::open(draft_bot::cell(p.s.x + d.0, p.s.y + d.1)) != 0) || draft_bot::high(p.s.x, p.s.y) > 0.3, "{} in a wall at {:.1}, {:.1}", p.s.c, p.s.x, p.s.y);
                    let q = was.entry(p.k).or_insert((p.s.x, p.s.y, i));
                    if p.s.m != "run" || (p.s.x - q.0).hypot(p.s.y - q.1) > 1.0 {
                        *q = (p.s.x, p.s.y, i);
                    }
                    worst = worst.max(i - q.2);
                    let home = crate::draft_war::seen(usize::from(b.contains(&p.k)), p.s.x, p.s.y).0;
                    far.entry(p.k).and_modify(|d| *d = d.max(home)).or_insert(home);
                }
                for (_, side, x, y, ..) in s.wars["field"].creeps.bodies() {
                    let d = &mut near[usize::from(side)];
                    *d = d.min(crate::draft_war::seen(usize::from(1 - side), x, y).0);
                }
            }
            println!("longest run on the spot {:.1} s, furthest from home {:?}, creeps nearest to the other base {near:?}", f64::from(worst) / 10.0, far.values().map(|d| d.round()).collect::<Vec<_>>());
            assert!(worst < 40, "{worst}");
            assert!(far.values().all(|d| *d > 70.0), "{far:?}");
        }
        assert!(near.iter().all(|d| *d < 73.0), "{near:?}");
    }

    #[test]
    fn a_battle_of_ai_players_is_a_fight_with_every_attack() {
        let mut used: HashMap<String, HashMap<String, u32>> = HashMap::new();
        for (pals, foes) in [(["yuna", "russguy", "kaede", "emissary"], ["felis", "reaper", "taurion", "ray"]), (["felis", "reaper", "taurion", "ray"], ["yuna", "russguy", "kaede", "emissary"]), (["nerea", "russguy", "yuna", "taurion"], ["nerea", "kaede", "reaper", "ray"])] {
            let (mut s, mut t) = (Stage::new(), Instant::now());
            let (a, b) = casual_with(&mut s, &mut t, &pals, &foes);
            let mut g: HashMap<u32, u32> = HashMap::new();
            let mut v = Value::Null;
            for _ in 0..9000 {
                t += Duration::from_millis(100);
                v = s.tick("aaa", Live { r: "field".into(), x: 28.0, y: 111.0, ..at(1.0) }.clean(), t).unwrap();
                for p in s.players.values().filter(|p| p.bot.is_some()) {
                    if g.insert(p.k, p.s.g) != Some(p.s.g) {
                        let m = p.s.emo.split(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9']).next().unwrap().to_string();
                        let m = if p.s.emo.starts_with("attack_power_h") { "HEAL".into() } else if p.s.emo.starts_with("attack_power") { "attack_power".into() } else if p.s.emo.starts_with("attack_call") { "attack_call".into() } else if p.s.emo.starts_with("attack_string") { "attack_string".into() } else if p.s.emo.starts_with("attack_tide") { "attack_tide".into() } else { m };
                        *used.entry(p.s.c.clone()).or_default().entry(m).or_default() += 1;
                    }
                }
            }
            let kd = |k: &u32| v["war"]["kd"].as_array().unwrap().iter().find(|q| q[0].as_u64() == Some(u64::from(*k))).unwrap().clone();
            for k in a.iter().chain(&b) {
                println!("{}", kd(k));
            }
            let kills: u64 = a.iter().chain(&b).map(|k| kd(k)[4].as_u64().unwrap()).sum();
            assert!(kills > 6, "{kills}");
        }
        for (c, l) in &used {
            println!("{c} {l:?}");
        }
        for (c, two) in [("kaede", "attack_laser"), ("russguy", "attack_omni"), ("felis", "attack_pounce"), ("reaper", "attack_reap"), ("taurion", "attack_grow"), ("yuna", "attack_string"), ("ray", "attack_orb"), ("emissary", "attack_call"), ("nerea", "attack_tide")] {
            let n = |m: &str| used.get(c).and_then(|l| l.get(m)).copied().unwrap_or(0);
            assert!(n(two) >= 3 && n("attack_power") + n("HEAL") >= 3, "{c} {:?}", used.get(c));
        }
    }

    #[test]
    fn the_casual_game_has_two_even_teams() {
        let (mut s, t) = (Stage::new(), Instant::now());
        for i in 1..=4 {
            s.join(format!("p{i}"), Some(i), "P".into(), String::new(), t);
        }
        let on = |r: &str| Live { r: r.into(), ..at(1.0) }.clean();
        let sides: Vec<u64> = (1..=4).map(|i| s.tick(&format!("p{i}"), on("field"), t).unwrap()["war"]["side"].as_u64().unwrap()).collect();
        assert_eq!(sides, [0, 1, 0, 1]);
        // the first hits a teammate (3) and an enemy (2): only the enemy feels it
        s.tick("p1", Live { hits: vec![(2, 10.0), (3, 10.0)], slow: vec![2, 3], push: vec![(2, 1.0, 0.0), (3, 1.0, 0.0)], shits: vec![(2, 0, 5.0), (3, 0, 5.0)], ct: 3, ..on("field") }, t);
        let of = |s: &mut Stage, i: u32| s.tick(&format!("p{i}"), on("field"), t).unwrap();
        // nor is a teammate thrown back, nor their shadows struck, nor held by a cat
        let felt = |v: Value| (v["push"][0].as_u64(), v["shurt"][0].as_f64(), v["people"].as_array().unwrap().iter().find(|p| p["k"] == 1).unwrap()["ct"].as_i64());
        assert_eq!((felt(of(&mut s, 2)), felt(of(&mut s, 3))), ((Some(1), Some(5.0), Some(0)), (Some(0), Some(0.0), Some(0))));
        s.tick("p1", Live { ct: 2, ..on("field") }, t);
        assert_eq!(felt(of(&mut s, 2)).2, Some(2), "an enemy is held");
        assert_eq!((of(&mut s, 2)["hurt"].as_f64(), of(&mut s, 3)["hurt"].as_f64(), of(&mut s, 3)["slow"].as_u64()), (Some(10.0), Some(0.0), Some(0)));
        // two of one team leave: nobody is moved in the middle of the battle; whoever comes back goes to the smaller team
        s.tick("p2", on("lobby"), t);
        s.tick("p4", on("lobby"), t);
        assert_eq!((of(&mut s, 3)["war"]["side"].as_u64(), s.players["p2"].camp), (Some(0), None));
        // the battle is won, and begins again: the teams are even
        s.wars.get_mut("field").unwrap().won = Some((0, t));
        let later = t + Duration::from_secs(30);
        for p in s.players.values_mut() {
            p.at = later;
        }
        let now: Vec<u64> = [1, 3].iter().map(|i| s.tick(&format!("p{i}"), on("field"), later).unwrap()["war"]["side"].as_u64().unwrap()).collect();
        assert_eq!(now, [0, 1]);
        s.tick("p2", on("field"), later);
        assert_eq!(s.players["p2"].camp, Some(0));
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
        assert_eq!(s.tick("bbb", on("lobby"), t).unwrap()["hurt"].as_f64(), Some(0.0), "and nobody is hurt in the lobby");
        // an older page doesn't say where it is: the battle map; and training is always alone
        assert_eq!(s.tick("aaa", at(10.0), t).unwrap()["people"][0]["k"].as_u64(), Some(3));
        s.tick("bbb", on("training"), t);
        assert_eq!(s.tick("aaa", on("training"), t).unwrap()["people"].as_array().unwrap().len(), 0);
    }

    #[test]
    fn a_match_opens_when_every_arena_is_ready() {
        let t = Instant::now();
        let m = || Match { mode: "custom".into(), host: 1, mem: vec![(1, 0), (2, 1), (draft_bot::AI + 5, 1)], inv: vec![], pick: None, set: vec![], order: vec![], picks: vec![], wait: None, load: Some(t), rd: vec![], began: true };
        let at = |m: &mut Match, s: u64, there: &dyn Fn(u32) -> bool| {
            m.opens(t + Duration::from_secs(s), there);
            m.phase(t + Duration::from_secs(s)).is_none()
        };
        // all ready at once: the sides are seen for five seconds
        let mut a = m();
        a.rd = vec![1, 2];
        assert!(!at(&mut a, 4, &|_| true) && at(&mut a, 5, &|_| true));
        // one is slow: the others wait; one whose game was closed isn't waited for; and nobody waits for ever
        let mut a = m();
        a.rd = vec![1];
        assert!(!at(&mut a, 40, &|_| true) && at(&mut a, 41, &|k| k != 2));
        let mut a = m();
        a.rd = vec![1];
        assert!(!at(&mut a, 74, &|_| true) && at(&mut a, 75, &|_| true));
    }

    #[test]
    fn a_shadow_is_gold_only_for_whoever_beats_it() {
        let (t, q) = (Instant::now(), |hp: f64| -> Shade { (1, 0.0, 0.0, 0.0, 0.0, 0, hp, 0, 0) });
        let mut struck = [None; SHADES];
        assert!(beaten_shades(&[q(20.0)], &[], &mut struck, t).is_empty(), "its time was up");
        struck[1] = Some((7, t));
        assert!(beaten_shades(&[q(60.0)], &[q(20.0)], &mut struck, t).is_empty() && struck[1].is_some(), "still there");
        assert_eq!(beaten_shades(&[q(20.0)], &[q(0.0)], &mut struck, t), vec![7]);
        assert!(beaten_shades(&[q(0.0)], &[], &mut struck, t).is_empty(), "once");
        struck[1] = Some((7, t));
        assert!(beaten_shades(&[q(20.0)], &[], &mut struck, t + Duration::from_secs(4)).is_empty(), "struck long before it went");
    }
    #[test]
    fn any_number_of_players_may_begin() {
        let t = Instant::now();
        for (n, mem) in [(1, vec![(1, 0)]), (2, vec![(1, 0), (2, 0)]), (3, vec![(1, 0), (2, 1), (3, 0)])] {
            let mut m = Match { mode: "custom".into(), host: 1, mem, inv: vec![], pick: None, set: vec![], order: vec![], picks: vec![], wait: None, load: None, rd: vec![], began: false };
            assert!(m.ready(), "{n}");
            m.pick = Some(t);
            m.order = m.mem.iter().map(|x| x.0).collect();
            m.picks = m.mem.iter().zip(["kaede", "yuna", "ray"]).map(|(x, c)| (x.0, c.to_string())).collect();
            m.wait = Some(t);
            m.check(t + READY + Duration::from_millis(1), &HashMap::new());
            assert!(m.began && READY == Duration::from_secs(10), "{n}");
        }
    }
    #[test]
    fn a_match_is_made_invited_to_and_begun() {
        let (mut s, t) = (Stage::new(), Instant::now());
        for (id, who) in [("aaa", 1), ("bbb", 2), ("ccc", 3)] {
            s.join(id.into(), Some(who), id.into(), String::new(), t);
            s.tick(id, at(1.0), t);
        }
        let does = |what: &str, k: u32, n: u32| Live { r: "lobby".into(), want: true, act: Some(Act { what: what.into(), mode: "custom".into(), k, n, t: 1, ..Default::default() }), ..at(1.0) }.clean();
        let takes = |c: &str| Live { r: "lobby".into(), act: Some(Act { what: "set".into(), c: c.into(), ..Default::default() }), ..at(1.0) }.clean();
        let a = s.tick("aaa", does("make", 0, 0), t).unwrap();
        assert_eq!((a["game"]["mode"].as_str(), a["game"]["host"].as_u64(), a["game"]["ready"].as_bool(), a["all"].as_array().unwrap().len()), (Some("custom"), Some(1), Some(true), 2));
        // nobody gets in without being asked, and only its maker asks
        s.tick("bbb", does("join", 0, 1), t);
        assert_eq!((s.matches[&1].mem.len(), s.matches[&1].began), (1, false));
        s.tick("aaa", does("invite", 2, 0), t);
        assert_eq!(s.tick("bbb", at(1.0), t).unwrap()["asks"][0]["by"].as_str(), Some("aaa"));
        s.tick("bbb", does("join", 0, 1), t);
        s.tick("bbb", does("invite", 3, 0), t);
        s.tick("bbb", does("start", 0, 0), t);
        assert!(s.matches[&1].mem == vec![(1, 0), (2, 1)] && s.matches[&1].inv.is_empty() && !s.matches[&1].began, "a guest asks nobody in and begins nothing");
        s.tick("ccc", does("join", 0, 1), t);
        assert_eq!(s.matches[&1].mem.len(), 2, "a guest's word gets nobody in");
        // started, everybody chooses a character first
        let a = s.tick("aaa", does("start", 0, 0), t).unwrap();
        assert_eq!((a["game"]["began"].as_bool(), a["game"]["phase"].as_str(), a["game"]["left"].as_u64(), a["game"]["turn"].as_u64()), (Some(false), Some("turn"), Some(60), Some(1)), "the left side first, a minute");
        s.tick("bbb", takes("yuna"), t);
        assert!(s.matches[&1].picks.is_empty(), "nobody picks out of turn");
        s.tick("aaa", takes("nobody"), t);
        assert!(s.matches[&1].picks.is_empty(), "nor somebody there isn't");
        let a = s.tick("aaa", takes("yuna"), t).unwrap();
        assert_eq!((a["game"]["turn"].as_u64(), a["game"]["picks"][0][1].as_str()), (Some(2), Some("yuna")), "then the right side");
        s.tick("bbb", takes("yuna"), t);
        assert_eq!(s.matches[&1].picks.len(), 1, "what is picked is gone");
        let b = s.tick("bbb", takes("ray"), t).unwrap();
        assert_eq!((b["game"]["phase"].as_str(), b["game"]["left"].as_u64(), b["game"]["began"].as_bool()), (Some("wait"), Some(10), Some(false)), "all have picked: ten seconds to choose a battle spell in");
        let (mut at_, mut now) = (t, t);
        while at_ < t + READY {
            (at_, now) = (at_ + Duration::from_secs(5), at_ + Duration::from_secs(5));
            for id in ["aaa", "bbb", "ccc"] {
                s.tick(id, at(1.0), now);
            }
        }
        let a = s.tick("aaa", at(1.0), now).unwrap();
        assert_eq!((a["game"]["phase"].as_str(), a["game"]["began"].as_bool()), (Some("load"), Some(true)), "the loading screen, the battle open behind it");
        // Ana's arena is ready at once, Ben's a while later: both wait for his
        s.tick("aaa", does("ready", 0, 0), now);
        for k in 1..=12 {
            for id in ["aaa", "bbb", "ccc"] {
                s.tick(id, at(1.0), now + Duration::from_secs(k));
            }
        }
        let t = now + Duration::from_secs(12);
        let a = s.tick("aaa", at(1.0), t).unwrap();
        assert_eq!((a["game"]["phase"].as_str(), a["game"]["rd"].clone()), (Some("load"), json!([1])), "Ben's isn't yet");
        s.tick("bbb", does("ready", 0, 0), t);
        assert_eq!(s.tick("aaa", at(1.0), t).unwrap()["game"]["phase"].as_str(), Some(""), "and off it goes");
        // its battle is theirs alone
        let room = |id: &str, s: &mut Stage| s.tick(id, Live { r: "m1".into(), hits: vec![(3, 9.0), (2, 9.0)], ..at(1.0) }.clean(), t).unwrap();
        room("bbb", &mut s);
        assert_eq!(room("aaa", &mut s)["people"].as_array().unwrap().len(), 1);
        assert_eq!(room("ccc", &mut s)["people"].as_array().unwrap().len(), 0, "not in it: the lobby");
        assert_eq!(room("bbb", &mut s)["hurt"].as_f64(), Some(9.0));
        // nobody walks out of it; given up and then left by both, it is over
        s.tick("aaa", does("leave", 0, 0), t);
        assert!(s.matches[&1].has(1));
        s.tick("aaa", does("surrender", 0, 0), t);
        s.tick("aaa", does("leave", 0, 0), t);
        assert_eq!(s.matches[&1].host, 2);
        s.tick("bbb", does("leave", 0, 0), t);
        assert!(s.matches.is_empty());
    }

    /// "It is by default 5v5 slots but not blocker to continue with the game if any of slots are not filled. It can be 1 v 5, or 2 v 3 or whatever."
    #[test]
    fn empty_places_keep_nobody_waiting() {
        let t = Instant::now();
        assert!(["1v1", "2v2", "3v3", "4v4", "5v5", "royale"].iter().all(|m| kind(m).is_none()) && kind("custom") == Some((5, 10)));
        for (l, r) in [(1, 0), (0, 1), (1, 1), (1, 5), (5, 1), (2, 3), (4, 2), (5, 5)] {
            let mem: Vec<(u32, u8)> = (1..=l + r).map(|k| (k, u8::from(k > l))).collect();
            let mut m = Match { mode: "custom".into(), host: 1, mem, inv: vec![], pick: None, set: vec![], order: vec![], picks: vec![], wait: None, load: None, rd: vec![], began: false };
            assert!(m.ready(), "{l} against {r}");
            m.start(t);
            // everybody has one turn, and neither side is ever more than one choice ahead as long as both have somebody left
            let side = |m: &Match, k: u32| m.mem.iter().find(|x| x.0 == k).unwrap().1;
            let turns: Vec<u8> = m.order.iter().map(|k| side(&m, *k)).collect();
            assert_eq!(turns.len() as u32, l + r);
            let ahead = |n: usize| turns[..n].iter().map(|s| if *s == 0 { 1 } else { -1 }).sum::<i32>();
            assert!((1..=2 * l.min(r) as usize).all(|n| ahead(n).abs() <= 1) && (l == 0 || turns[0] == 0), "{l} against {r}: {turns:?}");
            for i in 0..l + r {
                let k = m.turn().unwrap();
                m.check(t, &HashMap::new());
                let c = crate::draft::playable().into_iter().find(|c| m.free(k, c)).unwrap();
                m.choose(k, c, t);
                assert_eq!(m.picks.len() as u32, i + 1);
            }
            m.check(t + READY, &HashMap::new());
            assert!(m.began, "{l} against {r}");
        }
    }

    #[test]
    fn the_titans_are_in_a_custom_match_too() {
        let (mut s, t) = (Stage::new(), Instant::now());
        for (id, who) in [("aaa", 1), ("bbb", 2)] {
            s.join(id.into(), Some(who), id.into(), String::new(), t);
        }
        s.matches.insert(7, Match { mode: "custom".into(), host: 1, mem: vec![(1, 0), (2, 1)], inv: vec![], pick: None, set: vec![], order: vec![], picks: vec![], wait: None, load: None, rd: vec![], began: true });
        let on = |tt: Vec<crate::draft_titan::Blow>| Live { r: "m7".into(), tt, ..at(1.0) }.clean();
        let blow = |d: f64| vec![(0, d, 10.0, 0.0, 0.0, 0.0)];
        s.tick("bbb", on(vec![]), t).unwrap();
        // a clock of its own from its start, all of them whole, and one health for both sides
        let a = s.tick("aaa", on(blow(60.0)), t).unwrap();
        let all = a["war"]["ti"].as_array().unwrap();
        assert_eq!((all.len(), a["war"]["lv"]["t"].as_u64()), (crate::draft_titan::MANY, Some(0)));
        assert_eq!((all[0][0].as_f64(), all[1][0].as_f64()), (Some(40.0), Some(100.0)));
        // only the last hitter gets its XP
        let b = s.tick("bbb", on(blow(45.0)), t).unwrap();
        assert_eq!(b["war"]["ti"][0][1], 1);
        assert!(b["war"]["lv"]["gains"].as_array().unwrap().iter().any(|g| g[1] == 2));
        let a = s.tick("aaa", on(blow(45.0)), t).unwrap();
        assert!(!a["war"]["lv"]["gains"].as_array().unwrap().iter().any(|g| g[1] == 2));
    }

    /// A battle of AI players alone, three a side (one person stands in the blue base and does nothing), for so many seconds: of the time they are on their feet, how much they stand about with nothing to do, are on
    /// the titans' ground, and are at home or on the way there; what they did to towers; who won.
    fn ai_battle(secs: u32, seed: u32) -> ([f64; 3], [f64; 2], Option<f64>, [f64; 8]) {
        let (mut s, t) = (Stage::new(), Instant::now());
        s.join("aaa".into(), Some(1), "Ana".into(), String::new(), t);
        let l: Vec<&str> = draft_bot::cast().collect();
        let mut mem = vec![(1, 0)];
        for i in 0..6u32 {
            let (k, c) = (draft_bot::AI + 1 + i, l[((i * 3 + seed * 5 + seed * i) as usize) % l.len()]);
            let live = Live { c: c.into(), r: "m7".into(), m: "stand".into(), h: Some(100.0), ..Default::default() };
            let p = Player { k, who: None, name: draft_bot::name(c).into(), pic: String::new(), at: t, checked: t, hurt: 0.0, shurt: [0.0; SHADES], dark: [None; SHADES], slow: 0, push: (0, 0.0, 0.0), mend: 0.0, chill: 0, cold: (0.0, 0.0), cover: (0, 0.0, 0.0), crits: (0, 0), spoke: None, camp: None, bot: Some(Brain::new(1, k)), away: false, stand: None, last: t, fell: None, s: live };
            s.players.insert(format!("ai {k}"), p);
            mem.push((k, (i % 2) as u8));
        }
        s.matches.insert(7, Match { mode: "custom".into(), host: 1, mem, inv: vec![], pick: None, set: vec![], order: vec![], picks: vec![], wait: None, load: None, rd: vec![], began: true });
        let (mut up, mut waits, mut wild, mut home) = (0.0, 0.0, 0.0, 0.0);
        let mut were: HashMap<u32, (f64, f64, u32)> = HashMap::new();
        // jumps, spells, falls; and at the end the level and the items of each, on the average
        let (mut did, mut last): ([f64; 6], HashMap<u32, (bool, u8, bool)>) = ([0.0; 6], HashMap::new());
        // (rooted to one spot, whoever is near, and doing nothing at all)
        let mut rooted: HashMap<u32, (f64, f64, u32, u32)> = HashMap::new();
        // (running about with nobody and nothing near for more than 25 seconds; and how often one goes over from one half of the land's width to the other)
        let mut lone: HashMap<u32, (u32, bool)> = HashMap::new();
        let end = |s: &Stage, d: [f64; 6], up: f64| {
            let w = &s.wars["m7"];
            let ks = (0..6u32).map(|i| draft_bot::AI + 1 + i);
            let (a, b) = ks.fold((0.0, 0.0), |v, k| (v.0 + f64::from(w.levels.level(k)) / 6.0, v.1 + w.shop.worth_of(k) / 6.0));
            [d[0], d[1], d[2], a, b, d[3] / up, d[4] / (up / 6000.0), d[5] / up]
        };
        for j in 0..secs * 10 {
            let now = t + Duration::from_millis(100 * u64::from(j));
            let mut me = Live { r: "m7".into(), ..at(28.0) };
            (me.y, me.h) = (112.0, Some(100.0));
            s.tick("aaa", me.clean(), now).unwrap();
            let w = &s.wars["m7"];
            if w.won.is_some() {
                return ([waits / up, wild / up, home / up], [w.towers[0].iter().sum::<f64>() + w.fountain[0], w.towers[1].iter().sum::<f64>() + w.fountain[1]], Some(f64::from(j) / 10.0), end(&s, did, up));
            }
            for p in s.players.values().filter(|p| p.bot.is_some()) {
                let is = (p.s.z > 0.0, p.s.bf, p.s.h == Some(0.0));
                let was = last.insert(p.k, is).unwrap_or_default();
                did[0] += f64::from(u8::from(is.0 && !was.0));
                did[1] += f64::from(u8::from(is.1 != 0 && was.1 == 0));
                did[2] += f64::from(u8::from(is.2 && !was.2));
            }
            let creeps: Vec<(u8, f64, f64)> = w.creeps.bodies().map(|c| (c.1, c.2, c.3)).collect();
            let all: Vec<(u32, u8, f64, f64, f64)> = s.players.values().filter(|p| p.bot.is_some()).map(|p| (p.k, u8::from(p.k % 2 == 1), p.s.x, p.s.y, p.s.h.unwrap_or(100.0))).map(|p| (p.0, ((p.0 - draft_bot::AI - 1) % 2) as u8, p.2, p.3, p.4)).collect();
            if j % 200 == 0 && std::env::var("AI_SEE").is_ok() && (0..2).any(|b| crate::draft_war::laid_open(&w.towers[b])) {
                let mut l: Vec<String> = all.iter().map(|q| format!("{}{}:{:.0},{:.0}h{:.0}", ["b", "r"][usize::from(q.1)], q.0 % 10, q.2, q.3, q.4)).collect();
                l.sort();
                println!("  {}s f{:.0?} t{:.0?} {}", j / 10, w.fountain, w.towers, l.join(" "));
            }
            for (k, side, x, y, h) in &all {
                if *h <= 0.0 {
                    were.remove(k);
                    continue;
                }
                up += 1.0;
                let base = crate::draft_war::seen(usize::from(*side), *x, *y).0;
                home += f64::from(u8::from(base < 13.0));
                wild += f64::from(u8::from(draft_bot::den(draft_bot::cell(*x, *y))));
                let g = s.players.values().find(|p| p.k == *k).map_or(0, |p| p.s.g);
                let r = rooted.entry(*k).or_insert((*x, *y, g, 0));
                if (r.0 - x).hypot(r.1 - y) > 1.0 || r.2 != g || base < 13.0 {
                    *r = (*x, *y, g, 0);
                }
                r.3 += 1;
                if r.3 > 55 {
                    did[5] += 1.0;
                }
                if r.3 == 70 && std::env::var("AI_ROOT").is_ok() {
                    let p = s.players.values().find(|p| p.k == *k).unwrap();
                    let near: Vec<String> = all.iter().filter(|q| q.0 != *k && (q.2 - x).hypot(q.3 - y) < 24.0).map(|q| format!("{}{:.0},{:.0}h{:.0}", if q.1 == *side { "mate" } else { "foe" }, q.2, q.3, q.4)).collect();
                    println!("  {}s {} {} at {x:.1},{y:.1} h{h:.0} | {} | {} creeps {:?}", j / 10, p.s.c, side, p.mind().unwrap().state(), near.join(" "), creeps.iter().filter(|c| (c.1 - x).hypot(c.2 - y) < 16.0).map(|c| (c.0 == *side, (c.1 - x).hypot(c.2 - y).round())).collect::<Vec<_>>());
                }
                let quiet = all.iter().all(|q| q.1 == *side || q.4 <= 0.0 || (q.2 - x).hypot(q.3 - y) > 15.0) && creeps.iter().all(|c| c.0 == *side || (c.1 - x).hypot(c.2 - y) > 12.0);
                let right = if (x - 28.0).abs() < 8.0 { lone.get(k).is_some_and(|l| l.1) } else { *x > 28.0 };
                let l = lone.entry(*k).or_insert((0, right));
                did[4] += f64::from(u8::from(l.1 != right && base > 13.0));
                *l = (if quiet && base > 13.0 { l.0 + 1 } else { 0 }, right);
                did[3] += f64::from(u8::from(l.0 > 250));
                let e = were.entry(*k).or_insert((*x, *y, 0));
                if !quiet || (e.0 - x).hypot(e.1 - y) > 2.0 || base < 13.0 {
                    *e = (*x, *y, 0);
                } else {
                    e.2 += 1;
                    // (five seconds of Recall are no waiting)
                    waits += f64::from(u8::from(e.2 > 52));
                }
            }
        }
        let w = &s.wars["m7"];
        ([waits / up, wild / up, home / up], [w.towers[0].iter().sum::<f64>() + w.fountain[0], w.towers[1].iter().sum::<f64>() + w.fountain[1]], None, end(&s, did, up))
    }

    /// `n` AI players (the last of them is who `seed` says, and so on) go for the Ape Titan at this minute, as grown and as rich as they are by then on the average (docs/APE-TITAN-PLAN.md), five on the other side who stay at home: how many seconds from the first
    /// blow to the last, and how often one of them fell.
    fn ape_fight(n: u32, minute: u64, seed: u32) -> (Option<f64>, u32) {
        let (mut s, t) = (Stage::new(), Instant::now());
        let l: Vec<&str> = draft_bot::cast().collect();
        let mut mem = Vec::new();
        for i in 1..=5u32 {
            s.join(format!("p{i}"), Some(i64::from(i)), format!("P{i}"), String::new(), t);
            mem.push((i, 1));
        }
        for i in 0..n {
            let (k, c) = (draft_bot::AI + 1 + i, l[((i * 3 + seed) as usize) % l.len()]);
            let live = Live { c: c.into(), r: "m7".into(), m: "stand".into(), h: Some(100.0), ..Default::default() };
            let p = Player { k, who: None, name: draft_bot::name(c).into(), pic: String::new(), at: t, checked: t, hurt: 0.0, shurt: [0.0; SHADES], dark: [None; SHADES], slow: 0, push: (0, 0.0, 0.0), mend: 0.0, chill: 0, cold: (0.0, 0.0), cover: (0, 0.0, 0.0), crits: (0, 0), spoke: None, camp: None, bot: Some(Brain::new(1, k)), away: false, stand: None, last: t, fell: None, s: live };
            s.players.insert(format!("ai {k}"), p);
            mem.push((k, 0));
        }
        s.matches.insert(7, Match { mode: "custom".into(), host: 1, mem, inv: vec![], pick: None, set: vec![], order: vec![], picks: vec![], wait: None, load: None, rd: vec![], began: true });
        let (mut from, mut falls, mut down) = (None, 0, HashMap::new());
        for j in 0..6000u32 {
            let now = t + Duration::from_millis(100 * u64::from(j));
            for i in 1..=5u32 {
                let me = Live { r: "m7".into(), y: -56.0, h: Some(100.0), ..at(25.0 + f64::from(i)) };
                s.tick(&format!("p{i}"), me.clean(), now).unwrap();
            }
            if j == 0 {
                let w = s.wars.get_mut("m7").unwrap();
                w.levels.older(minute * 60);
                w.shop.luck(u64::from(seed) + 5);
                let (level, gold) = [(1, 0), (5, 1000), (10, 2100), (15, 3400), (20, 4900)].iter().zip([1u32, 4, 9, 12, 15]).filter(|g| g.0 .0 <= minute).map(|g| (g.1, g.0 .1)).next_back().unwrap_or((1, 0));
                for k in (0..n).map(|i| draft_bot::AI + 1 + i) {
                    while w.levels.level(k) < level {
                        w.levels.creep(k, 10.0);
                    }
                    (0..gold / 200).for_each(|_| w.shop.other(k));
                }
                let mut a = draft_ape::Ape::new(seed * 77 + n);
                (a.kept, a.planned) = (true, Some([j > 50, false]));
                w.ape = Some(a);
            }
            if j == 60 {
                // (they have bought what they can; now they stand by his ring)
                for (i, p) in s.players.values_mut().filter(|p| p.bot.is_some()).enumerate() {
                    (p.s.x, p.s.y) = (14.0 + i as f64, 18.0 + i as f64 * 1.5);
                }
                s.wars.get_mut("m7").unwrap().ape.as_mut().unwrap().planned = Some([true, false]);
            }
            let a = s.wars["m7"].ape.as_ref().unwrap();
            if from.is_none() && a.left < a.whole {
                from = Some(j);
            }
            for p in s.players.values().filter(|p| p.bot.is_some()) {
                let is = p.s.h == Some(0.0);
                falls += u32::from(is && !down.insert(p.k, is).unwrap_or(false));
                down.insert(p.k, is);
            }
            if a.fell > 0 {
                return (from.map(|f| f64::from(j - f) / 10.0), falls);
            }
        }
        (None, falls)
    }

    /// Numbers to try: APE_SET="ape.health=2000,ape.more=350".
    fn ape_set() {
        for (k, v) in std::env::var("APE_SET").unwrap_or_default().split(',').filter_map(|s| s.split_once('=')) {
            crate::draft_tune::put(k, v.parse().unwrap());
        }
    }

    /// How long he takes them: `cargo test --release how_long_the_ape_takes -- --ignored --nocapture`.
    #[test]
    #[ignore]
    fn how_long_the_ape_takes() {
        ape_set();
        let some = |key: &str, own: &[u64]| std::env::var(key).map_or(own.to_vec(), |v| v.split(',').filter_map(|x| x.parse().ok()).collect());
        let many = some("APE_FIGHTS", &[16])[0] as u32;
        for minute in some("APE_MINUTES", &[1, 5, 10, 15, 20]) {
            for n in some("APE_HEROES", &[1, 2, 3, 5]).into_iter().map(|n| n as u32) {
                let l: Vec<(Option<f64>, u32)> = std::thread::scope(|s| (0..8).map(|part| s.spawn(move || (0..many / 8).map(|i| ape_fight(n, minute, part + 8 * i)).collect::<Vec<_>>())).collect::<Vec<_>>().into_iter().flat_map(|h| h.join().unwrap()).collect());
                let mut t: Vec<f64> = l.iter().filter_map(|x| x.0).collect();
                t.sort_by(f64::total_cmp);
                println!("minute {minute}, {n}: {} of {} won, middle {:.0} s, from {:.0} to {:.0}, {:.1} falls", t.len(), l.len(), t.get(t.len() / 2).copied().unwrap_or(f64::NAN), t.first().copied().unwrap_or(f64::NAN), t.last().copied().unwrap_or(f64::NAN), f64::from(l.iter().map(|x| x.1).sum::<u32>()) / l.len() as f64);
            }
        }
    }

    /// Whole battles of ten AI players with him in it: who takes him, when, how long they need, and whether the first win decides it: `cargo test --release how_the_ape_decides -- --ignored --nocapture` (by itself: it sets his numbers for all).
    #[test]
    #[ignore]
    fn how_the_ape_decides() {
        ape_set();
        let many: u32 = std::env::var("APE_BATTLES").ok().and_then(|s| s.parse().ok()).unwrap_or(40);
        let l: Vec<&str> = draft_bot::cast().collect();
        let one = |seed: u32| {
            let (mut s, t) = (Stage::new(), Instant::now());
            s.join("aaa".into(), Some(1), "Ana".into(), String::new(), t);
            let mut mem = vec![(1, 2)];
            for i in 0..10u32 {
                let (k, c) = (draft_bot::AI + 1 + i, l[((i * 3 + seed * 5 + (seed / 8) * (i + 1)) as usize) % l.len()]);
                let live = Live { c: c.into(), r: "m7".into(), m: "stand".into(), h: Some(100.0), ..Default::default() };
                let p = Player { k, who: None, name: draft_bot::name(c).into(), pic: String::new(), at: t, checked: t, hurt: 0.0, shurt: [0.0; SHADES], dark: [None; SHADES], slow: 0, push: (0, 0.0, 0.0), mend: 0.0, chill: 0, cold: (0.0, 0.0), cover: (0, 0.0, 0.0), crits: (0, 0), spoke: None, camp: None, bot: Some(Brain::new(1, k)), away: false, stand: None, last: t, fell: None, s: live };
                s.players.insert(format!("ai {k}"), p);
                mem.push((k, (i % 2) as u8));
            }
            // (whoever keeps the battle going isn't in it: on neither side, far off, down)
            s.matches.insert(7, Match { mode: "custom".into(), host: 1, mem, inv: vec![], pick: None, set: vec![], order: vec![], picks: vec![], wait: None, load: None, rd: vec![], began: true });
            let (mut won, mut fell, mut from, mut less) = (Vec::new(), 0, None, [0.0; 2]);
            for j in 0..24_000u32 {
                let now = t + Duration::from_millis(100 * u64::from(j));
                let me = Live { r: "m7".into(), y: 134.0, h: Some(0.0), ..at(73.0) };
                s.tick("aaa", me.clean(), now).unwrap();
                if j == 0 {
                    s.wars.get_mut("m7").unwrap().shop.luck(u64::from(seed) + 5);
                }
                let w = &s.wars["m7"];
                if let Some(x) = w.won {
                    return (won, Some(x.0), f64::from(j) / 600.0);
                }
                let a = w.ape.as_ref().unwrap();
                if a.left < a.whole && from.is_none() {
                    from = Some(j);
                } else if a.st == draft_ape::State::Rest {
                    from = None;
                }
                if a.fell > fell {
                    fell = a.fell;
                    let side = usize::from(a.winner.0);
                    won.push((f64::from(j) / 600.0, a.winner.0, f64::from(j - from.unwrap_or(j)) / 10.0, less[side] > 0.0));
                    from = None;
                }
                less = w.behind();
            }
            (won, None, 40.0)
        };
        let (mut all, mut first, mut behind, mut n) = (Vec::new(), [0, 0], 0, 0);
        let one = &one;
        let played: Vec<_> = (0..many).collect::<Vec<_>>().chunks(8).flat_map(|c| std::thread::scope(|s| c.iter().map(|seed| s.spawn(move || one(*seed))).collect::<Vec<_>>().into_iter().map(|h| h.join().unwrap()).collect::<Vec<_>>())).collect();
        for (seed, (won, end, long)) in played.into_iter().enumerate() {
            println!("{seed}: {} {long:.1} min; {}", end.map_or("nobody".into(), |e| format!("side {e}")), won.iter().map(|w| format!("{:.1} min side {} in {:.0} s{}", w.0, w.1, w.2, if w.3 { " (behind)" } else { "" })).collect::<Vec<_>>().join(", "));
            if let (Some(w), Some(e)) = (won.first(), end) {
                first[usize::from(w.1 == e)] += 1;
            }
            behind += won.iter().filter(|w| w.3).count();
            n += won.len();
            all.push(long);
        }
        all.sort_by(f64::total_cmp);
        println!("the side that took him first won {} of {}; taken {:.1} times a battle, {} of {n} by the side that was behind; a battle is {:.1} min (middle)", first[1], first[0] + first[1], n as f64 / f64::from(many), behind, all[all.len() / 2]);
    }

    /// Whole battles of ten AI players, one of them somebody (HERO, else Nerea) who is in it once, the other nine drawn by lot from the rest, nobody twice on a side; every line-up is fought twice, the second time from the other ends of the map. How
    /// often each hero's side wins, counted where only one side has them: `HERO_PAIRS=500 cargo test --release how_the_heroes_decide -- --ignored --nocapture` (by itself; TUNE="c.nerea.hp=110,p.nerea.basic=7,..." sets numbers for all).
    #[test]
    #[ignore]
    fn how_the_heroes_decide() {
        // (LIVE=a copy of what GET /arcade/draft-game/tune answers: the owner's own numbers, by which the game really goes. What TUNE says counts over it; "p.kaede.basic=8" is a character's stat)
        let live: Value = std::env::var("LIVE").ok().map_or(Value::Null, |f| serde_json::from_str(&std::fs::read_to_string(f).unwrap()).unwrap());
        let mut people = live["people"].as_object().cloned().unwrap_or_default();
        for (k, v) in live["set"].as_object().into_iter().flatten() {
            crate::draft_tune::put(k, v.as_f64().unwrap());
        }
        for (k, v) in std::env::var("TUNE").unwrap_or_default().split(',').filter_map(|s| s.split_once('=')) {
            let v: f64 = v.parse().unwrap();
            match k.strip_prefix("p.").and_then(|k| k.split_once('.')) {
                Some((id, stat)) => drop(people.entry(id).or_insert(json!({})).as_object_mut().unwrap().insert(stat.into(), json!(v))),
                None => crate::draft_tune::put(k, v),
            }
        }
        crate::draft_tune::people(Value::Object(people));
        let (pairs, first): (u32, u32) = (std::env::var("HERO_PAIRS").ok().and_then(|s| s.parse().ok()).unwrap_or(60), std::env::var("HERO_FROM").ok().and_then(|s| s.parse().ok()).unwrap_or(0));
        let hero: &'static str = std::env::var("HERO").map_or("nerea", |s| s.leak());
        let all: Vec<&'static str> = draft_bot::cast().filter(|c| *c != hero).collect();
        // who wins (0 the blue side, 1 the red), after how many minutes, and the hero's kills, falls and helps
        let one = |seed: u32, turned: bool| {
            let mut dice = u64::from(seed) * 0x9E37_79B9_7F4A_7C15 + 0x1234_5678_9ABC_DEF1;
            let mut roll = |n: usize| {
                dice ^= dice << 13;
                dice ^= dice >> 7;
                dice ^= dice << 17;
                ((dice >> 20) % n as u64) as usize
            };
            let mut sides: [Vec<&'static str>; 2] = [vec![hero], vec![]];
            for side in &mut sides {
                while side.len() < 5 {
                    let c = all[roll(all.len())];
                    if !side.contains(&c) {
                        side.push(c);
                    }
                }
                for i in (1..5).rev() {
                    side.swap(i, roll(i + 1));
                }
            }
            if turned {
                sides.swap(0, 1);
            }
            let (mut s, t) = (Stage::new(), Instant::now());
            s.join("aaa".into(), Some(1), "Ana".into(), String::new(), t);
            let (mut mem, mut me) = (vec![(1, 2)], 0);
            for i in 0..10u32 {
                let (k, c) = (draft_bot::AI + 1 + i + seed % 100_000 * 16, sides[(i % 2) as usize][(i / 2) as usize]);
                if c == hero {
                    me = k;
                }
                let live = Live { c: c.into(), r: "m7".into(), m: "stand".into(), h: Some(100.0), ..Default::default() };
                let p = Player { k, who: None, name: draft_bot::name(c).into(), pic: String::new(), at: t, checked: t, hurt: 0.0, shurt: [0.0; SHADES], dark: [None; SHADES], slow: 0, push: (0, 0.0, 0.0), mend: 0.0, chill: 0, cold: (0.0, 0.0), cover: (0, 0.0, 0.0), crits: (0, 0), spoke: None, camp: None, bot: Some(Brain::new(1, k)), away: false, stand: None, last: t, fell: None, s: live };
                s.players.insert(format!("ai {k}"), p);
                mem.push((k, (i % 2) as u8));
            }
            s.matches.insert(7, Match { mode: "custom".into(), host: 1, mem, inv: vec![], pick: None, set: vec![], order: vec![], picks: vec![], wait: None, load: None, rd: vec![], began: true });
            let mut end = (None, 40.0, [0.0; 3]);
            for j in 0..24_000u32 {
                let now = t + Duration::from_millis(100 * u64::from(j));
                let told = s.tick("aaa", Live { r: "m7".into(), y: 134.0, h: Some(0.0), ..at(73.0) }.clean(), now).unwrap();
                if j == 0 {
                    s.wars.get_mut("m7").unwrap().shop.luck(u64::from(seed) + 5);
                }
                let won = s.wars["m7"].won;
                if won.is_some() || j == 23_999 {
                    let kd = told["war"]["kd"].as_array().and_then(|l| l.iter().find(|q| q[0].as_u64() == Some(u64::from(me))).cloned()).unwrap_or(Value::Null);
                    end = (won.map(|w| w.0), f64::from(j) / 600.0, [4, 5, 6].map(|i| kd[i].as_f64().unwrap_or(0.0)));
                    break;
                }
            }
            (sides, end)
        };
        let next = std::sync::atomic::AtomicU32::new(0);
        let (one, next) = (&one, &next);
        let played: Vec<_> = std::thread::scope(|s| {
            let l: Vec<_> = (0..6).map(|_| s.spawn(move || {
                let mut l = Vec::new();
                loop {
                    let i = next.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
                    if i >= pairs * 2 {
                        return l;
                    }
                    l.push(one(first + i / 2, i % 2 == 1));
                }
            })).collect();
            l.into_iter().flat_map(|h| h.join().unwrap()).collect()
        });
        let (mut of, mut blue, mut none, mut long, mut did): (std::collections::BTreeMap<&str, (u32, u32)>, u32, u32, f64, [f64; 3]) = (Default::default(), 0, 0, 0.0, [0.0; 3]);
        for (sides, (won, min, kd)) in &played {
            long += min;
            (0..3).for_each(|i| did[i] += kd[i]);
            let Some(w) = won else {
                none += 1;
                continue;
            };
            blue += u32::from(*w == 0);
            for c in all.iter().copied().chain([hero]) {
                let has = [0, 1].map(|b| sides[b].contains(&c));
                if has[0] != has[1] {
                    let e = of.entry(c).or_default();
                    (e.0, e.1) = (e.0 + u32::from(has[usize::from(*w)]), e.1 + 1);
                }
            }
        }
        let n = played.len() as f64;
        println!("{} battles, {none} without an end, {:.1} min each; blue wins {:.1}%; {hero} a battle: {:.1?} (kills, falls, helps as the page has them)", played.len(), long / n, 100.0 * f64::from(blue) / (n - f64::from(none)), did.map(|d| d / n));
        for (c, (w, n)) in of {
            let (p, n) = (f64::from(w) / f64::from(n), f64::from(n));
            println!("  {c:9} {:.1}% of {n}, give or take {:.1}", p * 100.0, 196.0 * (p * (1.0 - p) / n).sqrt());
        }
    }

    /// Through the pages' own messages: a person's blows, holds and blessing, an AI player beside them who is struck, and what everybody is told.
    #[test]
    fn the_ape_titan_by_message() {
        let (mut s, t) = (Stage::new(), Instant::now());
        for (id, who) in [("aaa", 1), ("bbb", 2)] {
            s.join(id.into(), Some(who), id.into(), String::new(), t);
        }
        let k = draft_bot::AI + 1;
        let live = Live { c: "taurion".into(), r: "m7".into(), m: "stand".into(), h: Some(100.0), ..Default::default() };
        s.players.insert("ai".into(), Player { k, who: None, name: "AI".into(), pic: String::new(), at: t, checked: t, hurt: 0.0, shurt: [0.0; SHADES], dark: [None; SHADES], slow: 0, push: (0, 0.0, 0.0), mend: 0.0, chill: 0, cold: (0.0, 0.0), cover: (0, 0.0, 0.0), crits: (0, 0), spoke: None, camp: None, bot: Some(Brain::new(1, k)), away: false, stand: None, last: t, fell: None, s: live });
        s.matches.insert(7, Match { mode: "custom".into(), host: 1, mem: vec![(1, 0), (k, 0), (2, 1)], inv: vec![], pick: None, set: vec![], order: vec![], picks: vec![], wait: None, load: None, rd: vec![], began: true });
        let on = |x: f64, hits: Vec<(u32, f64)>| Live { r: "m7".into(), y: 28.0, hits, ..at(x) }.clean();
        draft_ape::OFF.set(true);
        let told = s.tick("aaa", on(25.0, vec![(draft_ape::K, 50.0)]), t).unwrap();
        assert!(told["war"].get("ap").is_none(), "switched off: not a word, and a blow on him is nothing");
        draft_ape::OFF.set(false);
        let mut a = draft_ape::Ape::new(1);
        (a.kept, a.planned) = (true, Some([false; 2]));
        s.wars.get_mut("m7").unwrap().ape = Some(a);
        let (mut seen, mut hurt, mut j) = (std::collections::HashSet::new(), 0.0, 0u64);
        loop {
            j += 1;
            let now = t + Duration::from_millis(100 * j);
            let mut me = on(25.0, if j % 5 == 0 { vec![(draft_ape::K, 5.0), (draft_ape::K, 5.0)] } else { vec![] });
            me.ah = 1;
            let a = s.tick("aaa", me, now).unwrap()["war"]["ap"].clone();
            let b = s.tick("bbb", on(60.0, vec![]), now).unwrap()["war"]["ap"].clone();
            assert_eq!(a, b, "both see the same");
            if let Some(n) = a["a"]["id"].as_str() {
                seen.insert(n.to_string());
            }
            // (it stands by him, and does nothing but what anybody does to get out of the way)
            if let Some(p) = s.players.get_mut("ai") {
                hurt = p.hurt.max(hurt);
                if p.s.h != Some(0.0) && j % 10 == 0 {
                    (p.s.x, p.s.y) = (30.0, 28.0);
                }
            }
            assert_eq!(s.players["aaa"].hurt, 0.0, "a person's own game judges it");
            if a["st"] == json!("fall") || j > 4000 {
                break;
            }
        }
        assert!(j < 4000 && seen.len() >= 4 && hurt > 5.0, "{j} {seen:?} {hurt}");
        let told = s.tick("aaa", on(25.0, vec![]), t + Duration::from_millis(100 * j + 100)).unwrap();
        assert_eq!((told["war"]["ap"]["won"].clone(), told["war"]["ap"]["bl"][0].as_u64()), (json!([1, 0, 1]), Some(0)));
        assert!(told["war"]["ap"]["bl"][2].as_array().unwrap().contains(&json!(1)) && told["war"]["kd"][0][4] == json!(0));
    }

    /// How they play, in figures: `cargo test how_the_ai_plays -- --ignored --nocapture`.
    #[test]
    #[ignore]
    fn how_the_ai_plays() {
        for seed in std::env::var("AI_SEED").ok().and_then(|s| s.parse().ok()).map_or(0..6, |s: u32| s..s + 1) {
            let (p, towers, won, d) = ai_battle(std::env::var("AI_SECS").ok().and_then(|s| s.parse().ok()).unwrap_or(900), seed);
            println!("AI {seed}: standing about {:.0}%, titans' ground {:.0}%, at home {:.0}%, towers left {towers:.0?}, won after {won:.0?}; jumps {:.0}, spells {:.0}, falls {:.0}, level {:.1}, items {:.0} gold; alone for long {:.0}%, from side to side {:.1} in ten minutes, rooted {:.1}%", p[0] * 100.0, p[1] * 100.0, p[2] * 100.0, d[0], d[1], d[2], d[3], d[4], d[5] * 100.0, d[6], d[7] * 100.0);
        }
    }

    #[test]
    fn a_side_never_hurts_its_own() {
        let (mut s, t) = (Stage::new(), Instant::now());
        for (id, who) in [("aaa", 1), ("bbb", 2), ("ccc", 3)] {
            s.join(id.into(), Some(who), id.into(), String::new(), t);
        }
        s.matches.insert(7, Match { mode: "custom".into(), host: 1, mem: vec![(1, 0), (2, 0), (3, 1)], inv: vec![], pick: None, set: vec![], order: vec![], picks: vec![], wait: None, load: None, rd: vec![], began: true });
        let on = |hits: Vec<(u32, f64)>| Live { r: "m7".into(), hits, ..at(1.0) }.clean();
        for id in ["bbb", "ccc", "aaa"] {
            s.tick(id, on(if id == "aaa" { vec![(2, 9.0), (3, 9.0)] } else { vec![] }), t);
        }
        assert_eq!((s.tick("bbb", on(vec![]), t).unwrap()["hurt"].as_f64(), s.tick("ccc", on(vec![]), t).unwrap()["hurt"].as_f64()), (Some(0.0), Some(9.0)));
        // a turn that runs out: they have what they were, or else one that is free; with a side empty it is back to its lobby
        let as_ = HashMap::from([(1, "emissary".to_string()), (2, "emissary".to_string())]);
        let mut m = Match { mode: "custom".into(), host: 1, mem: vec![(1, 0), (2, 1)], inv: vec![], pick: None, set: vec![], order: vec![], picks: vec![], wait: None, load: None, rd: vec![], began: false };
        m.start(t);
        m.check(t + TURN, &as_);
        assert_eq!((m.picks.clone(), m.turn()), (vec![(1, "emissary".to_string())], Some(2)));
        m.check(t + TURN + TURN, &as_);
        assert_eq!((m.picks[1].1.as_str(), m.turn(), m.wait.is_some()), ("kaede", None, true), "theirs was taken");
        m.mem.pop();
        m.check(t + TURN + TURN, &as_);
        assert!(!m.began && m.pick.is_none() && m.picks.is_empty());
        // two of them gone quiet: the one left has it
        // (silent a while, as a phone is that loads the battle: their place is kept, but nobody sees them)
        let later = t + GONE + Duration::from_millis(1);
        let c = s.tick("ccc", on(vec![]), later).unwrap();
        assert_eq!((s.matches[&7].mem.len(), s.matches[&7].host, c["people"].as_array().unwrap().len(), c["on"].as_u64()), (3, 1, 2, Some(1)), "an AI minds the two others for now");
        let later = t + kept() + Duration::from_millis(1);
        {
            let c = s.players.get_mut("ccc").unwrap();
            (c.at, c.last) = (later, later);
        }
        s.tidy(later);
        assert_eq!((s.matches[&7].host, s.matches[&7].mem.len(), s.players.values().filter(|p| p.bot.is_some()).count()), (3, 3, 2), "AI players now");
    }

    /// The owner, 15 Dec 2026: "Coming back after losing connection. I found no sign of this in the game. Phones drop out often, so I'd test what happens now, then let players return to the same match."
    #[test]
    fn whoever_drops_out_of_a_battle_comes_back_to_the_same_place() {
        let t = Instant::now();
        let sec = Duration::from_secs;
        let begun = || {
            let mut s = Stage::new();
            for (id, who) in [("aaa", 1), ("bbb", 2)] {
                s.join(id.into(), Some(who), id.into(), String::new(), t);
            }
            s.matches.insert(7, Match { mode: "custom".into(), host: 1, mem: vec![(1, 0), (2, 1)], inv: vec![], pick: None, set: vec![], order: vec![], picks: vec![(1, "kaede".into())], wait: None, load: None, rd: vec![], began: true });
            s.tick("aaa", Live { r: "m7".into(), ..at(1.0) }.clean(), t);
            s.tick("bbb", Live { r: "m7".into(), ..at(2.0) }.clean(), t);
            s
        };
        let on = |r: &str| Live { r: r.into(), ..at(28.0) }.clean();
        let mut s = begun();
        s.wars.get_mut("m7").unwrap().shop.titan(1);
        let gold = |v: &Value| v["war"]["shop"]["g"].as_f64().unwrap_or(0.0);
        let had = gold(&s.tick("aaa", on("m7"), t).unwrap());
        // the page is closed: their place is kept, nobody sees them, and everybody is told
        s.bye("aaa", false);
        let mut b = Value::Null;
        for i in 1..=60 {
            b = s.tick("bbb", on("m7"), t + sec(i)).unwrap();
        }
        assert_eq!((b["people"][0]["ai"].as_bool(), b["on"].as_u64(), b["war"]["won"].is_null()), (Some(true), Some(1), true), "an AI plays for them, and their side hasn't lost");
        let kd = b["war"]["kd"].as_array().unwrap().clone();
        assert_eq!(kd.iter().map(|q| (q[0].as_u64().unwrap(), q[8].as_u64().unwrap())).collect::<Vec<_>>(), [(1, 1), (2, 0)]);
        // somebody else can't have it, nor can anybody have the place of one who is there
        assert!(!s.back("aaa", Some(9), "thief", t + sec(60)) && !s.back("bbb", Some(2), "twice", t + sec(60)));
        // a new page of theirs: the same number, told where to go, and all they had when they are there
        assert!(s.back("aaa", Some(1), "new", t + sec(60)) && !s.players.contains_key("aaa"));
        let a = s.tick("new", on("lobby"), t + sec(60)).unwrap();
        assert_eq!((a["k"].as_u64(), a["back"]["r"].as_str(), a["back"]["c"].as_str(), a["game"]["n"].as_u64()), (Some(1), Some("m7"), Some("kaede"), Some(7)));
        assert!(a["war"].is_null());
        // there, they watch it until they touch it; then they have it where it stands
        let a = s.tick("new", on("m7"), t + sec(61)).unwrap();
        assert_eq!((a["ai"].as_u64(), a["mine"].is_null()), (Some(2), true));
        let a = s.tick("new", Live { take: true, ..on("m7") }, t + sec(62)).unwrap();
        assert!(a["mine"]["cd"][1].as_f64().unwrap() > 0.0 && a["ai"].is_null() && s.players["new"].stand.is_none(), "{}", a["mine"]);
        assert!(a["back"].is_null() && had >= 300.0 && a["war"]["shop"]["all"].to_string().len() > 12, "{had} {}", a["war"]["shop"]);
        assert_eq!(s.tick("bbb", on("m7"), t + sec(62)).unwrap()["people"][0]["k"].as_u64(), Some(1));
        // another device of the same member, without the secret
        s.bye("new", false);
        assert!(s.back("", Some(1), "pc", t + sec(63)) && s.players["pc"].k == 1);
        // only out of sight, and back with the same secret
        s.tick("pc", Live { take: true, ..on("m7") }, t + sec(64));
        s.bye("pc", true);
        s.tick("bbb", on("m7"), t + sec(70));
        assert!(s.players["pc"].stand.as_ref().is_some_and(|b| b.asleep), "too soon to play for them: it only minds their character");
        let a = s.tick("pc", Live { take: true, ..on("m7") }, t + sec(70)).unwrap();
        assert_eq!((a["k"].as_u64(), a["mine"]["x"].as_f64()), (Some(1), s.players["pc"].s.x.into()));
        // here, but touching nothing: the same, and one touch is enough
        let idle = |v: f64| Live { idle: v, ..on("m7") };
        assert!(s.tick("pc", idle(44.0), t + sec(71)).unwrap()["ai"].is_null());
        s.tick("pc", idle(46.0), t + sec(73));
        assert_eq!(s.tick("pc", idle(47.0), t + sec(74)).unwrap()["ai"].as_u64(), Some(2));
        // (their own page asking must not put the character back where it was)
        let from = (s.players["pc"].s.x, s.players["pc"].s.y);
        for i in 1..10 {
            s.tick("pc", idle(47.0), t + sec(74) + Duration::from_millis(100 * i));
        }
        let to = (s.players["pc"].s.x, s.players["pc"].s.y);
        assert!((to.0 - from.0).hypot(to.1 - from.1) > 1.0, "it goes: {from:?} {to:?}");
        assert!(!s.tick("pc", Live { take: true, ..on("m7") }, t + sec(75)).unwrap()["mine"].is_null());
        assert!(s.tick("pc", on("m7"), t + sec(75)).unwrap()["ai"].is_null());
        // too long: the AI keeps it, and they can't come back
        s.bye("pc", true);
        let mut w = Value::Null;
        for i in 0..=(kept().as_secs() + 20) {
            w = s.tick("bbb", on("m7"), t + sec(76 + i)).unwrap()["war"].clone();
        }
        assert!(w["won"].is_null() && !s.players.contains_key("pc") && s.matches[&7].mem.len() == 2);
        assert_eq!(w["kd"][0][8].as_u64(), Some(0), "it is an AI player now, nobody who is away");
        assert!(!s.back("pc", Some(1), "late", t + sec(260)));
        s.wars.get_mut("m7").unwrap().give(0, "gave", t);
        // from a battle that is over, or from the lobby, a page that closes is gone at once
        s.bye("bbb", false);
        assert!(!s.players.contains_key("bbb"));
        s.join("ccc".into(), Some(3), "C".into(), String::new(), t + sec(400));
        s.tick("ccc", on("lobby"), t + sec(400));
        s.bye("ccc", true);
        assert!(!s.players.contains_key("ccc"));
    }

    #[test]
    fn the_casual_game_waits_for_whoever_comes_back() {
        let (mut s, t) = (Stage::new(), Instant::now());
        s.join("aaa".into(), None, "A".into(), String::new(), t);
        s.tick("aaa", at(1.0), t);
        s.wars.get_mut("field").unwrap().levels.titan(1, t);
        s.bye("aaa", false);
        let later = t + Duration::from_secs(40);
        assert!(s.back("aaa", None, "new", later));
        assert_eq!(s.tick("new", Live { r: "lobby".into(), ..at(1.0) }.clean(), later).unwrap()["back"]["r"].as_str(), Some("field"));
        let a = s.tick("new", at(1.0), later).unwrap();
        assert!(a["war"]["lv"]["all"][0][1].as_u64().unwrap() >= 2, "{}", a["war"]["lv"]);
        // whoever goes back to the lobby has left it
        s.tick("new", Live { r: "lobby".into(), ..at(1.0) }.clean(), later);
        s.bye("new", false);
        assert!(s.players.is_empty());
    }

    #[test]
    fn one_tap_tells_ones_own_side_and_nobody_else() {
        let (mut s, t) = (Stage::new(), Instant::now());
        for (id, who) in [("aaa", 1), ("bbb", 2), ("ccc", 3)] {
            s.join(id.into(), Some(who), id.into(), String::new(), t);
        }
        s.matches.insert(7, Match { mode: "custom".into(), host: 1, mem: vec![(1, 0), (2, 0), (3, 1)], inv: vec![], pick: None, set: vec![], order: vec![], picks: vec![], wait: None, load: None, rd: vec![], began: true });
        let on = |k: Option<u8>, x: f64| Live { r: "m7".into(), act: k.map(|k| Act { what: "signal".into(), t: k, x, ..Act::default() }), ..at(11.0) }.clean();
        for id in ["aaa", "bbb", "ccc"] {
            s.tick(id, on(None, 0.0), t);
        }
        let a = s.tick("aaa", on(Some(2), 0.0), t).unwrap();
        assert_eq!(a["war"]["sg"], json!([[1, 1, 2, 11.0, 30.0]]), "where they stand");
        assert_eq!(s.tick("bbb", on(None, 0.0), t).unwrap()["war"]["sg"].as_array().unwrap().len(), 1);
        assert_eq!(s.tick("ccc", on(None, 0.0), t).unwrap()["war"]["sg"].as_array().unwrap().len(), 0);
        // not again at once; then another, at a place of its own; no such thing as a ninth kind
        assert_eq!(s.tick("aaa", on(Some(0), 0.0), t).unwrap()["war"]["sg"].as_array().unwrap().len(), 1);
        let u = t + Duration::from_secs(3);
        assert_eq!(s.tick("aaa", on(Some(3), 1e9), u).unwrap()["war"]["sg"][1], json!([2, 1, 3, EDGE.1, 30.0]));
        assert_eq!(s.tick("bbb", on(Some(9), 0.0), u).unwrap()["war"]["sg"].as_array().unwrap().len(), 2);
    }

    #[test]
    fn a_match_is_left_only_by_giving_up_and_half_a_side_is_enough() {
        // a match under way with `n` on each side: 1 to n on the left, the others on the right
        let begun = |mode: &str, n: u32, t: Instant| {
            let mut s = Stage::new();
            for k in 1..=n * 2 {
                s.join(format!("p{k}"), Some(i64::from(k)), format!("P{k}"), String::new(), t);
            }
            s.matches.insert(7, Match { mode: mode.into(), host: 1, mem: (1..=n * 2).map(|k| (k, u8::from(k > n))).collect(), inv: vec![], pick: None, set: vec![], order: vec![], picks: vec![], wait: None, load: None, rd: vec![], began: true });
            for k in 1..=n * 2 {
                s.tick(&format!("p{k}"), Live { r: "m7".into(), ..at(1.0) }.clean(), t);
            }
            s
        };
        let say = |s: &mut Stage, k: u32, what: &str, v: u8, t: Instant| s.tick(&format!("p{k}"), Live { r: "m7".into(), act: Some(Act { what: what.into(), t: v, n: 7, mode: "custom".into(), ..Act::default() }), ..at(1.0) }.clean(), t).unwrap()["war"].clone();
        let end = |w: &Value| (w["won"].as_u64(), w["why"].as_str().unwrap_or("").to_string());
        let t = Instant::now();
        // one against one: nothing else lets them out, then one word ends it; after that they may go
        let mut s = begun("custom", 1, t);
        for what in ["leave", "make"] {
            assert_eq!(end(&say(&mut s, 1, what, 0, t)), (None, String::new()));
            assert!(s.matches[&7].has(1) && s.matches.len() == 1, "{what}");
        }
        assert_eq!(end(&say(&mut s, 1, "surrender", 0, t)), (Some(1), "gave".into()));
        assert_eq!(end(&say(&mut s, 2, "", 0, t)), (Some(1), "gave".into()));
        say(&mut s, 1, "leave", 0, t);
        assert!(!s.matches[&7].has(1));
        // one of two
        assert_eq!(end(&say(&mut begun("custom", 2, t), 4, "surrender", 0, t)), (Some(0), "gave".into()));
        // two of three; the other side neither sees it nor votes
        let mut s = begun("custom", 3, t);
        let w = say(&mut s, 1, "surrender", 0, t);
        assert_eq!((end(&w).0, w["sur"]["poll"]["by"].as_u64(), w["sur"]["need"].as_u64(), w["sur"]["n"].as_u64()), (None, Some(1), Some(2), Some(3)));
        assert!(say(&mut s, 4, "vote", 1, t)["sur"]["poll"].is_null());
        assert_eq!(end(&say(&mut s, 2, "vote", 0, t)).0, None);
        assert_eq!(end(&say(&mut s, 3, "vote", 1, t)), (Some(1), "gave".into()));
        // five a side: not in the first five minutes
        let mut s = begun("custom", 5, t);
        let w = say(&mut s, 1, "surrender", 0, t);
        assert_eq!((end(&w).0, w["sur"]["poll"].clone(), w["sur"]["wait"].as_u64(), w["sur"]["failed"].as_u64()), (None, Value::Null, Some(300), Some(0)));
        // later: two of five, three against: it goes on, and not again for five minutes
        s.wars.get_mut("m7").unwrap().levels.older(600);
        say(&mut s, 1, "surrender", 0, t);
        for (k, v) in [(2, 1), (3, 0), (4, 0), (5, 0)] {
            say(&mut s, k, "vote", v, t);
        }
        let w = say(&mut s, 1, "surrender", 0, t);
        assert_eq!((end(&w).0, w["sur"]["poll"].clone(), w["sur"]["wait"].as_u64(), w["sur"]["failed"].as_u64()), (None, Value::Null, Some(300), Some(1)));
        // nobody left on the other side: after a moment the battle is theirs
        let mut s = begun("custom", 1, t);
        s.players.remove("p2");
        assert_eq!(end(&say(&mut s, 1, "", 0, t)).0, None);
        s.players.get_mut("p1").unwrap().at = t + Duration::from_secs(15);
        assert_eq!(end(&say(&mut s, 1, "", 0, t + Duration::from_secs(15))), (Some(0), "left".into()));
        // a side that was empty from the start loses nothing; alone, one word ends it
        let mut s = begun("custom", 1, t);
        s.wars.clear();
        s.matches.get_mut(&7).unwrap().mem.retain(|m| m.0 == 1);
        s.players.remove("p2");
        say(&mut s, 1, "", 0, t);
        s.players.get_mut("p1").unwrap().at = t + Duration::from_secs(60);
        assert_eq!(end(&say(&mut s, 1, "", 0, t + Duration::from_secs(60))).0, None);
        assert_eq!(end(&say(&mut s, 1, "surrender", 0, t + Duration::from_secs(60))), (Some(1), "gave".into()));
    }

    #[test]
    fn they_pick_one_by_one_left_and_right_and_nobody_the_same() {
        let t = Instant::now();
        let mem: Vec<(u32, u8)> = (1..=10).map(|k| (k, u8::from(k > 5))).collect();
        let mut m = Match { mode: "custom".into(), host: 1, mem, inv: vec![], pick: None, set: vec![], order: vec![], picks: vec![], wait: None, load: None, rd: vec![], began: false };
        m.start(t);
        assert_eq!(m.order, [1, 6, 7, 2, 3, 8, 9, 4, 5, 10]);
        let all = crate::draft::playable();
        for (i, c) in all.iter().enumerate() {
            let k = m.turn().unwrap();
            assert!(m.free(k, c) && all[..i].iter().all(|x| !m.free(k, x)), "what is picked is gone, for both sides");
            m.choose(k, c, t);
        }
        // ten players, nine characters: the last has one their own side doesn't
        assert_eq!((all.len(), m.turn()), (9, Some(10)));
        let side = |m: &Match, t: u8| m.picks.iter().filter(|p| m.mem.iter().any(|x| x.0 == p.0 && x.1 == t)).map(|p| p.1.clone()).collect::<Vec<_>>();
        assert!(all.iter().all(|c| m.free(10, c) != side(&m, 1).contains(&c.to_string())));
        // somebody who leaves has no turn any more
        m.mem.retain(|x| x.0 != 10);
        assert_eq!(m.turn(), None);
        m.check(t, &HashMap::new());
        assert!(m.wait.is_some() && !m.began);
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
        assert_eq!((l.c.as_str(), l.x, l.y, l.z, l.f, l.m.as_str(), l.emo.as_str()), ("kaebde", 0.0, EDGE_Y.1, -2.0, 0.0, "stand", "scriptwave"));
        assert_eq!((l.w.as_str(), l.ct), ("bkatanabandagreatdea", -3));
        // in the lobby's town one stands further east than on the battle map, and nowhere past its wall
        let east = |r: &str| Live { r: r.into(), x: 9e9, ..Default::default() }.clean().x;
        assert_eq!((east("lobby"), east("field"), east("training")), (TOWN_EAST, EDGE.1, EDGE.1));
    }
}
