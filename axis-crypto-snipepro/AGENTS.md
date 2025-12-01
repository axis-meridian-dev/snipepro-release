# Axis v2 — Canonical Plan & Agent Instructions

This document is the persistent reference for all Codex sessions. Follow it unless the user explicitly overrides it.

---

## Legacy Folder Policy

- Treat `legacy-crypto-snipepro/` as **reference-only**. Use it as a template when porting flows, but implement new work inside the modern stack under `axis/`.
- When a prompt references legacy tech (Electron, Python GUI, etc.), automatically translate the intent to the new architecture:
  - Rust engine (`axis/crates/*`) as the single source of trading logic.
  - Desktop: Tauri + React shell.
  - Mobile: Flutter app calling the FRB bridge.
  - Web Admin: Next.js powered by the napi addon.
  - Token tooling: Node CLI / scripts / programs / SDKs now live in the sibling `axis-coin/packages/*` workspace.
- Do **not** modify or extend the legacy apps unless the request is explicitly about archival comparison.

---

## Canonical Monorepo Plan (Authoritative)


```
axis/
  Cargo.toml                 # workspace resolver="2"
  rust-toolchain.toml
  .nvmrc                     # Node LTS (20.x)
  .editorconfig  .gitattributes  .pre-commit-config.yaml
  Makefile    make.ps1       # lint/test/build/release/document
  crates/
    axis-engine/             # core engine
    axis-engine-node/        # napi-rs addon + npm/
    axis-engine-frb/         # flutter_rust_bridge glue
    axis-engine-python/      # optional pyo3 for tests/tooling
    axis-cli/                # local Rust CLI
  apps/
    desktop/axis-snipepro-tauri/
    mobile/axis-snipepro-flutter/
    web/axis-admin-next/
    web/axis-site/           # marketing/downloads
  infra/github/ci/           # lint/test/build/docs/packaging
  README.md  RUNBOOK.md  SECURITY.md

axis-coin/
  package.json  pnpm-workspace.yaml
  Makefile      make.ps1
  README.md     RUNBOOK.md     SECURITY.md
  packages/
    token-scripts/           # bash/PS admin with JSON receipts
    token-cli/               # Node CLI (zod-validated)
    token-programs/          # Anchor: axis_stake, axis_vest
    token-sdk-ts/            # TS SDK (wallet, Jupiter, stake/vest)
    token-sdk-py/            # Py SDK (parity/models/CLI)
    token-indexer/           # optional indexer/cron jobs
    token-docs/              # docs site
  receipts/                  # JSON audit trail (gitignored)
```



- One monorepo keeps DTOs and bindings in sync.
- `main` protected; `release/*` branches tag releases.
- Semver per package; release notes from conventional commits.

---

## Workspace Bootstrap Scripts

**PowerShell (Windows):**

```
# from repo root
mkdir axis -ea 0; mkdir axis/crates, axis/apps, axis/infra/github/ci -ea 0
mkdir axis-coin -ea 0; mkdir axis-coin/packages -ea 0
ni -ItemType File -Path .nvmrc -Force -Value "v20.15.0"
ni -ItemType File -Path rust-toolchain.toml -Force -Value @"
[toolchain]
channel = "1.83.0"
components = ["clippy","rustfmt"]
"@
# add skeleton dirs so CI stops complaining
mkdir axis/crates/axis-engine, axis/crates/axis-engine-node/npm, axis/crates/axis-engine-frb, axis/apps/desktop/axis-snipepro-tauri, axis/apps/mobile/axis-snipepro-flutter, axis/apps/web/axis-admin-next, axis/apps/web/axis-site -ea 0
mkdir axis-coin/packages/token-cli, axis-coin/packages/token-scripts, axis-coin/packages/token-programs, axis-coin/packages/token-sdk-ts, axis-coin/packages/token-sdk-py, axis-coin/packages/token-indexer, axis-coin/packages/token-docs -ea 0
```



**Shell (WSL/Linux/macOS):**

```
mkdir -p axis/{crates,apps,infra/github/ci}
mkdir -p axis-coin/packages
mkdir -p axis-coin/packages/{token-cli,token-scripts,token-programs,token-sdk-ts,token-sdk-py,token-indexer,token-docs}
echo "v20.15.0" > .nvmrc
cat > rust-toolchain.toml <<'EOF'
[toolchain]
channel = "1.83.0"
components = ["clippy","rustfmt"]
EOF
```



Run `make fmt && make lint && make test` as the health check after bootstrapping.

---

## Guardrails & Governance

- CI matrix: `windows-latest`, `ubuntu-latest` (add macOS for notarization later).
- No secrets in repo; `.env.dist` only. Token operations require typed confirmations for mainnet.
- Rust engine forbids `unsafe`; DTOs shared across Rust/TS/Dart/Py; deterministic fixtures for tests.

---

## Delivery Phases

1. **Phase A — Global foundations**: normalized repo, accurate RUNBOOK, CI green.
2. **Phase B — Engine + bindings**: Rust engine, napi addon, FRB bridge, pyo3 module, parity tests.
3. **Phase C — Token admin**: scripts + Node CLI with receipts, ≥95% argument coverage.
4. **Phase D — Anchor programs**: `axis_stake` and `axis_vest` with tests and docs.
5. **Phase E — SDKs & app wiring**: TS/Py SDK parity, apps calling engine + token flows, structured logs.
6. **Phase F — Website + subscriptions + docs + packaging**: marketing site, Stripe, docs, signed installers.
7. **Phase G — Observability/security/final QA**: Sentry/Crashlytics, status page, legal docs, matrix green.

---

## Required Services Checklist

- Domains/DNS (Cloudflare or Route53) for apex, status, api, docs.
- GitHub org with CODEOWNERS & protected branches.
- Stripe (products, tax, webhooks).
- Apple Developer, Google Play, Windows code-signing cert.
- Solana RPC provider (Helius/QuickNode/etc.) for devnet + mainnet.
- Wallet adapters (Phantom, Solflare) guidance.
- Sentry & Crashlytics; Uptime/status monitoring.
- Email provider (Postmark/SES); hosting (Vercel/Cloudflare Pages).

---

## Canonical Codex Prompt Pack (v2)

**Header for every new run:**

```
MODEL: GPT-5 Codex High
TEMPERATURE: 0.15
TOP_P: 1
MAX_TOKENS: auto
TOOLS: shell, git, node/pnpm, cargo/anchor, flutter, powershell/bash
POLICY: never commit secrets; require typed confirm for any mainnet action
ESCALATE: Anchor/FFI/packaging breakage → keep at High
```



### Prompt 0 — Global Foundations & Repository Normalization
- Normalize monorepo, lock toolchains, add Makefile/make.ps1, pre-commit, linters, CI jobs, RUNBOOK updates.
- Acceptance: `pnpm -w install && pnpm -w -r build`, `cargo test --workspace`, `flutter test` on Windows + Ubuntu.

### Prompt 1 — Rust Engine & Cross-Platform Bindings
- Implement engine modules, napi addon, FRB bridge, optional pyo3. Wire Tauri commands. Provide parity tests.

### Prompt 2 — Token Admin (SPL Token-2022)
- Ship scripts + Node CLI (mint-create, metadata-set, create-ata, mint-to, freeze/thaw, set-transfer-fee, set-authorities, promote-mainnet). Emit JSON receipts, safe `.env` edits, devnet defaults, high test coverage.

### Prompt 3 — Anchor Programs
- Implement `axis_stake` and `axis_vest`, secure PDAs, deterministic errors, validator tests, docs.

### Prompt 4 — SDKs & App Integrations
- TS/Py SDK parity, integrate Desktop/Web/Mobile with engine + token flows, headless tests, structured logs.

### Prompt 5 — Marketing Website, Subscriptions, Docs
- Build marketing/download hub, Stripe checkout → entitlement → unlock, publish docs, signed installers + checksums.

### Prompt 6 — Packaging & Store Prep
- Tauri MSI/NSIS + macOS DMG with signing/notarization, updater, Android AAB, iOS TestFlight/App Store, prebuilt Node addon.

### Prompt 7 — Observability, Security, Final QA
- Structured logs, Sentry/Crashlytics, status page, `.env.dist`, typed confirmations, multi-platform matrix, launch checklist.

---

## Operational Playbooks

**Day-1 Bootstrap**
1. Clone repo → run cleanup script → `pnpm -w install` → `make fmt && make lint && make test`.
2. Execute Prompt 0 → commit.
3. Execute Prompt 1 → commit, verify parity tests.
4. Execute Prompt 2 → run devnet mint flow, confirm receipt logs.

**Release Cut**
1. Bump versions, generate changelog.
2. Build artifacts (Tauri bundles, Node addon, FRB outputs).
3. Publish website, docs, installers, checksums.
4. Update status page and tag release.

---

## Chat Templates

- **"Axis — Canonical Planner"**: ask for prioritized task graph (7–14 days) with file paths and acceptance checks, highlight FFI/Anchor/packaging risks.
- **"Axis — Codex Runner"**: execute prompts sequentially, summarize diffs, logs, PR text, and risks after lint/tests.

---

## Weekly Status Signals

Track and report:

- Engine parity tests across bindings.
- Token CLI receipts coverage (≥95%).
- Anchor end-to-end stake/vest tests.
- Desktop/Web/Mobile smoke suites.
- Checkout → entitlement → unlock flow.
- Signed installer production.
- Observability integrations live.

---

---
## 2025-09-28 — Packaging Progress

- Added Windows Inno Setup script at `axis/apps/desktop/axis-snipepro-tauri/packaging/windows/installer.iss`.
- Build on Windows: `pnpm --filter @axis/desktop build`, then `pnpm --filter @axis/desktop run tauri:build`, then run `ISCC.exe axis/apps/desktop/axis-snipepro-tauri/packaging/windows/installer.iss`.
- Installer output: `axis/apps/desktop/axis-snipepro-tauri/src-tauri/target/release/bundle/inno/AxisCryptoSnipeProSetup.exe`.
- Desktop shortcut task is checked by default; shortcut name matches the product for double-click launching.
- Update `AppVersion` in the script whenever `package.json` or `tauri.conf.json` version changes.

**End of AGENTS.md** — this is the authoritative instruction set. Update it whenever governance changes.
## 2025-09-28 - Windows Installer Automation

- Added `scripts/build-windows-installer.ps1` to orchestrate the Tauri release build and Inno Setup compilation (auto-discovers `ISCC.exe` via `INNO_SETUP_COMPILER` or standard install paths).
- `Makefile` now includes a `windows-installer` target that shells to the PowerShell helper; it is a no-op on non-Windows hosts.
- `make.ps1` mirrors the new target via `./make.ps1 windows-installer` and prints an explicit progress banner.
- Visual Studio Build Tools (Desktop C++ workload + Windows 10/11 SDK) must be installed so `midl.exe` is available; the helper exits early otherwise.
- RUNBOOK packaging section documents the helper script, prerequisites, and output path (`axis/apps/desktop/axis-snipepro-tauri/src-tauri/target/release/bundle/inno/AxisCryptoSnipeProSetup.exe`).

## 2025-09-28 - Next Session Checklist

1. Install Visual Studio Build Tools (Desktop C++ workload + Windows 10/11 SDK) so `midl.exe` exists before attempting the Tauri release build.
2. Verify WebView2 SDK/`midl.exe` availability via `Get-Command midl.exe` in a fresh shell; if missing, rerun the Build Tools installer and include the Windows SDK + WebView2 components.
3. From repo root run `pnpm --filter @axis/desktop run tauri:build` to rebuild the desktop bundle (first run will recompile Rust).
4. After a successful bundle, execute `./scripts/build-windows-installer.ps1` (or `./make.ps1 windows-installer`) to generate `AxisCryptoSnipeProSetup.exe` under `axis/apps/desktop/axis-snipepro-tauri/src-tauri/target/release/bundle/inno/`.
5. Capture the resulting installer + terminal logs for packaging review; if Inno Setup fails, re-run with `-SkipTauriBuild` for faster iteration once the Rust build is green.
