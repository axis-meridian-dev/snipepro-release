import { Keypair } from "@solana/web3.js";
import { z } from "zod";
import { CommandContext } from "../types";
import { logInfo, logSuccess } from "../utils/logger";
import { nowIso } from "../utils/time";
import { readEnvFile, writeEnvFile } from "../utils/envfile";
import { loadKeypair, writeKeypair } from "../utils/keypair";
import { formatCommand, Plan } from "../utils/plan";

const paramsSchema = z.object({
  envFile: z.string().default(".env"),
  force: z.boolean().default(false),
  skipEnv: z.boolean().default(false),
});

type InitParams = z.infer<typeof paramsSchema>;

export async function initCommand(raw: unknown, ctx: CommandContext) {
  const params = paramsSchema.parse(raw);
  const plan: Plan = {
    op: "init",
    steps: [
      { title: "Generate signer keypair if needed", command: ["generate-keypair"] },
      {
        title: "Update environment file",
        command: ["write-env", params.envFile],
      },
    ],
  };

  if (ctx.common.dryRun) {
    for (const step of plan.steps) {
      logInfo(`Plan: ${step.title}`);
      logInfo(`  ${formatCommand(step)}`);
    }
    await ctx.writeReceipt({
      op: "init",
      timestamp: nowIso(),
      cluster: ctx.common.cluster,
      rpc: ctx.common.rpcUrl,
      params,
      result: { keypairPath: ctx.common.keypairPath, envFile: params.envFile },
      warnings: [],
      errors: [],
      dryRun: true,
    });
    return;
  }

  const desiredKeypairPath = ctx.common.keypairPath;
  let keypair: Keypair | null;
  try {
    keypair = await loadKeypair(desiredKeypairPath, { required: false });
  } catch (err) {
    throw new Error(`Failed to load keypair: ${(err as Error).message}`);
  }

  if (keypair && !params.force) {
    logInfo(`Using existing keypair at ${desiredKeypairPath}`);
  } else {
    keypair = Keypair.generate();
    await writeKeypair(desiredKeypairPath, keypair.secretKey);
    logSuccess(`Generated new keypair at ${desiredKeypairPath}`);
  }

  if (!params.skipEnv) {
    const env = await readEnvFile(params.envFile);
    env.AXIS_KEYPAIR_PATH = desiredKeypairPath;
    env.SOLANA_CLUSTER = ctx.common.cluster;
    env.SOLANA_RPC = ctx.common.rpcUrl;
    await writeEnvFile(params.envFile, env);
    logSuccess(`Updated ${params.envFile}`);
  } else {
    logInfo("Skipping .env updates as requested");
  }

  await ctx.writeReceipt({
    op: "init",
    timestamp: nowIso(),
    cluster: ctx.common.cluster,
    rpc: ctx.common.rpcUrl,
    params,
    result: {
      keypairPath: desiredKeypairPath,
      publicKey: keypair!.publicKey.toBase58(),
      envFile: params.envFile,
    },
    warnings: [],
    errors: [],
    dryRun: false,
  });
}
