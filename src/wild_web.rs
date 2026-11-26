//! Wild Adventures on the web (the owner, 21 Nov 2026): the game's page, its data, and the trainer's save. The game
//! itself is decided in marcuru_rs::wild; this only checks who is asking and stores the result.
//!
//! - GET  /arcade/wild-adventures            the game (its own full-screen page, with a way back to the site)
//! - GET  /arcade/wild-adventures/data       Pokémon, moves, types and regions (data/wild.json)
//! - GET  /arcade/wild-adventures/save       the signed-in trainer's game
//! - POST /arcade/wild-adventures/{action}   character, starter, intro, pos, encounter (a wild Pokémon on the map),
//!   engage, leave, act, learn, heal, buy, use, party, buddy, walk, deposit, claim, evolve, reset
//! - GET  /arcade/wild-adventures/trainers    Other Trainers: every trainer's card and the 5 Pokémon on it
//! - GET  /arcade/wild-adventures/trainers/{id}  one trainer's Pokémon (to choose what to ask for in a trade)
//! - GET  /arcade/wild-adventures/trades      the signed-in trainer's trades
//! - POST /arcade/wild-adventures/here        where the trainer stands; who else is on that map (live)
//! - POST /arcade/wild-adventures/trade/{op}  offer, accept, confirm, decline, cancel
//! - POST /admin/wild/coins                   the vault's team gives a trainer coins (admins only)

use crate::community::{acting, current, fail, html, ok, render};
use crate::{with_db, App, Res};
use askama::Template;
use axum::{
    extract::{Path, State},
    http::{header, HeaderMap, StatusCode},
    response::IntoResponse,
    Json,
};
use marcuru_rs::wild::{self, Action, Rng, Save};
use serde_json::{json, Value};

#[derive(Template)]
#[template(path = "wild.html")]
struct WildPage {
    signed: bool,
    /// "ok" (may play), "requested", "denied" or "" (never asked; signed out too).
    access: String,
    /// The trainer's site name, to suggest as their trainer name.
    site_name: String,
    data_v: String,
    /// The Effect Lab is open to admins (release 13c).
    lab: bool,
    /// The version of the game's files (release 19a).
    asset_v: String,
}

/// Release 19a: which version of the game's files this server has (hashed from `static/wild*`), so a game left open
/// across an update reloads itself.
fn asset_v() -> String {
    static V: std::sync::LazyLock<String> = std::sync::LazyLock::new(|| {
        use std::hash::{Hash, Hasher};
        let mut h = std::collections::hash_map::DefaultHasher::new();
        let mut files: Vec<std::path::PathBuf> = std::fs::read_dir("static")
            .map(|d| d.filter_map(Result::ok).map(|e| e.path()).filter(|p| p.file_name().and_then(|n| n.to_str()).is_some_and(|n| n.starts_with("wild") && (n.ends_with(".js") || n.ends_with(".css")))).collect())
            .unwrap_or_default();
        files.sort();
        for f in files {
            if let Ok(b) = std::fs::read(&f) {
                b.hash(&mut h);
            }
        }
        format!("{:x}", h.finish())
    });
    V.clone()
}

/// `GET /arcade/wild-adventures/version`: the version of the game's files (release 19a). Nothing private in it.
pub async fn version() -> Res {
    Ok(([(header::CACHE_CONTROL, "no-store")], Json(json!({ "v": asset_v() }))).into_response())
}

/// Raised when data/wild.json changes, so browsers fetch the new one.
const DATA_V: &str = "46"; // release 29e: Region 7's landscapes renamed
// "24": release 19b: Poké Tools
// was "23"; // release 18f: a signature move for every kind

pub async fn page(State(app): State<App>, h: HeaderMap) -> Res {
    let me = current(&app, &h).await?;
    let access = match &me {
        Some(m) if m.role == "admin" => "ok".to_string(),
        Some(m) => {
            let id = m.id;
            let s = with_db(&app, move |c| wild::access_status(c, id)).await?;
            if s == "granted" { "ok".into() } else { s }
        }
        None => String::new(),
    };
    let signed = me.is_some();
    let shut = access != "ok";
    let lab = me.as_ref().is_some_and(|m| m.role == "admin");
    let mut res = html(render(WildPage { signed, access, site_name: me.map(|m| m.name).unwrap_or_default(), data_v: data_v(), lab, asset_v: asset_v() })?);
    // Private (the owner, 21 Nov 2026): nobody who isn't let in gets the game, only the page that says so.
    if shut {
        *res.status_mut() = if signed { StatusCode::FORBIDDEN } else { StatusCode::UNAUTHORIZED };
    }
    Ok(res)
}

/// The game's own code, only for those who may play (`/arcade/wild-adventures/js/{file}`). The same files under
/// /static are not served to anyone (`hide_game_code` in main.rs).
const GAME_CODE: [&str; 21] = ["wild-sheets.js", "wild-art.js", "wild-3d.js", "wild-desert.js", "wild-monuments.js", "wild-sky.js", "wild-people.js", "wild-stage.js", "wild-city.js", "wild.js", "wild-map.js", "wild-town.js", "wild-life.js", "wild-regions.js", "wild-fx.js", "wild-audio.js", "wild-mini.js", "wild-mons.js", "wild-lore.js", "wild-roam.js", "wild-scene.js"];
pub async fn code(State(app): State<App>, h: HeaderMap, Path(file): Path<String>) -> Res {
    let m = match signed(current(&app, &h).await?) {
        Ok(m) => m,
        Err(r) => return Ok(r),
    };
    if let Some(r) = locked_out(&app, &m).await? {
        return Ok(r);
    }
    if !GAME_CODE.contains(&file.as_str()) {
        return Ok(fail(StatusCode::NOT_FOUND, "Not found."));
    }
    match tokio::fs::read_to_string(format!("static/{file}")).await {
        Ok(js) => Ok(([(header::CONTENT_TYPE, "text/javascript; charset=utf-8"), (header::CACHE_CONTROL, "private, max-age=86400")], js).into_response()),
        Err(_) => Ok(fail(StatusCode::NOT_FOUND, "Not found.")),
    }
}

/// Logs every answer that turned someone away from the game (401, 403), at most once a minute per device, address
/// and answer, so a busy page can't flood the log.
pub async fn guard_log(State(app): State<App>, req: axum::extract::Request, next: axum::middleware::Next) -> axum::response::Response {
    let path = req.uri().path().to_string();
    let game = path.starts_with("/arcade/wild-adventures");
    let h = if game { Some(req.headers().clone()) } else { None };
    let res = next.run(req).await;
    let status = res.status();
    let Some(h) = h else { return res };
    if status != StatusCode::UNAUTHORIZED && status != StatusCode::FORBIDDEN {
        return res;
    }
    let who = crate::store::viewer_hash(&h);
    let now = crate::unix_now();
    static SEEN: std::sync::LazyLock<std::sync::Mutex<std::collections::HashMap<String, i64>>> = std::sync::LazyLock::new(Default::default);
    let key = format!("{who}|{path}|{}", status.as_u16());
    if let Ok(mut seen) = SEEN.lock() {
        if seen.get(&key).is_some_and(|t| now - t < 60) {
            return res;
        }
        if seen.len() > 5000 {
            seen.clear();
        }
        seen.insert(key, now);
    }
    tokio::spawn(async move {
        let member = current(&app, &h).await.ok().flatten().map_or(0, |m| m.id);
        let what = if status == StatusCode::UNAUTHORIZED { "Not signed in" } else { "Not let in" };
        let short = who.chars().take(10).collect::<String>();
        let _ = with_db(&app, move |c| wild::log_access(c, now, member, &short, what, &path)).await;
    });
    res
}

/// Wild Adventures is for the vault's admins and the trainers they let in (the owner, 21 Nov 2026). Everyone else is
/// turned away from every game address (and asks for access on the game's page).
async fn locked_out(app: &App, m: &marcuru_rs::members::Member) -> Result<Option<axum::response::Response>, (StatusCode, String)> {
    if m.role == "admin" {
        return Ok(None);
    }
    let id = m.id;
    let s = with_db(app, move |c| wild::access_status(c, id)).await?;
    Ok(if s == "granted" { None } else { Some(fail(StatusCode::FORBIDDEN, "Wild Adventures is invite-only for now. Ask for access on the game's page.")) })
}

/// `POST /arcade/wild-adventures/request`: a trainer asks to play; the vault's admins hear about it in their bell.
pub async fn request(State(app): State<App>, h: HeaderMap) -> Res {
    let m = match acting(&app, &h).await? {
        Ok(m) => m,
        Err(r) => return Ok(r),
    };
    if m.role == "admin" {
        return Ok(ok(json!({ "ok": true, "text": "You can already play." })));
    }
    let (id, name) = (m.id, m.name.clone());
    let now = crate::unix_now();
    let asked = with_db(&app, move |c| {
        let fresh = wild::access_status(c, id)? != "requested";
        let asked = wild::request_access(c, id, now)?;
        if asked && fresh {
            let mut st = c.prepare("SELECT id FROM members WHERE role='admin' AND blocked=0")?;
            let admins: Vec<i64> = st.query_map([], |r| r.get(0))?.collect::<Result<_, _>>()?;
            for a in admins {
                marcuru_rs::sellers::notify_from(c, a, id, "announcement", "wild-access", &format!("{name} asked to play Wild Adventures."), "/admin/wild-access")?;
            }
        }
        Ok(asked)
    })
    .await?;
    Ok(ok(json!({ "ok": true, "text": if asked { "Request sent! We'll let you know as soon as you're in." } else { "You can already play." } })))
}

/// The data version the page asks for: the data's own, and the rarity form's changes.
fn data_v() -> String {
    format!("{DATA_V}.{}", wild::tier_rev())
}

pub async fn data(State(app): State<App>, h: HeaderMap) -> Res {
    let m = match signed(current(&app, &h).await?) {
        Ok(m) => m,
        Err(r) => return Ok(r),
    };
    if let Some(r) = locked_out(&app, &m).await? {
        return Ok(r);
    }
    Ok(([(header::CONTENT_TYPE, "application/json"), (header::CACHE_CONTROL, "private, max-age=86400")], wild::data_json()).into_response())
}

pub async fn save(State(app): State<App>, h: HeaderMap) -> Res {
    let Some(m) = current(&app, &h).await? else {
        return Ok(fail(StatusCode::UNAUTHORIZED, "Log in to play."));
    };
    if let Some(r) = locked_out(&app, &m).await? {
        return Ok(r);
    }
    let now = crate::unix_now();
    let s = with_db(&app, move |c| wild::load(c, m.id)).await?;
    Ok(ok(json!({ "save": wild::view(&s, now), "badges": badges(), "items": items() })))
}

fn badges() -> Value {
    json!(wild::BADGES.iter().map(|b| json!({ "key": b.0, "name": b.1, "how": b.2 })).collect::<Vec<_>>())
}
fn items() -> Value {
    let mut v: Vec<Value> = wild::ITEMS.iter().map(|i| json!({ "key": i.0, "name": i.1, "price": i.2, "tier": wild::item_tier(i.0) })).collect();
    v.extend(wild::RARE_ITEMS.iter().map(|i| json!({ "key": i.0, "name": i.1, "price": i.2, "rare": true, "tier": wild::item_tier(i.0) })));
    json!(v)
}

/// Requests a minute, per trainer: plenty for play, not enough to hammer the server.
const PER_MINUTE: u32 = 240;

pub async fn action(State(app): State<App>, h: HeaderMap, Path(what): Path<String>, Json(body): Json<Value>) -> Res {
    let m = match acting(&app, &h).await? {
        Ok(m) => m,
        Err(r) => return Ok(r),
    };
    if let Some(r) = locked_out(&app, &m).await? {
        return Ok(r);
    }
    let now = crate::unix_now();
    let minute = now / 60;
    // Release 18j: an error on the player's device, written to the server's log (the owner could not see why a player
    // got stuck). At most a few a minute.
    if what == "oops" {
        if !crate::community::over_limit(&app, format!("oops|{}", m.id), 6) {
            let msg: String = text(&body, "msg").chars().take(300).collect();
            let at: String = text(&body, "at").chars().take(600).collect();
            tracing::warn!(member = m.id, mode = %text(&body, "mode"), map = %text(&body, "map"), "wild client error: {msg} | {at}");
        }
        return Ok(ok(json!({ "ok": true })));
    }
    let key = format!("wild|{}|{minute}", m.id);
    let n = app.limits.get(&key).unwrap_or(0) + 1;
    app.limits.insert(key, n);
    if n > PER_MINUTE {
        return Ok(fail(StatusCode::TOO_MANY_REQUESTS, "Slow down a little, then try again."));
    }
    let id = m.id;
    let result = with_db(&app, move |c| {
        let tx = rusqlite::Transaction::new_unchecked(c, rusqlite::TransactionBehavior::Immediate)?;
        if matches!(what.as_str(), "encounter" | "engage") && wild::pvp::busy(&tx, id)? {
            return Ok(Err("You're in a trainer battle.".to_string()));
        }
        let mut s = wild::load(&tx, id)?;
        if what == "grand_battle" {
            s.grand_foes = wild::grand_foes(&tx, id, now)?;
        }
        if what == "house_go" {
            s.houses_owned = tx.prepare("SELECT house FROM wild_houses WHERE owner=?1 AND slot=?2")?.query_map(rusqlite::params![id, s.slot], |r| r.get::<_, i64>(0))?.collect::<Result<Vec<_>, _>>()?.into_iter().map(|h| h as u32).collect();
        }
        let locked = wild::locked_mons(&tx, id)?;
        // Release 20b: worn ground. Each step a trainer reports wears its patch of floor; the more worn, the less often a
        // wild Pokémon turns up there (src/wild/floor.rs). A wild Pokémon that doesn't turn up just doesn't: no message.
        let was = (s.map.clone(), s.x, s.y);
        // Release 20e: the cable car (one gondola for every trainer, so it is decided here, with the database).
        if what == "cable" {
            let out = wild::cable::board(&tx, &mut s, id, now);
            if out.is_ok() {
                s.rev += 1;
                wild::store(&tx, id, &s, now)?;
            }
            tx.commit()?;
            return Ok(out.map(|ev| json!({ "events": ev, "save": wild::view(&s, now) })));
        }
        if what == "encounter" && body.get("map").is_some() {
            let (x, y) = (body["x"].as_i64().unwrap_or(0).clamp(0, 400) as i32, body["y"].as_i64().unwrap_or(0).clamp(0, 400) as i32);
            let share = wild::floor::share(wild::floor::wear(&tx, &text(&body, "map"), x, y, now)?);
            if f64::from(Rng::new().below(10_000)) >= share * 10_000.0 {
                tx.commit()?;
                return Ok(Ok(json!({ "events": [], "save": wild::view(&s, now) })));
            }
        }
        let mut out = run(&mut s, &what, &body, now, &locked);
        if what == "pos" && out.is_ok() && s.map == was.0 && !s.riding.starts_with("fly:") {
            let steps = f64::from((s.x - was.1).abs() + (s.y - was.2).abs());
            wild::floor::walked(&tx, &s.map, s.x, s.y, steps, now)?;
        }
        if out.is_ok() {
            s.rev += 1;
            wild::store(&tx, id, &s, now)?;
            here_card(id, &s);
        }
        // Release 23j: a Warden beaten counts toward the region's Hearth Flare, for everyone.
        if let Ok(ev) = &mut out {
            if let Some(r) = ev.iter().find(|e| e["t"] == "warden_won").and_then(|e| e["region"].as_u64()) {
                if let Some(fe) = wild::warden_won(&tx, r as usize, id, now)? {
                    ev.push(fe);
                }
            }
        }
        // Release 19e: a Daily Cup champion goes on the arena's board; release 19f: a Grand Tournament entry and result.
        if let Ok(ev) = &out {
            if ev.iter().any(|e| e["t"] == "grand_entered") {
                wild::grand_store(&tx, id, &s.name, &wild::grand_snapshot(&s), now)?;
            }
            if let Some(e) = ev.iter().find(|e| e["t"] == "grand_result") {
                wild::grand_record(&tx, id, &s.name, e["won"].as_u64().unwrap_or(0) as u32, e["done"].as_bool() == Some(true), now)?;
            }
            if let Some(e) = ev.iter().find(|e| e["t"] == "cup_champion") {
                let team: Vec<String> = s.party.iter().filter_map(|i| s.mons.iter().find(|m| m.id == *i)).map(|m| m.sp.clone()).collect();
                wild::record_cup(&tx, id, &s.name, e["arena"].as_str().unwrap_or(""), &team, now)?;
            }
        }
        tx.commit()?;
        // Release 18j: a position save answers with its events alone (the whole save, 150 KB for a big collection, went
        // back every few steps).
        if what == "pos" {
            return Ok(out.map(|ev| json!({ "events": ev, "rev": s.rev })));
        }
        Ok(out.map(|ev| json!({ "events": ev, "save": wild::view(&s, now) })))
    })
    .await?;
    Ok(match result {
        Ok(v) => ok(v),
        Err(why) => fail(StatusCode::BAD_REQUEST, &why),
    })
}

fn text(body: &Value, k: &str) -> String {
    body[k].as_str().unwrap_or("").to_string()
}

fn run(s: &mut Save, what: &str, body: &Value, now: i64, locked: &[u64]) -> Result<Vec<Value>, String> {
    let mut rng = Rng::new();
    let needs_start = !matches!(what, "character" | "reset");
    if needs_start && s.look.is_empty() {
        return Err("Choose your character first.".into());
    }
    match what {
        "character" => wild::set_character(s, &text(body, "look"), &text(body, "name"), now).map(|_| vec![]),
        "starter" => wild::choose_starter(s, &text(body, "starter"), now, &mut rng),
        "intro" => {
            s.intro = true;
            Ok(vec![])
        }
        "pos" => {
            let map = text(body, "map");
            let (x, y) = (body["x"].as_i64().unwrap_or(0).clamp(0, 400) as i32, body["y"].as_i64().unwrap_or(0).clamp(0, 400) as i32);
            match wild::move_to(s, &map, x, y, now) {
                Ok(()) => {
                    s.dir = ["up", "down", "left", "right"].iter().find(|d| **d == text(body, "dir")).unwrap_or(&"down").to_string();
                    wild::keep_riding(s, &text(body, "ride"));
                    Ok(vec![])
                }
                // Too far, too fast: the trainer stays where the server last had them.
                Err(_) => Ok(vec![json!({ "t": "snap", "map": s.map, "x": s.x, "y": s.y })]),
            }
        }
        // Release 18j: your house door is a tunnel (release 17f); the jump that follows is allowed.
        "house_go" => { let owned = s.houses_owned.clone(); wild::house_go(s, body["house"].as_u64().unwrap_or(0) as u32, &owned, now) }
        "travel" => wild::travel(s, body["mon"].as_u64().unwrap_or(0), &text(body, "town"), now),
        "rescue" => wild::rescue(s, now),
        "encounter" => {
            if s.starter.is_empty() {
                return Err("Choose your starter first.".into());
            }
            if s.battle.is_some() {
                return Err("Finish the battle first.".into());
            }
            if now - s.last_encounter < 2 {
                return Err("Nothing here right now.".into());
            }
            if body.get("map").is_some() {
                let (x, y) = (body["x"].as_i64().unwrap_or(0).clamp(0, 400) as i32, body["y"].as_i64().unwrap_or(0).clamp(0, 400) as i32);
                if wild::move_to(s, &text(body, "map"), x, y, now).is_err() {
                    return Err("Nothing here right now.".into());
                }
            }
            wild::spawn(s, &text(body, "area"), &text(body, "biome"), now, &mut rng)
        }
        "engage" => wild::engage(s, body["mon"].as_u64().unwrap_or(0), now),
        "rift" => wild::rift_encounter(s, &text(body, "area"), now, &mut rng),
        "oath" => wild::swear(s, &text(body, "age"), now),
        // The secret places (release 16h).
        "story" => wild::secret_tell(s, &text(body, "secret"), now),
        "featured" => wild::secret_battle(s, &text(body, "secret"), body["mon"].as_u64().unwrap_or(0), now, &mut rng),
        "challenge" => wild::challenge(s, &text(body, "npc"), body["mon"].as_u64().unwrap_or(0), now, &mut rng),
        // Release 18g: travel with Pokémon, and the way out when stuck.
        "ride" => wild::ride(s, body["mon"].as_u64().unwrap_or(0), &text(body, "kind")),
        "solve" => wild::solve(s, &text(body, "secret")),
        "visit" => wild::visit(s, &text(body, "area"), now, &mut rng),
        "leave" => wild::leave(s),
        "buddy" => wild::set_buddy(s, body["mon"].as_u64().unwrap_or(0), now),
        "walk" => wild::buddy_walk(s, body["steps"].as_u64().unwrap_or(0).min(1000) as u32, now, &mut rng),
        "deposit" if locked.contains(&body["mon"].as_u64().unwrap_or(0)) => Err("That Pokémon is in a trade offer. Cancel the offer first.".into()),
        "deposit" => wild::deposit(s, body["mon"].as_u64().unwrap_or(0), body["hours"].as_u64().unwrap_or(0) as u32, &text(body, "focus"), &text(body, "site"), now),
        "claim" => wild::claim(s, body["mon"].as_u64().unwrap_or(0), now, &mut rng),
        "evolve" => wild::evolve_now(s, body["mon"].as_u64().unwrap_or(0), now),
        // Release 19b: Poké Tools.
        "tool_buy" => wild::tool_buy_n(s, &text(body, "key"), body["qty"].as_u64().unwrap_or(1) as u32, body["at"].as_str() == Some("mart")),
        // Release 19c: breaking things.
        // Release 19d: a gym's guide hands out its tools.
        "gym_kit" => wild::gym_kit(s, &text(body, "gym"), now),
        // Release 23e: the world's story.
        "story_talk" => wild::story_talk(s, &text(body, "who"), now),
        "story_choose" => wild::story_choose(s, &text(body, "line"), body["choice"].as_u64().unwrap_or(99) as usize, now),
        "story_read" => wild::story_read(s, &text(body, "id"), now),
        // Release 19e: the arenas.
        "cup_battle" => wild::cup_battle(s, &text(body, "arena"), body["mon"].as_u64().unwrap_or(0), now, &mut rng),
        "ap_buy" => wild::ap_buy(s, &text(body, "key")),
        // Release 19f: the Grand Tournament.
        "grand_register" => {
            let ids: Vec<u64> = body["mons"].as_array().map(|a| a.iter().filter_map(|x| x.as_u64()).collect()).unwrap_or_default();
            wild::grand_register(s, &ids, now)
        }
        "grand_battle" => wild::grand_battle(s, body["mon"].as_u64().unwrap_or(0), now),
        "break" => wild::break_it(s, &text(body, "id"), body["mon"].as_u64().unwrap_or(0), &text(body, "tool"), now, &mut rng),
        "tool_uplift" => wild::tool_uplift(s, &text(body, "key")),
        "tool_equip" => wild::tool_equip(s, body["mon"].as_u64().unwrap_or(0), &text(body, "key")),
        "tool_unequip" => wild::tool_unequip(s, body["mon"].as_u64().unwrap_or(0), &text(body, "key")),
        "nickname" => wild::set_nickname(s, body["mon"].as_u64().unwrap_or(0), body["name"].as_str().unwrap_or("")),
        "forage" => wild::forage(s, body["steps"].as_u64().unwrap_or(0).min(200) as u32, &text(body, "kind"), now, &mut rng),
        "evolve_answer" => wild::evolve_answer(s, body["mon"].as_u64().unwrap_or(0), body["yes"].as_bool() == Some(true), now),
        "reset" => {
            if body["confirm"].as_bool() != Some(true) {
                return Err("Confirm to start over.".into());
            }
            wild::reset(s)
        }
        "act" => {
            let a: Action = serde_json::from_value(body.clone()).map_err(|_| "Choose what to do.".to_string())?;
            // The same turn sent twice (a double tap, a slow connection) is played once (release 10e).
            if let (Some(t), Some(b)) = (body["turn"].as_u64(), s.battle.as_ref()) {
                if t != u64::from(b.turn) {
                    return Err("That turn has already been played.".into());
                }
            }
            wild::act(s, a, now, &mut rng)
        }
        "learn" => {
            let forget = body["forget"].as_u64().map(|f| f as usize);
            wild::answer_learn(s, body["mon"].as_u64().unwrap_or(0), &text(body, "move"), forget)
        }
        "heal" => {
            let chosen: Vec<u64> = body["mons"].as_array().map(|a| a.iter().filter_map(|x| x.as_u64()).collect()).unwrap_or_default();
            wild::heal_at_center(s, &chosen)
        }
        "heal_quote" => wild::heal_quote(s),
        "transfers" => wild::transfer_list(s, locked),
        "transfer" => wild::transfer(s, body["mon"].as_u64().unwrap_or(0), body["sure"].as_bool().unwrap_or(false), body["notice_ok"].as_bool().unwrap_or(false), locked),
        "transfer_many" => {
            let ids: Vec<u64> = body["ids"].as_array().map(|a| a.iter().filter_map(|v| v.as_u64()).collect()).unwrap_or_default();
            wild::transfer_many(s, &ids, body["notice_ok"].as_bool().unwrap_or(false), locked)
        }
        "buy" => wild::buy(s, &text(body, "item"), body["qty"].as_u64().unwrap_or(1) as u32, now),
        "use" => wild::use_item(s, &text(body, "item"), body["mon"].as_u64().unwrap_or(0), now, &mut rng),
        "favorites" => {
            let ids: Vec<u64> = body["ids"].as_array().map(|a| a.iter().filter_map(|v| v.as_u64()).collect()).unwrap_or_default();
            wild::set_favorites(s, &ids)
        }
        "inbox_seen" => {
            s.inbox.clear();
            Ok(vec![])
        }
        "party" => {
            let ids: Vec<u64> = body["ids"].as_array().map(|a| a.iter().filter_map(|v| v.as_u64()).collect()).unwrap_or_default();
            wild::set_party(s, &ids).map(|_| vec![])
        }
        // Release 36a: three teams.
        "team" => {
            let ids: Vec<u64> = body["ids"].as_array().map(|a| a.iter().filter_map(|v| v.as_u64()).collect()).unwrap_or_default();
            wild::set_team(s, body["team"].as_u64().unwrap_or(99) as usize, &ids)
        }
        "team_choose" => wild::choose_team(s, body["team"].as_u64().unwrap_or(99) as usize),
        _ => Err("That isn't something you can do here.".into()),
    }
}

/// `POST /admin/wild/coins` with `{"name": "Hayme", "add": 10000}`: the vault's team adds coins to a trainer's game.
pub async fn admin_coins(State(app): State<App>, h: HeaderMap, Json(body): Json<Value>) -> Res {
    if !crate::admin::authed(&app, &h) {
        return Ok(fail(StatusCode::FORBIDDEN, "Only the vault's admins can do that."));
    }
    let name = text(&body, "name");
    let add = body["add"].as_i64().unwrap_or(0).clamp(-1_000_000, 1_000_000);
    let now = crate::unix_now();
    let admin = current(&app, &h).await?.map(|m| m.id).unwrap_or(0);
    let out = with_db(&app, move |c| {
        use rusqlite::OptionalExtension;
        let Some((id, member_name)) = c.query_row("SELECT id, name FROM members WHERE lower(name)=lower(?1)", [&name], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?))).optional()? else { return Ok(Err("No trainer by that name.".to_string())) };
        let mut s = wild::load(c, id)?;
        if s.look.is_empty() {
            return Ok(Err("That trainer hasn't started Wild Adventures yet.".to_string()));
        }
        s.money = (s.money as i64 + add).max(0) as u64;
        wild::store(c, id, &s, now)?;
        if add != 0 {
            let line = if add > 0 { format!("gave {add} coins to {member_name} (now {})", s.money) } else { format!("took {} coins from {member_name} (now {})", -add, s.money) };
            wild::log_admin(c, now, admin, &line)?;
        }
        Ok(Ok(json!({ "ok": true, "member": id, "money": s.money })))
    })
    .await?;
    Ok(match out {
        Ok(v) => ok(v),
        Err(why) => fail(StatusCode::BAD_REQUEST, &why),
    })
}

/// `POST /admin/wild/pass` {name, on}: every region open to that player whatever their Trainer Level, or back to normal.
pub async fn admin_pass(State(app): State<App>, h: HeaderMap, Json(body): Json<Value>) -> Res {
    if !crate::admin::authed(&app, &h) {
        return Ok(fail(StatusCode::FORBIDDEN, "Only the vault's admins can do that."));
    }
    let name = text(&body, "name");
    let on = body["on"].as_bool().unwrap_or(false);
    let now = crate::unix_now();
    let admin = current(&app, &h).await?.map(|m| m.id).unwrap_or(0);
    let out = with_db(&app, move |c| {
        use rusqlite::OptionalExtension;
        let Some((id, member_name)) = c.query_row("SELECT id, name FROM members WHERE lower(name)=lower(?1)", [&name], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?))).optional()? else { return Ok(Err("No trainer by that name.".to_string())) };
        let mut s = wild::load(c, id)?;
        if s.look.is_empty() {
            return Ok(Err("That trainer hasn't started Wild Adventures yet.".to_string()));
        }
        let was = s.pass;
        s.pass = on;
        wild::store(c, id, &s, now)?;
        if was != on {
            wild::log_admin(c, now, admin, &if on { format!("opened every region for {member_name}") } else { format!("set {member_name} back to the usual Trainer Levels") })?;
        }
        Ok(Ok(json!({ "ok": true, "pass": on, "text": if on { format!("Every region is open to {} now. Reload the game to see it.", s.name) } else { format!("{} needs the usual Trainer Levels again.", s.name) } })))
    })
    .await?;
    Ok(match out {
        Ok(v) => ok(v),
        Err(why) => fail(StatusCode::BAD_REQUEST, &why),
    })
}

// ---------------------------------------------------------------- Other Trainers and trading (the owner, 21 Nov 2026)

fn signed(m: Option<marcuru_rs::members::Member>) -> Result<marcuru_rs::members::Member, axum::response::Response> {
    m.ok_or_else(|| fail(StatusCode::UNAUTHORIZED, "Log in to play."))
}

/// `GET /arcade/wild-adventures/trainers`: every trainer in the game, with their card (the 5 Pokémon they show).
pub async fn trainers(State(app): State<App>, h: HeaderMap) -> Res {
    let me = match signed(current(&app, &h).await?) {
        Ok(m) => {
            if let Some(r) = locked_out(&app, &m).await? {
                return Ok(r);
            }
            m.id
        }
        Err(r) => return Ok(r),
    };
    let list = with_db(&app, move |c| {
        let mut st = c.prepare("SELECT member_id, data FROM wild_saves ORDER BY level DESC, caught DESC LIMIT 300")?;
        let rows: Vec<(i64, String)> = st.query_map([], |r| Ok((r.get(0)?, r.get(1)?)))?.collect::<Result<_, _>>()?;
        let mut out = vec![];
        for (id, raw) in rows {
            let Ok(mut s) = serde_json::from_str::<Save>(&raw) else { continue };
            wild::upgrade(&mut s);
            if s.look.is_empty() || s.starter.is_empty() {
                continue;
            }
            out.push(json!({
                "id": id, "me": id == me, "name": s.name, "look": s.look, "level": s.level(), "rank": wild::rank(s.level()), "caught": s.caught.len(), "badges": s.badges.len(),
                "shown": wild::shown(&s).into_iter().map(wild::mon_mini).collect::<Vec<_>>(), "can_trade": s.level() >= wild::TRADE_MIN_LEVEL,
            }));
        }
        Ok(out)
    })
    .await?;
    Ok(ok(json!({ "trainers": list, "trade_min": wild::TRADE_MIN_LEVEL })))
}

/// `GET /arcade/wild-adventures/trainers/{id}`: one trainer's Pokémon, to choose what to ask for in a trade.
pub async fn trainer_mons(State(app): State<App>, h: HeaderMap, Path(id): Path<i64>) -> Res {
    match signed(current(&app, &h).await?) {
        Ok(m) => {
            if let Some(r) = locked_out(&app, &m).await? {
                return Ok(r);
            }
        }
        Err(r) => return Ok(r),
    }
    let out = with_db(&app, move |c| {
        let s = wild::load(c, id)?;
        let locked = wild::locked_mons(c, id)?;
        Ok(json!({
            "id": id, "name": s.name, "look": s.look, "level": s.level(), "can_trade": s.level() >= wild::TRADE_MIN_LEVEL,
            "mons": s.mons.iter().filter(|m| !m.away && !locked.contains(&m.id)).map(wild::mon_mini).collect::<Vec<_>>(),
        }))
    })
    .await?;
    Ok(ok(out))
}

fn mon_of(s: &Save, id: u64) -> Option<&marcuru_rs::wild::Mon> {
    s.mons.iter().find(|m| m.id == id)
}

/// `GET /arcade/wild-adventures/trades`: the trainer's trades, newest first.
pub async fn trades(State(app): State<App>, h: HeaderMap) -> Res {
    let me = match signed(current(&app, &h).await?) {
        Ok(m) => {
            if let Some(r) = locked_out(&app, &m).await? {
                return Ok(r);
            }
            m.id
        }
        Err(r) => return Ok(r),
    };
    let now = crate::unix_now();
    let list = with_db(&app, move |c| {
        wild::expire_trades(c, now)?;
        let mut st = c.prepare("SELECT id, from_id, to_id, give, want, give_snap, want_snap, status, created, note FROM wild_trades WHERE from_id=?1 OR to_id=?1 ORDER BY id DESC LIMIT 40")?;
        type Row = (i64, i64, i64, i64, i64, String, String, String, i64, String);
        let rows: Vec<Row> = st.query_map([me], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?, r.get(5)?, r.get(6)?, r.get(7)?, r.get(8)?, r.get(9)?)))?.collect::<Result<_, _>>()?;
        let mut saves: std::collections::HashMap<i64, Save> = std::collections::HashMap::new();
        let mut out = vec![];
        for (id, from, to, give, want, gs, ws, status, created, note) in rows {
            for m in [from, to] {
                if !saves.contains_key(&m) {
                    saves.insert(m, wild::peek(c, m)?);
                }
            }
            let (fs, ts) = (&saves[&from], &saves[&to]);
            let open = status == "offered" || status == "accepted";
            let pick = |s: &Save, mon: i64, snap: &str| -> Value {
                match mon_of(s, mon as u64) {
                    Some(m) if open => wild::mon_mini(m),
                    _ => {
                        let mut it = snap.split('|');
                        let sp = it.next().unwrap_or("");
                        let d = wild::DATA.species.get(sp);
                        json!({ "id": mon, "sp": sp, "dex": d.map_or(0, |x| x.id), "name": d.map(|x| x.name.clone()), "level": it.next().and_then(|l| l.parse::<u32>().ok()), "shiny": it.next() == Some("true") })
                    }
                }
            };
            out.push(json!({
                "id": id, "status": status, "mine": from == me, "created": created, "expires": created + wild::TRADE_HOURS * 3600, "note": note,
                "from": { "id": from, "name": fs.name, "look": fs.look }, "to": { "id": to, "name": ts.name, "look": ts.look },
                "give": pick(fs, give, &gs), "want": pick(ts, want, &ws),
            }));
        }
        Ok(out)
    })
    .await?;
    Ok(ok(json!({ "trades": list })))
}

/// `POST /arcade/wild-adventures/trade/{op}`: offer {to, give, want, rare_ok}, accept {id, rare_ok}, confirm {id},
/// decline {id}, cancel {id}. Everything happens in one database transaction, so a trade is all or nothing.
pub async fn trade(State(app): State<App>, h: HeaderMap, Path(op): Path<String>, Json(body): Json<Value>) -> Res {
    let m = match acting(&app, &h).await? {
        Ok(m) => m,
        Err(r) => return Ok(r),
    };
    if let Some(r) = locked_out(&app, &m).await? {
        return Ok(r);
    }
    let now = crate::unix_now();
    let key = format!("wild|{}|{}", m.id, now / 60);
    let n = app.limits.get(&key).unwrap_or(0) + 1;
    app.limits.insert(key, n);
    if n > PER_MINUTE {
        return Ok(fail(StatusCode::TOO_MANY_REQUESTS, "Slow down a little, then try again."));
    }
    let me = m.id;
    let out = with_db(&app, move |c| {
        let tx = rusqlite::Transaction::new_unchecked(c, rusqlite::TransactionBehavior::Immediate)?;
        wild::expire_trades(&tx, now)?;
        let r = trade_op(&tx, me, &op, &body, now);
        match r {
            Ok(v) => {
                tx.commit()?;
                Ok(Ok(v))
            }
            Err(e) => {
                // A trade found changed is closed for good, even though nothing else happened.
                if let Some(id) = e.strip_prefix("CHANGED:") {
                    let id: i64 = id.split(':').next().and_then(|x| x.parse().ok()).unwrap_or(0);
                    tx.execute("UPDATE wild_trades SET status='failed', note='A Pokémon changed after the offer was made.', updated=?2 WHERE id=?1", rusqlite::params![id, now])?;
                    tx.commit()?;
                    return Ok(Err("One of the Pokémon changed after the offer was made (it levelled up, evolved or left), so this trade is off. Make a new offer if you still want to trade.".to_string()));
                }
                Ok(Err(e))
            }
        }
    })
    .await?;
    Ok(match out {
        Ok(v) => ok(v),
        Err(why) => fail(StatusCode::BAD_REQUEST, &why),
    })
}

fn bell(c: &rusqlite::Connection, to: i64, from: i64, group: &str, msg: &str) {
    let _ = marcuru_rs::sellers::notify_from(c, to, from, "wild", group, msg, "/arcade/wild-adventures");
}

fn trade_op(c: &rusqlite::Connection, me: i64, op: &str, body: &Value, now: i64) -> Result<Value, String> {
    let db = |e: rusqlite::Error| e.to_string();
    let id = body["id"].as_i64().unwrap_or(0);
    let rare_ok = body["rare_ok"].as_bool() == Some(true);
    let row = |c: &rusqlite::Connection| -> Result<(i64, i64, u64, u64, String, String, String), String> {
        use rusqlite::OptionalExtension;
        c.query_row("SELECT from_id, to_id, give, want, give_snap, want_snap, status FROM wild_trades WHERE id=?1", [id], |r| {
            Ok((r.get(0)?, r.get(1)?, r.get::<_, i64>(2)? as u64, r.get::<_, i64>(3)? as u64, r.get(4)?, r.get(5)?, r.get(6)?))
        })
        .optional()
        .map_err(db)?
        .ok_or_else(|| "That trade isn't there.".to_string())
    };
    let set = |c: &rusqlite::Connection, status: &str| -> Result<(), String> {
        c.execute("UPDATE wild_trades SET status=?2, updated=?3 WHERE id=?1", rusqlite::params![id, status, now]).map(|_| ()).map_err(db)
    };
    // Both Pokémon as they are now, checked against what the offer was made on.
    let still = |fs: &Save, give: u64, gs: &str, ts: &Save, want: u64, ws: &str| -> Result<(), String> {
        let same = mon_of(fs, give).is_some_and(|m| wild::snapshot(m) == gs) && mon_of(ts, want).is_some_and(|m| wild::snapshot(m) == ws);
        if same { Ok(()) } else { Err(format!("CHANGED:{id}")) }
    };
    let rare_needed = |m: &marcuru_rs::wild::Mon| wild::trade_class(m) != "Ordinary";
    match op {
        "offer" => {
            let to = body["to"].as_i64().unwrap_or(0);
            let (give, want) = (body["give"].as_u64().unwrap_or(0), body["want"].as_u64().unwrap_or(0));
            if to == me {
                return Err("Choose another trainer.".into());
            }
            if !may_trade(me, to, now) {
                return Err("Trades start in person: stand next to the trainer in the game and press A.".into());
            }
            let mine = wild::load(c, me).map_err(db)?;
            let theirs = wild::load(c, to).map_err(db)?;
            if theirs.look.is_empty() {
                return Err("That trainer isn't in Wild Adventures.".into());
            }
            if theirs.level() < wild::TRADE_MIN_LEVEL {
                return Err(format!("{} needs Trainer Level {} to trade.", theirs.name, wild::TRADE_MIN_LEVEL));
            }
            wild::can_trade(&mine, give, &wild::locked_mons(c, me).map_err(db)?)?;
            wild::can_trade(&theirs, want, &wild::locked_mons(c, to).map_err(db)?).map_err(|e| format!("{}: {e}", theirs.name))?;
            let (g, w) = (mon_of(&mine, give).expect("checked"), mon_of(&theirs, want).expect("checked"));
            wild::check_pair(g, w)?;
            if rare_needed(g) && !rare_ok {
                return Err("Tick the box to confirm this rare trade.".into());
            }
            let open: i64 = c.query_row("SELECT COUNT(*) FROM wild_trades WHERE from_id=?1 AND status IN ('offered','accepted')", [me], |r| r.get(0)).map_err(db)?;
            if open >= 10 {
                return Err("You have 10 open offers. Wait for answers or cancel some first.".into());
            }
            c.execute(
                "INSERT INTO wild_trades(from_id, to_id, give, want, give_snap, want_snap, status, created, updated) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'offered', ?7, ?7)",
                rusqlite::params![me, to, give as i64, want as i64, wild::snapshot(g), wild::snapshot(w), now],
            ).map_err(db)?;
            let tid = c.last_insert_rowid();
            bell(c, to, me, &format!("wild-trade-{tid}"), &format!("{} wants to trade their {} for your {} in Wild Adventures.", mine.name, g.data().name, w.data().name));
            Ok(json!({ "ok": true, "id": tid, "text": format!("Offer sent to {}. They have 24 hours to answer.", theirs.name) }))
        }
        "accept" => {
            let (from, to, give, want, gs, ws, status) = row(c)?;
            if to != me || status != "offered" {
                return Err("This offer can't be accepted.".into());
            }
            let (fs, ts) = (wild::load(c, from).map_err(db)?, wild::load(c, to).map_err(db)?);
            still(&fs, give, &gs, &ts, want, &ws)?;
            let w = mon_of(&ts, want).expect("checked");
            if rare_needed(w) && !rare_ok {
                return Err("Tick the box to confirm this rare trade.".into());
            }
            let fee = wild::trade_fee(mon_of(&fs, give).expect("checked"));
            if ts.money < fee {
                return Err(format!("The fee for your side is {fee} coins, and you have {}.", ts.money));
            }
            set(c, "accepted")?;
            bell(c, from, me, &format!("wild-trade-{id}"), &format!("{} accepted your Wild Adventures trade. Confirm it to finish.", ts.name));
            Ok(json!({ "ok": true, "text": format!("Accepted. {} confirms it to finish the trade.", fs.name) }))
        }
        "confirm" => {
            let (from, to, give, want, gs, ws, status) = row(c)?;
            if from != me || status != "accepted" {
                return Err("This trade isn't waiting for you.".into());
            }
            let (mut fs, mut ts) = (wild::load(c, from).map_err(db)?, wild::load(c, to).map_err(db)?);
            still(&fs, give, &gs, &ts, want, &ws)?;
            let others = |c: &rusqlite::Connection, who: i64, mon: u64| -> Result<Vec<u64>, String> { Ok(wild::locked_mons(c, who).map_err(db)?.into_iter().filter(|x| *x != mon).collect()) };
            wild::can_trade(&fs, give, &others(c, from, give)?)?;
            wild::can_trade(&ts, want, &others(c, to, want)?).map_err(|e| format!("{}: {e}", ts.name))?;
            let (fname, tname) = (fs.name.clone(), ts.name.clone());
            let (note_from, note_to) = wild::execute_trade(&mut fs, give, &mut ts, want, &fname, &tname, now)?;
            ts.inbox.push(note_to);
            wild::store(c, from, &fs, now).map_err(db)?;
            wild::store(c, to, &ts, now).map_err(db)?;
            set(c, "done")?;
            bell(c, to, me, &format!("wild-trade-{id}"), &format!("Your Wild Adventures trade with {fname} is complete!"));
            Ok(json!({ "ok": true, "text": note_from, "save": wild::view(&fs, now) }))
        }
        "decline" | "cancel" => {
            let (from, to, _, _, _, _, status) = row(c)?;
            let ok = if op == "decline" { to == me } else { from == me || to == me };
            if !ok || !(status == "offered" || status == "accepted") {
                return Err("This trade is already closed.".into());
            }
            set(c, if op == "decline" { "declined" } else { "cancelled" })?;
            let other = if from == me { to } else { from };
            let name = wild::load(c, me).map_err(db)?.name;
            bell(c, other, me, &format!("wild-trade-{id}"), &format!("{name} {} the Wild Adventures trade.", if op == "decline" { "declined" } else { "cancelled" }));
            Ok(json!({ "ok": true, "text": if op == "decline" { "Offer declined." } else { "Trade cancelled." } }))
        }
        _ => Err("That isn't something you can do here.".into()),
    }
}

// ---------------------------------------------------------------- the Vault Manager: who may play

#[derive(askama::Template)]
#[template(path = "admin_wild.html")]
struct AccessPage {
    nav: crate::Chrome,
    tab: &'static str,
    /// (member id, site name, avatar, status, asked at, decided at) as text for the page.
    waiting: Vec<(i64, String, String, String)>,
    players: Vec<(i64, String, String, String)>,
    declined: Vec<(i64, String, String, String)>,
    /// Registered trainers who never asked (pending: they can't play until an admin lets them in).
    fresh: Vec<(i64, String, String, String)>,
    /// The newest lines of the access log: (when, who, device, what, address).
    log: Vec<(String, String, String, String, String)>,
    /// What admins changed on this tab (release 17b): (when, admin, what).
    changes: Vec<(String, String, String)>,
}

/// `GET /admin/wild-access`: requests to play Wild Adventures, and who may play (admins only).
pub async fn admin_page(State(app): State<App>, h: HeaderMap) -> Res {
    if !crate::admin::authed(&app, &h) {
        return Ok(axum::response::Redirect::to("/admin/trainers").into_response());
    }
    let page = with_db(&app, |c| {
        let mut st = c.prepare("SELECT a.member_id, m.name, m.avatar, a.status, a.asked_at, a.decided_at FROM wild_access a JOIN members m ON m.id=a.member_id ORDER BY a.asked_at DESC, a.decided_at DESC")?;
        let rows: Vec<(i64, String, String, String, i64, i64)> = st.query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?, r.get(5)?)))?.collect::<Result<_, _>>()?;
        let when = |t: i64| if t > 0 { crate::ops::manila_stamp(t) } else { String::new() };
        let (mut waiting, mut players, mut declined) = (vec![], vec![], vec![]);
        for (id, name, avatar, status, asked, decided) in rows {
            match status.as_str() {
                "requested" => waiting.push((id, name, avatar, format!("Asked {}", when(asked)))),
                "granted" => players.push((id, name, avatar, format!("Let in {}", when(decided)))),
                _ => declined.push((id, name, avatar, format!("Declined {}", when(decided)))),
            }
        }
        let mut st = c.prepare("SELECT m.id, m.name, m.avatar, m.created_at FROM members m WHERE m.blocked=0 AND m.role<>'admin' AND m.id NOT IN (SELECT member_id FROM wild_access) ORDER BY m.created_at DESC LIMIT 200")?;
        let fresh: Vec<(i64, String, String, String)> = st.query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?, r.get::<_, i64>(3)?)))?.collect::<Result<Vec<_>, _>>()?.into_iter().map(|(id, n, a, t)| (id, n, a, format!("Registered {}", when(t)))).collect();
        let log = wild::access_log(c, 60)?.into_iter().map(|(at, member, name, who, what, path)| (when(at), if member == 0 { "Signed Out".to_string() } else if name.is_empty() { format!("Trainer {member}") } else { name }, who, what, path)).collect();
        let changes = wild::admin_log(c, 100)?.into_iter().map(|(at, who, what)| (when(at), who, what)).collect();
        Ok(AccessPage { nav: crate::chrome(c)?, tab: "game", waiting, players, declined, fresh, log, changes })
    })
    .await?;
    Ok(html(render(page)?))
}

/// `POST /admin/wild-access/{member}` with `{"action": "grant" | "deny" | "revoke"}`.
pub async fn admin_decide(State(app): State<App>, h: HeaderMap, Path(member): Path<i64>, Json(body): Json<Value>) -> Res {
    if !crate::admin::authed(&app, &h) {
        return Ok(fail(StatusCode::FORBIDDEN, "Only the vault's admins can do that."));
    }
    let admin = current(&app, &h).await?.map(|m| m.id).unwrap_or(0);
    let what = text(&body, "action");
    let now = crate::unix_now();
    let done = with_db(&app, move |c| {
        let done = wild::decide_access(c, member, &what, admin, now)?;
        if done && what != "grant" {
            if let Ok(mut all) = HERE.lock() {
                all.remove(&member);
            }
        }
        if done && what == "grant" {
            marcuru_rs::sellers::notify_from(c, member, admin, "announcement", "wild-access", "You're in! You can now play Wild Adventures in Vault Arcade.", "/arcade/wild-adventures")?;
        }
        if done {
            let name: String = c.query_row("SELECT name FROM members WHERE id=?1", [member], |r| r.get(0)).unwrap_or_else(|_| format!("Trainer {member}"));
            let line = match what.as_str() { "grant" => format!("let {name} in"), "deny" => format!("declined {name}"), _ => format!("took away {name}'s access") };
            wild::log_admin(c, now, admin, &line)?;
        }
        Ok(done)
    })
    .await?;
    Ok(if done { ok(json!({ "ok": true })) } else { fail(StatusCode::BAD_REQUEST, "Choose Let In or Decline.") })
}

/// `GET /arcade/wild-adventures/leaderboard`: the top trainers by Trainer Level, by Pokédex and by battles won.
pub async fn leaderboard(State(app): State<App>, h: HeaderMap) -> Res {
    let me = match signed(current(&app, &h).await?) {
        Ok(m) => {
            if let Some(r) = locked_out(&app, &m).await? {
                return Ok(r);
            }
            m.id
        }
        Err(r) => return Ok(r),
    };
    let out = with_db(&app, move |c| {
        let mut st = c.prepare("SELECT member_id, data FROM wild_saves")?;
        let rows: Vec<(i64, String)> = st.query_map([], |r| Ok((r.get(0)?, r.get(1)?)))?.collect::<Result<_, _>>()?;
        let mut all: Vec<(i64, Save)> = rows.into_iter().filter_map(|(id, raw)| serde_json::from_str::<Save>(&raw).ok().map(|mut s| { wild::upgrade(&mut s); (id, s) })).filter(|(_, s)| !s.starter.is_empty()).collect();
        let row = |id: i64, s: &Save, value: String| json!({ "id": id, "me": id == me, "name": s.name, "look": s.look, "level": s.level(), "rank": wild::rank(s.level()), "value": value });
        all.sort_by(|a, b| b.1.xp.cmp(&a.1.xp));
        let level: Vec<Value> = all.iter().take(10).map(|(id, s)| row(*id, s, format!("Lv. {} · {} XP", s.level(), s.xp))).collect();
        all.sort_by(|a, b| b.1.caught.len().cmp(&a.1.caught.len()).then(b.1.xp.cmp(&a.1.xp)));
        let dex: Vec<Value> = all.iter().take(10).map(|(id, s)| row(*id, s, format!("{} Caught", s.caught.len()))).collect();
        all.sort_by(|a, b| (b.1.wins + b.1.pvp_wins).cmp(&(a.1.wins + a.1.pvp_wins)).then(b.1.xp.cmp(&a.1.xp)));
        let wins: Vec<Value> = all.iter().take(10).map(|(id, s)| row(*id, s, format!("{} Won", s.wins + s.pvp_wins))).collect();
        Ok(json!({ "level": level, "dex": dex, "wins": wins }))
    })
    .await?;
    Ok(ok(out))
}

// ---------------------------------------------------------------- who is in the game right now
//
// The owner, 21 Nov 2026: "A trainer should be able to see all the trainers and their buddies currently in the game.
// We can see them walking, inside the training center etc." Each open game tells the server where its trainer stands
// about once a second and hears back who else is on the same map. Kept in memory only (one machine): a restart just
// empties it until the next second.

struct Here {
    name: String,
    look: String,
    level: u32,
    rank: &'static str,
    buddy: Option<Value>,
    map: String,
    x: i32,
    y: i32,
    dir: String,
    /// In a battle or a menu: shown standing still.
    busy: bool,
    at: i64,
    /// The last tiles walked, and how many tiles ever, so each game can walk the trainer along the same path.
    trail: std::collections::VecDeque<(i32, i32)>,
    seq: u64,
    /// The trainer's last emote (release 24b): which, when, and a count so the same one twice shows twice.
    emote: &'static str,
    emote_at: i64,
    emote_n: u64,
}
/// The emotes a trainer can show over their head (the owner, 23 Nov 2026: "Happy - angry - sad - excited - etc").
pub const EMOTES: [&str; 12] = ["happy", "laugh", "excited", "love", "wow", "sad", "angry", "cool", "thumbs", "wave", "think", "sleepy"];
/// Seconds an emote shows.
const EMOTE_FOR: i64 = 5;
const TRAIL: usize = 24;

static HERE: std::sync::LazyLock<std::sync::Mutex<std::collections::HashMap<i64, Here>>> = std::sync::LazyLock::new(Default::default);
/// Seconds without word before a trainer leaves everyone's map.
const HERE_FOR: i64 = 12;
/// Updates a minute, per trainer (about one a second, with room).
const HERE_PER_MINUTE: u32 = 150;

fn buddy_card(s: &Save) -> Option<Value> {
    let m = s.mons.iter().find(|m| m.id == s.buddy && s.buddy != 0)?;
    let d = m.data();
    Some(json!({ "dex": d.id, "name": d.name, "shiny": m.shiny, "shape": d.shape }))
}

/// Refreshes the card others see (name, look, level, Buddy) after anything that may change it.
fn here_card(id: i64, s: &Save) {
    if let Ok(mut all) = HERE.lock() {
        if let Some(h) = all.get_mut(&id) {
            h.name.clone_from(&s.name);
            h.look.clone_from(&s.look);
            h.level = s.level();
            h.rank = wild::rank(s.level());
            h.buddy = buddy_card(s);
        }
    }
}

/// `POST /arcade/wild-adventures/here`: where the trainer stands now ({map, x, y, dir, busy}, or {gone: true} on
/// leaving); answers with everyone else on that map ({id, name, look, level, rank, x, y, dir, busy, buddy}) and how
/// many trainers are in the game.
pub async fn here(State(app): State<App>, h: HeaderMap, Json(body): Json<Value>) -> Res {
    let m = match acting(&app, &h).await? {
        Ok(m) => m,
        Err(r) => return Ok(r),
    };
    if let Some(r) = locked_out(&app, &m).await? {
        return Ok(r);
    }
    let now = crate::unix_now();
    let key = format!("wild-here|{}|{}", m.id, now / 60);
    let n = app.limits.get(&key).unwrap_or(0) + 1;
    app.limits.insert(key, n);
    if n > HERE_PER_MINUTE {
        return Ok(fail(StatusCode::TOO_MANY_REQUESTS, "Slow down a little, then try again."));
    }
    let id = m.id;
    if body["gone"].as_bool() == Some(true) {
        if let Ok(mut all) = HERE.lock() {
            all.remove(&id);
        }
        return Ok(ok(json!({ "ok": true })));
    }
    let map = text(&body, "map");
    if !wild::MAPS.contains(&map.as_str()) {
        return Ok(fail(StatusCode::BAD_REQUEST, "There's no such place."));
    }
    let (x, y) = (body["x"].as_i64().unwrap_or(0).clamp(0, 400) as i32, body["y"].as_i64().unwrap_or(0).clamp(0, 400) as i32);
    let dir = ["up", "down", "left", "right"].iter().find(|d| **d == text(&body, "dir")).unwrap_or(&"down").to_string();
    let busy = body["busy"].as_bool().unwrap_or(false);
    // The card (name, look, Buddy) comes from the save, never from the page: read it the first time only.
    let known = HERE.lock().map(|all| all.contains_key(&id)).unwrap_or(false);
    if !known {
        let s = with_db(&app, move |c| wild::load(c, id)).await?;
        if s.look.is_empty() || s.starter.is_empty() {
            return Ok(ok(json!({ "others": [], "online": 0 })));
        }
        if let Ok(mut all) = HERE.lock() {
            all.insert(id, Here { name: s.name.clone(), look: s.look.clone(), level: s.level(), rank: wild::rank(s.level()), buddy: buddy_card(&s), map: map.clone(), x, y, dir: dir.clone(), busy, at: now, trail: [(x, y)].into(), seq: 1, emote: "", emote_at: 0, emote_n: 0 });
        }
    }
    // The lock is let go before waiting on the database.
    let (others, online) = {
        let Ok(mut all) = HERE.lock() else {
            return Ok(ok(json!({ "others": [], "online": 0 })));
        };
        all.retain(|_, h| now - h.at <= HERE_FOR);
        if let Some(h) = all.get_mut(&id) {
            if h.map != map {
                h.trail.clear();
            }
            let walked = body["steps"].as_array().map(|a| a.iter().rev().take(TRAIL).rev().filter_map(|p| Some((p[0].as_i64()?.clamp(0, 400) as i32, p[1].as_i64()?.clamp(0, 400) as i32))).collect::<Vec<_>>()).unwrap_or_default();
            for p in walked.into_iter().chain(std::iter::once((x, y))) {
                if h.trail.back() != Some(&p) {
                    h.trail.push_back(p);
                    h.seq += 1;
                }
            }
            while h.trail.len() > TRAIL {
                h.trail.pop_front();
            }
            (h.map, h.x, h.y, h.dir, h.busy, h.at) = (map.clone(), x, y, dir, busy, now);
            if let Some(e) = EMOTES.iter().find(|e| **e == text(&body, "emote")) {
                (h.emote, h.emote_at, h.emote_n) = (e, now, h.emote_n + 1);
            }
        }
        let others: Vec<Value> = all
            .iter()
            .filter(|(k, h)| **k != id && h.map == map)
            .map(|(k, h)| json!({ "id": k, "name": h.name, "look": h.look, "level": h.level, "rank": h.rank, "x": h.x, "y": h.y, "dir": h.dir, "busy": h.busy, "buddy": h.buddy, "seq": h.seq, "trail": h.trail.iter().map(|p| [p.0, p.1]).collect::<Vec<_>>(),
                "emote": if now - h.emote_at <= EMOTE_FOR { h.emote } else { "" }, "emote_n": h.emote_n }))
            .collect();
        let online = all.len();
        (others, online)
    };
    let (asks, mine) = asks_for(id, now);
    let seen = CHAT_SEEN.lock().map(|m| m.get(&id).copied().unwrap_or(0)).unwrap_or(0);
    let (fight, unread) = with_db(&app, move |c| {
        let fight = wild::pvp::current(c, id)?.map(|(pid, p)| json!({ "id": pid, "phase": p.phase }));
        // Release 24b: messages waiting from other trainers (newer than the last chat this trainer opened).
        let unread: Vec<(i64, i64)> = c.prepare("SELECT sender, MAX(id) FROM wild_chat WHERE (a=?1 OR b=?1) AND sender<>?1 AND id>?2 GROUP BY sender")?.query_map(rusqlite::params![id, seen], |r| Ok((r.get(0)?, r.get(1)?)))?.collect::<Result<_, _>>()?;
        Ok((fight, unread))
    })
    .await?;
    let names = HERE.lock().map(|all| unread.iter().map(|(from, _)| json!({ "id": from, "name": all.get(from).map(|h| h.name.clone()) })).collect::<Vec<_>>()).unwrap_or_default();
    Ok(ok(json!({ "others": others, "online": online, "asks": asks, "ask": mine, "pvp": fight, "chat": names })))
}

/// `POST /admin/wild/xp` {name, mon, remove}: the vault's team takes experience back from one Pokémon (to correct a
/// mistake, such as the EXP Share giving each team member half instead of dividing the half, 21 Nov 2026).
pub async fn admin_xp(State(app): State<App>, h: HeaderMap, Json(body): Json<Value>) -> Res {
    if !crate::admin::authed(&app, &h) {
        return Ok(fail(StatusCode::FORBIDDEN, "Only the vault's admins can do that."));
    }
    let name = text(&body, "name");
    let mon = body["mon"].as_u64().unwrap_or(0);
    let remove = body["remove"].as_u64().unwrap_or(0).min(1_000_000);
    let now = crate::unix_now();
    let out = with_db(&app, move |c| {
        use rusqlite::OptionalExtension;
        let Some(id) = c.query_row("SELECT id FROM members WHERE lower(name)=lower(?1)", [&name], |r| r.get::<_, i64>(0)).optional()? else { return Ok(Err("No trainer by that name.".to_string())) };
        let tx = rusqlite::Transaction::new_unchecked(c, rusqlite::TransactionBehavior::Immediate)?;
        let mut s = wild::load(&tx, id)?;
        let r = wild::take_xp(&mut s, mon, remove);
        if r.is_ok() {
            wild::store(&tx, id, &s, now)?;
        }
        tx.commit()?;
        Ok(r.map(|(level, xp)| json!({ "ok": true, "member": id, "mon": mon, "level": level, "xp": xp })))
    })
    .await?;
    Ok(match out {
        Ok(v) => ok(v),
        Err(why) => fail(StatusCode::BAD_REQUEST, &why),
    })
}

// ---------------------------------------------------------------- asking a trainer in person (release 10f)
//
// The owner's brief (21 Nov 2026): a battle or a trade is asked for only when the two trainers stand near each other
// in the game; the other one accepts or declines; the request is called off if either walks away, after a while with
// no answer, or when they leave. One request at a time each. Kept in memory with the live positions (`HERE`).

struct Ask {
    to: i64,
    kind: &'static str,
    at: i64,
    /// "waiting", then "accepted", "declined", "cancelled", "moved" (someone walked away) or "expired".
    state: &'static str,
}

/// Requests by who sent them.
static ASKS: std::sync::LazyLock<std::sync::Mutex<std::collections::HashMap<i64, Ask>>> = std::sync::LazyLock::new(Default::default);
/// Pairs of trainers who agreed in person to trade, until when.
static TRADE_OK: std::sync::LazyLock<std::sync::Mutex<std::collections::HashMap<(i64, i64), i64>>> = std::sync::LazyLock::new(Default::default);
/// How near: two tiles (side by side, or one tile between them).
const ASK_RANGE: i32 = 2;
/// Seconds to answer.
const ASK_FOR: i64 = 30;
/// Minutes the pair has to make their trade offer after saying yes.
const TRADE_WINDOW: i64 = 10 * 60;

fn near(all: &std::collections::HashMap<i64, Here>, a: i64, b: i64, now: i64) -> bool {
    match (all.get(&a), all.get(&b)) {
        (Some(x), Some(y)) => now - x.at <= HERE_FOR && now - y.at <= HERE_FOR && x.map == y.map && (x.x - y.x).abs() + (x.y - y.y).abs() <= ASK_RANGE,
        _ => false,
    }
}

// ---------------------------------------------------------------- chatting in person (release 24b)
//
// The owner, 23 Nov 2026: "Inside the trainers battle and trade request add a feature where trainers can chat - same
// distance requirement. Chat history will be saved but the trainer cannot reply if the other trainer moves out of the
// required distance." Two trainers can chat while a request, a battle or a trade is between them; a message is sent
// only while they stand within `ASK_RANGE` of each other (as a request is); everything said is kept (`wild_chat`, the
// last `CHAT_KEEP` of each pair) and can always be read back.

const CHAT_KEEP: i64 = 200;
const CHAT_LEN: usize = 200;
const CHAT_PER_MINUTE: u32 = 15;
/// The newest message each trainer has read (memory only: after a restart old messages may show as new once).
static CHAT_SEEN: std::sync::LazyLock<std::sync::Mutex<std::collections::HashMap<i64, i64>>> = std::sync::LazyLock::new(Default::default);

/// Whether something is going on between two trainers that they may chat about: a request either way, a battle, or a
/// trade they agreed to.
fn linked(a: i64, b: i64, now: i64, in_battle: bool) -> bool {
    in_battle
        || may_trade(a, b, now)
        || ASKS.lock().map(|asks| asks.iter().any(|(f, x)| ((*f == a && x.to == b) || (*f == b && x.to == a)) && (x.state == "waiting" || x.state == "accepted" || now - x.at <= ASK_FOR + 30))).unwrap_or(false)
}
/// A message as typed: one line, no control characters, at most `CHAT_LEN` characters.
fn clean_chat(t: &str) -> String {
    let one: String = t.chars().map(|c| if c.is_control() { ' ' } else { c }).collect();
    one.split_whitespace().collect::<Vec<_>>().join(" ").chars().take(CHAT_LEN).collect()
}

/// `POST /arcade/wild-adventures/chat` {op: "get", with, after} · {op: "send", with, text}: the chat with one trainer,
/// and whether a message can be sent now (and why not).
pub async fn chat(State(app): State<App>, h: HeaderMap, Json(body): Json<Value>) -> Res {
    let m = match acting(&app, &h).await? {
        Ok(m) => m,
        Err(r) => return Ok(r),
    };
    if let Some(r) = locked_out(&app, &m).await? {
        return Ok(r);
    }
    let now = crate::unix_now();
    let me = m.id;
    let with = body["with"].as_i64().unwrap_or(0);
    if with == me || with <= 0 {
        return Ok(fail(StatusCode::BAD_REQUEST, "Choose who to chat with."));
    }
    let send = body["op"].as_str() == Some("send");
    let words = clean_chat(&text(&body, "text"));
    if send {
        if words.is_empty() {
            return Ok(fail(StatusCode::BAD_REQUEST, "Write something first."));
        }
        let key = format!("wild-chat|{me}|{}", now / 60);
        let n = app.limits.get(&key).unwrap_or(0) + 1;
        app.limits.insert(key, n);
        if n > CHAT_PER_MINUTE {
            return Ok(fail(StatusCode::TOO_MANY_REQUESTS, "That's a lot of messages. Wait a moment."));
        }
    }
    let (here, their_name) = HERE.lock().map(|all| (near(&all, me, with, now), all.get(&with).map(|h| h.name.clone()))).unwrap_or((false, None));
    let after = body["after"].as_i64().unwrap_or(0);
    let out = with_db(&app, move |c| {
        let (a, b) = if me < with { (me, with) } else { (with, me) };
        let battle = wild::pvp::current(c, me)?.is_some_and(|(_, p)| p.ids.contains(&with));
        let can = here && linked(me, with, now, battle);
        let name: String = match their_name {
            Some(n) => n,
            None => c.query_row("SELECT data FROM wild_saves WHERE member_id=?1", [with], |r| r.get::<_, String>(0)).ok().and_then(|d| serde_json::from_str::<Value>(&d).ok()).and_then(|v| v["name"].as_str().map(String::from)).unwrap_or_else(|| "The trainer".into()),
        };
        let why = if can { String::new() } else if !here { format!("{name} isn't close by. You can read your chat, but you can't reply until you're close again.") } else { format!("Ask {name} to battle or trade to chat.") };
        if send {
            if !can {
                return Ok(Err(why));
            }
            c.execute("INSERT INTO wild_chat(a, b, sender, text, at) VALUES (?1, ?2, ?3, ?4, ?5)", rusqlite::params![a, b, me, words, now])?;
            c.execute("DELETE FROM wild_chat WHERE a=?1 AND b=?2 AND id NOT IN (SELECT id FROM wild_chat WHERE a=?1 AND b=?2 ORDER BY id DESC LIMIT ?3)", rusqlite::params![a, b, CHAT_KEEP])?;
        }
        let mut msgs: Vec<(i64, i64, String, i64)> = c.prepare("SELECT id, sender, text, at FROM wild_chat WHERE a=?1 AND b=?2 AND id>?3 ORDER BY id DESC LIMIT 60")?.query_map(rusqlite::params![a, b, after], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)))?.collect::<Result<_, _>>()?;
        msgs.reverse();
        Ok(Ok((msgs, can, why, name)))
    })
    .await?;
    Ok(match out {
        Ok((msgs, can, why, name)) => {
            if let (Some(last), Ok(mut seen)) = (msgs.last(), CHAT_SEEN.lock()) {
                let e = seen.entry(me).or_insert(0);
                *e = (*e).max(last.0);
            }
            ok(json!({ "name": name, "can": can, "why": why, "messages": msgs.iter().map(|(id, from, t, at)| json!({ "id": id, "mine": *from == me, "text": t, "at": at })).collect::<Vec<_>>() }))
        }
        Err(why) => fail(StatusCode::BAD_REQUEST, &why),
    })
}

/// Whether two trainers agreed in person to trade (and still may).
pub fn may_trade(a: i64, b: i64, now: i64) -> bool {
    let key = if a < b { (a, b) } else { (b, a) };
    TRADE_OK.lock().map(|m| m.get(&key).is_some_and(|until| *until >= now)).unwrap_or(false)
}

/// Requests that can no longer go on are closed: someone walked away, left, or didn't answer in time.
fn tidy_asks(asks: &mut std::collections::HashMap<i64, Ask>, all: &std::collections::HashMap<i64, Here>, now: i64) {
    for (from, a) in asks.iter_mut() {
        if a.state != "waiting" {
            continue;
        }
        if now - a.at > ASK_FOR {
            a.state = "expired";
        } else if !near(all, *from, a.to, now) {
            a.state = "moved";
        }
    }
    // Finished ones are kept a little while so the sender hears how it went.
    asks.retain(|_, a| a.state == "waiting" || now - a.at <= ASK_FOR + 30);
}

/// What `here` tells a trainer about requests: the ones waiting for their answer, and how their own is going.
fn asks_for(me: i64, now: i64) -> (Vec<Value>, Value) {
    let Ok(all) = HERE.lock() else { return (vec![], Value::Null) };
    let Ok(mut asks) = ASKS.lock() else { return (vec![], Value::Null) };
    tidy_asks(&mut asks, &all, now);
    let name = |id: i64| all.get(&id).map(|h| h.name.clone()).unwrap_or_default();
    let incoming = asks.iter().filter(|(_, a)| a.to == me && a.state == "waiting").map(|(from, a)| json!({ "from": from, "name": name(*from), "kind": a.kind, "left": ASK_FOR - (now - a.at) })).collect();
    let mine = asks.get(&me).map_or(Value::Null, |a| json!({ "to": a.to, "name": name(a.to), "kind": a.kind, "state": a.state }));
    (incoming, mine)
}

/// `POST /arcade/wild-adventures/ask` {op: "send", to, kind: "battle"|"trade"} · {op: "answer", from, yes} · {op: "cancel"}.
pub async fn ask(State(app): State<App>, h: HeaderMap, Json(body): Json<Value>) -> Res {
    let m = match acting(&app, &h).await? {
        Ok(m) => m,
        Err(r) => return Ok(r),
    };
    if let Some(r) = locked_out(&app, &m).await? {
        return Ok(r);
    }
    let now = crate::unix_now();
    let me = m.id;
    let out = (|| -> Result<Value, String> {
        let all = HERE.lock().map_err(|_| "Try again.".to_string())?;
        let mut asks = ASKS.lock().map_err(|_| "Try again.".to_string())?;
        tidy_asks(&mut asks, &all, now);
        let name = |id: i64| all.get(&id).map(|h| h.name.clone()).unwrap_or_else(|| "That trainer".into());
        match body["op"].as_str().unwrap_or("") {
            "send" => {
                let to = body["to"].as_i64().unwrap_or(0);
                let kind = match body["kind"].as_str() {
                    Some("battle") => "battle",
                    Some("trade") => "trade",
                    _ => return Err("Choose Battle or Trade.".into()),
                };
                if to == me || !all.contains_key(&to) {
                    return Err("That trainer isn't here right now.".into());
                }
                if !near(&all, me, to, now) {
                    return Err(format!("Walk up to {} first.", name(to)));
                }
                if asks.get(&me).is_some_and(|a| a.state == "waiting") {
                    return Err("You already asked someone. Wait for their answer.".into());
                }
                if asks.iter().any(|(f, a)| a.state == "waiting" && (a.to == to || *f == to)) {
                    return Err(format!("{} is answering someone else. Try again in a moment.", name(to)));
                }
                if all.get(&to).is_some_and(|h| h.busy) {
                    return Err(format!("{} is busy right now.", name(to)));
                }
                if kind == "trade" {
                    let lv = |id: i64| all.get(&id).map_or(0, |h| h.level);
                    if lv(me) < wild::TRADE_MIN_LEVEL {
                        return Err(format!("Trading opens at Trainer Level {}.", wild::TRADE_MIN_LEVEL));
                    }
                    if lv(to) < wild::TRADE_MIN_LEVEL {
                        return Err(format!("{} needs Trainer Level {} to trade.", name(to), wild::TRADE_MIN_LEVEL));
                    }
                }
                asks.insert(me, Ask { to, kind, at: now, state: "waiting" });
                Ok(json!({ "ok": true, "text": format!("Asked {}. Waiting for an answer…", name(to)) }))
            }
            "answer" => {
                let from = body["from"].as_i64().unwrap_or(0);
                let yes = body["yes"].as_bool() == Some(true);
                let a = asks.get_mut(&from).filter(|a| a.to == me).ok_or("That request is over.")?;
                if a.state != "waiting" {
                    return Err(match a.state {
                        "moved" => format!("{} walked away.", name(from)),
                        "expired" => "That request ran out of time.".to_string(),
                        _ => "That request is over.".to_string(),
                    });
                }
                if yes && a.kind == "battle" {
                    // Started below (it needs the database); the request stays open until then.
                    return Ok(json!({ "ok": true, "kind": "battle", "start": from, "from": from, "name": name(from) }));
                }
                a.state = if yes { "accepted" } else { "declined" };
                let kind = a.kind;
                if yes && kind == "trade" {
                    let key = if me < from { (me, from) } else { (from, me) };
                    if let Ok(mut ok) = TRADE_OK.lock() {
                        ok.retain(|_, until| *until >= now);
                        ok.insert(key, now + TRADE_WINDOW);
                    }
                }
                Ok(json!({ "ok": true, "kind": kind, "accepted": yes, "from": from, "name": name(from) }))
            }
            "cancel" => {
                if let Some(a) = asks.get_mut(&me) {
                    if a.state == "waiting" {
                        a.state = "cancelled";
                    }
                }
                Ok(json!({ "ok": true }))
            }
            _ => Err("Choose what to do.".into()),
        }
    })();
    // A battle to start: create it, then tell the asker (their request shows "accepted").
    let out = match out {
        Ok(v) if v["start"].is_i64() => {
            let from = v["start"].as_i64().unwrap_or(0);
            let made = with_db(&app, move |c| start_pvp(c, from, me, now)).await?;
            let state = if made.is_ok() { "accepted" } else { "cancelled" };
            if let Ok(mut asks) = ASKS.lock() {
                if let Some(a) = asks.get_mut(&from) {
                    a.state = state;
                }
            }
            made.map(|id| json!({ "ok": true, "kind": "battle", "accepted": true, "pvp": id, "from": from }))
        }
        other => other,
    };
    Ok(match out {
        Ok(v) => ok(v),
        Err(why) => fail(StatusCode::BAD_REQUEST, &why),
    })
}

/// `POST /admin/wild/fix` {name, mons: [{mon, xp?, sp?}], trainer_xp?}: the vault's team puts a trainer's Pokémon right
/// (undo an evolution, set experience and so the level) and the trainer's experience.
pub async fn admin_fix(State(app): State<App>, h: HeaderMap, Json(body): Json<Value>) -> Res {
    if !crate::admin::authed(&app, &h) {
        return Ok(fail(StatusCode::FORBIDDEN, "Only the vault's admins can do that."));
    }
    let name = text(&body, "name");
    let mons: Vec<(u64, Option<u64>, Option<String>)> = body["mons"].as_array().map(|a| a.iter().map(|m| (m["mon"].as_u64().unwrap_or(0), m["xp"].as_u64(), m["sp"].as_str().map(str::to_string))).collect()).unwrap_or_default();
    let txp = body["trainer_xp"].as_u64();
    let now = crate::unix_now();
    let out = with_db(&app, move |c| {
        use rusqlite::OptionalExtension;
        let Some(id) = c.query_row("SELECT id FROM members WHERE lower(name)=lower(?1)", [&name], |r| r.get::<_, i64>(0)).optional()? else { return Ok(Err("No trainer by that name.".to_string())) };
        let tx = rusqlite::Transaction::new_unchecked(c, rusqlite::TransactionBehavior::Immediate)?;
        let mut s = wild::load(&tx, id)?;
        let r = wild::admin_set(&mut s, &mons, txp);
        if r.is_ok() {
            wild::store(&tx, id, &s, now)?;
            here_card(id, &s);
        }
        tx.commit()?;
        Ok(r)
    })
    .await?;
    Ok(match out {
        Ok(v) => ok(v),
        Err(why) => fail(StatusCode::BAD_REQUEST, &why),
    })
}

// ---------------------------------------------------------------- trainer battles, 3 against 3 (release 10h)

/// The battle a trainer is in (or whose results they haven't closed), as they see it; time limits are checked and a
/// finished battle's rewards are given (once) on the way.
fn pvp_round(c: &rusqlite::Connection, me: i64, op: &str, body: &Value, now: i64) -> rusqlite::Result<Result<Value, String>> {
    use marcuru_rs::wild::pvp;
    let tx = rusqlite::Transaction::new_unchecked(c, rusqlite::TransactionBehavior::Immediate)?;
    let Some((id, mut p)) = pvp::current(&tx, me)? else { return Ok(Ok(json!({ "none": true }))) };
    let s = p.side_of(me).expect("one of the two");
    let mut changed = p.check_time(now);
    let mut rng = Rng::new();
    let out: Result<(), String> = match op {
        "" => Ok(()),
        "team" => {
            let ids: Vec<u64> = body["ids"].as_array().map(|a| a.iter().filter_map(|x| x.as_u64()).collect()).unwrap_or_default();
            let save = wild::load(&tx, me)?;
            p.choose_team(s, &save, &ids, now).map(|_| ())
        }
        "act" => match serde_json::from_value::<pvp::Choice>(body["choice"].clone()) {
            Ok(choice) => p.act(s, choice, body["turn"].as_u64().unwrap_or(0) as u32, now, &mut rng),
            Err(_) => Err("Choose what to do.".into()),
        },
        "close" => {
            if p.phase == "done" {
                p.closed[s] = true;
                Ok(())
            } else {
                Err("The battle isn't over.".into())
            }
        }
        _ => Err("Choose what to do.".into()),
    };
    if out.is_ok() && !op.is_empty() {
        changed = true;
    }
    // A finished battle: the rewards, once (no more than 3 rewarded battles a day between the same two).
    if p.phase == "done" && !p.rewarded {
        p.rewarded = true;
        changed = true;
        let pay = p.winner.is_some() && p.turn > 1 && pvp::rewarded_today(&tx, p.ids[0], p.ids[1], now)? < pvp::REWARDED_A_DAY;
        p.paid = pay;
        for side in 0..2 {
            let mut save = wild::load(&tx, p.ids[side])?;
            let (txp, mons) = if pay { p.rewards_for(side) } else { (0, vec![]) };
            let mut lines = wild::pvp_reward(&mut save, txp, &mons, p.winner == Some(side), now, &mut rng);
            if !pay && p.winner.is_some() && p.turn > 1 {
                lines.push("No rewards this time: you two have already had 3 rewarded battles today.".into());
            }
            p.rewards[side] = lines;
            wild::store(&tx, p.ids[side], &save, now)?;
            here_card(p.ids[side], &save);
        }
    }
    if changed {
        pvp::store(&tx, id, &p, now)?;
    }
    tx.commit()?;
    let since = body["since"].as_u64().unwrap_or(0) as u32;
    Ok(out.map(|_| json!({ "id": id, "pvp": p.view(s, since, now) })))
}

/// `GET /arcade/wild-adventures/pvp?since=N`: the trainer's battle (or `{none: true}`).
pub async fn pvp_get(State(app): State<App>, h: HeaderMap, axum::extract::Query(q): axum::extract::Query<std::collections::HashMap<String, String>>) -> Res {
    let m = match signed(current(&app, &h).await?) {
        Ok(m) => m,
        Err(r) => return Ok(r),
    };
    if let Some(r) = locked_out(&app, &m).await? {
        return Ok(r);
    }
    let since: u64 = q.get("since").and_then(|x| x.parse().ok()).unwrap_or(0);
    let now = crate::unix_now();
    let me = m.id;
    let out = with_db(&app, move |c| pvp_round(c, me, "", &json!({ "since": since }), now)).await?;
    Ok(match out {
        Ok(v) => ok(v),
        Err(why) => fail(StatusCode::BAD_REQUEST, &why),
    })
}

/// `POST /arcade/wild-adventures/pvp` {op: "team", ids} · {op: "act", turn, choice: {kind: move|switch|surrender, slot|to}} · {op: "close"}.
pub async fn pvp_post(State(app): State<App>, h: HeaderMap, Json(body): Json<Value>) -> Res {
    let m = match acting(&app, &h).await? {
        Ok(m) => m,
        Err(r) => return Ok(r),
    };
    if let Some(r) = locked_out(&app, &m).await? {
        return Ok(r);
    }
    let now = crate::unix_now();
    let me = m.id;
    let op = text(&body, "op");
    let out = with_db(&app, move |c| pvp_round(c, me, &op, &body, now)).await?;
    Ok(match out {
        Ok(v) => ok(v),
        Err(why) => fail(StatusCode::BAD_REQUEST, &why),
    })
}

/// A Battle request said yes: the battle starts (both choose their three). Both must have three Pokémon and no other
/// battle going on.
fn start_pvp(c: &rusqlite::Connection, asker: i64, answerer: i64, now: i64) -> rusqlite::Result<Result<i64, String>> {
    use marcuru_rs::wild::pvp;
    let tx = rusqlite::Transaction::new_unchecked(c, rusqlite::TransactionBehavior::Immediate)?;
    let (a, b) = (wild::load(&tx, asker)?, wild::load(&tx, answerer)?);
    for (s, who) in [(&a, asker), (&b, answerer)] {
        if pvp::busy(&tx, who)? {
            return Ok(Err(format!("{} is already in a battle.", s.name)));
        }
        if s.party.iter().filter(|id| s.mons.iter().any(|m| m.id == **id && !m.away)).count() < 3 {
            return Ok(Err(format!("{} needs 3 Pokémon on their team for a trainer battle.", s.name)));
        }
        if s.battle.is_some() {
            return Ok(Err(format!("{} is in a wild battle.", s.name)));
        }
    }
    let p = pvp::Pvp::new([asker, answerer], [a.name.clone(), b.name.clone()], now);
    let id = pvp::create(&tx, &p, now)?;
    tx.commit()?;
    Ok(Ok(id))
}

// ---------------------------------------------------------------- Pinewood's houses (release 10i)

fn houses_list(c: &rusqlite::Connection, me_id: i64) -> rusqlite::Result<Value> {
    // Release 26d: a house belongs to one of a player's characters: (player, character).
    let me = (me_id, wild::chars::active_slot(c, me_id)?);
    let mut st = c.prepare("SELECT house, owner, slot FROM wild_houses")?;
    let owned: std::collections::HashMap<i64, (i64, u8)> = st.query_map([], |r| Ok((r.get(0)?, (r.get(1)?, r.get(2)?))))?.collect::<Result<_, _>>()?;
    let mut out = vec![];
    let houses_of = |o: (i64, u8)| -> Vec<u32> { owned.iter().filter(|(_, w)| **w == o).map(|(h, _)| *h as u32).collect() };
    // Each owner's save read once (release 18j: it was once a house, and the trainer's own once more for each).
    let mut saves: std::collections::HashMap<(i64, u8), wild::Save> = std::collections::HashMap::new();
    for o in owned.values().copied().chain(std::iter::once(me)) {
        if let std::collections::hash_map::Entry::Vacant(e) = saves.entry(o) {
            e.insert(wild::chars::peek_char(c, o.0, o.1)?);
        }
    }
    let now = crate::unix_now();
    for (id, name, price, region) in wild::HOUSES {
        let owner = owned.get(&i64::from(id)).copied();
        let (who, mons) = match owner {
            Some(o) => {
                let s = &saves[&o];
                // Each house shows the Pokémon staying at it (release 17f).
                let here = wild::home_at(s, id, &houses_of(o));
                (json!({ "id": o.0, "name": s.name, "look": s.look }), here.iter().filter_map(|m| s.mons.iter().find(|x| x.id == *m)).map(wild::home_mini).collect::<Vec<_>>())
            }
            None => (Value::Null, vec![]),
        };
        let breed = if owner == Some(me) { wild::breed_status(&saves[&me], id, &houses_of(me), now) } else { Value::Null };
        out.push(json!({ "id": id, "name": name, "price": price, "catches": wild::house_catches(region), "region": region, "region_name": wild::REGION_NAMES.get(region).copied().unwrap_or(""), "owner": who, "mine": owner == Some(me), "mons": mons, "breed": breed }));
    }
    let mut mine: Vec<u32> = houses_of(me);
    mine.sort_unstable();
    // The trainer's own house room: how many it holds, and the next extra room (Trainer Level, price).
    let ms = &saves[&me];
    let next = wild::home_next_room(ms).map(|(level, price)| json!({ "level": level, "price": price }));
    Ok(json!({ "houses": out, "mine": mine, "caught": ms.catches, "room": { "cap": wild::home_cap(ms), "next": next } }))
}

/// `GET /arcade/wild-adventures/kb`: the knowledge base (release 18m): the vault's admins only.
pub async fn kb(State(app): State<App>, h: HeaderMap) -> Res {
    let m = match signed(current(&app, &h).await?) {
        Ok(m) => m,
        Err(r) => return Ok(r),
    };
    if m.role != "admin" {
        return Ok(fail(StatusCode::FORBIDDEN, "Only the vault's admins can see this."));
    }
    let v = tokio::task::spawn_blocking(wild::kb::knowledge).await.map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
    Ok(([(header::CACHE_CONTROL, "private, no-store")], Json(v)).into_response())
}

/// `GET /arcade/wild-adventures/grand`: this week's Grand Tournament standings (release 19f).
pub async fn grand_board(State(app): State<App>, h: HeaderMap) -> Res {
    let m = match signed(current(&app, &h).await?) {
        Ok(m) => m,
        Err(r) => return Ok(r),
    };
    if let Some(r) = locked_out(&app, &m).await? {
        return Ok(r);
    }
    let now = crate::unix_now();
    let v = with_db(&app, move |c| wild::grand_board(c, now)).await?;
    Ok(ok(v))
}

/// `GET /arcade/wild-adventures/arena?arena=greenfire`: today's Daily Cup champions there (release 19e).
pub async fn arena_board(State(app): State<App>, h: HeaderMap, axum::extract::Query(q): axum::extract::Query<std::collections::HashMap<String, String>>) -> Res {
    let m = match signed(current(&app, &h).await?) {
        Ok(m) => m,
        Err(r) => return Ok(r),
    };
    if let Some(r) = locked_out(&app, &m).await? {
        return Ok(r);
    }
    let arena = q.get("arena").cloned().unwrap_or_default();
    if wild::arena(&arena).is_none() {
        return Ok(fail(StatusCode::BAD_REQUEST, "There's no such arena."));
    }
    let now = crate::unix_now();
    let list = with_db(&app, move |c| wild::cup_board(c, &arena, now)).await?;
    Ok(ok(json!({ "champions": list })))
}

/// `GET /arcade/wild-adventures/houses`: every house, its owner and the Pokémon in its yard (everyone sees them).
/// `GET /arcade/wild-adventures/characters`: the player's three characters (release 26d).
/// `POST` `{ "slot": 0-2 }`: switch to one. The one playing waits as it is (every move is already saved); the other
/// comes in, a new one from the beginning. Trades on offer are called off first (they name Pokémon of the character
/// that offered them), and the other trainer is told.
pub async fn characters(State(app): State<App>, h: HeaderMap) -> Res {
    let m = match signed(current(&app, &h).await?) {
        Ok(m) => m,
        Err(r) => return Ok(r),
    };
    if let Some(r) = locked_out(&app, &m).await? {
        return Ok(r);
    }
    let me = m.id;
    let v = with_db(&app, move |c| wild::chars::list(c, me)).await?;
    Ok(([(header::CACHE_CONTROL, "private, no-store")], Json(v)).into_response())
}

pub async fn switch_character(State(app): State<App>, h: HeaderMap, Json(body): Json<Value>) -> Res {
    let m = match signed(current(&app, &h).await?) {
        Ok(m) => m,
        Err(r) => return Ok(r),
    };
    if let Some(r) = locked_out(&app, &m).await? {
        return Ok(r);
    }
    let me = m.id;
    let to = body["slot"].as_u64().unwrap_or(99).min(99) as u8;
    let now = crate::unix_now();
    let out = with_db(&app, move |c| {
        let tx = rusqlite::Transaction::new_unchecked(c, rusqlite::TransactionBehavior::Immediate)?;
        let name = wild::load(&tx, me)?.name;
        let open: Vec<(i64, i64, i64)> = tx
            .prepare("SELECT id, from_id, to_id FROM wild_trades WHERE (from_id=?1 OR to_id=?1) AND status IN ('offered','accepted')")?
            .query_map([me], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))?
            .collect::<Result<_, _>>()?;
        let r = wild::chars::switch(&tx, me, to, now)?;
        if r.is_ok() {
            for (id, from, to_id) in &open {
                tx.execute("UPDATE wild_trades SET status='cancelled', updated=?2, note='switched character' WHERE id=?1", rusqlite::params![id, now])?;
                let other = if *from == me { *to_id } else { *from };
                bell(&tx, other, me, &format!("wild-trade-{id}"), &format!("{name} cancelled the Wild Adventures trade."));
            }
        }
        tx.commit()?;
        Ok(r.map(|s| (s, open.len())))
    })
    .await?;
    match out {
        Ok((s, called_off)) => Ok(ok(json!({ "save": wild::view(&s, now), "badges": badges(), "items": items(), "called_off": called_off }))),
        Err(e) => Ok(fail(StatusCode::CONFLICT, &e)),
    }
}

pub async fn houses(State(app): State<App>, h: HeaderMap) -> Res {
    let m = match signed(current(&app, &h).await?) {
        Ok(m) => m,
        Err(r) => return Ok(r),
    };
    if let Some(r) = locked_out(&app, &m).await? {
        return Ok(r);
    }
    let me = m.id;
    let v = with_db(&app, move |c| houses_list(c, me)).await?;
    Ok(ok(v))
}

/// `POST /arcade/wild-adventures/house` {op: "buy", house} · {op: "leave", mon} · {op: "take", mon}. Buying is one
/// step in one transaction: the house is free, the trainer has no house yet and enough coins (two trainers buying the
/// same house at once: the database lets only one row in).
pub async fn house(State(app): State<App>, h: HeaderMap, Json(body): Json<Value>) -> Res {
    let m = match acting(&app, &h).await? {
        Ok(m) => m,
        Err(r) => return Ok(r),
    };
    if let Some(r) = locked_out(&app, &m).await? {
        return Ok(r);
    }
    let me = m.id;
    let now = crate::unix_now();
    let out = with_db(&app, move |c| {
        let tx = rusqlite::Transaction::new_unchecked(c, rusqlite::TransactionBehavior::Immediate)?;
        let mut s = wild::load(&tx, me)?;
        // Release 26d: the houses of the character being played.
        let mine: Vec<u32> = tx.prepare("SELECT house FROM wild_houses WHERE owner=?1 AND slot=?2")?.query_map(rusqlite::params![me, s.slot], |r| r.get::<_, i64>(0))?.collect::<Result<Vec<_>, _>>()?.into_iter().map(|h| h as u32).collect();
        let at = body["house"].as_u64().unwrap_or(0) as u32;
        let r: Result<String, String> = match body["op"].as_str().unwrap_or("") {
            "buy" => {
                let id = body["house"].as_i64().unwrap_or(0);
                let same_region = |region: usize| mine.iter().copied().find(|h| wild::house_info(*h).is_some_and(|x| x.2 == region));
                match wild::HOUSES.iter().find(|x| i64::from(x.0) == id) {
                    None => Err("There's no such house.".into()),
                    // One house in each region (release 17f).
                    Some(&(_, _, _, region)) if same_region(region).is_some() => Err(format!("You already own the {} in {}. One house in each region.", wild::house_info(same_region(region).unwrap_or(0)).map_or("house", |x| x.0), wild::REGION_NAMES.get(region).copied().unwrap_or("this region"))),
                    Some(&(_, name, price, region)) => {
                        let need = wild::house_catches(region);
                        if s.catches < need {
                            Err(format!("To buy a house in {} you need to have caught {need} Pokémon. You've caught {} so far.", wild::REGION_NAMES.get(region).copied().unwrap_or("this region"), s.catches))
                        } else if s.money < price {
                            Err(format!("The {name} costs {price} coins. You have {}.", s.money))
                        } else {
                            match tx.execute("INSERT INTO wild_houses(house, owner, claimed, slot) VALUES (?1, ?2, ?3, ?4)", rusqlite::params![id, me, now, s.slot]) {
                                Ok(_) => {
                                    s.money -= price;
                                    Ok(format!("The {name} is yours! Leave up to {} Pokémon there.", wild::HOME_MAX))
                                }
                                Err(_) => Err(format!("House {id} was just bought by someone else.")),
                            }
                        }
                    }
                }
            }
            "leave" | "take" | "room" if mine.is_empty() => Err("You don't own a house yet.".into()),
            "room" => wild::house_room(&mut s),
            "leave" => {
                let locked = wild::locked_mons(&tx, me)?;
                let house = if at == 0 { mine.iter().min().copied().unwrap_or(0) } else { at };
                wild::house_leave(&mut s, body["mon"].as_u64().unwrap_or(0), &locked, house, &mine).map(|ev| ev[0]["text"].as_str().unwrap_or("").to_string())
            }
            "take" => wild::house_take(&mut s, body["mon"].as_u64().unwrap_or(0)).map(|ev| ev[0]["text"].as_str().unwrap_or("").to_string()),
            // Release 18h: hatch the egg a pair laid at this house.
            "hatch" if mine.is_empty() => Err("You don't own a house yet.".into()),
            "hatch" => {
                let mut rng = Rng::new();
                wild::hatch(&mut s, at, &mine, now, &mut rng).map(|ev| ev.iter().filter_map(|e| e["text"].as_str()).collect::<Vec<_>>().join(" "))
            }
            _ => Err("Choose what to do.".into()),
        };
        // Pairs that just came together, or parted, at the houses.
        wild::breed_sync(&mut s, &mine, now);
        if r.is_ok() {
            s.rev += 1;
            wild::store(&tx, me, &s, now)?;
        }
        tx.commit()?;
        let list = houses_list(c, me)?;
        Ok(r.map(|text| json!({ "ok": true, "text": text, "save": wild::view(&s, now), "list": list })))
    })
    .await?;
    Ok(match out {
        Ok(v) => ok(v),
        Err(why) => fail(StatusCode::BAD_REQUEST, &why),
    })
}

/// `GET /admin/wild/rarity`: the rarity chances; `POST` {chances: [8 numbers in %]} sets them (they must add up to 100).
pub async fn admin_rarity_get(State(app): State<App>, h: HeaderMap) -> Res {
    if !crate::admin::authed(&app, &h) {
        return Ok(fail(StatusCode::FORBIDDEN, "Only the vault's admins can do that."));
    }
    let c = wild::rarity_chances();
    // Release 33a: the owner's seven rarities (the costume Pokémon are Epic now, no longer a rarity of their own).
    let tiers: Vec<Value> = wild::TIERS.iter().enumerate().map(|(i, t)| json!({ "key": t.0, "name": t.1, "percent": f64::from(c[i]) / 10.0, "default": f64::from(t.2) / 10.0 })).collect();
    // (and the fixed shares inside each rarity, the owner's table)
    let shares: Vec<Value> = wild::GROUPS.iter().map(|g| json!({ "key": g.0, "tier": g.1, "part": g.2 * 100.0 })).collect();
    Ok(ok(json!({ "tiers": tiers, "shares": shares })))
}

/// `GET /admin/wild/table`: the regions and their places; `?area=<id>`: every Pokémon a trainer can meet there and its
/// chance (release 27a: the very table encounters are drawn from; a Level 100 trainer without the Shiny Charm, by day).
pub async fn admin_table(State(app): State<App>, h: HeaderMap, axum::extract::Query(q): axum::extract::Query<std::collections::HashMap<String, String>>) -> Res {
    if !crate::admin::authed(&app, &h) {
        return Ok(fail(StatusCode::FORBIDDEN, "Only the vault's admins can do that."));
    }
    let Some(aid) = q.get("area") else {
        let regions: Vec<Value> = wild::DATA.regions.iter().map(|r| json!({ "id": r.id, "name": r.name, "areas": r.areas.iter().filter(|a| !a.wild.is_empty()).map(|a| json!({ "id": a.id, "name": a.name })).collect::<Vec<_>>() })).collect();
        return Ok(ok(json!({ "regions": regions })));
    };
    let Some(a) = wild::area(aid) else { return Ok(fail(StatusCode::NOT_FOUND, "There's no such place.")) };
    let night = q.get("night").is_some_and(|v| v == "1");
    let boost = q.get("boost").and_then(|v| v.parse::<f64>().ok()).unwrap_or(1.0).clamp(1.0, 4.0);
    // (release 33a: Pinewood too, and each row's share of its rarity)
    let rows: Vec<Value> = wild::encounter_table(a, night, boost, Some(100)).iter().map(|x| {
        let s = wild::species_pub(&x.sp);
        let share = s.map_or(String::new(), |s| if x.shiny { s.shiny_group.clone() } else { s.group.clone() });
        json!({ "sp": x.sp, "name": s.map_or(x.sp.clone(), |s| s.name.clone()), "dex": s.map_or(0, |s| s.id), "shiny": x.shiny, "tier": x.tier, "tier_name": wild::tier_label(x.tier), "share": share, "pct": x.p * 100.0 })
    }).collect();
    Ok(([(header::CACHE_CONTROL, "private, no-store")], Json(json!({ "area": a.name, "rows": rows })) ).into_response())
}
pub async fn admin_rarity_set(State(app): State<App>, h: HeaderMap, Json(body): Json<Value>) -> Res {
    if !crate::admin::authed(&app, &h) {
        return Ok(fail(StatusCode::FORBIDDEN, "Only the vault's admins can do that."));
    }
    let list: Vec<f64> = body["chances"].as_array().map(|a| a.iter().filter_map(|x| x.as_f64()).collect()).unwrap_or_default();
    if list.len() != 7 || list.iter().any(|x| *x < 0.0) {
        return Ok(fail(StatusCode::BAD_REQUEST, "Give a chance for each of the 7 rarities."));
    }
    let mut v = [0u32; 7];
    for (i, x) in list.iter().enumerate() {
        v[i] = (x * 10.0).round() as u32;
    }
    if v.iter().sum::<u32>() != 1000 {
        return Ok(fail(StatusCode::BAD_REQUEST, "The chances must add up to 100%."));
    }
    let admin = current(&app, &h).await?.map(|m| m.id).unwrap_or(0);
    let out = with_db(&app, move |c| {
        let before = wild::rarity_chances();
        let r: Result<(), String> = wild::set_rarity_raw(c, v).map_err(|e| e.to_string());
        if r.is_ok() && before != v {
            let names: Vec<&str> = wild::TIERS.iter().map(|t| t.1).collect();
            wild::log_admin(c, crate::unix_now(), admin, &format!("changed the rarity chances: {}", wild::describe_chances(&names, &before, &v)))?;
        }
        Ok(r)
    })
    .await?;
    Ok(match out {
        Ok(()) => ok(json!({ "ok": true, "text": "Rarity chances saved." })),
        Err(why) => fail(StatusCode::BAD_REQUEST, &why),
    })
}

/// `GET /admin/wild/items`: the chances of the Buddy's finds by rarity; `POST` {chances: [6 numbers in %]}.
pub async fn admin_items_get(State(app): State<App>, h: HeaderMap) -> Res {
    if !crate::admin::authed(&app, &h) {
        return Ok(fail(StatusCode::FORBIDDEN, "Only the vault's admins can do that."));
    }
    let c = wild::item_rarity_chances();
    Ok(ok(json!({ "tiers": wild::ITEM_TIERS.iter().enumerate().map(|(i, t)| json!({ "key": t.0, "name": t.1, "percent": f64::from(c[i]) / 10.0, "default": f64::from(t.2) / 10.0, "items": wild::ITEM_POOLS[i] })).collect::<Vec<_>>() })))
}
pub async fn admin_items_set(State(app): State<App>, h: HeaderMap, Json(body): Json<Value>) -> Res {
    if !crate::admin::authed(&app, &h) {
        return Ok(fail(StatusCode::FORBIDDEN, "Only the vault's admins can do that."));
    }
    let list: Vec<f64> = body["chances"].as_array().map(|a| a.iter().filter_map(|x| x.as_f64()).collect()).unwrap_or_default();
    if list.len() != 6 || list.iter().any(|x| *x < 0.0) {
        return Ok(fail(StatusCode::BAD_REQUEST, "Give a chance for each of the 6 rarities."));
    }
    let mut v = [0u32; 6];
    for (i, x) in list.iter().enumerate() {
        v[i] = (x * 10.0).round() as u32;
    }
    let admin = current(&app, &h).await?.map(|m| m.id).unwrap_or(0);
    let out = with_db(&app, move |c| {
        let before = wild::item_rarity_chances();
        let r = wild::set_item_rarity(c, v);
        if r.is_ok() && before != v {
            let names: Vec<&str> = wild::ITEM_TIERS.iter().map(|t| t.1).collect();
            wild::log_admin(c, crate::unix_now(), admin, &format!("changed the item chances: {}", wild::describe_chances(&names, &before, &v)))?;
        }
        Ok(r)
    })
    .await?;
    Ok(match out {
        Ok(()) => ok(json!({ "ok": true, "text": "Item chances saved." })),
        Err(why) => fail(StatusCode::BAD_REQUEST, &why),
    })
}

/// `GET /admin/wild/players`: everyone with a game (admins too), for the Give Coins form.
pub async fn admin_players(State(app): State<App>, h: HeaderMap) -> Res {
    if !crate::admin::authed(&app, &h) {
        return Ok(fail(StatusCode::FORBIDDEN, "Only the vault's admins can do that."));
    }
    let list = with_db(&app, move |c| {
        let mut st = c.prepare("SELECT m.name, w.data FROM wild_saves w JOIN members m ON m.id = w.member_id ORDER BY lower(m.name)")?;
        let rows: Vec<(String, String)> = st.query_map([], |r| Ok((r.get(0)?, r.get(1)?)))?.collect::<Result<_, _>>()?;
        Ok(rows.into_iter().filter_map(|(member, raw)| { let s: Save = serde_json::from_str(&raw).ok()?; if s.look.is_empty() { return None; } Some(json!({ "member": member, "trainer": s.name, "coins": s.money, "level": s.level(), "pass": s.pass })) }).collect::<Vec<_>>())
    })
    .await?;
    Ok(ok(json!({ "players": list })))
}

/// `GET /admin/wild/tiers`: every kind with its rarity and its shiny's (now and the data's own), for the rarity form.
pub async fn admin_tiers_get(State(app): State<App>, h: HeaderMap) -> Res {
    if !crate::admin::authed(&app, &h) {
        return Ok(fail(StatusCode::FORBIDDEN, "Only the vault's admins can do that."));
    }
    let mut list: Vec<&marcuru_rs::wild::Species> = wild::DATA.species.values().collect();
    list.sort_by_key(|s| s.id);
    Ok(ok(json!({
        "tiers": wild::TIERS.iter().map(|t| json!({ "key": t.0, "name": t.1 })).collect::<Vec<_>>(),
        "species": list.iter().map(|s| json!({ "slug": s.slug, "name": s.name, "dex": s.id, "tier": wild::sp_tier(s), "shiny_tier": wild::sp_shiny_tier(s), "group": s.group, "shiny_group": s.shiny_group, "data_tier": s.tier, "data_shiny": s.shiny_tier, "legend": s.legend })).collect::<Vec<_>>(),
    })))
}
/// `POST /admin/wild/tiers` {changes: [{slug, tier, shiny_tier}]}.
pub async fn admin_tiers_set(State(app): State<App>, h: HeaderMap, Json(body): Json<Value>) -> Res {
    if !crate::admin::authed(&app, &h) {
        return Ok(fail(StatusCode::FORBIDDEN, "Only the vault's admins can do that."));
    }
    // Release 33a (the owner: "Every Pokémon must have exactly one correct encounter rarity classification ... Do not
    // simply change the rarity labels of existing Pokémon randomly"): each Pokémon's rarity follows the rules now.
    if body.get("changes").is_some() {
        return Ok(fail(StatusCode::BAD_REQUEST, "Each Pokémon's rarity follows the rarity rules now, so it can't be set by hand."));
    }
    let changes: Vec<(String, String, String)> = vec![];
    if changes.is_empty() {
        return Ok(fail(StatusCode::BAD_REQUEST, "No changes to save."));
    }
    let admin = current(&app, &h).await?.map(|m| m.id).unwrap_or(0);
    let out = with_db(&app, move |c| {
        let what = wild::describe_tier_changes(&changes);
        let r = wild::set_tiers(c, &changes);
        if r.is_ok() && what != "no change" {
            wild::log_admin(c, crate::unix_now(), admin, &format!("changed Pokémon rarities: {what}"))?;
        }
        Ok(r)
    })
    .await?;
    Ok(match out {
        Ok(n) => ok(json!({ "ok": true, "text": format!("Saved {n} Pokémon. The new rarities are in the game now.") })),
        Err(why) => fail(StatusCode::BAD_REQUEST, &why),
    })
}

// ---------------------------------------------------------------- the Pokémon pictures, from our own site (release 13a)
//
// The research of 22 Nov 2026: hotlinking raw.githubusercontent.com breaks under GitHub's per-address limits (a family
// on one Wi-Fi shares one allowance), sends players' addresses to others, and keeps the pixels unreadable to the
// game. So the game asks this server; the first time anyone needs a picture the server fetches it once from PokeAPI's
// sprite collection and keeps it on the data volume (beside the database, not in the backed-up uploads), and every
// device then keeps it for a year. Only the Pokémon picture folders can be asked for.

static SPRITE_DIR: std::sync::LazyLock<std::path::PathBuf> = std::sync::LazyLock::new(|| {
    if let Ok(d) = std::env::var("SPRITES") {
        return d.into();
    }
    let db = std::env::var("DATABASE").unwrap_or_else(|_| "data.db".into());
    std::path::Path::new(&db).parent().map(|p| p.join("sprites")).unwrap_or_else(|| "sprites".into())
});
const SPRITE_UPSTREAM: &str = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/";
const SPRITE_DIRS: [&str; 13] = ["versions", "generation-v", "black-white", "animated", "other", "showdown", "generation-vii", "icons", "back", "shiny", "female", "official-artwork", "home"];

/// Only the Pokémon picture folders, and a file name of a number (and a form after a dash), .png or .gif.
pub fn sprite_path_ok(path: &str) -> bool {
    let parts: Vec<&str> = path.split('/').collect();
    if path.len() > 120 || parts.len() > 7 || parts.iter().any(|p| p.is_empty()) {
        return false;
    }
    let (file, dirs) = parts.split_last().expect("at least one part");
    let Some((stem, ext)) = file.rsplit_once('.') else { return false };
    let stem_ok = stem.split('-').next().is_some_and(|n| !n.is_empty() && n.len() <= 5 && n.bytes().all(|b| b.is_ascii_digit()))
        && stem.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-')
        && stem.len() <= 24;
    stem_ok && matches!(ext, "png" | "gif") && dirs.iter().all(|d| SPRITE_DIRS.contains(d))
}

/// `GET /arcade/wild-adventures/people/{file}`: the map's people sheets (release 37b: the new looks, made by
/// tools/trainer_art/v2/map_sheets.py into static/wild-people/<look>.png). Only for those who may play, like the rest.
pub async fn people_pic(State(app): State<App>, h: HeaderMap, Path(file): Path<String>) -> Res {
    let m = match signed(current(&app, &h).await?) {
        Ok(m) => m,
        Err(r) => return Ok(r),
    };
    if let Some(r) = locked_out(&app, &m).await? {
        return Ok(r);
    }
    let Some(key) = file.strip_suffix(".png") else { return Ok(fail(StatusCode::NOT_FOUND, "Not found.")) };
    if key.is_empty() || key.len() > 24 || !key.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_') {
        return Ok(fail(StatusCode::NOT_FOUND, "Not found."));
    }
    Ok(match tokio::fs::read(std::path::Path::new("static/wild-people").join(format!("{key}.png"))).await {
        Ok(bytes) => ([(header::CONTENT_TYPE, "image/png"), (header::CACHE_CONTROL, "private, max-age=86400")], bytes).into_response(),
        Err(_) => fail(StatusCode::NOT_FOUND, "Not found."),
    })
}

/// `GET /arcade/wild-adventures/art/{file}`: the map's new pictures (release 38: floors, water, cliffs, trees and
/// props, made by tools/map_art/export_game_art.py into static/wild-art/). Only for those who may play, like the rest.
pub async fn art_pic(State(app): State<App>, h: HeaderMap, Path(file): Path<String>) -> Res {
    let m = match signed(current(&app, &h).await?) {
        Ok(m) => m,
        Err(r) => return Ok(r),
    };
    if let Some(r) = locked_out(&app, &m).await? {
        return Ok(r);
    }
    let (key, kind) = if let Some(k) = file.strip_suffix(".webp") { (k, "image/webp") } else if let Some(k) = file.strip_suffix(".json") { (k, "application/json") } else { return Ok(fail(StatusCode::NOT_FOUND, "Not found.")) };
    if key.is_empty() || key.len() > 40 || !key.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_') {
        return Ok(fail(StatusCode::NOT_FOUND, "Not found."));
    }
    Ok(match tokio::fs::read(std::path::Path::new("static/wild-art").join(&file)).await {
        Ok(bytes) => ([(header::CONTENT_TYPE, kind), (header::CACHE_CONTROL, "private, max-age=86400")], bytes).into_response(),
        Err(_) => fail(StatusCode::NOT_FOUND, "Not found."),
    })
}

/// `GET /arcade/wild-adventures/sprites/{*path}`.
pub async fn sprite(State(app): State<App>, h: HeaderMap, Path(path): Path<String>) -> Res {
    let m = match signed(current(&app, &h).await?) {
        Ok(m) => m,
        Err(r) => return Ok(r),
    };
    if let Some(r) = locked_out(&app, &m).await? {
        return Ok(r);
    }
    if !sprite_path_ok(&path) {
        return Ok(fail(StatusCode::NOT_FOUND, "Not found."));
    }
    let kind = if path.ends_with(".gif") { "image/gif" } else { "image/png" };
    // Release 26a: the costume Pokémon's own pictures (30000 and up) come with the game (tools/wild_costumes.py).
    let num: u32 = path.rsplit('/').next().and_then(|f| f.split(['.', '-']).next()).and_then(|n| n.parse().ok()).unwrap_or(0);
    if num >= 30_000 {
        return Ok(match tokio::fs::read(std::path::Path::new("static/wild-costumes").join(&path)).await {
            Ok(bytes) => ([(header::CONTENT_TYPE, kind), (header::CACHE_CONTROL, "private, max-age=86400")], bytes).into_response(),
            Err(_) => fail(StatusCode::NOT_FOUND, "Not found."),
        });
    }
    let file = SPRITE_DIR.join(&path);
    let send = |bytes: Vec<u8>| ([(header::CONTENT_TYPE, kind), (header::CACHE_CONTROL, "private, max-age=31536000, immutable")], bytes).into_response();
    if let Ok(bytes) = tokio::fs::read(&file).await {
        return Ok(send(bytes));
    }
    // A picture PokeAPI doesn't have is remembered for a week, so it isn't asked for again and again.
    let missing = file.with_extension(format!("{}.missing", if kind == "image/gif" { "gif" } else { "png" }));
    if let Ok(meta) = tokio::fs::metadata(&missing).await {
        if meta.modified().ok().and_then(|t| t.elapsed().ok()).is_some_and(|age| age.as_secs() < 7 * 86_400) {
            return Ok(([(header::CACHE_CONTROL, "private, max-age=86400")], StatusCode::NOT_FOUND).into_response());
        }
    }
    let got = app.http.get(format!("{SPRITE_UPSTREAM}{path}")).header(header::USER_AGENT, "sprite-cache/1.0").timeout(std::time::Duration::from_secs(15)).send().await;
    let res = match got {
        Ok(r) => r,
        Err(_) => return Ok(fail(StatusCode::BAD_GATEWAY, "The picture couldn't be fetched just now.")),
    };
    if res.status() == reqwest::StatusCode::NOT_FOUND {
        if let Some(dir) = missing.parent() {
            let _ = tokio::fs::create_dir_all(dir).await;
        }
        let _ = tokio::fs::write(&missing, b"").await;
        return Ok(([(header::CACHE_CONTROL, "private, max-age=86400")], StatusCode::NOT_FOUND).into_response());
    }
    if !res.status().is_success() {
        return Ok(fail(StatusCode::BAD_GATEWAY, "The picture couldn't be fetched just now."));
    }
    let Ok(bytes) = res.bytes().await else { return Ok(fail(StatusCode::BAD_GATEWAY, "The picture couldn't be fetched just now.")) };
    if bytes.len() > 2_000_000 {
        return Ok(fail(StatusCode::BAD_GATEWAY, "That picture is too big."));
    }
    if let Some(dir) = file.parent() {
        let _ = tokio::fs::create_dir_all(dir).await;
    }
    // Written beside it first, then renamed, so a half-written picture is never served.
    let tmp = file.with_extension(format!("part{}", std::process::id()));
    if tokio::fs::write(&tmp, &bytes).await.is_ok() {
        let _ = tokio::fs::rename(&tmp, &file).await;
    }
    Ok(send(bytes.to_vec()))
}

// ---------------------------------------------------------------- your Pokémon from behind, in battle (release 28f)

/// The owner, 24 Nov 2026: "In the battle my pokemon is facing me instead of the opponent". Your Pokémon is seen from
/// behind, facing the foe, as in the main games: Pokémon Showdown's animated 3D back pictures (play.pokemonshowdown.com,
/// credited on the game page), by picture number ("6": "charizard", "10034": "charizard-megax"; made from Showdown's
/// Pokédex, 1,161 of the game's Pokémon; the costume Pokémon have none).
static SD_BACK: std::sync::LazyLock<std::collections::HashMap<u32, String>> = std::sync::LazyLock::new(|| {
    serde_json::from_str::<std::collections::HashMap<String, String>>(include_str!("../data/showdown_back.json"))
        .unwrap_or_default()
        .into_iter()
        .filter_map(|(k, v)| Some((k.parse().ok()?, v)))
        .filter(|(_, v): &(u32, String)| !v.is_empty() && v.len() <= 40 && v.bytes().all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'-'))
        .collect()
});
const BACK_UPSTREAM: &str = "https://play.pokemonshowdown.com/sprites/";

/// `GET /arcade/wild-adventures/back/{num}.gif` (or `{num}-shiny.gif`): a Pokémon from behind, animated. Fetched once
/// and kept beside the other pictures, like `sprite`; 404 when there is none (the game then turns its front picture).
pub async fn back_pic(State(app): State<App>, h: HeaderMap, Path(file): Path<String>) -> Res {
    sd_pic(&app, &h, &file, "ani-back").await
}
/// `GET /arcade/wild-adventures/anim/{num}.gif` (or `{num}-shiny.gif`): a Pokémon from the front, animated (release
/// 29g: the owner, "mega evolution pokemons look like still images"; the battle's foe when its picture is big enough).
pub async fn anim_pic(State(app): State<App>, h: HeaderMap, Path(file): Path<String>) -> Res {
    sd_pic(&app, &h, &file, "ani").await
}
async fn sd_pic(app: &App, h: &HeaderMap, file: &str, kind: &str) -> Res {
    let m = match signed(current(app, h).await?) {
        Ok(m) => m,
        Err(r) => return Ok(r),
    };
    if let Some(r) = locked_out(app, &m).await? {
        return Ok(r);
    }
    let Some(stem) = file.strip_suffix(".gif") else { return Ok(fail(StatusCode::NOT_FOUND, "Not found.")) };
    let (num, shiny) = match stem.strip_suffix("-shiny") { Some(n) => (n, true), None => (stem, false) };
    let Some(name) = num.parse::<u32>().ok().and_then(|n| SD_BACK.get(&n)) else { return Ok(fail(StatusCode::NOT_FOUND, "Not found.")) };
    let folder = if shiny { format!("{kind}-shiny") } else { kind.to_string() };
    Ok(match sd_gif(app, &folder, name).await {
        Ok(Some(bytes)) => ([(header::CONTENT_TYPE, "image/gif"), (header::CACHE_CONTROL, "private, max-age=31536000, immutable")], bytes).into_response(),
        Ok(None) => ([(header::CACHE_CONTROL, "private, max-age=86400")], StatusCode::NOT_FOUND).into_response(),
        Err(()) => fail(StatusCode::BAD_GATEWAY, "The picture couldn't be fetched just now."),
    })
}
/// One of Pokémon Showdown's animated pictures (`ani`, `ani-back`, and their `-shiny`), fetched once and kept beside the
/// other pictures; None when Showdown has none (remembered for a week).
async fn sd_gif(app: &App, folder: &str, name: &str) -> Result<Option<Vec<u8>>, ()> {
    sd_file(app, folder, name, "gif").await
}
/// (release 29h: also a still picture, `.png`, such as `gen5-back`, for the Pokémon with no animated one from behind)
async fn sd_file(app: &App, folder: &str, name: &str, ext: &str) -> Result<Option<Vec<u8>>, ()> {
    let path = SPRITE_DIR.join("sd").join(folder).join(format!("{name}.{ext}"));
    if let Ok(bytes) = tokio::fs::read(&path).await {
        return Ok(Some(bytes));
    }
    let missing = path.with_extension(format!("{ext}.missing"));
    if let Ok(meta) = tokio::fs::metadata(&missing).await {
        if meta.modified().ok().and_then(|t| t.elapsed().ok()).is_some_and(|age| age.as_secs() < 7 * 86_400) {
            return Ok(None);
        }
    }
    let res = app.http.get(format!("{BACK_UPSTREAM}{folder}/{name}.{ext}")).header(header::USER_AGENT, "sprite-cache/1.0").timeout(std::time::Duration::from_secs(20)).send().await.map_err(|_| ())?;
    if res.status() == reqwest::StatusCode::NOT_FOUND {
        if let Some(dir) = missing.parent() {
            let _ = tokio::fs::create_dir_all(dir).await;
        }
        let _ = tokio::fs::write(&missing, b"").await;
        return Ok(None);
    }
    if !res.status().is_success() {
        return Err(());
    }
    let bytes = res.bytes().await.map_err(|_| ())?;
    if bytes.len() > 4_000_000 || !(if ext == "png" { bytes.starts_with(b"\x89PNG") } else { bytes.starts_with(b"GIF8") }) {
        return Err(());
    }
    if let Some(dir) = path.parent() {
        let _ = tokio::fs::create_dir_all(dir).await;
    }
    let tmp = path.with_extension(format!("part{}", std::process::id()));
    if tokio::fs::write(&tmp, &bytes).await.is_ok() {
        let _ = tokio::fs::rename(&tmp, &path).await;
    }
    Ok(Some(bytes.to_vec()))
}

/// `GET /arcade/wild-adventures/hd/{back|front}/{num}[-shiny].png` (release 29h; the owner: "why does my squirtle look
/// very bad and pixelated when i use it in battle", then "obviously, this dont apply only to squirtle and megas, scrape
/// all back views and all pokemons too", and "check also there are no pokemons showing their front when it should be
/// showing their back"). Every Pokémon's animated picture from behind (and a Mega's or another form's from the front)
/// is small, about 50 to 250 pixels tall, and the battle shows it up to ten times that on a phone. This makes it a
/// large, smooth, moving picture: each frame enlarged along its edges (Scale2x with a colour tolerance, twice for a
/// small one), its last little steps smoothed and its outline kept crisp, all frames in one animated PNG. Made once
/// per picture and kept beside the others. A Pokémon with no animated picture from behind has its still one (Showdown's
/// `gen5-back`) made large the same way.
pub async fn hd_pic(State(app): State<App>, h: HeaderMap, Path((kind, file)): Path<(String, String)>) -> Res {
    let m = match signed(current(&app, &h).await?) {
        Ok(m) => m,
        Err(r) => return Ok(r),
    };
    if let Some(r) = locked_out(&app, &m).await? {
        return Ok(r);
    }
    let not_found = || Ok(([(header::CACHE_CONTROL, "private, max-age=86400")], StatusCode::NOT_FOUND).into_response());
    // (release 30a: `turned` is the front, moving, turned to face the other way, for the few with no picture from
    // behind; `-f` the female's own picture where hers differs, as Showdown has it, else the usual one)
    let (back, turned) = match kind.as_str() {
        "back" => (true, false),
        "front" => (false, false),
        "turned" => (false, true),
        _ => return not_found(),
    };
    let Some(stem) = file.strip_suffix(".png") else { return not_found() };
    let (stem, shiny) = match stem.strip_suffix("-shiny") { Some(n) => (n, true), None => (stem, false) };
    let (num, female) = match stem.strip_suffix("-f") { Some(n) => (n, true), None => (stem, false) };
    let Some(base) = num.parse::<u32>().ok().and_then(|n| SD_BACK.get(&n)) else { return not_found() };
    let sh = if shiny { "-shiny" } else { "" };
    let folder = format!("{}{sh}", if back { "ani-back" } else { "ani" });
    let her = format!("{base}-f");
    let name: &str = if female { &her } else { base };
    let path = SPRITE_DIR.join("sdhd").join(format!("{folder}{}", if turned { "-turned" } else { "" })).join(format!("{name}.png"));
    // (its typical body height, in the picture's pixels, goes with it: the battle sizes it by that, whatever pose its
    // first frame happens to show; the owner: "why is squirtle bigger than charizard here tho")
    let note = path.with_extension("body");
    let send = |bytes: Vec<u8>, body: u32| {
        ([(header::CONTENT_TYPE, "image/png".to_string()), (header::CACHE_CONTROL, "private, max-age=31536000, immutable".to_string()), (header::HeaderName::from_static("x-body"), body.to_string())], bytes).into_response()
    };
    if let (Ok(bytes), Some(body)) = (tokio::fs::read(&path).await, tokio::fs::read_to_string(&note).await.ok().and_then(|t| t.trim().parse::<u32>().ok())) {
        return Ok(send(bytes, body));
    }
    let first = if female { sd_gif(&app, &folder, name).await } else { Ok(None) };
    let src = match if matches!(first, Ok(Some(_))) { first } else { sd_gif(&app, &folder, base).await } {
        Ok(Some(g)) => Some(g),
        Ok(None) if back => match sd_file(&app, &format!("gen5-back{sh}"), base, "png").await {
            Ok(v) => v,
            Err(()) => return Ok(fail(StatusCode::BAD_GATEWAY, "The picture couldn't be fetched just now.")),
        },
        Ok(None) => None,
        Err(()) => return Ok(fail(StatusCode::BAD_GATEWAY, "The picture couldn't be fetched just now.")),
    };
    let Some(src) = src else { return not_found() };
    let Some((png, body)) = tokio::task::spawn_blocking(move || build_hd(&src, turned)).await.ok().flatten() else { return not_found() };
    if let Some(dir) = path.parent() {
        let _ = tokio::fs::create_dir_all(dir).await;
    }
    let tmp = path.with_extension(format!("part{}", std::process::id()));
    if tokio::fs::write(&tmp, &png).await.is_ok() {
        let _ = tokio::fs::rename(&tmp, &path).await;
        let _ = tokio::fs::write(&note, body.to_string()).await;
    }
    Ok(send(png, body))
}

/// Builds the large smooth moving picture (an animated PNG) from a small GIF, or from a still PNG; with it, the
/// Pokémon's typical body height in it (the middle of its frames' solid heights), in the new picture's pixels.
pub fn build_hd(src: &[u8], turned: bool) -> Option<(Vec<u8>, u32)> {
    use image::AnimationDecoder;
    let mut frames: Vec<(image::RgbaImage, u32)> = Vec::new();
    if src.starts_with(b"GIF8") {
        let dec = image::codecs::gif::GifDecoder::new(std::io::Cursor::new(src)).ok()?;
        let all: Vec<image::Frame> = dec.into_frames().take(160).collect::<Result<_, _>>().ok()?;
        // At most 32 frames (each lasting as long as the ones it stands for), so the picture stays light.
        let step = all.len().div_ceil(32).max(1);
        for f in all.into_iter().step_by(step) {
            let (num, den) = f.delay().numer_denom_ms();
            let ms = ((num / den.max(1)).max(20) * step as u32).clamp(30, 2000);
            frames.push((f.into_buffer(), ms));
        }
    } else {
        frames.push((image::load_from_memory(src).ok()?.to_rgba8(), 1000));
    }
    let (fw, fh) = frames.first()?.0.dimensions();
    // The part that is ever solid, with a pixel to spare.
    let (mut x0, mut y0, mut x1, mut y1) = (fw, fh, 0u32, 0u32);
    for (b, _) in &frames {
        for (x, y, p) in b.enumerate_pixels() {
            if p[3] > 20 {
                (x0, y0, x1, y1) = (x0.min(x), y0.min(y), x1.max(x), y1.max(y));
            }
        }
    }
    if x1 < x0 || y1 < y0 {
        return None;
    }
    let (x0, y0, x1, y1) = (x0.saturating_sub(1), y0.saturating_sub(1), (x1 + 1).min(fw - 1), (y1 + 1).min(fh - 1));
    let (w, h) = (x1 - x0 + 1, y1 - y0 + 1);
    let passes = if h < 120 { 2 } else { 1 }; // four times a small one, twice a big one
    let mut heights: Vec<u32> = frames
        .iter()
        .filter_map(|(b, _)| {
            let rows: Vec<u32> = (y0..=y1).filter(|&y| (x0..=x1).any(|x| b.get_pixel(x, y)[3] > 20)).collect();
            Some(rows.last()? - rows.first()? + 1)
        })
        .collect();
    heights.sort_unstable();
    let body = heights.get(heights.len() / 2).copied().unwrap_or(h) << passes;
    let mut out_frames = Vec::with_capacity(frames.len());
    let (mut ow, mut oh) = (w, h);
    for (b, ms) in &frames {
        let mut px: Vec<[u8; 4]> = (0..h).flat_map(|y| (0..w).map(move |x| (x, y))).map(|(x, y)| b.get_pixel(x0 + x, y0 + y).0).collect();
        let (mut cw, mut ch) = (w, h);
        for _ in 0..passes {
            px = scale2x(&px, cw as usize, ch as usize);
            cw *= 2;
            ch *= 2;
        }
        let mut px = smooth(&px, cw as usize, ch as usize);
        if turned {
            for row in px.chunks_mut(cw as usize) {
                row.reverse();
            }
        }
        (ow, oh) = (cw, ch);
        out_frames.push((px, *ms));
    }
    let mut png = Vec::new();
    {
        let mut enc = png::Encoder::new(&mut png, ow, oh);
        enc.set_color(png::ColorType::Rgba);
        enc.set_depth(png::BitDepth::Eight);
        enc.set_compression(png::Compression::Balanced);
        if out_frames.len() > 1 {
            enc.set_animated(out_frames.len() as u32, 0).ok()?;
        }
        let mut wr = enc.write_header().ok()?;
        for (px, ms) in &out_frames {
            if out_frames.len() > 1 {
                wr.set_frame_delay((*ms).min(u16::MAX as u32) as u16, 1000).ok()?;
                wr.set_dispose_op(png::DisposeOp::Background).ok()?;
                wr.set_blend_op(png::BlendOp::Source).ok()?;
            }
            let flat: Vec<u8> = px.iter().flatten().copied().collect();
            wr.write_image_data(&flat).ok()?;
        }
        wr.finish().ok()?;
    }
    Some((png, body))
}

/// Two colours close enough to count as the same for following an edge (both clear, or near in brightness and tint).
fn alike(p: [u8; 4], q: [u8; 4]) -> bool {
    if p[3] < 40 && q[3] < 40 {
        return true;
    }
    if (p[3] as i32 - q[3] as i32).abs() >= 60 {
        return false;
    }
    let yuv = |c: [u8; 4]| {
        let (r, g, b) = (c[0] as f32, c[1] as f32, c[2] as f32);
        let y = 0.299 * r + 0.587 * g + 0.114 * b;
        (y, (b - y) * 0.5, (r - y) * 0.6)
    };
    let (a, b) = (yuv(p), yuv(q));
    (a.0 - b.0).abs() < 24.0 && (a.1 - b.1).abs() < 14.4 && (a.2 - b.2).abs() < 14.4
}
/// Scale2x (EPX): each pixel becomes four, taking a neighbour's colour where two neighbours meet at a corner, so edges
/// run on diagonally instead of in steps.
fn scale2x(px: &[[u8; 4]], w: usize, h: usize) -> Vec<[u8; 4]> {
    let at = |x: isize, y: isize| px[(y.clamp(0, h as isize - 1) as usize) * w + x.clamp(0, w as isize - 1) as usize];
    let mut out = vec![[0u8; 4]; w * h * 4];
    for y in 0..h {
        for x in 0..w {
            let (xi, yi) = (x as isize, y as isize);
            let p = at(xi, yi);
            let (a, b, c, d) = (at(xi, yi - 1), at(xi + 1, yi), at(xi - 1, yi), at(xi, yi + 1));
            let e1 = if alike(c, a) && !alike(c, d) && !alike(a, b) { a } else { p };
            let e2 = if alike(a, b) && !alike(a, c) && !alike(b, d) { b } else { p };
            let e3 = if alike(d, c) && !alike(d, b) && !alike(c, a) { c } else { p };
            let e4 = if alike(b, d) && !alike(b, a) && !alike(d, c) { d } else { p };
            let (ox, oy, ow) = (x * 2, y * 2, w * 2);
            out[oy * ow + ox] = e1;
            out[oy * ow + ox + 1] = e2;
            out[(oy + 1) * ow + ox] = e3;
            out[(oy + 1) * ow + ox + 1] = e4;
        }
    }
    out
}
/// The last little steps softened (a 3 × 3 blur, weighted by how solid each pixel is, so no dark fringe), and the
/// outline made crisp again (its edge steepened).
fn smooth(px: &[[u8; 4]], w: usize, h: usize) -> Vec<[u8; 4]> {
    const K: [[f32; 3]; 3] = [[1.0, 2.0, 1.0], [2.0, 4.0, 2.0], [1.0, 2.0, 1.0]];
    let mut out = vec![[0u8; 4]; w * h];
    for y in 0..h {
        for x in 0..w {
            let (mut r, mut g, mut b, mut a, mut wsum) = (0f32, 0f32, 0f32, 0f32, 0f32);
            for (dy, row) in K.iter().enumerate() {
                for (dx, k) in row.iter().enumerate() {
                    let sx = (x as isize + dx as isize - 1).clamp(0, w as isize - 1) as usize;
                    let sy = (y as isize + dy as isize - 1).clamp(0, h as isize - 1) as usize;
                    let c = px[sy * w + sx];
                    let al = c[3] as f32 / 255.0;
                    r += c[0] as f32 * al * k;
                    g += c[1] as f32 * al * k;
                    b += c[2] as f32 * al * k;
                    a += al * k;
                    wsum += k;
                }
            }
            let al = a / wsum;
            if al <= 0.0 {
                continue;
            }
            let crisp = ((al - 0.5) * 2.2 + 0.5).clamp(0.0, 1.0);
            out[y * w + x] = [(r / a).round().clamp(0.0, 255.0) as u8, (g / a).round().clamp(0.0, 255.0) as u8, (b / a).round().clamp(0.0, 255.0) as u8, (crisp * 255.0).round() as u8];
        }
    }
    out
}

#[cfg(test)]
mod hd_tests {
    #[test]
    fn a_small_animated_picture_becomes_a_large_smooth_animated_png() {
        use image::codecs::gif::GifEncoder;
        use image::{Delay, Frame, Rgba, RgbaImage};
        let mut gif = Vec::new();
        {
            let mut enc = GifEncoder::new(&mut gif);
            for i in 0..3u32 {
                let mut im = RgbaImage::new(20, 20);
                for y in 4..16 {
                    for x in (4 + i)..(12 + i) {
                        im.put_pixel(x, y, Rgba([200, 60, 40, 255]));
                    }
                }
                enc.encode_frame(Frame::from_parts(im, 0, 0, Delay::from_numer_denom_ms(100, 1))).unwrap();
            }
        }
        let (png, body) = super::build_hd(&gif, false).expect("built");
        let (turned, _) = super::build_hd(&gif, true).expect("built turned");
        assert_ne!(png, turned, "the turned one is the mirror image");
        assert_eq!(body, 48, "its body, 12 tall, four times");
        assert!(png.starts_with(b"\x89PNG"));
        assert!(png.windows(4).any(|w| w == b"acTL"), "animated");
        let dec = png::Decoder::new(std::io::Cursor::new(&png)).read_info().unwrap();
        let info = dec.info();
        // the solid part (10 × 12, with a pixel to spare: 12 × 14), four times as large
        assert_eq!((info.width, info.height), (48, 56));
        assert_eq!(info.animation_control.map(|a| a.num_frames), Some(3));
    }
    #[test]
    fn edges_run_on_diagonally_when_enlarged() {
        // a 2 × 2 corner: Scale2x keeps a single solid pixel at a diagonal from being a block
        let (o, x) = ([0, 0, 0, 0], [255, 255, 255, 255]);
        let out = super::scale2x(&[x, o, o, o], 2, 2);
        assert_eq!(out.len(), 16);
        assert_eq!(out[0], x);
    }
}

/// Release 31a (the owner: "pokemon backs still look very ugly and blurred ... EVERY POKEMON ANIMATION EVERYWHERE MUST BE
/// CRISP AND PERFECT NO BLURRY OR BLOCKY"): every Pokémon as a 3D model (the Pokemon 3D API's models, MIT licence:
/// github.com/Pokemon-3D-api/assets), drawn by the player's own screen at its full sharpness from any side, moved by its
/// own skeleton (static/wild-3d.js). Which model is whose: data/p3d_models.json (`num` to [regular, shiny]).
static P3D: std::sync::LazyLock<std::collections::HashMap<u32, [String; 2]>> = std::sync::LazyLock::new(|| {
    serde_json::from_str::<std::collections::HashMap<String, [String; 2]>>(include_str!("../data/p3d_models.json"))
        .unwrap_or_default()
        .into_iter()
        .filter_map(|(k, v)| Some((k.parse().ok()?, v)))
        .collect()
});
const P3D_UPSTREAM: &str = "https://raw.githubusercontent.com/Pokemon-3D-api/assets/main/models/opt/";
/// `GET /arcade/wild-adventures/model/{num}[-shiny].glb`: a Pokémon's 3D model, fetched once and kept beside the pictures.
pub async fn model(State(app): State<App>, h: HeaderMap, Path(file): Path<String>) -> Res {
    let m = match signed(current(&app, &h).await?) {
        Ok(m) => m,
        Err(r) => return Ok(r),
    };
    if let Some(r) = locked_out(&app, &m).await? {
        return Ok(r);
    }
    let not_found = || Ok(([(header::CACHE_CONTROL, "private, max-age=86400")], StatusCode::NOT_FOUND).into_response());
    let Some(stem) = file.strip_suffix(".glb") else { return not_found() };
    let (num, shiny) = match stem.strip_suffix("-shiny") { Some(n) => (n, true), None => (stem, false) };
    let Some(paths) = num.parse::<u32>().ok().and_then(|n| P3D.get(&n)) else { return not_found() };
    let rel = &paths[usize::from(shiny)];
    // (only the library's own folder names and numbers: nothing else can be asked for)
    if !rel.split('/').all(|part| !part.is_empty() && part.chars().all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '-' || c == '_')) || rel.contains("..") {
        return not_found();
    }
    let path = SPRITE_DIR.join("p3d").join(rel);
    let send = |bytes: Vec<u8>| ([(header::CONTENT_TYPE, "model/gltf-binary"), (header::CACHE_CONTROL, "private, max-age=31536000, immutable")], bytes).into_response();
    if let Ok(bytes) = tokio::fs::read(&path).await {
        return Ok(send(bytes));
    }
    let res = match app.http.get(format!("{P3D_UPSTREAM}{rel}")).header(header::USER_AGENT, "sprite-cache/1.0").timeout(std::time::Duration::from_secs(30)).send().await {
        Ok(r) => r,
        Err(_) => return Ok(fail(StatusCode::BAD_GATEWAY, "The model couldn't be fetched just now.")),
    };
    if res.status() == reqwest::StatusCode::NOT_FOUND {
        return not_found();
    }
    let Ok(bytes) = res.bytes().await else { return Ok(fail(StatusCode::BAD_GATEWAY, "The model couldn't be fetched just now.")) };
    if bytes.len() > 20_000_000 || !bytes.starts_with(b"glTF") { // (Lugia's is 15 MB)
        return Ok(fail(StatusCode::BAD_GATEWAY, "The model couldn't be fetched just now."));
    }
    if let Some(dir) = path.parent() {
        let _ = tokio::fs::create_dir_all(dir).await;
    }
    let tmp = path.with_extension(format!("part{}", std::process::id()));
    if tokio::fs::write(&tmp, &bytes).await.is_ok() {
        let _ = tokio::fs::rename(&tmp, &path).await;
    }
    Ok(send(bytes.to_vec()))
}

#[cfg(test)]
mod p3d_tests {
    #[test]
    fn every_pokemon_has_a_model_named_safely() {
        let m = &*super::P3D;
        assert!(m.len() > 1100, "about every Pokémon and most forms: {}", m.len());
        // (57 have no model in the library, mostly the newest; they keep their moving pictures)
        let have = (1..=1025u32).filter(|n| m.contains_key(n)).count();
        assert!(have >= 960, "nearly every Pokémon has a model: {have}");
        assert!(m.contains_key(&7) && m.contains_key(&143) && !m.contains_key(&850));
        // (release 33a: a Mega keeps its own Mega model; 32a had put the plain Pokémon's in by mistake)
        assert_eq!((m[&10034][0].as_str(), m[&10035][0].as_str(), m[&10033][0].as_str()), ("x/6.glb", "y/6.glb", "mega/3.glb"));
        let plain: Vec<&str> = marcuru_rs::wild::DATA.species.values().filter(|s| !s.mega.is_empty() && s.id < 10_100).filter(|s| m.get(&s.id).is_some_and(|v| v[0].starts_with("regular/"))).map(|s| s.slug.as_str()).collect();
        assert!(plain.is_empty(), "every first Mega on its own model: {plain:?}");
        // (release 33b, the owner: "Dynamax doesnt their real actual design": a Gigantamax form never wears its plain
        // Pokémon's model; with none of its own it shows its real Gigantamax picture)
        let borrowed: Vec<&str> = marcuru_rs::wild::DATA.species.values().filter(|s| !s.dynamax.is_empty() && !s.variant.is_empty()).filter(|s| marcuru_rs::wild::species_pub(&s.dynamax).is_some_and(|b| m.get(&s.id).is_some() && m.get(&s.id) == m.get(&b.id))).map(|s| s.slug.as_str()).collect();
        assert!(borrowed.is_empty(), "{borrowed:?}");
        // (release 33c, the owner: "Are you fixing the zygarde?": the library's plain Zygarde is its Cell, a little blob;
        // Zygarde is its 50% Forme)
        assert_eq!(m[&718][0], "multiform/718_2.glb");
        // (and every Mega: its own Mega model, or none, so it shows its real Mega picture; never its plain Pokémon's)
        let megas_plain: Vec<&str> = marcuru_rs::wild::DATA.species.values().filter(|s| !s.mega.is_empty()).filter(|s| m.get(&s.id).is_some_and(|v| v[0].starts_with("regular/"))).map(|s| s.slug.as_str()).collect();
        assert!(megas_plain.is_empty(), "{megas_plain:?}");
        for [r, s] in m.values() {
            for p in [r, s] {
                assert!(p.ends_with(".glb") && !p.contains("..") && p.split('/').count() == 2, "{p}");
            }
        }
    }
}

// ---------------------------------------------------------------- the items' pictures (release 18a)

/// `GET /arcade/wild-adventures/items/{key}.png`: an item's own picture (the owner, 22 Nov 2026: "make sensible looking
/// items, right now they are not displaying correctly in the bag"; they were drawn as coloured shapes). Fetched once
/// from PokeAPI's item pictures and kept beside the Pokémon pictures, like `sprite`. Only the game's items.
pub async fn item_pic(State(app): State<App>, h: HeaderMap, Path(file): Path<String>) -> Res {
    let m = match signed(current(&app, &h).await?) {
        Ok(m) => m,
        Err(r) => return Ok(r),
    };
    if let Some(r) = locked_out(&app, &m).await? {
        return Ok(r);
    }
    let Some(key) = file.strip_suffix(".png") else { return Ok(fail(StatusCode::NOT_FOUND, "Not found.")) };
    if !wild::ITEMS.iter().map(|i| i.0).chain(wild::RARE_ITEMS.iter().map(|i| i.0)).any(|k| k == key) {
        return Ok(fail(StatusCode::NOT_FOUND, "Not found."));
    }
    let file = SPRITE_DIR.join("items").join(format!("{key}.png"));
    let send = |bytes: Vec<u8>| ([(header::CONTENT_TYPE, "image/png"), (header::CACHE_CONTROL, "private, max-age=31536000, immutable")], bytes).into_response();
    if let Ok(bytes) = tokio::fs::read(&file).await {
        return Ok(send(bytes));
    }
    let url = format!("https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/items/{key}.png");
    let Ok(res) = app.http.get(url).header(header::USER_AGENT, "sprite-cache/1.0").timeout(std::time::Duration::from_secs(15)).send().await else {
        return Ok(fail(StatusCode::BAD_GATEWAY, "The picture couldn't be fetched just now."));
    };
    if !res.status().is_success() {
        return Ok(([(header::CACHE_CONTROL, "private, max-age=86400")], StatusCode::NOT_FOUND).into_response());
    }
    let Ok(bytes) = res.bytes().await else { return Ok(fail(StatusCode::BAD_GATEWAY, "The picture couldn't be fetched just now.")) };
    if bytes.len() > 200_000 {
        return Ok(fail(StatusCode::BAD_GATEWAY, "That picture is too big."));
    }
    if let Some(dir) = file.parent() {
        let _ = tokio::fs::create_dir_all(dir).await;
    }
    let tmp = file.with_extension(format!("part{}", std::process::id()));
    if tokio::fs::write(&tmp, &bytes).await.is_ok() {
        let _ = tokio::fs::rename(&tmp, &file).await;
    }
    Ok(send(bytes.to_vec()))
}

// ---------------------------------------------------------------- living pictures (release 17d)

/// `GET /arcade/wild-adventures/strip/{id}` (`25`; `25s` shiny; `25b` from behind; `25bs`): a Pokémon's own idle
/// animation (it breathes, blinks and stirs as in its animated picture) as one PNG of its frames side by side, every
/// frame cropped the same way round the Pokémon, with how long each frame shows. Made once from the animated picture
/// (Black and White's for the first 649, Showdown's after) and kept beside the pictures; the game draws the frames
/// itself, so it plays the same on every browser and phone. 404 when there is no animated picture (the game then uses
/// the still one).
pub async fn strip(State(app): State<App>, h: HeaderMap, Path(id): Path<String>) -> Res {
    let m = match signed(current(&app, &h).await?) {
        Ok(m) => m,
        Err(r) => return Ok(r),
    };
    if let Some(r) = locked_out(&app, &m).await? {
        return Ok(r);
    }
    let digits: String = id.chars().take_while(char::is_ascii_digit).collect();
    let rest = &id[digits.len()..];
    let Ok(num) = digits.parse::<u32>() else { return Ok(fail(StatusCode::NOT_FOUND, "Not found.")) };
    // (release 29g: a Mega or another form, 1026 and up, from Showdown's animated pictures when it has them)
    if !(num >= 1 && (num <= 1025 || (num < 30_000 && SD_BACK.contains_key(&num)))) || !matches!(rest, "" | "s" | "b" | "bs") {
        return Ok(fail(StatusCode::NOT_FOUND, "Not found."));
    }
    let (back, shiny) = (rest.starts_with('b'), rest.ends_with('s'));
    let file = SPRITE_DIR.join("strips").join(format!("{num}{rest}.json"));
    let send = |body: Vec<u8>| ([(header::CONTENT_TYPE, "application/json"), (header::CACHE_CONTROL, "private, max-age=31536000, immutable")], body).into_response();
    let none = || ([(header::CACHE_CONTROL, "private, max-age=86400")], StatusCode::NOT_FOUND).into_response();
    if let Ok(b) = tokio::fs::read(&file).await {
        return Ok(send(b));
    }
    let gif = if num > 1025 {
        let folder = format!("ani{}{}", if back { "-back" } else { "" }, if shiny { "-shiny" } else { "" });
        let Some(name) = SD_BACK.get(&num) else { return Ok(none()) };
        match sd_gif(&app, &folder, name).await { Ok(Some(g)) => g, _ => return Ok(none()) }
    } else {
        let (b, s) = (if back { "back/" } else { "" }, if shiny { "shiny/" } else { "" });
        let path = if num <= 649 { format!("versions/generation-v/black-white/animated/{b}{s}{num}.gif") } else { format!("other/showdown/{b}{s}{num}.gif") };
        let Some(gif) = sprite_bytes(&app, &path).await else { return Ok(none()) };
        gif
    };
    let Some(body) = tokio::task::spawn_blocking(move || build_strip(&gif)).await.ok().flatten() else { return Ok(none()) };
    if let Some(dir) = file.parent() {
        let _ = tokio::fs::create_dir_all(dir).await;
    }
    let tmp = file.with_extension(format!("part{}", std::process::id()));
    if tokio::fs::write(&tmp, &body).await.is_ok() {
        let _ = tokio::fs::rename(&tmp, &file).await;
    }
    Ok(send(body))
}

// ---------------------------------------------------------------- walking in eight directions (release 22b)

const PMD_UPSTREAM: &str = "https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/sprite/";
/// Release 28e (the owner: "My buddy mega charizard doesnt have a flying anime"): the Megas', Primals' and regional
/// forms' own sets in Sprite Collab, by picture number ("10034": "0006/0001", Mega Charizard X); made from its
/// tracker.json (77 forms; the others have none and keep their still picture).
static PMD_FORMS: std::sync::LazyLock<std::collections::HashMap<u32, String>> = std::sync::LazyLock::new(|| {
    serde_json::from_str::<std::collections::HashMap<String, String>>(include_str!("../data/pmd_forms.json"))
        .unwrap_or_default()
        .into_iter()
        .filter_map(|(k, v)| Some((k.parse().ok()?, v)))
        .filter(|(_, v): &(u32, String)| v.len() <= 16 && v.chars().all(|c| c.is_ascii_digit() || c == '/'))
        .collect()
});
/// `GET /arcade/wild-adventures/walk/{num}`: a Pokémon's walk and idle animations in eight directions (the owner, 23 Nov
/// 2026, yes to the sprite set with walk frames: "When buddy switches direction they are like papers being flipped ...
/// they are just wiggling"): from PMD Sprite Collab (CC BY-NC 4.0, credited on the game page), fetched once and kept
/// beside the pictures. JSON: {walk: {fw, fh, dur, png}, idle: {...}}, each sheet 8 rows (down, down-right, right,
/// up-right, up, up-left, left, down-left), its frames side by side, `dur` in 1/60 s. 404 when the set has none.
pub async fn walk(State(app): State<App>, h: HeaderMap, Path(id): Path<String>) -> Res {
    let m = match signed(current(&app, &h).await?) {
        Ok(m) => m,
        Err(r) => return Ok(r),
    };
    if let Some(r) = locked_out(&app, &m).await? {
        return Ok(r);
    }
    let Ok(num) = id.parse::<u32>() else { return Ok(fail(StatusCode::NOT_FOUND, "Not found.")) };
    // Release 42 (the owner, 27 Nov 2026: "I want them all to be consistent - no exception"): our own sheets, in the same
    // shape, for the Pokemon the collection has none for (static/wild-walk, made by tools/map_art/walk_make.py)
    if let Ok(b) = tokio::fs::read(std::path::Path::new("static/wild-walk").join(format!("{num}.json"))).await {
        return Ok(([(header::CONTENT_TYPE, "application/json"), (header::CACHE_CONTROL, "private, max-age=86400")], b).into_response());
    }
    let folder = if (1..=1025).contains(&num) { format!("{num:04}") } else if let Some(f) = PMD_FORMS.get(&num) { f.clone() } else { return Ok(fail(StatusCode::NOT_FOUND, "Not found.")) };
    // (v2, release 28e: with its flying animation where the set has one)
    let file = SPRITE_DIR.join("pmd").join("v2").join(format!("{num}.json"));
    let send = |body: Vec<u8>| ([(header::CONTENT_TYPE, "application/json"), (header::CACHE_CONTROL, "private, max-age=31536000, immutable")], body).into_response();
    let none = || ([(header::CACHE_CONTROL, "private, max-age=86400")], StatusCode::NOT_FOUND).into_response();
    if let Ok(b) = tokio::fs::read(&file).await {
        return Ok(if b.len() < 4 { none() } else { send(b) });
    }
    let base = format!("{PMD_UPSTREAM}{folder}/");
    let get = |url: String| {
        let app = app.clone();
        async move {
            let res = app.http.get(url).header(header::USER_AGENT, "sprite-cache/1.0").timeout(std::time::Duration::from_secs(15)).send().await.ok()?;
            if !res.status().is_success() {
                return None;
            }
            let b = res.bytes().await.ok()?;
            (b.len() < 3_000_000).then(|| b.to_vec())
        }
    };
    let save = |body: Vec<u8>| {
        let file = file.clone();
        async move {
            if let Some(dir) = file.parent() {
                let _ = tokio::fs::create_dir_all(dir).await;
            }
            let tmp = file.with_extension(format!("part{}", std::process::id()));
            if tokio::fs::write(&tmp, &body).await.is_ok() {
                let _ = tokio::fs::rename(&tmp, &file).await;
            }
        }
    };
    let Some(xml) = get(format!("{base}AnimData.xml")).await else {
        save(b"{}".to_vec()).await;
        return Ok(none());
    };
    let xml = String::from_utf8_lossy(&xml).to_string();
    let anims = pmd_anims(&xml);
    let mut out = serde_json::Map::new();
    // Its walk and its rest; and how it flies, where the set has it (release 28e: Hover, or FlapAround).
    for (key, names) in [("walk", &["Walk"][..]), ("idle", &["Idle"][..]), ("fly", &["Hover", "FlapAround"][..])] {
        let Some(mut a) = anims.iter().find(|a| names.contains(&a.0.as_str())).cloned() else { continue };
        if let Some(target) = a.4.clone() {
            if let Some(t) = anims.iter().find(|x| x.0 == target) {
                a = t.clone();
            }
        }
        let Some(png) = get(format!("{base}{}-Anim.png", a.0)).await else { continue };
        use base64::Engine;
        out.insert(key.to_string(), json!({ "fw": a.1, "fh": a.2, "dur": a.3, "png": base64::engine::general_purpose::STANDARD.encode(&png) }));
    }
    if !out.contains_key("walk") {
        save(b"{}".to_vec()).await;
        return Ok(none());
    }
    let body = serde_json::to_vec(&Value::Object(out)).unwrap_or_default();
    save(body.clone()).await;
    Ok(send(body))
}
/// The animations in an AnimData.xml: (name, frame width, frame height, durations, the one it is a copy of).
fn pmd_anims(xml: &str) -> Vec<(String, u32, u32, Vec<u32>, Option<String>)> {
    let tag = |s: &str, t: &str| -> Option<String> { let a = s.find(&format!("<{t}>"))? + t.len() + 2; let b = s[a..].find(&format!("</{t}>"))? + a; Some(s[a..b].trim().to_string()) };
    xml.split("<Anim>").skip(1).filter_map(|chunk| {
        let chunk = chunk.split("</Anim>").next()?;
        let name = tag(chunk, "Name")?;
        let durs: Vec<u32> = chunk.split("<Duration>").skip(1).filter_map(|d| d.split("</Duration>").next()?.trim().parse().ok()).collect();
        Some((name, tag(chunk, "FrameWidth").and_then(|v| v.parse().ok()).unwrap_or(0), tag(chunk, "FrameHeight").and_then(|v| v.parse().ok()).unwrap_or(0), durs, tag(chunk, "CopyOf")))
    }).collect()
}

/// A picture from the cache, or fetched once from PokeAPI's collection and kept there (as `sprite` does).
async fn sprite_bytes(app: &App, path: &str) -> Option<Vec<u8>> {
    if !sprite_path_ok(path) {
        return None;
    }
    let file = SPRITE_DIR.join(path);
    if let Ok(b) = tokio::fs::read(&file).await {
        return Some(b);
    }
    let res = app.http.get(format!("{SPRITE_UPSTREAM}{path}")).header(header::USER_AGENT, "sprite-cache/1.0").timeout(std::time::Duration::from_secs(15)).send().await.ok()?;
    if !res.status().is_success() {
        return None;
    }
    let bytes = res.bytes().await.ok()?;
    if bytes.len() > 4_000_000 {
        return None;
    }
    if let Some(dir) = file.parent() {
        let _ = tokio::fs::create_dir_all(dir).await;
    }
    let tmp = file.with_extension(format!("part{}", std::process::id()));
    if tokio::fs::write(&tmp, &bytes).await.is_ok() {
        let _ = tokio::fs::rename(&tmp, &file).await;
    }
    Some(bytes.to_vec())
}

/// The frames of an animated picture as one strip (JSON: width and height of a frame, how many, each one's time in
/// milliseconds, the PNG in base64): cropped to where the Pokémon is in any frame, at most 64 frames, at least 30 ms each.
pub fn build_strip(gif: &[u8]) -> Option<Vec<u8>> {
    use base64::Engine;
    use image::AnimationDecoder;
    let dec = image::codecs::gif::GifDecoder::new(std::io::Cursor::new(gif)).ok()?;
    let all: Vec<image::Frame> = dec.into_frames().take(160).collect::<Result<_, _>>().ok()?;
    // (release 29g: a long animation thinned to at most 48 frames, each lasting as long as the ones it stands for)
    let step = all.len().div_ceil(48).max(1);
    let frames: Vec<image::Frame> = all.into_iter().step_by(step).collect();
    let first = frames.first()?;
    let (fw, fh) = first.buffer().dimensions();
    let (mut x0, mut y0, mut x1, mut y1) = (fw, fh, 0u32, 0u32);
    for f in &frames {
        for (x, y, p) in f.buffer().enumerate_pixels() {
            if p[3] > 20 {
                (x0, y0, x1, y1) = (x0.min(x), y0.min(y), x1.max(x), y1.max(y));
            }
        }
    }
    if x1 < x0 || y1 < y0 {
        return None;
    }
    let (w, h, n) = (x1 - x0 + 1, y1 - y0 + 1, frames.len() as u32);
    let mut out = image::RgbaImage::new(w * n, h);
    let mut delays = Vec::with_capacity(frames.len());
    for (i, f) in frames.iter().enumerate() {
        let b = f.buffer();
        for y in 0..h {
            for x in 0..w {
                out.put_pixel(i as u32 * w + x, y, *b.get_pixel(x0 + x, y0 + y));
            }
        }
        let (num, den) = f.delay().numer_denom_ms();
        delays.push(((num / den.max(1)).max(20) * step as u32).max(30));
    }
    let mut png = Vec::new();
    image::DynamicImage::ImageRgba8(out).write_to(&mut std::io::Cursor::new(&mut png), image::ImageFormat::Png).ok()?;
    serde_json::to_vec(&json!({ "w": w, "h": h, "n": n, "delays": delays, "png": base64::engine::general_purpose::STANDARD.encode(&png) })).ok()
}

#[cfg(test)]
mod strip_tests {
    #[test]
    fn an_animated_picture_becomes_a_cropped_strip_of_frames() {
        use image::codecs::gif::GifEncoder;
        use image::{Delay, Frame, Rgba, RgbaImage};
        let mut gif = Vec::new();
        {
            let mut enc = GifEncoder::new(&mut gif);
            for i in 0..3u32 {
                let mut im = RgbaImage::from_pixel(20, 20, Rgba([0, 0, 0, 0]));
                for y in 5..15 {
                    for x in 4 + i..10 + i {
                        im.put_pixel(x, y, Rgba([200, 40, 40, 255]));
                    }
                }
                enc.encode_frame(Frame::from_parts(im, 0, 0, Delay::from_numer_denom_ms(100, 1))).unwrap();
            }
        }
        let j: serde_json::Value = serde_json::from_slice(&super::build_strip(&gif).unwrap()).unwrap();
        assert_eq!(j["n"], 3);
        assert_eq!((j["w"].as_u64(), j["h"].as_u64()), (Some(8), Some(10)), "cropped to where the Pokémon is in any frame");
        assert_eq!(j["delays"][0], 100);
        assert!(super::build_strip(b"not a picture").is_none());
    }
}

#[cfg(test)]
mod sprite_tests {
    use super::sprite_path_ok;

    #[test]
    fn only_pokemon_pictures() {
        for ok in ["25.png", "shiny/25.png", "back/shiny/female/25.png", "versions/generation-v/black-white/animated/back/shiny/6.gif", "other/showdown/10034.gif", "versions/generation-vii/icons/25.png", "201-b.png"] {
            assert!(sprite_path_ok(ok), "{ok}");
        }
        for bad in ["../data.db", "..%2f25.png", "25.txt", "x/25.png", "back//25.png", "/25.png", "back/../25.png", "abc.png", "25.png.gif/../x", "other/showdown/25.gif?x=1"] {
            assert!(!sprite_path_ok(bad), "{bad}");
        }
    }
}
