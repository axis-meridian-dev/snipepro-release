import fs from "fs-extra";
import path from "path";
import { receiptPath } from "./paths";

export interface Receipt<TParams = unknown, TResult = unknown> {
  op: string;
  timestamp: string;
  cluster: string;
  rpc: string;
  params: TParams;
  result: TResult;
  warnings: string[];
  errors: string[];
  dryRun: boolean;
}

export async function writeReceipt(receipt: Receipt): Promise<void> {
  const target = receiptPath();
  await fs.ensureDir(path.dirname(target));
  await fs.writeJson(target, receipt, { spaces: 2 });
}
