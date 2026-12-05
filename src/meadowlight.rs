//! MEADOWLIGHT: COZY LIVING (Vault Arcade, admins only): a stylized 3D life-simulation game. The game runs in the
//! browser (static/meadowlight/, three.js); this module serves its page and keeps each admin's save game.
//! Saves are versioned JSON documents written by static/meadowlight/game/save.js; the server only checks their size and
//! that they are JSON objects, and keeps one per admin (the owner's key, or a trainer-admin's id) in `settings`.
use crate::community::{fail, html, ok, render};
use crate::{with_db, App, Res};
use axum::{
    extract::State,
    http::{HeaderMap, StatusCode},
    response::IntoResponse,
    Json,
};
use serde_json::{json, Value};

/// The largest save we keep (a furnished home, a garden, the logs and the relationships fit well inside this).
const MAX_SAVE: usize = 1_500_000;

fn save_key(app: &App, h: &HeaderMap) -> Option<String> {
    match crate::admin::power(app, h) {
        crate::admin::Power::Admin(None) => Some("meadowlight_save:owner".into()),
        crate::admin::Power::Admin(Some(id)) => Some(format!("meadowlight_save:{id}")),
        _ => None,
    }
}

fn hidden() -> axum::response::Response {
    fail(StatusCode::NOT_FOUND, "Not found.")
}

#[derive(askama::Template)]
#[template(path = "meadowlight.html")]
struct GamePage {}

/// `GET /arcade/meadowlight`: the game (admins only; to anyone else it isn't there).
pub async fn page(State(app): State<App>, h: HeaderMap) -> Res {
    if !crate::admin::authed(&app, &h) {
        return Ok(hidden());
    }
    let mut res = html(render(GamePage {})?);
    res.headers_mut().insert(axum::http::header::HeaderName::from_static("x-robots-tag"), axum::http::HeaderValue::from_static("noindex, nofollow"));
    Ok(res)
}

/// `GET /arcade/meadowlight/save`: this admin's save, `{ "save": <object> | null }`.
pub async fn load(State(app): State<App>, h: HeaderMap) -> Res {
    let Some(key) = save_key(&app, &h) else { return Ok(hidden()) };
    let text = with_db(&app, move |c| marcuru_rs::blocks::setting(c, &key)).await?;
    let save: Value = text.and_then(|t| serde_json::from_str(&t).ok()).unwrap_or(Value::Null);
    let mut res = ok(json!({ "save": save }));
    res.headers_mut().insert(axum::http::header::CACHE_CONTROL, axum::http::HeaderValue::from_static("private, no-store"));
    Ok(res)
}

/// `POST /arcade/meadowlight/save` (JSON object): keeps this admin's save.
pub async fn store(State(app): State<App>, h: HeaderMap, Json(body): Json<Value>) -> Res {
    if !crate::community::same_site(&h) {
        return Ok(fail(StatusCode::FORBIDDEN, "That request didn't come from this site."));
    }
    let Some(key) = save_key(&app, &h) else { return Ok(hidden()) };
    if !body.is_object() {
        return Ok(fail(StatusCode::BAD_REQUEST, "A save must be a JSON object."));
    }
    let text = body.to_string();
    if text.len() > MAX_SAVE {
        return Ok(fail(StatusCode::PAYLOAD_TOO_LARGE, "That save is too large to keep."));
    }
    with_db(&app, move |c| marcuru_rs::blocks::set_setting(c, &key, &text)).await?;
    Ok(ok(json!({ "ok": true })).into_response())
}
