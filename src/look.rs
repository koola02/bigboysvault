//! The style guide: every piece of the site's look on one page (/admin/look), with the switches for the posts the
//! feed writes by itself. The site has one look; the older one, and the switch between the two, are gone.
use crate::{admin, with_db, App, Chrome, Res};
use askama::Template;
use axum::{
    extract::{Multipart, Query, State},
    http::{header, HeaderMap, StatusCode},
    response::{IntoResponse, Response},
    Json,
};
use marcuru_rs::db;

#[derive(Template)]
#[template(path = "look_guide.html")]
struct Guide {
    nav: Chrome,
    items: Vec<db::Product>,
    full: bool,
    /// Each kind of automatic post: (kind, what it is, on?).
    autos: Vec<(String, String, bool)>,
    /// (release 56) The site's look as saved, for the Site Look controls (JSON).
    look_json: String,
    /// The choices the controls offer (JSON): fonts, how a picture fits, shadows.
    choices_json: String,
}

/// GET /admin/look: every piece of the look on one page, with the automatic posts' switches. Staff only.
pub async fn guide(State(app): State<App>, h: HeaderMap) -> Res {
    let power = admin::power(&app, &h);
    if power == admin::Power::Nothing {
        return Ok((StatusCode::NOT_FOUND, "Not found").into_response());
    }
    let (mut nav, items, autos, look) = with_db(&app, |c| {
        let nav = crate::chrome(c)?;
        let q = db::Query { in_stock: true, ..Default::default() };
        let (items, _) = db::list(c, &q)?;
        let off = marcuru_rs::social::auto_off(c)?;
        let autos = marcuru_rs::social::AUTO.iter().map(|(k, label)| (k.to_string(), label.to_string(), !off.iter().any(|o| o == k))).collect::<Vec<_>>();
        Ok((nav, items.into_iter().take(8).collect::<Vec<_>>(), autos, saved(c)))
    })
    .await?;
    nav.seo.title = format!("The Look · {}", nav.brand);
    let look_json = serde_json::to_string(&look).unwrap_or_else(|_| "{}".into());
    let t = Guide {
        nav, items, full: matches!(power, admin::Power::Admin(_)), autos, look_json,
        choices_json: serde_json::json!({ "fonts": FONTS.iter().map(|(k, n, _)| [*k, *n]).collect::<Vec<_>>(), "fits": FITS, "shadows": SHADOWS }).to_string(),
    };
    Ok(crate::community::html(crate::community::render(t)?))
}

// ---------- the site's own look, chosen here (release 56) ----------
// The owner, 28 Nov 2026: "In Admin > the look add an option for us to change the background color and/or upload a site
// background ... a separate option for panels background colors, layout, buttons color, panels design (round, etc) and
// text font colors and size. Separate option for header and footer background color, text font color size. And other
// options that could help me make changes easily". Every choice is kept in the settings ("site_look", JSON); empty means
// the site's own design. `css` turns it into a small stylesheet every page carries after fb.css.

/// The site's look as a full admin chose it. Colours are "#rrggbb" (empty: the design's own); numbers are None for the design's own.
#[derive(Clone, Debug, Default, serde::Serialize, serde::Deserialize, PartialEq)]
#[serde(default)]
pub struct SiteLook {
    // the page
    pub page_bg: String,
    pub page_img: String,
    pub page_img_m: String,
    /// "cover" (fill the screen), "contain" (whole picture), "tile" (repeat), "top" (as it is, at the top)
    pub page_fit: String,
    pub page_fixed: bool,
    /// 0-90: the page colour laid over the photo, so words stay readable
    pub page_dim: Option<i64>,
    pub art_off: bool,
    /// 0-300 (%): the artwork's strength (100 is the design's)
    pub art_strength: Option<i64>,
    pub art_color: String,
    // the panels (boxes)
    pub panel_bg: String,
    /// 30-100 (%)
    pub panel_opacity: Option<i64>,
    pub panel_border: String,
    /// 0-32 (px)
    pub panel_radius: Option<i64>,
    /// "none", "soft", "strong"
    pub panel_shadow: String,
    pub panel_text: String,
    pub panel_muted: String,
    // buttons
    pub btn_bg: String,
    pub btn_text: String,
    pub btn_radius: Option<i64>,
    // words
    pub text: String,
    pub muted: String,
    pub link: String,
    pub accent: String,
    pub font: String,
    pub display: String,
    /// 80-130 (%): every word on the site
    pub size: Option<i64>,
    // the header
    pub hd_bg: String,
    pub hd_text: String,
    /// 12-22 (px)
    pub hd_size: Option<i64>,
    // the footer and the phone's bottom bar
    pub ft_bg: String,
    pub ft_text: String,
    pub ft_size: Option<i64>,
    pub bt_bg: String,
    pub bt_text: String,
    // layout
    /// 900-1800 (px): how wide the page's content may grow
    pub width: Option<i64>,
    /// 0-40 (px): the space between boxes
    pub gap: Option<i64>,
}

/// The fonts a look can use: (key, name shown, CSS font stack). Fonts the phone or computer already has, nothing to download.
pub const FONTS: [(&str, &str, &str); 9] = [
    ("", "The Site's Own", ""),
    ("sans", "Clean Sans", "system-ui, -apple-system, \"Segoe UI\", Roboto, Arial, sans-serif"),
    ("rounded", "Rounded", "ui-rounded, \"SF Pro Rounded\", \"Arial Rounded MT Bold\", \"Segoe UI\", system-ui, sans-serif"),
    ("serif", "Classic Serif", "Georgia, \"Times New Roman\", serif"),
    ("slab", "Slab", "Rockwell, \"Roboto Slab\", \"Courier New\", Georgia, serif"),
    ("verdana", "Wide Sans", "Verdana, Geneva, sans-serif"),
    ("trebuchet", "Humanist", "\"Trebuchet MS\", \"Segoe UI\", sans-serif"),
    ("mono", "Typewriter", "ui-monospace, \"SF Mono\", Consolas, \"Courier New\", monospace"),
    ("display", "Bold Display", "\"Anybody\", \"Arial Black\", \"Helvetica Neue\", Arial, sans-serif"),
];
pub const FITS: [(&str, &str); 4] = [("cover", "Fill The Screen"), ("contain", "Whole Picture"), ("tile", "Repeat"), ("top", "As It Is, At The Top")];
pub const SHADOWS: [(&str, &str); 4] = [("", "The Site's Own"), ("none", "None"), ("soft", "Soft"), ("strong", "Strong")];

fn hex(s: &str) -> String {
    let t = s.trim().to_ascii_lowercase();
    let ok = t.len() == 7 && t.starts_with('#') && t[1..].chars().all(|c| c.is_ascii_hexdigit());
    if ok { t } else { String::new() }
}
fn upload(s: &str) -> String {
    let t = s.trim();
    let ok = t.starts_with("/uploads/") && t.len() < 200 && t[9..].chars().all(|c| c.is_ascii_alphanumeric() || "._-".contains(c));
    if ok { t.to_string() } else { String::new() }
}
fn rgb(h: &str) -> (u8, u8, u8) {
    let p = |i: usize| u8::from_str_radix(&h[i..i + 2], 16).unwrap_or(0);
    (p(1), p(3), p(5))
}
/// A colour moved toward white by `t` (0-1).
fn lift(h: &str, t: f64) -> (u8, u8, u8) {
    let (r, g, b) = rgb(h);
    let m = |v: u8| (f64::from(v) + (255.0 - f64::from(v)) * t).round() as u8;
    (m(r), m(g), m(b))
}

impl SiteLook {
    /// Only what can be trusted goes into a stylesheet: colours as #rrggbb, pictures from this site's uploads, choices
    /// from their lists, numbers within their ranges.
    pub fn clean(mut self) -> Self {
        for c in [&mut self.page_bg, &mut self.art_color, &mut self.panel_bg, &mut self.panel_border, &mut self.panel_text, &mut self.panel_muted, &mut self.btn_bg, &mut self.btn_text, &mut self.text, &mut self.muted, &mut self.link, &mut self.accent, &mut self.hd_bg, &mut self.hd_text, &mut self.ft_bg, &mut self.ft_text, &mut self.bt_bg, &mut self.bt_text] {
            *c = hex(c);
        }
        self.page_img = upload(&self.page_img);
        self.page_img_m = upload(&self.page_img_m);
        if self.page_img.is_empty() {
            self.page_img_m.clear();
        }
        if !FITS.iter().any(|(k, _)| *k == self.page_fit) {
            self.page_fit = "cover".into();
        }
        if !SHADOWS.iter().any(|(k, _)| *k == self.panel_shadow) {
            self.panel_shadow.clear();
        }
        for f in [&mut self.font, &mut self.display] {
            if !FONTS.iter().any(|(k, _, _)| *k == f.as_str()) {
                f.clear();
            }
        }
        let clamp = |v: &mut Option<i64>, lo: i64, hi: i64| *v = v.map(|x| x.clamp(lo, hi));
        clamp(&mut self.page_dim, 0, 90);
        clamp(&mut self.art_strength, 0, 300);
        clamp(&mut self.panel_opacity, 30, 100);
        clamp(&mut self.panel_radius, 0, 32);
        clamp(&mut self.btn_radius, 0, 32);
        clamp(&mut self.size, 80, 130);
        clamp(&mut self.hd_size, 12, 22);
        clamp(&mut self.ft_size, 10, 20);
        clamp(&mut self.width, 900, 1800);
        clamp(&mut self.gap, 0, 40);
        self
    }

    /// The look as a stylesheet (empty when nothing is chosen). It only sets what was chosen.
    pub fn css(&self) -> String {
        let mut root: Vec<String> = vec![];
        let mut out = String::new();
        let font = |k: &str| FONTS.iter().find(|(x, _, _)| *x == k).map(|(_, _, s)| *s).unwrap_or("");
        // words
        if !self.text.is_empty() { root.push(format!("--lk-text:{}", self.text)); }
        if !self.muted.is_empty() { root.push(format!("--lk-muted:{}", self.muted)); }
        if !self.link.is_empty() {
            let (r, g, b) = rgb(&self.link);
            let (hr, hg, hb) = lift(&self.link, 0.35);
            root.push(format!("--lk-link:{};--lk-link-hi:rgb({hr},{hg},{hb});--lk-acc-rgb:{r},{g},{b}", self.link));
        }
        if !self.accent.is_empty() {
            let (hr, hg, hb) = lift(&self.accent, 0.12);
            root.push(format!("--lk-acc:{};--lk-acc-hi:rgb({hr},{hg},{hb})", self.accent));
        }
        if !self.font.is_empty() { root.push(format!("--lk-font:{}", font(&self.font))); }
        if !self.display.is_empty() { root.push(format!("--lk-display:{}", font(&self.display))); }
        // panels
        if !self.panel_bg.is_empty() || self.panel_opacity.is_some() {
            let base = if self.panel_bg.is_empty() { "#151f3a".to_string() } else { self.panel_bg.clone() };
            let o = self.panel_opacity.unwrap_or(86) as f64 / 100.0;
            let (r, g, b) = rgb(&base);
            let (r2, g2, b2) = lift(&base, 0.12);
            let (r3, g3, b3) = lift(&base, 0.2);
            root.push(format!("--pnl-bg:rgba({r},{g},{b},{o:.2});--pnl-bg2:rgba({r2},{g2},{b2},{o:.2});--pnl-bg3:rgba({r3},{g3},{b3},{o:.2})"));
        }
        if !self.panel_border.is_empty() { root.push(format!("--pnl-ring:{}", self.panel_border)); }
        if let Some(r) = self.panel_radius { root.push(format!("--lk-r:{r}px;--lk-r-lg:{}px", (r as f64 * 1.5).round() as i64)); }
        match self.panel_shadow.as_str() {
            "none" => root.push("--lk-shadow:none".into()),
            "strong" => root.push("--lk-shadow:0 2px 4px rgba(0,0,0,.32),0 16px 40px rgba(0,0,0,.38)".into()),
            "soft" => root.push("--lk-shadow:0 1px 2px rgba(15,22,42,.16),0 6px 18px rgba(15,22,42,.12)".into()),
            _ => {}
        }
        if !self.panel_text.is_empty() { root.push(format!("--pnl-text:{}", self.panel_text)); }
        if !self.panel_muted.is_empty() { root.push(format!("--pnl-muted:{}", self.panel_muted)); }
        // buttons
        if !self.btn_bg.is_empty() { root.push(format!("--btn-bg:{}", self.btn_bg)); }
        if !self.btn_text.is_empty() { root.push(format!("--btn-text:{}", self.btn_text)); }
        if let Some(r) = self.btn_radius { root.push(format!("--btn-r:{r}px")); }
        // layout
        if let Some(g) = self.gap { root.push(format!("--lk-gap:{g}px")); }
        if let Some(w) = self.width {
            root.push(format!("--feed:{}px", w - 32));
            out.push_str(&format!("body:not([data-layout=\"wide\"]) main:not(#_a){{max-width:{w}px}}"));
        }
        if !root.is_empty() {
            out.insert_str(0, &format!(":root{{{}}}", root.join(";")));
        }
        if let Some(s) = self.size { out.push_str(&format!("html:not(#_a){{font-size:{s}%}}")); }
        // the page: its colour, a photo, the artwork
        let page_set = !self.page_bg.is_empty() || !self.page_img.is_empty() || self.art_off || self.art_strength.is_some() || !self.art_color.is_empty();
        if page_set {
            let bg = if self.page_bg.is_empty() { "#0e1630".to_string() } else { self.page_bg.clone() };
            let (r, g, b) = rgb(&bg);
            let (tr, tg, tb) = lift(&bg, 0.06);
            let art = |w: &str| -> String {
                if self.art_off {
                    return String::new();
                }
                let plain = self.art_strength.is_none_or(|s| s == 100) && self.art_color.is_empty();
                let url = if plain { format!("/static/img/bg/art-{w}.svg?v=1") } else { format!("/look/art.svg?w={w}&s={}&c={}", self.art_strength.unwrap_or(100), self.art_color.trim_start_matches('#')) };
                if w == "wide" { format!("url(\"{url}\") center top / max(1600px, 100%) auto repeat-y,") } else { format!("url(\"{url}\") center top / 100% auto repeat-y,") }
            };
            let photo = |src: &str| -> String {
                if src.is_empty() {
                    return String::new();
                }
                let dim = self.page_dim.unwrap_or(0);
                let veil = if dim > 0 { format!("linear-gradient(rgba({r},{g},{b},{:.2}),rgba({r},{g},{b},{:.2})),", dim as f64 / 100.0, dim as f64 / 100.0) } else { String::new() };
                let fixed = if self.page_fixed { " fixed" } else { "" };
                let how = match self.page_fit.as_str() {
                    "contain" => "center top / contain no-repeat",
                    "tile" => "left top / auto repeat",
                    "top" => "center top / auto no-repeat",
                    _ => "center / cover no-repeat",
                };
                format!("{veil}url(\"{src}\") {how}{fixed},")
            };
            let glow = |h: i64| if self.page_img.is_empty() { format!("linear-gradient(180deg, rgb({tr},{tg},{tb}) 0, {bg} {h}px) top / 100% {h}px no-repeat,") } else { String::new() };
            let mobile = if self.page_img_m.is_empty() { self.page_img.clone() } else { self.page_img_m.clone() };
            out.push_str(&format!("html:not(#_a){{background:{bg}}}body:not(#_a):not(#_b){{background:{}{}{}{bg}}}", art("wide"), photo(&self.page_img), glow(520)));
            out.push_str(&format!("@media (max-width:699px){{body:not(#_a):not(#_b){{background:{}{}{}{bg}}}}}", art("narrow"), photo(&mobile), glow(420)));
        }
        // the header
        let hd = ".hd:not(#_a):not(#_b):not(#_c)";
        if !self.hd_bg.is_empty() { out.push_str(&format!("{hd}{{background:{}}}", self.hd_bg)); }
        if !self.hd_text.is_empty() {
            out.push_str(&format!("{hd},.hd *:not(#_a):not(#_b):not(#_c){{--text:{t};--muted:color-mix(in srgb,{t} 78%,transparent);--faint:color-mix(in srgb,{t} 62%,transparent)}}{hd}{{color:{t}}}", t = self.hd_text));
        }
        if let Some(s) = self.hd_size { out.push_str(&format!(".hd :is(.hd-tabs a,.hd-name,.hd-brand b,.hd-search input,.hd-search span):not(#_a):not(#_b):not(#_c){{font-size:{s}px}}")); }
        // the footer and the bottom bar
        let ft = ".fb-foot:not(#_a):not(#_b):not(#_c)";
        if !self.ft_bg.is_empty() { out.push_str(&format!("{ft}{{background:{}}}", self.ft_bg)); }
        if !self.ft_text.is_empty() { out.push_str(&format!("{ft},.fb-foot *:not(#_a):not(#_b):not(#_c){{color:{}}}", self.ft_text)); }
        if let Some(s) = self.ft_size { out.push_str(&format!("{ft},.fb-foot *:not(#_a):not(#_b):not(#_c){{font-size:{s}px}}")); }
        if !self.bt_bg.is_empty() { out.push_str(&format!(".bt:not(#_a):not(#_b):not(#_c){{background:{}}}", self.bt_bg)); }
        if !self.bt_text.is_empty() { out.push_str(&format!(".bt > :not([aria-current]):not(#_a):not(#_b):not(#_c){{color:{}}}", self.bt_text)); }
        out
    }
}

/// The look saved in the settings (the design's own when none).
pub fn saved(c: &rusqlite::Connection) -> SiteLook {
    marcuru_rs::blocks::setting(c, "site_look").ok().flatten().and_then(|s| serde_json::from_str::<SiteLook>(&s).ok()).map(SiteLook::clean).unwrap_or_default()
}

/// The stylesheet every page carries, kept between changes (the settings are read once per change, not once per page).
static KEPT: std::sync::RwLock<Option<String>> = std::sync::RwLock::new(None);

pub fn page_css(c: &rusqlite::Connection) -> String {
    if let Some(css) = KEPT.read().ok().and_then(|k| k.clone()) {
        return css;
    }
    let css = saved(c).css();
    if let Ok(mut k) = KEPT.write() {
        *k = Some(css.clone());
    }
    css
}

/// After a change: the next page builds the stylesheet again.
fn forget_css() {
    if let Ok(mut k) = KEPT.write() {
        *k = None;
    }
}

#[derive(serde::Deserialize)]
pub struct LookSave {
    look: SiteLook,
    /// Only show what it would look like (nothing is saved).
    #[serde(default)]
    preview: bool,
}

async fn full_admin(app: &App, h: &HeaderMap) -> Option<Response> {
    if !crate::community::same_site(h) {
        return Some(crate::community::fail(StatusCode::FORBIDDEN, "That request didn't come from this site."));
    }
    if !matches!(admin::power(app, h), admin::Power::Admin(_)) {
        return Some(crate::community::fail(StatusCode::FORBIDDEN, "Only a full admin can change the site's look."));
    }
    None
}

/// POST /admin/look/site: the look, to try (`preview`) or to keep. Answers with its stylesheet.
pub async fn site_save(State(app): State<App>, h: HeaderMap, Json(req): Json<LookSave>) -> Res {
    if let Some(r) = full_admin(&app, &h).await {
        return Ok(r);
    }
    let look = req.look.clean();
    let css = look.css();
    if !req.preview {
        let json = serde_json::to_string(&look).unwrap_or_default();
        with_db(&app, move |c| marcuru_rs::blocks::set_setting(c, "site_look", &json)).await?;
        forget_css();
        // every kept page (the visitors' copy of the feed and the rest) carries the old look: they're made again
        app.forget();
    }
    Ok(crate::community::ok(serde_json::json!({ "ok": true, "css": css, "look": look })))
}

/// POST /admin/look/background (a "photo" form field): a background picture for the whole site, kept sharp: up to
/// 3840 pixels on its longest side for computers and 1600 for phones, both good-quality JPEGs.
pub async fn background(State(app): State<App>, h: HeaderMap, mut mp: Multipart) -> Res {
    if let Some(r) = full_admin(&app, &h).await {
        return Ok(r);
    }
    let mut bytes = None;
    while let Some(f) = mp.next_field().await.map_err(|_| (StatusCode::BAD_REQUEST, "That picture didn't upload.".to_string()))? {
        if f.name() == Some("photo") {
            bytes = Some(f.bytes().await.map_err(|_| (StatusCode::BAD_REQUEST, "That picture didn't upload. It may be too big (40 MB at most).".to_string()))?.to_vec());
        }
    }
    let Some(bytes) = bytes.filter(|b| !b.is_empty()) else { return Ok(crate::community::fail(StatusCode::BAD_REQUEST, "Choose a picture first.")) };
    let dir = std::path::PathBuf::from(&*app.uploads);
    let stem = format!("sitebg-{}", marcuru_rs::members::temp_password());
    let made = crate::community::gated(move || big_background(bytes, dir, stem)).await?;
    match made {
        Ok((big, small, w, hgt)) => Ok(crate::community::ok(serde_json::json!({ "ok": true, "img": big, "img_m": small, "w": w, "h": hgt }))),
        Err(e) => Ok(crate::community::fail(StatusCode::BAD_REQUEST, &e)),
    }
}

/// Opens a big picture safely (up to 48 megapixels), turns it the right way up, and keeps a 3840 and a 1600 copy.
pub(crate) fn big_background(bytes: Vec<u8>, dir: std::path::PathBuf, stem: String) -> Result<(String, String, u32, u32), String> {
    use image::{codecs::jpeg::JpegEncoder, imageops::FilterType, DynamicImage, ImageDecoder, ImageReader, Limits};
    let mut reader = ImageReader::new(std::io::Cursor::new(bytes)).with_guessed_format().map_err(|_| "That picture couldn't be read. Try a JPEG, PNG or WebP.".to_string())?;
    let mut limits = Limits::default();
    limits.max_image_width = Some(16_000);
    limits.max_image_height = Some(16_000);
    limits.max_alloc = Some(260 * 1024 * 1024);
    reader.limits(limits);
    let mut dec = reader.into_decoder().map_err(|_| "That picture couldn't be read. Try a JPEG, PNG or WebP.".to_string())?;
    let (w, h) = dec.dimensions();
    if u64::from(w) * u64::from(h) > 48_000_000 {
        return Err("That picture is bigger than the server can open (48 megapixels at most). Please use a smaller one.".into());
    }
    let orient = dec.orientation().ok();
    let mut img = DynamicImage::from_decoder(dec).map_err(|_| "That picture couldn't be read. Try a JPEG, PNG or WebP.".to_string())?;
    if let Some(o) = orient {
        img.apply_orientation(o);
    }
    let img = DynamicImage::ImageRgb8(img.to_rgb8());
    let save = |side: u32, q: u8, name: &str| -> Result<String, String> {
        let pic = if img.width().max(img.height()) > side { img.resize(side, side, FilterType::Lanczos3) } else { img.clone() };
        let path = dir.join(name);
        let file = std::fs::File::create(&path).map_err(|e| e.to_string())?;
        let mut out = std::io::BufWriter::new(file);
        pic.write_with_encoder(JpegEncoder::new_with_quality(&mut out, q)).map_err(|e| e.to_string())?;
        Ok(format!("/uploads/{name}"))
    };
    let big = save(3840, 90, &format!("{stem}.jpg"))?;
    let small = save(1600, 85, &format!("{stem}-m.jpg"))?;
    Ok((big, small, img.width(), img.height()))
}

#[derive(serde::Deserialize)]
pub struct ArtQs {
    w: Option<String>,
    /// strength, 0-300 (%)
    s: Option<i64>,
    /// a colour for every line, "rrggbb"
    c: Option<String>,
}

const ART_WIDE: &str = include_str!("../static/img/bg/art-wide.svg");
const ART_NARROW: &str = include_str!("../static/img/bg/art-narrow.svg");

/// GET /look/art.svg?w=wide|narrow&s=150&c=ffd166: the background artwork, stronger or fainter, in one colour if asked.
pub async fn art(Query(q): Query<ArtQs>) -> Response {
    let src = if q.w.as_deref() == Some("narrow") { ART_NARROW } else { ART_WIDE };
    let k = q.s.unwrap_or(100).clamp(0, 300) as f64 / 100.0;
    let colour = q.c.as_deref().map(|c| hex(&format!("#{c}"))).unwrap_or_default();
    let mut out = String::with_capacity(src.len());
    let mut rest = src;
    while let Some(i) = rest.find("opacity=\"") {
        out.push_str(&rest[..i + 9]);
        rest = &rest[i + 9..];
        let end = rest.find('"').unwrap_or(0);
        let v: f64 = rest[..end].parse().unwrap_or(0.1);
        out.push_str(&format!("{:.3}", (v * k).min(1.0)));
        rest = &rest[end..];
    }
    out.push_str(rest);
    if !colour.is_empty() {
        for c in ["#7f9fd4", "#9d8fd6", "#c3cad9", "#a9c4f5"] {
            out = out.replace(c, &colour);
        }
    }
    ([(header::CONTENT_TYPE, "image/svg+xml"), (header::CACHE_CONTROL, "public, max-age=31536000, immutable")], out).into_response()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// (release 56) Only safe values reach the stylesheet, and nothing chosen means no stylesheet at all.
    #[test]
    fn site_look_keeps_only_safe_values() {
        assert_eq!(SiteLook::default().clean().css(), "");
        let bad = SiteLook {
            page_bg: "red;}body{display:none".into(),
            page_img: "/uploads/x.jpg\");}".into(),
            font: "comic".into(),
            panel_radius: Some(999),
            size: Some(10),
            ..Default::default()
        }
        .clean();
        assert!(bad.page_bg.is_empty() && bad.page_img.is_empty() && bad.font.is_empty());
        assert_eq!((bad.panel_radius, bad.size), (Some(32), Some(80)));
        let css = bad.css();
        assert!(!css.contains("display:none") && css.contains("--lk-r:32px") && css.contains("font-size:80%"), "{css}");
        let good = SiteLook { page_bg: "#2A1440".into(), page_img: "/uploads/sitebg-ab.jpg".into(), page_img_m: "/uploads/sitebg-ab-m.jpg".into(), page_dim: Some(40), art_strength: Some(150), btn_bg: "#e0533d".into(), hd_bg: "#3b0d2e".into(), ..Default::default() }.clean();
        let css = good.css();
        assert!(css.contains("#2a1440") && css.contains("url(\"/uploads/sitebg-ab.jpg\")") && css.contains("url(\"/uploads/sitebg-ab-m.jpg\")"), "{css}");
        assert!(css.contains("/look/art.svg?w=wide&s=150") && css.contains("rgba(42,20,64,0.40)") && css.contains("--btn-bg:#e0533d") && css.contains(".hd:not(#_a):not(#_b):not(#_c){background:#3b0d2e}"), "{css}");
        assert!(!css.contains('<'));
    }
}
