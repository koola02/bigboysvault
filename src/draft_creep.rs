//! The creeps (the owner, 14 Dec 2026): each side's own little army. "Per Wave - 3 infantry 2 casters and 1 siege every 5 mins"; "waves are
//! exiting in the middle stairs and chases character for just a few meters then goes back to the path"; first the other side's creeps,
//! then its players, then its towers. Since the two-lane map (15 Dec 2026: "Each lane will have each wave of creeps") every
//! wave comes down both lanes, by the front stair nearest to each; once both towers of their lane are down they go for the fountain. "siege gives a bit more xp and infantry the lowest", "siege also being the best stats and
//! infantry the worst", "Xp gives also rise accordingly every wave". "Creeps kills and character death solely by a creeps dont count
//! towards the scores": beating one gives XP to whoever struck last and nothing else, and what they do to a player is never told to the
//! counting (src/draft_war.rs, `hurt`).
//!
//! They are all worked out here, so that everybody sees the same. The page shows them: static/draft-creeps.js. Every number can be set by
//! the admins (`creep.…`, static/draft-adjust.js).

use crate::draft_bot::{cell, clear, gap, high, middle, open, toward, way};
use crate::draft_plan::{LEFT, RIGHT, TOWERS};
use crate::draft_tune as tune;
use crate::draft_war::{laid_open, next, seen, One, AT, FOOT, STAIRS};
use serde_json::{json, Value};
use std::collections::VecDeque;
use std::sync::LazyLock;
use std::time::Instant;

/// Their numbers begin here: above any player's, under the AI players'.
/// The XP one is worth, so many times stronger than in the first wave.
pub fn worth(kind: usize, more: f64) -> f64 {
    let k = &KINDS[kind.min(2)];
    k.own("xp", k.xp, 0.0, 10_000.0) * (1.0 + more * tune::within("creep.xpmore", 50.0, 0.0, 10_000.0) / 100.0)
}
pub const FIRST: u32 = 2_900_000_000;
pub fn is(k: u32) -> bool {
    (FIRST..crate::draft_bot::AI).contains(&k)
}
/// One map square in metres (as in src/draft_bot.rs): what the admins set is in metres.
const METRE: f64 = 1.36;
/// No side has more of them than this on one lane at once: the next wave sends only as many as there is room for.
const MOST: usize = 12;
/// How far a tower's foot goes from its middle (static/draft-towers.js SIZE).
const BROAD: f64 = 1.32;
/// How hard they strike towers and the fountain, beside people (%).
const ON_TOWER: f64 = 250.0;
/// How long a beaten one lies there.
const LIES: f64 = 5.0;

/// One kind, as it is in the first wave. The times go with its moves (GPTcode/3d/out/creeps).
struct Kind {
    id: &'static str,
    many: f64,
    health: f64,
    defense: f64,
    hit: f64,
    /// Seconds from one blow to the next; from its start to when it lands or leaves; and how fast what it throws flies (0: it strikes by hand).
    every: f64,
    lands: f64,
    flies: f64,
    /// Metres a second, and metres.
    pace: f64,
    far: f64,
    see: f64,
    xp: f64,
    size: f64,
}
const KINDS: [Kind; 3] = [
    Kind { id: "melee", many: 3.0, health: 40.0, defense: 3.0, hit: 2.0, every: 1.3, lands: 0.4, flies: 0.0, pace: 3.3, far: 1.6, see: 11.0, xp: 20.0, size: 1.30 },
    Kind { id: "caster", many: 2.0, health: 50.0, defense: 4.0, hit: 3.0, every: 1.6, lands: 0.5, flies: 11.0, pace: 3.1, far: 8.5, see: 12.0, xp: 28.0, size: 1.49 },
    Kind { id: "siege", many: 1.0, health: 100.0, defense: 6.0, hit: 8.0, every: 2.8, lands: 0.9, flies: 13.0, pace: 2.4, far: 10.0, see: 13.0, xp: 45.0, size: 2.05 },
];
impl Kind {
    fn own(&self, key: &str, own: f64, least: f64, most: f64) -> f64 {
        tune::within(&format!("creep.{}.{key}", self.id), own, least, most)
    }
    /// How big it is beside its own size.
    fn big(&self) -> f64 {
        self.own("size", self.size, 0.3, 8.0) / self.size
    }
    /// How far it reaches and sees, and how far its body goes from its middle, in map squares.
    fn far(&self) -> f64 {
        let far = self.own("far", self.far, 0.5, 60.0) / METRE;
        if self.flies > 0.0 {
            far
        } else {
            far * self.big()
        }
    }
    fn see(&self) -> f64 {
        self.own("see", self.see, 1.0, 60.0) / METRE
    }
    fn wide(&self) -> f64 {
        0.22 * self.size * self.big()
    }
}

/// Whom one is after.
#[derive(Clone, Copy, PartialEq, Debug)]
enum To {
    Creep(u32),
    Player(u32),
    /// What the other side has: a tower (0 to 3), or the fountain (4).
    Part(u8),
}
/// A creep as the others see it: its number, side, place, and how wide it is.
type Seen = (u32, u8, (f64, f64), f64);

struct Creep {
    k: u32,
    kind: usize,
    side: u8,
    /// The left lane (0) or the right one (1).
    lane: u8,
    /// How many stars above the first wave's it is, and which wave it came in.
    breaker: bool,
    star: f64,
    /// How many times they had got stronger by then (`creep.grow`), and which wave it came in.
    more: f64,
    wave: u32,
    x: f64,
    y: f64,
    f: f64,
    hp: f64,
    run: bool,
    /// How many blows it has begun, and where the last one went.
    n: u32,
    aim: (f64, f64),
    /// Beaten, since when.
    fell: Option<f64>,
    /// It comes down the stairs at this moment.
    from: f64,
    /// The next point of the path it goes to.
    next: usize,
    /// Where it left the path to go after a player; and whether it is on its way back there.
    left: Option<(f64, f64)>,
    back: bool,
    to: Option<To>,
    look: f64,
    ready: f64,
    still: f64,
    /// A blow begun: when it lands, on whom, how hard.
    blow: Option<(f64, To, f64)>,
    path: VecDeque<usize>,
    goal: usize,
    search: f64,
    push: (f64, f64),
    slow: f64,
    /// So many times stronger while its side has the Ape Titan's blessing (src/draft_ape.rs).
    blessed: f64,
}

#[derive(Default)]
pub struct Creeps {
    /// The side that has it now.
    pub blessed: Option<u8>,
    all: Vec<Creep>,
    last: u32,
    /// How many waves have come.
    waves: u32,
    /// Seconds they have been going, and when they last went.
    t: f64,
    was: Option<Instant>,
}

/// What they have done in a moment: to which players, and to which part of which side's enemy's base.
#[derive(Default)]
pub struct Did {
    pub hurt: Vec<(u32, f64)>,
    pub base: Vec<(u8, u8, f64)>,
    /// Creeps beaten by the other side's creeps: whose they were, which kind, how many times stronger, where.
    pub beaten: Vec<(u8, usize, f64, (f64, f64))>,
}

/// A place on a stair of a base, or before it, so far from the base's middle.
fn before(base: usize, part: usize, r: f64) -> (f64, f64) {
    let ((x, y, way), (a, b)) = (AT[base], STAIRS[part]);
    let a = ((a + b) / 2.0).to_radians();
    (x + way * a.cos() * r, y - way * a.sin() * r)
}
/// Which of a base's stairs each lane begins at, the left one and the right one: the stair that faces it.
pub const DOORS: [[usize; 2]; 2] = [[1, 0], [0, 1]];
/// The ways each side takes, the left lane and the right one: down the stair nearest to it, along it, and up the other side's, to the foot of its fountain.
pub static LANES: LazyLock<[[Vec<(f64, f64)>; 2]; 2]> = LazyLock::new(|| {
    let lane = |own: usize, i: usize| {
        let (home, away) = (DOORS[own][i], DOORS[1 - own][i]);
        let mut mid = if i == 0 { LEFT.to_vec() } else { RIGHT.to_vec() };
        if own == 0 {
            mid.reverse();
        }
        // (a lane's drawing begins under the stairs: from their foot on it is the way)
        mid.retain(|p| (0..2).all(|b| seen(b, p.0, p.1).0 > FOOT + 3.0));
        let mut l = vec![before(own, home, 10.0), before(own, home, FOOT + 1.5)];
        l.extend(mid);
        l.extend([before(1 - own, away, FOOT + 1.5), before(1 - own, away, 10.0)]);
        l
    };
    [[lane(0, 0), lane(0, 1)], [lane(1, 0), lane(1, 1)]]
});

impl Creeps {
    /// From one wave to the next, in seconds.
    fn every() -> f64 {
        tune::within("creep.every", 1.5, 0.2, 600.0) * 60.0
    }
    /// On a lane whose tower by the base is down, those who come against that base are breakers: so many stars stronger (the owner, 18 Dec 2026, "Mechanics: 15").
    fn wave(&mut self, n: u32, towers: &[[f64; 4]; 2]) {
        // (the owner, 15 Dec 2026: waves come oftener, and they grow by the clock as before)
        let more = f64::from(n) * Creeps::every() / (tune::within("creep.grow", 2.0, 0.2, 600.0) * 60.0);
        let star = more * tune::within("creep.star", 1.0, 0.0, 100.0);
        for (side, lane) in [(0u8, 0u8), (0, 1), (1, 0), (1, 1)] {
            let breaker = towers[1 - usize::from(side)][usize::from(lane) * 2 + 1] <= 0.0;
            let mut room = MOST.saturating_sub(self.all.iter().filter(|c| (c.side, c.lane) == (side, lane) && c.up()).count());
            let mut from = self.t;
            let way = &LANES[usize::from(side)][usize::from(lane)];
            let (at, to) = (way[0], way[1]);
            for (kind, k) in KINDS.iter().enumerate() {
                for _ in 0..(k.own("many", k.many, 0.0, 12.0).round() as usize).min(room) {
                    room -= 1;
                    self.last += 1;
                    let mut c = Creep {
                        k: FIRST + self.last,
                        kind,
                        side,
                        lane,
                        star: star + if breaker { tune::within("creep.breaker", 10.0, 0.0, 100.0) } else { 0.0 },
                        breaker,
                        more,
                        wave: n,
                        x: at.0,
                        y: at.1,
                        f: toward(at, to),
                        hp: 0.0,
                        run: false,
                        n: 0,
                        aim: at,
                        fell: None,
                        from,
                        next: 1,
                        left: None,
                        back: false,
                        to: None,
                        look: 0.0,
                        ready: 0.0,
                        still: 0.0,
                        blow: None,
                        path: VecDeque::new(),
                        goal: 0,
                        search: 0.0,
                        push: (0.0, 0.0),
                        slow: 0.0,
                        blessed: 1.0,
                    };
                    c.hp = c.whole();
                    self.all.push(c);
                    from += if kind == 0 { 0.7 } else { 1.1 };
                }
            }
        }
    }

    /// `by` strikes one: how hard. Gives its XP, its kind, its wave and where it was, if that was the last blow on it.
    pub fn hit(&mut self, by: &One, k: u32, d: f64) -> Option<(f64, usize, f64, (f64, f64))> {
        let now = self.t;
        let c = self.all.iter_mut().find(|c| c.k == k && c.up() && c.side != by.side && c.from <= now)?;
        if d <= 0.0 {
            return None;
        }
        c.hp -= d * c.taken();
        if c.hp > 0.0 {
            return None;
        }
        c.down(now);
        let k = c.kind();
        Some((worth(usize::from(c.kind), c.more), usize::from(c.kind), c.more, c.at()))
    }
    /// Thrown back, or slowed, by somebody of `side`.
    pub fn push(&mut self, side: u8, k: u32, x: f64, y: f64) {
        if let Some(c) = self.all.iter_mut().find(|c| c.k == k && c.up() && c.side != side) {
            let less = if c.kind == 2 { 0.4 } else { 0.8 };
            c.push = (x * less, y * less);
        }
    }
    pub fn slow(&mut self, side: u8, k: u32) {
        let till = self.t + tune::within("c.reaper.slow", 3.0, 0.0, 60.0);
        if let Some(c) = self.all.iter_mut().find(|c| c.k == k && c.side != side) {
            c.slow = till;
        }
    }
    /// For the AI players: those who still stand (number, side, place, what is left of their hundred, how much of it a blow of 1 takes).
    pub fn bodies(&self) -> impl Iterator<Item = (u32, u8, f64, f64, f64, f64)> + '_ {
        self.all.iter().filter(|c| c.up() && c.from <= self.t).map(|c| (c.k, c.side, c.x, c.y, c.hp / c.whole() * 100.0, c.taken() * 100.0 / c.whole()))
    }

    /// A tower's light lands on one. Gives whose it was, its kind, how many times stronger and where, if it fell.
    pub fn burnt(&mut self, k: u32, d: f64) -> Option<(u8, usize, f64, (f64, f64))> {
        let now = self.t;
        let c = self.all.iter_mut().find(|c| c.k == k && c.up())?;
        c.hp -= d * c.taken();
        if c.hp > 0.0 {
            return None;
        }
        c.down(now);
        Some((c.side, c.kind, c.more, c.at()))
    }

    /// A moment goes by: who is in the battle; `secs`, how long it has gone on; what is left of the towers.
    pub fn step(&mut self, all: &[One], secs: u64, towers: &[[f64; 4]; 2], now: Instant) -> Did {
        let dt = self.was.map_or(0.0, |w| now.saturating_duration_since(w).as_secs_f64()).min(2.0);
        self.was = Some(now);
        // (nobody's game has asked for a while: in small steps all the same)
        let n = (dt / 0.2).ceil().max(1.0);
        let mut did = Did::default();
        for _ in 0..n as usize {
            self.moment(all, secs, towers, dt / n, &mut did);
        }
        did
    }
    fn moment(&mut self, all: &[One], secs: u64, towers: &[[f64; 4]; 2], dt: f64, did: &mut Did) {
        self.t += dt;
        let t = self.t;
        let due = (secs as f64 / Creeps::every()) as u32 + 1;
        if self.waves < due {
            // (the admins have just made the waves come oftener: not all those that would have been, at once)
            self.waves = due;
            self.wave(due - 1, towers);
        }
        self.all.retain(|c| c.fell.is_none_or(|f| t - f < LIES));
        let blessed = self.blessed.map(|s| (s, crate::draft_ape::stronger()));
        self.all.iter_mut().for_each(|c| c.blessed = blessed.filter(|b| b.0 == c.side).map_or(1.0, |b| b.1));
        // what was begun lands
        let mut landed = Vec::new();
        for c in self.all.iter_mut().filter(|c| c.up()) {
            if let Some((_, to, d)) = c.blow.filter(|b| t >= b.0) {
                c.blow = None;
                landed.push((to, d, c.side, c.at(), c.kind()));
            }
        }
        for (to, d, side, from, kind) in landed {
            match to {
                To::Creep(q) => {
                    if let Some(c) = self.all.iter_mut().find(|c| c.k == q && c.up()) {
                        c.hp -= d * c.taken();
                        if c.hp <= 0.0 {
                            c.down(t);
                            did.beaten.push((c.side, c.kind, c.more, c.at()));
                        }
                    }
                }
                // (a hand's blow misses whoever has gone out of its reach by then)
                To::Player(q) => {
                    if all.iter().any(|o| o.k == q && o.alive && (kind.flies > 0.0 || gap((o.x, o.y), from) < kind.far() + 1.2)) {
                        did.hurt.push((q, d));
                    }
                }
                // (a tower would hardly feel them: they strike it harder than people)
                To::Part(p) => did.base.push((side, p, d * tune::within("creep.tower", ON_TOWER, 0.0, 10_000.0) / 100.0)),
            }
        }
        let who: Vec<Seen> = self.all.iter().filter(|c| c.up() && c.from <= t).map(|c| (c.k, c.side, c.at(), c.kind().wide())).collect();
        for c in self.all.iter_mut().filter(|c| c.up() && c.from <= t) {
            c.step(t, dt, &who, all, towers);
        }
    }

    /// For the page: each one's number, kind, side, wave, place, the way it faces, whether it stands (0), goes (1) or is beaten (2), what is left of its hundred, how many blows it has begun, and where the last one went.
    pub fn told(&self) -> Value {
        let r = |v: f64| (v * 100.0).round() / 100.0;
        json!(self
            .all
            .iter()
            .filter(|c| c.from <= self.t)
            .map(|c| json!([c.k, c.kind, c.side, c.wave, r(c.x), r(c.y), r(c.f), if c.up() { u8::from(c.run) } else { 2 }, (c.hp.max(0.0) / c.whole() * 100.0).ceil().min(100.0), c.n, r(c.aim.0), r(c.aim.1), u8::from(c.breaker)]))
            .collect::<Vec<_>>())
    }
}

impl Creep {
    fn kind(&self) -> &'static Kind {
        &KINDS[self.kind]
    }
    fn at(&self) -> (f64, f64) {
        (self.x, self.y)
    }
    fn up(&self) -> bool {
        self.fell.is_none()
    }
    /// A star is one more of every stat, as a level is for a player (static/draft-stats.js): here its health, and how much of a blow it feels.
    fn whole(&self) -> f64 {
        let k = self.kind();
        k.own("health", k.health, 1.0, 1e6) * (1.0 + 0.06 * self.star)
    }
    fn taken(&self) -> f64 {
        let k = self.kind();
        (1.2 - 0.04 * (k.own("defense", k.defense, 0.0, 25.0) + self.star)).max(0.2) / self.blessed
    }
    fn down(&mut self, t: f64) {
        self.hp = 0.0;
        self.fell = Some(t);
        self.blow = None;
        self.run = false;
    }
    fn step(&mut self, t: f64, dt: f64, who: &[Seen], all: &[One], towers: &[[f64; 4]; 2]) {
        let (kind, side, foe) = (self.kind(), self.side, usize::from(1 - self.side));
        self.run = false;
        // thrown back, as far as the land lets it
        if self.push.0.hypot(self.push.1) > 0.03 {
            let u = 1.0 - (-7.0 * dt).exp();
            let (x, y) = (self.x + self.push.0 * u, self.y + self.push.1 * u);
            if open(cell(x, y)) != 0 && (high(x, y) - high(self.x, self.y)).abs() < 0.5 {
                (self.x, self.y) = (x, y);
            }
            self.push = (self.push.0 * (1.0 - u), self.push.1 * (1.0 - u));
            self.path.clear();
        }
        // not one inside another
        for (_, _, p, w) in who.iter().filter(|q| q.0 != self.k) {
            let (l, room) = (gap(self.at(), *p), w + kind.wide());
            if l < room {
                let a = if l > 0.01 { toward(*p, self.at()) } else { f64::from(self.k % 12) * 0.524 };
                let d = (room - l).min(2.0 * dt);
                let (x, y) = (self.x + a.cos() * d, self.y + a.sin() * d);
                if open(cell(x, y)) == 255 {
                    (self.x, self.y) = (x, y);
                }
            }
        }
        if t < self.still {
            return;
        }
        let (at, see) = (self.at(), kind.see());
        let inside = laid_open(&towers[foe]);
        let leash = tune::within("creep.chase", 6.0, 0.0, 200.0) / METRE;
        let gone = match self.to {
            Some(To::Creep(q)) => !who.iter().any(|o| o.0 == q),
            Some(To::Player(q)) => !all.iter().any(|o| o.k == q && o.alive),
            _ => false,
        };
        if t >= self.look || gone {
            self.look = t + 0.3;
            // (whoever it is after already comes a little before the others)
            let how = |to: To, p: (f64, f64)| gap(at, p) - if self.to == Some(to) { 1.5 } else { 0.0 };
            let creep = who.iter().filter(|q| q.1 != side && gap(at, q.2) < see).min_by(|a, b| how(To::Creep(a.0), a.2).total_cmp(&how(To::Creep(b.0), b.2))).map(|q| To::Creep(q.0));
            // a player is gone after for a few metres only; nobody who is safe in their own base
            let from = self.left.unwrap_or(at);
            let good = |o: &&One| {
                let p = (o.x, o.y);
                o.alive && o.side != side && !self.back && gap(at, p) < see && gap(from, p) <= leash + kind.far() && (inside || seen(foe, o.x, o.y).0 > FOOT)
            };
            let player = all.iter().filter(good).min_by(|a, b| how(To::Player(a.k), (a.x, a.y)).total_cmp(&how(To::Player(b.k), (b.x, b.y)))).map(|o| To::Player(o.k));
            let to = creep.or(player);
            if matches!(to, Some(To::Player(_))) && self.left.is_none() {
                self.left = Some(at);
            }
            if to != self.to {
                self.path.clear();
            }
            self.to = to;
        }
        let held = if t < self.slow { 1.0 - tune::within("c.reaper.hold", 50.0, 0.0, 100.0) / 100.0 } else { 1.0 };
        let go = dt * kind.pace / METRE * kind.own("run", 100.0, 1.0, 10_000.0) / 100.0 * (1.0 + 0.03 * self.star).min(1.3) * held;
        // whoever is in its reach is struck; whoever isn't is gone after
        let spot = match self.to {
            Some(To::Creep(q)) => who.iter().find(|o| o.0 == q).map(|o| (o.2, o.3)),
            Some(To::Player(q)) => all.iter().find(|o| o.k == q).map(|o| ((o.x, o.y), 0.3)),
            _ => None,
        };
        if let (Some((p, wide)), Some(to)) = (spot, self.to) {
            if gap(at, p) <= kind.far() + wide && (kind.flies == 0.0 || clear(at, p)) {
                self.f = toward(at, p);
                self.strike(t, to, p);
                return;
            }
            if matches!(to, To::Player(_)) && self.left.is_some_and(|l| gap(at, l) >= leash) {
                (self.back, self.to) = (true, None);
            } else {
                self.walk(p, go, t);
                return;
            }
        }
        // back to where it left the path
        if let Some(l) = self.left {
            self.back = true;
            if gap(at, l) > 0.6 {
                self.walk(l, go, t);
                return;
            }
            (self.left, self.back) = (None, false);
        }
        // a tower of their lane that it can see: up to it, round its foot beside one another
        let part = next(&towers[foe], usize::from(self.lane));
        if let Some(i) = part {
            let p = TOWERS[foe][i];
            let l = gap(at, p);
            if l <= see + BROAD {
                if l <= kind.far() + BROAD + 0.5 && (kind.flies == 0.0 || clear(at, p)) {
                    self.f = toward(at, p);
                    self.strike(t, To::Part(i as u8), p);
                    return;
                }
                let a = toward(p, at) + [0.0, -0.5, 0.5, -1.0, 1.0][self.k as usize % 5] * (l / 6.0).min(1.0);
                self.walk((p.0 + a.cos() * (BROAD + 0.8), p.1 + a.sin() * (BROAD + 0.8)), go, t);
                return;
            }
        }
        // along it, beside one another
        let lane = &LANES[usize::from(side)][usize::from(self.lane)];
        while self.next < lane.len() {
            let p = lane[self.next];
            let past = self.next > 2 && lane.get(self.next + 1).is_some_and(|q| gap(at, *q) < gap(p, *q));
            if gap(at, p) < 1.6 || past {
                self.next += 1;
                continue;
            }
            let wide = if self.next > 2 && self.next + 3 < lane.len() { [0.0, -1.3, 1.3][self.k as usize % 3] } else { 0.0 };
            let a = toward(lane[self.next - 1], p) + std::f64::consts::FRAC_PI_2;
            // (beside the middle only where there is room: a fence may stand close to the path)
            let beside = (p.0 + a.cos() * wide, p.1 + a.sin() * wide);
            self.walk(if open(cell(beside.0, beside.1)) == 255 { beside } else { p }, go, t);
            return;
        }
        // the other side's fountain, once their lane has no tower left
        let (x, y, way) = AT[foe];
        let a = f64::from(self.k % 7) * 0.4 - 1.2;
        let stand = (x + a.sin() * 7.3, y + way * a.cos() * 7.3);
        if gap(at, stand) > if kind.flies > 0.0 { 2.5 } else { 0.9 } {
            self.walk(stand, go, t);
        } else if part.is_none() {
            self.f = toward(at, (x, y));
            self.strike(t, To::Part(4), (x, y));
        }
    }
    fn strike(&mut self, t: f64, to: To, p: (f64, f64)) {
        if t < self.ready {
            return;
        }
        let k = self.kind();
        let fast = k.own("fast", 100.0, 5.0, 10_000.0) / 100.0;
        self.n = self.n.wrapping_add(1);
        self.aim = p;
        self.ready = t + k.every / fast;
        self.still = t + (k.lands + 0.25) / fast;
        let flight = if k.flies > 0.0 { gap(self.at(), p) / k.flies } else { 0.0 };
        self.blow = Some((t + k.lands / fast + flight, to, k.own("hit", k.hit, 0.0, 999.0) * (1.0 + 0.05 * self.star) * self.blessed));
    }
    /// So far on the way to a place: straight over open ground, or round what is in the way.
    fn walk(&mut self, to: (f64, f64), d: f64, t: f64) {
        let at = self.at();
        let l = gap(at, to);
        if l < 0.05 {
            return;
        }
        self.run = true;
        let ahead = l.min(9.0);
        let n = (ahead / 0.5).ceil().max(1.0) as usize;
        let straight = (1..=n).all(|i| {
            let u = ahead / l * i as f64 / n as f64;
            open(cell(at.0 + (to.0 - at.0) * u, at.1 + (to.1 - at.1) * u)) == 255
        });
        if straight {
            self.path.clear();
            self.on(to, d);
            return;
        }
        let goal = cell(to.0, to.1);
        if (self.path.is_empty() || self.goal != goal) && t >= self.search {
            self.path = way(cell(at.0, at.1), goal, &|_| true);
            (self.goal, self.search) = (goal, t + 0.8);
        }
        match self.path.front().copied() {
            None => self.run = false,
            Some(c) => {
                if gap(at, middle(c)) < d.max(0.35) {
                    self.path.pop_front();
                }
                self.on(self.path.front().copied().map_or(to, middle), d);
            }
        }
    }
    fn on(&mut self, to: (f64, f64), d: f64) {
        let l = gap(self.at(), to);
        if l > 0.02 {
            // (it turns as it goes, not all at once)
            let by = toward(self.at(), to) - self.f;
            self.f += by.sin().atan2(by.cos()).clamp(-0.45, 0.45);
            let u = (d / l).min(1.0);
            self.x += (to.0 - self.x) * u;
            self.y += (to.1 - self.y) * u;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::draft_war::War;
    use std::time::Duration;

    const WHOLE: [[f64; 4]; 2] = [[1000.0; 4]; 2];
    impl Creeps {
        /// One foot soldier of `side`, there.
        pub fn put(&mut self, side: u8, at: (f64, f64)) -> u32 {
            let t = self.t;
            let c = self.all.iter_mut().find(|c| c.side == side && c.kind == 0 && c.up()).unwrap();
            (c.from, c.x, c.y, c.hp) = (t - 1.0, at.0, at.1, 1e6);
            c.k
        }
        /// It stays there, whatever is done to it.
        pub fn hold(&mut self, k: u32, at: (f64, f64)) {
            let c = self.all.iter_mut().find(|c| c.k == k).unwrap();
            (c.x, c.y, c.hp) = (at.0, at.1, 1e6);
        }
    }
    fn p(k: u32, side: u8, x: f64, y: f64) -> One {
        One { k, side, x, y, alive: true }
    }
    /// A battle's creeps, with a clock of their own.
    struct Go {
        c: Creeps,
        t: f64,
        t0: Instant,
        towers: [[f64; 4]; 2],
    }
    impl Go {
        fn new() -> Go {
            let mut g = Go { c: Creeps::default(), t: 0.0, t0: Instant::now(), towers: WHOLE };
            g.run(&mut [], 0.1, |_, _, _| ());
            g
        }
        /// Only side 0's on the left lane, as if the others had never come.
        fn blue() -> Go {
            let mut g = Go::new();
            g.c.all.retain(|x| (x.side, x.lane) == (0, 0));
            g.c.waves = 1000; // (no more of them)
            g
        }
        fn run(&mut self, all: &mut [One], secs: f64, mut f: impl FnMut(&mut Creeps, &mut [One], Did)) {
            for _ in 0..(secs * 10.0).round() as usize {
                self.t += 0.1;
                let d = self.c.step(all, self.t as u64, &self.towers, self.t0 + Duration::from_secs_f64(self.t));
                f(&mut self.c, all, d);
            }
        }
    }
    /// How far it is from its lane.
    fn off(c: &Creep) -> f64 {
        LANES[usize::from(c.side)][usize::from(c.lane)].windows(2).map(|q| (0..=6).map(|i| gap(c.at(), (q[0].0 + (q[1].0 - q[0].0) * f64::from(i) / 6.0, q[0].1 + (q[1].1 - q[0].1) * f64::from(i) / 6.0))).fold(f64::MAX, f64::min)).fold(f64::MAX, f64::min)
    }

    #[test]
    fn a_wave_is_three_two_and_one_a_side_on_each_lane_and_the_next_comes_after_a_minute_and_a_half_stronger() {
        let mut g = Go::new();
        let count = |c: &Creeps, side: u8, w: u32| (0..2).flat_map(|l| (0..3).map(move |k| (l, k))).map(|(l, k)| c.all.iter().filter(|x| x.side == side && x.lane == l && x.kind == k && x.wave == w).count()).collect::<Vec<_>>();
        assert_eq!((count(&g.c, 0, 0), count(&g.c, 1, 0)), (vec![3, 2, 1, 3, 2, 1], vec![3, 2, 1, 3, 2, 1]));
        g.c.step(&[], 89, &WHOLE, g.t0);
        assert_eq!(g.c.waves, 1);
        g.c.step(&[], 90, &WHOLE, g.t0);
        assert_eq!((g.c.waves, count(&g.c, 0, 1), count(&g.c, 1, 1)), (2, vec![3, 2, 1, 3, 2, 1], vec![3, 2, 1, 3, 2, 1]));
        let of = |w: u32, k: usize| g.c.all.iter().find(|x| x.wave == w && x.kind == k).unwrap();
        for k in 0..3 {
            assert!(of(1, k).whole() > of(0, k).whole() && of(1, k).taken() < of(0, k).taken());
        }
        // the owner: the siege is the best and gives the most XP, the infantry the worst
        for k in 1..3 {
            let (a, b) = (&KINDS[k - 1], &KINDS[k]);
            assert!(a.health < b.health && a.defense < b.defense && a.hit < b.hit && a.hit / a.every < b.hit / b.every && a.far < b.far && a.xp < b.xp);
        }
    }

    #[test]
    fn behind_a_fallen_tower_by_the_base_come_breakers() {
        let mut c = Creeps::default();
        let mut towers = WHOLE;
        towers[1][1] = 0.0;
        c.wave(1, &towers);
        let of = |side: u8, lane: u8| c.all.iter().filter(|c| (c.side, c.lane) == (side, lane)).map(|c| (c.breaker, c.whole())).collect::<Vec<_>>();
        assert!(of(0, 0).iter().all(|c| c.0) && of(0, 1).iter().chain(&of(1, 0)).chain(&of(1, 1)).all(|c| !c.0));
        assert!(of(0, 0).iter().zip(of(0, 1)).all(|(a, b)| a.1 > b.1 * 1.4));
    }

    #[test]
    fn both_lanes_can_be_walked_from_end_to_end_and_every_tower_stands_beside_one() {
        for (side, lane) in [(0usize, 0usize), (0, 1), (1, 0), (1, 1)] {
            let l = &LANES[side][lane];
            for q in l.windows(2) {
                let (a, b) = (cell(q[0].0, q[0].1), cell(q[1].0, q[1].1));
                assert!(open(b) != 0 && (a == b || (1..30).contains(&way(a, b, &|_| true).len())), "side {side} lane {lane}: no way from {:?} to {:?}", q[0], q[1]);
            }
            for (i, p) in TOWERS[1 - side].iter().enumerate().skip(lane * 2).take(2) {
                let near = l.iter().map(|q| gap(*q, *p)).fold(f64::MAX, f64::min);
                // (the foot soldiers see eight squares: it is in their way, and not on it)
                assert!((2.5..7.6).contains(&near), "tower {i}: {near:.1} from lane {lane}");
            }
        }
    }

    #[test]
    fn they_keep_to_their_lane_and_take_its_towers_one_after_another_then_the_fountain() {
        for lane in 0..2u8 {
            let mut g = Go::new();
            g.c.all.retain(|x| (x.side, x.lane) == (0, lane));
            g.c.waves = 1000;
            let (mut on, mut far, mut struck, l) = (0, 0.0f64, 0.0, usize::from(lane) * 2);
            g.run(&mut [], 150.0, |c, _, d| {
                for x in c.all.iter().filter(|x| x.from <= c.t && x.y < 110.0 && next(&WHOLE[1], usize::from(lane)).is_some_and(|i| gap(TOWERS[1][i], x.at()) > 12.0)) {
                    on += 1;
                    far = far.max(off(x));
                }
                for (side, part, d) in d.base {
                    assert_eq!((side, usize::from(part)), (0, l), "the outer tower of their own lane first");
                    struck += d;
                }
            });
            assert!(on > 1000 && far < 3.2, "{on} looks, {far:.1} squares from its middle at most");
            assert!(struck > 100.0, "{struck:.0} off the tower");
            for (down, then) in [(l, l + 1), (l + 1, 4)] {
                g.towers[1][down] = 0.0;
                let mut hit = 0.0;
                g.run(&mut [], 60.0, |_, _, d| hit += d.base.iter().filter(|b| usize::from(b.1) == then).map(|b| b.2).sum::<f64>());
                assert!(hit > 30.0, "lane {lane}: {then} after {down}: {hit:.0}");
            }
        }
    }

    #[test]
    fn two_waves_meet_in_the_middle_and_fight() {
        let mut g = Go::new();
        let (mut beaten, mut first) = (Vec::new(), 0.0);
        g.run(&mut [], 150.0, |c, _, d| {
            beaten.extend(c.all.iter().filter(|x| x.fell == Some(c.t)).map(|x| x.y));
            if first == 0.0 && c.all.iter().any(|x| x.n > 0) {
                first = c.t;
            }
            assert!(d.hurt.is_empty());
        });
        assert!((25.0..75.0).contains(&first), "they meet after {first:.0} seconds");
        assert!(beaten.len() >= 8 && beaten.iter().all(|y| (-12.0..68.0).contains(y)), "{beaten:?}");
    }

    #[test]
    fn a_player_is_gone_after_for_a_few_metres_and_then_they_go_back_to_the_path() {
        let mut g = Go::blue();
        g.run(&mut [], 25.0, |_, _, _| ());
        let (x, y) = g.c.all[0].at();
        // somebody of the other side stands on the path before them, and one of their own beside them
        let mut all = [p(7, 1, x, y - 7.0), p(8, 0, x + 1.0, y - 3.0)];
        let (mut hurt, mut own) = (0.0, 0);
        g.run(&mut all, 6.0, |_, _, d| {
            hurt += d.hurt.iter().filter(|h| h.0 == 7).map(|h| h.1).sum::<f64>();
            own += d.hurt.iter().filter(|h| h.0 == 8).count();
        });
        assert!(hurt > 8.0 && own == 0, "{hurt} to the enemy, {own} blows to their own");
        // they run off to the side: not followed for long
        let mut far = 0.0f64;
        g.run(&mut all, 12.0, |c, all, _| {
            all[0].x += 0.4;
            far = c.all.iter().map(off).fold(far, f64::max);
        });
        assert!((1.5..9.5).contains(&far), "{far:.1} squares off the path");
        let was = g.c.all[0].y;
        g.run(&mut all, 14.0, |_, _, _| ());
        // (16 Dec 2026: on the shorter lane the first of them are at the other side's tower by now, and strike it from beside the path)
        let tower = crate::draft_plan::TOWERS[1][0];
        assert!(g.c.all.iter().all(|c| c.left.is_none() && (off(c) < 3.2 || gap(c.at(), tower) < 4.0)), "all back on it");
        assert!(g.c.all[0].y < was - 10.0, "and on their way");
    }

    #[test]
    fn the_other_sides_creeps_come_before_its_players() {
        let mut g = Go::new();
        let mut all = [p(7, 1, 28.0, 400.0)];
        let mut n = 0;
        g.run(&mut all, 70.0, |c, all, _| {
            // (close by them, once they are well on their way)
            if let Some(m) = c.all.iter().find(|x| x.side == 0 && x.up() && c.t > 36.0) {
                (all[0].x, all[0].y) = (m.x + 1.0, m.y - 2.0);
            }
            for x in c.all.iter().filter(|x| x.side == 0 && x.up() && x.look >= c.t + 0.25) {
                if c.all.iter().any(|q| q.side == 1 && q.up() && q.from <= c.t - 0.5 && gap(q.at(), x.at()) < x.kind().see() - 1.5) {
                    n += 1;
                    assert!(matches!(x.to, Some(To::Creep(_))), "a creep is there, and it is after {:?}", x.to);
                }
            }
        });
        assert!(n > 20, "{n}");
    }

    #[test]
    fn a_creeps_gold_goes_to_everybody_of_that_side_near_it() {
        let t0 = Instant::now();
        let mut w = War::new(0, true);
        // two of side 0 near, one of them far off, one of side 1 near
        let l = [p(1, 0, 28.0, 30.0), p(2, 0, 30.0, 30.0), p(3, 0, 28.0, 100.0), p(4, 1, 28.0, 31.0)];
        w.step(&l, false, t0);
        w.creeps(&l, t0);
        let gold = |w: &War| [1, 2, 3, 4].map(|k| w.shop.told([k].into_iter(), k, Instant::now())["g"].as_f64().unwrap());
        let start = gold(&w);
        let put = |w: &mut War, side: u8, kind: usize, at: (f64, f64)| {
            let c = w.creeps.all.iter_mut().find(|c| c.side == side && c.kind == kind && c.up()).unwrap();
            (c.from, c.x, c.y) = (0.0, at.0, at.1);
            c.k
        };
        // a player strikes last: all of its 90, in two halves
        let k = put(&mut w, 1, 2, (28.0, 32.0));
        w.strike_creep(&l[0], k, 9999.0);
        assert_eq!(gold(&w), [start[0] + 45.0, start[1] + 45.0, start[2], start[3]]);
        // from far off: they have their share all the same, with the two who stand there
        let k = put(&mut w, 1, 1, (28.0, 32.0));
        w.strike_creep(&l[2], k, 9999.0);
        assert_eq!(gold(&w), [start[0] + 60.0, start[1] + 60.0, start[2] + 15.0, start[3]]);
        // one of their own creeps strikes last: 60% of its 35, in two halves
        let foe = put(&mut w, 1, 0, (28.0, 32.0));
        let own = put(&mut w, 0, 0, (28.0, 32.5));
        let hit = w.creeps.t;
        w.creeps.all.iter_mut().for_each(|c| if c.k == foe { c.hp = 0.1 } else if c.k == own { c.blow = Some((hit, To::Creep(foe), 50.0)) });
        w.creeps(&l, t0 + Duration::from_millis(50));
        assert_eq!(gold(&w), [start[0] + 71.0, start[1] + 71.0, start[2] + 15.0, start[3]]);
    }

    #[test]
    fn a_beaten_creep_gives_xp_to_the_last_blow_and_is_nobodys_kill_nor_are_those_they_beat() {
        let t0 = Instant::now();
        let mut w = War::new(0, true);
        let (a, b) = (p(1, 0, 28.0, 30.0), p(2, 0, 30.0, 30.0));
        w.step(&[a, b], false, t0);
        w.creeps(&[a, b], t0);
        let all_out = |w: &mut War| w.creeps.all.iter_mut().for_each(|c| c.from = 0.0);
        all_out(&mut w);
        let of = |w: &War, side: u8, kind: usize, wave: u32| w.creeps.all.iter().find(|c| c.side == side && c.kind == kind && c.wave == wave).map(|c| c.k).unwrap();
        let (foe, own) = (of(&w, 1, 2, 0), of(&w, 0, 0, 0));
        w.strike_creep(&a, own, 999.0);
        assert!(w.creeps.all.iter().all(Creep::up), "nobody strikes their own");
        w.strike_creep(&a, foe, 90.0);
        w.strike_creep(&b, foe, 60.0);
        w.strike_creep(&a, foe, 60.0);
        let j = w.levels.told([1, 2].into_iter(), 2, t0);
        assert_eq!((j["all"][0][2].as_f64(), j["all"][1][2].as_f64(), j["gains"][0][1].as_u64()), (Some(0.0), Some(45.0), Some(5)), "the last blow only");
        assert_eq!((w.score, w.counts.get(&1).map_or(0, |c| c.kills), w.counts.get(&2).map_or(0, |c| c.kills)), ([0, 0], 0, 0));
        // a later wave's gives more
        w.creeps.step(&[], 90, &WHOLE, t0 + Duration::from_millis(200));
        all_out(&mut w);
        let later = of(&w, 1, 0, 1);
        assert_eq!(w.creeps.hit(&a, later, 999.0).map(|x| x.0), Some(27.5));
        // somebody falls to creeps alone: one more death, nobody's kill, nothing for the score
        w.step(&[One { alive: false, ..a }, b], false, t0 + Duration::from_secs(1));
        assert_eq!((w.score, w.counts[&1].deaths), ([0, 0], 1));
    }
}
