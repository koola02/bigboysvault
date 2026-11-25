//! Levels and experience: the lowest level each kind can be met at (release 18h), the game day, anti-farming, sharing experience, the Trainer Exp. amounts, where a new trainer starts and the save's own helpers. (Split out of src/wild.rs in release 18l; nothing in it changed.)

use super::*;

// ---------------------------------------------------------------- levels that make sense (release 18h)
//
// The owner, 22 Nov 2026: "i just caught a rayquaza that is level 26 that should never happen, it should be level 50
// minimum same logic applies for all. dragonite that is level 20 below cant appear because in evolution, it doesnt
// occur at level 20." The lowest level each kind can be met at: Legendary and Mythical Pokémon 50; a kind that evolves
// by level, the level it evolves at (and never under the kind before it); one that evolves by a stone, friendship or a
// trade, ten more than the kind before it and at least 16; babies and first stages any level.

pub(crate) static MIN_LEVELS: LazyLock<HashMap<String, u32>> = LazyLock::new(|| {
    let mut out = HashMap::new();
    for k in DATA.species.keys() {
        min_level_of(k, &mut out, 0);
    }
    out
});
pub(crate) fn min_level_of(k: &str, memo: &mut HashMap<String, u32>, depth: u32) -> u32 {
    if let Some(v) = memo.get(k) {
        return *v;
    }
    let Some(s) = species(k) else { return 1 };
    let v = if s.legend || s.myth {
        50
    } else if !s.mega.is_empty() && depth < 8 {
        min_level_of(&s.mega.clone(), memo, depth + 1)
    } else if s.from.is_empty() || depth >= 8 {
        1
    } else {
        let pre = species(&s.from);
        let before = min_level_of(&s.from.clone(), memo, depth + 1);
        let e = pre.and_then(|p| p.evolves.iter().find(|e| e.into == k));
        match e {
            Some(e) if e.kind == "level" && e.level > 0 => e.level.max(before),
            _ if pre.is_some_and(|p| p.baby) => before,
            _ => (before + 10).max(16),
        }
    };
    memo.insert(k.to_string(), v);
    v
}
/// The lowest level a kind can be met at.
pub fn min_level(sp: &str) -> u32 {
    MIN_LEVELS.get(sp).copied().unwrap_or(1)
}
/// A level the kind can really be at: under its lowest, its lowest (and a little above).
pub fn legal_level(sp: &str, level: u32, rng: &mut Rng) -> u32 {
    let m = min_level(sp);
    if level >= m { level } else { (m + rng.below(3)).min(100) }
}
/// A wild Pokémon at a level it can be (release 18h). Release 27a (the owner: the rarity is rolled first, then a Pokémon
/// of it): it keeps the kind its rarity was rolled for, so its rarity never changes after the roll; one short of its
/// lowest level is raised to it.
pub fn legal_wild<'a>(sp: &str, level: u32, _shiny: bool, tier: &'a str, rng: &mut Rng) -> (String, u32, &'a str) {
    (sp.to_string(), legal_level(sp, level, rng), tier)
}

/// A trainer's Pokémon at a level it can be: a few levels short, raised; far short, the kind it was before.
pub fn legal_trainer_mon(sp: &str, level: u32) -> (String, u32) {
    let mut k = sp.to_string();
    for _ in 0..4 {
        let m = min_level(&k);
        if level >= m {
            return (k, level);
        }
        if m - level <= 6 {
            return (k, m);
        }
        match species(&k).map(|s| s.from.clone()).filter(|f| !f.is_empty()) {
            Some(f) => k = f,
            None => return (k, m),
        }
    }
    let m = min_level(&k);
    (k, level.max(m))
}

/// The game's day (Manila time).
pub fn game_day(now: i64) -> i64 {
    (now + 8 * 3600).div_euclid(86_400)
}
/// Beating the same kind again and again in one day gives less and less (anti-farming).
pub(crate) fn farm_factor(save: &mut Save, sp: &str, now: i64) -> f64 {
    let day = (now + 8 * 3600).div_euclid(86_400);
    if save.farm_day != day {
        save.farm_day = day;
        save.farm.clear();
    }
    let n = save.farm.entry(sp.to_string()).or_default();
    *n += 1;
    match *n {
        0..=10 => 1.0,
        11..=25 => 0.6,
        26..=50 => 0.3,
        _ => 0.1,
    }
}

/// Experience for the battling Pokémon (100%) and, by EXP Share, half for every other Pokémon on the team that can
/// fight; each with the level gap protection against the beaten Pokémon's level.
pub(crate) fn share_xp(save: &mut Save, battler: u64, base: u64, foe_level: u32, now: i64, rng: &mut Rng, ev: &mut Vec<Value>) {
    // EXP Share (the owner, 21 Nov 2026): the battler gets it all; half of it is divided among the rest of the team
    // ("The 50% xp that non battling pokemon gain should be divided. Not 50% xp per each").
    // Release 34a (the owner: "The pokemon who defeated a wild pokemon gets the same xp as the other members of the
    // team"): the half the team shares is half of what the win was worth to the battler, after its own level gap (a
    // strong one beating a weak Pokémon gets little, so the team gets less too); it was half of the full amount, so a
    // battler far above the Pokémon it beat got less than each of the others. Each other one keeps its own level gap.
    let won = save.mon(battler).map_or(base as f64, |m| (base as f64) * gap_factor(m.level, foe_level));
    let others: Vec<u64> = save.party.iter().copied().filter(|id| *id != battler && save.mon(*id).is_some_and(|m| !m.fainted())).collect();
    let each = if others.is_empty() { 0.0 } else { 0.5 / others.len() as f64 };
    for (id, share) in std::iter::once((battler, 1.0)).chain(others.into_iter().map(|id| (id, each))) {
        let Some(m) = save.mon(id) else { continue };
        // A very loyal Pokémon learns a little faster (×1.2, the compendium's Affection).
        let bond = if m.friend >= 220 { 1.2 } else { 1.0 };
        let gap = if id == battler { 1.0 } else { gap_factor(m.level, foe_level) };
        let n = (won * share * bond * gap).round().max(1.0) as u64;
        gain_xp(save, id, n, now, rng, ev);
    }
}

/// Takes experience back from a Pokémon (the vault's team, to correct a mistake): its level follows the experience
/// down, never below Lv. 1; moves it learned stay. Returns (level, experience).
pub fn take_xp(save: &mut Save, id: u64, n: u64) -> Result<(u32, u64), String> {
    let m = save.mon_mut(id).ok_or("No such Pokémon.")?;
    m.xp = m.xp.saturating_sub(n);
    let l = level_for("", m.xp).max(1);
    if l < m.level {
        m.level = l;
    }
    m.hp = m.hp.min(m.max_hp());
    Ok((m.level, m.xp))
}

/// Trainer experience (the owner's list).
/// Trainer experience: the owner's list (10, 100, 15, 150, 100, 200, 500) at 60% (release 10f).
pub const TXP_DEFEAT_WILD: u64 = 6;
/// Trainer XP for beating a wild Pokémon, per level of it (the owner, 21 Nov 2026: more for stronger ones; at least
/// `TXP_DEFEAT_WILD`), and for walking: `TXP_WALK` every `TXP_WALK_STEPS` steps.
pub const TXP_PER_WILD_LEVEL: u64 = 3;
pub const TXP_WALK: u64 = 10;
pub const TXP_WALK_STEPS: u64 = 150;
pub const TXP_NEW_SPECIES: u64 = 60;
pub const TXP_DUPLICATE: u64 = 9;
pub const TXP_DEFEAT_TRAINER: u64 = 90;
pub const TXP_NEW_PLACE: u64 = 60;
pub const TXP_HIDDEN_PLACE: u64 = 120;
pub const TXP_DEX_MILESTONE: u64 = 300;
/// Pokédex milestones: species caught.
pub(crate) const DEX_MILESTONES: [usize; 9] = [10, 25, 50, 75, 100, 150, 200, 250, 300];

/// Where a new trainer starts: in front of Pinewood Village's Poké Center.
pub const HOME: (&str, i32, i32) = ("valley", 121, 132);   // release 39: the Poké Center moved to the square's right edge (a trainer stands two below: its door front)
/// Release 16e: Verdant Valley grew to 176 × 150 and Pinewood Village moved as a whole by this much (static/wild-map.js
/// `VALLEY_SHIFT`); the old village block was x ≥ 18, y ≥ 37.
pub const VALLEY_SHIFT: (i32, i32) = (80, 74);

impl Save {
    pub fn level(&self) -> u32 {
        trainer_level(self.xp)
    }
    pub(crate) fn mon(&self, id: u64) -> Option<&Mon> {
        self.mons.iter().find(|m| m.id == id)
    }
    pub(crate) fn mon_mut(&mut self, id: u64) -> Option<&mut Mon> {
        self.mons.iter_mut().find(|m| m.id == id)
    }
    /// The first team member that can still fight.
    pub(crate) fn lead(&self) -> Option<u64> {
        self.party.iter().copied().find(|id| self.mon(*id).is_some_and(|m| !m.fainted()))
    }
    pub(crate) fn add_mon(&mut self, mut m: Mon) -> (u64, bool) {
        self.next_id += 1;
        m.id = self.next_id;
        let id = m.id;
        self.mons.push(m);
        let in_party = self.party.len() < 6;
        if in_party {
            self.party.push(id);
        }
        (id, in_party)
    }
    pub(crate) fn badge(&mut self, key: &str, now: i64, ev: &mut Vec<Value>) {
        if self.badges.iter().any(|b| b.0 == key) {
            return;
        }
        self.badges.push((key.into(), now));
        if let Some(b) = BADGES.iter().find(|b| b.0 == key) {
            ev.push(json!({ "t": "badge", "key": key, "name": b.1, "text": format!("You earned the {}!", b.1) }));
        }
    }
    pub(crate) fn give_trainer_xp(&mut self, n: u64, ev: &mut Vec<Value>) {
        let before = self.level();
        self.xp += n;
        let after = self.level();
        if after > before {
            ev.push(json!({ "t": "trainer_level", "level": after, "rank": rank(after), "text": format!("You reached Trainer Level {after}! ({})", rank(after)) }));
            for r in LEVEL_REWARDS.iter().filter(|r| r.0 > before && r.0 <= after) {
                ev.push(json!({ "t": "reward", "level": r.0, "text": format!("{}: {}", r.1, r.2) }));
            }
            if after >= 100 && !self.badges.iter().any(|b| b.0 == "legend_trainer") {
                self.badges.push(("legend_trainer".into(), 0));
            }
            for a in DATA.regions.iter().flat_map(|r| r.areas.iter()) {
                if a.unlock > before && a.unlock <= after {
                    ev.push(json!({ "t": "unlock", "area": a.id, "text": format!("{} is open to you now.", a.name) }));
                }
            }
        }
    }
    /// The team and the Buddy (who may come from Storage): the Pokémon walking with the trainer.
    pub(crate) fn walking_with(&self) -> Vec<u64> {
        let mut ids = self.party.clone();
        if self.buddy != 0 && !ids.contains(&self.buddy) && self.mon(self.buddy).is_some_and(|m| !m.away) {
            ids.push(self.buddy);
        }
        ids
    }
}
