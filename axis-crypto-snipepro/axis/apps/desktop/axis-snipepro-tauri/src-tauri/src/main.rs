#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod wallet;
mod web3;

use std::sync::{Arc, Mutex};

use axis_engine::api::dto::{
    BacktestRequest, BacktestResult, Balance, EngineConfig, MarketDataBatch, OrderRequest,
    OrderResponse, Position, Signal,
};
use axis_engine::api::error::EngineError;
use axis_engine::{backtest as engine_backtest, Engine};
use serde::Serialize;
use tauri::State;
use thiserror::Error;

use wallet::{ImportWalletRequest, WalletInfo, WalletManager};
use web3::{BalanceInfo, ChainConfig, GasEstimate, SendTransactionRequest, TransactionResult, Web3Manager};

#[derive(Default)]
struct EngineState {
    engine: Mutex<Option<Engine>>,
}

struct WalletState {
    manager: Arc<WalletManager>,
}

impl Default for WalletState {
    fn default() -> Self {
        Self {
            manager: Arc::new(WalletManager::new()),
        }
    }
}

struct Web3State {
    manager: Arc<Web3Manager>,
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

#[derive(Serialize)]
struct NetworkInfo {
    id: String,
    label: String,
    has_rpc: bool,
}

#[tauri::command(rename = "cmd_list_networks")]
fn list_networks_command() -> Vec<NetworkInfo> {
    // Map logical network IDs to env var names that hold RPC URLs.
    let defs = [
        ("eth-mainnet", "Ethereum Mainnet", "MAINNET_RPC_URL"),
        ("base-mainnet", "Base Mainnet", "BASE_RPC_URL"),
        ("polygon-mainnet", "Polygon Mainnet", "POLYGON_RPC_URL"),
        ("sepolia", "Ethereum Sepolia", "SEPOLIA_RPC_URL"),
        ("base-sepolia", "Base Sepolia", "BASE_SEPOLIA_RPC_URL"),
        ("polygon-amoy", "Polygon Amoy", "POLYGON_AMOY_RPC_URL"),
    ];

    defs.iter()
        .map(|(id, label, env_var)| {
            let has_rpc = std::env::var(env_var)
                .map(|value| !value.trim().is_empty())
                .unwrap_or(false);
            NetworkInfo {
                id: (*id).to_string(),
                label: (*label).to_string(),
                has_rpc,
            }
        })
        .collect()
}

// ============== Wallet Commands ==============

#[tauri::command(rename = "cmd_wallet_import")]
fn wallet_import_command(
    state: State<WalletState>,
    request: ImportWalletRequest,
) -> Result<WalletInfo, String> {
    state
        .manager
        .import_wallet(request)
        .map_err(|e| e.to_string())
}

#[tauri::command(rename = "cmd_wallet_load_keyring")]
fn wallet_load_keyring_command(
    state: State<WalletState>,
    password: String,
) -> Result<WalletInfo, String> {
    state
        .manager
        .load_from_keyring(password)
        .map_err(|e| e.to_string())
}

#[tauri::command(rename = "cmd_wallet_get_info")]
fn wallet_get_info_command(state: State<WalletState>) -> Result<WalletInfo, String> {
    state.manager.get_wallet_info().map_err(|e| e.to_string())
}

#[tauri::command(rename = "cmd_wallet_disconnect")]
fn wallet_disconnect_command(state: State<WalletState>) -> Result<(), String> {
    state.manager.disconnect().map_err(|e| e.to_string())
}

#[tauri::command(rename = "cmd_wallet_remove_keyring")]
fn wallet_remove_keyring_command(state: State<WalletState>) -> Result<(), String> {
    state
        .manager
        .remove_from_keyring()
        .map_err(|e| e.to_string())
}

#[tauri::command(rename = "cmd_wallet_has_saved")]
fn wallet_has_saved_command(state: State<WalletState>) -> bool {
    state.manager.has_saved_wallet()
}

// ============== Web3 Commands ==============

#[tauri::command(rename = "cmd_web3_test_connection")]
async fn web3_test_connection_command(
    state: State<'_, Web3State>,
    rpc_url: String,
) -> Result<ChainConfig, String> {
    state
        .manager
        .test_connection(rpc_url)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command(rename = "cmd_web3_get_balance")]
async fn web3_get_balance_command(
    state: State<'_, Web3State>,
    rpc_url: String,
    address: String,
) -> Result<BalanceInfo, String> {
    state
        .manager
        .get_balance(rpc_url, address)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command(rename = "cmd_web3_get_wallet_balance")]
async fn web3_get_wallet_balance_command(
    state: State<'_, Web3State>,
    rpc_url: String,
) -> Result<BalanceInfo, String> {
    state
        .manager
        .get_wallet_balance(rpc_url)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command(rename = "cmd_web3_estimate_gas")]
async fn web3_estimate_gas_command(
    state: State<'_, Web3State>,
    rpc_url: String,
    to: String,
    value: String,
    data: Option<String>,
) -> Result<GasEstimate, String> {
    state
        .manager
        .estimate_gas(rpc_url, to, value, data)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command(rename = "cmd_web3_send_transaction")]
async fn web3_send_transaction_command(
    state: State<'_, Web3State>,
    rpc_url: String,
    request: SendTransactionRequest,
) -> Result<TransactionResult, String> {
    state
        .manager
        .send_transaction(rpc_url, request)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command(rename = "cmd_web3_get_gas_price")]
async fn web3_get_gas_price_command(
    state: State<'_, Web3State>,
    rpc_url: String,
) -> Result<String, String> {
    state
        .manager
        .get_gas_price(rpc_url)
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command(rename = "cmd_web3_get_transaction_count")]
async fn web3_get_transaction_count_command(
    state: State<'_, Web3State>,
    rpc_url: String,
) -> Result<String, String> {
    state
        .manager
        .get_transaction_count(rpc_url)
        .await
        .map_err(|e| e.to_string())
}


fn main() {
    let wallet_state = WalletState::default();
    let web3_state = Web3State {
        manager: Arc::new(Web3Manager::new(wallet_state.manager.clone())),
    };

    tauri::Builder::default()
        .manage(EngineState::default())
        .manage(wallet_state)
        .manage(web3_state)
        .invoke_handler(tauri::generate_handler![
            create_engine_command,
            update_market_data_command,
            place_order_command,
            get_balances_command,
            get_positions_command,
            run_backtest_command,
            list_networks_command,
            wallet_import_command,
            wallet_load_keyring_command,
            wallet_get_info_command,
            wallet_disconnect_command,
            wallet_remove_keyring_command,
            wallet_has_saved_command,
            web3_test_connection_command,
            web3_get_balance_command,
            web3_get_wallet_balance_command,
            web3_estimate_gas_command,
            web3_send_transaction_command,
            web3_get_gas_price_command,
            web3_get_transaction_count_command
        ])
        .run(tauri::generate_context!())
        .expect("error while running Axis Crypto SnipePro desktop shell");
}
