import {
  ExtensionType,
  TOKEN_2022_PROGRAM_ID as TOKEN_2022_PROGRAM,
  createInitializeMintInstruction,
  createInitializeTransferFeeConfigInstruction,
  getMintLen,
} from "@solana/spl-token";
import { Keypair, PublicKey, SystemProgram, Transaction } from "@solana/web3.js";
import { z } from "zod";
import { CommandContext } from "../types";
import { logInfo, logSuccess, logWarn } from "../utils/logger";
import { nowIso } from "../utils/time";
import { loadKeypair } from "../utils/keypair";
import { createConnection } from "../utils/connection";
import { sendTransaction } from "../utils/transaction";
import { upsertMetadata } from "../utils/metadata";

const paramsSchema = z.object({
  decimals: z.coerce.number().int().min(0).max(9).default(9),
  mintAuthority: z.string().optional(),
  freezeAuthority: z.string().optional(),
  name: z.string().max(32).optional(),
  symbol: z.string().max(10).optional(),
  uri: z.string().url().optional(),
  transferFeeBasisPoints: z.coerce.number().int().min(0).max(2500).default(0),
  transferFeeMax: z.coerce.number().int().min(0).default(0),
});

export async function mintCommand(raw: unknown, ctx: CommandContext) {
  const params = paramsSchema.parse(raw);
  const planDescription = [
    "Create mint account with Token-2022 program",
    "Initialise mint and transfer fee config",
  ];
  if (params.name || params.symbol || params.uri) {
    planDescription.push("Write token metadata using Metaplex Token Metadata program");
  }

  if (ctx.common.dryRun) {
    for (const step of planDescription) {
      logInfo(`Plan: ${step}`);
    }
    await ctx.writeReceipt({
      op: "mint-create",
      timestamp: nowIso(),
      cluster: ctx.common.cluster,
      rpc: ctx.common.rpcUrl,
      params,
      result: { plan: planDescription },
      warnings: [],
      errors: [],
      dryRun: true,
    });
    return;
  }

  const payer = await loadKeypair(ctx.common.keypairPath, { required: true });
  const connection = createConnection(ctx.common.rpcUrl);

  const mintAuthorityPubkey = params.mintAuthority
    ? new PublicKey(params.mintAuthority)
    : payer.publicKey;
  const freezeAuthorityPubkey = params.freezeAuthority
    ? new PublicKey(params.freezeAuthority)
    : payer.publicKey;

  const mintKeypair = Keypair.generate();
  const mintLen = getMintLen([ExtensionType.TransferFeeConfig]);
  const rent = await connection.getMinimumBalanceForRentExemption(mintLen);
  const transaction = new Transaction();
  transaction.add(
    SystemProgram.createAccount({
      fromPubkey: payer.publicKey,
      newAccountPubkey: mintKeypair.publicKey,
      lamports: rent,
      space: mintLen,
      programId: TOKEN_2022_PROGRAM,
    })
  );

  transaction.add(
    createInitializeTransferFeeConfigInstruction(
      mintKeypair.publicKey,
      mintAuthorityPubkey,
      mintAuthorityPubkey,
      params.transferFeeBasisPoints,
      BigInt(params.transferFeeMax),
      TOKEN_2022_PROGRAM
    )
  );

  transaction.add(
    createInitializeMintInstruction(
      mintKeypair.publicKey,
      params.decimals,
      mintAuthorityPubkey,
      freezeAuthorityPubkey,
      TOKEN_2022_PROGRAM
    )
  );

  const signature = await sendTransaction(connection, transaction, payer, [mintKeypair]);
  logSuccess(`Mint created ${mintKeypair.publicKey.toBase58()}`);

  const warnings: string[] = [];
  if (params.name || params.symbol || params.uri) {
    try {
      await upsertMetadata({
        connection,
        payer,
        mintAuthority: mintAuthorityPubkey,
        mint: mintKeypair.publicKey,
        name: params.name,
        symbol: params.symbol,
        uri: params.uri,
      });
      logSuccess("Metadata updated");
    } catch (err) {
      warnings.push(`Metadata update failed: ${(err as Error).message}`);
      logWarn(warnings[warnings.length - 1]);
    }
  }

  await ctx.writeReceipt({
    op: "mint-create",
    timestamp: nowIso(),
    cluster: ctx.common.cluster,
    rpc: ctx.common.rpcUrl,
    params,
    result: {
      mintAddress: mintKeypair.publicKey.toBase58(),
      signature,
    },
    warnings,
    errors: [],
    dryRun: false,
  });
}
