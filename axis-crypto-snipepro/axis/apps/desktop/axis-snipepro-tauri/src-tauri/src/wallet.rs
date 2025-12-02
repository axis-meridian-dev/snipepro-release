use aes_gcm::{
    aead::{Aead, KeyInit, OsRng},
    Aes256Gcm, Nonce,
};
use base64::{engine::general_purpose, Engine as _};
use ethers::signers::{LocalWallet, Signer};
use ethers::types::Address;
use keyring::Entry;
use rand::RngCore;
use serde::{Deserialize, Serialize};
use std::str::FromStr;
use std::sync::Mutex;
use thiserror::Error;

const SERVICE_NAME: &str = "axis-snipepro";
const KEYRING_USER: &str = "default-wallet";

#[derive(Debug, Error)]
pub enum WalletError {
    #[error("wallet not connected")]
    NotConnected,
    #[error("invalid private key format")]
    InvalidPrivateKey,
    #[error("encryption failed: {0}")]
    EncryptionError(String),
    #[error("keyring error: {0}")]
    KeyringError(String),
    #[error("wallet already exists")]
    AlreadyExists,
    #[error("ethers error: {0}")]
    EthersError(String),
}

#[derive(Default)]
pub struct WalletManager {
    wallet: Mutex<Option<LocalWallet>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WalletInfo {
    pub address: String,
    pub connected: bool,
    pub chain_id: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportWalletRequest {
    pub private_key: String,
    pub password: String,
    pub save_to_keyring: bool,
}

impl WalletManager {
    pub fn new() -> Self {
        Self {
            wallet: Mutex::new(None),
        }
    }

    /// Import a wallet from a private key and optionally save it to secure storage
    pub fn import_wallet(&self, request: ImportWalletRequest) -> Result<WalletInfo, WalletError> {
        // Parse the private key
        let private_key = request.private_key.trim().trim_start_matches("0x");

        let wallet = LocalWallet::from_str(private_key)
            .map_err(|e| WalletError::InvalidPrivateKey)?;

        let address = format!("{:?}", wallet.address());

        // Save to keyring if requested
        if request.save_to_keyring {
            self.save_to_keyring(&request.private_key, &request.password)?;
        }

        // Store in memory
        let mut guard = self
            .wallet
            .lock()
            .map_err(|_| WalletError::EncryptionError("mutex poisoned".to_string()))?;
        *guard = Some(wallet);

        Ok(WalletInfo {
            address,
            connected: true,
            chain_id: None,
        })
    }

    /// Load wallet from secure keyring storage
    pub fn load_from_keyring(&self, password: String) -> Result<WalletInfo, WalletError> {
        let entry = Entry::new(SERVICE_NAME, KEYRING_USER)
            .map_err(|e| WalletError::KeyringError(e.to_string()))?;

        let encrypted_data = entry
            .get_password()
            .map_err(|e| WalletError::KeyringError(e.to_string()))?;

        let private_key = self.decrypt_private_key(&encrypted_data, &password)?;

        let wallet = LocalWallet::from_str(&private_key)
            .map_err(|_| WalletError::InvalidPrivateKey)?;

        let address = format!("{:?}", wallet.address());

        let mut guard = self
            .wallet
            .lock()
            .map_err(|_| WalletError::EncryptionError("mutex poisoned".to_string()))?;
        *guard = Some(wallet);

        Ok(WalletInfo {
            address,
            connected: true,
            chain_id: None,
        })
    }

    /// Get current wallet info
    pub fn get_wallet_info(&self) -> Result<WalletInfo, WalletError> {
        let guard = self
            .wallet
            .lock()
            .map_err(|_| WalletError::EncryptionError("mutex poisoned".to_string()))?;

        if let Some(wallet) = guard.as_ref() {
            Ok(WalletInfo {
                address: format!("{:?}", wallet.address()),
                connected: true,
                chain_id: None,
            })
        } else {
            Ok(WalletInfo {
                address: String::new(),
                connected: false,
                chain_id: None,
            })
        }
    }

    /// Disconnect wallet (clear from memory)
    pub fn disconnect(&self) -> Result<(), WalletError> {
        let mut guard = self
            .wallet
            .lock()
            .map_err(|_| WalletError::EncryptionError("mutex poisoned".to_string()))?;
        *guard = None;
        Ok(())
    }

    /// Remove wallet from keyring
    pub fn remove_from_keyring(&self) -> Result<(), WalletError> {
        let entry = Entry::new(SERVICE_NAME, KEYRING_USER)
            .map_err(|e| WalletError::KeyringError(e.to_string()))?;

        entry
            .delete_credential()
            .map_err(|e| WalletError::KeyringError(e.to_string()))?;

        Ok(())
    }

    /// Check if wallet exists in keyring
    pub fn has_saved_wallet(&self) -> bool {
        Entry::new(SERVICE_NAME, KEYRING_USER)
            .and_then(|entry| entry.get_password())
            .is_ok()
    }

    /// Get wallet signer (for internal use)
    pub fn get_wallet(&self) -> Result<LocalWallet, WalletError> {
        let guard = self
            .wallet
            .lock()
            .map_err(|_| WalletError::EncryptionError("mutex poisoned".to_string()))?;

        guard.as_ref().cloned().ok_or(WalletError::NotConnected)
    }

    /// Get wallet address
    pub fn get_address(&self) -> Result<Address, WalletError> {
        let wallet = self.get_wallet()?;
        Ok(wallet.address())
    }

    // Helper: Save encrypted private key to keyring
    fn save_to_keyring(&self, private_key: &str, password: &str) -> Result<(), WalletError> {
        let encrypted = self.encrypt_private_key(private_key, password)?;

        let entry = Entry::new(SERVICE_NAME, KEYRING_USER)
            .map_err(|e| WalletError::KeyringError(e.to_string()))?;

        entry
            .set_password(&encrypted)
            .map_err(|e| WalletError::KeyringError(e.to_string()))?;

        Ok(())
    }

    // Helper: Encrypt private key with password
    fn encrypt_private_key(&self, private_key: &str, password: &str) -> Result<String, WalletError> {
        // Derive key from password (simple PBKDF2-like approach)
        let mut key = [0u8; 32];
        let password_bytes = password.as_bytes();
        for (i, byte) in password_bytes.iter().cycle().take(32).enumerate() {
            key[i] = *byte;
        }

        let cipher = Aes256Gcm::new(&key.into());

        // Generate random nonce
        let mut nonce_bytes = [0u8; 12];
        OsRng.fill_bytes(&mut nonce_bytes);
        let nonce = Nonce::from_slice(&nonce_bytes);

        let ciphertext = cipher
            .encrypt(nonce, private_key.as_bytes())
            .map_err(|e| WalletError::EncryptionError(e.to_string()))?;

        // Combine nonce + ciphertext and base64 encode
        let mut result = nonce_bytes.to_vec();
        result.extend_from_slice(&ciphertext);

        Ok(general_purpose::STANDARD.encode(&result))
    }

    // Helper: Decrypt private key with password
    fn decrypt_private_key(&self, encrypted: &str, password: &str) -> Result<String, WalletError> {
        let data = general_purpose::STANDARD
            .decode(encrypted)
            .map_err(|e| WalletError::EncryptionError(e.to_string()))?;

        if data.len() < 12 {
            return Err(WalletError::EncryptionError("invalid encrypted data".to_string()));
        }

        let (nonce_bytes, ciphertext) = data.split_at(12);
        let nonce = Nonce::from_slice(nonce_bytes);

        // Derive key from password
        let mut key = [0u8; 32];
        let password_bytes = password.as_bytes();
        for (i, byte) in password_bytes.iter().cycle().take(32).enumerate() {
            key[i] = *byte;
        }

        let cipher = Aes256Gcm::new(&key.into());

        let plaintext = cipher
            .decrypt(nonce, ciphertext)
            .map_err(|e| WalletError::EncryptionError("decryption failed - wrong password?".to_string()))?;

        String::from_utf8(plaintext)
            .map_err(|e| WalletError::EncryptionError(e.to_string()))
    }
}
