#![deny(unsafe_code)]
//! Axis Engine - core trading logic for Crypto SnipePro.

pub mod api;
pub mod engine;

use api::dto::{
    BacktestRequest, BacktestResult, Balance, EngineConfig, MarketDataBatch, OrderRequest,
    OrderResponse, Signal,
};
use api::error::EngineError;
use engine::backtest::runner::Backtester;
use engine::orders::router::OrderRouter;
use engine::state::AccountState;
use engine::util::telemetry::{self, TelemetryLevel};
use serde_json::json;

#[derive(Debug)]
pub struct Engine {
    pub cfg: EngineConfig,
    order_router: OrderRouter,
    account: AccountState,
}

impl Engine {
    pub fn new(cfg: EngineConfig) -> Self {
        telemetry::emit(
            "engine",
            TelemetryLevel::Info,
            "engine_initialised",
            &[("symbol", json!(cfg.symbol))],
        );
        Self {
            order_router: OrderRouter::new(cfg.clone()),
            account: AccountState::new(cfg.clone()),
            cfg,
        }
    }

    pub fn update_market_data(
        &mut self,
        feed: MarketDataBatch,
    ) -> Result<Vec<Signal>, EngineError> {
        telemetry::emit(
            "engine",
            TelemetryLevel::Debug,
            "market_data_batch",
            &[("candle_count", json!(feed.candles.len()))],
        );
        let signals = self
            .order_router
            .indicator_engine_mut()
            .process_batch(&self.cfg, &feed)?;
        self.account.ingest_signals(&signals);
        self.account.update_market_feed(&feed);
        Ok(signals)
    }

    pub fn place_order(&mut self, req: OrderRequest) -> Result<OrderResponse, EngineError> {
        let response = self.order_router.route(&self.cfg, &mut self.account, req)?;
        Ok(response)
    }

    pub fn balances(&self) -> Vec<Balance> {
        self.account.balances()
    }

    pub fn positions(&self) -> Vec<api::dto::Position> {
        self.account.positions()
    }

    pub fn backtest(&self, req: BacktestRequest) -> Result<BacktestResult, EngineError> {
        backtest(req)
    }
}

pub fn backtest(req: BacktestRequest) -> Result<BacktestResult, EngineError> {
    let mut bt = Backtester::new(req);
    bt.run()
}
