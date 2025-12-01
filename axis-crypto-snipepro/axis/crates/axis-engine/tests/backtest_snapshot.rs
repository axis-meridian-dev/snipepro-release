#![cfg(feature = "golden")]
#[path = "common/mod.rs"]
mod common;

use axis_engine::backtest;
use insta::assert_json_snapshot;

#[test]
fn backtest_metrics_snapshot() {
    let req = common::sample_backtest_request();
    let result = backtest(req).expect("backtest should succeed");

    let snapshot = serde_json::json!({
        "metrics": result.metrics,
        "equity_curve_len": result.equity_curve.len(),
        "trades_len": result.trades.len(),
        "balances": result.balances,
    });

    assert_json_snapshot!("axis_usdc_backtest_v1", snapshot);
}
