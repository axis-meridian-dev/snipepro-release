/* eslint-disable @typescript-eslint/no-var-requires */
import { z } from "zod";

const addon = require("@axis/engine");

const BacktestRequestSchema = z.object({
  config: z.unknown(),
  data: z.unknown(),
  seed: z.number().optional(),
  settings: z.unknown(),
});

type BacktestRequest = z.infer<typeof BacktestRequestSchema>;

type EngineHandle = unknown;

let engineHandle: EngineHandle | null = null;

export function ensureEngine(config: unknown): void {
  if (!engineHandle) {
    engineHandle = addon.createEngine(JSON.stringify(config));
  }
}

export function runBacktest(request: BacktestRequest) {
  const payload = BacktestRequestSchema.parse(request);
  return JSON.parse(addon.backtest(JSON.stringify(payload)));
}

export function updateMarket(feed: unknown) {
  if (!engineHandle) {
    throw new Error("Engine not initialised");
  }
  return JSON.parse(addon.updateMarketData(engineHandle, JSON.stringify(feed)));
}
