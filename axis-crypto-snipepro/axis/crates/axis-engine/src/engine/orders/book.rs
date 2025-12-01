use rust_decimal::Decimal;

use crate::api::dto::{
    EngineConfig, Fill, OrderRequest, OrderResponse, OrderSide, OrderStatus, OrderType,
};
use crate::api::error::EngineError;
use crate::engine::state::AccountState;
use crate::engine::util::{
    decimal,
    telemetry::{self, TelemetryLevel},
};
use serde_json::json;

#[derive(Debug)]
pub struct OrderBook {
    symbol: String,
}

impl OrderBook {
    pub fn new(cfg: EngineConfig) -> Self {
        Self { symbol: cfg.symbol }
    }

    pub fn execute(
        &mut self,
        cfg: &EngineConfig,
        account: &mut AccountState,
        req: OrderRequest,
    ) -> Result<OrderResponse, EngineError> {
        let market_price = account.last_price();
        let mut effective_qty = req.qty;
        if req.reduce_only {
            match req.side {
                OrderSide::Sell => {
                    let available = account.base_position_qty();
                    if available <= Decimal::ZERO {
                        return Err(EngineError::OrderRejected(
                            "reduce-only sell with no position".into(),
                        ));
                    }
                    if effective_qty > available {
                        effective_qty = available;
                    }
                }
                OrderSide::Buy => {
                    return Err(EngineError::OrderRejected(
                        "reduce-only buy is unsupported for long-only engine".into(),
                    ));
                }
            }
        }

        if effective_qty <= Decimal::ZERO {
            return Err(EngineError::OrderRejected(
                "effective order quantity must be positive".into(),
            ));
        }

        let mut price = match req.order_type {
            OrderType::Market => market_price,
            OrderType::Limit => {
                let limit = req
                    .price
                    .ok_or_else(|| EngineError::OrderRejected("limit price missing".into()))?;
                if !self.can_fill_limit(req.side, limit, market_price) {
                    return Ok(self.reject_response(req, "limit price not crossed"));
                }
                limit
            }
            OrderType::Stop => {
                let stop = req
                    .stop_price
                    .ok_or_else(|| EngineError::OrderRejected("stop price missing".into()))?;
                if !self.is_stop_triggered(req.side, stop, market_price) {
                    return Ok(self.reject_response(req, "stop price not triggered"));
                }
                stop
            }
            OrderType::StopLimit => {
                let stop = req
                    .stop_price
                    .ok_or_else(|| EngineError::OrderRejected("stop price missing".into()))?;
                let limit = req
                    .price
                    .ok_or_else(|| EngineError::OrderRejected("limit price missing".into()))?;
                if !self.is_stop_triggered(req.side, stop, market_price) {
                    return Ok(self.reject_response(req, "stop price not triggered"));
                }
                if !self.can_fill_limit(req.side, limit, market_price) {
                    return Ok(self.reject_response(req, "stop-limit not reachable"));
                }
                limit
            }
        };

        let slippage_bps = req
            .slippage_bps
            .or(Some(cfg.risk.max_slippage_bps))
            .unwrap_or(0);
        if slippage_bps > 0 {
            let slip = decimal::percent(price, Decimal::from(slippage_bps as i64));
            price = match req.side {
                OrderSide::Buy => price + slip,
                OrderSide::Sell => price - slip,
            };
        }

        let fill_ts = account.last_timestamp();
        let fill = Fill {
            ts: fill_ts,
            qty: effective_qty,
            price,
            fee: Decimal::ZERO,
            liquidity: Default::default(),
        };
        account.apply_fill(&req, &fill);

        let notional = price * effective_qty;
        let cost = if matches!(req.side, OrderSide::Buy) {
            notional
        } else {
            -notional
        };

        let response = OrderResponse {
            client_order_id: req.client_order_id,
            status: OrderStatus::Filled,
            filled_qty: effective_qty,
            avg_price: price,
            cost,
            fills: vec![fill],
            created_ts: req.submitted_ts,
            updated_ts: fill_ts,
            error: None,
        };

        telemetry::emit(
            "order_book",
            TelemetryLevel::Debug,
            "order_executed",
            &[
                ("symbol", json!(self.symbol)),
                ("qty", json!(response.filled_qty)),
                ("price", json!(response.avg_price)),
            ],
        );

        Ok(response)
    }

    fn can_fill_limit(&self, side: OrderSide, limit: Decimal, market: Decimal) -> bool {
        match side {
            OrderSide::Buy => limit >= market,
            OrderSide::Sell => limit <= market,
        }
    }

    fn is_stop_triggered(&self, side: OrderSide, stop: Decimal, market: Decimal) -> bool {
        match side {
            OrderSide::Buy => market >= stop,
            OrderSide::Sell => market <= stop,
        }
    }

    fn reject_response(&self, req: OrderRequest, reason: &str) -> OrderResponse {
        OrderResponse {
            client_order_id: req.client_order_id,
            status: OrderStatus::Rejected,
            filled_qty: Decimal::ZERO,
            avg_price: Decimal::ZERO,
            cost: Decimal::ZERO,
            fills: Vec::new(),
            created_ts: req.submitted_ts,
            updated_ts: req.submitted_ts,
            error: Some(reason.to_string()),
        }
    }
}
