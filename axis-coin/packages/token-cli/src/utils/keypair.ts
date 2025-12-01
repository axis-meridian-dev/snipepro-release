import fs from "fs-extra";
import path from "path";
import { Keypair } from "@solana/web3.js";
import { expandHome } from "./options";

export interface LoadKeypairOptions {
  required?: boolean;
  allowCreate?: boolean;
}

export async function loadKeypair(
  filePath: string,
  options: LoadKeypairOptions = { required: true }
): Promise<Keypair | null> {
  const expanded = expandHome(filePath);
  const exists = await fs.pathExists(expanded);
  if (!exists) {
    if (options.allowCreate) {
      const kp = Keypair.generate();
      await writeKeypair(expanded, kp.secretKey);
      return kp;
    }
    if (options.required) {
      throw new Error(`Keypair not found at ${expanded}`);
    }
    return null;
  }
  const secret = await fs.readJSON(expanded);
  if (!Array.isArray(secret)) {
    throw new Error(`Invalid keypair file: ${expanded}`);
  }
  const secretKey = Uint8Array.from(secret);
  return Keypair.fromSecretKey(secretKey);
}

export async function writeKeypair(filePath: string, secretKey: Uint8Array): Promise<void> {
  const expanded = expandHome(filePath);
  await fs.ensureDir(path.dirname(expanded));
  await fs.writeJson(expanded, Array.from(secretKey), { spaces: 2, mode: 0o600 });
}
