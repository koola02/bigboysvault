//! The jungle's titans, the same for everybody in a battle (the owner, 13 Dec 2026: "XP given by the titan to the
//! player is determined by the last hit. Not everyone or all team can get XP. Only the last hitter"). Each has one health
//! for all, kept here, so there is one last blow and one who gets the XP.
//!
//! Where it is and what it does is worked out in one of the players' games, its `lead` (the one it is after), and told to
//! the others, whose games show the same. Whoever stuns or pulls it takes it over, and it changes hands when it turns to
//! somebody else. A beaten one is back when the battle's clock passes the next ten minutes at which it is there (`here`; static/draft-titans.js).

use crate::draft_war::One;
use serde_json::{json, Value};
use std::collections::VecDeque;
use std::time::{Duration, Instant};

pub const MANY: usize = 4;
/// Ten minutes: a beaten titan is back at the next of them.
const MARK: u64 = 600;
fn mark() -> u64 {
    (crate::draft_tune::within("titan.mark", MARK as f64 / 60.0, 0.5, 600.0) * 60.0) as u64
}
/// Is the `n`-th of them there in the `mark`-th ten minutes of a battle (the owner, 14 Dec 2026: "At the start of a match, only two titans would appear ... On 10 min mark the other two only will appear - tall titan and long haired
/// titan ... On 20 min mark, all 4 titan appear")? The same in static/draft-titans.js.
fn here(n: usize, mark: u64) -> bool {
    mark >= 2 || (mark < 1) == (n < 2)
}
/// Nothing heard of it for so long: somebody else's game takes it over.
const SILENT: Duration = Duration::from_millis(2200);
/// Taken over by a stun or a pull: for so long nobody else can, but by doing the same.
const HELD: Duration = Duration::from_millis(1500);
/// Its lead is farther from it than this and somebody else is nearer by that: it is theirs.
const FAR: f64 = 45.0;
const NEARER: f64 = 15.0;

/// A blow on one: which, how much of its hundred, how hard it was thrown, for how long it is slowed, which way it is pushed.
pub type Blow = (u8, f64, f64, f64, f64, f64);
/// Where one is and what it does: which, x, y, the way it faces, its move, how far into it, what it is at, how fast it goes, whom it holds (0: nobody).
pub type Seen = (u8, f64, f64, f64, String, f64, String, f64, u32);

struct Titan {
    hp: f64,
    /// Beaten in this ten minutes of the battle.
    fell: Option<u64>,
    /// It isn't its time: it isn't there, and nobody has beaten it.
    gone: bool,
    /// The ten minutes of the battle it came in: where its home is goes by it.
    born: u64,
    lead: u32,
    held: Option<(u32, Instant)>,
    seen: Option<Seen>,
    heard: Instant,
    /// The last blows, for its lead's game: their number, whose, and the blow.
    blows: VecDeque<(u32, u32, Blow)>,
    last: u32,
}

pub struct Titans {
    of: [Titan; MANY],
}

impl Titan {
    fn up(&self) -> bool {
        self.fell.is_none() && !self.gone
    }
}

fn one(now: Instant) -> Titan {
    Titan { hp: 100.0, fell: None, gone: false, born: 0, lead: 0, held: None, seen: None, heard: now, blows: VecDeque::new(), last: 0 }
}

/// What a game says about them, all of it.
#[derive(Default)]
pub struct Told {
    pub blows: Vec<Blow>,
    pub seen: Vec<Seen>,
    /// Those this player stuns or pulls.
    pub claims: Vec<u8>,
    /// Those that turn to somebody else: which, to whom.
    pub gives: Vec<(u8, u32)>,
}

impl Titans {
    pub fn new(now: Instant) -> Titans {
        Titans { of: std::array::from_fn(|n| Titan { gone: !here(n, 0), ..one(now) }) }
    }

    /// `me` has told this; `secs`: how long the battle has gone on. Gives back how many this player has beaten: whose blow was the last.
    pub fn take(&mut self, me: &One, told: Told, secs: u64, now: Instant) -> u32 {
        for n in told.claims {
            if let Some(t) = self.of.get_mut(usize::from(n)) {
                if t.held.is_none_or(|h| h.0 == me.k || now >= h.1) {
                    t.lead = me.k;
                    t.held = Some((me.k, now + HELD));
                    t.heard = now;
                }
            }
        }
        for s in told.seen {
            if let Some(t) = self.of.get_mut(usize::from(s.0)).filter(|t| t.lead == me.k && t.up()) {
                t.heard = now;
                t.seen = Some(s);
            }
        }
        for (n, k) in told.gives {
            if let Some(t) = self.of.get_mut(usize::from(n)).filter(|t| t.lead == me.k && t.held.is_none_or(|h| now >= h.1)) {
                t.lead = k;
                t.heard = now;
            }
        }
        let mut beaten = 0;
        for b in told.blows {
            let Some(t) = self.of.get_mut(usize::from(b.0)).filter(|t| t.up()) else { continue };
            t.hp = (t.hp - b.1).max(0.0);
            t.last = t.last.wrapping_add(1);
            t.blows.push_back((t.last, me.k, b));
            while t.blows.len() > 10 {
                t.blows.pop_front();
            }
            if t.hp <= 0.0 {
                t.fell = Some(secs / mark());
                beaten += 1;
            }
        }
        beaten
    }

    /// A moment goes by, with everybody who is in the battle. (They never get better by themselves: the owner, 13 Dec 2026, "Titans should not heal".)
    pub fn step(&mut self, all: &[One], secs: u64, now: Instant) {
        let at = secs / mark();
        for (n, t) in self.of.iter_mut().enumerate() {
            if !here(n, at) {
                // (its time is over: whoever still stands goes by itself, which is no kill and gives nobody anything)
                if !t.gone {
                    *t = Titan { last: t.last, lead: t.lead, born: t.born, gone: true, ..one(now) };
                }
            } else if t.gone || t.fell.is_some_and(|f| at > f) {
                *t = Titan { last: t.last, lead: t.lead, born: at, ..one(now) };
            }
            let mode = t.seen.as_ref().map_or("", |s| s.6.as_str());
            let place = t.seen.as_ref().map(|s| (s.1, s.2));
            let far = |o: &One| place.map_or(0.0, |p| (o.x - p.0).hypot(o.y - p.1));
            let nearest = |but: u32| all.iter().filter(|o| o.alive && o.k != but).min_by(|a, b| far(a).total_cmp(&far(b)));
            match all.iter().find(|o| o.k == t.lead) {
                // gone, or not heard of: whoever is nearest
                None => t.lead = nearest(t.lead).or(all.first()).map_or(0, |o| o.k),
                Some(_) if now.saturating_duration_since(t.heard) > SILENT && all.len() > 1 => {
                    if let Some(o) = nearest(t.lead) {
                        t.lead = o.k;
                        t.heard = now;
                    }
                }
                // (never out of somebody's hands while it holds them)
                Some(l) if mode != "devour" && t.held.is_none_or(|h| now >= h.1) => {
                    if let Some(o) = nearest(l.k).filter(|o| (!l.alive && far(o) < FAR) || (far(l) > FAR && far(o) < far(l) - NEARER)) {
                        t.lead = o.k;
                        t.heard = now;
                    }
                }
                Some(_) => {}
            }
        }
    }

    /// For the page of `me`: of each its health, whether it is beaten (1) or it isn't its time (2), whose game leads it, where it is and what it does and how long ago that was (ms); for its lead, the last blows of the others; the number of the last blow; and in which ten minutes it came.
    pub fn told(&self, me: u32, now: Instant) -> Value {
        json!(self
            .of
            .iter()
            .map(|t| {
                let blows: Vec<Value> = t.blows.iter().filter(|b| t.lead == me && b.1 != me).map(|(i, k, b)| json!([i, k, b.2, b.3, b.4, b.5])).collect();
                json!([(t.hp * 10.0).round() / 10.0, if t.gone { 2 } else { u8::from(t.fell.is_some()) }, t.lead, t.seen, now.saturating_duration_since(t.heard).as_millis() as u64, blows, t.last, t.born])
            })
            .collect::<Vec<_>>())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn p(k: u32, x: f64) -> One {
        One { k, side: 0, x, y: 0.0, alive: true }
    }
    fn hit(d: f64) -> Told {
        Told { blows: vec![(0, d, 10.0, 0.0, 0.0, 0.0)], ..Told::default() }
    }
    fn at(x: f64, mode: &str) -> Told {
        Told { seen: vec![(0, x, 0.0, 0.0, "run".into(), 0.0, mode.into(), 1.0, 0)], ..Told::default() }
    }

    #[test]
    fn only_the_last_blow_counts_and_a_beaten_one_is_back_when_it_is_its_time_again() {
        let now = Instant::now();
        let (mut t, a, b) = (Titans::new(now), p(1, 0.0), p(2, 5.0));
        t.step(&[a, b], 10, now);
        assert_eq!(t.take(&a, hit(60.0), 10, now), 0);
        assert_eq!(t.take(&a, hit(39.0), 10, now), 0);
        // Ana has done nearly all of it; Ben's is the last blow, and after it there is nothing left to beat
        assert_eq!(t.take(&b, hit(1.5), 10, now), 1);
        assert_eq!(t.take(&a, hit(60.0), 10, now), 0);
        t.step(&[a, b], 599, now);
        assert_eq!(t.told(1, now)[0][1], 1);
        // at ten minutes it isn't its time; at twenty it is back, whole
        t.step(&[a, b], 600, now);
        assert_eq!(t.told(1, now)[0][1], 2);
        t.step(&[a, b], 1200, now);
        assert_eq!((t.told(1, now)[0][0].as_f64(), t.told(1, now)[0][1].as_i64(), t.told(1, now)[0][7].as_u64()), (Some(100.0), Some(0), Some(2)));
    }

    #[test]
    fn two_at_the_start_the_other_two_at_ten_minutes_and_all_from_twenty_on() {
        let now = Instant::now();
        let (mut t, a) = (Titans::new(now), p(1, 0.0));
        let down = |t: &Titans| (0..MANY).map(|n| t.told(1, now)[n][1].as_i64().unwrap()).collect::<Vec<_>>();
        assert_eq!(down(&t), [0, 0, 2, 2]);
        t.step(&[a], 599, now);
        assert_eq!(down(&t), [0, 0, 2, 2]);
        // one of them hurt and still there: it goes, and a blow on it then beats nobody
        assert_eq!(t.take(&a, hit(90.0), 599, now), 0);
        t.step(&[a], 600, now);
        assert_eq!(down(&t), [2, 2, 0, 0]);
        assert_eq!(t.take(&a, hit(90.0), 601, now), 0);
        // the long-haired one is beaten now, the tall one only hurt: at twenty minutes all four are there, and that one isn't healed
        let on = |n: u8, d: f64| Told { blows: vec![(n, d, 10.0, 0.0, 0.0, 0.0)], ..Told::default() };
        assert_eq!((t.take(&a, on(2, 100.0), 700, now), t.take(&a, on(3, 40.0), 700, now)), (1, 0));
        t.step(&[a], 1199, now);
        assert_eq!(down(&t), [2, 2, 1, 0]);
        t.step(&[a], 1200, now);
        assert_eq!(down(&t), [0, 0, 0, 0]);
        assert_eq!((t.of[0].hp, t.of[2].hp, t.of[3].hp), (100.0, 100.0, 60.0));
        // and from then on a beaten one is back at the next ten minutes
        assert_eq!(t.take(&a, on(1, 100.0), 1300, now), 1);
        t.step(&[a], 1799, now);
        assert_eq!(down(&t), [0, 1, 0, 0]);
        t.step(&[a], 1800, now);
        assert_eq!(down(&t), [0, 0, 0, 0]);
    }

    #[test]
    fn one_game_leads_it_and_hands_it_on() {
        let now = Instant::now();
        let s = |ms: u64| now + Duration::from_millis(ms);
        let (mut t, a, b) = (Titans::new(now), p(1, 0.0), p(2, 60.0));
        let lead = |t: &Titans| t.of[0].lead;
        t.step(&[a, b], 1, now);
        assert_eq!(lead(&t), 1);
        // what another says of it is not taken
        t.take(&b, at(30.0, "chase"), 1, now);
        assert!(t.of[0].seen.is_none());
        // it goes off to where Ben is, far from Ana: his; but not while it holds her
        t.take(&a, at(58.0, "devour"), 1, now);
        t.step(&[a, b], 1, now);
        assert_eq!(lead(&t), 1);
        t.take(&a, at(58.0, "chase"), 1, now);
        t.step(&[a, b], 1, now);
        assert_eq!(lead(&t), 2);
        // Ana pulls it: hers at once, and Ben can't take it back for a moment
        t.take(&a, Told { claims: vec![0], ..Told::default() }, 1, now);
        assert_eq!(lead(&t), 1);
        t.take(&b, Told { claims: vec![0], ..Told::default() }, 1, s(500));
        assert_eq!(lead(&t), 1);
        // it turns to Ben by itself; then nothing is heard from him
        t.take(&a, Told { gives: vec![(0, 2)], ..Told::default() }, 1, s(1600));
        assert_eq!(lead(&t), 2);
        t.step(&[a, b], 1, s(5000));
        assert_eq!(lead(&t), 1);
        // and whoever leaves has none
        t.step(&[b], 1, s(5000));
        assert_eq!(lead(&t), 2);
    }

    #[test]
    fn its_lead_hears_the_others_blows_and_it_never_heals() {
        let now = Instant::now();
        let (mut t, a, b) = (Titans::new(now), p(1, 0.0), p(2, 5.0));
        t.step(&[a, b], 1, now);
        t.take(&b, hit(40.0), 1, now);
        t.take(&a, hit(10.0), 1, now);
        assert_eq!(t.told(1, now)[0][5].as_array().map(Vec::len), Some(1));
        assert_eq!(t.told(2, now)[0][5].as_array().map(Vec::len), Some(0));
        for (mode, s) in [("home", 1), ("calm", 60), ("calm", 300)] {
            t.take(&a, at(1.0, mode), s, now + Duration::from_secs(s));
            t.step(&[a, b], s, now + Duration::from_secs(s));
            assert_eq!(t.of[0].hp, 50.0);
        }
    }
}
