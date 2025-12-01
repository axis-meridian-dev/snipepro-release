# Axis Engine

Axis Engine encapsulates the deterministic trading logic shared across the Crypto SnipePro platform. It provides:

- High-precision indicator calculators (SMA/EMA/RSI/MACD/VWAP/ATR/momentum/volume)
- Configurable risk controls (position sizing, loss caps, slippage limits, flag halts)
- Order simulation with stop/limit handling and slippage controls
- Data adapters for CSV/Parquet/in-memory feeds
- Deterministic backtest runner with portfolio metrics and optional exports

## Crate Layout

`
axis-engine/
├── src/
│   ├── api/            # serde DTOs shared across bindings
│   ├── engine/
│   │   ├── indicators/ # indicator calculators + signal engine
│   │   ├── orders/     # order router, validation, book simulator
│   │   ├── risk/       # risk manager and enforcement
│   │   ├── data/       # market data loaders
│   │   └── backtest/   # deterministic backtester + metrics
│   └── lib.rs          # Engine facade
├── tests/              # integration, property, and unit tests
└── README.md
`

## Quick Start

`bash
# format + lint
cargo fmt --all
cargo clippy --all-targets --all-features

# run unit + property tests
cargo test -p axis-engine
`

### Running a Backtest

`bash
cargo run -p axis-cli -- backtest \
  --config ./configs/basic.json \
  --data ./data/sample_candles.csv
`

The CLI command feeds the engine with a JSON EngineConfig and a CSV candle file that matches the DTO schema (	s,open,high,low,close,volume).

## Telemetry

Enable structured JSON telemetry by compiling with the 	elemetry_json feature:

`bash
cargo test -p axis-engine --features telemetry_json
`

## Public API Surface (Pinned)

Bindings (Node, Flutter, Python) may rely on:

- Types under `axis_engine::api::dto` – including `EngineConfig`, `IndicatorConfig`, `RiskConfig`, `MarketDataRequest`, `BacktestRequest`, `BacktestResult`, `OrderRequest`, `OrderResponse`, `Signal`, `OrderSide`, and related DTOs. Field names and JSON shapes are pinned by tests in `tests/api_schema.rs`.
- Error type `axis_engine::api::error::EngineError` – variants are pinned by tests and should not be changed without a major version bump.
- Engine facade in `axis_engine`:
  - Struct `Engine` with methods `new`, `update_market_data`, `place_order`, `balances`, `positions`, and `backtest`.
  - Free function `backtest` mirroring the engine method.

Any breaking change to this surface should be accompanied by a version bump and coordinated updates in all bindings.

## License

MIT
