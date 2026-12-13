//! Which phones the game starts on, and where it stopped when it didn't (the owner, 14 Dec 2026: "check that every single phone loads the game properly").
//! static/draft-safe.js tells it: `POST /arcade/draft-game/phone`. Only the kind of device is kept, never whose it is. `GET` gives the last ones back, newest first.
use crate::community::{client_ip, over_limit, same_site};
use crate::{with_db, App, Res};
use axum::{
    extract::State,
    http::{header, HeaderMap, StatusCode},
    response::IntoResponse,
    Json,
};
use marcuru_rs::blocks::{set_setting, setting};
use serde::{Deserialize, Serialize};

const KEY: &str = "draft_phones";
const KEPT: usize = 300;

/// What a device says: `k` start (it is in the lobby), battle (it has been in a battle a while), stopped (the browser closed the page, last time), cant (the 3D didn't start).
#[derive(Deserialize)]
pub struct Told {
    k: String,
    #[serde(default)]
    step: String,
    #[serde(default)]
    light: u8,
    #[serde(default)]
    secs: u32,
    #[serde(default)]
    size: String,
    #[serde(default)]
    v: String,
    #[serde(default)]
    why: String,
}

#[derive(Serialize, Deserialize, Clone, PartialEq, Debug)]
pub struct Line {
    at: i64,
    k: String,
    phone: String,
    step: String,
    light: u8,
    secs: u32,
    size: String,
    v: String,
    why: String,
}

/// "iPhone, Safari 18.6", "Android 14, SM-A155F, Chrome 130": the kind of device, out of what every browser sends.
fn kind(ua: &str) -> String {
    let after = |k: &str, stop: &[char]| ua.split_once(k).map(|(_, r)| r.split(stop).next().unwrap_or("").trim().to_string()).filter(|s| !s.is_empty());
    let browser = || {
        if let Some(v) = after("CriOS/", &['.', ' ']) {
            return format!("Chrome {v}");
        }
        if ua.contains("FBAN") || ua.contains("FBAV") {
            return "inside Facebook".into();
        }
        if let Some(v) = after("SamsungBrowser/", &['.', ' ']) {
            return format!("Samsung {v}");
        }
        if let Some(v) = after("Chrome/", &['.', ' ']) {
            return format!("Chrome {v}");
        }
        after("Version/", &[' ']).map_or_else(|| "another browser".into(), |v| format!("Safari {v}"))
    };
    let device = if ua.contains("iPhone") {
        "iPhone".to_string()
    } else if ua.contains("iPad") {
        "iPad".to_string()
    } else if let Some(a) = after("Android ", &[')']) {
        format!("Android {}", a.replace("; ", ", "))
    } else if ua.contains("Macintosh") {
        "Mac or iPad".to_string()
    } else if ua.contains("Windows") {
        "Windows".to_string()
    } else {
        "another device".to_string()
    };
    clean(&format!("{device}, {}", browser()), 80)
}

fn clean(s: &str, most: usize) -> String {
    s.chars().filter(|c| !c.is_control() && !matches!(c, '<' | '>' | '&' | '"')).take(most).collect()
}

fn add(all: &str, l: Line) -> String {
    let mut v: Vec<Line> = serde_json::from_str(all).unwrap_or_default();
    v.insert(0, l);
    v.truncate(KEPT);
    serde_json::to_string(&v).unwrap_or_default()
}

pub async fn tell(State(app): State<App>, h: HeaderMap, body: String) -> Res {
    let Ok(t) = serde_json::from_str::<Told>(&body) else { return Ok(StatusCode::BAD_REQUEST.into_response()) };
    if !same_site(&h) || !matches!(t.k.as_str(), "start" | "battle" | "stopped" | "cant") || over_limit(&app, format!("draftphone|{}", client_ip(&h)), 40) {
        return Ok(StatusCode::NO_CONTENT.into_response());
    }
    let ua = h.get(header::USER_AGENT).and_then(|v| v.to_str().ok()).unwrap_or("");
    let l = Line { at: now(), k: t.k, phone: kind(ua), step: clean(&t.step, 40), light: t.light.min(9), secs: t.secs.min(99_999), size: clean(&t.size, 24), v: clean(&t.v, 12), why: clean(&t.why, 160) };
    with_db(&app, move |c| {
        let old = setting(c, KEY)?.unwrap_or_default();
        set_setting(c, KEY, &add(&old, l))
    })
    .await?;
    Ok(StatusCode::NO_CONTENT.into_response())
}

pub async fn list(State(app): State<App>) -> Res {
    let all = with_db(&app, |c| setting(c, KEY)).await?.unwrap_or_default();
    let v: Vec<Line> = serde_json::from_str(&all).unwrap_or_default();
    Ok(([(header::CACHE_CONTROL, "no-store")], Json(v)).into_response())
}

fn now() -> i64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |d| d.as_secs() as i64)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_phone_is_named_by_its_kind_only() {
        assert_eq!(kind("Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.2 Mobile/15E148 Safari/604.1"), "iPhone, Safari 26.2");
        assert_eq!(kind("Mozilla/5.0 (Linux; Android 14; SM-A155F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36"), "Android 14, SM-A155F, Chrome 142");
        assert_eq!(kind("<script>"), "another device, another browser");
    }

    #[test]
    fn the_newest_come_first_and_the_oldest_go() {
        let l = |i: i64| Line { at: i, k: "start".into(), phone: String::new(), step: String::new(), light: 0, secs: 0, size: String::new(), v: String::new(), why: String::new() };
        let mut all = String::new();
        for i in 0..(KEPT as i64 + 5) {
            all = add(&all, l(i));
        }
        let v: Vec<Line> = serde_json::from_str(&all).unwrap();
        assert_eq!((v.len(), v[0].at, v[KEPT - 1].at), (KEPT, KEPT as i64 + 4, 5));
    }
}
