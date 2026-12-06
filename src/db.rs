//! SQLite storage. WAL + mmap keeps reads cheap; writers (the importer) never block readers.
use rusqlite::{params_from_iter, types::Value, Connection, OptionalExtension, Row};

pub const PAGE_SIZE: usize = 48;

/// A binder's leather colour, one of six, worked out from its handle so it never changes.
pub fn tone(handle: &str) -> u8 {
    (handle.bytes().fold(7u32, |h, b| h.wrapping_mul(31).wrapping_add(u32::from(b))) % 6) as u8
}

/// The conditions offered wherever the owner picks one.
pub const CONDITIONS: [&str; 15] = ["Near Mint", "LP-NM", "Lightly Played", "MP-LP", "Moderately Played", "HP-MP", "Heavily Played", "Damaged-HP", "Damaged", "Sealed", "PSA 10", "PSA 9", "CGC 10", "CGC 9.5", "BGS 9.5"];

#[derive(Clone, Debug)]
pub struct Product {
    pub id: i64,
    pub handle: String,
    pub title: String,
    pub body: String,
    pub tags: String,
    pub variant: String,
    pub price: f64,
    pub compare_at: Option<f64>,
    pub available: bool,
    pub image: String,
    pub image_w: i64,
    pub image_h: i64,
    pub card_no: String,
    pub card_set: String,
    pub api_id: String,
    pub finish: String,
    pub price_updated: String,
    pub price_src: String,
    /// "Illustration rare", "Full Art"... from the card catalogue.
    pub rarity: String,
    /// Today's Near Mint market price for this card's finish, in pesos (0 = not looked up yet). The SRP is worked out from it.
    pub market_php: f64,
    /// Copies of this same card (same card, same condition/grade) — lists show one tile with "×2".
    pub qty: i64,
    /// Every copy's id, comma-separated (lists only), so admin actions can act on all copies.
    pub copy_ids: String,
}

#[derive(Clone, Debug)]
pub struct Collection {
    pub handle: String,
    pub title: String,
    /// Cover: the owner's choice, or else the most valuable card's photo.
    pub image: String,
    pub count: i64,
    /// Shown in the Binders section of the home page.
    pub on_home: bool,
    /// The owner picked this cover (an upload or a card); false = automatic.
    pub custom_cover: bool,
    /// Shown in the site's top menu, at `menu_pos` (its own order, separate from the home page).
    pub in_menu: bool,
    pub menu_pos: i64,
    /// What's in it, in the owner's words: shown on its page.
    pub description: String,
    /// Who can see it: "Public" (everyone), "Unlisted" (only people with its link) or "Private" (the vault's staff).
    pub visibility: String,
    /// Its background colour ("#1e2a44"), or empty for the usual.
    pub color: String,
}

impl Product {
    pub fn price_text(&self) -> String {
        peso(self.price)
    }
    pub fn compare_text(&self) -> String {
        self.compare_at.map(peso).unwrap_or_default()
    }
    pub fn on_sale(&self) -> bool {
        self.compare_at.map_or(false, |c| c > self.price)
    }
    pub fn has_image(&self) -> bool {
        !self.image.is_empty()
    }
    /// Responsive Shopify CDN image URL at a given pixel width.
    pub fn img(&self, w: u32) -> String {
        cdn(&self.image, w)
    }
    /// The condition the SRP is for: what's written, or Near Mint when nothing is.
    fn srp_condition(&self) -> &str {
        let v = self.variant.trim();
        if v.is_empty() { "Near Mint" } else { v }
    }
    /// The suggested retail price in pesos for this card's condition, from today's Near Mint market price.
    /// None for graded and sealed cards, unknown conditions, and cards with no market price yet.
    pub fn srp(&self) -> Option<f64> {
        crate::pricing::suggest(self.market_php, self.srp_condition())
    }
    /// One line for the owner: "SRP ₱8 · Lightly Played (80% of Near Mint ₱10)", or "SRP ₱10 · Near Mint". Only a guide: the owner sets the price.
    pub fn srp_line(&self) -> String {
        if self.api_id.is_empty() {
            return String::new();
        }
        if self.market_php <= 0.0 {
            return "SRP: no market price yet".into();
        }
        let nm = peso(self.market_php);
        let cond = self.srp_condition();
        if crate::pricing::is_graded(cond) {
            return format!("Graded: set your own price. Ungraded Near Mint is {nm}");
        }
        if crate::pricing::is_sealed(cond) {
            return format!("Sealed: set your own price. Near Mint single is {nm}");
        }
        match (self.srp(), crate::pricing::factor(cond), crate::pricing::read_condition(cond)) {
            (Some(srp), Some(share), Some(std)) if (share * 100.0).round() as i64 == 100 => format!("SRP {} · {std}", peso(srp)),
            (Some(srp), Some(share), Some(std)) => format!("SRP {} · {std} ({}% of Near Mint {nm})", peso(srp), (share * 100.0).round() as i64),
            _ => format!("SRP: condition not known. Near Mint is {nm}"),
        }
    }
    pub fn srcset(&self) -> String {
        [240u32, 360, 540, 800]
            .iter()
            .map(|w| format!("{} {}w", self.img(*w), w))
            .collect::<Vec<_>>()
            .join(", ")
    }
    /// "PSA 10" / "CGC 9.5" parsed from the grade field or the title; None for raw cards.
    pub fn grade(&self) -> Option<String> {
        for src in [&self.variant, &self.title] {
            let up = src.trim().to_uppercase();
            for co in ["PSA", "CGC", "BGS", "SGC", "ACE"] {
                if let Some(rest) = up.strip_prefix(co) {
                    let num: String = rest.trim_start().chars().take_while(|c| c.is_ascii_digit() || *c == '.').collect();
                    let num = num.trim_end_matches(".0").trim_end_matches('.');
                    if !num.is_empty() {
                        return Some(format!("{co} {num}"));
                    }
                }
            }
        }
        None
    }
    /// Plain-text notes: strips any HTML from imported descriptions so templates can always escape.
    pub fn notes(&self) -> String {
        let mut out = String::new();
        let mut in_tag = false;
        let mut tag = String::new();
        for ch in self.body.chars() {
            match ch {
                '<' => { in_tag = true; tag.clear(); }
                '>' if in_tag => {
                    in_tag = false;
                    let t = tag.to_lowercase();
                    if t.starts_with("br") || t.starts_with("/p") || t.starts_with("/li") || t.starts_with("/div") { out.push('\n'); }
                }
                _ if in_tag => tag.push(ch),
                _ => out.push(ch),
            }
        }
        out.replace("&amp;", "&").replace("&nbsp;", " ").replace("&#39;", "'").replace("&quot;", "\"")
            .replace("&lt;", "<").replace("&gt;", ">").trim().to_string()
    }
    /// The language this card's text is written in: "en", "ja" or "zh".
    pub fn lang(&self) -> &'static str {
        crate::translate::language_of(&self.title, &self.api_id, &self.tags)
    }
    /// The name without the set on the end. The set has its own line on every tile.
    pub fn short_title(&self) -> String {
        vault_search::title_and_set(&self.title, &self.card_set).0
    }
    pub fn set_text(&self) -> String {
        vault_search::title_and_set(&self.title, &self.card_set).1
    }
    /// The finish, unless it's a plain one that isn't worth repeating on every card.
    pub fn finish_shown(&self) -> String {
        let f = self.finish.trim();
        if f.is_empty() || f.eq_ignore_ascii_case("normal") || f == "market" { String::new() } else { crate::market::label(f) }
    }
    /// Choices for a condition dropdown as (value, words, selected). A condition outside the usual list stays available, so nothing is lost by opening it.
    pub fn condition_choices(&self) -> Vec<(String, String, bool)> {
        let now = self.variant.trim();
        let mut out = vec![];
        if now.is_empty() {
            out.push((String::new(), "Pick A Condition".to_string(), true));
        } else if !CONDITIONS.contains(&now) {
            out.push((now.to_string(), crate::translate::variant(now, "en"), true));
        }
        out.extend(CONDITIONS.iter().map(|c| (c.to_string(), c.to_string(), *c == now)));
        out
    }
    /// "Near Mint · Holofoil". A plain finish isn't worth repeating on every card.
    pub fn condition_text(&self) -> String {
        let cond = crate::translate::variant(&self.variant, "en");
        let finish = self.finish_shown();
        match (cond.is_empty(), finish.is_empty()) {
            (false, false) => format!("{cond} · {finish}"),
            (false, true) => cond,
            _ => finish,
        }
    }
    /// Older imports keep condition, finish and rarity on one line. This is the part at `i`, when there is more than one.
    fn variant_part(&self, i: usize) -> String {
        let parts: Vec<&str> = self.variant.split('/').map(str::trim).collect();
        if parts.len() < 2 && i > 0 { return String::new(); }
        parts.get(i).copied().unwrap_or_default().to_string()
    }
    /// The condition alone, for the Condition plate.
    pub fn plate_condition(&self) -> String {
        words_from_slug(&crate::translate::variant(&self.variant_part(0), "en"))
    }
    /// The finish alone, for the Finish plate.
    pub fn plate_finish(&self) -> String {
        let set = self.finish_text();
        if !set.is_empty() { return set; }
        match self.variant_part(1).to_lowercase().as_str() {
            "" => String::new(),
            "reverse-holofoil" | "reverse-holo" => crate::market::label("reverseHolofoil"),
            f => words_from_slug(&crate::market::label(f)),
        }
    }
    /// The rarity alone, for the Rarity plate.
    pub fn plate_rarity(&self) -> String {
        let set = self.rarity_text();
        if !set.is_empty() { set } else { words_from_slug(&self.variant_part(2)) }
    }
    /// The notes as shown on a card. Imported cards carry a stock block repeating the facts on the plates, so that block isn't shown again. Words the owner wrote always are.
    pub fn notes_shown(&self) -> String {
        let all = self.notes();
        let stock = all.lines().any(|l| l.trim().starts_with("Pick your condition from the options") || (l.contains(" from the Pokémon TCG ") && l.contains("(card ")));
        let repeats = |l: &str| {
            let t = l.trim();
            t.starts_with("Pick your condition from the options") || (t.contains(" from the Pokémon TCG ") && t.contains("(card "))
                || ["Set:", "Card number:", "Rarity:", "Finish:", "Language:"].iter().any(|k| t.starts_with(k))
        };
        all.lines().map(str::trim).filter(|l| !l.is_empty() && !(stock && repeats(l))).collect::<Vec<_>>().join("\n")
    }
    /// The owner's own tags, the ones worth showing on the card.
    pub fn shown_tags(&self) -> Vec<String> {
        self.tag_list().into_iter().filter(|t| tag_for_people(t)).collect()
    }
    /// The notes on one line for a tile. Empty when there are none.
    pub fn note_line(&self) -> String {
        let all = self.notes_shown();
        let one = all.lines().map(str::trim).filter(|l| !l.is_empty()).collect::<Vec<_>>().join(" · ");
        let mut out: String = one.chars().take(160).collect();
        if one.chars().count() > 160 {
            out.push('…');
        }
        out
    }
    /// The pill on a tile.
    pub fn tile_cond(&self) -> String {
        vault_search::tile_condition(&self.condition_text())
    }
    pub fn cond_class(&self) -> &'static str {
        vault_search::cond_class(&self.condition_text())
    }
    pub fn foil_class(&self) -> &'static str {
        vault_search::foil_class(&format!("{} {} {}", self.title, self.condition_text(), self.rarity))
    }
    /// The set's symbol.
    pub fn symbol(&self) -> String {
        vault_search::set_symbol(&self.api_id)
    }
    /// The finish in words, or nothing for cards that don't have one recorded.
    pub fn finish_text(&self) -> String {
        match self.finish.trim() {
            "" | "market" => String::new(),
            f => crate::market::label(f),
        }
    }
    /// The rarity in words. "none" marks cards the catalogue had nothing for.
    pub fn rarity_text(&self) -> String {
        let r = self.rarity.trim();
        if r.is_empty() || r.eq_ignore_ascii_case("none") { String::new() } else { r.to_string() }
    }
    /// The price as a person would type it: "450", not "450.0".
    pub fn price_input(&self) -> String {
        if self.price.fract() == 0.0 { format!("{}", self.price as i64) } else { format!("{:.2}", self.price) }
    }
    pub fn tag_list(&self) -> Vec<String> {
        self.tags
            .split(',')
            .map(|t| t.trim().to_string())
            .filter(|t| !t.is_empty())
            .collect()
    }
}

impl Collection {
    pub fn count_text(&self) -> String {
        thousands(self.count)
    }
    /// The colour of this binder's leather (0 to 5): the same on the home page and when it's open.
    pub fn tone(&self) -> u8 {
        tone(&self.handle)
    }
    pub fn img(&self, w: u32) -> String {
        cdn(&self.image, w)
    }
    pub fn has_image(&self) -> bool {
        !self.image.is_empty()
    }
    /// Everyone can see it: on the vault's store, Stores, the feed, search, the sitemap. An "Unlisted" binder opens only
    /// for people with its link; a "Private" one only for the vault's staff.
    pub fn is_public(&self) -> bool {
        self.visibility == "Public"
    }
    /// Who can open it, in plain words for its page: "Link Only", "Private", or nothing when everyone can.
    pub fn who_text(&self) -> &'static str {
        match self.visibility.as_str() {
            "Unlisted" => "Link Only",
            "Private" => "Private",
            _ => "",
        }
    }
    /// The owner uploaded this binder's cover (a photo of their own, not a card), so it isn't card-shaped:
    /// a binder tile shows it alone, filling the tile.
    pub fn photo_cover(&self) -> bool {
        self.custom_cover && uploaded_cover(&self.image)
    }
    /// The pictures on this binder's tile on the vault's store page, at most `n`, ready to show: the cover the owner picked
    /// first (an uploaded photo stands alone), then `peeks`, its cards for sale (from `binder_peeks`), never the same twice.
    /// An automatic cover isn't used: it may be a card that has sold, and the dearest card for sale comes first anyway.
    pub fn tile_pics(&self, peeks: &[String], n: usize) -> Vec<String> {
        self.tile_pics_among(peeks, n, &mut std::collections::HashSet::new())
    }
    /// The same, for one tile among several on a page: pictures an earlier tile already shows (`seen`) are used only
    /// when this binder has nothing else, so tiles don't all show the same dearest cards. The cover still comes first.
    pub fn tile_pics_among(&self, peeks: &[String], n: usize, seen: &mut std::collections::HashSet<String>) -> Vec<String> {
        let cover = (self.custom_cover && !self.image.is_empty()).then(|| cdn(&self.image, 360));
        if self.photo_cover() {
            return fresh_pics(cover.as_deref(), &[], 1, seen);
        }
        let cards: Vec<String> = peeks.iter().map(|p| cdn(p, 360)).collect();
        fresh_pics(cover.as_deref(), &cards, n, seen)
    }
}

/// The pictures on one binder's tile, at most `n`: `cover` first whenever there is one, then `cards` in their order,
/// never the same picture twice. Pictures an earlier tile on the same page already shows (`seen`) wait until this binder
/// has nothing new to show, so a page of tiles doesn't repeat the same few cards. Whatever is picked joins `seen`.
pub fn fresh_pics(cover: Option<&str>, cards: &[String], n: usize, seen: &mut std::collections::HashSet<String>) -> Vec<String> {
    let mut pics: Vec<String> = vec![];
    if let Some(c) = cover.filter(|c| !c.is_empty()) {
        pics.push(c.to_string());
    }
    let fresh = cards.iter().filter(|p| !seen.contains(p.as_str()));
    let again = cards.iter().filter(|p| seen.contains(p.as_str()));
    for p in fresh.chain(again) {
        if pics.len() >= n {
            break;
        }
        if !p.is_empty() && !pics.contains(p) {
            pics.push(p.clone());
        }
    }
    pics.truncate(n);
    seen.extend(pics.iter().cloned());
    pics
}

/// A binder cover the site stored from the owner's own upload (Manager › Binders), as opposed to a card's photo.
pub fn uploaded_cover(path: &str) -> bool {
    path.starts_with("/uploads/b-")
}

pub fn cdn(src: &str, w: u32) -> String {
    if src.is_empty() {
        return String::new();
    }
    // Locally uploaded photos are stored pre-resized as `_l.jpg` (large) and `_s.jpg` (thumb).
    if src.starts_with("/uploads/") {
        return if w <= 540 { src.replace("_l.jpg", "_s.jpg") } else { src.to_string() };
    }
    let sep = if src.contains('?') { '&' } else { '?' };
    format!("{src}{sep}width={w}")
}

pub fn thousands(n: i64) -> String {
    let s = n.abs().to_string();
    let mut out = String::new();
    for (i, c) in s.chars().enumerate() {
        if i > 0 && (s.len() - i) % 3 == 0 {
            out.push(',');
        }
        out.push(c);
    }
    if n < 0 { format!("-{out}") } else { out }
}

pub use vault_search::peso;

/// `set_code(api_id)` in SQL, the same as `set_code` here, so sorting by set can use it.
pub fn register_set_code(c: &Connection) -> rusqlite::Result<()> {
    c.create_scalar_function("set_code", 1, rusqlite::functions::FunctionFlags::SQLITE_UTF8 | rusqlite::functions::FunctionFlags::SQLITE_DETERMINISTIC, |ctx| {
        let s: String = ctx.get::<String>(0).unwrap_or_default();
        Ok(set_code(&s))
    })
}

thread_local! {
    /// This thread's connection, kept between requests (release 18j: opening one ran the whole schema each time).
    static CACHED: std::cell::RefCell<Option<(String, Connection)>> = const { std::cell::RefCell::new(None) };
}

/// Run `f` on this thread's kept connection to `path` (opened once). A connection left in the middle of a
/// transaction is rolled back, so the next request starts clean.
pub fn with_cached<T>(path: &str, f: impl FnOnce(&Connection) -> rusqlite::Result<T>) -> rusqlite::Result<T> {
    CACHED.with(|cell| {
        let fresh = cell.borrow().as_ref().is_none_or(|(p, _)| p != path);
        if fresh {
            let c = open(path)?;
            *cell.borrow_mut() = Some((path.to_string(), c));
        }
        let slot = cell.borrow();
        let c = &slot.as_ref().expect("just opened").1;
        let out = f(c);
        if !c.is_autocommit() {
            let _ = c.execute_batch("ROLLBACK");
        }
        out
    })
}

pub fn open(path: &str) -> rusqlite::Result<Connection> {
    let c = Connection::open(path)?;
    c.execute_batch(
        "PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA mmap_size=134217728;
         PRAGMA cache_size=-16384; PRAGMA temp_store=MEMORY; PRAGMA busy_timeout=5000;",
    )?;
    register_set_code(&c)?;
    c.execute_batch(SCHEMA)?;
    c.execute_batch(crate::binder_sort::SCHEMA)?;
    c.execute_batch(crate::blocks::SCHEMA)?;
    c.execute_batch(crate::suggest::SCHEMA)?;
    c.execute_batch(crate::members::SCHEMA)?;
    crate::members::migrate(&c)?;
    migrate(&c)?;
    crate::history::migrate(&c)?;
    crate::wishes::migrate(&c)?;
    crate::dm::migrate(&c)?;
    crate::social::migrate(&c)?;
    crate::visits::migrate(&c)?;
    // The Vault Arcade's games were taken off the site on 30 Nov 2026 (the owner: three quick games cleared for good;
    // Wild Adventures cleared but kept, with its saves, in the local Game Archive folder to put back later). Their tables
    // go with them.
    c.execute_batch(
        "DROP TABLE IF EXISTS arcade_scores; DROP TABLE IF EXISTS wild_saves; DROP TABLE IF EXISTS wild_trades; DROP TABLE IF EXISTS wild_access;
         DROP TABLE IF EXISTS wild_pvp; DROP TABLE IF EXISTS wild_config; DROP TABLE IF EXISTS wild_access_log; DROP TABLE IF EXISTS wild_admin_log;
         DROP TABLE IF EXISTS wild_houses; DROP TABLE IF EXISTS wild_floor; DROP TABLE IF EXISTS wild_cable; DROP TABLE IF EXISTS wild_world_wins;
         DROP TABLE IF EXISTS wild_chat; DROP TABLE IF EXISTS wild_chars; DROP TABLE IF EXISTS wild_cup; DELETE FROM settings WHERE key = 'wild_anim';",
    )?;
    // Meadowlight: Cozy Living (release 99) was deleted for good on 6 Dec 2026 at the owner's word; its saves go too.
    c.execute("DELETE FROM settings WHERE key LIKE 'meadowlight_save:%'", [])?;
    c.execute_batch(crate::similar::SCHEMA)?;
    Ok(c)
}

/// Add columns introduced after the first release (safe to run on every open).
pub fn migrate(c: &Connection) -> rusqlite::Result<()> {
    let mut st = c.prepare("PRAGMA table_info(products)")?;
    let have: Vec<String> = st.query_map([], |r| r.get::<_, String>(1))?.collect::<Result<_, _>>()?;
    for col in ["card_no", "card_set", "api_id", "finish", "price_updated", "rarity", "solo", "price_src"] {
        if !have.iter().any(|h| h == col) {
            c.execute(&format!("ALTER TABLE products ADD COLUMN {col} TEXT NOT NULL DEFAULT ''"), [])?;
        }
    }
    for (col, def) in [("market_php", "REAL NOT NULL DEFAULT 0"), ("market_at", "INTEGER NOT NULL DEFAULT 0")] {
        if !have.iter().any(|h| h == col) {
            c.execute(&format!("ALTER TABLE products ADD COLUMN {col} {def}"), [])?;
        }
    }
    if !have.iter().any(|h| h == "hits") {
        c.execute("ALTER TABLE products ADD COLUMN hits INTEGER NOT NULL DEFAULT 0", [])?;
    }
    // The owner's own order of the cards. It starts as newest first, so nothing moves until they drag something.
    if !have.iter().any(|h| h == "position") {
        c.execute("ALTER TABLE products ADD COLUMN position REAL NOT NULL DEFAULT 0", [])?;
        c.execute(
            "UPDATE products SET position=(SELECT COUNT(*) FROM products q WHERE q.created_at>products.created_at OR (q.created_at=products.created_at AND q.id>products.id))",
            [],
        )?;
    }
    // A new card goes to the top.
    c.execute_batch(
        "CREATE INDEX IF NOT EXISTS idx_products_pos ON products(position);
         CREATE TRIGGER IF NOT EXISTS products_new_first AFTER INSERT ON products BEGIN
           UPDATE products SET position=(SELECT COALESCE(MIN(position),0) FROM products WHERE id<>NEW.id)-1 WHERE id=NEW.id;
         END;",
    )?;
    let mut st = c.prepare("PRAGMA table_info(collections)")?;
    let cols: Vec<String> = st.query_map([], |r| r.get::<_, String>(1))?.collect::<Result<_, _>>()?;
    if !cols.is_empty() && !cols.iter().any(|h| h == "on_home") {
        c.execute("ALTER TABLE collections ADD COLUMN on_home INTEGER NOT NULL DEFAULT 1", [])?;
        // Matches what the home page showed before this was editable: everything except graded slabs and figures.
        c.execute("UPDATE collections SET on_home=0 WHERE handle IN ('graded-cards','pokemon-figures')", [])?;
    }
    if !cols.is_empty() && !cols.iter().any(|h| h == "in_menu") {
        c.execute("ALTER TABLE collections ADD COLUMN in_menu INTEGER NOT NULL DEFAULT 1", [])?;
        c.execute("ALTER TABLE collections ADD COLUMN menu_pos INTEGER NOT NULL DEFAULT 0", [])?;
        c.execute("UPDATE collections SET menu_pos=position", [])?;
    }
    // What a vault binder holds, in the owner's words, and who can see it: what a seller's binder has (19 Nov 2026).
    for (col, def) in [("description", "TEXT NOT NULL DEFAULT ''"), ("visibility", "TEXT NOT NULL DEFAULT 'Public'"), ("color", "TEXT NOT NULL DEFAULT ''")] {
        if !cols.is_empty() && !cols.iter().any(|h| h == col) {
            c.execute(&format!("ALTER TABLE collections ADD COLUMN {col} {def}"), [])?;
        }
    }
    // A card hidden in one binder (its editor's Hide): it stays in the binder and the vault, but the binder's page,
    // count and tile leave it out.
    let mut st = c.prepare("PRAGMA table_info(collection_products)")?;
    let cp: Vec<String> = st.query_map([], |r| r.get::<_, String>(1))?.collect::<Result<_, _>>()?;
    if !cp.is_empty() && !cp.iter().any(|h| h == "hidden") {
        c.execute("ALTER TABLE collection_products ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0", [])?;
    }
    // Once: prices saved before `price_src` existed say where they came from. The old nightly job repriced every catalogue
    // copy that had a market date, so those prices are the market's and keep following it; the rest were typed by hand.
    c.execute_batch("CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL)")?;
    if crate::blocks::setting(c, "price_src_v")?.as_deref() != Some("1") {
        c.execute("UPDATE products SET price_src='suggested' WHERE price_src='' AND price_updated<>'' AND api_id<>''", [])?;
        c.execute("UPDATE products SET price_src='own' WHERE price_src=''", [])?;
        crate::blocks::set_setting(c, "price_src_v", "1")?;
    }
    Ok(())
}

pub const SCHEMA: &str = "
CREATE TABLE IF NOT EXISTS products(
  id INTEGER PRIMARY KEY, handle TEXT UNIQUE NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '',
  tags TEXT NOT NULL DEFAULT '', variant TEXT NOT NULL DEFAULT '', price REAL NOT NULL DEFAULT 0,
  compare_at REAL, available INTEGER NOT NULL DEFAULT 1, image TEXT NOT NULL DEFAULT '',
  image_w INTEGER NOT NULL DEFAULT 0, image_h INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS collections(
  handle TEXT PRIMARY KEY, title TEXT NOT NULL, image TEXT NOT NULL DEFAULT '', position INTEGER NOT NULL DEFAULT 0,
  on_home INTEGER NOT NULL DEFAULT 1, in_menu INTEGER NOT NULL DEFAULT 1, menu_pos INTEGER NOT NULL DEFAULT 0,
  description TEXT NOT NULL DEFAULT '', visibility TEXT NOT NULL DEFAULT 'Public');
CREATE TABLE IF NOT EXISTS collection_products(
  collection TEXT NOT NULL, product_id INTEGER NOT NULL, position INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(collection, product_id));
CREATE INDEX IF NOT EXISTS idx_cp_product ON collection_products(product_id);
CREATE INDEX IF NOT EXISTS idx_products_created ON products(created_at DESC);
CREATE TABLE IF NOT EXISTS card_sets(code TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT '', series TEXT NOT NULL DEFAULT '', released TEXT NOT NULL DEFAULT '', fetched INTEGER NOT NULL DEFAULT 0);
";

/// How many columns `COLS` has. Anything selected after `COLS` starts at this index.
/// Keep it in step with `COLS` and `map` (a test checks it).
const NCOLS: usize = 20;

const COLS: &str =
    "p.id,p.handle,p.title,p.body,p.tags,p.variant,p.price,p.compare_at,p.available,p.image,p.image_w,p.image_h,p.card_no,p.card_set,p.api_id,p.finish,p.price_updated,p.price_src,p.rarity,p.market_php";

fn map(r: &Row) -> rusqlite::Result<Product> {
    Ok(Product {
        id: r.get(0)?,
        handle: r.get(1)?,
        title: r.get(2)?,
        body: r.get(3)?,
        tags: r.get(4)?,
        variant: r.get(5)?,
        price: r.get(6)?,
        compare_at: r.get(7)?,
        available: r.get::<_, i64>(8)? != 0,
        image: r.get(9)?,
        image_w: r.get(10)?,
        image_h: r.get(11)?,
        card_no: r.get(12)?,
        card_set: r.get(13)?,
        api_id: r.get(14)?,
        finish: r.get(15)?,
        price_updated: r.get(16)?,
        price_src: r.get(17)?,
        rarity: r.get(18)?,
        market_php: r.get(19)?,
        qty: 1,
        copy_ids: String::new(),
    })
}

/// A row from a grouped list: the product plus how many copies it stands for.
fn map_grouped(r: &Row) -> rusqlite::Result<Product> {
    let mut p = map(r)?;
    p.qty = r.get(NCOLS)?;
    p.copy_ids = r.get(NCOLS + 1)?;
    Ok(p)
}

/// What makes two entries "the same card": the same catalogue card and name, condition or grade, finish and price.
/// Change any of those on a copy and it becomes its own card. `solo` marks a copy given its own notes, photo or binders, which also makes it a different card.
/// A card's set release date ("2025-11-14"), by the set code in its catalogue id ("tcgdex:sv08-053" → "sv08"), else by the set's name. "" when unknown.
const SET_DATE: &str = "COALESCE((SELECT s.released FROM card_sets s WHERE s.code=set_code(p.api_id)), (SELECT s.released FROM card_sets s WHERE s.name=p.card_set COLLATE NOCASE LIMIT 1), '')";

/// "tcgdex:sv08-053" → "sv08". Anything else → "".
pub fn set_code(api_id: &str) -> String {
    let Some(rest) = api_id.strip_prefix("tcgdex:") else { return String::new() };
    rest.rsplit_once('-').map(|(code, _)| code.to_string()).unwrap_or_default()
}

/// A set we've looked up: its code, name, series and release date.
pub fn save_set(c: &Connection, code: &str, name: &str, series: &str, released: &str) -> rusqlite::Result<()> {
    c.execute(
        "INSERT INTO card_sets(code, name, series, released, fetched) VALUES(?1, ?2, ?3, ?4, strftime('%s','now'))
         ON CONFLICT(code) DO UPDATE SET name=?2, series=?3, released=CASE WHEN ?4<>'' THEN ?4 ELSE released END, fetched=strftime('%s','now')",
        rusqlite::params![code, name, series, released],
    )?;
    Ok(())
}

/// Set codes the vault's cards use that we haven't looked up yet (or looked up without finding a date, over a week ago).
pub fn sets_to_fetch(c: &Connection) -> rusqlite::Result<Vec<String>> {
    let mut st = c.prepare(
        "SELECT DISTINCT set_code(p.api_id) AS code FROM products p WHERE p.api_id LIKE 'tcgdex:%'
         AND NOT EXISTS (SELECT 1 FROM card_sets s WHERE s.code=set_code(p.api_id) AND (s.released<>'' OR s.fetched>strftime('%s','now')-7*86400))
         ORDER BY code LIMIT 200",
    )?;
    let v = st.query_map([], |r| r.get(0))?.filter_map(Result::ok).filter(|s: &String| !s.is_empty()).collect();
    Ok(v)
}

/// Set names (cards saved without a catalogue id) we have no date for.
pub fn set_names_to_fetch(c: &Connection) -> rusqlite::Result<Vec<String>> {
    let mut st = c.prepare(
        "SELECT DISTINCT trim(p.card_set) FROM products p WHERE p.card_set<>'' AND (p.api_id NOT LIKE 'tcgdex:%')
         AND NOT EXISTS (SELECT 1 FROM card_sets s WHERE s.name=trim(p.card_set) COLLATE NOCASE) LIMIT 100",
    )?;
    let v = st.query_map([], |r| r.get(0))?.filter_map(Result::ok).collect();
    Ok(v)
}

pub const DUP_KEY: &str = "(p.api_id || '|' || lower(trim(p.title)) || '|' || lower(trim(p.variant)) || '|' || lower(trim(p.finish)) || '|' || printf('%.2f', p.price) || '|' || p.solo)";

/// "holo-rare" reads as "Holo Rare" and "common" as "Common". Anything already capitalised stays as it is.
fn words_from_slug(t: &str) -> String {
    if t.chars().all(|c| !c.is_uppercase()) {
        t.split(['-', ' ']).filter(|w| !w.is_empty()).map(|w| { let mut c = w.chars(); c.next().map(|f| f.to_uppercase().chain(c).collect::<String>()).unwrap_or_default() }).collect::<Vec<_>>().join(" ")
    } else {
        t.to_string()
    }
}

/// How many cards a binder holds, copies included (not the ones hidden in it). `None` is the whole vault. Every number on the site about a binder's size comes from here.
pub fn cards_in(c: &Connection, collection: Option<&str>) -> rusqlite::Result<i64> {
    match collection {
        Some(h) => c.query_row("SELECT COUNT(*) FROM collection_products cp JOIN products p ON p.id=cp.product_id WHERE cp.collection=?1 AND cp.hidden=0", [h], |r| r.get(0)),
        None => c.query_row("SELECT COUNT(*) FROM products", [], |r| r.get(0)),
    }
}

/// Catalogue cards that never got a picture.
pub fn cards_without_picture(c: &Connection) -> rusqlite::Result<Vec<(i64, String)>> {
    let mut st = c.prepare("SELECT id, api_id FROM products WHERE image='' AND api_id<>''")?;
    let v = st.query_map([], |r| Ok((r.get(0)?, r.get(1)?)))?.collect::<Result<Vec<_>, _>>()?;
    Ok(v)
}

pub fn set_picture(c: &Connection, id: i64, image: &str) -> rusqlite::Result<()> {
    c.execute("UPDATE products SET image=?2 WHERE id=?1 AND image=''", rusqlite::params![id, image])?;
    Ok(())
}

/// Tags the site adds for its own search (binder-favorites, finish-normal and so on) aren't worth showing to people.
pub fn tag_for_people(t: &str) -> bool {
    let t = t.trim().to_lowercase();
    !["binder-", "finish-", "rarity-", "set-"].iter().any(|p| t.starts_with(p))
}

/// Copies saved together with one new photo all point at the same stored file.
pub fn share_image(c: &Connection, id: i64, from: i64) -> rusqlite::Result<usize> {
    c.execute("UPDATE products SET image=(SELECT image FROM products WHERE id=?2) WHERE id=?1", [id, from])
}

/// How many copies of this card (same card, same condition) the vault still has for sale. Sold copies stay in the
/// table as the vault's record and aren't counted.
pub fn copies(c: &Connection, p: &Product) -> rusqlite::Result<i64> {
    copies_for_sale(c, p.id)
}

/// One version of a card: its condition and finish, and how many of them the vault holds.
#[derive(Clone, Debug)]
pub struct Version {
    pub handle: String,
    pub condition: String,
    pub finish: String,
    pub rarity: String,
    pub price: String,
    pub qty: i64,
    pub current: bool,
}

/// Every version of this card in the vault, best condition first. A page only lists them when there's more than one.
/// `qty` counts copies for sale, and a version links to a copy for sale wherever there is one.
pub fn versions(c: &Connection, p: &Product) -> rusqlite::Result<Vec<Version>> {
    let (sql, key) = if p.api_id.is_empty() {
        (format!("SELECT {COLS}, {DUP_KEY} FROM products p WHERE p.api_id='' AND lower(trim(p.title))=lower(trim(?1)) ORDER BY p.available DESC, p.id"), p.title.clone())
    } else {
        (format!("SELECT {COLS}, {DUP_KEY} FROM products p WHERE p.api_id=?1 ORDER BY p.available DESC, p.id"), p.api_id.clone())
    };
    let mut st = c.prepare(&sql)?;
    let rows = st.query_map([key], |r| Ok((map(r)?, r.get::<_, String>(NCOLS)?)))?.collect::<Result<Vec<_>, _>>()?;
    let mut out: Vec<(String, Version)> = vec![];
    for (r, key) in rows {
        let current = r.id == p.id;
        match out.iter_mut().find(|(k, _)| *k == key) {
            Some((_, v)) => {
                v.qty += i64::from(r.available);
                v.current |= current;
            }
            None => out.push((key, Version {
                condition: crate::translate::variant(&r.variant, "en"),
                finish: r.finish_text(),
                rarity: r.rarity_text(),
                price: r.price_text(),
                handle: r.handle.clone(),
                qty: i64::from(r.available),
                current,
            })),
        }
    }
    const ORDER: [&str; 5] = ["near mint", "lightly played", "moderately played", "heavily played", "damaged"];
    let rank = |v: &Version| ORDER.iter().position(|o| v.condition.to_lowercase().starts_with(o)).unwrap_or(ORDER.len());
    let mut list: Vec<Version> = out.into_iter().map(|x| x.1).collect();
    list.sort_by(|a, b| rank(a).cmp(&rank(b)).then_with(|| a.finish.cmp(&b.finish)));
    Ok(list)
}

/// Catalogue cards that don't know their rarity yet.
pub fn missing_rarity(c: &Connection, limit: i64) -> rusqlite::Result<Vec<String>> {
    let mut st = c.prepare("SELECT DISTINCT api_id FROM products WHERE api_id<>'' AND rarity='' LIMIT ?1")?;
    let v = st.query_map([limit], |r| r.get(0))?.collect::<Result<Vec<String>, _>>()?;
    Ok(v)
}

pub fn set_rarity(c: &Connection, api_id: &str, rarity: &str) -> rusqlite::Result<()> {
    c.execute("UPDATE products SET rarity=?2 WHERE api_id=?1", [api_id, rarity])?;
    Ok(())
}

#[derive(Default, Clone, Debug, PartialEq, Eq, Hash)]
pub struct Query {
    pub collection: Option<String>,
    pub q: String,
    pub sort: String,
    /// One condition ("Near Mint"), or "Graded" for every graded slab; empty for any.
    pub cond: String,
    pub in_stock: bool,
    pub page: usize,
}

/// Conditions from best to worst, as SQL over the column named `{col}`. Grades, sealed and anything else come after,
/// by name. Sorting conditions by the alphabet would put Damaged before Near Mint.
pub const COND_RANK: &str = "CASE {col} WHEN 'Near Mint' THEN 1 WHEN 'LP-NM' THEN 2 WHEN 'Lightly Played' THEN 3 WHEN 'MP-LP' THEN 4 WHEN 'Moderately Played' THEN 5 WHEN 'HP-MP' THEN 6 WHEN 'Heavily Played' THEN 7 WHEN 'Damaged-HP' THEN 8 WHEN 'Damaged' THEN 9 ELSE 10 END {dir}, {col} COLLATE NOCASE {dir}";

/// A table sorted by its own columns, written in the address as "price:desc,card:asc": the first column, then a second
/// to settle ties. `cols` names each column the table can be sorted by and the SQL for it, where `{dir}` stands for
/// ASC or DESC. Only those columns are taken (and each once, two at most), so the words can come straight from the
/// address. None when nothing in `spec` names a column: the caller keeps its usual order.
pub fn column_sort(spec: &str, cols: &[(&str, &str)]) -> Option<String> {
    let mut seen: Vec<&str> = vec![];
    let mut parts: Vec<String> = vec![];
    for step in spec.split(',') {
        let Some((key, dir)) = step.split_once(':') else { continue };
        let key = key.trim();
        let Some((name, sql)) = cols.iter().find(|(k, _)| *k == key) else { continue };
        if seen.contains(name) {
            continue;
        }
        seen.push(name);
        parts.push(sql.replace("{dir}", if dir.trim().eq_ignore_ascii_case("desc") { "DESC" } else { "ASC" }));
        if parts.len() == 2 {
            break;
        }
    }
    (!parts.is_empty()).then(|| parts.join(", "))
}

/// A column sort as it goes back into the page and its links: the columns of `spec` that the table has, two at most,
/// each once, as "price:desc,card:asc". Empty when it names none of them.
pub fn clean_column_sort(spec: &str, known: &[&str]) -> String {
    let mut out: Vec<String> = vec![];
    let mut seen: Vec<&str> = vec![];
    for step in spec.split(',') {
        let Some((key, dir)) = step.split_once(':') else { continue };
        let Some(name) = known.iter().find(|k| **k == key.trim()) else { continue };
        if seen.contains(name) {
            continue;
        }
        seen.push(name);
        out.push(format!("{name}:{}", if dir.trim().eq_ignore_ascii_case("desc") { "desc" } else { "asc" }));
        if out.len() == 2 {
            break;
        }
    }
    out.join(",")
}

/// The names of the columns the admin's cards table can be sorted by.
pub const CARD_SORT_COLUMNS: [&str; 6] = ["card", "price", "cond", "copies", "desc", "tags"];

/// The columns the admin's cards table can be sorted by. A card with nothing in a text column goes last either way.
fn card_columns() -> Vec<(&'static str, String)> {
    vec![
        ("card", "title COLLATE NOCASE {dir}".to_string()),
        ("price", "price {dir}".to_string()),
        ("cond", COND_RANK.replace("{col}", "variant")),
        ("copies", "qty {dir}".to_string()),
        ("desc", "(body='') ASC, body COLLATE NOCASE {dir}".to_string()),
        ("tags", "(tags='') ASC, tags COLLATE NOCASE {dir}".to_string()),
    ]
}

pub fn list(c: &Connection, q: &Query) -> rusqlite::Result<(Vec<Product>, i64)> {
    list_n(c, q, PAGE_SIZE, false)
}

/// `list` with the cards hidden in the binder too, for the owner's own pages (the Cards manager).
/// The conditions the vault's cards for sale come in, best first, with "Graded" for the slabs: the Condition choices on
/// its store page.
pub fn conditions_for_sale(c: &Connection) -> rusqlite::Result<Vec<String>> {
    let found: Vec<String> = c.prepare("SELECT DISTINCT variant FROM products WHERE available=1 AND variant<>''")?.query_map([], |r| r.get(0))?.collect::<Result<_, _>>()?;
    let graded = |v: &str| ["PSA ", "CGC ", "BGS "].iter().any(|g| v.starts_with(g));
    let mut out: Vec<String> = CONDITIONS.iter().filter(|k| !graded(k) && found.iter().any(|f| f == *k)).map(|k| k.to_string()).collect();
    if found.iter().any(|f| graded(f)) {
        out.push("Graded".into());
    }
    Ok(out)
}

/// `list` with every matching card at once (Stores > Cards mixes them with the stores' own).
pub fn list_all(c: &Connection, q: &Query) -> rusqlite::Result<Vec<Product>> {
    Ok(list_n(c, q, 100_000, false)?.0)
}

pub fn list_with_hidden(c: &Connection, q: &Query) -> rusqlite::Result<(Vec<Product>, i64)> {
    list_n(c, q, PAGE_SIZE, true)
}

/// `list`, `per_page` cards at a time. In a binder, the owner's order is the binder's own (`collection_products.position`,
/// set by dragging its cards), then the vault's. Cards hidden in the binder are left out unless `hidden_too`.
fn list_n(c: &Connection, q: &Query, per_page: usize, hidden_too: bool) -> rusqlite::Result<(Vec<Product>, i64)> {
    let mut wh: Vec<String> = vec!["1=1".into()];
    let mut args: Vec<Value> = vec![];
    let mut join = String::new();
    let mut bpos = "0";
    if let Some(col) = &q.collection {
        join = " JOIN collection_products cp ON cp.product_id=p.id".into();
        wh.push(if hidden_too { "cp.collection=?".into() } else { "cp.collection=? AND cp.hidden=0".into() });
        args.push(Value::Text(col.clone()));
        bpos = "cp.position";
    }
    for term in q.q.split_whitespace().take(6) {
        wh.push("(p.title LIKE ? ESCAPE '\\' OR p.tags LIKE ? ESCAPE '\\')".into());
        let like = format!(
            "%{}%",
            term.replace('\\', "\\\\").replace('%', "\\%").replace('_', "\\_")
        );
        args.push(Value::Text(like.clone()));
        args.push(Value::Text(like));
    }
    if q.in_stock {
        wh.push("p.available=1".into());
    }
    match q.cond.as_str() {
        "" => {}
        "Graded" => wh.push("(p.variant LIKE 'PSA %' OR p.variant LIKE 'CGC %' OR p.variant LIKE 'BGS %')".into()),
        cond => {
            wh.push("p.variant=?".into());
            args.push(Value::Text(cond.to_string()));
        }
    }
    let order = match q.sort.as_str() {
        "price-asc" => "p.price ASC, p.id",
        "price-desc" => "p.price DESC, p.id",
        "title" => "p.title COLLATE NOCASE ASC",
        "newest" => "p.created_at DESC, p.id DESC",
        // By the set's release date (card_sets, filled from the card service). Sets with no known date go last.
        "set-old" => "(rel=''), rel ASC, card_set COLLATE NOCASE, card_no, id",
        "set-new" => "(rel=''), rel DESC, card_set COLLATE NOCASE, card_no, id",
        // The owner's order (in a binder, the binder's own first). Copies of a card sit where the first of them does.
        _ => "gbpos ASC, gpos ASC, p.created_at DESC, p.id DESC",
    };
    // The table's own columns ("price:desc,card:asc") come before the named orders above.
    let cols = card_columns();
    let by_column = column_sort(&q.sort, &cols.iter().map(|(k, v)| (*k, v.as_str())).collect::<Vec<_>>()).map(|o| format!("{o}, id"));
    let whs = wh.join(" AND ");
    // Copies of the same card are one entry with a count ("×2"), everywhere a list is shown.
    let matched = format!("SELECT DISTINCT {COLS}, {DUP_KEY} AS gk, p.created_at AS created, p.position AS pos, {bpos} AS bpos, {SET_DATE} AS rel FROM products p{join} WHERE {whs}");
    let total: i64 = c.query_row(&format!("SELECT COUNT(DISTINCT gk) FROM ({matched})"), params_from_iter(args.iter()), |r| r.get(0))?;
    let order = by_column.unwrap_or_else(|| order.replace("p.created_at", "created").replace("p.", ""));
    let mut a2 = args.clone();
    a2.push(Value::Integer(per_page as i64));
    a2.push(Value::Integer((q.page * per_page) as i64));
    let cols = COLS.replace("p.", "");
    let sql = format!(
        "WITH m AS ({matched}),
              g AS (SELECT *, SUM(available) OVER (PARTITION BY gk) AS qty, group_concat(id) OVER (PARTITION BY gk) AS ids, MIN(pos) OVER (PARTITION BY gk) AS gpos,
                           MIN(bpos) OVER (PARTITION BY gk) AS gbpos, ROW_NUMBER() OVER (PARTITION BY gk ORDER BY available DESC, created DESC, id DESC) AS rn FROM m)
         SELECT {cols}, qty, ids FROM g WHERE rn=1 ORDER BY {order} LIMIT ? OFFSET ?"
    );
    let mut st = c.prepare(&sql)?;
    let rows = st
        .query_map(params_from_iter(a2.iter()), map_grouped)?
        .collect::<Result<Vec<_>, _>>()?;
    Ok((rows, total))
}

/// The vault's most valuable cards with pictures, one of each, for the home page's opening scene. Real catalogue cards come first, so it's cards in orbit and not boxes.
pub fn orbit_cards(c: &Connection, limit: i64) -> rusqlite::Result<Vec<Product>> {
    let mut st = c.prepare(&format!("SELECT {COLS} FROM products p WHERE p.image<>'' AND p.image NOT LIKE '%placeholder%' GROUP BY lower(trim(p.title)) ORDER BY (p.api_id<>'') DESC, p.price DESC, p.id DESC LIMIT ?1"))?;
    let v = st.query_map([limit], map)?.collect::<Result<Vec<_>, _>>()?;
    Ok(v)
}

/// Every card as one catalogue file (`/cards.tsv`) for the card finder and the AI tools. Copies of a card are one entry with a count.
pub fn catalogue(c: &Connection) -> rusqlite::Result<String> {
    catalogue_file(c, false)
}

/// The same file with each card's date (a `T` line after it: the day its newest copy was added), for The Vault page
/// (`/vault.tsv`), where the vault's cards and the stores' are shown newest first together. `/cards.tsv` has no dates,
/// so a binder's window and the AI tools keep the owner's order.
pub fn catalogue_dated(c: &Connection) -> rusqlite::Result<String> {
    catalogue_file(c, true)
}

fn catalogue_file(c: &Connection, dated: bool) -> rusqlite::Result<String> {
    use std::collections::HashMap;
    // Only the binders everyone can see: the search on every visitor's phone reads this file.
    let binders: Vec<Collection> = collections(c)?.into_iter().filter(|b| b.is_public()).collect();
    let index: HashMap<&str, u16> = binders.iter().enumerate().map(|(i, b)| (b.handle.as_str(), i as u16)).collect();
    let mut member: HashMap<i64, Vec<u16>> = HashMap::new();
    let mut st = c.prepare("SELECT product_id, collection FROM collection_products WHERE hidden=0")?;
    for row in st.query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?)))? {
        let (id, col) = row?;
        if let Some(i) = index.get(col.as_str()) {
            member.entry(id).or_default().push(*i);
        }
    }
    let mut out = String::new();
    for b in &binders {
        out += &vault_search::binder_line(&vault_search::Binder { handle: b.handle.clone(), title: b.title.clone(), img: b.img(360), count: b.count.max(0) as u32 });
    }
    // The vault's cards carry their date as text in UTC ("2026-11-09T22:06:16"), the stores' as seconds.
    let mut st = c.prepare(&format!(
        "SELECT {COLS}, {DUP_KEY} AS gk, COALESCE(CAST(strftime('%s', p.created_at) AS INTEGER), 0) FROM products p ORDER BY p.position ASC, p.created_at DESC, p.id DESC"
    ))?;
    let rows = st.query_map([], |r| Ok((map(r)?, r.get::<_, String>(NCOLS)?, r.get::<_, i64>(NCOLS + 1)?)))?;
    // qty counts only copies still for sale, so a sold card gets no "+" in the finder. A copy that's for sale stands for the
    // card, so the cart gets one it can really buy. The card keeps its place in the list either way.
    // A card's date is its newest copy's, so another copy of a card brings it back up among the newest.
    let (mut order, mut seen): (Vec<(Product, Vec<u16>, u32, i64)>, HashMap<String, usize>) = (vec![], HashMap::new());
    for row in rows {
        let (p, key, added) = row?;
        let mine = member.remove(&p.id).unwrap_or_default();
        let sale = u32::from(p.available);
        match seen.get(&key) {
            Some(&at) => {
                order[at].2 += sale;
                order[at].3 = order[at].3.max(added);
                order[at].1.extend(mine); // once per copy, so each binder can count its own
                if p.available && !order[at].0.available {
                    order[at].0 = p;
                }
            }
            None => {
                seen.insert(key, order.len());
                order.push((p, mine, sale, added));
            }
        }
    }
    for (p, bs, qty, added) in order {
        let (variant, set, notes) = (p.condition_text(), p.set_text(), p.note_line());
        out += &vault_search::card_line(&vault_search::Card {
            sym: p.symbol(),
            finish: vault_search::finish_group(&p.plate_finish(), &p.plate_rarity()).to_string(),
            lang: p.lang().to_string(),
            grade: p.grade().unwrap_or_default(),
            img: p.img(360),
            handle: p.handle,
            title: p.title,
            variant,
            set,
            no: p.card_no,
            price: p.price,
            qty,
            binders: bs,
            notes,
            tags: p.tags,
            text: String::new(),
            order: 0,
            store: 0,
            lid: 0,
            time: if dated { added } else { 0 },
        });
    }
    Ok(out)
}

pub fn product(c: &Connection, handle: &str) -> rusqlite::Result<Option<Product>> {
    let mut st = c.prepare(&format!("SELECT {COLS} FROM products p WHERE p.handle=?"))?;
    let mut it = st.query_map([handle], map)?;
    it.next().transpose()
}

pub fn collections(c: &Connection) -> rusqlite::Result<Vec<Collection>> {
    let mut st = c.prepare(
        "SELECT c.handle,c.title,
           COALESCE(NULLIF(c.image,''),(SELECT p.image FROM collection_products cp JOIN products p ON p.id=cp.product_id
             WHERE cp.collection=c.handle AND cp.hidden=0 AND p.image<>'' ORDER BY p.price DESC LIMIT 1),''),
           (SELECT COUNT(*) FROM collection_products cp JOIN products p ON p.id=cp.product_id WHERE cp.collection=c.handle AND cp.hidden=0), c.on_home, c.image<>'', c.in_menu, c.menu_pos,
           c.description, c.visibility, c.color
         FROM collections c ORDER BY c.position",
    )?;
    let v = st
        .query_map([], |r| {
            Ok(Collection { handle: r.get(0)?, title: r.get(1)?, image: r.get(2)?, count: r.get(3)?, on_home: r.get(4)?, custom_cover: r.get(5)?, in_menu: r.get(6)?, menu_pos: r.get(7)?, description: r.get(8)?, visibility: r.get(9)?, color: r.get(10)? })
        })?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(v)
}

/// Who can see one vault binder ("Public", "Unlisted" or "Private"), or None when there is no such binder.
pub fn binder_visibility(c: &Connection, handle: &str) -> rusqlite::Result<Option<String>> {
    c.query_row("SELECT visibility FROM collections WHERE handle=?1", [handle], |r| r.get(0)).optional()
}

/// What a vault binder's page says about it, and who can see it ("Public", "Unlisted" or "Private"; anything else
/// leaves it as it was). The words are cleaned by the caller.
/// A vault binder's background colour (already checked by `members::binder_color`).
pub fn set_binder_color(c: &Connection, handle: &str, color: &str) -> rusqlite::Result<()> {
    c.execute("UPDATE collections SET color=?2 WHERE handle=?1", rusqlite::params![handle, color])?;
    Ok(())
}

pub fn set_binder_words(c: &Connection, handle: &str, description: Option<&str>, visibility: Option<&str>) -> rusqlite::Result<()> {
    if let Some(d) = description {
        c.execute("UPDATE collections SET description=?2 WHERE handle=?1", rusqlite::params![handle, d])?;
    }
    if let Some(v) = visibility.filter(|v| ["Public", "Unlisted", "Private"].contains(v)) {
        c.execute("UPDATE collections SET visibility=?2 WHERE handle=?1", rusqlite::params![handle, v])?;
    }
    Ok(())
}

/// For the vault's store page, in one trip: each binder that has cards for sale, with how many copies are for sale and
/// the photos of up to `n` of them, dearest first, each photo once (copies often share one). Sold copies, which stay in
/// the table as the vault's record, never show, nor do cards hidden in the binder. A binder with nothing for sale isn't in the map.
pub fn binder_peeks(c: &Connection, n: usize) -> rusqlite::Result<std::collections::HashMap<String, (i64, Vec<String>)>> {
    let mut st = c.prepare_cached(
        "WITH s AS (SELECT cp.collection AS col, p.image, p.price, p.id FROM collection_products cp JOIN products p ON p.id=cp.product_id WHERE p.available=1 AND cp.hidden=0),
              k AS (SELECT col, COUNT(*) AS n FROM s GROUP BY col),
              x AS (SELECT col, image, MAX(price) AS price, MIN(id) AS id FROM s WHERE image<>'' GROUP BY col, image),
              r AS (SELECT col, image, ROW_NUMBER() OVER (PARTITION BY col ORDER BY price DESC, id) AS rn FROM x)
         SELECT k.col, k.n, r.image FROM k LEFT JOIN r ON r.col=k.col AND r.rn<=?1 ORDER BY k.col, r.rn",
    )?;
    let mut out: std::collections::HashMap<String, (i64, Vec<String>)> = std::collections::HashMap::new();
    let rows = st.query_map([n as i64], |r| Ok((r.get::<_, String>(0)?, r.get::<_, i64>(1)?, r.get::<_, Option<String>>(2)?)))?;
    for row in rows {
        let (col, k, img) = row?;
        let e = out.entry(col).or_insert_with(|| (k, vec![]));
        if let Some(i) = img {
            e.1.push(i);
        }
    }
    Ok(out)
}

pub fn total(c: &Connection) -> rusqlite::Result<i64> {
    c.query_row("SELECT COUNT(*) FROM products", [], |r| r.get(0))
}

/// Every card the vault has for sale now, once each (copies grouped, as its pages show them), in the vault's order.
/// "More like this" under a store's card picks from these and the open stores' listings (`sellers::related`).
pub fn available_cards(c: &Connection) -> rusqlite::Result<Vec<Product>> {
    let mut st = c.prepare_cached(&format!("SELECT {COLS}, COUNT(*) AS qty, group_concat(p.id) AS ids FROM products p WHERE p.available=1 GROUP BY {DUP_KEY} ORDER BY MIN(p.position), MIN(p.id)"))?;
    let v = st.query_map([], map_grouped)?.collect::<Result<Vec<_>, _>>()?;
    Ok(v)
}

pub fn related(c: &Connection, p: &Product, n: usize) -> rusqlite::Result<Vec<Product>> {
    // Every card once (copies grouped), scored against this one by crate::similar: names alike, same set, prices alike, same condition.
    let mut st = c.prepare_cached(&format!("SELECT {COLS}, COUNT(*) AS qty, group_concat(p.id) AS ids FROM products p GROUP BY {DUP_KEY} ORDER BY MIN(p.position), MIN(p.id)"))?;
    let all = st.query_map([], map_grouped)?.collect::<Result<Vec<_>, _>>()?;
    let me = p.id.to_string();
    let Some(q) = all.iter().position(|x| x.copy_ids.split(',').any(|i| i == me)) else { return Ok(vec![]) };
    let items: Vec<crate::similar::Item> = all
        .iter()
        .map(|x| crate::similar::Item { name: x.short_title(), set: x.set_text(), price: x.price, cond: x.cond_class(), has_image: x.has_image() })
        .collect();
    // The same card in another condition is already listed under "Other copies", so it isn't repeated here.
    let key = |x: &Product| (x.short_title().to_lowercase(), x.set_text().to_lowercase());
    let mine = key(p);
    let skip = |i: usize| i == q || key(&all[i]) == mine;
    let mut out: Vec<usize> = vec![];
    // The VM's language-model picks, when it has worked this card out (crate::similar::save).
    let ids: Vec<i64> = all[q].copy_ids.split(',').filter_map(|x| x.parse().ok()).collect();
    if let Some(picks) = crate::similar::picks_for(c, &ids)? {
        let mut at: std::collections::HashMap<i64, usize> = std::collections::HashMap::new();
        for (i, x) in all.iter().enumerate() {
            for id in x.copy_ids.split(',').filter_map(|v| v.parse::<i64>().ok()) {
                at.insert(id, i);
            }
        }
        for id in picks {
            if let Some(&i) = at.get(&id) {
                if !skip(i) && !out.contains(&i) && all[i].available {
                    out.push(i);
                }
            }
            if out.len() >= n {
                break;
            }
        }
    }
    if out.len() < n {
        for i in crate::similar::pick(&items, q, n, |i| key(&all[i]) == mine) {
            if !out.contains(&i) && out.len() < n {
                out.push(i);
            }
        }
    }
    Ok(out.into_iter().map(|i| all[i].clone()).collect())
}

/// The address search engines should use for this card: copies of the same card share one page, the first copy
/// still for sale (the first copy of all once every one has sold).
pub fn canonical_handle(c: &Connection, p: &Product) -> rusqlite::Result<String> {
    let sql = format!("SELECT p.handle FROM products p WHERE {DUP_KEY} = (SELECT {DUP_KEY} FROM products p WHERE p.id=?1) ORDER BY p.available DESC, p.id LIMIT 1");
    Ok(c.query_row(&sql, [p.id], |r| r.get(0)).optional()?.unwrap_or_else(|| p.handle.clone()))
}

/// One entry per card for the sitemap (copies share one page, as `canonical_handle` picks it): handle, title, when added, photo.
pub fn sitemap_cards(c: &Connection) -> rusqlite::Result<Vec<(String, String, String, String)>> {
    let sql = format!(
        "SELECT handle, title, created_at, image FROM (SELECT p.handle, p.title, p.created_at, p.image, p.position, p.id,
           ROW_NUMBER() OVER (PARTITION BY {DUP_KEY} ORDER BY p.available DESC, p.id) AS rn FROM products p)
         WHERE rn=1 ORDER BY position, id LIMIT 45000"
    );
    let mut st = c.prepare(&sql)?;
    let v = st.query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)))?.collect::<Result<Vec<_>, _>>()?;
    Ok(v)
}

/// Where this price sits in the vault: the share of cards that cost less, 0 to 100.
pub fn standing(c: &Connection, price: f64) -> rusqlite::Result<u8> {
    let mut st = c.prepare_cached("SELECT price FROM products")?;
    let prices = st.query_map([], |r| r.get::<_, f64>(0))?.collect::<Result<Vec<_>, _>>()?;
    Ok(crate::similar::standing(&prices, price))
}

/// The starting binders, created once on a new database (owner can rename, delete and add after that). (handle, title, legacy source collection, title heuristic for demo data)
pub const BINDERS: [(&str, &str, &str, &str); 8] = [
    ("trainers", "Trainers", "", "Boss|Professor|Cynthia|Iono|Arven|Marnie|Lillie|Nemona|Penny|Giovanni|Lysandre|Hop |Gloria"),
    ("favorites", "Favorites", "favorites-binder", ""),
    ("pikachu-set", "Pikachu Set", "", "Pikachu|Raichu|Pichu"),
    ("playables", "Playables", "battle-cards", ""),
    ("legendary-collections", "Legendary Collections", "legendary-collections", ""),
    ("japanese-collections", "Japanese Collections", "", "(JP)|JP)"),
    ("graded-cards", "Graded Cards", "graded-cards", ""),
    ("pokemon-figures", "Pokémon Figures", "pokemon-figures", ""),
];

/// Create the eight binders if missing. On a database seeded from the public catalog, new binders are
/// pre-filled from matching legacy collections so the site isn't empty; the old collections are then dropped.
/// Once, when the menu became editable: binders with no cards stay out of it, as before. After that it's the owner's call.
pub fn menu_hide_empty_once(c: &Connection) -> rusqlite::Result<()> {
    let done: Option<String> = c.query_row("SELECT value FROM settings WHERE key='menu_v1'", [], |r| r.get(0)).optional()?;
    if done.is_some() {
        return Ok(());
    }
    c.execute("UPDATE collections SET in_menu=0 WHERE NOT EXISTS (SELECT 1 FROM collection_products cp WHERE cp.collection=collections.handle)", [])?;
    c.execute("INSERT OR REPLACE INTO settings(key,value) VALUES('menu_v1','1')", [])?;
    Ok(())
}

pub fn ensure_binders(c: &Connection) -> rusqlite::Result<()> {
    // Seeded once. After that the owner's list (Admin › Binders) is the only source: added binders stay,
    // deleted ones don't come back.
    let seeded: Option<String> = c.query_row("SELECT value FROM settings WHERE key='binders_seeded'", [], |r| r.get(0)).optional()?;
    if seeded.is_some() {
        return Ok(());
    }
    seed_binders(c)?;
    c.execute("INSERT OR REPLACE INTO settings(key,value) VALUES('binders_seeded','1')", [])?;
    Ok(())
}

fn seed_binders(c: &Connection) -> rusqlite::Result<()> {
    for (i, (h, title, legacy, like)) in BINDERS.iter().enumerate() {
        let created = c.execute(
            "INSERT OR IGNORE INTO collections(handle,title,image,position,on_home) VALUES(?1,?2,'',?3,?4)",
            rusqlite::params![h, title, i as i64, !matches!(*h, "graded-cards" | "pokemon-figures")],
        )? > 0;
        if !created {
            continue;
        }
        if !legacy.is_empty() {
            c.execute(
                "INSERT OR IGNORE INTO collection_products(collection,product_id,position)
                 SELECT ?1,product_id,position FROM collection_products WHERE collection=?2",
                rusqlite::params![h, legacy],
            )?;
        }
        for pat in like.split('|').filter(|p| !p.is_empty()) {
            c.execute(
                "INSERT OR IGNORE INTO collection_products(collection,product_id,position)
                 SELECT ?1,id,0 FROM products WHERE title LIKE ?2",
                rusqlite::params![h, format!("%{pat}%")],
            )?;
        }
    }
    let keep = BINDERS.map(|b| format!("'{}'", b.0)).join(",");
    c.execute(&format!("DELETE FROM collections WHERE handle NOT IN ({keep})"), [])?;
    c.execute(&format!("DELETE FROM collection_products WHERE collection NOT IN ({keep})"), [])?;
    Ok(())
}

/// Rename a binder (the link in the menu, the home page tile and the admin pickers all follow).
/// A safe binder handle: lowercase letters, digits and dashes.
pub fn handle_ok(h: &str) -> bool {
    !h.is_empty() && h.len() <= 60 && h.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-')
}

pub fn binder_exists(c: &Connection, handle: &str) -> bool {
    handle_ok(handle) && c.query_row("SELECT 1 FROM collections WHERE handle=?1", [handle], |_| Ok(())).is_ok()
}

/// New binder at the end of the list, shown on the home page. Returns its handle (made from the name, kept unique).
pub fn create_binder(c: &Connection, title: &str) -> rusqlite::Result<String> {
    let mut base = slug(title);
    if base.is_empty() {
        base = "binder".into();
    }
    let base: String = base.chars().take(48).collect::<String>().trim_matches('-').to_string();
    let mut handle = base.clone();
    let mut n = 2;
    // "order" is the address that saves the binders' order (/admin/binders/order): no binder may take it.
    while binder_exists(c, &handle) || handle == "all" || handle == "order" {
        handle = format!("{base}-{n}");
        n += 1;
    }
    c.execute(
        "INSERT INTO collections(handle,title,image,position,on_home,in_menu,menu_pos) VALUES(?1,?2,'',(SELECT COALESCE(MAX(position),-1)+1 FROM collections),1,1,(SELECT COALESCE(MAX(menu_pos),-1)+1 FROM collections))",
        rusqlite::params![handle, title],
    )?;
    Ok(handle)
}

/// Delete a binder. Its cards stay in the collection; they just leave this binder. Returns the old cover path.
pub fn delete_binder(c: &Connection, handle: &str) -> rusqlite::Result<String> {
    let old: String = c.query_row("SELECT image FROM collections WHERE handle=?1", [handle], |r| r.get(0)).unwrap_or_default();
    c.execute("DELETE FROM collection_products WHERE collection=?1", [handle])?;
    c.execute("DELETE FROM collections WHERE handle=?1", [handle])?;
    Ok(old)
}

pub fn rename_binder(c: &Connection, handle: &str, title: &str) -> rusqlite::Result<usize> {
    c.execute("UPDATE collections SET title=?2 WHERE handle=?1", rusqlite::params![handle, title])
}

/// The top menu: exactly these binders, in this order. Every other binder leaves the menu (it still exists).
pub fn set_menu(c: &Connection, handles: &[String]) -> rusqlite::Result<()> {
    c.execute("UPDATE collections SET in_menu=0", [])?;
    for (i, h) in handles.iter().enumerate() {
        c.execute("UPDATE collections SET in_menu=1, menu_pos=?2 WHERE handle=?1", rusqlite::params![h, i as i64])?;
    }
    Ok(())
}

pub fn set_binder_home(c: &Connection, handle: &str, on: bool) -> rusqlite::Result<usize> {
    c.execute("UPDATE collections SET on_home=?2 WHERE handle=?1", rusqlite::params![handle, on])
}

/// Cover image path; empty = automatic (the binder's most valuable card). Returns the previous cover.
pub fn set_binder_cover(c: &Connection, handle: &str, image: &str) -> rusqlite::Result<String> {
    let old: String = c.query_row("SELECT image FROM collections WHERE handle=?1", [handle], |r| r.get(0)).unwrap_or_default();
    c.execute("UPDATE collections SET image=?2 WHERE handle=?1", rusqlite::params![handle, image])?;
    Ok(old)
}

/// Move a binder one place up (-1) or down (+1). Positions are renumbered 0..n so they stay tidy.
pub fn move_binder(c: &Connection, handle: &str, dir: i64) -> rusqlite::Result<()> {
    let mut st = c.prepare("SELECT handle FROM collections ORDER BY position, rowid")?;
    let mut order: Vec<String> = st.query_map([], |r| r.get(0))?.collect::<Result<_, _>>()?;
    if let Some(i) = order.iter().position(|h| h == handle) {
        let j = i as i64 + dir;
        if j >= 0 && (j as usize) < order.len() {
            order.swap(i, j as usize);
        }
    }
    for (i, h) in order.iter().enumerate() {
        c.execute("UPDATE collections SET position=?2 WHERE handle=?1", rusqlite::params![h, i as i64])?;
    }
    Ok(())
}

/// Put binders in the given order (drag and drop). Binders not listed keep their relative order at the end.
pub fn reorder_binders(c: &Connection, order: &[String]) -> rusqlite::Result<()> {
    let mut st = c.prepare("SELECT handle FROM collections ORDER BY position, rowid")?;
    let current: Vec<String> = st.query_map([], |r| r.get(0))?.collect::<Result<_, _>>()?;
    let mut hs: Vec<String> = vec![];
    for h in order.iter().chain(current.iter()) {
        if current.contains(h) && !hs.contains(h) {
            hs.push(h.clone());
        }
    }
    for (i, h) in hs.iter().enumerate() {
        c.execute("UPDATE collections SET position=?2 WHERE handle=?1", rusqlite::params![h, i as i64])?;
    }
    Ok(())
}

/// Cards in a binder that have a photo, most valuable first: the choices for its cover.
pub fn binder_cover_choices(c: &Connection, handle: &str, limit: i64) -> rusqlite::Result<Vec<(i64, String, String)>> {
    let mut st = c.prepare(
        "SELECT p.id, p.title, p.image FROM collection_products cp JOIN products p ON p.id=cp.product_id
         WHERE cp.collection=?1 AND p.image<>'' ORDER BY p.price DESC, p.id DESC LIMIT ?2",
    )?;
    let v = st.query_map(rusqlite::params![handle, limit], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))?.collect::<Result<_, _>>()?;
    Ok(v)
}

/// Every card in a binder, in the binder's order (what its page shows first), copies of a card as one entry whose
/// `copy_ids` are the copies in this binder. For the binder's editor, so the cards hidden in it are there too.
pub fn binder_cards(c: &Connection, handle: &str) -> rusqlite::Result<Vec<Product>> {
    Ok(list_n(c, &Query { collection: Some(handle.to_string()), ..Default::default() }, 20_000, true)?.0)
}

/// The cards (every copy) hidden in this binder.
pub fn hidden_in_binder(c: &Connection, handle: &str) -> rusqlite::Result<std::collections::HashSet<i64>> {
    let mut st = c.prepare_cached("SELECT product_id FROM collection_products WHERE collection=?1 AND hidden=1")?;
    let v = st.query_map([handle], |r| r.get(0))?.collect::<Result<_, _>>()?;
    Ok(v)
}

/// Hide a card (every copy of it) in one binder, or show it again. Hidden, it stays in the binder and in the vault, and
/// in its other binders; this binder's page, count and tile leave it out, and only the binder's editor still shows it.
/// A hidden card picked as the cover stops being the cover. False when the card isn't in this binder.
pub fn hide_in_binder(c: &Connection, handle: &str, id: i64, hidden: bool) -> rusqlite::Result<bool> {
    let tx = c.unchecked_transaction()?;
    let mut n = 0;
    for k in copies_of(&tx, id)? {
        n += tx.execute("UPDATE collection_products SET hidden=?3 WHERE collection=?1 AND product_id=?2", rusqlite::params![handle, k, hidden as i64])?;
    }
    if hidden {
        tx.execute(
            "UPDATE collections SET image='' WHERE handle=?1 AND image<>'' AND image NOT LIKE '/uploads/b-%'
               AND NOT EXISTS (SELECT 1 FROM collection_products cp JOIN products p ON p.id=cp.product_id WHERE cp.collection=?1 AND cp.hidden=0 AND p.image=collections.image)",
            [handle],
        )?;
    }
    tx.commit()?;
    Ok(n > 0)
}

/// Every copy of the card `id` is one of, sold or not, itself included. Empty when there is no such card.
fn copies_of(c: &Connection, id: i64) -> rusqlite::Result<Vec<i64>> {
    let mut st = c.prepare_cached(&format!("SELECT p.id FROM products p WHERE {DUP_KEY} = (SELECT {DUP_KEY} FROM products p WHERE p.id=?1) ORDER BY p.id"))?;
    let v = st.query_map([id], |r| r.get(0))?.collect::<Result<Vec<i64>, _>>()?;
    Ok(v)
}

/// Put these cards in a binder, every copy of each, after the cards already in it. A card already there stays where it
/// is. Returns how many cards joined (copies of one card count once). An unknown binder takes nothing.
pub fn add_to_binder(c: &Connection, handle: &str, ids: &[i64]) -> rusqlite::Result<usize> {
    if !binder_exists(c, handle) {
        return Ok(0);
    }
    let tx = c.unchecked_transaction()?;
    let mut next: i64 = tx.query_row("SELECT COALESCE(MAX(position), -1) + 1 FROM collection_products WHERE collection=?1", [handle], |r| r.get(0))?;
    let mut added = 0;
    let mut done: Vec<i64> = vec![];
    for id in ids {
        if done.contains(id) {
            continue;
        }
        let copies = copies_of(&tx, *id)?;
        done.extend(copies.iter().copied());
        let mut joined = false;
        for k in &copies {
            joined |= tx.execute("INSERT OR IGNORE INTO collection_products(collection,product_id,position) VALUES(?1,?2,?3)", rusqlite::params![handle, k, next])? > 0;
        }
        if joined {
            added += 1;
            next += 1;
        }
    }
    tx.commit()?;
    Ok(added)
}

/// Take these cards (every copy of each) out of a binder. The cards themselves stay in the vault, and in any other
/// binder they are in. Returns how many cards left it.
pub fn remove_from_binder(c: &Connection, handle: &str, ids: &[i64]) -> rusqlite::Result<usize> {
    let tx = c.unchecked_transaction()?;
    let mut removed = 0;
    let mut done: Vec<i64> = vec![];
    for id in ids {
        if done.contains(id) {
            continue;
        }
        let copies = copies_of(&tx, *id)?;
        done.extend(copies.iter().copied());
        let mut left = false;
        for k in &copies {
            left |= tx.execute("DELETE FROM collection_products WHERE collection=?1 AND product_id=?2", rusqlite::params![handle, k])? > 0;
        }
        if left {
            removed += 1;
        }
    }
    // A card picked as the cover that has left the binder no longer covers it: the cover picks itself again.
    // An uploaded photo isn't a card and stays.
    tx.execute(
        "UPDATE collections SET image='' WHERE handle=?1 AND image<>'' AND image NOT LIKE '/uploads/b-%'
           AND NOT EXISTS (SELECT 1 FROM collection_products cp JOIN products p ON p.id=cp.product_id WHERE cp.collection=?1 AND p.image=collections.image)",
        [handle],
    )?;
    tx.commit()?;
    Ok(removed)
}

/// The order of the cards in a binder (drag and drop): `ids` names cards (any copy of each), first to last. Cards in the
/// binder that aren't named keep their order after them; names of cards not in the binder are ignored.
pub fn arrange_binder(c: &Connection, handle: &str, ids: &[i64]) -> rusqlite::Result<()> {
    let groups: Vec<Vec<i64>> = binder_cards(c, handle)?.iter().map(|p| p.copy_ids.split(',').filter_map(|x| x.trim().parse().ok()).collect()).collect();
    let mut order: Vec<usize> = vec![];
    for id in ids {
        if let Some(g) = groups.iter().position(|g| g.contains(id)) {
            if !order.contains(&g) {
                order.push(g);
            }
        }
    }
    order.extend((0..groups.len()).filter(|g| !order.contains(g)).collect::<Vec<_>>());
    let tx = c.unchecked_transaction()?;
    for (pos, g) in order.iter().enumerate() {
        for k in &groups[*g] {
            tx.execute("UPDATE collection_products SET position=?3 WHERE collection=?1 AND product_id=?2", rusqlite::params![handle, k, pos as i64])?;
        }
    }
    tx.commit()
}

/// Cards of the vault not in this binder yet, for its "Add cards" picker: a search by name, number or tag (the vault's
/// usual search), dearest first when nothing is typed. At most `PAGE_SIZE`.
pub fn binder_choices(c: &Connection, handle: &str, q: &str) -> rusqlite::Result<Vec<Product>> {
    let mut st = c.prepare_cached("SELECT 1 FROM collection_products WHERE collection=?1 AND product_id=?2")?;
    let mut out = vec![];
    for page in 0..6 {
        let (rows, _) = list(c, &Query { q: q.to_string(), sort: if q.trim().is_empty() { "price-desc".into() } else { String::new() }, page, ..Default::default() })?;
        let last = rows.len() < PAGE_SIZE;
        for p in rows {
            let ids: Vec<i64> = p.copy_ids.split(',').filter_map(|x| x.trim().parse().ok()).collect();
            let mut inside = false;
            for k in &ids {
                inside |= st.exists(rusqlite::params![handle, k])?;
            }
            if !inside {
                out.push(p);
            }
            if out.len() >= PAGE_SIZE {
                return Ok(out);
            }
        }
        if last {
            break;
        }
    }
    Ok(out)
}

/// One more copy of a card: same details, photo and binders; a new id and link. Returns the new id.
/// The new copy is for sale, even when the one it was copied from has sold.
pub fn duplicate(c: &Connection, id: i64) -> rusqlite::Result<Option<i64>> {
    c.execute_batch("BEGIN IMMEDIATE")?;
    let r = (|| {
        let Some(p) = product_by_id(c, id)? else { return Ok(None) };
        let nid: i64 = c.query_row("SELECT MAX(COALESCE(MAX(id),0),1000000)+1 FROM products", [], |r| r.get(0))?;
        c.execute(
            "INSERT INTO products(id,handle,title,body,tags,variant,price,compare_at,available,image,image_w,image_h,created_at,card_no,card_set,api_id,finish,price_updated,price_src,rarity,solo,market_php,market_at)
             SELECT ?1, ?2, title,body,tags,variant,price,compare_at,1,image,image_w,image_h,strftime('%Y-%m-%dT%H:%M:%S','now'),card_no,card_set,api_id,finish,price_updated,price_src,rarity,solo,market_php,market_at FROM products WHERE id=?3",
            rusqlite::params![nid, format!("{}-{nid}", slug(&p.title)), id],
        )?;
        // A copy stays beside its card in the owner's order.
        c.execute("UPDATE products SET position=(SELECT position FROM products WHERE id=?2) WHERE id=?1", [nid, id])?;
        c.execute("INSERT OR IGNORE INTO collection_products(collection,product_id,position,hidden) SELECT collection,?1,position,hidden FROM collection_products WHERE product_id=?2", rusqlite::params![nid, id])?;
        Ok(Some(nid))
    })();
    match r {
        Ok(v) => { c.execute_batch("COMMIT")?; Ok(v) }
        Err(e) => { let _ = c.execute_batch("ROLLBACK"); Err(e) }
    }
}

/// Number of different cards (copies of the same card count once).
pub fn distinct_cards(c: &Connection) -> rusqlite::Result<i64> {
    c.query_row(&format!("SELECT COUNT(DISTINCT {DUP_KEY}) FROM products p"), [], |r| r.get(0))
}

/// The binders this card is hidden in.
pub fn hidden_binders(c: &Connection, product_id: i64) -> rusqlite::Result<Vec<String>> {
    let mut st = c.prepare_cached("SELECT collection FROM collection_products WHERE product_id=?1 AND hidden=1")?;
    let v = st.query_map([product_id], |r| r.get(0))?.collect::<Result<Vec<String>, _>>()?;
    Ok(v)
}

pub fn binders_of(c: &Connection, product_id: i64) -> rusqlite::Result<Vec<String>> {
    let mut st = c.prepare("SELECT collection FROM collection_products WHERE product_id=?1")?;
    let v = st.query_map([product_id], |r| r.get(0))?.collect::<Result<Vec<String>, _>>()?;
    Ok(v)
}

pub struct Entry {
    pub id: Option<i64>,
    pub title: String,
    pub variant: String,
    pub price: f64,
    pub body: String,
    pub tags: String,
    pub image: Option<String>, // None = keep existing
    pub binders: Vec<String>,
    pub card_no: String,
    pub card_set: String,
    pub api_id: String,
    pub finish: String,
    pub price_updated: Option<String>, // None = keep existing
    pub price_src: String,
    pub rarity: String,                // empty = keep existing
    pub solo: bool,                    // edited on its own: stays a separate card from now on
}

fn slug(s: &str) -> String {
    let mut out = String::new();
    for ch in s.to_lowercase().chars() {
        if ch.is_ascii_alphanumeric() {
            out.push(ch);
        } else if !out.ends_with('-') {
            out.push('-');
        }
    }
    out.trim_matches('-').chars().take(60).collect()
}

/// Insert or update a hand-entered card and its binder membership. Returns (id, handle).
pub fn save_entry(c: &Connection, e: &Entry) -> rusqlite::Result<(i64, String)> {
    // One write transaction: picking the next id and inserting must not interleave with another save,
    // or two new cards saved at the same moment get the same id and the second overwrites the first.
    c.execute_batch("BEGIN IMMEDIATE")?;
    match save_entry_tx(c, e) {
        Ok(r) => {
            c.execute_batch("COMMIT")?;
            Ok(r)
        }
        Err(err) => {
            let _ = c.execute_batch("ROLLBACK");
            Err(err)
        }
    }
}

fn save_entry_tx(c: &Connection, e: &Entry) -> rusqlite::Result<(i64, String)> {
    let id = match e.id {
        Some(id) => id,
        None => c.query_row("SELECT MAX(COALESCE(MAX(id),0),1000000)+1 FROM products", [], |r| r.get(0))?,
    };
    let handle = format!("{}-{id}", slug(&e.title));
    let now = c.query_row("SELECT strftime('%Y-%m-%dT%H:%M:%S','now')", [], |r| r.get::<_, String>(0))?;
    c.execute(
        "INSERT INTO products(id,handle,title,body,tags,variant,price,available,image,created_at,card_no,card_set,api_id,finish,price_updated,price_src,rarity)
         VALUES(?1,?2,?3,?4,?5,?6,?7,1,COALESCE(?8,''),?9,?10,?11,?12,?13,COALESCE(?14,''),?15,?16)
         ON CONFLICT(id) DO UPDATE SET handle=?2,title=?3,body=?4,tags=?5,variant=?6,price=?7,
           image=COALESCE(?8,image),card_no=?10,card_set=?11,api_id=?12,finish=?13,
           price_updated=COALESCE(?14,price_updated),price_src=?15,rarity=CASE WHEN ?16<>'' THEN ?16 ELSE rarity END,
           solo=CASE WHEN ?17 THEN CAST(?1 AS TEXT) ELSE solo END",
        rusqlite::params![id, handle, e.title, e.body, e.tags, e.variant, e.price, e.image, now, e.card_no, e.card_set, e.api_id, e.finish, e.price_updated, e.price_src, e.rarity, e.solo],
    )?;
    // A card hidden in a binder stays hidden there after it is saved.
    let hid = hidden_binders(c, id)?;
    c.execute("DELETE FROM collection_products WHERE product_id=?1", [id])?;
    for b in &e.binders {
        if binder_exists(c, b) {
            c.execute("INSERT OR IGNORE INTO collection_products(collection,product_id,position,hidden) VALUES(?1,?2,0,?3)", rusqlite::params![b, id, hid.contains(b)])?;
        }
    }
    Ok((id, handle))
}

/// Today's Near Mint market price for every copy of a catalogue card (the SRP is worked out from it).
pub fn set_market(c: &Connection, api_id: &str, php: f64, now: i64) -> rusqlite::Result<usize> {
    c.execute("UPDATE products SET market_php=?2, market_at=?3 WHERE api_id=?1", rusqlite::params![api_id, php, now])
}

/// Catalogue cards whose market price is the oldest (or never looked up): (api_id, finish), one per card.
pub fn stale_market(c: &Connection, limit: i64, older_than: i64) -> rusqlite::Result<Vec<(String, String)>> {
    let mut st = c.prepare("SELECT api_id, MIN(finish) FROM products WHERE api_id<>'' AND market_at<?2 GROUP BY api_id ORDER BY MIN(market_at), api_id LIMIT ?1")?;
    let v = st.query_map(rusqlite::params![limit, older_than], |r| Ok((r.get(0)?, r.get(1)?)))?.collect::<Result<_, _>>()?;
    Ok(v)
}

/// Copies of this card the vault still has for sale (same card, condition, finish and price).
pub fn copies_for_sale(c: &Connection, id: i64) -> rusqlite::Result<i64> {
    c.query_row(
        &format!("SELECT COUNT(*) FROM products p WHERE p.available=1 AND {DUP_KEY} = (SELECT {DUP_KEY} FROM products p WHERE p.id=?1)"),
        [id],
        |r| r.get(0),
    )
}

/// This card and every identical copy of it still for sale (same card, condition, finish and price), so one edit
/// on the card's page keeps the copies alike.
pub fn sale_copy_ids(c: &Connection, id: i64) -> rusqlite::Result<Vec<i64>> {
    let mut st = c.prepare(&format!("SELECT p.id FROM products p WHERE p.id=?1 OR (p.available=1 AND {DUP_KEY} = (SELECT {DUP_KEY} FROM products p WHERE p.id=?1)) ORDER BY p.id=?1 DESC, p.id"))?;
    let v = st.query_map([id], |r| r.get(0))?.collect::<Result<Vec<i64>, _>>()?;
    Ok(v)
}

/// The copy a cart line or an order should take: this one while it's for sale, else another copy of the same card
/// (same card, condition, finish and price) that still is. None when no copy of it is for sale. A buyer who added a
/// card that has since sold keeps it in the cart while identical copies remain.
pub fn sale_copy(c: &Connection, id: i64) -> rusqlite::Result<Option<i64>> {
    c.query_row(
        &format!(
            "SELECT p.id FROM products p WHERE p.available=1 AND {DUP_KEY} = (SELECT {DUP_KEY} FROM products p WHERE p.id=?1)
             ORDER BY (p.id=?1) DESC, p.id LIMIT 1"
        ),
        [id],
        |r| r.get(0),
    )
    .optional()
}

/// Copies of this card the vault can still promise: copies for sale, less the ones in open orders (waiting or accepted).
/// `except_order` is an order being answered: its own copies don't count against it, and of the orders still waiting
/// only older ones come first (first come, first served). 0 = a new order: every open order counts.
/// Needs the store's tables (`sellers::migrate`).
pub fn vault_left(c: &Connection, id: i64, except_order: i64) -> rusqlite::Result<i64> {
    let have = copies_for_sale(c, id)?;
    let held: i64 = c.query_row(
        &format!(
            "SELECT COALESCE(SUM(i.qty),0) FROM vault_order_items i JOIN vault_orders o ON o.id=i.order_id JOIN products p ON p.id=i.product_id
             WHERE o.id<>?2 AND (o.status='Confirmed' OR (o.status='Pending' AND (?2=0 OR o.id<?2)))
               AND {DUP_KEY} = (SELECT {DUP_KEY} FROM products p WHERE p.id=?1)"
        ),
        rusqlite::params![id, except_order],
        |r| r.get(0),
    )?;
    Ok((have - held).max(0))
}

/// Which copies count as the same card (same card, condition, finish and price). None if the card is gone.
pub fn copy_key(c: &Connection, id: i64) -> rusqlite::Result<Option<String>> {
    c.query_row(&format!("SELECT {DUP_KEY} FROM products p WHERE p.id=?1"), [id], |r| r.get(0)).optional()
}

/// `n` copies of this card are sold: they stop being for sale (the card itself stays, as the vault's record of it).
pub fn mark_sold(c: &Connection, id: i64, n: i64) -> rusqlite::Result<usize> {
    c.execute(
        &format!("UPDATE products SET available=0 WHERE id IN (SELECT p.id FROM products p WHERE p.available=1 AND {DUP_KEY} = (SELECT {DUP_KEY} FROM products p WHERE p.id=?1) ORDER BY (p.id=?1) DESC, p.id LIMIT ?2)"),
        rusqlite::params![id, n.max(0)],
    )
}

/// Quick edits from My cards: price, description, condition. They apply to every copy of the card, like the − and ＋ buttons. A price typed by hand isn't a market price any more.
pub fn quick_edit(c: &Connection, ids: &[i64], price: Option<f64>, price_src: Option<&str>, notes: Option<&str>, condition: Option<&str>, tags: Option<&[String]>) -> rusqlite::Result<()> {
    c.execute_batch("BEGIN IMMEDIATE")?;
    let r = (|| {
        for id in ids {
            if let Some(v) = price {
                let src = price_src.unwrap_or("");
                let now: String = if src == "suggested" || src == "market" { c.query_row("SELECT strftime('%Y-%m-%d','now')", [], |r| r.get(0)).unwrap_or_default() } else { String::new() };
                c.execute("UPDATE products SET price=?2, price_src=?3, price_updated=?4 WHERE id=?1", rusqlite::params![id, v, src, now])?;
            }
            if let Some(n) = notes {
                c.execute("UPDATE products SET body=?2 WHERE id=?1", rusqlite::params![id, n])?;
            }
            if let Some(v) = condition {
                c.execute("UPDATE products SET variant=?2 WHERE id=?1", rusqlite::params![id, v])?;
            }
            if let Some(list) = tags {
                // The site's own tags (binder-…, set-… and so on) stay; the owner's typed ones are replaced.
                let now: String = c.query_row("SELECT tags FROM products WHERE id=?1", [id], |r| r.get(0)).optional()?.unwrap_or_default();
                let mut all: Vec<String> = now.split(',').map(str::trim).filter(|t| !t.is_empty() && !tag_for_people(t)).map(str::to_string).collect();
                all.extend(list.iter().cloned());
                c.execute("UPDATE products SET tags=?2 WHERE id=?1", rusqlite::params![id, all.join(", ")])?;
            }
        }
        Ok(())
    })();
    match r {
        Ok(()) => c.execute_batch("COMMIT"),
        Err(e) => {
            let _ = c.execute_batch("ROLLBACK");
            Err(e)
        }
    }
}

/// True while a card or binder cover still uses this picture. Copies of a card share one file.
pub fn image_in_use(c: &Connection, path: &str) -> rusqlite::Result<bool> {
    c.query_row("SELECT EXISTS(SELECT 1 FROM products WHERE image=?1) OR EXISTS(SELECT 1 FROM collections WHERE image=?1)", [path], |r| r.get(0))
}

/// Uploaded card pictures with the catalogue card they came from.
pub fn catalogue_uploads(c: &Connection) -> rusqlite::Result<Vec<(String, String)>> {
    let mut st = c.prepare("SELECT DISTINCT image, api_id FROM products WHERE image LIKE '/uploads/%' AND api_id<>''")?;
    let v = st.query_map([], |r| Ok((r.get(0)?, r.get(1)?)))?.collect::<Result<Vec<_>, _>>()?;
    Ok(v)
}

pub fn replace_image(c: &Connection, old: &str, new: &str) -> rusqlite::Result<()> {
    c.execute("UPDATE products SET image=?2 WHERE image=?1", [old, new])?;
    Ok(())
}

/// A copy is about to be deleted. Open vault orders that point at it move to another copy of the same card,
/// so the order keeps its place in line and can still be accepted. With no other copy, the line stays as it is.
pub fn repoint_open_orders(c: &Connection, id: i64) -> rusqlite::Result<()> {
    let has_orders: bool = c.query_row("SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='vault_order_items')", [], |r| r.get(0))?;
    if !has_orders {
        return Ok(());
    }
    c.execute(
        &format!(
            "UPDATE vault_order_items SET product_id=COALESCE((SELECT p.id FROM products p WHERE p.id<>?1 AND {DUP_KEY}=(SELECT {DUP_KEY} FROM products p WHERE p.id=?1) ORDER BY p.available DESC, p.id LIMIT 1), product_id)
             WHERE product_id=?1 AND order_id IN (SELECT id FROM vault_orders WHERE status IN ('Pending','Confirmed'))"
        ),
        [id],
    )?;
    Ok(())
}

pub fn delete_entry(c: &Connection, id: i64) -> rusqlite::Result<()> {
    repoint_open_orders(c, id)?;
    c.execute("DELETE FROM collection_products WHERE product_id=?1", [id])?;
    c.execute("DELETE FROM products WHERE id=?1", [id])?;
    Ok(())
}

pub fn product_by_id(c: &Connection, id: i64) -> rusqlite::Result<Option<Product>> {
    let mut st = c.prepare(&format!("SELECT {COLS} FROM products p WHERE p.id=?"))?;
    let mut it = st.query_map([id], map)?;
    it.next().transpose()
}

/// Existing cards with the same (case-insensitive) name, or containing it, excluding `exclude_id`.
pub fn similar(c: &Connection, title: &str, exclude_id: i64) -> rusqlite::Result<Vec<(i64, String)>> {
    let like = format!("%{}%", title.replace('\\', "\\\\").replace('%', "\\%").replace('_', "\\_"));
    let mut st = c.prepare(
        "SELECT id,title FROM products WHERE id<>?1 AND (lower(title)=lower(?2) OR title LIKE ?3 ESCAPE '\\')
         ORDER BY (lower(title)=lower(?2)) DESC, id DESC LIMIT 3",
    )?;
    let v = st.query_map(rusqlite::params![exclude_id, title, like], |r| Ok((r.get(0)?, r.get(1)?)))?.collect::<Result<Vec<_>, _>>()?;
    Ok(v)
}

pub fn total_value(c: &Connection) -> rusqlite::Result<f64> {
    c.query_row("SELECT COALESCE(SUM(price),0) FROM products", [], |r| r.get(0))
}

/// Every product id matching the filters (for "select all matching"). Capped for safety.
pub fn ids(c: &Connection, q: &Query) -> rusqlite::Result<Vec<i64>> {
    let mut wh: Vec<String> = vec!["1=1".into()];
    let mut args: Vec<Value> = vec![];
    let mut join = String::new();
    if let Some(col) = &q.collection {
        join = " JOIN collection_products cp ON cp.product_id=p.id".into();
        wh.push("cp.collection=?".into());
        args.push(Value::Text(col.clone()));
    }
    for term in q.q.split_whitespace().take(6) {
        wh.push("(p.title LIKE ? ESCAPE '\\' OR p.tags LIKE ? ESCAPE '\\')".into());
        let like = format!("%{}%", term.replace('\\', "\\\\").replace('%', "\\%").replace('_', "\\_"));
        args.push(Value::Text(like.clone()));
        args.push(Value::Text(like));
    }
    let sql = format!("SELECT DISTINCT p.id FROM products p{join} WHERE {} LIMIT 5000", wh.join(" AND "));
    let mut st = c.prepare(&sql)?;
    let v = st.query_map(params_from_iter(args.iter()), |r| r.get(0))?.collect::<Result<Vec<i64>, _>>()?;
    Ok(v)
}

/* ---------- the owner's dashboard ---------- */

/// What a description holding only a condition should become: "LP-NM" is a condition, "Poke ball holo, LP-NM" is a note.
pub fn condition_in_note(note: &str) -> Option<&'static str> {
    let t: String = note.trim().to_lowercase().split_whitespace().collect::<Vec<_>>().join(" ");
    let t = t.replace(" - ", "-").replace(" / ", "-").replace('/', "-").replace("dmg", "damaged");
    Some(match t.as_str() {
        "nm" | "near mint" | "mint" => "Near Mint",
        "lp-nm" | "nm-lp" => "LP-NM",
        "lp" | "lightly played" => "Lightly Played",
        "mp-lp" | "lp-mp" => "MP-LP",
        "mp" | "moderately played" => "Moderately Played",
        "hp-mp" | "mp-hp" => "HP-MP",
        "hp" | "heavily played" => "Heavily Played",
        "damaged-hp" | "hp-damaged" => "Damaged-HP",
        "damaged" => "Damaged",
        "sealed" => "Sealed",
        _ => return None,
    })
}

/// Cards whose whole description is a condition: (id, title, the note, the condition it means).
pub fn condition_notes(c: &Connection) -> rusqlite::Result<Vec<(i64, String, String, String)>> {
    let mut st = c.prepare("SELECT id,title,body FROM products WHERE body<>'' AND length(body)<=40 ORDER BY id DESC")?;
    let rows = st.query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, String>(1)?, r.get::<_, String>(2)?)))?;
    let mut out = vec![];
    for row in rows {
        let (id, title, body) = row?;
        if let Some(cond) = condition_in_note(&body) {
            out.push((id, title, body.trim().to_string(), cond.to_string()));
        }
    }
    Ok(out)
}

/// Moves each of those into the card's condition and clears the description. Older cards keep their finish and rarity.
pub fn move_condition_notes(c: &Connection) -> rusqlite::Result<usize> {
    let list = condition_notes(c)?;
    let tx = c.unchecked_transaction()?;
    for (id, _, _, cond) in &list {
        let variant: String = tx.query_row("SELECT variant FROM products WHERE id=?1", [id], |r| r.get(0))?;
        let mut parts: Vec<String> = variant.split(" / ").map(str::to_string).collect();
        if parts.len() > 1 { parts[0] = cond.clone(); } else { parts = vec![cond.clone()]; }
        tx.execute("UPDATE products SET variant=?2, body='' WHERE id=?1", rusqlite::params![id, parts.join(" / ")])?;
    }
    tx.commit()?;
    Ok(list.len())
}

/// How many cards came in since some time ago (an SQLite modifier like "-7 days"), and what they're worth.
pub fn added_since(c: &Connection, ago: &str) -> rusqlite::Result<(i64, f64)> {
    c.query_row("SELECT COUNT(*), COALESCE(SUM(price),0) FROM products WHERE created_at >= strftime('%Y-%m-%dT%H:%M:%S','now',?1)", [ago], |r| Ok((r.get(0)?, r.get(1)?)))
}

/// Cards added each day for the last `days` days, oldest first, every day listed.
pub fn added_per_day(c: &Connection, days: i64) -> rusqlite::Result<Vec<(String, i64)>> {
    let mut st = c.prepare(
        "WITH RECURSIVE d(day) AS (SELECT date('now', ?1) UNION ALL SELECT date(day,'+1 day') FROM d WHERE day < date('now'))
         SELECT d.day, (SELECT COUNT(*) FROM products p WHERE substr(p.created_at,1,10)=d.day) FROM d",
    )?;
    let v = st.query_map([format!("-{} days", days - 1)], |r| Ok((r.get(0)?, r.get(1)?)))?.collect::<Result<Vec<_>, _>>()?;
    Ok(v)
}

/// Each binder with its number of cards and their value, most valuable first.
pub fn binder_values(c: &Connection) -> rusqlite::Result<Vec<(String, String, i64, f64)>> {
    let mut st = c.prepare(
        "SELECT c.title, c.handle, COUNT(p.id), COALESCE(SUM(p.price),0) FROM collections c
         JOIN collection_products cp ON cp.collection=c.handle JOIN products p ON p.id=cp.product_id
         GROUP BY c.handle ORDER BY 4 DESC",
    )?;
    let v = st.query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?)))?.collect::<Result<Vec<_>, _>>()?;
    Ok(v)
}

/// The cards opened most often, with how many times.
pub fn most_viewed(c: &Connection, limit: i64) -> rusqlite::Result<Vec<(Product, i64)>> {
    let mut st = c.prepare(&format!("SELECT {COLS}, p.hits FROM products p WHERE p.hits>0 ORDER BY p.hits DESC, p.id DESC LIMIT ?1"))?;
    let v = st.query_map([limit], |r| Ok((map(r)?, r.get(NCOLS)?)))?.collect::<Result<Vec<_>, _>>()?;
    Ok(v)
}

/// Cards missing a photo or a price: how many, and the first few.
pub fn missing(c: &Connection, what: &str, limit: i64) -> rusqlite::Result<(i64, Vec<Product>)> {
    let wh = if what == "photo" { "p.image=''" } else { "p.price<=0" };
    let n = c.query_row(&format!("SELECT COUNT(*) FROM products p WHERE {wh}"), [], |r| r.get(0))?;
    let mut st = c.prepare(&format!("SELECT {COLS} FROM products p WHERE {wh} ORDER BY p.id DESC LIMIT ?1"))?;
    let v = st.query_map([limit], map)?.collect::<Result<Vec<_>, _>>()?;
    Ok((n, v))
}

/// What visitors type into search most.
pub fn top_searches(c: &Connection, limit: i64) -> rusqlite::Result<Vec<(String, i64)>> {
    let mut st = c.prepare("SELECT term, n FROM search_log ORDER BY n DESC, last DESC LIMIT ?1")?;
    let v = st.query_map([limit], |r| Ok((r.get(0)?, r.get(1)?)))?.collect::<Result<Vec<_>, _>>()?;
    Ok(v)
}

#[cfg(test)]
mod dashboard_tests {
    use super::*;

    #[test]
    fn the_owners_order() {
        let c = Connection::open_in_memory().unwrap();
        register_set_code(&c).unwrap();
        c.execute_batch(SCHEMA).unwrap();
        migrate(&c).unwrap();
        for (i, t) in ["A", "B", "C", "D"].iter().enumerate() {
            c.execute("INSERT INTO products(id,handle,title,created_at) VALUES(?1,?2,?2,?3)", rusqlite::params![i as i64 + 1, t, format!("2026-01-0{}T00:00:00", i + 1)]).unwrap();
        }
        let order = |c: &Connection| list(c, &Query::default()).unwrap().0.iter().map(|p| p.title.clone()).collect::<Vec<_>>().join("");
        assert_eq!(order(&c), "DCBA", "newest first to begin with");
        reorder_groups(&c, &[vec![2], vec![4], vec![3]]).unwrap();
        assert_eq!(order(&c), "BDCA", "the dragged three swap among their own places; A stays put");
        let copy = duplicate(&c, 4).unwrap().unwrap();
        assert!(copy > 4);
        assert_eq!(list(&c, &Query::default()).unwrap().0.len(), 4, "the copy joins its card");
        assert_eq!(order(&c), "BDCA", "a copy doesn't move its card");
        c.execute("INSERT INTO products(id,handle,title,created_at) VALUES(9,'E','E','2026-02-01T00:00:00')", []).unwrap();
        assert_eq!(order(&c), "EBDCA", "a new card goes to the top");
        groups_to_top(&c, &[vec![3], vec![1]]).unwrap();
        assert_eq!(order(&c), "CAEBD", "a home row arranged from another sort puts its cards first, in the dragged order");
        assert_eq!(clean_tags(&["Grail".into(), "grail".into(), "  for, trade ".into(), "binder-x".into(), "".into()]), vec!["Grail".to_string(), "for trade".to_string()]);
    }

    #[test]
    fn a_table_sorts_by_one_or_two_of_its_columns() {
        // Reading the address: only columns the table names, each once, two at most.
        let cols = [("price", "price {dir}"), ("card", "title COLLATE NOCASE {dir}"), ("copies", "qty {dir}")];
        assert_eq!(column_sort("price:desc", &cols).as_deref(), Some("price DESC"));
        assert_eq!(column_sort("price:desc,card:asc", &cols).as_deref(), Some("price DESC, title COLLATE NOCASE ASC"));
        assert_eq!(column_sort("card:asc,price:desc,copies:asc", &cols).as_deref(), Some("title COLLATE NOCASE ASC, price DESC"), "two at most");
        assert_eq!(column_sort("price:desc,price:asc", &cols).as_deref(), Some("price DESC"), "a column once");
        assert_eq!(column_sort("price:sideways", &cols).as_deref(), Some("price ASC"), "anything but desc is upwards");
        assert_eq!(column_sort("id; DROP TABLE products:desc,card:desc", &cols).as_deref(), Some("title COLLATE NOCASE DESC"), "unknown columns are skipped");
        assert!(column_sort("", &cols).is_none() && column_sort("price-desc", &cols).is_none() && column_sort("newest", &cols).is_none());
        assert_eq!(clean_column_sort(" price:DESC , card:up, tags:desc", &CARD_SORT_COLUMNS), "price:desc,card:asc");
        assert_eq!(clean_column_sort("price:desc,price:asc", &CARD_SORT_COLUMNS), "price:desc");
        assert_eq!(clean_column_sort("\"><script>:desc,newest", &CARD_SORT_COLUMNS), "", "nothing but the table's own columns comes back");
        // Every name the page may send has its SQL.
        for k in CARD_SORT_COLUMNS {
            assert!(column_sort(&format!("{k}:asc"), &card_columns().iter().map(|(k, v)| (*k, v.as_str())).collect::<Vec<_>>()).is_some(), "{k}");
        }

        // And on the cards themselves.
        let c = Connection::open_in_memory().unwrap();
        register_set_code(&c).unwrap();
        c.execute_batch(SCHEMA).unwrap();
        migrate(&c).unwrap();
        let rows = [(1, "Eevee", "Near Mint", 50.0, "", ""), (2, "Abra", "Lightly Played", 50.0, "from a booster", "psychic"), (3, "Zubat", "Damaged", 5.0, "", "bat"), (4, "Mew", "Near Mint", 900.0, "the grail", "")];
        for (id, title, variant, price, body, tags) in rows {
            c.execute(
                "INSERT INTO products(id,handle,title,variant,price,body,tags,created_at) VALUES(?1,?2,?2,?3,?4,?5,?6,'2026-01-01T00:00:00')",
                rusqlite::params![id, title, variant, price, body, tags],
            )
            .unwrap();
        }
        duplicate(&c, 3).unwrap().unwrap(); // two copies of Zubat
        let by = |sort: &str| list(&c, &Query { sort: sort.into(), ..Default::default() }).unwrap().0.iter().map(|p| p.title.chars().next().unwrap()).collect::<String>();
        assert_eq!(by("price:desc,card:asc"), "MAEZ", "dearest first; the two at 50 by name");
        assert_eq!(by("price:asc,card:desc"), "ZEAM");
        assert_eq!(by("cond:asc,price:desc"), "MEAZ", "best condition first, not by the alphabet; the Near Mints by price");
        assert_eq!(by("cond:desc"), "ZAEM");
        assert_eq!(by("copies:desc,card:asc"), "ZAEM", "the card with two copies first");
        assert_eq!(by("desc:asc"), "AMEZ", "cards with no description go last");
        assert_eq!(by("desc:desc"), "MAEZ", "either way");
        assert_eq!(by("tags:asc,card:asc"), "ZAEM");
        assert_eq!(by("nonsense:asc"), by(""), "an unknown column leaves the owner's order");
        assert_eq!(list(&c, &Query { sort: "price:desc".into(), ..Default::default() }).unwrap().1, 4, "sorting never changes how many cards there are");
    }

    /// Different cards that share a rarity must never count as copies of each other.
    /// (A shifted column once grouped every "Common" Pikachu from every set into one card.)
    #[test]
    fn copies_group_by_card_not_by_rarity() {
        let c = Connection::open_in_memory().unwrap();
        register_set_code(&c).unwrap();
        c.execute_batch(SCHEMA).unwrap();
        migrate(&c).unwrap();
        assert_eq!(COLS.split(',').count(), NCOLS, "NCOLS must match COLS");
        let add = |id: i64, title: &str, api: &str, price: f64| {
            c.execute(
                "INSERT INTO products(id,handle,title,api_id,price,rarity,variant,created_at,hits) VALUES(?1,?2,?3,?4,?5,'Common','Near Mint','2026-01-01T00:00:00',?1)",
                rusqlite::params![id, format!("h{id}"), title, api, price],
            )
            .unwrap();
        };
        add(1, "Pikachu - 058/102 - Base Set", "base1-58", 50.0);
        add(2, "Pikachu - 060/064 - Jungle", "base2-60", 40.0);
        add(3, "Pikachu - 058/102 - Base Set", "base1-58", 50.0); // a real second copy of card 1
        let tsv = catalogue(&c).unwrap();
        let card_lines = tsv.lines().filter(|l| l.starts_with("C\t")).count();
        assert_eq!(card_lines, 2, "two different Pikachus, one with two copies:\n{tsv}");
        let p1 = product_by_id(&c, 1).unwrap().unwrap();
        let v = versions(&c, &p1).unwrap();
        assert_eq!(v.len(), 1);
        assert_eq!(v[0].qty, 2, "Base Set Pikachu has two copies");
        let p2 = product_by_id(&c, 2).unwrap().unwrap();
        assert_eq!(versions(&c, &p2).unwrap()[0].qty, 1, "Jungle Pikachu is its own card");
        let mv = most_viewed(&c, 5).unwrap();
        assert_eq!(mv[0].1, 3, "view counts are read from the hits column");
        let (rows, total) = list(&c, &Query::default()).unwrap();
        assert_eq!(total, 2);
        assert_eq!(rows.iter().map(|p| p.qty).sum::<i64>(), 3);

        // A sold copy is never what the finder offers: the count is copies for sale, and a copy for sale stands for the card.
        let base = |tsv: &str| vault_search::parse(tsv).1.into_iter().find(|x| x.title.contains("Base Set")).unwrap();
        assert_eq!((base(&tsv).handle, base(&tsv).qty), ("h3".to_string(), 2), "the newest copy leads while both are for sale");
        mark_sold(&c, 3, 1).unwrap();
        let tsv = catalogue(&c).unwrap();
        assert_eq!((base(&tsv).handle, base(&tsv).qty), ("h1".to_string(), 1), "the copy still for sale takes over");
        let (rows, _) = list(&c, &Query::default()).unwrap();
        assert!(rows.iter().any(|p| p.handle == "h1" && p.available), "the lists show the copy for sale too");
        // Tiles, the product page, its versions, its canonical address and the sitemap count and point at what's for sale.
        let (rows, _) = list(&c, &Query::default()).unwrap();
        assert_eq!(rows.iter().find(|p| p.handle == "h1").unwrap().qty, 1, "a sold copy isn't 'in the vault'");
        let p3 = product_by_id(&c, 3).unwrap().unwrap();
        assert_eq!(copies(&c, &p3).unwrap(), 1);
        let v = versions(&c, &p3).unwrap();
        assert_eq!((v[0].qty, v[0].handle.as_str()), (1, "h1"));
        assert_eq!(canonical_handle(&c, &p3).unwrap(), "h1");
        assert!(sitemap_cards(&c).unwrap().iter().any(|x| x.0 == "h1"));
        assert!(!sitemap_cards(&c).unwrap().iter().any(|x| x.0 == "h3"));
        mark_sold(&c, 1, 1).unwrap();
        let tsv = catalogue(&c).unwrap();
        assert_eq!(base(&tsv).qty, 0, "all sold: still listed, but nothing to buy");
        assert_eq!(canonical_handle(&c, &p3).unwrap(), "h1", "all sold: the first copy, as before");
        assert_eq!(copies(&c, &p3).unwrap(), 0);
        assert_eq!(tsv.lines().filter(|l| l.starts_with("C\t")).count(), 2);
    }

    /// The Vault page's copy of the catalogue dates each card by its newest copy; `/cards.tsv` stays as it was.
    #[test]
    fn the_vault_page_file_dates_each_card_by_its_newest_copy() {
        let c = Connection::open_in_memory().unwrap();
        register_set_code(&c).unwrap();
        c.execute_batch(SCHEMA).unwrap();
        migrate(&c).unwrap();
        for (id, title, api, at) in [(1, "Pikachu - 058/102 - Base Set", "base1-58", "2026-01-01T00:00:00"), (2, "Mew - 8/9", "x-8", "2026-02-01T00:00:00"), (3, "Pikachu - 058/102 - Base Set", "base1-58", "2026-03-01T00:00:00")] {
            c.execute(
                "INSERT INTO products(id,handle,title,api_id,price,variant,created_at) VALUES(?1,?2,?3,?4,50,'Near Mint',?5)",
                rusqlite::params![id, format!("h{id}"), title, api, at],
            )
            .unwrap();
        }
        let (plain, dated) = (catalogue(&c).unwrap(), catalogue_dated(&c).unwrap());
        assert!(!plain.lines().any(|l| l.starts_with("T\t")), "no dates in /cards.tsv:\n{plain}");
        let undated: String = dated.lines().filter(|l| !l.starts_with("T\t")).map(|l| format!("{l}\n")).collect();
        assert_eq!(undated, plain, "the same lines, with a date after each card");
        let when = |t: &str| vault_search::parse(&dated).1.into_iter().find(|x| x.title.starts_with(t)).map(|x| x.time);
        assert_eq!(when("Pikachu"), Some(1_772_323_200), "two copies: the newer one's day, 1 March 2026");
        assert_eq!(when("Mew"), Some(1_769_904_000), "1 February 2026");
        assert!(vault_search::parse(&plain).1.iter().all(|x| x.time == 0));
    }

    /// Sorting by set: release date from the set code, else the set's name; unknown sets last.
    #[test]
    fn sorting_by_set_release_date() {
        let c = Connection::open_in_memory().unwrap();
        register_set_code(&c).unwrap();
        c.execute_batch(SCHEMA).unwrap();
        migrate(&c).unwrap();
        assert_eq!(set_code("tcgdex:sv08-053"), "sv08");
        assert_eq!(set_code("tcgdex:me02.5-012"), "me02.5");
        assert_eq!(set_code("own:abc"), "");
        let add = |id: i64, title: &str, api: &str, set: &str| {
            c.execute("INSERT INTO products(id,handle,title,api_id,card_set,created_at) VALUES(?1,?2,?3,?4,?5,'2026-01-01T00:00:00')", rusqlite::params![id, format!("h{id}"), title, api, set]).unwrap();
        };
        add(1, "New", "tcgdex:me02-001", "Phantasmal Flames");
        add(2, "Old", "tcgdex:base1-004", "Base Set");
        add(3, "Mid", "", "Surging Sparks");
        add(4, "Unknown", "tcgdex:zzz-001", "Mystery");
        save_set(&c, "me02", "Phantasmal Flames", "Mega Evolution", "2025-11-14").unwrap();
        save_set(&c, "base1", "Base Set", "Base", "1999-01-09").unwrap();
        save_set(&c, "sv08", "Surging Sparks", "Scarlet & Violet", "2024-11-08").unwrap();
        let titles = |sort: &str| list(&c, &Query { sort: sort.into(), ..Default::default() }).unwrap().0.iter().map(|p| p.title.clone()).collect::<Vec<_>>().join(",");
        assert_eq!(titles("set-old"), "Old,Mid,New,Unknown");
        assert_eq!(titles("set-new"), "New,Mid,Old,Unknown");
        assert_eq!(sets_to_fetch(&c).unwrap(), vec!["zzz".to_string()]);
        assert!(set_names_to_fetch(&c).unwrap().is_empty(), "Surging Sparks is known by name");
    }

    #[test]
    fn the_srp_follows_the_condition_and_never_the_owners_price() {
        let mut p = Product { id: 1, handle: "x".into(), title: "Pikachu".into(), body: String::new(), tags: String::new(), variant: "Lightly Played".into(), price: 999.0, compare_at: None, available: true, image: String::new(), image_w: 0, image_h: 0, card_no: String::new(), card_set: String::new(), api_id: "tcgdex:base1-58".into(), finish: String::new(), price_updated: String::new(), price_src: String::new(), rarity: String::new(), market_php: 0.0, qty: 1, copy_ids: String::new() };
        assert_eq!(p.srp_line(), "SRP: no market price yet");
        p.market_php = 100.0;
        assert_eq!(p.srp(), Some(80.0));
        assert_eq!(p.srp_line(), "SRP ₱80 · Lightly Played (80% of Near Mint ₱100)");
        assert_eq!(p.price, 999.0, "the owner's price is untouched");
        p.variant = String::new();
        assert_eq!(p.srp(), Some(100.0), "no condition written means Near Mint");
        p.variant = "PSA 10".into();
        assert_eq!(p.srp(), None);
        assert!(p.srp_line().starts_with("Graded"));
        p.api_id.clear();
        assert_eq!(p.srp_line(), "", "own photos have no SRP");
    }

    #[test]
    fn conditions_typed_as_notes() {
        assert_eq!(condition_in_note("LP-NM"), Some("LP-NM"));
        assert_eq!(condition_in_note(" lp - nm "), Some("LP-NM"));
        assert_eq!(condition_in_note("MP"), Some("Moderately Played"));
        assert_eq!(condition_in_note("HP-MP"), Some("HP-MP"));
        assert_eq!(condition_in_note("dmg-hp"), Some("Damaged-HP"));
        assert_eq!(condition_in_note("Sealed"), Some("Sealed"));
        assert_eq!(condition_in_note("Poke ball holo, LP-NM"), None);
        assert_eq!(condition_in_note("W/ crease"), None);
    }

    #[test]
    fn old_prices_say_where_they_came_from_once() {
        let c = Connection::open_in_memory().unwrap();
        c.execute_batch(SCHEMA).unwrap();
        // A database from before price_src: the columns exist, the rows don't say, and the flag isn't set yet.
        migrate(&c).unwrap();
        c.execute("DELETE FROM settings WHERE key='price_src_v'", []).unwrap();
        let add = |id: i64, api: &str, upd: &str, src: &str| {
            c.execute("INSERT INTO products(id,handle,title,api_id,price_updated,price_src) VALUES(?1,?1,'x',?2,?3,?4)", rusqlite::params![id, api, upd, src]).unwrap();
        };
        add(1, "tcgdex:a-1", "2026-11-10", "");
        add(2, "tcgdex:a-1", "", "");
        add(3, "", "2026-11-10", "");
        add(4, "tcgdex:a-1", "2026-11-10", "market");
        migrate(&c).unwrap();
        let src = |id: i64| -> String { c.query_row("SELECT price_src FROM products WHERE id=?1", [id], |r| r.get(0)).unwrap() };
        assert_eq!(src(1), "suggested", "the old nightly job repriced it, so it keeps following the market");
        assert_eq!(src(2), "own");
        assert_eq!(src(3), "own");
        assert_eq!(src(4), "market");
        add(5, "tcgdex:a-1", "2026-11-10", "");
        migrate(&c).unwrap();
        assert_eq!(src(5), "", "only once");
    }
}

/// Typed tags, tidied: no commas inside, short, no repeats, at most twelve.
pub fn clean_tags(list: &[String]) -> Vec<String> {
    let mut out: Vec<String> = vec![];
    for t in list {
        let t: String = t.replace(',', " ").split_whitespace().collect::<Vec<_>>().join(" ").chars().filter(|c| !c.is_control()).take(30).collect();
        if !t.is_empty() && tag_for_people(&t) && !out.iter().any(|o| o.eq_ignore_ascii_case(&t)) {
            out.push(t);
        }
        if out.len() >= 12 {
            break;
        }
    }
    out
}

/// The owner dragged cards into a new order. Each group is one card's copies, top to bottom.
/// The groups take over the places they held between them, so cards that weren't on screen keep theirs.
/// These groups go to the very top of the owner's order, in the order given; everything else keeps its place below them.
pub fn groups_to_top(c: &Connection, groups: &[Vec<i64>]) -> rusqlite::Result<()> {
    let tx = c.unchecked_transaction()?;
    let first: f64 = tx.query_row("SELECT COALESCE(MIN(position), 0) FROM products", [], |r| r.get(0))?;
    let n = groups.len() as f64;
    for (i, g) in groups.iter().enumerate() {
        for id in g {
            tx.execute("UPDATE products SET position=?2 WHERE id=?1", rusqlite::params![id, first - n + i as f64])?;
        }
    }
    tx.commit()
}

pub fn reorder_groups(c: &Connection, groups: &[Vec<i64>]) -> rusqlite::Result<()> {
    let tx = c.unchecked_transaction()?;
    let mut slots: Vec<f64> = vec![];
    for g in groups {
        let mut best: Option<f64> = None;
        for id in g {
            let p: Option<f64> = tx.query_row("SELECT position FROM products WHERE id=?1", [id], |r| r.get(0)).optional()?;
            if let Some(p) = p {
                best = Some(best.map_or(p, |b: f64| b.min(p)));
            }
        }
        slots.push(best.unwrap_or(f64::MAX));
    }
    slots.sort_by(f64::total_cmp);
    // Two groups that somehow share a place get pulled apart, keeping the new order.
    for i in 1..slots.len() {
        if slots[i] <= slots[i - 1] {
            slots[i] = slots[i - 1] + 0.001;
        }
    }
    for (g, slot) in groups.iter().zip(slots) {
        for id in g {
            tx.execute("UPDATE products SET position=?2 WHERE id=?1", rusqlite::params![id, slot])?;
        }
    }
    tx.commit()
}

#[cfg(test)]
mod vault_store_tests {
    use super::*;

    fn db() -> Connection {
        let c = Connection::open_in_memory().unwrap();
        register_set_code(&c).unwrap();
        c.execute_batch(SCHEMA).unwrap();
        migrate(&c).unwrap();
        c
    }

    /// A card in a binder: (id, price, photo, for sale?).
    fn card(c: &Connection, binder: &str, id: i64, price: f64, image: &str, available: bool) {
        c.execute(
            "INSERT INTO products(id,handle,title,price,image,available,created_at) VALUES(?1,?2,?2,?3,?4,?5,'2026-01-01T00:00:00')",
            rusqlite::params![id, format!("c{id}"), price, image, available],
        )
        .unwrap();
        c.execute("INSERT INTO collection_products(collection,product_id) VALUES(?1,?2)", rusqlite::params![binder, id]).unwrap();
    }

    #[test]
    fn a_binder_tile_shows_only_cards_for_sale_dearest_first() {
        let c = db();
        for (i, (h, t)) in [("pikachu-set", "Pikachu Set"), ("trainers", "Trainers"), ("sold-out", "Sold Out"), ("empty", "Empty")].iter().enumerate() {
            c.execute("INSERT INTO collections(handle,title,position) VALUES(?1,?2,?3)", rusqlite::params![h, t, i as i64]).unwrap();
        }
        card(&c, "pikachu-set", 1, 50.0, "/uploads/c0-1_l.jpg", true);
        card(&c, "pikachu-set", 2, 900.0, "/uploads/c0-2_l.jpg", false); // the dearest has sold: it never peeks out
        card(&c, "pikachu-set", 3, 300.0, "/uploads/c0-3_l.jpg", true);
        card(&c, "pikachu-set", 4, 300.0, "/uploads/c0-3_l.jpg", true); // a second copy sharing the photo: shown once
        card(&c, "pikachu-set", 5, 200.0, "", true); // no photo: counted, not shown
        card(&c, "pikachu-set", 6, 100.0, "https://cdn.example/p6.png", true);
        card(&c, "trainers", 7, 10.0, "/uploads/c0-7_l.jpg", true);
        card(&c, "sold-out", 8, 10.0, "/uploads/c0-8_l.jpg", false);

        let peeks = binder_peeks(&c, 3).unwrap();
        let (n, pics) = &peeks["pikachu-set"];
        assert_eq!(*n, 5, "every copy for sale counts, photo or not; the sold one doesn't");
        assert_eq!(pics, &vec!["/uploads/c0-3_l.jpg".to_string(), "https://cdn.example/p6.png".into(), "/uploads/c0-1_l.jpg".into()]);
        assert_eq!(peeks["trainers"], (1, vec!["/uploads/c0-7_l.jpg".to_string()]));
        assert!(!peeks.contains_key("sold-out") && !peeks.contains_key("empty"), "nothing for sale: no tile");
        assert_eq!(binder_peeks(&c, 1).unwrap()["pikachu-set"].1.len(), 1, "never more than asked for");

        // The tile: an automatic cover (it may be a sold card) is never used; the cards for sale are, at tile size.
        let all = collections(&c).unwrap();
        let pika = all.iter().find(|b| b.handle == "pikachu-set").unwrap();
        assert_eq!(pika.image, "/uploads/c0-2_l.jpg", "the automatic cover is the dearest card, even sold");
        assert!(!pika.custom_cover && !pika.photo_cover());
        assert_eq!(pika.tile_pics(pics, 3), vec!["/uploads/c0-3_s.jpg", "https://cdn.example/p6.png?width=360", "/uploads/c0-1_s.jpg"]);
        // The owner picks a card as the cover: it comes first and isn't repeated.
        set_binder_cover(&c, "pikachu-set", "https://cdn.example/p6.png").unwrap();
        let pika = collections(&c).unwrap().into_iter().find(|b| b.handle == "pikachu-set").unwrap();
        assert!(pika.custom_cover && !pika.photo_cover());
        assert_eq!(pika.tile_pics(pics, 3), vec!["https://cdn.example/p6.png?width=360", "/uploads/c0-3_s.jpg", "/uploads/c0-1_s.jpg"]);
        // An uploaded photo isn't card-shaped: it stands alone.
        set_binder_cover(&c, "pikachu-set", "/uploads/b-pika_l.jpg").unwrap();
        let pika = collections(&c).unwrap().into_iter().find(|b| b.handle == "pikachu-set").unwrap();
        assert!(pika.photo_cover());
        assert_eq!(pika.tile_pics(pics, 3), vec!["/uploads/b-pika_s.jpg"]);
        // The number on a tile is the binder's own count, the same one its page shows.
        assert_eq!(pika.count, cards_in(&c, Some("pikachu-set")).unwrap());
    }

    /// Tiles side by side don't all show the same dearest cards: a picture an earlier tile shows waits its turn.
    #[test]
    fn tiles_on_one_page_repeat_pictures_as_little_as_they_can() {
        let s = |v: &[&str]| v.iter().map(|x| x.to_string()).collect::<Vec<_>>();
        let mut seen = std::collections::HashSet::new();
        assert_eq!(fresh_pics(None, &s(&["a", "b", "c", "d"]), 3, &mut seen), s(&["a", "b", "c"]), "the first tile: its dearest cards");
        assert_eq!(fresh_pics(None, &s(&["a", "b", "e", "f"]), 3, &mut seen), s(&["e", "f", "a"]), "the next one prefers what isn't shown yet");
        assert_eq!(fresh_pics(Some("a"), &s(&["a", "g"]), 3, &mut seen), s(&["a", "g"]), "a chosen cover always comes first, shown or not");
        assert_eq!(fresh_pics(None, &s(&["a", "b"]), 3, &mut seen), s(&["a", "b"]), "nothing new to show: repeats rather than an empty tile");
        assert_eq!(fresh_pics(Some(""), &s(&["x", "x", ""]), 3, &mut seen), s(&["x"]), "never the same picture twice, never an empty one");
        assert_eq!(fresh_pics(None, &s(&["y", "z"]), 1, &mut seen), s(&["y"]), "never more than asked for");
    }

    /// Hide in a binder: the card (every copy) leaves that binder's page, count, tile, cover and finder listing, and stays
    /// in the binder's editor, in the vault and in its other binders. Saving, copying or moving the card keeps it hidden
    /// there. Show brings it back.
    #[test]
    fn a_card_hidden_in_a_vault_binder_shows_only_in_its_editor() {
        let c = db();
        for (i, h) in ["pikachu-set", "trainers"].iter().enumerate() {
            c.execute("INSERT INTO collections(handle,title,position) VALUES(?1,?1,?2)", rusqlite::params![h, i as i64]).unwrap();
        }
        let add = |id: i64, title: &str, price: f64, binders: &[&str]| {
            c.execute(
                "INSERT INTO products(id,handle,title,price,image,available,created_at) VALUES(?1,?2,?3,?4,?5,1,'2026-01-01T00:00:00')",
                rusqlite::params![id, format!("c{id}"), title, price, format!("/uploads/c0-{id}_l.jpg")],
            )
            .unwrap();
            for b in binders {
                c.execute("INSERT INTO collection_products(collection,product_id) VALUES(?1,?2)", rusqlite::params![b, id]).unwrap();
            }
        };
        add(1, "Pikachu", 100.0, &["pikachu-set"]);
        add(2, "Raichu", 900.0, &["pikachu-set", "trainers"]);
        add(3, "Raichu", 900.0, &["pikachu-set", "trainers"]); // a second copy of Raichu, the dearest card
        add(4, "Pichu", 50.0, &["pikachu-set"]);
        arrange_binder(&c, "pikachu-set", &[1, 2, 4]).unwrap();
        set_binder_cover(&c, "pikachu-set", "/uploads/c0-2_l.jpg").unwrap();
        let page = |h: &str| list(&c, &Query { collection: Some(h.into()), ..Default::default() }).unwrap().0.iter().map(|p| p.title.clone()).collect::<Vec<_>>();
        let tile = |h: &str| collections(&c).unwrap().into_iter().find(|b| b.handle == h).unwrap();

        assert!(hide_in_binder(&c, "pikachu-set", 3, true).unwrap(), "any copy names the card");
        assert_eq!(page("pikachu-set"), vec!["Pikachu", "Pichu"], "visitors don't see it on the binder's page");
        assert_eq!(cards_in(&c, Some("pikachu-set")).unwrap(), 2, "nor in its count");
        assert_eq!(tile("pikachu-set").count, 2);
        assert!(!tile("pikachu-set").custom_cover && tile("pikachu-set").image != "/uploads/c0-2_l.jpg", "a hidden card stops being the cover, and never picks itself");
        let peeks = binder_peeks(&c, 3).unwrap();
        assert_eq!(peeks["pikachu-set"].0, 2);
        assert!(!peeks["pikachu-set"].1.contains(&"/uploads/c0-2_l.jpg".to_string()), "its tile doesn't peek at it");
        let (_, finder) = vault_search::parse(&catalogue(&c).unwrap());
        let raichu = &finder.iter().find(|k| k.title == "Raichu").unwrap().binders;
        assert!(raichu.contains(&1) && !raichu.contains(&0), "the finder lists it in Trainers only, not in this binder: {raichu:?}");
        let editor = binder_cards(&c, "pikachu-set").unwrap();
        assert_eq!(editor.iter().map(|p| p.title.as_str()).collect::<Vec<_>>(), vec!["Pikachu", "Raichu", "Pichu"], "its editor still shows it, in its place");
        assert_eq!(hidden_in_binder(&c, "pikachu-set").unwrap(), [2, 3].into_iter().collect(), "every copy is hidden");
        assert_eq!(page("trainers"), vec!["Raichu"], "only in that binder: its other binder still shows it");
        assert_eq!(list(&c, &Query::default()).unwrap().1, 3, "and it is still in the vault");
        assert_eq!(list_with_hidden(&c, &Query { collection: Some("pikachu-set".into()), ..Default::default() }).unwrap().1, 3, "the owner's Cards page still lists it");

        // A new copy, a save or a bulk change keeps it hidden in that binder.
        let nid = duplicate(&c, 2).unwrap().unwrap();
        assert!(hidden_in_binder(&c, "pikachu-set").unwrap().contains(&nid));
        let e = Entry { id: Some(2), title: "Raichu".into(), variant: String::new(), price: 900.0, body: String::new(), tags: String::new(), image: None, binders: vec!["pikachu-set".into(), "trainers".into()], card_no: String::new(), card_set: String::new(), api_id: String::new(), finish: String::new(), price_updated: None, price_src: String::new(), rarity: String::new(), solo: false };
        save_entry(&c, &e).unwrap();
        crate::bulk::binder_op(&c, &[3], &["pikachu-set".to_string()], "move").unwrap();
        assert_eq!(page("pikachu-set"), vec!["Pikachu", "Pichu"]);
        assert_eq!(page("trainers"), vec!["Raichu"], "the copies still there");

        // Show: back on the page.
        assert!(hide_in_binder(&c, "pikachu-set", 2, false).unwrap());
        let back = page("pikachu-set");
        assert!(back.len() == 3 && back.contains(&"Raichu".to_string()), "{back:?}");
        assert_eq!(cards_in(&c, Some("pikachu-set")).unwrap(), 5, "every copy of Raichu, the new one too");
        assert!(hidden_in_binder(&c, "pikachu-set").unwrap().is_empty());
        assert!(!hide_in_binder(&c, "trainers", 1, true).unwrap(), "a card not in the binder can't be hidden there");
    }

    /// Sort with one tap: the order is worked out by `binder_sort` and saved with the binder's own arrange code, so its
    /// page and its editor follow it; hidden cards keep a place too.
    #[test]
    fn a_vault_binder_is_sorted_and_saved_like_a_drag() {
        let c = db();
        c.execute("INSERT INTO collections(handle,title,position) VALUES('mix','Mix',0)", []).unwrap();
        for (id, title, no) in [(1, "Charizard", "4/102"), (2, "Abra", "43/102"), (3, "Mew", "8/102"), (4, "Abra", "43/102")] {
            c.execute(
                "INSERT INTO products(id,handle,title,price,card_no,card_set,available,created_at) VALUES(?1,?2,?3,10,?4,'Base Set',1,'2026-01-01T00:00:00')",
                rusqlite::params![id, format!("c{id}"), title, no],
            )
            .unwrap();
        }
        add_to_binder(&c, "mix", &[1, 2, 3]).unwrap();
        hide_in_binder(&c, "mix", 3, true).unwrap();
        let cards: Vec<crate::binder_sort::SortCard> = binder_cards(&c, "mix")
            .unwrap()
            .iter()
            .map(|p| crate::binder_sort::SortCard { id: p.id, name: p.short_title(), set: p.set_text(), released: String::new(), number: p.card_no.clone(), api_id: p.api_id.clone() })
            .collect();
        let za = crate::binder_sort::order(&cards, crate::binder_sort::By::Za, &Default::default());
        arrange_binder(&c, "mix", &za).unwrap();
        assert_eq!(binder_cards(&c, "mix").unwrap().iter().map(|p| p.title.as_str()).collect::<Vec<_>>(), vec!["Mew", "Charizard", "Abra"]);
        assert_eq!(list(&c, &Query { collection: Some("mix".into()), ..Default::default() }).unwrap().0.iter().map(|p| p.title.as_str()).collect::<Vec<_>>(), vec!["Charizard", "Abra"]);
        assert_eq!(list(&c, &Query { collection: Some("mix".into()), ..Default::default() }).unwrap().0[1].qty, 2, "copies stay one card");
        let by_number = crate::binder_sort::order(&cards, crate::binder_sort::By::Number, &Default::default());
        arrange_binder(&c, "mix", &by_number).unwrap();
        assert_eq!(binder_cards(&c, "mix").unwrap().iter().map(|p| p.title.as_str()).collect::<Vec<_>>(), vec!["Charizard", "Mew", "Abra"]);
    }

    /// The vault's binder tools: cards join a binder (every copy, at the end), leave it, and are put in order; the
    /// binder's page follows its own order. Nothing here ever deletes a card.
    #[test]
    fn a_vault_binder_is_filled_emptied_and_arranged() {
        let c = db();
        for (i, h) in ["pikachu-set", "trainers"].iter().enumerate() {
            c.execute("INSERT INTO collections(handle,title,position) VALUES(?1,?1,?2)", rusqlite::params![h, i as i64]).unwrap();
        }
        let add = |id: i64, title: &str, price: f64, image: &str| {
            c.execute(
                "INSERT INTO products(id,handle,title,price,image,available,created_at) VALUES(?1,?2,?3,?4,?5,1,'2026-01-01T00:00:00')",
                rusqlite::params![id, format!("c{id}"), title, price, image],
            )
            .unwrap();
        };
        add(1, "Pikachu", 100.0, "/uploads/c0-1_l.jpg");
        add(2, "Raichu", 200.0, "/uploads/c0-2_l.jpg");
        add(3, "Pichu", 300.0, "/uploads/c0-3_l.jpg");
        add(4, "Pichu", 300.0, "/uploads/c0-3_l.jpg"); // a second copy of Pichu
        add(5, "Iono", 50.0, "/uploads/c0-5_l.jpg");
        c.execute("INSERT INTO collection_products(collection,product_id) VALUES('trainers',3)", []).unwrap();
        let titles = |h: &str| binder_cards(&c, h).unwrap().iter().map(|p| p.title.clone()).collect::<Vec<_>>();

        // Adding: every copy of a card joins, after what is there; a card already in it stays put; an unknown binder takes nothing.
        assert_eq!(add_to_binder(&c, "pikachu-set", &[2, 3, 1]).unwrap(), 3);
        assert_eq!(cards_in(&c, Some("pikachu-set")).unwrap(), 4, "both copies of Pichu");
        assert_eq!(titles("pikachu-set"), vec!["Raichu", "Pichu", "Pikachu"], "in the order they were added");
        assert_eq!(add_to_binder(&c, "pikachu-set", &[4, 2]).unwrap(), 0, "already in");
        assert_eq!(add_to_binder(&c, "nope", &[5]).unwrap(), 0);
        assert_eq!(add_to_binder(&c, "pikachu-set", &[999]).unwrap(), 0, "no such card");

        // Arranging: the dragged order, by any copy; the binder's page shows it, and its grouped copy count stays.
        arrange_binder(&c, "pikachu-set", &[1, 4]).unwrap();
        assert_eq!(titles("pikachu-set"), vec!["Pikachu", "Pichu", "Raichu"], "the named ones first, the rest after in their order");
        let (page, _) = list(&c, &Query { collection: Some("pikachu-set".into()), ..Default::default() }).unwrap();
        assert_eq!(page.iter().map(|p| p.title.as_str()).collect::<Vec<_>>(), vec!["Pikachu", "Pichu", "Raichu"], "visitors see the binder's own order");
        assert_eq!(page[1].qty, 2);
        let (all, _) = list(&c, &Query::default()).unwrap();
        assert_eq!(all.len(), 4, "the vault's own list is untouched");
        // The picker offers only what isn't in the binder yet.
        assert_eq!(binder_choices(&c, "pikachu-set", "").unwrap().iter().map(|p| p.title.as_str()).collect::<Vec<_>>(), vec!["Iono"]);
        assert!(binder_choices(&c, "trainers", "pichu").unwrap().is_empty(), "Pichu is in Trainers already (one copy is enough)");
        assert_eq!(binder_choices(&c, "trainers", "rai").unwrap().len(), 1);

        // Taking out: every copy leaves this binder only; the cards stay in the vault and in Trainers. A cover that leaves
        // stops being the cover; an uploaded photo stays.
        set_binder_cover(&c, "pikachu-set", "/uploads/c0-3_l.jpg").unwrap();
        assert_eq!(remove_from_binder(&c, "pikachu-set", &[3]).unwrap(), 1);
        assert_eq!(titles("pikachu-set"), vec!["Pikachu", "Raichu"]);
        assert_eq!(cards_in(&c, Some("trainers")).unwrap(), 1, "still in Trainers");
        assert_eq!(total(&c).unwrap(), 5, "no card was deleted");
        let pika = collections(&c).unwrap().into_iter().find(|b| b.handle == "pikachu-set").unwrap();
        assert!(!pika.custom_cover, "the cover picks itself again");
        set_binder_cover(&c, "pikachu-set", "/uploads/b-pika_l.jpg").unwrap();
        remove_from_binder(&c, "pikachu-set", &[1]).unwrap();
        assert!(collections(&c).unwrap().into_iter().find(|b| b.handle == "pikachu-set").unwrap().photo_cover(), "an uploaded photo isn't a card: it stays");
        assert_eq!(remove_from_binder(&c, "pikachu-set", &[5]).unwrap(), 0, "not in it");

        // Deleting the binder lets go of its cards, never deletes them.
        delete_binder(&c, "pikachu-set").unwrap();
        assert_eq!(total(&c).unwrap(), 5);
        assert_eq!(cards_in(&c, Some("trainers")).unwrap(), 1);
        // No binder may be called "order": that address saves the binders' order.
        assert_eq!(create_binder(&c, "Order").unwrap(), "order-2");
    }

    #[test]
    fn the_vaults_cards_for_sale_filter_by_condition() {
        let c = db();
        for (id, variant, available) in [(1, "Near Mint", true), (2, "Lightly Played", true), (3, "PSA 10", true), (4, "Near Mint", true), (5, "Damaged", false)] {
            c.execute("INSERT INTO products(id,handle,title,variant,price,available,created_at) VALUES(?1,?2,?2,?3,100,?4,'2026-01-01T00:00:00')", rusqlite::params![id, format!("c{id}"), variant, available]).unwrap();
        }
        let ids = |cond: &str| -> Vec<i64> {
            let mut v: Vec<i64> = list(&c, &Query { cond: cond.into(), in_stock: true, ..Default::default() }).unwrap().0.iter().map(|p| p.id).collect();
            v.sort_unstable();
            v
        };
        assert_eq!(ids("Near Mint"), vec![1, 4]);
        assert_eq!(ids("Graded"), vec![3]);
        assert_eq!(ids(""), vec![1, 2, 3, 4]);
        assert!(ids("Damaged").is_empty(), "only cards for sale");
        assert_eq!(conditions_for_sale(&c).unwrap(), vec!["Near Mint".to_string(), "Lightly Played".into(), "Graded".into()], "best first, the slabs as one choice");
    }
}
