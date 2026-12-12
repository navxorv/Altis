mod commands;
mod crypto;
mod deploy;
mod error;
mod favorites;
mod fps;
mod launcher;
mod logs;
mod nexus;
mod platform;
mod recents;
mod roblox;
mod settings;
mod store;
mod watcher;
mod weao;
mod webapi;

use logs::LogManager;
use nexus::NexusManager;
use store::AppState;
use webapi::WebApiManager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(AppState::new())
        .manage(LogManager::new())
        .manage(NexusManager::new())
        .manage(WebApiManager::new())
        .setup(|app| {
            // Try loading with empty password; master-password stores stay locked until `unlock`.
            use tauri::Manager;
            let state = app.state::<AppState>();
            let loaded_settings = settings::load();
            if let Ok(accounts) = store::load_accounts("") {
                let mut guard = state.inner.lock().unwrap();
                guard.accounts = accounts;
                guard.loaded = true;
                if loaded_settings.multi_roblox {
                    platform::set_multi_instance(true, &mut guard.mutex_handle);
                }
                if loaded_settings.fps_unlock {
                    fps::apply(true, loaded_settings.fps_value);
                }
                if loaded_settings.web_api_enabled {
                    webapi::start(
                        app.handle().clone(),
                        app.state::<WebApiManager>().inner().clone(),
                        loaded_settings.web_api_port,
                    );
                }
                guard.settings = loaded_settings;
            }
            watcher::spawn(app.handle().clone());
            watcher::spawn_relauncher(app.handle().clone());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::unlock,
            commands::list_accounts,
            commands::add_account,
            commands::add_accounts_bulk,
            commands::open_bulk_login_window,
            commands::poll_bulk_login,
            commands::close_bulk_login_window,
            commands::open_login_window,
            commands::check_login,
            commands::close_login_window,
            commands::remove_account,
            commands::save_launch,
            commands::set_auto_relaunch,
            commands::reorder_accounts,
            commands::reveal_password,
            commands::set_account_password,
            commands::get_recents,
            commands::add_recent,
            commands::set_display_name,
            commands::set_follow_privacy,
            commands::change_password,
            commands::change_email,
            commands::quick_login,
            commands::update_account,
            commands::get_robux,
            commands::get_presences,
            commands::get_thumbnails,
            commands::get_game_info,
            commands::launch_game,
            commands::reveal_cookie,
            commands::set_password,
            commands::get_settings,
            commands::save_settings,
            commands::follow_user,
            commands::list_servers,
            commands::browse_games,
            commands::parse_vip_link,
            commands::get_universe_id,
            commands::get_universe_places,
            commands::list_outfits,
            commands::wear_outfit,
            commands::get_favorites,
            commands::add_favorite,
            commands::remove_favorite,
            commands::nexus_status,
            commands::nexus_start,
            commands::nexus_stop,
            commands::nexus_execute,
            commands::nexus_teleport,
            commands::nexus_command,
            commands::nexus_lua,
            commands::get_client_version,
            commands::download_deployment,
            commands::quick_login_create,
            commands::quick_login_poll,
            commands::open_account_browser,
            commands::open_game_picker,
            commands::check_accounts_health,
            commands::list_active_clients,
            commands::kill_client,
            commands::arrange_client_windows,
            commands::lookup_user,
            commands::mass_add_friend,
            commands::list_friend_requests,
            commands::accept_friend_request,
            commands::weao_versions,
            commands::weao_exploits,
            commands::get_logs,
            commands::clear_logs,
            commands::test_webhook,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
