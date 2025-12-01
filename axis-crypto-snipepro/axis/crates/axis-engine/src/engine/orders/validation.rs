use rust_decimal::Decimal;

use crate::api::dto::{EngineConfig, OrderRequest, OrderType};
use crate::api::error::EngineError;

pub fn validate_order(
    cfg: &EngineConfig,
    req: &OrderRequest,
    last_price: Decimal,
) -> Result<(), EngineError> {
    if req.qty <= Decimal::ZERO {
        return Err(EngineError::InvalidInput(
            "quantity must be greater than zero".into(),
        ));
    }
    if matches!(req.order_type, OrderType::Limit | OrderType::StopLimit) {
        if req.price.is_none() {
            return Err(EngineError::InvalidInput(
                "limit orders require a price".into(),
            ));
        }
    }
    if matches!(req.order_type, OrderType::Stop | OrderType::StopLimit) && req.stop_price.is_none()
    {
        return Err(EngineError::InvalidInput(
            "stop orders require a stop price".into(),
        ));
    }
    let _ = cfg;
    let _ = last_price;
    Ok(())
}
