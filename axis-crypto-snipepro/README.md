# Axis Crypto SnipePro Monorepo

This directory hosts the *new* Rust-engine-based stack. Anything under `legacy-crypto-snipepro/` contains the previous Electron/Python tooling and can be ignored for current development.

```
axis-crypto-snipepro/
  axis/                 # core workspace (Rust engine, bindings, apps, scripts)
  packages/             # shared repo-level configs (toolchain pins, runbook, etc.)
```

Token minting and governance tooling now live in the sibling `axis-coin/` workspace. Use that directory for SPL Token operations, SDKs, and docs.

Key components:

- **Engine (`axis/crates/axis-engine`)** – trading logic in Rust with DTOs consumed by all bindings.
- **Bindings** – napi (`axis-engine-node`), flutter_rust_bridge (`axis-engine-frb`), and pyo3 (`axis-engine-python`).
- **Desktop app** – Tauri/React shell (`axis/apps/desktop/axis-snipepro-tauri`) talking to the engine.
- **Mobile app** – Flutter shell (`axis/apps/mobile/axis-snipepro-flutter`) via FRB.
- **Token tooling** – see `axis-coin/packages` for mint scripts, CLI, and docs.
- **SDKs** – TypeScript and Python client libraries now live in `axis-coin/packages/token-sdk-*`.

Use the top-level `Makefile`/`make.ps1` for common workflows. See `RUNBOOK.md` for detailed commands.

```bash
make setup        # install pnpm, cargo deps, flutter, python
make lint         # run all linters
make test         # run Rust/Node/Python/Flutter tests
make release      # build engine, bindings, Tauri bundle, Flutter apk
```

`rust-toolchain.toml`, `.nvmrc`, `.python-version`, and `.fvm/` pin the toolchains; update them here when versions change.

See `axis/README.md` for backtest examples.
