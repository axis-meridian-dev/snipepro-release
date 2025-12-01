import { spawnSync, SpawnSyncReturns } from "child_process";

export interface RunCommandOptions {
  cwd?: string;
  env?: NodeJS.ProcessEnv;
}

export interface CommandResult {
  ok: boolean;
  stdout: string;
  stderr: string;
  status: number | null;
}

export function runCommand(
  command: string,
  args: string[],
  options: RunCommandOptions = {}
): CommandResult {
  const result: SpawnSyncReturns<Buffer> = spawnSync(command, args, {
    cwd: options.cwd,
    env: {
      ...process.env,
      ...options.env,
    },
    encoding: "utf-8",
  });

  return {
    ok: result.status === 0,
    stdout: result.stdout?.toString() ?? "",
    stderr: result.stderr?.toString() ?? "",
    status: result.status,
  };
}
