# Repository Guidelines

## Project Structure & Module Organization
- `axis-crypto-snipepro/` – canonical Rust-engine monorepo: `axis/` (engine + apps) and nested `axis-coin/` for token tooling.
- Root `axis-coin/` – standalone workspace for SPL token CLI, SDKs, and docs; use when working only on AXIS token flows.
- `legacy-crypto-snipepro/` – historical Electron/Python stack; treat as read-only reference for behavior, not a place for new features.
- Ignore `*.zip` archives; they are frozen release bundles.

## Build, Test, and Development Commands
- Engine/apps: `cd axis-crypto-snipepro && make setup && make test` to bootstrap and run Rust/Node/Python/Flutter tests.
- Token tooling: `cd axis-coin && make install && make test` for pnpm-based packages.
- Use `make lint` and `make fmt` in the relevant directory before pushing.

## Coding Style & Naming Conventions
- Match existing files; avoid large, unrelated reformatting. Prefer 2-space indent in TS/JS and 4-space in Rust/Python.
- Use toolchain formatters: `cargo fmt`, `pnpm -w exec prettier`, `ruff format`, `dart format`.
- Choose descriptive names (`engine_*`, `token_*`, `subscription_*`) and keep modules small and cohesive.

## Testing Guidelines
- Rust: `cargo test --workspace`; Node: `pnpm -w test` or package-level `pnpm test`; Python: `pytest`; Flutter: `flutter test`.
- Add or update tests next to the code you touch (Vitest in `packages/*`, pytest under `tests/`).
- Aim for high coverage on new logic, using deterministic fixtures where possible.

## Commit & Pull Request Guidelines
- Prefer conventional commits (`feat:`, `fix:`, `docs:`, `chore:`); keep each commit focused.
- PRs should describe scope, link issues, list commands run (tests, lint), and attach screenshots/logs for user-facing changes.

## Security & Configuration
- Never commit secrets; use `.env` templates and follow `SECURITY.md` for key handling and incident process.
- For work inside `axis-crypto-snipepro/`, also follow `axis-crypto-snipepro/AGENTS.md` and `RUNBOOK.md`, which define canonical workflows and toolchain versions.

