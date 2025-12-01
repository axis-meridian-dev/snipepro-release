import { CommonFlags } from "./utils/options";
import { Plan } from "./utils/plan";
import { Receipt } from "./utils/receipt";

export interface CommandContext {
  common: CommonFlags;
  writeReceipt: <TParams, TResult>(receipt: Receipt<TParams, TResult>) => Promise<void>;
}

export interface CommandHandler<TParams = Record<string, unknown>, TResult = Record<string, unknown>> {
  (params: TParams, context: CommandContext): Promise<TResult>;
}

export interface CommandSpec<TParams> {
  name: string;
  description: string;
  buildPlan: (params: TParams, ctx: CommandContext) => Plan;
  execute?: (params: TParams, ctx: CommandContext) => Promise<Record<string, unknown>>;
}
