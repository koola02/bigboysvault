//! Trainer accounts: profile, a binder of cards (the limit is `sellers::max_cards`), vouches, replies and star points.
//! Nothing waits for approval (the owner, 19 Nov 2026: "Anyone can be a trainer no approval for that is needed when
//! registering"; the only approval is to become a seller): a trainer's page is live from the moment they register and
//! stays live when they change it. `profile_ok` is 0 only for a page the vault's team hid (Admin › Trainers), where
//! they can also hide or delete a vouch, or lock, block or remove the trainer.
use argon2::password_hash::{rand_core::{OsRng, RngCore}, PasswordHash, PasswordHasher, PasswordVerifier, SaltString};
use argon2::Argon2;
use rusqlite::{Connection, OptionalExtension, Row};
use sha2::{Digest, Sha256};

/// How many cards a store may hold unless the owner sets `seller_max_cards` (see `sellers::max_cards`).
pub const MAX_CARDS: i64 = 500;
/// How long a sign-in lasts on the server when "remember me" is off (the browser forgets it sooner).
pub const SESSION_SECS: i64 = 30 * 86_400;
/// How long a sign-in lasts with "remember me" on.
pub const REMEMBER_SECS: i64 = 365 * 86_400;
/// Sign-ups stop for the day after this many new trainers in 24 hours, so a bot can't fill the disk.
pub const MAX_JOINS_PER_DAY: i64 = 200;
/// Enough for anyone being honest, and a stop for anyone who isn't.
pub const VOUCHES_PER_HOUR: i64 = 20;
pub const REPLIES_PER_HOUR: i64 = 60;
pub const PHOTOS_PER_HOUR: i64 = 200;
pub const TEXT_MAX: usize = 1000;

/// A card's value in pesos falls with its condition: the usual rule of thumb among sellers.
pub fn condition_factor(cond: &str) -> f64 {
    crate::pricing::factor(cond).unwrap_or(1.0)
}

/// Everything a trainer has is worth: each card priced like `MemberCard::worth`, times the copies left for a card for sale.
/// A wishlist card isn't theirs yet, and a sold listing is gone, so neither counts.
macro_rules! worth_sql {
    () => {
        "(SELECT COALESCE(SUM((CASE WHEN x.value_own>0 THEN x.value_own ELSE x.value*COALESCE((SELECT s.share FROM condition_shares s WHERE s.cond=x.cond),1.0) END)*(CASE WHEN x.kind='sale' THEN MAX(x.qty,0) ELSE 1 END)),0) FROM member_cards x WHERE x.member_id=m.id AND x.kind<>'wish' AND NOT (x.kind='sale' AND x.status='Sold'))"
    };
}

pub fn worth_sql_clause() -> &'static str {
    worth_sql!()
}

pub const CHAT_MAX: usize = 500;
/// A chat stays a chat: the oldest messages go once there are this many.
pub const CHAT_KEEP: i64 = 5000;

pub const SCHEMA: &str = "
CREATE TABLE IF NOT EXISTS members(
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE, pass TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '', avatar TEXT NOT NULL DEFAULT '', highlight INTEGER,
  profile_ok INTEGER NOT NULL DEFAULT 0, vouch TEXT NOT NULL DEFAULT '', vouch_ok INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS member_sessions(token TEXT PRIMARY KEY, member_id INTEGER NOT NULL, expires INTEGER NOT NULL, remember INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS idx_sessions_member ON member_sessions(member_id);
CREATE TABLE IF NOT EXISTS member_cards(
  id INTEGER PRIMARY KEY AUTOINCREMENT, member_id INTEGER NOT NULL, position INTEGER NOT NULL DEFAULT 0, card_id TEXT NOT NULL,
  title TEXT NOT NULL, number TEXT NOT NULL DEFAULT '', card_set TEXT NOT NULL DEFAULT '', image TEXT NOT NULL DEFAULT '',
  image_large TEXT NOT NULL DEFAULT '', cond TEXT NOT NULL DEFAULT 'Near Mint', UNIQUE(member_id, card_id));
CREATE INDEX IF NOT EXISTS idx_mcards_member ON member_cards(member_id, position);
CREATE TABLE IF NOT EXISTS vouches(
  id INTEGER PRIMARY KEY AUTOINCREMENT, member_id INTEGER NOT NULL, parent_id INTEGER, text TEXT NOT NULL DEFAULT '',
  hidden INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_vouches_parent ON vouches(parent_id, id);
CREATE INDEX IF NOT EXISTS idx_vouches_member ON vouches(member_id, created_at);
CREATE TABLE IF NOT EXISTS vouch_images(
  id INTEGER PRIMARY KEY AUTOINCREMENT, vouch_id INTEGER NOT NULL DEFAULT 0, member_id INTEGER NOT NULL, path TEXT NOT NULL, thumb TEXT NOT NULL,
  w INTEGER NOT NULL DEFAULT 0, h INTEGER NOT NULL DEFAULT 0, bytes INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_vimages_vouch ON vouch_images(vouch_id, id);
CREATE INDEX IF NOT EXISTS idx_vimages_member ON vouch_images(member_id, created_at);
CREATE TABLE IF NOT EXISTS star_awards(
  id INTEGER PRIMARY KEY AUTOINCREMENT, member_id INTEGER NOT NULL, points INTEGER NOT NULL, reason TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_awards_member ON star_awards(member_id, id);
CREATE TABLE IF NOT EXISTS chat_messages(
  id INTEGER PRIMARY KEY AUTOINCREMENT, member_id INTEGER NOT NULL, text TEXT NOT NULL, hidden INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_chat_member ON chat_messages(member_id, created_at);
";

pub const CONDITIONS: [&str; 10] = ["Near Mint", "LP-NM", "Lightly Played", "MP-LP", "Moderately Played", "HP-MP", "Heavily Played", "Damaged-HP", "Damaged", "Sealed"];

#[derive(Clone, Debug)]
pub struct Member {
    pub id: i64,
    pub name: String,
    pub bio: String,
    pub avatar: String,
    pub highlight: Option<i64>,
    pub profile_ok: bool,
    pub cards: i64,
    pub locked_until: i64,
    pub blocked: bool,
    pub stars: i64,
    /// "" for a trainer, "mod" for a moderator, "admin" for an admin.
    pub role: String,
    /// What this trainer's cards are worth, in pesos.
    pub worth: f64,
    /// Tags an admin gave this trainer, shown to everyone ("Top seller", "Since 2019"), comma separated.
    pub tags: String,
    pub slug: String,
    pub fb_url: String,
    pub tiktok_url: String,
    pub links: String,
    pub cover_photo: String,
    pub location: String,
    pub contact_info: String,
    pub contact_public: bool,
    /// "Active", "Away" or "Vacation". On vacation, nobody can reserve or make offers.
    pub status: String,
    pub email: String,
    pub store_name: String,
    pub fb_group_url: String,
    pub ig_url: String,
    pub shopee_url: String,
    /// How to pay, shown to a buyer once the seller accepts their reservation. Never on the public page.
    pub pay_info: String,
    /// Ways to pay the seller ticked, comma separated: "GCash,Maya".
    pub pay_methods: String,
    pub notify_views: bool,
    /// The seller chose to show their pay details on the store page itself.
    pub pay_public: bool,
    /// An admin switched selling on for this trainer. Everyone else is a collector with a binder.
    pub seller: bool,
    /// The colour of the store's border on Stores and on its page: '' for gold, or "#rrggbb" (`sellers::border_ok`).
    pub store_border: String,
    /// The seller hid their store: everyone else is shown nothing of it, as for a store that isn't approved
    /// (`sellers::set_store_hidden`). Its owner and the vault's staff still see it all.
    pub store_hidden: bool,
    /// The store's own picture ('' until the seller picks one: it shows theirs) and its own "about".
    pub store_avatar: String,
    pub store_bio: String,
    /// The trainer's own page: its cover photo and its links, apart from the store's.
    pub page_cover: String,
    pub page_fb_url: String,
    pub page_ig_url: String,
    pub page_tiktok_url: String,
    pub page_links: String,
    /// The store's look, as saved (`look()` reads it).
    pub store_look: String,
}

/// An admin's tags for a trainer, as a list.
pub fn tag_list(tags: &str) -> Vec<String> {
    tags.split(',').map(str::trim).filter(|t| !t.is_empty()).map(String::from).collect()
}

/// What a role is called on the site.
pub fn role_label(role: &str) -> &'static str {
    match role {
        "admin" => "Admin",
        "mod" => "Moderator",
        _ => "",
    }
}

/// A link a trainer typed, kept only if it's a plain https:// address (no `javascript:`, no spaces, no quotes).
pub fn clean_https_url(u: &str) -> String {
    let t = u.trim();
    let ok = t.len() <= 300
        && t.len() > "https://".len()
        && t.get(..8).is_some_and(|p| p.eq_ignore_ascii_case("https://"))
        && !t.chars().any(|c| c.is_whitespace() || c.is_control() || matches!(c, '"' | '\'' | '<' | '>' | '`' | '\\'));
    if ok { t.to_string() } else { String::new() }
}

/// Extra links, one per line: only good https:// ones, at most ten.
pub fn clean_link_lines(text: &str) -> String {
    text.lines().map(clean_https_url).filter(|l| !l.is_empty()).take(10).collect::<Vec<_>>().join("\n")
}

impl Member {
    pub fn is_staff(&self) -> bool {
        !self.role.is_empty()
    }
    pub fn worth_text(&self) -> String {
        vault_search::peso(self.worth)
    }
    pub fn role_text(&self) -> &'static str {
        role_label(&self.role)
    }
    pub fn tag_list(&self) -> Vec<String> {
        tag_list(&self.tags)
    }
    pub fn seller_url(&self) -> String {
        if self.slug.is_empty() {
            format!("/trainers/{}", self.id)
        } else {
            format!("/trainer/{}", self.slug)
        }
    }
    /// The store's public address.
    pub fn store_url(&self) -> String {
        if self.slug.is_empty() {
            format!("/trainers/{}", self.id)
        } else {
            format!("/store/{}", self.slug)
        }
    }
    /// The store's name: what the seller called it, or their own name.
    pub fn store_title(&self) -> String {
        if self.store_name.trim().is_empty() { self.name.clone() } else { self.store_name.clone() }
    }
    pub fn has_cover(&self) -> bool {
        !self.cover_photo.is_empty()
    }
    /// How the store looks beyond its pictures and colour: its background, name style, card size and welcome note.
    pub fn look(&self) -> crate::sellers::StoreLook {
        crate::sellers::StoreLook::parse(&self.store_look)
    }
    /// The store's picture: its own, or its owner's until they pick one. Wherever the store's name shows, this shows.
    pub fn store_pic(&self) -> &str {
        if self.store_avatar.is_empty() { &self.avatar } else { &self.store_avatar }
    }
    pub fn has_store_pic(&self) -> bool {
        !self.store_pic().is_empty()
    }
    /// The trainer's own page has a cover photo of its own.
    pub fn has_page_cover(&self) -> bool {
        !self.page_cover.is_empty()
    }
    /// The links on the trainer's own page, as (label, address, the address in short). Never the store's.
    pub fn page_link_list(&self) -> Vec<(String, String, String)> {
        let mut v = vec![];
        for (label, url) in [("Facebook", &self.page_fb_url), ("Instagram", &self.page_ig_url), ("TikTok", &self.page_tiktok_url)] {
            if !url.is_empty() {
                v.push((label.to_string(), url.clone(), short_link(url)));
            }
        }
        for line in crate::sellers::clean_link_lines(&self.page_links).lines() {
            let (label, url) = crate::sellers::link_parts(line);
            let s = short_link(&url);
            v.push((label, url, s));
        }
        v
    }
    pub fn is_away(&self) -> bool {
        self.status == "Away"
    }
    pub fn on_vacation(&self) -> bool {
        self.status == "Vacation"
    }
    /// A store everyone may see and buy from: selling, approved, not blocked and not hidden by its seller.
    pub fn store_open(&self) -> bool {
        self.seller && self.profile_ok && !self.blocked && !self.store_hidden
    }
    /// The named links a seller added, as (label, address, the address in short: "facebook.com/vaultshop").
    pub fn social_links(&self) -> Vec<(String, String, String)> {
        let short = short_link;
        let mut v = vec![];
        for (label, url) in [("Facebook", &self.fb_url), ("Facebook Group", &self.fb_group_url), ("Instagram", &self.ig_url), ("TikTok", &self.tiktok_url), ("Shopee", &self.shopee_url)] {
            if !url.is_empty() {
                v.push((label.to_string(), url.clone(), short(url)));
            }
        }
        // Each extra line is "Label | https://…" or just the address. (They were checked as bare addresses here before,
        // so a named link never showed.)
        for line in crate::sellers::clean_link_lines(&self.links).lines() {
            let (label, url) = crate::sellers::link_parts(line);
            let s = short(&url);
            v.push((label, url, s));
        }
        v
    }
    /// The ways to pay as they are shown: in proper case, like every label ("Bank transfer" reads "Bank Transfer").
    pub fn pay_labels(&self) -> Vec<String> {
        self.pay_list().iter().map(|m| proper(m)).collect()
    }
    /// One way to pay as it is shown (the stored word stays as it is).
    pub fn pay_label(&self, method: &str) -> String {
        proper(method)
    }
    pub fn pay_list(&self) -> Vec<String> {
        self.pay_methods.split(',').map(str::trim).filter(|m| !m.is_empty()).map(String::from).collect()
    }
    pub fn has_pay(&self, method: &str) -> bool {
        self.pay_list().iter().any(|m| m == method)
    }
    /// The letter shown when there's no profile picture yet.
    pub fn initial(&self) -> String {
        initial(&self.name)
    }
    pub fn has_avatar(&self) -> bool {
        !self.avatar.is_empty()
    }
    pub fn locked(&self) -> bool {
        self.locked_until > now()
    }
    /// How long the lock has left, in words: "5 hours".
    pub fn lock_left(&self) -> String {
        span((self.locked_until - now()).max(0))
    }
}

fn span(secs: i64) -> String {
    let (n, unit) = if secs < 3600 { ((secs + 59) / 60, "minute") } else if secs < 2 * 86_400 { ((secs + 3599) / 3600, "hour") } else { ((secs + 86_399) / 86_400, "day") };
    format!("{n} {unit}{}", if n == 1 { "" } else { "s" })
}

/// "3 days ago". The page refreshes these in the browser, so a saved page never goes stale.
/// A stored word as a label: every word starts with a capital, the rest of each word as it is ("Out of stock" is
/// shown as "Out Of Stock", "GCash" stays "GCash"). The site's labels are in proper case (the owner, 19 Nov 2026:
/// "fix all capitalizations on the entire site ... use proper case"); words the site stores and compares are not
/// rewritten, only shown through this.
pub fn proper(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    let mut start = true;
    for ch in s.chars() {
        if start && ch.is_lowercase() {
            out.extend(ch.to_uppercase());
        } else {
            out.push(ch);
        }
        start = ch.is_whitespace();
    }
    out
}

pub fn ago(t: i64) -> String {
    let s = (now() - t).max(0);
    let say = |n: i64, unit: &str| format!("{n} {unit}{} ago", if n == 1 { "" } else { "s" });
    match s {
        0..=59 => "Just now".to_string(),
        60..=3_599 => say(s / 60, "minute"),
        3_600..=86_399 => say(s / 3_600, "hour"),
        86_400..=1_209_599 => say(s / 86_400, "day"),
        1_209_600..=5_183_999 => say(s / 604_800, "week"),
        5_184_000..=31_535_999 => say(s / 2_592_000, "month"),
        _ => say(s / 31_536_000, "year"),
    }
}

#[derive(Clone, Debug)]
pub struct VouchImage {
    pub id: i64,
    pub path: String,
    pub thumb: String,
    pub w: i64,
    pub h: i64,
}

/// A vouch, or a reply to one (then `parent_id` is set). Replies sit one level under the vouch.
#[derive(Clone, Debug)]
pub struct Vouch {
    pub id: i64,
    pub member_id: i64,
    pub parent_id: Option<i64>,
    pub name: String,
    pub avatar: String,
    pub stars: i64,
    pub role: String,
    pub text: String,
    pub hidden: bool,
    pub created_at: i64,
    pub images: Vec<VouchImage>,
    pub replies: Vec<Vouch>,
    pub worth: f64,
    pub tags: String,
    /// The store it vouches for: 0 is the vault's, otherwise the seller's member id. Replies share their vouch's.
    pub store_id: i64,
    /// That store's name and address part (`/store/{slug}`), for the line under the vouch.
    pub store_name: String,
    pub store_slug: String,
}

impl Vouch {
    pub fn tag_list(&self) -> Vec<String> {
        tag_list(&self.tags)
    }
    pub fn worth_text(&self) -> String {
        vault_search::peso(self.worth)
    }
    pub fn role_text(&self) -> &'static str {
        role_label(&self.role)
    }
    pub fn initial(&self) -> String {
        initial(&self.name)
    }
    pub fn has_avatar(&self) -> bool {
        !self.avatar.is_empty()
    }
    pub fn when(&self) -> String {
        ago(self.created_at)
    }
    /// Long conversations fold away, keeping the newest two in view.
    pub fn older_replies(&self) -> &[Vouch] {
        &self.replies[..self.replies.len().saturating_sub(2)]
    }
    pub fn latest_replies(&self) -> &[Vouch] {
        &self.replies[self.replies.len().saturating_sub(2)..]
    }
    pub fn pics_shown(&self) -> usize {
        self.images.len().min(6)
    }
}

/// Star points the owner gave, and what for.
#[derive(Clone, Debug)]
pub struct Award {
    pub id: i64,
    pub points: i64,
    pub reason: String,
    pub created_at: i64,
}

impl Award {
    pub fn when(&self) -> String {
        ago(self.created_at)
    }
}

/// Adds what newer versions need to an existing database, and moves each old single vouch to the new table.
/// An old vouch that wasn't approved stays hidden, because it may be one the owner hid on purpose.
pub fn migrate(c: &Connection) -> rusqlite::Result<()> {
    // The condition shares the totals below read. Made first, so `worth_sql!` always has its table.
    crate::pricing::install(c)?;
    for (col, def) in [
        ("locked_until", "INTEGER NOT NULL DEFAULT 0"),
        // Scans a day the vault's team set for this trainer (Admin › Trainers); -1 is the usual: 3, or 8 with a store.
        ("scan_limit", "INTEGER NOT NULL DEFAULT -1"),
        // When they ticked the Terms And Conditions on Register (0: joined before there was a box, 20 Nov 2026).
        ("terms_at", "INTEGER NOT NULL DEFAULT 0"),
        ("blocked", "INTEGER NOT NULL DEFAULT 0"),
        ("stars", "INTEGER NOT NULL DEFAULT 0"),
        ("role", "TEXT NOT NULL DEFAULT ''"),
        ("tags", "TEXT NOT NULL DEFAULT ''"),
        ("slug", "TEXT NOT NULL DEFAULT ''"),
        ("fb_url", "TEXT NOT NULL DEFAULT ''"),
        ("tiktok_url", "TEXT NOT NULL DEFAULT ''"),
        ("links", "TEXT NOT NULL DEFAULT ''"),
        ("cover_photo", "TEXT NOT NULL DEFAULT ''"),
        ("location", "TEXT NOT NULL DEFAULT ''"),
        ("contact_info", "TEXT NOT NULL DEFAULT ''"),
        ("contact_public", "INTEGER NOT NULL DEFAULT 0"),
        ("status", "TEXT NOT NULL DEFAULT 'Active'"),
        // The colour of the store's border on Stores and on its page: '' is gold (everyone's to start with), or #rrggbb.
        ("store_border", "TEXT NOT NULL DEFAULT ''"),
        // The seller hid their store (Store settings, 18 Nov 2026): only they and the vault's staff see it and its cards.
        ("store_hidden", "INTEGER NOT NULL DEFAULT 0"),
        // A store and its owner's own page have their own settings (the owner, 19 Nov 2026: "personal page and store
        // should have different settings ... when i add a link in store, it shows up in my personal page too"). The
        // store: its own picture ('' shows the owner's) and its own words. The page: its own cover photo and links.
        // The links, cover and place there before were typed in Store settings: they stay the store's.
        ("store_avatar", "TEXT NOT NULL DEFAULT ''"),
        ("store_bio", "TEXT NOT NULL DEFAULT ''"),
        ("page_cover", "TEXT NOT NULL DEFAULT ''"),
        ("page_fb_url", "TEXT NOT NULL DEFAULT ''"),
        ("page_ig_url", "TEXT NOT NULL DEFAULT ''"),
        ("page_tiktok_url", "TEXT NOT NULL DEFAULT ''"),
        ("page_links", "TEXT NOT NULL DEFAULT ''"),
        // How the store looks beyond its pictures and colour (Store settings › Store design): `sellers::StoreLook`, as JSON.
        ("store_look", "TEXT NOT NULL DEFAULT ''"),
        // (release 55) When the trainer last used the site (brought up to date at most every few minutes): the Trainers
        // page puts the most active first.
        ("last_seen", "INTEGER NOT NULL DEFAULT 0"),
    ] {
        let there: i64 = c.query_row("SELECT COUNT(*) FROM pragma_table_info('members') WHERE name=?1", [col], |r| r.get(0))?;
        if there == 0 {
            c.execute_batch(&format!("ALTER TABLE members ADD COLUMN {col} {def}"))?;
            // Once: a store goes on saying what it says today (it showed its owner's "about").
            if col == "store_bio" {
                c.execute("UPDATE members SET store_bio=bio", [])?;
            }
        }
    }
    for (col, def) in [
        ("value", "REAL NOT NULL DEFAULT 0"),
        ("value_own", "REAL NOT NULL DEFAULT 0"),
        ("value_at", "INTEGER NOT NULL DEFAULT 0"),
        ("binder_id", "INTEGER"),
        ("status", "TEXT NOT NULL DEFAULT 'Active'"),
        ("expires_at", "INTEGER NOT NULL DEFAULT 0"),
        ("is_custom", "INTEGER NOT NULL DEFAULT 0"),
        // Bytes on disk of a trainer's own card photo (both sizes), so the photo-space limit counts it.
        ("photo_bytes", "INTEGER NOT NULL DEFAULT 0"),
        // The VM tidies trainers' own card photos (straightened and cropped to the card): 0 not yet, 1 tidied,
        // 2 left as it was (no card found), 3 the trainer went back to their original. The original's paths.
        ("photo_clean", "INTEGER NOT NULL DEFAULT 0"),
        ("photo_original", "TEXT NOT NULL DEFAULT ''"),
    ] {
        let there: i64 = c.query_row("SELECT COUNT(*) FROM pragma_table_info('member_cards') WHERE name=?1", [col], |r| r.get(0))?;
        if there == 0 {
            c.execute_batch(&format!("ALTER TABLE member_cards ADD COLUMN {col} {def}"))?;
        }
    }
    // (release 54) Vault Chat carries what a private chat does: photos, voice messages, shared cards, and the trainers
    // a message mentions (their numbers, comma-separated).
    for (col, def) in [
        ("kind", "TEXT NOT NULL DEFAULT 'text'"),
        ("card", "TEXT NOT NULL DEFAULT ''"),
        ("media", "TEXT NOT NULL DEFAULT ''"),
        ("media_thumb", "TEXT NOT NULL DEFAULT ''"),
        ("secs", "INTEGER NOT NULL DEFAULT 0"),
        ("bytes", "INTEGER NOT NULL DEFAULT 0"),
        ("mentions", "TEXT NOT NULL DEFAULT ''"),
    ] {
        let table: i64 = c.query_row("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='chat_messages'", [], |r| r.get(0))?;
        let there: i64 = c.query_row("SELECT COUNT(*) FROM pragma_table_info('chat_messages') WHERE name=?1", [col], |r| r.get(0))?;
        if table == 1 && there == 0 {
            c.execute_batch(&format!("ALTER TABLE chat_messages ADD COLUMN {col} {def}"))?;
        }
    }
    // Whether a sign-in was "remember me", kept rather than guessed from the time it has left.
    // Sign-ins from before this column with more than a month left were remembered ones.
    let there: i64 = c.query_row("SELECT COUNT(*) FROM pragma_table_info('member_sessions') WHERE name='remember'", [], |r| r.get(0))?;
    if there == 0 {
        c.execute_batch("ALTER TABLE member_sessions ADD COLUMN remember INTEGER NOT NULL DEFAULT 0")?;
        c.execute("UPDATE member_sessions SET remember=1 WHERE expires>?1", [now() + SESSION_SECS])?;
    }
    c.execute_batch("
    CREATE TABLE IF NOT EXISTS member_binders(
      id INTEGER PRIMARY KEY AUTOINCREMENT, member_id INTEGER NOT NULL, title TEXT NOT NULL, slug TEXT NOT NULL,
      cover_card INTEGER, position INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS idx_mb_member ON member_binders(member_id, position);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_mb_slug ON member_binders(member_id, slug);
    ")?;

    for (col, def) in [
        ("description", "TEXT NOT NULL DEFAULT ''"),
        ("visibility", "TEXT NOT NULL DEFAULT 'Public'"),
        // A photo the seller uploaded as the binder's cover: the vault's binders could have one, now theirs can (19 Nov 2026).
        ("photo", "TEXT NOT NULL DEFAULT ''"),
        // Its background colour ("#1e2a44"; empty: the usual), the owner's choice (20 Nov 2026).
        ("color", "TEXT NOT NULL DEFAULT ''"),
    ] {
        let there: i64 = c.query_row("SELECT COUNT(*) FROM pragma_table_info('member_binders') WHERE name=?1", [col], |r| r.get(0))?;
        if there == 0 {
            c.execute_batch(&format!("ALTER TABLE member_binders ADD COLUMN {col} {def}"))?;
        }
    }

    // Every vouch is for one store: 0 is the vault's, otherwise the seller's member id. The vouches written before
    // stores had their own (17 Nov 2026) were about the vault, so they stay the vault's.
    let there: i64 = c.query_row("SELECT COUNT(*) FROM pragma_table_info('vouches') WHERE name='store_id'", [], |r| r.get(0))?;
    if there == 0 {
        c.execute_batch("ALTER TABLE vouches ADD COLUMN store_id INTEGER NOT NULL DEFAULT 0")?;
    }
    c.execute_batch("CREATE INDEX IF NOT EXISTS idx_vouches_store ON vouches(store_id, parent_id, id)")?;

    // The store: listings' stock and prices, orders, reviews, followers, views and notifications.
    crate::sellers::migrate(c)?;
    crate::shift_words::migrate(c)?;
    crate::chase_cards::migrate(c)?;
    crate::game_profile::migrate(c)?;

    // A person's own binders, for their page's Personal Collection (the owner, 20 Nov 2026): apart from a store's
    // binders, holding the cards they own or are after (never for sale), with no price or condition to set.
    c.execute_batch("
    CREATE TABLE IF NOT EXISTS personal_binders(
      id INTEGER PRIMARY KEY AUTOINCREMENT, member_id INTEGER NOT NULL, title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '', position INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS idx_pb_member ON personal_binders(member_id, position);
    ")?;
    let there: i64 = c.query_row("SELECT COUNT(*) FROM pragma_table_info('member_cards') WHERE name='pbinder_id'", [], |r| r.get(0))?;
    if there == 0 {
        c.execute_batch("ALTER TABLE member_cards ADD COLUMN pbinder_id INTEGER")?;
    }
    // A personal binder's background colour, as a store binder's.
    let there: i64 = c.query_row("SELECT COUNT(*) FROM pragma_table_info('personal_binders') WHERE name='color'", [], |r| r.get(0))?;
    if there == 0 {
        c.execute_batch("ALTER TABLE personal_binders ADD COLUMN color TEXT NOT NULL DEFAULT ''")?;
    }
    // Once: the highlights and wishlist cards a person already had go into binders of their own, so their page keeps them.
    if crate::blocks::setting(c, "personal_v")?.as_deref() != Some("1") {
        let rows: Vec<(i64, String)> = c
            .prepare("SELECT DISTINCT member_id, kind FROM member_cards WHERE kind IN ('own','wish') AND pbinder_id IS NULL")?
            .query_map([], |r| Ok((r.get(0)?, r.get(1)?)))?
            .collect::<Result<_, _>>()?;
        for (mid, kind) in rows {
            let title = if kind == "wish" { "Wishlist" } else { "My Collection" };
            if let Some(b) = create_personal_binder(c, mid, title)? {
                c.execute("UPDATE member_cards SET pbinder_id=?3 WHERE member_id=?1 AND kind=?2 AND pbinder_id IS NULL", rusqlite::params![mid, kind, b.id])?;
            }
        }
        crate::blocks::set_setting(c, "personal_v", "1")?;
    }

    // Once (19 Nov 2026): approval is gone, so every page that was waiting for it goes live. From here on `profile_ok`
    // is 0 only for a page the vault's team hid on purpose.
    if crate::blocks::setting(c, "open_pages_v")?.as_deref() != Some("1") {
        c.execute("UPDATE members SET profile_ok=1 WHERE profile_ok=0", [])?;
        crate::blocks::set_setting(c, "open_pages_v", "1")?;
    }

    // Fill slug for existing members without one
    let missing: Vec<(i64, String)> = c.prepare("SELECT id, name FROM members WHERE slug=''")?
        .query_map([], |r| Ok((r.get(0)?, r.get(1)?)))?
        .collect::<Result<_, _>>()?;
    for (id, name) in missing {
        let s = unique_slug(c, &name, id)?;
        c.execute("UPDATE members SET slug=?1 WHERE id=?2", rusqlite::params![s, id])?;
    }

    // /store/vault is the vault's own store now: a trainer who already had that address gets a free one (once; it
    // costs one indexed look-up per connection, and nobody can take it any more).
    let taken: Vec<(i64, String)> = c.prepare("SELECT id, name FROM members WHERE slug='vault'")?
        .query_map([], |r| Ok((r.get(0)?, r.get(1)?)))?
        .collect::<Result<_, _>>()?;
    for (id, name) in taken {
        let s = unique_slug(c, &name, id)?;
        let s = if s == "vault" { format!("vault-{id}") } else { s };
        c.execute("UPDATE members SET slug=?1 WHERE id=?2", rusqlite::params![s, id])?;
    }

    // This runs on every connection, so it only writes when there's really something to move.
    let waiting: i64 = c.query_row("SELECT COUNT(*) FROM members WHERE vouch<>''", [], |r| r.get(0))?;
    if waiting == 0 {
        return Ok(());
    }
    c.execute_batch(
        "INSERT INTO vouches(member_id,text,hidden,created_at) SELECT id,vouch,CASE WHEN vouch_ok=1 THEN 0 ELSE 1 END,updated_at FROM members WHERE vouch<>'';
         UPDATE members SET vouch='',vouch_ok=0 WHERE vouch<>'';",
    )
}

pub fn slugify(name: &str) -> String {
    let mut s: String = name.to_lowercase()
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
        .collect();
    while s.contains("--") {
        s = s.replace("--", "-");
    }
    let res = s.trim_matches('-').to_string();
    if res.is_empty() {
        "seller".to_string()
    } else {
        res
    }
}

/// A web address for a new trainer, made from their name: "brock", then "brock-2" if that is taken. An address the site
/// keeps for itself (`sellers::reserved_slug`, such as "vault", the vault's own store) is never handed out: "Vault" gets "vault-2".
pub fn unique_slug(c: &Connection, name: &str, member_id: i64) -> rusqlite::Result<String> {
    let base = slugify(name);
    let mut candidate = base.clone();
    let mut n = 2;
    loop {
        let count: i64 = c.query_row(
            "SELECT COUNT(*) FROM members WHERE slug=?1 AND id<>?2",
            rusqlite::params![candidate, member_id],
            |r| r.get(0),
        )?;
        if count == 0 && !crate::sellers::reserved_slug(&candidate) {
            return Ok(candidate);
        }
        candidate = format!("{base}-{n}");
        n += 1;
    }
}

pub fn unique_binder_slug(c: &Connection, member_id: i64, title: &str, binder_id: Option<i64>) -> rusqlite::Result<String> {
    let base = slugify(title);
    let mut candidate = base.clone();
    let mut n = 2;
    loop {
        let count: i64 = match binder_id {
            Some(bid) => c.query_row(
                "SELECT COUNT(*) FROM member_binders WHERE member_id=?1 AND slug=?2 AND id<>?3",
                rusqlite::params![member_id, candidate, bid],
                |r| r.get(0),
            )?,
            None => c.query_row(
                "SELECT COUNT(*) FROM member_binders WHERE member_id=?1 AND slug=?2",
                rusqlite::params![member_id, candidate],
                |r| r.get(0),
            )?,
        };
        if count == 0 {
            return Ok(candidate);
        }
        candidate = format!("{base}-{n}");
        n += 1;
    }
}

#[derive(Clone, Debug, serde::Serialize)]
pub struct MemberBinder {
    pub id: i64,
    pub member_id: i64,
    pub title: String,
    pub slug: String,
    pub cover_card: Option<i64>,
    pub position: i64,
    pub created_at: i64,
    pub count: i64,
    pub cover_image: String,
    pub description: String,
    pub visibility: String,
    /// A photo the seller uploaded as the cover (`/uploads/mb…_l.jpg`): it fills the binder's tile by itself. Empty: the
    /// tile shows the binder's cards.
    pub photo: String,
    /// Its background colour ("#1e2a44"), or empty for the usual.
    pub color: String,
}

impl MemberBinder {
    /// Who can open it, in plain words for its page: "Link Only", "Private", or nothing when everyone can.
    pub fn who_text(&self) -> &'static str {
        match self.visibility.as_str() {
            "Unlisted" => "Link Only",
            "Private" => "Private",
            _ => "",
        }
    }
    pub fn count_text(&self) -> String {
        self.count.to_string()
    }
    pub fn has_image(&self) -> bool {
        !self.cover_image.is_empty()
    }
}

/// A link's address in short, for the title of its chip: "facebook.com/vaultshop".
pub fn short_link(u: &str) -> String {
    let t = u.trim_start_matches("https://").trim_start_matches("www.").trim_end_matches('/');
    let t = t.split(['?', '#']).next().unwrap_or(t);
    if t.chars().count() > 38 { t.chars().take(37).collect::<String>() + "…" } else { t.to_string() }
}

pub fn initial(name: &str) -> String {
    name.chars().next().map(|c| c.to_uppercase().collect()).unwrap_or_default()
}

#[derive(Clone, Debug, serde::Serialize)]
pub struct MemberCard {
    pub id: i64,
    pub member_id: i64,
    pub card_id: String,
    pub title: String,
    pub number: String,
    pub card_set: String,
    pub image: String,
    pub image_large: String,
    pub cond: String,
    /// Today's market price for a Near Mint copy, in pesos. 0 until it's known.
    pub value: f64,
    /// The trainer's own figure, if they've set one. It replaces the market's.
    pub value_own: f64,
    pub binder_id: Option<i64>,
    pub status: String,
    pub expires_at: i64,
    pub is_custom: bool,
    /// Copies in stock. 0 = sold out.
    pub qty: i64,
    pub finish: String,
    pub notes: String,
    /// Copies sold through the store.
    pub sold: i64,
    pub view_n: i64,
    pub save_n: i64,
    pub updated_at: i64,
    /// The seller asked the vault to look at this custom card.
    pub flagged: bool,
    /// "own": a card they have and show off. "sale": for sale in their store. "wish": a card they're after.
    pub kind: String,
    /// The VM tidied this own photo (1), found no card in it (2), or the trainer put the original back (3).
    pub photo_clean: i64,
}

impl MemberCard {
    /// Its status as it is shown: in proper case ("Out of stock" reads "Out Of Stock"). The stored word is unchanged.
    pub fn status_label(&self) -> String {
        proper(&self.status)
    }
    /// A photo the trainer took themselves, rather than a card from the catalogue. It isn't part of the vault.
    pub fn own_photo(&self) -> bool {
        self.card_id.starts_with("own:")
    }
    /// The picture is a photo this trainer uploaded (an own card, or a card from the card list shown with their own
    /// photo since 18 Nov 2026): its files go when the card goes.
    pub fn uploaded_photo(&self) -> bool {
        self.own_photo() || self.image_large.starts_with(&format!("/uploads/m{}-", self.member_id))
    }
    /// Shown to the public: anything not for sale, or a listing the store shows too (not hidden, sold or ended).
    pub fn on_show(&self) -> bool {
        self.kind != "sale" || matches!(self.status.as_str(), "Active" | "Out of stock" | "Reserved")
    }
    /// What this copy is worth: the trainer's own figure, or the market's adjusted for its condition.
    pub fn worth(&self) -> f64 {
        // A card with a market price is never worth less than a peso, so it never reads as \"no price\".
        if self.value_own > 0.0 { self.value_own } else if self.value > 0.0 { (self.value * condition_factor(&self.cond)).max(1.0) } else { 0.0 }
    }
    pub fn worth_text(&self) -> String {
        vault_search::peso(self.worth())
    }
    /// The market's figure for this copy, for the box where a trainer can replace it.
    pub fn market_text(&self) -> String {
        vault_search::peso(self.value * condition_factor(&self.cond))
    }
    pub fn own_text(&self) -> String {
        if self.value_own > 0.0 { format!("{:.0}", self.value_own) } else { String::new() }
    }
    /// The set's symbol.
    pub fn symbol(&self) -> String {
        vault_search::set_symbol(crate::sellers::catalogue_key(&self.card_id))
    }
    /// The asking price: the seller's own, or the market's for this condition.
    pub fn price_text(&self) -> String {
        vault_search::peso(self.worth())
    }
    pub fn has_price(&self) -> bool {
        self.worth() > 0.0
    }
    pub fn on_sale(&self) -> bool {
        self.status == "Active" || self.status == "Reserved"
    }
    /// Past its end date, or taken off sale by it.
    pub fn needs_update(&self) -> bool {
        self.status == "Expired" || (self.expires_at > 0 && self.expires_at < now())
    }
    pub fn expires_text(&self) -> String {
        if self.expires_at <= 0 {
            return String::new();
        }
        let left = self.expires_at - now();
        if left < 0 {
            "Ended".into()
        } else if left < 86400 {
            "Ends Today".into()
        } else {
            format!("{} Days Left", left / 86400)
        }
    }
    /// The finish in words ("Reverse Holo"), or nothing for a plain one.
    pub fn finish_text(&self) -> String {
        match self.finish.trim() {
            "" | "market" | "normal" | "Normal" => String::new(),
            f => crate::market::label(f),
        }
    }
    pub fn qty_text(&self) -> String {
        match self.qty {
            0 => "Sold Out".into(),
            1 => "1 Left".into(),
            n => format!("{n} In Stock"),
        }
    }
    pub fn when(&self) -> String {
        crate::sellers::ago(self.updated_at)
    }
    pub fn is_sale(&self) -> bool {
        self.kind == "sale"
    }
    pub fn is_wish(&self) -> bool {
        self.kind == "wish"
    }
    pub fn is_own(&self) -> bool {
        !self.is_sale() && !self.is_wish()
    }
    /// "Highlight", "For Sale" or "Wishlist".
    pub fn kind_label(&self) -> &'static str {
        match self.kind.as_str() {
            "sale" => "For Sale",
            "wish" => "Wishlist",
            _ => "Highlight",
        }
    }
    /// Can be bought right now: for sale, in stock, and not already spoken for.
    pub fn buyable(&self) -> bool {
        self.is_sale() && self.status == "Active" && self.qty > 0
    }
    /// One of the conditions the site offers in its lists (not a typed grade like "PSA 9").
    pub fn is_standard_cond(&self) -> bool {
        CONDITIONS.contains(&self.cond.as_str())
    }
    /// Which colour this card's condition gets.
    pub fn cond_class(&self) -> &'static str {
        vault_search::cond_class(&self.cond)
    }
    /// The sharpest picture there is.
    pub fn big(&self) -> &str {
        if self.image_large.is_empty() { &self.image } else { &self.image_large }
    }
    pub fn is_graded(&self) -> bool {
        crate::pricing::is_graded(&self.cond)
    }
    pub fn is_sealed(&self) -> bool {
        crate::pricing::is_sealed(&self.cond)
    }
    pub fn suggested_price(&self) -> Option<f64> {
        crate::pricing::suggest(self.value, &self.cond)
    }
    pub fn condition_share(&self) -> Option<f64> {
        crate::pricing::factor(&self.cond)
    }
}

/// A card a trainer has highlighted, with who it belongs to.
#[derive(Clone, Debug)]
pub struct Highlight {
    pub member: Member,
    pub card: MemberCard,
}

const MEMBER_COLS: &str = concat!("m.id,m.name,m.bio,m.avatar,m.highlight,m.profile_ok,(SELECT COUNT(*) FROM member_cards x WHERE x.member_id=m.id),m.locked_until,m.blocked,m.stars,m.role,", worth_sql!(), ",m.tags,m.slug,m.fb_url,m.tiktok_url,m.links,m.cover_photo,m.location,m.contact_info,m.contact_public,m.status,m.email,m.store_name,m.fb_group_url,m.ig_url,m.shopee_url,m.pay_info,m.pay_methods,m.notify_views,m.pay_public,m.seller,m.store_border,m.store_hidden,m.store_avatar,m.store_bio,m.page_cover,m.page_fb_url,m.page_ig_url,m.page_tiktok_url,m.page_links,m.store_look");
const MEMBER_COUNT: usize = 42;

fn map_member(r: &Row) -> rusqlite::Result<Member> {
    Ok(Member {
        id: r.get(0)?,
        name: r.get(1)?,
        bio: r.get(2)?,
        avatar: r.get(3)?,
        highlight: r.get(4)?,
        profile_ok: r.get::<_, i64>(5)? != 0,
        cards: r.get(6)?,
        locked_until: r.get(7)?,
        blocked: r.get::<_, i64>(8)? != 0,
        stars: r.get(9)?,
        role: r.get(10)?,
        worth: r.get(11)?,
        tags: r.get(12)?,
        slug: r.get(13)?,
        fb_url: r.get(14)?,
        tiktok_url: r.get(15)?,
        links: r.get(16)?,
        cover_photo: r.get(17)?,
        location: r.get(18)?,
        contact_info: r.get(19)?,
        contact_public: r.get::<_, i64>(20)? != 0,
        status: r.get(21)?,
        email: r.get(22)?,
        store_name: r.get(23)?,
        fb_group_url: r.get(24)?,
        ig_url: r.get(25)?,
        shopee_url: r.get(26)?,
        pay_info: r.get(27)?,
        pay_methods: r.get(28)?,
        notify_views: r.get::<_, i64>(29)? != 0,
        pay_public: r.get::<_, i64>(30)? != 0,
        seller: r.get::<_, i64>(31)? != 0,
        store_border: r.get(32)?,
        store_hidden: r.get::<_, i64>(33)? != 0,
        store_avatar: r.get(34)?,
        store_bio: r.get(35)?,
        page_cover: r.get(36)?,
        page_fb_url: r.get(37)?,
        page_ig_url: r.get(38)?,
        page_tiktok_url: r.get(39)?,
        page_links: r.get(40)?,
        store_look: r.get(41)?,
    })
}

pub const CARD_COLS: &str = "c.id,c.member_id,c.title,c.number,c.card_set,c.image,c.image_large,c.cond,c.card_id,c.value,c.value_own,c.binder_id,c.status,c.expires_at,c.is_custom,c.qty,c.finish,c.notes,c.sold,c.view_n,c.save_n,c.updated_at,c.review_flag,c.kind,c.photo_clean";
/// How many columns `CARD_COLS` has: anything selected after it starts here.
pub const CARD_N: usize = 25;

pub fn map_card(r: &Row, at: usize) -> rusqlite::Result<MemberCard> {
    Ok(MemberCard {
        id: r.get(at)?,
        member_id: r.get(at + 1)?,
        title: r.get(at + 2)?,
        number: r.get(at + 3)?,
        card_set: r.get(at + 4)?,
        image: r.get(at + 5)?,
        image_large: r.get(at + 6)?,
        cond: r.get(at + 7)?,
        card_id: r.get(at + 8)?,
        value: r.get(at + 9)?,
        value_own: r.get(at + 10)?,
        binder_id: r.get(at + 11)?,
        status: r.get(at + 12)?,
        expires_at: r.get(at + 13)?,
        is_custom: r.get::<_, i64>(at + 14)? != 0,
        qty: r.get(at + 15)?,
        finish: r.get(at + 16)?,
        notes: r.get(at + 17)?,
        sold: r.get(at + 18)?,
        view_n: r.get(at + 19)?,
        save_n: r.get(at + 20)?,
        updated_at: r.get(at + 21)?,
        flagged: r.get::<_, i64>(at + 22)? != 0,
        kind: r.get(at + 23)?,
        photo_clean: r.get(at + 24)?,
    })
}

pub fn now() -> i64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs() as i64).unwrap_or(0)
}

// ---------- what people may type ----------
/// A single line of plain text: no control characters, spaces tidied.
pub fn clean_line(s: &str, max: usize) -> String {
    s.split_whitespace().collect::<Vec<_>>().join(" ").chars().filter(|c| !c.is_control()).take(max).collect()
}

/// A few lines of plain text. Keeps line breaks, at most one blank line between paragraphs.
pub fn clean_text(s: &str, max: usize) -> String {
    let mut out = String::new();
    let mut blank = 0;
    for line in s.replace("\r\n", "\n").split('\n') {
        let l = line.split_whitespace().collect::<Vec<_>>().join(" ");
        let l: String = l.chars().filter(|c| !c.is_control()).collect();
        if l.is_empty() {
            blank += 1;
            continue;
        }
        if !out.is_empty() {
            out.push_str(if blank > 0 { "\n\n" } else { "\n" });
        }
        out.push_str(&l);
        blank = 0;
    }
    out.chars().take(max).collect::<String>().trim_end().to_string()
}

/// What makes two names "the same": case, spaces and punctuation don't count.
pub fn name_key(name: &str) -> String {
    name.chars().flat_map(char::to_lowercase).filter(|c| c.is_alphanumeric()).collect()
}

/// Checks a trainer name. Letters of any alphabet, numbers, spaces and - _ . only, and nothing pretending to be the site.
pub fn valid_name(raw: &str) -> Result<String, &'static str> {
    let name = clean_line(raw, 40);
    let n = name.chars().count();
    if !(2..=24).contains(&n) {
        return Err("A trainer name needs 2 to 24 letters or numbers.");
    }
    if !name.chars().all(|c| c.is_alphanumeric() || matches!(c, ' ' | '-' | '_' | '.')) {
        return Err("A trainer name can only use letters, numbers, spaces and - _ .");
    }
    let key = name_key(&name);
    if key.is_empty() {
        return Err("A trainer name needs at least one letter or number.");
    }
    if pretends_to_be_site(&key) {
        return Err("That name is reserved. Please pick another.");
    }
    Ok(name)
}

/// Whether a name (as name_key gives it) pretends to be the site or its people: trainer names and store names alike.
pub fn pretends_to_be_site(key: &str) -> bool {
    ["admin", "administrator", "moderator", "bigboysvault", "bigboys", "vaultowner", "owner", "official", "staff", "support"].iter().any(|bad| key.contains(bad))
}

pub fn valid_password(p: &str) -> Result<(), &'static str> {
    let n = p.chars().count();
    if n < 8 {
        Err("Your password needs at least 8 characters.")
    } else if n > 200 {
        Err("That password is too long.")
    } else {
        Ok(())
    }
}

// ---------- passwords and sessions ----------
pub fn hash_password(p: &str) -> Result<String, String> {
    let salt = SaltString::generate(&mut OsRng);
    Argon2::default().hash_password(p.as_bytes(), &salt).map(|h| h.to_string()).map_err(|e| e.to_string())
}

pub fn verify_password(p: &str, stored: &str) -> bool {
    PasswordHash::new(stored).is_ok_and(|h| Argon2::default().verify_password(p.as_bytes(), &h).is_ok())
}

/// The work a real password check does, for names that don't exist, so timing doesn't reveal which names are taken.
pub fn waste_time(p: &str) {
    static DUMMY: std::sync::OnceLock<String> = std::sync::OnceLock::new();
    let stored = DUMMY.get_or_init(|| hash_password("not a real password").unwrap_or_default());
    let _ = verify_password(p, stored);
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

fn token_hash(raw: &str) -> String {
    hex(&Sha256::digest(raw.as_bytes()))
}

/// A random password for when a trainer is locked out and asks the owner for help.
pub fn temp_password() -> String {
    let mut b = [0u8; 9];
    OsRng.fill_bytes(&mut b);
    hex(&b)
}

/// Only a hash of the session token is stored, so a copy of the database can't be used to sign in.
/// `keep_secs` is how long the server keeps it: `REMEMBER_SECS` for "remember me", else `SESSION_SECS`.
pub fn new_session(c: &Connection, member_id: i64, keep_secs: i64) -> rusqlite::Result<String> {
    let mut b = [0u8; 32];
    OsRng.fill_bytes(&mut b);
    let raw = hex(&b);
    let t = now();
    c.execute("DELETE FROM member_sessions WHERE expires<?1", [t])?;
    let remember = i64::from(keep_secs > SESSION_SECS);
    c.execute(
        "INSERT INTO member_sessions(token,member_id,expires,remember) VALUES(?1,?2,?3,?4)",
        rusqlite::params![token_hash(&raw), member_id, t + keep_secs.max(60), remember],
    )?;
    Ok(raw)
}

/// Whether this sign-in was made with "remember me" ticked, if it's still good.
pub fn session_remembered(c: &Connection, raw: &str) -> rusqlite::Result<Option<bool>> {
    c.query_row("SELECT remember FROM member_sessions WHERE token=?1 AND expires>?2", rusqlite::params![token_hash(raw), now()], |r| r.get::<_, i64>(0))
        .optional()
        .map(|v| v.map(|v| v != 0))
}

/// How many seconds this sign-in has left, if it's still good.
pub fn session_left(c: &Connection, raw: &str) -> rusqlite::Result<Option<i64>> {
    let t = now();
    c.query_row("SELECT expires FROM member_sessions WHERE token=?1 AND expires>?2", rusqlite::params![token_hash(raw), t], |r| r.get::<_, i64>(0))
        .optional()
        .map(|e| e.map(|e| e - t))
}

pub fn end_session(c: &Connection, raw: &str) -> rusqlite::Result<()> {
    c.execute("DELETE FROM member_sessions WHERE token=?1", [token_hash(raw)])?;
    Ok(())
}

pub fn from_session(c: &Connection, raw: &str) -> rusqlite::Result<Option<Member>> {
    let sql = format!("SELECT {MEMBER_COLS} FROM member_sessions s JOIN members m ON m.id=s.member_id WHERE s.token=?1 AND s.expires>?2 AND m.blocked=0");
    c.query_row(&sql, rusqlite::params![token_hash(raw), now()], map_member).optional()
}

// ---------- accounts ----------
/// A new trainer ticked the Terms And Conditions on Register: when.
pub fn agreed_to_terms(c: &Connection, id: i64) -> rusqlite::Result<()> {
    c.execute("UPDATE members SET terms_at=?2 WHERE id=?1", rusqlite::params![id, now()])?;
    Ok(())
}

pub fn create(c: &Connection, name: &str, pass_hash: &str) -> rusqlite::Result<Option<i64>> {
    let t = now();
    let r = c.execute(
        "INSERT INTO members(name,name_key,pass,created_at,updated_at,profile_ok) VALUES(?1,?2,?3,?4,?4,1) ON CONFLICT(name_key) DO NOTHING",
        rusqlite::params![name, name_key(name), pass_hash, t],
    )?;
    if r == 1 {
        let id = c.last_insert_rowid();
        let slug = unique_slug(c, name, id)?;
        c.execute("UPDATE members SET slug=?1 WHERE id=?2", rusqlite::params![slug, id])?;
        Ok(Some(id))
    } else {
        Ok(None)
    }
}

/// (id, stored password) for a sign-in attempt.
pub fn for_signin(c: &Connection, name: &str) -> rusqlite::Result<Option<(i64, String)>> {
    c.query_row("SELECT id,pass FROM members WHERE name_key=?1", [name_key(name)], |r| Ok((r.get(0)?, r.get(1)?))).optional()
}

pub fn password_of(c: &Connection, id: i64) -> rusqlite::Result<Option<String>> {
    c.query_row("SELECT pass FROM members WHERE id=?1", [id], |r| r.get(0)).optional()
}

/// A new password signs out everywhere, so a stolen session stops working.
pub fn set_password(c: &Connection, id: i64, pass_hash: &str) -> rusqlite::Result<()> {
    c.execute("UPDATE members SET pass=?2 WHERE id=?1", rusqlite::params![id, pass_hash])?;
    c.execute("DELETE FROM member_sessions WHERE member_id=?1", [id])?;
    Ok(())
}

pub fn get(c: &Connection, id: i64) -> rusqlite::Result<Option<Member>> {
    c.query_row(&format!("SELECT {MEMBER_COLS} FROM members m WHERE m.id=?1"), [id], map_member).optional()
}

pub fn by_slug(c: &Connection, slug: &str) -> rusqlite::Result<Option<Member>> {
    let sql = format!("SELECT {MEMBER_COLS} FROM members m WHERE m.slug=?1");
    c.query_row(&sql, [slug], map_member).optional()
}

pub fn approved_sellers(c: &Connection) -> rusqlite::Result<Vec<Member>> {
    let sql = format!(
        "SELECT {MEMBER_COLS} FROM members m
         WHERE m.profile_ok=1 AND m.blocked=0
           AND ((SELECT COUNT(*) FROM member_binders b WHERE b.member_id=m.id)>0
                OR (SELECT COUNT(*) FROM member_cards x WHERE x.member_id=m.id)>0)
         ORDER BY (m.stars > 0) DESC, m.stars DESC, m.created_at DESC, m.id DESC"
    );
    let mut st = c.prepare(&sql)?;
    let mut rows: Vec<Member> = st.query_map([], map_member)?.collect::<Result<Vec<_>, _>>()?;
    rows.sort_by(|a, b| b.worth.total_cmp(&a.worth).then_with(|| b.stars.cmp(&a.stars)));
    Ok(rows)
}

pub fn vouches_count(c: &Connection, member_id: i64) -> rusqlite::Result<i64> {
    c.query_row("SELECT COUNT(*) FROM vouches WHERE member_id=?1 AND hidden=0", [member_id], |r| r.get(0))
}

/// How many trainers registered since then.
pub fn joined_since(c: &Connection, since: i64) -> rusqlite::Result<i64> {
    c.query_row("SELECT COUNT(*) FROM members WHERE created_at>=?1", [since], |r| r.get(0))
}

/// Saves name, description and picture. The page stays live: nothing a trainer changes waits for approval.
/// Returns false when the name is already taken by someone else.
pub fn save_profile(c: &Connection, m: &Member, name: &str, bio: &str, avatar: Option<&str>) -> rusqlite::Result<bool> {
    save_page(c, m, &PageSave { name, bio, avatar, cover: None, fb_url: &m.page_fb_url, ig_url: &m.page_ig_url, tiktok_url: &m.page_tiktok_url, links: &m.page_links })
}

/// What a trainer's own page is saved with (Account Settings): never anything of their store's.
pub struct PageSave<'a> {
    pub name: &'a str,
    pub bio: &'a str,
    /// A new picture, or None to keep the one there.
    pub avatar: Option<&'a str>,
    /// A new cover photo, `Some("")` to take it off, or None to keep the one there.
    pub cover: Option<&'a str>,
    pub fb_url: &'a str,
    pub ig_url: &'a str,
    pub tiktok_url: &'a str,
    pub links: &'a str,
}

/// Saves a trainer's own page: name, words, picture, cover photo and links. A change goes back to an admin for a look
/// (the page isn't live again until then), as before. False: the name is someone else's.
pub fn save_page(c: &Connection, m: &Member, p: &PageSave) -> rusqlite::Result<bool> {
    let taken: Option<i64> = c.query_row("SELECT id FROM members WHERE name_key=?1 AND id<>?2", rusqlite::params![name_key(p.name), m.id], |r| r.get(0)).optional()?;
    if taken.is_some() {
        return Ok(false);
    }
    let (fb, ig, tt, links) = (clean_https_url(p.fb_url), clean_https_url(p.ig_url), clean_https_url(p.tiktok_url), crate::sellers::clean_link_lines(p.links));
    // The web address stays when the name changes, so links people shared keep working. It changes only in Store settings.
    let slug = if m.slug.is_empty() { unique_slug(c, p.name, m.id)? } else { m.slug.clone() };
    c.execute(
        "UPDATE members SET name=?2,name_key=?3,bio=?4,avatar=COALESCE(?5,avatar),updated_at=?6,slug=?7,
           page_cover=COALESCE(?8,page_cover),page_fb_url=?9,page_ig_url=?10,page_tiktok_url=?11,page_links=?12 WHERE id=?1",
        rusqlite::params![m.id, p.name, name_key(p.name), p.bio, p.avatar, now(), slug, p.cover, fb, ig, tt, links],
    )?;
    Ok(true)
}

/// A binder's cover picture: the card its owner picked while it is on sale in this binder, else the binder's first card
/// on sale, in the binder's order. Never a sold, hidden, highlight or wishlist card, so the store page, its binder tiles
/// and the Store Manager all show the same one.
const BINDER_COVER: &str = "COALESCE(
    (SELECT c.image FROM member_cards c WHERE c.id=b.cover_card AND c.member_id=b.member_id AND c.binder_id=b.id AND c.kind='sale' AND c.status IN ('Active','Reserved','Out of stock') AND c.image<>''),
    (SELECT c.image FROM member_cards c WHERE c.binder_id=b.id AND c.member_id=b.member_id AND c.kind='sale' AND c.status IN ('Active','Reserved','Out of stock') AND c.image<>'' ORDER BY c.position, c.id LIMIT 1),
    '')";

pub fn binders_of(c: &Connection, member_id: i64) -> rusqlite::Result<Vec<MemberBinder>> {
    let sql = format!("SELECT b.id, b.member_id, b.title, b.slug, b.cover_card, b.position, b.created_at,
                      (SELECT COUNT(*) FROM member_cards x WHERE x.binder_id=b.id AND x.member_id=b.member_id),
                      {BINDER_COVER},
                      b.description, b.visibility, b.photo, b.color
               FROM member_binders b
               WHERE b.member_id=?1
               ORDER BY b.position ASC, b.id ASC");
    let mut st = c.prepare(&sql)?;
    let rows = st.query_map([member_id], |r| {
        Ok(MemberBinder {
            id: r.get(0)?,
            member_id: r.get(1)?,
            title: r.get(2)?,
            slug: r.get(3)?,
            cover_card: r.get(4)?,
            position: r.get(5)?,
            created_at: r.get(6)?,
            count: r.get(7)?,
            cover_image: r.get(8)?,
            description: r.get(9)?,
            visibility: r.get(10)?,
            photo: r.get(11)?,
            color: r.get(12)?,
        })
    })?.collect::<Result<Vec<_>, _>>()?;
    Ok(rows)
}

pub fn binder_by_slug(c: &Connection, member_id: i64, slug: &str) -> rusqlite::Result<Option<MemberBinder>> {
    let sql = format!("SELECT b.id, b.member_id, b.title, b.slug, b.cover_card, b.position, b.created_at,
                      (SELECT COUNT(*) FROM member_cards x WHERE x.binder_id=b.id AND x.member_id=b.member_id),
                      {BINDER_COVER},
                      b.description, b.visibility, b.photo, b.color
               FROM member_binders b
               WHERE b.member_id=?1 AND b.slug=?2");
    c.query_row(&sql, rusqlite::params![member_id, slug], |r| {
        Ok(MemberBinder {
            id: r.get(0)?,
            member_id: r.get(1)?,
            title: r.get(2)?,
            slug: r.get(3)?,
            cover_card: r.get(4)?,
            position: r.get(5)?,
            created_at: r.get(6)?,
            count: r.get(7)?,
            cover_image: r.get(8)?,
            description: r.get(9)?,
            visibility: r.get(10)?,
            photo: r.get(11)?,
            color: r.get(12)?,
        })
    }).optional()
}

/// One binder by its number, whoever's it is (a binder shared in a message, `messages::share_copy`).
pub fn binder_by_id(c: &Connection, id: i64) -> rusqlite::Result<Option<MemberBinder>> {
    let Some(owner) = c.query_row("SELECT member_id FROM member_binders WHERE id=?1", [id], |r| r.get::<_, i64>(0)).optional()? else { return Ok(None) };
    Ok(binders_of(c, owner)?.into_iter().find(|b| b.id == id))
}

/// The most binders one trainer may have, and the longest a binder's name may be (in letters).
pub const MAX_BINDERS: i64 = 50;
pub const BINDER_NAME_MAX: usize = 60;

/// A binder's name as it is kept: trimmed, no line breaks, at most `BINDER_NAME_MAX` letters.
fn binder_name(title: &str) -> String {
    title.split_whitespace().collect::<Vec<_>>().join(" ").chars().filter(|c| !c.is_control()).take(BINDER_NAME_MAX).collect::<String>().trim().to_string()
}

/// How many binders this trainer has.
pub fn binder_count(c: &Connection, member_id: i64) -> rusqlite::Result<i64> {
    c.query_row("SELECT COUNT(*) FROM member_binders WHERE member_id=?1", [member_id], |r| r.get(0))
}

pub fn create_member_binder(c: &Connection, member_id: i64, title: &str) -> rusqlite::Result<MemberBinder> {
    let t = binder_name(title);
    let title = if t.is_empty() { "New Binder" } else { t.as_str() };
    let slug = unique_binder_slug(c, member_id, title, None)?;
    let t_now = now();
    c.execute(
        "INSERT INTO member_binders(member_id, title, slug, position, created_at)
         VALUES(?1, ?2, ?3, (SELECT COALESCE(MAX(position), -1) + 1 FROM member_binders WHERE member_id=?1), ?4)",
        rusqlite::params![member_id, title, slug, t_now],
    )?;
    let id = c.last_insert_rowid();
    Ok(MemberBinder {
        id,
        member_id,
        title: title.to_string(),
        slug,
        cover_card: None,
        position: 0,
        created_at: t_now,
        count: 0,
        cover_image: String::new(),
        description: String::new(),
        visibility: "Public".to_string(),
        color: String::new(),
        photo: String::new(),
    })
}

pub fn rename_member_binder(c: &Connection, member_id: i64, binder_id: i64, title: &str) -> rusqlite::Result<bool> {
    let t = binder_name(title);
    let t = t.as_str();
    if t.is_empty() {
        return Ok(false);
    }
    let slug = unique_binder_slug(c, member_id, t, Some(binder_id))?;
    let changed = c.execute(
        "UPDATE member_binders SET title=?3, slug=?4 WHERE id=?1 AND member_id=?2",
        rusqlite::params![binder_id, member_id, t, slug],
    )?;
    Ok(changed > 0)
}

pub fn delete_member_binder(c: &Connection, member_id: i64, binder_id: i64) -> rusqlite::Result<bool> {
    c.execute("UPDATE member_cards SET binder_id=NULL WHERE member_id=?1 AND binder_id=?2", rusqlite::params![member_id, binder_id])?;
    let changed = c.execute("DELETE FROM member_binders WHERE id=?1 AND member_id=?2", rusqlite::params![binder_id, member_id])?;
    Ok(changed > 0)
}

pub fn set_member_binder_cover(c: &Connection, member_id: i64, binder_id: i64, card_id: Option<i64>) -> rusqlite::Result<bool> {
    if let Some(cid) = card_id {
        let owns: i64 = c.query_row("SELECT COUNT(*) FROM member_cards WHERE id=?1 AND member_id=?2", rusqlite::params![cid, member_id], |r| r.get(0))?;
        if owns == 0 {
            return Ok(false);
        }
    }
    let changed = c.execute(
        "UPDATE member_binders SET cover_card=?3 WHERE id=?1 AND member_id=?2",
        rusqlite::params![binder_id, member_id, card_id],
    )?;
    Ok(changed > 0)
}

/// The photo a seller uploaded as this binder's cover ('' when there is none), to delete when the binder goes.
pub fn binder_photo(c: &Connection, member_id: i64, binder_id: i64) -> rusqlite::Result<String> {
    Ok(c.query_row("SELECT photo FROM member_binders WHERE id=?1 AND member_id=?2", rusqlite::params![binder_id, member_id], |r| r.get(0)).optional()?.unwrap_or_default())
}

/// An uploaded photo becomes the binder's cover, and a card picked before lets go: one cover at a time. `""` takes the
/// photo away (a card is picked, or the cover picks itself again). Returns the photo it replaced, for the caller to
/// delete, or None when the binder isn't this trainer's.
pub fn set_member_binder_photo(c: &Connection, member_id: i64, binder_id: i64, photo: &str) -> rusqlite::Result<Option<String>> {
    let Some(old) = c.query_row("SELECT photo FROM member_binders WHERE id=?1 AND member_id=?2", rusqlite::params![binder_id, member_id], |r| r.get::<_, String>(0)).optional()? else {
        return Ok(None);
    };
    if photo.is_empty() {
        c.execute("UPDATE member_binders SET photo='' WHERE id=?1 AND member_id=?2", rusqlite::params![binder_id, member_id])?;
    } else {
        c.execute("UPDATE member_binders SET photo=?3, cover_card=NULL WHERE id=?1 AND member_id=?2", rusqlite::params![binder_id, member_id, photo])?;
    }
    Ok(Some(old))
}

pub fn move_card_to_binder(c: &Connection, member_id: i64, card_id: i64, binder_id: Option<i64>) -> rusqlite::Result<bool> {
    if let Some(bid) = binder_id {
        let owns_b: i64 = c.query_row("SELECT COUNT(*) FROM member_binders WHERE id=?1 AND member_id=?2", rusqlite::params![bid, member_id], |r| r.get(0))?;
        if owns_b == 0 {
            return Ok(false);
        }
    }
    let changed = c.execute(
        "UPDATE member_cards SET binder_id=?3 WHERE id=?1 AND member_id=?2",
        rusqlite::params![card_id, member_id, binder_id],
    )?;
    Ok(changed > 0)
}

/// The order of the cards inside one of a trainer's binders (dragged, or sorted with one tap): `ids` first to last.
/// Cards that aren't theirs or aren't in this binder are ignored.
pub fn order_binder_cards(c: &Connection, member_id: i64, binder_id: i64, ids: &[i64]) -> rusqlite::Result<()> {
    let tx = c.unchecked_transaction()?;
    for (pos, cid) in ids.iter().take(1000).enumerate() {
        tx.execute("UPDATE member_cards SET position=?4 WHERE member_id=?1 AND id=?2 AND binder_id=?3", rusqlite::params![member_id, cid, binder_id, pos as i64])?;
    }
    tx.commit()
}

/// Put a trainer's binders in this order (drag and drop): `ids` first to last. Their other binders keep their order
/// after these; ids that aren't theirs are ignored.
pub fn reorder_member_binders(c: &Connection, member_id: i64, ids: &[i64]) -> rusqlite::Result<()> {
    let now: Vec<i64> = binders_of(c, member_id)?.into_iter().map(|b| b.id).collect();
    let mut order: Vec<i64> = vec![];
    for id in ids.iter().chain(now.iter()) {
        if now.contains(id) && !order.contains(id) {
            order.push(*id);
        }
    }
    let tx = c.unchecked_transaction()?;
    for (pos, id) in order.iter().enumerate() {
        tx.execute("UPDATE member_binders SET position=?3 WHERE id=?1 AND member_id=?2", rusqlite::params![id, member_id, pos as i64])?;
    }
    tx.commit()
}

/// What adding cards to a binder did: how many joined it, and how many of those left another binder to do so.
#[derive(Debug, Default, PartialEq, Eq)]
pub struct Added2Binder {
    pub added: usize,
    pub moved: usize,
}

/// Put a trainer's own cards in one of their binders, after the cards already in it. A card can be in one binder only,
/// so a card in another binder moves here. None when the binder isn't theirs; cards that aren't theirs are ignored.
pub fn add_to_member_binder(c: &Connection, member_id: i64, binder_id: i64, ids: &[i64]) -> rusqlite::Result<Option<Added2Binder>> {
    let owns: bool = c.query_row("SELECT EXISTS(SELECT 1 FROM member_binders WHERE id=?1 AND member_id=?2)", rusqlite::params![binder_id, member_id], |r| r.get(0))?;
    if !owns {
        return Ok(None);
    }
    let tx = c.unchecked_transaction()?;
    let mut next: i64 = tx.query_row("SELECT COALESCE(MAX(position), -1) + 1 FROM member_cards WHERE member_id=?1 AND binder_id=?2", rusqlite::params![member_id, binder_id], |r| r.get(0))?;
    let mut out = Added2Binder::default();
    for id in ids {
        let was: Option<Option<i64>> = tx.query_row("SELECT binder_id FROM member_cards WHERE id=?1 AND member_id=?2", rusqlite::params![id, member_id], |r| r.get(0)).optional()?;
        let Some(was) = was else { continue };
        if was == Some(binder_id) {
            continue;
        }
        tx.execute("UPDATE member_cards SET binder_id=?3, position=?4 WHERE id=?1 AND member_id=?2", rusqlite::params![id, member_id, binder_id, next])?;
        // The binder it left no longer has it as its cover.
        tx.execute("UPDATE member_binders SET cover_card=NULL WHERE member_id=?1 AND id<>?2 AND cover_card=?3", rusqlite::params![member_id, binder_id, id])?;
        next += 1;
        out.added += 1;
        if was.is_some() {
            out.moved += 1;
        }
    }
    tx.commit()?;
    Ok(Some(out))
}

/// Take a trainer's cards out of one of their binders: they stay theirs, just in no binder. Returns how many left it.
pub fn remove_from_member_binder(c: &Connection, member_id: i64, binder_id: i64, ids: &[i64]) -> rusqlite::Result<usize> {
    let tx = c.unchecked_transaction()?;
    let mut n = 0;
    for id in ids {
        n += tx.execute("UPDATE member_cards SET binder_id=NULL WHERE id=?1 AND member_id=?2 AND binder_id=?3", rusqlite::params![id, member_id, binder_id])?;
    }
    // A cover that has left the binder no longer covers it: the binder's first card does again.
    tx.execute(
        "UPDATE member_binders SET cover_card=NULL WHERE id=?1 AND member_id=?2 AND cover_card IS NOT NULL
           AND cover_card NOT IN (SELECT id FROM member_cards WHERE member_id=?2 AND binder_id=?1)",
        rusqlite::params![binder_id, member_id],
    )?;
    tx.commit()?;
    Ok(n)
}

/// A seller's cards on sale that aren't in this binder yet, for its "Add cards" picker, with the name of the binder each
/// is in now (if any). Found by name, number or set; cards in no binder first, then the store's own order.
pub fn binder_choices(c: &Connection, member_id: i64, binder_id: i64, q: &str, limit: usize) -> rusqlite::Result<Vec<(MemberCard, String)>> {
    let mut st = c.prepare(&format!(
        "SELECT {CARD_COLS}, COALESCE((SELECT b.title FROM member_binders b WHERE b.id=c.binder_id AND b.member_id=c.member_id), '')
         FROM member_cards c WHERE c.member_id=?1 AND c.kind='sale' AND c.status IN ('Active','Reserved','Out of stock') AND c.binder_id IS NOT ?2
         ORDER BY (c.binder_id IS NOT NULL), c.position, c.id"
    ))?;
    let words: Vec<String> = q.split_whitespace().take(6).map(|w| w.to_lowercase()).collect();
    let at = CARD_COLS.split(',').count();
    let mut out = vec![];
    for row in st.query_map(rusqlite::params![member_id, binder_id], |r| Ok((map_card(r, 0)?, r.get::<_, String>(at)?)))? {
        let (k, b) = row?;
        let hay = format!("{} {} {}", k.title, k.number, k.card_set).to_lowercase();
        if words.iter().all(|w| hay.contains(w.as_str())) {
            out.push((k, b));
            if out.len() >= limit {
                break;
            }
        }
    }
    Ok(out)
}

pub fn cards_of_binder(c: &Connection, member_id: i64, binder_id: Option<i64>) -> rusqlite::Result<Vec<MemberCard>> {
    let sql = format!("SELECT {CARD_COLS} FROM member_cards c WHERE c.member_id=?1 AND (?2 IS NULL OR c.binder_id=?2) ORDER BY c.position ASC, c.id ASC");
    let mut st = c.prepare(&sql)?;
    let v = st.query_map(rusqlite::params![member_id, binder_id], |r| map_card(r, 0))?.collect::<Result<Vec<_>, _>>()?;
    Ok(v)
}

// ---------- a person's own binders (their page's Personal Collection) ----------

/// One of a person's own binders: its cards are theirs (or on their wishlist), never for sale.
#[derive(Clone, Debug, PartialEq)]
pub struct PersonalBinder {
    pub id: i64,
    pub member_id: i64,
    pub title: String,
    pub description: String,
    /// Its background colour ("#1e2a44"), or empty for the usual.
    pub color: String,
    pub count: i64,
    /// Its first card's picture, for the tile ("" when it is empty).
    pub cover: String,
}

impl PersonalBinder {
    pub fn count_text(&self) -> String {
        format!("{} Card{}", self.count, if self.count == 1 { "" } else { "s" })
    }
}

const PB_COLS: &str = "b.id, b.member_id, b.title, b.description, b.color,
    (SELECT COUNT(*) FROM member_cards x WHERE x.pbinder_id=b.id AND x.member_id=b.member_id),
    COALESCE((SELECT x.image FROM member_cards x WHERE x.pbinder_id=b.id AND x.member_id=b.member_id AND x.image<>'' ORDER BY x.position, x.id LIMIT 1), '')";

fn map_pb(r: &Row) -> rusqlite::Result<PersonalBinder> {
    Ok(PersonalBinder { id: r.get(0)?, member_id: r.get(1)?, title: r.get(2)?, description: r.get(3)?, color: r.get(4)?, count: r.get(5)?, cover: r.get(6)? })
}

/// A person's own binders, in their order.
pub fn personal_binders(c: &Connection, member_id: i64) -> rusqlite::Result<Vec<PersonalBinder>> {
    c.prepare(&format!("SELECT {PB_COLS} FROM personal_binders b WHERE b.member_id=?1 ORDER BY b.position, b.id"))?.query_map([member_id], map_pb)?.collect()
}

pub fn personal_binder(c: &Connection, member_id: i64, id: i64) -> rusqlite::Result<Option<PersonalBinder>> {
    c.query_row(&format!("SELECT {PB_COLS} FROM personal_binders b WHERE b.member_id=?1 AND b.id=?2"), [member_id, id], map_pb).optional()
}

/// A new binder of their own, last in their order. None when they have the most a person may have.
pub fn create_personal_binder(c: &Connection, member_id: i64, title: &str) -> rusqlite::Result<Option<PersonalBinder>> {
    let n: i64 = c.query_row("SELECT COUNT(*) FROM personal_binders WHERE member_id=?1", [member_id], |r| r.get(0))?;
    if n >= MAX_BINDERS {
        return Ok(None);
    }
    let t = binder_name(title);
    let title = if t.is_empty() { "New Binder".to_string() } else { t };
    c.execute(
        "INSERT INTO personal_binders(member_id, title, position, created_at) VALUES(?1, ?2, (SELECT COALESCE(MAX(position), -1) + 1 FROM personal_binders WHERE member_id=?1), ?3)",
        rusqlite::params![member_id, title, now()],
    )?;
    personal_binder(c, member_id, c.last_insert_rowid())
}

/// Its name and words. False when it isn't theirs.
pub fn edit_personal_binder(c: &Connection, member_id: i64, id: i64, title: &str, description: &str, color: &str) -> rusqlite::Result<bool> {
    let t = binder_name(title);
    if t.is_empty() {
        return Ok(false);
    }
    let color = binder_color(color).unwrap_or_default();
    Ok(c.execute("UPDATE personal_binders SET title=?3, description=?4, color=?5 WHERE id=?2 AND member_id=?1", rusqlite::params![member_id, id, t, clean_text(description, 300), color])? == 1)
}

/// A binder's background colour as it is kept: "#rrggbb", or "" for none. A colour so light the site's light words
/// wouldn't read on it is darkened just enough that they do (the owner, 20 Nov 2026: every binder, store or personal,
/// can have its own). None: not a colour.
pub fn binder_color(raw: &str) -> Option<String> {
    let s = raw.trim().trim_start_matches('#');
    if s.is_empty() {
        return Some(String::new());
    }
    if s.len() != 6 || !s.chars().all(|c| c.is_ascii_hexdigit()) {
        return None;
    }
    let ch = |i: usize| u8::from_str_radix(&s[i..i + 2], 16).unwrap_or(0) as f64;
    let (mut r, mut g, mut b) = (ch(0), ch(2), ch(4));
    let lum = |r: f64, g: f64, b: f64| {
        let f = |v: f64| { let v = v / 255.0; if v <= 0.040_45 { v / 12.92 } else { ((v + 0.055) / 1.055).powf(2.4) } };
        0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
    };
    // The site's light words (#f6f2e8) need 4.5 to 1 on it: a relative lightness of about 0.18 at most.
    let mut k = 1.0;
    while lum(r, g, b) > 0.18 && k > 0.05 {
        k *= 0.92;
        r = (ch(0) * k).round();
        g = (ch(2) * k).round();
        b = (ch(4) * k).round();
    }
    Some(format!("#{:02x}{:02x}{:02x}", r as u8, g as u8, b as u8))
}

/// One place up (-1) or down (1) in their order.
pub fn move_personal_binder(c: &Connection, member_id: i64, id: i64, by: i64) -> rusqlite::Result<bool> {
    let mut ids: Vec<i64> = personal_binders(c, member_id)?.into_iter().map(|b| b.id).collect();
    let Some(at) = ids.iter().position(|x| *x == id) else { return Ok(false) };
    let to = at as i64 + by.signum();
    if to < 0 || to >= ids.len() as i64 {
        return Ok(false);
    }
    ids.swap(at, to as usize);
    for (pos, bid) in ids.iter().enumerate() {
        c.execute("UPDATE personal_binders SET position=?2 WHERE id=?1", rusqlite::params![bid, pos as i64])?;
    }
    Ok(true)
}

/// Deletes one of their binders. Returns the cards that were in it, for the caller to remove (their photos too);
/// None when it isn't theirs.
pub fn delete_personal_binder(c: &Connection, member_id: i64, id: i64) -> rusqlite::Result<Option<Vec<MemberCard>>> {
    if personal_binder(c, member_id, id)?.is_none() {
        return Ok(None);
    }
    let cards = personal_cards(c, member_id, id)?;
    c.execute("UPDATE member_cards SET pbinder_id=NULL WHERE member_id=?1 AND pbinder_id=?2", [member_id, id])?;
    c.execute("DELETE FROM personal_binders WHERE member_id=?1 AND id=?2", [member_id, id])?;
    Ok(Some(cards))
}

/// The cards in one of their binders, in its order.
pub fn personal_cards(c: &Connection, member_id: i64, id: i64) -> rusqlite::Result<Vec<MemberCard>> {
    c.prepare(&format!("SELECT {CARD_COLS} FROM member_cards c WHERE c.member_id=?1 AND c.pbinder_id=?2 ORDER BY c.position, c.id"))?
        .query_map([member_id, id], |r| map_card(r, 0))?
        .collect()
}

/// Their cards that aren't for sale and are in none of their binders (a card a seller took off sale, say).
pub fn loose_personal_cards(c: &Connection, member_id: i64) -> rusqlite::Result<Vec<MemberCard>> {
    c.prepare(&format!("SELECT {CARD_COLS} FROM member_cards c WHERE c.member_id=?1 AND c.kind IN ('own','wish') AND c.pbinder_id IS NULL ORDER BY c.position, c.id"))?
        .query_map([member_id], |r| map_card(r, 0))?
        .collect()
}

/// Puts one of their cards in one of their binders (last in it), as theirs: never one that is for sale.
pub fn put_in_personal(c: &Connection, member_id: i64, card_id: i64, binder_id: i64) -> rusqlite::Result<bool> {
    if personal_binder(c, member_id, binder_id)?.is_none() {
        return Ok(false);
    }
    let pos: i64 = c.query_row("SELECT COALESCE(MAX(position), -1) + 1 FROM member_cards WHERE member_id=?1 AND pbinder_id=?2", [member_id, binder_id], |r| r.get(0))?;
    Ok(c.execute(
        "UPDATE member_cards SET pbinder_id=?3, position=?4, kind=CASE WHEN kind='wish' THEN 'wish' ELSE 'own' END WHERE id=?2 AND member_id=?1 AND kind IN ('own','wish')",
        rusqlite::params![member_id, card_id, binder_id, pos],
    )? == 1)
}

/// A new name for one of their cards that isn't for sale.
pub fn rename_personal_card(c: &Connection, member_id: i64, card_id: i64, title: &str) -> rusqlite::Result<bool> {
    let t = clean_line(title, 120);
    if t.is_empty() {
        return Ok(false);
    }
    Ok(c.execute("UPDATE member_cards SET title=?3 WHERE id=?2 AND member_id=?1 AND kind IN ('own','wish')", rusqlite::params![member_id, card_id, t])? == 1)
}

pub fn set_profile_ok(c: &Connection, id: i64, ok: bool) -> rusqlite::Result<()> {
    c.execute("UPDATE members SET profile_ok=?2 WHERE id=?1", rusqlite::params![id, ok])?;
    Ok(())
}

/// Removes the trainer and everything of theirs, replies under their vouches included. Returns the files to delete.
pub fn delete(c: &Connection, id: i64) -> rusqlite::Result<Vec<String>> {
    c.execute_batch("BEGIN IMMEDIATE")?;
    let r = (|| {
        let mut files: Vec<String> = c.query_row("SELECT avatar FROM members WHERE id=?1", [id], |r| r.get(0)).optional()?.into_iter().filter(|a: &String| !a.is_empty()).collect();
        let mut st = c.prepare("SELECT path FROM vouch_images WHERE member_id=?1 OR vouch_id IN (SELECT id FROM vouches WHERE member_id=?1 OR parent_id IN (SELECT id FROM vouches WHERE member_id=?1))")?;
        files.extend(st.query_map([id], |r| r.get::<_, String>(0))?.collect::<Result<Vec<_>, _>>()?);
        c.execute("DELETE FROM vouch_images WHERE member_id=?1 OR vouch_id IN (SELECT id FROM vouches WHERE member_id=?1 OR parent_id IN (SELECT id FROM vouches WHERE member_id=?1))", [id])?;
        c.execute("DELETE FROM vouches WHERE member_id=?1 OR parent_id IN (SELECT id FROM vouches WHERE member_id=?1)", [id])?;
        c.execute("DELETE FROM star_awards WHERE member_id=?1", [id])?;
        let mut st = c.prepare("SELECT image, image_large FROM member_cards WHERE member_id=?1 AND (card_id LIKE 'own:%' OR image_large LIKE '/uploads/m' || ?1 || '-%')")?;
        for pair in st.query_map([id], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))? {
            let (a, b) = pair?;
            files.extend([a, b].into_iter().filter(|f| f.starts_with("/uploads/")));
        }
        // Their orders and the orders on their cards must not keep holding anything.
        crate::sellers::close_member_orders(c, id)?;
        // Their binders go too, with the cover photos they uploaded.
        let mut st = c.prepare("SELECT photo FROM member_binders WHERE member_id=?1 AND photo<>''")?;
        files.extend(st.query_map([id], |r| r.get::<_, String>(0))?.collect::<Result<Vec<_>, _>>()?);
        files.extend(crate::game_profile::forget(c, id)?);
        crate::shift_words::forget(c, id)?;
        c.execute("DELETE FROM member_binders WHERE member_id=?1", [id])?;
        c.execute("DELETE FROM member_cards WHERE member_id=?1", [id])?;
        c.execute("DELETE FROM chat_messages WHERE member_id=?1", [id])?;
        c.execute("DELETE FROM member_sessions WHERE member_id=?1", [id])?;
        c.execute("DELETE FROM members WHERE id=?1", [id])?;
        Ok(files)
    })();
    c.execute_batch(if r.is_ok() { "COMMIT" } else { "ROLLBACK" })?;
    r
}

// ---------- the owner's controls ----------
/// No posting or changes for this many hours. Their page and vouches stay up.
pub fn lock(c: &Connection, id: i64, hours: i64) -> rusqlite::Result<()> {
    c.execute("UPDATE members SET locked_until=?2 WHERE id=?1", [id, now() + hours * 3600])?;
    Ok(())
}

pub fn unlock(c: &Connection, id: i64) -> rusqlite::Result<()> {
    c.execute("UPDATE members SET locked_until=0 WHERE id=?1", [id])?;
    Ok(())
}

/// Blocked: signed out, can't sign in, and everything of theirs comes off the site until they're unblocked.
/// Their open orders close too, both ways: what they were buying, and what people wanted from their store (each buyer is told).
pub fn set_blocked(c: &Connection, id: i64, blocked: bool) -> rusqlite::Result<()> {
    one_write(c, || {
        c.execute("UPDATE members SET blocked=?2 WHERE id=?1", rusqlite::params![id, blocked])?;
        if blocked {
            c.execute("DELETE FROM member_sessions WHERE member_id=?1", [id])?;
            crate::sellers::close_member_orders(c, id)?;
        }
        Ok(())
    })
}

/// Runs `f` as one write: all of it happens, or none. Inside a write that's already open, it simply joins it.
fn one_write<T>(c: &Connection, f: impl FnOnce() -> rusqlite::Result<T>) -> rusqlite::Result<T> {
    if !c.is_autocommit() {
        return f();
    }
    c.execute_batch("BEGIN IMMEDIATE")?;
    let r = f();
    if r.is_ok() {
        if let Err(e) = c.execute_batch("COMMIT") {
            c.execute_batch("ROLLBACK").ok();
            return Err(e);
        }
    } else {
        c.execute_batch("ROLLBACK").ok();
    }
    r
}

/// Gives a trainer a role, or takes it away.
pub fn set_tags(c: &Connection, id: i64, tags: &str) -> rusqlite::Result<()> {
    c.execute("UPDATE members SET tags=?2 WHERE id=?1", rusqlite::params![id, tags])?;
    Ok(())
}

/// Switches a trainer's store on or off (admins only). Off: open reservations and offers on their cards close, and each buyer is told.
/// What they are buying from others stays as it is.
pub fn set_seller(c: &Connection, id: i64, on: bool) -> rusqlite::Result<()> {
    one_write(c, || {
        c.execute("UPDATE members SET seller=?2, updated_at=?3 WHERE id=?1", rusqlite::params![id, on, now()])?;
        if !on {
            crate::sellers::close_store_orders(c, id)?;
        }
        Ok(())
    })
}

pub fn set_role(c: &Connection, id: i64, role: &str) -> rusqlite::Result<()> {
    c.execute("UPDATE members SET role=?2 WHERE id=?1", rusqlite::params![id, role])?;
    Ok(())
}

pub fn role_of(c: &Connection, id: i64) -> rusqlite::Result<String> {
    c.query_row("SELECT role FROM members WHERE id=?1", [id], |r| r.get(0)).optional().map(Option::unwrap_or_default)
}

/// The role of whoever is signed in, if they hold one and can use it. Locked or blocked staff have no powers.
pub fn staff_from_session(c: &Connection, raw: &str) -> rusqlite::Result<Option<(i64, String)>> {
    let t = now();
    c.query_row(
        "SELECT m.id,m.role FROM member_sessions s JOIN members m ON m.id=s.member_id WHERE s.token=?1 AND s.expires>?2 AND m.blocked=0 AND m.locked_until<=?2 AND m.role<>''",
        rusqlite::params![token_hash(raw), t],
        |r| Ok((r.get(0)?, r.get(1)?)),
    )
    .optional()
}

/// Who wrote this vouch or reply, and their role.
pub fn vouch_author(c: &Connection, id: i64) -> rusqlite::Result<Option<(i64, String)>> {
    c.query_row("SELECT m.id,m.role FROM vouches v JOIN members m ON m.id=v.member_id WHERE v.id=?1", [id], |r| Ok((r.get(0)?, r.get(1)?))).optional()
}

/// Who uploaded this photo, and their role.
pub fn photo_author(c: &Connection, id: i64) -> rusqlite::Result<Option<(i64, String)>> {
    c.query_row("SELECT m.id,m.role FROM vouch_images i JOIN members m ON m.id=i.member_id WHERE i.id=?1", [id], |r| Ok((r.get(0)?, r.get(1)?))).optional()
}

pub fn is_blocked(c: &Connection, id: i64) -> rusqlite::Result<bool> {
    c.query_row("SELECT blocked FROM members WHERE id=?1", [id], |r| r.get::<_, i64>(0)).map(|b| b != 0)
}

pub fn give_stars(c: &Connection, id: i64, points: i64, reason: &str) -> rusqlite::Result<()> {
    c.execute("INSERT INTO star_awards(member_id,points,reason,created_at) VALUES(?1,?2,?3,?4)", rusqlite::params![id, points, reason, now()])?;
    c.execute("UPDATE members SET stars=stars+?2 WHERE id=?1", [id, points])?;
    Ok(())
}

/// Takes an award back, for when the owner tapped the wrong trainer.
pub fn undo_award(c: &Connection, member_id: i64, award_id: i64) -> rusqlite::Result<()> {
    let points: Option<i64> = c.query_row("SELECT points FROM star_awards WHERE id=?1 AND member_id=?2", [award_id, member_id], |r| r.get(0)).optional()?;
    if let Some(points) = points {
        c.execute("DELETE FROM star_awards WHERE id=?1", [award_id])?;
        c.execute("UPDATE members SET stars=MAX(0,stars-?2) WHERE id=?1", [member_id, points])?;
    }
    Ok(())
}

pub fn awards_of(c: &Connection, member_id: i64, limit: i64) -> rusqlite::Result<Vec<Award>> {
    let mut st = c.prepare("SELECT id,points,reason,created_at FROM star_awards WHERE member_id=?1 ORDER BY id DESC LIMIT ?2")?;
    let v = st.query_map([member_id, limit], |r| Ok(Award { id: r.get(0)?, points: r.get(1)?, reason: r.get(2)?, created_at: r.get(3)? }))?.collect::<Result<Vec<_>, _>>()?;
    Ok(v)
}

// ---------- vouches and replies ----------
const VOUCH_COLS: &str = concat!(
    "v.id,v.member_id,v.parent_id,m.name,CASE WHEN m.profile_ok=1 THEN m.avatar ELSE '' END,m.stars,v.text,v.hidden,v.created_at,m.role,",
    worth_sql!(),
    ",m.tags,v.store_id,",
    // The store's name ("Hayme's store" when it has none) and address part; the vault's (0) are filled in by `name_store`.
    "COALESCE((SELECT CASE WHEN TRIM(s.store_name)<>'' THEN TRIM(s.store_name) ELSE s.name || '''s store' END FROM members s WHERE s.id=v.store_id),''),",
    "COALESCE((SELECT s.slug FROM members s WHERE s.id=v.store_id),'')"
);

fn map_vouch(r: &Row) -> rusqlite::Result<Vouch> {
    Ok(Vouch {
        id: r.get(0)?,
        member_id: r.get(1)?,
        parent_id: r.get(2)?,
        name: r.get(3)?,
        avatar: r.get(4)?,
        stars: r.get(5)?,
        text: r.get(6)?,
        hidden: r.get::<_, i64>(7)? != 0,
        created_at: r.get(8)?,
        role: r.get(9)?,
        images: vec![],
        replies: vec![],
        worth: r.get(10)?,
        tags: r.get(11)?,
        store_id: r.get(12)?,
        store_name: r.get(13)?,
        store_slug: r.get(14)?,
    })
}

/// The vault's store is not a member: its name is the site's, its address /store/vault.
fn name_store(c: &Connection, v: &mut Vouch) {
    if v.store_id == 0 {
        v.store_name = crate::blocks::setting(c, "brand").ok().flatten().map(|b| b.trim().to_string()).filter(|b| !b.is_empty()).unwrap_or_else(|| "Big Boys Vault".into());
        v.store_slug = "vault".into();
    }
}

fn images_of(c: &Connection, vouch_id: i64) -> rusqlite::Result<Vec<VouchImage>> {
    let mut st = c.prepare_cached("SELECT id,path,thumb,w,h FROM vouch_images WHERE vouch_id=?1 ORDER BY id")?;
    let v = st.query_map([vouch_id], |r| Ok(VouchImage { id: r.get(0)?, path: r.get(1)?, thumb: r.get(2)?, w: r.get(3)?, h: r.get(4)? }))?.collect::<Result<Vec<_>, _>>()?;
    Ok(v)
}

fn fill_vouch(c: &Connection, v: &mut Vouch) -> rusqlite::Result<()> {
    v.images = images_of(c, v.id)?;
    name_store(c, v);
    if v.parent_id.is_none() {
        let mut st = c.prepare_cached(&format!("SELECT {VOUCH_COLS} FROM vouches v JOIN members m ON m.id=v.member_id WHERE v.parent_id=?1 AND v.hidden=0 AND m.blocked=0 ORDER BY v.id"))?;
        let mut replies = st.query_map([v.id], map_vouch)?.collect::<Result<Vec<_>, _>>()?;
        for r in &mut replies {
            r.images = images_of(c, r.id)?;
        }
        v.replies = replies;
    }
    Ok(())
}

/// Newest first. `member` narrows it to one trainer, `before` is for "Show more".
pub fn public_vouches(c: &Connection, member: Option<i64>, before: Option<i64>, limit: i64) -> rusqlite::Result<Vec<Vouch>> {
    let sql = format!("SELECT {VOUCH_COLS} FROM vouches v JOIN members m ON m.id=v.member_id WHERE v.parent_id IS NULL AND v.hidden=0 AND m.blocked=0 AND (?1 IS NULL OR v.member_id=?1) AND (?2 IS NULL OR v.id<?2) ORDER BY v.id DESC LIMIT ?3");
    let mut st = c.prepare(&sql)?;
    let mut list = st.query_map(rusqlite::params![member, before, limit], map_vouch)?.collect::<Result<Vec<_>, _>>()?;
    for v in &mut list {
        fill_vouch(c, v)?;
    }
    Ok(list)
}

/// How many vouches the vouch wall shows (`public_vouches` with no trainer picked), replies not counted.
pub fn public_vouch_count(c: &Connection) -> rusqlite::Result<i64> {
    c.query_row("SELECT COUNT(*) FROM vouches v JOIN members m ON m.id=v.member_id WHERE v.parent_id IS NULL AND v.hidden=0 AND m.blocked=0", [], |r| r.get(0))
}

/// One store's vouches (0: the vault's), newest first, with their replies: what its Vouches window shows.
pub fn store_vouches(c: &Connection, store: i64, limit: i64) -> rusqlite::Result<Vec<Vouch>> {
    let sql = format!("SELECT {VOUCH_COLS} FROM vouches v JOIN members m ON m.id=v.member_id WHERE v.store_id=?1 AND v.parent_id IS NULL AND v.hidden=0 AND m.blocked=0 ORDER BY v.id DESC LIMIT ?2");
    let mut st = c.prepare(&sql)?;
    let mut list = st.query_map(rusqlite::params![store, limit], map_vouch)?.collect::<Result<Vec<_>, _>>()?;
    for v in &mut list {
        fill_vouch(c, v)?;
    }
    Ok(list)
}

/// How many vouches one store has (0: the vault), replies not counted.
pub fn store_vouch_count(c: &Connection, store: i64) -> rusqlite::Result<i64> {
    c.query_row("SELECT COUNT(*) FROM vouches v JOIN members m ON m.id=v.member_id WHERE v.store_id=?1 AND v.parent_id IS NULL AND v.hidden=0 AND m.blocked=0", [store], |r| r.get(0))
}

/// A store anyone may vouch for: the vault's (0), or a seller's that is open (approved, not blocked, selling).
pub fn vouchable_store(c: &Connection, store: i64) -> rusqlite::Result<bool> {
    if store == 0 {
        return Ok(true);
    }
    let n: i64 = c.query_row("SELECT COUNT(*) FROM members WHERE id=?1 AND seller=1 AND profile_ok=1 AND blocked=0 AND store_hidden=0", [store], |r| r.get(0))?;
    Ok(n > 0)
}

/// One vouch or reply, if the public may see it.
pub fn public_vouch(c: &Connection, id: i64) -> rusqlite::Result<Option<Vouch>> {
    let sql = format!("SELECT {VOUCH_COLS} FROM vouches v JOIN members m ON m.id=v.member_id WHERE v.id=?1 AND v.hidden=0 AND m.blocked=0");
    let mut v = c.query_row(&sql, [id], map_vouch).optional()?;
    if let Some(x) = &mut v {
        fill_vouch(c, x)?;
    }
    Ok(v)
}

/// Everything, hidden or not, for the owner's screen.
pub fn admin_feed(c: &Connection, limit: i64) -> rusqlite::Result<Vec<Vouch>> {
    let mut st = c.prepare(&format!("SELECT {VOUCH_COLS} FROM vouches v JOIN members m ON m.id=v.member_id ORDER BY v.id DESC LIMIT ?1"))?;
    let mut list = st.query_map([limit], map_vouch)?.collect::<Result<Vec<_>, _>>()?;
    for v in &mut list {
        v.images = images_of(c, v.id)?;
        name_store(c, v);
    }
    Ok(list)
}

pub enum Posted {
    Yes(i64),
    Empty,
    NoParent,
}

/// Posts a vouch for a store (0: the vault's) or a reply, with the photos this trainer just uploaded. Goes up straight
/// away. A reply belongs to the same store as the vouch it answers, whatever `store` says.
pub fn post_vouch(c: &Connection, member_id: i64, parent: Option<i64>, store: i64, text: &str, photos: &[i64]) -> rusqlite::Result<Posted> {
    c.execute_batch("BEGIN IMMEDIATE")?;
    let r = (|| {
        // A reply to a reply joins the same conversation.
        let (parent, store) = match parent {
            Some(p) => {
                let found: Option<(Option<i64>, i64, i64)> = c.query_row("SELECT v.parent_id,v.hidden,v.store_id FROM vouches v JOIN members m ON m.id=v.member_id WHERE v.id=?1 AND m.blocked=0", [p], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?))).optional()?;
                match found {
                    Some((up, 0, s)) => (Some(up.unwrap_or(p)), s),
                    _ => return Ok(Posted::NoParent),
                }
            }
            None => (None, store),
        };
        c.execute("INSERT INTO vouches(member_id,parent_id,store_id,text,created_at) VALUES(?1,?2,?3,?4,?5)", rusqlite::params![member_id, parent, store, text, now()])?;
        let id = c.last_insert_rowid();
        let mut attached = 0;
        for p in photos {
            attached += c.execute("UPDATE vouch_images SET vouch_id=?1 WHERE id=?2 AND member_id=?3 AND vouch_id=0", [id, *p, member_id])?;
        }
        if text.is_empty() && attached == 0 {
            c.execute("DELETE FROM vouches WHERE id=?1", [id])?;
            return Ok(Posted::Empty);
        }
        Ok(Posted::Yes(id))
    })();
    c.execute_batch(if r.is_ok() { "COMMIT" } else { "ROLLBACK" })?;
    r
}

pub fn posts_last_hour(c: &Connection, member_id: i64, replies: bool) -> rusqlite::Result<i64> {
    c.query_row("SELECT COUNT(*) FROM vouches WHERE member_id=?1 AND created_at>?2 AND (parent_id IS NOT NULL)=?3", rusqlite::params![member_id, now() - 3600, replies], |r| r.get(0))
}

pub fn photos_last_hour(c: &Connection, member_id: i64) -> rusqlite::Result<i64> {
    c.query_row("SELECT COUNT(*) FROM vouch_images WHERE member_id=?1 AND created_at>?2", [member_id, now() - 3600], |r| r.get(0))
}

/// How much room trainers' photos take: vouch photos and their own card photos.
pub fn photo_bytes(c: &Connection) -> rusqlite::Result<i64> {
    c.query_row("SELECT (SELECT COALESCE(SUM(bytes),0) FROM vouch_images) + (SELECT COALESCE(SUM(photo_bytes),0) FROM member_cards)", [], |r| r.get(0))
}

/// Keeps the size of a trainer's own card photo, so the photo-space limit counts it.
pub fn set_card_photo_bytes(c: &Connection, card_id: i64, bytes: i64) -> rusqlite::Result<()> {
    c.execute("UPDATE member_cards SET photo_bytes=?2 WHERE id=?1", [card_id, bytes])?;
    Ok(())
}

/// Own card photos added before their size was kept: (card id, small picture, big picture).
pub fn unmeasured_card_photos(c: &Connection, limit: i64) -> rusqlite::Result<Vec<(i64, String, String)>> {
    let mut st = c.prepare("SELECT id,image,image_large FROM member_cards WHERE card_id LIKE 'own:%' AND photo_bytes=0 LIMIT ?1")?;
    let v = st.query_map([limit], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?)))?.collect::<Result<Vec<_>, _>>()?;
    Ok(v)
}

/// How many of their own card photos a trainer has.
pub fn own_photo_count(c: &Connection, member_id: i64) -> rusqlite::Result<i64> {
    c.query_row("SELECT COUNT(*) FROM member_cards WHERE member_id=?1 AND card_id LIKE 'own:%'", [member_id], |r| r.get(0))
}

/// A photo uploaded and waiting for its vouch to be posted.
pub fn add_photo(c: &Connection, member_id: i64, path: &str, thumb: &str, w: i64, h: i64, bytes: i64) -> rusqlite::Result<i64> {
    c.execute("INSERT INTO vouch_images(member_id,path,thumb,w,h,bytes,created_at) VALUES(?1,?2,?3,?4,?5,?6,?7)", rusqlite::params![member_id, path, thumb, w, h, bytes, now()])?;
    Ok(c.last_insert_rowid())
}

/// A photo taken out before posting. Returns its file.
pub fn drop_waiting_photo(c: &Connection, member_id: i64, id: i64) -> rusqlite::Result<Option<String>> {
    let path: Option<String> = c.query_row("SELECT path FROM vouch_images WHERE id=?1 AND member_id=?2 AND vouch_id=0", [id, member_id], |r| r.get(0)).optional()?;
    if path.is_some() {
        c.execute("DELETE FROM vouch_images WHERE id=?1", [id])?;
    }
    Ok(path)
}

/// Photos uploaded a day ago and never posted. Returns their files.
pub fn sweep_waiting_photos(c: &Connection) -> rusqlite::Result<Vec<String>> {
    let cutoff = now() - 86_400;
    let mut st = c.prepare("SELECT path FROM vouch_images WHERE vouch_id=0 AND created_at<?1")?;
    let files = st.query_map([cutoff], |r| r.get::<_, String>(0))?.collect::<Result<Vec<_>, _>>()?;
    c.execute("DELETE FROM vouch_images WHERE vouch_id=0 AND created_at<?1", [cutoff])?;
    Ok(files)
}

/// Who wrote it, for checking who may delete it.
pub fn vouch_owner(c: &Connection, id: i64) -> rusqlite::Result<Option<i64>> {
    c.query_row("SELECT member_id FROM vouches WHERE id=?1", [id], |r| r.get(0)).optional()
}

/// Its writer changes a vouch's words (or a reply's). False: it isn't theirs, or it would be left with no words and
/// no photos.
pub fn edit_vouch(c: &Connection, id: i64, member_id: i64, text: &str) -> rusqlite::Result<bool> {
    let pics: i64 = c.query_row("SELECT COUNT(*) FROM vouch_images WHERE vouch_id=?1", [id], |r| r.get(0))?;
    if text.is_empty() && pics == 0 {
        return Ok(false);
    }
    Ok(c.execute("UPDATE vouches SET text=?3 WHERE id=?1 AND member_id=?2", rusqlite::params![id, member_id, text])? == 1)
}

pub fn set_vouch_hidden(c: &Connection, id: i64, hidden: bool) -> rusqlite::Result<()> {
    c.execute("UPDATE vouches SET hidden=?2 WHERE id=?1", rusqlite::params![id, hidden])?;
    Ok(())
}

/// Deletes a vouch with its replies and photos. Returns the files to delete.
pub fn delete_vouch(c: &Connection, id: i64) -> rusqlite::Result<Vec<String>> {
    c.execute_batch("BEGIN IMMEDIATE")?;
    let r = (|| {
        let mut st = c.prepare("SELECT path FROM vouch_images WHERE vouch_id=?1 OR vouch_id IN (SELECT id FROM vouches WHERE parent_id=?1)")?;
        let files = st.query_map([id], |r| r.get::<_, String>(0))?.collect::<Result<Vec<_>, _>>()?;
        c.execute("DELETE FROM vouch_images WHERE vouch_id=?1 OR vouch_id IN (SELECT id FROM vouches WHERE parent_id=?1)", [id])?;
        c.execute("DELETE FROM vouches WHERE id=?1 OR parent_id=?1", [id])?;
        Ok(files)
    })();
    c.execute_batch(if r.is_ok() { "COMMIT" } else { "ROLLBACK" })?;
    r
}

/// The owner takes one photo off a vouch. Returns its file. A vouch left with no words and no photos goes too.
pub fn delete_photo(c: &Connection, id: i64) -> rusqlite::Result<Option<String>> {
    let found: Option<(String, i64)> = c.query_row("SELECT path,vouch_id FROM vouch_images WHERE id=?1", [id], |r| Ok((r.get(0)?, r.get(1)?))).optional()?;
    let Some((path, vouch)) = found else { return Ok(None) };
    c.execute("DELETE FROM vouch_images WHERE id=?1", [id])?;
    c.execute(
        "DELETE FROM vouches WHERE id=?1 AND text='' AND NOT EXISTS (SELECT 1 FROM vouch_images WHERE vouch_id=?1) AND NOT EXISTS (SELECT 1 FROM vouches r WHERE r.parent_id=?1)",
        [vouch],
    )?;
    Ok(Some(path))
}

/// The trainer was here just now (the Trainers page's order).
pub fn touch_seen(c: &Connection, id: i64, now: i64) -> rusqlite::Result<usize> {
    c.execute("UPDATE members SET last_seen=?2 WHERE id=?1 AND last_seen<?2", rusqlite::params![id, now])
}

/// When each trainer was last active: the later of when they were last seen and the last thing they did (a card put up
/// or changed, a post, a comment, a reaction, a chat or private message, a game save). Tables a copy lacks are skipped.
pub fn last_active_all(c: &Connection) -> rusqlite::Result<std::collections::HashMap<i64, i64>> {
    let has = |t: &str| -> rusqlite::Result<bool> { Ok(c.query_row("SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name=?1", [t], |r| r.get::<_, i64>(0))? > 0) };
    let mut parts = vec!["SELECT id AS who, last_seen AS t FROM members".to_string()];
    for (table, who, at) in [
        ("member_cards", "member_id", "updated_at"),
        ("posts", "member_id", "created_at"),
        ("comments", "member_id", "created_at"),
        ("reactions", "member_id", "created_at"),
        ("chat_messages", "member_id", "created_at"),
        ("dm_messages", "author", "created_at"),
        ("vouches", "member_id", "created_at"),
    ] {
        if has(table)? {
            parts.push(format!("SELECT {who} AS who, MAX(CAST({at} AS INTEGER)) AS t FROM {table} GROUP BY {who}"));
        }
    }
    let sql = format!("SELECT who, MAX(t) FROM ({}) GROUP BY who", parts.join(" UNION ALL "));
    let mut st = c.prepare(&sql)?;
    let v = st.query_map([], |r| Ok((r.get::<_, i64>(0)?, r.get::<_, Option<i64>>(1)?.unwrap_or(0))))?.collect::<Result<_, _>>()?;
    Ok(v)
}

// ---------- what the public sees ----------
pub fn approved(c: &Connection) -> rusqlite::Result<Vec<Member>> {
    let mut st = c.prepare(&format!("SELECT {MEMBER_COLS} FROM members m WHERE m.profile_ok=1 AND m.blocked=0 ORDER BY m.stars DESC, m.created_at DESC, m.id DESC LIMIT 500"))?;
    let v = st.query_map([], map_member)?.collect::<Result<Vec<_>, _>>()?;
    Ok(v)
}

/// How many trainers the Trainers page shows.
pub fn approved_count(c: &Connection) -> rusqlite::Result<i64> {
    c.query_row("SELECT COUNT(*) FROM members m WHERE m.profile_ok=1 AND m.blocked=0", [], |r| r.get(0))
}

/// A few trainers' faces for the home page: those with a picture first, then the most stars.
pub fn approved_faces(c: &Connection, limit: i64) -> rusqlite::Result<Vec<Member>> {
    let mut st = c.prepare(&format!("SELECT {MEMBER_COLS} FROM members m WHERE m.profile_ok=1 AND m.blocked=0 ORDER BY (m.avatar<>'') DESC, m.stars DESC, m.id DESC LIMIT ?1"))?;
    let v = st.query_map([limit], map_member)?.collect::<Result<Vec<_>, _>>()?;
    Ok(v)
}

pub fn approved_highlights(c: &Connection, limit: i64) -> rusqlite::Result<Vec<Highlight>> {
    let n = MEMBER_COUNT;
    let sql = format!("SELECT {MEMBER_COLS},{CARD_COLS} FROM members m JOIN member_cards c ON c.id=m.highlight AND c.member_id=m.id WHERE m.profile_ok=1 AND m.blocked=0 AND (c.kind<>'sale' OR (c.status IN ('Active','Out of stock','Reserved') AND m.store_hidden=0)) ORDER BY m.updated_at DESC, m.id DESC LIMIT ?1");
    let mut st = c.prepare(&sql)?;
    let v = st.query_map([limit], |r| Ok(Highlight { member: map_member(r)?, card: map_card(r, n)? }))?.collect::<Result<Vec<_>, _>>()?;
    Ok(v)
}

/// Everyone, pages the vault's team hid first, for the owner's screen.
pub fn all_for_admin(c: &Connection) -> rusqlite::Result<Vec<Member>> {
    let mut st = c.prepare(&format!("SELECT {MEMBER_COLS} FROM members m ORDER BY (m.profile_ok=0 AND m.blocked=0) DESC, m.updated_at DESC, m.id DESC LIMIT 1000"))?;
    let v = st.query_map([], map_member)?.collect::<Result<Vec<_>, _>>()?;
    Ok(v)
}

// ---------- the binder ----------
#[derive(Clone, Debug, serde::Serialize)]
pub struct SellerStats {
    pub total_listings: i64,
    pub active_listings: i64,
    pub items_sold: i64,
    pub binder_count: i64,
    pub total_value: i64,
    pub recent_views: i64,
    pub pending_inquiries: i64,
    pub pending_offers: i64,
}

pub fn seller_stats(c: &Connection, member_id: i64) -> rusqlite::Result<SellerStats> {
    let cards = cards_of(c, member_id)?;
    let total_listings = cards.len() as i64;
    // Only cards for sale count as "on sale"; Highlights and Wishlist cards are not in the store.
    let on_sale = || cards.iter().filter(|c| c.is_sale() && c.status == "Active");
    let active_listings = on_sale().count() as i64;
    // Copies sold, the same number the store page shows.
    let items_sold: i64 = cards.iter().map(|c| c.sold).sum();
    let total_value: i64 = on_sale().map(|c| (c.worth() * c.qty.max(1) as f64).round() as i64).sum();
    let binder_count: i64 = c.query_row("SELECT COUNT(*) FROM member_binders WHERE member_id=?1", [member_id], |r| r.get(0))?;
    let recent_views: i64 = c.query_row(
        "SELECT COUNT(*) FROM listing_views v JOIN member_cards c ON c.id=v.card_id WHERE c.member_id=?1 AND v.created_at >= ?2",
        rusqlite::params![member_id, now() - 30 * 86400],
        |r| r.get(0)
    ).unwrap_or(0);
    // Same counts as the store's to-do list, so /me and /me/store agree:
    // reservations and offers still open, and questions not answered yet.
    let (open_reservations, open_offers, pending_inquiries) = crate::sellers::pending(c, member_id)?;
    let pending_offers = open_reservations + open_offers;

    Ok(SellerStats { total_listings, active_listings, items_sold, binder_count, total_value, recent_views, pending_inquiries, pending_offers })
}

pub fn cards_of(c: &Connection, member_id: i64) -> rusqlite::Result<Vec<MemberCard>> {
    let mut st = c.prepare(&format!("SELECT {CARD_COLS} FROM member_cards c WHERE c.member_id=?1 ORDER BY c.position,c.id"))?;
    let v = st.query_map([member_id], |r| map_card(r, 0))?.collect::<Result<Vec<_>, _>>()?;
    Ok(v)
}

pub fn card(c: &Connection, member_id: i64, card_id: i64) -> rusqlite::Result<Option<MemberCard>> {
    c.query_row(&format!("SELECT {CARD_COLS} FROM member_cards c WHERE c.member_id=?1 AND c.id=?2"), [member_id, card_id], |r| map_card(r, 0)).optional()
}

pub enum Added {
    Yes(i64),
    Duplicate,
    Full,
}

/// Adds a card, inside one write so two quick taps can't pass the card limit. The first card becomes the highlight.
pub fn add_card(c: &Connection, member_id: i64, card_id: &str, title: &str, number: &str, set: &str, image: &str, image_large: &str) -> rusqlite::Result<Added> {
    c.execute_batch("BEGIN IMMEDIATE")?;
    let r = (|| {
        let n: i64 = c.query_row("SELECT COUNT(*) FROM member_cards WHERE member_id=?1", [member_id], |r| r.get(0))?;
        if n >= crate::sellers::max_cards(c) {
            return Ok(Added::Full);
        }
        let done = c.execute(
            "INSERT INTO member_cards(member_id,position,card_id,title,number,card_set,image,image_large) VALUES(?1,?2,?3,?4,?5,?6,?7,?8) ON CONFLICT(member_id,card_id) DO NOTHING",
            rusqlite::params![member_id, n, card_id, title, number, set, image, image_large],
        )?;
        if done == 0 {
            return Ok(Added::Duplicate);
        }
        let id = c.last_insert_rowid();
        c.execute("UPDATE members SET highlight=?2 WHERE id=?1 AND highlight IS NULL", [member_id, id])?;
        Ok(Added::Yes(id))
    })();
    match r {
        Ok(v) => {
            c.execute_batch("COMMIT")?;
            Ok(v)
        }
        Err(e) => {
            let _ = c.execute_batch("ROLLBACK");
            Err(e)
        }
    }
}

pub fn remove_card(c: &Connection, member_id: i64, card_id: i64) -> rusqlite::Result<()> {
    // Anyone waiting on this card is told it's off sale, before the card (and its name) is gone.
    crate::sellers::close_open_orders(c, member_id, card_id)?;
    c.execute("DELETE FROM member_cards WHERE member_id=?1 AND id=?2", [member_id, card_id])?;
    // The next card takes over as the highlight.
    c.execute(
        "UPDATE members SET highlight=(SELECT id FROM member_cards WHERE member_id=?1 ORDER BY position,id LIMIT 1) WHERE id=?1 AND highlight=?2",
        [member_id, card_id],
    )?;
    Ok(())
}

pub fn set_condition(c: &Connection, member_id: i64, card_id: i64, cond: &str) -> rusqlite::Result<()> {
    c.execute("UPDATE member_cards SET cond=?3 WHERE member_id=?1 AND id=?2", rusqlite::params![member_id, card_id, cond])?;
    Ok(())
}

pub fn set_highlight(c: &Connection, member_id: i64, card_id: i64) -> rusqlite::Result<bool> {
    let n = c.execute(
        "UPDATE members SET highlight=?2, updated_at=?3 WHERE id=?1 AND EXISTS(SELECT 1 FROM member_cards WHERE member_id=?1 AND id=?2)",
        [member_id, card_id, now()],
    )?;
    Ok(n == 1)
}

pub fn reorder_cards(c: &Connection, member_id: i64, ids: &[i64]) -> rusqlite::Result<()> {
    for (pos, id) in ids.iter().enumerate() {
        c.execute("UPDATE member_cards SET position=?3 WHERE member_id=?1 AND id=?2", [member_id, *id, pos as i64])?;
    }
    Ok(())
}

/// One value for every listing of a card, whatever its finish. Only the tests use it: real prices go finish by
/// finish through `price_listings`, so one finish's price never lands on another's listings.
#[cfg(test)]
pub fn set_card_value(c: &Connection, card_id: &str, value: f64, now: i64) -> rusqlite::Result<usize> {
    // A second listing of the same card is "id#2": it follows the market too.
    c.execute("UPDATE member_cards SET value=?2, value_at=?3 WHERE card_id=?1 OR card_id LIKE ?1 || '#%'", rusqlite::params![card_id, value, now])
}

/// The same, for only the listings of that card in one finish (the nightly job prices each finish on its own).
pub fn set_card_value_finish(c: &Connection, card_id: &str, finish: &str, value: f64, now: i64) -> rusqlite::Result<usize> {
    c.execute(
        "UPDATE member_cards SET value=?2, value_at=?3 WHERE (card_id=?1 OR card_id LIKE ?1 || '#%') AND finish=?4",
        rusqlite::params![card_id, value, now, finish],
    )
}

/// A trainer's own figure for one card. 0 goes back to the market's.
pub fn set_own_value(c: &Connection, member_id: i64, card_id: i64, value: f64) -> rusqlite::Result<usize> {
    c.execute("UPDATE member_cards SET value_own=?3 WHERE member_id=?1 AND id=?2", rusqlite::params![member_id, card_id, value])
}

/// One new listing's value (its finish is still empty, so the card's default finish), leaving every other listing alone.
pub fn set_listing_value(c: &Connection, member_id: i64, id: i64, value: f64, now: i64) -> rusqlite::Result<usize> {
    c.execute("UPDATE member_cards SET value=?3, value_at=?4 WHERE member_id=?1 AND id=?2", rusqlite::params![member_id, id, value, now])
}

/// Prices every listing of one catalogue card, finish by finish, for every seller: each finish gets that finish's
/// market price (`market::member_finish_price`, the matching the nightly job and the vault use), else the vault's own
/// price for the card. A finish with neither keeps its value and isn't looked at again for a while.
/// `card` is the price service's card, None when it has none. Returns whether any listing got a price.
pub fn price_listings(c: &Connection, card_id: &str, card: Option<&serde_json::Value>, now: i64) -> rusqlite::Result<bool> {
    let finishes: Vec<String> = {
        let mut st = c.prepare("SELECT DISTINCT finish FROM member_cards WHERE card_id=?1 OR card_id LIKE ?1 || '#%'")?;
        let v = st.query_map([card_id], |r| r.get(0))?.collect::<Result<_, _>>()?;
        v
    };
    let vault = vault_price(c, card_id)?;
    let mut priced = false;
    for f in finishes {
        let php = card.and_then(|x| crate::market::member_finish_price(x, &f)).unwrap_or(vault);
        if php > 0.0 {
            set_card_value_finish(c, card_id, &f, php, now)?;
            priced = true;
        } else {
            c.execute(
                "UPDATE member_cards SET value_at=?2 WHERE (card_id=?1 OR card_id LIKE ?1 || '#%') AND finish=?3 AND value_at<?2",
                rusqlite::params![card_id, now, f],
            )?;
        }
    }
    Ok(priced)
}

/// The price service didn't answer for this card: every listing keeps its value, and isn't asked about again for a while.
pub fn hold_listing_values(c: &Connection, card_id: &str, now: i64) -> rusqlite::Result<usize> {
    c.execute("UPDATE member_cards SET value_at=?2 WHERE (card_id=?1 OR card_id LIKE ?1 || '#%') AND value_at<?2", rusqlite::params![card_id, now])
}

/// Catalogue cards (a second listing "id#2" counts as its card) whose market price hasn't been looked at since `before`.
pub fn cards_to_price(c: &Connection, before: i64, limit: i64) -> rusqlite::Result<Vec<String>> {
    let mut st = c.prepare(
        "SELECT CASE WHEN instr(card_id,'#')>0 THEN substr(card_id,1,instr(card_id,'#')-1) ELSE card_id END AS k FROM member_cards
         WHERE value_at<?1 AND card_id NOT LIKE 'own:%' GROUP BY k ORDER BY MIN(value_at) LIMIT ?2",
    )?;
    let v = st.query_map(rusqlite::params![before, limit], |r| r.get(0))?.collect::<Result<Vec<_>, _>>()?;
    Ok(v)
}

/// What the vault itself asks for this card, for when the market has no price.
pub fn vault_price(c: &Connection, card_id: &str) -> rusqlite::Result<f64> {
    c.query_row("SELECT COALESCE(MIN(price),0) FROM products WHERE api_id=?1 AND price>0", [card_id], |r| r.get(0))
}

/* ---------- the chat ---------- */
#[derive(Clone, Debug)]
pub struct ChatMessage {
    pub id: i64,
    pub member_id: i64,
    pub name: String,
    pub avatar: String,
    pub role: String,
    pub stars: i64,
    pub text: String,
    pub created_at: i64,
    pub worth: f64,
    pub tags: String,
    pub kind: String,
    pub card: String,
    pub media: String,
    pub media_thumb: String,
    pub secs: i64,
    pub mentions: String,
}

const CHAT_COLS: &str = concat!("h.id,h.member_id,m.name,CASE WHEN m.profile_ok=1 THEN m.avatar ELSE '' END,m.role,m.stars,h.text,h.created_at,", worth_sql!(), ",m.tags,h.kind,h.card,h.media,h.media_thumb,h.secs,h.mentions");

fn map_chat(r: &Row) -> rusqlite::Result<ChatMessage> {
    Ok(ChatMessage {
        id: r.get(0)?, member_id: r.get(1)?, name: r.get(2)?, avatar: r.get(3)?, role: r.get(4)?, stars: r.get(5)?, text: r.get(6)?, created_at: r.get(7)?, worth: r.get(8)?, tags: r.get(9)?,
        kind: r.get(10)?, card: r.get(11)?, media: r.get(12)?, media_thumb: r.get(13)?, secs: r.get(14)?, mentions: r.get(15)?,
    })
}

/// What a new chat message carries besides its words (release 54): a photo, a voice message or a shared card, and who it mentions.
#[derive(Clone, Debug, Default)]
pub struct ChatNew {
    pub kind: String,
    pub text: String,
    pub card: String,
    pub media: String,
    pub media_thumb: String,
    pub secs: i64,
    pub bytes: i64,
    pub mentions: String,
}

pub fn chat_post(c: &Connection, member_id: i64, text: &str, now: i64) -> rusqlite::Result<i64> {
    chat_post_new(c, member_id, &ChatNew { kind: "text".into(), text: text.into(), ..Default::default() }, now)
}

pub fn chat_post_new(c: &Connection, member_id: i64, n: &ChatNew, now: i64) -> rusqlite::Result<i64> {
    let kind = if n.kind.is_empty() { "text" } else { n.kind.as_str() };
    c.execute(
        "INSERT INTO chat_messages(member_id,text,created_at,kind,card,media,media_thumb,secs,bytes,mentions) VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9,?10)",
        rusqlite::params![member_id, n.text, now, kind, n.card, n.media, n.media_thumb, n.secs, n.bytes, n.mentions],
    )?;
    let id = c.last_insert_rowid();
    if id % 200 == 0 {
        c.execute("DELETE FROM chat_messages WHERE id<=?1", [id - CHAT_KEEP])?;
    }
    Ok(id)
}

/// The newest messages, or those after or before one, oldest first.
pub fn chat_read(c: &Connection, after: Option<i64>, before: Option<i64>, limit: i64) -> rusqlite::Result<Vec<ChatMessage>> {
    let visible = "h.hidden=0 AND m.blocked=0";
    let mut list = if let Some(a) = after {
        let mut st = c.prepare_cached(&format!("SELECT {CHAT_COLS} FROM chat_messages h JOIN members m ON m.id=h.member_id WHERE {visible} AND h.id>?1 ORDER BY h.id LIMIT ?2"))?;
        let v = st.query_map(rusqlite::params![a, limit], map_chat)?.collect::<Result<Vec<_>, _>>()?;
        v
    } else {
        let mut st = c.prepare_cached(&format!("SELECT {CHAT_COLS} FROM chat_messages h JOIN members m ON m.id=h.member_id WHERE {visible} AND (?1 IS NULL OR h.id<?1) ORDER BY h.id DESC LIMIT ?2"))?;
        let mut v = st.query_map(rusqlite::params![before, limit], map_chat)?.collect::<Result<Vec<_>, _>>()?;
        v.reverse();
        v
    };
    list.truncate(limit as usize);
    Ok(list)
}

/// Recent messages that have come down, so open windows can drop them.
pub fn chat_gone(c: &Connection, above: i64) -> rusqlite::Result<Vec<i64>> {
    let mut st = c.prepare_cached("SELECT h.id FROM chat_messages h JOIN members m ON m.id=h.member_id WHERE h.id>?1 AND (h.hidden=1 OR m.blocked=1) ORDER BY h.id")?;
    let v = st.query_map([above], |r| r.get(0))?.collect::<Result<Vec<_>, _>>()?;
    Ok(v)
}

/// Who wrote a message, and their role.
pub fn chat_author(c: &Connection, id: i64) -> rusqlite::Result<Option<(i64, String)>> {
    c.query_row("SELECT h.member_id,m.role FROM chat_messages h JOIN members m ON m.id=h.member_id WHERE h.id=?1 AND h.hidden=0", [id], |r| Ok((r.get(0)?, r.get(1)?))).optional()
}

pub fn chat_hide(c: &Connection, id: i64) -> rusqlite::Result<usize> {
    c.execute("UPDATE chat_messages SET hidden=1 WHERE id=?1", [id])
}

/// (release 60) A chat message's writer, their role, when it was sent, its kind, and its photo or recording.
pub fn chat_meta(c: &Connection, id: i64) -> rusqlite::Result<Option<(i64, String, i64, String, String, String)>> {
    c.query_row(
        "SELECT h.member_id,m.role,h.created_at,h.kind,h.media,h.media_thumb FROM chat_messages h JOIN members m ON m.id=h.member_id WHERE h.id=?1 AND h.hidden=0",
        [id],
        |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?, r.get(5)?)),
    )
    .optional()
}

/// A deleted chat message leaves a mark where it was (the owner, 29 Nov 2026): "Juan deleted a message". Its words,
/// picture, card and mentions go; `by` says whether its writer ("self") or the vault's team ("staff") took it down.
pub fn chat_mark_deleted(c: &Connection, id: i64, by: &str) -> rusqlite::Result<usize> {
    c.execute("UPDATE chat_messages SET kind='deleted', text=?2, card='', media='', media_thumb='', mentions='', secs=0, bytes=0 WHERE id=?1", rusqlite::params![id, by])
}

/// Messages deleted lately (after `above`): open chat windows turn them into their marks.
pub fn chat_marked(c: &Connection, above: i64) -> rusqlite::Result<Vec<(i64, String)>> {
    let mut st = c.prepare_cached("SELECT id, text FROM chat_messages WHERE id>?1 AND kind='deleted' AND hidden=0 ORDER BY id")?;
    let v = st.query_map([above], |r| Ok((r.get(0)?, r.get(1)?)))?.collect::<Result<Vec<_>, _>>()?;
    Ok(v)
}

/// How much room the chat's photos and voice messages take (with the other photos, against the vault's photo space).
pub fn chat_media_bytes(c: &Connection) -> rusqlite::Result<i64> {
    c.query_row("SELECT COALESCE(SUM(bytes),0) FROM chat_messages", [], |r| r.get(0))
}

pub fn chat_recent_count(c: &Connection, member_id: i64, since: i64) -> rusqlite::Result<i64> {
    c.query_row("SELECT COUNT(*) FROM chat_messages WHERE member_id=?1 AND created_at>=?2", rusqlite::params![member_id, since], |r| r.get(0))
}

pub fn chat_last_text(c: &Connection, member_id: i64, since: i64) -> rusqlite::Result<Option<String>> {
    c.query_row("SELECT text FROM chat_messages WHERE member_id=?1 AND created_at>=?2 ORDER BY id DESC LIMIT 1", rusqlite::params![member_id, since], |r| r.get(0)).optional()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_binder_colour_is_kept_dark_enough_for_light_words() {
        assert_eq!(binder_color(""), Some(String::new()), "none");
        assert_eq!(binder_color("#1E2A44"), Some("#1e2a44".into()), "a dark one stays as it is");
        assert_eq!(binder_color("nope"), None);
        assert_eq!(binder_color("#12345"), None);
        let white = binder_color("#ffffff").unwrap();
        assert_ne!(white, "#ffffff", "white is darkened");
        let v = u8::from_str_radix(&white[1..3], 16).unwrap();
        assert!(v < 130, "to a grey light words read on: {white}");
    }

    #[test]
    fn values_and_chat() {
        let c = Connection::open_in_memory().unwrap();
        c.execute_batch(SCHEMA).unwrap();
        c.execute_batch("CREATE TABLE products(id INTEGER, api_id TEXT, price REAL)").unwrap();
        migrate(&c).unwrap();
        migrate(&c).unwrap();
        for n in ["a", "b"] {
            c.execute("INSERT INTO members(name,name_key,pass,created_at,updated_at,profile_ok) VALUES(?1,?1,'x',0,0,1)", [n]).unwrap();
        }
        let Added::Yes(one) = add_card(&c, 1, "tcgdex:x-1", "One", "", "", "", "").unwrap() else { panic!() };
        let Added::Yes(two) = add_card(&c, 1, "tcgdex:x-2", "Two", "", "", "", "").unwrap() else { panic!() };
        assert_eq!(cards_to_price(&c, 100, 10).unwrap().len(), 2);
        set_card_value(&c, "tcgdex:x-1", 1000.0, 200).unwrap();
        set_card_value(&c, "tcgdex:x-2", 500.0, 200).unwrap();
        assert_eq!(cards_to_price(&c, 100, 10).unwrap().len(), 0);
        set_condition(&c, 1, two, "Moderately Played").unwrap();
        assert_eq!(get(&c, 1).unwrap().unwrap().worth, 1300.0, "1000 + 500 at 60%");
        let saved = card(&c, 1, two).unwrap().unwrap();
        assert_eq!(saved.worth(), 300.0);
        set_own_value(&c, 1, one, 5000.0).unwrap();
        assert_eq!(get(&c, 1).unwrap().unwrap().worth, 5300.0, "the trainer's figure replaces the market's");
        assert_eq!(card(&c, 1, one).unwrap().unwrap().worth(), 5000.0);
        assert_eq!(set_own_value(&c, 2, one, 9.0).unwrap(), 0, "someone else's card can't be touched");

        let first = chat_post(&c, 1, "hello", 10).unwrap();
        let second = chat_post(&c, 2, "hi there", 11).unwrap();
        let all = chat_read(&c, None, None, 10).unwrap();
        assert_eq!(all.iter().map(|m| m.id).collect::<Vec<_>>(), vec![first, second]);
        assert_eq!(all[0].worth, 5300.0);
        assert_eq!(chat_read(&c, Some(first), None, 10).unwrap().len(), 1);
        assert_eq!(chat_read(&c, None, Some(second), 10).unwrap()[0].id, first);
        assert_eq!(chat_author(&c, first).unwrap().unwrap().0, 1);
        chat_hide(&c, first).unwrap();
        assert_eq!(chat_read(&c, None, None, 10).unwrap().len(), 1);
        assert_eq!(chat_gone(&c, 0).unwrap(), vec![first]);
        assert!(chat_author(&c, first).unwrap().is_none());
        set_blocked(&c, 2, true).unwrap();
        assert!(chat_read(&c, None, None, 10).unwrap().is_empty(), "a blocked trainer's messages come down too");
    }

    #[test]
    fn each_finish_of_a_listing_keeps_its_own_price() {
        let c = Connection::open_in_memory().unwrap();
        c.execute_batch(SCHEMA).unwrap();
        c.execute_batch("CREATE TABLE products(id INTEGER, api_id TEXT, price REAL)").unwrap();
        migrate(&c).unwrap();
        for n in ["a", "b"] {
            c.execute("INSERT INTO members(name,name_key,pass,created_at,updated_at,profile_ok) VALUES(?1,?1,'x',0,0,1)", [n]).unwrap();
        }
        let Added::Yes(a) = add_card(&c, 1, "tcgdex:x-1", "One", "", "", "", "").unwrap() else { panic!() };
        c.execute("UPDATE member_cards SET finish='Reverse Holo' WHERE id=?1", [a]).unwrap();
        let prices = serde_json::json!({ "finishes": [{ "key": "holofoil", "label": "Holofoil", "php": 900.0 }, { "key": "reverseHolofoil", "label": "Reverse Holo", "php": 750.0 }] });
        assert!(price_listings(&c, "tcgdex:x-1", Some(&prices), 100).unwrap());
        let value = |m: i64, id: i64| card(&c, m, id).unwrap().unwrap().value;
        assert_eq!(value(1, a), 750.0);
        // Another seller lists the same card: only their new listing gets a value.
        let Added::Yes(b) = add_card(&c, 2, "tcgdex:x-1", "One", "", "", "", "").unwrap() else { panic!() };
        set_listing_value(&c, 2, b, 900.0, 200).unwrap();
        assert_eq!((value(1, a), value(2, b)), (750.0, 900.0), "the Reverse Holo listing keeps its own price");
        assert!(price_listings(&c, "tcgdex:x-1", Some(&prices), 300).unwrap());
        assert_eq!((value(1, a), value(2, b)), (750.0, 900.0));
        // No market price: the vault's own price for the card.
        c.execute("INSERT INTO products VALUES(1,'tcgdex:x-1',300.0)", []).unwrap();
        assert!(price_listings(&c, "tcgdex:x-1", None, 400).unwrap());
        assert_eq!((value(1, a), value(2, b)), (300.0, 300.0));
        // The service didn't answer: values stay, and the card isn't asked about again for a while.
        hold_listing_values(&c, "tcgdex:x-1", 500).unwrap();
        assert_eq!(value(1, a), 300.0);
        assert!(cards_to_price(&c, 450, 10).unwrap().is_empty());
    }

    #[test]
    fn worth_counts_what_a_trainer_has() {
        let c = Connection::open_in_memory().unwrap();
        c.execute_batch(SCHEMA).unwrap();
        c.execute_batch("CREATE TABLE products(id INTEGER, api_id TEXT, price REAL)").unwrap();
        migrate(&c).unwrap();
        c.execute("INSERT INTO members(name,name_key,pass,created_at,updated_at,profile_ok) VALUES('a','a','x',0,0,1)", []).unwrap();
        let Added::Yes(one) = add_card(&c, 1, "tcgdex:x-1", "One", "", "", "", "").unwrap() else { panic!() };
        let Added::Yes(two) = add_card(&c, 1, "tcgdex:x-2", "Two", "", "", "", "").unwrap() else { panic!() };
        set_card_value(&c, "tcgdex:x-1", 1000.0, 200).unwrap();
        set_card_value(&c, "tcgdex:x-2", 500.0, 200).unwrap();
        let worth = |c: &Connection| get(c, 1).unwrap().unwrap().worth;
        assert_eq!(worth(&c), 1500.0);
        c.execute("UPDATE member_cards SET kind='wish' WHERE id=?1", [two]).unwrap();
        assert_eq!(worth(&c), 1000.0, "a wishlist card isn't theirs yet");
        c.execute("UPDATE member_cards SET kind='sale', qty=3, status='Active' WHERE id=?1", [one]).unwrap();
        assert_eq!(worth(&c), 3000.0, "every copy for sale counts");
        c.execute("UPDATE member_cards SET status='Out of stock' WHERE id=?1", [one]).unwrap();
        assert_eq!(worth(&c), 3000.0, "out of stock is the seller's switch: the copies are still theirs");
        c.execute("UPDATE member_cards SET qty=0, status='Sold' WHERE id=?1", [one]).unwrap();
        assert_eq!(worth(&c), 0.0, "a sold-out listing is gone");
        c.execute("UPDATE member_cards SET kind='own' WHERE id=?1", [two]).unwrap();
        assert_eq!(worth(&c), 500.0, "back from the wishlist, it counts again");
    }

    fn db() -> Connection {
        let c = Connection::open_in_memory().unwrap();
        c.execute_batch(SCHEMA).unwrap();
        migrate(&c).unwrap();
        c
    }

    #[test]
    fn names_are_checked_and_unique_whatever_the_case() {
        assert_eq!(valid_name("  Ash   Ketchum "), Ok("Ash Ketchum".to_string()));
        assert_eq!(valid_name("サトシ"), Ok("サトシ".to_string()));
        assert!(valid_name("a").is_err());
        assert!(valid_name("<script>").is_err());
        assert!(valid_name("Big Boys Vault").is_err());
        assert!(valid_name("the.admin").is_err());
        assert!(valid_name("x".repeat(25).as_str()).is_err());
        let c = db();
        assert!(create(&c, "Ash", "h").unwrap().is_some());
        assert!(create(&c, "ASH", "h").unwrap().is_none());
        assert!(create(&c, "a-s-h", "h").unwrap().is_none());
    }

    #[test]
    fn text_is_tidied() {
        assert_eq!(clean_text("  one\r\n\r\n\r\n two  \u{7}", 100), "one\n\ntwo");
        assert_eq!(clean_line("a \n  b", 100), "a b");
        assert_eq!(clean_text("abcdef", 3), "abc");
    }

    #[test]
    fn passwords_and_sessions() {
        let h = hash_password("correct horse").unwrap();
        assert!(h.starts_with("$argon2"));
        assert!(verify_password("correct horse", &h));
        assert!(!verify_password("wrong", &h));
        assert!(!verify_password("x", "not a hash"));
        let c = db();
        let id = create(&c, "Misty", &h).unwrap().unwrap();
        let raw = new_session(&c, id, SESSION_SECS).unwrap();
        assert_eq!(from_session(&c, &raw).unwrap().unwrap().name, "Misty");
        // The database holds only a hash of the token.
        let stored: String = c.query_row("SELECT token FROM member_sessions", [], |r| r.get(0)).unwrap();
        assert_ne!(stored, raw);
        assert!(from_session(&c, &stored).unwrap().is_none());
        set_password(&c, id, &h).unwrap();
        assert!(from_session(&c, &raw).unwrap().is_none(), "a new password signs out everywhere");
    }

    /// The owner, 19 Nov 2026: "Anyone can be a trainer no approval for that is needed when registering", and nothing
    /// a trainer changes needs one either. Only the vault's team hiding a page takes it off the site.
    #[test]
    fn a_new_page_is_live_and_stays_live_when_it_changes() {
        let c = db();
        let id = create(&c, "Brock", "h").unwrap().unwrap();
        assert_eq!(approved(&c).unwrap().len(), 1, "live from the moment they register");
        assert_eq!(joined_since(&c, now() - 60).unwrap(), 1);
        let m = get(&c, id).unwrap().unwrap();
        assert!(save_profile(&c, &m, "Brock", "New words", Some("/uploads/t-brock.jpg")).unwrap());
        let m = get(&c, id).unwrap().unwrap();
        assert!(m.profile_ok && m.bio == "New words", "a changed page stays live");
        assert!(save_page(&c, &m, &PageSave { name: "Brock", bio: "New words", avatar: None, cover: Some("/uploads/pcover-b.jpg"), fb_url: "https://facebook.com/brock", ig_url: "", tiktok_url: "", links: "" }).unwrap());
        assert!(get(&c, id).unwrap().unwrap().profile_ok, "and so does one with a new cover and link");
        // The vault's team can hide a page, and show it again.
        set_profile_ok(&c, id, false).unwrap();
        assert!(approved(&c).unwrap().is_empty());
        let m = get(&c, id).unwrap().unwrap();
        assert!(save_profile(&c, &m, "Brock", "Other words", None).unwrap());
        assert!(!get(&c, id).unwrap().unwrap().profile_ok, "changing a hidden page doesn't show it again");
        set_profile_ok(&c, id, true).unwrap();
        assert_eq!(approved(&c).unwrap().len(), 1);
        // Pages that were waiting when approval went are made live once, and never again after that.
        c.execute("UPDATE members SET profile_ok=0 WHERE id=?1", [id]).unwrap();
        c.execute("DELETE FROM settings WHERE key='open_pages_v'", []).unwrap();
        migrate(&c).unwrap();
        assert!(get(&c, id).unwrap().unwrap().profile_ok, "a page that was waiting goes live");
        set_profile_ok(&c, id, false).unwrap();
        migrate(&c).unwrap();
        assert!(!get(&c, id).unwrap().unwrap().profile_ok, "a page hidden afterwards stays hidden");
    }

    #[test]
    fn vouches_post_straight_away_and_the_owner_can_take_them_down() {
        let c = db();
        let a = create(&c, "Ash", "h").unwrap().unwrap();
        let b = create(&c, "Misty", "h").unwrap().unwrap();
        // No approval needed, and a trainer can post as many as they like.
        let Posted::Yes(v1) = post_vouch(&c, a, None, 0, "Great vault", &[]).unwrap() else { panic!() };
        let Posted::Yes(v2) = post_vouch(&c, a, None, 0, "Still great", &[]).unwrap() else { panic!() };
        // Its writer can change its words; nobody else can, and it can't be left with nothing.
        assert!(edit_vouch(&c, v2, a, "Still great, a year on").unwrap());
        assert!(!edit_vouch(&c, v2, a + 999, "Not mine").unwrap() && !edit_vouch(&c, v2, a, "").unwrap());
        assert_eq!(c.query_row("SELECT text FROM vouches WHERE id=?1", [v2], |r| r.get::<_, String>(0)).unwrap(), "Still great, a year on");
        assert_eq!(public_vouches(&c, None, None, 10).unwrap().len(), 2);
        assert_eq!(public_vouches(&c, None, Some(v2), 10).unwrap().len(), 1, "Show more starts after the last one");
        // Nothing to say and no photo: nothing is posted.
        assert!(matches!(post_vouch(&c, a, None, 0, "", &[]).unwrap(), Posted::Empty));
        // Photos join the post, but only the trainer's own, and only once.
        let p1 = add_photo(&c, a, "/uploads/p1_l.jpg", "/uploads/p1_s.jpg", 10, 10, 100).unwrap();
        let p2 = add_photo(&c, b, "/uploads/p2_l.jpg", "/uploads/p2_s.jpg", 10, 10, 100).unwrap();
        let Posted::Yes(v3) = post_vouch(&c, a, None, 0, "", &[p1, p2]).unwrap() else { panic!() };
        assert_eq!(public_vouch(&c, v3).unwrap().unwrap().images.len(), 1);
        assert!(drop_waiting_photo(&c, b, p1).unwrap().is_none(), "a posted photo isn't waiting any more");
        assert_eq!(drop_waiting_photo(&c, b, p2).unwrap().as_deref(), Some("/uploads/p2_l.jpg"));
        // Replies sit under the vouch, and a reply to a reply joins the same conversation.
        let Posted::Yes(r1) = post_vouch(&c, b, Some(v1), 0, "Agreed", &[]).unwrap() else { panic!() };
        let Posted::Yes(r2) = post_vouch(&c, a, Some(r1), 0, "Thanks", &[]).unwrap() else { panic!() };
        let thread = public_vouch(&c, v1).unwrap().unwrap();
        assert_eq!(thread.replies.len(), 2);
        assert_eq!(public_vouch(&c, r2).unwrap().unwrap().parent_id, Some(v1));
        assert_eq!(public_vouches(&c, None, None, 10).unwrap().len(), 3, "replies aren't top-level vouches");
        assert_eq!(posts_last_hour(&c, a, true).unwrap(), 1);
        assert_eq!(posts_last_hour(&c, a, false).unwrap(), 3);
        // Hidden comes off the site, and can't be replied to.
        set_vouch_hidden(&c, v1, true).unwrap();
        assert!(public_vouch(&c, v1).unwrap().is_none());
        assert!(matches!(post_vouch(&c, b, Some(v1), 0, "Hello?", &[]).unwrap(), Posted::NoParent));
        assert_eq!(admin_feed(&c, 50).unwrap().len(), 5, "the owner still sees it");
        set_vouch_hidden(&c, v1, false).unwrap();
        // Deleting a vouch takes its replies with it.
        delete_vouch(&c, v1).unwrap();
        assert!(public_vouch(&c, r1).unwrap().is_none());
        let files = delete_vouch(&c, v3).unwrap();
        assert_eq!(files, vec!["/uploads/p1_l.jpg".to_string()]);
    }

    #[test]
    fn locking_blocking_and_stars() {
        let c = db();
        let id = create(&c, "Gary", "h").unwrap().unwrap();
        set_profile_ok(&c, id, true).unwrap();
        let raw = new_session(&c, id, SESSION_SECS).unwrap();
        let Posted::Yes(v) = post_vouch(&c, id, None, 0, "Smell ya later", &[]).unwrap() else { panic!() };
        // Locked: still here, but marked.
        assert!(!get(&c, id).unwrap().unwrap().locked());
        lock(&c, id, 48).unwrap();
        let m = get(&c, id).unwrap().unwrap();
        assert!(m.locked());
        // (a second may have gone by since: then it is said in hours)
        assert!(["2 days", "48 hours"].contains(&m.lock_left().as_str()), "{}", m.lock_left());
        assert!(from_session(&c, &raw).unwrap().is_some());
        assert!(public_vouch(&c, v).unwrap().is_some());
        unlock(&c, id).unwrap();
        assert!(!get(&c, id).unwrap().unwrap().locked());
        // Blocked: signed out and off the site, until unblocked.
        set_blocked(&c, id, true).unwrap();
        assert!(from_session(&c, &raw).unwrap().is_none());
        assert!(is_blocked(&c, id).unwrap());
        assert!(approved(&c).unwrap().is_empty());
        assert!(public_vouch(&c, v).unwrap().is_none());
        assert!(public_vouches(&c, None, None, 10).unwrap().is_empty());
        set_blocked(&c, id, false).unwrap();
        assert_eq!(approved(&c).unwrap().len(), 1);
        assert!(public_vouch(&c, v).unwrap().is_some());
        // Stars add up, and a mistake can be taken back.
        give_stars(&c, id, 5, "Best binder").unwrap();
        give_stars(&c, id, 10, "").unwrap();
        assert_eq!(get(&c, id).unwrap().unwrap().stars, 15);
        let awards = awards_of(&c, id, 10).unwrap();
        assert_eq!(awards[1].reason, "Best binder");
        undo_award(&c, id, awards[0].id).unwrap();
        assert_eq!(get(&c, id).unwrap().unwrap().stars, 5);
        // Removing a trainer removes everything of theirs.
        let other = create(&c, "Oak", "h").unwrap().unwrap();
        let Posted::Yes(r) = post_vouch(&c, other, Some(v), 0, "Good", &[]).unwrap() else { panic!() };
        delete(&c, id).unwrap();
        assert!(public_vouch(&c, r).unwrap().is_none());
        assert!(awards_of(&c, id, 10).unwrap().is_empty());
    }

    #[test]
    fn staff_powers_go_with_the_role_and_stop_when_locked_or_blocked() {
        let c = db();
        let id = create(&c, "Lance", "h").unwrap().unwrap();
        let raw = new_session(&c, id, SESSION_SECS).unwrap();
        assert!(staff_from_session(&c, &raw).unwrap().is_none(), "a plain trainer has no powers");
        set_role(&c, id, "mod").unwrap();
        assert_eq!(staff_from_session(&c, &raw).unwrap(), Some((id, "mod".to_string())));
        assert_eq!(get(&c, id).unwrap().unwrap().role_text(), "Moderator");
        set_role(&c, id, "admin").unwrap();
        assert_eq!(staff_from_session(&c, &raw).unwrap(), Some((id, "admin".to_string())));
        assert!(staff_from_session(&c, "somebody else's token").unwrap().is_none());
        lock(&c, id, 2).unwrap();
        assert!(staff_from_session(&c, &raw).unwrap().is_none(), "locked: no powers");
        unlock(&c, id).unwrap();
        assert!(staff_from_session(&c, &raw).unwrap().is_some());
        set_blocked(&c, id, true).unwrap();
        assert!(staff_from_session(&c, &raw).unwrap().is_none(), "blocked: no powers");
        set_blocked(&c, id, false).unwrap();
        let raw = new_session(&c, id, SESSION_SECS).unwrap();
        set_role(&c, id, "").unwrap();
        assert!(staff_from_session(&c, &raw).unwrap().is_none(), "role taken away: no powers, at once");
        assert_eq!(role_of(&c, 9999).unwrap(), "");
    }

    #[test]
    fn old_vouches_move_over_and_hidden_ones_stay_hidden() {
        let c = db();
        let a = create(&c, "Ash", "h").unwrap().unwrap();
        let b = create(&c, "Misty", "h").unwrap().unwrap();
        c.execute("UPDATE members SET vouch='Approved one',vouch_ok=1 WHERE id=?1", [a]).unwrap();
        c.execute("UPDATE members SET vouch='Hidden one',vouch_ok=0 WHERE id=?1", [b]).unwrap();
        migrate(&c).unwrap();
        migrate(&c).unwrap();
        let live = public_vouches(&c, None, None, 10).unwrap();
        assert_eq!(live.len(), 1);
        assert_eq!(live[0].text, "Approved one");
        assert_eq!(admin_feed(&c, 10).unwrap().len(), 2);
    }

    #[test]
    fn the_binder_stops_at_fifty_and_keeps_a_highlight() {
        let c = db();
        let a = create(&c, "Gary", "h").unwrap().unwrap();
        let b = create(&c, "Oak", "h").unwrap().unwrap();
        set_profile_ok(&c, a, true).unwrap();
        let mut first = 0;
        for i in 0..MAX_CARDS {
            match add_card(&c, a, &format!("c{i}"), "T", "1", "S", "i", "l").unwrap() {
                Added::Yes(id) => if i == 0 { first = id },
                _ => panic!("should fit"),
            }
        }
        assert!(matches!(add_card(&c, a, "more", "T", "1", "S", "i", "l").unwrap(), Added::Full));
        assert!(matches!(add_card(&c, b, "c0", "T", "1", "S", "i", "l").unwrap(), Added::Yes(_)));
        assert!(matches!(add_card(&c, b, "c0", "T", "1", "S", "i", "l").unwrap(), Added::Duplicate));
        assert_eq!(get(&c, a).unwrap().unwrap().highlight, Some(first));
        assert_eq!(approved_highlights(&c, 8).unwrap().len(), 2, "both pages are live from the start, each with its highlight");
        assert_eq!(approved_count(&c).unwrap(), approved(&c).unwrap().len() as i64);
        assert_eq!(approved_faces(&c, 8).unwrap().len() as i64, approved_count(&c).unwrap());
        // Another trainer's card can't be touched.
        assert!(!set_highlight(&c, b, first).unwrap());
        remove_card(&c, b, first).unwrap();
        assert!(card(&c, a, first).unwrap().is_some());
        remove_card(&c, a, first).unwrap();
        assert_ne!(get(&c, a).unwrap().unwrap().highlight, Some(first));
        delete(&c, a).unwrap();
        assert!(cards_of(&c, a).unwrap().is_empty());
    }

    #[test]
    fn slug_making_and_uniqueness() {
        assert_eq!(slugify("Big Boys Vault"), "big-boys-vault");
        assert_eq!(slugify("Ash Ketchum! #1"), "ash-ketchum-1");
        assert_eq!(slugify("---test---"), "test");
        assert_eq!(slugify(""), "seller");

        let c = db();
        let a = create(&c, "Brock", "h").unwrap().unwrap();
        let m_a = get(&c, a).unwrap().unwrap();
        assert_eq!(m_a.slug, "brock");

        let b = create(&c, "Brock 2", "h").unwrap().unwrap();
        let m_b = get(&c, b).unwrap().unwrap();
        assert_eq!(m_b.slug, "brock-2");
    }

    #[test]
    fn a_new_trainer_never_gets_an_address_the_site_keeps() {
        let c = db();
        // /store/vault is the vault's own store: a trainer called "Vault" (or "The Vault") gets the next free address.
        let v = create(&c, "Vault", "h").unwrap().unwrap();
        assert_eq!(get(&c, v).unwrap().unwrap().slug, "vault-2");
        let t = create(&c, "The Vault", "h").unwrap().unwrap();
        assert_eq!(get(&c, t).unwrap().unwrap().slug, "the-vault-2");
        let s = create(&c, "Stores", "h").unwrap().unwrap();
        assert_eq!(get(&c, s).unwrap().unwrap().slug, "stores-2");
        assert_eq!(unique_slug(&c, "Vault", 0).unwrap(), "vault-3", "vault-2 is taken now, and vault never is");
        assert_eq!(unique_slug(&c, "Vault Hunter", 0).unwrap(), "vault-hunter", "a name that only starts with it is fine");
    }

    #[test]
    fn a_new_name_keeps_the_web_address() {
        let c = db();
        let id = create(&c, "Brock", "h").unwrap().unwrap();
        c.execute("UPDATE members SET slug='pallet-town' WHERE id=?1", [id]).unwrap();
        let m = get(&c, id).unwrap().unwrap();
        assert!(save_profile(&c, &m, "Brock Two", "", None).unwrap());
        let after = get(&c, id).unwrap().unwrap();
        assert_eq!(after.name, "Brock Two");
        assert_eq!(after.slug, "pallet-town", "shared store links keep working");
    }

    #[test]
    fn remember_me_lasts_a_year_on_the_server_too() {
        let c = db();
        let id = create(&c, "Misty", "h").unwrap().unwrap();
        let long = new_session(&c, id, REMEMBER_SECS).unwrap();
        let short = new_session(&c, id, SESSION_SECS).unwrap();
        let left = session_left(&c, &long).unwrap().unwrap();
        assert!(left > SESSION_SECS && left <= REMEMBER_SECS);
        let left = session_left(&c, &short).unwrap().unwrap();
        assert!(left > 0 && left <= SESSION_SECS);
        assert!(session_left(&c, "not a token").unwrap().is_none());
        // Whether it was remembered is kept, not guessed from the time left.
        assert_eq!(session_remembered(&c, &long).unwrap(), Some(true));
        assert_eq!(session_remembered(&c, &short).unwrap(), Some(false));
        assert_eq!(session_remembered(&c, "not a token").unwrap(), None);
        // A remembered sign-in in its last month is still a remembered one.
        c.execute("UPDATE member_sessions SET expires=?1 WHERE remember=1", [now() + 5 * 86_400]).unwrap();
        assert_eq!(session_remembered(&c, &long).unwrap(), Some(true));
    }

    #[test]
    fn sessions_from_before_the_remember_column_keep_remember_me() {
        let c = Connection::open_in_memory().unwrap();
        let old_schema = SCHEMA.replace(", remember INTEGER NOT NULL DEFAULT 0", "");
        c.execute_batch(&old_schema).unwrap();
        c.execute_batch("CREATE TABLE products(id INTEGER, api_id TEXT, price REAL)").unwrap();
        let t = now();
        c.execute("INSERT INTO member_sessions(token,member_id,expires) VALUES('long',1,?1),('short',1,?2)", [t + 200 * 86_400, t + 10 * 86_400]).unwrap();
        migrate(&c).unwrap();
        let r = |tok: &str| c.query_row("SELECT remember FROM member_sessions WHERE token=?1", [tok], |r| r.get::<_, i64>(0)).unwrap();
        assert_eq!((r("long"), r("short")), (1, 0));
        migrate(&c).unwrap();
    }

    #[test]
    fn own_card_photos_count_towards_photo_space() {
        let c = db();
        let id = create(&c, "Erika", "h").unwrap().unwrap();
        add_photo(&c, id, "/uploads/v_l.jpg", "/uploads/v_s.jpg", 10, 10, 100).unwrap();
        let Added::Yes(cid) = add_card(&c, id, "own:abc", "My card", "", "", "/uploads/m_s.jpg", "/uploads/m_l.jpg").unwrap() else { panic!() };
        assert_eq!(own_photo_count(&c, id).unwrap(), 1);
        assert_eq!(unmeasured_card_photos(&c, 10).unwrap().len(), 1);
        set_card_photo_bytes(&c, cid, 250).unwrap();
        assert!(unmeasured_card_photos(&c, 10).unwrap().is_empty());
        assert_eq!(photo_bytes(&c).unwrap(), 350);
        remove_card(&c, id, cid).unwrap();
        assert_eq!(photo_bytes(&c).unwrap(), 100, "a removed card frees its room");
    }

    #[test]
    fn hidden_or_ended_listings_stay_off_the_public_pages() {
        let c = db();
        let id = create(&c, "Sabrina", "h").unwrap().unwrap();
        set_profile_ok(&c, id, true).unwrap();
        let Added::Yes(cid) = add_card(&c, id, "tcgdex:x-1", "One", "", "", "i", "l").unwrap() else { panic!() };
        c.execute("UPDATE member_cards SET kind='sale', status='Active' WHERE id=?1", [cid]).unwrap();
        assert!(card(&c, id, cid).unwrap().unwrap().on_show());
        assert_eq!(approved_highlights(&c, 8).unwrap().len(), 1);
        for st in ["Hidden", "Expired", "Sold"] {
            c.execute("UPDATE member_cards SET status=?2 WHERE id=?1", rusqlite::params![cid, st]).unwrap();
            assert!(!card(&c, id, cid).unwrap().unwrap().on_show(), "{st}");
            assert!(approved_highlights(&c, 8).unwrap().is_empty(), "{st}");
        }
        c.execute("UPDATE member_cards SET kind='own' WHERE id=?1", [cid]).unwrap();
        assert!(card(&c, id, cid).unwrap().unwrap().on_show(), "a card not for sale always shows");
    }

    #[test]
    fn binder_ownership_checks() {
        let c = db();
        let a = create(&c, "Red", "h").unwrap().unwrap();
        let b = create(&c, "Blue", "h").unwrap().unwrap();

        // Trainer A creates binder
        let binder_a = create_member_binder(&c, a, "Grails").unwrap();
        assert_eq!(binder_a.slug, "grails");
        assert_eq!(binders_of(&c, a).unwrap().len(), 1);
        assert_eq!(binders_of(&c, b).unwrap().len(), 0);

        // Trainer B cannot rename A's binder
        assert!(!rename_member_binder(&c, b, binder_a.id, "Stolen").unwrap());
        let a_check = binder_by_slug(&c, a, "grails").unwrap().unwrap();
        assert_eq!(a_check.title, "Grails");

        // Trainer A adds a card
        let Added::Yes(card_a) = add_card(&c, a, "tcgdex:pika", "Pikachu", "1", "Set", "", "").unwrap() else { panic!() };
        // Trainer B adds a card
        let Added::Yes(card_b) = add_card(&c, b, "tcgdex:char", "Charizard", "2", "Set", "", "").unwrap() else { panic!() };

        // Trainer B cannot move their card into Trainer A's binder
        assert!(!move_card_to_binder(&c, b, card_b, Some(binder_a.id)).unwrap());
        // Trainer B cannot move Trainer A's card
        assert!(!move_card_to_binder(&c, b, card_a, None).unwrap());

        // Trainer A can move their card into their binder
        assert!(move_card_to_binder(&c, a, card_a, Some(binder_a.id)).unwrap());
        assert_eq!(cards_of_binder(&c, a, Some(binder_a.id)).unwrap().len(), 1);

        // Trainer B cannot set cover or delete A's binder
        assert!(!set_member_binder_cover(&c, b, binder_a.id, Some(card_b)).unwrap());
        assert!(!delete_member_binder(&c, b, binder_a.id).unwrap());
        assert_eq!(binders_of(&c, a).unwrap().len(), 1);

        // Trainer A can delete their binder; card stays in collection with binder_id=None
        assert!(delete_member_binder(&c, a, binder_a.id).unwrap());
        assert_eq!(binders_of(&c, a).unwrap().len(), 0);
        let cards_after = cards_of(&c, a).unwrap();
        assert_eq!(cards_after.len(), 1);
        assert_eq!(cards_after[0].binder_id, None);
    }

    /// The binder tools: a seller puts their binders in order, fills and empties them, and picks covers. Never anyone else's.
    #[test]
    fn a_sellers_binders_are_arranged_filled_and_emptied_by_their_owner_only() {
        let c = db();
        let a = create(&c, "Misty", "h").unwrap().unwrap();
        let b = create(&c, "Brock", "h").unwrap().unwrap();
        let [x, y, z] = ["Water", "Rock", "Grass"].map(|t| create_member_binder(&c, a, t).unwrap().id);
        let theirs = create_member_binder(&c, b, "Brock's").unwrap().id;
        let order = |m: i64| binders_of(&c, m).unwrap().iter().map(|b| b.id).collect::<Vec<_>>();
        assert_eq!(order(a), vec![x, y, z], "new binders go last");

        // Order: the dragged ones first, the rest keep their order after them; someone else's binder isn't moved or counted.
        reorder_member_binders(&c, a, &[z, theirs, x]).unwrap();
        assert_eq!(order(a), vec![z, x, y]);
        reorder_member_binders(&c, b, &[y, x, theirs]).unwrap();
        assert_eq!(order(a), vec![z, x, y], "Brock can't reorder Misty's binders");

        // Cards: Misty's three cards on sale, one already in Water.
        let card = |m: i64, n: &str| {
            let Added::Yes(id) = add_card(&c, m, &format!("tcgdex:{n}"), n, "1", "Set", &format!("/p/{n}.webp"), "").unwrap() else { panic!() };
            c.execute("UPDATE member_cards SET kind='sale', status='Active' WHERE id=?1", [id]).unwrap();
            id
        };
        let (k1, k2, k3) = (card(a, "Staryu"), card(a, "Starmie"), card(a, "Psyduck"));
        let onix = card(b, "Onix");
        assert!(move_card_to_binder(&c, a, k1, Some(x)).unwrap());
        assert!(set_member_binder_cover(&c, a, x, Some(k1)).unwrap());

        // Adding to Rock: Staryu moves from Water (and stops being Water's cover), Starmie joins; Onix isn't hers.
        let done = add_to_member_binder(&c, a, y, &[k1, k2, onix]).unwrap().unwrap();
        assert_eq!(done, Added2Binder { added: 2, moved: 1 });
        let ids = |bid: i64| cards_of_binder(&c, a, Some(bid)).unwrap().iter().map(|k| k.id).collect::<Vec<_>>();
        assert_eq!(ids(y), vec![k1, k2], "in the order they were added");
        assert!(ids(x).is_empty());
        assert_eq!(binders_of(&c, a).unwrap().iter().find(|b| b.id == x).unwrap().cover_card, None, "a cover that moved away no longer covers Water");
        assert_eq!(card_binder(&c, b, onix), None, "Brock's card stays where it was");
        assert_eq!(add_to_member_binder(&c, a, y, &[k1]).unwrap().unwrap(), Added2Binder::default(), "already there: nothing to do");
        // A card added later goes after the ones already there.
        add_to_member_binder(&c, a, y, &[k3]).unwrap();
        assert_eq!(ids(y), vec![k1, k2, k3]);
        // Nobody adds to, or takes from, another trainer's binder.
        assert!(add_to_member_binder(&c, b, y, &[onix]).unwrap().is_none());
        assert_eq!(remove_from_member_binder(&c, b, y, &[k1, k2]).unwrap(), 0);
        assert_eq!(ids(y).len(), 3);

        // Taking a card out: it stays hers, in no binder; if it was the cover, the binder's first card covers it again.
        assert!(set_member_binder_cover(&c, a, y, Some(k2)).unwrap());
        assert_eq!(remove_from_member_binder(&c, a, y, &[k2, onix]).unwrap(), 1);
        assert_eq!(ids(y), vec![k1, k3]);
        assert_eq!(card_binder(&c, a, k2), None);
        assert_eq!(cards_of(&c, a).unwrap().len(), 3, "taking a card out never deletes it");
        let rock = binders_of(&c, a).unwrap().into_iter().find(|b| b.id == y).unwrap();
        assert_eq!(rock.cover_card, None);
        assert_eq!(rock.cover_image, "/p/Staryu.webp");

        // The picker: her cards on sale that aren't in this binder, loose ones first, each with the binder it's in.
        let choices = |q: &str| binder_choices(&c, a, y, q, 60).unwrap().into_iter().map(|(k, b)| (k.id, b)).collect::<Vec<_>>();
        assert_eq!(choices(""), vec![(k2, String::new())]);
        add_to_member_binder(&c, a, z, &[k2]).unwrap();
        assert_eq!(choices(""), vec![(k2, "Grass".to_string())], "a card in another binder, named so it can say it will move");
        assert!(binder_choices(&c, a, z, "", 60).unwrap().iter().all(|(k, _)| k.id != k2), "not the binder's own cards");
        assert_eq!(binder_choices(&c, a, z, "star", 60).unwrap().len(), 1, "by name: Staryu (Starmie is already in Grass)");
        assert!(binder_choices(&c, a, z, "onix", 60).unwrap().is_empty(), "never someone else's card");
        c.execute("UPDATE member_cards SET status='Hidden' WHERE id=?1", [k1]).unwrap();
        assert!(binder_choices(&c, a, z, "staryu", 60).unwrap().is_empty(), "only cards on show in the store");

        // Deleting a binder never deletes its cards.
        assert!(delete_member_binder(&c, a, y).unwrap());
        assert_eq!(cards_of(&c, a).unwrap().len(), 3);
        assert_eq!(card_binder(&c, a, k3), None);
    }

    fn card_binder(c: &Connection, m: i64, id: i64) -> Option<i64> {
        cards_of(c, m).unwrap().into_iter().find(|k| k.id == id).unwrap().binder_id
    }

    #[test]
    fn binder_names_are_tidy_and_a_trainer_has_at_most_fifty() {
        let c = db();
        let a = create(&c, "Erika", "h").unwrap().unwrap();
        let long = "Grass ".repeat(30);
        let b = create_member_binder(&c, a, &format!("  {long}\n")).unwrap();
        let n = b.title.chars().count();
        assert!(n <= BINDER_NAME_MAX && n > 50, "{n}");
        assert!(b.title.starts_with("Grass Grass") && !b.title.ends_with(' ') && !b.title.contains('\n'));
        assert!(rename_member_binder(&c, a, b.id, &"Tangela ".repeat(20)).unwrap());
        assert!(binders_of(&c, a).unwrap()[0].title.chars().count() <= BINDER_NAME_MAX);
        assert!(!rename_member_binder(&c, a, b.id, "   ").unwrap(), "a binder keeps a name");
        assert_eq!(binder_count(&c, a).unwrap(), 1);
        assert_eq!(MAX_BINDERS, 50);
    }
}

/// Trainers and what they've said lately, for the owner's dashboard: (live pages, joined this week, vouches this week, chat this week).
pub fn community_numbers(c: &Connection, since: i64) -> rusqlite::Result<(i64, i64, i64, i64)> {
    Ok((
        c.query_row("SELECT COUNT(*) FROM members WHERE profile_ok=1 AND blocked=0", [], |r| r.get(0))?,
        c.query_row("SELECT COUNT(*) FROM members WHERE blocked=0 AND created_at>=?1", [since], |r| r.get(0))?,
        c.query_row("SELECT COUNT(*) FROM vouches WHERE hidden=0 AND created_at>=?1", [since], |r| r.get(0))?,
        c.query_row("SELECT COUNT(*) FROM chat_messages WHERE hidden=0 AND created_at>=?1", [since], |r| r.get(0))?,
    ))
}

/// Whose card this is, their role, and the card itself, for staff taking it down.
pub fn card_owner(c: &Connection, card_id: i64) -> rusqlite::Result<Option<(i64, String, MemberCard)>> {
    let row: Option<(i64, String)> = c.query_row("SELECT c.member_id, m.role FROM member_cards c JOIN members m ON m.id=c.member_id WHERE c.id=?1", [card_id], |r| Ok((r.get(0)?, r.get(1)?))).optional()?;
    let Some((owner, role)) = row else { return Ok(None) };
    Ok(card(c, owner, card_id)?.map(|k| (owner, role, k)))
}

// ---------- notifications ----------
#[derive(Clone, Debug, serde::Serialize)]
pub struct Notification {
    pub id: i64,
    pub member_id: i64,
    pub kind: String,
    pub message: String,
    pub link: String,
    pub is_read: bool,
    pub created_at: i64,
    /// Who did it (0: the site), and their picture or first letter for the line in the bell.
    pub actor_id: i64,
    pub avatar: String,
    pub initial: String,
    /// The kind in plain words ("Order", "Like or comment").
    pub label: String,
}

impl Notification {
    pub fn when(&self) -> String {
        crate::sellers::ago(self.created_at)
    }
}

/// The columns a notification is read with: the line, then who did it (the site's own logo when nobody did).
pub const NOTE_COLS: &str = "n.id, n.member_id, n.kind, n.message, n.link, n.is_read, n.created_at, n.actor_id, COALESCE(a.avatar, ''), COALESCE(a.name, '')";
pub const NOTE_FROM: &str = "notifications n LEFT JOIN members a ON a.id=n.actor_id AND n.actor_id<>0";

pub fn map_note(r: &rusqlite::Row) -> rusqlite::Result<Notification> {
    let kind: String = r.get(2)?;
    let actor: i64 = r.get(7)?;
    let (avatar, name): (String, String) = (r.get(8)?, r.get(9)?);
    Ok(Notification {
        id: r.get(0)?,
        member_id: r.get(1)?,
        label: crate::sellers::kind_label(&kind).to_string(),
        kind,
        message: r.get(3)?,
        link: r.get(4)?,
        is_read: r.get::<_, i64>(5)? != 0,
        created_at: r.get(6)?,
        actor_id: actor,
        avatar: if actor == 0 { "/static/img/logo-sm-144.png?v=1".into() } else { avatar },
        initial: if name.is_empty() { String::new() } else { initial(&name) },
    })
}

pub fn notifications(c: &Connection, member_id: i64, unread_only: bool) -> rusqlite::Result<Vec<Notification>> {
    let mut sql = format!("SELECT {NOTE_COLS} FROM {NOTE_FROM} WHERE n.member_id=?1");
    if unread_only {
        sql.push_str(" AND n.is_read=0");
    }
    sql.push_str(" ORDER BY n.created_at DESC, n.id DESC LIMIT 100");
    let mut st = c.prepare(&sql)?;
    let rows = st.query_map([member_id], map_note)?.collect::<Result<Vec<_>, _>>()?;
    Ok(rows)
}

/// One line read (tapped in the bell).
pub fn mark_one_read(c: &Connection, member_id: i64, id: i64) -> rusqlite::Result<usize> {
    c.execute("UPDATE notifications SET is_read=1 WHERE member_id=?1 AND id=?2 AND is_read=0", rusqlite::params![member_id, id])
}

pub fn unread_notification_count(c: &Connection, member_id: i64) -> rusqlite::Result<i64> {
    c.query_row("SELECT COUNT(*) FROM notifications WHERE member_id=?1 AND is_read=0", [member_id], |r| r.get(0))
}

pub fn mark_notifications_read(c: &Connection, member_id: i64, before_id: Option<i64>) -> rusqlite::Result<usize> {
    if let Some(bid) = before_id {
        c.execute("UPDATE notifications SET is_read=1 WHERE member_id=?1 AND is_read=0 AND id<=?2", rusqlite::params![member_id, bid])
    } else {
        c.execute("UPDATE notifications SET is_read=1 WHERE member_id=?1 AND is_read=0", [member_id])
    }
}

pub fn insert_notification(c: &Connection, member_id: i64, kind: &str, message: &str, link: &str) -> rusqlite::Result<()> {
    c.execute(
        "INSERT INTO notifications(member_id, kind, message, link, created_at) VALUES(?1, ?2, ?3, ?4, ?5)",
        rusqlite::params![member_id, kind, message, link, now()],
    )?;
    Ok(())
}
