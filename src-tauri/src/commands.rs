// Never hold `AppState` std Mutex across an `.await`: lock, copy, unlock, do async I/O, then re-lock.
use rand::Rng;
use serde::Serialize;
use tauri::webview::PageLoadEvent;
use tauri::{AppHandle, Emitter, Manager, State, WebviewUrl, WebviewWindowBuilder};

use crate::deploy::{self, ClientVersion};
use crate::error::{AppError, AppResult};
use crate::favorites::{self, Favorite};
use crate::fps;
use crate::logs::{self, LogEntry};
use crate::nexus::{self, ConnectedAccount, NexusManager};
use crate::platform::{self, ActiveClient};
use crate::recents;
use crate::roblox;
use crate::settings::{self, Settings};
use crate::store::{save_accounts, Account, AccountView, AppState};
use crate::weao::{self, WeaoExploit, WeaoVersions};
use crate::webapi::{self, WebApiManager};

const LOGIN_LABEL: &str = "roblox-login";
const BULK_LOGIN_PREFIX: &str = "roblox-bulk-login-";

fn validate_bulk_login_label(label: &str) -> AppResult<()> {
    if label
        .strip_prefix(BULK_LOGIN_PREFIX)
        .is_some_and(|id| id.len() == 32 && id.bytes().all(|c| c.is_ascii_hexdigit()))
    {
        Ok(())
    } else {
        Err(AppError::msg("invalid bulk login window"))
    }
}

// WebView2 may hold profile files briefly after the window is destroyed.
fn cleanup_bulk_login_profile(root: std::path::PathBuf, profile: std::path::PathBuf) {
    tauri::async_runtime::spawn(async move {
        for _ in 0..15 {
            tokio::time::sleep(std::time::Duration::from_secs(2)).await;
            let Ok(target) = tokio::fs::canonicalize(&profile).await else {
                return;
            };
            // Only remove the generated session directory directly inside our profile root.
            if target.parent() != Some(root.as_path()) {
                return;
            }
            if tokio::fs::remove_dir_all(&target).await.is_ok() {
                return;
            }
        }
    });
}

fn persist(state: &AppState) -> AppResult<()> {
    let guard = state.inner.lock().unwrap();
    save_accounts(&guard.accounts, &guard.password)
}

fn new_tracker_id() -> String {
    let mut rng = rand::thread_rng();
    format!(
        "{}{}",
        rng.gen_range(100000..175000),
        rng.gen_range(100000..900000)
    )
}

fn account_from_cookie(cookie: String, user: roblox::AuthenticatedUser) -> Account {
    account_from_cookie_with_password(cookie, user, String::new())
}

fn account_from_cookie_with_password(
    cookie: String,
    user: roblox::AuthenticatedUser,
    password: String,
) -> Account {
    Account {
        user_id: user.id,
        username: user.name,
        display_name: user.display_name,
        cookie,
        alias: String::new(),
        description: String::new(),
        group: "Default".to_string(),
        browser_tracker_id: new_tracker_id(),
        last_use: Some(chrono::Utc::now().to_rfc3339()),
        saved_place_id: None,
        saved_job_id: String::new(),
        password,
        auto_relaunch: false,
        order: 0,
    }
}

fn upsert(state: &AppState, account: Account) -> AccountView {
    let mut guard = state.inner.lock().unwrap();
    if let Some(existing) = guard
        .accounts
        .iter_mut()
        .find(|a| a.user_id == account.user_id)
    {
        existing.cookie = account.cookie;
        existing.username = account.username;
        existing.display_name = account.display_name;
        existing.last_use = account.last_use;
        if !account.password.is_empty() {
            existing.password = account.password;
        }
        AccountView::from(&*existing)
    } else {
        let view = AccountView::from(&account);
        guard.accounts.push(account);
        view
    }
}

#[cfg(test)]
mod account_upsert_tests {
    use super::*;

    fn account(password: &str) -> Account {
        account_from_cookie_with_password(
            "test-session".into(),
            roblox::AuthenticatedUser {
                id: 42,
                name: "test_user".into(),
                display_name: "Test User".into(),
            },
            password.into(),
        )
    }

    #[test]
    fn relogin_preserves_metadata_and_updates_saved_password() {
        let state = AppState::new();
        let mut original = account("test-old-password");
        original.alias = "Work".into();
        original.description = "Keep this note".into();
        original.group = "Testing".into();
        original.auto_relaunch = true;
        original.order = 7;
        upsert(&state, original);

        let view = upsert(&state, account("test-new-password"));
        assert_eq!(view.alias, "Work");
        assert_eq!(view.description, "Keep this note");
        assert_eq!(view.group, "Testing");
        assert!(view.auto_relaunch);
        assert_eq!(view.order, 7);
        assert!(view.has_password);
        let guard = state.inner.lock().unwrap();
        assert_eq!(guard.accounts.len(), 1);
        assert_eq!(guard.accounts[0].password, "test-new-password");
    }

    #[test]
    fn browser_login_preserves_existing_password() {
        let state = AppState::new();
        upsert(&state, account("test-saved-password"));
        let view = upsert(&state, account(""));
        assert!(view.has_password);
        assert_eq!(
            state.inner.lock().unwrap().accounts[0].password,
            "test-saved-password"
        );
    }
}

#[tauri::command]
pub fn unlock(password: String, state: State<'_, AppState>) -> AppResult<Vec<AccountView>> {
    let accounts = crate::store::load_accounts(&password)?;
    let mut guard = state.inner.lock().unwrap();
    guard.accounts = accounts;
    guard.password = password;
    guard.loaded = true;
    Ok(guard.accounts.iter().map(AccountView::from).collect())
}

#[tauri::command]
pub fn list_accounts(state: State<'_, AppState>) -> Vec<AccountView> {
    let guard = state.inner.lock().unwrap();
    guard.accounts.iter().map(AccountView::from).collect()
}

fn extract_cookie(raw: &str) -> String {
    let trimmed = raw.trim().trim_matches('"').trim_matches('\'');
    if let Some(idx) = trimmed.find("_|WARNING:-DO-NOT-SHARE-THIS.") {
        let slice = &trimmed[idx..];
        let end = slice
            .find(|c: char| c == ';' || c.is_whitespace() || c == '"' || c == '\'')
            .unwrap_or(slice.len());
        return slice[..end].to_string();
    }
    if let Some(idx) = trimmed.find(".ROBLOSECURITY=") {
        let slice = &trimmed[idx + ".ROBLOSECURITY=".len()..];
        let end = slice
            .find(|c: char| c == ';' || c.is_whitespace())
            .unwrap_or(slice.len());
        return slice[..end].to_string();
    }
    trimmed.to_string()
}

#[tauri::command]
pub async fn add_account(
    cookie: String,
    app: AppHandle,
    state: State<'_, AppState>,
) -> AppResult<AccountView> {
    let cookie = extract_cookie(&cookie);
    if cookie.is_empty() {
        return Err(AppError::msg("cookie is empty"));
    }

    let user = roblox::authenticated_user(&cookie).await?;
    let uname = user.name.clone();
    let account = account_from_cookie(cookie, user);
    let view = upsert(&state, account);
    persist(&state)?;
    logs::push(&app, "info", "accounts", format!("Added account @{uname}"));
    Ok(view)
}

#[derive(Serialize)]
pub struct BulkResult {
    pub added: Vec<AccountView>,
    pub failed: usize,
}

#[tauri::command]
pub async fn add_accounts_bulk(
    cookies: Vec<String>,
    app: AppHandle,
    state: State<'_, AppState>,
) -> AppResult<BulkResult> {
    let mut validated: Vec<Account> = Vec::new();
    let mut failed = 0usize;

    for raw in cookies {
        let cookie = extract_cookie(&raw);
        if cookie.is_empty() {
            continue;
        }
        match roblox::authenticated_user(&cookie).await {
            Ok(user) => validated.push(account_from_cookie(cookie, user)),
            Err(_) => failed += 1,
        }
    }

    let added: Vec<AccountView> = validated
        .into_iter()
        .map(|acc| upsert(&state, acc))
        .collect();

    if !added.is_empty() {
        persist(&state)?;
        logs::push(
            &app,
            "info",
            "accounts",
            format!("Bulk imported {} account(s) ({failed} failed)", added.len()),
        );
    }
    Ok(BulkResult { added, failed })
}

#[tauri::command]
pub async fn open_bulk_login_window(
    username: String,
    password: String,
    app: AppHandle,
) -> AppResult<String> {
    let url = "https://www.roblox.com/login"
        .parse()
        .map_err(|_| AppError::msg("bad login url"))?;
    let label = format!("{BULK_LOGIN_PREFIX}{:032x}", rand::random::<u128>());
    let profile_root = app
        .path()
        .app_cache_dir()
        .map_err(|e| AppError::msg(format!("could not resolve login profile directory: {e}")))?
        .join("bulk-login");
    std::fs::create_dir_all(&profile_root)?;
    let profile_root = profile_root.canonicalize()?;
    let profile = profile_root.join(&label);
    std::fs::create_dir(&profile)?;
    let user_json = serde_json::to_string(&username)?;
    let pass_json = serde_json::to_string(&password)?;
    let script = format!(
        r#"(() => {{
      if (window.top !== window.self || !location.pathname.toLowerCase().startsWith('/login')) return;
      if (window.__altisBulkLoginScriptInstalled) return;
      window.__altisBulkLoginScriptInstalled = true;
      const username = {user_json}, password = {pass_json};
      const userSelector = '#login-username, input[name="username"]';
      const passSelector = '#login-password, input[name="password"]';
      const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));
      const deadline = Date.now() + 30000;
      let stopped = false, busy = false, attempts = 0;
      let timer, timeout;
      const stop = () => {{
        stopped = true;
        clearInterval(timer);
        clearTimeout(timeout);
        document.removeEventListener('keydown', onManualInput, true);
        document.removeEventListener('input', onManualInput, true);
      }};
      const onManualInput = (event) => {{
        if (event.isTrusted && event.target instanceof Element &&
            event.target.matches(userSelector + ', ' + passSelector)) stop();
      }};
      const aborted = () => {{
        if (stopped || window.__altisBulkLoginClicked || Date.now() >= deadline ||
            !location.pathname.toLowerCase().startsWith('/login')) {{ stop(); return true; }}
        return false;
      }};
      const fields = () => {{
        const userEl = document.querySelector(userSelector);
        const passEl = document.querySelector(passSelector);
        // The new Foundation login form has no #login-button. Never use another form's submit button.
        const form = passEl?.closest('form');
        const btn = form?.querySelector('#login-button, button[type="submit"], input[type="submit"]') ||
          document.querySelector('#login-button');
        return document.readyState === 'complete' &&
          userEl instanceof HTMLInputElement && passEl instanceof HTMLInputElement && btn
          ? {{ userEl, passEl, btn }} : null;
      }};
      const setValue = (el, value) => {{
        el.focus();
        const prev = el.value;
        Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(el, value);
        if (el._valueTracker) el._valueTracker.setValue(prev);
        el.dispatchEvent(new Event('input', {{ bubbles: true }}));
        el.dispatchEvent(new Event('change', {{ bubbles: true }}));
        el.dispatchEvent(new Event('blur', {{ bubbles: true }}));
      }};
      const tick = async () => {{
        if (aborted() || busy || !fields()) return;
        busy = true;
        try {{
          await wait(500);
          while (!aborted()) {{
            const form = fields();
            if (!form) return;
            if (form.userEl.value !== username || form.passEl.value !== password || attempts === 0) {{
              if (attempts >= 6) {{ stop(); return; }}
              attempts++;
              setValue(form.userEl, username);
              if (aborted()) return;
              setValue(form.passEl, password);
            }}
            await wait(350);
            if (aborted()) return;
            const ready = fields();
            if (ready && ready.userEl.value === username && ready.passEl.value === password &&
                !ready.btn.disabled && ready.btn.getAttribute('aria-disabled') !== 'true' &&
                ready.btn.getClientRects().length > 0 &&
                ready.passEl.closest('form')?.getAttribute('aria-busy') !== 'true') {{
              ready.btn.click();
              window.__altisBulkLoginClicked = true;
              stop();
              return;
            }}
            await wait(400);
          }}
        }} catch {{
          stop();
        }} finally {{ busy = false; }}
      }};
      document.addEventListener('keydown', onManualInput, true);
      document.addEventListener('input', onManualInput, true);
      timer = setInterval(tick, 250);
      timeout = setTimeout(stop, 30000);
      tick();
    }})()"#
    );
    let result = WebviewWindowBuilder::new(&app, &label, WebviewUrl::External(url))
        .title(format!("Log in to Roblox - @{username}"))
        .inner_size(500.0, 720.0)
        .incognito(true)
        .center()
        .data_directory(profile.clone())
        .initialization_script(script)
        .build();
    let win = match result {
        Ok(win) => win,
        Err(error) => {
            cleanup_bulk_login_profile(profile_root, profile);
            return Err(AppError::msg(format!(
                "failed to open bulk login window: {error}"
            )));
        }
    };
    win.on_window_event(move |event| {
        if matches!(event, tauri::WindowEvent::Destroyed) {
            cleanup_bulk_login_profile(profile_root.clone(), profile.clone());
        }
    });
    Ok(label)
}

#[derive(Serialize)]
pub struct BulkLoginPoll {
    pub status: String,
    pub account: Option<AccountView>,
}

#[tauri::command]
pub async fn poll_bulk_login(
    app: AppHandle,
    label: String,
    username: String,
    password: String,
    state: State<'_, AppState>,
) -> AppResult<BulkLoginPoll> {
    validate_bulk_login_label(&label)?;
    let Some(win) = app.get_webview_window(&label) else {
        return Ok(BulkLoginPoll {
            status: "closed".into(),
            account: None,
        });
    };
    let cookies = win
        .cookies()
        .map_err(|e| AppError::msg(format!("could not read login cookies: {e}")))?;
    let Some(cookie) = cookies
        .iter()
        .find(|c| c.name() == ".ROBLOSECURITY")
        .map(|c| c.value().to_string())
    else {
        return Ok(BulkLoginPoll {
            status: "pending".into(),
            account: None,
        });
    };
    let user = roblox::authenticated_user(&cookie).await?;
    if !user.name.eq_ignore_ascii_case(&username) {
        return Err(AppError::msg(
            "logged-in account does not match the requested username",
        ));
    }
    let account = upsert(
        &state,
        account_from_cookie_with_password(cookie, user, password),
    );
    persist(&state)?;
    let _ = win.close();
    Ok(BulkLoginPoll {
        status: "success".into(),
        account: Some(account),
    })
}

#[tauri::command]
pub fn close_bulk_login_window(app: AppHandle, label: String) -> AppResult<()> {
    validate_bulk_login_label(&label)?;
    if let Some(win) = app.get_webview_window(&label) {
        win.close()
            .map_err(|e| AppError::msg(format!("could not close bulk login window: {e}")))?;
    }
    Ok(())
}

// Opens incognito so existing cookies don't block sequential account logins.
#[tauri::command]
pub async fn open_login_window(app: AppHandle) -> AppResult<()> {
    if let Some(win) = app.get_webview_window(LOGIN_LABEL) {
        let _ = win.set_focus();
        return Ok(());
    }

    let url = "https://www.roblox.com/login"
        .parse()
        .map_err(|_| AppError::msg("bad login url"))?;

    WebviewWindowBuilder::new(&app, LOGIN_LABEL, WebviewUrl::External(url))
        .title("Log in to Roblox")
        .inner_size(500.0, 720.0)
        .incognito(true)
        .center()
        .build()
        .map_err(|e| AppError::msg(format!("failed to open login window: {e}")))?;
    Ok(())
}

#[tauri::command]
pub async fn check_login(
    app: AppHandle,
    state: State<'_, AppState>,
) -> AppResult<Option<AccountView>> {
    let Some(win) = app.get_webview_window(LOGIN_LABEL) else {
        return Ok(None);
    };

    let cookies = win
        .cookies()
        .map_err(|e| AppError::msg(format!("could not read cookies: {e}")))?;

    let security = cookies
        .iter()
        .find(|c| c.name() == ".ROBLOSECURITY")
        .map(|c| c.value().to_string());

    let Some(cookie) = security else {
        return Ok(None);
    };

    match roblox::authenticated_user(&cookie).await {
        Ok(user) => {
            let account = account_from_cookie(cookie, user);
            let view = upsert(&state, account);
            persist(&state)?;
            let _ = win.close();
            Ok(Some(view))
        }
        Err(_) => Ok(None),
    }
}

#[tauri::command]
pub fn close_login_window(app: AppHandle) {
    if let Some(win) = app.get_webview_window(LOGIN_LABEL) {
        let _ = win.close();
    }
}

#[tauri::command]
pub fn remove_account(user_id: i64, state: State<'_, AppState>) -> AppResult<()> {
    {
        let mut guard = state.inner.lock().unwrap();
        guard.accounts.retain(|a| a.user_id != user_id);
    }
    persist(&state)
}

#[tauri::command]
pub fn update_account(
    user_id: i64,
    alias: Option<String>,
    description: Option<String>,
    group: Option<String>,
    state: State<'_, AppState>,
) -> AppResult<AccountView> {
    let view = {
        let mut guard = state.inner.lock().unwrap();
        let acc = guard
            .accounts
            .iter_mut()
            .find(|a| a.user_id == user_id)
            .ok_or_else(|| AppError::msg("account not found"))?;

        if let Some(a) = alias {
            acc.alias = a.chars().take(50).collect();
        }
        if let Some(d) = description {
            acc.description = d.chars().take(5000).collect();
        }
        if let Some(g) = group {
            acc.group = if g.trim().is_empty() {
                "Default".into()
            } else {
                g
            };
        }
        AccountView::from(&*acc)
    };
    persist(&state)?;
    Ok(view)
}

#[tauri::command]
pub fn save_launch(
    user_id: i64,
    place_id: Option<i64>,
    job_id: String,
    state: State<'_, AppState>,
) -> AppResult<AccountView> {
    let view = {
        let mut guard = state.inner.lock().unwrap();
        let acc = guard
            .accounts
            .iter_mut()
            .find(|a| a.user_id == user_id)
            .ok_or_else(|| AppError::msg("account not found"))?;
        acc.saved_place_id = place_id;
        acc.saved_job_id = job_id;
        AccountView::from(&*acc)
    };
    persist(&state)?;
    Ok(view)
}

#[tauri::command]
pub fn set_auto_relaunch(
    user_id: i64,
    enabled: bool,
    state: State<'_, AppState>,
) -> AppResult<AccountView> {
    let view = {
        let mut guard = state.inner.lock().unwrap();
        let acc = guard
            .accounts
            .iter_mut()
            .find(|a| a.user_id == user_id)
            .ok_or_else(|| AppError::msg("account not found"))?;
        acc.auto_relaunch = enabled;
        AccountView::from(&*acc)
    };
    persist(&state)?;
    Ok(view)
}

#[tauri::command]
pub fn reorder_accounts(ordered_ids: Vec<i64>, state: State<'_, AppState>) -> AppResult<()> {
    {
        let mut guard = state.inner.lock().unwrap();
        for (i, id) in ordered_ids.iter().enumerate() {
            if let Some(acc) = guard.accounts.iter_mut().find(|a| a.user_id == *id) {
                acc.order = i as i64;
            }
        }
    }
    persist(&state)
}

#[tauri::command]
pub fn reveal_password(user_id: i64, state: State<'_, AppState>) -> AppResult<String> {
    let guard = state.inner.lock().unwrap();
    guard
        .accounts
        .iter()
        .find(|a| a.user_id == user_id)
        .map(|a| a.password.clone())
        .ok_or_else(|| AppError::msg("account not found"))
}

#[tauri::command]
pub fn set_account_password(
    user_id: i64,
    password: String,
    state: State<'_, AppState>,
) -> AppResult<AccountView> {
    let view = {
        let mut guard = state.inner.lock().unwrap();
        let acc = guard
            .accounts
            .iter_mut()
            .find(|a| a.user_id == user_id)
            .ok_or_else(|| AppError::msg("account not found"))?;
        acc.password = password;
        AccountView::from(&*acc)
    };
    persist(&state)?;
    Ok(view)
}

#[tauri::command]
pub fn get_recents() -> Vec<recents::Recent> {
    recents::load()
}

#[tauri::command]
pub fn add_recent(place_id: i64, name: String) -> AppResult<Vec<recents::Recent>> {
    recents::push(place_id, name)
}

#[tauri::command]
pub async fn get_robux(user_id: i64, state: State<'_, AppState>) -> AppResult<i64> {
    let cookie = cookie_for(&state, user_id)?;
    roblox::robux(&cookie).await
}

#[derive(Serialize)]
pub struct PresenceView {
    pub user_id: i64,
    pub presence_type: i64,
    pub last_location: String,
    pub place_id: Option<i64>,
}

#[tauri::command]
pub async fn get_presences(state: State<'_, AppState>) -> AppResult<Vec<PresenceView>> {
    let (cookie, ids) = {
        let guard = state.inner.lock().unwrap();
        let ids: Vec<i64> = guard.accounts.iter().map(|a| a.user_id).collect();
        let cookie = guard.accounts.first().map(|a| a.cookie.clone());
        (cookie, ids)
    };

    let Some(cookie) = cookie else {
        return Ok(Vec::new());
    };
    if ids.is_empty() {
        return Ok(Vec::new());
    }

    let presences = roblox::presence(&cookie, &ids).await?;
    Ok(presences
        .into_iter()
        .map(|p| PresenceView {
            user_id: p.user_id,
            presence_type: p.user_presence_type,
            last_location: p.last_location,
            place_id: p.place_id,
        })
        .collect())
}

#[derive(Serialize)]
pub struct ThumbView {
    pub user_id: i64,
    pub image_url: String,
}

#[tauri::command]
pub async fn get_thumbnails(state: State<'_, AppState>) -> AppResult<Vec<ThumbView>> {
    let ids: Vec<i64> = {
        let guard = state.inner.lock().unwrap();
        guard.accounts.iter().map(|a| a.user_id).collect()
    };

    let thumbs = roblox::thumbnails(&ids).await?;
    Ok(thumbs
        .into_iter()
        .filter(|t| !t.image_url.is_empty())
        .map(|t| ThumbView {
            user_id: t.target_id,
            image_url: t.image_url,
        })
        .collect())
}

#[tauri::command]
pub async fn get_game_info(place_id: i64) -> AppResult<roblox::GameInfo> {
    roblox::game_info(place_id).await
}

async fn launch_internal(
    app: &AppHandle,
    user_id: i64,
    place_id: i64,
    job_id: String,
) -> AppResult<String> {
    let state = app.state::<AppState>();
    let (username, cookie, mut tracker, settings) = {
        let guard = state.inner.lock().unwrap();
        let acc = guard
            .accounts
            .iter()
            .find(|a| a.user_id == user_id)
            .ok_or_else(|| AppError::msg("account not found"))?;
        (
            acc.username.clone(),
            acc.cookie.clone(),
            acc.browser_tracker_id.clone(),
            guard.settings.clone(),
        )
    };

    if tracker.is_empty() {
        tracker = new_tracker_id();
    }

    if let Err(e) = crate::launcher::launch(&cookie, &tracker, place_id, &job_id, &settings).await {
        logs::push(
            app,
            "error",
            "launcher",
            format!("Failed to launch @{username} into {place_id}: {e}"),
        );
        return Err(e);
    }

    {
        let mut guard = state.inner.lock().unwrap();
        if let Some(acc) = guard.accounts.iter_mut().find(|a| a.user_id == user_id) {
            acc.browser_tracker_id = tracker;
            acc.last_use = Some(chrono::Utc::now().to_rfc3339());
        }
    }
    persist(&state)?;

    logs::push(
        app,
        "info",
        "launcher",
        format!("Launched @{username} into place {place_id}"),
    );

    if settings.webhook_on_launch && !settings.discord_webhook_url.trim().is_empty() {
        let url = settings.discord_webhook_url.clone();
        let job_val = if job_id.trim().is_empty() {
            "Public".to_string()
        } else {
            job_id.trim().to_string()
        };
        let thumb = format!(
            "https://www.roblox.com/headshot-thumbnail/image?userId={user_id}&width=150&height=150&format=png"
        );
        tauri::async_runtime::spawn(async move {
            let _ = logs::send_webhook(
                &url,
                "Account Launched",
                &format!("**@{username}** launched into a Roblox experience."),
                0x60A5FA,
                vec![
                    ("Account", format!("@{username} (`{user_id}`)"), true),
                    ("Place ID", place_id.to_string(), true),
                    ("Job ID", job_val, false),
                ],
                Some(thumb),
            )
            .await;
        });
    }

    Ok("Launched".to_string())
}

#[tauri::command]
pub async fn launch_game(
    user_id: i64,
    place_id: i64,
    job_id: String,
    app: AppHandle,
) -> AppResult<String> {
    launch_internal(&app, user_id, place_id, job_id).await
}

#[tauri::command]
pub fn reveal_cookie(user_id: i64, state: State<'_, AppState>) -> AppResult<String> {
    cookie_for(&state, user_id)
}

#[tauri::command]
pub fn get_settings(state: State<'_, AppState>) -> Settings {
    state.inner.lock().unwrap().settings.clone()
}

#[tauri::command]
pub fn save_settings(
    new: Settings,
    app: AppHandle,
    state: State<'_, AppState>,
    webapi_mgr: State<'_, WebApiManager>,
) -> AppResult<Settings> {
    {
        let mut guard = state.inner.lock().unwrap();
        let was_multi = guard.settings.multi_roblox;
        if new.multi_roblox != was_multi {
            platform::set_multi_instance(new.multi_roblox, &mut guard.mutex_handle);
        }
        guard.settings = new.clone();
    }
    settings::save(&new)?;
    fps::apply(new.fps_unlock, new.fps_value);
    if new.web_api_enabled {
        webapi::start(app, (*webapi_mgr).clone(), new.web_api_port);
    } else {
        webapi::stop(&webapi_mgr);
    }
    Ok(new)
}

#[tauri::command]
pub fn set_password(new_password: String, state: State<'_, AppState>) -> AppResult<()> {
    {
        let mut guard = state.inner.lock().unwrap();
        guard.password = new_password;
    }
    persist(&state)
}

#[tauri::command]
pub async fn follow_user(
    user_id: i64,
    username: String,
    state: State<'_, AppState>,
) -> AppResult<String> {
    let (cookie, mut tracker) = {
        let guard = state.inner.lock().unwrap();
        let acc = guard
            .accounts
            .iter()
            .find(|a| a.user_id == user_id)
            .ok_or_else(|| AppError::msg("account not found"))?;
        (acc.cookie.clone(), acc.browser_tracker_id.clone())
    };
    if tracker.is_empty() {
        tracker = new_tracker_id();
    }

    let target_id = roblox::user_id_from_name(username.trim()).await?;
    let csrf = roblox::csrf_token(&cookie).await?;
    let ticket = roblox::auth_ticket(&cookie, &csrf).await?;
    let uri = roblox::build_follow_uri(&ticket, target_id, &tracker);
    platform::open_uri(&uri)?;
    Ok("Following".to_string())
}

#[tauri::command]
pub async fn list_servers(place_id: i64, cursor: String) -> AppResult<roblox::ServerPage> {
    roblox::list_servers(place_id, cursor.trim()).await
}

#[tauri::command]
pub async fn browse_games(keyword: String) -> AppResult<Vec<roblox::GameCard>> {
    roblox::browse_games(&keyword).await
}

#[derive(Serialize)]
pub struct VipLink {
    pub place_id: i64,
    pub link_code: String,
}

#[tauri::command]
pub fn parse_vip_link(input: String) -> Option<VipLink> {
    roblox::parse_vip_link(&input).map(|(place_id, link_code)| VipLink {
        place_id,
        link_code,
    })
}

#[tauri::command]
pub async fn get_universe_id(place_id: i64) -> AppResult<i64> {
    roblox::place_universe_id(place_id).await
}

#[tauri::command]
pub async fn get_universe_places(universe_id: i64) -> AppResult<Vec<roblox::PlaceCard>> {
    roblox::universe_places(universe_id).await
}

#[tauri::command]
pub async fn list_outfits(username: String) -> AppResult<Vec<roblox::Outfit>> {
    let user_id = roblox::user_id_from_name(username.trim()).await?;
    roblox::list_outfits(user_id).await
}

#[tauri::command]
pub async fn wear_outfit(
    user_id: i64,
    outfit_id: i64,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let cookie = cookie_for(&state, user_id)?;
    roblox::wear_outfit(&cookie, outfit_id).await
}

#[tauri::command]
pub fn get_favorites() -> Vec<Favorite> {
    favorites::load()
}

#[tauri::command]
pub fn add_favorite(place_id: i64, name: String, job_id: String) -> AppResult<Vec<Favorite>> {
    let mut list = favorites::load();
    if !list.iter().any(|f| f.place_id == place_id) {
        list.push(Favorite {
            place_id,
            name,
            job_id,
        });
        favorites::save(&list)?;
    }
    Ok(list)
}

#[tauri::command]
pub fn remove_favorite(place_id: i64) -> AppResult<Vec<Favorite>> {
    let mut list = favorites::load();
    list.retain(|f| f.place_id != place_id);
    favorites::save(&list)?;
    Ok(list)
}

#[derive(Serialize)]
pub struct NexusStatus {
    pub running: bool,
    pub port: u16,
    pub accounts: Vec<ConnectedAccount>,
}

#[tauri::command]
pub fn nexus_status(mgr: State<'_, NexusManager>) -> NexusStatus {
    let guard = mgr.inner.lock().unwrap();
    NexusStatus {
        running: guard.running,
        port: guard.port,
        accounts: guard
            .clients
            .iter()
            .map(|(name, c)| ConnectedAccount {
                username: name.clone(),
                user_id: c.user_id,
                job_id: c.job_id.clone(),
            })
            .collect(),
    }
}

#[tauri::command]
pub fn nexus_start(
    port: u16,
    app: AppHandle,
    mgr: State<'_, NexusManager>,
) -> AppResult<()> {
    nexus::start(app, (*mgr).clone(), port)
}

#[tauri::command]
pub fn nexus_stop(mgr: State<'_, NexusManager>) {
    nexus::stop(&mgr);
}

#[tauri::command]
pub fn nexus_execute(
    targets: Vec<String>,
    script: String,
    mgr: State<'_, NexusManager>,
) -> usize {
    nexus::send_to(&mgr, &targets, &format!("execute {script}"))
}

#[tauri::command]
pub fn nexus_teleport(
    targets: Vec<String>,
    place_id: i64,
    job_id: String,
    mgr: State<'_, NexusManager>,
) -> usize {
    let msg = format!("teleport {place_id} {}", job_id.trim());
    nexus::send_to(&mgr, &targets, msg.trim())
}

#[tauri::command]
pub fn nexus_command(
    targets: Vec<String>,
    message: String,
    mgr: State<'_, NexusManager>,
) -> usize {
    nexus::send_to(&mgr, &targets, &message)
}

#[tauri::command]
pub async fn get_client_version(
    binary_type: String,
    channel: String,
) -> AppResult<ClientVersion> {
    deploy::client_version(&binary_type, &channel).await
}

#[tauri::command]
pub async fn download_deployment(
    app: AppHandle,
    channel: String,
    binary_type: String,
    arch: String,
    version: String,
    compress: bool,
) -> AppResult<String> {
    let dest = directories::UserDirs::new()
        .and_then(|d| d.download_dir().map(|p| p.to_path_buf()))
        .unwrap_or(std::env::temp_dir());

    let path = deploy::download_deployment(
        &app,
        &channel,
        &binary_type,
        &arch,
        &version,
        &dest,
        compress,
    )
    .await?;
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
pub fn nexus_lua() -> &'static str {
    include_str!("../resources/Nexus.lua")
}

#[tauri::command]
pub async fn set_display_name(
    user_id: i64,
    name: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let cookie = cookie_for(&state, user_id)?;
    roblox::set_display_name(&cookie, user_id, name.trim()).await
}

#[tauri::command]
pub async fn set_follow_privacy(
    user_id: i64,
    privacy: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let cookie = cookie_for(&state, user_id)?;
    roblox::set_follow_privacy(&cookie, &privacy).await
}

#[tauri::command]
pub async fn change_password(
    user_id: i64,
    current: String,
    new: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let cookie = cookie_for(&state, user_id)?;
    let rotated = roblox::change_password(&cookie, &current, &new).await?;
    {
        let mut guard = state.inner.lock().unwrap();
        if let Some(acc) = guard.accounts.iter_mut().find(|a| a.user_id == user_id) {
            acc.password = new;
            if let Some(new_cookie) = rotated {
                acc.cookie = new_cookie;
            }
        }
    }
    persist(&state)
}

#[tauri::command]
pub async fn change_email(
    user_id: i64,
    password: String,
    email: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let cookie = cookie_for(&state, user_id)?;
    roblox::change_email(&cookie, &password, email.trim()).await
}

#[tauri::command]
pub async fn quick_login(
    user_id: i64,
    code: String,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let cookie = cookie_for(&state, user_id)?;
    roblox::quick_login(&cookie, code.trim()).await
}

fn cookie_for(state: &AppState, user_id: i64) -> AppResult<String> {
    let guard = state.inner.lock().unwrap();
    guard
        .accounts
        .iter()
        .find(|a| a.user_id == user_id)
        .map(|a| a.cookie.clone())
        .ok_or_else(|| AppError::msg("account not found"))
}

#[tauri::command]
pub async fn quick_login_create() -> AppResult<roblox::QuickLoginSession> {
    roblox::quick_login_create().await
}

#[derive(Serialize)]
pub struct QuickLoginPollResult {
    pub status: String,
    pub account: Option<AccountView>,
}

#[tauri::command]
pub async fn quick_login_poll(
    code: String,
    private_key: String,
    app: AppHandle,
    state: State<'_, AppState>,
) -> AppResult<QuickLoginPollResult> {
    let status = roblox::quick_login_status(&code, &private_key).await?;
    if status != "Validated" {
        return Ok(QuickLoginPollResult {
            status,
            account: None,
        });
    }

    let cookie = roblox::quick_login_redeem(&code, &private_key).await?;
    let user = roblox::authenticated_user(&cookie).await?;
    let uname = user.name.clone();
    let account = account_from_cookie(cookie, user);
    let view = upsert(&state, account);
    persist(&state)?;
    logs::push(
        &app,
        "info",
        "accounts",
        format!("Added @{uname} via Quick Log In"),
    );

    Ok(QuickLoginPollResult {
        status: "Validated".to_string(),
        account: Some(view),
    })
}

fn extract_place_from_url(raw: &str) -> Option<i64> {
    let re = regex::Regex::new(r"/games/(\d+)").ok()?;
    re.captures(raw)
        .and_then(|c| c.get(1))
        .and_then(|m| m.as_str().parse::<i64>().ok())
}

fn extract_protocol_target(raw_uri: &str) -> Option<(i64, String)> {
    let place_re = regex::Regex::new(r"(?i)placeId(?:=|%3D|%253D)(\d+)").ok()?;
    let job_re = regex::Regex::new(r"(?i)gameId(?:=|%3D|%253D)([\w-]+)").ok()?;
    let pid = place_re
        .captures(raw_uri)
        .and_then(|c| c.get(1))
        .and_then(|m| m.as_str().parse::<i64>().ok())?;
    let jid = job_re
        .captures(raw_uri)
        .and_then(|c| c.get(1))
        .map(|m| m.as_str().to_string())
        .unwrap_or_default();
    Some((pid, jid))
}

#[tauri::command]
pub async fn open_account_browser(
    user_id: i64,
    app: AppHandle,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let (username, cookie) = {
        let guard = state.inner.lock().unwrap();
        let acc = guard
            .accounts
            .iter()
            .find(|a| a.user_id == user_id)
            .ok_or_else(|| AppError::msg("account not found"))?;
        (acc.username.clone(), acc.cookie.clone())
    };

    let label = format!("roblox-browser-{user_id}");
    if let Some(win) = app.get_webview_window(&label) {
        let _ = win.set_focus();
        return Ok(());
    }

    let data_dir = crate::store::data_dir()?
        .join("browsers")
        .join(user_id.to_string());
    std::fs::create_dir_all(&data_dir)?;

    let init_url: url::Url = "https://www.roblox.com/home"
        .parse()
        .map_err(|_| AppError::msg("bad roblox url"))?;

    let app_nav = app.clone();
    let app_load = app.clone();
    let uname_load = username.clone();

    let win = WebviewWindowBuilder::new(&app, &label, WebviewUrl::External(init_url.clone()))
        .title(format!("Roblox - @{username}"))
        .inner_size(1120.0, 760.0)
        .data_directory(data_dir)
        .on_navigation(move |url| {
            if url.scheme() == "roblox-player" {
                let raw = url.as_str().to_string();
                let app_spawn = app_nav.clone();
                tauri::async_runtime::spawn(async move {
                    if let Some((pid, jid)) = extract_protocol_target(&raw) {
                        let _ = launch_internal(&app_spawn, user_id, pid, jid).await;
                    } else {
                        let _ = platform::open_uri(&raw);
                    }
                });
                return false;
            }
            if let Some(pid) = extract_place_from_url(url.path()) {
                let _ = app_nav.emit("webview-game-picked", pid);
            }
            true
        })
        .on_page_load(move |win, payload| {
            if matches!(payload.event(), PageLoadEvent::Finished) {
                if let Some(pid) = extract_place_from_url(payload.url().path()) {
                    let _ = app_load.emit("webview-game-picked", pid);
                    let _ = win.set_title(&format!("Roblox - @{uname_load} (Place {pid})"));
                } else {
                    let _ = win.set_title(&format!("Roblox - @{uname_load}"));
                }
            }
        })
        .center()
        .build()
        .map_err(|e| AppError::msg(format!("failed to open account browser: {e}")))?;

    let mut c = tauri::webview::Cookie::new(".ROBLOSECURITY", cookie);
    c.set_domain(".roblox.com");
    c.set_path("/");
    c.set_secure(true);
    c.set_http_only(true);
    let _ = win.set_cookie(c);
    let _ = win.navigate(init_url);

    logs::push(
        &app,
        "info",
        "browser",
        format!("Opened Roblox WebView for @{username}"),
    );
    Ok(())
}

const PICKER_JS: &str = r##"
(function () {
  if (window.__altisPickerLoaded) return;
  window.__altisPickerLoaded = true;

  function currentPlaceId() {
    const m = location.pathname.match(/\/games\/(\d+)/);
    return m ? m[1] : null;
  }

  function isPlayButton(btn) {
    if (!btn || btn.tagName !== "BUTTON") return false;
    if (btn.matches('[data-testid="play-button"], .btn-common-play-game-lg')) return true;
    const txt = (btn.innerText || "").trim().toLowerCase();
    const aria = (btn.getAttribute("aria-label") || "").trim().toLowerCase();
    if (btn.closest("#game-details-play-button-container, .game-calls-to-action, .play-button-container")) {
      if (
        txt === "play" ||
        txt === "join" ||
        aria.includes("play") ||
        aria.includes("join") ||
        btn.querySelector('[data-testid="foundation-web-state-layer"]')
      ) {
        return true;
      }
    }
    if (btn.querySelector('[data-testid="foundation-web-state-layer"]')) {
      if (txt === "play" || txt === "join" || aria === "play" || aria === "join") {
        return true;
      }
    }
    return false;
  }

  function patchButtons() {
    const pid = currentPlaceId();
    if (!pid) return;

    const candidates = document.querySelectorAll(
      '[data-testid="play-button"], #game-details-play-button-container button, .game-calls-to-action button, .play-button-container button, button'
    );

    candidates.forEach((btn) => {
      if (!isPlayButton(btn)) return;
      if (btn.dataset.altisPicked === pid) return;
      btn.dataset.altisPicked = pid;

      btn.setAttribute("aria-label", "Pick this game");
      btn.style.background = "#16a34a";
      btn.style.borderColor = "#22c55e";
      btn.style.color = "#ffffff";
      btn.style.fontWeight = "600";
      btn.style.gap = "8px";

      btn.innerHTML =
        '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>' +
        '<span>Pick this game</span>';

      if (!btn.dataset.altisBound) {
        btn.dataset.altisBound = "1";
        btn.addEventListener(
          "click",
          function (e) {
            const id = currentPlaceId();
            if (!id) return;
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
            location.href = "altis-pick://place/" + id;
          },
          true
        );
      }
    });
  }

  const obs = new MutationObserver(() => patchButtons());
  if (document.documentElement) {
    obs.observe(document.documentElement, { childList: true, subtree: true });
  }
  window.addEventListener("DOMContentLoaded", patchButtons);
  setInterval(patchButtons, 600);
})();
"##;

#[tauri::command]
pub async fn open_game_picker(
    user_id: Option<i64>,
    app: AppHandle,
    state: State<'_, AppState>,
) -> AppResult<()> {
    const PICKER_LABEL: &str = "roblox-picker";
    if let Some(win) = app.get_webview_window(PICKER_LABEL) {
        let _ = win.set_focus();
        return Ok(());
    }

    let cookie_opt: Option<String> = if let Some(uid) = user_id {
        let guard = state.inner.lock().unwrap();
        guard
            .accounts
            .iter()
            .find(|a| a.user_id == uid)
            .map(|a| a.cookie.clone())
    } else {
        None
    };

    let target_url = if cookie_opt.is_some() {
        "https://www.roblox.com/home"
    } else {
        "https://www.roblox.com/charts"
    };
    let init_url: url::Url = target_url
        .parse()
        .map_err(|_| AppError::msg("bad roblox url"))?;

    let data_dir = crate::store::data_dir()?
        .join("browsers")
        .join(user_id.map(|u| u.to_string()).unwrap_or_else(|| "picker".to_string()));
    std::fs::create_dir_all(&data_dir)?;

    let app_nav = app.clone();
    let app_load = app.clone();

    let win = WebviewWindowBuilder::new(&app, PICKER_LABEL, WebviewUrl::External(init_url.clone()))
        .title("Pick a Roblox Game")
        .inner_size(1120.0, 760.0)
        .data_directory(data_dir)
        .initialization_script(PICKER_JS)
        .on_navigation(move |url| {
            if url.scheme() == "altis-pick" {
                if let Some(pid) = url
                    .path()
                    .trim_start_matches('/')
                    .parse::<i64>()
                    .ok()
                {
                    let _ = app_nav.emit("webview-game-picked", pid);
                }
                let app_close = app_nav.clone();
                tauri::async_runtime::spawn(async move {
                    if let Some(w) = app_close.get_webview_window(PICKER_LABEL) {
                        let _ = w.close();
                    }
                    if let Some(m) = app_close.get_webview_window("main") {
                        let _ = m.set_focus();
                    }
                });
                return false;
            }
            if url.scheme() == "roblox-player" {
                return false;
            }
            true
        })
        .on_page_load(move |win, payload| {
            if matches!(payload.event(), PageLoadEvent::Finished) {
                if let Some(pid) = extract_place_from_url(payload.url().path()) {
                    let _ = win.set_title(&format!("Pick a Roblox Game (Place {pid})"));
                } else {
                    let _ = win.set_title("Pick a Roblox Game");
                }
                let _ = app_load;
            }
        })
        .center()
        .build()
        .map_err(|e| AppError::msg(format!("failed to open game picker: {e}")))?;

    if let Some(cookie) = cookie_opt {
        let mut c = tauri::webview::Cookie::new(".ROBLOSECURITY", cookie);
        c.set_domain(".roblox.com");
        c.set_path("/");
        c.set_secure(true);
        c.set_http_only(true);
        let _ = win.set_cookie(c);
        let _ = win.navigate(init_url);
    }

    Ok(())
}

#[derive(Serialize)]
pub struct AccountHealth {
    pub user_id: i64,
    pub valid: bool,
    pub is_banned: bool,
    pub created: String,
    pub error: String,
}

#[tauri::command]
pub async fn check_accounts_health(
    app: AppHandle,
    state: State<'_, AppState>,
) -> AppResult<Vec<AccountHealth>> {
    let list: Vec<(i64, String)> = {
        let guard = state.inner.lock().unwrap();
        guard
            .accounts
            .iter()
            .map(|a| (a.user_id, a.cookie.clone()))
            .collect()
    };

    let mut out = Vec::with_capacity(list.len());
    let mut invalid_count = 0usize;

    for (uid, cookie) in list {
        let auth = roblox::authenticated_user(&cookie).await;
        let profile = roblox::user_profile(uid).await;
        match auth {
            Ok(_) => {
                let (is_banned, created) = match profile {
                    Ok(p) => (p.is_banned, p.created),
                    Err(_) => (false, String::new()),
                };
                if is_banned {
                    invalid_count += 1;
                }
                out.push(AccountHealth {
                    user_id: uid,
                    valid: true,
                    is_banned,
                    created,
                    error: String::new(),
                });
            }
            Err(e) => {
                invalid_count += 1;
                out.push(AccountHealth {
                    user_id: uid,
                    valid: false,
                    is_banned: profile.map(|p| p.is_banned).unwrap_or(false),
                    created: String::new(),
                    error: e.to_string(),
                });
            }
        }
    }

    logs::push(
        &app,
        if invalid_count > 0 { "warn" } else { "info" },
        "health",
        format!(
            "Checked {} account(s): {} issue(s) found",
            out.len(),
            invalid_count
        ),
    );

    Ok(out)
}

#[tauri::command]
pub fn list_active_clients(state: State<'_, AppState>) -> Vec<ActiveClient> {
    let mut guard = state.inner.lock().unwrap();
    let accounts: Vec<(i64, String, String)> = guard
        .accounts
        .iter()
        .map(|a| {
            (
                a.user_id,
                if a.alias.is_empty() {
                    a.username.clone()
                } else {
                    a.alias.clone()
                },
                a.browser_tracker_id.clone(),
            )
        })
        .collect();
    platform::list_active_clients(&mut guard.sys, &accounts)
}

#[tauri::command]
pub fn kill_client(pid: u32, app: AppHandle) -> AppResult<()> {
    if platform::kill_pid(pid) {
        logs::push(&app, "info", "clients", format!("Closed Roblox client PID {pid}"));
        Ok(())
    } else {
        Err(AppError::msg(format!("could not close process {pid}")))
    }
}

#[tauri::command]
pub fn arrange_client_windows(action: String, app: AppHandle) -> AppResult<usize> {
    let count = platform::arrange_windows(&action)?;
    logs::push(
        &app,
        "info",
        "clients",
        format!("Arranged {count} Roblox window(s): {action}"),
    );
    Ok(count)
}

#[tauri::command]
pub async fn lookup_user(username: String) -> AppResult<roblox::UserLookup> {
    let clean = username.trim();
    if clean.is_empty() {
        return Err(AppError::msg("username is empty"));
    }
    roblox::lookup_user_by_name(clean).await
}

#[derive(Serialize)]
pub struct MassFriendResult {
    pub sent: usize,
    pub failed: Vec<String>,
}

#[tauri::command]
pub async fn mass_add_friend(
    user_ids: Vec<i64>,
    target_username: String,
    app: AppHandle,
    state: State<'_, AppState>,
) -> AppResult<MassFriendResult> {
    let target = roblox::lookup_user_by_name(target_username.trim()).await?;
    let accounts: Vec<(String, String)> = {
        let guard = state.inner.lock().unwrap();
        guard
            .accounts
            .iter()
            .filter(|a| user_ids.contains(&a.user_id))
            .map(|a| (a.username.clone(), a.cookie.clone()))
            .collect()
    };

    let mut sent = 0usize;
    let mut failed = Vec::new();
    for (uname, cookie) in accounts {
        match roblox::send_friend_request(&cookie, target.id).await {
            Ok(_) => sent += 1,
            Err(e) => failed.push(format!("@{uname}: {e}")),
        }
    }

    logs::push(
        &app,
        "info",
        "friends",
        format!(
            "Mass friend request to @{}: {sent} sent, {} failed",
            target.name,
            failed.len()
        ),
    );

    Ok(MassFriendResult { sent, failed })
}

#[tauri::command]
pub async fn list_friend_requests(
    user_id: i64,
    state: State<'_, AppState>,
) -> AppResult<Vec<roblox::FriendRequestItem>> {
    let cookie = cookie_for(&state, user_id)?;
    roblox::list_friend_requests(&cookie).await
}

#[tauri::command]
pub async fn accept_friend_request(
    user_id: i64,
    requester_id: i64,
    app: AppHandle,
    state: State<'_, AppState>,
) -> AppResult<()> {
    let cookie = cookie_for(&state, user_id)?;
    roblox::accept_friend_request(&cookie, requester_id).await?;
    logs::push(
        &app,
        "info",
        "friends",
        format!("Accepted friend request from {requester_id}"),
    );
    Ok(())
}

#[tauri::command]
pub async fn weao_versions(kind: String) -> AppResult<WeaoVersions> {
    weao::get_versions(&kind).await
}

#[tauri::command]
pub async fn weao_exploits() -> AppResult<Vec<WeaoExploit>> {
    weao::get_exploits().await
}

#[tauri::command]
pub fn get_logs(app: AppHandle) -> Vec<LogEntry> {
    logs::list(&app)
}

#[tauri::command]
pub fn clear_logs(app: AppHandle) {
    logs::clear(&app);
}

#[tauri::command]
pub async fn test_webhook(url: String, app: AppHandle) -> AppResult<()> {
    logs::send_webhook(
        &url,
        "Webhook Connected",
        "Discord notifications are active for **Altis**.",
        0x4ADE80,
        vec![("Status", "OK".to_string(), true)],
        None,
    )
    .await?;
    logs::push(&app, "info", "webhook", "Sent Discord webhook test message");
    Ok(())
}

