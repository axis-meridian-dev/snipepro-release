import shellQuote from "shell-quote";

export interface PlanStep {
  title: string;
  command: string[];
  env?: Record<string, string>;
  skipOnDryRun?: boolean;
}

export interface Plan {
  op: string;
  steps: PlanStep[];
}

export function formatCommand(step: PlanStep): string {
  const quoted = shellQuote.quote(step.command);
  return step.env && Object.keys(step.env).length > 0
    ? `${Object.entries(step.env)
        .map(([key, value]) => `${key}=${shellQuote.quote([value])}`)
        .join(" ")} ${quoted}`
    : quoted;
}
