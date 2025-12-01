# Axis Coin Operational Runbook

This runbook maintains the standard operating procedures for minting, governing, and supporting the AXIS token. Use it alongside package-level READMEs when coordinating releases.

> CLI entrypoints live in `packages/token-cli`. Human-friendly wrappers live in `packages/token-scripts` and emit JSON receipts into `receipts/` by default.

## Devnet Bootstrap

1. Install dependencies: `pnpm install` (run from repo root or this directory).
2. Generate operator keys with `pnpm --filter @axis/token-cli run dev -- init --env-file .env.devnet` until the release build lands.
3. Configure Solana for devnet (`solana config set --url devnet`) and request airdrops for operator wallets.
4. Create the mint via `axis-token mint-create` (dry-run first). Persist the JSON receipt under `receipts/devnet/`.
5. Push metadata (`axis-token metadata-set`) and distribute initial allocations with `mint-to`.

## Mainnet Promotion

1. Review the latest devnet receipts and confirm risk controls are satisfied.
2. Run `axis-token promote-mainnet --dry-run` to surface the checklist; obtain multisig approvals.
3. Execute `promote-mainnet` with `--mainnet-yes` once all confirmations are logged.
4. Rotate authorities to governed PDAs and archive receipts under `receipts/mainnet/`.

## Incident Response

1. Freeze affected accounts using `axis-token freeze <mint> --owner <wallet>`.
2. Generate a postmortem bundle (`./packages/token-scripts/collect-incident.ps1` once implemented) that gathers receipts, logs, and RPC context.
3. Coordinate authority changes or mint throttling via the staking/vesting programs under `packages/token-programs`.

## Maintenance Cadence

- `pnpm --filter @axis/token-cli lint` and `pnpm --filter @axis/token-cli test` must pass before publishing CLI updates.
- Anchor programs under `packages/token-programs` should run `anchor test` on devnet before merging feature branches.
- Documentation updates (`packages/token-docs`) must include regenerated search index and sidebar navigation.
- Keep `RUNBOOK.md` and `SECURITY.md` in sync whenever operational flows change.

## Reference Paths

- JSON receipts: `receipts/` (overridden via `AXIS_TOKEN_RECEIPT_PATH`).
- Environment templates: `packages/token-scripts/env/`.
- Keypair helpers: `packages/token-cli/src/utils/keypair.ts`.
- Governance programs: `packages/token-programs/axis_stake`, `packages/token-programs/axis_vest`.

Update this document whenever new scripts land or governance requirements evolve.
