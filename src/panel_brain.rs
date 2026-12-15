//! Optional decisions for the session owner's private board.
//! Keep the wire type closed. No free text, client prompts, names, histories, or saved games.
use super::headers;
use axum::{
    Json,
    http::StatusCode,
    response::{IntoResponse, Response},
};
use rusqlite::{Connection, OptionalExtension, TransactionBehavior, params};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::{path::PathBuf, time::Duration};

#[derive(Deserialize, Serialize, Clone, Debug, Default)]
#[serde(deny_unknown_fields)]
struct Board {
    op: u8,
    #[serde(default)]
    turn: u32,
    #[serde(default)]
    seat: u8,
    #[serde(default)]
    era: u8,
    #[serde(default)]
    provinces: u8,
    #[serde(default)]
    population: u32,
    #[serde(default)]
    food: u8,
    #[serde(default)]
    funds: u8,
    #[serde(default)]
    support: u8,
    #[serde(default)]
    defense: u8,
    #[serde(default)]
    power: u8,
    #[serde(default)]
    trust: i8,
    #[serde(default)]
    war: bool,
    #[serde(default)]
    last: u8,
    #[serde(default)]
    options: u16,
}
impl Board {
    fn valid(&self) -> bool {
        self.op <= 4
            && (self.op == 0 || (self.options > 0 && self.options < 512))
            && self.seat < 8
            && self.era < 5
            && self.provinces <= 96
            && self.population <= 100_000_000
            && self.food <= 100
            && self.funds <= 100
            && self.support <= 100
            && self.defense <= 100
            && self.power <= 100
            && (-100..=100).contains(&self.trust)
            && self.last <= 8
    }
    fn allowed(&self, n: u8) -> bool {
        n < 9 && self.options & (1u16 << n) != 0
    }
}
#[derive(Deserialize, Serialize, Clone)]
#[serde(deny_unknown_fields)]
struct Vote {
    choice: u8,
    line: String,
}
impl Vote {
    fn valid(&self, b: &Board) -> bool {
        b.allowed(self.choice)
            && !self.line.trim().is_empty()
            && self.line.len() <= 300
            && !self.line.contains(['<', '>'])
            && !self.line.chars().any(char::is_control)
    }
}
// Millionths of USD per token and monthly envelopes, in UTC.
// Reserve before making a request. A timeout or a crash cannot release a billable request.
const LIMITS: [i64; 5] = [15_000_000, 12_000_000, 8_000_000, 10_000_000, 5_000_000];
fn tariff(op: u8) -> (&'static str, i64, i64) {
    match op {
        2 => ("claude-sonnet-5-5", 20, 100),
        4 => ("claude-opus-5-5", 40, 200),
        _ => ("claude-haiku-5-5", 1, 5),
    }
}
fn price(op: u8, input: i64, output: i64) -> i64 {
    let (_, a, b) = tariff(op);
    (input * a + output * b + 9) / 10
}
fn connect(path: PathBuf) -> rusqlite::Result<Connection> {
    let c = Connection::open(path)?;
    c.busy_timeout(Duration::from_secs(2))?;
    c.execute_batch(
        "CREATE TABLE IF NOT EXISTS decisions(
      month TEXT NOT NULL, board TEXT NOT NULL, kind INTEGER NOT NULL, cost INTEGER NOT NULL,
      vote TEXT, created INTEGER NOT NULL DEFAULT(unixepoch()),PRIMARY KEY(month,board));
      DELETE FROM decisions WHERE month < strftime('%Y-%m','now','start of month','-1 month');",
    )?;
    Ok(c)
}
fn reserve(c: &mut Connection, b: &Board, key: &str, online: bool) -> rusqlite::Result<Value> {
    let tx = c.transaction_with_behavior(TransactionBehavior::Immediate)?;
    let month: String = tx.query_row("SELECT strftime('%Y-%m','now')", [], |r| r.get(0))?;
    let mut used = [0i64; 5];
    for (i, n) in used.iter_mut().enumerate() {
        *n = tx.query_row(
            "SELECT COALESCE(SUM(cost),0) FROM decisions WHERE month=? AND kind=?",
            params![month, i as i64 + 1],
            |r| r.get(0),
        )?;
    }
    let mut result =
        json!({"month":month,"used":used,"limits":LIMITS,"online":online,"state":"offline"});
    if b.op == 0 || !online {
        return Ok(result);
    }
    let cached: Option<Option<String>> = tx
        .query_row(
            "SELECT vote FROM decisions WHERE month=? AND board=?",
            params![month, key],
            |r| r.get(0),
        )
        .optional()?;
    if let Some(row) = cached {
        if let Some(v) = row
            .and_then(|s| serde_json::from_str::<Vote>(&s).ok())
            .filter(|v| v.valid(b))
        {
            result["vote"] = json!(v);
            result["state"] = json!("cached");
        } else {
            result["state"] = json!("unavailable");
        }
        return Ok(result);
    }
    let n = (b.op - 1) as usize;
    let ceiling = price(b.op, 8192, 256);
    // Keep contingency unallocated. Only the four normal envelopes are spendable.
    if used[n] + ceiling > LIMITS[n] || used.iter().sum::<i64>() + ceiling > 50_000_000 {
        result["state"] = json!("limit");
        return Ok(result);
    }
    let recent: i64 = tx.query_row(
        "SELECT COUNT(*) FROM decisions WHERE created>=unixepoch()-60",
        [],
        |r| r.get(0),
    )?;
    if recent >= 48 {
        result["state"] = json!("busy");
        return Ok(result);
    }
    tx.execute(
        "INSERT INTO decisions(month,board,kind,cost) VALUES(?,?,?,?)",
        params![month, key, b.op, ceiling],
    )?;
    tx.commit()?;
    result["state"] = json!("pending");
    result["used"][n] = json!(used[n] + ceiling);
    Ok(result)
}
async fn query(api: String, b: &Board) -> Option<(Vote, i64)> {
    let role = match b.op {
        1 => "a rival ruler",
        2 => "the emperor's trusted aide",
        3 => "a local resident",
        _ => "the council in a crisis",
    };
    let allowed: Vec<u8> = (0..9).filter(|i| b.allowed(*i)).collect();
    let schema = json!({"type":"object","properties":{"choice":{"type":"integer"},"line":{"type":"string"}},"required":["choice","line"],"additionalProperties":false});
    let body = json!({"model":tariff(b.op).0,"max_tokens":256,
        "system":"Play a historical strategy game. Choose a legal order. 0 hold, 1 grow food, 2 settle, 3 trade, 4 recruit, 5 attack, 6 federate, 7 relieve hardship, 8 improve justice. Last is your previous order. Food, funds, support, defense and comparative power are scores from 0 to 100. Trust toward the emperor ranges from -100 to 100. Speak as this character in one ordinary first-person sentence, at most 24 words. Give a concrete reason. No markup. Use only supplied facts.",
        "messages":[{"role":"user","content":format!("Role {role}. Allowed orders {allowed:?}. Public report {}",serde_json::to_string(b).ok()?)}],
        "output_config":{"format":{"type":"json_schema","schema":schema}}});
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(9))
        .redirect(reqwest::redirect::Policy::none())
        .build()
        .ok()?;
    let reply: Value = client
        .post("https://api.anthropic.com/v1/messages")
        .header("x-api-key", api)
        .header("anthropic-version", "2023-06-01")
        .json(&body)
        .send()
        .await
        .ok()?
        .error_for_status()
        .ok()?
        .json()
        .await
        .ok()?;
    if reply["stop_reason"] != "end_turn" {
        return None;
    }
    let text = reply["content"]
        .as_array()?
        .iter()
        .find(|c| c["type"] == "text")?["text"]
        .as_str()?;
    let v: Vote = serde_json::from_str(text).ok()?;
    if !v.valid(b) {
        return None;
    }
    let i = reply["usage"]["input_tokens"].as_i64()?;
    let o = reply["usage"]["output_tokens"].as_i64()?;
    if i < 0 || o < 0 || i > 8192 || o > 256 {
        return None;
    }
    Some((v, price(b.op, i, o)))
}

pub(super) async fn respond(database: &str, bytes: &[u8]) -> Response {
    let Some(b) = serde_json::from_slice::<Board>(bytes)
        .ok()
        .filter(Board::valid)
    else {
        return headers(StatusCode::BAD_REQUEST.into_response());
    };
    let path = PathBuf::from(database).with_file_name("profile-budget.db");
    let key = serde_json::to_string(&b).unwrap();
    let api = std::env::var("ANTHROPIC_API_KEY").unwrap_or_default();
    let online = !api.trim().is_empty();
    let (file, board, id) = (path.clone(), b.clone(), key.clone());
    let Ok(Ok(mut result)) =
        tokio::task::spawn_blocking(move || reserve(&mut connect(file)?, &board, &id, online))
            .await
    else {
        return headers(StatusCode::SERVICE_UNAVAILABLE.into_response());
    };
    if result["state"] == "pending" {
        result["state"] = json!("unavailable");
        if let Some((v, cost)) = query(api, &b).await {
            let month = result["month"].as_str().unwrap().to_owned();
            let encoded = serde_json::to_string(&v).unwrap();
            let op = b.op;
            let updated = tokio::task::spawn_blocking(move || {
                let c = connect(path)?;
                c.execute(
                    "UPDATE decisions SET cost=?,vote=? WHERE month=? AND board=? AND vote IS NULL",
                    params![cost, encoded, month, key],
                )?;
                c.query_row(
                    "SELECT COALESCE(SUM(cost),0) FROM decisions WHERE month=? AND kind=?",
                    params![month, op],
                    |r| r.get::<_, i64>(0),
                )
            })
            .await;
            if let Ok(Ok(n)) = updated {
                result["used"][(op - 1) as usize] = json!(n);
                result["state"] = json!("ok");
                result["vote"] = json!(v);
            }
        }
    }
    headers(Json(result).into_response())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn closed_schema() {
        assert!(
            serde_json::from_str::<Board>(r#"{"op":1,"options":1,"text":"anything"}"#).is_err()
        );
        assert!(serde_json::from_str::<Board>(r#"{"op":1,"options":"1"}"#).is_err());
        let mut b = Board {
            op: 1,
            options: 2,
            ..Default::default()
        };
        assert!(b.valid() && !b.allowed(0) && b.allowed(1) && !b.allowed(255));
        b.options = 512;
        assert!(!b.valid());
    }
    #[test]
    fn ledger() {
        let mut c = connect(":memory:".into()).unwrap();
        let b = Board {
            op: 4,
            options: 1,
            ..Default::default()
        };
        assert_eq!(reserve(&mut c, &b, "1", false).unwrap()["state"], "offline");
        assert_eq!(reserve(&mut c, &b, "1", true).unwrap()["state"], "pending");
        assert_eq!(
            reserve(&mut c, &b, "1", true).unwrap()["state"],
            "unavailable"
        );
        c.execute("UPDATE decisions SET cost=10000000", []).unwrap();
        assert_eq!(reserve(&mut c, &b, "2", true).unwrap()["state"], "limit");
        assert_eq!(price(4, 1000, 1000), 24000);
    }
}
