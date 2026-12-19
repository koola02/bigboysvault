//! The Ape Titan (the owner, 19 Dec 2026: "go for ape titan plan but reduce the buff after defeating it a bit it's too op. and remove the marks of his attacks it's too dumb"): the one great boss, in the very middle of the map,
//! on the safe way across. He sits there from the first second and harms nobody until somebody hits him properly; then he fights whoever hurts him most, and never leaves his ring. The last blow wins him for that side: gold and
//! XP for all of them, and a blessing for a while on them and their creeps. Five minutes after his fall he breaks up out of the ground again.
//!
//! Unlike the eight titans (src/draft_titan.rs) he is the server's, as the creeps are (src/draft_creep.rs): where he is, whom he goes for, when a blow of his begins, where it comes down and when. Each player's own game judges
//! whether it reaches them, as it shows him (the dodge they see is the dodge they get); the server judges it for the AI players. Nothing is drawn on the ground before a blow: only his body and his sounds tell.
//! The page's side is draft-ape.js, in the game. All his numbers are here and can be set by the admins (`ape.…`); `rule.ape` is the one switch: 1 unless the admins set it to 0, and then there is no Ape Titan (his ring in the middle stays free of rocks).

use crate::draft_bot::{cell, clear, gap, high, open, toward, turned};
use crate::draft_plan::AT;
use crate::draft_tune::{get, within};
use crate::draft_war::One;
use serde_json::{json, Value};
use std::f64::consts::{FRAC_PI_2, FRAC_PI_4, PI};
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Instant;

/// What he is known by: above every player's number, and between the titans' and the shadows' (src/draft_war.rs SHADE).
pub const K: u32 = 2_750_000_000;
pub fn is(k: u32) -> bool {
    k == K
}
/// Is he in the game at all? Kept in ON too, for what is asked thousands of times a moment (whose ground a square is: `ring`): looked up whenever a battle goes on a moment.
static ON: AtomicBool = AtomicBool::new(true);
#[cfg(test)]
thread_local! {
    /// (a test that switches him off does so for itself alone: the others run beside it)
    pub static OFF: std::cell::Cell<bool> = const { std::cell::Cell::new(false) };
}
pub fn look() -> bool {
    #[cfg(test)]
    if OFF.get() {
        return false;
    }
    let v = get("rule.ape", 1.0) >= 0.5;
    ON.store(v, Ordering::Relaxed);
    v
}
/// One map square in metres. Everything here is in metres and seconds; only places are in map squares.
const METRE: f64 = 1.36;
/// The middle of the map: as far from one base as from the other.
pub const MID: (f64, f64) = ((AT[0].0 + AT[1].0) / 2.0, (AT[0].1 + AT[1].1) / 2.0);
/// His ring, and so much round it that the other titans stay out of; how far from its middle his own may go.
const RING: f64 = 15.0;
const ROUND: f64 = 2.0;
const ROAM: f64 = 9.0;
/// Whoever strikes him from farther off than this does nothing ("Too Far").
const FAR: f64 = 22.0;
fn the_ring() -> f64 {
    within("ape.ring", RING, 5.0, 40.0)
}
/// Is this place in his ring, where no other titan hunts (the page's: draft-land.js `wild`)?
pub fn ring(x: f64, y: f64) -> bool {
    #[cfg(test)]
    if OFF.get() {
        return false;
    }
    ON.load(Ordering::Relaxed) && in_ring(x, y)
}
fn in_ring(x: f64, y: f64) -> bool {
    gap((x, y), MID) * METRE < the_ring() + ROUND
}

/// What he bears at the start, so much more with every minute of the battle, and at most; and how much of it (%) for the bigger side's number: this, and so much for each of them.
const HEALTH: f64 = 1600.0;
const HEALTH_MORE: f64 = 340.0;
const HEALTH_MOST: f64 = 8500.0;
const FEW: f64 = 25.0;
const EACH: f64 = 15.0;
/// No single blow takes more than this: the end is always several blows, so that a steal needs timing.
const CAP: f64 = 150.0;
/// So much of his health (%) within so many seconds wakes him; less makes him growl.
const WAKE: f64 = 2.0;
const WAKE_SECS: f64 = 4.0;
/// He calms down after so long without a blow, or with nobody there.
const CALM: f64 = 8.0;
const ALONE: f64 = 5.0;
/// He is back so many minutes after his fall.
const BACK: f64 = 5.0;
/// How much harder he strikes with every minute (%), and at most.
const HARD: f64 = 3.0;
const HARD_MOST: f64 = 160.0;
/// Seconds between two of his attacks, and while he is angry: for so long after each Bone Clash; and how much longer each takes him once he is tired, below so much of his health (%).
const REST: f64 = 1.2;
const REST_ANGRY: f64 = 0.8;
const ANGRY: f64 = 8.0;
const TIRED: f64 = 0.5;
const TIRED_AT: f64 = 30.0;
/// So many stuns or pulls within so many seconds make him stumble for so long; not again for so long.
const HOLDS: f64 = 4.0;
const HOLDS_SECS: f64 = 10.0;
const STUMBLE: f64 = 1.2;
const STUMBLE_EACH: f64 = 20.0;
/// He walks, and walks in anger (metres a second); and turns (radians a second).
const PACE: f64 = 2.4;
const PACE_ANGRY: f64 = 4.0;
const TURN: f64 = 3.0;
/// How long he takes to wake, to fall, and to come up again; whoever stands within so many metres then is pushed out.
const WAKES: f64 = 2.4;
const FALLS: f64 = 4.5;
const RISES: f64 = 3.0;
const ROOM: f64 = 4.0;
/// He goes for whoever has hurt him most in so many seconds, for at least so many.
const MEMORY: f64 = 6.0;
const STAYS: f64 = 3.0;
/// The prize (the owner's own numbers, 19 Dec 2026): how much harder his winners hit, how much less they take, how much stronger their creeps are (%), and for how many seconds: early, from minute 10, from minute 20.
const HIT: f64 = 6.0;
const LESS: f64 = 6.0;
const CREEPS: f64 = 20.0;
const SECS: [(&str, f64, u64); 3] = [("ape.secs", 45.0, 0), ("ape.secs10", 60.0, 10), ("ape.secs20", 75.0, 20)];
/// For each of the winners, and more for whoever struck last; and the XP for each.
pub const GOLD: f64 = 150.0;
pub const LAST: f64 = 100.0;
pub const XP: f64 = 200.0;
/// From so many levels behind (a side's, all its players taken together) its AI players play for him; and they come to take him from the others below so much of his health (%).
const BEHIND: f64 = 0.3;
const STEAL: f64 = 40.0;
/// How far his own body goes from his middle, in map squares: an arm's length is counted from there.
pub const WIDE: f64 = 1.4;
/// Off the ground by this much (map squares) a blow along the ground goes under one.
pub const OVER: f64 = 0.5;
/// The way he looks while he rests: across the road, at neither base.
const LOOKS: f64 = FRAC_PI_4 * 3.0;

/// One of his five attacks: seconds from its beginning to the blow, and to its end; how hard; how far and how wide it reaches (what that means is each one's own); can it be jumped over; how far it throws them; by how much it
/// slows them (%), and for how long.
struct Kind {
    id: &'static str,
    wait: f64,
    all: f64,
    hit: f64,
    far: f64,
    wide: f64,
    jump: bool,
    push: f64,
    slow: f64,
    secs: f64,
}
pub const SLAM: usize = 0;
pub const SWEEP: usize = 1;
pub const LEAP: usize = 2;
pub const RIP: usize = 3;
pub const CLASH: usize = 4;
const KINDS: [Kind; 5] = [
    // both fists, on a circle `wide` round a place `far` before him
    Kind { id: "slam", wait: 1.4, all: 2.5, hit: 36.0, far: 4.2, wide: 3.2, jump: true, push: 0.0, slow: 0.0, secs: 0.0 },
    // an arm round his front half, from `far` to `wide` off him: under his chest it goes over one
    Kind { id: "sweep", wait: 1.2, all: 2.3, hit: 26.0, far: 2.2, wide: 6.0, jump: false, push: 3.0, slow: 0.0, secs: 0.0 },
    // down on a circle round where the farthest of them stood as he began; `far`: how far short of its middle he lands himself
    Kind { id: "leap", wait: 1.6, all: 2.9, hit: 40.0, far: 2.5, wide: 3.5, jump: true, push: 0.0, slow: 0.0, secs: 0.0 },
    // the ground torn open in a line `far` long and `wide` across, metre by metre
    Kind { id: "rip", wait: 1.2, all: 2.4, hit: 30.0, far: 16.0, wide: 2.5, jump: true, push: 0.0, slow: 30.0, secs: 1.5 },
    // all round him
    Kind { id: "clash", wait: 1.8, all: 2.8, hit: 10.0, far: 0.0, wide: 9.0, jump: false, push: 0.0, slow: 40.0, secs: 2.0 },
];
/// How long the tear takes to run all its way; and at which parts of his health (%) he crashes his guards together.
const RUNS: f64 = 0.35;
const CLASHES: [f64; 3] = [75.0, 50.0, 25.0];
impl Kind {
    fn own(&self, key: &str, own: f64, least: f64, most: f64) -> f64 {
        within(&format!("ape.{}.{key}", self.id), own, least, most)
    }
}

/// An attack that goes on, as the page is told of it too. Places in map squares, lengths in metres.
#[derive(Clone, Copy, Debug)]
pub struct Attack {
    pub n: u32,
    pub kind: usize,
    /// When it began (his own clock), how long after that it strikes, and how long until it is over.
    t: f64,
    pub wait: f64,
    all: f64,
    /// Where he stood, where he is when it strikes (only his leap takes him anywhere), which way it goes.
    from: (f64, f64),
    to: (f64, f64),
    pub f: f64,
    /// The middle of it, how far and how wide it reaches, how hard it is.
    pub at: (f64, f64),
    far: f64,
    wide: f64,
    hit: f64,
    push: f64,
    slow: (f64, f64),
}
impl Attack {
    /// Does it come down on this place? (As wide as it is, and `more` metres.)
    pub fn on(&self, p: (f64, f64), more: f64) -> bool {
        let d = gap(p, self.at) * METRE;
        match self.kind {
            SWEEP => d > self.far - more && d < self.wide + more && turned(toward(self.at, p) - self.f).abs() <= FRAC_PI_2 + more / d.max(0.5) + 1e-9,
            RIP => {
                let (s, off) = self.along(p);
                s > -more && s < self.far + more && off < self.wide / 2.0 + more
            }
            _ => d < self.wide + more,
        }
    }
    /// How far along the tear a place lies, and how far beside it.
    fn along(&self, p: (f64, f64)) -> (f64, f64) {
        let (x, y, c, s) = ((p.0 - self.at.0) * METRE, (p.1 - self.at.1) * METRE, self.f.cos(), self.f.sin());
        (x * c + y * s, (y * c - x * s).abs())
    }
    /// The way out of it from there.
    pub fn out_of(&self, p: (f64, f64)) -> f64 {
        let away = toward(self.at, p);
        match self.kind {
            // in under his chest, from close by
            SWEEP if gap(p, self.at) * METRE < (self.far + self.wide) / 2.0 - 0.4 => away + PI,
            RIP => {
                let side = (p.1 - self.at.1) * self.f.cos() - (p.0 - self.at.0) * self.f.sin();
                self.f + if side >= 0.0 { FRAC_PI_2 } else { -FRAC_PI_2 }
            }
            _ => away,
        }
    }
    /// Can it be jumped over?
    pub fn jump(&self) -> bool {
        KINDS[self.kind].jump
    }
    fn told(&self, t: f64) -> Value {
        let r = |v: f64| (v * 100.0).round() / 100.0;
        let p = |p: (f64, f64)| json!([r(p.0), r(p.1)]);
        json!({ "n": self.n, "k": self.kind, "t": ((t - self.t).max(0.0) * 1000.0).round(), "w": r(self.wait), "e": r(self.all), "run": if self.kind == RIP { RUNS } else { 0.0 }, "from": p(self.from), "to": p(self.to), "at": p(self.at), "f": r(self.f),
            "far": r(self.far), "wide": r(self.wide), "d": r(self.hit), "j": self.jump(), "push": r(self.push), "slow": [r(self.slow.0), r(self.slow.1)] })
    }
}

/// What he is at.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum State {
    Rest,
    Wake,
    Fight,
    Home,
    Fall,
    Gone,
    Rise,
}
impl State {
    fn name(self) -> &'static str {
        match self {
            State::Rest => "rest",
            State::Wake => "wake",
            State::Fight => "fight",
            State::Home => "home",
            State::Fall => "fall",
            State::Gone => "gone",
            State::Rise => "rise",
        }
    }
}
/// A blow of his that reaches somebody: whom, how hard, how far it throws them (map squares), how much slower (%) and for how long.
#[derive(Debug, Clone, Copy)]
pub struct Hit {
    pub k: u32,
    pub d: f64,
    pub push: (f64, f64),
    pub slow: (f64, f64),
}
/// His winners: which side, till when, and who of them still has it.
struct Blessing {
    side: u8,
    till: f64,
    who: Vec<u32>,
}
/// Somebody, as the AI players' plan for him goes by them.
#[derive(Clone, Copy)]
pub struct Fighter {
    pub k: u32,
    pub side: u8,
    pub x: f64,
    pub y: f64,
    pub hp: f64,
    pub level: f64,
}
/// What an AI player sees of him.
#[derive(Clone, Copy)]
pub struct Sight {
    pub at: (f64, f64),
    pub left: f64,
    /// Its side is after him; and only to take him from the others at the very end (the side that is behind): with its strong attacks kept for that.
    pub go: bool,
    pub steal: bool,
    /// It only comes nearer yet, by the road, while the others are at him: to be there in time.
    pub near: bool,
    /// What he is about to do, and how long ago he began.
    pub blow: Option<(Attack, f64)>,
}

pub struct Ape {
    pub st: State,
    since: f64,
    /// His own clock: seconds he has been going, and when he last went.
    t: f64,
    was: Option<Instant>,
    x: f64,
    y: f64,
    f: f64,
    pub whole: f64,
    pub left: f64,
    blow: Option<Attack>,
    n: u32,
    /// Whom the blow that goes on has struck, how far along the tear is, and whether it is done.
    had: Vec<u32>,
    ran: f64,
    done: bool,
    /// When he may strike again, his last two attacks, when he last leapt.
    ready: f64,
    last: [usize; 2],
    leapt: f64,
    /// Whom he goes for, since when, and how many attacks in a row have been for them.
    target: u32,
    on_since: f64,
    row: u32,
    /// Who has struck him, when, how hard; when the last was; since when nobody has been there.
    harm: Vec<(u32, f64, f64)>,
    struck: f64,
    alone: Option<f64>,
    clashes: usize,
    angry: f64,
    holds: Vec<(u32, f64)>,
    stumbled: f64,
    growls: u32,
    growled: f64,
    /// When he is back, by the battle's clock; what that says now; how often he has fallen, to whose side, by whose blow.
    back: u64,
    secs: u64,
    pub fell: u32,
    pub winner: (u8, u32),
    bless: Option<Blessing>,
    /// Which sides' AI players are after him; till when a person has asked them to; not again before.
    pub go: [bool; 2],
    steal: [bool; 2],
    gather: [bool; 2],
    asked: [f64; 2],
    rested: [f64; 2],
    dice: u32,
    /// (a test's own, whatever the switch says)
    #[cfg(test)]
    pub kept: bool,
    /// (and its own plan for the AI players)
    #[cfg(test)]
    pub planned: Option<[bool; 2]>,
}

impl Ape {
    pub fn new(seed: u32) -> Ape {
        Ape {
            st: State::Rest,
            since: 0.0,
            t: 0.0,
            was: None,
            x: MID.0,
            y: MID.1,
            f: LOOKS,
            whole: HEALTH,
            left: HEALTH,
            blow: None,
            n: 0,
            had: Vec::new(),
            ran: 0.0,
            done: false,
            ready: 0.0,
            last: [9; 2],
            leapt: -99.0,
            target: 0,
            on_since: 0.0,
            row: 0,
            harm: Vec::new(),
            struck: -99.0,
            alone: None,
            clashes: 0,
            angry: -1.0,
            holds: Vec::new(),
            stumbled: -99.0,
            growls: 0,
            growled: -99.0,
            back: 0,
            secs: 0,
            fell: 0,
            winner: (0, 0),
            bless: None,
            go: [false; 2],
            steal: [false; 2],
            gather: [false; 2],
            asked: [-1.0; 2],
            rested: [-1.0; 2],
            dice: seed.wrapping_mul(2_654_435_761) | 1,
            #[cfg(test)]
            kept: false,
            #[cfg(test)]
            planned: None,
        }
    }
    fn chance(&mut self) -> f64 {
        self.dice ^= self.dice << 13;
        self.dice ^= self.dice >> 17;
        self.dice ^= self.dice << 5;
        f64::from(self.dice) / f64::from(u32::MAX)
    }
    fn at(&self) -> (f64, f64) {
        (self.x, self.y)
    }
    /// Can he be struck now?
    pub fn up(&self) -> bool {
        matches!(self.st, State::Rest | State::Wake | State::Fight | State::Home)
    }
    /// What he bears at this time of the battle, `many` on the bigger side.
    fn full(secs: u64, many: usize) -> f64 {
        let own = within("ape.health", HEALTH, 1.0, 1e6);
        let grown = (own + get("ape.more", HEALTH_MORE) * secs as f64 / 60.0).min(within("ape.most", HEALTH_MOST, 1.0, 1e6).max(own));
        (grown * (get("ape.few", FEW) + get("ape.each", EACH) * many.clamp(1, 5) as f64) / 100.0).max(1.0)
    }
    /// How much of himself he has left (%).
    fn part(&self) -> f64 {
        self.left / self.whole * 100.0
    }
    fn set(&mut self, st: State) {
        (self.st, self.since) = (st, self.t);
    }

    /// `by` strikes him, this hard. True: it was the last blow.
    pub fn strike(&mut self, by: &One, d: f64) -> bool {
        // (a page's own rule is exactly FAR; by the time this is heard they may have moved a step)
        if !self.up() || d <= 0.0 || gap((by.x, by.y), self.at()) * METRE > within("ape.far", FAR, 1.0, 100.0) + 1.5 {
            return false;
        }
        let d = d.min(within("ape.cap", CAP, 1.0, 1e6));
        self.left -= d;
        self.harm.push((by.k, self.t, d));
        self.struck = self.t;
        if self.left <= 0.0 {
            (self.left, self.blow) = (0.0, None);
            self.set(State::Fall);
            self.back = self.secs + (within("ape.back", BACK, 0.1, 600.0) * 60.0).round() as u64;
            self.fell += 1;
            self.winner = (by.side.min(1), by.k);
            self.go = [false; 2];
            return true;
        }
        if matches!(self.st, State::Rest | State::Home) {
            let secs = within("ape.wakesecs", WAKE_SECS, 0.1, MEMORY);
            let lately: f64 = self.harm.iter().filter(|h| self.t - h.1 <= secs).map(|h| h.2).sum();
            if lately >= self.whole * within("ape.wake", WAKE, 0.0, 100.0) / 100.0 {
                // (on his way home he is awake already: no roar)
                self.set(if self.st == State::Rest { State::Wake } else { State::Fight });
                (self.alone, self.row, self.target) = (None, 0, 0);
            } else if self.st == State::Rest && self.t - self.growled > 3.0 {
                (self.growled, self.growls) = (self.t, self.growls + 1);
            }
        }
        false
    }
    /// Somebody stuns him, or pulls him: it does nothing to him, but enough of them close together make him stumble, and what he was about to do comes to nothing.
    pub fn held(&mut self, by: u32) {
        if self.st != State::Fight || self.holds.iter().any(|h| h.0 == by && self.t - h.1 < 1.0) {
            return;
        }
        self.holds.push((by, self.t));
        if self.holds.len() as f64 >= within("ape.holds", HOLDS, 1.0, 100.0) && self.t - self.stumbled >= within("ape.stumbleeach", STUMBLE_EACH, 0.0, 600.0) {
            self.holds.clear();
            (self.stumbled, self.blow) = (self.t, None);
            self.ready = self.t + within("ape.stumble", STUMBLE, 0.0, 30.0);
        }
    }

    /// He has been won: these get his blessing.
    pub fn bless(&mut self, side: u8, who: Vec<u32>) {
        let secs = SECS.iter().rev().find(|s| self.secs >= s.2 * 60).map_or(0.0, |s| within(s.0, s.1, 0.0, 600.0));
        self.bless = Some(Blessing { side, till: self.t + secs, who });
    }
    /// Who hits harder and takes less now; and whose creeps are stronger.
    pub fn winners(&self) -> (&[u32], Option<u8>) {
        self.bless.as_ref().map_or((&[], None), |b| (b.who.as_slice(), Some(b.side)))
    }

    /// A moment goes by: everybody in the battle, how long it has gone on, how high off the ground each is. Gives whom his blows have reached.
    pub fn step(&mut self, all: &[One], secs: u64, air: &dyn Fn(u32) -> f64, now: Instant) -> Vec<Hit> {
        let dt = self.was.map_or(0.0, |w| now.saturating_duration_since(w).as_secs_f64()).min(2.0);
        self.was = Some(now);
        self.secs = secs;
        let many = [0, 1].map(|s| all.iter().filter(|o| o.side == s).count());
        let mut out = Vec::new();
        // (asked again in the very same moment: nothing has gone by, and both are told the same)
        if dt <= 0.0 && self.t > 0.0 {
            return out;
        }
        // (nobody's game has asked for a while: in small steps all the same)
        let n = (dt / 0.05).ceil().max(1.0);
        for _ in 0..n as usize {
            self.moment(all, many[0].max(many[1]), air, dt / n, &mut out);
        }
        if let Some(b) = &mut self.bless {
            // (whoever falls has lost it)
            b.who.retain(|k| all.iter().any(|o| o.k == *k && o.alive));
        }
        if self.bless.as_ref().is_some_and(|b| self.t >= b.till) {
            self.bless = None;
        }
        out
    }
    fn moment(&mut self, all: &[One], many: usize, air: &dyn Fn(u32) -> f64, dt: f64, out: &mut Vec<Hit>) {
        self.t += dt;
        let t = self.t;
        let long = within("ape.holdsecs", HOLDS_SECS, 0.1, 600.0);
        self.harm.retain(|h| t - h.1 < MEMORY);
        self.holds.retain(|h| t - h.1 < long);
        match self.st {
            // (he grows with the battle while he sits there; what has been done to him stays done: the same part of him)
            State::Rest => {
                let full = Ape::full(self.secs, many);
                (self.left, self.whole) = (self.left / self.whole * full, full);
            }
            State::Wake => {
                if t - self.since >= WAKES {
                    self.set(State::Fight);
                    (self.ready, self.leapt) = (t + 0.3, t);
                }
            }
            State::Fight => self.fight(all, air, dt, out),
            State::Home => {
                if self.walk(MID, within("ape.pace", PACE, 0.1, 30.0) * dt) < 0.15 {
                    self.set(State::Rest);
                }
            }
            State::Fall => {
                if t - self.since >= FALLS {
                    self.set(State::Gone);
                }
            }
            State::Gone => {
                if self.secs >= self.back {
                    self.rise(all, many, out);
                }
            }
            State::Rise => {
                if t - self.since >= RISES {
                    self.set(State::Rest);
                }
            }
        }
    }
    /// He breaks up out of the ground, whole, in the middle of his ring; whoever stands there is pushed out, and not hurt.
    fn rise(&mut self, all: &[One], many: usize, out: &mut Vec<Hit>) {
        self.set(State::Rise);
        ((self.x, self.y), self.f) = (MID, LOOKS);
        self.whole = Ape::full(self.secs, many);
        (self.left, self.clashes, self.blow, self.angry) = (self.whole, 0, None, -1.0);
        self.harm.clear();
        self.holds.clear();
        for o in all.iter().filter(|o| o.alive && gap((o.x, o.y), MID) * METRE < ROOM) {
            let (a, go) = (toward(MID, (o.x, o.y)), ROOM / METRE - gap((o.x, o.y), MID) + 0.6);
            out.push(Hit { k: o.k, d: 0.0, push: (a.cos() * go, a.sin() * go), slow: (0.0, 0.0) });
        }
    }

    /// How hard he strikes by now, beside the first minute.
    fn might(&self) -> f64 {
        let own = 1.0 + get("ape.hard", HARD) / 100.0 * self.secs as f64 / 60.0;
        own.min(within("ape.hardmost", HARD_MOST, 1.0, 10_000.0) / 100.0)
    }
    fn fight(&mut self, all: &[One], air: &dyn Fn(u32) -> f64, dt: f64, out: &mut Vec<Hit>) {
        let t = self.t;
        if let Some(b) = self.blow {
            self.go_on(b, all, air, out);
            return;
        }
        if t < self.stumbled + within("ape.stumble", STUMBLE, 0.0, 30.0) {
            return;
        }
        // whoever he can go for: in his ring, or striking him from outside it
        let (ring, far) = (the_ring(), within("ape.far", FAR, 1.0, 100.0));
        let there: Vec<One> = all.iter().filter(|o| o.alive && (gap((o.x, o.y), MID) * METRE <= ring || (gap((o.x, o.y), self.at()) * METRE <= far && self.harm.iter().any(|h| h.0 == o.k)))).copied().collect();
        self.alone = if there.is_empty() { self.alone.or(Some(t)) } else { None };
        if t - self.struck > within("ape.calm", CALM, 0.5, 600.0) || self.alone.is_some_and(|a| t - a > within("ape.alone", ALONE, 0.5, 600.0)) {
            self.set(State::Home);
            (self.alone, self.target) = (None, 0);
            return;
        }
        // three quarters, half, a quarter of him left: his guards crash together
        if self.clashes < CLASHES.len() && self.part() <= CLASHES[self.clashes] {
            self.clashes = CLASHES.iter().filter(|c| self.part() <= **c).count();
            let b = self.aimed(CLASH, self.at());
            self.begin(b);
            return;
        }
        let Some(o) = self.choose(&there) else { return };
        let (p, d) = ((o.x, o.y), gap((o.x, o.y), self.at()) * METRE);
        let fast = within("ape.paceangry", PACE_ANGRY, 0.1, 30.0);
        if t < self.ready {
            // between two attacks he comes nearer, and turns to them
            self.turn(toward(self.at(), p), dt);
            if d > 4.6 {
                let pace = if t < self.angry { fast } else { within("ape.pace", PACE, 0.1, 30.0) };
                self.walk(p, (pace * dt).min(d - 4.6));
            }
            return;
        }
        match self.pick(&there, &o) {
            Some(b) if turned(b.f - self.f).abs() < 0.9 || b.kind == LEAP => self.begin(b),
            Some(b) => self.turn(b.f, dt),
            None => {
                self.turn(toward(self.at(), p), dt);
                self.walk(p, fast * dt);
            }
        }
    }
    /// Whom he goes for: who has hurt him most lately, the nearer ones a little more; for a while at least; never three attacks in a row at the same one while there is somebody else.
    fn choose(&mut self, there: &[One]) -> Option<One> {
        let t = self.t;
        let enough = self.row >= 2 && there.len() > 1;
        if let Some(o) = there.iter().find(|o| o.k == self.target).filter(|_| !enough && t - self.on_since < STAYS) {
            return Some(*o);
        }
        let worth = |o: &One| self.harm.iter().filter(|h| h.0 == o.k).map(|h| h.2).sum::<f64>() + (FAR - gap((o.x, o.y), self.at()) * METRE).max(0.0) * 0.8;
        let o = *there.iter().filter(|o| !enough || o.k != self.target).max_by(|a, b| worth(a).total_cmp(&worth(b)))?;
        if o.k != self.target {
            (self.target, self.on_since, self.row) = (o.k, t, 0);
        }
        Some(o)
    }
    /// An attack as it would be, begun now, for somebody at `p`.
    fn aimed(&self, kind: usize, p: (f64, f64)) -> Attack {
        let k = &KINDS[kind];
        let f = if gap(self.at(), p) > 0.2 { toward(self.at(), p) } else { self.f };
        let (mut far, wide) = (k.own("far", k.far, 0.0, 60.0), k.own("wide", k.wide, 0.1, 60.0));
        let (mut at, mut to) = (self.at(), self.at());
        match kind {
            SLAM => at = (self.x + f.cos() * far / METRE, self.y + f.sin() * far / METRE),
            LEAP => {
                // (no farther than to the edge of his ring; and he lands where there is room for him)
                let (l, most) = (gap(p, MID), (the_ring() - wide) / METRE);
                at = if l > most { (MID.0 + (p.0 - MID.0) / l * most, MID.1 + (p.1 - MID.1) / l * most) } else { p };
                let way = toward(self.at(), at);
                to = Ape::allowed((at.0 - way.cos() * far / METRE, at.1 - way.sin() * far / METRE));
            }
            RIP => {
                // (a wall of rock stops it)
                let low = high(at.0, at.1) + 1.2;
                far = (1..=(far / 0.5) as usize).map(|i| i as f64 * 0.5).find(|l| high(at.0 + f.cos() * l / METRE, at.1 + f.sin() * l / METRE) > low).unwrap_or(far);
            }
            _ => {}
        }
        let wait = k.own("wait", k.wait, 0.5, 20.0);
        Attack { n: self.n + 1, kind, t: self.t, wait, all: wait + k.all - k.wait, from: self.at(), to, f, at, far, wide, hit: k.own("hit", k.hit, 0.0, 999.0) * self.might(), push: k.own("push", k.push, 0.0, 20.0), slow: (k.own("slow", k.slow, 0.0, 95.0), k.own("secs", k.secs, 0.0, 30.0)) }
    }
    /// The attack for this moment: the one that would catch the most of them, whom he is after above all; not the one he has just made; and the leap only at somebody far off, or when they all stand under him.
    fn pick(&mut self, there: &[One], to: &One) -> Option<Attack> {
        let (here, ring) = (self.at(), the_ring());
        let m = |o: &One| gap((o.x, o.y), here) * METRE;
        // (the leap is for the farthest of those who strike him, inside the ring)
        let away = there.iter().filter(|o| gap((o.x, o.y), MID) * METRE <= ring && self.harm.iter().any(|h| h.0 == o.k)).max_by(|a, b| m(a).total_cmp(&m(b))).copied();
        let mut best: Option<(f64, Attack)> = None;
        for kind in [SLAM, SWEEP, LEAP, RIP] {
            let aims: Vec<One> = if kind == LEAP { away.filter(|o| (m(o) > 6.5 || m(to) < 1.2) && self.t - self.leapt > 7.0).into_iter().collect() } else { there.to_vec() };
            for p in aims {
                let a = self.aimed(kind, (p.x, p.y));
                let many = there.iter().filter(|o| a.on((o.x, o.y), 0.0)).count() as f64;
                if many < 1.0 {
                    continue;
                }
                let part = |yes: bool, v: f64| if yes { v } else { 0.0 };
                let v = many + part(a.on((to.x, to.y), 0.0), 0.9) - part(self.last[0] == kind, 1.2) - part(self.last[1] == kind, 0.5) + part(kind == LEAP, 0.5 + ((self.t - self.leapt - 7.0) / 8.0).min(1.5)) - turned(a.f - self.f).abs() * 0.15 + 0.5 * self.chance();
                if best.as_ref().is_none_or(|b| v > b.0) {
                    best = Some((v, a));
                }
            }
        }
        best.map(|b| b.1)
    }
    fn begin(&mut self, b: Attack) {
        self.n = b.n;
        if b.kind == CLASH {
            self.angry = self.t + b.all + within("ape.angry", ANGRY, 0.0, 600.0);
        } else {
            self.last = [b.kind, self.last[0]];
            self.row += 1;
        }
        if b.kind == LEAP {
            self.leapt = self.t;
        }
        self.f = b.f;
        (self.ran, self.done) = (0.0, false);
        self.had.clear();
        self.blow = Some(b);
    }
    /// The attack he is in the middle of goes on: at its moment it strikes whoever is there then.
    fn go_on(&mut self, b: Attack, all: &[One], air: &dyn Fn(u32) -> f64, out: &mut Vec<Hit>) {
        let t = self.t - b.t;
        if b.kind == LEAP {
            let u = ((t - b.wait * 0.6) / (b.wait * 0.4)).clamp(0.0, 1.0);
            (self.x, self.y) = (b.from.0 + (b.to.0 - b.from.0) * u, b.from.1 + (b.to.1 - b.from.1) * u);
        }
        if t >= b.wait && !self.done {
            let was = self.ran;
            self.ran = if b.kind == RIP { b.far * ((t - b.wait) / RUNS).min(1.0) } else { 0.0 };
            self.done = b.kind != RIP || t >= b.wait + RUNS;
            for o in all.iter().filter(|o| o.alive) {
                let p = (o.x, o.y);
                // (each metre of the tear as it passes there; a jump goes over what comes along the ground; nothing goes through a wall of rock)
                let passes = b.kind != RIP || (b.along(p).0 >= was && b.along(p).0 <= self.ran);
                if self.had.contains(&o.k) || !b.on(p, 0.0) || !passes || (b.jump() && air(o.k) >= OVER) || !clear(b.at, p) {
                    continue;
                }
                let a = toward(self.at(), p);
                out.push(Hit { k: o.k, d: b.hit, push: (a.cos() * b.push / METRE, a.sin() * b.push / METRE), slow: b.slow });
                self.had.push(o.k);
            }
        }
        if t >= b.all {
            self.blow = None;
            let rest = if self.t < self.angry { within("ape.restangry", REST_ANGRY, 0.0, 60.0) } else { within("ape.rest", REST, 0.0, 60.0) };
            let tired = if self.part() < within("ape.tiredat", TIRED_AT, 0.0, 100.0) { within("ape.tired", TIRED, 0.0, 60.0) } else { 0.0 };
            self.ready = self.t + rest + tired;
        }
    }

    fn turn(&mut self, to: f64, dt: f64) {
        self.f = turned(self.f + turned(to - self.f).clamp(-TURN * dt, TURN * dt));
    }
    /// Is there room for him there: near enough to the middle of his ring, and no rock where his body is?
    fn fits(p: (f64, f64)) -> bool {
        gap(p, MID) * METRE <= within("ape.roam", ROAM, 0.0, 30.0) + 1e-6
            && (0..8).all(|i| {
                let a = f64::from(i) * FRAC_PI_4;
                let q = (p.0 + a.cos() * WIDE, p.1 + a.sin() * WIDE);
                high(q.0, q.1) < 0.6 && open(cell(q.0, q.1)) != 0
            })
    }
    /// The nearest place to this one, towards the middle of his ring, that has room for him.
    fn allowed(p: (f64, f64)) -> (f64, f64) {
        (0..=40).map(|i| f64::from(i) / 40.0).map(|u| (p.0 + (MID.0 - p.0) * u, p.1 + (MID.1 - p.1) * u)).find(|q| Ape::fits(*q)).unwrap_or(MID)
    }
    /// So many metres towards a place, as far as there is room for him. Gives how far it still is, in metres.
    fn walk(&mut self, to: (f64, f64), m: f64) -> f64 {
        let l = gap(self.at(), to);
        if l < 0.02 {
            return 0.0;
        }
        let (a, d, stuck) = (toward(self.at(), to), (m / METRE).min(l), !Ape::fits(self.at()));
        for off in [0.0, 0.5, -0.5, 1.0, -1.0] {
            let p = (self.x + (a + off).cos() * d, self.y + (a + off).sin() * d);
            if stuck || Ape::fits(p) {
                (self.x, self.y) = p;
                break;
            }
        }
        if self.st == State::Home {
            self.f = turned(self.f + turned(a - self.f).clamp(-0.15, 0.15));
        }
        gap(self.at(), to) * METRE
    }

    // ------------------------------------------------------------ the AI players
    /// A person has asked their side for help with him.
    pub fn ask(&mut self, side: u8, at: (f64, f64), secs: f64) {
        if gap(at, MID) * METRE <= the_ring() + ROUND {
            self.asked[usize::from(side.min(1))] = self.t + secs;
        }
    }
    /// When each side's AI players go for him: at least three of them, grown and well and near enough, with no tower of theirs in danger; or with two of the others down; or because a person asks; or to take him from the others when
    /// he is half beaten. Never alone. They leave him when there are two fewer of them there than of the others. `danger`: one of that side's towers is.
    /// The side that is behind (`behind`: by how many levels, all its players taken together) plays for him, for he is its way back into the battle: it comes from farther off, whatever else there is, as soon as the others have him low
    /// enough (and stands ready by the road until then), and keeps its strong attacks for the last of him; and it goes for him by itself as soon as two of the others are down or far off.
    pub fn plan(&mut self, all: &[Fighter], danger: [bool; 2], behind: [f64; 2]) {
        #[cfg(test)]
        if let Some(p) = self.planned {
            self.go = p.map(|g| g && self.up());
            return;
        }
        if get("ape.ai", 1.0) < 0.5 || !self.up() {
            (self.go, self.steal, self.gather) = ([false; 2], [false; 2], [false; 2]);
            return;
        }
        let here = self.at();
        let far = |o: &Fighter| gap((o.x, o.y), here) * METRE;
        let of = |s: usize| all.iter().filter(move |o| usize::from(o.side.min(1)) == s);
        for s in 0..2usize {
            let many = of(s).count();
            let late = behind[s] >= BEHIND;
            let reach = if late { 85.0 } else { 60.0 };
            let near = of(s).filter(|o| o.hp > 0.0 && far(o) < reach).count();
            let fit = of(s).filter(|o| o.hp > if late { 45.0 } else { 60.0 } && far(o) < reach).count();
            let on_him = of(1 - s).any(|o| self.harm.iter().any(|h| h.0 == o.k));
            let own = of(s).any(|o| self.harm.iter().any(|h| h.0 == o.k));
            let there = |s: usize| of(s).filter(|o| o.hp > 0.0 && far(o) < 30.0).count();
            self.gather[s] = late && on_him && near > 1 && !self.go[s] && self.part() < within("ape.aisteal", STEAL, 0.0, 100.0) + 25.0;
            if self.go[s] {
                // (so near to its end nobody who came for it turns round; and once the others have left him he is theirs like any other time)
                let last = late && self.part() < within("ape.aisteal", STEAL, 0.0, 100.0);
                self.steal[s] = self.steal[s] && on_him;
                if near < 2 || (there(1 - s) >= there(s) + if last { 3 } else { 2 }) {
                    (self.go[s], self.steal[s], self.rested[s]) = (false, false, self.t + if late { 6.0 } else { 15.0 });
                }
                continue;
            }
            let level = of(s).map(|o| o.level).sum::<f64>() / many.max(1) as f64;
            let down = of(1 - s).filter(|o| o.hp <= 0.0).count();
            let theirs = on_him && self.part() < if late { within("ape.aisteal", STEAL, 0.0, 100.0) } else { 50.0 };
            // (those of the others who could still come: on their feet and not at the other end of the map)
            let off = of(1 - s).filter(|o| o.hp <= 0.0 || far(o) > 75.0).count();
            let alone = late && off >= 2 && fit > 1 && fit + off > of(1 - s).count();
            let asked = self.t < self.asked[s];
            let now = (level >= within("ape.ailevel", 4.0, 1.0, 100.0) && fit >= many.min(3) && !danger[s]) || (down >= 2 && fit > 1) || theirs || alone;
            self.go[s] = near > 1 && (asked || (late && theirs) || (now && self.t >= self.rested[s]));
            self.steal[s] = self.go[s] && late && theirs && !own;
        }
    }
    /// What an AI player of `side` sees of him.
    pub fn sight(&self, side: u8) -> Option<Sight> {
        (!matches!(self.st, State::Gone | State::Fall)).then(|| Sight { at: self.at(), left: self.left, go: self.go[usize::from(side.min(1))], steal: self.steal[usize::from(side.min(1))], near: self.gather[usize::from(side.min(1))] && !self.go[usize::from(side.min(1))], blow: self.blow.map(|b| (b, self.t - b.t)) })
    }

    /// For every page: where he is, what he does and how long ago that began (ms), how much of him is left (hundredths, and the number), his attack, how often he has growled, whom he is after, since when he stumbles (ms; -1 he
    /// doesn't), whether he is angry, seconds until he is back; how often he has fallen, to which side and by whose blow; whose blessing it is, for how long, and who has it; and how far he can be struck from.
    pub fn told(&self) -> Value {
        let r = |v: f64| (v * 100.0).round() / 100.0;
        let bless = self.bless.as_ref().map(|b| json!([b.side, ((b.till - self.t).max(0.0) * 10.0).round() / 10.0, b.who]));
        let stumbles = self.t - self.stumbled;
        json!({ "x": r(self.x), "y": r(self.y), "f": r(self.f), "st": self.st.name(), "t": ((self.t - self.since) * 1000.0).round(), "hp": r(self.part()), "left": self.left.ceil(), "a": self.blow.map(|b| b.told(self.t)), "g": self.growls, "on": self.target,
            "sm": if stumbles < within("ape.stumble", STUMBLE, 0.0, 30.0) { (stumbles * 1000.0).round() } else { -1.0 }, "mad": self.t < self.angry && self.blow.is_none_or(|b| b.kind != CLASH),
            "back": if matches!(self.st, State::Gone | State::Fall) { self.back.saturating_sub(self.secs) } else { 0 }, "won": [self.fell, u32::from(self.winner.0), self.winner.1], "bl": bless, "far": within("ape.far", FAR, 1.0, 100.0) })
    }
}
/// What the blessing does: how much harder they hit, how much of a blow reaches them, and how much stronger their creeps are.
pub fn harder() -> f64 {
    1.0 + within("ape.hit", HIT, 0.0, 1000.0) / 100.0
}
pub fn less() -> f64 {
    1.0 - within("ape.less", LESS, 0.0, 95.0) / 100.0
}
pub fn stronger() -> f64 {
    1.0 + within("ape.creeps", CREEPS, 0.0, 1000.0) / 100.0
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::draft_war::War;
    use std::time::Duration;

    fn p(k: u32, side: u8, x: f64, y: f64) -> One {
        One { k, side, x: MID.0 + x / METRE, y: MID.1 + y / METRE, alive: true }
    }
    fn flat(_: u32) -> f64 {
        0.0
    }
    /// Him, with a clock of his own: so many seconds of the battle have gone.
    struct Go {
        a: Ape,
        t: f64,
        t0: Instant,
        hits: Vec<(f64, Hit)>,
    }
    impl Go {
        fn new(secs: f64) -> Go {
            Go { a: Ape::new(7), t: secs, t0: Instant::now(), hits: Vec::new() }
        }
        fn run(&mut self, all: &[One], secs: f64, air: &dyn Fn(u32) -> f64) {
            for _ in 0..(secs * 20.0).round() as usize {
                self.t += 0.05;
                let hit = self.a.step(all, self.t as u64, air, self.t0 + Duration::from_secs_f64(self.t));
                self.hits.extend(hit.into_iter().map(|h| (self.t, h)));
            }
        }
        /// Struck often enough to be awake and angry at `by`.
        fn wake(&mut self, all: &[One], by: usize) {
            self.run(all, 0.1, &flat);
            for _ in 0..3 {
                self.a.strike(&all[by], self.a.whole * 0.01);
            }
            assert_eq!(self.a.st, State::Wake);
            self.run(all, WAKES + 0.1, &flat);
            assert_eq!(self.a.st, State::Fight);
        }
        /// One attack of this kind at somebody there, from its beginning to its end.
        fn blow(&mut self, kind: usize, at: (f64, f64), all: &[One], air: &dyn Fn(u32) -> f64) -> (Attack, Vec<u32>) {
            let b = self.a.aimed(kind, (MID.0 + at.0 / METRE, MID.1 + at.1 / METRE));
            self.a.begin(b);
            self.hits.clear();
            self.run(all, b.all - 0.1, air);
            let l = self.hits.iter().map(|h| h.1.k).collect();
            (b, l)
        }
    }

    #[test]
    fn he_harms_nobody_until_he_is_hit_properly_and_growls_at_less() {
        let mut g = Go::new(0.0);
        let all = [p(1, 0, 3.0, 0.0), p(2, 1, -3.0, 2.0)];
        g.run(&all, 30.0, &flat);
        assert!(g.hits.is_empty() && g.a.st == State::Rest);
        // a little now and then: he growls, and sits there
        for _ in 0..10 {
            g.a.strike(&all[0], g.a.whole * 0.015);
            g.run(&all, 4.2, &flat);
        }
        assert!(g.hits.is_empty() && g.a.st == State::Rest && g.a.growls >= 5, "{:?} {}", g.a.st, g.a.growls);
        // two in a hundred of his health within four seconds: awake. Waking itself hurts nobody
        g.a.strike(&all[0], g.a.whole * 0.012);
        g.run(&all, 1.0, &flat);
        g.a.strike(&all[1], g.a.whole * 0.012);
        assert_eq!(g.a.st, State::Wake);
        g.run(&all, WAKES + 0.1, &flat);
        assert!(g.hits.is_empty() && g.a.st == State::Fight);
        for _ in 0..20 {
            g.a.strike(&all[0], 5.0);
            g.run(&all, 1.0, &flat);
        }
        assert!(g.hits.len() >= 3, "{:?}", g.hits);
    }

    #[test]
    fn his_health_goes_by_the_clock_and_by_how_many_they_are_and_nothing_heals_him() {
        let full = |m: u64, many: usize| Ape::full(m * 60, many).round();
        assert_eq!([full(0, 5), full(1, 5), full(5, 5), full(15, 5), full(20, 5), full(60, 5)], [1600.0, 1940.0, 3300.0, 6700.0, 8400.0, 8500.0]);
        assert_eq!([full(0, 3), full(0, 2), full(0, 1), full(0, 9)], [1120.0, 880.0, 640.0, 1600.0]);
        let mut g = Go::new(0.0);
        let all = [p(1, 0, 3.0, 0.0)];
        g.wake(&all, 0);
        let part = g.a.part();
        assert!((g.a.whole - 640.0).abs() < 1e-6 && (part - 97.0).abs() < 1e-6, "{} {part}", g.a.whole);
        // nobody there for five seconds: he goes back, sits down, and is as hurt as he was, however long it is
        g.run(&[], 30.0, &flat);
        assert!(g.a.st == State::Rest && (g.a.part() - part).abs() < 1e-6);
        g.run(&all, 120.0, &flat);
        assert!((g.a.part() - part).abs() < 1e-6 && g.a.whole > 900.0, "{} of {}", g.a.left, g.a.whole);
    }

    #[test]
    fn he_calms_down_without_a_blow_for_eight_seconds_and_goes_home() {
        let mut g = Go::new(0.0);
        let all = [p(1, 0, 12.0, 0.0)];
        g.wake(&all, 0);
        g.run(&all, 4.0, &flat);
        assert!(g.a.st == State::Fight && gap(g.a.at(), MID) > 1.0);
        while g.a.st == State::Fight && g.a.t < 60.0 {
            g.run(&all, 0.05, &flat);
        }
        assert!(g.a.st == State::Home && (CALM..CALM + 3.0).contains(&(g.a.t - g.a.struck)) && gap(g.a.at(), MID) > 1.0, "{:?} after {}", g.a.st, g.a.t - g.a.struck);
        // hit again on his way, he is at them at once
        for _ in 0..2 {
            g.a.strike(&all[0], 30.0);
        }
        assert_eq!(g.a.st, State::Fight);
        g.run(&all, 30.0, &flat);
        assert!(g.a.st == State::Rest && gap(g.a.at(), MID) < 0.2);
    }

    #[test]
    fn no_single_blow_takes_more_than_the_cap_and_from_too_far_none_at_all() {
        let mut g = Go::new(0.0);
        let all = [p(1, 0, 3.0, 0.0), p(2, 0, 25.0, 0.0), p(3, 1, 20.0, 5.0)];
        g.run(&all, 0.1, &flat);
        let was = g.a.left;
        g.a.strike(&all[0], 9999.0);
        assert_eq!(g.a.left, was - CAP);
        g.a.strike(&all[1], 100.0);
        assert_eq!(g.a.left, was - CAP, "25 metres: too far");
        g.a.strike(&all[2], 100.0);
        assert_eq!(g.a.left, was - CAP - 100.0);
    }

    #[test]
    fn each_attack_reaches_as_far_as_it_says_and_can_be_got_out_of() {
        // beside him and before him, in metres: he looks along the road, which is open all the way
        let way = toward(MID, (33.19, 31.48));
        let on = |x: f64, y: f64| (x * way.cos() - y * way.sin(), x * way.sin() + y * way.cos());
        let p = |k: u32, side: u8, x: f64, y: f64| p(k, side, on(x, y).0, on(x, y).1);
        let all = [p(1, 0, 4.2, 0.0), p(2, 0, 0.5, 0.0), p(3, 0, 7.3, 0.0), p(4, 0, 7.6, 0.0), p(5, 0, -4.0, 0.0), p(6, 0, 4.2, 3.1), p(7, 0, 0.0, 5.5), p(8, 0, 2.0, 0.0), p(9, 0, 14.0, 1.0), p(10, 0, 14.0, 1.5), p(11, 0, 8.8, 0.0), p(12, 0, 9.2, 0.0)];
        let mut g = Go::new(0.0);
        g.run(&all, 0.1, &flat);
        g.a.st = State::Fight;
        let (b, l) = g.blow(SLAM, on(4.2, 0.0), &all, &flat);
        assert_eq!(l, [1, 3, 6, 8]);
        assert!((g.hits[0].0 - (g.t - (b.all - 0.1)) - b.wait).abs() < 0.11, "at its moment");
        assert!(g.hits.iter().all(|h| h.1.d == 36.0));
        let (_, l) = g.blow(SWEEP, on(4.2, 0.0), &all, &flat);
        assert_eq!(l, [1, 6, 7], "not under his chest, not behind him, not out of his reach");
        assert!(g.hits.iter().all(|h| (h.1.push.0.hypot(h.1.push.1) * METRE - 3.0).abs() < 1e-6), "thrown back three metres");
        let (b, l) = g.blow(RIP, on(10.0, 0.0), &all, &flat);
        assert_eq!(l, [2, 8, 1, 3, 4, 11, 12, 9], "a line, the near ones first: {b:?}");
        assert!(g.hits.iter().all(|h| h.1.slow == (30.0, 1.5)) && g.hits.last().unwrap().0 - g.hits[0].0 > 0.25);
        // (outside his ring rocks stand in the way: the tear ends there, and whoever is behind one is safe)
        let rock = [super::tests::p(1, 0, 12.0, 0.0), super::tests::p(2, 0, 22.0, 0.0)];
        g.a.x = MID.0 + 8.0 / METRE;
        let (b, l) = g.blow(RIP, (15.0, 0.0), &rock, &flat);
        assert!(l == [1] && b.far < 11.0, "{l:?} {}", b.far);
        g.a.x = MID.0;
        let (_, l) = g.blow(CLASH, on(1.0, 0.0), &all, &flat);
        assert_eq!(l, [1, 2, 3, 4, 5, 6, 7, 8, 11], "all round, nine metres");
        // on the farthest: where they stood as he began, and he is there himself then
        let (b, l) = g.blow(LEAP, on(7.6, 0.0), &all, &flat);
        assert_eq!(l, [1, 3, 4, 11, 12]);
        assert!(gap(g.a.at(), b.to) < 0.01 && (gap(b.to, b.at) * METRE - 2.5).abs() < 0.2);
        g.run(&all, 0.2, &flat);
        (g.a.x, g.a.y, g.a.st) = (MID.0, MID.1, State::Fight);
        // a jump goes over three of them; not over an arm, nor what goes through the air
        let up = |k: u32| if k == 1 { 0.8 } else { 0.0 };
        for (kind, over) in [(SLAM, true), (SWEEP, false), (LEAP, true), (RIP, true), (CLASH, false)] {
            (g.a.x, g.a.y) = MID;
            let (_, l) = g.blow(kind, on(4.2, 0.0), &all, &up);
            assert_eq!(!l.contains(&1), over, "{kind} {l:?}");
        }
        // everybody has time to run out of each of them, from its worst spot, at seven metres a second, once they have seen it (0.8 s: the news, and a moment to see it)
        for k in &KINDS {
            let way = match k.id { "sweep" => (k.wide - k.far) / 2.0, "rip" => k.wide / 2.0, "clash" => k.wide - 4.0, _ => k.wide };
            assert!(k.wait >= (0.8 + way / 7.0).min(k.wait + 0.1) - 0.05 && k.wait >= 1.2 && k.wait <= 1.8, "{}: {} for {way} metres", k.id, k.wait);
        }
    }

    #[test]
    fn he_strikes_harder_as_the_battle_goes_on_but_never_sooner() {
        let of = |m: u64| {
            let mut a = Ape::new(1);
            a.secs = m * 60;
            let b = a.aimed(SLAM, (MID.0 + 3.0, MID.1));
            (b.hit.round(), b.wait)
        };
        assert_eq!([of(0), of(10), of(20), of(50)], [(36.0, 1.4), (47.0, 1.4), (58.0, 1.4), (58.0, 1.4)]);
    }

    #[test]
    fn he_goes_for_whoever_hurts_him_most_and_never_three_times_in_a_row_for_the_same_one() {
        let mut g = Go::new(0.0);
        let all = [p(1, 0, 4.0, 0.0), p(2, 1, -4.0, 1.0), p(3, 0, 0.0, 12.0)];
        g.wake(&all, 1);
        let (mut on, mut n, mut kinds) = (Vec::new(), 0, Vec::new());
        for _ in 0..900 {
            g.run(&all, 0.1, &flat);
            g.a.left = g.a.whole * 0.95;
            g.a.strike(&all[1], 4.0);
            g.a.strike(&all[0], 1.0);
            g.a.strike(&all[2], 1.0);
            if g.a.n != n {
                n = g.a.n;
                on.push(g.a.target);
                kinds.push(g.a.blow.unwrap().kind);
            }
            assert!(gap(g.a.at(), MID) * METRE <= ROAM + 0.01 && Ape::fits(g.a.at()), "he never leaves his ring");
        }
        assert!(on.len() > 15 && on.windows(3).all(|w| w[0] != w[1] || w[1] != w[2]), "{on:?}");
        assert!(on.iter().filter(|k| **k == 2).count() * 2 >= on.len(), "{on:?}");
        assert!((0..4).all(|k| kinds.iter().any(|q| *q == k)) && !kinds.contains(&CLASH), "all four: {kinds:?}");
        // whoever stands nearest isn't always out of it: somebody is hit by nearly every one
        assert!(g.hits.len() >= on.len() - 2);
    }

    #[test]
    fn at_three_quarters_half_and_a_quarter_he_crashes_his_guards_together_and_is_angry_then() {
        let mut g = Go::new(0.0);
        let all = [p(1, 0, 4.0, 0.0), p(2, 1, -4.0, 1.0)];
        g.wake(&all, 0);
        let (mut n, mut at) = (g.a.n, Vec::new());
        while g.a.st == State::Fight && g.a.left > 30.0 {
            g.a.strike(&all[0], g.a.whole * 0.003);
            g.run(&all, 0.1, &flat);
            if g.a.n != n {
                n = g.a.n;
                if g.a.blow.is_some_and(|b| b.kind == CLASH) {
                    at.push(g.a.part());
                }
            }
        }
        assert!(at.len() == 3 && at.iter().zip(CLASHES).all(|(a, c)| *a <= c && *a > c - 15.0), "{at:?}");
        assert!(g.a.told()["mad"] == json!(true) || g.a.t - g.a.angry < 60.0);
    }

    #[test]
    fn nothing_holds_him_but_the_fourth_hold_makes_him_stumble_once() {
        let mut g = Go::new(0.0);
        let all = [p(1, 0, 4.0, 0.0), p(2, 1, -4.0, 1.0)];
        g.wake(&all, 0);
        let b = g.a.aimed(SLAM, (all[0].x, all[0].y));
        g.a.begin(b);
        g.run(&all, 0.3, &flat);
        for k in [1, 1, 1, 2, 3] {
            g.a.held(k);
        }
        assert!(g.a.blow.is_some(), "three of them so far: one of them held him three times at once");
        g.hits.clear();
        g.a.held(4);
        assert!(g.a.blow.is_none() && g.a.told()["sm"].as_f64() == Some(0.0));
        g.run(&all, 1.1, &flat);
        assert!(g.hits.is_empty() && g.a.blow.is_none(), "what he was about to do comes to nothing");
        // and not again for twenty seconds
        for _ in 0..12 {
            for k in 1..=5 {
                g.a.held(k);
            }
            g.a.strike(&all[0], 1.0);
            g.run(&all, 1.4, &flat);
        }
        assert!(g.a.told()["sm"].as_f64() == Some(-1.0) && g.a.t - g.a.stumbled > 15.0 && !g.hits.is_empty());
    }

    /// A battle with him in it, for a side of so many.
    fn battle(all: &[One], secs: u64) -> (War, Instant) {
        let t = Instant::now();
        let mut w = War::new(0, true);
        w.step(all, false, t);
        w.levels.older(secs);
        let mut a = Ape::new(3);
        a.kept = true;
        w.ape = Some(a);
        w.apes(all, &flat, t);
        (w, t)
    }
    fn gold(w: &War, k: u32) -> f64 {
        w.shop.told([k].into_iter(), k, Instant::now())["g"].as_f64().unwrap()
    }
    fn xp(w: &War, k: u32) -> f64 {
        (1..w.levels.level(k)).map(crate::draft_level::need).sum::<f64>() + w.levels.told([k].into_iter(), k, Instant::now())["all"][0][2].as_f64().unwrap()
    }
    fn beat(w: &mut War, by: &One) {
        while w.ape.as_ref().is_some_and(Ape::up) {
            w.strike_ape(by, CAP);
        }
    }

    #[test]
    fn the_last_blow_wins_him_once_for_that_whole_side() {
        let all = [p(1, 0, 3.0, 0.0), p(2, 0, 60.0, 60.0), p(3, 1, -3.0, 0.0), p(4, 1, 4.0, 0.0), One { alive: false, ..p(5, 0, 4.0, 4.0) }];
        let (mut w, t) = battle(&all, 0);
        let was = [1, 2, 3, 4, 5].map(|k| gold(&w, k));
        // the first side does nearly all of it; one of the second strikes last, and four more blows come in the same moment
        while w.ape.as_ref().unwrap().left > 100.0 {
            w.strike_ape(&all[0], 90.0);
        }
        for o in [&all[2], &all[0], &all[3], &all[0], &all[2]] {
            w.strike_ape(o, 120.0);
        }
        assert_eq!([1, 2, 3, 4, 5].map(|k| gold(&w, k) - was[k as usize - 1]), [0.0, 0.0, 250.0, 150.0, 0.0]);
        assert_eq!([1, 2, 3, 4, 5].map(|k| xp(&w, k)), [0.0, 0.0, 200.0, 200.0, 0.0]);
        assert!(w.score == [0, 0] && w.counts.get(&3).is_none_or(|c| c.kills == 0), "he is nobody's kill");
        assert_eq!(w.told()["ap"]["won"], json!([1, 1, 3]));
        w.apes(&all, &flat, t + Duration::from_millis(100));
        assert_eq!((w.shop.blessed.clone(), w.creeps.blessed), (vec![3, 4], Some(1)));
    }

    #[test]
    fn the_blessing_is_six_six_and_twenty_for_so_long_and_ends_with_a_fall() {
        for (m, secs) in [(1u64, 45.0), (9, 45.0), (10, 60.0), (19, 60.0), (20, 75.0), (30, 75.0)] {
            let mut all = [p(1, 0, 3.0, 0.0), p(2, 0, 4.0, 1.0), p(3, 1, -3.0, 0.0), p(4, 1, 5.0, 5.0)];
            let (mut w, t) = battle(&all, m * 60);
            let plain = [w.shop.harder(1, "kaede", 0), w.shop.less(1)];
            beat(&mut w, &all[0]);
            // (as the server goes: a few times a second)
            let mut at = 0.0;
            let mut go = |w: &mut War, all: &[One], to: f64| while at < to - 1e-6 {
                at += 0.5;
                w.apes(all, &flat, t + Duration::from_secs_f64(at));
            };
            go(&mut w, &all, 0.5);
            assert!((w.shop.harder(1, "kaede", 0) / plain[0] - 1.06).abs() < 1e-9 && (w.shop.less(1) / plain[1] - 0.94).abs() < 1e-9 && w.shop.less(3) == 1.0);
            let pair = |by, who| crate::draft_shop::Pair { by, mine: "kaede", who, his: "kaede", plus: 0.0 };
            let blow = |w: &mut War, by, who| w.shop.blow(pair(by, who), 10.0, 0, 100.0, 0, 0, t).hurt;
            let (own, theirs, none) = (blow(&mut w, 1, 3), blow(&mut w, 3, 1), blow(&mut w, 3, 4));
            assert!((own / none - 1.06).abs() < 1e-6 && (theirs / none - 0.94).abs() < 1e-6, "{own} {theirs} {none}");
            all[1].alive = false;
            go(&mut w, &all, 1.0);
            all[1].alive = true;
            go(&mut w, &all, secs - 1.0);
            assert_eq!((w.shop.blessed.clone(), w.creeps.blessed), (vec![1], Some(0)), "whoever fell has lost it: minute {m}");
            go(&mut w, &all, secs + 1.5);
            assert!(w.shop.blessed.is_empty() && w.creeps.blessed.is_none(), "over after {secs}");
        }
        assert!((stronger() - 1.2).abs() < 1e-9);
    }

    #[test]
    fn a_side_that_is_behind_gets_more_xp_for_him() {
        let all = [p(1, 0, 3.0, 0.0), p(2, 1, -3.0, 0.0)];
        let (mut w, t) = battle(&all, 0);
        for _ in 0..4 {
            w.levels.titan(2, t);
        }
        let more = 1.0 + w.behind()[0] / 100.0;
        assert!(more >= 1.2);
        beat(&mut w, &all[0]);
        assert_eq!(xp(&w, 1), (200.0 * more).round());
    }

    #[test]
    fn he_is_back_after_exactly_five_minutes_whole_and_pushes_out_whoever_stands_there() {
        let all = [p(1, 0, 3.0, 0.0), p(2, 1, 9.0, 0.0)];
        let mut g = Go::new(400.0);
        g.run(&all, 0.1, &flat);
        while !g.a.strike(&all[0], CAP) {}
        let fell = g.a.secs;
        assert!(g.a.st == State::Fall && !g.a.strike(&all[0], CAP), "one death, once");
        g.run(&all, 299.0, &flat);
        assert_eq!((g.a.st, g.a.told()["back"].as_u64()), (State::Gone, Some(fell + 300 - g.a.secs)));
        while g.a.st == State::Gone {
            g.run(&all, 0.05, &flat);
        }
        assert_eq!((g.a.st, g.a.secs, g.a.left), (State::Rise, fell + 300, Ape::full(fell + 300, 1)));
        assert_eq!(g.hits.len(), 1);
        let h = g.hits[0].1;
        assert!(h.k == 1 && h.d == 0.0 && (3.0 + h.push.0 * METRE) > ROOM, "{h:?}");
        assert!(!g.a.strike(&all[0], 50.0), "not before he stands");
        g.run(&all, RISES + 0.1, &flat);
        assert_eq!(g.a.st, State::Rest);
    }

    #[test]
    fn switched_off_there_is_nothing_of_him() {
        OFF.set(true);
        let all = [p(1, 0, 3.0, 0.0), p(2, 1, -3.0, 0.0)];
        let t = Instant::now();
        let mut w = War::new(0, true);
        w.step(&all, false, t);
        let before = w.told();
        assert!(w.apes(&all, &flat, t).is_empty() && w.ape.is_none());
        w.strike_ape(&all[0], 100.0);
        assert_eq!(w.told(), before);
        assert!(before.get("ap").is_none() && !ring(MID.0, MID.1));
        assert!(in_ring(MID.0 + 10.0, MID.1) && !in_ring(MID.0 + 13.0, MID.1));
        OFF.set(false);
        w.apes(&all, &flat, t);
        assert!(w.ape.is_some() && w.told().get("ap").is_some() && ring(MID.0, MID.1), "and without a word from the admins he is there");
    }

    #[test]
    fn a_page_that_leaves_in_the_middle_changes_nothing_and_his_numbers_are_nobody_elses() {
        let all = [p(1, 0, 4.0, 0.0), p(2, 1, -4.0, 1.0)];
        let mut g = Go::new(0.0);
        g.wake(&all, 0);
        g.a.strike(&all[1], 50.0);
        g.run(&all[1..], 2.0, &flat);
        assert!(g.a.st == State::Fight && g.hits.iter().all(|h| h.1.k == 2));
        assert!(is(K) && !crate::draft_war::is_shade(K) && !crate::draft_titan::is(K) && !crate::draft_creep::is(K) && !crate::draft_bot::is(K));
    }

    #[test]
    fn the_ai_players_go_for_him_together_or_not_at_all() {
        let mut a = Ape::new(1);
        let f = |k: u32, side: u8, far: f64, hp: f64, level: f64| Fighter { k, side, x: MID.0 + far / METRE, y: MID.1, hp, level };
        let five = |far: f64, hp: f64, level: f64| (1..=5).map(|k| f(k, 0, if k < 4 { far } else { 90.0 }, hp, level)).chain((6..=10).map(|k| f(k, 1, 90.0, 100.0, 3.0))).collect::<Vec<_>>();
        let mut go = |l: &[Fighter], danger: [bool; 2]| {
            a.go = [false; 2];
            a.plan(l, danger, [0.0; 2]);
            a.go
        };
        assert_eq!(go(&five(40.0, 90.0, 4.0), [false; 2]), [true, false]);
        assert_eq!(go(&five(40.0, 90.0, 3.5), [false; 2]), [false; 2], "not grown yet");
        assert_eq!(go(&five(40.0, 50.0, 6.0), [false; 2]), [false; 2], "not well enough");
        assert_eq!(go(&five(70.0, 90.0, 6.0), [false; 2]), [false; 2], "not near enough");
        assert_eq!(go(&five(40.0, 90.0, 6.0), [true, false]), [false; 2], "a tower of theirs is in danger");
        // two of the others down
        let mut l = five(40.0, 90.0, 2.0);
        (l[5].hp, l[6].hp) = (0.0, 0.0);
        assert_eq!(go(&l, [true, false]), [true, false]);
        // one alone never
        assert_eq!(go(&[f(1, 0, 5.0, 100.0, 15.0), f(2, 1, 90.0, 0.0, 1.0), f(3, 1, 90.0, 0.0, 1.0)], [false; 2]), [false; 2]);
        // a person asks, with at least one beside them
        a.ask(0, MID, 10.0);
        a.go = [false; 2];
        a.plan(&five(40.0, 90.0, 1.0), [false; 2], [0.0; 2]);
        assert_eq!(a.go, [true, false]);
        // the others come, two more than they are: they leave him, and the others take him
        let l: Vec<Fighter> = (1..=3).map(|k| f(k, 0, 10.0, 80.0, 5.0)).chain((6..=10).map(|k| f(k, 1, 12.0, 100.0, 5.0))).collect();
        a.asked = [-1.0; 2];
        a.plan(&l, [false; 2], [0.0; 2]);
        assert_eq!(a.go, [false, true]);
        a.plan(&l, [false; 2], [0.0; 2]);
        assert_eq!(a.go, [false, true], "not back again at once");
        // the side that is behind: not while the others still have most of him before them; below four tenths it comes, though a tower of its own is in danger, and keeps its strong attacks; two of the others far off are enough to begin by itself
        let mut a = Ape::new(1);
        let on = |them: f64, us: f64| (1..=5).map(|k| f(k, 0, them, 90.0, 6.0)).chain((6..=10).map(|k| f(k, 1, us, 80.0, 3.0))).collect::<Vec<_>>();
        let (from, to) = (on(5.0, 80.0), on(90.0, 80.0));
        (a.st, a.go, a.left) = (State::Fight, [true, false], a.whole * 0.6);
        a.harm = vec![(1, 0.0, 50.0)];
        a.plan(&from, [false, true], [-3.0, 3.0]);
        assert!((a.go, a.steal) == ([true, false], [false; 2]) && a.sight(1).unwrap().near && !a.sight(0).unwrap().near, "it comes nearer, no more");
        a.left = a.whole * 0.38;
        a.plan(&from, [false, true], [-3.0, 3.0]);
        assert_eq!((a.go, a.steal, a.sight(1).unwrap().steal), ([true, true], [false, true], true));
        let mut b = Ape::new(1);
        b.plan(&to, [false, true], [-3.0, 3.0]);
        assert_eq!((b.go, b.steal), ([false, true], [false; 2]), "the others are all far off");
        let mut b = Ape::new(1);
        b.plan(&to, [false, true], [0.0; 2]);
        assert_eq!(b.go, [false; 2], "a side that isn't behind doesn't");
    }
}
