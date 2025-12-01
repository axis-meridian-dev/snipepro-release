import { CommandResult, runCommand } from "./spawn";
import { Plan, PlanStep, formatCommand } from "./plan";
import { logInfo, logSuccess, logWarn } from "./logger";

export interface ExecuteOptions {
  dryRun: boolean;
  env?: NodeJS.ProcessEnv;
}

export interface PlanExecutionOutcome {
  steps: Array<{
    step: PlanStep;
    result: CommandResult | null;
  }>;
}

export function executePlan(plan: Plan, options: ExecuteOptions): PlanExecutionOutcome {
  const outcome: PlanExecutionOutcome = { steps: [] };

  if (options.dryRun) {
    logInfo(`Dry run for operation ${plan.op}`);
    for (const step of plan.steps) {
      if (step.skipOnDryRun) {
        logWarn(`Skipping step '${step.title}' (not required in dry-run)`);
        outcome.steps.push({ step, result: null });
        continue;
      }
      logInfo(`Plan: ${step.title}`);
      logInfo(`  ${formatCommand(step)}`);
      outcome.steps.push({ step, result: null });
    }
    return outcome;
  }

  for (const step of plan.steps) {
    logInfo(`Running: ${step.title}`);
    const result = runCommand(step.command[0], step.command.slice(1), {
      env: { ...options.env, ...step.env },
    });
    outcome.steps.push({ step, result });
    if (!result.ok) {
      throw new Error(
        `Command failed (${formatCommand(step)}): ${result.stderr || result.stdout}`
      );
    }
    logSuccess(result.stdout.trim().split("\n").filter(Boolean).at(-1) ?? step.title);
  }
  return outcome;
}
