import { PublicKey } from "@solana/web3.js";
import { z } from "zod";
import { CommandContext } from "../types";
import { logInfo, logSuccess } from "../utils/logger";
import { nowIso } from "../utils/time";
import { loadKeypair } from "../utils/keypair";
import { createConnection } from "../utils/connection";
import { upsertMetadata } from "../utils/metadata";

const paramsSchema = z.object({
  mint: z.string(),
  name: z.string().max(32).optional(),
  symbol: z.string().max(10).optional(),
  uri: z.string().url().optional(),
});

export async function metadataCommand(raw: unknown, ctx: CommandContext) {
  const params = paramsSchema.parse(raw);
  if (!params.name && !params.symbol && !params.uri) {
    throw new Error("Specify at least one of --name, --symbol, or --uri");
  }

  const plan = ["Update token metadata via Metaplex program"];

  if (ctx.common.dryRun) {
    plan.forEach((step) => logInfo(`Plan: ${step}`));
    await ctx.writeReceipt({
      op: "metadata-set",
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

  await upsertMetadata({
    connection,
    payer,
    mintAuthority: payer.publicKey,
    mint,
    name: params.name,
    symbol: params.symbol,
    uri: params.uri,
  });

  logSuccess("Metadata updated");

  await ctx.writeReceipt({
    op: "metadata-set",
    timestamp: nowIso(),
    cluster: ctx.common.cluster,
    rpc: ctx.common.rpcUrl,
    params,
    result: { mint: mint.toBase58() },
    warnings: [],
    errors: [],
    dryRun: false,
  });
}
