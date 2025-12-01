use rust_decimal::Decimal;

use crate::api::dto::{EngineConfig, OrderRequest, PositionSizingMode, RiskFlag};
use crate::api::error::EngineError;
use crate::engine::state::AccountState;

#[derive(Debug, Clone)]
pub struct RiskManager {
    cfg: EngineConfig,
    initial_equity: Option<Decimal>,
}

impl RiskManager {
    pub fn new(cfg: EngineConfig) -> Self {
        Self {
            cfg,
            initial_equity: None,
        }
    }

    pub fn validate(&mut self, account_value: Decimal) -> Result<(), EngineError> {
        if self.cfg.risk.risk_flags.contains(&RiskFlag::HaltTrading) {
            return Err(EngineError::RiskViolation(
                "trading halted by risk flag".into(),
            ));
        }
        if self.initial_equity.is_none() {
            self.initial_equity = Some(account_value);
        }
        if let Some(start) = self.initial_equity {
            let loss = start - account_value;
            if loss > self.cfg.risk.daily_loss_cap {
                return Err(EngineError::RiskViolation("daily loss cap breached".into()));
            }
        }
        Ok(())
    }

    pub fn check_order(
        &self,
        account: &AccountState,
        req: &OrderRequest,
    ) -> Result<(), EngineError> {
        let risk_cfg = &self.cfg.risk;
        if risk_cfg.risk_flags.contains(&RiskFlag::HaltTrading) {
            return Err(EngineError::RiskViolation(
                "orders disabled due to halt flag".into(),
            ));
        }
        let last_price = account.last_price();
        let price = req.price.or(req.stop_price).unwrap_or(last_price);
        let notional = price * req.qty;

        if notional > risk_cfg.max_position_notional {
            return Err(EngineError::RiskViolation(
                "order notional exceeds limit".into(),
            ));
        }
        if req.qty > risk_cfg.max_position_qty {
            return Err(EngineError::RiskViolation(
                "order quantity exceeds position limit".into(),
            ));
        }

        if let PositionSizingMode::PercentEquity = risk_cfg.position_sizing.mode {
            let account_value = account.account_value();
            let allowed = account_value * risk_cfg.position_sizing.risk_per_trade;
            if notional > allowed {
                return Err(EngineError::RiskViolation(
                    "order exceeds risk per trade".into(),
                ));
            }
        }

        Ok(())
    }
}
