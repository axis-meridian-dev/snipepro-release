# GitHub CI Pipelines

This directory documents the workflows defined under .github/workflows/.

| Workflow | Purpose | Key Commands | Artifacts |
| --- | --- | --- | --- |
| lint.yml | Lints Rust, Node, Python, Flutter code on Windows + Ubuntu | make lint / ./make.ps1 lint | — |
| test.yml | Runs the full test matrix on Windows + Ubuntu | make test / ./make.ps1 test | Default test logs |
| build-artifacts.yml | Produces release builds and uploads installers | make release | Tauri bundle, Flutter APK, engine crates |
| docs.yml | Validates docs build | pnpm --filter @axis/token-docs docs:build | Docs build output |

Caching strategy:
- Rust dependencies via Swatinem/rust-cache@v2.
- pnpm store restored with pnpm/action-setup@v3 cache support.
- Flutter SDK cached by subosito/flutter-action@v2.
- Python wheels cached from the runner-specific pip cache directory.

Update this note whenever workflows change.
