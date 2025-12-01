use once_cell::sync::Lazy;
use std::sync::Mutex;

use axis_engine::api::dto::{BacktestRequest, EngineConfig, MarketDataBatch, OrderRequest};
use axis_engine::api::error::EngineError;
use axis_engine::{backtest as engine_backtest, Engine};
use flutter_rust_bridge::frb;
use serde::{Deserialize, Serialize};
use serde_json::Value;

static ENGINE: Lazy<Mutex<Option<Engine>>> = Lazy::new(|| Mutex::new(None));

fn with_engine_mut<T, F>(op: F) -> Result<T, String>
where
    F: FnOnce(&mut Engine) -> Result<T, EngineError>,
{
    let mut guard = ENGINE
        .lock()
        .map_err(|_| "engine state poisoned".to_string())?;
    let engine = guard
        .as_mut()
        .ok_or_else(|| "engine not initialised".to_string())?;
    op(engine).map_err(|err| err.to_string())
}

fn with_engine<T, F>(op: F) -> Result<T, String>
where
    F: FnOnce(&Engine) -> T,
{
    let guard = ENGINE
        .lock()
        .map_err(|_| "engine state poisoned".to_string())?;
    let engine = guard
        .as_ref()
        .ok_or_else(|| "engine not initialised".to_string())?;
    Ok(op(engine))
}

#[frb(
    dart_bridge_name = "AxisEngineBridge",
    dart_class_name = "AxisEngineApi"
)]
pub mod bridge {
    use super::*;

    #[frb(sync)]
    pub fn frb_create_engine(config_json: String) -> Result<(), String> {
        let config: EngineConfig = serde_json::from_str(&config_json)
            .map_err(|err| format!("invalid config json: {err}"))?;
        let engine = Engine::new(config);
        let mut guard = ENGINE
            .lock()
            .map_err(|_| "engine state poisoned".to_string())?;
        *guard = Some(engine);
        Ok(())
    }

    pub fn frb_update_market_data(feed_json: String) -> Result<String, String> {
        let feed: MarketDataBatch = serde_json::from_str(&feed_json)
            .map_err(|err| format!("invalid market data json: {err}"))?;
        let signals = with_engine_mut(|engine| engine.update_market_data(feed))?;
        serde_json::to_string(&signals).map_err(|err| err.to_string())
    }

    pub fn frb_place_order(request_json: String) -> Result<String, String> {
        let request: OrderRequest = serde_json::from_str(&request_json)
            .map_err(|err| format!("invalid order json: {err}"))?;
        let response = with_engine_mut(|engine| engine.place_order(request))?;
        serde_json::to_string(&response).map_err(|err| err.to_string())
    }

    pub fn frb_get_balances() -> Result<String, String> {
        let balances = with_engine(|engine| engine.balances())?;
        serde_json::to_string(&balances).map_err(|err| err.to_string())
    }

    pub fn frb_get_positions() -> Result<String, String> {
        let positions = with_engine(|engine| engine.positions())?;
        serde_json::to_string(&positions).map_err(|err| err.to_string())
    }

    pub fn frb_run_backtest(request_json: String) -> Result<String, String> {
        let request: BacktestRequest = serde_json::from_str(&request_json)
            .map_err(|err| format!("invalid backtest json: {err}"))?;
        let result = ENGINE
            .lock()
            .map_err(|_| "engine state poisoned".to_string())?
            .as_mut()
            .map(|engine| engine.backtest(request.clone()))
            .unwrap_or_else(|| engine_backtest(request))
            .map_err(|err| err.to_string())?;
        serde_json::to_string(&result).map_err(|err| err.to_string())
    }

    pub fn frb_reset_engine() -> Result<(), String> {
        let mut guard = ENGINE
            .lock()
            .map_err(|_| "engine state poisoned".to_string())?;
        *guard = None;
        Ok(())
    }

    #[derive(Debug, Clone, Serialize, Deserialize)]
    pub struct EngineSnapshot {
        pub balances: Value,
        pub positions: Value,
        pub signals: Value,
    }

    pub fn frb_snapshot_state() -> Result<String, String> {
        let balances =
            serde_json::from_str::<Value>(&frb_get_balances()?).map_err(|err| err.to_string())?;
        let positions =
            serde_json::from_str::<Value>(&frb_get_positions()?).map_err(|err| err.to_string())?;
        let signals = Value::Array(vec![]);
        let snapshot = EngineSnapshot {
            balances,
            positions,
            signals,
        };
        serde_json::to_string(&snapshot).map_err(|err| err.to_string())
    }
}
