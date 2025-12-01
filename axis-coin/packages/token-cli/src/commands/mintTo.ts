import {
  TOKEN_2022_PROGRAM_ID as TOKEN_2022_PROGRAM,
  createMintToCheckedInstruction,
  getAccount,
  getMint,
} from "@solana/spl-token";
import { PublicKey, Transaction } from "@solana/web3.js";
import BN from "bn.js";
import { z } from "zod";
import { CommandContext } from "../types";
import { logInfo, logSuccess } from "../utils/logger";
import { nowIso } from "../utils/time";
import { loadKeypair } from "../utils/keypair";
import { createConnection } from "../utils/connection";
import { sendTransaction } from "../utils/transaction";

const paramsSchema = z.object({
  mint: z.string(),
  destination: z.string(),
  amount: z.string(),
  decimals: z.coerce.number().int().min(0).max(9).optional(),
});

export async function mintToCommand(raw: unknown, ctx: CommandContext) {
  const params = paramsSchema.parse(raw);
  const plan = ["Mint tokens to destination account"];

  if (ctx.common.dryRun) {
    plan.forEach((step) => logInfo(`Plan: ${step}`));
    await ctx.writeReceipt({
      op: "mint-to",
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
  const destination = new PublicKey(params.destination);

  const mintInfo = await getMint(connection, mint, undefined, TOKEN_2022_PROGRAM);
  const decimals = params.decimals ?? mintInfo.decimals;
  const amount = amountToSmallestUnit(params.amount, decimals);

  await getAccount(connection, destination, undefined, TOKEN_2022_PROGRAM);

  const transaction = new Transaction().add(
    createMintToCheckedInstruction(
      mint,
      destination,
      payer.publicKey,
      amount,
      decimals,
      [],
      TOKEN_2022_PROGRAM
    )
  );

  const signature = await sendTransaction(connection, transaction, payer);
  logSuccess(`Minted ${params.amount} tokens to ${destination.toBase58()}`);

  await ctx.writeReceipt({
    op: "mint-to",
    timestamp: nowIso(),
    cluster: ctx.common.cluster,
    rpc: ctx.common.rpcUrl,
    params: {
      ...params,
      decimals,
    },
    result: {
      signature,
    },
    warnings: [],
    errors: [],
    dryRun: false,
  });
}

function amountToSmallestUnit(amount: string, decimals: number): bigint {
  const [whole, fraction = ""] = amount.split(".");
  const sanitizedFraction = fraction.padEnd(decimals, "0").slice(0, decimals);
  const wholeBn = new BN(whole || "0");
  const wholeScaled = wholeBn.mul(new BN(10).pow(new BN(decimals)));
  const fractionBn = new BN(sanitizedFraction || "0");
  return BigInt(wholeScaled.add(fractionBn).toString());
}
