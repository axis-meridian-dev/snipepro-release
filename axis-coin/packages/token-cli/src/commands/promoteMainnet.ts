import { z } from "zod";
import { CommandContext } from "../types";
import { logInfo, logSuccess } from "../utils/logger";
import { nowIso } from "../utils/time";
import { readEnvFile, writeEnvFile } from "../utils/envfile";

const CONFIRMATION_STRING = "PROMOTE_MAINNET";

const paramsSchema = z.object({
  envFile: z.string().default(".env"),
  confirm: z.string(),
});

export async function promoteMainnetCommand(raw: unknown, ctx: CommandContext) {
  const params = paramsSchema.parse(raw);

  if (ctx.common.cluster !== "mainnet-beta") {
    throw new Error("Set --cluster mainnet-beta for promotion");
  }
  if (!ctx.common.mainnetYes) {
    throw new Error("--mainnet-yes flag required for promotion");
  }
  if (params.confirm !== CONFIRMATION_STRING) {
    throw new Error("Confirmation string mismatch. Type PROMOTE_MAINNET to proceed");
  }

  const plan = ["Update .env to mainnet settings", "Document mainnet promotion in receipts"];

  if (ctx.common.dryRun) {
    plan.forEach((step) => logInfo(`Plan: ${step}`));
    await ctx.writeReceipt({
      op: "promote-mainnet",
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

  const env = await readEnvFile(params.envFile);
  env.SOLANA_CLUSTER = "mainnet-beta";
  env.SOLANA_RPC = ctx.common.rpcUrl;
  env.AXIS_MAINNET_PROMOTED = "1";
  await writeEnvFile(params.envFile, env);
  logSuccess(`Updated ${params.envFile}`);

  await ctx.writeReceipt({
    op: "promote-mainnet",
    timestamp: nowIso(),
    cluster: ctx.common.cluster,
    rpc: ctx.common.rpcUrl,
    params,
    result: { envFile: params.envFile },
    warnings: [],
    errors: [],
    dryRun: false,
  });
}
