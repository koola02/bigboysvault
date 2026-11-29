//! Game Access - Animations (release 61; the owner, 29 Nov 2026: "make it a part of the admin page of the site, name it
//! Game Access - Animations. make sure it is perfect to use for every device for every orientation. make sure admin can
//! upload a base image and the animation controls perfectly apply").
//!
//! The trainers' movement, set by the vault's admins with plain dials (bounce, stride, speed, knee lift, arm swing,
//! lean, hip sway, head) and walk styles, before Blender films the map's sprite sheets. An admin can upload a base
//! picture of a trainer (front, back and side); the page cuts it into a puppet (head, body, arms, legs) and the dials
//! move the picture itself. Everything is kept in one setting, `wild_anim`; the pictures are PNGs in the uploads folder
//! (`anim-*.png`, transparency kept). The page writes an instruction for Claude from what was changed.
//! The page itself is static/anim-admin.js and static/anim-admin.css.

use crate::community::{current, fail, html, ok, render};
use crate::{with_db, App, Res};
use axum::{
    extract::{Multipart, Path, State},
    http::{header, HeaderMap, StatusCode},
    response::IntoResponse,
    Json,
};
use marcuru_rs::wild;
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::collections::BTreeMap;

const KEY: &str = "wild_anim";
/// front, three-quarter (release 61d), side, back
const VIEWS: [&str; 4] = ["front", "quarter", "side", "back"];
/// The dials: name, lowest, highest.
const DIALS: [(&str, i64, i64); 8] = [("bounce", 0, 100), ("stride", 0, 100), ("speed", 0, 100), ("knee", 0, 100), ("arms", 0, 100), ("lean", -20, 30), ("sway", 0, 100), ("head", -30, 30)];
/// The body's proportions (release 61b): name, lowest, highest (percent; musculature 0-100).
const SHAPES: [(&str, i64, i64); 16] = [
    ("height", 70, 130), ("musc", 0, 100), ("head", 60, 160), ("hair", 50, 180), ("neckLen", 40, 200), ("neckW", 60, 160), ("chest", 70, 150), ("torso", 70, 140),
    ("waist", 60, 150), ("hips", 70, 150), ("upperArm", 70, 140), ("lowerArm", 70, 140), ("hands", 60, 170), ("upperLeg", 70, 140), ("lowerLeg", 70, 140), ("feet", 60, 170),
];
const EXTRAS: [&str; 4] = ["throw", "cheer", "battle", "sit"];
const BUILDS: [&str; 4] = ["kid", "teen", "adult", "old"];
const JOINTS: [&str; 15] = ["head", "neck", "shL", "shR", "elL", "elR", "haL", "haR", "pelvis", "hipL", "hipR", "knL", "knR", "ftL", "ftR"];
const SIDE_JOINTS: [&str; 8] = ["head", "neck", "sh", "el", "ha", "hip", "kn", "ft"];

/// One base picture of a trainer, and where its joints are (fractions of the picture, 0-1).
#[derive(Serialize, Deserialize, Default, Clone)]
#[serde(default)]
pub struct Pic {
    url: String,
    w: u32,
    h: u32,
    joints: BTreeMap<String, [f64; 2]>,
    /// The page cuts a plain background away.
    cut: bool,
    /// How close to the background's colour a pixel must be to go (0-120).
    tol: i64,
    /// A side picture: which way it faces ("left" or "right").
    faces: String,
}

#[derive(Serialize, Deserialize, Default, Clone)]
#[serde(default)]
pub struct Char {
    dials: BTreeMap<String, i64>,
    /// The body's proportions (release 61b).
    shape: BTreeMap<String, i64>,
    note: String,
    pics: BTreeMap<String, Pic>,
}

/// A trainer an admin added here (not one of the game's own).
#[derive(Serialize, Deserialize, Default, Clone)]
#[serde(default)]
pub struct Added {
    id: String,
    name: String,
    build: String,
}

#[derive(Serialize, Deserialize, Default, Clone)]
#[serde(default)]
pub struct Anim {
    chars: BTreeMap<String, Char>,
    added: Vec<Added>,
    /// 4 or 8.
    dirs: u8,
    extras: Vec<String>,
    /// "kai" (the Kai trial first; "ash" before release 63b) or "all".
    start: String,
}

fn id_ok(s: &str) -> bool {
    !s.is_empty() && s.len() <= 32 && s.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-')
}
fn words(s: &str, max: usize) -> String {
    s.chars().filter(|c| !c.is_control() || *c == '\n').take(max).collect::<String>().trim().to_string()
}
fn pic_url(s: &str) -> String {
    let t = s.trim();
    let ok = t.starts_with("/uploads/anim-") && t.ends_with(".png") && t.len() < 120 && t[9..].bytes().all(|b| b.is_ascii_alphanumeric() || b"._-".contains(&b));
    if ok { t.to_string() } else { String::new() }
}

impl Anim {
    /// Only what the page can make, within its ranges.
    pub fn clean(mut self) -> Anim {
        self.added.retain(|a| id_ok(&a.id) && a.id.starts_with("own-"));
        self.added.truncate(60);
        for a in &mut self.added {
            a.name = words(&a.name, 40);
            if a.name.is_empty() {
                a.name = "New Trainer".into();
            }
            if !BUILDS.contains(&a.build.as_str()) {
                a.build = "adult".into();
            }
        }
        self.chars.retain(|k, _| id_ok(k));
        while self.chars.len() > 200 {
            let last = self.chars.keys().next_back().cloned().unwrap_or_default();
            self.chars.remove(&last);
        }
        for ch in self.chars.values_mut() {
            ch.dials.retain(|k, _| DIALS.iter().any(|d| d.0 == k));
            for (k, v) in &mut ch.dials {
                if let Some(d) = DIALS.iter().find(|d| d.0 == k) {
                    *v = (*v).clamp(d.1, d.2);
                }
            }
            ch.shape.retain(|k, _| SHAPES.iter().any(|d| d.0 == k));
            for (k, v) in &mut ch.shape {
                if let Some(d) = SHAPES.iter().find(|d| d.0 == k) {
                    *v = (*v).clamp(d.1, d.2);
                }
            }
            ch.note = words(&ch.note, 600);
            ch.pics.retain(|k, _| VIEWS.contains(&k.as_str()));
            ch.pics.retain(|_, p| !pic_url(&p.url).is_empty());
            for (view, p) in &mut ch.pics {
                p.url = pic_url(&p.url);
                p.w = p.w.min(4000);
                p.h = p.h.min(4000);
                p.tol = p.tol.clamp(0, 120);
                if p.faces != "left" {
                    p.faces = "right".into();
                }
                let names: &[&str] = if view == "side" { &SIDE_JOINTS } else { &JOINTS };
                p.joints.retain(|k, v| names.contains(&k.as_str()) && v.iter().all(|x| x.is_finite()));
                for v in p.joints.values_mut() {
                    v[0] = v[0].clamp(-0.2, 1.2);
                    v[1] = v[1].clamp(-0.2, 1.2);
                }
            }
        }
        if self.dirs != 8 {
            self.dirs = 4;
        }
        self.extras.retain(|e| EXTRAS.contains(&e.as_str()));
        self.extras.sort();
        self.extras.dedup();
        if self.start != "all" {
            self.start = "kai".into();
        }
        self
    }
}

fn load(c: &rusqlite::Connection) -> rusqlite::Result<Anim> {
    Ok(marcuru_rs::blocks::setting(c, KEY)?.and_then(|s| serde_json::from_str::<Anim>(&s).ok()).unwrap_or_default().clean())
}

#[derive(askama::Template)]
#[template(path = "admin_wild_anim.html")]
struct AnimPage {
    nav: crate::Chrome,
    tab: &'static str,
    /// What is saved, for the page to start from.
    data: String,
}

/// `GET /admin/wild-access/animations`: the trainers' movement and their base pictures (admins only).
pub async fn page(State(app): State<App>, h: HeaderMap) -> Res {
    if !crate::admin::authed(&app, &h) {
        return Ok(axum::response::Redirect::to("/admin/trainers").into_response());
    }
    let page = with_db(&app, |c| {
        let data = serde_json::to_string(&load(c)?).unwrap_or_else(|_| "{}".into());
        Ok(AnimPage { nav: crate::chrome(c)?, tab: "anim", data })
    })
    .await?;
    Ok(html(render(page)?))
}

/// `GET /admin/wild-access/animations/sheet/{look}.png`: the game's own sheet of a trainer, shown beside the new
/// movement ("Now In The Game"). Through the admins' door, so it shows for the owner's key as well as for admins
/// signed in as trainers.
pub async fn sheet(State(app): State<App>, h: HeaderMap, Path(file): Path<String>) -> Res {
    if !crate::admin::authed(&app, &h) {
        return Ok(fail(StatusCode::FORBIDDEN, "Only the vault's admins can see that."));
    }
    let Some(key) = file.strip_suffix(".png") else { return Ok(fail(StatusCode::NOT_FOUND, "Not found.")) };
    if key.is_empty() || key.len() > 24 || !key.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_') {
        return Ok(fail(StatusCode::NOT_FOUND, "Not found."));
    }
    Ok(match tokio::fs::read(std::path::Path::new("static/wild-people").join(format!("{key}.png"))).await {
        Ok(bytes) => ([(header::CONTENT_TYPE, "image/png"), (header::CACHE_CONTROL, "private, max-age=86400")], bytes).into_response(),
        Err(_) => fail(StatusCode::NOT_FOUND, "Not found."),
    })
}

/// When each admin last had "changed the trainer animations" written in the Admin Changes log: the page saves as the
/// dials move, so one line per half hour of work, not one per dial.
static LOGGED: std::sync::LazyLock<std::sync::Mutex<std::collections::HashMap<i64, i64>>> = std::sync::LazyLock::new(Default::default);

async fn may_change(app: &App, h: &HeaderMap) -> Result<i64, axum::response::Response> {
    if !crate::community::same_site(h) {
        return Err(fail(StatusCode::FORBIDDEN, "That request didn't come from this site."));
    }
    if !crate::admin::authed(app, h) {
        return Err(fail(StatusCode::FORBIDDEN, "Only the vault's admins can do that."));
    }
    Ok(current(app, h).await.ok().flatten().map(|m| m.id).unwrap_or(0))
}

/// `POST /admin/wild-access/animations`: keeps everything the page holds (the dials, notes, pictures and joints).
pub async fn save(State(app): State<App>, h: HeaderMap, Json(body): Json<Anim>) -> Res {
    let admin = match may_change(&app, &h).await {
        Ok(a) => a,
        Err(r) => return Ok(r),
    };
    let anim = body.clean();
    let text = serde_json::to_string(&anim).unwrap_or_default();
    if text.len() > 400_000 {
        return Ok(fail(StatusCode::BAD_REQUEST, "That is more than this page can keep."));
    }
    let now = crate::unix_now();
    let log = {
        let mut seen = LOGGED.lock().unwrap_or_else(|e| e.into_inner());
        let last = seen.get(&admin).copied().unwrap_or(0);
        if now - last > 30 * 60 {
            seen.insert(admin, now);
            true
        } else {
            false
        }
    };
    with_db(&app, move |c| {
        marcuru_rs::blocks::set_setting(c, KEY, &text)?;
        if log {
            wild::log_admin(c, now, admin, "changed the trainer animations")?;
        }
        Ok(())
    })
    .await?;
    Ok(ok(json!({ "ok": true })))
}

/// `POST /admin/wild-access/animations/picture` (form fields "photo", and "who" and "view" for the log): a trainer's
/// base picture, kept as a PNG with its transparency, up to 1600 pixels on its longest side.
pub async fn picture(State(app): State<App>, h: HeaderMap, mut mp: Multipart) -> Res {
    let admin = match may_change(&app, &h).await {
        Ok(a) => a,
        Err(r) => return Ok(r),
    };
    let (mut bytes, mut who, mut view) = (None, String::new(), String::new());
    while let Some(f) = mp.next_field().await.map_err(|_| (StatusCode::BAD_REQUEST, "That picture didn't upload.".to_string()))? {
        match f.name() {
            Some("photo") => bytes = Some(f.bytes().await.map_err(|_| (StatusCode::BAD_REQUEST, "That picture didn't upload. It may be too big (40 MB at most).".to_string()))?.to_vec()),
            Some("who") => who = words(&f.text().await.unwrap_or_default(), 40),
            Some("view") => view = f.text().await.unwrap_or_default(),
            _ => {}
        }
    }
    let Some(bytes) = bytes.filter(|b| !b.is_empty()) else { return Ok(fail(StatusCode::BAD_REQUEST, "Choose a picture first.")) };
    let dir = std::path::PathBuf::from(&*app.uploads);
    let name = format!("anim-{}.png", marcuru_rs::members::temp_password());
    let made = crate::community::gated(move || keep_picture(bytes, &dir, &name)).await?;
    match made {
        Ok((url, w, hgt)) => {
            let view = if VIEWS.contains(&view.as_str()) { view } else { "front".into() };
            let line = if who.is_empty() { format!("uploaded a {view} picture for the trainer animations") } else { format!("uploaded a {view} picture of {who} for the trainer animations") };
            let now = crate::unix_now();
            with_db(&app, move |c| wild::log_admin(c, now, admin, &line)).await?;
            Ok(ok(json!({ "ok": true, "url": url, "w": w, "h": hgt })))
        }
        Err(e) => Ok(fail(StatusCode::BAD_REQUEST, &e)),
    }
}

/// Opens a picture safely (up to 48 megapixels), turns it the right way up and keeps it as a PNG, transparency and all.
fn keep_picture(bytes: Vec<u8>, dir: &std::path::Path, name: &str) -> Result<(String, u32, u32), String> {
    use image::{imageops::FilterType, DynamicImage, ImageDecoder, ImageFormat, ImageReader, Limits};
    let bad = || "That picture couldn't be read. Try a PNG, JPEG or WebP.".to_string();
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
    let img = if img.width().max(img.height()) > 1600 { img.resize(1600, 1600, FilterType::Lanczos3) } else { img };
    img.save_with_format(dir.join(name), ImageFormat::Png).map_err(|e| e.to_string())?;
    Ok((format!("/uploads/{name}"), img.width(), img.height()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn clean_keeps_only_what_the_page_makes() {
        let raw = r#"{"chars":{"ash":{"dials":{"bounce":500,"lean":-90,"nope":3},"shape":{"head":300,"feet":10,"tail":120},"note":"cap tilts","pics":{"front":{"url":"/uploads/anim-abc.png","w":800,"h":1200,"joints":{"head":[0.5,0.1],"bad":[1,1],"knL":[3,-5]},"tol":999,"faces":"up"},"top":{"url":"/uploads/anim-x.png"},"side":{"url":"/uploads/sitebg-1.jpg"}}},"bad id!":{}},"added":[{"id":"own-1","name":"","build":"giant"},{"id":"ash","name":"Fake"}],"dirs":6,"extras":["throw","fly","throw"],"start":"x"}"#;
        let a = serde_json::from_str::<Anim>(raw).unwrap().clean();
        let ash = &a.chars["ash"];
        assert_eq!(ash.dials["bounce"], 100);
        assert_eq!(ash.dials["lean"], -20);
        assert!(!ash.dials.contains_key("nope"));
        assert_eq!((ash.shape["head"], ash.shape["feet"]), (160, 60), "proportions kept within their ranges");
        assert!(!ash.shape.contains_key("tail"));
        assert_eq!(ash.pics.keys().collect::<Vec<_>>(), vec!["front"], "only front/back/side, only our own pictures");
        let f = &ash.pics["front"];
        assert_eq!(f.tol, 120);
        assert_eq!(f.faces, "right");
        assert!(f.joints.contains_key("head") && !f.joints.contains_key("bad"));
        assert_eq!(f.joints["knL"], [1.2, -0.2]);
        assert!(!a.chars.contains_key("bad id!"));
        assert_eq!(a.added.len(), 1);
        assert_eq!(a.added[0].name, "New Trainer");
        assert_eq!(a.added[0].build, "adult");
        assert_eq!(a.dirs, 4);
        assert_eq!(a.extras, vec!["throw".to_string()]);
        assert_eq!(a.start, "kai");
    }

    #[test]
    fn pictures_keep_their_transparency() {
        let dir = std::env::temp_dir().join(format!("anim-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let mut img = image::RgbaImage::new(40, 3000);
        img.put_pixel(5, 5, image::Rgba([255, 0, 0, 255]));
        let mut png = Vec::new();
        image::DynamicImage::ImageRgba8(img).write_to(&mut std::io::Cursor::new(&mut png), image::ImageFormat::Png).unwrap();
        let (url, w, h) = keep_picture(png, &dir, "anim-t.png").unwrap();
        assert_eq!(url, "/uploads/anim-t.png");
        assert_eq!(h, 1600, "longest side kept to 1600");
        assert!(w <= 22);
        let back = image::open(dir.join("anim-t.png")).unwrap().to_rgba8();
        assert_eq!(back.get_pixel(w - 1, h - 1)[3], 0, "transparent stays transparent");
        assert!(keep_picture(b"not a picture".to_vec(), &dir, "anim-u.png").is_err());
        let _ = std::fs::remove_dir_all(&dir);
    }
}
