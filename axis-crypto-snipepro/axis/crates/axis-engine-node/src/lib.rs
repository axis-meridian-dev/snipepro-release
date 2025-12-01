#![deny(unsafe_code)]

use std::sync::{Arc, Mutex};

use axis_engine::api::dto::{BacktestRequest, EngineConfig, MarketDataBatch, OrderRequest};
use axis_engine::{backtest as engine_backtest, Engine};
use napi::bindgen_prelude::*;
use napi_derive::napi;

#[derive(Clone)]
#[napi]
pub struct EngineHandle {
    inner: Arc<Mutex<Engine>>,
}

impl EngineHandle {
    fn new(engine: Engine) -> Self {
        Self {
            inner: Arc::new(Mutex::new(engine)),
        }
    }

    fn lock(&self) -> Result<std::sync::MutexGuard<'_, Engine>> {
        self.inner
            .lock()
            .map_err(|_| Error::from_reason("engine mutex poisoned".to_string()))
    }
}

fn parse_json<T: serde::de::DeserializeOwned>(json: &str) -> Result<T> {
    serde_json::from_str(json).map_err(|err| Error::from_reason(err.to_string()))
}

fn serialize_json<T: serde::Serialize>(value: &T) -> Result<String> {
    serde_json::to_string(value).map_err(|err| Error::from_reason(err.to_string()))
}

#[napi]
pub fn create_engine(config_json: String) -> Result<EngineHandle> {
    let cfg: EngineConfig = parse_json(&config_json)?;
    Ok(EngineHandle::new(Engine::new(cfg)))
}

#[napi]
pub fn update_market_data(handle: &EngineHandle, feed_json: String) -> Result<String> {
    let feed: MarketDataBatch = parse_json(&feed_json)?;
    let mut guard = handle.lock()?;
    let sigs = guard
        .update_market_data(feed)
        .map_err(|err| Error::from_reason(err.to_string()))?;
    serialize_json(&sigs)
}

#[napi]
pub fn place_order(handle: &EngineHandle, req_json: String) -> Result<String> {
    let req: OrderRequest = parse_json(&req_json)?;
    let mut guard = handle.lock()?;
    let resp = guard
        .place_order(req)
        .map_err(|err| Error::from_reason(err.to_string()))?;
    serialize_json(&resp)
}

#[napi]
pub fn balances(handle: &EngineHandle) -> Result<String> {
    let guard = handle.lock()?;
    serialize_json(&guard.balances())
}

#[napi]
pub fn positions(handle: &EngineHandle) -> Result<String> {
    let guard = handle.lock()?;
    serialize_json(&guard.positions())
}

#[napi]
pub fn backtest(req_json: String) -> Result<String> {
    let req: BacktestRequest = parse_json(&req_json)?;
    let res = engine_backtest(req).map_err(|err| Error::from_reason(err.to_string()))?;
    serialize_json(&res)
}
