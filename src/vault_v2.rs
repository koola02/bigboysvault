//! An optional, private Arcade build on the data volume. This module never
//! exposes a directory listing or accepts an executable path from the client.
use crate::{community, with_db, App};
use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        Path, Request, State,
    },
    http::{header, HeaderMap, HeaderValue, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use base64::{engine::general_purpose::STANDARD, Engine};
use marcuru_rs::{game_profile, members};
use rusqlite::{params, Connection, OptionalExtension};
use std::{
    collections::HashSet,
    fs,
    path::{Path as FsPath, PathBuf},
    time::Duration,
};
use tokio::{
    io::{AsyncBufReadExt, AsyncWriteExt, BufReader},
    net::TcpStream,
    time,
};
use tower_http::services::ServeFile;

#[derive(serde::Deserialize)]
struct Manifest {
    trainer_id: i64,
    label: String,
    files: HashSet<String>,
}
struct Preview {
    base: PathBuf,
    manifest: Manifest,
}

impl Preview {
    fn load(db: &str, uploads: &str) -> Option<Self> {
        let dir = FsPath::new(db).parent()?.canonicalize().ok()?;
        let base = dir.join("arcade-preview").canonicalize().ok()?;
        if base.parent()? != dir {
            return None;
        }
        for public in [uploads, "static"] {
            if !public.is_empty() && FsPath::new(public).exists() {
                let path = FsPath::new(public).canonicalize().ok()?;
                if base.starts_with(&path) || path.starts_with(&base) {
                    return None;
                }
            }
        }
        let manifest: Manifest =
            serde_json::from_slice(&fs::read(base.join("manifest.json")).ok()?).ok()?;
        let p = Self { base, manifest };
        if p.manifest.trainer_id <= 0 || p.manifest.label.trim().is_empty() {
            return None;
        }
        p.path("index.html")?;
        Some(p)
    }

    fn path(&self, name: &str) -> Option<PathBuf> {
        if !self.manifest.files.contains(name)
            || name.is_empty()
            || !name
                .bytes()
                .all(|x| x.is_ascii_alphanumeric() || b"_-.".contains(&x))
        {
            return None;
        }
        let dir = self.base.join("content");
        let path = dir.join(name).canonicalize().ok()?;
        (path.parent()? == dir && path.is_file()).then_some(path)
    }
}

fn allowed(c: &Connection, raw: &str, expected: i64) -> rusqlite::Result<bool> {
    Ok(
        matches!(members::staff_from_session(c,raw)?,Some((id,role)) if id==expected && role=="admin"),
    )
}
async fn access(app: &App, h: &HeaderMap) -> Option<Preview> {
    let raw = community::cookie_value(h)?;
    let (db, uploads) = (app.db_path.clone(), app.uploads.clone());
    with_db(app, move |c| {
        let Some(p) = Preview::load(&db, &uploads) else {
            return Ok(None);
        };
        Ok(allowed(c, &raw, p.manifest.trainer_id)?.then_some(p))
    })
    .await
    .ok()
    .flatten()
}
pub(crate) async fn label(app: &App, h: &HeaderMap) -> Option<String> {
    Some(access(app, h).await?.manifest.label)
}

pub(crate) fn no_store(res: &mut Response) {
    let h = res.headers_mut();
    h.insert(
        header::CACHE_CONTROL,
        HeaderValue::from_static("private, no-store"),
    );
    h.insert("cdn-cache-control", HeaderValue::from_static("no-store"));
    h.insert(
        "cloudflare-cdn-cache-control",
        HeaderValue::from_static("no-store"),
    );
    h.append(header::VARY, HeaderValue::from_static("Cookie"));
}
fn headers(mut res: Response) -> Response {
    no_store(&mut res);
    let h = res.headers_mut();
    h.insert(
        "x-robots-tag",
        HeaderValue::from_static("noindex, nofollow, noarchive"),
    );
    h.insert(
        "x-content-type-options",
        HeaderValue::from_static("nosniff"),
    );
    h.insert("referrer-policy", HeaderValue::from_static("no-referrer"));
    h.insert(
        "cross-origin-resource-policy",
        HeaderValue::from_static("same-origin"),
    );
    h.insert("content-security-policy",HeaderValue::from_static("default-src 'none'; script-src 'self' 'wasm-unsafe-eval' blob:; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"));
    res
}
fn missing() -> Response {
    headers(StatusCode::NOT_FOUND.into_response())
}
fn origin(h: &HeaderMap) -> bool {
    let Some(s) = h.get(header::ORIGIN).and_then(|x| x.to_str().ok()) else {
        return false;
    };
    community::same_site(h)
        && (s.starts_with("https://")
            || s.starts_with("http://127.0.0.1:")
            || s.starts_with("http://localhost:"))
}
async fn serve(app: App, req: Request, file: String) -> Response {
    let Some(p) = access(&app, req.headers()).await else {
        return missing();
    };
    let Some(path) = p.path(&file) else {
        return missing();
    };
    let Ok(r) = ServeFile::new(path).try_call(req).await else {
        return missing();
    };
    let mut res = r.into_response();
    if let Some(plain) = file.strip_suffix(".gz") {
        let mime = match plain.rsplit('.').next() {
            Some("wasm") => "application/wasm",
            Some("js") => "application/javascript",
            _ => "application/octet-stream",
        };
        res.headers_mut()
            .insert(header::CONTENT_ENCODING, HeaderValue::from_static("gzip"));
        res.headers_mut()
            .insert(header::CONTENT_TYPE, HeaderValue::from_static(mime));
    }
    headers(res)
}
pub(crate) async fn index(State(app): State<App>, req: Request) -> Response {
    serve(app, req, "index.html".into()).await
}
pub(crate) async fn asset(
    State(app): State<App>,
    Path(name): Path<String>,
    req: Request,
) -> Response {
    serve(app, req, name).await
}

#[derive(serde::Deserialize, Default)]
struct Edit {
    name: Option<String>,
    photo: Option<String>,
}
fn photo(bytes: Vec<u8>) -> Option<Vec<u8>> {
    let reader = image::ImageReader::new(std::io::Cursor::new(&bytes))
        .with_guessed_format()
        .ok()?;
    let (w, h) = reader.into_dimensions().ok()?;
    if w == 0 || h == 0 || w > 1024 || h > 1024 {
        return None;
    }
    let mut jpeg = Vec::new();
    let img = crate::admin::open_image(bytes)
        .ok()?
        .thumbnail(256, 256)
        .to_rgb8();
    image::codecs::jpeg::JpegEncoder::new_with_quality(&mut jpeg, 88)
        .encode_image(&img)
        .ok()?;
    Some(jpeg)
}
fn previous_pic(uploads: &str, pic: &str) -> Option<Vec<u8>> {
    let name = pic.strip_prefix("/uploads/")?;
    let dir = FsPath::new(uploads).canonicalize().ok()?;
    let path = dir.join(name).canonicalize().ok()?;
    if path.parent()? != dir || fs::metadata(&path).ok()?.len() > 2_000_000 {
        return None;
    }
    photo(fs::read(path).ok()?)
}

// The primary key and INSERT OR IGNORE settle concurrent first visits. An empty
// photo is a real choice and must never fall back to the original after that.
fn profile(
    c: &Connection,
    base: &FsPath,
    uploads: &str,
    id: i64,
    edit: Edit,
) -> rusqlite::Result<serde_json::Value> {
    let db = Connection::open(base.join("profiles.sqlite"))?;
    db.busy_timeout(Duration::from_secs(2))?;
    db.execute_batch("CREATE TABLE IF NOT EXISTS profiles (id INTEGER PRIMARY KEY, name TEXT NOT NULL, photo BLOB NOT NULL)")?;
    if db
        .query_row("SELECT 1 FROM profiles WHERE id=?1", [id], |_| Ok(()))
        .optional()?
        .is_none()
    {
        let old = game_profile::of(c, Some(id))?;
        let pic = previous_pic(uploads, &old.pic).unwrap_or_default();
        db.execute(
            "INSERT OR IGNORE INTO profiles VALUES(?1,?2,?3)",
            params![id, old.name, pic],
        )?;
    }
    let name = match edit.name {
        Some(raw) => match game_profile::valid(&raw) {
            Ok(n) => Some(n),
            Err(e) => return Ok(serde_json::json!({"error":e})),
        },
        None => None,
    };
    let pic = match edit.photo {
        Some(raw) if raw.is_empty() => Some(Vec::new()),
        Some(raw) => match STANDARD.decode(raw).ok().and_then(photo) {
            Some(v) => Some(v),
            None => return Ok(serde_json::json!({"error":"Choose A Smaller Photo"})),
        },
        None => None,
    };
    if name.is_some() || pic.is_some() {
        db.execute(
            "UPDATE profiles SET name=coalesce(?2,name),photo=coalesce(?3,photo) WHERE id=?1",
            params![id, name, pic],
        )?;
    }
    db.query_row("SELECT name,photo FROM profiles WHERE id=?1",[id],|r|{
        Ok(serde_json::json!({"name":r.get::<_,String>(0)?,"photo":STANDARD.encode(r.get::<_,Vec<u8>>(1)?),"id":format!("{id:06}")}))
    })
}
async fn personal(app: App, h: HeaderMap, edit: Edit) -> Response {
    let Some(p) = access(&app, &h).await else {
        return missing();
    };
    let uploads = app.uploads.clone();
    match with_db(&app, move |c| {
        profile(c, &p.base, &uploads, p.manifest.trainer_id, edit)
    })
    .await
    {
        Ok(info) => headers(Json(info).into_response()),
        Err(_) => missing(),
    }
}
pub(crate) async fn read(State(app): State<App>, h: HeaderMap) -> Response {
    personal(app, h, Edit::default()).await
}
pub(crate) async fn save(
    State(app): State<App>,
    h: HeaderMap,
    body: axum::body::Bytes,
) -> Response {
    if !origin(&h)
        || h.get(header::CONTENT_TYPE).and_then(|v| v.to_str().ok()) != Some("application/json")
    {
        return missing();
    }
    let Ok(edit) = serde_json::from_slice(&body) else {
        return missing();
    };
    personal(app, h, edit).await
}

// Removal also works while the preview is switched off (no manifest).
pub(crate) async fn forget(app: &App, id: i64) {
    let db = app.db_path.clone();
    let _ = tokio::task::spawn_blocking(move || {
        let Some(dir) = FsPath::new(&*db).parent() else {
            return;
        };
        let path = dir.join("arcade-preview/profiles.sqlite");
        if path.is_file() {
            let removed =
                Connection::open_with_flags(path, rusqlite::OpenFlags::SQLITE_OPEN_READ_WRITE)
                    .and_then(|c| c.execute("DELETE FROM profiles WHERE id=?1", [id]));
            if removed.is_err() {
                tracing::warn!("Could not clear Arcade profile");
            }
        }
    })
    .await;
}

static SERVER: std::sync::Mutex<Option<(std::process::Child, String)>> =
    std::sync::Mutex::new(None);

#[cfg(target_os = "linux")]
fn monitor(pid: u32, base: PathBuf) {
    // Only the child started by this process is eligible for termination. Count
    // private memory separately from reclaimable file mappings.
    loop {
        std::thread::sleep(Duration::from_secs(1));
        let Ok(mut state) = SERVER.lock() else { return };
        let Some((child, _)) = state.as_mut() else {
            return;
        };
        if child.id() != pid {
            return;
        }
        if !matches!(child.try_wait(), Ok(None)) {
            *state = None;
            return;
        }
        let stats = fs::read_to_string(format!("/proc/{pid}/status")).unwrap_or_default();
        let kb = |name: &str| {
            stats.lines().find_map(|s| {
                s.strip_prefix(name)?
                    .split_whitespace()
                    .next()?
                    .parse::<u32>()
                    .ok()
            })
        };
        if !base.join("manifest.json").is_file()
            || kb("RssAnon:")
                .zip(kb("VmSwap:"))
                .is_none_or(|(rss, swap)| rss.saturating_add(swap) > 72 * 1024)
            || kb("VmRSS:").is_none_or(|v| v > 124 * 1024)
        {
            if child.kill().is_ok() {
                let _ = child.wait();
                *state = None;
            }
            return;
        }
    }
}

// Only the administrator-installed dedicated server can receive a connection.
// Its private process key is never sent to a browser. No site secrets or
// cookies are passed to the child.
fn launch(base: &FsPath) -> Option<String> {
    #[cfg(all(windows, debug_assertions))]
    if let Ok(key) = std::env::var("ARCADE_CONTAINER_KEY") {
        return Some(key);
    }
    use std::process::{Command, Stdio};
    let mut state = SERVER.lock().ok()?;
    if let Some((child, key)) = state.as_mut() {
        if child.try_wait().ok()?.is_none() {
            return Some(key.clone());
        }
    }
    let bin = base.join("server/Siege.x86_64");
    if bin.canonicalize().ok()? != bin || !bin.is_file() {
        return None;
    }
    let key = format!("{}{}", members::temp_password(), members::temp_password());
    // The host supports Landlock. Fail closed if the kernel or setpriv can
    // no longer apply this allow-list. Never grant the child access to /data
    // except its binaries and private scratch directory. No untrusted shell text.
    #[cfg(target_os = "linux")]
    let mut cmd = {
        let mut c = Command::new("/bin/sh");
        c.args(["-c",r#"echo 900 > /proc/self/oom_score_adj && exec /usr/bin/nice -n 10 /usr/bin/setpriv --no-new-privs --landlock-access fs:read-file,read-dir "$@""#,"arcade"]);
        for path in [
            "/usr",
            "/etc",
            "/proc",
            "/dev",
            "/sys",
            base.join("runtime").to_str()?,
            base.join("server").to_str()?,
        ] {
            c.arg("--landlock-rule")
                .arg(format!("path-beneath:read-file,read-dir:{path}"));
        }
        c.arg(&bin);
        c
    };
    #[cfg(not(target_os = "linux"))]
    let mut cmd = Command::new(bin);
    cmd.current_dir(base.join("server"))
        .env_clear()
        .env("SIEGE_KEY", &key)
        .env("HOME", base.join("runtime"))
        .env("TMPDIR", base.join("runtime"))
        .args([
            "-nographics",
            "-batchmode",
            "-job-worker-count",
            "1",
            "-logFile",
            "/dev/null",
            "-memorysetup-main-allocator-block-size",
            "4194304",
            "-memorysetup-thread-allocator-block-size",
            "4194304",
        ])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());
    #[cfg(unix)]
    {
        use std::os::unix::process::CommandExt;
        cmd.uid(65534).gid(65534);
    }
    let child = cmd.spawn().ok()?;
    #[cfg(target_os = "linux")]
    {
        let pid = child.id();
        let dir = base.to_path_buf();
        std::thread::spawn(move || monitor(pid, dir));
    }
    *state = Some((child, key.clone()));
    Some(key)
}
async fn bridge(mut ws: WebSocket, app: App, h: HeaderMap, p: Preview) -> Option<()> {
    let id = p.manifest.trainer_id;
    let key = tokio::task::spawn_blocking(move || launch(&p.base))
        .await
        .ok()??;
    let mut stream = None;
    for _ in 0..150 {
        if let Ok(s) = TcpStream::connect(("127.0.0.1", 32817)).await {
            stream = Some(s);
            break;
        }
        time::sleep(Duration::from_millis(100)).await;
    }
    let mut conn = stream?;
    conn.set_nodelay(true).ok()?;
    if access(&app, &h).await?.manifest.trainer_id != id {
        return None;
    }
    conn.write_all(format!("{key} {id}\n").as_bytes())
        .await
        .ok()?;
    let (read, mut write) = conn.split();
    let mut input = BufReader::new(read).lines();
    let mut recheck = time::interval(Duration::from_secs(1));
    let mut count = 0;
    loop {
        tokio::select! {
            biased;
            _=recheck.tick()=>{
                if access(&app,&h).await?.manifest.trainer_id!=id{return None;}
                count=0;
            }
            msg=ws.recv()=>{
                count+=1;if count>80{return None;}
                match msg?.ok()?{
                    Message::Text(line) if line.len()<=100 && line.bytes().all(|b|b==b' '||b==b'-'||b.is_ascii_alphanumeric())=>{
                        write.write_all(format!("{line}\n").as_bytes()).await.ok()?;
                    }
                    Message::Pong(_)|Message::Ping(_)=>{},
                    _=>return None
                }
            }
            line=input.next_line()=>{
                let line=line.ok()??;
                time::timeout(Duration::from_secs(3),ws.send(Message::Text(line.into()))).await.ok()?.ok()?;
            }
        }
    }
}
pub(crate) async fn connect(
    State(app): State<App>,
    h: HeaderMap,
    upgrade: Result<WebSocketUpgrade, axum::extract::ws::rejection::WebSocketUpgradeRejection>,
) -> Response {
    let Ok(ws) = upgrade else { return missing() };
    if !origin(&h) {
        return missing();
    }
    let Some(p) = access(&app, &h).await else {
        return missing();
    };
    headers(
        ws.max_message_size(128)
            .max_frame_size(128)
            .on_upgrade(move |socket| async move {
                let _ = bridge(socket, app, h, p).await;
            }),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    fn setup() -> Connection {
        let c = Connection::open_in_memory().unwrap();
        c.execute_batch(marcuru_rs::db::SCHEMA).unwrap();
        c.execute_batch(marcuru_rs::blocks::SCHEMA).unwrap();
        c.execute_batch(members::SCHEMA).unwrap();
        members::migrate(&c).unwrap();
        marcuru_rs::db::migrate(&c).unwrap();
        game_profile::migrate(&c).unwrap();
        c
    }

    #[test]
    fn requires_current_role_exact_account_and_unexpired_session() {
        let c = setup();
        let a = members::create(&c, "Test One", "unused").unwrap().unwrap();
        let b = members::create(&c, "Test Two", "unused").unwrap().unwrap();
        let session = members::new_session(&c, a, 300).unwrap();
        let ok = || allowed(&c, &session, a).unwrap();
        assert!(!ok());
        members::set_role(&c, a, "admin").unwrap();
        members::set_role(&c, b, "admin").unwrap();
        assert!(ok());
        assert!(!allowed(&c, &session, b).unwrap());
        assert!(!allowed(&c, "", a).unwrap());
        members::lock(&c, a, 2).unwrap();
        assert!(!ok());
        members::unlock(&c, a).unwrap();
        assert!(ok());
        members::end_session(&c, &session).unwrap();
        assert!(!ok());
    }
    #[test]
    fn reject_foreign_or_missing_origin() {
        let mut h = HeaderMap::new();
        h.insert(header::HOST, "example.test".parse().unwrap());
        assert!(!origin(&h));
        for s in ["null", "https://foreign.test", "http://example.test"] {
            h.insert(header::ORIGIN, s.parse().unwrap());
            assert!(!origin(&h));
        }
        h.insert(header::ORIGIN, "https://example.test".parse().unwrap());
        assert!(origin(&h));
    }
    #[test]
    fn allow_list_and_independent_profile() {
        let c = setup();
        let id = members::create(&c, "Example Trainer", "unused")
            .unwrap()
            .unwrap();
        let tmp = std::env::temp_dir().join(members::temp_password());
        let root = tmp.join("arcade-preview");
        let content = root.join("content");
        fs::create_dir_all(&content).unwrap();
        let db = tmp.join("site.db");
        let db = db.to_str().unwrap();
        assert!(Preview::load(db, "").is_none());
        fs::write(content.join("index.html"), b"ok").unwrap();
        fs::write(content.join("extra.txt"), b"hidden").unwrap();
        fs::write(
            root.join("manifest.json"),
            br#"{"trainer_id":1,"label":"Example","files":["index.html","../manifest.json"]}"#,
        )
        .unwrap();
        let p = Preview::load(db, "").unwrap();
        assert!(p.path("index.html").is_some());
        assert!(p.path("../manifest.json").is_none());
        assert!(p.path("extra.txt").is_none());
        assert!(Preview::load(db, content.to_str().unwrap()).is_none());
        let photo = tmp.join("pic.jpg");
        image::RgbImage::new(24, 24).save(&photo).unwrap();
        let uploads = tmp.to_str().unwrap();
        game_profile::set_pic(&c, Some(id), "/uploads/pic.jpg").unwrap();
        let read = || profile(&c, &root, uploads, id, Edit::default()).unwrap();
        let first = read();
        assert_eq!(first["name"], "Example Trainer");
        assert!(!first["photo"].as_str().unwrap().is_empty());
        fs::remove_file(photo).unwrap();
        game_profile::rename(&c, Some(id), "Other Name").unwrap();
        assert_eq!(read(), first);
        let change = Edit {
            name: Some("New Name".into()),
            photo: Some(String::new()),
        };
        profile(&c, &root, uploads, id, change).unwrap();
        assert_eq!(read()["name"], "New Name");
        assert_eq!(read()["photo"], "");
        assert_eq!(game_profile::of(&c, Some(id)).unwrap().name, "Other Name");
        fs::remove_dir_all(tmp).unwrap();
    }
}
