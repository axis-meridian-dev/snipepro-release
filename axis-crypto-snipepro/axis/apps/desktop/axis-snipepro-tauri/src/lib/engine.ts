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
  runBacktestViaNode: "cmd_run_backtest_node",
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
    // For now, delegate to the Node binding via Tauri, using the
    // canonical sample config + CSV fixture on disk.
    const raw = await invoke<unknown>(COMMANDS.runBacktestViaNode);
    return normalizeBacktestResult(raw);
  } catch (err) {
    throw normalizeError(err);
  }
}

const toDecimalString = (value: unknown): string => {
  if (typeof value === "string") return value;
  if (typeof value === "number") return value.toString();
  if (value == null) return "0";
  return String(value);
};

const normalizeBacktestResult = (raw: unknown): BacktestResultDto => {
  if (!raw || typeof raw !== "object") {
    throw new Error("Invalid backtest result from Node binding");
  }

  const anyResult = raw as any;
  const metricsSrc = anyResult.metrics ?? {};

  const metrics: BacktestMetricsDto = {
    totalReturn: toDecimalString(metricsSrc.totalReturn ?? metricsSrc.total_return),
    annualizedReturn: toDecimalString(
      metricsSrc.annualizedReturn ?? metricsSrc.annualized_return
    ),
    sharpe: toDecimalString(
      metricsSrc.sharpe ?? metricsSrc.sharpeRatio ?? metricsSrc.sharpe_ratio
    ),
    maxDrawdown: toDecimalString(
      metricsSrc.maxDrawdown ?? metricsSrc.max_drawdown
    ),
    winRate: toDecimalString(metricsSrc.winRate ?? metricsSrc.win_rate),
  };

  const balances: BalanceDto[] = Array.isArray(anyResult.balances)
    ? anyResult.balances.map((b: any) => ({
        asset: String(b.asset ?? ""),
        free: toDecimalString(b.free),
        locked: toDecimalString(b.locked),
        value: toDecimalString(b.value),
      }))
    : [];

  const trades: BacktestTradeDto[] = Array.isArray(anyResult.trades)
    ? anyResult.trades.map((t: any) => ({
        tradeId: String(t.tradeId ?? t.id ?? ""),
        orderId: String(t.orderId ?? ""),
        ts: String(t.ts ?? ""),
        side: t.side ?? "buy",
        qty: toDecimalString(t.qty),
        price: toDecimalString(t.price),
        fee: toDecimalString(t.fee),
        slippageBps: t.slippageBps != null ? toDecimalString(t.slippageBps) : undefined,
        metadata: (t.metadata as Record<string, unknown>) ?? {},
      }))
    : [];

  const equityCurve: EquityPointDto[] = Array.isArray(anyResult.equity_curve ?? anyResult.equityCurve)
    ? (anyResult.equity_curve ?? anyResult.equityCurve).map((p: any) => ({
        ts: String(p.ts ?? ""),
        equity: toDecimalString(p.equity ?? p.value),
      }))
    : [];

  const signals: SignalDto[] = Array.isArray(anyResult.signals)
    ? anyResult.signals.map((s: any) => ({
        id: String(s.id ?? ""),
        ts: String(s.ts ?? ""),
        type: s.type ?? "neutral",
        value: toDecimalString(s.value),
        strength: toDecimalString(s.strength),
        metadata: (s.metadata as Record<string, unknown>) ?? {},
      }))
    : [];

  const logs: string[] = Array.isArray(anyResult.logs)
    ? anyResult.logs.map((l: any) => String(l))
    : [];

  return {
    metrics,
    balances,
    trades,
    equityCurve,
    signals,
    logs,
  };
};
