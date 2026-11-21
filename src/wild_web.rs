//! Wild Adventures on the web (the owner, 21 Nov 2026): the game's page, its data, and the trainer's save. The game
//! itself is decided in marcuru_rs::wild; this only checks who is asking and stores the result.
//!
//! - GET  /arcade/wild-adventures            the game (its own full-screen page, with a way back to the site)
//! - GET  /arcade/wild-adventures/data       Pokémon, moves, types and regions (data/wild.json)
//! - GET  /arcade/wild-adventures/save       the signed-in trainer's game
//! - POST /arcade/wild-adventures/{action}   character, starter, intro, pos, encounter (a wild Pokémon on the map),
//!   engage, leave, act, learn, heal, buy, use, party, buddy, walk, deposit, claim, evolve, reset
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
    /// The trainer's site name, to suggest as their trainer name.
    site_name: String,
    data_v: &'static str,
}

/// Raised when data/wild.json changes, so browsers fetch the new one.
const DATA_V: &str = "2";

pub async fn page(State(app): State<App>, h: HeaderMap) -> Res {
    let me = current(&app, &h).await?;
    Ok(html(render(WildPage { signed: me.is_some(), site_name: me.map(|m| m.name).unwrap_or_default(), data_v: DATA_V })?))
}

pub async fn data() -> impl IntoResponse {
    ([(header::CONTENT_TYPE, "application/json"), (header::CACHE_CONTROL, "public, max-age=86400")], wild::DATA_JSON)
}

pub async fn save(State(app): State<App>, h: HeaderMap) -> Res {
    let Some(m) = current(&app, &h).await? else {
        return Ok(fail(StatusCode::UNAUTHORIZED, "Log in to play."));
    };
    let now = crate::unix_now();
    let s = with_db(&app, move |c| wild::load(c, m.id)).await?;
    Ok(ok(json!({ "save": wild::view(&s, now), "badges": badges(), "items": items() })))
}

fn badges() -> Value {
    json!(wild::BADGES.iter().map(|b| json!({ "key": b.0, "name": b.1, "how": b.2 })).collect::<Vec<_>>())
}
fn items() -> Value {
    json!(wild::ITEMS.iter().map(|i| json!({ "key": i.0, "name": i.1, "price": i.2 })).collect::<Vec<_>>())
}

/// Requests a minute, per trainer: plenty for play, not enough to hammer the server.
const PER_MINUTE: u32 = 240;

pub async fn action(State(app): State<App>, h: HeaderMap, Path(what): Path<String>, Json(body): Json<Value>) -> Res {
    let m = match acting(&app, &h).await? {
        Ok(m) => m,
        Err(r) => return Ok(r),
    };
    let now = crate::unix_now();
    let minute = now / 60;
    let key = format!("wild|{}|{minute}", m.id);
    let n = app.limits.get(&key).unwrap_or(0) + 1;
    app.limits.insert(key, n);
    if n > PER_MINUTE {
        return Ok(fail(StatusCode::TOO_MANY_REQUESTS, "Slow down a little, then try again."));
    }
    let id = m.id;
    let result = with_db(&app, move |c| {
        let tx = c.unchecked_transaction()?;
        let mut s = wild::load(&tx, id)?;
        let out = run(&mut s, &what, &body, now);
        if out.is_ok() {
            wild::store(&tx, id, &s, now)?;
        }
        tx.commit()?;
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

fn run(s: &mut Save, what: &str, body: &Value, now: i64) -> Result<Vec<Value>, String> {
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
            if !["valley", "cave", "training"].contains(&map.as_str()) {
                return Err("There's no such place.".into());
            }
            s.map = map;
            s.x = body["x"].as_i64().unwrap_or(0).clamp(0, 400) as i32;
            s.y = body["y"].as_i64().unwrap_or(0).clamp(0, 400) as i32;
            s.dir = ["up", "down", "left", "right"].iter().find(|d| **d == text(body, "dir")).unwrap_or(&"down").to_string();
            Ok(vec![])
        }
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
            wild::spawn(s, &text(body, "area"), now, &mut rng)
        }
        "engage" => wild::engage(s, body["mon"].as_u64().unwrap_or(0), now),
        "leave" => wild::leave(s),
        "buddy" => wild::set_buddy(s, body["mon"].as_u64().unwrap_or(0)),
        "walk" => wild::buddy_walk(s, body["steps"].as_u64().unwrap_or(0).min(1000) as u32, now, &mut rng),
        "deposit" => wild::deposit(s, body["mon"].as_u64().unwrap_or(0), body["hours"].as_u64().unwrap_or(0) as u32, &text(body, "focus"), now),
        "claim" => wild::claim(s, body["mon"].as_u64().unwrap_or(0), now, &mut rng),
        "evolve" => wild::evolve_now(s, body["mon"].as_u64().unwrap_or(0), now),
        "reset" => {
            if body["confirm"].as_bool() != Some(true) {
                return Err("Confirm to start over.".into());
            }
            wild::reset(s)
        }
        "act" => {
            let a: Action = serde_json::from_value(body.clone()).map_err(|_| "Choose what to do.".to_string())?;
            wild::act(s, a, now, &mut rng)
        }
        "learn" => {
            let forget = body["forget"].as_u64().map(|f| f as usize);
            wild::answer_learn(s, body["mon"].as_u64().unwrap_or(0), &text(body, "move"), forget)
        }
        "heal" => wild::heal_at_center(s),
        "buy" => wild::buy(s, &text(body, "item"), body["qty"].as_u64().unwrap_or(1) as u32),
        "use" => wild::use_item(s, &text(body, "item"), body["mon"].as_u64().unwrap_or(0), now),
        "party" => {
            let ids: Vec<u64> = body["ids"].as_array().map(|a| a.iter().filter_map(|v| v.as_u64()).collect()).unwrap_or_default();
            wild::set_party(s, &ids).map(|_| vec![])
        }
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
    let out = with_db(&app, move |c| {
        use rusqlite::OptionalExtension;
        let Some(id) = c.query_row("SELECT id FROM members WHERE lower(name)=lower(?1)", [&name], |r| r.get::<_, i64>(0)).optional()? else { return Ok(Err("No trainer by that name.".to_string())) };
        let mut s = wild::load(c, id)?;
        if s.look.is_empty() {
            return Ok(Err("That trainer hasn't started Wild Adventures yet.".to_string()));
        }
        s.money = (s.money as i64 + add).max(0) as u64;
        wild::store(c, id, &s, now)?;
        Ok(Ok(json!({ "ok": true, "member": id, "money": s.money })))
    })
    .await?;
    Ok(match out {
        Ok(v) => ok(v),
        Err(why) => fail(StatusCode::BAD_REQUEST, &why),
    })
}
