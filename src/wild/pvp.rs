//! Trainer battles, 3 against 3 (release 10h, the owner's PvP brief of 21 Nov 2026).
//!
//! Two trainers who stood next to each other and said yes each choose 3 Pokémon in private (the first leads); the other
//! sees each one only when it is sent out. Every turn both choose (a move, one of their 2 switches, or surrender); the
//! battle engine (`super::engine::run_turn`) plays the turn by priority and Speed. A Pokémon that faints is replaced by
//! the next one at once (that doesn't count as a switch). No items. The trainer whose three all faint loses. Each choice
//! has a time limit: a trainer who doesn't choose in time (gone, or not back after reloading) loses.
//!
//! The battle uses copies of the Pokémon at full health (the owner's battle is "at full HP; damage doesn't carry
//! over"), named with their trainer ("Hayme's Pikachu") so every line reads right for both. All of it is decided here
//! and kept in `wild_pvp` (one row a battle); the web layer only checks who is asking.

use super::engine::{self, Field, Foe, Side};
use super::{abilities, mv, Mon, Rng, Save};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

/// Seconds to choose a team, and to choose each turn.
pub const PICK_SECS: i64 = 90;
pub const TURN_SECS: i64 = 60;
/// Voluntary switches each trainer may make in one battle.
pub const MAX_SWITCHES: u32 = 2;
/// Battles between the same two trainers that give rewards in one day (Manila).
pub const REWARDED_A_DAY: i64 = 3;

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum Choice {
    Move { slot: usize },
    Switch { to: usize },
    Surrender,
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
pub struct Pvp {
    /// The two trainers (member ids) and their names; index 0 asked, index 1 said yes.
    pub ids: [i64; 2],
    pub names: [String; 2],
    /// "team" (choosing), "battle", "done".
    pub phase: String,
    pub team: [Vec<Mon>; 2],
    pub active: [usize; 2],
    pub sides: [Side; 2],
    pub field: Field,
    pub switches: [u32; 2],
    pub choice: [Option<Choice>; 2],
    pub turn: u32,
    pub deadline: i64,
    pub created: i64,
    pub started: i64,
    pub ended: i64,
    /// What happened, turn by turn, as side 0 sees it ("me" is side 0).
    pub log: Vec<(u32, Vec<Value>)>,
    /// Which of each side's Pokémon the other has seen.
    pub seen: [Vec<usize>; 2],
    /// 0 or 1; None for no winner (both ran out of time, or both fell together).
    pub winner: Option<usize>,
    pub reason: String,
    /// Knock-outs: (by side, its Pokémon's id, the fainted one's level).
    pub kos: Vec<(usize, u64, u32)>,
    pub rewarded: bool,
    /// Rewards were really given (the daily limit between two trainers counts these).
    #[serde(default)]
    pub paid: bool,
    /// What each side got, for the results screen.
    pub rewards: [Vec<String>; 2],
    /// Each side closed its results screen.
    pub closed: [bool; 2],
}

impl Pvp {
    pub fn new(ids: [i64; 2], names: [String; 2], now: i64) -> Pvp {
        Pvp { ids, names, phase: "team".into(), created: now, deadline: now + PICK_SECS, ..Default::default() }
    }
    pub fn side_of(&self, member: i64) -> Option<usize> {
        self.ids.iter().position(|x| *x == member)
    }
    fn left(&self, s: usize) -> usize {
        self.team[s].iter().filter(|m| m.hp > 0).count()
    }

    /// A trainer chooses their three (in order: the first leads). Copies at full health go into the battle.
    pub fn choose_team(&mut self, s: usize, save: &Save, ids: &[u64], now: i64) -> Result<Vec<Value>, String> {
        if self.phase != "team" {
            return Err("The teams are already chosen.".into());
        }
        if !self.team[s].is_empty() {
            return Err("You already chose your team.".into());
        }
        if ids.len() != 3 || ids.iter().enumerate().any(|(i, a)| ids[..i].contains(a)) {
            return Err("Choose exactly 3 different Pokémon.".into());
        }
        let mut team = vec![];
        for id in ids {
            if !save.party.contains(id) {
                return Err("Choose Pokémon from your team.".into());
            }
            let m = save.mon(*id).ok_or("Choose Pokémon from your team.")?;
            if m.away {
                return Err(format!("{} is at the Training Center.", m.data().name));
            }
            let mut c = m.clone();
            c.heal();
            c.tag = self.names[s].clone();
            team.push(c);
        }
        self.team[s] = team;
        let mut ev = vec![];
        if !self.team[0].is_empty() && !self.team[1].is_empty() {
            self.phase = "battle".into();
            self.turn = 1;
            self.started = now;
            self.deadline = now + TURN_SECS;
            self.seen = [vec![0], vec![0]];
            ev.push(json!({ "t": "text", "text": format!("{} and {} are ready. Battle!", self.names[0], self.names[1]) }));
            for side in 0..2 {
                let m = &self.team[side][0];
                ev.push(json!({ "t": "send", "side": if side == 0 { "me" } else { "foe" }, "index": 0, "text": format!("{} sent out {}!", self.names[side], m.data().name) }));
            }
            // Abilities that act on entering (Intimidate, the weather ones).
            for side in 0..2 {
                let (me, other) = (self.team[side][0].clone(), self.team[1 - side][0].clone());
                let mut e = vec![];
                abilities::on_enter(&me, side == 0, &other, &mut self.sides[1 - side], &mut self.field, Foe::Trainer, &mut e);
                ev.extend(e);
            }
            self.log.push((0, ev.clone()));
        }
        Ok(ev)
    }

    /// A trainer's choice for this turn. When both have chosen, the turn is played.
    pub fn act(&mut self, s: usize, choice: Choice, turn: u32, now: i64, rng: &mut Rng) -> Result<(), String> {
        if self.phase != "battle" {
            return Err(if self.phase == "team" { "Choose your team first.".into() } else { "The battle is over.".into() });
        }
        if turn != self.turn {
            return Err("That turn has already been played.".into());
        }
        if self.choice[s].is_some() {
            return Err("You already chose. Waiting for the other trainer.".into());
        }
        let me = &self.team[s][self.active[s]];
        match &choice {
            Choice::Move { slot } => {
                if me.moves.iter().any(|x| x.1 > 0) && me.moves.get(*slot).map_or(true, |x| x.1 == 0) {
                    return Err("There's no PP left for that move.".into());
                }
            }
            Choice::Switch { to } => {
                if self.switches[s] >= MAX_SWITCHES {
                    return Err("You've used both of your switches.".into());
                }
                let m = self.team[s].get(*to).ok_or("Choose one of your three.")?;
                if *to == self.active[s] {
                    return Err("It's already out.".into());
                }
                if m.hp == 0 {
                    return Err(format!("{} has fainted.", m.data().name));
                }
            }
            Choice::Surrender => {}
        }
        self.choice[s] = Some(choice);
        if self.choice[0].is_some() && self.choice[1].is_some() {
            self.play(now, rng);
        }
        Ok(())
    }

    /// Time ran out: whoever hasn't chosen loses (both: nobody wins).
    pub fn check_time(&mut self, now: i64) -> bool {
        if self.phase == "done" || now <= self.deadline {
            return false;
        }
        let missing: Vec<usize> = (0..2).filter(|s| if self.phase == "team" { self.team[*s].is_empty() } else { self.choice[*s].is_none() }).collect();
        match missing.as_slice() {
            [one] => {
                let reason = if self.phase == "team" { "didn't choose a team in time" } else { "didn't choose in time" };
                self.finish(Some(1 - one), format!("{} {reason}.", self.names[*one]), now);
            }
            _ => self.finish(None, "Neither trainer chose in time.".into(), now),
        }
        true
    }

    fn finish(&mut self, winner: Option<usize>, reason: String, now: i64) {
        self.phase = "done".into();
        self.winner = winner;
        self.reason = reason.clone();
        self.ended = now;
        let text = match winner {
            Some(w) => format!("{} won the battle!", self.names[w]),
            None => "The battle ended with no winner.".into(),
        };
        self.log.push((self.turn, vec![json!({ "t": "end", "winner": winner.map(|w| if w == 0 { "me" } else { "foe" }), "text": text, "reason": reason })]));
    }

    /// Both have chosen: surrender ends it; switches happen first; then the moves, by the battle engine.
    fn play(&mut self, now: i64, rng: &mut Rng) {
        let mut ev = vec![];
        let choices = [self.choice[0].clone(), self.choice[1].clone()];
        self.choice = [None, None];
        let gave_up: Vec<usize> = (0..2).filter(|s| choices[*s] == Some(Choice::Surrender)).collect();
        if !gave_up.is_empty() {
            let s = gave_up[0];
            ev.push(json!({ "t": "text", "text": format!("{} surrendered.", self.names[s]) }));
            self.log.push((self.turn, ev));
            let winner = if gave_up.len() == 2 { None } else { Some(1 - s) };
            self.finish(winner, format!("{} surrendered.", self.names[s]), now);
            return;
        }
        for s in 0..2 {
            if let Some(Choice::Switch { to }) = choices[s] {
                let out = self.team[s][self.active[s]].data().name.clone();
                self.active[s] = to;
                self.sides[s] = Side::default();
                self.switches[s] += 1;
                if !self.seen[s].contains(&to) {
                    self.seen[s].push(to);
                }
                let name = self.team[s][to].data().name.clone();
                ev.push(json!({ "t": "send", "side": if s == 0 { "me" } else { "foe" }, "index": to, "switch": true, "text": format!("{} withdrew {out}! Go! {name}!", self.names[s]) }));
                engine::on_entry(&mut self.team[s][to], &mut self.sides[s], &mut self.field, s, s == 0, Foe::Trainer, &mut ev);
                let (me, other) = (self.team[s][to].clone(), self.team[1 - s][self.active[1 - s]].clone());
                abilities::on_enter(&me, s == 0, &other, &mut self.sides[1 - s], &mut self.field, Foe::Trainer, &mut ev);
            }
        }
        // The moves (with their PP used from the battle copies).
        let mut moves: [Option<String>; 2] = [None, None];
        for s in 0..2 {
            if let Some(Choice::Move { slot }) = choices[s] {
                let m = &mut self.team[s][self.active[s]];
                moves[s] = Some(if m.moves.iter().all(|x| x.1 == 0) {
                    "struggle".to_string()
                } else {
                    let x = &mut m.moves[slot];
                    x.1 -= 1;
                    x.0.clone()
                });
            }
        }
        let (a0, a1) = (self.active[0], self.active[1]);
        {
            let [t0, t1] = &mut self.team;
            let [s0, s1] = &mut self.sides;
            engine::run_turn(&mut t0[a0], s0, moves[0].as_deref(), &mut t1[a1], s1, moves[1].as_deref(), &mut self.field, Foe::Trainer, rng, &mut ev);
        }
        // Roar or Whirlwind: another of that trainer's Pokémon is dragged out (when there is one).
        for s in 0..2 {
            if !std::mem::take(&mut self.sides[s].forced_out) || self.team[s][self.active[s]].hp == 0 {
                continue;
            }
            let others: Vec<usize> = (0..self.team[s].len()).filter(|i| *i != self.active[s] && self.team[s][*i].hp > 0).collect();
            if others.is_empty() {
                ev.push(json!({ "t": "text", "text": "But it failed!" }));
                continue;
            }
            let to = others[rng.below(others.len() as u32) as usize];
            self.active[s] = to;
            self.sides[s] = Side::default();
            if !self.seen[s].contains(&to) {
                self.seen[s].push(to);
            }
            let name = self.team[s][to].data().name.clone();
            ev.push(json!({ "t": "send", "side": if s == 0 { "me" } else { "foe" }, "index": to, "switch": true, "text": format!("{name} was dragged out!") }));
            engine::on_entry(&mut self.team[s][to], &mut self.sides[s], &mut self.field, s, s == 0, Foe::Trainer, &mut ev);
            let (me, other) = (self.team[s][to].clone(), self.team[1 - s][self.active[1 - s]].clone());
            abilities::on_enter(&me, s == 0, &other, &mut self.sides[1 - s], &mut self.field, Foe::Trainer, &mut ev);
        }
        // Knock-outs, and the next Pokémon out at once.
        for s in 0..2 {
            let a = self.active[s];
            if self.team[s][a].hp == 0 {
                let fainted = &self.team[s][a];
                ev.push(json!({ "t": "faint", "side": if s == 0 { "me" } else { "foe" }, "text": format!("{}'s {} fainted!", self.names[s], fainted.data().name) }));
                let by = &self.team[1 - s][self.active[1 - s]];
                self.kos.push((1 - s, by.id, fainted.level));
            }
        }
        let (l0, l1) = (self.left(0), self.left(1));
        if l0 == 0 || l1 == 0 {
            self.log.push((self.turn, ev));
            let winner = match (l0, l1) {
                (0, 0) => None,
                (0, _) => Some(1),
                _ => Some(0),
            };
            let reason = match winner {
                Some(w) => format!("All of {}'s Pokémon fainted.", self.names[1 - w]),
                None => "The last Pokémon fell together.".into(),
            };
            self.finish(winner, reason, now);
            return;
        }
        for s in 0..2 {
            if self.team[s][self.active[s]].hp == 0 {
                let next = (0..self.team[s].len()).find(|i| self.team[s][*i].hp > 0).expect("one is left");
                self.active[s] = next;
                self.sides[s] = Side::default();
                if !self.seen[s].contains(&next) {
                    self.seen[s].push(next);
                }
                let name = self.team[s][next].data().name.clone();
                ev.push(json!({ "t": "send", "side": if s == 0 { "me" } else { "foe" }, "index": next, "text": format!("{} sent out {name}!", self.names[s]) }));
                engine::on_entry(&mut self.team[s][next], &mut self.sides[s], &mut self.field, s, s == 0, Foe::Trainer, &mut ev);
                let (me, other) = (self.team[s][next].clone(), self.team[1 - s][self.active[1 - s]].clone());
                abilities::on_enter(&me, s == 0, &other, &mut self.sides[1 - s], &mut self.field, Foe::Trainer, &mut ev);
            }
        }
        self.log.push((self.turn, ev));
        self.turn += 1;
        self.deadline = now + TURN_SECS;
    }

    /// What one trainer sees: all of their own three; of the other's only what has been sent out. Events from
    /// turn `since` on, turned round for side 1.
    pub fn view(&self, s: usize, since: u32, now: i64) -> Value {
        let o = 1 - s;
        let flip = |v: &Value| -> Value {
            let mut v = v.clone();
            if s == 1 {
                if let Some(side) = v.get("side").and_then(|x| x.as_str()).map(str::to_string) {
                    v["side"] = json!(if side == "me" { "foe" } else { "me" });
                }
                if let Some(w) = v.get("winner").and_then(|x| x.as_str()).map(str::to_string) {
                    v["winner"] = json!(if w == "me" { "foe" } else { "me" });
                }
                if let Some(f) = v.get_mut("field").and_then(|f| f.as_object_mut()) {
                    let me = f.remove("me");
                    let foe = f.remove("foe");
                    if let (Some(me), Some(foe)) = (me, foe) {
                        f.insert("me".into(), foe);
                        f.insert("foe".into(), me);
                    }
                }
            }
            v
        };
        let mon = |m: &Mon| {
            let d = m.data();
            json!({ "id": m.id, "sp": m.sp, "dex": d.id, "name": d.name, "shiny": m.shiny, "level": m.level, "hp": m.hp, "max": m.max_hp(), "status": m.status, "types": d.types,
                "ability": abilities::title(m.ability()),
                // Who it is (releases 13b, 13d): for its picture, its name and its own animations.
                "pic": super::pic(m), "gender": m.gender, "call": m.call(), "nick": m.nick, "nature": m.nature(), "size": m.size, "dna": m.dna,
                "pers": super::PERSONALITIES[usize::from(m.pers) % super::PERSONALITIES.len()].0,
                "moves": m.moves.iter().map(|(k, pp)| { let x = mv(k); json!({ "key": k, "name": x.map(|x| x.name.clone()), "type": x.map(|x| x.kind.clone()), "cls": x.map(|x| x.cls.clone()), "power": x.map_or(0, |x| x.power), "pp": pp, "max": x.map_or(0, |x| x.pp) }) }).collect::<Vec<_>>() })
        };
        let seen_foe: Vec<Value> = self.seen[o].iter().filter_map(|i| self.team[o].get(*i).map(|m| (*i, m))).map(|(i, m)| json!({ "idx": i, "dex": m.data().id, "name": m.data().name, "level": m.level, "shiny": m.shiny, "hp": m.hp, "max": m.max_hp(), "status": m.status, "fainted": m.hp == 0 })).collect();
        let done = self.phase == "done";
        json!({
            "phase": self.phase, "turn": self.turn, "deadline": self.deadline, "now": now,
            "me": { "name": self.names[s], "team": self.team[s].iter().map(mon).collect::<Vec<_>>(), "active": self.active[s], "switches_left": MAX_SWITCHES - self.switches[s], "chose": self.choice[s].is_some() || (self.phase == "team" && !self.team[s].is_empty()), "left": self.left(s) },
            "foe": { "id": self.ids[o], "name": self.names[o], "active": if self.phase == "battle" || done { self.team[o].get(self.active[o]).map(mon) } else { None }, "seen": seen_foe,
                     "team": if done { Some(self.team[o].iter().map(mon).collect::<Vec<_>>()) } else { None }, "left": self.left(o), "chose": self.choice[o].is_some() || (self.phase == "team" && !self.team[o].is_empty()) },
            "weather": self.field.weather, "field": flip(&json!({ "field": engine::field_view(&self.field) }))["field"].clone(),
            "log": self.log.iter().filter(|(t, _)| *t >= since).map(|(t, e)| json!({ "turn": t, "events": e.iter().map(flip).collect::<Vec<_>>() })).collect::<Vec<_>>(),
            "winner": if done { Some(match self.winner { Some(w) if w == s => "me", Some(_) => "foe", None => "none" }) } else { None },
            "reason": self.reason, "turns": self.turn, "duration": if self.started > 0 { (if done { self.ended } else { now }) - self.started } else { 0 },
            "kos": [self.kos.iter().filter(|k| k.0 == s).count(), self.kos.iter().filter(|k| k.0 == o).count()],
            "rewards": self.rewards[s],
        })
    }

    /// The rewards for one side: Trainer XP for winning; Exp. for each Pokémon that knocked one out (1.5× a wild one
    /// of that level, the owner's table). Returns (Trainer XP, [(Pokémon id, Exp.)]).
    pub fn rewards_for(&self, s: usize) -> (u64, Vec<(u64, u64)>) {
        let txp = if self.winner == Some(s) { super::TXP_DEFEAT_TRAINER } else { 0 };
        let mons = self.kos.iter().filter(|k| k.0 == s).map(|k| (k.1, ((super::wild_xp(k.2, "uncommon", "meadow") as f64) * 1.5).round() as u64)).collect();
        (txp, mons)
    }
}

/// The table of trainer battles.
pub fn migrate(c: &rusqlite::Connection) -> rusqlite::Result<()> {
    c.execute_batch(
        "CREATE TABLE IF NOT EXISTS wild_pvp(
           id INTEGER PRIMARY KEY AUTOINCREMENT, a INTEGER NOT NULL, b INTEGER NOT NULL, state TEXT NOT NULL,
           status TEXT NOT NULL, created INTEGER NOT NULL, updated INTEGER NOT NULL, rewarded INTEGER NOT NULL DEFAULT 0);
         CREATE INDEX IF NOT EXISTS idx_wild_pvp_a ON wild_pvp(a, status);
         CREATE INDEX IF NOT EXISTS idx_wild_pvp_b ON wild_pvp(b, status);",
    )
}

/// A trainer's battle: the one going on, or the last one if its results haven't been closed yet.
pub fn current(c: &rusqlite::Connection, member: i64) -> rusqlite::Result<Option<(i64, Pvp)>> {
    use rusqlite::OptionalExtension;
    let row: Option<(i64, String)> = c
        .query_row("SELECT id, state FROM wild_pvp WHERE (a=?1 OR b=?1) ORDER BY id DESC LIMIT 1", [member], |r| Ok((r.get(0)?, r.get(1)?)))
        .optional()?;
    Ok(row.and_then(|(id, raw)| {
        let p: Pvp = serde_json::from_str(&raw).ok()?;
        let s = p.side_of(member)?;
        if p.phase != "done" || !p.closed[s] { Some((id, p)) } else { None }
    }))
}
/// Whether a trainer is in a battle that isn't over.
pub fn busy(c: &rusqlite::Connection, member: i64) -> rusqlite::Result<bool> {
    Ok(current(c, member)?.is_some_and(|(_, p)| p.phase != "done"))
}
pub fn store(c: &rusqlite::Connection, id: i64, p: &Pvp, now: i64) -> rusqlite::Result<()> {
    c.execute("UPDATE wild_pvp SET state=?2, status=?3, updated=?4, rewarded=?5 WHERE id=?1", rusqlite::params![id, serde_json::to_string(p).unwrap_or_default(), p.phase, now, p.paid as i64])?;
    Ok(())
}
pub fn create(c: &rusqlite::Connection, p: &Pvp, now: i64) -> rusqlite::Result<i64> {
    c.execute("INSERT INTO wild_pvp(a, b, state, status, created, updated) VALUES (?1, ?2, ?3, ?4, ?5, ?5)", rusqlite::params![p.ids[0], p.ids[1], serde_json::to_string(p).unwrap_or_default(), p.phase, now])?;
    Ok(c.last_insert_rowid())
}
/// Rewarded battles between these two today (Manila).
pub fn rewarded_today(c: &rusqlite::Connection, a: i64, b: i64, now: i64) -> rusqlite::Result<i64> {
    let day_start = (now + 8 * 3600).div_euclid(86_400) * 86_400 - 8 * 3600;
    c.query_row("SELECT COUNT(*) FROM wild_pvp WHERE rewarded=1 AND ((a=?1 AND b=?2) OR (a=?2 AND b=?1)) AND updated >= ?3", rusqlite::params![a, b, day_start], |r| r.get(0))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::wild::{choose_starter, set_character, Mon, Rng, Save};

    fn trainer(name: &str, starter: &str, extra: &[&str], rng: &mut Rng) -> Save {
        let mut s = Save::default();
        set_character(&mut s, "ash", name, 1).unwrap();
        choose_starter(&mut s, starter, 1, rng).unwrap();
        for sp in extra {
            s.add_mon(Mon::new(sp, 12, false, rng));
        }
        s
    }

    #[test]
    fn a_whole_trainer_battle() {
        let mut rng = Rng::seeded(81);
        let a = trainer("Red", "charmander", &["pidgey", "rattata"], &mut rng);
        let b = trainer("Blue", "squirtle", &["caterpie", "geodude"], &mut rng);
        let mut p = Pvp::new([1, 2], ["Red".into(), "Blue".into()], 0);
        assert!(p.choose_team(0, &a, &a.party[..2], 1).is_err(), "exactly three");
        p.choose_team(0, &a, &a.party[..3], 1).unwrap();
        assert_eq!(p.phase, "team", "waits for the other");
        let v = p.view(1, 0, 2);
        assert!(v["foe"]["active"].is_null(), "the other's team stays private");
        p.choose_team(1, &b, &b.party[..3], 2).unwrap();
        assert_eq!(p.phase, "battle");
        assert!(p.team[0].iter().all(|m| m.hp == m.max_hp()), "full health");
        let v = p.view(1, 0, 3);
        assert_eq!(v["foe"]["seen"].as_array().unwrap().len(), 1, "only the one sent out");
        // A turn needs both; the same turn twice is refused.
        p.act(0, Choice::Move { slot: 0 }, 1, 3, &mut rng).unwrap();
        assert!(p.act(0, Choice::Move { slot: 0 }, 1, 3, &mut rng).is_err());
        p.act(1, Choice::Move { slot: 0 }, 1, 3, &mut rng).unwrap();
        assert_eq!(p.turn, 2);
        assert!(p.act(1, Choice::Move { slot: 0 }, 1, 4, &mut rng).unwrap_err().contains("already been played"));
        // Two switches, not three.
        p.act(0, Choice::Switch { to: 1 }, 2, 4, &mut rng).unwrap();
        p.act(1, Choice::Move { slot: 0 }, 2, 4, &mut rng).unwrap();
        if p.phase == "battle" {
            let to = (0..3).find(|i| *i != p.active[0] && p.team[0][*i].hp > 0);
            if let Some(to) = to {
                p.act(0, Choice::Switch { to }, p.turn, 5, &mut rng).unwrap();
                p.act(1, Choice::Move { slot: 0 }, p.turn, 5, &mut rng).unwrap();
            }
        }
        if p.phase == "battle" && p.switches[0] == 2 {
            let to = (0..3).find(|i| *i != p.active[0] && p.team[0][*i].hp > 0).unwrap_or(0);
            assert!(p.act(0, Choice::Switch { to }, p.turn, 6, &mut rng).unwrap_err().contains("both of your switches"));
        }
        // Fight on to the end.
        let mut guard = 0;
        while p.phase == "battle" && guard < 200 {
            guard += 1;
            let t = p.turn;
            p.act(0, Choice::Move { slot: 0 }, t, 10, &mut rng).unwrap();
            p.act(1, Choice::Move { slot: 0 }, t, 10, &mut rng).unwrap();
        }
        assert_eq!(p.phase, "done");
        let w = p.winner.expect("a winner");
        assert_eq!(p.team[1 - w].iter().filter(|m| m.hp > 0).count(), 0, "all three of the loser fainted");
        assert!(p.kos.iter().filter(|k| k.0 == w).count() >= 3);
        let (txp, mons) = p.rewards_for(w);
        assert_eq!(txp, crate::wild::TXP_DEFEAT_TRAINER);
        assert!(!mons.is_empty() && mons.iter().all(|m| m.1 > 0));
        assert_eq!(p.rewards_for(1 - w).0, 0);
        // The real Pokémon were never touched.
        assert!(a.mons.iter().all(|m| m.hp == m.max_hp()));
        let v = p.view(1, 0, 11);
        assert_eq!(v["winner"], if w == 1 { "me" } else { "foe" });
        assert!(v["foe"]["team"].as_array().is_some(), "both teams shown at the end");
    }

    #[test]
    fn surrender_and_time() {
        let mut rng = Rng::seeded(82);
        let a = trainer("Red", "charmander", &["pidgey", "rattata"], &mut rng);
        let b = trainer("Blue", "squirtle", &["caterpie", "geodude"], &mut rng);
        let mut p = Pvp::new([1, 2], ["Red".into(), "Blue".into()], 0);
        p.choose_team(0, &a, &a.party[..3], 1).unwrap();
        assert!(p.check_time(PICK_SECS + 1));
        assert_eq!((p.phase.as_str(), p.winner), ("done", Some(0)), "Blue didn't choose: Red wins");
        let mut p = Pvp::new([1, 2], ["Red".into(), "Blue".into()], 0);
        p.choose_team(0, &a, &a.party[..3], 1).unwrap();
        p.choose_team(1, &b, &b.party[..3], 1).unwrap();
        p.act(1, Choice::Surrender, 1, 2, &mut rng).unwrap();
        p.act(0, Choice::Move { slot: 0 }, 1, 2, &mut rng).unwrap();
        assert_eq!((p.phase.as_str(), p.winner), ("done", Some(0)));
        let mut p = Pvp::new([1, 2], ["Red".into(), "Blue".into()], 0);
        p.choose_team(0, &a, &a.party[..3], 1).unwrap();
        p.choose_team(1, &b, &b.party[..3], 1).unwrap();
        p.act(0, Choice::Move { slot: 0 }, 1, 2, &mut rng).unwrap();
        assert!(!p.check_time(30));
        assert!(p.check_time(1 + TURN_SECS + 5));
        assert_eq!(p.winner, Some(0), "Blue ran out of time");
    }
}
