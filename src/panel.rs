//! Optional panel supplied on the private data volume. Every request needs the
//! configured trainer's current admin session, including subresources and HEAD.
use crate::{community, with_db, App};
use axum::{
    extract::{Path, Request, State},
    http::{header, HeaderMap, HeaderValue, StatusCode},
    response::{IntoResponse, Redirect, Response},
};
use marcuru_rs::members;
use std::{collections::HashSet, fs, path::{Path as FsPath, PathBuf}};
use tower_http::services::ServeFile;

#[derive(serde::Deserialize)]
struct Manifest {
    trainer_id: i64,
    label: String,
    files: HashSet<String>,
}

struct Panel {
    root: PathBuf,
    manifest: Manifest,
}

pub(crate) struct Link {
    pub href: &'static str,
    pub label: String,
}

impl Panel {
    fn load(database: &str, uploads: &str, folder: &str) -> Option<Self> {
        let base = FsPath::new(database).parent()?.join(folder).canonicalize().ok()?;
        let root = base.join("content").canonicalize().ok()?;
        if !root.starts_with(&base) || !root.join("index.html").is_file() { return None; }
        for folder in ["static", uploads] {
            if !folder.is_empty() && FsPath::new(folder).exists() && base.starts_with(FsPath::new(folder).canonicalize().ok()?) {
                return None;
            }
        }
        let manifest: Manifest = serde_json::from_slice(&fs::read(base.join("manifest.json")).ok()?).ok()?;
        if manifest.trainer_id < 1 || manifest.label.trim().is_empty() || !manifest.files.contains("index.html") {
            return None;
        }
        Some(Self { root, manifest })
    }

    // The companion has a separate file list and can be replaced independently.
    // Neither its location nor its owner can be supplied by an HTTP request.
    fn companion(&self, database: &str, uploads: &str) -> Option<Self> {
        Self::load(database, uploads, "profile-companion")
            .filter(|next| next.manifest.trainer_id == self.manifest.trainer_id)
    }

    fn asset(&self, name: &str) -> Option<PathBuf> {
        if !self.manifest.files.contains(name) { return None; }
        let path = self.root.join(name).canonicalize().ok()?;
        (path.starts_with(&self.root) && path.is_file()).then_some(path)
    }
}

fn session_matches(c: &rusqlite::Connection, raw: &str, id: i64) -> rusqlite::Result<bool> {
    Ok(matches!(members::staff_from_session(c, raw)?, Some((current, role)) if current == id && role == "admin"))
}

async fn permitted(app: &App, h: &HeaderMap, profile: Option<i64>) -> Option<Panel> {
    let raw = community::cookie_value(h)?;
    let (db, uploads) = (app.db_path.clone(), app.uploads.clone());
    with_db(app, move |c| {
        let Some(panel) = Panel::load(&db, &uploads, "profile-panel") else { return Ok(None) };
        let id = panel.manifest.trainer_id;
        if profile.is_some_and(|p| p != id) || !session_matches(c, &raw, id)? { return Ok(None); }
        Ok(Some(panel))
    }).await.ok().flatten()
}

pub(crate) async fn links(app: &App, h: &HeaderMap, profile: i64) -> Option<Vec<Link>> {
    let panel = permitted(app, h, Some(profile)).await?;
    let (db, uploads) = (app.db_path.clone(), app.uploads.clone());
    tokio::task::spawn_blocking(move || {
        let extra = panel.companion(&db, &uploads);
        let mut links = vec![Link { href: "/me/panel/", label: panel.manifest.label }];
        if let Some(other) = extra {
            links.push(Link { href: "/me/panel/extra/", label: other.manifest.label });
        }
        links
    }).await.ok()
}

fn headers(mut res: Response) -> Response {
    let h = res.headers_mut();
    h.insert(header::CACHE_CONTROL, HeaderValue::from_static("private, no-store"));
    h.insert("cdn-cache-control", HeaderValue::from_static("no-store"));
    h.insert("cloudflare-cdn-cache-control", HeaderValue::from_static("no-store"));
    h.insert(header::VARY, HeaderValue::from_static("Cookie"));
    h.insert(header::X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff"));
    h.insert("x-robots-tag", HeaderValue::from_static("noindex, nofollow, noarchive"));
    h.insert("referrer-policy", HeaderValue::from_static("no-referrer"));
    h.insert("cross-origin-resource-policy", HeaderValue::from_static("same-origin"));
    h.insert("content-security-policy", HeaderValue::from_static("default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"));
    res
}

fn missing() -> Response { headers(StatusCode::NOT_FOUND.into_response()) }

async fn serve(app: App, req: Request, name: String) -> Response {
    let Some(panel) = permitted(&app, req.headers(), None).await else { return missing() };
    let (panel, name) = if let Some(relative) = name.strip_prefix("extra/") {
        let (db, uploads) = (app.db_path.clone(), app.uploads.clone());
        let Ok(Some(extra)) = tokio::task::spawn_blocking(move || panel.companion(&db, &uploads)).await else { return missing() };
        (extra, if relative.is_empty() { "index.html".to_owned() } else { relative.to_owned() })
    } else {
        (panel, name)
    };
    if name == "_session" { return headers(StatusCode::NO_CONTENT.into_response()); }
    let Ok(Some(path)) = tokio::task::spawn_blocking(move || panel.asset(&name)).await else { return missing() };
    // Stream large files instead of buffering a copy per request on the small server.
    match ServeFile::new(path).try_call(req).await {
        Ok(response) => headers(response.into_response()),
        Err(_) => missing(),
    }
}

pub(crate) async fn enter(State(app): State<App>, h: HeaderMap) -> Response {
    if permitted(&app, &h, None).await.is_none() { return missing(); }
    headers(Redirect::to("/me/panel/").into_response())
}

pub(crate) async fn index(State(app): State<App>, req: Request) -> Response {
    serve(app, req, "index.html".into()).await
}

pub(crate) async fn content(State(app): State<App>, Path(name): Path<String>, req: Request) -> Response {
    serve(app, req, name).await
}

#[cfg(test)]
mod checks {
    use super::*;
    #[test]
    fn exact_trainer_and_admin_role_required() {
        let c = rusqlite::Connection::open_in_memory().unwrap();
        c.execute_batch(marcuru_rs::db::SCHEMA).unwrap();
        c.execute_batch(marcuru_rs::blocks::SCHEMA).unwrap();
        c.execute_batch(members::SCHEMA).unwrap();
        members::migrate(&c).unwrap();
        marcuru_rs::db::migrate(&c).unwrap();
        let id = members::create(&c,"Local owner","unused").unwrap().unwrap();
        let other = members::create(&c,"Local staff","unused").unwrap().unwrap();
        let session = members::new_session(&c, id, 120).unwrap();
        let staff = members::new_session(&c, other, 120).unwrap();
        let allowed = |raw: &str| session_matches(&c,raw,id).unwrap();
        assert!(!allowed("") && !allowed(&session));
        members::set_role(&c, other, "admin").unwrap();
        members::set_role(&c, id, "mod").unwrap();
        assert!(!allowed(&staff) && !allowed(&session));
        members::set_role(&c, id, "admin").unwrap();
        assert!(allowed(&session));
        members::lock(&c, id, 2).unwrap();
        assert!(!allowed(&session));
        members::unlock(&c, id).unwrap();
        assert!(allowed(&session));
        members::end_session(&c,&session).unwrap();
        assert!(!allowed(&session));
    }

    #[test]
    fn companion_is_optional_and_must_share_the_owner() {
        let dir = std::env::temp_dir().join(format!("panel-test-{}", std::process::id()));
        fs::create_dir(&dir).unwrap();
        let data = dir.join("test.sqlite");
        let db = data.to_str().unwrap();
        let write = |name: &str, owner: i64| {
            let base = dir.join(name);
            fs::create_dir_all(base.join("content")).unwrap();
            fs::write(base.join("content/index.html"), name).unwrap();
            let manifest = serde_json::json!({
                "trainer_id": owner, "label": name, "files": ["index.html"]
            });
            fs::write(base.join("manifest.json"), manifest.to_string()).unwrap();
        };
        write("profile-panel", 1);
        let first = Panel::load(db, "", "profile-panel").unwrap();
        assert!(first.companion(db, "").is_none());
        write("profile-companion", 2);
        assert!(first.companion(db, "").is_none());
        write("profile-companion", 1);
        let other = first.companion(db, "").unwrap();
        assert_ne!(first.asset("index.html"), other.asset("index.html"));
        assert!(other.asset("manifest.json").is_none());
        fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn allowlist_and_cache_policy() {
        let root = std::env::current_dir().unwrap().join("src").canonicalize().unwrap();
        let panel = Panel { root, manifest: Manifest {
            trainer_id: 1, label: "Panel".into(), files: ["main.rs", "../Cargo.toml"].map(String::from).into()
        }};
        assert!(panel.asset("main.rs").is_some());
        assert!(panel.asset("community.rs").is_none());
        assert!(panel.asset("../Cargo.toml").is_none());
        assert_eq!(missing().status(),StatusCode::NOT_FOUND);
        for response in [missing(), headers(StatusCode::OK.into_response())] {
            assert_eq!(response.headers()[header::CACHE_CONTROL], "private, no-store");
            assert_eq!(response.headers()["cloudflare-cdn-cache-control"], "no-store");
            assert_eq!(response.headers()[header::VARY], "Cookie");
        }
    }
}
