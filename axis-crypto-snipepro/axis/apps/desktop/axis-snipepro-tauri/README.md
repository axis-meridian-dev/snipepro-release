# Axis Crypto SnipePro Desktop (Linux)

This app is a Tauri + React shell around the Axis Rust engine. These steps describe how to build and install it on Linux.

## 1. Prerequisites

On Ubuntu/Debian, install system libraries required by Tauri:

```bash
sudo apt update
sudo apt install \
  libgtk-3-dev \
  libwebkit2gtk-4.0-dev \
  libjavascriptcoregtk-4.0-dev \
  libsoup2.4-dev \
  librsvg2-dev
```

Toolchains:

- Rust (pinned by `rust-toolchain.toml`, install via `rustup`).
- Node.js 20.x + pnpm (the repo includes `.nvmrc` and `packageManager` hints).
- `@tauri-apps/cli` (installed via the workspace devDependencies).

## 2. Install dependencies

From the repository root:

```bash
cd axis-crypto-snipepro
pnpm -w install
```

## 3. Run in development

This launches Vite + Tauri with hot reload:

```bash
pnpm --filter @axis/desktop run tauri:dev
```

The engine, bots panel, and wallet/settings views are available in a single window.

## 4. Build release bundles

To create installable artifacts:

```bash
cd axis-crypto-snipepro
pnpm --filter @axis/desktop run tauri:build
```

Release bundles are written under:

- `axis/apps/desktop/axis-snipepro-tauri/src-tauri/target/release/bundle/`

You will typically see:                                                                                                                                                                                                                                                                                                                                                                             

- `.AppImage` and/or `.deb` for Linux.

## 5. Install and run

On Linux:

- **AppImage**: `chmod +x Axis-Crypto-SnipePro*.AppImage && ./Axis-Crypto-SnipePro*.AppImage`
- **.deb**: `sudo dpkg -i Axis-Crypto-SnipePro_*.deb` then launch from your desktop menu or `axis-snipepro-tauri` in a terminal.

Before enabling live trading, configure your RPC URLs and keys in your local env file; the desktop app reads them via Tauri commands and does not ship secrets inside the UI bundle.

