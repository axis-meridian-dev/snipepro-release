import type { Commitment } from "@solana/web3.js";

export interface AxisClientOptions {
  rpcUrl?: string;
  commitment?: Commitment;
  retry?: {
    attempts?: number;
    minTimeoutMs?: number;
    maxTimeoutMs?: number;
  };
}

export interface MintInfo {
  address: string;
  decimals: number;
  supply: string;
  mintAuthority: string | null;
  freezeAuthority: string | null;
}

export interface BalanceInfo {
  amount: string;
  uiAmount: number;
  decimals: number;
}

export interface TransferParams {
  mint: string;
  source: string;
  destination: string;
  amount: string;
  decimals?: number;
  owner: import("@solana/web3.js").Signer;
}

export interface CreateAtaParams {
  mint: string;
  owner: string;
  payer?: import("@solana/web3.js").Signer;
}

export interface TransferResult {
  signature: string;
}

export interface CreateAtaResult {
  address: string;
  signature?: string;
  alreadyExists: boolean;
}
