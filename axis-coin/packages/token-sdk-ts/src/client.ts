import { Connection, Commitment, PublicKey, Signer, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";
import {
  TOKEN_2022_PROGRAM_ID as TOKEN_2022_PROGRAM,
  ASSOCIATED_TOKEN_PROGRAM_ID,
  getMint,
  getAccount,
  getAssociatedTokenAddress,
  createAssociatedTokenAccountInstruction,
  createTransferCheckedInstruction,
} from "@solana/spl-token";
import { AxisClientOptions, BalanceInfo, CreateAtaParams, CreateAtaResult, MintInfo, TransferParams, TransferResult } from "./types";
import { parseAmount } from "./utils";
import { withRetry } from "./retry";

const DEFAULT_RPC = "https://api.devnet.solana.com";

export class AxisClient {
  private readonly connection: Connection;
  private readonly commitment: Commitment;
  private readonly retryAttempts: number;
  private readonly retryMinTimeout: number;
  private readonly retryMaxTimeout: number;

  constructor(options: AxisClientOptions = {}) {
    this.commitment = options.commitment ?? "confirmed";
    this.connection = new Connection(options.rpcUrl ?? DEFAULT_RPC, this.commitment);
    this.retryAttempts = options.retry?.attempts ?? 3;
    this.retryMinTimeout = options.retry?.minTimeoutMs ?? 250;
    this.retryMaxTimeout = options.retry?.maxTimeoutMs ?? 1500;
  }

  get rpcUrl(): string {
    return this.connection.rpcEndpoint;
  }

  async getMintInfo(mintAddress: string): Promise<MintInfo> {
    const mintPubkey = new PublicKey(mintAddress);
    const mint = await this.run(() => getMint(this.connection, mintPubkey, this.commitment, TOKEN_2022_PROGRAM));
    return {
      address: mintPubkey.toBase58(),
      decimals: mint.decimals,
      supply: mint.supply.toString(),
      mintAuthority: mint.mintAuthority ? mint.mintAuthority.toBase58() : null,
      freezeAuthority: mint.freezeAuthority ? mint.freezeAuthority.toBase58() : null,
    };
  }

  async getBalance(accountAddress: string): Promise<BalanceInfo> {
    const accountPubkey = new PublicKey(accountAddress);
    const balance = await this.run(() => this.connection.getTokenAccountBalance(accountPubkey, this.commitment));
    return {
      amount: balance.amount,
      uiAmount: balance.value.uiAmount ?? Number(balance.amount) / 10 ** balance.value.decimals,
      decimals: balance.value.decimals,
    };
  }

  async createAssociatedTokenAccount(params: CreateAtaParams): Promise<CreateAtaResult> {
    const payer = params.payer;
    if (!payer) {
      throw new Error("payer signer required to create associated token account");
    }
    const mint = new PublicKey(params.mint);
    const owner = new PublicKey(params.owner);
    const ata = await getAssociatedTokenAddress(mint, owner, false, TOKEN_2022_PROGRAM, ASSOCIATED_TOKEN_PROGRAM_ID);

    try {
      await this.run(() => getAccount(this.connection, ata, this.commitment, TOKEN_2022_PROGRAM));
      return { address: ata.toBase58(), alreadyExists: true };
    } catch {
      const tx = new Transaction().add(
        createAssociatedTokenAccountInstruction(
          payer.publicKey,
          ata,
          owner,
          mint,
          TOKEN_2022_PROGRAM,
          ASSOCIATED_TOKEN_PROGRAM_ID
        )
      );
      const signature = await sendAndConfirmTransaction(this.connection, tx, [payer], {
        commitment: this.commitment,
      });
      return { address: ata.toBase58(), signature, alreadyExists: false };
    }
  }

  async transfer(params: TransferParams): Promise<TransferResult> {
    const owner = params.owner;
    const mint = new PublicKey(params.mint);
    const source = new PublicKey(params.source);
    const destination = new PublicKey(params.destination);

    const mintInfo = await this.run(() => getMint(this.connection, mint, this.commitment, TOKEN_2022_PROGRAM));
    const decimals = params.decimals ?? mintInfo.decimals;
    const amount = parseAmount(params.amount, decimals);

    const tx = new Transaction().add(
      createTransferCheckedInstruction(
        source,
        mint,
        destination,
        owner.publicKey,
        amount,
        decimals,
        [],
        TOKEN_2022_PROGRAM
      )
    );

    const signature = await sendAndConfirmTransaction(this.connection, tx, [owner], {
      commitment: this.commitment,
    });
    return { signature }
  }

  private async run<T>(fn: () => Promise<T>): Promise<T> {
    return withRetry(fn, {
      retries: this.retryAttempts,
      minTimeout: this.retryMinTimeout,
      maxTimeout: this.retryMaxTimeout,
    });
  }
}
