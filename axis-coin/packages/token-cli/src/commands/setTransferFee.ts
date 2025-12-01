import { TOKEN_2022_PROGRAM_ID as TOKEN_2022_PROGRAM, createSetTransferFeeInstruction } from "@solana/spl-token";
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
  basisPoints: z.coerce.number().int().min(0).max(2500),
  maxFee: z.coerce.number().int().min(0),
});

export async function setTransferFeeCommand(raw: unknown, ctx: CommandContext) {
  const params = paramsSchema.parse(raw);
  const plan = ["Update transfer fee configuration"];

  if (ctx.common.dryRun) {
    plan.forEach((step) => logInfo(`Plan: ${step}`));
    await ctx.writeReceipt({
      op: "set-transfer-fee",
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

  const transaction = new Transaction().add(
    createSetTransferFeeInstruction(
      mint,
      payer.publicKey,
      params.basisPoints,
      BigInt(params.maxFee),
      TOKEN_2022_PROGRAM
    )
  );

  const signature = await sendTransaction(connection, transaction, payer);
  logSuccess("Transfer fee updated");

  await ctx.writeReceipt({
    op: "set-transfer-fee",
    timestamp: nowIso(),
    cluster: ctx.common.cluster,
    rpc: ctx.common.rpcUrl,
    params,
    result: { signature },
    warnings: [],
    errors: [],
    dryRun: false,
  });
}
