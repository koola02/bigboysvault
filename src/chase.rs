//! Chase Card: the photos of cards one trainer is after, so they need not sit in the phone's album (the owner's trainer, 31 Dec 2026). Sections with names
//! of their own, and a price and a note for each card. The same trainer as the Shift Desk (src/desk.rs) has it, and in the same way: for everybody else, the
//! site's admins too, its addresses are pages that don't exist. That goes for the photos as well: they are not among the site's uploads, which anybody
//! with the address can open, but in a folder of their own beside the database, and only this file hands them out.

use crate::community::{current, fail, gated, html, ok, render, same_site, store_photo, TOO_BIG};
use crate::desk::WHO;
use crate::{with_db, App, Res};
use axum::extract::{DefaultBodyLimit, Multipart, Path, RawQuery, State};
use axum::http::{header, HeaderMap, StatusCode};
use axum::response::IntoResponse;
use axum::routing::{get, post};
use axum::{Json, Router};
use marcuru_rs::{chase_cards as cards, market, members};
use serde_json::{json, Value};
use std::path::PathBuf;

const PAGE: &str = "/me/chase-card";
/// Searches on other sites for what they are after, a tap each. The site asks those sites nothing itself: it only makes the links.
const HUNT: &str = "/me/card-hunt";

/// The line in the menu, for whom it is.
pub fn line(id: Option<i64>) -> Option<Value> {
    (id == Some(WHO)).then(|| json!({ "href": PAGE, "name": "Chase Card" }))
}

pub fn routes() -> Router<App> {
    Router::new()
        .route(PAGE, get(page))
        .route("/me/chase-card/data", get(data))
        .route("/me/chase-card/section/{id}", post(section))
        .route("/me/chase-card/section/{id}/remove", post(section_remove))
        .route("/me/chase-card/section/{id}/photo", post(photo_add).layer(DefaultBodyLimit::max(12 * 1024 * 1024)))
        .route("/me/chase-card/card/{id}", get(photo).post(change))
        .route("/me/chase-card/cards/also", post(cards_also))
        .route("/me/chase-card/cards/remove", post(cards_remove))
        .route(HUNT, get(hunt_page))
        .route("/me/card-hunt/data", get(hunt_data).post(hunt_keep))
}

fn folder(app: &App) -> PathBuf {
    std::path::Path::new(app.db_path.as_str()).with_file_name("chase-cards")
}

fn delete(app: &App, files: impl IntoIterator<Item = String>) {
    for f in files {
        for end in ["_l.jpg", "_s.jpg"] {
            let _ = std::fs::remove_file(folder(app).join(format!("{f}{end}")));
        }
    }
}

/// The trainer's account is deleted: the photos too.
pub async fn forget(app: &App, who: i64) {
    if let Ok(files) = with_db(app, move |c| cards::forget(c, who)).await {
        delete(app, files);
    }
}

async fn theirs(app: &App, h: &HeaderMap) -> Result<bool, (StatusCode, String)> {
    Ok(current(app, h).await?.is_some_and(|m| m.id == WHO))
}

/// Whoever may change something: them, from this site.
async fn may(app: &App, h: &HeaderMap) -> Result<bool, (StatusCode, String)> {
    Ok(same_site(h) && theirs(app, h).await?)
}

#[derive(askama::Template)]
#[template(path = "chase_card.html")]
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

/// Photos put into the folder by hand, with a list of them (`new.json`): they become sections, once.
fn handed_in(c: &rusqlite::Connection, dir: &std::path::Path) -> rusqlite::Result<()> {
    let (new, mine) = (dir.join("new.json"), dir.join("new.taken"));
    if std::fs::rename(&new, &mine).is_err() {
        return Ok(()); // (nothing there, or another request has it)
    }
    let list = std::fs::read(&mine).ok().and_then(|b| serde_json::from_slice::<Vec<cards::Ready>>(&b).ok());
    if let Some(r) = list {
        if let Err(e) = cards::take_in(c, WHO, &r) {
            let _ = std::fs::rename(&mine, &new);
            return Err(e);
        }
    }
    let _ = std::fs::remove_file(&mine);
    Ok(())
}

/// The same for Card Hunt: searches put into the folder by hand (`hunt.json`) go to the end of the list, once.
fn handed_finds(c: &rusqlite::Connection, dir: &std::path::Path) -> rusqlite::Result<()> {
    let (new, mine) = (dir.join("hunt.json"), dir.join("hunt.taken"));
    if std::fs::rename(&new, &mine).is_err() {
        return Ok(());
    }
    if let Some(l) = std::fs::read(&mine).ok().and_then(|b| serde_json::from_slice::<Vec<cards::Find>>(&b).ok()) {
        if !matches!(cards::add_finds(c, WHO, l), Ok(true)) {
            let _ = std::fs::rename(&mine, &new);
            return Ok(()); // (the next time, then)
        }
    }
    let _ = std::fs::remove_file(&mine);
    Ok(())
}

/// Everything as it is now: what the page is drawn from, after each change too.
async fn now(app: &App) -> Res {
    let dir = folder(app);
    let l = with_db(app, move |c| {
        // (there is always a section to put a card in)
        if cards::all(c, WHO)?.is_empty() {
            cards::name_section(c, WHO, 0, "My Chase Cards")?;
        }
        handed_in(c, &dir)?;
        cards::all(c, WHO)
    })
    .await?;
    // Pesos for a dollar, to show every price in either; 0 when it can't be had now.
    let rate = market::fx(&app.http, &app.fx).await.map(|f| f.usd_php).unwrap_or(0.0);
    Ok(ok(json!({ "sections": l, "rate": rate })))
}

async fn data(State(app): State<App>, h: HeaderMap) -> Res {
    if !theirs(&app, &h).await? {
        return Ok(crate::not_found(State(app)).await);
    }
    now(&app).await
}

#[derive(serde::Deserialize)]
struct Name {
    name: String,
}

/// A new section (number 0), or another name for one.
async fn section(State(app): State<App>, h: HeaderMap, Path(id): Path<i64>, Json(req): Json<Name>) -> Res {
    if !may(&app, &h).await? {
        return Ok(crate::not_found(State(app)).await);
    }
    let name = members::clean_line(&req.name, 60);
    if name.is_empty() {
        return Ok(fail(StatusCode::BAD_REQUEST, "Please type a name for the section."));
    }
    if !with_db(&app, move |c| cards::name_section(c, WHO, id, &name)).await? {
        return Ok(fail(StatusCode::BAD_REQUEST, if id == 0 { "That is the most sections there can be." } else { "That section is not there any more." }));
    }
    now(&app).await
}

async fn section_remove(State(app): State<App>, h: HeaderMap, Path(id): Path<i64>) -> Res {
    if !may(&app, &h).await? {
        return Ok(crate::not_found(State(app)).await);
    }
    let files = with_db(&app, move |c| cards::remove_section(c, WHO, id)).await?;
    delete(&app, files);
    now(&app).await
}

async fn photo_add(State(app): State<App>, h: HeaderMap, Path(id): Path<i64>, mut mp: Multipart) -> Res {
    if !may(&app, &h).await? {
        return Ok(crate::not_found(State(app)).await);
    }
    match with_db(&app, move |c| cards::room(c, WHO, id)).await? {
        None => return Ok(fail(StatusCode::BAD_REQUEST, "That section is not there any more.")),
        Some(false) => return Ok(fail(StatusCode::BAD_REQUEST, "There is no room for more cards. Please remove some first.")),
        Some(true) => {}
    }
    let lost = |_| (StatusCode::BAD_REQUEST, "That photo didn't upload.".to_string());
    let mut bytes = vec![];
    while let Some(f) = mp.next_field().await.map_err(lost)? {
        if f.name() == Some("photo") {
            bytes = f.bytes().await.map_err(lost)?.to_vec();
        }
    }
    if bytes.is_empty() {
        return Ok(fail(StatusCode::BAD_REQUEST, "That photo didn't upload."));
    }
    let (dir, file) = (folder(&app), format!("{}{}", members::temp_password(), members::temp_password()));
    let stem = file.clone();
    match gated(move || store_photo(bytes, dir, stem)).await? {
        Ok(_) => {}
        Err(e) => {
            delete(&app, [file]);
            return Ok(fail(StatusCode::BAD_REQUEST, if e == TOO_BIG { "That photo is too big. Please use a smaller one." } else { "That photo couldn't be read. Try a JPEG or PNG." }));
        }
    }
    let name = file.clone();
    match with_db(&app, move |c| cards::add(c, WHO, id, &name)).await {
        Ok(true) => now(&app).await,
        r => {
            delete(&app, [file]);
            r?;
            Ok(fail(StatusCode::BAD_REQUEST, "That section is not there any more."))
        }
    }
}

/// The photo of one card, or its small copy (`?small`).
async fn photo(State(app): State<App>, h: HeaderMap, Path(id): Path<i64>, RawQuery(q): RawQuery) -> Res {
    if theirs(&app, &h).await? {
        if let Some(f) = with_db(&app, move |c| cards::file(c, WHO, id)).await? {
            let end = if q.as_deref() == Some("small") { "_s.jpg" } else { "_l.jpg" };
            if let Ok(b) = tokio::fs::read(folder(&app).join(format!("{f}{end}"))).await {
                // (kept by their own browser only, never by anything in between)
                return Ok(([(header::CONTENT_TYPE, "image/jpeg"), (header::CACHE_CONTROL, "private, max-age=604800")], b).into_response());
            }
        }
    }
    Ok(crate::not_found(State(app)).await)
}

#[derive(serde::Deserialize)]
struct Change {
    price: Option<f64>,
    /// The price is in dollars, not pesos.
    #[serde(default)]
    usd: bool,
    note: String,
    #[serde(default)]
    about: String,
    #[serde(default)]
    released: String,
    section: i64,
}

async fn change(State(app): State<App>, h: HeaderMap, Path(id): Path<i64>, Json(req): Json<Change>) -> Res {
    if !may(&app, &h).await? {
        return Ok(crate::not_found(State(app)).await);
    }
    if req.price.is_some_and(|p| !(0.0..1e9).contains(&p)) {
        return Ok(fail(StatusCode::BAD_REQUEST, "Please check the price."));
    }
    let day = req.released.trim().to_string();
    // (some only have a month, or a year)
    if !(day.is_empty() || (matches!(day.len(), 4 | 7 | 10) && day.bytes().enumerate().all(|(i, b)| if i == 4 || i == 7 { b == b'-' } else { b.is_ascii_digit() }))) {
        return Ok(fail(StatusCode::BAD_REQUEST, "Please check the release date."));
    }
    let (price, note, about) = (req.price.map(|p| (p * 100.0).round() / 100.0), members::clean_text(&req.note, 1000), members::clean_line(&req.about, 60));
    if !with_db(&app, move |c| cards::change(c, WHO, id, (price, req.usd), &note, &about, &day, req.section)).await? {
        return Ok(fail(StatusCode::BAD_REQUEST, "That card is not there any more."));
    }
    now(&app).await
}

#[derive(serde::Deserialize)]
struct Also {
    cards: Vec<i64>,
    section: i64,
}

/// The cards go into another section too, and stay where they are.
async fn cards_also(State(app): State<App>, h: HeaderMap, Json(req): Json<Also>) -> Res {
    if !may(&app, &h).await? {
        return Ok(crate::not_found(State(app)).await);
    }
    match with_db(&app, move |c| Ok((cards::room(c, WHO, req.section)?.is_some(), cards::also(c, WHO, &req.cards, req.section)?))).await? {
        (false, _) => Ok(fail(StatusCode::BAD_REQUEST, "That section is not there any more.")),
        (_, None) => Ok(fail(StatusCode::BAD_REQUEST, "There is no room for that many more cards.")),
        (_, Some(0)) => Ok(fail(StatusCode::BAD_REQUEST, "Already there.")),
        _ => now(&app).await,
    }
}

#[derive(serde::Deserialize)]
struct Picked {
    cards: Vec<i64>,
}

async fn cards_remove(State(app): State<App>, h: HeaderMap, Json(req): Json<Picked>) -> Res {
    if !may(&app, &h).await? {
        return Ok(crate::not_found(State(app)).await);
    }
    let files = with_db(&app, move |c| cards::remove(c, WHO, &req.cards)).await?;
    delete(&app, files);
    now(&app).await
}

#[derive(askama::Template)]
#[template(path = "card_hunt.html")]
struct HuntPage {
    nav: crate::Chrome,
}

async fn hunt_page(State(app): State<App>, h: HeaderMap) -> Res {
    if !theirs(&app, &h).await? {
        return Ok(crate::not_found(State(app)).await);
    }
    let nav = with_db(&app, |c| crate::chrome(c)).await?;
    Ok(html(render(HuntPage { nav })?))
}

async fn hunt_data(State(app): State<App>, h: HeaderMap) -> Res {
    if !theirs(&app, &h).await? {
        return Ok(crate::not_found(State(app)).await);
    }
    let dir = folder(&app);
    let l = with_db(&app, move |c| {
        handed_finds(c, &dir)?;
        cards::hunt(c, WHO)
    })
    .await?;
    Ok(ok(json!(l)))
}

/// A link to a Facebook group, and to nothing else.
fn group_link(u: &str) -> bool {
    let rest = u.strip_prefix("https://").unwrap_or("");
    let (host, path) = rest.split_once('/').unwrap_or((rest, ""));
    matches!(host, "facebook.com" | "www.facebook.com" | "m.facebook.com" | "web.facebook.com") && (path.starts_with("groups/") || path.starts_with("share/")) && u.len() <= 300 && u.bytes().all(|b| b.is_ascii_graphic())
}

async fn hunt_keep(State(app): State<App>, h: HeaderMap, Json(mut req): Json<cards::Hunt>) -> Res {
    if !may(&app, &h).await? {
        return Ok(crate::not_found(State(app)).await);
    }
    if req.finds.len() > 100 || req.groups.len() > 60 {
        return Ok(fail(StatusCode::BAD_REQUEST, "There is no room for more. Please remove some first."));
    }
    for f in &mut req.finds {
        f.words = f.words.iter().map(|w| members::clean_line(w, 80)).filter(|w| !w.is_empty()).take(10).collect();
        f.name = members::clean_line(&f.name, 80);
        if f.name.is_empty() || f.words.is_empty() {
            return Ok(fail(StatusCode::BAD_REQUEST, "Please type what to search for."));
        }
        if f.max.is_some_and(|p| !(1.0..1e9).contains(&p)) {
            return Ok(fail(StatusCode::BAD_REQUEST, "Please check the price."));
        }
    }
    for g in &mut req.groups {
        g.name = members::clean_line(&g.name, 80);
        if g.name.is_empty() {
            return Ok(fail(StatusCode::BAD_REQUEST, "Please type the name of the group."));
        }
        if !group_link(&g.url) {
            return Ok(fail(StatusCode::BAD_REQUEST, "Please paste the link of a Facebook group."));
        }
    }
    let (kept, now) = with_db(&app, move |c| Ok((cards::keep_hunt(c, WHO, &req)?, cards::hunt(c, WHO)?))).await?;
    if !kept {
        return Ok(fail(StatusCode::CONFLICT, "This was changed on another device. Please refresh the page."));
    }
    Ok(ok(json!(now)))
}

#[cfg(test)]
mod tests {
    #[test]
    fn only_links_to_facebook_groups() {
        for u in ["https://www.facebook.com/groups/123/", "https://facebook.com/groups/some.cards?ref=share", "https://www.facebook.com/share/g/1AbC/"] {
            assert!(super::group_link(u), "{u}");
        }
        for u in ["", "http://www.facebook.com/groups/1", "https://facebook.com.example.com/groups/1", "https://www.facebook.com/someone", "javascript:alert(1)", "https://www.facebook.com/groups/a b", "https://x@www.facebook.com/groups/1"] {
            assert!(!super::group_link(u), "{u}");
        }
    }
}
