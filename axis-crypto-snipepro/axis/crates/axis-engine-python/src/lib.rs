#![deny(unsafe_code)]

use std::sync::Mutex;

use axis_engine::api::dto::{
    BacktestRequest, Balance, EngineConfig, MarketDataBatch, OrderRequest, Position,
};
use axis_engine::api::error::EngineError;
use axis_engine::{backtest as engine_backtest, Engine};
use pyo3::exceptions::PyValueError;
use pyo3::prelude::*;

#[pyclass]
pub struct EngineHandle {
    inner: Mutex<Engine>,
}

#[pymethods]
impl EngineHandle {
    #[new]
    pub fn new(config_json: &str) -> PyResult<Self> {
        let config = serde_json::from_str::<EngineConfig>(config_json)
            .map_err(|err| PyValueError::new_err(format!("invalid config json: {err}")))?;
        Ok(Self {
            inner: Mutex::new(Engine::new(config)),
        })
    }

    pub fn update_market_data(&self, feed_json: &str) -> PyResult<String> {
        let feed = serde_json::from_str::<MarketDataBatch>(feed_json)
            .map_err(|err| PyValueError::new_err(format!("invalid market data json: {err}")))?;
        let mut guard = self
            .inner
            .lock()
            .map_err(|_| PyValueError::new_err("engine state poisoned"))?;
        let signals = guard.update_market_data(feed).map_err(map_engine_error)?;
        serde_json::to_string(&signals)
            .map_err(|err| PyValueError::new_err(format!("serialize signals failed: {err}")))
    }

    pub fn place_order(&self, req_json: &str) -> PyResult<String> {
        let req = serde_json::from_str::<OrderRequest>(req_json)
            .map_err(|err| PyValueError::new_err(format!("invalid order json: {err}")))?;
        let mut guard = self
            .inner
            .lock()
            .map_err(|_| PyValueError::new_err("engine state poisoned"))?;
        let response = guard.place_order(req).map_err(map_engine_error)?;
        serde_json::to_string(&response)
            .map_err(|err| PyValueError::new_err(format!("serialize response failed: {err}")))
    }

    pub fn balances(&self) -> PyResult<String> {
        let guard = self
            .inner
            .lock()
            .map_err(|_| PyValueError::new_err("engine state poisoned"))?;
        let balances: Vec<Balance> = guard.balances();
        serde_json::to_string(&balances)
            .map_err(|err| PyValueError::new_err(format!("serialize balances failed: {err}")))
    }

    pub fn positions(&self) -> PyResult<String> {
        let guard = self
            .inner
            .lock()
            .map_err(|_| PyValueError::new_err("engine state poisoned"))?;
        let positions: Vec<Position> = guard.positions();
        serde_json::to_string(&positions)
            .map_err(|err| PyValueError::new_err(format!("serialize positions failed: {err}")))
    }

    pub fn backtest(&self, req_json: &str) -> PyResult<String> {
        let req = serde_json::from_str::<BacktestRequest>(req_json)
            .map_err(|err| PyValueError::new_err(format!("invalid backtest json: {err}")))?;
        let result = self
            .inner
            .lock()
            .map_err(|_| PyValueError::new_err("engine state poisoned"))?
            .backtest(req)
            .map_err(map_engine_error)?;
        serde_json::to_string(&result)
            .map_err(|err| PyValueError::new_err(format!("serialize backtest failed: {err}")))
    }
}

#[pyfunction]
pub fn run_backtest(req_json: &str) -> PyResult<String> {
    let req = serde_json::from_str::<BacktestRequest>(req_json)
        .map_err(|err| PyValueError::new_err(format!("invalid backtest json: {err}")))?;
    let result = engine_backtest(req).map_err(map_engine_error)?;
    serde_json::to_string(&result)
        .map_err(|err| PyValueError::new_err(format!("serialize backtest failed: {err}")))
}

fn map_engine_error(err: EngineError) -> PyErr {
    PyValueError::new_err(err.to_string())
}

#[pymodule]
fn axis_engine_python(_py: Python, m: &PyModule) -> PyResult<()> {
    m.add_class::<EngineHandle>()?;
    m.add_function(wrap_pyfunction!(run_backtest, m)?)?;
    Ok(())
}
