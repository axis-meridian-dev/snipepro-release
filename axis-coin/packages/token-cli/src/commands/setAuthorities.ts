
import {
  AuthorityType,
  TOKEN_2022_PROGRAM_ID as TOKEN_2022_PROGRAM,
  createSetAuthorityInstruction,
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
  mintAuthority: z.string().optional(),
  freezeAuthority: z.string().optional(),
  transferFeeAuthority: z.string().optional(),
});

export async function setAuthoritiesCommand(raw: unknown, ctx: CommandContext) {
  const params = paramsSchema.parse(raw);
  const planned = [] as string[];
  if (params.mintAuthority !== undefined) planned.push("Update mint authority");
  if (params.freezeAuthority !== undefined) planned.push("Update freeze authority");
  if (params.transferFeeAuthority !== undefined) planned.push("Update transfer-fee authority");

  if (planned.length === 0) {
    throw new Error("Provide at least one authority flag to update");
  }

  if (ctx.common.dryRun) {
    planned.forEach((step) => logInfo(`Plan: ${step}`));
    await ctx.writeReceipt({
      op: "set-authorities",
      timestamp: nowIso(),
      cluster: ctx.common.cluster,
      rpc: ctx.common.rpcUrl,
      params,
      result: { plan: planned },
      warnings: [],
      errors: [],
      dryRun: true,
    });
    return;
  }

  const payer = await loadKeypair(ctx.common.keypairPath, { required: true });
  const connection = createConnection(ctx.common.rpcUrl);
  const mint = new PublicKey(params.mint);
  const transaction = new Transaction();

  const maybeAdd = (authority: AuthorityType, target?: string) => {
    if (target === undefined) return;
    const newAuthority = parseAuthority(target);
    transaction.add(
      createSetAuthorityInstruction(
        mint,
        payer.publicKey,
        authority,
        newAuthority,
        [],
        TOKEN_2022_PROGRAM
      )
    );
  };

  maybeAdd(AuthorityType.MintTokens, params.mintAuthority);
  maybeAdd(AuthorityType.FreezeAccount, params.freezeAuthority);
  maybeAdd(AuthorityType.TransferFeeConfig, params.transferFeeAuthority);

  const signature = await sendTransaction(connection, transaction, payer);
  logSuccess("Authorities updated");

  await ctx.writeReceipt({
    op: "set-authorities",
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

function parseAuthority(input: string): PublicKey | null {
  if (input.toLowerCase() === "none" || input.toLowerCase() === "null") {
    return null;
  }
  return new PublicKey(input);
}
