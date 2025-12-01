#[path = "common/mod.rs"]
mod common;

use axis_engine::backtest;
use common::{sample_backtest_request, sample_config};
use rust_decimal::prelude::ToPrimitive;

#[test]
fn backtest_runs_on_fixture() {
    let request = sample_backtest_request();
    let result = backtest(request).expect("backtest should succeed");
    // Even if the configured strategy does not generate trades for the
    // sample fixture, we still expect a well-formed result.
    assert!(result.metrics.total_return.to_f64().unwrap().is_finite());
    assert_eq!(result.balances.len(), 2);
    assert!(!result.equity_curve.is_empty());
}

#[test]
fn engine_method_backtest_matches_free_function() {
    let config = sample_config();
    let engine = axis_engine::Engine::new(config.clone());
    let req = common::sample_backtest_request();
    let via_method = engine.backtest(req.clone()).unwrap();
    let via_free = axis_engine::backtest(req).unwrap();
    assert_eq!(via_method.metrics, via_free.metrics);
    assert_eq!(via_method.trades.len(), via_free.trades.len());
}
