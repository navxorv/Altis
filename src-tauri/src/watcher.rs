use std::collections::{HashMap, HashSet};
use std::time::{Duration, Instant};

use tauri::{AppHandle, Emitter, Manager};

use crate::logs;
use crate::platform;
use crate::roblox;
use crate::store::AppState;

pub fn spawn(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        loop {
            let (enabled, interval, close_mem, mem_mb, close_title, win_title) = {
                let state = app.state::<AppState>();
                let guard = state.inner.lock().unwrap();
                let s = &guard.settings;
                (
                    s.watcher_enabled,
                    s.watcher_scan_interval.max(1),
                    s.watcher_close_memory,
                    s.watcher_memory_mb,
                    s.watcher_close_title,
                    s.watcher_window_title.clone(),
                )
            };

            if enabled && close_mem {
                let killed = platform::close_low_memory(mem_mb);
                if killed > 0 {
                    let msg = format!("Closed {killed} Roblox client(s) below {mem_mb} MB");
                    let _ = app.emit("watcher-log", msg.clone());
                    logs::push(&app, "warn", "watcher", msg);
                }
            }

            if enabled && close_title && !win_title.trim().is_empty() {
                let killed = platform::close_by_title(&win_title);
                if killed > 0 {
                    let msg =
                        format!("Closed {killed} Roblox client(s) matching title \"{win_title}\"");
                    let _ = app.emit("watcher-log", msg.clone());
                    logs::push(&app, "warn", "watcher", msg);
                }
            }

            tokio::time::sleep(Duration::from_secs(interval)).await;
        }
    });
}

// Polls presence every 30s with a per-account cooldown to prevent launch loops.
pub fn spawn_relauncher(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        let mut cooldown: HashMap<i64, Instant> = HashMap::new();

        loop {
            tokio::time::sleep(Duration::from_secs(30)).await;

            let (probe_cookie, targets, settings) = {
                let state = app.state::<AppState>();
                let guard = state.inner.lock().unwrap();
                let targets: Vec<(i64, String, String, String, i64, String)> = guard
                    .accounts
                    .iter()
                    .filter(|a| a.auto_relaunch && a.saved_place_id.is_some())
                    .map(|a| {
                        (
                            a.user_id,
                            a.username.clone(),
                            a.cookie.clone(),
                            a.browser_tracker_id.clone(),
                            a.saved_place_id.unwrap(),
                            a.saved_job_id.clone(),
                        )
                    })
                    .collect();
                let probe = guard.accounts.first().map(|a| a.cookie.clone());
                (probe, targets, guard.settings.clone())
            };

            if targets.is_empty() {
                continue;
            }
            let Some(probe_cookie) = probe_cookie else {
                continue;
            };

            let ids: Vec<i64> = targets.iter().map(|t| t.0).collect();
            let presences = roblox::presence(&probe_cookie, &ids)
                .await
                .unwrap_or_default();
            let in_game: HashSet<i64> = presences
                .iter()
                .filter(|p| p.user_presence_type == 2)
                .map(|p| p.user_id)
                .collect();

            for (uid, username, cookie, tracker, place, job) in targets {
                if in_game.contains(&uid) {
                    continue;
                }
                if cooldown
                    .get(&uid)
                    .is_some_and(|t| t.elapsed() < Duration::from_secs(90))
                {
                    continue;
                }
                cooldown.insert(uid, Instant::now());
                match crate::launcher::launch(&cookie, &tracker, place, &job, &settings).await {
                    Ok(_) => {
                        let msg = format!("Auto-relaunched @{username} into place {place}");
                        let _ = app.emit("watcher-log", msg.clone());
                        logs::push(&app, "info", "relauncher", msg);
                        if settings.webhook_on_relaunch
                            && !settings.discord_webhook_url.trim().is_empty()
                        {
                            let job_val = if job.is_empty() {
                                "Public".to_string()
                            } else {
                                job.clone()
                            };
                            let thumb = format!("https://www.roblox.com/headshot-thumbnail/image?userId={uid}&width=150&height=150&format=png");
                            let _ = logs::send_webhook(
                                &settings.discord_webhook_url,
                                "Account Auto-Relaunched",
                                &format!("**@{username}** left the game and was automatically relaunched."),
                                0x4ADE80,
                                vec![
                                    ("Account", format!("@{username} (`{uid}`)"), true),
                                    ("Place ID", place.to_string(), true),
                                    ("Job ID", job_val, false),
                                ],
                                Some(thumb),
                            )
                            .await;
                        }
                    }
                    Err(e) => {
                        logs::push(
                            &app,
                            "error",
                            "relauncher",
                            format!("Failed to auto-relaunch @{username}: {e}"),
                        );
                    }
                }
            }
        }
    });
}
