# Axis Coin Workspace

Axis Coin tooling lives here. This workspace contains the Solana token mint, automation scripts, SDKs, and documentation that power the AXIS token across devnet and mainnet environments.

> The trading applications remain in `axis-crypto-snipepro/`. Use this directory when you are minting, governing, or integrating the token itself.

## Layout

- `packages/token-cli/` - TypeScript CLI for SPL Token-2022 mint administration with JSON receipts.
- `packages/token-scripts/` - PowerShell/Bash wrappers that orchestrate common flows with safety prompts.
- `packages/token-programs/` - Anchor programs for staking, vesting, and treasury automation.
- `packages/token-sdk-ts/` - TypeScript SDK consumed by web/desktop services and CI.
- `packages/token-sdk-py/` - Python SDK for governance automation, back-office integrations, and tests.
- `packages/token-indexer/` - Solana indexer/cron jobs (placeholder until implemented).
- `packages/token-docs/` - Technical documentation site for operators and auditors.

Future deliverables (e.g. governance dashboards) can live alongside these packages as the token stack matures.

## Getting Started

    pnpm install        # install dependencies for every package
    pnpm lint           # run lint tasks where defined
    pnpm test           # execute package tests (CLI, SDKs, programs)
    pnpm build          # build distributable artifacts (CLIs, docs, anchors)

Common workflows are wrapped in `Makefile` / `make.ps1`. See `RUNBOOK.md` for end-to-end operational guidance covering devnet bootstrap, promotion, and incident response.
