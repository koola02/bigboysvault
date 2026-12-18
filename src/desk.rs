//! The Shift Desk's page (src/shift_desk.rs in the library keeps the lists). One trainer has it: for everybody else, the site's admins too, its addresses
//! are pages that don't exist, and their menu says nothing of it (the line comes with /me/who, to that trainer alone).

use crate::community::{current, fail, html, ok, render, same_site};
use crate::{with_db, App, Res};
use axum::extract::{DefaultBodyLimit, State};
use axum::http::{HeaderMap, StatusCode};
use axum::routing::{get, post};
use axum::{Json, Router};
use marcuru_rs::shift_desk::{self, Desk};
use serde_json::{json, Value};

/// Whose it is: the trainer's number (it stays when a name changes, and nobody gets it again).
const WHO: i64 = 4;
const PAGE: &str = "/me/shift-desk";

/// The line in the menu, for whom it is.
pub fn line(id: Option<i64>) -> Option<Value> {
    (id == Some(WHO)).then(|| json!({ "href": PAGE, "name": "Shift Desk" }))
}

pub fn routes() -> Router<App> {
    Router::new()
        .route(PAGE, get(page))
        .route("/me/shift-desk/data", get(data).post(save).layer(DefaultBodyLimit::max(1024 * 1024)))
        .route("/me/shift-desk/undo", post(undo))
}

async fn theirs(app: &App, h: &HeaderMap) -> Result<bool, (StatusCode, String)> {
    Ok(current(app, h).await?.is_some_and(|m| m.id == WHO))
}

#[derive(askama::Template)]
#[template(path = "shift_desk.html")]
struct Page {
    nav: crate::Chrome,
}

async fn page(State(app): State<App>, h: HeaderMap) -> Res {
    if !theirs(&app, &h).await? {
        return Ok(crate::not_found(State(app)).await);
    }
    let nav = with_db(&app, |c| crate::chrome(c)).await?;
    Ok(html(render(Page { nav })?))
}

async fn now(app: &App) -> Res {
    let (rev, desk, before) = with_db(app, |c| shift_desk::read(c, WHO)).await?;
    Ok(ok(json!({ "rev": rev, "desk": desk, "undo": before })))
}

async fn data(State(app): State<App>, h: HeaderMap) -> Res {
    if !theirs(&app, &h).await? {
        return Ok(crate::not_found(State(app)).await);
    }
    now(&app).await
}

#[derive(serde::Deserialize)]
struct Save {
    rev: i64,
    desk: Desk,
}
const NEWER: &str = "These lists were changed on another screen. Reload the page to see the newest ones.";

async fn save(State(app): State<App>, h: HeaderMap, Json(req): Json<Save>) -> Res {
    if !theirs(&app, &h).await? || !same_site(&h) {
        return Ok(crate::not_found(State(app)).await);
    }
    let desk = match req.desk.clean() {
        Ok(d) => d,
        Err(e) => return Ok(fail(StatusCode::BAD_REQUEST, &e)),
    };
    let at = crate::unix_now();
    if !with_db(&app, move |c| shift_desk::save(c, WHO, req.rev, &desk, at)).await? {
        return Ok(fail(StatusCode::CONFLICT, NEWER));
    }
    now(&app).await
}

#[derive(serde::Deserialize)]
struct Undo {
    rev: i64,
}

async fn undo(State(app): State<App>, h: HeaderMap, Json(req): Json<Undo>) -> Res {
    if !theirs(&app, &h).await? || !same_site(&h) {
        return Ok(crate::not_found(State(app)).await);
    }
    let at = crate::unix_now();
    if !with_db(&app, move |c| shift_desk::undo(c, WHO, req.rev, at)).await? {
        return Ok(fail(StatusCode::CONFLICT, NEWER));
    }
    now(&app).await
}
