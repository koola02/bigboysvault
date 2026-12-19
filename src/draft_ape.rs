//! The Ape Titan (the owner, 19 Dec 2026: "go for ape titan plan but reduce the buff after defeating it a bit it's too op. and remove the marks of his attacks it's too dumb"): the one great boss, in the very middle of the map,
//! on the safe way across. He sits there from the first second and harms nobody until somebody hits him properly; then he fights whoever hurts him most, and never leaves his ring. The last blow wins him for that side: gold and
//! XP for all of them, and a blessing for a while on them and their creeps. Five minutes after his fall he breaks up out of the ground again.
//!
//! Unlike the eight titans (src/draft_titan.rs) he is the server's, as the creeps are (src/draft_creep.rs): where he is, whom he goes for, when a blow of his begins, where it comes down and when. Each player's own game judges
//! whether it reaches them, as it shows him (the dodge they see is the dodge they get); the server judges it for the AI players. Nothing is drawn on the ground before a blow: only his body and his sounds tell.
//! How he fights (the owner, 19 Dec 2026: "it lacks momentum weight fierceness and brutality") is docs/APE-TITAN-KONG.md, in the game's own repository: an attack is several blows and the ways he goes in it, and after each blow he aims the next anew.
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
/// Whoever strikes him from farther off than this, or from outside his ring, does nothing ("Too Far"): he never leaves it, and nobody may stand where he can't get at them and shoot him down.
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
/// Well inside his ring: from here one's blows count (the AI players fight him from here).
pub fn inside(p: (f64, f64)) -> bool {
    gap(p, MID) * METRE < the_ring() - 0.5
}
fn in_ring(x: f64, y: f64) -> bool {
    gap((x, y), MID) * METRE < the_ring() + ROUND
}

/// What he bears at the start, so much more with every minute of the battle, and at most; and how much of it (%) for the bigger side's number: this, and so much for each of them.
const HEALTH: f64 = 1900.0;
const HEALTH_MORE: f64 = 370.0;
const HEALTH_MOST: f64 = 10000.0;
const FEW: f64 = 25.0;
const EACH: f64 = 15.0;
/// No single blow takes more than this: the end is always several blows, so that a steal needs timing.
const CAP: f64 = 150.0;
/// So much of his health (%) within so many seconds wakes him; less makes him growl.
const WAKE: f64 = 2.0;
const WAKE_SECS: f64 = 4.0;
/// He calms down after so long without a blow, or with nobody there; and then, so long after the last blow, he gets well again, this much of himself (%) a second, till he is whole (the owner, 19 Dec 2026: "when no one is attacking it, it should regenerate to full health").
const CALM: f64 = 8.0;
const ALONE: f64 = 5.0;
const HEAL: f64 = 12.0;
/// He is back so many minutes after his fall.
const BACK: f64 = 5.0;
/// How much harder he strikes with every minute (%), and at most.
const HARD: f64 = 4.5;
const HARD_MOST: f64 = 200.0;
/// Seconds between two of his attacks: less after each Rage, and none after the last.
const REST: f64 = 0.55;
/// The nearer he is to his end the wilder he gets (the owner: "it should increase in ferocity while it approaches death like in monster hunter"): after each of his rages he strikes so much harder, and does everything so much quicker (%), till he is dead or whole again.
const FIERCE: [f64; 3] = [12.0, 28.0, 50.0];
const QUICK: [f64; 3] = [10.0, 20.0, 32.0];
/// So many stuns or pulls within so many seconds make him stumble for so long; not again for so long.
const HOLDS: f64 = 4.0;
const HOLDS_SECS: f64 = 10.0;
const STUMBLE: f64 = 1.2;
const STUMBLE_EACH: f64 = 20.0;
/// He walks, and walks after his last rage (metres a second; after the first two in between); and turns (radians a second).
const PACE: f64 = 3.2;
const PACE_ANGRY: f64 = 6.5;
const TURN: f64 = 3.4;
/// He turns on the spot before he walks when whoever he is after is this far round (radians); and before he strikes, this far.
const ROUND_FIRST: f64 = 1.0;
const FACES: f64 = 0.61;
/// Between two attacks he comes as near as this (metres).
const CLOSE: f64 = 4.6;
/// For each blow of an attack after the first he aims anew, this far round at most (radians).
const ANEW: f64 = 40.0 * PI / 180.0;
/// The way that goes with a blow is as long as the move has it, or shorter if whoever he is after is nearer, so that his fist comes down on them: at least so much of it (%) with the first blow, and with those after it. (Shorter than that only where his ring or a
/// rock ends it.) Nearer to him than NEAR (metres) nobody is worth his fists from above: they would come down behind them.
const SHORT: [f64; 2] = [20.0, 0.0];
const NEAR: f64 = 3.2;
/// The charge and the leap: for somebody at least so far off (metres), and not again for so long.
const LONG_OFF: f64 = 6.0;
const AGAIN: f64 = 9.0;
/// The mounds of rock round his ring, each with a loose stone on it (docs/APE-TITAN-ROCKS.md in the game's own repository): where the stone's middle lies, and the way he faces while he tears it off (away from the middle). The game has the same places
/// with the stones' shapes in Web/art/ape_stones.json; its Tools/checks/ape.mjs says when the two differ.
const MOUNDS: &str = include_str!("ape_stones.json");
/// How he takes one (docs/APE-TITAN-ROCKS.md; metres, and seconds of the moves `tear` and `hurl`). Out of his gallop he comes to GALLOPS_TO before the stone's middle, up to STRIDES.0 of way at a fast walk of STRIDES.1 a second to WALKS_TO, and nearer than BESIDE he needs no
/// run. Then the first of the PULLS carries him up to the stone, TAKES from its middle; it comes loose at LOOSE, and the second one carries him back with it, to HURLS from there.
const GALLOPS_TO: f64 = 4.3;
const WALKS_TO: f64 = 3.5;
const STRIDES: (f64, f64) = (4.0, 5.5);
const BESIDE: f64 = 1.5;
const TAKES: f64 = 2.7;
const HURLS: f64 = 4.6;
const PULLS: [(f64, f64, u8); 2] = [(0.0, 0.29, 3), (0.8, 1.12, 1)];
const LOOSE: f64 = 0.8;
const TEAR: f64 = 1.15;
/// Then (seconds of `hurl`) he turns round with it, from when to when; the throw goes with whoever it is meant for till AIMED; his step along the throw, from when to when, so far, down to half of it where there is no room; and he lets go at LETS, with the middle of the stone so far
/// ahead of him and so high up (ape.json `stone`).
const SPINS: (f64, f64) = (0.04, 0.44);
/// He has the stone at his right: who is farther round on his left than this he takes over his right, the long way. Which way is settled so many seconds before he begins to turn (every page knows it by then); from then on he goes on round as he has begun.
const LEFT: f64 = 130.0 * PI / 180.0;
const SETTLED: f64 = 0.25;
const AIMED: f64 = 0.45;
const STEP: (f64, f64, f64) = (0.4, 1.0, 3.5);
const LETS: f64 = 0.75;
const HANDS: (f64, f64) = (4.84, 5.92);
/// It flies as fast as his hands let go of it (metres a second, straight down) to where they stand when the aim is fixed, at least so far before him and at most; nobody is hurt under it. It strikes SHORT_OF behind its own front edge and ploughs on from there. A rock it flies against stops it: then it hurts whoever is
/// so near to that place.
const FLIES: f64 = 32.0;
const HURLED: (f64, f64) = (6.0, 16.0);
const SHORT_OF: f64 = 1.5;
/// Half as wide as the stone, and half as high.
const STONE: f64 = 0.8;
/// A stone that is gone lies there again when he rises, or when he has slept for so long with nobody within FAR of him.
const GROWS: f64 = 20.0;
/// They and the stone he hurls are worth so much less to him than his fists: he is a beast that goes for whoever is near.
const LATER: f64 = 0.4;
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
/// Right by a mound he takes less room: so much (map squares), and so far round it (metres).
const NARROW: f64 = 0.7;
const BY: f64 = 2.8;
/// Off the ground by this much (map squares) a blow along the ground goes under one.
pub const OVER: f64 = 0.5;
/// The way he looks while he rests: across the road, at neither base.
const LOOKS: f64 = FRAC_PI_4 * 3.0;

/// How a blow lies: round a place; a part of a ring round him, over whoever is under his chest; a line that runs out from him; along his own way, as he passes.
#[derive(Clone, Copy, PartialEq, Debug)]
pub enum Shape {
    Circle,
    Arc,
    Line,
    Way,
}
/// One blow, as it is before the admins have changed anything: the second it lands, and when he aims it anew (0: with the attack's beginning); how hard; circle: so far ahead of him, so wide round that; arc: from so far off to so far, `half` its angle to each
/// side; line: so long and so wide across; way: so wide across; can it be jumped over; how far it throws them; by how much it slows them (%), and for how long.
struct Strike {
    t: f64,
    aim: f64,
    s: Shape,
    hit: f64,
    far: f64,
    wide: f64,
    half: f64,
    /// How far ahead of him his fist itself is then, if not `far`: he goes so far that it comes down on them.
    fist: f64,
    jump: bool,
    push: f64,
    slow: f64,
    secs: f64,
}
/// One of his six attacks: its blows, the way that goes with each (from when to when, how many metres ahead, how: `eased`), how long it all takes. `old`: which of the five attacks of before a page from before shows for it.
struct Kind {
    id: &'static str,
    old: usize,
    wait: f64,
    all: f64,
    blows: &'static [Strike],
    go: &'static [(f64, f64, f64, u8)],
}
pub const POUND: usize = 0;
pub const SWAT: usize = 1;
pub const CHARGE: usize = 2;
pub const LEAP: usize = 3;
pub const RIP: usize = 4;
pub const RAGE: usize = 5;
const PLAIN: Strike = Strike { t: 0.0, aim: 0.0, s: Shape::Circle, hit: 0.0, far: 0.0, wide: 0.0, half: 0.0, fist: 0.0, jump: true, push: 0.0, slow: 0.0, secs: 0.0 };
const KINDS: [Kind; 6] = [
    // right fist, left fist, both
    Kind {
        id: "pound",
        old: 0,
        wait: 1.15,
        all: 3.9,
        blows: &[Strike { t: 1.15, hit: 19.0, far: 4.0, wide: 2.4, ..PLAIN }, Strike { t: 1.8, aim: 1.15, hit: 19.0, far: 4.0, wide: 2.4, ..PLAIN }, Strike { t: 2.75, aim: 1.95, hit: 32.0, far: 4.2, wide: 3.4, ..PLAIN }],
        go: &[(0.8, 1.15, 1.4, 1), (1.45, 1.8, 1.4, 1), (2.35, 2.75, 1.6, 1)],
    },
    // the back of one hand, then the other fist from far behind
    Kind {
        id: "swat",
        old: 1,
        wait: 1.15,
        all: 3.3,
        blows: &[
            Strike { t: 1.15, s: Shape::Arc, hit: 19.0, far: 1.8, wide: 6.2, half: FRAC_PI_2, fist: 4.9, jump: false, push: 2.5, ..PLAIN },
            Strike { t: 2.0, aim: 1.25, s: Shape::Arc, hit: 31.0, far: 1.8, wide: 6.6, half: 65.0 * PI / 180.0, fist: 5.7, jump: false, push: 4.5, ..PLAIN },
        ],
        go: &[(0.85, 1.15, 0.6, 1), (1.55, 2.0, 2.4, 1)],
    },
    // over whoever is in his way, and at its end both fists into the ground. (Its ways are worked out in `charge`; the second blow's moment is counted from the end of the run)
    Kind { id: "charge", old: 2, wait: 0.95, all: 1.75, blows: &[Strike { s: Shape::Way, hit: 24.0, wide: 3.8, jump: false, push: 3.0, ..PLAIN }, Strike { t: 0.35, hit: 32.0, far: 3.0, wide: 3.2, ..PLAIN }], go: &[] },
    // two steps, off the ground, and down on where they stood as he began. (Its ways: `leap`)
    Kind { id: "leap", old: 2, wait: 1.65, all: 3.2, blows: &[Strike { t: 1.65, hit: 43.0, far: 2.5, wide: 3.6, ..PLAIN }], go: &[] },
    // the loose stone of one of the mounds, torn off and hurled at somebody: it strikes where they stood, and ploughs on from there. (Its times are counted from when he has reached the mound, its moment is when he lets go; the rest: `hurl`, `throws`)
    Kind { id: "rip", old: 3, wait: TEAR + LETS, all: TEAR + 2.3, blows: &[Strike { t: TEAR + LETS, aim: TEAR + AIMED, s: Shape::Line, hit: 43.0, far: SHORT_OF + 5.0, wide: 2.6, slow: 30.0, secs: 1.5, ..PLAIN }], go: &[] },
    // all round him
    Kind { id: "rage", old: 4, wait: 2.0, all: 3.5, blows: &[Strike { t: 2.0, hit: 14.0, wide: 9.0, jump: false, slow: 40.0, secs: 2.0, ..PLAIN }], go: &[] },
];
/// How long what he hurls ploughs on; and at which parts of his health (%) he rages.
const RUNS: f64 = 0.35;
const RAGES: [f64; 3] = [75.0, 50.0, 25.0];
/// The charge: he lunges so far, from when to when, faster and faster; then whole rounds of his gallop, each so many metres at so many metres a second, all of them longer or shorter by at most so much; then he skids so far, for so long, slower and
/// slower. Whoever is nearer to him than UNDER as he begins is under his chest: he goes over them.
const LUNGE: (f64, f64, f64) = (0.65, 0.95, 1.65);
const ROUNDS: f64 = 6.05;
const GALLOP: f64 = 11.0;
const STRETCH: f64 = 0.18;
const SKID: (f64, f64) = (0.55, 3.0);
const UNDER: f64 = 3.0;
/// The leap: two steps, at most so far, from when to when; in the air, from when to when; and on the ground on again, so far, till when.
const STEPS: (f64, f64, f64) = (0.1, 0.9, 2.0);
const ALOFT: (f64, f64) = (0.95, 1.65);
const PLOUGH: (f64, f64) = (2.1, 1.0);
impl Kind {
    fn own(&self, key: &str, own: f64, least: f64, most: f64) -> f64 {
        within(&format!("ape.{}.{key}", self.id), own, least, most)
    }
    /// The same of its blow `i`: `hit`, `hit2`, `hit3`.
    fn of(&self, i: usize, key: &str, own: f64, least: f64, most: f64) -> f64 {
        if i == 0 {
            self.own(key, own, least, most)
        } else {
            self.own(&format!("{key}{}", i + 1), own, least, most)
        }
    }
}
/// How far along a way he is, at this part of its time: 0 evenly, 1 slow at both ends, 2 faster and faster, 3 slower and slower (the page's own: draft-ape.js `eased`).
fn eased(how: u8, k: f64) -> f64 {
    match how {
        1 => k * k * (3.0 - 2.0 * k),
        2 => k * k,
        3 => k * (2.0 - k),
        _ => k,
    }
}

/// A blow of an attack that goes on, as the page is told of it too. Places in map squares, lengths in metres, seconds from the attack's beginning.
#[derive(Clone, Copy, Debug)]
pub struct Blow {
    pub t: f64,
    /// So long it runs on from there (a line, his way).
    pub run: f64,
    /// From when on it is known where it goes.
    pub aim: f64,
    s: Shape,
    at: (f64, f64),
    f: f64,
    far: f64,
    wide: f64,
    half: f64,
    hit: f64,
    pub jump: bool,
    push: f64,
    slow: (f64, f64),
}
const NONE: Blow = Blow { t: 0.0, run: 0.0, aim: 0.0, s: Shape::Circle, at: (0.0, 0.0), f: 0.0, far: 0.0, wide: 0.0, half: 0.0, hit: 0.0, jump: false, push: 0.0, slow: (0.0, 0.0) };
impl Blow {
    /// Does it come down on this place? (As wide as it is, and `more` metres.)
    pub fn on(&self, p: (f64, f64), more: f64) -> bool {
        let d = gap(p, self.at) * METRE;
        match self.s {
            Shape::Circle => d < self.wide + more,
            Shape::Arc => d > self.far - more && d < self.wide + more && turned(toward(self.at, p) - self.f).abs() <= self.half + more / d.max(0.5) + 1e-9,
            Shape::Line | Shape::Way => {
                let (s, off) = self.along(p);
                s > -more && s < self.far + more && off.abs() < self.wide / 2.0 + more
            }
        }
    }
    /// How far along it a place lies, and how far beside it (to its left: less than nothing).
    fn along(&self, p: (f64, f64)) -> (f64, f64) {
        let (x, y, c, s) = ((p.0 - self.at.0) * METRE, (p.1 - self.at.1) * METRE, self.f.cos(), self.f.sin());
        (x * c + y * s, y * c - x * s)
    }
    fn aside(&self, p: (f64, f64)) -> f64 {
        self.f + if self.along(p).1 >= 0.0 { FRAC_PI_2 } else { -FRAC_PI_2 }
    }
    /// The way out of it from there.
    pub fn out_of(&self, p: (f64, f64)) -> f64 {
        match self.s {
            Shape::Circle => toward(self.at, p),
            // (in under his chest, from close by)
            Shape::Arc => toward(self.at, p) + if gap(p, self.at) * METRE < (self.far + self.wide) / 2.0 - 0.4 { PI } else { 0.0 },
            Shape::Line | Shape::Way => self.aside(p),
        }
    }
}
/// A way he goes in an attack: from when to when, where to, and how.
#[derive(Clone, Copy, Debug)]
struct Way {
    a: f64,
    b: f64,
    to: (f64, f64),
    how: u8,
}
/// An attack that goes on.
#[derive(Clone, Copy, Debug)]
pub struct Attack {
    pub n: u32,
    /// How often he has aimed anew in it.
    v: u32,
    pub kind: usize,
    /// When it began (his own clock), and how long until it is over.
    t: f64,
    all: f64,
    from: (f64, f64),
    b: [Blow; 3],
    many: usize,
    go: [Way; 4],
    ways: usize,
    stone: Option<Stone>,
    /// So much quicker than it was made all of it goes.
    quick: f64,
}
/// The stone he takes and hurls: of which mound, at whom; from where he hurls it. The second he has got there and begins to tear at it, when it comes loose, when the next move begins, from when to when he turns round, and when he lets go; the way he looks as he goes there,
/// then as he tears at it, and how far round he turns with it from there (to the left: less than nothing, as far as LEFT; to the right the rest of the round). Where it comes down, and how high up its middle is then (metres; more than its own half: at a rock).
#[derive(Clone, Copy, Debug)]
struct Stone {
    m: usize,
    k: u32,
    at: (f64, f64),
    tear: f64,
    loose: f64,
    hurl: f64,
    spins: (f64, f64),
    lets: f64,
    from: f64,
    face: f64,
    turn: f64,
    down: (f64, f64),
    up: f64,
}
impl Attack {
    /// All of it so much quicker, the same ways and blows; only a stone that is in the air flies as fast as ever, and ploughs on as long.
    fn quicker(mut self, by: f64) -> Attack {
        let flies = self.stone.map(|s| self.b[0].t - s.lets);
        for q in &mut self.b[..self.many] {
            (q.t, q.aim) = (q.t / by, q.aim / by);
            q.run /= if flies.is_some() { 1.0 } else { by };
        }
        for w in &mut self.go[..self.ways] {
            (w.a, w.b) = (w.a / by, w.b / by);
        }
        if let (Some(s), Some(f)) = (&mut self.stone, flies) {
            for t in [&mut s.tear, &mut s.loose, &mut s.hurl, &mut s.spins.0, &mut s.spins.1, &mut s.lets] {
                *t /= by;
            }
            self.b[0].t = s.lets + f;
        }
        (self.all, self.quick) = (self.all / by, by);
        self
    }
    pub fn blows(&self) -> &[Blow] {
        &self.b[..self.many]
    }
    /// Where he is at this second of it.
    fn place(&self, t: f64) -> (f64, f64) {
        let mut p = self.from;
        for w in self.go[..self.ways].iter().filter(|w| t > w.a) {
            let k = eased(w.how, ((t - w.a) / (w.b - w.a).max(1e-6)).min(1.0));
            p = (p.0 + (w.to.0 - p.0) * k, p.1 + (w.to.1 - p.1) * k);
        }
        p
    }
    /// The way he looks as it begins.
    fn first(&self) -> f64 {
        self.stone.map_or(self.b[0].f, |s| s.from)
    }
    /// Has he the stone in his hands?
    fn carries(&self, t: f64) -> bool {
        self.stone.is_some_and(|s| t >= s.loose && t < s.lets)
    }
    /// The way he looks: at where the next blow goes, as far as he has aimed it; with a stone along his way there, then at it, then round with it to whom he hurls it at (the page's own: draft-ape.js `facing`).
    fn looks(&self, t: f64) -> f64 {
        if let Some(s) = self.stone {
            let part = |a: f64, b: f64| eased(1, ((t - a) / (b - a).max(1e-6)).clamp(0.0, 1.0));
            let (a, b) = if s.tear > 0.0 { ((s.tear - 0.2).max(0.0), s.tear + 0.1) } else { (0.0, 0.1) };
            return if t < s.hurl { s.from + turned(s.face - s.from) * part(a, b) } else { s.face + s.turn * part(s.spins.0, s.spins.1) };
        }
        self.blows().iter().rev().find(|q| q.aim <= t).map_or(self.b[0].f, |q| q.f)
    }
    /// Will this blow of it still come down on somebody who stays there, and can it be seen yet that it goes there?
    pub fn comes(&self, i: usize, t: f64, p: (f64, f64), more: f64) -> bool {
        let q = &self.b[i];
        t >= q.aim && t <= q.t + q.run && q.on(p, more) && (q.s != Shape::Way || q.along(p).0 > q.along(self.place(t)).0 - more)
    }
    fn told(&self, t: f64) -> Value {
        let r = |v: f64| (v * 100.0).round() / 100.0;
        let r3 = |v: f64| (v * 1000.0).round() / 1000.0;
        let p = |p: (f64, f64)| json!([r(p.0), r(p.1)]);
        let s = |s: Shape| match s {
            Shape::Circle => "c",
            Shape::Arc => "a",
            Shape::Line => "l",
            Shape::Way => "w",
        };
        let blows: Vec<Value> = self.blows().iter().map(|q| json!({ "t": r3(q.t), "run": r3(q.run), "s": s(q.s), "at": p(q.at), "f": r3(q.f), "far": r(q.far), "wide": r(q.wide), "half": r3(q.half), "d": r(q.hit), "j": q.jump, "push": r(q.push), "slow": [r(q.slow.0), r(q.slow.1)] })).collect();
        let go: Vec<Value> = self.go[..self.ways].iter().map(|w| json!([r3(w.a), r3(w.b), r(w.to.0), r(w.to.1), w.how])).collect();
        // (and one blow of it the way a page from before knows it: his first, of the charge its end)
        let q = if self.kind == CHARGE { &self.b[1] } else { &self.b[0] };
        let mut v = json!({ "n": self.n, "v": self.v, "id": KINDS[self.kind].id, "t": ((t - self.t).max(0.0) * 1000.0).round(), "e": r3(self.all), "q": r3(self.quick), "f": r3(self.b[0].f), "from": p(self.from), "go": go, "b": blows,
            "k": KINDS[self.kind].old, "w": r3(q.t), "run": r3(q.run), "to": p(self.place(q.t)), "at": p(q.at), "far": r(q.far), "wide": r(q.wide), "d": r(q.hit), "j": q.jump, "push": r(q.push), "slow": [r(q.slow.0), r(q.slow.1)] });
        if let Some(s) = self.stone {
            v["m"] = json!(s.m);
            v["r"] = json!({ "tear": r3(s.tear), "loose": r3(s.loose), "hurl": r3(s.hurl), "spin": [r3(s.spins.0), r3(s.spins.1)], "lets": r3(s.lets), "from": r3(s.from), "face": r3(s.face), "turn": r3(s.turn), "down": p(s.down), "up": r(s.up) });
        }
        v
    }
}

/// The mounds: where the middle of each one's stone lies, and the way he faces there.
fn mounds() -> &'static [((f64, f64), f64)] {
    static ALL: std::sync::OnceLock<Vec<((f64, f64), f64)>> = std::sync::OnceLock::new();
    ALL.get_or_init(|| {
        let v: Value = serde_json::from_str(MOUNDS).unwrap_or_default();
        let n = |v: &Value| v.as_f64().unwrap_or(0.0);
        v["stones"].as_array().map_or(Vec::new(), |l| l.iter().map(|s| ((n(&s["at"][0]), n(&s["at"][1])), n(&s["face"]))).collect())
    })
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
    /// Whom each blow of the attack that goes on has struck; how far along it is (a line, his way), and whether it is done; which of them he has aimed.
    had: Vec<(usize, u32)>,
    ran: [f64; 3],
    done: [bool; 3],
    aims: usize,
    /// When he may strike again, his last two attacks, when he last leapt and last charged; which attack he turns round for, at whom, till when; and which way he is turning.
    ready: f64,
    last: [usize; 2],
    leapt: f64,
    charged: f64,
    plans: Option<(usize, u32, f64)>,
    to: f64,
    /// When he last hurled a stone; which of the mounds have theirs no longer (a bit each); since when nobody has been near him in his sleep; the one that has fallen out of his hands: of which attack, of which mound, when; and whether he stumbles as soon as the one
    /// he has let go of is down.
    hurled: f64,
    taken: u32,
    quiet: f64,
    dropped: Option<(u32, usize, f64)>,
    reels: bool,
    /// Whom he goes for, since when, and how many attacks in a row have been for them.
    target: u32,
    on_since: f64,
    row: u32,
    /// Who has struck him, when, how hard; when the last was; since when nobody has been there.
    harm: Vec<(u32, f64, f64)>,
    struck: f64,
    alone: Option<f64>,
    /// How often he has raged: so wild is he.
    rages: usize,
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

/// So many metres on from a place, that way.
fn on_from(p: (f64, f64), f: f64, m: f64) -> (f64, f64) {
    (p.0 + f.cos() * m / METRE, p.1 + f.sin() * m / METRE)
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
            ran: [0.0; 3],
            done: [false; 3],
            aims: 0,
            ready: 0.0,
            last: [9; 2],
            leapt: -99.0,
            charged: -99.0,
            plans: None,
            to: LOOKS,
            hurled: -99.0,
            taken: 0,
            quiet: 0.0,
            dropped: None,
            reels: false,
            target: 0,
            on_since: 0.0,
            row: 0,
            harm: Vec::new(),
            struck: -99.0,
            alone: None,
            rages: 0,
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
        // (a page's own rule is exactly FAR, and the ring; by the time this is heard they may have moved a step)
        if !self.up() || d <= 0.0 || gap((by.x, by.y), MID) * METRE > the_ring() + 1.5 || gap((by.x, by.y), self.at()) * METRE > within("ape.far", FAR, 1.0, 100.0) + 1.5 {
            return false;
        }
        let d = d.min(within("ape.cap", CAP, 1.0, 1e6));
        self.left -= d;
        self.harm.push((by.k, self.t, d));
        self.struck = self.t;
        if self.left <= 0.0 {
            self.breaks_off();
            self.left = 0.0;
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
                (self.alone, self.row, self.target, self.plans) = (None, 0, 0, None);
            } else if self.st == State::Rest && self.t - self.growled > 3.0 {
                (self.growled, self.growls) = (self.t, self.growls + 1);
            }
        }
        false
    }
    /// Somebody stuns him, or pulls him: it does nothing to him, but enough of them close together make him stumble, and what he was about to do, or the rest of it, comes to nothing.
    pub fn held(&mut self, by: u32) {
        if self.st != State::Fight || self.holds.iter().any(|h| h.0 == by && self.t - h.1 < 1.0) {
            return;
        }
        self.holds.push((by, self.t));
        self.reel();
    }
    /// He stumbles, if it has been enough. (A stone he has let go of is on its way, whatever happens to him: till it is down he stands.)
    fn reel(&mut self) {
        self.reels = self.blow.is_some_and(|b| b.stone.is_some_and(|s| (s.lets..b.b[0].t + b.b[0].run).contains(&(self.t - b.t))));
        if !self.reels && self.holds.len() as f64 >= within("ape.holds", HOLDS, 1.0, 100.0) && self.t - self.stumbled >= within("ape.stumbleeach", STUMBLE_EACH, 0.0, 600.0) {
            self.holds.clear();
            self.breaks_off();
            self.stumbled = self.t;
            self.ready = self.t + within("ape.stumble", STUMBLE, 0.0, 30.0);
        }
    }
    /// What he is in the middle of comes to nothing. A stone he had in his hands falls out of them, and is gone; one he hadn't torn off yet stays where it is.
    fn breaks_off(&mut self) {
        if let Some((b, s)) = self.blow.and_then(|b| b.stone.map(|s| (b, s))).filter(|(b, _)| b.carries(self.t - b.t)) {
            self.taken |= 1 << s.m;
            self.dropped = Some((b.n, s.m, self.t));
        }
        self.blow = None;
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
                self.heals(dt);
                let full = Ape::full(self.secs, many);
                (self.left, self.whole) = (self.left / self.whole * full, full);
                // (and after a while alone every mound has its stone again)
                if all.iter().any(|o| o.alive && gap((o.x, o.y), self.at()) * METRE < within("ape.far", FAR, 1.0, 100.0)) {
                    self.quiet = t;
                }
                if t - self.quiet.max(self.since) >= within("ape.stones", GROWS, 0.0, 600.0) {
                    self.taken = 0;
                }
            }
            State::Wake => {
                if t - self.since >= WAKES {
                    self.set(State::Fight);
                    (self.ready, self.leapt) = (t + 0.3, t);
                }
            }
            State::Fight => self.fight(all, air, dt, out),
            State::Home => {
                self.heals(dt);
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
    /// Nobody strikes him any more: he gets well again, and as calm as he was when he had so much left.
    fn heals(&mut self, dt: f64) {
        if self.left < self.whole && self.t - self.struck >= within("ape.alone", ALONE, 0.5, 600.0).min(within("ape.calm", CALM, 0.5, 600.0)) {
            self.left = (self.left + self.whole * within("ape.heal", HEAL, 0.0, 100.0) / 100.0 * dt).min(self.whole);
            self.rages = self.rages.min(RAGES.iter().filter(|c| self.part() <= **c).count());
        }
    }
    /// After so many rages (none: 0).
    fn wild(&self, key: &str, own: [f64; 3], most: f64) -> f64 {
        self.rages.checked_sub(1).map_or(0.0, |i| within(&format!("ape.{key}{}", i + 1), own[i], 0.0, most))
    }
    fn quick(&self) -> f64 {
        1.0 + self.wild("quick", QUICK, 60.0) / 100.0
    }
    /// So far from calm (0) to his wildest (1).
    fn fury(&self) -> f64 {
        self.rages as f64 / RAGES.len() as f64
    }
    /// He breaks up out of the ground, whole, in the middle of his ring; whoever stands there is pushed out, and not hurt.
    fn rise(&mut self, all: &[One], many: usize, out: &mut Vec<Hit>) {
        self.set(State::Rise);
        ((self.x, self.y), self.f) = (MID, LOOKS);
        self.whole = Ape::full(self.secs, many);
        (self.left, self.rages, self.blow, self.plans, self.taken) = (self.whole, 0, None, None, 0);
        self.harm.clear();
        self.holds.clear();
        for o in all.iter().filter(|o| o.alive && gap((o.x, o.y), MID) * METRE < ROOM) {
            let (a, go) = (toward(MID, (o.x, o.y)), ROOM / METRE - gap((o.x, o.y), MID) + 0.6);
            out.push(Hit { k: o.k, d: 0.0, push: (a.cos() * go, a.sin() * go), slow: (0.0, 0.0) });
        }
    }

    /// How hard he strikes by now, beside the first minute; and how wild he is.
    fn might(&self) -> f64 {
        let own = 1.0 + get("ape.hard", HARD) / 100.0 * self.secs as f64 / 60.0;
        own.min(within("ape.hardmost", HARD_MOST, 1.0, 10_000.0) / 100.0) * (1.0 + self.wild("fierce", FIERCE, 1000.0) / 100.0)
    }
    fn fight(&mut self, all: &[One], air: &dyn Fn(u32) -> f64, dt: f64, out: &mut Vec<Hit>) {
        let t = self.t;
        if let Some(b) = self.blow {
            // (on his way to a stone, or with it in his hands, he calms down like at any other time)
            if b.stone.is_some_and(|s| t - b.t < s.lets) && self.calms(&self.those(all)) {
                return;
            }
            self.go_on(all, air, dt, out);
            return;
        }
        self.to = self.f;
        if t < self.stumbled + within("ape.stumble", STUMBLE, 0.0, 30.0) {
            return;
        }
        let there = self.those(all);
        if self.calms(&there) {
            return;
        }
        // three quarters, half, a quarter of him left: he rages
        if self.rages < RAGES.len() && self.part() <= RAGES[self.rages] {
            self.rages = RAGES.iter().filter(|c| self.part() <= **c).count();
            if let Some(b) = self.aimed(RAGE, self.at()) {
                self.begin(b);
                return;
            }
        }
        let Some(o) = self.choose(&there) else { return };
        let (p, d) = ((o.x, o.y), gap((o.x, o.y), self.at()) * METRE);
        let fast = within("ape.paceangry", PACE_ANGRY, 0.1, 30.0);
        if t < self.ready {
            // between two attacks he comes nearer, and turns to them: on the spot first, if they are behind him
            let ahead = self.turn(toward(self.at(), p), dt) < ROUND_FIRST;
            if ahead && d > CLOSE {
                let slow = within("ape.pace", PACE, 0.1, 30.0);
                let pace = slow + (fast - slow).max(0.0) * self.fury();
                self.walk(p, (pace * dt).min(d - CLOSE));
            }
            return;
        }
        // (what he has turned round for he does, if it still reaches them)
        let plan = self.plans.filter(|q| t < q.2).and_then(|(kind, k, _)| {
            let o = there.iter().find(|o| o.k == k)?;
            self.aimed(kind, (o.x, o.y)).filter(|a| a.blows().iter().any(|q| q.on((o.x, o.y), 0.0))).map(|a| (a, k))
        });
        match plan.or_else(|| self.pick(&there, &o)) {
            Some((mut b, k)) if turned(b.first() - self.f).abs() < FACES => {
                if let Some(s) = &mut b.stone {
                    s.k = k;
                }
                self.begin(b);
            }
            Some((b, k)) => {
                if self.plans.is_none_or(|q| t >= q.2 || (q.0, q.1) != (b.kind, k)) {
                    self.plans = Some((b.kind, k, t + 1.5));
                }
                self.turn(b.first(), dt);
            }
            None => {
                if self.turn(toward(self.at(), p), dt) < ROUND_FIRST {
                    self.walk(p, fast * dt);
                }
            }
        }
    }
    /// Whoever he can go for: in his ring, or striking him from outside it.
    fn those(&self, all: &[One]) -> Vec<One> {
        let (ring, far) = (the_ring(), within("ape.far", FAR, 1.0, 100.0));
        all.iter().filter(|o| o.alive && (gap((o.x, o.y), MID) * METRE <= ring || (gap((o.x, o.y), self.at()) * METRE <= far && self.harm.iter().any(|h| h.0 == o.k)))).copied().collect()
    }
    /// Nobody strikes him any more, or nobody is there: he goes home.
    fn calms(&mut self, there: &[One]) -> bool {
        let t = self.t;
        self.alone = if there.is_empty() { self.alone.or(Some(t)) } else { None };
        let yes = t - self.struck > within("ape.calm", CALM, 0.5, 600.0) || self.alone.is_some_and(|a| t - a > within("ape.alone", ALONE, 0.5, 600.0));
        if yes {
            self.breaks_off();
            self.set(State::Home);
            (self.alone, self.target, self.plans) = (None, 0, None);
        }
        yes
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
    /// An attack as it would be, begun now, for somebody at `p` who stays there, as quick as he is by now (the rage itself takes its time: it is what tells them). None: there is no room for it.
    fn aimed(&self, kind: usize, p: (f64, f64)) -> Option<Attack> {
        self.made(kind, p).map(|a| if kind == RAGE { a } else { a.quicker(self.quick()) })
    }
    fn made(&self, kind: usize, p: (f64, f64)) -> Option<Attack> {
        let k = &KINDS[kind];
        let might = self.might();
        // (the admins may have made his wind-up longer or shorter: everything up to the first blow goes so much slower or quicker, the rest is as it was)
        let wait = k.own("wait", k.wait, 0.5, 20.0);
        let when = |t: f64| if t <= k.wait { t * wait / k.wait } else { t + wait - k.wait };
        let mut a = Attack { n: self.n + 1, v: 0, kind, t: self.t, all: when(k.all), from: self.at(), b: [NONE; 3], many: k.blows.len(), go: [Way { a: 0.0, b: 0.0, to: self.at(), how: 0 }; 4], ways: k.go.len(), stone: None, quick: 1.0 };
        for (i, q) in k.blows.iter().enumerate() {
            let of = |key: &str, own: f64, least: f64, most: f64| k.of(i, key, own, least, most);
            a.b[i] = Blow {
                t: when(q.t),
                run: if q.s == Shape::Line { RUNS } else { 0.0 },
                aim: when(q.aim),
                s: q.s,
                at: self.at(),
                f: self.f,
                far: of("far", q.far, 0.0, 60.0),
                wide: of("wide", q.wide, 0.1, 60.0),
                half: q.half,
                hit: of("hit", q.hit, 0.0, 999.0) * might,
                jump: q.jump,
                push: of("push", q.push, 0.0, 20.0),
                slow: (of("slow", q.slow, 0.0, 95.0), of("secs", q.secs, 0.0, 30.0)),
            };
        }
        for (i, g) in k.go.iter().enumerate() {
            a.go[i] = Way { a: when(g.0), b: when(g.1), to: self.at(), how: g.3 };
        }
        match kind {
            CHARGE => return self.charge(&mut a, wait, p).then_some(a),
            LEAP => self.leap(&mut a, &when, p),
            RIP => return self.hurl(&mut a, &when, p).then_some(a),
            _ => (0..a.many).for_each(|i| self.lay(&mut a, i, p)),
        }
        Some(a)
    }
    /// Where blow `i` of an attack comes down, and the way that goes with it, if it is aimed at somebody at `p` from where he will be then.
    fn lay(&self, a: &mut Attack, i: usize, p: (f64, f64)) {
        let k = &KINDS[a.kind];
        let from = if i == 0 { a.from } else { a.go[i - 1].to };
        let (was, way, d) = (if i == 0 { self.f } else { a.b[i - 1].f }, toward(from, p), gap(from, p) * METRE);
        let f = match i {
            _ if d < 0.3 => was,
            0 => way,
            _ => turned(was + turned(way - was).clamp(-ANEW, ANEW)),
        };
        if let Some(g) = k.go.get(i) {
            let fist = if k.blows[i].fist > 0.0 { k.blows[i].fist } else { a.b[i].far };
            let least = if i == 0 { within("ape.short", SHORT[0], 0.0, 100.0) } else { within("ape.short2", SHORT[1], 0.0, 100.0) };
            let m = (d - fist).clamp(g.2 * least / 100.0, g.2);
            a.go[i].to = on_from(from, f, Ape::room(from, f, m));
        }
        let here = a.place(a.b[i].t);
        let q = &mut a.b[i];
        (q.f, q.at) = (f, if q.s == Shape::Circle { on_from(here, f, q.far) } else { here });
    }
    /// To the mound from where a stone is with them soonest: with its stone still on it, the straight way there free, nothing in the stone's way, and they not too near to him there nor too far. He goes there, tears it off, turns round with it and lets go. False: there is none.
    fn hurl(&self, a: &mut Attack, when: &dyn Fn(f64) -> f64, p: (f64, f64)) -> bool {
        let (from, whole, mut best) = (a.from, *a, f64::MAX);
        for (m, (at, face)) in mounds().iter().enumerate().filter(|(m, _)| (self.taken >> m) & 1 == 0) {
            let by = |l: f64| on_from(*at, *face, -l);
            let (far, near) = (gap(from, by(GALLOPS_TO)) * METRE, gap(from, by(WALKS_TO)) * METRE);
            let (tear, to) = if far > STRIDES.0 { (far / GALLOP, by(GALLOPS_TO)) } else if near >= BESIDE { (near / STRIDES.1, by(WALKS_TO)) } else { (0.0, from) };
            if !Ape::free(from, to) || !Ape::free(to, by(TAKES)) {
                continue;
            }
            let first = if tear > 0.0 { toward(from, to) } else { *face };
            let s = |t: f64| tear + when(t);
            let mut b = Attack { all: whole.all + tear, ways: 4, stone: Some(Stone { m, k: 0, at: by(HURLS), tear, loose: s(LOOSE), hurl: s(TEAR), spins: (s(TEAR + SPINS.0), s(TEAR + SPINS.1)), lets: s(TEAR + LETS), from: first, face: *face, turn: 0.0, down: p, up: 0.0 }), ..whole };
            b.go = [
                Way { a: 0.0, b: tear, to, how: 0 },
                Way { a: s(PULLS[0].0), b: s(PULLS[0].1), to: by(TAKES), how: PULLS[0].2 },
                Way { a: s(PULLS[1].0), b: s(PULLS[1].1), to: by(HURLS), how: PULLS[1].2 },
                Way { a: s(TEAR + STEP.0), b: s(TEAR + STEP.1), to: by(HURLS), how: 1 },
            ];
            b.b[0].aim += tear;
            let d = gap(Ape::throws(&mut b, p, true), p) * METRE;
            let hits = b.b[0].s == Shape::Line && (Ape::least()..=Ape::most()).contains(&d) && gap(b.go[3].to, b.go[2].to) * METRE >= STEP.2 / 2.0 - 0.01;
            let soon = (turned(first - self.f).abs() - FACES).max(0.0) / TURN + b.b[0].t;
            if hits && soon < best {
                (best, *a) = (soon, b);
            }
        }
        best < f64::MAX
    }
    fn least() -> f64 {
        within("ape.rip.least", HURLED.0, HANDS.0, 60.0)
    }
    fn most() -> f64 {
        within("ape.rip.most", HURLED.1, HANDS.0, 60.0).max(Ape::least())
    }
    /// The stone's way, if it is hurled at somebody at `p`: it flies to where they stand, strikes there, and ploughs on; or a rock stops it. Gives from where he lets go of it. `open`: which way round he turns to it is not settled yet.
    fn throws(a: &mut Attack, p: (f64, f64), open: bool) -> (f64, f64) {
        let Some(s) = &mut a.stone else { return p };
        let (k, q) = (&KINDS[a.kind], &mut a.b[0]);
        let f = if gap(s.at, p) < 0.3 { q.f } else { toward(s.at, p) };
        // (he goes on round the way he has begun, though that has become the longer one)
        if open {
            s.turn = turned(f - s.face);
            s.turn += if s.turn < -LEFT { 2.0 * PI } else { 0.0 };
        } else {
            s.turn += turned(f - s.face - s.turn);
        }
        let step = Ape::room(s.at, f, STEP.2);
        a.go[3].to = on_from(s.at, f, step);
        let here = on_from(s.at, f, step * eased(1, (LETS - STEP.0) / (STEP.1 - STEP.0)));
        let d = (gap(here, p) * METRE).clamp(Ape::least(), Ape::most());
        (q.f, q.wide) = (f, k.of(0, "wide", k.blows[0].wide, 0.1, 60.0));
        // its way through the air: out of his hands, down in a straight line
        let ground = high(here.0, here.1);
        let up = |l: f64| HANDS.1 + (STONE - HANDS.1) * ((l - HANDS.0) / (d - HANDS.0).max(0.1)).max(0.0);
        let flies = |l: f64| (l - HANDS.0).max(0.0).hypot(HANDS.1 - up(l)) / FLIES;
        let rock = (0..(d / 0.25) as usize).map(|i| i as f64 * 0.25).find(|l| Ape::rock(on_from(here, f, *l), f, ground + up(*l) - STONE + 0.6));
        if let Some(l) = rock {
            let l = (l - 0.6).max(0.0);
            (s.down, s.up) = (on_from(here, f, l), up(l));
            (q.s, q.at, q.far, q.wide, q.run) = (Shape::Circle, s.down, 0.0, SHORT_OF, 0.0);
            q.t = s.lets + flies(l);
        } else {
            (s.down, s.up) = (on_from(here, f, d), STONE);
            let far = k.of(0, "far", k.blows[0].far, 0.0, 60.0).max(SHORT_OF);
            let on = (1..=((far - SHORT_OF) / 0.5) as usize).map(|i| i as f64 * 0.5).find(|l| Ape::rock(on_from(s.down, f, *l), f, high(s.down.0, s.down.1) + 1.2)).map_or(far - SHORT_OF, |l| (l - 0.5).max(0.25));
            (q.s, q.at, q.far, q.run) = (Shape::Line, on_from(s.down, f, -SHORT_OF), SHORT_OF + on, RUNS * (SHORT_OF + on) / far);
            q.t = s.lets + flies(d);
        }
        here
    }
    /// Is there a rock higher than this in the way of something as wide as his stone that goes by there that way?
    fn rock(p: (f64, f64), f: f64, low: f64) -> bool {
        [0.0, STONE, -STONE].iter().any(|w| {
            let q = on_from(p, f + FRAC_PI_2, *w);
            high(q.0, q.1) > low
        })
    }
    /// The leap: down so that the middle of the blow is where they stand now; no farther than to the edge of his ring, and where there is room for him.
    fn leap(&self, a: &mut Attack, when: &dyn Fn(f64) -> f64, p: (f64, f64)) {
        let (far, wide, from) = (a.b[0].far, a.b[0].wide, a.from);
        let (l, most) = (gap(p, MID), (the_ring() - wide) / METRE);
        let at = if l > most { (MID.0 + (p.0 - MID.0) / l * most, MID.1 + (p.1 - MID.1) / l * most) } else { p };
        let f = toward(from, at);
        let to = Ape::allowed(on_from(at, f, -far));
        let steps = Ape::room(from, f, STEPS.2.min((gap(from, to) * METRE - 1.0) / 2.0).max(0.0));
        a.go[..3].copy_from_slice(&[
            Way { a: when(STEPS.0), b: when(STEPS.1), to: on_from(from, f, steps), how: 1 },
            Way { a: when(ALOFT.0), b: when(ALOFT.1), to, how: 0 },
            Way { a: when(ALOFT.1), b: when(PLOUGH.0), to: on_from(to, f, Ape::room(to, f, PLOUGH.1)), how: 1 },
        ]);
        a.ways = 3;
        (a.b[0].f, a.b[0].at) = (f, on_from(to, f, far));
    }
    /// The charge: whole rounds of his gallop, one or two, a little longer or shorter, so that its end comes down as near to them as it can, or he runs over them on the way; with room for him all the way. False: there is none.
    fn charge(&self, a: &mut Attack, wait: f64, p: (f64, f64)) -> bool {
        let (from, f) = (a.from, toward(a.from, p));
        let late = KINDS[CHARGE].blows[1].t;
        let skid = eased(3, late / SKID.0) * SKID.1;
        // (from where he begins to the middle of his last blow, beside the gallop; and the room there is for the gallop)
        let ahead = LUNGE.2 + skid + a.b[1].far;
        let free = Ape::room(from, f, 2.0 * RING) - LUNGE.2 - SKID.1;
        let want = gap(from, p) * METRE - ahead;
        let rounds = |r: &f64| (free >= r * ROUNDS * (1.0 - STRETCH)).then(|| want.clamp(r * ROUNDS * (1.0 - STRETCH), (r * ROUNDS * (1.0 + STRETCH)).min(free)));
        let Some(run) = [1.0, 2.0].iter().filter_map(rounds).min_by(|x, y| (x - want).abs().total_cmp(&(y - want).abs())) else { return false };
        let (end, on) = (wait + run / GALLOP, |m: f64| on_from(from, f, m));
        a.go[..3].copy_from_slice(&[
            Way { a: LUNGE.0 * wait / LUNGE.1, b: wait, to: on(LUNGE.2), how: 2 },
            Way { a: wait, b: end, to: on(LUNGE.2 + run), how: 0 },
            Way { a: end, b: end + SKID.0, to: on(LUNGE.2 + run + SKID.1), how: 3 },
        ]);
        (a.ways, a.all) = (3, end + KINDS[CHARGE].all);
        let (first, last, over) = (wait + (UNDER - LUNGE.2) / GALLOP, end + late, LUNGE.2 + run + skid);
        // (over them: from where his middle passes whoever wasn't under his chest, to where his fists come down)
        let [q, e, _] = &mut a.b;
        (q.f, q.at, q.t, q.run, q.far, q.aim) = (f, on(UNDER), first, last - first, over - UNDER, 0.0);
        (e.f, e.at, e.t, e.aim) = (f, on(over + e.far), last, 0.0);
        true
    }
    /// The attack for this moment, and at whom: the one that would catch the most of them, whom he is after above all; not the one he has just made, if another would reach somebody; the charge, the leap and a stone only at somebody far off, and never two stones running.
    fn pick(&mut self, there: &[One], to: &One) -> Option<(Attack, u32)> {
        let (here, ring) = (self.at(), the_ring());
        let m = |o: &One| gap((o.x, o.y), here) * METRE;
        // (the farthest of those who strike him, inside the ring; and whom he is after)
        let away = there.iter().filter(|o| gap((o.x, o.y), MID) * METRE <= ring && self.harm.iter().any(|h| h.0 == o.k)).max_by(|a, b| m(a).total_cmp(&m(b))).copied();
        let mut best: [Option<(f64, Attack, u32)>; 2] = [None, None];
        for kind in [POUND, SWAT, CHARGE, LEAP, RIP] {
            let (since, long) = (self.t - [self.charged, self.leapt, self.hurled][kind.clamp(CHARGE, RIP) - CHARGE], (CHARGE..=RIP).contains(&kind));
            let aims: Vec<One> = match kind {
                _ if long && since <= AGAIN / self.quick() => continue,
                RIP if self.last[0] == RIP => continue,
                POUND => there.iter().filter(|o| m(o) >= NEAR).copied().collect(),
                _ if long && kind != RIP => away.into_iter().chain([*to]).filter(|o| m(o) >= LONG_OFF).collect(),
                _ => there.to_vec(),
            };
            for p in aims {
                let Some(a) = self.aimed(kind, (p.x, p.y)) else { continue };
                let on = |o: &One| a.blows().iter().filter(|q| q.on((o.x, o.y), 0.0)).count() as f64;
                let many: f64 = there.iter().map(|o| on(o).min(1.0) + 0.25 * (on(o) - 1.0).max(0.0)).sum();
                if many < 1.0 {
                    continue;
                }
                let part = |yes: bool, v: f64| if yes { v } else { 0.0 };
                let v = many + part(on(to) > 0.0, 0.9) - part(self.last[1] == kind, 0.7) - part(long, LATER) + part(long, ((since - AGAIN) / 8.0).min(1.5)) - turned(a.first() - self.f).abs() * 0.15 + 0.5 * self.chance();
                let best = &mut best[usize::from(self.last[0] == kind)];
                if best.as_ref().is_none_or(|b| v > b.0) {
                    *best = Some((v, a, p.k));
                }
            }
        }
        let [other, same] = best;
        other.or(same).map(|b| (b.1, b.2))
    }
    fn begin(&mut self, b: Attack) {
        self.n = b.n;
        if b.kind != RAGE {
            self.last = [b.kind, self.last[0]];
            self.row += 1;
        }
        match b.kind {
            LEAP => self.leapt = self.t,
            CHARGE => self.charged = self.t,
            RIP => self.hurled = self.t,
            _ => {}
        }
        (self.f, self.to) = (b.first(), b.first());
        (self.ran, self.done, self.aims, self.plans) = ([0.0; 3], [false; 3], 0, None);
        self.had.clear();
        self.blow = Some(b);
    }
    /// Whom he aims the next blow of an attack at: whom he is after; if they are down or gone, whoever is nearest before him.
    fn prey(&self, all: &[One], f: f64) -> Option<(f64, f64)> {
        let l = |o: &One| gap((o.x, o.y), self.at()) * METRE;
        let near = |far: f64| all.iter().filter(move |o| o.alive && l(o) < far);
        let before = |o: &&One| turned(toward(self.at(), (o.x, o.y)) - f).abs() < ANEW;
        near(14.0).find(|o| o.k == self.target).or_else(|| near(9.0).filter(before).min_by(|a, b| l(a).total_cmp(&l(b)))).map(|o| (o.x, o.y))
    }
    /// Whom he hurls the stone at: whom he took it for; if they are down or gone, whom he is after, or whoever is nearest to him there.
    fn mark(&self, all: &[One], b: &Attack) -> Option<(f64, f64)> {
        let s = b.stone?;
        let l = |o: &One| gap((o.x, o.y), s.at) * METRE;
        let near = || all.iter().filter(|o| o.alive && l(o) < 24.0);
        let of = |k: u32| near().find(move |o| o.k == k);
        of(s.k).or_else(|| of(self.target)).or_else(|| near().min_by(|a, b| l(a).total_cmp(&l(b)))).map(|o| (o.x, o.y))
    }
    /// The attack he is in the middle of goes on: he goes his way, aims the next blow anew, and at the moment of each it strikes whoever is there then.
    fn go_on(&mut self, all: &[One], air: &dyn Fn(u32) -> f64, dt: f64, out: &mut Vec<Hit>) {
        let Some(mut b) = self.blow else { return };
        let t = self.t - b.t;
        (self.x, self.y) = b.place(t);
        while self.aims + 1 < b.many && b.b[self.aims + 1].aim > 0.0 && t >= b.b[self.aims + 1].aim {
            self.aims += 1;
            if let Some(p) = self.prey(all, b.b[self.aims - 1].f) {
                (self.aims..b.many).for_each(|i| self.lay(&mut b, i, p));
                b.v += 1;
                self.blow = Some(b);
            }
        }
        if let Some(s) = b.stone {
            // the throw goes with whoever it is meant for till he is round; and once it has come loose the stone is no longer on its mound
            if let Some(p) = self.mark(all, &b).filter(|_| t < b.b[0].aim) {
                let was = b.stone.map(|s| s.down);
                Ape::throws(&mut b, p, t < s.hurl - SETTLED);
                if was.zip(b.stone.map(|s| s.down)).is_some_and(|(a, b)| gap(a, b) > 0.02) {
                    b.v += 1;
                    self.blow = Some(b);
                }
            }
            if t >= s.loose {
                self.taken |= 1 << s.m;
            }
            self.f = turned(b.looks(t));
            self.to = self.f;
            if self.reels && t >= b.b[0].t + b.b[0].run {
                self.reel();
                if self.blow.is_none() {
                    return;
                }
            }
        } else {
            self.turn(b.looks(t), dt);
        }
        for (i, q) in b.blows().iter().enumerate() {
            if self.done[i] || t < q.t {
                continue;
            }
            let was = self.ran[i];
            self.done[i] = t >= q.t + q.run;
            self.ran[i] = match q.s {
                _ if self.done[i] => q.far,
                Shape::Line => q.far * (t - q.t) / q.run,
                _ => q.along(self.at()).0,
            };
            for o in all.iter().filter(|o| o.alive) {
                let p = (o.x, o.y);
                // (each metre as it passes there; a jump goes over what comes along the ground; nothing goes through a wall of rock)
                let passes = q.run <= 0.0 || (was..=self.ran[i]).contains(&q.along(p).0);
                if self.had.contains(&(i, o.k)) || !q.on(p, 0.0) || !passes || (q.jump && air(o.k) >= OVER) || !clear(if q.s == Shape::Way { self.at() } else { q.at }, p) {
                    continue;
                }
                let a = if q.s == Shape::Way { q.aside(p) } else { toward(self.at(), p) };
                out.push(Hit { k: o.k, d: q.hit, push: (a.cos() * q.push / METRE, a.sin() * q.push / METRE), slow: q.slow });
                self.had.push((i, o.k));
            }
        }
        if t >= b.all {
            self.blow = None;
            self.ready = self.t + within("ape.rest", REST, 0.0, 60.0) * (1.0 - self.fury());
        }
    }

    /// He turns towards there. Gives how far round it still is.
    fn turn(&mut self, to: f64, dt: f64) -> f64 {
        let most = TURN * self.quick() * dt;
        self.to = to;
        self.f = turned(self.f + turned(to - self.f).clamp(-most, most));
        turned(to - self.f).abs()
    }
    /// How far he can go from there that way, in metres: as far as there is room for him all along it.
    fn room(from: (f64, f64), f: f64, m: f64) -> f64 {
        let mut l = 0.0;
        while l < m {
            let to = (l + 0.25_f64).min(m);
            if !Ape::may(from, on_from(from, f, to)) {
                break;
            }
            l = to;
        }
        l
    }
    /// Is the straight way from here to the place by a mound free?
    fn free(from: (f64, f64), to: (f64, f64)) -> bool {
        let (f, l) = (toward(from, to), gap(from, to) * METRE);
        (0..=(l / 0.25) as usize).map(|i| on_from(from, f, i as f64 * 0.25)).chain([to]).all(|p| Ape::fits(p) || (Ape::stands(p) && (gap(p, to) * METRE < BY || (gap(p, from) * METRE < BY && !Ape::fits(from)))))
    }
    /// May he go from here to there? Where there is room for him; and from where he stands by a mound, close up to the rock, away from it.
    fn may(from: (f64, f64), p: (f64, f64)) -> bool {
        Ape::fits(p) || (!Ape::fits(from) && Ape::stands(p) && gap(from, p) * METRE < BY)
    }
    /// Is there room for him there: near enough to the middle of his ring, and no rock where his body is?
    fn fits(p: (f64, f64)) -> bool {
        Ape::space(p, WIDE, 1e-6)
    }
    /// Can he stand there, if he is right by a rock?
    fn stands(p: (f64, f64)) -> bool {
        Ape::space(p, NARROW, 0.3)
    }
    fn space(p: (f64, f64), wide: f64, more: f64) -> bool {
        gap(p, MID) * METRE <= within("ape.roam", ROAM, 0.0, 30.0) + more
            && (0..8).all(|i| {
                let a = f64::from(i) * FRAC_PI_4;
                let q = (p.0 + a.cos() * wide, p.1 + a.sin() * wide);
                // (right by a mound some squares are closed to heroes only because they can't be got out of)
                high(q.0, q.1) < 0.6 && (wide < WIDE || open(cell(q.0, q.1)) != 0)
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
        let (a, d, stuck) = (toward(self.at(), to), (m / METRE).min(l), !Ape::stands(self.at()));
        for off in [0.0, 0.5, -0.5, 1.0, -1.0] {
            let p = (self.x + (a + off).cos() * d, self.y + (a + off).sin() * d);
            if stuck || Ape::may(self.at(), p) {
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
    /// When each side's AI players go for him: at least four of them (three mostly die of him), grown and well and near enough, with no tower of theirs in danger; or three with two of the others down; or because a person asks; or to take him from the others when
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
            let now = (level >= within("ape.ailevel", 4.0, 1.0, 100.0) && fit >= many.min(4) && !danger[s]) || (down >= 2 && fit >= many.min(3) && fit > 1) || theirs || alone;
            self.go[s] = near > 1 && (asked || (late && theirs) || (now && self.t >= self.rested[s]));
            self.steal[s] = self.go[s] && late && theirs && !own;
        }
    }
    /// What an AI player of `side` sees of him.
    pub fn sight(&self, side: u8) -> Option<Sight> {
        (!matches!(self.st, State::Gone | State::Fall)).then(|| Sight { at: self.at(), left: self.left, go: self.go[usize::from(side.min(1))], steal: self.steal[usize::from(side.min(1))], near: self.gather[usize::from(side.min(1))] && !self.go[usize::from(side.min(1))], blow: self.blow.map(|b| (b, self.t - b.t)) })
    }

    /// For every page: where he is, what he does and how long ago that began (ms), how much of him is left (hundredths, and the number), his attack, how often he has growled, whom he is after, since when he stumbles (ms; -1 he
    /// doesn't), how often he has raged (so wild is he: 0 to 3), which way he is turning, seconds until he is back; how often he has fallen, to which side and by whose blow; whose blessing it is, for how long, and who has it; how far he can be struck from; which mounds have their stone
    /// (`ro`); and the stone that has fallen out of his hands (`dr`): of which attack, of which mound, how long ago (ms).
    pub fn told(&self) -> Value {
        let r = |v: f64| (v * 100.0).round() / 100.0;
        let bless = self.bless.as_ref().map(|b| json!([b.side, ((b.till - self.t).max(0.0) * 10.0).round() / 10.0, b.who]));
        let stumbles = self.t - self.stumbled;
        json!({ "x": r(self.x), "y": r(self.y), "f": r(self.f), "st": self.st.name(), "t": ((self.t - self.since) * 1000.0).round(), "hp": r(self.part()), "left": self.left.ceil(), "a": self.blow.map(|b| b.told(self.t)), "g": self.growls, "on": self.target,
            "sm": if stumbles < within("ape.stumble", STUMBLE, 0.0, 30.0) { (stumbles * 1000.0).round() } else { -1.0 }, "fu": self.rages, "tf": r(if self.st == State::Fight { self.to } else { self.f }),
            "back": if matches!(self.st, State::Gone | State::Fall) { self.back.saturating_sub(self.secs) } else { 0 }, "won": [self.fell, u32::from(self.winner.0), self.winner.1], "bl": bless, "far": within("ape.far", FAR, 1.0, 100.0), "ro": (0..mounds().len()).filter(|m| (self.taken >> m) & 1 == 0).collect::<Vec<_>>(),
            "dr": self.dropped.filter(|d| self.t - d.2 < 3.0).map(|d| json!({ "n": d.0, "m": d.1, "t": ((self.t - d.2) * 1000.0).round() })) })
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
        /// One attack of this kind at somebody there (a place on the map), from its beginning to its end.
        fn blow(&mut self, kind: usize, at: (f64, f64), all: &[One], air: &dyn Fn(u32) -> f64) -> Attack {
            let b = self.a.aimed(kind, at).unwrap();
            self.a.begin(b);
            self.hits.clear();
            self.run(all, b.all - 0.1, air);
            b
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
    fn his_health_goes_by_the_clock_and_by_how_many_they_are() {
        let full = |m: u64, many: usize| Ape::full(m * 60, many).round();
        assert_eq!([full(0, 5), full(1, 5), full(5, 5), full(15, 5), full(20, 5), full(60, 5)], [1900.0, 2270.0, 3750.0, 7450.0, 9300.0, 10000.0]);
        assert_eq!([full(0, 3), full(0, 2), full(0, 1), full(0, 9)], [1330.0, 1045.0, 760.0, 1900.0]);
        let mut g = Go::new(0.0);
        let all = [p(1, 0, 3.0, 0.0)];
        g.wake(&all, 0);
        let part = g.a.part();
        assert!((g.a.whole - 760.0).abs() < 1e-6 && (part - 97.0).abs() < 1e-6, "{} {part}", g.a.whole);
    }

    #[test]
    fn left_alone_he_gets_well_again_to_the_full_and_calm_and_a_blow_stops_it() {
        // nobody there any more; or somebody who stands by and strikes no longer: he goes home and is whole within twenty seconds of the last blow
        for stays in [false, true] {
            let mut g = Go::new(0.0);
            let all = [p(1, 0, 12.0, 0.0)];
            g.wake(&all, 0);
            g.a.left = g.a.whole * 0.2;
            g.a.strike(&all[0], 1.0);
            g.run(&all, 6.0, &flat);
            assert!(g.a.rages == 3 && g.a.part() < 20.0, "as long as he fights nothing heals him");
            g.a.blow = None;
            g.a.strike(&all[0], 1.0);
            let there: &[One] = if stays { &all } else { &[] };
            let mut last = g.a.part();
            while g.a.part() < 100.0 && g.a.t - g.a.struck < 30.0 {
                g.run(there, 0.1, &flat);
                assert!(g.a.part() >= last && (g.a.part() == last || matches!(g.a.st, State::Home | State::Rest)), "{:?}", g.a.st);
                last = g.a.part();
            }
            assert!(g.a.part() == 100.0 && g.a.t - g.a.struck < 20.0 && g.a.rages == 0 && g.a.quick() == 1.0, "{stays}: {} after {}", g.a.part(), g.a.t - g.a.struck);
        }
        // struck in his sleep, too little to wake him: he is well again five seconds later, and not while it goes on
        let mut g = Go::new(0.0);
        let all = [p(1, 0, 3.0, 0.0)];
        g.run(&all, 0.1, &flat);
        g.a.left = g.a.whole * 0.5;
        for _ in 0..5 {
            g.a.strike(&all[0], g.a.whole * 0.001);
            g.run(&all, 4.5, &flat);
        }
        assert!(g.a.st == State::Rest && g.a.part() < 50.0);
        g.run(&all, 10.0, &flat);
        assert_eq!(g.a.part(), 100.0);
    }

    #[test]
    fn all_of_an_attack_goes_quicker_and_comes_down_in_the_same_places() {
        for (kind, d) in [(POUND, 6.0), (SWAT, 5.0), (CHARGE, 13.0), (LEAP, 9.0), (RIP, 9.0)] {
            let g = up_at(if kind == CHARGE { -8.0 } else { 0.0 }, &[]);
            let a = g.a.made(kind, spot(if kind == CHARGE { d - 8.0 } else { d }, 0.0)).unwrap();
            let b = a.quicker(1.25);
            assert!((b.all - a.all / 1.25).abs() < 1e-9 && b.told(b.t)["q"] == json!(1.25) && a.told(a.t)["q"] == json!(1.0));
            for (q, w) in a.blows().iter().zip(b.blows()) {
                let flies = a.stone.map_or(0.0, |s| q.t - s.lets);
                assert!((w.t - (q.t - flies) / 1.25 - flies).abs() < 1e-9 && w.at == q.at && w.f == q.f && w.hit == q.hit && (w.far, w.wide) == (q.far, q.wide), "{kind}: {q:?} {w:?}");
                let (x, y) = (a.place(q.t), b.place(w.t));
                assert!(flies > 0.0 || gap(x, y) < 1e-6, "{kind}: he is where he was then");
            }
            assert!(a.stone.zip(b.stone).is_none_or(|(s, w)| s.down == w.down && (w.lets - s.lets / 1.25).abs() < 1e-9));
        }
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
        assert!(g.a.st == State::Home && (CALM..CALM + 4.0).contains(&(g.a.t - g.a.struck)) && gap(g.a.at(), MID) > 1.0, "{:?} after {}", g.a.st, g.a.t - g.a.struck);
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
        let all = [p(1, 0, 3.0, 0.0), p(2, 0, 17.0, 0.0), p(3, 1, 14.0, 5.0)];
        g.run(&all, 0.1, &flat);
        let was = g.a.left;
        g.a.strike(&all[0], 9999.0);
        assert_eq!(g.a.left, was - CAP);
        g.a.strike(&all[1], 100.0);
        assert_eq!(g.a.left, was - CAP, "17 metres: outside his ring");
        g.a.strike(&all[2], 100.0);
        assert_eq!(g.a.left, was - CAP - 100.0);
    }

    /// Beside him and before him, in metres, along the road, which is open all the way.
    fn road(x: f64, y: f64) -> (f64, f64) {
        let way = toward(MID, (33.19, 31.48));
        (x * way.cos() - y * way.sin(), x * way.sin() + y * way.cos())
    }
    fn spot(x: f64, y: f64) -> (f64, f64) {
        (MID.0 + road(x, y).0 / METRE, MID.1 + road(x, y).1 / METRE)
    }
    /// Somebody at each of these places, 1, 2, 3 and so on.
    fn crowd(l: &[(f64, f64)]) -> Vec<One> {
        l.iter().zip(1..).map(|(q, k)| p(k, 0, road(q.0, q.1).0, road(q.0, q.1).1)).collect()
    }
    /// One attack at the first of them from `x` metres along the road: whom each blow of it has struck.
    fn attack(kind: usize, x: f64, l: &[(f64, f64)], air: &dyn Fn(u32) -> f64) -> (Go, Attack, [Vec<u32>; 3]) {
        let mut g = Go::new(0.0);
        let all = crowd(l);
        g.run(&all, 0.1, &flat);
        (g.a.st, g.a.target, (g.a.x, g.a.y)) = (State::Fight, 1, spot(x, 0.0));
        let b = g.blow(kind, (all[0].x, all[0].y), &all, air);
        let on = [0, 1, 2].map(|i| g.a.had.iter().filter(|h| h.0 == i).map(|h| h.1).collect());
        (g, b, on)
    }
    fn at_of(g: &Go) -> f64 {
        let (a, b) = (g.a.at(), road(1.0, 0.0));
        ((a.0 - MID.0) * b.0 + (a.1 - MID.1) * b.1) * METRE
    }

    #[test]
    fn each_blow_of_each_attack_reaches_as_far_as_it_says_and_no_farther() {
        // right, left, both: each comes down on whoever he is after, as far as the move has it; who is hit by which of them
        let (g, b, on) = attack(POUND, 0.0, &[(5.4, 0.0), (3.05, 0.0), (2.95, 0.0), (7.75, 0.0), (7.85, 0.0), (8.95, 0.0), (9.05, 0.0), (5.4, 2.35), (5.4, 2.45), (2.25, 0.0), (2.15, 0.0)], &flat);
        assert_eq!(on, [vec![1, 2, 4, 8], vec![1, 2, 4, 8], vec![1, 2, 3, 4, 5, 6, 8, 9, 10]], "{b:?}");
        assert!((at_of(&g) - 1.4).abs() < 0.02, "{}", at_of(&g));
        for (i, (t, d)) in [(1.15, 19.0), (1.8, 19.0), (2.75, 32.0)].into_iter().enumerate() {
            let h: Vec<_> = g.hits.iter().filter(|h| h.1.k == 1).collect();
            assert!((h[i].0 - (g.t - (b.all - 0.1)) - t).abs() < 0.11 && h[i].1.d == d, "each at its moment: {h:?}");
        }
        assert!((at_of(&attack(POUND, 0.0, &[(8.2, 0.0)], &flat).0) - 4.0).abs() < 0.02, "farther off he goes on after them with each");
        // the back of his hand over his front half, the other fist farther on over a narrower part of it; nobody under his chest
        let (g, b, on) = attack(SWAT, 0.0, &[(4.0, 0.0), (2.0, 0.0), (1.85, 0.0), (6.25, 0.0), (6.4, 0.0), (6.65, 0.0), (6.8, 0.0), (0.25, 5.5), (0.05, 5.5), (2.27, 4.51), (2.19, -4.55), (-3.0, 0.0)], &flat);
        assert_eq!(on, [vec![1, 2, 4, 8, 10, 11], vec![1, 2, 4, 5, 6, 10], vec![]], "{b:?}");
        let thrown: Vec<f64> = g.hits.iter().filter(|h| h.1.k == 1).map(|h| (h.1.push.0.hypot(h.1.push.1) * METRE * 10.0).round() / 10.0).collect();
        assert_eq!(thrown, [2.5, 4.5]);
        // he runs over them, from where he no longer goes over them to where his fists come down
        let (g, b, on) = attack(CHARGE, -8.0, &[(6.0, 0.0), (-5.1, 0.0), (-4.9, 0.0), (0.0, 1.8), (0.0, 2.0), (2.9, 0.0), (3.1, 0.0), (6.0, 3.1), (9.1, 0.0), (9.3, 0.0), (-8.0, 0.0), (0.0, -1.8)], &flat);
        assert_eq!(on, [vec![3, 4, 12, 6], vec![1, 6, 7, 8, 9], vec![]], "{b:?}");
        assert!((at_of(&g) - 3.4).abs() < 0.02, "{}", at_of(&g));
        let aside = |k: u32| g.hits.iter().find(|h| h.1.k == k).map(|h| (h.1.push.1 * road(1.0, 0.0).0 - h.1.push.0 * road(1.0, 0.0).1) * METRE).unwrap();
        assert!((aside(4) - 3.0).abs() < 1e-6 && (aside(12) + 3.0).abs() < 1e-6, "thrown aside, each to their own side");
        // on where the first of them stood as he began
        let (g, b, on) = attack(LEAP, 0.0, &[(7.6, 0.0), (4.1, 0.0), (3.9, 0.0), (11.1, 0.0), (11.3, 0.0), (7.6, 3.5)], &flat);
        assert_eq!(on[0], [1, 2, 4, 6], "{b:?}");
        assert!((at_of(&g) - 6.1).abs() < 0.02, "{}", at_of(&g));
        let (_, _, on) = attack(RAGE, 0.0, &[(8.9, 0.0), (-8.9, 0.0), (0.5, 0.0), (9.1, 0.0)], &flat);
        assert_eq!(on[0], [1, 2, 3], "all round, nine metres");
        // a jump goes over both fists, over the end of the charge, the leap and the stone that ploughs on; not over an arm, nor over himself as he runs, nor over what goes through the air
        let up = |_: u32| 0.8;
        for (kind, x, at, hit) in [(POUND, 0.0, 5.4, vec![]), (SWAT, 0.0, 4.0, vec![0, 1]), (CHARGE, -8.0, -2.0, vec![0]), (LEAP, 0.0, 7.6, vec![]), (RIP, 0.0, 9.0, vec![]), (RAGE, 0.0, 3.0, vec![0])] {
            let (g, _, _) = attack(kind, x, &[(at, 0.0)], &up);
            assert_eq!(g.a.had.iter().map(|h| h.0).collect::<Vec<_>>(), hit, "{}", KINDS[kind].id);
        }
    }

    #[test]
    fn everybody_can_run_out_of_every_blow_once_they_have_seen_it() {
        // 0.8 s after the attack has begun (the news, and a moment to see it), or 0.25 s after a later blow was aimed, at seven metres a second, from any spot but between his legs; whoever it is meant for
        let mut g = Go::new(0.0);
        g.run(&[], 0.1, &flat);
        let mut tried = [0; 6];
        // (the stone has its own: `whoever_walks_on…`)
        for (kind, k) in KINDS.iter().enumerate().filter(|k| k.0 != RIP) {
            for (x, d) in [(0.0, 3.0), (0.0, 5.0), (-8.0, 7.0), (-8.0, 9.0), (-8.0, 12.0), (-8.0, 17.0)] {
                (g.a.x, g.a.y) = spot(x, 0.0);
                let Some(a) = g.a.aimed(kind, spot(x + d, 0.0)) else { continue };
                for (i, q) in a.blows().iter().enumerate() {
                    let from = if q.aim > 0.0 { q.aim + 0.25 } else { 0.8 };
                    assert!(q.aim <= q.t - 0.6, "{} {i}: aimed {} s before", k.id, q.t - q.aim);
                    for (sx, sy) in (0..60 * 40).map(|n| (f64::from(n % 60) * 0.5 - 9.0, f64::from(n / 60) * 0.5 - 10.0)) {
                        let stands = spot(sx, sy);
                        if !q.on(stands, 0.0) || gap(stands, a.place(q.t)) * METRE < 1.0 {
                            continue;
                        }
                        tried[kind] += 1;
                        let free = (0..32).any(|w| {
                            let w = f64::from(w) * PI / 16.0;
                            let mut was = 0.0;
                            (0..=(q.run * 100.0) as usize).all(|j| {
                                let t = q.t + j as f64 / 100.0;
                                let p = on_from(stands, w, 7.0 * (t - from).max(0.0));
                                let ran = q.along(a.place(t)).0;
                                let hit = q.on(p, 0.0) && (q.run <= 0.0 || (was..=ran).contains(&q.along(p).0));
                                was = ran;
                                !hit
                            })
                        });
                        assert!(free, "{} blow {i} at {d} m: nobody gets away from ({sx}, {sy})", k.id);
                    }
                }
            }
        }
        assert!((0..6).all(|i| i == RIP || tried[i] > 100), "{tried:?}");
        // and in the game itself: whoever stands is hit by every blow of it, whoever runs at those moments by none, though he aims each one anew at them
        for (kind, runs) in [(POUND, false), (POUND, true), (SWAT, false), (SWAT, true)] {
            let mut all = crowd(&[(5.0, 0.5)]);
            g.run(&all, 0.1, &flat);
            (g.a.st, g.a.target, (g.a.x, g.a.y)) = (State::Fight, 1, MID);
            let b = g.a.aimed(kind, (all[0].x, all[0].y)).unwrap();
            g.a.begin(b);
            g.hits.clear();
            while let Some(b) = g.a.blow {
                let t = g.a.t - b.t;
                let next = b.blows().iter().rposition(|q| t >= if q.aim > 0.0 { q.aim + 0.25 } else { 0.8 }).filter(|i| runs && t < b.b[*i].t && b.b[*i].on((all[0].x, all[0].y), 0.1));
                if let Some(i) = next {
                    (all[0].x, all[0].y) = on_from((all[0].x, all[0].y), b.b[i].out_of((all[0].x, all[0].y)), 0.35);
                }
                g.run(&all, 0.05, &flat);
            }
            assert_eq!(g.hits.len(), if runs { 0 } else { b.many }, "{} {runs} {:?}", KINDS[kind].id, g.hits);
        }
    }

    #[test]
    fn he_aims_each_blow_anew_but_not_farther_round_than_forty_degrees_nor_later_than_it_says() {
        for (kind, side) in [(POUND, 1.0), (POUND, -1.0), (SWAT, 1.0)] {
            let mut g = Go::new(0.0);
            let mut all = crowd(&[(5.0, 0.0)]);
            g.run(&all, 0.1, &flat);
            (g.a.st, g.a.target, (g.a.x, g.a.y)) = (State::Fight, 1, MID);
            let b = g.a.aimed(kind, (all[0].x, all[0].y)).unwrap();
            g.a.begin(b);
            let n = b.n;
            while let Some(b) = g.a.blow {
                let t = g.a.t - b.t;
                // (they run round him, always behind what he has aimed at)
                let w = b.b[0].f + side * (0.5 + t);
                (all[0].x, all[0].y) = on_from(g.a.at(), w, 5.0);
                g.run(&all, 0.05, &flat);
                let Some(now) = g.a.blow else { break };
                assert_eq!(now.n, n);
                for i in 0..b.many {
                    let round = turned(now.b[i].f - now.b[i.max(1) - 1].f);
                    assert!(round.abs() <= ANEW + 1e-9, "{round}");
                    if now.v == b.v || t + 0.05 > b.b[i].t - 0.6 + 0.051 {
                        assert!(now.b[i].at == b.b[i].at && now.b[i].t == b.b[i].t, "blow {i} at {t} s: it stays where it was aimed");
                    }
                }
                assert!(gap(b.place(t), now.place(t)) < 1e-9, "where he has been stays as it was");
                if t > 2.2 {
                    assert!(now.v as usize == b.many - 1 && turned(now.b[b.many - 1].f - now.b[0].f) * side > 0.6, "he has come round after them: {now:?}");
                }
            }
        }
        // the next blow is aimed at whoever is before him, when whom he was after has fallen
        let mut g = Go::new(0.0);
        let mut all = crowd(&[(5.0, 0.0), (5.0, 2.0)]);
        g.run(&all, 0.1, &flat);
        (g.a.st, g.a.target) = (State::Fight, 1);
        let b = g.a.aimed(SWAT, (all[0].x, all[0].y)).unwrap();
        g.a.begin(b);
        all[0].alive = false;
        g.run(&all, 1.4, &flat);
        let b = g.a.blow.unwrap();
        assert!((b.b[1].f - toward(b.place(1.3), (all[1].x, all[1].y))).abs() < 0.02 && b.v == 1);
    }

    #[test]
    fn he_never_leaves_his_ring_nor_goes_through_a_rock_and_charges_whole_rounds() {
        let mut g = Go::new(0.0);
        g.run(&[], 0.1, &flat);
        let (mut many, mut two) = (0, 0);
        for n in 0..24 * 4 * 24 * 5 {
            let (a, r, w, d) = (f64::from(n % 24) * PI / 12.0, f64::from(n / 24 % 4) * 2.9, f64::from(n / 96 % 24) * PI / 12.0, 6.5 + f64::from(n / 2304) * 2.6);
            let at = on_from(MID, a, r);
            if !Ape::fits(at) {
                continue;
            }
            (g.a.x, g.a.y) = at;
            for kind in 0..KINDS.len() {
                let Some(b) = g.a.aimed(kind, on_from(at, w, d)) else { continue };
                for i in 0..=80 {
                    let q = b.place(b.all * f64::from(i) / 80.0);
                    // (in the leap only where he comes down counts)
                    assert!(kind == LEAP && i < 60 || Ape::fits(q) || (kind == RIP && Ape::stands(q)), "{} from {a:.1} {r} to {w:.1} {d}", KINDS[kind].id);
                }
                if kind == CHARGE {
                    let (run, time) = (gap(b.go[0].to, b.go[1].to) * METRE, b.go[1].b - b.go[1].a);
                    let rounds = (run / ROUNDS).round().max(1.0);
                    assert!((run / rounds / ROUNDS - 1.0).abs() <= STRETCH + 1e-6 && (run / time - GALLOP).abs() < 1e-6 && rounds < 3.0, "{run} {time}");
                    (many, two) = (many + 1, two + usize::from(rounds > 1.5));
                }
            }
        }
        assert!(many > 500 && two > 50, "{many} {two}");
        // whoever runs along in his way is run over once
        let mut g = Go::new(0.0);
        let mut all = crowd(&[(-4.0, 0.0)]);
        g.run(&all, 0.1, &flat);
        (g.a.st, g.a.target, (g.a.x, g.a.y)) = (State::Fight, 1, spot(-8.0, 0.0));
        let b = g.a.aimed(CHARGE, spot(9.0, 0.0)).unwrap();
        g.a.begin(b);
        g.hits.clear();
        while g.a.blow.is_some() {
            if g.a.t - b.t > 1.0 {
                (all[0].x, all[0].y) = on_from(g.a.at(), b.b[0].f, 0.1);
            }
            g.run(&all, 0.05, &flat);
        }
        assert_eq!(g.a.had, [(0, 1), (1, 1)], "by himself once, by his fists at the end once: {:?}", g.hits);
        assert_eq!(g.hits.len(), 2);
    }

    /// Him, awake, so many metres along the road, whoever else there is.
    fn up_at(x: f64, all: &[One]) -> Go {
        let mut g = Go::new(0.0);
        g.run(all, 0.1, &flat);
        (g.a.st, g.a.target, (g.a.x, g.a.y)) = (State::Fight, 1, spot(x, 0.0));
        g.a.struck = g.a.t;
        g
    }
    fn round(a: f64, m: f64) -> (f64, f64) {
        on_from(MID, a, m)
    }

    #[test]
    fn he_hurls_the_stone_that_is_there_soonest_over_free_ground_only_and_lands_it_on_them() {
        assert_eq!(mounds().len(), 6);
        for (i, (at, face)) in mounds().iter().enumerate() {
            let (o, of) = mounds()[(i + 3) % 6];
            assert!((gap(*at, MID) * METRE - 11.7).abs() < 0.01 && turned(toward(MID, *at) - face).abs() < 1e-3, "{i}");
            assert!(gap((2.0 * MID.0 - o.0, 2.0 * MID.1 - o.1), *at) < 0.001 && (turned(of - face).abs() - PI).abs() < 1e-3, "the map turned half round is the same map");
            assert!(Ape::stands(on_from(*at, *face, -TAKES)), "he has room right before mound {i}");
        }
        let (mut g, mut many, mut none, mut used, mut runs) = (up_at(0.0, &[]), 0, 0, [0; 6], [0; 3]);
        for n in 0..12 * 4 * 36 * 5 {
            let (from, p) = (round(f64::from(n % 12) * PI / 6.0, f64::from(n / 12 % 4) * 2.5), round(f64::from(n / 48 % 36) * PI / 18.0, 4.0 + f64::from(n / 1728) * 2.5));
            if !Ape::fits(from) || high(p.0, p.1) > 0.6 {
                continue;
            }
            ((g.a.x, g.a.y), g.a.taken) = (from, 0);
            let Some(a) = g.a.aimed(RIP, p) else {
                none += 1;
                continue;
            };
            let (s, q) = (a.stone.unwrap(), a.b[0]);
            // none of the others would have been sooner
            for m in 0..6u32 {
                g.a.taken = 63 ^ (1 << m);
                if let Some(o) = g.a.aimed(RIP, p) {
                    let soon = |a: &Attack| (turned(a.first() - g.a.f).abs() - FACES).max(0.0) / TURN + a.b[0].t;
                    assert!(soon(&a) <= soon(&o) + 1e-9, "{n}");
                }
            }
            // he goes there, stands before the stone, and is carried back from it; nowhere through a rock; he looks at it while he tears at it, and at them when he lets go
            for i in 0..=90 {
                assert!(Ape::stands(a.place(a.all * f64::from(i) / 90.0)), "{n}: {from:?} {p:?}");
            }
            let (at, face) = mounds()[s.m];
            assert!((gap(a.place(s.tear + 0.5), at) * METRE - TAKES).abs() < 1e-6 && (gap(a.place(s.hurl), at) * METRE - HURLS).abs() < 1e-6);
            assert!(turned(a.looks(s.tear + 0.5) - face).abs() < 1e-9 && turned(a.looks(s.lets) - q.f).abs() < 1e-9 && (-LEFT - 1e-9..=2.0 * PI - LEFT + 1e-9).contains(&s.turn));
            runs[if s.tear == 0.0 { 0 } else if (gap(from, a.go[0].to) * METRE / s.tear - GALLOP).abs() < 1e-6 { 2 } else { 1 }] += 1;
            // it comes down where they stand, the flight and all it ploughs through free of rock
            let here = a.place(s.lets);
            let d = gap(here, p) * METRE;
            assert!(q.s == Shape::Line && gap(s.down, p) < 1e-9 && (6.0..=16.0).contains(&d) && (q.t - s.lets - (d - HANDS.0).hypot(HANDS.1 - STONE) / FLIES).abs() < 1e-9 && q.on(p, 0.0));
            assert!((0..(q.far * 4.0) as usize).all(|i| { let w = on_from(q.at, q.f, i as f64 / 4.0); high(w.0, w.1) < 1.3 + high(p.0, p.1) }));
            (many, used[s.m]) = (many + 1, used[s.m] + 1);
        }
        assert!(many > 2000 && used.iter().all(|u| *u > 50) && runs.iter().all(|r| *r > 20), "{many} {none} {used:?} {runs:?}");
        // whoever stands where there is no mound, on the road or anywhere else, isn't safe from one: from the middle of his ring he reaches all round
        ((g.a.x, g.a.y), g.a.taken) = (MID, 0);
        for a in 0..72 {
            for m in [7.0, 9.0, 10.0] {
                let p = round(f64::from(a) * PI / 36.0, m);
                assert!(high(p.0, p.1) > 0.6 || g.a.aimed(RIP, p).is_some(), "{} degrees, {m} m", a * 5);
            }
        }
        // near by there is none, nor when all are gone
        assert!(g.a.aimed(RIP, round(0.6, 2.0)).is_none_or(|a| gap(a.place(a.stone.unwrap().lets), round(0.6, 2.0)) * METRE >= 6.0));
        g.a.taken = 63;
        assert!(g.a.aimed(RIP, round(0.6, 9.0)).is_none());
    }

    #[test]
    fn the_stone_strikes_where_they_stood_and_ploughs_on_and_nobody_under_its_flight_is_hurt() {
        let mut g = up_at(0.0, &[]);
        let a = g.a.aimed(RIP, spot(9.0, 0.0)).unwrap();
        let (s, q) = (a.stone.unwrap(), a.b[0]);
        let on = |l: f64, w: f64| on_from(on_from(s.down, q.f, l), q.f + FRAC_PI_2, w);
        let places = [on(0.0, 0.0), on(-1.4, 0.0), on(-1.6, 0.0), on(0.0, 1.2), on(0.0, -1.4), on(q.far - 1.6, 0.0), on(q.far - 1.4, 0.0), on(-3.0, 0.0)];
        let all: Vec<One> = places.iter().zip(1..).map(|(p, k)| One { k, side: 0, x: p.0, y: p.1, alive: true }).collect();
        g = up_at(0.0, &all);
        let b = g.blow(RIP, places[0], &all, &flat);
        let mut on: Vec<u32> = g.a.had.iter().map(|h| h.1).collect();
        on.sort_unstable();
        assert_eq!(on, [1, 2, 4, 6], "{b:?}");
        let at = |k: u32| g.hits.iter().find(|h| h.1.k == k).unwrap().0 - (g.t - (b.all - 0.1));
        assert!(g.hits.iter().all(|h| h.1.d == 43.0 && h.1.slow == (30.0, 1.5)) && at(2) >= b.b[0].t - 0.01 && at(6) - at(2) > 0.1, "{:?}", g.hits);
        assert!(at(2) - b.b[0].t < 0.11 && b.stone.unwrap().lets < b.b[0].t);
        // a rock in its way: it goes no farther, and hurts whoever is right by there
        let tall = (0..360).flat_map(|a| (10..40).map(move |m| (f64::from(a).to_radians(), f64::from(m) * 0.5))).map(|(a, m)| round(a, m)).find(|p| high(p.0, p.1) > 3.9 && g.a.aimed(RIP, *p).is_none());
        let mut c = b;
        let behind = tall.unwrap();
        let here = Ape::throws(&mut c, behind, false);
        let l = gap(here, c.stone.unwrap().down) * METRE;
        assert!(c.b[0].s == Shape::Circle && c.b[0].wide == 1.5 && l < gap(here, behind) * METRE && c.b[0].t >= c.stone.unwrap().lets && high(c.stone.unwrap().down.0, c.stone.unwrap().down.1) < 3.9, "{c:?}");
        // and back again, when they come out from behind it
        Ape::throws(&mut c, places[0], false);
        assert!(c.b[0].s == Shape::Line && c.b[0].wide == 2.6 && gap(c.stone.unwrap().down, places[0]) < 1e-9);
    }

    #[test]
    fn he_whirls_the_stone_over_his_right_and_never_changes_sides_once_he_has_begun() {
        // at somebody who runs round him all the while, either way: from everywhere round the ring
        let (mut long, mut other, mut left) = (0, 0, 0);
        for n in 0..72 * 2 {
            let (mut at, by) = (f64::from(n / 2) * PI / 36.0, if n % 2 == 0 { 1.0 } else { -1.0 });
            let mut all = vec![p(1, 0, 0.0, 0.0)];
            (all[0].x, all[0].y) = round(at, 10.0);
            let mut g = up_at(0.0, &all);
            let Some(a) = g.a.aimed(RIP, (all[0].x, all[0].y)) else { continue };
            let first = a.stone.unwrap().turn;
            g.a.begin(a);
            let mut was: Option<(f64, f64)> = None;
            while let Some(b) = g.a.blow {
                let (s, t) = (b.stone.unwrap(), g.a.t - b.t);
                if t > s.hurl - SETTLED + 0.05 {
                    if let Some((turn, f)) = was {
                        assert!((s.turn - turn).abs() < 0.15, "{n} at {t}: he would turn {} and not {turn}", s.turn);
                        assert!(turned(g.a.f - f).abs() < 0.95, "{n} at {t}: from {f} to {}", g.a.f);
                    } else {
                        long += usize::from(s.turn > PI);
                        left += usize::from(s.turn < -1.0);
                        other += usize::from((s.turn - first).abs() > PI);
                        assert!((-LEFT - 0.1..2.0 * PI - LEFT + 0.1).contains(&s.turn), "{}", s.turn);
                    }
                    was = Some((s.turn, g.a.f));
                }
                at += by * 7.0 * 0.05 / 10.0;
                (all[0].x, all[0].y) = round(at, 10.0);
                g.run(&all, 0.05, &flat);
            }
        }
        assert!(long > 5 && left > 5 && other > 0, "{long} the long way, {left} to the left, {other} changed sides in time");
    }

    #[test]
    fn the_ai_players_walk_round_the_mounds() {
        // from everywhere on the outside of the mounds to the other side of each, past it: a way there is, over no mound, and not a long one
        for (n, (at, face)) in mounds().iter().enumerate() {
            assert!(high(at.0, at.1) > 3.9);
            for l in [-5.0, -4.0] {
                for (from, to) in [(on_from(*at, *face, l), on_from(*at, face + FRAC_PI_2, 5.5)), (on_from(*at, *face, l), on_from(*at, face - FRAC_PI_2, 5.5)), (on_from(*at, face + FRAC_PI_2, 5.5), on_from(*at, face - FRAC_PI_2, 5.5))] {
                    let near = |p: (f64, f64)| (0..60).map(|i| on_from(p, f64::from(i) * 2.4, f64::from(i) * 0.08)).map(|p| crate::draft_bot::cell(p.0, p.1)).find(|c| { let m = crate::draft_bot::middle(*c); crate::draft_bot::open(*c) == 255 && high(m.0, m.1) < 1.5 });
                    let (Some(a), Some(b)) = (near(from), near(to)) else { panic!("{n}: no open ground by {from:?} or {to:?}") };
                    let l = crate::draft_bot::way(a, b, &|_| true);
                    let long = l.iter().fold((0.0, crate::draft_bot::middle(a)), |(s, p), c| (s + gap(p, crate::draft_bot::middle(*c)) * METRE, crate::draft_bot::middle(*c))).0;
                    assert!(!l.is_empty() || a == b, "{n}: no way");
                    assert!(l.iter().all(|c| { let m = crate::draft_bot::middle(*c); high(m.0, m.1) < 1.5 }), "{n}: over a mound");
                    assert!(long < 30.0, "{n}: {long} m");
                }
            }
        }
    }

    #[test]
    fn whoever_walks_on_gets_out_of_the_stones_way_and_whoever_stands_sees_it_long_before() {
        // the throw goes with them till he is round; from then on somebody who goes on across it at seven metres a second is out of it, wherever it was meant for; and so is whoever only then begins to run, a quarter of a second later
        let (mut tried, mut slow) = (0, f64::MAX);
        for n in 0..36 * 4 {
            let p = round(f64::from(n % 36) * PI / 18.0, 7.0 + f64::from(n / 36));
            let g = up_at(0.0, &[]);
            let Some(a) = g.a.aimed(RIP, p) else { continue };
            let (q, d) = (a.b[0], gap(a.place(a.stone.unwrap().lets), p) * METRE);
            assert!(q.aim >= 1.6 - 1e-9 && q.t - q.aim > 0.36, "{}", q.t - q.aim);
            slow = slow.min(q.t - q.aim);
            for from in [q.aim, q.aim + 0.25] {
                assert!((0..=35).all(|j| {
                    let t = q.t + f64::from(j) * 0.01;
                    let w = on_from(p, q.f + FRAC_PI_2, 7.0 * (t - from));
                    !q.on(w, 0.0)
                }), "{d} m before him, from {from}");
            }
            tried += 1;
        }
        assert!(tried > 60 && slow < 0.5, "{tried} {slow}");
        // in the game itself: it follows whoever walks while he turns, and never once he is round; they walk on, and it misses them
        let mut all = vec![p(1, 0, 0.0, 0.0)];
        (all[0].x, all[0].y) = spot(9.0, 0.0);
        let mut g = up_at(0.0, &all);
        let a = g.a.aimed(RIP, (all[0].x, all[0].y)).unwrap();
        g.a.begin(a);
        g.hits.clear();
        let (aim, mut last) = (a.b[0].aim, None);
        while let Some(b) = g.a.blow {
            let t = g.a.t - b.t;
            if t > a.stone.unwrap().hurl {
                (all[0].x, all[0].y) = on_from((all[0].x, all[0].y), a.b[0].f + FRAC_PI_2, 0.35);
            }
            if t > aim {
                assert!(last.is_none_or(|l| l == b.stone.unwrap().down), "fixed");
                last = Some(b.stone.unwrap().down);
            }
            g.run(&all, 0.05, &flat);
        }
        assert!(g.hits.is_empty() && gap(last.unwrap(), a.stone.unwrap().down) > 1.0, "{:?}", g.hits);
        // who stands still is hit
        let all = crowd(&[(9.0, 0.0)]);
        let mut g = up_at(0.0, &all);
        g.blow(RIP, (all[0].x, all[0].y), &all, &flat);
        assert_eq!(g.hits.len(), 1);
    }

    #[test]
    fn each_stone_once_and_back_again_and_whoever_joins_late_is_told_the_same() {
        let all = crowd(&[(9.0, 0.0)]);
        let mut g = up_at(0.0, &all);
        let ro = |g: &Go| g.a.told()["ro"].as_array().unwrap().len();
        let mut gone = Vec::new();
        for n in 0..6 {
            (g.a.x, g.a.y) = MID;
            let Some(a) = (0..12).find_map(|i| g.a.aimed(RIP, round(f64::from(i) * PI / 6.0 + 0.1, 8.0))) else { break };
            let s = a.stone.unwrap();
            assert!(!gone.contains(&s.m) && ro(&g) == 6 - n);
            g.a.begin(a);
            g.run(&all, s.loose - 0.06, &flat);
            assert_eq!(ro(&g), 6 - n, "not yet loose");
            g.run(&all, 0.1, &flat);
            gone.push(s.m);
            let told = g.a.told();
            assert!(told["ro"].as_array().unwrap().iter().all(|m| !gone.contains(&(m.as_u64().unwrap() as usize))) && ro(&g) == 5 - n && told["a"]["m"] == json!(s.m), "{told}");
            g.run(&all, a.all - s.loose + 0.1, &flat);
            assert!(g.a.blow.is_none_or(|b| b.n != a.n));
            (g.a.blow, g.a.struck) = (None, g.a.t);
        }
        assert!(gone.len() == 6 && g.a.aimed(RIP, (all[0].x, all[0].y)).is_none(), "{gone:?}");
        // he sleeps: not while somebody is near, nor before twenty seconds without
        let left = ro(&g);
        (g.a.blow, g.a.st, g.a.since, (g.a.x, g.a.y)) = (None, State::Rest, g.a.t, MID);
        g.run(&all, 60.0, &flat);
        assert_eq!(ro(&g), left);
        g.run(&[p(1, 0, 23.0, 0.0)], 19.8, &flat);
        assert_eq!(ro(&g), left);
        g.run(&[], 0.5, &flat);
        assert_eq!(ro(&g), 6);
        // and whole when he rises
        g.a.taken = 21;
        assert_eq!(g.a.told()["ro"], json!([1, 3, 5]));
        g.a.back = 0;
        g.a.set(State::Gone);
        g.run(&[], 0.1, &flat);
        assert!(g.a.st == State::Rise && ro(&g) == 6);
    }

    #[test]
    fn broken_off_on_the_way_or_with_the_stone_in_his_hands_nothing_flies() {
        let all = crowd(&[(9.0, 0.0), (9.0, 1.0)]);
        // [when, how, is the stone gone then, does it fall, does it still strike]
        for how in 0..3 {
            for (at, gone, falls, strikes) in [(0.3, false, false, false), (0.6, true, true, false), (1.8, true, true, false), (1.95, true, false, true)] {
                let mut g = up_at(0.0, &all);
                let a = g.a.aimed(RIP, (all[0].x, all[0].y)).unwrap();
                let s = a.stone.unwrap();
                g.a.begin(a);
                g.hits.clear();
                // (0.3 on his way; 0.6: just torn loose)
                let t = if at < 0.5 { s.tear * at } else if at < 1.0 { s.loose + 0.1 } else { s.tear + at };
                g.run(&all, t, &flat);
                match how {
                    0 => (1..=4).for_each(|k| g.a.held(k)),
                    1 => g.a.struck = g.a.t - 60.0,
                    _ => {
                        g.a.left = 1.0;
                        assert!(g.a.strike(&all[0], 5.0));
                    }
                }
                g.run(&all, 0.05, &flat);
                let told = g.a.told();
                assert_eq!((told["ro"].as_array().unwrap().len() == 5, !told["dr"].is_null()), (gone, falls), "{how} at {at}: {told}");
                if falls {
                    assert!(told["dr"]["n"] == json!(a.n) && told["dr"]["m"] == json!(s.m) && told["a"].is_null(), "{told}");
                }
                g.run(&all, 1.0, &flat);
                // (struck dead, what he has let go of hurts nobody any more; stunned just then, he stumbles once it is down)
                assert_eq!(g.hits.len(), if strikes && how < 2 { 2 } else { 0 }, "{how} at {at}");
                assert!([g.a.told()["sm"].as_f64() >= Some(0.0), matches!(g.a.st, State::Home | State::Rest) || (strikes && g.a.st == State::Fight), g.a.st == State::Fall][how], "{how} at {at}: {:?}", g.a.told());
            }
        }
    }

    #[test]
    fn a_page_from_before_is_told_enough_to_show_something() {
        for (kind, old) in [(POUND, 0), (SWAT, 1), (CHARGE, 2), (LEAP, 2), (RIP, 3), (RAGE, 4)] {
            let (_, b, _) = if kind == RIP { attack(kind, 0.0, &[(9.0, 0.0)], &flat) } else { attack(kind, -8.0, &[(0.0, 0.0)], &flat) };
            let v = b.told(b.t + 0.2);
            assert!(v["k"] == json!(old) && v["id"] == json!(KINDS[kind].id) && v["t"] == json!(200.0) && v["b"].as_array().unwrap().len() == b.many && v["go"].as_array().unwrap().len() == b.ways, "{v}");
            for key in ["n", "w", "e", "run", "from", "to", "at", "f", "far", "wide", "d", "j", "push", "slow"] {
                assert!(!v[key].is_null(), "{key}");
            }
        }
    }

    /// Where his fists come down beside somebody who stands there, with each blow (metres): `VaultWarUnity/Tools/ape/attacks.mjs` works out the same, and its Tools/checks/ape-attacks.mjs holds the two against each other by these lines.
    fn ways() -> Vec<Value> {
        let g = up_at(0.0, &[]);
        let mut l = Vec::new();
        for (kind, k) in KINDS.iter().enumerate().filter(|k| k.0 != RIP) {
            for d in [3.5, 4.0, 5.0, 6.0, 7.0, 9.0, 12.0] {
                let Some(a) = g.a.aimed(kind, spot(d, 0.0)) else { continue };
                let on = |p: (f64, f64)| ((p.0 - MID.0) * road(1.0, 0.0).0 + (p.1 - MID.1) * road(1.0, 0.0).1) * METRE;
                let r = |v: f64| (v * 1000.0).round() / 1000.0;
                l.push(json!({ "id": k.id, "d": d, "e": r(a.all), "go": a.go[..a.ways].iter().map(|w| json!([r(w.a), r(w.b), r(on(w.to)), w.how])).collect::<Vec<_>>(), "b": a.blows().iter().map(|q| json!([r(q.t), r(q.run), r(on(q.at)), r(q.far), r(q.wide), q.hit])).collect::<Vec<_>>() }));
            }
        }
        // and the stone, as it is told: at somebody on each of these spots, from the middle of the ring
        for (x, y) in [(9.0, 0.0), (6.0, 5.0), (3.0, -8.0), (-7.0, 3.0), (-4.0, -9.0), (0.0, 11.0), (-9.0, 0.0), (2.0, 9.0), (-6.0, -6.0)] {
            if let Some(a) = g.a.aimed(RIP, spot(x, y)) {
                l.push(json!({ "id": "rip", "look": g.a.f, "p": [spot(x, y).0, spot(x, y).1], "told": a.told(0.0) }));
            }
        }
        l
    }
    #[test]
    fn his_fists_come_down_on_whoever_stands_near_him_and_nearer_still_he_does_not_pound() {
        for v in ways().iter().filter(|v| v["id"] == "pound" && v["d"].as_f64() <= Some(7.0)) {
            let d = v["d"].as_f64().unwrap();
            let off: Vec<f64> = v["b"].as_array().unwrap().iter().map(|q| q[2].as_f64().unwrap() - d).collect();
            assert!(off.iter().all(|o| *o > -1.7 && *o < 1.0), "{d}: {off:?}");
            assert!(d < 3.9 || off[1].abs() < 0.3 + (d - 6.8).max(0.0) && off[2].abs() < 0.5, "{d}: {off:?}");
        }
        if std::env::var("APE_WAYS").is_ok() {
            println!("WAYS {}", Value::from(ways()));
        }
        // nearer than 3.2 m he leaves his fists from above alone
        let near = crowd(&[(2.8, 0.0)]);
        let mut g = up_at(0.0, &near);
        for _ in 0..200 {
            (g.a.last, g.a.f) = ([9; 2], toward(MID, (near[0].x, near[0].y)));
            assert!(g.a.pick(&near, &near[0]).is_some_and(|a| a.0.kind != POUND));
        }
    }

    #[test]
    fn he_strikes_harder_as_the_battle_goes_on_but_never_sooner() {
        let of = |m: u64| {
            let mut a = Ape::new(1);
            a.secs = m * 60;
            let b = a.aimed(POUND, (MID.0 + 3.0, MID.1)).unwrap();
            (b.b[0].hit.round(), b.b[2].hit.round(), b.b[0].t)
        };
        assert_eq!([of(0), of(10), of(20), of(50)], [(19.0, 32.0, 1.15), (28.0, 46.0, 1.15), (36.0, 61.0, 1.15), (38.0, 64.0, 1.15)]);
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
            assert!(Ape::stands(g.a.at()), "he never leaves his ring");
        }
        assert!(on.len() > 15 && on.windows(3).all(|w| w[0] != w[1] || w[1] != w[2]), "{on:?}");
        assert!(on.iter().filter(|k| **k == 2).count() * 2 >= on.len(), "{on:?}");
        assert!((0..5).all(|k| kinds.contains(&k)) && !kinds.contains(&RAGE), "all five: {kinds:?}");
        // the same one twice running only when no other would reach anybody
        assert!(kinds.windows(2).filter(|w| w[0] == w[1]).count() <= 1, "{kinds:?}");
        // whoever stands nearest isn't always out of it: somebody is hit by nearly every one
        assert!(g.hits.len() >= on.len() - 2);
    }

    #[test]
    fn at_three_quarters_half_and_a_quarter_he_rages_and_each_leaves_him_wilder() {
        let mut g = Go::new(0.0);
        let all = [p(1, 0, 4.0, 0.0), p(2, 1, -4.0, 1.0)];
        g.wake(&all, 0);
        let (mut n, mut at, mut is) = (g.a.n, Vec::new(), vec![(g.a.might(), g.a.quick(), g.a.aimed(POUND, (all[0].x, all[0].y)).unwrap().all)]);
        while g.a.st == State::Fight && g.a.left > 30.0 {
            g.a.strike(&all[0], g.a.whole * 0.003);
            g.run(&all, 0.1, &flat);
            if g.a.n != n {
                n = g.a.n;
                if g.a.blow.is_some_and(|b| b.kind == RAGE) {
                    at.push(g.a.part());
                    assert!(g.a.blow.unwrap().all == KINDS[RAGE].all, "the rage itself takes its time");
                    is.push((g.a.might(), g.a.quick(), g.a.aimed(POUND, (all[0].x, all[0].y)).unwrap().all));
                }
            }
        }
        assert!(at.len() == 3 && at.iter().zip(RAGES).all(|(a, c)| *a <= c && *a > c - 15.0), "{at:?}");
        // each time harder and quicker than before, and so he stays to the end
        assert!(is.windows(2).all(|w| w[1].0 > w[0].0 * 1.1 && w[1].1 > w[0].1 && w[1].2 < w[0].2), "{is:?}");
        let grown = 1.0 + HARD / 100.0 * g.a.secs as f64 / 60.0;
        assert!((g.a.might() / grown - 1.5).abs() < 1e-6 && g.a.quick() == 1.32 && g.a.told()["fu"] == json!(3));
    }

    #[test]
    fn nothing_holds_him_but_the_fourth_hold_makes_him_stumble_once() {
        let mut g = Go::new(0.0);
        let all = [p(1, 0, 4.0, 0.0), p(2, 1, -4.0, 1.0)];
        g.wake(&all, 0);
        let b = g.a.aimed(POUND, (all[0].x, all[0].y)).unwrap();
        g.a.begin(b);
        g.hits.clear();
        g.run(&all, 1.35, &flat);
        assert!(g.hits.len() == 1 && g.hits[0].1.k == 1, "his first fist has come down");
        for k in [1, 1, 1, 2, 3] {
            g.a.held(k);
        }
        assert!(g.a.blow.is_some(), "three of them so far: one of them held him three times at once");
        g.hits.clear();
        g.a.held(4);
        let at = g.a.at();
        assert!(g.a.blow.is_none() && g.a.told()["sm"].as_f64() == Some(0.0) && g.a.told()["a"].is_null());
        g.run(&all, 1.1, &flat);
        assert!(g.hits.is_empty() && g.a.blow.is_none() && g.a.at() == at, "the rest of it comes to nothing");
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
        let five = |far: f64, hp: f64, level: f64| (1..=5).map(|k| f(k, 0, if k < 5 { far } else { 90.0 }, hp, level)).chain((6..=10).map(|k| f(k, 1, 90.0, 100.0, 3.0))).collect::<Vec<_>>();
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
