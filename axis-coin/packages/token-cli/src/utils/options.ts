import { z } from "zod";

export const clusterSchema = z.enum(["devnet", "testnet", "mainnet-beta"]);

export function defaultRpcForCluster(cluster: string): string {
  switch (cluster) {
    case "testnet":
      return "https://api.testnet.solana.com";
    case "mainnet-beta":
      return "https://api.mainnet-beta.solana.com";
    case "devnet":
    default:
      return "https://api.devnet.solana.com";
  }
}

export interface CommonFlags {
  cluster: "devnet" | "testnet" | "mainnet-beta";
  rpcUrl: string;
  keypairPath: string;
  feePayer?: string;
  dryRun: boolean;
  json: boolean;
  mainnetYes: boolean;
}

export const commonFlagSchema = z.object({
  cluster: clusterSchema.default("devnet"),
  rpcUrl: z.string().url().optional(),
  keypair: z.string().default("~/.config/solana/id.json"),
  feePayer: z.string().optional(),
  dryRun: z.boolean().default(false),
  json: z.boolean().default(false),
  mainnetYes: z.boolean().default(false),
});

export function resolveCommonFlags(input: z.input<typeof commonFlagSchema>): CommonFlags {
  const parsed = commonFlagSchema.parse(input);
  const rpcUrl = parsed.rpcUrl ?? defaultRpcForCluster(parsed.cluster);
  const keypairPath = expandHome(parsed.keypair);
  const feePayer = parsed.feePayer ? expandHome(parsed.feePayer) : undefined;
  return {
    cluster: parsed.cluster,
    rpcUrl,
    keypairPath,
    feePayer,
    dryRun: parsed.dryRun,
    json: parsed.json,
    mainnetYes: parsed.mainnetYes,
  };
}

export function expandHome(filePath: string): string {
  if (filePath.startsWith("~")) {
    return filePath.replace("~", process.env.HOME ?? process.env.USERPROFILE ?? "");
  }
  return filePath;
}
