import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  TOKEN_2022_PROGRAM_ID as TOKEN_2022_PROGRAM,
  createAssociatedTokenAccountInstruction,
  getAccount,
  getAssociatedTokenAddress,
} from "@solana/spl-token";
import { PublicKey, Transaction } from "@solana/web3.js";
import { z } from "zod";
import { CommandContext } from "../types";
import { logInfo, logSuccess } from "../utils/logger";
import { nowIso } from "../utils/time";
import { loadKeypair } from "../utils/keypair";
import { createConnection } from "../utils/connection";
import { sendTransaction } from "../utils/transaction";

const paramsSchema = z.object({
  mint: z.string(),
  owner: z.string().optional(),
});

export async function createAtaCommand(raw: unknown, ctx: CommandContext) {
  const params = paramsSchema.parse(raw);
  const plan = ["Create associated token account"];

  if (ctx.common.dryRun) {
    plan.forEach((step) => logInfo(`Plan: ${step}`));
    await ctx.writeReceipt({
      op: "create-ata",
      timestamp: nowIso(),
      cluster: ctx.common.cluster,
      rpc: ctx.common.rpcUrl,
      params,
      result: { plan },
      warnings: [],
      errors: [],
      dryRun: true,
    });
    return;
  }

  const payer = await loadKeypair(ctx.common.keypairPath, { required: true });
  const connection = createConnection(ctx.common.rpcUrl);
  const mint = new PublicKey(params.mint);
  const owner = params.owner ? new PublicKey(params.owner) : payer.publicKey;
  const ata = await getAssociatedTokenAddress(mint, owner, false, TOKEN_2022_PROGRAM, ASSOCIATED_TOKEN_PROGRAM_ID);

  try {
    await getAccount(connection, ata, undefined, TOKEN_2022_PROGRAM);
    logInfo(`ATA already exists at ${ata.toBase58()}`);
  } catch {
    const transaction = new Transaction().add(
      createAssociatedTokenAccountInstruction(
        payer.publicKey,
        ata,
        owner,
        mint,
        TOKEN_2022_PROGRAM,
        ASSOCIATED_TOKEN_PROGRAM_ID
      )
    );
    const signature = await sendTransaction(connection, transaction, payer);
    logSuccess(`ATA created ${ata.toBase58()}`);

    await ctx.writeReceipt({
      op: "create-ata",
      timestamp: nowIso(),
      cluster: ctx.common.cluster,
      rpc: ctx.common.rpcUrl,
      params,
      result: {
        ata: ata.toBase58(),
        signature,
      },
      warnings: [],
      errors: [],
      dryRun: false,
    });
    return;
  }

  await ctx.writeReceipt({
    op: "create-ata",
    timestamp: nowIso(),
    cluster: ctx.common.cluster,
    rpc: ctx.common.rpcUrl,
    params,
    result: {
      ata: ata.toBase58(),
      signature: null,
      note: "Account already existed",
    },
    warnings: [],
    errors: [],
    dryRun: false,
  });
}
