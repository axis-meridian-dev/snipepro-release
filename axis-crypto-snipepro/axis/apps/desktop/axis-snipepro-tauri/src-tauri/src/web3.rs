use crate::wallet::{WalletError, WalletManager};
use ethers::{
    prelude::*,
    providers::{Http, Middleware, Provider},
    types::{Address, TransactionRequest, U256},
};
use serde::{Deserialize, Serialize};
use std::str::FromStr;
use std::sync::Arc;
use thiserror::Error;

#[derive(Debug, Error)]
pub enum Web3Error {
    #[error("provider error: {0}")]
    Provider(String),
    #[error("wallet error: {0}")]
    Wallet(#[from] WalletError),
    #[error("invalid address: {0}")]
    InvalidAddress(String),
    #[error("invalid amount: {0}")]
    InvalidAmount(String),
    #[error("transaction failed: {0}")]
    TransactionFailed(String),
    #[error("network error: {0}")]
    NetworkError(String),
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChainConfig {
    pub chain_id: u64,
    pub rpc_url: String,
    pub name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BalanceInfo {
    pub address: String,
    pub balance: String,
    pub balance_eth: String,
    pub chain_id: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TokenBalanceRequest {
    pub token_address: String,
    pub wallet_address: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TokenBalanceInfo {
    pub token_address: String,
    pub balance: String,
    pub decimals: u8,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SendTransactionRequest {
    pub to: String,
    pub value: String,
    pub gas_limit: Option<String>,
    pub gas_price: Option<String>,
    pub data: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TransactionResult {
    pub tx_hash: String,
    pub from: String,
    pub to: String,
    pub value: String,
    pub gas_used: Option<String>,
    pub status: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GasEstimate {
    pub gas_limit: String,
    pub gas_price: String,
    pub max_fee: String,
}

pub struct Web3Manager {
    wallet_manager: Arc<WalletManager>,
}

impl Web3Manager {
    pub fn new(wallet_manager: Arc<WalletManager>) -> Self {
        Self { wallet_manager }
    }

    /// Create a provider from RPC URL
    fn create_provider(&self, rpc_url: &str) -> Result<Provider<Http>, Web3Error> {
        Provider::<Http>::try_from(rpc_url)
            .map_err(|e| Web3Error::Provider(e.to_string()))
    }

    /// Get native token balance (ETH, BNB, etc.)
    pub async fn get_balance(
        &self,
        rpc_url: String,
        address_str: String,
    ) -> Result<BalanceInfo, Web3Error> {
        let provider = self.create_provider(&rpc_url)?;

        let address = Address::from_str(&address_str)
            .map_err(|e| Web3Error::InvalidAddress(e.to_string()))?;

        let balance = provider
            .get_balance(address, None)
            .await
            .map_err(|e| Web3Error::NetworkError(e.to_string()))?;

        let chain_id = provider
            .get_chainid()
            .await
            .map_err(|e| Web3Error::NetworkError(e.to_string()))?
            .as_u64();

        // Convert to ETH/BNB (18 decimals)
        let balance_eth = ethers::utils::format_units(balance, 18)
            .unwrap_or_else(|_| "0.0".to_string());

        Ok(BalanceInfo {
            address: address_str,
            balance: balance.to_string(),
            balance_eth,
            chain_id,
        })
    }

    /// Get current wallet balance
    pub async fn get_wallet_balance(&self, rpc_url: String) -> Result<BalanceInfo, Web3Error> {
        let address = self.wallet_manager.get_address()?;
        self.get_balance(rpc_url, format!("{:?}", address)).await
    }

    /// Estimate gas for a transaction
    pub async fn estimate_gas(
        &self,
        rpc_url: String,
        to: String,
        value: String,
        data: Option<String>,
    ) -> Result<GasEstimate, Web3Error> {
        let provider = self.create_provider(&rpc_url)?;

        let to_address = Address::from_str(&to)
            .map_err(|e| Web3Error::InvalidAddress(e.to_string()))?;

        let value_u256 = U256::from_dec_str(&value)
            .map_err(|e| Web3Error::InvalidAmount(e.to_string()))?;

        let from = self.wallet_manager.get_address()?;

        let mut tx = TransactionRequest::new()
            .from(from)
            .to(to_address)
            .value(value_u256);

        if let Some(data_hex) = data {
            let data_bytes = hex::decode(data_hex.trim_start_matches("0x"))
                .map_err(|e| Web3Error::InvalidAmount(format!("invalid data: {}", e)))?;
            tx = tx.data(data_bytes);
        }

        let gas_limit = provider
            .estimate_gas(&tx.into(), None)
            .await
            .map_err(|e| Web3Error::NetworkError(e.to_string()))?;

        let gas_price = provider
            .get_gas_price()
            .await
            .map_err(|e| Web3Error::NetworkError(e.to_string()))?;

        let max_fee = gas_limit * gas_price;

        Ok(GasEstimate {
            gas_limit: gas_limit.to_string(),
            gas_price: gas_price.to_string(),
            max_fee: max_fee.to_string(),
        })
    }

    /// Send a transaction
    pub async fn send_transaction(
        &self,
        rpc_url: String,
        request: SendTransactionRequest,
    ) -> Result<TransactionResult, Web3Error> {
        let provider = self.create_provider(&rpc_url)?;
        let wallet = self.wallet_manager.get_wallet()?;

        let chain_id = provider
            .get_chainid()
            .await
            .map_err(|e| Web3Error::NetworkError(e.to_string()))?
            .as_u64();

        let wallet = wallet.with_chain_id(chain_id);
        let client = SignerMiddleware::new(provider, wallet);

        let to_address = Address::from_str(&request.to)
            .map_err(|e| Web3Error::InvalidAddress(e.to_string()))?;

        let value_u256 = U256::from_dec_str(&request.value)
            .map_err(|e| Web3Error::InvalidAmount(e.to_string()))?;

        let mut tx = TransactionRequest::new()
            .to(to_address)
            .value(value_u256);

        if let Some(gas_limit) = request.gas_limit {
            let gas = U256::from_dec_str(&gas_limit)
                .map_err(|e| Web3Error::InvalidAmount(e.to_string()))?;
            tx = tx.gas(gas);
        }

        if let Some(gas_price) = request.gas_price {
            let price = U256::from_dec_str(&gas_price)
                .map_err(|e| Web3Error::InvalidAmount(e.to_string()))?;
            tx = tx.gas_price(price);
        }

        if let Some(data) = request.data {
            let data_bytes = hex::decode(data.trim_start_matches("0x"))
                .map_err(|e| Web3Error::InvalidAmount(format!("invalid data: {}", e)))?;
            tx = tx.data(data_bytes);
        }

        let pending_tx = client
            .send_transaction(tx, None)
            .await
            .map_err(|e| Web3Error::TransactionFailed(e.to_string()))?;

        let tx_hash = format!("{:?}", pending_tx.tx_hash());
        let from = format!("{:?}", client.address());

        // Wait for confirmation (optional - can be made async)
        let receipt = pending_tx
            .await
            .map_err(|e| Web3Error::TransactionFailed(e.to_string()))?;

        let gas_used = receipt
            .and_then(|r| r.gas_used)
            .map(|g| g.to_string());

        let status = if receipt.and_then(|r| r.status).map(|s| s.as_u64()) == Some(1) {
            "success".to_string()
        } else {
            "failed".to_string()
        };

        Ok(TransactionResult {
            tx_hash,
            from,
            to: request.to,
            value: request.value,
            gas_used,
            status,
        })
    }

    /// Test RPC connection
    pub async fn test_connection(&self, rpc_url: String) -> Result<ChainConfig, Web3Error> {
        let provider = self.create_provider(&rpc_url)?;

        let chain_id = provider
            .get_chainid()
            .await
            .map_err(|e| Web3Error::NetworkError(e.to_string()))?
            .as_u64();

        // Try to get block number to verify connection
        provider
            .get_block_number()
            .await
            .map_err(|e| Web3Error::NetworkError(e.to_string()))?;

        let name = match chain_id {
            1 => "Ethereum Mainnet",
            56 => "BSC Mainnet",
            97 => "BSC Testnet",
            137 => "Polygon Mainnet",
            80001 => "Polygon Mumbai",
            _ => "Unknown Chain",
        }
        .to_string();

        Ok(ChainConfig {
            chain_id,
            rpc_url,
            name,
        })
    }

    /// Get current gas price
    pub async fn get_gas_price(&self, rpc_url: String) -> Result<String, Web3Error> {
        let provider = self.create_provider(&rpc_url)?;

        let gas_price = provider
            .get_gas_price()
            .await
            .map_err(|e| Web3Error::NetworkError(e.to_string()))?;

        Ok(gas_price.to_string())
    }

    /// Get transaction count (nonce)
    pub async fn get_transaction_count(&self, rpc_url: String) -> Result<String, Web3Error> {
        let provider = self.create_provider(&rpc_url)?;
        let address = self.wallet_manager.get_address()?;

        let nonce = provider
            .get_transaction_count(address, None)
            .await
            .map_err(|e| Web3Error::NetworkError(e.to_string()))?;

        Ok(nonce.to_string())
    }
}
