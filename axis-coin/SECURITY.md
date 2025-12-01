# Security Overview

Axis Coin is designed with a defense-in-depth model that separates operational duties across multisig authorities, guarded scripts, and auditable on-chain programs.

## Contact

- Responsible disclosure: security@axis-coin.dev (PGP key TBD)
- Emergency revocation: follow the incident rollback guidance in `RUNBOOK.md` and coordinate through the governance multisig.

## Threat Model (Draft)

- **Key compromise:** Minimize by using hardware wallets for multisig signers and enforcing least privilege in scripts.
- **Program vulnerabilities:** Anchor-based programs ship with unit and integration tests plus `cargo clippy`/`cargo audit` gates.
- **Configuration drift:** Receipts are written to `receipts/` (configurable via `AXIS_TOKEN_RECEIPT_PATH`) so every action is traceable across environments.
- **Mainnet promotion:** Requires explicit typed confirmations and review of a pre-flight checklist to avoid accidental execution.

A full threat model, change management workflow, and security checklist will be completed as the implementation matures.
