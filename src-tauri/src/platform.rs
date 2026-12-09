use serde::Serialize;

use crate::error::{AppError, AppResult};

pub fn open_uri(uri: &str) -> AppResult<()> {
    use std::process::Command;

    #[cfg(target_os = "windows")]
    {
        Command::new("cmd")
            .args(["/C", "start", "", uri])
            .spawn()
            .map_err(|e| AppError::msg(format!("failed to launch Roblox: {e}")))?;
    }
    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(uri)
            .spawn()
            .map_err(|e| AppError::msg(format!("failed to launch Roblox: {e}")))?;
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        Command::new("xdg-open")
            .arg(uri)
            .spawn()
            .map_err(|e| AppError::msg(format!("failed to launch Roblox: {e}")))?;
    }
    Ok(())
}

// Raw HANDLE is boxed as `isize` to keep `AppState` Send + Sync.
#[cfg(windows)]
pub fn set_multi_instance(enable: bool, handle: &mut Option<isize>) {
    use windows::core::HSTRING;
    use windows::Win32::Foundation::{CloseHandle, BOOL, HANDLE};
    use windows::Win32::System::Threading::CreateMutexW;

    if enable {
        if handle.is_none() {
            unsafe {
                if let Ok(h) =
                    CreateMutexW(None, BOOL::from(true), &HSTRING::from("ROBLOX_singletonMutex"))
                {
                    *handle = Some(h.0 as isize);
                }
            }
        }
    } else if let Some(h) = handle.take() {
        unsafe {
            let _ = CloseHandle(HANDLE(h as *mut core::ffi::c_void));
        }
    }
}

#[cfg(not(windows))]
pub fn set_multi_instance(_enable: bool, _handle: &mut Option<isize>) {}

// Matches `-b <tracker>` on client command lines so only that account's client is terminated.
pub fn close_instances_for_tracker(tracker: &str) {
    use sysinfo::{ProcessesToUpdate, System};

    if tracker.is_empty() {
        return;
    }

    let mut sys = System::new();
    sys.refresh_processes(ProcessesToUpdate::All, true);

    let needle = format!("-b {tracker}");
    for process in sys.processes().values() {
        if !is_roblox(process) {
            continue;
        }
        let cmd = process
            .cmd()
            .iter()
            .map(|s| s.to_string_lossy())
            .collect::<Vec<_>>()
            .join(" ");
        if cmd.contains(&needle) {
            process.kill();
        }
    }
}

fn is_roblox(process: &sysinfo::Process) -> bool {
    let name = process.name().to_string_lossy().to_ascii_lowercase();
    name.contains("robloxplayerbeta") || name.contains("windows10universal")
}

pub fn close_low_memory(min_mb: u64) -> usize {
    use sysinfo::{ProcessesToUpdate, System};

    let mut sys = System::new();
    sys.refresh_processes(ProcessesToUpdate::All, true);

    let min_bytes = min_mb.saturating_mul(1024 * 1024);
    let mut killed = 0;
    for process in sys.processes().values() {
        if is_roblox(process) && process.memory() > 0 && process.memory() < min_bytes {
            if process.kill() {
                killed += 1;
            }
        }
    }
    killed
}

#[derive(Debug, Clone, Serialize)]
pub struct ActiveClient {
    pub pid: u32,
    pub name: String,
    pub memory_kb: u64,
    pub memory_mb: u64,
    pub cpu_percent: f32,
    pub user_id: Option<i64>,
    pub username: Option<String>,
    pub window_title: String,
}

pub fn list_active_clients(
    sys: &mut sysinfo::System,
    accounts: &[(i64, String, String)],
) -> Vec<ActiveClient> {
    use std::collections::HashMap;
    use sysinfo::ProcessesToUpdate;

    sys.refresh_processes(ProcessesToUpdate::All, true);
    let titles: HashMap<u32, String> = collect_window_titles();

    let mut out = Vec::new();
    for (pid, process) in sys.processes() {
        if !is_roblox(process) {
            continue;
        }
        let pid_u32 = pid.as_u32();
        let cmd = process
            .cmd()
            .iter()
            .map(|s| s.to_string_lossy())
            .collect::<Vec<_>>()
            .join(" ");

        let matched = accounts.iter().find(|(_, _, tracker)| {
            !tracker.is_empty() && cmd.contains(&format!("-b {tracker}"))
        });

        let bytes = process.memory();
        out.push(ActiveClient {
            pid: pid_u32,
            name: process.name().to_string_lossy().to_string(),
            memory_kb: bytes / 1024,
            memory_mb: bytes / (1024 * 1024),
            cpu_percent: (process.cpu_usage() * 10.0).round() / 10.0,
            user_id: matched.map(|m| m.0),
            username: matched.map(|m| m.1.clone()),
            window_title: titles.get(&pid_u32).cloned().unwrap_or_default(),
        });
    }
    out.sort_by_key(|c| c.pid);
    out
}

pub fn kill_pid(pid: u32) -> bool {
    use sysinfo::{Pid, ProcessesToUpdate, System};

    let mut sys = System::new();
    sys.refresh_processes(ProcessesToUpdate::All, true);
    if let Some(proc) = sys.process(Pid::from_u32(pid)) {
        return proc.kill();
    }
    false
}

pub fn close_by_title(needle: &str) -> usize {
    let q = needle.trim().to_ascii_lowercase();
    if q.is_empty() {
        return 0;
    }
    let titles = collect_window_titles();
    let mut sys = sysinfo::System::new();
    sys.refresh_processes(sysinfo::ProcessesToUpdate::All, true);

    let mut killed = 0;
    for (pid, process) in sys.processes() {
        if !is_roblox(process) {
            continue;
        }
        if let Some(title) = titles.get(&pid.as_u32()) {
            if title.to_ascii_lowercase().contains(&q) && process.kill() {
                killed += 1;
            }
        }
    }
    killed
}

#[cfg(windows)]
fn collect_window_titles() -> std::collections::HashMap<u32, String> {
    use std::collections::HashMap;
    use windows::Win32::Foundation::{BOOL, HWND, LPARAM};
    use windows::Win32::UI::WindowsAndMessaging::{
        EnumWindows, GetWindowTextW, GetWindowThreadProcessId, IsWindowVisible,
    };

    unsafe extern "system" fn cb(hwnd: HWND, lparam: LPARAM) -> BOOL {
        if !IsWindowVisible(hwnd).as_bool() {
            return BOOL(1);
        }
        let mut pid: u32 = 0;
        GetWindowThreadProcessId(hwnd, Some(&mut pid));
        if pid == 0 {
            return BOOL(1);
        }
        let mut buf = [0u16; 256];
        let len = GetWindowTextW(hwnd, &mut buf);
        if len > 0 {
            let title = String::from_utf16_lossy(&buf[..len as usize]);
            let map = &mut *(lparam.0 as *mut HashMap<u32, String>);
            map.entry(pid).or_insert(title);
        }
        BOOL(1)
    }

    let mut map: HashMap<u32, String> = HashMap::new();
    unsafe {
        let _ = EnumWindows(Some(cb), LPARAM(&mut map as *mut _ as isize));
    }
    map
}

#[cfg(not(windows))]
fn collect_window_titles() -> std::collections::HashMap<u32, String> {
    std::collections::HashMap::new()
}

#[cfg(windows)]
pub fn arrange_windows(action: &str) -> AppResult<usize> {
    use std::collections::HashSet;
    use sysinfo::{ProcessesToUpdate, System};
    use windows::Win32::Foundation::{BOOL, HWND, LPARAM};
    use windows::Win32::UI::WindowsAndMessaging::{
        EnumWindows, GetSystemMetrics, GetWindowTextW, GetWindowThreadProcessId,
        IsWindowVisible, MoveWindow, ShowWindow, SM_CXSCREEN, SM_CYSCREEN, SW_MINIMIZE,
        SW_RESTORE,
    };

    let mut sys = System::new();
    sys.refresh_processes(ProcessesToUpdate::All, true);
    let roblox_pids: HashSet<u32> = sys
        .processes()
        .iter()
        .filter(|(_, p)| is_roblox(p))
        .map(|(pid, _)| pid.as_u32())
        .collect();

    if roblox_pids.is_empty() {
        return Ok(0);
    }

    struct CollectCtx<'a> {
        pids: &'a HashSet<u32>,
        hwnds: Vec<HWND>,
    }

    unsafe extern "system" fn cb(hwnd: HWND, lparam: LPARAM) -> BOOL {
        if !IsWindowVisible(hwnd).as_bool() {
            return BOOL(1);
        }
        let mut pid: u32 = 0;
        GetWindowThreadProcessId(hwnd, Some(&mut pid));
        let ctx = &mut *(lparam.0 as *mut CollectCtx);
        if ctx.pids.contains(&pid) {
            let mut buf = [0u16; 64];
            if GetWindowTextW(hwnd, &mut buf) > 0 {
                ctx.hwnds.push(hwnd);
            }
        }
        BOOL(1)
    }

    let mut ctx = CollectCtx {
        pids: &roblox_pids,
        hwnds: Vec::new(),
    };
    unsafe {
        let _ = EnumWindows(Some(cb), LPARAM(&mut ctx as *mut _ as isize));
    }

    let count = ctx.hwnds.len();
    if count == 0 {
        return Ok(0);
    }

    unsafe {
        let screen_w = GetSystemMetrics(SM_CXSCREEN).max(800);
        let screen_h = (GetSystemMetrics(SM_CYSCREEN) - 48).max(600);

        match action {
            "minimize_all" => {
                for hwnd in &ctx.hwnds {
                    let _ = ShowWindow(*hwnd, SW_MINIMIZE);
                }
            }
            "cascade" => {
                let win_w = ((screen_w as f32) * 0.65) as i32;
                let win_h = ((screen_h as f32) * 0.65) as i32;
                for (i, hwnd) in ctx.hwnds.iter().enumerate() {
                    let _ = ShowWindow(*hwnd, SW_RESTORE);
                    let offset = (i as i32 % 8) * 32;
                    let _ = MoveWindow(*hwnd, 40 + offset, 40 + offset, win_w, win_h, true);
                }
            }
            "tile" => {
                let cols = (count as f32).sqrt().ceil() as i32;
                let rows = ((count as f32) / (cols as f32)).ceil() as i32;
                let cell_w = screen_w / cols.max(1);
                let cell_h = screen_h / rows.max(1);
                for (i, hwnd) in ctx.hwnds.iter().enumerate() {
                    let _ = ShowWindow(*hwnd, SW_RESTORE);
                    let col = (i as i32) % cols;
                    let row = (i as i32) / cols;
                    let _ = MoveWindow(
                        *hwnd,
                        col * cell_w,
                        row * cell_h,
                        cell_w,
                        cell_h,
                        true,
                    );
                }
            }
            _ => return Err(AppError::msg("unknown window layout action")),
        }
    }

    Ok(count)
}

#[cfg(not(windows))]
pub fn arrange_windows(_action: &str) -> AppResult<usize> {
    Err(AppError::msg("window layout control is only supported on Windows"))
}
