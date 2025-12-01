import fs from "fs-extra";
import path from "path";
import { expandHome } from "./options";

export type EnvMap = Record<string, string>;

export async function readEnvFile(filePath: string): Promise<EnvMap> {
  const expanded = expandHome(filePath);
  const exists = await fs.pathExists(expanded);
  if (!exists) {
    return {};
  }
  const content = await fs.readFile(expanded, "utf-8");
  const entries: EnvMap = {};
  for (const line of content.split(/\r?\n/)) {
    if (!line || line.trim().startsWith("#")) continue;
    const [key, ...rest] = line.split("=");
    if (!key) continue;
    entries[key.trim()] = rest.join("=").trim();
  }
  return entries;
}

export async function writeEnvFile(filePath: string, env: EnvMap): Promise<void> {
  const expanded = expandHome(filePath);
  await fs.ensureDir(path.dirname(expanded));
  const lines = Object.keys(env)
    .sort()
    .map((key) => `${key}=${env[key]}`);
  await fs.writeFile(expanded, `${lines.join("\n")}\n`);
}
