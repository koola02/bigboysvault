//! The world's story (release 23e; the owner, 23 Nov 2026: "implement lore-building like elden ring ... a lore that
//! grows ... the players can explore the world without having to follow a very strict and boring story or main
//! questline and be forced to do anything", and "we need 6 main lines and about 10 sidelines per region").
//!
//! Nothing here is required. The history is told in pieces (`Fragment`s): Echo Stones and inscriptions found in the
//! world, letters and notes people give. The storylines (`Line`s, main or side) are people with their own troubles,
//! met by walking up to them; each is a few steps (`Step`), some with a choice, ending in an outcome. There is no quest
//! log with directions: the Chronicle keeps what the trainer has found and their own notes on each thread. A step may
//! ask for something (`Need`: a Pokémon caught or along, a trainer beaten, an item, a piece of history found, a Mark, the
//! night...), may hold a battle with a story trainer, and may move people elsewhere (`moves`).
//!
//! Everything is data (data/wild_story.json, built by tools/story_build.mjs from tools/story/*.mjs, which places the
//! people and stones on real tiles); this file plays it and checks it.

use super::*;

pub const STORY_JSON: &str = include_str!("../../data/wild_story.json");

#[derive(Deserialize, Clone, Debug, Default)]
pub struct Era {
    pub id: String,
    pub name: String,
}
#[derive(Deserialize, Clone, Debug, Default)]
pub struct Fragment {
    pub title: String,
    pub text: Vec<String>,
    #[serde(default)]
    pub era: String,
    #[serde(default)]
    pub region: usize,
    /// "echo" (an Echo Stone), "writing" (an inscription), "note" (given by someone).
    #[serde(default)]
    pub kind: String,
    #[serde(default)]
    pub map: String,
    #[serde(default)]
    pub x: i32,
    #[serde(default)]
    pub y: i32,
}
#[derive(Deserialize, Clone, Debug, Default)]
pub struct Place {
    pub map: String,
    pub x: i32,
    pub y: i32,
}
#[derive(Deserialize, Clone, Debug, Default)]
pub struct Person {
    pub name: String,
    #[serde(default)]
    pub look: String,
    #[serde(default)]
    pub mon: u32,
    pub places: Vec<Place>,
    #[serde(default)]
    pub idle: Vec<String>,
}
#[derive(Deserialize, Clone, Debug, Default)]
pub struct StoryTrainer {
    pub id: String,
    pub name: String,
    pub mon: String,
    pub level: u32,
    pub team: Vec<(String, u32)>,
    pub before: String,
    pub after: String,
}
/// What a step asks for (all that are set).
#[derive(Deserialize, Clone, Debug, Default)]
pub struct Need {
    /// Any of these Pokémon caught at some time.
    #[serde(default)]
    pub caught: Vec<String>,
    /// A Pokémon of this kind (or "type:fire") on the team now.
    #[serde(default)]
    pub party: String,
    /// So many kinds of a type caught: ["grass", 3].
    #[serde(default)]
    pub caught_type: Option<(String, usize)>,
    #[serde(default)]
    pub beaten: String,
    /// An item and how many (handed over when `take`).
    #[serde(default)]
    pub item: Option<(String, u32)>,
    #[serde(default)]
    pub take: bool,
    #[serde(default)]
    pub fragment: String,
    /// All of these pieces found.
    #[serde(default)]
    pub fragments: Vec<String>,
    #[serde(default)]
    pub flag: String,
    #[serde(default)]
    pub mark: String,
    #[serde(default)]
    pub level: u32,
    #[serde(default)]
    pub night: bool,
    #[serde(default)]
    pub day: bool,
    #[serde(default)]
    pub line_done: String,
    #[serde(default)]
    pub coins: u64,
}
#[derive(Deserialize, Clone, Debug, Default)]
pub struct Reward {
    #[serde(default)]
    pub coins: u64,
    #[serde(default)]
    pub items: BTreeMap<String, u32>,
    #[serde(default)]
    pub tools: Vec<String>,
    #[serde(default)]
    pub txp: u64,
    #[serde(default)]
    pub fragments: Vec<String>,
    #[serde(default)]
    pub title: String,
}
#[derive(Deserialize, Clone, Debug, Default)]
pub struct Choice {
    pub label: String,
    #[serde(default)]
    pub say: Vec<String>,
    /// The next step (its index), or "end:<outcome>".
    pub go: Value,
    #[serde(default)]
    pub reward: Reward,
    #[serde(default)]
    pub moves: BTreeMap<String, usize>,
}
#[derive(Deserialize, Clone, Debug, Default)]
pub struct Step {
    /// Talk to this person, or read this piece of history (one of the two).
    #[serde(default)]
    pub who: String,
    #[serde(default)]
    pub read: String,
    #[serde(default)]
    pub need: Need,
    /// A story trainer to beat (the step waits until they are).
    #[serde(default)]
    pub fight: String,
    #[serde(default)]
    pub say: Vec<String>,
    #[serde(default)]
    pub wait: Vec<String>,
    /// The trainer's own note on the thread while at this step.
    pub note: String,
    #[serde(default)]
    pub choices: Vec<Choice>,
    #[serde(default)]
    pub reward: Reward,
    #[serde(default)]
    pub moves: BTreeMap<String, usize>,
}
#[derive(Deserialize, Clone, Debug, Default)]
pub struct Outcome {
    pub title: String,
    pub note: String,
    #[serde(default)]
    pub reward: Reward,
    #[serde(default)]
    pub moves: BTreeMap<String, usize>,
}
#[derive(Deserialize, Clone, Debug, Default)]
pub struct Line {
    pub id: String,
    pub region: usize,
    /// "main" or "side".
    pub kind: String,
    pub title: String,
    #[serde(default)]
    pub unlock: Need,
    pub steps: Vec<Step>,
    #[serde(default)]
    pub outcomes: BTreeMap<String, Outcome>,
}
#[derive(Deserialize, Clone, Debug, Default)]
pub struct Story {
    pub eras: Vec<Era>,
    pub fragments: BTreeMap<String, Fragment>,
    pub people: BTreeMap<String, Person>,
    #[serde(default)]
    pub trainers: Vec<StoryTrainer>,
    pub lines: Vec<Line>,
}
pub static STORY: LazyLock<Story> = LazyLock::new(|| serde_json::from_str(STORY_JSON).expect("data/wild_story.json"));

/// The story trainers as the game's trainer battles know them (the same as the secret places' and gyms').
pub static STORY_TRAINERS: LazyLock<Vec<Blocker>> = LazyLock::new(|| {
    let leak = |s: &str| -> &'static str { Box::leak(s.to_string().into_boxed_str()) };
    STORY
        .trainers
        .iter()
        .map(|t| Blocker {
            id: leak(&t.id),
            name: leak(&t.name),
            secret: "",
            mon: leak(&t.mon),
            level: t.level,
            team: Box::leak(t.team.iter().map(|(sp, lv)| (leak(sp), *lv)).collect::<Vec<_>>().into_boxed_slice()),
            before: leak(&t.before),
            after: leak(&t.after),
        })
        .collect()
});

/// A trainer's place in one storyline.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
pub struct LineState {
    pub step: usize,
    #[serde(default)]
    pub done: bool,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub outcome: String,
}

pub fn line(id: &str) -> Option<&'static Line> {
    STORY.lines.iter().find(|l| l.id == id)
}

/// Whether a need is met now (and why not, in the trainer's words, when the step has no waiting lines of its own).
pub fn need_met(save: &Save, n: &Need, now: i64) -> bool {
    let party = || save.party.iter().filter_map(|i| save.mon(*i));
    (n.caught.is_empty() || n.caught.iter().any(|k| save.caught.contains(k)))
        && (n.party.is_empty()
            || match n.party.strip_prefix("type:") {
                Some(t) => party().any(|m| m.data().types.iter().any(|x| x == t)),
                None => party().any(|m| m.sp == n.party),
            })
        && n.caught_type.as_ref().is_none_or(|(t, k)| save.caught.iter().filter(|c| species(c).is_some_and(|s| s.types.iter().any(|x| x == t))).count() >= *k)
        && (n.beaten.is_empty() || save.beaten.contains(&n.beaten))
        && n.item.as_ref().is_none_or(|(k, c)| save.items.get(k).copied().unwrap_or(0) >= *c)
        && (n.fragment.is_empty() || save.lore.contains(&n.fragment))
        && n.fragments.iter().all(|f| save.lore.contains(f))
        && (n.flag.is_empty() || save.flags.contains(&n.flag))
        && (n.mark.is_empty() || save.marks.contains(&n.mark))
        && save.level() >= n.level
        && (!n.night || is_night(now))
        && (!n.day || !is_night(now))
        && (n.line_done.is_empty() || save.story.get(&n.line_done).is_some_and(|s| s.done))
        && save.money >= n.coins
}

fn give(save: &mut Save, r: &Reward, ev: &mut Vec<Value>) {
    if r.coins > 0 {
        save.money += r.coins;
        ev.push(json!({ "t": "coins", "n": r.coins, "text": format!("You got {} coins.", r.coins) }));
    }
    for (k, n) in &r.items {
        *save.items.entry(k.clone()).or_insert(0) += n;
        let name = ITEMS.iter().find(|i| i.0 == k).map_or(k.as_str(), |i| i.1);
        ev.push(json!({ "t": "item", "key": k, "n": n, "text": format!("You got {n} × {name}.") }));
    }
    for t in &r.tools {
        give_tool(save, t, ev);
    }
    for f in &r.fragments {
        learn(save, f, ev);
    }
    if !r.title.is_empty() && save.titles.insert(r.title.clone()) {
        ev.push(json!({ "t": "badge", "key": "title", "name": r.title, "text": format!("New title: {}!", r.title) }));
    }
    if r.txp > 0 {
        ev.push(json!({ "t": "txp", "n": r.txp, "text": format!("Trainer Exp. +{}.", r.txp) }));
        save.give_trainer_xp(r.txp, ev);
    }
}
/// A piece of history found (once).
pub fn learn(save: &mut Save, id: &str, ev: &mut Vec<Value>) {
    if let Some(f) = STORY.fragments.get(id) {
        if save.lore.insert(id.to_string()) {
            ev.push(json!({ "t": "chronicle", "text": format!("New in your Chronicle: {}", f.title) }));
        }
    }
}
fn apply_moves(save: &mut Save, moves: &BTreeMap<String, usize>) {
    for (p, i) in moves {
        save.story_at.insert(p.clone(), *i);
    }
}
/// Release 35a (the owner, 25 Nov 2026: "completing quest should also give more rewards so for every quest or sideline
/// quest there should be gold and exp (trainer and all pokemon in the team). main quests get higher rewards"): on top
/// of each ending's own reward, every finished quest pays coins, Trainer Exp. and Exp. for every Pokémon on the team; a
/// main quest three times a side quest's coins and more than twice its Exp.; more in each later region. A Pokémon's Exp.
/// is a share of its own next level (half a level for a main quest, a fifth for a side one, before the region's
/// raise), so it means as much to a young Pokémon as to a strong one; a Lv. 100 one has nothing left to gain.
pub const QUEST_COINS: (u64, u64) = (3000, 1000);
pub const QUEST_TXP: (f64, f64) = (250.0, 100.0);
pub const QUEST_MON_LEVEL: (f64, f64) = (0.5, 0.2);
/// (coins, Trainer Exp., share of a level for each Pokémon) for finishing a quest.
pub fn quest_pay(l: &Line) -> (u64, u64, f64) {
    let main = l.kind == "main";
    let pick = |p: (f64, f64)| if main { p.0 } else { p.1 };
    let raise = 1.0 + 0.15 * l.region as f64;
    let coins = (if main { QUEST_COINS.0 } else { QUEST_COINS.1 }) * (l.region as u64 + 1);
    (coins, (pick(QUEST_TXP) * raise).round() as u64, pick(QUEST_MON_LEVEL) * raise)
}
fn pay_quest(save: &mut Save, l: &Line, now: i64, ev: &mut Vec<Value>) {
    let (coins, txp, share) = quest_pay(l);
    save.money += coins;
    ev.push(json!({ "t": "coins", "n": coins, "text": format!("You got {coins} coins for finishing {}.", l.title) }));
    let mut rng = Rng::new();
    for id in save.party.clone() {
        let Some(m) = save.mon(id) else { continue };
        if m.level >= 100 {
            continue;
        }
        let n = ((mon_need(m.level) as f64) * share).round().max(1.0) as u64;
        gain_xp(save, id, n, now, &mut rng, ev);
    }
    ev.push(json!({ "t": "txp", "n": txp, "text": format!("Trainer Exp. +{txp}.") }));
    save.give_trainer_xp(txp, ev);
}
fn finish(save: &mut Save, l: &Line, key: &str, now: i64, ev: &mut Vec<Value>) {
    let st = save.story.entry(l.id.clone()).or_default();
    st.done = true;
    st.outcome = key.to_string();
    let o = l.outcomes.get(key).cloned().unwrap_or_default();
    ev.push(json!({ "t": "chronicle", "text": format!("{}: {}", l.title, if o.title.is_empty() { "Finished".into() } else { o.title.clone() }) }));
    apply_moves(save, &o.moves);
    give(save, &o.reward, ev);
    pay_quest(save, l, now, ev);
}
/// After a step is done: the next one, or the end.
fn advance(save: &mut Save, l: &'static Line, go: &Value, now: i64, ev: &mut Vec<Value>) {
    if let Some(key) = go.as_str().and_then(|g| g.strip_prefix("end:")) {
        return finish(save, l, key, now, ev);
    }
    let cur = save.story.get(&l.id).map_or(0, |s| s.step);
    let next = go.as_u64().map_or(cur + 1, |n| n as usize);
    if next >= l.steps.len() {
        return finish(save, l, "done", now, ev);
    }
    save.story.entry(l.id.clone()).or_default().step = next;
}

/// The person's current place (where they stand for this trainer).
pub fn person_place(save: &Save, who: &str) -> Option<&'static Place> {
    let p = STORY.people.get(who)?;
    p.places.get(save.story_at.get(who).copied().unwrap_or(0).min(p.places.len().saturating_sub(1)))
}
/// The storyline a person has something to say in, now: a started one first (main before side), then a new one.
fn line_for(save: &Save, who: &str, now: i64) -> Option<&'static Line> {
    let open = |l: &&Line| save.story.get(&l.id).is_some_and(|s| !s.done && l.steps.get(s.step).is_some_and(|st| st.who == who));
    let new = |l: &&Line| !save.story.contains_key(&l.id) && l.steps.first().is_some_and(|st| st.who == who) && need_met(save, &l.unlock, now);
    let pick = |f: &dyn Fn(&&Line) -> bool| STORY.lines.iter().filter(|l| f(l)).min_by_key(|l| if l.kind == "main" { 0 } else { 1 });
    pick(&open).or_else(|| pick(&new))
}

/// Talking to a story person (release 23e).
pub fn story_talk(save: &mut Save, who: &str, now: i64) -> Out {
    if save.battle.is_some() {
        return Err("Finish the battle first.".into());
    }
    let p = STORY.people.get(who).ok_or("There's nobody here.")?;
    let place = person_place(save, who).ok_or("There's nobody here.")?;
    if place.map != save.map {
        return Err(format!("{} isn't here.", p.name));
    }
    let mut ev = vec![];
    let Some(l) = line_for(save, who, now) else {
        let i = (now.unsigned_abs() as usize / 7) % p.idle.len().max(1);
        let text = p.idle.get(i).cloned().unwrap_or_else(|| "...".into());
        return Ok(vec![json!({ "t": "story", "who": who, "name": p.name, "lines": [text] })]);
    };
    let started = save.story.contains_key(&l.id);
    let idx = save.story.get(&l.id).map_or(0, |s| s.step);
    let step = &l.steps[idx];
    if !started {
        save.story.insert(l.id.clone(), LineState::default());
        ev.push(json!({ "t": "chronicle", "text": format!("New thread in your Chronicle: {}", l.title) }));
    }
    let fight_needed = !step.fight.is_empty() && !save.beaten.contains(&step.fight);
    if fight_needed || !need_met(save, &step.need, now) {
        let lines = if step.wait.is_empty() { step.say.clone() } else { step.wait.clone() };
        let mut e = json!({ "t": "story", "who": who, "name": p.name, "line": l.id, "title": l.title, "lines": lines });
        if fight_needed {
            e["fight"] = json!(step.fight);
        }
        ev.insert(0, e);
        return Ok(ev);
    }
    if step.need.take {
        if let Some((k, c)) = &step.need.item {
            if let Some(x) = save.items.get_mut(k) {
                let have = *x;
                *x = have - (*c).min(have);
            }
        }
        if step.need.coins > 0 {
            save.money -= step.need.coins;
        }
    }
    let mut e = json!({ "t": "story", "who": who, "name": p.name, "line": l.id, "title": l.title, "lines": step.say });
    if !step.choices.is_empty() {
        e["choices"] = json!(step.choices.iter().map(|c| c.label.clone()).collect::<Vec<_>>());
        ev.insert(0, e);
        return Ok(ev);
    }
    ev.insert(0, e);
    apply_moves(save, &step.moves);
    give(save, &step.reward, &mut ev);
    advance(save, l, &Value::Null, now, &mut ev);
    Ok(ev)
}

/// A choice made at a step.
pub fn story_choose(save: &mut Save, line_id: &str, pick: usize, now: i64) -> Out {
    let l = line(line_id).ok_or("There's no such story.")?;
    let st = save.story.get(&l.id).cloned().ok_or("You haven't started that story.")?;
    if st.done {
        return Err("That story is over.".into());
    }
    let step = &l.steps[st.step];
    let c = step.choices.get(pick).ok_or("Choose one of the answers.")?;
    if !step.who.is_empty() && person_place(save, &step.who).is_none_or(|p| p.map != save.map) {
        return Err("They aren't here any more.".into());
    }
    if !need_met(save, &step.need, now) {
        return Err("Not yet.".into());
    }
    let name = STORY.people.get(&step.who).map_or(String::new(), |p| p.name.clone());
    let mut ev = vec![];
    if !c.say.is_empty() {
        ev.push(json!({ "t": "story", "who": step.who, "name": name, "line": l.id, "title": l.title, "lines": c.say }));
    }
    apply_moves(save, &step.moves);
    apply_moves(save, &c.moves);
    give(save, &step.reward, &mut ev);
    give(save, &c.reward, &mut ev);
    advance(save, l, &c.go, now, &mut ev);
    Ok(ev)
}

/// Reading an Echo Stone or an inscription: the piece of history, and any storyline waiting on it.
pub fn story_read(save: &mut Save, id: &str, now: i64) -> Out {
    let f = STORY.fragments.get(id).ok_or("There's nothing written here.")?;
    if f.map.is_empty() || f.map != save.map || (f.x - save.x).abs() + (f.y - save.y).abs() > 8 {
        return Err("You can't read that from here.".into());
    }
    let mut ev = vec![json!({ "t": "lore", "id": id, "title": f.title, "kind": f.kind, "lines": f.text })];
    learn(save, id, &mut ev);
    let waiting: Vec<&'static Line> = STORY
        .lines
        .iter()
        .filter(|l| match save.story.get(&l.id) {
            Some(s) => !s.done && l.steps.get(s.step).is_some_and(|st| st.read == id && need_met(save, &st.need, now)),
            None => l.steps.first().is_some_and(|st| st.read == id) && need_met(save, &l.unlock, now),
        })
        .collect();
    for l in waiting {
        if !save.story.contains_key(&l.id) {
            save.story.insert(l.id.clone(), LineState::default());
            ev.push(json!({ "t": "chronicle", "text": format!("New thread in your Chronicle: {}", l.title) }));
        }
        let step = &l.steps[save.story[&l.id].step];
        if !step.say.is_empty() {
            ev.push(json!({ "t": "story", "who": "", "name": "", "line": l.id, "title": l.title, "lines": step.say }));
        }
        apply_moves(save, &step.moves);
        give(save, &step.reward, &mut ev);
        advance(save, l, &Value::Null, now, &mut ev);
    }
    Ok(ev)
}

/// The story as the game shows it: each started thread (its step and note), the history found, titles, where each
/// person stands for this trainer, and who has something new to say.
pub fn story_view(save: &Save, now: i64) -> Value {
    let threads: Vec<Value> = STORY
        .lines
        .iter()
        .filter_map(|l| {
            let s = save.story.get(&l.id)?;
            let note = if s.done { l.outcomes.get(&s.outcome).map_or(String::new(), |o| o.note.clone()) } else { l.steps.get(s.step).map_or(String::new(), |st| st.note.clone()) };
            let outcome = if s.done { l.outcomes.get(&s.outcome).map_or("Finished".to_string(), |o| o.title.clone()) } else { String::new() };
            Some(json!({ "id": l.id, "title": l.title, "kind": l.kind, "region": l.region, "step": s.step, "steps": l.steps.len(), "done": s.done, "outcome": outcome, "note": note }))
        })
        .collect();
    let at: BTreeMap<&String, usize> = STORY.people.keys().map(|k| (k, save.story_at.get(k).copied().unwrap_or(0))).collect();
    let hot: Vec<&String> = STORY.people.keys().filter(|k| line_for(save, k, now).is_some()).collect();
    json!({ "threads": threads, "lore": save.lore, "titles": save.titles, "at": at, "hot": hot,
        "counts": { "main": STORY.lines.iter().filter(|l| l.kind == "main").count(), "side": STORY.lines.iter().filter(|l| l.kind == "side").count(), "lore": STORY.fragments.len() } })
}

/// The story data the browser needs (people and their places, the history pieces placed in the world, the eras).
pub fn story_catalog() -> Value {
    serde_json::from_str::<Value>(STORY_JSON).map(|mut v| {
        // The storylines' words stay on the server (they come one step at a time); the pieces placed in the world and
        // the people go to the browser, and the Chronicle shows found pieces from the save.
        if let Some(o) = v.as_object_mut() {
            o.remove("lines");
            o.remove("trainers");
        }
        v
    }).unwrap_or(Value::Null)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Every storyline can be played to an end: its people and pieces exist, every choice leads somewhere real, every
    /// reward is a real item, tool or piece, every trainer's team is legal; and each region has its six main lines and
    /// about ten side ones.
    #[test]
    fn every_storyline_is_whole() {
        let s = &*STORY;
        let mut bad = vec![];
        for l in &s.lines {
            if l.steps.is_empty() {
                bad.push(format!("{}: no steps", l.id));
            }
            let rewards = |r: &Reward, at: &str, bad: &mut Vec<String>| {
                for k in r.items.keys() {
                    if !ITEMS.iter().any(|i| i.0 == k) {
                        bad.push(format!("{at}: item {k}"));
                    }
                }
                for t in &r.tools {
                    if tool_of(t).is_none() {
                        bad.push(format!("{at}: tool {t}"));
                    }
                }
                for f in &r.fragments {
                    if !s.fragments.contains_key(f) {
                        bad.push(format!("{at}: piece {f}"));
                    }
                }
            };
            for (i, st) in l.steps.iter().enumerate() {
                let at = format!("{} step {i}", l.id);
                if st.who.is_empty() == st.read.is_empty() {
                    bad.push(format!("{at}: talk to someone or read something"));
                }
                if !st.who.is_empty() && !s.people.contains_key(&st.who) {
                    bad.push(format!("{at}: nobody called {}", st.who));
                }
                if !st.read.is_empty() && s.fragments.get(&st.read).is_none_or(|f| f.map.is_empty()) {
                    bad.push(format!("{at}: {} isn't placed in the world", st.read));
                }
                if !st.fight.is_empty() && !s.trainers.iter().any(|t| t.id == st.fight) {
                    bad.push(format!("{at}: no trainer {}", st.fight));
                }
                if st.note.is_empty() {
                    bad.push(format!("{at}: no note"));
                }
                for c in &st.choices {
                    match (&c.go, c.go.as_str().and_then(|g| g.strip_prefix("end:"))) {
                        (_, Some(k)) if !l.outcomes.contains_key(k) => bad.push(format!("{at}: no outcome {k}")),
                        (Value::Number(n), _) if n.as_u64().is_none_or(|n| n as usize >= l.steps.len()) => bad.push(format!("{at}: no step {n}")),
                        _ => {}
                    }
                    rewards(&c.reward, &at, &mut bad);
                    for p in c.moves.keys() {
                        if !s.people.contains_key(p) {
                            bad.push(format!("{at}: moves nobody {p}"));
                        }
                    }
                }
                rewards(&st.reward, &at, &mut bad);
                if let Some((k, _)) = &st.need.item {
                    if !ITEMS.iter().any(|i| i.0 == k) {
                        bad.push(format!("{at}: needs item {k}"));
                    }
                }
                for k in &st.need.caught {
                    if species(k).is_none() {
                        bad.push(format!("{at}: needs {k}"));
                    }
                }
                for (p, i) in &st.moves {
                    if s.people.get(p).is_none_or(|x| *i >= x.places.len()) {
                        bad.push(format!("{at}: moves {p} to {i}"));
                    }
                }
            }
            if !l.steps.iter().any(|st| st.choices.is_empty()) && !l.steps.last().is_some_and(|st| !st.choices.is_empty()) {
                bad.push(format!("{}: can't end", l.id));
            }
            for (k, o) in &l.outcomes {
                rewards(&o.reward, &format!("{} outcome {k}", l.id), &mut bad);
            }
        }
        for (id, p) in &s.people {
            if p.places.is_empty() || (p.look.is_empty() && p.mon == 0) {
                bad.push(format!("{id}: no place or no look"));
            }
            if !s.lines.iter().any(|l| l.steps.iter().any(|st| st.who == *id)) && p.idle.is_empty() {
                bad.push(format!("{id}: has nothing to say"));
            }
            for pl in &p.places {
                if !MAPS.contains(&pl.map.as_str()) {
                    bad.push(format!("{id}: no map {}", pl.map));
                }
            }
        }
        for t in &s.trainers {
            for (sp, lv) in t.team.iter().chain(std::iter::once(&(t.mon.clone(), t.level))) {
                if species(sp).is_none() {
                    bad.push(format!("{}: unknown {sp}", t.id));
                } else if *lv < min_level(sp) {
                    bad.push(format!("{}: {sp} Lv. {lv} under {}", t.id, min_level(sp)));
                }
            }
            if blocker(&t.id).is_none() {
                bad.push(format!("{}: not a trainer battle", t.id));
            }
        }
        for (id, f) in &s.fragments {
            if !s.eras.iter().any(|e| e.id == f.era) {
                bad.push(format!("{id}: era {}", f.era));
            }
        }
        assert!(bad.is_empty(), "{bad:#?}");
        // Six main lines and about ten side lines in each region that has its lines.
        for r in 0..DATA.regions.len() {
            let main = s.lines.iter().filter(|l| l.region == r && l.kind == "main").count();
            let side = s.lines.iter().filter(|l| l.region == r && l.kind == "side").count();
            if main + side > 0 {
                assert!(main == 6 && (8..=12).contains(&side), "region {r}: {main} main, {side} side");
            }
        }
    }

    /// Release 35a: every quest pays coins, Trainer Exp. and Exp. for each Pokémon on the team (a fainted one too); a
    /// main quest more than a side one in the same region, a later region more than an earlier one.
    #[test]
    fn every_quest_pays_coins_and_exp_for_the_whole_team() {
        for region in 0..6 {
            let main = STORY.lines.iter().find(|l| l.region == region && l.kind == "main").unwrap();
            let side = STORY.lines.iter().find(|l| l.region == region && l.kind == "side").unwrap();
            let (mc, mt, ms) = quest_pay(main);
            let (sc, st, ss) = quest_pay(side);
            assert!(sc > 0 && st > 0 && ss > 0.0, "a side quest pays");
            assert!(mc >= sc * 3 && mt > st * 2 && ms > ss * 2.0, "a main quest pays more");
            if region > 0 {
                let earlier = STORY.lines.iter().find(|l| l.region == region - 1 && l.kind == "main").unwrap();
                assert!(quest_pay(earlier).0 < mc, "a later region pays more");
            }
        }
        let l = STORY.lines.iter().find(|l| l.kind == "side").unwrap();
        let mut rng = Rng::seeded(9);
        let mut s = Save { pass: true, ..Save::default() };
        let ids: Vec<u64> = [("pikachu", 30), ("eevee", 12), ("bulbasaur", 100)].iter().map(|(sp, lv)| s.add_mon(Mon::new(sp, *lv, false, &mut rng)).0).collect();
        s.party = ids.clone();
        s.mon_mut(ids[1]).unwrap().hp = 0;
        let before: Vec<u64> = ids.iter().map(|i| s.mon(*i).unwrap().xp).collect();
        let (money, txp) = (s.money, s.xp);
        let mut ev = vec![];
        finish(&mut s, l, "done", 1000, &mut ev);
        let (c, t, share) = quest_pay(l);
        assert_eq!(s.money - money, c + l.outcomes.get("done").map_or(0, |o| o.reward.coins));
        assert!(s.xp - txp >= t);
        assert_eq!(s.mon(ids[0]).unwrap().xp - before[0], ((mon_need(30) as f64) * share).round() as u64, "its share of its own next level");
        assert!(s.mon(ids[1]).unwrap().xp > before[1], "a fainted one on the team too");
        assert_eq!(s.mon(ids[2]).unwrap().xp, before[2], "Lv. 100 has nothing left to gain");
        assert!(ev.iter().any(|e| e["t"] == "coins") && ev.iter().filter(|e| e["t"] == "xp").count() == 2, "{ev:?}");
    }

    /// A storyline played through: a step that waits, a choice, the end and its reward; reading a stone moves a waiting
    /// step on; a story person only talks where they stand.
    #[test]
    fn a_storyline_plays_through() {
        let Some(l) = STORY.lines.iter().find(|l| l.steps.first().is_some_and(|s| !s.who.is_empty())) else { return };
        let who = l.steps[0].who.clone();
        let place = &STORY.people[&who].places[0];
        let mut rng = Rng::seeded(5);
        let mut s = Save { map: place.map.clone(), x: place.x, y: place.y, ..Save::default() };
        let (id, _) = s.add_mon(Mon::new("pikachu", 30, false, &mut rng));
        s.party = vec![id];
        s.pass = true;
        let ev = story_talk(&mut s, &who, 1000).unwrap();
        assert!(ev.iter().any(|e| e["t"] == "story"), "{ev:?}");
        assert!(s.story.contains_key(&l.id));
        s.map = "nowhere".into();
        assert!(story_talk(&mut s, &who, 1000).is_err(), "only where they stand");
        // Every line, every need met, choosing the first answer each time: each ends.
        for l in &STORY.lines {
            let mut s = Save { pass: true, ..Save::default() };
            s.money = 1_000_000;
            s.xp = trainer_xp_for(100);
            s.story.insert(l.id.clone(), LineState::default());
            for k in ITEMS.iter() {
                s.items.insert(k.0.to_string(), 99);
            }
            for _ in 0..40 {
                let Some(st) = s.story.get(&l.id).cloned().or(Some(LineState::default())) else { break };
                if st.done {
                    break;
                }
                let step = &l.steps[st.step];
                // Meet what the step asks.
                for k in &step.need.caught {
                    s.caught.insert(k.clone());
                }
                if !step.need.beaten.is_empty() {
                    s.beaten.insert(step.need.beaten.clone());
                }
                if !step.fight.is_empty() {
                    s.beaten.insert(step.fight.clone());
                }
                if !step.need.fragment.is_empty() {
                    s.lore.insert(step.need.fragment.clone());
                }
                for f in &step.need.fragments {
                    s.lore.insert(f.clone());
                }
                if !step.need.flag.is_empty() {
                    s.flags.insert(step.need.flag.clone());
                }
                if !step.need.mark.is_empty() {
                    s.marks.insert(step.need.mark.clone());
                }
                if !step.need.line_done.is_empty() {
                    s.story.insert(step.need.line_done.clone(), LineState { done: true, ..LineState::default() });
                }
                if let Some((t, k)) = &step.need.caught_type {
                    for sp in DATA.species.values().filter(|x| x.types.iter().any(|y| y == t)).take(*k) {
                        s.caught.insert(sp.slug.clone());
                    }
                }
                if !step.need.party.is_empty() {
                    let sp = step.need.party.strip_prefix("type:").map_or(step.need.party.clone(), |t| DATA.species.values().filter(|x| x.mega.is_empty() && x.types.iter().any(|y| y == t)).min_by_key(|x| x.id).map(|x| x.slug.clone()).unwrap());
                    let (id, _) = s.add_mon(Mon::new(&sp, 50, false, &mut rng));
                    s.party = vec![id];
                }
                let now = if step.need.night { 23 * 60 } else { 12 * 60 };
                if !step.read.is_empty() {
                    let f = &STORY.fragments[&step.read];
                    s.map = f.map.clone();
                    s.x = f.x;
                    s.y = f.y;
                    story_read(&mut s, &step.read, now).unwrap();
                } else {
                    let pl = person_place(&s, &step.who).unwrap();
                    s.map = pl.map.clone();
                    s.x = pl.x;
                    s.y = pl.y;
                    let ev = story_talk(&mut s, &step.who, now).unwrap();
                    if ev.iter().any(|e| e["choices"].is_array()) {
                        story_choose(&mut s, &l.id, 0, now).unwrap();
                    }
                }
            }
            assert!(s.story.get(&l.id).is_some_and(|x| x.done), "{} doesn't end", l.id);
        }
    }
}
