#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::sync::Mutex;

use axis_engine::api::dto::{
    BacktestRequest, BacktestResult, Balance, EngineConfig, MarketDataBatch, OrderRequest,
    OrderResponse, Position, Signal,
};
use axis_engine::api::error::EngineError;
use axis_engine::{backtest as engine_backtest, Engine};
use tauri::State;
use thiserror::Error;
use std::path::PathBuf;
use std::process::Command;

#[derive(Default)]
struct EngineState {
    engine: Mutex<Option<Engine>>,
}

#[derive(Debug, Error)]
enum CommandError {
    #[error("engine not initialised")]
    MissingEngine,
    #[error("{0}")]
    Engine(String),
    #[error("engine state poisoned")]
    Poisoned,
}

impl From<EngineError> for CommandError {
    fn from(value: EngineError) -> Self {
        Self::Engine(value.to_string())
    }
}

impl EngineState {
    fn replace(&self, engine: Engine) -> Result<(), CommandError> {
        let mut guard = self.engine.lock().map_err(|_| CommandError::Poisoned)?;
        *guard = Some(engine);
        Ok(())
    }

    fn with_engine_mut<T, F>(&self, f: F) -> Result<T, CommandError>
    where
        F: FnOnce(&mut Engine) -> Result<T, EngineError>,
    {
        let mut guard = self.engine.lock().map_err(|_| CommandError::Poisoned)?;
        let engine = guard.as_mut().ok_or(CommandError::MissingEngine)?;
        f(engine).map_err(CommandError::from)
    }

    fn with_engine<T, F>(&self, f: F) -> Result<T, CommandError>
    where
        F: FnOnce(&Engine) -> T,
    {
        let guard = self.engine.lock().map_err(|_| CommandError::Poisoned)?;
        let engine = guard.as_ref().ok_or(CommandError::MissingEngine)?;
        Ok(f(engine))
    }
}

fn map_err<T>(result: Result<T, CommandError>) -> Result<T, String> {
    result.map_err(|err| err.to_string())
}

#[tauri::command(rename = "cmd_create_engine")]
fn create_engine_command(state: State<EngineState>, config: EngineConfig) -> Result<(), String> {
    map_err(state.replace(Engine::new(config)))
}

#[tauri::command(rename = "cmd_update_market_data")]
fn update_market_data_command(
    state: State<EngineState>,
    feed: MarketDataBatch,
) -> Result<Vec<Signal>, String> {
    map_err(state.with_engine_mut(|engine| engine.update_market_data(feed)))
}

#[tauri::command(rename = "cmd_place_order")]
fn place_order_command(
    state: State<EngineState>,
    request: OrderRequest,
) -> Result<OrderResponse, String> {
    map_err(state.with_engine_mut(|engine| engine.place_order(request)))
}

#[tauri::command(rename = "cmd_get_balances")]
fn get_balances_command(state: State<EngineState>) -> Result<Vec<Balance>, String> {
    map_err(state.with_engine(|engine| engine.balances()))
}

#[tauri::command(rename = "cmd_get_positions")]
fn get_positions_command(state: State<EngineState>) -> Result<Vec<Position>, String> {
    map_err(state.with_engine(|engine| engine.positions()))
}

#[tauri::command(rename = "cmd_run_backtest")]
fn run_backtest_command(
    state: State<EngineState>,
    request: BacktestRequest,
) -> Result<BacktestResult, String> {
    if let Ok(result) = state.with_engine_mut(|engine| engine.backtest(request.clone())) {
        return map_err(Ok(result));
    }

    map_err(engine_backtest(request).map_err(CommandError::from))
}

#[tauri::command(rename = "cmd_run_backtest_node")]
fn run_backtest_node_command() -> Result<serde_json::Value, String> {
    let manifest_dir = env!("CARGO_MANIFEST_DIR");
    // CARGO_MANIFEST_DIR = axis-crypto-snipepro/axis/apps/desktop/axis-snipepro-tauri/src-tauri
    // Walk up to the axis workspace root.
    let axis_root = PathBuf::from(manifest_dir)
        .join("..")
        .join("..")
        .join("..")
        .join("..");

    let script_path = axis_root
        .join("crates")
        .join("axis-engine-node")
        .join("npm")
        .join("scripts")
        .join("backtest.js");
    let config_path = axis_root.join("configs").join("basic.json");
    let data_path = axis_root
        .join("crates")
        .join("axis-engine")
        .join("tests")
        .join("fixtures")
        .join("sample_candles.csv");

    let output = Command::new("node")
        .arg(script_path)
        .arg(&config_path)
        .arg(&data_path)
        .output()
        .map_err(|err| format!("failed to spawn node: {err}"))?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr);
        return Err(format!("node backtest failed: {stderr}"));
    }

    let stdout = String::from_utf8_lossy(&output.stdout);
    let value: serde_json::Value =
        serde_json::from_str(&stdout).map_err(|err| format!("invalid JSON from node: {err}"))?;

    Ok(value)
}

fn main() {
    tauri::Builder::default()
        .manage(EngineState::default())
        .invoke_handler(tauri::generate_handler![
            create_engine_command,
            update_market_data_command,
            place_order_command,
            get_balances_command,
            get_positions_command,
            run_backtest_command,
            run_backtest_node_command
        ])
        .run(tauri::generate_context!())
        .expect("error while running Axis Crypto SnipePro desktop shell");
}
