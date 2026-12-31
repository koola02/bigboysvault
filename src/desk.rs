//! The Shift Desk's page: a box to paste anything in, and the code of the Google Sheet the desk itself is in (static/shift-sheet.txt). One trainer has it:
//! for everybody else, the site's admins too, its addresses are pages that don't exist, and their menu says nothing of it (the line comes with /me/who,
//! to that trainer alone).
//!
//! What is pasted is kept in a file beside the database until it has been worked into something for the Sheet. That comes back in a second file
//! (`READY`, put there by hand), is copied from the page, and then both go. Nothing else of theirs is here but how their
//! attendance is worded, for the code (src/shift_words.rs), and no older versions are kept.

use crate::community::{current, fail, html, ok, render, same_site};
use crate::{with_db, App, Res};
use axum::extract::{DefaultBodyLimit, State};
use axum::http::{HeaderMap, StatusCode};
use axum::routing::{get, post};
use axum::{Json, Router};
use serde_json::{json, Value};
use std::io::ErrorKind;
use std::path::PathBuf;

/// Whose it is: the trainer's number (it stays when a name changes, and nobody gets it again).
pub const WHO: i64 = 4;
const PAGE: &str = "/me/shift-desk";
const PASTED: &str = "shift-desk-pasted.txt";
const READY: &str = "shift-desk-ready.txt";
/// How long what is pasted can be, in letters.
const LONG: usize = 400_000;

/// The line in the menu, for whom it is.
pub fn line(id: Option<i64>) -> Option<Value> {
    (id == Some(WHO)).then(|| json!({ "href": PAGE, "name": "Shift Desk" }))
}

pub fn routes() -> Router<App> {
    Router::new()
        .route(PAGE, get(page))
        .route("/me/shift-desk/data", get(data).post(save).layer(DefaultBodyLimit::max(4 * 1024 * 1024)))
        .route("/me/shift-desk/done", post(done))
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

fn file(app: &App, name: &str) -> PathBuf {
    std::path::Path::new(app.db_path.as_str()).with_file_name(name)
}

fn broken(e: std::io::Error) -> (StatusCode, String) {
    eprintln!("shift desk: {e}");
    (StatusCode::INTERNAL_SERVER_ERROR, "That didn't work. Please try again.".into())
}

async fn read(app: &App, name: &str) -> Result<String, (StatusCode, String)> {
    match tokio::fs::read_to_string(file(app, name)).await {
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(String::new()),
        r => r.map_err(broken),
    }
}

async fn remove(app: &App, name: &str) -> Result<(), (StatusCode, String)> {
    match tokio::fs::remove_file(file(app, name)).await {
        Err(e) if e.kind() != ErrorKind::NotFound => Err(broken(e)),
        _ => Ok(()),
    }
}

async fn data(State(app): State<App>, h: HeaderMap) -> Res {
    if !theirs(&app, &h).await? {
        return Ok(crate::not_found(State(app)).await);
    }
    Ok(ok(json!({ "text": read(&app, PASTED).await?, "ready": read(&app, READY).await?, "words": with_db(&app, |c| marcuru_rs::shift_words::read(c, WHO)).await? })))
}

#[derive(serde::Deserialize)]
struct Save {
    text: String,
}

async fn save(State(app): State<App>, h: HeaderMap, Json(req): Json<Save>) -> Res {
    if !theirs(&app, &h).await? || !same_site(&h) {
        return Ok(crate::not_found(State(app)).await);
    }
    if req.text.chars().count() > LONG {
        return Ok(fail(StatusCode::BAD_REQUEST, "That is too long to save in one piece. Please paste a part of it."));
    }
    if req.text.trim().is_empty() {
        remove(&app, PASTED).await?;
    } else {
        // (under another name first: half of it is never taken for all of it)
        let new = file(&app, "shift-desk-pasted.new");
        tokio::fs::write(&new, &req.text).await.map_err(broken)?;
        tokio::fs::rename(&new, file(&app, PASTED)).await.map_err(broken)?;
    }
    Ok(ok(json!({ "ok": true })))
}

/// It is in their Sheet: what was pasted and what was made of it are no longer needed here.
async fn done(State(app): State<App>, h: HeaderMap) -> Res {
    if !theirs(&app, &h).await? || !same_site(&h) {
        return Ok(crate::not_found(State(app)).await);
    }
    remove(&app, PASTED).await?;
    remove(&app, READY).await?;
    Ok(ok(json!({ "ok": true })))
}
