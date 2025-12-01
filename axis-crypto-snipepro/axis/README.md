# Axis Workspace

This workspace hosts the Axis engine, bindings, and applications.

## Engine Backtest Example

The `axis-cli` crate wraps the engine and runs deterministic backtests from a JSON config and CSV candle file.

Example:

```bash
cargo run -p axis-cli -- backtest \
  --config axis/configs/basic.json \
  --data axis/crates/axis-engine/tests/fixtures/sample_candles.csv
```

See `axis/crates/axis-engine/README.md` for engine internals and `axis/configs/basic.json` for a documented config schema.

