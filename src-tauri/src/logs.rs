use std::collections::VecDeque;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager};

use crate::error::{AppError, AppResult};

const MAX_LOGS: usize = 500;

#[derive(Debug, Clone, Serialize)]
pub struct LogEntry {
    pub id: u64,
    pub timestamp: String,
    pub level: String,
    pub source: String,
    pub message: String,
}

pub struct LogManager {
    entries: Mutex<VecDeque<LogEntry>>,
    next_id: AtomicU64,
}

impl LogManager {
    pub fn new() -> Self {
        LogManager {
            entries: Mutex::new(VecDeque::with_capacity(128)),
            next_id: AtomicU64::new(1),
        }
    }
}

pub fn push(app: &AppHandle, level: &str, source: &str, message: impl Into<String>) {
    let manager = app.state::<LogManager>();
    let entry = LogEntry {
        id: manager.next_id.fetch_add(1, Ordering::Relaxed),
        timestamp: chrono::Local::now().format("%H:%M:%S").to_string(),
        level: level.to_string(),
        source: source.to_string(),
        message: message.into(),
    };

    {
        let mut guard = manager.entries.lock().unwrap();
        if guard.len() >= MAX_LOGS {
            guard.pop_front();
        }
        guard.push_back(entry.clone());
    }

    let _ = app.emit("app-log", &entry);
}

pub fn list(app: &AppHandle) -> Vec<LogEntry> {
    let manager = app.state::<LogManager>();
    let guard = manager.entries.lock().unwrap();
    guard.iter().cloned().collect()
}

pub fn clear(app: &AppHandle) {
    let manager = app.state::<LogManager>();
    manager.entries.lock().unwrap().clear();
}

pub async fn send_webhook(
    webhook_url: &str,
    title: &str,
    description: &str,
    color: u32,
    fields: Vec<(&str, String, bool)>,
    thumb_url: Option<String>,
) -> AppResult<()> {
    let url = webhook_url.trim();
    if url.is_empty() {
        return Err(AppError::msg("Discord webhook URL is empty"));
    }
    if !url.starts_with("https://") && !url.starts_with("http://") {
        return Err(AppError::msg("invalid Discord webhook URL"));
    }

    let field_json: Vec<serde_json::Value> = fields
        .into_iter()
        .map(|(name, value, inline)| {
            serde_json::json!({
                "name": name,
                "value": value,
                "inline": inline
            })
        })
        .collect();

    let mut embed = serde_json::json!({
        "title": title,
        "description": description,
        "color": color,
        "fields": field_json,
        "timestamp": chrono::Utc::now().to_rfc3339(),
        "footer": {
            "text": "Altis"
        }
    });

    if let Some(t) = thumb_url {
        if !t.is_empty() {
            embed["thumbnail"] = serde_json::json!({ "url": t });
        }
    }

    let payload = serde_json::json!({
        "username": "Altis",
        "embeds": [embed]
    });

    let resp = reqwest::Client::new()
        .post(url)
        .json(&payload)
        .send()
        .await?;

    if !resp.status().is_success() {
        return Err(AppError::msg(format!(
            "Discord webhook returned HTTP {}",
            resp.status()
        )));
    }
    Ok(())
}
