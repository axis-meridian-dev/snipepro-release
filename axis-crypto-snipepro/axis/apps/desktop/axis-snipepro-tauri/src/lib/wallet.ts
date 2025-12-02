import { invoke } from "@tauri-apps/api/tauri";

export interface WalletInfo {
  address: string;
  connected: boolean;
  chainId: number | null;
}

export interface ImportWalletRequest {
  privateKey: string;
  password: string;
  saveToKeyring: boolean;
}

const normalizeError = (err: unknown): Error => {
  if (err instanceof Error) {
    return err;
  }
  if (typeof err === "string") {
    return new Error(err);
  }
  return new Error("Unknown wallet error");
};

/**
 * Import a wallet from a private key
 * @param request - Import wallet request with private key, password, and save option
 * @returns Wallet info including address
 */
export async function importWallet(request: ImportWalletRequest): Promise<WalletInfo> {
  try {
    return await invoke<WalletInfo>("cmd_wallet_import", { request });
  } catch (err) {
    throw normalizeError(err);
  }
}

/**
 * Load wallet from secure keyring storage
 * @param password - Password to decrypt the wallet
 * @returns Wallet info including address
 */
export async function loadWalletFromKeyring(password: string): Promise<WalletInfo> {
  try {
    return await invoke<WalletInfo>("cmd_wallet_load_keyring", { password });
  } catch (err) {
    throw normalizeError(err);
  }
}

/**
 * Get current wallet info
 * @returns Wallet info or status indicating not connected
 */
export async function getWalletInfo(): Promise<WalletInfo> {
  try {
    return await invoke<WalletInfo>("cmd_wallet_get_info");
  } catch (err) {
    throw normalizeError(err);
  }
}

/**
 * Disconnect wallet (clear from memory)
 */
export async function disconnectWallet(): Promise<void> {
  try {
    await invoke("cmd_wallet_disconnect");
  } catch (err) {
    throw normalizeError(err);
  }
}

/**
 * Remove wallet from keyring storage
 */
export async function removeWalletFromKeyring(): Promise<void> {
  try {
    await invoke("cmd_wallet_remove_keyring");
  } catch (err) {
    throw normalizeError(err);
  }
}

/**
 * Check if a wallet is saved in keyring
 * @returns true if wallet exists in keyring
 */
export async function hasSavedWallet(): Promise<boolean> {
  try {
    return await invoke<boolean>("cmd_wallet_has_saved");
  } catch (err) {
    throw normalizeError(err);
  }
}

/**
 * Format wallet address for display (truncate middle)
 * @param address - Full wallet address
 * @param startChars - Number of characters to show at start (default 6)
 * @param endChars - Number of characters to show at end (default 4)
 * @returns Formatted address like "0x1234...5678"
 */
export function formatAddress(address: string, startChars = 6, endChars = 4): string {
  if (!address || address.length < startChars + endChars) {
    return address;
  }
  return `${address.slice(0, startChars)}...${address.slice(-endChars)}`;
}

/**
 * Validate Ethereum address format
 * @param address - Address to validate
 * @returns true if valid Ethereum address format
 */
export function isValidAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address);
}

/**
 * Validate private key format
 * @param privateKey - Private key to validate
 * @returns true if valid private key format
 */
export function isValidPrivateKey(privateKey: string): boolean {
  const cleaned = privateKey.trim().replace(/^0x/, "");
  return /^[a-fA-F0-9]{64}$/.test(cleaned);
}
