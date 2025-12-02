import { invoke } from "@tauri-apps/api/tauri";

export interface ChainConfig {
  chainId: number;
  rpcUrl: string;
  name: string;
}

export interface BalanceInfo {
  address: string;
  balance: string;
  balanceEth: string;
  chainId: number;
}

export interface SendTransactionRequest {
  to: string;
  value: string;
  gasLimit?: string;
  gasPrice?: string;
  data?: string;
}

export interface TransactionResult {
  txHash: string;
  from: string;
  to: string;
  value: string;
  gasUsed?: string;
  status: string;
}

export interface GasEstimate {
  gasLimit: string;
  gasPrice: string;
  maxFee: string;
}

const normalizeError = (err: unknown): Error => {
  if (err instanceof Error) {
    return err;
  }
  if (typeof err === "string") {
    return new Error(err);
  }
  return new Error("Unknown Web3 error");
};

/**
 * Test RPC connection and get chain info
 * @param rpcUrl - RPC endpoint URL
 * @returns Chain configuration with chain ID and name
 */
export async function testConnection(rpcUrl: string): Promise<ChainConfig> {
  try {
    return await invoke<ChainConfig>("cmd_web3_test_connection", { rpcUrl });
  } catch (err) {
    throw normalizeError(err);
  }
}

/**
 * Get balance for any address
 * @param rpcUrl - RPC endpoint URL
 * @param address - Wallet address to query
 * @returns Balance information in wei and formatted
 */
export async function getBalance(rpcUrl: string, address: string): Promise<BalanceInfo> {
  try {
    return await invoke<BalanceInfo>("cmd_web3_get_balance", { rpcUrl, address });
  } catch (err) {
    throw normalizeError(err);
  }
}

/**
 * Get balance for currently connected wallet
 * @param rpcUrl - RPC endpoint URL
 * @returns Balance information in wei and formatted
 */
export async function getWalletBalance(rpcUrl: string): Promise<BalanceInfo> {
  try {
    return await invoke<BalanceInfo>("cmd_web3_get_wallet_balance", { rpcUrl });
  } catch (err) {
    throw normalizeError(err);
  }
}

/**
 * Estimate gas for a transaction
 * @param rpcUrl - RPC endpoint URL
 * @param to - Recipient address
 * @param value - Value to send in wei
 * @param data - Optional transaction data (for contract calls)
 * @returns Gas estimate with limit, price, and max fee
 */
export async function estimateGas(
  rpcUrl: string,
  to: string,
  value: string,
  data?: string
): Promise<GasEstimate> {
  try {
    return await invoke<GasEstimate>("cmd_web3_estimate_gas", { rpcUrl, to, value, data });
  } catch (err) {
    throw normalizeError(err);
  }
}

/**
 * Send a transaction
 * @param rpcUrl - RPC endpoint URL
 * @param request - Transaction request with recipient, value, and optional gas params
 * @returns Transaction result with hash and status
 */
export async function sendTransaction(
  rpcUrl: string,
  request: SendTransactionRequest
): Promise<TransactionResult> {
  try {
    return await invoke<TransactionResult>("cmd_web3_send_transaction", { rpcUrl, request });
  } catch (err) {
    throw normalizeError(err);
  }
}

/**
 * Get current gas price
 * @param rpcUrl - RPC endpoint URL
 * @returns Gas price in wei
 */
export async function getGasPrice(rpcUrl: string): Promise<string> {
  try {
    return await invoke<string>("cmd_web3_get_gas_price", { rpcUrl });
  } catch (err) {
    throw normalizeError(err);
  }
}

/**
 * Get transaction count (nonce) for connected wallet
 * @param rpcUrl - RPC endpoint URL
 * @returns Transaction count/nonce
 */
export async function getTransactionCount(rpcUrl: string): Promise<string> {
  try {
    return await invoke<string>("cmd_web3_get_transaction_count", { rpcUrl });
  } catch (err) {
    throw normalizeError(err);
  }
}

/**
 * Format wei value to ETH/BNB with specified decimals
 * @param weiValue - Value in wei (as string to avoid precision loss)
 * @param decimals - Number of decimal places (default 4)
 * @returns Formatted value as string
 */
export function formatWeiToEth(weiValue: string, decimals = 4): string {
  try {
    const wei = BigInt(weiValue);
    const divisor = BigInt(10 ** 18);
    const eth = Number(wei) / Number(divisor);
    return eth.toFixed(decimals);
  } catch {
    return "0.0000";
  }
}

/**
 * Convert ETH/BNB to wei
 * @param ethValue - Value in ETH/BNB
 * @returns Value in wei as string
 */
export function ethToWei(ethValue: string | number): string {
  try {
    const value = typeof ethValue === "string" ? parseFloat(ethValue) : ethValue;
    const wei = BigInt(Math.floor(value * 1e18));
    return wei.toString();
  } catch {
    return "0";
  }
}

/**
 * Format transaction hash for display
 * @param txHash - Transaction hash
 * @param startChars - Number of characters to show at start (default 8)
 * @param endChars - Number of characters to show at end (default 6)
 * @returns Formatted hash like "0x123456...abcdef"
 */
export function formatTxHash(txHash: string, startChars = 8, endChars = 6): string {
  if (!txHash || txHash.length < startChars + endChars) {
    return txHash;
  }
  return `${txHash.slice(0, startChars)}...${txHash.slice(-endChars)}`;
}

/**
 * Get block explorer URL for transaction
 * @param chainId - Chain ID
 * @param txHash - Transaction hash
 * @returns Block explorer URL
 */
export function getExplorerTxUrl(chainId: number, txHash: string): string {
  const explorers: Record<number, string> = {
    1: "https://etherscan.io/tx/",
    56: "https://bscscan.com/tx/",
    97: "https://testnet.bscscan.com/tx/",
    137: "https://polygonscan.com/tx/",
    80001: "https://mumbai.polygonscan.com/tx/",
  };

  const baseUrl = explorers[chainId] || "https://etherscan.io/tx/";
  return `${baseUrl}${txHash}`;
}

/**
 * Get block explorer URL for address
 * @param chainId - Chain ID
 * @param address - Wallet address
 * @returns Block explorer URL
 */
export function getExplorerAddressUrl(chainId: number, address: string): string {
  const explorers: Record<number, string> = {
    1: "https://etherscan.io/address/",
    56: "https://bscscan.com/address/",
    97: "https://testnet.bscscan.com/address/",
    137: "https://polygonscan.com/address/",
    80001: "https://mumbai.polygonscan.com/address/",
  };

  const baseUrl = explorers[chainId] || "https://etherscan.io/address/";
  return `${baseUrl}${address}`;
}

/**
 * Get native token symbol for chain
 * @param chainId - Chain ID
 * @returns Token symbol (ETH, BNB, MATIC, etc.)
 */
export function getNativeTokenSymbol(chainId: number): string {
  const symbols: Record<number, string> = {
    1: "ETH",
    56: "BNB",
    97: "BNB",
    137: "MATIC",
    80001: "MATIC",
  };

  return symbols[chainId] || "ETH";
}

/**
 * Common RPC URLs for popular networks
 */
export const DEFAULT_RPC_URLS = {
  BSC_MAINNET: "https://bsc-dataseed.binance.org/",
  BSC_TESTNET: "https://data-seed-prebsc-1-s1.binance.org:8545/",
  POLYGON_MAINNET: "https://polygon-rpc.com/",
  POLYGON_MUMBAI: "https://rpc-mumbai.maticvigil.com/",
  ETH_MAINNET: "https://eth.llamarpc.com",
  ETH_SEPOLIA: "https://sepolia.infura.io/v3/",
} as const;
