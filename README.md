<div align="center">

<img src="assets/banner.png" alt="Altis — Multi-account manager and launcher for Roblox" width="100%" />

<br />

**Fast, local, and encrypted multi-account manager for Roblox on Windows.**

[![Latest Release](https://img.shields.io/github/v/release/navxorv/Altis?style=flat-square&color=0ea5e9)](https://github.com/navxorv/Altis/releases/latest)
[![Platform](https://img.shields.io/badge/platform-Windows%2010%2F11-1e293b?style=flat-square)](https://github.com/navxorv/Altis/releases/latest)
[![Installer](https://img.shields.io/badge/installer-3.39%20MB-1e293b?style=flat-square)](https://github.com/navxorv/Altis/releases/latest)
[![License](https://img.shields.io/github/license/navxorv/Altis?style=flat-square&color=1e293b)](LICENSE)

[**Download Latest Release**](https://github.com/navxorv/Altis/releases/latest) · [**Report an Issue**](https://github.com/navxorv/Altis/issues)

</div>

---

## Download & Install

1. Download **`Altis_1.0.0_x64-setup.exe`** (recommended) or **`Altis_1.0.0_x64_en-US.msi`** from the [**Releases**](https://github.com/navxorv/Altis/releases/latest) page.
2. Run the installer.

> **Windows SmartScreen Warning:** Because Altis is an independent open-source project without a paid signing certificate, Windows will show *"Windows protected your PC"* on first run. Click **More info** → **Run anyway**. Every release binary is built directly from this repository via GitHub Actions and includes a SHA-256 checksum for verification.

---

## Why Altis

### Effortless Account Switching
- **6-Digit Quick Log In:** Add accounts using Roblox's official device code—no password typing and no captcha loops.
- **Collision-Free Browser Login:** Isolated incognito login windows automatically capture sessions without overwriting existing accounts.
- **Smart Bulk Import:** Paste single cookies, multi-line lists, or `user:pass:cookie` formats with instant validation.
- **Isolated Account Browsers:** Open `roblox.com/home` per account in its own dedicated profile for web events or settings.

### Multi-Instance Launching
- **True Multi-Client:** Launch multiple Roblox instances simultaneously with configurable batch delays and automatic cleanup of old sessions.
- **In-App Game Picker:** Browse games inside Altis and populate `Place ID` in one click, or paste VIP/private server links directly.
- **Smart Server Joining:** Join a specific `Job ID`, or automatically shuffle accounts into random or lowest-population servers.
- **Built-in Client Tweaks:** Unlock FPS and edit `ClientAppSettings.json` flags without external tools.

### Monitoring & Automation
- **Active Client & Window Manager:** Monitor PID, RAM, and CPU% per account, then organize windows instantly with **Tile**, **Cascade**, or **Minimize All**.
- **Account & Friend Utilities:** Bulk cookie/ban health checks, mass friend adding, incoming request manager, server browser, and outfit switcher.
- **Auto-Watcher & Alerts:** Automatically detect stuck/crashed clients, relaunch via Presence tracking, and send status updates to Discord webhooks.

<details>
<summary><strong>Advanced & Power-User Tools</strong></summary>

- **WEAO Tracker:** Live status monitor for executors (`Updated`, `Detected`, `sUNC%`, `UNC%`) and Roblox build hashes across platforms.
- **Deployment Downloader:** Fetch and package specific Roblox Client or Studio versions directly from `setup.rbxcdn.com`.
- **Nexus Control Proxy:** Local WebSocket server with a live console to dispatch `execute`, `teleport`, and batch commands to active clients.
- **Local HTTP API:** Integrates with external scripts via `127.0.0.1` (`/accounts`, `/launch`).

</details>

---

## Security & Privacy

- **100% Local & Encrypted:** Your accounts are stored locally in `accounts.dat`, encrypted using **Argon2** key derivation and **XChaCha20-Poly1305**, with optional master password protection.
- **Backend Cookie Isolation:** `.ROBLOSECURITY` tokens stay strictly inside the Rust backend and are never exposed to the UI layer.
- **Zero Telemetry:** Altis communicates directly with Roblox (and optional services you explicitly trigger, such as Discord webhooks or WEAO). No third-party tracking servers.

---

## Building from Source

<details>
<summary>Show build instructions (Node.js & Rust required)</summary>

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+)
- [Rust](https://www.rust-lang.org/tools/install) (stable toolchain)
- [Tauri v2 Prerequisites](https://v2.tauri.app/start/prerequisites/) (WebView2 & C++ Build Tools on Windows)

### Commands
```bash
git clone https://github.com/navxorv/Altis.git
cd Altis
npm install

# Run in development mode
npm run tauri dev

# Build Windows installers (.exe & .msi)
npm run tauri build
```

</details>

---

## Disclaimer

Altis is an independent third-party utility and is not affiliated with, endorsed, or sponsored by Roblox Corporation. Use at your own discretion.

## License

[MIT License](LICENSE) — Copyright © 2026 [XorvaSpazz](https://github.com/navxorv).
