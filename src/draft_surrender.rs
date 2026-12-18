//! Vault War's surrender (the owner, 13 Dec 2026): "Add an option to surrender the match. And thats the only way to exit the match or back to the lobby. Add a poll if a team composes of more than 1.
//! When 1 surrender, the game ends. If 1 out of 2 in the team votes surrender, the game ends. If 2 of the 3 in the team vote surrender, the game ends. If 2 of the 5 vote surrender but the 3 declined,
//! the game continues and the surrender button appears again after 5 mins."
//!
//! (The owner, 18 Dec 2026, "Mechanics: 5": with four or five on a side nobody gives up in the first five minutes, until the ninth all of them must want it, and after that all but one. Smaller sides as before.)
//!
//! So: half of a small side is enough. Whoever asks has voted for it; the others have half a minute, and whoever says nothing has said no. Each `War` (src/draft_war.rs) has one `Polls`; the page shows it:
//! static/draft-surrender.js.

use serde_json::{json, Value};
use std::time::{Duration, Instant};

/// How long a side has to vote, and how long after a vote that failed it can't ask again.
pub const VOTE: Duration = Duration::from_secs(30);
pub const AGAIN: Duration = Duration::from_secs(300);

#[derive(Debug, Clone)]
struct Poll {
    by: u32,
    at: Instant,
    yes: Vec<u32>,
    no: Vec<u32>,
}

/// Both sides' votes.
#[derive(Debug, Default)]
pub struct Polls {
    open: [Option<Poll>; 2],
    /// When each side may ask again.
    next: [Option<Instant>; 2],
    /// How many votes of each side have failed, so that each page can say so once.
    failed: [u32; 2],
    /// How long the battle has gone on (src/draft_live.rs says it).
    pub secs: u64,
}

/// A big side: from how many on; it may ask from this second of the battle on, and until that one everybody must want it.
const BIG: usize = 4;
fn from() -> u64 {
    (crate::draft_tune::within("rule.surfrom", 5.0, 0.0, 600.0) * 60.0) as u64
}
fn all_until() -> u64 {
    (crate::draft_tune::within("rule.surall", 9.0, 0.0, 600.0) * 60.0) as u64
}
/// How many of `n` must want it, so many seconds into the battle.
pub fn need(n: usize, secs: u64) -> usize {
    match n {
        0..BIG => n.div_ceil(2).max(1),
        _ if secs < all_until() => n,
        _ => n - 1,
    }
}

impl Polls {
    /// `me`, of those in `team`, wants their side to give up. True if that is enough at once.
    pub fn ask(&mut self, side: u8, me: u32, team: &[u32], now: Instant) -> bool {
        let s = usize::from(side.min(1));
        if !team.contains(&me) || self.next[s].is_some_and(|t| now < t) || (team.len() >= BIG && self.secs < from()) {
            return false;
        }
        if self.open[s].is_some() {
            return self.vote(side, me, true, team, now);
        }
        self.open[s] = Some(Poll { by: me, at: now, yes: vec![me], no: Vec::new() });
        self.step(side, team, now)
    }
    /// `me` votes, once. True if their side gives up.
    pub fn vote(&mut self, side: u8, me: u32, yes: bool, team: &[u32], now: Instant) -> bool {
        let Some(p) = self.open[usize::from(side.min(1))].as_mut().filter(|p| team.contains(&me) && !p.yes.contains(&me) && !p.no.contains(&me)) else { return false };
        if yes { p.yes.push(me) } else { p.no.push(me) }
        self.step(side, team, now)
    }
    /// A moment goes by, with those who are in the side now. True if it gives up.
    pub fn step(&mut self, side: u8, team: &[u32], now: Instant) -> bool {
        let s = usize::from(side.min(1));
        let Some(p) = self.open[s].as_mut() else { return false };
        p.yes.retain(|k| team.contains(k));
        p.no.retain(|k| team.contains(k));
        let (n, over) = (need(team.len(), self.secs), now.saturating_duration_since(p.at) >= VOTE);
        if p.yes.len() >= n {
            self.open[s] = None;
            return true;
        }
        if over || team.len() - p.no.len() < n {
            self.open[s] = None;
            self.next[s] = Some(now + AGAIN);
            self.failed[s] = self.failed[s].wrapping_add(1);
        }
        false
    }
    /// What the pages of `side` are told.
    pub fn told(&self, side: u8, team: &[u32], now: Instant) -> Value {
        let s = usize::from(side.min(1));
        let secs = |d: Duration| d.as_millis().div_ceil(1000) as u64;
        json!({
            "n": team.len(), "need": need(team.len(), self.secs), "wait": self.next[s].map_or(0, |t| secs(t.saturating_duration_since(now))).max(if team.len() >= BIG { from().saturating_sub(self.secs) } else { 0 }), "failed": self.failed[s],
            "poll": self.open[s].as_ref().map(|p| json!({ "by": p.by, "yes": p.yes, "no": p.no, "left": secs(VOTE.saturating_sub(now.saturating_duration_since(p.at))) }))
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn half_of_a_small_side_is_enough_and_a_big_one_must_mean_it() {
        assert_eq!([0, 400, 600].map(|s| (1..=5).map(|n| need(n, s)).collect::<Vec<_>>()), [[1, 1, 2, 4, 5], [1, 1, 2, 4, 5], [1, 1, 2, 3, 4]]);
        let t = Instant::now();
        // alone, and one of two: over at once
        assert!(Polls::default().ask(0, 1, &[1], t));
        assert!(Polls::default().ask(1, 2, &[1, 2], t));
        // two of three
        let mut p = Polls::default();
        assert!(!p.ask(0, 1, &[1, 2, 3], t) && !p.vote(0, 2, false, &[1, 2, 3], t) && p.vote(0, 3, true, &[1, 2, 3], t));
        // five: not at all at first, then all of them, then four
        let five = [1, 2, 3, 4, 5];
        let mut p = Polls { secs: 299, ..Default::default() };
        assert!(!p.ask(0, 1, &five, t) && p.told(0, &five, t)["poll"].is_null() && p.told(0, &five, t)["wait"] == 1);
        p.secs = 300;
        assert!(!p.ask(0, 1, &five, t) && [2, 3, 4].iter().all(|k| !p.vote(0, *k, true, &five, t)) && p.vote(0, 5, true, &five, t));
        let mut p = Polls { secs: 540, ..Default::default() };
        assert!(!p.ask(0, 1, &five, t) && !p.vote(0, 2, true, &five, t) && !p.vote(0, 4, true, &five, t) && p.vote(0, 5, true, &five, t));
    }

    #[test]
    fn two_of_five_go_on_and_may_ask_again_in_five_minutes() {
        let (t, five) = (Instant::now(), [1, 2, 3, 4, 5]);
        let at = |s: u64| t + Duration::from_secs(s);
        let mut p = Polls { secs: 600, ..Default::default() };
        assert!(!p.ask(0, 1, &five, t) && !p.vote(0, 2, true, &five, t));
        // nobody votes twice, nor for another side, nor who isn't in it
        assert!(!p.vote(0, 2, true, &five, t) && !p.vote(0, 1, false, &five, t) && !p.vote(0, 9, true, &five, t) && !p.vote(1, 3, true, &five, t));
        for k in [3, 4, 5] {
            assert!(!p.vote(0, k, false, &five, t));
        }
        let v = p.told(0, &five, at(1));
        assert_eq!((v["poll"].clone(), v["wait"].as_u64(), v["failed"].as_u64()), (Value::Null, Some(299), Some(1)));
        // not before five minutes are over; the other side may
        assert!(!p.ask(0, 1, &five, at(299)) && p.told(0, &five, at(299))["poll"].is_null());
        assert!(p.ask(1, 6, &[6], at(299)));
        assert!(!p.ask(0, 3, &five, at(300)) && p.told(0, &five, at(300))["poll"]["by"] == 3);
        // whoever says nothing has said no
        assert!(!p.step(0, &five, at(329)) && !p.told(0, &five, at(329))["poll"].is_null());
        assert!(!p.step(0, &five, at(330)) && p.told(0, &five, at(330))["poll"].is_null());
    }

    #[test]
    fn those_who_leave_no_longer_count() {
        let t = Instant::now();
        let mut p = Polls::default();
        assert!(!p.ask(0, 1, &[1, 2, 3], t));
        // one of the three is gone: one of two is enough
        assert!(p.step(0, &[1, 2], t));
    }
}
