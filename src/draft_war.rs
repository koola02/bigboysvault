//! Vault War's war for the bases (the owner, 13 Dec 2026): each side has a base at its end of the map (static/draft-bases.js),
//! with a fountain in the middle. "The fountains in the middle should have a health bar of 2000 and they dont heal. If zero health,
//! the winning team is the one who manage to keep their base alive"; "enemy cant hit the fountain outside the base"; "the power sends
//! powerful attack to the enemy one at a time. The enemy who touches the base first. If that enemy went out, it will then proceed to
//! target the enemy who touched the base 2nd".
//! Since 15 Dec 2026 ("We will remove the protection shield on the stairs. We will add 2 towers along each lane ... Assign like area where
//! towers start attacking") each side has four towers, two on each of the map's two lanes (src/draft_plan.rs). One strikes whoever of the
//! other side comes near: creeps first, unless somebody there has just struck one of its own side. The fountain can be hurt once both
//! towers of one lane are down.
//!
//! One `War` is kept for each battle, only while somebody is in it (src/draft_live.rs). The page shows it: static/draft-war.js.
//! In the casual game whoever comes in goes to the smaller of the two teams (src/draft_live.rs, camp).

use crate::draft_plan::TOWERS;
pub use crate::draft_plan::{AT, FLOOR, FOOT, STAIRS};
use crate::draft_tune as tune;
use serde_json::{json, Value};
use std::collections::{HashMap, VecDeque};
use std::time::{Duration, Instant};

/// A lane's outer tower, and the one by the base.
pub const TOWER: [f64; 2] = [1000.0, 1500.0];
pub const FOUNTAIN: f64 = 2000.0;
/// Nobody strikes further than this (the longest reach is 38).
const REACH: f64 = 44.0;
/// The base's own power: how often, how hard, how long its light is on its way.
const EVERY: Duration = Duration::from_millis(1700);
const FLIGHT: Duration = Duration::from_millis(520);
/// At the start; so much more with every minute of the battle; and at most (the owner, 15 Dec 2026).
const BLOW: f64 = 15.0;
const BLOW_MORE: f64 = 1.0;
const BLOW_MOST: f64 = 35.0;
/// A tower: how far it strikes (metres), how often (seconds), how long its light is on its way; how hard on a player, so much more with every minute, at most; so much harder (%) with each
/// blow on the same player, at most; how hard on a creep.
const FAR: f64 = 19.0;
const SHOT: f64 = 1.5;
const LANDS: Duration = Duration::from_millis(700);
const HIT: f64 = 7.0;
const HIT_MORE: f64 = 0.4;
const HIT_MOST: f64 = 16.0;
const HEAT: f64 = 15.0;
const HEAT_MOST: f64 = 60.0;
const ON_CREEP: f64 = 14.0;
/// Somebody's shadow (the White Emissary's) as the towers and fountains know it: this number and its place in `shades`. Below the creeps' own numbers (src/draft_creep.rs, FIRST).
pub const SHADE: u32 = 2_800_000_000;
pub fn is_shade(k: u32) -> bool {
    (SHADE..crate::draft_creep::FIRST).contains(&k)
}
/// One of somebody's shadows: whose, which one, on which side, where; `there` as long as it stands.
pub struct Dark {
    pub by: u32,
    pub i: u8,
    pub side: u8,
    pub x: f64,
    pub y: f64,
    pub there: bool,
}
/// On neither side: a titan.
const WILD: u8 = 2;
/// Everybody a tower or a fountain can strike: players, creeps, shadows and titans: their number, side and place.
type Body = (u32, u8, f64, f64);
/// A map square in metres.
const METRE: f64 = 1.36;
/// Whoever hurt somebody this short a time before they fell had a part in it (the owner, 14 Dec 2026: "Only count to the opposing teams kill count if they contributed a damage within 5 secs").
const PART: Duration = Duration::from_secs(5);
fn part() -> Duration {
    Duration::from_secs_f64(tune::within("rule.part", PART.as_secs_f64(), 0.5, 120.0))
}
/// A side that is behind gets more for each kill (the owner, 15 Dec 2026: "A way for the losing team to come back. A team that is far behind gets a little more XP and gold for each kill"):
/// from so many levels behind, all its players taken together; so much for each of those levels (%); and at most.
const BEHIND: f64 = 1.0;
const BEHIND_MORE: f64 = 20.0;
const BEHIND_MOST: f64 = 60.0;
/// A side this many levels behind gets gold for everybody as it takes a tower or a titan: once, until it has drawn level again (the owner, 18 Dec 2026, "Mechanics: 13").
const FAR_BEHIND: f64 = 2.0;
/// A signal to one's own side (the owner, the same day: "Quick team signals. One tap"): how many kinds there are (attack, help, retreat, a titan, an enemy missing), how long a page is told of one, and how soon the next may come.
pub const SIGNALS: u8 = 5;
const TOLD: Duration = Duration::from_secs(8);
const SIGNAL: f64 = 2.0;
/// A side nobody has been in for this long has lost.
const ALONE: Duration = Duration::from_secs(15);
/// The casual game's war begins again this long after it was won.
const AGAIN: Duration = Duration::from_secs(16);

/// What the admins set instead (src/draft_tune.rs): an outer tower, one by the base and a fountain whole, the power's blow, how often it comes.
fn whole() -> [f64; 3] {
    [tune::within("tower.outer", TOWER[0], 1.0, 1e6), tune::within("tower.inner", TOWER[1], 1.0, 1e6), tune::within("base.fountain", FOUNTAIN, 1.0, 1e6)]
}
/// How far a tower strikes, in map squares.
pub fn far() -> f64 {
    tune::within("tower.far", FAR, 1.0, 100.0) / METRE
}
/// A base whose fountain can be hurt: both towers of one lane are down.
pub fn laid_open(t: &[f64; 4]) -> bool {
    t[0].max(t[1]) <= 0.0 || t[2].max(t[3]) <= 0.0
}
/// Which of a side's towers on a lane is the next to fall: the outer one, then the one by the base.
pub fn next(t: &[f64; 4], lane: usize) -> Option<usize> {
    [lane * 2, lane * 2 + 1].into_iter().find(|i| t[*i] > 0.0)
}
fn blow(secs: u64) -> f64 {
    let own = tune::get("base.blow", BLOW);
    own.max((own + tune::get("base.blowmore", BLOW_MORE) * (secs / 60) as f64).min(tune::get("base.blowmost", BLOW_MOST)))
}
fn every() -> Duration {
    Duration::from_secs_f64(tune::within("base.every", EVERY.as_secs_f64(), 0.2, 600.0))
}

/// Somebody in the battle, as the war needs to know them.
#[derive(Clone, Copy, Debug)]
pub struct One {
    pub k: u32,
    pub side: u8,
    pub x: f64,
    pub y: f64,
    pub alive: bool,
}

#[derive(Default, Clone, Copy)]
pub struct Count {
    pub kills: u32,
    pub deaths: u32,
    pub assists: u32,
    /// How hard it has struck, people and bases together.
    pub dealt: f64,
}

/// A tower as it looks out: whom it is after, how many blows it has sent at them, when the next may leave, and who is near it, in the order they came (the owner, 15 Dec 2026: "Tower attacks who enters first including the shadow. Same for fountain").
#[derive(Default, Clone)]
struct Watch {
    on: u32,
    n: u32,
    ready: Option<Instant>,
    order: Vec<u32>,
}

pub struct War {
    /// What an outer tower, one by the base and a fountain have when nothing has struck them yet.
    full: [f64; 3],
    /// Each side's: the left lane's outer one and the one by the base, then the right lane's.
    pub towers: [[f64; 4]; 2],
    watch: [[Watch; 4]; 2],
    /// Their lights on the way: whose, which one's, to whom, when they are there, how hard; and the last ones, for the pages.
    lights: Vec<(u8, u8, u32, Instant, f64)>,
    sent: VecDeque<(u32, u8, u8, u32)>,
    light: u32,
    pub fountain: [f64; 2],
    /// How many blows each has had (the four towers, then the fountain), and whose the last was: so that everybody sees them land.
    blows: [[(u32, u32); 5]; 2],
    /// Who is in an enemy base, in the order they touched it.
    order: [Vec<u32>; 2],
    ready: [Option<Instant>; 2],
    /// A light on its way: whose base, to whom, when it is there.
    flying: Vec<(u8, u32, Instant)>,
    shots: VecDeque<(u32, u8, u32)>,
    shot: u32,
    pub won: Option<(u8, Instant)>,
    /// Which war this is, in the casual game: one more each time it begins again.
    pub round: u32,
    /// Are there sides, and so bases to fight for? (Without, only the counts.)
    bases: bool,
    pub counts: HashMap<u32, Count>,
    pub score: [u32; 2],
    hurts: HashMap<u32, Vec<(u32, Instant)>>,
    /// Who has done something for or against somebody without hurting anybody: healed them, slowed them, pulled them. It counts as help until then (the owner, 15 Dec 2026: helpers are paid; Yuna's kind above all).
    aids: HashMap<u32, Vec<(u32, Instant)>>,
    /// The sides' signals: their number, who, which side, what, where, when.
    signals: VecDeque<(u32, u32, u8, u8, f64, f64, Instant)>,
    /// Whom an enemy base's power has struck, and when last: that is the other side's doing too.
    burnt: HashMap<u32, Instant>,
    last_signal: u32,
    down: Vec<u32>,
    /// Everybody's level (src/draft_level.rs), as long as this war lasts.
    pub levels: crate::draft_level::Levels,
    /// The jungle's titans (src/draft_titan.rs), the same for everybody in it.
    pub titans: crate::draft_titan::Titans,
    /// The Ape Titan, where he is switched on (src/draft_ape.rs).
    pub ape: Option<crate::draft_ape::Ape>,
    /// Each side's creeps (src/draft_creep.rs).
    pub creeps: crate::draft_creep::Creeps,
    /// Everybody's gold and what they have bought (src/draft_shop.rs).
    pub shop: crate::draft_shop::Shop,
    /// The shadows anybody has called: each keeps its place here.
    pub shades: Vec<Dark>,
    /// Who is on which side, as of the last moment.
    who: Vec<(u32, u8)>,
    /// Everybody as they stood a moment ago.
    there: Vec<One>,
    /// Which side has had its gold for being far behind, until it draws level again.
    claimed: [bool; 2],
    /// When anybody was last in it.
    pub heard: Instant,
    /// Who wants to give up (src/draft_surrender.rs); and how it ended, when nobody's fountain fell: "gave" (the beaten side gave up), "left" (there was nobody left in it).
    pub polls: crate::draft_surrender::Polls,
    pub why: &'static str,
    /// A side with nobody in it, since when.
    empty: Option<(u8, Instant)>,
    /// Which sides anybody has been in: one that was empty from the start (somebody practises alone) loses nothing.
    manned: [bool; 2],
}

/// Where somebody is, seen from the middle of a base: how far, and at which angle (0 to 360, as the bases' builder counts).
pub fn seen(base: usize, x: f64, y: f64) -> (f64, f64) {
    let (bx, by, way) = AT[base];
    let (dx, dy) = ((x - bx) * way, -(y - by) * way);
    (dx.hypot(dy), dy.atan2(dx).to_degrees().rem_euclid(360.0))
}

/// How far it is to one of a side's towers.
pub fn to_tower(side: usize, i: usize, x: f64, y: f64) -> f64 {
    let (tx, ty) = TOWERS[side][i];
    (x - tx).hypot(y - ty)
}

/// Which of a base's stairs this is on, if any.
pub fn stair(base: usize, x: f64, y: f64) -> Option<usize> {
    let (r, a) = seen(base, x, y);
    if r > FOOT || r < FLOOR {
        return None;
    }
    STAIRS.iter().position(|(from, to)| (a >= *from && a <= *to) || (a + 360.0 >= *from && a + 360.0 <= *to))
}

fn inside(base: usize, x: f64, y: f64) -> bool {
    seen(base, x, y).0 < FLOOR
}

impl War {
    pub fn new(round: u32, bases: bool) -> War {
        let full = whole();
        War {
            full,
            towers: [[full[0], full[1], full[0], full[1]]; 2],
            watch: Default::default(),
            lights: Vec::new(),
            sent: VecDeque::new(),
            light: 0,
            fountain: [full[2]; 2],
            blows: [[(0, 0); 5]; 2],
            order: [Vec::new(), Vec::new()],
            ready: [None, None],
            flying: Vec::new(),
            shots: VecDeque::new(),
            shot: 0,
            won: None,
            round,
            bases,
            counts: HashMap::new(),
            score: [0, 0],
            hurts: HashMap::new(),
            burnt: HashMap::new(),
            shades: Vec::new(),
            aids: HashMap::new(),
            signals: VecDeque::new(),
            down: Vec::new(),
            levels: crate::draft_level::Levels::default(),
            last_signal: 0,
            titans: crate::draft_titan::Titans::new(Instant::now()),
            ape: None,
            creeps: Default::default(),
            shop: Default::default(),
            who: Vec::new(),
            there: Vec::new(),
            claimed: [false; 2],
            heard: Instant::now(),
            polls: Default::default(),
            why: "",
            empty: None,
            manned: [false; 2],
        }
    }

    /// `by` strikes part `part` of what the other side has: a tower (0 to 3) or the fountain (4).
    pub fn strike(&mut self, by: &One, part: u8, d: f64, now: Instant) {
        let (b, i) = (usize::from(1 - by.side.min(1)), usize::from(part));
        if !self.bases || self.won.is_some() || !by.alive || d <= 0.0 {
            return;
        }
        if i < 4 {
            if self.towers[b][i] <= 0.0 || to_tower(b, i, by.x, by.y) > REACH {
                return;
            }
            self.towers[b][i] = (self.towers[b][i] - d).max(0.0);
            if self.towers[b][i] <= 0.0 {
                self.shop.tower(by.k);
                self.comeback(by.side);
                self.levels.tower(self.who.iter().filter(|w| w.1 == by.side).map(|w| w.0));
            }
        } else if i == 4 && inside(b, by.x, by.y) && laid_open(&self.towers[b]) {
            self.fountain[b] = (self.fountain[b] - d).max(0.0);
            if self.fountain[b] <= 0.0 {
                self.won = Some((by.side.min(1), now));
                self.flying.clear();
            }
        } else {
            return;
        }
        self.counts.entry(by.k).or_default().dealt += d;
        let w = &mut self.blows[b][i];
        *w = (w.0.wrapping_add(1), by.k);
    }

    /// `by` strikes a creep of the other side. Beaten, it gives those near its XP (the owner, 15 Dec 2026: levels from XP alone), and no kill to anybody (the owner, 14 Dec 2026).
    pub fn strike_creep(&mut self, by: &One, k: u32, d: f64) {
        if self.won.is_some() {
            return;
        }
        if let Some((xp, kind, more, at)) = self.creeps.hit(by, k, d) {
            let near = self.near(by.side, at, Some(by.k));
            self.levels.creep_near(&near, xp);
            self.shop.creep(&near, Some(by.k), kind, more);
        }
    }
    /// The Ape Titan goes on a moment; `air`: how high off the ground somebody is. Gives whom his blows have reached: that is never told to `hurt`, so a fall by them alone is nobody's kill.
    pub fn apes(&mut self, all: &[One], air: &dyn Fn(u32) -> f64, now: Instant) -> Vec<crate::draft_ape::Hit> {
        use crate::draft_ape::{look, Ape};
        let on = look();
        #[cfg(test)]
        let on = on || self.ape.as_ref().is_some_and(|a| a.kept);
        if !on || !self.bases || self.won.is_some() {
            (self.ape, self.creeps.blessed) = (None, None);
            self.shop.blessed.clear();
            return Vec::new();
        }
        let secs = self.levels.secs(now);
        let a = self.ape.get_or_insert_with(|| Ape::new(std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(1, |d| d.subsec_nanos())));
        let hit = a.step(all, secs, air, now);
        let (who, side) = a.winners();
        (self.shop.blessed, self.creeps.blessed) = (who.to_vec(), side);
        hit
    }
    /// Do either side's AI players go for him now? A tower is in danger with an enemy right by it, or four of their creeps. `hp`: how much health somebody has left.
    pub fn plan_ape(&mut self, all: &[One], hp: &dyn Fn(u32) -> f64) {
        let gaps = self.gaps();
        let Some(a) = &mut self.ape else { return };
        let danger = [0usize, 1].map(|s| {
            (0..4).filter(|i| self.towers[s][*i] > 0.0).any(|i| {
                all.iter().any(|o| usize::from(o.side) == 1 - s && o.alive && to_tower(s, i, o.x, o.y) < 12.0) || self.creeps.bodies().filter(|c| usize::from(c.1) == 1 - s && to_tower(s, i, c.2, c.3) < 12.0).count() >= 4
            })
        });
        let l: Vec<crate::draft_ape::Fighter> = all.iter().map(|o| crate::draft_ape::Fighter { k: o.k, side: o.side, x: o.x, y: o.y, hp: if o.alive { hp(o.k) } else { 0.0 }, level: f64::from(self.levels.level(o.k)) }).collect();
        a.plan(&l, danger, gaps);
    }
    /// `by` strikes the Ape Titan. The last blow wins him: gold and XP for that whole side, more XP if it is behind, and his blessing for all of them who stand, and for their creeps.
    pub fn strike_ape(&mut self, by: &One, d: f64) {
        if self.won.is_some() || !self.ape.as_mut().is_some_and(|a| a.strike(by, d)) {
            return;
        }
        let side = by.side.min(1);
        let ours: Vec<u32> = self.who.iter().filter(|w| w.1 == side).map(|w| w.0).collect();
        let more = 1.0 + self.behind()[usize::from(side)] / 100.0;
        self.shop.ape(&ours, by.k);
        self.levels.ape(ours.iter().copied(), more);
        self.comeback(side);
        let down = &self.down;
        if let Some(a) = &mut self.ape {
            a.bless(side, ours.into_iter().filter(|k| !down.contains(k)).collect());
        }
    }
    /// Those of a side who stand near a creep as it falls, and whoever struck it last, from wherever that was.
    fn near(&self, side: u8, at: (f64, f64), last: Option<u32>) -> Vec<u32> {
        let far = crate::draft_shop::near();
        let mut l: Vec<u32> = self.there.iter().filter(|o| o.side == side && o.alive && Some(o.k) != last && (o.x - at.0).hypot(o.y - at.1) <= far).map(|o| o.k).collect();
        l.extend(last);
        l
    }

    /// The creeps go on a moment. Gives the players they have struck, and how hard: that is never told to `hurt`, so a fall by them alone is a death and nobody's kill.
    pub fn creeps(&mut self, all: &[One], now: Instant) -> Vec<(u32, f64)> {
        if !self.bases || self.won.is_some() {
            return Vec::new();
        }
        self.there = all.to_vec();
        let did = self.creeps.step(all, self.levels.secs(now), &self.towers, now);
        for (side, kind, more, at) in did.beaten {
            let near = self.near(1 - side.min(1), at, None);
            self.levels.creep_near(&near, crate::draft_creep::worth(kind, more));
            self.shop.creep(&near, None, kind, more);
        }
        for (side, part, d) in did.base {
            let (b, i) = (usize::from(1 - side.min(1)), usize::from(part).min(4));
            let left = if i < 4 { &mut self.towers[b][i] } else { &mut self.fountain[b] };
            if *left <= 0.0 {
                continue;
            }
            *left = (*left - d).max(0.0);
            let felled = i < 4 && *left <= 0.0;
            let w = &mut self.blows[b][i];
            *w = (w.0.wrapping_add(1), 0);
            if felled {
                self.comeback(side);
            }
            if i == 4 && self.fountain[b] <= 0.0 {
                self.won = Some((side.min(1), now));
                self.flying.clear();
            }
        }
        // (what they carry against basic attacks helps against creeps and towers too)
        let hurt: Vec<(u32, f64)> = did.hurt.into_iter().chain(self.guard(all, now)).collect();
        hurt.into_iter().map(|(k, d)| (k, d * crate::draft_shop::Shop::through(self.shop.stats(k).def) * self.shop.less(k))).collect()
    }

    /// The shadows that stand now: whose, which one, on which side, where.
    pub fn darken(&mut self, now: Vec<(u32, u8, u8, f64, f64)>) {
        self.shades.iter_mut().for_each(|s| s.there = false);
        for (by, i, side, x, y) in now {
            if let Some(s) = self.shades.iter_mut().find(|s| s.by == by && s.i == i) {
                (s.side, s.x, s.y, s.there) = (side, x, y, true);
            } else if self.shades.len() < 1000 {
                self.shades.push(Dark { by, i, side, x, y, there: true });
            }
        }
    }
    /// Everybody who can be struck by a tower or a fountain.
    fn bodies(&self, all: &[One]) -> Vec<Body> {
        let people = all.iter().filter(|o| o.alive).map(|o| (o.k, o.side, o.x, o.y));
        let shades = self.shades.iter().enumerate().filter(|(_, s)| s.there).map(|(n, s)| (SHADE + n as u32, s.side, s.x, s.y));
        people.chain(self.creeps.bodies().map(|c| (c.0, c.1, c.2, c.3))).chain(shades).chain(self.titans.bodies().map(|t| (t.0, WILD, t.1, t.2))).collect()
    }
    /// A tower's or a fountain's light lands on somebody: creeps are struck here; players and shadows are told in `hit`.
    fn lands(&mut self, b: u8, k: u32, d: f64, bodies: &[Body], hit: &mut Vec<(u32, f64)>, now: Instant) {
        if !bodies.iter().any(|o| o.0 == k && o.1 != b) {
            return;
        }
        if crate::draft_titan::is(k) {
            self.titans.burnt(k, d, self.levels.secs(now));
            return;
        }
        if crate::draft_creep::is(k) {
            if let Some((side, kind, more, at)) = self.creeps.burnt(k, d) {
                let near = self.near(1 - side.min(1), at, None);
            self.levels.creep_near(&near, crate::draft_creep::worth(kind, more));
                self.shop.creep(&near, None, kind, more);
            }
            return;
        }
        if !is_shade(k) {
            self.burnt.insert(k, now);
        }
        hit.push((k, d));
    }

    /// The towers go on a moment: each strikes whoever of the other side came near it first. Gives the players and shadows struck, and how hard.
    fn guard(&mut self, all: &[One], now: Instant) -> Vec<(u32, f64)> {
        let far = far();
        let bodies = self.bodies(all);
        let mut hit = Vec::new();
        // what was on its way lands, whether its tower still stands or not
        let (land, fly): (Vec<_>, Vec<_>) = std::mem::take(&mut self.lights).into_iter().partition(|l| now >= l.3);
        self.lights = fly;
        for (b, _, k, _, d) in land {
            self.lands(b, k, d, &bodies, &mut hit, now);
        }
        let secs = self.levels.secs(now);
        for b in 0..2usize {
            for i in 0..4 {
                let mut w = std::mem::take(&mut self.watch[b][i]);
                if self.towers[b][i] <= 0.0 {
                    continue;
                }
                let dist = |x: f64, y: f64| to_tower(b, i, x, y);
                let mut near: Vec<(u32, f64)> = bodies.iter().filter(|o| usize::from(o.1) != b).map(|o| (o.0, dist(o.2, o.3))).filter(|o| o.1 <= far).collect();
                near.sort_by(|p, q| p.1.total_cmp(&q.1));
                w.order.retain(|k| near.iter().any(|o| o.0 == *k));
                for (k, _) in &near {
                    if !w.order.contains(k) {
                        w.order.push(*k);
                    }
                }
                let on = w.order.first().copied();
                match on {
                    None => (w.on, w.n, w.ready) = (0, 0, None),
                    Some(k) => {
                        if k != w.on {
                            (w.on, w.n) = (k, 0);
                        }
                        // (a moment to see who it is before the first)
                        if now >= *w.ready.get_or_insert(now + Duration::from_millis(400)) {
                            w.ready = Some(now + Duration::from_secs_f64(tune::within("tower.every", SHOT, 0.2, 600.0)));
                            let d = if crate::draft_creep::is(k) {
                                tune::get("tower.creep", ON_CREEP)
                            } else {
                                let own = tune::get("tower.hit", HIT);
                                let base = own.max((own + tune::get("tower.hitmore", HIT_MORE) * (secs / 60) as f64).min(tune::get("tower.hitmost", HIT_MOST)));
                                base * (1.0 + (tune::get("tower.heat", HEAT) * f64::from(w.n)).min(tune::get("tower.heatmost", HEAT_MOST)) / 100.0)
                            };
                            w.n += 1;
                            self.light = self.light.wrapping_add(1);
                            self.sent.push_back((self.light, b as u8, i as u8, k));
                            while self.sent.len() > 16 {
                                self.sent.pop_front();
                            }
                            self.lights.push((b as u8, i as u8, k, now + LANDS, d));
                        }
                    }
                }
                self.watch[b][i] = w;
            }
        }
        hit
    }
    /// Whom each tower is after (0: nobody): the left lane's two, then the right lane's.
    pub fn after(&self) -> [[u32; 4]; 2] {
        std::array::from_fn(|b| std::array::from_fn(|i| self.watch[b][i].on))
    }

    /// `side` gives up, or there is nobody left in it: the other one has won.
    pub fn give(&mut self, side: u8, why: &'static str, now: Instant) {
        if self.won.is_none() && self.bases {
            self.won = Some((1 - side.min(1), now));
            self.why = why;
            self.flying.clear();
        }
    }

    /// How many are still in each side of a match. One that is empty this long has lost: the others aren't kept in a battle against nobody.
    pub fn there(&mut self, n: [usize; 2], now: Instant) {
        self.manned = [self.manned[0] || n[0] > 0, self.manned[1] || n[1] > 0];
        let side = match n {
            [0, b] if b > 0 && self.manned[0] => 0,
            [a, 0] if a > 0 && self.manned[1] => 1,
            _ => {
                self.empty = None;
                return;
            }
        };
        let since = *self.empty.filter(|e| e.0 == side).get_or_insert((side, now));
        self.empty = Some(since);
        if now.saturating_duration_since(since.1) >= ALONE {
            self.give(side, "left", now);
        }
    }

    /// `by` has hurt `who`: remembered, for when they fall.
    pub fn hurt(&mut self, by: u32, who: u32, d: f64, now: Instant) {
        if self.won.is_some() {
            return;
        }
        self.counts.entry(by).or_default().dealt += d;
        let l = self.hurts.entry(who).or_default();
        l.retain(|x| x.0 != by && now.saturating_duration_since(x.1) < part());
        l.push((by, now));
    }
    /// Was somebody in it, the last time anybody was?
    pub fn had(&self, k: u32) -> bool {
        self.who.iter().any(|w| w.0 == k)
    }
    /// `by` has healed, slowed, pulled or held `who`, and what that does goes on for `secs`.
    pub fn aid(&mut self, by: u32, who: u32, secs: f64, now: Instant) {
        if self.won.is_some() || by == who {
            return;
        }
        let l = self.aids.entry(who).or_default();
        l.retain(|x| x.0 != by && x.1 > now);
        l.push((by, now + part() + Duration::from_secs_f64(secs.clamp(0.0, 600.0))));
    }
    /// `by` says something to its own side with one tap. False: too soon after their last.
    pub fn signal(&mut self, by: u32, side: u8, what: u8, at: (f64, f64), now: Instant) -> bool {
        let wait = Duration::from_secs_f64(tune::within("rule.signal", SIGNAL, 0.0, 600.0));
        if what >= SIGNALS || self.won.is_some() || self.signals.iter().any(|s| s.1 == by && now.saturating_duration_since(s.6) < wait) {
            return false;
        }
        self.last_signal = self.last_signal.wrapping_add(1);
        self.signals.push_back((self.last_signal, by, side, what, at.0, at.1, now));
        while self.signals.len() > 24 {
            self.signals.pop_front();
        }
        true
    }
    /// What a side is told of its signals: never the other side's.
    pub fn signals(&self, side: u8, now: Instant) -> Value {
        json!(self.signals.iter().filter(|s| s.2 == side && now.saturating_duration_since(s.6) < TOLD).map(|s| json!([s.0, s.1, s.3, s.4, s.5])).collect::<Vec<_>>())
    }
    /// How much more (%) each side gets for a kill, for being behind: by the levels of those who are in it.
    pub fn behind(&self) -> [f64; 2] {
        self.gaps().map(|gap| {
            if !self.bases || gap <= 0.0 || gap + 1e-9 < tune::within("rule.behind", BEHIND, 0.0, 1000.0) {
                return 0.0;
            }
            (gap * tune::within("rule.behindmore", BEHIND_MORE, 0.0, 10_000.0)).min(tune::within("rule.behindmost", BEHIND_MOST, 0.0, 10_000.0))
        })
    }
    /// `side` has taken a tower or a titan: if it is far behind, gold for each of them.
    fn comeback(&mut self, side: u8) {
        let s = usize::from(side.min(1));
        if !self.bases || self.claimed[s] || self.gaps()[s] + 1e-9 < tune::within("rule.farbehind", FAR_BEHIND, 0.1, 1000.0) {
            return;
        }
        self.claimed[s] = true;
        for k in self.who.iter().filter(|w| w.1 == side).map(|w| w.0).collect::<Vec<_>>() {
            self.shop.comeback(k);
        }
    }
    /// How many levels each side is behind the other (less than 0: ahead).
    pub fn gaps(&self) -> [f64; 2] {
        let of = |t: u8| {
            let l: Vec<f64> = self.who.iter().filter(|w| w.1 == t).map(|w| f64::from(self.levels.level(w.0))).collect();
            (!l.is_empty()).then(|| l.iter().sum::<f64>() / l.len() as f64)
        };
        let (Some(a), Some(b)) = (of(0), of(1)) else { return [0.0; 2] };
        [b - a, a - b]
    }

    /// `who` has beaten `n` of those who aren't players (the practice enemy, or a titan by the last blow on it); `titans` of them are titans.
    pub fn beat(&mut self, who: &One, n: u32, titans: u32, now: Instant) {
        if self.won.is_some() {
            return;
        }
        for i in 0..n {
            if i < titans {
                self.levels.titan(who.k, now);
                self.shop.titan(who.k);
                // (the owner, 18 Dec 2026, "Mechanics: 4") those of their side who stand near have a part in it
                let far = crate::draft_shop::titan_near();
                for k in self.there.iter().filter(|o| self.bases && o.side == who.side && o.k != who.k && o.alive && (o.x - who.x).hypot(o.y - who.y) <= far).map(|o| o.k).collect::<Vec<_>>() {
                    self.levels.titan_part(k, crate::draft_shop::titan_share(), now);
                    self.shop.titan_near(k);
                }
                self.comeback(who.side);
            } else {
                self.levels.other(who.k);
                self.shop.other(who.k);
            }
        }
        // (the owner, 14 Dec 2026: "titan kill is still being counted as a kill in the score ... They should not be counted") a titan gives its XP, and no kill to anybody
        let n = n.saturating_sub(titans);
        self.counts.entry(who.k).or_default().kills += n;
        self.score[usize::from(who.side.min(1))] += n;
    }

    fn fell(&mut self, who: &One, all: &[One], now: Instant) {
        // how good they were until now: what beating them is worth
        let was = self.counts.get(&who.k).copied().unwrap_or_default();
        let kda = f64::from(was.kills + was.assists) / f64::from(was.deaths.max(1));
        self.counts.entry(who.k).or_default().deaths += 1;
        let mut l = self.hurts.remove(&who.k).unwrap_or_default();
        // (somebody who struck them and has since come to their side has no part in it)
        let own = |k: u32| self.bases && all.iter().any(|o| o.k == k && o.side == who.side);
        l.retain(|x| now.saturating_duration_since(x.1) < part() && !own(x.0));
        let by = l.last().map(|x| x.0);
        if let Some(by) = by {
            let mut helped = l[..l.len() - 1].iter().map(|x| x.0).collect::<Vec<_>>();
            // whoever slowed, pulled or held the one who fell; and whoever healed the one who beat them
            let mate = |k: u32| self.bases && all.iter().any(|o| o.k == k && o.side != who.side);
            let aids = |k: u32| self.aids.get(&k).into_iter().flatten().filter(|x| x.1 > now).map(|x| x.0).collect::<Vec<_>>();
            for k in aids(who.k).into_iter().filter(|k| !own(*k)).chain(aids(by).into_iter().filter(|k| mate(*k))) {
                if k != by && k != who.k && !helped.contains(&k) {
                    helped.push(k);
                }
            }
            let side = all.iter().find(|o| o.k == by).map_or(1 - who.side.min(1), |o| o.side.min(1));
            let more = 1.0 + self.behind()[usize::from(side)] / 100.0;
            self.levels.kill(by, &helped, self.levels.level(who.k), kda, more);
            self.shop.kill(by, &helped, who.k, more);
            self.counts.entry(by).or_default().kills += 1;
            for k in &helped {
                self.counts.entry(*k).or_default().assists += 1;
            }
        } else {
            self.shop.fell(who.k);
        }
        // the other side's, if one of them had a part in it, or their base: a titan's alone is a death and nobody's kill
        let burnt = self.burnt.remove(&who.k).is_some_and(|t| now.saturating_duration_since(t) < part());
        if burnt || l.iter().any(|x| !all.iter().any(|o| o.k == x.0 && o.side == who.side)) {
            self.score[usize::from(1 - who.side.min(1))] += 1;
        }
    }

    /// A moment goes by, with everybody who is in the battle. Gives whom the bases' powers have just hit, and how hard.
    pub fn step(&mut self, all: &[One], casual: bool, now: Instant) -> Vec<(u32, f64)> {
        if casual && self.won.is_some_and(|w| now.saturating_duration_since(w.1) > AGAIN) {
            *self = War::new(self.round.wrapping_add(1), self.bases);
        }
        // the admins have just made them stronger or weaker: what is left of each goes with it
        let full = whole();
        if full != self.full {
            let k = [full[0] / self.full[0], full[1] / self.full[1], full[2] / self.full[2]];
            for t in &mut self.towers {
                t.iter_mut().enumerate().for_each(|(i, v)| *v *= k[i % 2]);
            }
            self.fountain.iter_mut().for_each(|f| *f *= k[2]);
            self.full = full;
        }
        if self.won.is_none() {
            self.levels.step(all.iter().map(|o| o.k), now);
            self.shop.ranks = self.levels.ranks();
            self.shop.step(all.iter().map(|o| o.k), now);
            self.who = all.iter().map(|o| (o.k, o.side)).collect();
            let gaps = self.gaps();
            (0..2).filter(|s| gaps[*s] <= 0.0).for_each(|s| self.claimed[s] = false);
        }
        for o in all {
            let was = self.down.contains(&o.k);
            if !o.alive && !was {
                self.down.push(o.k);
                if self.won.is_none() {
                    self.fell(o, all, now);
                }
            } else if o.alive && was {
                self.down.retain(|k| *k != o.k);
            }
        }
        // (somebody who is away while they lie there, and comes back, hasn't fallen twice)
        let mut hit = Vec::new();
        if self.won.is_some() || !self.bases {
            return hit;
        }
        let bodies = self.bodies(all);
        for b in 0..2 {
            let there: Vec<u32> = bodies.iter().filter(|o| usize::from(o.1) != b && (inside(b, o.2, o.3) || stair(b, o.2, o.3).is_some())).map(|o| o.0).collect();
            self.order[b].retain(|k| there.contains(k));
            for k in there {
                if !self.order[b].contains(&k) {
                    self.order[b].push(k);
                }
            }
            match self.order[b].first() {
                None => self.ready[b] = None,
                Some(k) => {
                    let due = *self.ready[b].get_or_insert(now + Duration::from_millis(500));
                    if now >= due {
                        self.ready[b] = Some(now + every());
                        self.shot = self.shot.wrapping_add(1);
                        self.shots.push_back((self.shot, b as u8, *k));
                        while self.shots.len() > 6 {
                            self.shots.pop_front();
                        }
                        self.flying.push((b as u8, *k, now + FLIGHT));
                    }
                }
            }
        }
        let harm = blow(self.levels.secs(now));
        let (land, fly): (Vec<_>, Vec<_>) = std::mem::take(&mut self.flying).into_iter().partition(|f| now >= f.2);
        self.flying = fly;
        for (b, k, _) in land {
            self.lands(b, k, harm * self.shop.less(k), &bodies, &mut hit, now);
        }
        hit
    }

    /// What every page in the battle is told.
    pub fn told(&self) -> Value {
        let r = |v: f64| (v * 10.0).round() / 10.0;
        // (a shadow is told as whose it is and which one)
        let who = |k: u32| if is_shade(k) { self.shades.get((k - SHADE) as usize).map_or(json!(0), |s| json!([s.by, s.i])) } else { json!(k) };
        let aim: Vec<Option<Value>> = self.order.iter().map(|l| l.first().map(|k| who(*k))).collect();
        let sent: Vec<Value> = self.sent.iter().map(|s| json!([s.0, s.1, s.2, who(s.3)])).collect();
        let shots: Vec<Value> = self.shots.iter().map(|s| json!([s.0, s.1, who(s.2)])).collect();
        let mut told = json!({
            "tw": self.towers.map(|s| s.map(r)), "ta": self.after(), "ts": sent, "tf": far(), "open": self.towers.map(|t| laid_open(&t)), "f": self.fountain.map(r), "full": self.full, "bl": self.blows, "shots": shots, "aim": aim,
            "won": self.won.map(|w| w.0), "why": self.why, "bases": self.bases, "round": self.round, "score": self.score, "more": self.behind()
        });
        // (nothing at all is said of him where he is switched off)
        if let Some(a) = &self.ape {
            told["ap"] = a.told();
        }
        told
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    /// On the map, this far from a base's middle at this angle.
    fn spot(b: usize, r: f64, a: f64) -> (f64, f64) {
        let (x, y, way) = AT[b];
        (x + way * r * a.to_radians().cos(), y - way * r * a.to_radians().sin())
    }
    fn one(k: u32, side: u8, at: (f64, f64)) -> One {
        One { k, side, x: at.0, y: at.1, alive: true }
    }

    /// The owner, 15 Dec 2026: "Only the last hit gets gold now, so Yuna earns nothing from a kill she made possible. I'd give helpers 40% extra, without taking any from the killer."
    #[test]
    fn a_titan_pays_those_who_stand_near_and_a_side_far_behind_once() {
        let (mut w, now) = (War::new(0, true), Instant::now());
        let all = [one(1, 0, (28.0, 28.0)), one(2, 0, (30.0, 28.0)), one(3, 0, (28.0, 70.0)), one(4, 1, (29.0, 28.0))];
        w.there = all.to_vec();
        w.step(&all, false, now);
        let gold = |w: &War| [1, 2, 3, 4].map(|k| w.shop.told([k].into_iter(), k, now)["g"].as_f64().unwrap());
        w.beat(&all[0], 1, 1, now);
        assert_eq!(gold(&w), [600.0, 510.0, 300.0, 300.0], "the last blow all of it, whoever stood near a part, nobody else anything");
        // the other side runs away with it: now each of those behind has something for the next one, but once only
        for _ in 0..12 {
            w.levels.titan(4, now);
        }
        assert!(w.gaps()[0] >= 2.0 && w.gaps()[1] < 0.0, "{:?}", w.gaps());
        w.beat(&all[0], 1, 1, now);
        assert_eq!(gold(&w), [1000.0, 820.0, 400.0, 300.0]);
        w.beat(&all[0], 1, 1, now);
        assert_eq!(gold(&w), [1300.0, 1030.0, 400.0, 300.0]);
        w.beat(&all[3], 1, 1, now);
        assert_eq!(gold(&w)[3], 600.0, "nothing more for the side that leads");
    }

    #[test]
    fn whoever_helped_is_paid_too_and_a_side_behind_gets_more() {
        let t = Instant::now();
        let at = (28.0, 30.0);
        let mut all = vec![one(1, 0, at), one(2, 0, at), one(3, 0, at), one(4, 1, at), one(5, 1, at)];
        let mut w = War::new(0, true);
        w.step(&all, false, t);
        let gold = |w: &War, k: u32| w.shop.told([1, 2, 3, 4, 5].into_iter(), k, Instant::now())["g"].as_f64().unwrap();
        let first: Vec<f64> = (1..=5).map(|k| gold(&w, k)).collect();
        // 1 strikes, 2 pulls the enemy, 3 heals 1; and 5 heals the one who falls: no help to the others, nor is 4's slow on 1
        w.hurt(1, 4, 50.0, t);
        (w.aid(2, 4, 2.0, t), w.aid(3, 1, 5.0, t), w.aid(5, 4, 5.0, t), w.aid(4, 1, 0.0, t));
        all[3].alive = false;
        w.step(&all, false, t + Duration::from_secs(4));
        let got: Vec<f64> = (1..=5).map(|k| gold(&w, k) - first[k as usize - 1]).map(|g| (g / 20.0).floor() * 20.0).collect();
        assert_eq!(got, [200.0, 80.0, 80.0, 0.0, 0.0]);
        assert_eq!([1, 2, 3, 4, 5].map(|k| w.counts.get(&k).map_or((0, 0, 0), |c| (c.kills, c.deaths, c.assists))), [(1, 0, 0), (0, 0, 1), (0, 0, 1), (0, 1, 0), (0, 0, 0)]);
        // nobody is far behind yet; with a titan for each of the first side the other one is, and its kills give more
        assert_eq!(War::new(0, true).behind(), [0.0, 0.0]);
        for k in [1, 2, 3, 1, 2, 3] {
            w.levels.titan(k, t);
        }
        let more = w.behind();
        assert!(more[0] == 0.0 && more[1] >= 20.0 && more[1] <= BEHIND_MOST, "{more:?}");
        let was = gold(&w, 5);
        w.hurt(5, 2, 10.0, t + Duration::from_secs(5));
        all[1].alive = false;
        w.step(&all, false, t + Duration::from_secs(5));
        let got = gold(&w, 5) - was;
        assert!((got - 200.0 * (1.0 + more[1] / 100.0)).abs() < 3.0, "{got}");
        // help that is long past counts for nothing
        let mut w = War::new(0, true);
        let mut all = vec![one(1, 0, at), one(2, 0, at), one(4, 1, at)];
        w.step(&all, false, t);
        w.aid(2, 4, 0.0, t);
        w.hurt(1, 4, 9.0, t + Duration::from_secs(9));
        all[2].alive = false;
        w.step(&all, false, t + Duration::from_secs(9));
        assert_eq!((w.counts[&1].kills, w.counts.get(&2).map_or(0, |c| c.assists)), (1, 0));
    }

    /// On the map, so far from one of a side's towers, towards the map's middle.
    fn by(side: usize, i: usize, far: f64) -> (f64, f64) {
        let (x, y) = TOWERS[side][i];
        let l = (28.0 - x).hypot(28.0 - y);
        (x + (28.0 - x) / l * far, y + (28.0 - y) / l * far)
    }

    #[test]
    fn both_towers_of_a_lane_first_then_the_fountain_and_nothing_heals() {
        let t = Instant::now();
        let mut w = War::new(0, true);
        let out = one(1, 0, by(1, 0, 18.0));
        for _ in 0..19 {
            w.strike(&out, 0, 50.0, t);
        }
        assert_eq!(w.towers[1], [50.0, 1500.0, 1000.0, 1500.0]);
        w.step(std::slice::from_ref(&out), false, t + Duration::from_secs(60));
        assert_eq!(w.towers[1][0], 50.0);
        // (too far from the other lane's)
        w.strike(&out, 2, 50.0, t);
        assert_eq!(w.towers[1][2], 1000.0);
        // the fountain can't be hurt while every lane still has a tower: not even from the base's floor
        let within = one(1, 0, spot(1, 8.0, 270.0));
        w.strike(&within, 4, 50.0, t);
        w.strike(&out, 0, 50.0, t);
        (w.strike(&one(1, 0, by(1, 3, 9.0)), 3, 9999.0, t), w.strike(&within, 4, 50.0, t));
        assert!(w.fountain == [FOUNTAIN; 2] && !laid_open(&w.towers[1]), "one tower of each lane: still shut");
        w.strike(&one(1, 0, by(1, 1, 9.0)), 1, 9999.0, t);
        assert!(laid_open(&w.towers[1]) && !laid_open(&w.towers[0]));
        // from outside the base still not; from its floor it can
        w.strike(&one(1, 0, spot(1, 18.0, 270.0)), 4, 50.0, t);
        assert_eq!(w.fountain, [FOUNTAIN; 2]);
        for _ in 0..40 {
            assert!(w.won.is_none());
            w.strike(&within, 4, 50.0, t);
        }
        assert_eq!((w.fountain, w.won.map(|x| x.0)), ([FOUNTAIN, 0.0], Some(0)));
        // over: nothing more is hurt
        w.strike(&one(2, 1, by(0, 0, 9.0)), 0, 50.0, t);
        assert_eq!(w.towers[0], [1000.0, 1500.0, 1000.0, 1500.0]);
        // a custom match stays won; the casual one begins again
        w.step(&[], false, t + Duration::from_secs(99));
        assert!(w.won.is_some());
        w.step(&[], true, t + Duration::from_secs(99));
        assert!(w.won.is_none() && w.round == 1 && w.fountain == [FOUNTAIN; 2]);
    }

    /// What a side's tower does to whoever is near it, for so long.
    fn watched(w: &mut War, all: &mut Vec<One>, from: &mut u64, t: Instant, secs: f64, mut f: impl FnMut(&mut War, Instant)) -> Vec<(u32, f64)> {
        let mut got = Vec::new();
        for _ in 0..(secs * 10.0) as usize {
            *from += 100;
            let now = t + Duration::from_millis(*from);
            f(w, now);
            got.extend(w.step(all, false, now));
            got.extend(w.creeps(all, now));
        }
        got
    }

    #[test]
    fn a_tower_strikes_whoever_comes_near_harder_each_time_and_lets_them_go() {
        let (t, mut ms) = (Instant::now(), 0);
        let mut w = War::new(0, true);
        let mut all = vec![one(1, 0, by(1, 0, far() - 1.0)), one(2, 0, by(1, 0, far() + 1.5)), one(3, 1, by(1, 0, 5.0))];
        let got = watched(&mut w, &mut all, &mut ms, t, 8.0, |_, _| ());
        assert!(got.iter().all(|g| g.0 == 1) && (4..=6).contains(&got.len()), "only the enemy within its reach: {got:?}");
        assert!(got.windows(2).all(|g| g[1].1 >= g[0].1) && got[0].1 == HIT && (got.last().unwrap().1 - HIT * (1.0 + HEAT * (got.len() - 1) as f64 / 100.0)).abs() < 1e-6, "{got:?}");
        assert_eq!(w.after()[1], [1, 0, 0, 0]);
        // out of its reach: let go, and the next one begins as before
        (all[0].x, all[0].y) = by(1, 0, 40.0);
        watched(&mut w, &mut all, &mut ms, t, 2.0, |_, _| ());
        assert!(watched(&mut w, &mut all, &mut ms, t, 4.0, |_, _| ()).is_empty());
        (all[0].x, all[0].y) = by(1, 0, 6.0);
        let got = watched(&mut w, &mut all, &mut ms, t, 1.5, |_, _| ());
        assert_eq!(got.iter().map(|g| g.1).collect::<Vec<_>>(), [HIT]);
        // a tower that is down does nothing; and whoever falls near one is the other side's kill
        all[0].alive = false;
        watched(&mut w, &mut all, &mut ms, t, 0.2, |_, _| ());
        assert_eq!(w.score, [0, 1]);
        all[0].alive = true;
        w.towers[1][0] = 0.0;
        watched(&mut w, &mut all, &mut ms, t, 1.0, |_, _| ());
        assert!(watched(&mut w, &mut all, &mut ms, t, 5.0, |_, _| ()).is_empty());
    }

    #[test]
    fn a_tower_and_a_fountain_go_for_whoever_entered_first_shadows_and_creeps_too() {
        let (t, mut ms) = (Instant::now(), 0);
        let mut w = War::new(0, true);
        let mut all = vec![one(1, 0, by(1, 0, 60.0)), one(3, 1, by(1, 0, 4.0))];
        // the shadow comes first, then its player right up to the tower, then a creep: the shadow is struck, and nobody else
        let dark = |w: &mut War, r: f64| { let (x, y) = by(1, 0, r); w.darken(vec![(1, 2, 0, x, y)]) };
        watched(&mut w, &mut all, &mut ms, t, 0.2, |w, _| dark(w, 9.0));
        (all[0].x, all[0].y) = by(1, 0, 3.0);
        let c = w.creeps.put(0, by(1, 0, 8.0));
        let hold = |w: &mut War| w.creeps.hold(c, by(1, 0, 8.0));
        let got = watched(&mut w, &mut all, &mut ms, t, 4.0, |w, _| { dark(w, 9.0); hold(w) });
        assert!(got.iter().filter(|g| g.0 != 3).all(|g| g.0 == SHADE) && got.iter().any(|g| g.0 == SHADE) && w.after()[1][0] == SHADE, "{got:?}");
        assert_eq!(w.told()["ts"][0][3], json!([1, 2]));
        // it is gone: the player's turn, though they strike nobody; then they leave, and it is the creep's
        watched(&mut w, &mut all, &mut ms, t, 1.0, |w, _| { w.darken(Vec::new()); hold(w) });
        assert_eq!(w.after()[1][0], 1);
        (all[0].x, all[0].y) = by(1, 0, 60.0);
        watched(&mut w, &mut all, &mut ms, t, 1.0, |w, _| { w.darken(Vec::new()); hold(w) });
        assert_eq!(w.after()[1][0], c);
        // a titan that has strayed to it is struck like anybody else, by either side's, and it counts for nobody
        let lost = One { k: 1, side: 0, x: 0.0, y: 0.0, alive: true };
        w.titans.step(&[one(1, 0, (0.0, 0.0))], 1, t);
        let (x, y) = by(1, 2, 6.0);
        w.titans.take(&lost, crate::draft_titan::Told { seen: vec![(0, x, y, 0.0, "run".into(), 0.0, "chase".into(), 1.0, 0)], ..Default::default() }, 1, t);
        watched(&mut w, &mut all, &mut ms, t, 4.0, |_, _| ());
        let hp = w.titans.told(1, t)[0][0].as_f64().unwrap();
        assert!(hp < 99.0 && w.after()[1][2] == crate::draft_titan::FIRST && w.score == [0, 0], "{hp}");
        // in the base: a shadow on the stairs before its player
        let (x, y) = (AT[1].0, AT[1].1);
        watched(&mut w, &mut all, &mut ms, t, 0.2, |w, _| w.darken(vec![(1, 2, 0, x + 8.0, y)]));
        (all[0].x, all[0].y) = (x + 7.0, y);
        let got = watched(&mut w, &mut all, &mut ms, t, 3.0, |w, _| w.darken(vec![(1, 2, 0, x + 8.0, y)]));
        assert!(w.order[1][0] == SHADE && got.iter().any(|g| g.0 == SHADE) && got.iter().all(|g| g.0 != 1), "{got:?}");
    }

    #[test]
    fn the_power_goes_for_whoever_came_first() {
        let t = Instant::now();
        let at = |ms: u64| t + Duration::from_millis(ms);
        let mut w = War::new(0, true);
        let (mut a, b, own) = (one(1, 0, spot(1, 15.0, 239.0)), one(2, 0, spot(1, 9.0, 270.0)), one(3, 1, spot(1, 8.0, 250.0)));
        w.step(&[a.clone(), own.clone()], false, t);
        w.step(&[b.clone(), a.clone(), own.clone()], false, at(400));
        assert_eq!(w.order[1], [1, 2]);
        assert!(w.step(&[b.clone(), a.clone(), own.clone()], false, at(600)).is_empty());
        assert_eq!(w.step(&[b.clone(), a.clone(), own.clone()], false, at(1200)), [(1, BLOW)]);
        // out of the base: the next one's turn; and back again, at the end of the line
        (a.x, a.y) = spot(1, 25.0, 239.0);
        w.step(&[b.clone(), a.clone(), own.clone()], false, at(1300));
        (a.x, a.y) = spot(1, 15.0, 239.0);
        w.step(&[b.clone(), a.clone(), own.clone()], false, at(1400));
        assert_eq!(w.order[1], [2, 1]);
        w.step(&[b.clone(), a.clone(), own.clone()], false, at(2500));
        assert_eq!(w.step(&[b, a, own], false, at(3100)), [(2, BLOW)]);
        assert!(w.order[0].is_empty());
        // by the base but not on a stair isn't in it
        assert!(stair(1, spot(1, 15.0, 270.0).0, spot(1, 15.0, 270.0).1).is_none() && stair(1, spot(1, 15.0, 325.0).0, spot(1, 15.0, 325.0).1) == Some(1));
    }

    #[test]
    fn kills_deaths_and_assists() {
        let t = Instant::now();
        let mut w = War::new(0, true);
        let mut v = one(3, 1, (0.0, 0.0));
        let (a, b) = (one(1, 0, (0.0, 0.0)), one(2, 0, (0.0, 0.0)));
        w.hurt(1, 3, 5.0, t);
        w.hurt(2, 3, 5.0, t);
        w.hurt(1, 3, 5.0, t);
        v.alive = false;
        for _ in 0..3 {
            w.step(&[a.clone(), b.clone(), v.clone()], false, t);
        }
        let c = |w: &War, k: u32| w.counts.get(&k).map_or((0, 0, 0), |c| (c.kills, c.deaths, c.assists));
        assert_eq!((c(&w, 1), c(&w, 2), c(&w, 3), w.score), ((1, 0, 0), (0, 0, 1), (0, 1, 0), [1, 0]));
        // long after the last blow nobody had a part in it: a death, and no kill for the other side (the owner, 14 Dec 2026)
        v.alive = true;
        w.step(std::slice::from_ref(&v), false, t);
        w.hurt(2, 3, 5.0, t);
        v.alive = false;
        w.step(&[a.clone(), b, v.clone()], false, t + Duration::from_secs(30));
        assert_eq!((c(&w, 2).0, c(&w, 3).1, w.score), (0, 2, [1, 0]));
        // whoever struck them and then came to their side: nobody's kill
        let (u, a) = (t + Duration::from_secs(40), One { side: 1, ..a });
        v.alive = true;
        w.step(&[a.clone(), v.clone()], false, u);
        w.hurt(1, 3, 5.0, u);
        v.alive = false;
        w.step(&[a, v], false, u);
        assert_eq!((c(&w, 1), c(&w, 3).1, w.score), ((1, 0, 0), 3, [1, 0]));
    }

    #[test]
    fn a_beaten_titan_is_nobodys_kill() {
        let t = Instant::now();
        let mut w = War::new(0, true);
        w.beat(&one(1, 0, (28.0, 30.0)), 1, 1, t);
        assert_eq!((w.counts[&1].kills, w.score), (0, [0, 0]));
        // the practice enemy still is one
        w.beat(&one(1, 0, (28.0, 30.0)), 2, 1, t);
        assert_eq!((w.counts[&1].kills, w.score), (1, [1, 0]));
    }

    #[test]
    fn a_titans_alone_is_a_death_and_nobodys_kill() {
        let t = Instant::now();
        let all = |alive: bool| [one(1, 0, (28.0, 30.0)), One { alive, ..one(2, 1, (28.0, 28.0)) }];
        let mut w = War::new(0, true);
        // nobody but a titan
        w.step(&all(false), false, t);
        assert_eq!((w.counts[&2].deaths, w.score), (1, [0, 0]));
        // an enemy's blow six seconds before: too long ago; four seconds before: theirs
        for (n, (ago, score, kills)) in [(6, 0, 0), (4, 1, 1)].into_iter().enumerate() {
            let t = t + Duration::from_secs(20 * (n as u64 + 1));
            w.step(&all(true), false, t);
            w.hurt(1, 2, 5.0, t);
            w.step(&all(false), false, t + Duration::from_secs(ago));
            assert_eq!((w.counts[&2].deaths, w.score, w.counts[&1].kills), (2 + n as u32, [score, 0], kills));
        }
    }
}
