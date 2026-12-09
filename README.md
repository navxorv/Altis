# Altis

A lightweight, encrypted multi-account manager and launcher for Roblox built with **Rust**, **Tauri v2**, and **React**.

## Features

### Authentication & Session Isolation
- **6-Digit Quick Log In:** Pair accounts via Roblox's device code flow without typing passwords or triggering captchas.
- **Incognito WebView Login:** Captures `.ROBLOSECURITY` cookies inside an isolated incognito window so multi-account logins never collide.
- **Smart Bulk Importer:** Paste single cookies, multi-line lists, or raw `user:pass:cookie` / header strings with automatic extraction and validation.
- **Isolated Account Browsers:** Dedicated WebView profile per account with auto-injected sessions for browsing `roblox.com/home` or claiming web events.

### Multi-Instance Launching
- **In-WebView Game Picker:** Replaces the web *Play* button with **Pick this game** to populate `Place ID` directly, plus automatic `roblox-player:` URI capture.
- **Multi-Client Pipeline:** Built-in `ROBLOX_singletonMutex` handling, batch launch delays, and per-account previous-instance termination.
- **Smart Server Joining:** Join specific `Job ID`s, shuffle into random or lowest-population servers, or paste VIP/private server links directly into the `Place ID` field.
- **Client Tweaks:** Integrated `ClientAppSettings.json` editor for FPS unlocking and client flags.

### Security & Architecture
- **Encrypted Vault:** Local account storage (`accounts.dat`) secured with **Argon2** key derivation and **XChaCha20-Poly1305** AEAD encryption, with optional master password protection.
- **Backend Cookie Isolation:** Sensitive tokens and credentials remain strictly inside the Rust backend and are never exposed to the frontend UI layer.
- **Fast Native UI:** Dark interface featuring a `Ctrl+K` command palette, numbered groups, drag-to-reorder, account notes, and custom themes.

### Client Monitor & Utilities
- **Active Clients & Window Manager:** Track running Roblox processes (PID, RAM, CPU%, matched account) and arrange windows with **Tile**, **Cascade**, or **Minimize All**.
- **Account & Friend Tools:** Bulk cookie health/ban checker, mass friend adder, incoming request manager, and quick account settings (display name, privacy, password, email, Quick Log In authorization).
- **Game & Avatar Utilities:** Server browser (player count, ping, FPS), outfit browser/equipper, and user server follower.
- **Automation & Local API:** Auto-watcher for stuck/crashed clients, Presence-based auto-relaunch with cooldowns, Discord webhook notifications, and a local `127.0.0.1` HTTP API (`/accounts`, `/launch`).

### Extra Tools
- **WEAO Tracker:** Live status monitor for executors (`Updated`, `Detected`, `sUNC%`, `UNC%`) and Roblox client build hashes across platforms.
- **Deployment Downloader:** Fetch and package specific Roblox client or Studio builds directly from `setup.rbxcdn.com`.
- **Nexus Control Proxy:** Local WebSocket server with a live console for dispatching `execute`, `teleport`, and batch commands across active clients.

## Tech Stack
- **Backend:** Rust, Tauri v2, Tokio, Reqwest, Argon2, ChaCha20Poly1305
- **Frontend:** React, TypeScript, Tailwind CSS

## Building from Source

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+)
- [Rust](https://www.rust-lang.org/tools/install) (stable toolchain)
- [Tauri v2 Prerequisites](https://v2.tauri.app/start/prerequisites/) (WebView2 & C++ Build Tools on Windows)

### Setup
```bash
git clone https://github.com/navxorv/Altis.git
cd Altis
npm install
```

### Development & Build
```bash
# Run in development mode
npm run tauri dev

# Build production executable
npm run tauri build
```

## Disclaimer
Altis is an independent third-party utility and is not affiliated with, endorsed, or sponsored by Roblox Corporation. Use at your own discretion.

## License
Copyright © 2026 [XorvaSpazz](https://github.com/navxorv). All rights reserved.
