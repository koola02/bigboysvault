//! Vault War v2, behind its private door: a second version of the game, apart from today's. Its page and its files lie on the data volume beside the
//! database, in `arcade-preview/` (`manifest.json` and `content/`), never in the repository. It speaks the same match protocol as today's game
//! (src/draft_live.rs), with players, matches, names and pictures of its own; only the numbers the admins have set are the same for both.
//!
//! The manifest says who may open it: one admin (`trainer_id`) or, with `"public": true`, everybody who is signed in. For anybody else there is nothing:
//! every address below answers 404, whatever is asked and however, and the door is looked at before anything they send is read.
//!
//! `{"trainer_id": 12, "label": "Vault War v2", "public": false, "v": "42", "files": ["index.html", "cover.webp", "brain.3fa92c17.js.br"]}`
use crate::community::{self, fail, ok, same_site};
use crate::draft_live::{talk, Game, Live};
use crate::{draft, draft_phone, draft_profile, with_db, App};
use axum::{
    extract::{rejection::PathRejection, DefaultBodyLimit, FromRequest, Multipart, Path, Request, State},
    http::{header, HeaderMap, HeaderValue, StatusCode},
    response::{IntoResponse, Response},
    routing::{get, post},
    Json, Router,
};
use marcuru_rs::{
    game_profile::{self, Profile},
    members::{self, Member},
};
use moka::sync::Cache;
use rusqlite::{params, Connection, OptionalExtension, Transaction, TransactionBehavior};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::{
    collections::HashSet,
    fs,
    path::{Path as FsPath, PathBuf},
    sync::{Arc, LazyLock, Mutex},
    time::Duration,
};
use tower_http::services::ServeFile;

/// The addresses, for src/main.rs. Asked in any other way than these, there is nothing there either.
pub(crate) fn routes() -> Router<App> {
    Router::new()
        .route("/arcade/preview/", get(index).fallback(nothing))
        .route("/arcade/preview/data", get(data).fallback(nothing))
        .route("/arcade/preview/live", post(live).fallback(nothing))
        .route("/arcade/preview/phone", post(phone).fallback(nothing).layer(DefaultBodyLimit::max(2048)))
        .route("/arcade/preview/profile", get(read).post(save).fallback(nothing).layer(DefaultBodyLimit::max(8 * 1024 * 1024)))
        .route("/arcade/preview/pic/{name}", get(pic).fallback(nothing))
        .route("/arcade/preview/leaders", get(leaders).fallback(nothing))
        .route("/arcade/preview/{*file}", get(asset).fallback(nothing))
}

// ---------------------------------------------------------------- what there is, and for whom

#[derive(serde::Deserialize)]
struct Manifest {
    /// The one admin it is for.
    #[serde(default)]
    trainer_id: i64,
    /// For everybody signed in.
    #[serde(default)]
    public: bool,
    /// What the button in the Arcade says.
    label: String,
    /// Every file there is, by its name in `content/`: one that isn't named here isn't there.
    files: HashSet<String>,
    /// The build's own number, if it has one.
    #[serde(default)]
    v: Value,
}

impl Manifest {
    /// `m`: signed in, and not blocked.
    fn admits(&self, m: &Member) -> bool {
        self.public || (m.id == self.trainer_id && m.role == "admin" && !m.locked())
    }
}

/// Where v2 lies: beside the database.
fn place(db: &str) -> Option<PathBuf> {
    Some(FsPath::new(db).parent()?.join("arcade-preview"))
}

struct Preview {
    base: PathBuf,
    manifest: Manifest,
}

impl Preview {
    fn load(db: &str, uploads: &str) -> Option<Self> {
        let dir = FsPath::new(db).parent()?.canonicalize().ok()?;
        let base = place(db)?.canonicalize().ok()?;
        if base.parent()? != dir {
            return None;
        }
        // never inside, or around, a folder that everybody may look into
        for public in [uploads, "static"] {
            if !public.is_empty() && FsPath::new(public).exists() {
                let path = FsPath::new(public).canonicalize().ok()?;
                if base.starts_with(&path) || path.starts_with(&base) {
                    return None;
                }
            }
        }
        let manifest: Manifest = serde_json::from_slice(&fs::read(base.join("manifest.json")).ok()?).ok()?;
        let p = Self { base, manifest };
        if (p.manifest.trainer_id <= 0 && !p.manifest.public) || p.manifest.label.trim().is_empty() {
            return None;
        }
        p.path("index.html")?;
        Some(p)
    }

    /// The file of this name, if the manifest names it and it lies in `content/` itself, under exactly that name.
    fn path(&self, name: &str) -> Option<PathBuf> {
        let plain = |x: u8| x.is_ascii_alphanumeric() || b"_-.".contains(&x);
        if name.is_empty() || !name.bytes().all(plain) || !self.manifest.files.contains(name) {
            return None;
        }
        let dir = self.base.join("content");
        let path = dir.join(name).canonicalize().ok()?;
        (path.parent()? == dir && path.file_name()? == name && path.is_file()).then_some(path)
    }

    /// Which build this is: the manifest's own number, or else a fingerprint of the page and of the names of its files (which carry their own).
    fn build(&self) -> String {
        match &self.manifest.v {
            Value::String(v) if !v.trim().is_empty() => return v.trim().into(),
            Value::Number(v) => return v.to_string(),
            _ => {}
        }
        let mut names: Vec<&str> = self.manifest.files.iter().map(String::as_str).collect();
        names.sort_unstable();
        let mut all = names.join("\n").into_bytes();
        all.extend(fs::read(self.base.join("content/index.html")).unwrap_or_default());
        fingerprint(&all)
    }
}

/// Short, and another one whenever anything in it is different.
fn fingerprint(of: &[u8]) -> String {
    Sha256::digest(of).iter().take(6).map(|b| format!("{b:02x}")).collect()
}

/// Whoever was let in.
struct Guest {
    id: i64,
    /// (their trainer is locked: they may play, but change nothing about themselves, as in today's game)
    locked: bool,
    preview: Preview,
}

/// The door: what the manifest says now, and who is signed in now.
async fn look(app: &App, h: &HeaderMap) -> Option<Guest> {
    community::cookie_value(h)?;
    let (db, uploads) = (app.db_path.clone(), app.uploads.clone());
    let preview = tokio::task::spawn_blocking(move || Preview::load(&db, &uploads)).await.ok()??;
    let m = community::current(app, h).await.ok()??;
    preview.manifest.admits(&m).then(|| Guest { id: m.id, locked: m.locked(), preview })
}

/// Whoever was let in stays in for this long before the door is looked at again: with the time the look itself takes, never five seconds.
const IN: Duration = Duration::from_secs(4);

/// The same door, for what is asked many times a second (the files, the pictures, the matches). Only who was let in is remembered, nobody who wasn't.
async fn door(app: &App, h: &HeaderMap) -> Option<Arc<Guest>> {
    static GUESTS: LazyLock<Cache<String, Arc<Guest>>> = LazyLock::new(|| Cache::builder().max_capacity(200).time_to_live(IN).build());
    let key = format!("{}|{}", app.db_path, community::cookie_value(h)?);
    if let Some(g) = GUESTS.get(&key) {
        return Some(g);
    }
    let g = Arc::new(look(app, h).await?);
    GUESTS.insert(key, g.clone());
    Some(g)
}

/// Who is asking, for the matches (src/draft_live.rs).
pub(crate) async fn who(app: &App, h: &HeaderMap) -> Option<i64> {
    door(app, h).await.map(|g| g.id)
}

/// The button in the Arcade, for whoever may open v2.
pub(crate) struct Tile {
    pub label: String,
    /// Its picture's name.
    pub cover: &'static str,
    pub public: bool,
}

pub(crate) async fn tile(app: &App, h: &HeaderMap) -> Option<Tile> {
    let p = look(app, h).await?.preview;
    let cover = if p.path("cover.webp").is_some() { "cover.webp" } else { "cover.jpg" };
    Some(Tile { label: p.manifest.label, cover, public: p.manifest.public })
}

// ---------------------------------------------------------------- how it is answered

/// Nobody keeps it, neither on the way nor on the device.
pub(crate) fn no_store(res: &mut Response) {
    let h = res.headers_mut();
    h.insert(header::CACHE_CONTROL, HeaderValue::from_static("private, no-store"));
    h.insert("cdn-cache-control", HeaderValue::from_static("no-store"));
    h.insert("cloudflare-cdn-cache-control", HeaderValue::from_static("no-store"));
    h.append(header::VARY, HeaderValue::from_static("Cookie"));
}

/// The person's own device keeps it, for good, and still nobody on the way: for what never changes under its name. (Whatever their cookies are: a new one
/// must not throw a hundred megabytes away.)
fn keep(res: &mut Response) {
    let h = res.headers_mut();
    h.insert(header::CACHE_CONTROL, HeaderValue::from_static("private, max-age=31536000, immutable"));
    h.remove(header::VARY);
}

/// What the page may do: programs (WebAssembly too), fonts, pictures and answers from this site only, and what it makes itself (`blob:`, `data:`); its form
/// goes to this site (Sign Out); no other page may show it inside itself.
const CSP: &str = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval' blob:; worker-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; \
    img-src 'self' blob: data:; font-src 'self'; media-src 'self' blob: data:; connect-src 'self' blob: data:; form-action 'self'; base-uri 'none'; frame-ancestors 'none'";

fn headers(mut res: Response) -> Response {
    no_store(&mut res);
    let h = res.headers_mut();
    h.insert("x-robots-tag", HeaderValue::from_static("noindex, nofollow, noarchive"));
    h.insert("x-content-type-options", HeaderValue::from_static("nosniff"));
    // (not `no-referrer`: a browser then sends forms and beacons without saying where they come from, and the site refuses those)
    h.insert("referrer-policy", HeaderValue::from_static("same-origin"));
    h.insert("cross-origin-resource-policy", HeaderValue::from_static("same-origin"));
    h.insert("content-security-policy", HeaderValue::from_static(CSP));
    res
}

fn missing() -> Response {
    headers(StatusCode::NOT_FOUND.into_response())
}
async fn nothing() -> Response {
    missing()
}

// ---------------------------------------------------------------- the page and its files

/// What a squeezed file (`.br`, `.gz`) holds, by the ending under that one.
fn kind(name: &str) -> &'static str {
    match name.rsplit('.').next().unwrap_or_default() {
        "js" | "mjs" => "text/javascript; charset=utf-8",
        "wasm" => "application/wasm",
        "json" => "application/json",
        "css" => "text/css; charset=utf-8",
        "html" => "text/html; charset=utf-8",
        "txt" => "text/plain; charset=utf-8",
        "svg" => "image/svg+xml",
        "webp" => "image/webp",
        "avif" => "image/avif",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "woff2" => "font/woff2",
        "woff" => "font/woff",
        "ttf" => "font/ttf",
        "otf" => "font/otf",
        "mp3" => "audio/mpeg",
        "ogg" => "audio/ogg",
        "m4a" => "audio/mp4",
        "wav" => "audio/wav",
        "glb" => "model/gltf-binary",
        _ => "application/octet-stream", // .data, .bin and whatever else a game packs for itself
    }
}

/// Does the name carry a fingerprint of the file (`brain.3fa92c17.js.br`: 8 or more of 0-9 a-f between two dots)? Then a changed file has another name, and
/// this one is kept on the device for good.
fn fingerprinted(name: &str) -> bool {
    let parts: Vec<&str> = name.split('.').collect();
    parts.len() > 2 && parts[1..parts.len() - 1].iter().any(|p| p.len() >= 8 && p.bytes().all(|b| matches!(b, b'0'..=b'9' | b'a'..=b'f')))
}

async fn serve(app: App, req: Request, file: &str) -> Response {
    let Some(g) = door(&app, req.headers()).await else { return missing() };
    let path = match g.preview.path(file) {
        Some(path) => Some(path),
        // (a new build may have come since the door was last looked at: its page asks for its files at once)
        None => look(&app, req.headers()).await.and_then(|g| g.preview.path(file)),
    };
    let Some(path) = path else { return missing() };
    let Ok(r) = ServeFile::new(path).try_call(req).await else { return missing() };
    let mut res = headers(r.into_response());
    let sent = matches!(res.status(), StatusCode::OK | StatusCode::PARTIAL_CONTENT);
    let squeezed = file.strip_suffix(".br").map(|f| (f, "br")).or_else(|| file.strip_suffix(".gz").map(|f| (f, "gzip")));
    if let Some((inside, how)) = squeezed.filter(|_| sent) {
        res.headers_mut().insert(header::CONTENT_ENCODING, HeaderValue::from_static(how));
        res.headers_mut().insert(header::CONTENT_TYPE, HeaderValue::from_static(kind(inside)));
    }
    if fingerprinted(file) && (sent || res.status() == StatusCode::NOT_MODIFIED) {
        keep(&mut res);
    }
    res
}

/// `GET /arcade/preview/`: the page.
async fn index(State(app): State<App>, req: Request) -> Response {
    serve(app, req, "index.html").await
}

/// `GET /arcade/preview/<name>`: one of the manifest's files.
async fn asset(State(app): State<App>, name: Result<Path<String>, PathRejection>, req: Request) -> Response {
    let Ok(Path(name)) = name else { return missing() };
    serve(app, req, &name).await
}

/// `GET /arcade/preview/data`: what today's page is given in its attributes, since v2's is only a file: the same people and things, files and numbers.
async fn data(State(app): State<App>, h: HeaderMap) -> Response {
    let Some(g) = look(&app, &h).await else { return missing() };
    let draft::Start { lib, files, tune } = match draft::start(&app).await {
        Ok(s) => s,
        Err(e) => return headers(e.into_response()),
    };
    let (admin, public, v) = (crate::admin::authed(&app, &h), g.preview.manifest.public, json!(g.preview.build()));
    let all = format!(r#"{{"lib":{lib},"files":{files},"tune":{tune},"admin":{admin},"public":{public},"v":{v}}}"#);
    headers(([(header::CONTENT_TYPE, "application/json")], all).into_response())
}

// ---------------------------------------------------------------- the matches, and how it runs

/// `POST /arcade/preview/live`: v2's players among themselves, in the words of today's game (`draft_live::live`).
async fn live(State(app): State<App>, req: Request) -> Response {
    if door(&app, req.headers()).await.is_none() {
        return missing();
    }
    let h = req.headers().clone();
    let mut res = match Json::<Live>::from_request(req, &app).await {
        Ok(Json(body)) => talk(Game::V2, &app, &h, body).await.into_response(),
        Err(e) => e.into_response(),
    };
    no_store(&mut res);
    res
}

/// `POST /arcade/preview/phone`: on which kind of device v2 started or stopped, and how smoothly it ran (src/draft_phone.rs).
async fn phone(State(app): State<App>, req: Request) -> Response {
    let Some(g) = look(&app, req.headers()).await else { return missing() };
    let h = req.headers().clone();
    headers(match String::from_request(req, &app).await {
        Ok(body) => draft_phone::note(Game::V2, &app, &h, &body, format!("draftphone2|{}", g.id)).await.into_response(),
        Err(e) => e.into_response(),
    })
}

// ---------------------------------------------------------------- who has won how often

/// Whose end of which match is counted already (their number, the match's room), for as long as that match says it is over. Rooms are numbered anew when the
/// server starts anew, and this is forgotten with them.
static COUNTED: LazyLock<Mutex<HashSet<(i64, String)>>> = LazyLock::new(|| Mutex::new(HashSet::new()));

/// Each answer of a match passes here (src/draft_live.rs `talk`): once it is over, whoever is told so has one more match, and one more win if it was their
/// side's. `room`: the match (`m12`); the open field is no match. `war`: what they are told of it.
pub(crate) async fn result(app: &App, h: &HeaderMap, room: &str, war: &Value) {
    if !room.strip_prefix('m').is_some_and(|n| !n.is_empty() && n.bytes().all(|b| b.is_ascii_digit())) || war.is_null() {
        return;
    }
    let won = war["won"].as_u64();
    if won.is_none() && COUNTED.lock().unwrap_or_else(|e| e.into_inner()).is_empty() {
        return;
    }
    let (Some(side), Some(id)) = (war["side"].as_u64(), who(app, h).await) else { return };
    let new = {
        let (mut all, key) = (COUNTED.lock().unwrap_or_else(|e| e.into_inner()), (id, room.to_string()));
        match won {
            Some(_) => all.insert(key),
            // (fought again in the same room)
            None => {
                all.remove(&key);
                false
            }
        }
    };
    if let (true, Some(won)) = (new, won) {
        let db = app.db_path.clone();
        let sql = "INSERT INTO record(id, wins, games) VALUES(?1, ?2, 1) ON CONFLICT(id) DO UPDATE SET wins=wins+?2, games=games+1";
        let _ = with_db(app, move |_| book(&db)?.execute(sql, params![id, i64::from(won == side)])).await;
    }
}

/// `GET /arcade/preview/leaders`: the players' table on the lobby's big screen: the ten with the most wins, their matches beside.
async fn leaders(State(app): State<App>, h: HeaderMap) -> Response {
    if door(&app, &h).await.is_none() {
        return missing();
    }
    let db = app.db_path.clone();
    let sql = "SELECT p.name, r.wins, r.games FROM record r JOIN profiles p ON p.id=r.id WHERE r.wins>0 ORDER BY r.wins DESC, r.games, p.name LIMIT 10";
    let top = with_db(&app, move |_| {
        book(&db)?.prepare(sql)?.query_map([], |r| Ok(json!({ "n": r.get::<_, String>(0)?, "w": r.get::<_, i64>(1)?, "g": r.get::<_, i64>(2)? })))?.collect::<Result<Vec<Value>, _>>()
    });
    headers(top.await.map(|top| ok(json!({ "top": top }))).into_response())
}

// ---------------------------------------------------------------- the players' names and pictures

/// `GET /arcade/preview/profile`: who one is in v2, in the words of today's profile window (src/draft_profile.rs).
async fn read(State(app): State<App>, h: HeaderMap) -> Response {
    let Some(g) = look(&app, &h).await else { return missing() };
    headers(profile(&app, g.id).await.map(|p| ok(draft_profile::told(&p))).into_response())
}

/// `POST /arcade/preview/profile`: another name or picture, asked and answered as in today's.
async fn save(State(app): State<App>, req: Request) -> Response {
    let Some(g) = look(&app, req.headers()).await else { return missing() };
    if !same_site(req.headers()) {
        return headers(fail(StatusCode::FORBIDDEN, "That request didn't come from this site."));
    }
    let mp = match Multipart::from_request(req, &app).await {
        Ok(mp) => mp,
        Err(e) => return headers(e.into_response()),
    };
    // (somebody who changes something before v2 has ever asked who they are: copied first, so that the rest stays today's)
    if let Err(e) = profile(&app, g.id).await {
        return headers(e.into_response());
    }
    headers(draft_profile::change(Game::V2, &app, Some(g.id), g.locked, mp).await.into_response())
}

/// `GET /arcade/preview/pic/<id>.<fingerprint>.jpg`: a player's picture, for whoever may open v2. Another picture has another address, so the device keeps
/// it; an old address, or one without a fingerprint, gives the picture they have now.
async fn pic(State(app): State<App>, h: HeaderMap, name: Result<Path<String>, PathRejection>) -> Response {
    if door(&app, &h).await.is_none() {
        return missing();
    }
    let Ok(Path(name)) = name else { return missing() };
    let mut parts = name.split('.');
    let (Some(Ok(id)), asked) = (parts.next().map(str::parse::<i64>), parts.next()) else { return missing() };
    let db = app.db_path.clone();
    let photo = with_db(&app, move |_| book(&db)?.query_row("SELECT photo FROM profiles WHERE id=?1", [id], |r| r.get::<_, Vec<u8>>(0)).optional()).await;
    let Some(photo) = photo.ok().flatten().filter(|p| !p.is_empty()) else { return missing() };
    let same = asked == Some(fingerprint(&photo).as_str());
    let mut res = headers(([(header::CONTENT_TYPE, "image/jpeg")], photo).into_response());
    if same {
        keep(&mut res);
    }
    res
}

/// v2's names and pictures, in a file of their own beside the manifest.
fn book(db: &str) -> rusqlite::Result<Connection> {
    let b = Connection::open(place(db).unwrap_or_default().join("profiles.sqlite"))?;
    b.busy_timeout(Duration::from_secs(2))?;
    b.execute_batch(
        "CREATE TABLE IF NOT EXISTS profiles (id INTEGER PRIMARY KEY, name TEXT NOT NULL, photo BLOB NOT NULL);
         CREATE TABLE IF NOT EXISTS record (id INTEGER PRIMARY KEY, wins INTEGER NOT NULL, games INTEGER NOT NULL)",
    )?;
    Ok(b)
}

fn written(b: &Connection, id: i64) -> rusqlite::Result<Option<Profile>> {
    b.query_row("SELECT name, photo FROM profiles WHERE id=?1", [id], |r| {
        let photo: Vec<u8> = r.get(1)?;
        let pic = if photo.is_empty() { String::new() } else { format!("/arcade/preview/pic/{id}.{}.jpg", fingerprint(&photo)) };
        Ok(Profile { who: id, name: r.get(0)?, pic, own_pic: !photo.is_empty() })
    })
    .optional()
}

/// Who a player is in v2. The first time, their name and picture are copied from today's game; from then on the two go their own ways (having no picture is
/// a choice too, and never brings today's back).
pub(crate) async fn profile(app: &App, id: i64) -> Result<Profile, (StatusCode, String)> {
    let db = app.db_path.clone();
    let found = with_db(app, move |c| {
        Ok(match written(&book(&db)?, id)? {
            Some(p) => Ok(p),
            None => Err(game_profile::of(c, Some(id))?),
        })
    });
    let old = match found.await? {
        Ok(p) => return Ok(p),
        Err(old) => old,
    };
    let (db, uploads, pic) = (app.db_path.clone(), app.uploads.clone(), old.pic);
    let photo = community::gated(move || copied(&uploads, &pic).unwrap_or_default()).await?;
    with_db(app, move |_| {
        let b = book(&db)?;
        // (two first visits at the same moment: the first one counts)
        b.execute("INSERT OR IGNORE INTO profiles(id, name, photo) VALUES(?1, ?2, ?3)", params![id, old.name, photo])?;
        Ok(written(&b, id)?.unwrap_or_default())
    })
    .await
}

/// Today's picture, to be v2's: the small square ones the site makes are taken over as they are, anything else is made into one.
fn copied(uploads: &str, pic: &str) -> Option<Vec<u8>> {
    let dir = FsPath::new(uploads).canonicalize().ok()?;
    let path = dir.join(pic.strip_prefix("/uploads/")?).canonicalize().ok()?;
    if path.parent()? != dir || fs::metadata(&path).ok()?.len() > 8 * 1024 * 1024 {
        return None;
    }
    let bytes = fs::read(path).ok()?;
    let seen = image::ImageReader::new(std::io::Cursor::new(&bytes)).with_guessed_format().ok()?;
    let jpeg = seen.format() == Some(image::ImageFormat::Jpeg);
    let (w, h) = seen.into_dimensions().ok()?;
    if jpeg && w == h && w <= 640 {
        return Some(bytes);
    }
    community::avatar(bytes).ok()
}

/// False when the name is somebody else's: in v2, in today's game or on the site.
pub(crate) async fn rename(app: &App, id: i64, name: String) -> Result<bool, (StatusCode, String)> {
    let db = app.db_path.clone();
    with_db(app, move |c| {
        let key = members::name_key(&name);
        if game_profile::taken(c, id, &key)? {
            return Ok(false);
        }
        // (looked up and written in one go: two players may ask for one name at the same moment)
        let b = book(&db)?;
        let t = Transaction::new_unchecked(&b, TransactionBehavior::Immediate)?;
        let others: Vec<String> = t.prepare("SELECT name FROM profiles WHERE id<>?1")?.query_map([id], |r| r.get(0))?.collect::<Result<_, _>>()?;
        if others.iter().any(|n| members::name_key(n) == key) {
            return Ok(false);
        }
        t.execute("UPDATE profiles SET name=?2 WHERE id=?1", params![id, name])?;
        t.commit()?;
        Ok(true)
    })
    .await
}

/// Another picture, or none; what is wrong with it, if it couldn't be used.
pub(crate) async fn set_photo(app: &App, id: i64, photo: Option<Vec<u8>>) -> Result<Result<(), String>, (StatusCode, String)> {
    let jpeg = match photo {
        Some(bytes) => match community::gated(move || community::avatar(bytes)).await? {
            Ok(jpeg) => jpeg,
            Err(e) => return Ok(Err(e)),
        },
        None => Vec::new(),
    };
    let db = app.db_path.clone();
    with_db(app, move |_| book(&db)?.execute("UPDATE profiles SET photo=?2 WHERE id=?1", params![id, jpeg])).await?;
    Ok(Ok(()))
}

/// Their trainer is gone, and so is this. It works while v2 is switched off (no manifest) too.
pub(crate) async fn forget(app: &App, id: i64) {
    let db = app.db_path.clone();
    let _ = tokio::task::spawn_blocking(move || {
        let Some(path) = place(&db).map(|p| p.join("profiles.sqlite")).filter(|p| p.is_file()) else { return };
        let gone = Connection::open_with_flags(path, rusqlite::OpenFlags::SQLITE_OPEN_READ_WRITE).and_then(|b| b.execute("DELETE FROM profiles WHERE id=?1", [id]));
        if gone.is_err() {
            tracing::warn!("Could not clear Arcade profile");
        }
    })
    .await;
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::http::Method;
    use std::{
        future::Future,
        sync::atomic::{AtomicI64, Ordering},
        time::Instant,
    };
    use tower_http::compression::CompressionLayer;

    const TODAY: &str = "/arcade/draft-game";
    const V2: &str = "/arcade/preview";

    // ---------------------------------------------------------------- a small site

    /// Both games on an address of their own, put together as in src/main.rs.
    struct Site {
        dir: PathBuf,
        app: App,
        at: String,
        web: reqwest::Client,
    }

    fn run<F: Future<Output = ()>>(test: impl FnOnce(Site) -> F) {
        let dir = std::env::temp_dir().join(format!("vault-v2-{}", members::temp_password()));
        fs::create_dir_all(dir.join("arcade-preview/content")).unwrap();
        fs::create_dir_all(dir.join("uploads")).unwrap();
        let text = |p: &str| Arc::new(dir.join(p).to_str().unwrap().to_string());
        let app = App {
            db_path: text("site.db"),
            uploads: text("uploads"),
            admin_token: Arc::new("the owner's key of this small site".into()),
            cache: Cache::new(10),
            http: reqwest::Client::new(),
            fx: Arc::new(tokio::sync::Mutex::new(None)),
            prices: Cache::new(10),
            catalog: Cache::new(10),
            sindex: Cache::new(1),
            limits: Cache::new(1000),
            chat: Arc::new(community::ChatHub::new()),
            dm: Arc::new(crate::messages::DmHub::new()),
            changes: Arc::default(),
        };
        // (the two stages are the whole program's: every small site has member numbers of its own, so that no test ever meets another's players)
        static SITES: AtomicI64 = AtomicI64::new(1);
        let c = marcuru_rs::db::open(&app.db_path).unwrap();
        c.execute("DELETE FROM sqlite_sequence WHERE name='members'", []).unwrap();
        c.execute("INSERT INTO sqlite_sequence(name, seq) VALUES('members', ?1)", [SITES.fetch_add(1, Ordering::Relaxed) * 1000]).unwrap();
        drop(c);
        let rt = tokio::runtime::Builder::new_multi_thread().worker_threads(2).enable_all().build().unwrap();
        rt.block_on(async {
            let door = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
            let at = door.local_addr().unwrap().to_string();
            let all = Router::new()
                .route("/arcade", get(draft::arcade))
                .merge(routes())
                .route("/arcade/vault-war", get(draft::game))
                .route("/arcade/draft-game/live", post(crate::draft_live::live))
                .route("/arcade/draft-game/phone", get(draft_phone::list).post(draft_phone::tell))
                .route("/arcade/draft-game/profile", get(draft_profile::read).post(draft_profile::save).layer(DefaultBodyLimit::max(8 * 1024 * 1024)))
                .method_not_allowed_fallback(|| async { StatusCode::METHOD_NOT_ALLOWED })
                .layer(CompressionLayer::new())
                .with_state(app.clone());
            tokio::spawn(async move { axum::serve(door, all).await });
            test(Site { dir: dir.clone(), app, at, web: reqwest::Client::new() }).await;
        });
        rt.shutdown_timeout(Duration::from_secs(5));
        let _ = fs::remove_dir_all(dir);
    }

    impl Site {
        fn db(&self) -> Connection {
            marcuru_rs::db::open(&self.app.db_path).unwrap()
        }
        /// A new trainer, signed in: their number and their session.
        fn member(&self, name: &str, role: &str) -> (i64, String) {
            let c = self.db();
            let id = members::create(&c, name, "unused").unwrap().unwrap();
            members::set_role(&c, id, role).unwrap();
            (id, members::new_session(&c, id, 300).unwrap())
        }
        fn file(&self, name: &str, what: &[u8]) {
            fs::write(self.dir.join("arcade-preview/content").join(name), what).unwrap();
        }
        fn manifest(&self, text: &str) {
            fs::write(self.dir.join("arcade-preview/manifest.json"), text).unwrap();
        }
        /// v2 is there: for this admin, or for everybody; with its page and these files.
        fn opens(&self, trainer_id: i64, public: bool, files: &[&str]) {
            self.file("index.html", b"<!doctype html><title>Example</title>");
            let files: Vec<&str> = files.iter().copied().chain(["index.html"]).collect();
            self.manifest(&json!({ "trainer_id": trainer_id, "label": "Example <Two>", "public": public, "files": files }).to_string());
        }
        /// `who`: a session; nothing: nobody is signed in.
        fn ask(&self, who: &str, how: Method, what: &str) -> reqwest::RequestBuilder {
            let r = self.web.request(how, format!("http://{}{what}", self.at));
            if who.is_empty() {
                r
            } else {
                r.header("cookie", format!("bbv_trainer={who}"))
            }
        }
        async fn get(&self, who: &str, what: &str) -> reqwest::Response {
            self.ask(who, Method::GET, what).send().await.unwrap()
        }
        /// From now on they are let in for less than five seconds more (counted to when they ask: the answer may take its time on a busy machine).
        async fn ends(&self, who: &str, what: &str, why: &str) {
            let since = Instant::now();
            loop {
                let asked = since.elapsed();
                if self.get(who, what).await.status() == 404 {
                    return;
                }
                assert!(asked < Duration::from_secs(5), "{why}");
                tokio::time::sleep(Duration::from_millis(50)).await;
            }
        }
        async fn page(&self, who: &str, what: &str) -> String {
            self.get(who, what).await.text().await.unwrap()
        }
        async fn json(&self, who: &str, what: &str) -> Value {
            let r = self.get(who, what).await;
            assert_eq!(r.status(), 200, "{what}");
            r.json().await.unwrap()
        }
        async fn post(&self, who: &str, what: &str, kind: &str, body: impl Into<reqwest::Body>) -> reqwest::Response {
            self.ask(who, Method::POST, what).header("content-type", kind).body(body).send().await.unwrap()
        }
        /// What the profile window sends (`parts` by name, "photo" as a file), and what it gets: JSON, or the words themselves.
        async fn change(&self, who: &str, game: &str, parts: &[(&str, &[u8])]) -> (u16, Value) {
            let mut b = Vec::new();
            for (name, what) in parts {
                let file = if *name == "photo" { "; filename=\"photo.jpg\"\r\nContent-Type: image/jpeg" } else { "" };
                b.extend(format!("--line\r\nContent-Disposition: form-data; name=\"{name}\"{file}\r\n\r\n").into_bytes());
                b.extend_from_slice(what);
                b.extend(b"\r\n");
            }
            b.extend(b"--line--\r\n");
            let r = self.post(who, &format!("{game}/profile"), "multipart/form-data; boundary=line", b).await;
            let code = r.status().as_u16();
            let text = r.text().await.unwrap();
            (code, serde_json::from_str(&text).unwrap_or(json!(text)))
        }
        /// One request with the address exactly as it is written here: a browser or a library would tidy it up first.
        async fn raw(&self, who: &str, what: &str) -> String {
            let (at, ask) = (self.at.clone(), format!("GET {what} HTTP/1.1\r\nHost: {}\r\nCookie: bbv_trainer={who}\r\nConnection: close\r\n\r\n", self.at));
            let asked = tokio::task::spawn_blocking(move || {
                use std::io::{Read, Write};
                let mut line = std::net::TcpStream::connect(at).unwrap();
                line.write_all(ask.as_bytes()).unwrap();
                let mut all = Vec::new();
                line.read_to_end(&mut all).unwrap();
                String::from_utf8_lossy(&all).into_owned()
            });
            asked.await.unwrap()
        }
        /// The record of the phones as `who` sees it, without the times.
        async fn phones(&self, who: &str) -> Value {
            let mut all = self.json(who, &format!("{TODAY}/phone")).await;
            for line in all.as_array_mut().unwrap() {
                assert!(line.as_object_mut().unwrap().remove("at").unwrap().as_i64().unwrap() > 1_700_000_000);
            }
            all
        }
    }

    fn head<'a>(r: &'a reqwest::Response, name: &str) -> &'a str {
        r.headers().get(name).map_or("", |v| v.to_str().unwrap())
    }
    fn picture(side: u32, shade: u8) -> Vec<u8> {
        let mut jpeg = Vec::new();
        let img = image::RgbImage::from_fn(side, side, |x, y| image::Rgb([shade, (x % 250) as u8, (y % 250) as u8]));
        image::codecs::jpeg::JpegEncoder::new(&mut jpeg).encode_image(&img).unwrap();
        jpeg
    }

    /// The beginning of a PNG that says it is 5000 by 4000.
    fn huge() -> Vec<u8> {
        let mut png = b"\x89PNG\r\n\x1a\n".to_vec();
        let size = [5000u32.to_be_bytes(), 4000u32.to_be_bytes()].concat();
        for (kind, what) in [(b"IHDR", [size.as_slice(), &[8, 2, 0, 0, 0]].concat()), (b"IDAT", vec![0; 8])] {
            let chunk = [kind.as_slice(), &what].concat();
            let crc = !chunk.iter().fold(!0u32, |c, b| (0..8).fold(c ^ u32::from(*b), |c, _| if c & 1 == 1 { (c >> 1) ^ 0xEDB8_8320 } else { c >> 1 }));
            png.extend([&(what.len() as u32).to_be_bytes(), chunk.as_slice(), &crc.to_be_bytes()].concat());
        }
        png
    }

    // ---------------------------------------------------------------- the door

    /// A match that is over is counted once for each of its players, however often they are told; fought again in the same room it counts again. The open
    /// field and the lobby are no matches, and nobody outside the door sees the table.
    #[test]
    fn a_won_match_is_counted_once() {
        run(|s| async move {
            let ((ana, a), (ben, b)) = (s.member("Ana", "member"), s.member("Ben", "member"));
            s.opens(ana, true, &[]);
            for (id, name) in [(ana, "Ana"), (ben, "Ben")] {
                assert_eq!(profile(&s.app, id).await.unwrap().name, name);
            }
            let cookie = |who: &str| HeaderMap::from_iter([(header::COOKIE, HeaderValue::from_str(&format!("bbv_trainer={who}")).unwrap())]);
            let (a1, b1, top) = (cookie(&a), cookie(&b), "/arcade/preview/leaders");
            assert_eq!(s.json(&a, top).await, json!({ "top": [] }));
            let (on, over) = (|side: u8| json!({ "side": side, "won": null }), |side: u8| json!({ "side": side, "won": 1 }));
            for _ in 0..3 {
                result(&s.app, &a1, "m7", &over(0)).await;
                result(&s.app, &b1, "m7", &over(1)).await;
                for room in ["field", "lobby", "m", "mx"] {
                    result(&s.app, &b1, room, &over(1)).await;
                }
            }
            result(&s.app, &b1, "m7", &Value::Null).await;
            assert_eq!(s.json(&a, top).await, json!({ "top": [{ "n": "Ben", "w": 1, "g": 1 }] }));
            for (who, side) in [(&a1, 1), (&b1, 0)] {
                result(&s.app, who, "m7", &on(side)).await;
                result(&s.app, who, "m7", &over(side)).await;
            }
            result(&s.app, &a1, "m8", &over(1)).await;
            assert_eq!(s.json(&b, top).await, json!({ "top": [{ "n": "Ana", "w": 2, "g": 3 }, { "n": "Ben", "w": 1, "g": 2 }] }));
            assert_eq!(s.get("", top).await.status(), 404);
        });
    }

    #[test]
    fn it_is_for_one_admin_or_for_everybody_signed_in() {
        let c = Connection::open_in_memory().unwrap();
        c.execute_batch(marcuru_rs::db::SCHEMA).unwrap();
        c.execute_batch(marcuru_rs::blocks::SCHEMA).unwrap();
        c.execute_batch(members::SCHEMA).unwrap();
        members::migrate(&c).unwrap();
        marcuru_rs::db::migrate(&c).unwrap();
        let a = members::create(&c, "Test One", "unused").unwrap().unwrap();
        let b = members::create(&c, "Test Two", "unused").unwrap().unwrap();
        let session = members::new_session(&c, a, 300).unwrap();
        let manifest = |trainer_id: i64, public: bool| Manifest { trainer_id, public, label: "Example".into(), files: HashSet::new(), v: Value::Null };
        let (mine, other, all) = (manifest(a, false), manifest(b, false), manifest(0, true));
        let may = |m: &Manifest| members::from_session(&c, &session).unwrap().is_some_and(|x| m.admits(&x));
        assert!(!may(&mine) && may(&all), "a trainer without a role");
        members::set_role(&c, a, "mod").unwrap();
        assert!(!may(&mine) && may(&all), "a moderator");
        members::set_role(&c, a, "admin").unwrap();
        members::set_role(&c, b, "admin").unwrap();
        assert!(may(&mine) && !may(&other), "the admin it is for, and no other");
        members::lock(&c, a, 2).unwrap();
        assert!(!may(&mine) && may(&all), "locked");
        members::unlock(&c, a).unwrap();
        assert!(may(&mine));
        members::end_session(&c, &session).unwrap();
        assert!(!may(&mine) && !may(&all), "signed out");
    }

    #[test]
    fn strangers_find_nothing_whatever_they_ask() {
        run(|s| async move {
            let (boss, his) = s.member("Example Admin", "admin");
            let (_, second) = s.member("Second Admin", "admin");
            let (_, plain) = s.member("Example Trainer", "");
            s.file("brain.3fa92c17.js.br", b"squeezed");
            s.opens(boss, false, &["brain.3fa92c17.js.br"]);
            let there = [
                (Method::GET, "/", 200),
                (Method::HEAD, "/", 200),
                (Method::GET, "/index.html", 200),
                (Method::GET, "/brain.3fa92c17.js.br", 200),
                (Method::GET, "/data", 200),
                (Method::GET, "/profile", 200),
                (Method::POST, "/live", 200),
                (Method::POST, "/phone", 204),
                // (sent without what belongs to it)
                (Method::POST, "/profile", 400),
                // what isn't there, for the admin it is for either
                (Method::GET, "/live", 404),
                (Method::GET, "/phone", 404),
                (Method::POST, "/", 404),
                (Method::POST, "/data", 404),
                (Method::DELETE, "/profile", 404),
                (Method::OPTIONS, "/live", 404),
                (Method::PUT, "/brain.3fa92c17.js.br", 404),
                (Method::GET, "/cover.webp", 404),
                (Method::GET, "/pic/1", 404),
                (Method::GET, "/pic/1.3fa92c17.jpg", 404),
            ];
            for (how, what, code) in there {
                let body = if what == "/phone" { r#"{"k":"start"}"# } else { "{}" };
                for (who, code) in [(his.as_str(), code), ("", 404), ("made-up", 404), (plain.as_str(), 404), (second.as_str(), 404)] {
                    let r = s.ask(who, how.clone(), &format!("{V2}{what}")).header("content-type", "application/json").body(body).send().await.unwrap();
                    assert_eq!(r.status(), code, "{how} {what}");
                    let kept = head(&r, "cache-control");
                    assert!(kept == "private, no-store" || (code == 200 && what.contains("3fa92c17")), "{how} {what}: {kept}");
                    if code == 404 {
                        assert!(r.bytes().await.unwrap().is_empty(), "{how} {what}: nothing at all");
                    }
                }
            }
            // what can't be read is nothing to a stranger, not something wrong
            for (what, kind, body) in [("/live", "text/plain", "{"), ("/live", "application/json", "{"), ("/profile", "multipart/form-data", "?"), ("/phone", "application/json", "{")] {
                assert_eq!(s.post(&plain, &format!("{V2}{what}"), kind, body).await.status(), 404, "{what}");
                let code = s.post(&his, &format!("{V2}{what}"), kind, body).await.status().as_u16();
                assert!((400..500).contains(&code) && code != 404, "{what}: {code}");
            }
            // nor does the Arcade say anything of it
            for who in ["", "made-up", plain.as_str(), second.as_str()] {
                let page = s.page(who, "/arcade").await;
                assert!(page.contains("/arcade/vault-war") && !page.contains("/arcade/preview") && !page.contains("Example &"), "the Arcade as it always was");
            }
            // a page on another site can't act for him, nor one that won't say where it is
            for from in ["https://foreign.test", "null"] {
                for (what, kind, body) in [("/live", "application/json", "{}"), ("/profile", "multipart/form-data; boundary=line", "--line--\r\n")] {
                    let r = s.ask(&his, Method::POST, &format!("{V2}{what}")).header("origin", from).header("content-type", kind).body(body).send().await.unwrap();
                    assert_eq!(r.status(), 403, "{what}");
                }
            }
        });
    }

    #[test]
    fn open_to_everybody_signed_in_and_to_nobody_else() {
        run(|s| async move {
            let (_, plain) = s.member("Example Trainer", "");
            let (barred, gone) = s.member("Sample Player", "");
            members::set_blocked(&s.db(), barred, true).unwrap();
            // (no one admin is named any more)
            s.opens(0, true, &[]);
            for what in ["/", "/data", "/profile"] {
                assert_eq!(s.get(&plain, &format!("{V2}{what}")).await.status(), 200, "{what}");
                for who in ["", "made-up", gone.as_str()] {
                    assert_eq!(s.get(who, &format!("{V2}{what}")).await.status(), 404, "{what}");
                }
            }
            for (what, body, code) in [("/live", "{}", 200), ("/phone", r#"{"k":"start"}"#, 204)] {
                assert_eq!(s.post(&plain, &format!("{V2}{what}"), "application/json", body).await.status(), code, "{what}");
                assert_eq!(s.post("", &format!("{V2}{what}"), "application/json", body).await.status(), 404, "{what}");
            }
            let data = s.json(&plain, &format!("{V2}/data")).await;
            assert_eq!((&data["public"], &data["admin"]), (&json!(true), &json!(false)));
            // the button, for those who may open it
            let tile = r#"href="/arcade/preview/""#;
            let page = s.page(&plain, "/arcade").await;
            assert!(page.contains(tile) && !page.contains("Private Preview"));
            assert!(!s.page("", "/arcade").await.contains(tile));
        });
    }

    #[test]
    fn without_its_manifest_everything_is_off_and_never_later_than_five_seconds() {
        run(|s| async move {
            let (boss, his) = s.member("Example Admin", "admin");
            let (_, other) = s.member("Example Trainer", "");
            s.file("index.html", b"a page nobody has named");
            let off = |why: &'static str| {
                let (s, his) = (&s, his.as_str());
                async move {
                    for what in ["/", "/index.html", "/data", "/profile", "/pic/1"] {
                        assert_eq!(s.get(his, &format!("{V2}{what}")).await.status(), 404, "{why}: {what}");
                    }
                    for what in ["/live", "/phone", "/profile"] {
                        assert_eq!(s.post(his, &format!("{V2}{what}"), "application/json", "{}").await.status(), 404, "{why}: {what}");
                    }
                    assert!(!s.page(his, "/arcade").await.contains("/arcade/preview"), "{why}");
                }
            };
            off("there is none").await;
            let wrong = [
                ("cut off", format!(r#"{{"trainer_id":{boss},"label""#)),
                ("for nobody", r#"{"label":"Example","files":["index.html"]}"#.to_string()),
                ("without a name", format!(r#"{{"trainer_id":{boss},"label":" ","files":["index.html"]}}"#)),
                ("without a page", format!(r#"{{"trainer_id":{boss},"label":"Example","files":["other.html"]}}"#)),
                ("public said wrongly", format!(r#"{{"trainer_id":{boss},"label":"Example","public":"yes","files":["index.html"]}}"#)),
            ];
            for (why, text) in wrong {
                s.manifest(&text);
                off(why).await;
            }
            // on; then off again for one, and for all: whoever was in is out in less than five seconds
            s.opens(boss, true, &[]);
            let page = format!("{V2}/");
            assert_eq!((s.get(&his, &page).await.status().as_u16(), s.get(&other, &page).await.status().as_u16()), (200, 200));
            members::end_session(&s.db(), &other).unwrap();
            s.ends(&other, &page, "signed out, and still in").await;
            assert_eq!(s.get(&his, &page).await.status(), 200);
            fs::remove_file(s.dir.join("arcade-preview/manifest.json")).unwrap();
            s.ends(&his, &page, "switched off, and still there").await;
            off("taken away").await;
        });
    }

    // ---------------------------------------------------------------- the files

    #[test]
    fn files_go_out_as_what_they_are_and_stay_on_the_device_by_their_fingerprint() {
        run(|s| async move {
            let (boss, his) = s.member("Example Admin", "admin");
            // its name, how it is squeezed, what it is, kept for good
            let files = [
                ("brain.3fa92c17.js.br", "br", "text/javascript; charset=utf-8", true),
                ("rules.0123456789abcdef.wasm.br", "br", "application/wasm", true),
                ("world.00ff00ff00.data.br", "br", "application/octet-stream", true),
                ("numbers.json.br", "br", "application/json", false),
                ("look.css.br", "br", "text/css; charset=utf-8", false),
                ("page.html.br", "br", "text/html; charset=utf-8", false),
                ("moves.bin.br", "br", "application/octet-stream", false),
                ("face.webp.br", "br", "image/webp", false),
                ("odd.br", "br", "application/octet-stream", false),
                ("old.wasm.gz", "gzip", "application/wasm", false),
                ("old.3fa92c17.js.gz", "gzip", "text/javascript; charset=utf-8", true),
                ("plain.3fa92c17.js", "", "text/javascript", true),
                ("plain.js", "", "text/javascript", false),
                ("rules.wasm", "", "application/wasm", false),
                ("cover.webp", "", "image/webp", false),
                // no fingerprint: too short, in capitals, not between two dots
                ("short.3fa92c1.js.br", "br", "text/javascript; charset=utf-8", false),
                ("Big.3FA92C17.js.br", "br", "text/javascript; charset=utf-8", false),
                ("3fa92c17.js.br", "br", "text/javascript; charset=utf-8", false),
                ("brain-3fa92c17.js.br", "br", "text/javascript; charset=utf-8", false),
                ("brain.3fa92c17", "", "application/octet-stream", false),
            ];
            let names: Vec<&str> = files.iter().map(|f| f.0).collect();
            for name in &names {
                s.file(name, format!("0123456789 {name}").as_bytes());
            }
            s.opens(boss, false, &names);
            for (name, how, kind, kept) in files {
                let (what, whole) = (format!("{V2}/{name}"), format!("0123456789 {name}"));
                let cache = if kept { "private, max-age=31536000, immutable" } else { "private, no-store" };
                let right = |r: &reqwest::Response, code: u16| {
                    assert_eq!((r.status().as_u16(), head(r, "content-encoding"), head(r, "content-type"), head(r, "cache-control")), (code, how, kind, cache), "{name}");
                    assert_eq!((head(r, "cdn-cache-control"), head(r, "cloudflare-cdn-cache-control")), ("no-store", "no-store"), "{name}: nobody on the way keeps it");
                    assert_eq!(head(r, "vary").contains("Cookie"), !kept, "{name}");
                    assert!(head(r, "content-security-policy").contains("'wasm-unsafe-eval'") && head(r, "x-content-type-options") == "nosniff", "{name}");
                };
                let r = s.get(&his, &what).await;
                right(&r, 200);
                let changed = head(&r, "last-modified").to_string();
                assert_eq!(r.text().await.unwrap(), whole, "{name}");
                // only what it is and how big
                let r = s.ask(&his, Method::HEAD, &what).send().await.unwrap();
                right(&r, 200);
                assert_eq!((head(&r, "content-length"), head(&r, "accept-ranges")), (whole.len().to_string().as_str(), "bytes"), "{name}");
                assert!(r.bytes().await.unwrap().is_empty(), "{name}");
                // a piece of it, and one that isn't there
                let r = s.ask(&his, Method::GET, &what).header("range", "bytes=2-5").send().await.unwrap();
                right(&r, 206);
                assert_eq!(head(&r, "content-range"), format!("bytes 2-5/{}", whole.len()), "{name}");
                assert_eq!(r.text().await.unwrap(), "2345", "{name}");
                let r = s.ask(&his, Method::GET, &what).header("range", "bytes=9000-").send().await.unwrap();
                assert_eq!((r.status().as_u16(), head(&r, "cache-control")), (416, "private, no-store"), "{name}");
                // the device has it already
                let r = s.ask(&his, Method::GET, &what).header("if-modified-since", changed).send().await.unwrap();
                assert_eq!((r.status().as_u16(), head(&r, "cache-control")), (304, cache), "{name}");
            }
            // the site squeezes by itself what isn't squeezed yet; what is, it leaves as it is
            let r = s.ask(&his, Method::GET, &format!("{V2}/brain.3fa92c17.js.br")).header("accept-encoding", "gzip, br").send().await.unwrap();
            assert_eq!(r.headers().get_all("content-encoding").iter().collect::<Vec<_>>(), ["br"]);
            assert_eq!(r.text().await.unwrap(), "0123456789 brain.3fa92c17.js.br");
            // a new build's files are there at once, also for whoever has been let in a moment ago
            s.file("brain.77777777aa.js.br", b"the next one");
            let next = format!("{V2}/brain.77777777aa.js.br");
            assert_eq!(s.get(&his, &next).await.status(), 404, "not named yet");
            s.opens(boss, false, &["brain.77777777aa.js.br"]);
            assert_eq!(s.page(&his, &next).await, "the next one");
        });
    }

    #[test]
    fn no_trick_with_the_address_gets_any_further() {
        run(|s| async move {
            let (boss, his) = s.member("Example Admin", "admin");
            fs::create_dir_all(s.dir.join("arcade-preview/content/sub")).unwrap();
            s.file("hidden.txt", b"in the folder, but not in the manifest");
            s.file("sub/inner.txt", b"deeper");
            // (even if the manifest itself names them)
            s.opens(boss, false, &["", ".", "..", "sub", "sub/inner.txt", "../manifest.json", "..\\manifest.json", "/etc/passwd", "gone.txt", "index.html::$DATA", "index.html.", "INDEX.html"]);
            for what in ["", "index.html", "index%2Ehtml"] {
                assert!(s.raw(&his, &format!("{V2}/{what}")).await.starts_with("HTTP/1.1 200"), "the page itself: {what}");
            }
            for what in [
                "manifest.json", "profiles.sqlite", "hidden.txt", "gone.txt", "content/index.html", "../manifest.json", "../content/index.html", "..%2Fmanifest.json", "%2e%2e%2fmanifest.json",
                "%2e%2e/manifest.json", "..%5Cmanifest.json", "..\\manifest.json", "..%252Fmanifest.json", "....//manifest.json", "./index.html", "/index.html", "index.html/", "index.html/..",
                "index.html%00", "index.html%00.js", "index.html::$DATA", "index.html%3A%3A$DATA", "index.html.", "index.html%20", "INDEX.html", "Index.html", "sub", "sub/", "sub/inner.txt",
                "sub%2Finner.txt", ".", "..", "%2e", "%ff", "%zz", "/etc/passwd", "%2Fetc%2Fpasswd", "C:%5CWindows%5Cwin.ini", "pic/", "pic/x", "pic/..%2F1", "pic/%ff", "pic/1/2", "live/", "data/",
            ] {
                let r = s.raw(&his, &format!("{V2}/{what}")).await;
                assert!(r.starts_with("HTTP/1.1 404"), "{what}: {}", r.lines().next().unwrap_or(""));
            }
            // a link in the folder that leads out of it
            #[cfg(unix)]
            {
                std::os::unix::fs::symlink(s.dir.join("arcade-preview/manifest.json"), s.dir.join("arcade-preview/content/link.json")).unwrap();
                s.opens(boss, false, &["link.json"]);
                assert!(Preview::load(&s.app.db_path, "").unwrap().path("link.json").is_none());
            }
            // and never when a folder that everybody may look into is around it, or inside it
            let load = |uploads: PathBuf| Preview::load(&s.app.db_path, uploads.to_str().unwrap()).is_some();
            assert!(load(s.dir.join("uploads")));
            assert!(!load(s.dir.clone()) && !load(s.dir.join("arcade-preview")) && !load(s.dir.join("arcade-preview/content")));
        });
    }

    #[test]
    fn the_page_may_do_what_a_game_needs_and_nothing_else() {
        run(|s| async move {
            let (boss, his) = s.member("Example Admin", "admin");
            s.opens(boss, false, &[]);
            let r = s.get(&his, &format!("{V2}/")).await;
            let rules: Vec<(&str, Vec<&str>)> = head(&r, "content-security-policy").split("; ").filter_map(|d| d.split_once(' ')).map(|(k, v)| (k, v.split(' ').collect())).collect();
            assert_eq!(
                rules,
                [
                    ("default-src", vec!["'none'"]),
                    ("script-src", vec!["'self'", "'wasm-unsafe-eval'", "blob:"]),
                    ("worker-src", vec!["'self'", "blob:", "data:"]),
                    ("style-src", vec!["'self'", "'unsafe-inline'"]),
                    ("img-src", vec!["'self'", "blob:", "data:"]),
                    ("font-src", vec!["'self'"]),
                    ("media-src", vec!["'self'", "blob:", "data:"]),
                    ("connect-src", vec!["'self'", "blob:", "data:"]),
                    ("form-action", vec!["'self'"]),
                    ("base-uri", vec!["'none'"]),
                    ("frame-ancestors", vec!["'none'"]),
                ]
            );
            assert_eq!((head(&r, "referrer-policy"), head(&r, "x-robots-tag")), ("same-origin", "noindex, nofollow, noarchive"));
            assert_eq!((head(&r, "content-type"), head(&r, "cache-control")), ("text/html", "private, no-store"));
        });
    }

    #[test]
    fn its_data_is_what_todays_page_is_given() {
        run(|s| async move {
            let (boss, his) = s.member("Example Admin", "admin");
            s.opens(boss, false, &[]);
            let page = s.page(&his, "/arcade/vault-war").await;
            let held = |name: &str| {
                let text = page.split_once(&format!("{name}=\"")).unwrap().1.split_once('"').unwrap().0;
                let signs = [("&#34;", "\""), ("&#39;", "'"), ("&#60;", "<"), ("&#62;", ">"), ("&#38;", "&")];
                let text = signs.iter().fold(text.to_string(), |t, (code, sign)| t.replace(code, sign));
                serde_json::from_str::<Value>(&text).unwrap()
            };
            let r = s.get(&his, &format!("{V2}/data")).await;
            assert_eq!((head(&r, "content-type"), head(&r, "cache-control")), ("application/json", "private, no-store"));
            let data: Value = r.json().await.unwrap();
            let names: HashSet<&str> = data.as_object().unwrap().keys().map(String::as_str).collect();
            assert_eq!(names, HashSet::from(["lib", "files", "tune", "admin", "public", "v"]));
            assert!(data["lib"] == held("data-lib") && data["files"] == held("data-files") && data["tune"] == held("data-tune"));
            assert!(data["lib"]["assets"].as_array().unwrap().len() >= 8 && data["files"].as_object().unwrap().len() > 20, "the game is really in it");
            assert!(data["admin"] == true && page.contains("data-admin") && data["public"] == false);
            // which build: the same as long as nothing changes, another one with another page or other files; or the manifest's own number
            let build = || async { s.json(&his, &format!("{V2}/data")).await["v"].as_str().unwrap().to_string() };
            let first = build().await;
            assert!(first.len() == 12 && data["v"] == first);
            s.opens(boss, false, &["brain.3fa92c17.js.br"]);
            let second = build().await;
            s.file("index.html", b"another page");
            assert!(second != first && build().await != second);
            for (v, said) in [(json!(42), "42"), (json!("2026.12 b"), "2026.12 b")] {
                s.manifest(&json!({ "trainer_id": boss, "label": "Example", "files": ["index.html"], "v": v }).to_string());
                assert_eq!(build().await, said);
            }
        });
    }

    #[test]
    fn its_button_stands_right_under_todays() {
        run(|s| async move {
            let (boss, his) = s.member("Example Admin", "admin");
            s.file("cover.jpg", b"one picture");
            s.file("cover.webp", b"another");
            s.opens(boss, false, &["cover.jpg"]);
            let page = s.page(&his, "/arcade").await;
            let at = |what: &str| page.find(what).unwrap();
            let (today, v2) = (at(r#"href="/arcade/vault-war""#), at(r#"href="/arcade/preview/""#));
            assert!(today < v2 && page[today..].matches(r#"class="va-tile""#).count() == 1, "the next one after it");
            assert!(page.contains(r#"src="/arcade/preview/cover.jpg""#) && page.contains("<b>Example &#60;Two&#62;</b><small>Private Preview</small>"));
            s.opens(boss, false, &["cover.jpg", "cover.webp"]);
            assert!(s.page(&his, "/arcade").await.contains(r#"src="/arcade/preview/cover.webp""#));
            // named, but not there
            fs::remove_file(s.dir.join("arcade-preview/content/cover.webp")).unwrap();
            assert!(s.page(&his, "/arcade").await.contains(r#"src="/arcade/preview/cover.jpg""#));
        });
    }

    // ---------------------------------------------------------------- the players

    /// Somebody's open game.
    struct Open<'a> {
        s: &'a Site,
        game: &'static str,
        who: String,
        id: String,
    }
    impl Open<'_> {
        /// Their character stands in the lobby; whatever else they say is in `more`.
        async fn says(&mut self, more: Value) -> Value {
            let mut body = json!({ "id": self.id, "c": "kaede", "x": 10.0, "y": 30.0, "m": "stand", "r": "lobby", "want": true });
            for (k, v) in more.as_object().unwrap() {
                body[k] = v.clone();
            }
            let r = self.s.post(&self.who, &format!("{}/live", self.game), "application/json", body.to_string()).await;
            assert_eq!((r.status().as_u16(), head(&r, "content-type")), (200, "application/json"));
            let heard: Value = r.json().await.unwrap();
            self.id = heard["id"].as_str().unwrap().into();
            heard
        }
    }
    fn names(l: &Value) -> Vec<&str> {
        l.as_array().unwrap().iter().map(|p| p["n"].as_str().unwrap()).collect()
    }

    #[test]
    fn the_two_games_never_meet() {
        run(|s| async move {
            s.opens(0, true, &[]);
            let who = ["One Example", "Two Example", "Three Example", "Four Example"].map(|n| s.member(n, "").1);
            let open = |game: &'static str, who: &str| Open { s: &s, game, who: who.into(), id: String::new() };
            // One and Two have today's game open, Three and Four v2; and One has v2 open too
            let (mut one, mut two) = (open(TODAY, &who[0]), open(TODAY, &who[1]));
            let (mut three, mut four, mut both) = (open(V2, &who[2]), open(V2, &who[3]), open(V2, &who[0]));
            let mut k = Vec::new();
            for p in [&mut one, &mut two, &mut three, &mut four, &mut both] {
                k.push(p.says(json!({})).await["k"].clone());
            }
            // the first of each game speaks, makes a match, and asks the second in
            one.says(json!({ "say": "Today Speaking", "act": { "do": "make", "mode": "custom" } })).await;
            three.says(json!({ "say": "Version Two Speaking", "act": { "do": "make", "mode": "custom" } })).await;
            one.says(json!({ "act": { "do": "invite", "k": k[1] } })).await;
            three.says(json!({ "act": { "do": "invite", "k": k[3] } })).await;
            let (today, next) = (two.says(json!({})).await, four.says(json!({})).await);
            assert_eq!((names(&today["people"]), names(&today["all"]), names(&today["chat"])), (vec!["One Example"], vec!["One Example"], vec!["One Example"]));
            assert_eq!((names(&next["people"]), names(&next["all"]), names(&next["chat"])), (vec!["Three Example", "One Example"], vec!["Three Example", "One Example"], vec!["Three Example"]));
            assert_eq!((&today["asks"][0]["by"], &next["asks"][0]["by"]), (&json!("One Example"), &json!("Three Example")));
            assert_eq!((today["asks"].as_array().unwrap().len(), next["asks"].as_array().unwrap().len(), &today["on"]), (1, 1, &json!(2)));
            let (today, next) = (today.to_string(), next.to_string());
            assert!(!today.contains("Three Example") && !today.contains("Four Example") && !today.contains("Version Two") && !today.contains("preview"), "{today}");
            assert!(!next.contains("Two Example") && !next.contains("Today Speaking"), "{next}");
            // nor do they in a battle
            let away = json!({ "act": { "do": "leave" }, "r": "field" });
            let (a, b) = (one.says(away.clone()).await, three.says(away).await);
            assert!(!names(&a["people"]).contains(&"Three Example") && !names(&b["people"]).contains(&"One Example"));
            // a secret of one game is nothing to the other: somebody new comes in, under their own name
            let mut lost = open(V2, &who[3]);
            lost.id = two.id.clone();
            let heard = lost.says(json!({})).await;
            assert!(heard["id"] != two.id && heard["n"] == "Four Example");
            assert_eq!(two.says(json!({})).await["n"], "Two Example");
            // goodbye in one game is no goodbye in the other
            let r = s.post(&who[0], &format!("{V2}/live"), "text/plain", json!({ "id": both.id, "bye": true }).to_string()).await;
            assert_eq!(r.status(), 415, "said as today's game has it: as JSON");
            let r = s.post(&who[0], &format!("{V2}/live"), "application/json", json!({ "id": both.id, "bye": true }).to_string()).await;
            assert_eq!(r.json::<Value>().await.unwrap(), json!({ "ok": true }));
            one.says(json!({})).await;
            let (today, next) = (two.says(json!({})).await, four.says(json!({})).await);
            assert!(names(&today["all"]).contains(&"One Example") && !names(&next["all"]).contains(&"One Example"));
            // another name or picture: on every open screen of that game, and only there
            assert_eq!(s.change(&who[2], V2, &[("name", b"Number Three"), ("photo", &picture(40, 9))]).await.0, 200);
            assert_eq!(s.change(&who[0], TODAY, &[("name", b"Number One")]).await.0, 200);
            let (today, next) = (two.says(json!({})).await, four.says(json!({})).await);
            let three = next["all"].as_array().unwrap().iter().find(|p| p["n"] == "Number Three").expect("the new name");
            assert!(three["p"].as_str().unwrap().starts_with("/arcade/preview/pic/"), "with the new picture");
            assert!(names(&today["all"]).contains(&"Number One") && !names(&next["all"]).contains(&"Number One"));
            assert_eq!(s.json(&who[2], &format!("{TODAY}/profile")).await["name"], "Three Example");
        });
    }

    #[test]
    fn a_profile_is_copied_once_and_then_goes_its_own_way() {
        run(|s| async move {
            s.opens(0, true, &[]);
            let (id, ana) = s.member("Example Trainer", "");
            let (_, ben) = s.member("Sample Player", "");
            let (mine, theirs) = (format!("{V2}/profile"), format!("{TODAY}/profile"));
            // in today's game she has a name and a picture of her own
            assert_eq!(s.change(&ana, TODAY, &[("name", b"First Name"), ("photo", &picture(600, 200))]).await.0, 200);
            let today = s.json(&ana, &theirs).await;
            let first = s.json(&ana, &mine).await;
            let at = first["pic"].as_str().unwrap().to_string();
            assert_eq!(first, json!({ "ok": true, "name": "First Name", "pic": at, "own": true, "id": format!("{id:06}") }));
            // the same picture to the last byte, at an address of v2's own, for everybody in v2
            let kept = fs::read(s.dir.join("uploads").join(today["pic"].as_str().unwrap().strip_prefix("/uploads/").unwrap())).unwrap();
            assert!(at.starts_with(&format!("{V2}/pic/{id}.")) && at.ends_with(".jpg"), "{at}");
            for who in [&ana, &ben] {
                let r = s.get(who, &at).await;
                assert_eq!((r.status().as_u16(), head(&r, "content-type"), head(&r, "cache-control")), (200, "image/jpeg", "private, max-age=31536000, immutable"));
                assert_eq!(r.bytes().await.unwrap(), kept);
            }
            assert_eq!(s.get("", &at).await.status(), 404);
            // without its fingerprint: the picture as it is now, kept by nobody
            let r = s.get(&ben, &format!("{V2}/pic/{id}")).await;
            assert_eq!((r.status().as_u16(), head(&r, "cache-control")), (200, "private, no-store"));
            // what she changes in today's game stays there
            assert_eq!(s.change(&ana, TODAY, &[("name", b"Second Name"), ("drop", b"1")]).await.1["pic"], "");
            assert_eq!(s.json(&ana, &mine).await, first);
            // what she changes in v2 stays in v2
            let (code, third) = s.change(&ana, V2, &[("name", b"Third Name"), ("photo", &picture(900, 20))]).await;
            assert_eq!((code, &third["name"], &third["own"]), (200, &json!("Third Name"), &json!(true)));
            assert!(third["pic"] != first["pic"] && third == s.json(&ana, &mine).await);
            let today = s.json(&ana, &theirs).await;
            assert_eq!((&today["name"], &today["pic"]), (&json!("Second Name"), &json!("")));
            // the old address: the new picture (square and small), and not kept as if it were the old one
            let r = s.get(&ben, &at).await;
            assert_eq!(head(&r, "cache-control"), "private, no-store");
            let now = image::load_from_memory(&r.bytes().await.unwrap()).unwrap();
            assert_eq!((now.width(), now.height()), (640, 640));
            // no picture is a choice too, whatever today's game has
            assert_eq!(s.change(&ana, TODAY, &[("photo", &picture(500, 90))]).await.0, 200);
            let (_, none) = s.change(&ana, V2, &[("drop", b"1")]).await;
            assert_eq!((&none["pic"], &none["own"], &none["name"]), (&json!(""), &json!(false), &json!("Third Name")));
            assert_eq!(s.json(&ana, &mine).await, none);
            assert_eq!(s.get(&ben, &at).await.status(), 404);
            // whoever has nothing of their own in today's game comes with their trainer's name and picture
            let mut png = std::io::Cursor::new(Vec::new());
            image::RgbImage::new(700, 500).write_to(&mut png, image::ImageFormat::Png).unwrap();
            fs::write(s.dir.join("uploads/trainer.png"), png.into_inner()).unwrap();
            let pictured = |name: &str| {
                let (id, session) = s.member(name, "");
                s.db().execute("UPDATE members SET avatar='/uploads/trainer.png' WHERE id=?1", [id]).unwrap();
                (id, session)
            };
            let (other, cam) = pictured("Third Player");
            let p = s.json(&cam, &mine).await;
            assert_eq!((&p["name"], &p["own"]), (&json!("Third Player"), &json!(true)));
            let r = s.get(&cam, p["pic"].as_str().unwrap()).await;
            let made = image::load_from_memory_with_format(&r.bytes().await.unwrap(), image::ImageFormat::Jpeg).unwrap();
            assert_eq!((made.width(), made.height()), (500, 500));
            // also when the first thing they do is change their name
            let (_, dee) = pictured("Fourth Player");
            let (_, p) = s.change(&dee, V2, &[("name", b"Quick One")]).await;
            assert_eq!((&p["name"], &p["own"]), (&json!("Quick One"), &json!(true)));
            // a picture that is gone, or lies somewhere else, is none
            for pic in ["/uploads/gone.jpg", "/uploads/../site.db", "https://elsewhere.test/x.jpg", "/static/img/favicon-32.png", ""] {
                assert!(copied(&s.app.uploads, pic).is_none(), "{pic}");
            }
            // with the trainer goes the rest, whether v2 is on or off
            let there = |id: i64| written(&book(&s.app.db_path).unwrap(), id).unwrap().is_some();
            assert!(there(id) && there(other));
            fs::remove_file(s.dir.join("arcade-preview/manifest.json")).unwrap();
            forget(&s.app, id).await;
            assert!(!there(id) && there(other));
        });
    }

    #[test]
    fn the_profile_window_hears_the_same_words_in_both_games() {
        run(|s| async move {
            s.opens(0, true, &[]);
            let (_, ana) = s.member("Example Trainer", "");
            let (_, ben) = s.member("Sample Player", "");
            let (late, locked) = s.member("Third Player", "");
            members::lock(&s.db(), late, 5).unwrap();
            assert_eq!(s.change(&ben, V2, &[("name", b"Only In Two")]).await.0, 200);
            assert_eq!(s.change(&ben, TODAY, &[("name", b"Only Today")]).await.0, 200);
            let (good, small, huge) = (picture(700, 1), picture(8, 1), huge());
            let asks: [(&str, u16, &[(&str, &[u8])]); 12] = [
                ("", 200, &[]),
                ("Use 2 To 16 Letters Or Numbers", 400, &[("name", b"A")]),
                ("Use 2 To 16 Letters Or Numbers", 400, &[("name", b"Seventeen Letters")]),
                ("Use Letters, Numbers, Spaces And - _ . Only", 400, &[("name", b"<b>x</b>")]),
                ("That Name Is Reserved", 400, &[("name", b"The Admin")]),
                ("That Name Is Taken", 409, &[("name", b"sample-player")]),
                ("That Name Is Taken", 409, &[("name", b"only today")]),
                ("That Photo Couldn't Be Read. Try Another One", 400, &[("photo", b"not a picture")]),
                ("That Photo Couldn't Be Read. Try Another One", 400, &[("photo", &small)]),
                ("That Photo Is Too Big", 400, &[("photo", &huge)]),
                ("", 200, &[("name", b"  Good   Name "), ("photo", &good)]),
                ("", 200, &[("drop", b"1")]),
            ];
            for (n, (words, code, parts)) in asks.into_iter().enumerate() {
                let (today, v2) = (s.change(&ana, TODAY, parts).await, s.change(&ana, V2, parts).await);
                assert_eq!((today.0, v2.0), (code, code), "{n}: {} {}", today.1, v2.1);
                if code == 200 {
                    // (only the picture's address is another)
                    let same = |v: &Value| json!([v["ok"], v["name"], v["own"], v["id"], v["pic"] == "", v.as_object().unwrap().len()]);
                    assert_eq!(same(&today.1), same(&v2.1), "{n}");
                } else {
                    assert_eq!((&today.1, &v2.1), (&json!({ "error": words }), &json!({ "error": words })), "{n}");
                }
            }
            assert_eq!(s.json(&ana, &format!("{V2}/profile")).await["name"], "Good Name");
            // a name that somebody has in v2 only is taken in v2
            assert_eq!(s.change(&ana, V2, &[("name", b"only in two")]).await, (409, json!({ "error": "That Name Is Taken" })));
            // locked: they are who they are, and change nothing
            for game in [TODAY, V2] {
                assert_eq!(s.change(&locked, game, &[("name", b"New Name")]).await, (403, json!({ "error": "Your Trainer Is Locked Right Now" })));
                assert_eq!(s.json(&locked, &format!("{game}/profile")).await["name"], "Third Player");
            }
            // too many changes in one game aren't too many in the other
            let mut last = (0, Value::Null);
            for _ in 0..30 {
                last = s.change(&ben, V2, &[]).await;
            }
            assert_eq!(last, (429, json!({ "error": "Too Many Changes. Please Wait A Few Minutes" })));
            assert_eq!(s.change(&ben, TODAY, &[]).await.0, 200);
        });
    }

    #[test]
    fn its_phone_record_is_marked_and_only_the_admins_see_it() {
        run(|s| async move {
            let (boss, his) = s.member("Example Admin", "admin");
            let (_, plain) = s.member("Example Trainer", "");
            s.opens(boss, false, &[]);
            let device = "Mozilla/5.0 (Linux; Android 14; SM-A155F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36";
            let speed = r#"{"k":"speed","fps":58.6,"stop":84.2,"mem":412,"secs":600,"v":"42","step":"battle","size":"390x844 x3"}"#;
            let tells = [
                ("", TODAY, r#"{"k":"start","light":1,"v":"403","fps":60}"#, 204),
                (his.as_str(), V2, speed, 204),
                (his.as_str(), V2, r#"{"k":"cant","why":"no <room>"}"#, 204),
                // not kept: what isn't known there, and what comes from strangers
                ("", TODAY, r#"{"k":"speed","fps":60}"#, 204),
                (his.as_str(), V2, r#"{"k":"nonsense"}"#, 204),
                (his.as_str(), V2, "{", 400),
                (plain.as_str(), V2, r#"{"k":"start"}"#, 404),
                ("", V2, r#"{"k":"start"}"#, 404),
            ];
            for (who, game, said, code) in tells {
                let r = s.ask(who, Method::POST, &format!("{game}/phone")).header("user-agent", device).body(said).send().await.unwrap();
                assert_eq!(r.status(), code, "{game} {said}");
            }
            let phone = "Android 14, SM-A155F, Chrome 142";
            let today = json!({ "k": "start", "phone": phone, "step": "", "light": 1, "secs": 0, "size": "", "v": "403", "why": "" });
            let v2 = [
                json!({ "k": "cant", "phone": phone, "step": "", "light": 0, "secs": 0, "size": "", "v": "", "why": "no room", "game": "v2" }),
                json!({ "k": "speed", "phone": phone, "step": "battle", "light": 0, "secs": 600, "size": "390x844 x3", "v": "42", "why": "", "game": "v2", "fps": 59, "stop": 84, "mem": 412 }),
            ];
            assert_eq!(s.phones(&his).await, json!([v2[0], v2[1], today]));
            for who in ["", plain.as_str()] {
                assert_eq!(s.phones(who).await, json!([today]), "to everybody else the list is what it always was");
            }
        });
    }
}
