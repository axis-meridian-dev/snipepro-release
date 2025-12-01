import { TOKEN_2022_PROGRAM_ID as TOKEN_2022_PROGRAM, createFreezeAccountInstruction } from "@solana/spl-token";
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
  account: z.string(),
});

export async function freezeAccountCommand(raw: unknown, ctx: CommandContext) {
  const params = paramsSchema.parse(raw);
  const plan = ["Freeze token account"];

  if (ctx.common.dryRun) {
    plan.forEach((step) => logInfo(`Plan: ${step}`));
    await ctx.writeReceipt({
      op: "freeze",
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
  const account = new PublicKey(params.account);

  const transaction = new Transaction().add(
    createFreezeAccountInstruction(account, mint, payer.publicKey, [], TOKEN_2022_PROGRAM)
  );
  const signature = await sendTransaction(connection, transaction, payer);
  logSuccess(`Account frozen ${account.toBase58()}`);

  await ctx.writeReceipt({
    op: "freeze",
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
