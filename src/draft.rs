//! Vault Arcade, admins only, and its Draft Game (release 65; the owner, 30 Nov 2026: "Make sure game arcade page is
//! locked - only admin can access that page. Now create draft game in the game arcade page - title Draft Game. It will
//! serve as a testing game for each uploaded characters look in the game, sprites, animation etc, designs of house,
//! trees etc").
//!
//! The Draft Game's library lives in one setting, `draft_game`: every character, building, tree, prop and ground an
//! admin uploaded on Game Access, with how to read it (a character's sheet: its columns, rows, which way each row faces
//! and which frames walk). The pictures are PNGs in the uploads folder (`dg-*.png`, transparency kept); a 3D model is a
//! `dg-*.glb`. The game itself is static/draft-game.js; the library's page is static/game-access.js.

use crate::community::{fail, html, ok, render};
use crate::{with_db, App, Res};
use axum::{
    extract::{Multipart, State},
    http::{HeaderMap, StatusCode},
    response::IntoResponse,
    Json,
};
use serde::{Deserialize, Serialize};
use serde_json::json;

const KEY: &str = "draft_game";
pub const KINDS: [&str; 5] = ["character", "building", "tree", "prop", "ground"];
/// The directions a sheet's rows can face ("none": a row the game doesn't use). A row seen from above has its camera
/// height after an @, in degrees: "down@25" (release 66).
pub const DIRS: [&str; 9] = ["down", "up", "left", "right", "down-right", "down-left", "up-right", "up-left", "none"];
/// The most things the library keeps.
const MAX_ASSETS: usize = 120;

/// One uploaded thing.
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
pub struct Asset {
    pub id: String,
    pub kind: String,
    pub name: String,
    /// The picture (`/uploads/dg-*.png`), its width and height.
    pub url: String,
    pub w: u32,
    pub h: u32,
    /// A 3D model for the 3D modes (`/uploads/dg-*.glb`), if one was uploaded.
    pub model: String,
    /// How tall it stands, in map squares (a person is about 1.25); for a ground, how many squares one picture covers.
    pub size: f64,
    /// A character's sheet: columns and rows of frames, each row's direction, the walking and running frames (in
    /// order), the standing frame and the frames a second.
    pub cols: u32,
    pub rows: u32,
    pub dirs: Vec<String>,
    pub walk: Vec<u32>,
    pub run: Vec<u32>,
    pub idle: u32,
    pub fps: u32,
    /// How far one walking cycle (two steps) carries the character, and one running cycle, in map squares; 0 when
    /// not known. The game moves them by their steps, so the feet never slide (release 66).
    pub stride: f64,
    #[serde(rename = "runStride")]
    pub run_stride: f64,
    /// A close-up for the game's menu (the game's own people only, release 101).
    #[serde(skip_serializing_if = "String::is_empty")]
    pub face: String,
    /// What the owner set for this character (release 176).
    #[serde(skip_serializing_if = "Stats::none")]
    pub stats: Stats,
}

/// What the owner set for a character (release 176; the owner, 11 Dec 2026: "the adjustment menu wherein we can adjust the characters specifics
/// ... Name, Height, Role/s, Basic attack damage, 2nd attack damage, Super attack, Health, Defense etc"). Whatever isn't set is the game's own
/// (static/draft-stats.js).
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
pub struct Stats {
    /// One role, or two.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub roles: Vec<String>,
    /// What a hit of each attack takes.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub basic: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub second: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub power: Option<f64>,
    /// Out of ten.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub health: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub defense: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub speed: Option<f64>,
}

/// The roles a character can have.
const ROLES: [&str; 6] = ["Marksman", "Mage", "Support", "Assassin", "Fighter", "Tank"];

impl Stats {
    fn none(&self) -> bool {
        *self == Stats::default()
    }
    /// Only roles the game has, two at most, and numbers it can play with.
    fn clean(&self) -> Stats {
        let mut roles: Vec<String> = vec![];
        for r in &self.roles {
            if ROLES.contains(&r.as_str()) && !roles.contains(r) && roles.len() < 2 {
                roles.push(r.clone());
            }
        }
        let to = |v: Option<f64>, lo: f64, hi: f64| v.filter(|n| n.is_finite()).map(|n| (n.clamp(lo, hi) * 10.0).round() / 10.0);
        Stats {
            roles,
            basic: to(self.basic, 0.0, 999.0),
            second: to(self.second, 0.0, 999.0),
            power: to(self.power, 0.0, 999.0),
            health: to(self.health, 1.0, 10.0),
            defense: to(self.defense, 1.0, 10.0),
            speed: to(self.speed, 1.0, 10.0),
        }
    }
}

/// A row's direction: one of `DIRS`, with a camera height (1 to 89 degrees) after an @ if it is seen from above.
fn dir_ok(d: &str) -> bool {
    let (base, up) = d.split_once('@').map_or((d, None), |(b, u)| (b, Some(u)));
    DIRS.contains(&base) && up.is_none_or(|u| base != "none" && u.parse::<u32>().is_ok_and(|n| (1..90).contains(&n)))
}

#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
pub struct Library {
    pub assets: Vec<Asset>,
}

fn words(s: &str, max: usize) -> String {
    s.chars().filter(|c| !c.is_control()).collect::<String>().split_whitespace().collect::<Vec<_>>().join(" ").chars().take(max).collect()
}

/// An uploads address the library made itself, or nothing.
fn own_file(s: &str, ext: &str) -> String {
    let ok = s.starts_with("/uploads/dg-") && s.ends_with(ext) && s.len() < 120 && s[9..].bytes().all(|b| b.is_ascii_alphanumeric() || b"._-".contains(&b));
    if ok { s.to_string() } else { String::new() }
}

impl Asset {
    fn clean(mut self) -> Option<Asset> {
        if !KINDS.contains(&self.kind.as_str()) {
            return None;
        }
        self.id = self.id.chars().filter(|c| c.is_ascii_alphanumeric()).take(16).collect();
        if self.id.is_empty() {
            return None;
        }
        self.name = words(&self.name, 40);
        self.face.clear();
        self.url = own_file(&self.url, ".png");
        self.model = own_file(&self.model, ".glb");
        if self.url.is_empty() && self.model.is_empty() {
            return None;
        }
        self.w = self.w.min(8192);
        self.h = self.h.min(8192);
        let (lo, hi, def) = match self.kind.as_str() {
            "character" => (0.5, 6.0, 1.25),
            "building" => (1.0, 30.0, 5.0),
            "tree" => (0.5, 20.0, 3.0),
            "prop" => (0.2, 10.0, 1.0),
            _ => (0.5, 16.0, 4.0),
        };
        self.size = if self.size.is_finite() && self.size > 0.0 { (self.size.clamp(lo, hi) * 1000.0).round() / 1000.0 } else { def };
        if self.kind == "character" {
            self.cols = self.cols.clamp(1, 32);
            self.rows = self.rows.clamp(1, 32);
            self.dirs.truncate(self.rows as usize);
            for d in &mut self.dirs {
                if !dir_ok(d) {
                    *d = "none".into();
                }
            }
            while self.dirs.len() < self.rows as usize {
                self.dirs.push(if self.dirs.is_empty() { "down".into() } else { "none".into() });
            }
            let cols = self.cols;
            for list in [&mut self.walk, &mut self.run] {
                list.retain(|f| *f < cols);
                list.truncate(32);
            }
            self.idle = self.idle.min(cols - 1);
            self.fps = self.fps.clamp(1, 30);
            for v in [&mut self.stride, &mut self.run_stride] {
                *v = if v.is_finite() && *v > 0.0 { (v.clamp(0.1, 10.0) * 1000.0).round() / 1000.0 } else { 0.0 };
            }
        } else {
            (self.stride, self.run_stride) = (0.0, 0.0);
            (self.cols, self.rows, self.idle, self.fps) = (1, 1, 0, 8);
            self.dirs.clear();
            self.walk.clear();
            self.run.clear();
        }
        Some(self)
    }
}

impl Library {
    pub fn clean(self) -> Library {
        let mut seen = std::collections::HashSet::new();
        let assets = self.assets.into_iter().filter_map(Asset::clean).filter(|a| seen.insert(a.id.clone())).take(MAX_ASSETS).collect();
        Library { assets }
    }
    /// Every file the library uses.
    fn files(&self) -> std::collections::HashSet<String> {
        self.assets.iter().flat_map(|a| [a.url.clone(), a.model.clone()]).filter(|s| !s.is_empty()).collect()
    }
}

pub fn load(c: &rusqlite::Connection) -> rusqlite::Result<Library> {
    Ok(marcuru_rs::blocks::setting(c, KEY)?.and_then(|s| serde_json::from_str::<Library>(&s).ok()).unwrap_or_default().clean())
}

// ---------------------------------------------------------------- the game's own people (release 101)

/// The owner, 7 Dec 2026: "Deploy kaede in the game draft first so i can check there. Deploy the rest of the 2d characters
/// as well there so i can decide. In the game menu, list all of them there as well with their image and name, and an
/// option for me to edit their name and height". Kaede and Russ Guy1 (release 107) are 3D models; the others are still pictures from five sides
/// (static/draft-people, 800 pixels a row). Each: id, name, its sheet's width (0: a model), its rows' directions.
const PEOPLE: [(&str, &str, u32, [&str; 5]); 13] = [
    ("kaede", "Kaede", 0, ["down", "none", "none", "none", "none"]),
    ("russguy", "Uzuke", 0, ["down", "none", "none", "none", "none"]),
    ("felis", "Sora", 0, ["down", "none", "none", "none", "none"]),
    ("reaper", "Kurohime", 0, ["down", "none", "none", "none", "none"]),
    // (release 166, the owner, 11 Dec 2026) Taurion, the sun god knight: 2.4 m, his model made from his approved turnaround (GPTcode/3d/out/taurion)
    ("taurion", "Taurion", 0, ["down", "none", "none", "none", "none"]),
    // (the owner, 10 to 12 Dec 2026) Yuna, the support: her model made from the owner's turnaround (GPTcode/3d/out/yuna)
    ("yuna", "Yuna", 0, ["down", "none", "none", "none", "none"]),
    // (the owner, 12 Dec 2026) the White Emissary, a mage who hovers and calls four shadows (GPTcode/3d/out/white_emissary; the shadows are static/draft-people/shade_*.glb)
    ("emissary", "White Emissary", 0, ["down", "none", "none", "none", "none"]),
    ("detective", "Undercover Detective", 242, ["down", "down-left", "left", "up-right", "up"]),
    ("heroine", "Chic Heroine", 294, ["down", "down-right", "left", "up", "right"]),
    ("fogland", "Fogland Schoolboy", 264, ["down", "down-left", "left", "up", "right"]),
    ("celestial", "Celestial Reverie", 274, ["down", "down-left", "left", "up", "right"]),
    ("techwear", "Techwear Heartthrob", 262, ["down", "down-left", "left", "up", "right"]),
    ("ray", "Ray", 248, ["down", "down-left", "left", "up", "right"]),
];
/// The uploaded characters that have a close-up too (static/draft-people/<id>-face.webp).
const FACES: [&str; 5] = ["origkai", "origcoral", "origtobin", "origwren", "orighale"];
/// Raised when a picture or model in static/draft-people changes (browsers keep them a year).
const PEOPLE_V: u32 = 37;
/// How much ground a model's (Kaede's, Russ Guy1's) walk and run cover in two steps, in heights (made with the moves: 3d/out/kaede_claude/anim/motion.py).
/// (release 168) her run's strides are longer (2.25 of her heights; 3d/out/kaede_claude/anim/kaede_run12.py), so her legs turn twice a second, not nearly three times.
const KAEDE_STEPS: (f64, f64) = (0.7555, 2.25);
/// Russ Guy1's, a slower and longer stride (release 111; 3d/out/russguy/aura).
const RUSS_STEPS: (f64, f64) = (0.786, 1.761);
/// Kurohime's (the Reaper): short quiet steps under a long skirt (release 119; 3d/out/reaper2/anim); (release 159) a run of long light strides (3d/out/reaper2/anim2/kuro_run.py).
const REAPER_STEPS: (f64, f64) = (0.5066, 2.45);
/// Sora's (id felis): the old light walk; (release 169) the assassin's low, long prowling run (3d/out/felis/body_assassin/anim/sorarun.py).
const FELIS_STEPS: (f64, f64) = (0.4717, 2.35);
/// Yuna's: a light walk, and a brisk, upright run of her own (3d/out/yuna/anim2/yuna_run.py).
const YUNA_STEPS: (f64, f64) = (0.4831, 2.2162);
/// The White Emissary hovers: how far she goes in one round of her hovering moves (3d/out/white_emissary/game/em_moves.py).
const EMISSARY_STEPS: (f64, f64) = (2.8, 7.9);

fn steps(id: &str) -> (f64, f64) {
    match id {
        // (release 166) Taurion starts with the samurai's moves, so his stride is the samurai's
        "russguy" | "taurion" => RUSS_STEPS,
        "reaper" => REAPER_STEPS,
        "felis" => FELIS_STEPS,
        "yuna" => YUNA_STEPS,
        "emissary" => EMISSARY_STEPS,
        _ => KAEDE_STEPS,
    }
}
/// Names the game's own people had before release 157; one still kept in the menu shows as the new name.
const RETIRED: [(&str, &str); 6] = [("kaede", "Kaede Tachibana"), ("russguy", "Russ Guy1"), ("felis", "Felis"), ("reaper", "Mourning Reaper"), ("reaper", "Reaper"), ("felis", "Miss Felis")];
/// The names and heights the owner gave the game's own people: `{"kaede":{"name":"Kaede","size":1.25}}`.
const PEOPLE_KEY: &str = "draft_people";

/// A person's new name and height (in map squares; 1.25 is 170 cm).
#[derive(Serialize, Deserialize, Clone, Debug, Default, PartialEq)]
#[serde(default)]
pub struct Person {
    #[serde(skip_serializing_if = "String::is_empty")]
    pub id: String,
    pub name: String,
    pub size: f64,
    #[serde(skip_serializing_if = "Stats::none")]
    pub stats: Stats,
}
type Edits = std::collections::BTreeMap<String, Person>;

impl Person {
    fn clean(&self) -> Option<Person> {
        let name = words(&self.name, 40);
        if name.is_empty() || !self.size.is_finite() || self.size <= 0.0 {
            return None;
        }
        Some(Person { id: String::new(), name, size: (self.size.clamp(0.5, 6.0) * 1000.0).round() / 1000.0, stats: self.stats.clean() })
    }
}

/// The game's own people, with the owner's names and heights.
fn people(edits: &Edits) -> Vec<Asset> {
    PEOPLE
        .iter()
        .map(|&(id, name, w, dirs)| {
            let p = edits.get(id).and_then(Person::clean).unwrap_or(Person { id: String::new(), name: name.into(), size: match id { "russguy" => 1.324, "taurion" => 1.765, _ => 1.25 }, stats: Stats::default() });
            // (release 157, the owner's table, 10 Dec 2026: Kaede, Uzuke, Sora, Kurohime) a name the menu kept from before is the new one now
            let p = if RETIRED.iter().any(|&(i, old)| i == id && p.name.eq_ignore_ascii_case(old)) { Person { name: name.into(), ..p } } else { p };
            let file = |tail: &str| format!("/static/draft-people/{id}{tail}?v={PEOPLE_V}");
            Asset {
                id: id.into(),
                kind: "character".into(),
                name: p.name,
                size: p.size,
                stats: p.stats,
                url: if w > 0 { file(".webp") } else { String::new() },
                model: if w > 0 { String::new() } else { file(".glb") },
                face: file("-face.webp"),
                w,
                h: if w > 0 { 4000 } else { 0 },
                cols: 1,
                rows: 5,
                dirs: dirs.iter().map(|d| d.to_string()).collect(),
                fps: 8,
                // (release 104) a model's walk and run cover this much ground in two steps, so its feet never slide
                stride: if w > 0 { 0.0 } else { p.size * steps(id).0 },
                run_stride: if w > 0 { 0.0 } else { p.size * steps(id).1 },
                ..Default::default()
            }
        })
        .collect()
}

fn edits(c: &rusqlite::Connection) -> rusqlite::Result<Edits> {
    Ok(marcuru_rs::blocks::setting(c, PEOPLE_KEY)?.and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default())
}

/// Everything the game shows: its own people first, then the library.
fn roster(c: &rusqlite::Connection) -> rusqlite::Result<Library> {
    let mut assets = people(&edits(c)?);
    assets.extend(load(c)?.assets.into_iter().filter(|a| PEOPLE.iter().all(|p| p.0 != a.id)));
    for a in assets.iter_mut().filter(|a| FACES.contains(&a.id.as_str())) {
        a.face = format!("/static/draft-people/{}-face.webp?v={PEOPLE_V}", a.id);
    }
    Ok(Library { assets })
}

/// Keeps a person's new name and height: the game's own in their setting, an uploaded one in the library.
fn set_person(c: &rusqlite::Connection, id: &str, p: &Person) -> rusqlite::Result<bool> {
    // read and written in one go, so two saves at the same moment both count
    let tx = rusqlite::Transaction::new_unchecked(c, rusqlite::TransactionBehavior::Immediate)?;
    let found = put_person(&tx, id, p)?;
    tx.commit()?;
    Ok(found)
}

fn put_person(c: &rusqlite::Connection, id: &str, p: &Person) -> rusqlite::Result<bool> {
    if PEOPLE.iter().any(|x| x.0 == id) {
        let mut e = edits(c)?;
        e.insert(id.to_string(), p.clone());
        marcuru_rs::blocks::set_setting(c, PEOPLE_KEY, &serde_json::to_string(&e).unwrap_or_default())?;
        return Ok(true);
    }
    let mut lib = load(c)?;
    let Some(a) = lib.assets.iter_mut().find(|a| a.id == id && a.kind == "character") else { return Ok(false) };
    (a.name, a.size, a.stats) = (p.name.clone(), p.size, p.stats.clone());
    marcuru_rs::blocks::set_setting(c, KEY, &data_attr(&lib))?;
    Ok(true)
}

/// `POST /arcade/draft-game/person`: a character's name, height and stats, from the game's menu (admins only).
pub async fn person(State(app): State<App>, h: HeaderMap, Json(body): Json<Person>) -> Res {
    if let Some(r) = may_change(&app, &h) {
        return Ok(r);
    }
    let Some(p) = body.clean() else { return Ok(fail(StatusCode::BAD_REQUEST, "Give a name and a height.")) };
    let q = p.clone();
    if !with_db(&app, move |c| Ok(set_person(c, &body.id, &q)?)).await? {
        return Ok(fail(StatusCode::NOT_FOUND, "That character isn't in the game any more."));
    }
    Ok(ok(json!({ "ok": true, "name": p.name, "size": p.size, "stats": p.stats })))
}

fn data_attr(lib: &Library) -> String {
    serde_json::to_string(lib).unwrap_or_else(|_| "{}".into())
}

// ---------------------------------------------------------------- the pages

#[derive(askama::Template)]
#[template(path = "admin_game.html")]
struct GameAccessPage {
    nav: crate::Chrome,
    tab: &'static str,
    data: String,
}

/// `GET /admin/game-access`: the Arcade (admins only) and the Draft Game's library.
pub async fn admin_page(State(app): State<App>, h: HeaderMap) -> Res {
    if !crate::admin::authed(&app, &h) {
        return Ok(axum::response::Redirect::to("/admin/trainers").into_response());
    }
    let page = with_db(&app, |c| Ok(GameAccessPage { nav: crate::chrome(c)?, tab: "game", data: data_attr(&load(c)?) })).await?;
    Ok(html(render(page)?))
}

#[derive(askama::Template)]
#[template(path = "arcade.html")]
struct ArcadePage {
    nav: crate::Chrome,
}

/// Where the game is (release 174: its name is Vault War, and it is open to everybody; the owner, 11 Dec 2026: "Unlock the game arcade in bigboys
/// vault (can be accessed by anyone)"). The old address, /arcade/draft-game, still works.
pub const PAGE: &str = "/arcade/vault-war";

/// `GET /arcade`: the games, for everybody.
pub async fn arcade(State(app): State<App>) -> Res {
    let mut nav = with_db(&app, |c| crate::chrome(c)).await?;
    nav.seo = crate::Seo { title: format!("Vault Arcade · {}", nav.brand), desc: "Play Vault War: anime fighters, 1v1 to 5v5 and Battle Royale, free in your browser.".into(), path: "/arcade".into(), image: "/static/vault-war/share.jpg".into(), ..Default::default() };
    Ok(html(render(ArcadePage { nav })?))
}

#[derive(askama::Template)]
#[template(path = "draft_game.html")]
struct DraftPage {
    data: String,
    /// May change the characters' names and heights.
    admin: bool,
}

#[derive(askama::Template)]
#[template(path = "vault_war.html")]
struct GatePage {
    /// "signin" or "join": which of the two is open; what went wrong; the name typed.
    mode: &'static str,
    error: String,
    name: String,
    brand: String,
}

/// The game's front door: sign in, or sign up (with the site's own forms).
pub async fn gate(app: &App, mode: &'static str, name: String, error: &str) -> Res {
    let brand = with_db(app, |c| crate::chrome(c)).await?.brand;
    let mut res = html(render(GatePage { mode, error: error.to_string(), name, brand })?);
    res.headers_mut().insert(axum::http::header::CACHE_CONTROL, axum::http::HeaderValue::from_static("no-store"));
    Ok(res)
}

/// `GET /arcade/vault-war`: the game, for whoever is signed in; anyone else signs in or up first.
pub async fn game(State(app): State<App>, h: HeaderMap) -> Res {
    let admin = crate::admin::authed(&app, &h);
    if !admin && crate::community::current(&app, &h).await?.is_none() {
        return gate(&app, "signin", String::new(), "").await;
    }
    let data = with_db(&app, |c| Ok(data_attr(&roster(c)?))).await?;
    let mut res = html(render(DraftPage { data, admin })?);
    res.headers_mut().insert(axum::http::header::HeaderName::from_static("x-robots-tag"), axum::http::HeaderValue::from_static("noindex, nofollow"));
    Ok(res)
}

// ---------------------------------------------------------------- changes

fn may_change(app: &App, h: &HeaderMap) -> Option<axum::response::Response> {
    if !crate::community::same_site(h) {
        return Some(fail(StatusCode::FORBIDDEN, "That request didn't come from this site."));
    }
    if !crate::admin::authed(app, h) {
        return Some(fail(StatusCode::FORBIDDEN, "Only the vault's admins can do that."));
    }
    None
}

/// `POST /admin/game-access/library`: keeps the library as the page holds it. A file no longer used is deleted.
pub async fn save(State(app): State<App>, h: HeaderMap, Json(body): Json<Library>) -> Res {
    if let Some(r) = may_change(&app, &h) {
        return Ok(r);
    }
    let lib = body.clean();
    let text = serde_json::to_string(&lib).unwrap_or_default();
    if text.len() > 400_000 {
        return Ok(fail(StatusCode::BAD_REQUEST, "That is more than the library can keep."));
    }
    let keep = lib.files();
    let gone = with_db(&app, move |c| {
        let old = load(c)?;
        marcuru_rs::blocks::set_setting(c, KEY, &text)?;
        Ok(old.files().into_iter().filter(|f| !keep.contains(f)).collect::<Vec<_>>())
    })
    .await?;
    for f in gone {
        crate::admin::remove_upload(&app.uploads, &f);
    }
    Ok(ok(json!({ "ok": true, "library": lib })))
}

/// `POST /admin/game-access/upload` (form field "file"): a picture, kept as a PNG with its transparency (up to 4096
/// pixels on its longest side), or a 3D model (.glb, up to 30 MB).
pub async fn upload(State(app): State<App>, h: HeaderMap, mut mp: Multipart) -> Res {
    if let Some(r) = may_change(&app, &h) {
        return Ok(r);
    }
    let mut bytes = None;
    while let Some(f) = mp.next_field().await.map_err(|_| (StatusCode::BAD_REQUEST, "That file didn't upload.".to_string()))? {
        if f.name() == Some("file") {
            bytes = Some(f.bytes().await.map_err(|_| (StatusCode::BAD_REQUEST, "That file didn't upload. It may be too big (40 MB at most).".to_string()))?.to_vec());
        }
    }
    let Some(bytes) = bytes.filter(|b| !b.is_empty()) else { return Ok(fail(StatusCode::BAD_REQUEST, "Choose a file first.")) };
    let dir = std::path::PathBuf::from(&*app.uploads);
    let stem = format!("dg-{}", marcuru_rs::members::temp_password());
    if bytes.starts_with(b"glTF") {
        if bytes.len() > 30 * 1024 * 1024 {
            return Ok(fail(StatusCode::BAD_REQUEST, "That model is too big (30 MB at most)."));
        }
        let name = format!("{stem}.glb");
        let path = dir.join(&name);
        tokio::fs::write(&path, &bytes).await.map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, e.to_string()))?;
        return Ok(ok(json!({ "ok": true, "model": format!("/uploads/{name}") })));
    }
    let name = format!("{stem}.png");
    match crate::community::gated(move || keep_picture(bytes, &dir, &name)).await? {
        Ok((url, w, hgt)) => Ok(ok(json!({ "ok": true, "url": url, "w": w, "h": hgt }))),
        Err(e) => Ok(fail(StatusCode::BAD_REQUEST, &e)),
    }
}

/// Opens a picture safely (up to 48 megapixels), turns it the right way up and keeps it as a PNG, transparency and all.
fn keep_picture(bytes: Vec<u8>, dir: &std::path::Path, name: &str) -> Result<(String, u32, u32), String> {
    use image::{imageops::FilterType, DynamicImage, ImageDecoder, ImageFormat, ImageReader, Limits};
    let bad = || "That file couldn't be read. Use a PNG, JPEG or WebP picture, or a .glb model.".to_string();
    let mut reader = ImageReader::new(std::io::Cursor::new(bytes)).with_guessed_format().map_err(|_| bad())?;
    let mut limits = Limits::default();
    limits.max_image_width = Some(16_000);
    limits.max_image_height = Some(16_000);
    limits.max_alloc = Some(260 * 1024 * 1024);
    reader.limits(limits);
    let mut dec = reader.into_decoder().map_err(|_| bad())?;
    let (w, h) = dec.dimensions();
    if u64::from(w) * u64::from(h) > 48_000_000 {
        return Err("That picture is bigger than the server can open (48 megapixels at most). Please use a smaller one.".into());
    }
    let orient = dec.orientation().ok();
    let mut img = DynamicImage::from_decoder(dec).map_err(|_| bad())?;
    if let Some(o) = orient {
        img.apply_orientation(o);
    }
    let img = DynamicImage::ImageRgba8(img.to_rgba8());
    let img = if img.width().max(img.height()) > 4096 { img.resize(4096, 4096, FilterType::Lanczos3) } else { img };
    img.save_with_format(dir.join(name), ImageFormat::Png).map_err(|e| e.to_string())?;
    Ok((format!("/uploads/{name}"), img.width(), img.height()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_library_keeps_only_what_the_game_can_use() {
        let raw = r#"{"assets":[
            {"id":"a1","kind":"character","name":"  Kai   Arden ","url":"/uploads/dg-abc.png","w":1536,"h":1280,"size":99,"cols":12,"rows":3,"dirs":["down","sideways"],"walk":[1,5,40],"run":[],"idle":50,"fps":0},
            {"id":"a1","kind":"tree","name":"Twin","url":"/uploads/dg-x.png"},
            {"id":"b2","kind":"spaceship","name":"No","url":"/uploads/dg-y.png"},
            {"id":"c3","kind":"tree","name":"Elsewhere","url":"/uploads/sitebg-1.png"},
            {"id":"d4","kind":"building","name":"Shop","url":"","model":"/uploads/dg-shop.glb","size":0,"cols":5,"walk":[1]}
        ]}"#;
        let lib = serde_json::from_str::<Library>(raw).unwrap().clean();
        assert_eq!(lib.assets.len(), 2, "{lib:?}");
        let kai = &lib.assets[0];
        assert_eq!(kai.name, "Kai Arden");
        assert_eq!(kai.size, 6.0, "a person's size kept within its range");
        assert_eq!(kai.dirs, ["down", "none", "none"], "one direction a row, unknown ones unused");
        assert_eq!((kai.walk.clone(), kai.idle, kai.fps), (vec![1, 5], 11, 1));
        assert_eq!((kai.stride, kai.run_stride), (0.0, 0.0), "no strides given: not known");
        let shop = &lib.assets[1];
        assert_eq!((shop.model.as_str(), shop.size, shop.cols, shop.walk.len()), ("/uploads/dg-shop.glb", 5.0, 1, 0));
    }

    /// Release 66: rows seen from above ("down@25"), and the strides the game moves a character by.
    #[test]
    fn rows_from_above_and_strides() {
        let raw = r#"{"assets":[{"id":"k","kind":"character","name":"Kai","url":"/uploads/dg-k.png","cols":20,"rows":5,
            "dirs":["down","down@25","up@50","left@90","none@25"],"walk":[1],"stride":0.8814,"runStride":-2}]}"#;
        let lib = serde_json::from_str::<Library>(raw).unwrap().clean();
        let a = &lib.assets[0];
        assert_eq!(a.dirs, ["down", "down@25", "up@50", "none", "none"]);
        assert_eq!((a.stride, a.run_stride), (0.881, 0.0));
        assert!(serde_json::to_string(a).unwrap().contains("\"runStride\":0.0"));
    }

    /// Release 101: the game's own people, and the names and heights given in the game's menu.
    #[test]
    fn people_and_their_names_and_heights() {
        let c = rusqlite::Connection::open_in_memory().unwrap();
        c.execute_batch("CREATE TABLE settings(key TEXT PRIMARY KEY, value TEXT)").unwrap();
        marcuru_rs::blocks::set_setting(&c, KEY, r#"{"assets":[{"id":"kai1","kind":"character","name":"Kai","url":"/uploads/dg-k.png","size":1.3,"face":"https://elsewhere/x.png"},{"id":"t","kind":"tree","url":"/uploads/dg-t.png"}]}"#).unwrap();
        let all = roster(&c).unwrap().assets;
        assert_eq!(all.len(), PEOPLE.len() + 2);
        assert_eq!((all[0].name.as_str(), all[0].size, all[0].url.as_str()), ("Kaede", 1.25, ""));
        assert!(all[0].model.starts_with("/static/draft-people/kaede.glb?v="));
        assert!(all[PEOPLE.len()].face.is_empty(), "an uploaded character has no close-up of its own");
        assert!(FACES.iter().all(|f| std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join(format!("static/draft-people/{f}-face.webp")).exists()));
        for (a, p) in all.iter().zip(PEOPLE) {
            assert!(p.3.iter().all(|d| dir_ok(d)), "{}", p.0);
            for f in [&a.url, &a.model, &a.face] {
                assert!(f.is_empty() || std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join(f[1..].split('?').next().unwrap()).exists(), "{f}");
            }
        }
        let new = |name: &str, size: f64| Person { id: "x".into(), name: name.into(), size, ..Default::default() }.clean();
        assert!(new("  ", 1.2).is_none() && new("A", 0.0).is_none() && new("A", f64::NAN).is_none());
        assert_eq!(new("Tall", 99.0).unwrap().size, 6.0);
        assert!(set_person(&c, "felis", &new(" Miss   Felis ", 1.2132).unwrap()).unwrap());
        assert!(set_person(&c, "kai1", &new("Kai Arden", 1.206).unwrap()).unwrap());
        assert!(!set_person(&c, "t", &new("Tree", 1.0).unwrap()).unwrap(), "only characters");
        assert!(!set_person(&c, "nobody", &new("No", 1.0).unwrap()).unwrap());
        let all = roster(&c).unwrap().assets;
        let of = |id: &str| all.iter().find(|a| a.id == id).map(|a| (a.name.clone(), a.size)).unwrap();
        assert_eq!(of("felis"), ("Sora".into(), 1.213), "an old name gives way to the new");
        assert!(set_person(&c, "felis", &new("Sora Two", 1.2132).unwrap()).unwrap());
        assert_eq!(roster(&c).unwrap().assets.iter().find(|a| a.id == "felis").unwrap().name, "Sora Two");
        assert_eq!(of("kai1"), ("Kai Arden".into(), 1.206));
        // (release 176) what the owner sets besides: two roles at most, only the game's own, and numbers it can play with
        let set: Person = serde_json::from_str(r#"{"id":"kaede","name":"Kaede","size":1.2,"stats":{"roles":["Mage","Mage","Wizard","Tank","Fighter"],"basic":12.34,"second":-5,"power":5000,"health":40,"speed":7}}"#).unwrap();
        assert!(set_person(&c, "kaede", &set.clean().unwrap()).unwrap());
        let s = roster(&c).unwrap().assets[0].stats.clone();
        assert_eq!(s.roles, ["Mage", "Tank"]);
        assert_eq!((s.basic, s.second, s.power, s.health, s.defense, s.speed), (Some(12.3), Some(0.0), Some(999.0), Some(10.0), None, Some(7.0)));
        assert!(!serde_json::to_string(&new("Plain", 1.2).unwrap()).unwrap().contains("stats"), "nothing set, nothing kept");
        assert_eq!(load(&c).unwrap().assets.len(), 2, "the game's own people never end up in the library");
    }

    #[test]
    fn pictures_keep_their_transparency_and_models_are_files() {
        let dir = std::env::temp_dir().join(format!("dg-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let mut img = image::RgbaImage::new(40, 20);
        img.put_pixel(3, 3, image::Rgba([10, 200, 30, 255]));
        let mut png = vec![];
        image::DynamicImage::ImageRgba8(img).write_to(&mut std::io::Cursor::new(&mut png), image::ImageFormat::Png).unwrap();
        let (url, w, h) = keep_picture(png, &dir, "dg-t.png").unwrap();
        assert_eq!((url.as_str(), w, h), ("/uploads/dg-t.png", 40, 20));
        let back = image::open(dir.join("dg-t.png")).unwrap().to_rgba8();
        assert_eq!(back.get_pixel(0, 0)[3], 0);
        assert_eq!(back.get_pixel(3, 3)[3], 255);
        assert!(keep_picture(b"not a picture".to_vec(), &dir, "dg-u.png").is_err());
        let _ = std::fs::remove_dir_all(&dir);
    }
}
