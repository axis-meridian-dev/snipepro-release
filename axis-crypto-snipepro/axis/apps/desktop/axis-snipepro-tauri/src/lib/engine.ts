import { invoke } from "@tauri-apps/api/tauri";
import type {
  BacktestRequestPayload,
  BacktestResultDto,
  BalanceDto,
  EngineConfig,
  EngineOrderRequest,
  MarketDataBatchPayload,
  OrderResponseDto,
  PositionDto,
  SignalDto,
} from "./types";

const COMMANDS = {
  createEngine: "cmd_create_engine",
  updateMarketData: "cmd_update_market_data",
  placeOrder: "cmd_place_order",
  getBalances: "cmd_get_balances",
  getPositions: "cmd_get_positions",
  runBacktest: "cmd_run_backtest",
} as const;

const normalizeError = (err: unknown): Error => {
  if (err instanceof Error) {
    return err;
  }
  if (typeof err === "string") {
    return new Error(err);
  }
  return new Error("Unknown engine error");
};

export async function createEngine(config: EngineConfig): Promise<void> {
  try {
    await invoke(COMMANDS.createEngine, { config });
  } catch (err) {
    throw normalizeError(err);
  }
}

export async function updateMarketData(feed: MarketDataBatchPayload): Promise<SignalDto[]> {
  try {
    return await invoke<SignalDto[]>(COMMANDS.updateMarketData, { feed });
  } catch (err) {
    throw normalizeError(err);
  }
}

export async function placeOrder(request: EngineOrderRequest): Promise<OrderResponseDto> {
  try {
    return await invoke<OrderResponseDto>(COMMANDS.placeOrder, { request });
  } catch (err) {
    throw normalizeError(err);
  }
}

export async function getBalances(): Promise<BalanceDto[]> {
  try {
    return await invoke<BalanceDto[]>(COMMANDS.getBalances);
  } catch (err) {
    throw normalizeError(err);
  }
}

export async function getPositions(): Promise<PositionDto[]> {
  try {
    return await invoke<PositionDto[]>(COMMANDS.getPositions);
  } catch (err) {
    throw normalizeError(err);
  }
}

export async function runBacktest(request: BacktestRequestPayload): Promise<BacktestResultDto> {
  try {
    return await invoke<BacktestResultDto>(COMMANDS.runBacktest, { request });
  } catch (err) {
    throw normalizeError(err);
  }
}
