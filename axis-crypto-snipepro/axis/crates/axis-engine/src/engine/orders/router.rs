use crate::api::dto::{EngineConfig, OrderRequest, OrderResponse};
use crate::api::error::EngineError;
use crate::engine::indicators::engine::IndicatorEngine;
use crate::engine::orders::book::OrderBook;
use crate::engine::orders::validation;
use crate::engine::risk::RiskManager;
use crate::engine::state::AccountState;
use crate::engine::util::telemetry::{self, TelemetryLevel};
use serde_json::json;

#[derive(Debug)]
pub struct OrderRouter {
    book: OrderBook,
    indicator_engine: IndicatorEngine,
    risk: RiskManager,
}

impl OrderRouter {
    pub fn new(cfg: EngineConfig) -> Self {
        Self {
            book: OrderBook::new(cfg.clone()),
            indicator_engine: IndicatorEngine::new(),
            risk: RiskManager::new(cfg),
        }
    }

    pub fn indicator_engine_mut(&mut self) -> &mut IndicatorEngine {
        &mut self.indicator_engine
    }

    pub fn route(
        &mut self,
        cfg: &EngineConfig,
        account: &mut AccountState,
        req: OrderRequest,
    ) -> Result<OrderResponse, EngineError> {
        validation::validate_order(cfg, &req, account.last_price())?;
        self.risk.check_order(account, &req)?;
        self.risk.validate(account.account_value())?;
        let response = self.book.execute(cfg, account, req)?;
        telemetry::emit(
            "order_router",
            TelemetryLevel::Info,
            "order_routed",
            &[("status", json!(format!("{:?}", response.status)))],
        );
        Ok(response)
    }
}
