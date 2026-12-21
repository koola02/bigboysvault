//! Vault War's profile window (static/draft-lobby-ui.js): `GET /arcade/draft-game/profile` says who one is in the game, `POST`
//! changes the name or the picture (src/game_profile.rs in the library keeps them).
use crate::admin::{power, remove_upload, Power};
use crate::community::{current, fail, gated, ok, over_limit, same_site, store_avatar, TOO_BIG};
use crate::draft_live::Game;
use crate::{vault_v2, with_db, App, Res};
use axum::{
    extract::{Multipart, State},
    http::{HeaderMap, StatusCode},
};
use marcuru_rs::game_profile::{self, Profile};
use serde_json::{json, Value};
use std::path::PathBuf;

/// Whoever is playing: a trainer, or the vault's owner (nothing); nobody: not signed in.
async fn who(app: &App, h: &HeaderMap) -> Result<Option<(Option<i64>, bool)>, (StatusCode, String)> {
    Ok(match power(app, h) {
        Power::Admin(who) => Some((who, false)),
        _ => current(app, h).await?.map(|m| (Some(m.id), m.locked())),
    })
}

pub(crate) fn told(p: &Profile) -> Value {
    json!({ "ok": true, "name": p.name, "pic": p.pic, "own": p.own_pic, "id": format!("{:06}", p.who) })
}

pub async fn read(State(app): State<App>, h: HeaderMap) -> Res {
    let Some((who, _)) = who(&app, &h).await? else { return Ok(fail(StatusCode::NOT_FOUND, "Not found.")) };
    Ok(ok(told(&Game::Today.profile(&app, who).await?)))
}

pub async fn save(State(app): State<App>, h: HeaderMap, mp: Multipart) -> Res {
    if !same_site(&h) {
        return Ok(fail(StatusCode::FORBIDDEN, "That request didn't come from this site."));
    }
    let Some((who, locked)) = who(&app, &h).await? else { return Ok(fail(StatusCode::UNAUTHORIZED, "Please Sign In Again")) };
    change(Game::Today, &app, who, locked, mp).await
}

/// The change itself, in today's game or in v2 and Vault City (src/vault_v2.rs, one profile for those two): the same questions, words and answers; only
/// where it is kept is different.
pub(crate) async fn change(game: Game, app: &App, who: Option<i64>, locked: bool, mut mp: Multipart) -> Res {
    if locked {
        return Ok(fail(StatusCode::FORBIDDEN, "Your Trainer Is Locked Right Now"));
    }
    // (Vault War and Vault City keep one profile: one count of changes)
    let counted = if game == Game::Today { "gameprofile" } else { "gameprofile2" };
    if over_limit(app, format!("{counted}|{}", who.unwrap_or(0)), 30) {
        return Ok(fail(StatusCode::TOO_MANY_REQUESTS, "Too Many Changes. Please Wait A Few Minutes"));
    }
    let (mut name, mut photo, mut drop) = (None::<String>, None::<Vec<u8>>, false);
    while let Some(f) = mp.next_field().await.map_err(|e| (StatusCode::BAD_REQUEST, e.to_string()))? {
        match f.name().unwrap_or_default() {
            "name" => name = Some(f.text().await.map_err(|e| (StatusCode::BAD_REQUEST, e.to_string()))?),
            "photo" => photo = Some(f.bytes().await.map_err(|_| (StatusCode::BAD_REQUEST, "That Photo Didn't Upload".to_string()))?.to_vec()).filter(|b| !b.is_empty()),
            "drop" => drop = true,
            _ => {}
        }
    }
    if let Some(n) = name {
        let n = match game_profile::valid(&n) {
            Ok(n) => n,
            Err(e) => return Ok(fail(StatusCode::BAD_REQUEST, e)),
        };
        let theirs = match game {
            Game::Today => with_db(app, move |c| game_profile::rename(c, who, &n)).await?,
            Game::V2 | Game::City => vault_v2::rename(app, who.unwrap_or(0), n).await?,
        };
        if !theirs {
            return Ok(fail(StatusCode::CONFLICT, "That Name Is Taken"));
        }
    }
    if photo.is_some() || drop {
        let done = match game {
            Game::Today => set_photo(app, who, photo).await?,
            Game::V2 | Game::City => vault_v2::set_photo(app, who.unwrap_or(0), photo).await?,
        };
        match done {
            Ok(()) => {}
            Err(e) if e == TOO_BIG => return Ok(fail(StatusCode::BAD_REQUEST, "That Photo Is Too Big")),
            Err(_) => return Ok(fail(StatusCode::BAD_REQUEST, "That Photo Couldn't Be Read. Try Another One")),
        }
    }
    if let Some(twin) = game.twin() {
        let q = twin.profile(app, who).await?;
        twin.renamed(who, &q.name, &q.pic);
    }
    let p = game.profile(app, who).await?;
    game.renamed(who, &p.name, &p.pic);
    Ok(ok(told(&p)))
}

/// Another picture in today's game, or none of its own; what is wrong with it, if it couldn't be used.
async fn set_photo(app: &App, who: Option<i64>, photo: Option<Vec<u8>>) -> Result<Result<(), String>, (StatusCode, String)> {
    let pic = match photo {
        Some(bytes) => {
            let (dir, stem) = (PathBuf::from(&*app.uploads), format!("g{}-{}", who.unwrap_or(0), marcuru_rs::members::temp_password()));
            match gated(move || store_avatar(bytes, dir, stem)).await? {
                Ok(p) => p,
                Err(e) => return Ok(Err(e)),
            }
        }
        None => String::new(),
    };
    let old = with_db(app, move |c| game_profile::set_pic(c, who, &pic)).await?;
    if !old.is_empty() {
        remove_upload(&app.uploads, &old);
    }
    Ok(Ok(()))
}
