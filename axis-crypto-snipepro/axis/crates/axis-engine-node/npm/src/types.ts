import { z } from "zod";

export const DecimalSchema = z.union([z.string(), z.number()]).transform((value) =>
  typeof value === "number" ? value : Number(value)
);

export const indicatorConfigSchema = z.object({
  smaPeriods: z.array(z.number().int().positive()),
  emaPeriods: z.array(z.number().int().positive()),
  rsi: z.object({
    period: z.number().int().positive(),
    overbought: DecimalSchema,
    oversold: DecimalSchema,
  }),
  macd: z.object({
    fastPeriod: z.number().int().positive(),
    slowPeriod: z.number().int().positive(),
    signalPeriod: z.number().int().positive(),
  }),
  vwap: z.object({ window: z.number().int().positive() }),
  atr: z.object({ period: z.number().int().positive() }),
  momentum: z.object({ period: z.number().int().positive() }),
  volume: z.object({
    window: z.number().int().positive(),
    threshold: DecimalSchema.nullable().optional(),
  }),
});

export const positionSizingSchema = z.object({
  mode: z.enum(["fixed_notional", "percent_equity", "kelly_fraction"]),
  notionalCap: DecimalSchema,
  riskPerTrade: DecimalSchema,
  maxUnits: DecimalSchema,
});

export const riskConfigSchema = z.object({
  maxSlippageBps: z.number().int().nonnegative(),
  dailyLossCap: DecimalSchema,
  perTradeLossCap: DecimalSchema,
  maxPositionNotional: DecimalSchema,
  maxPositionQty: DecimalSchema,
  stopLoss: z
    .object({
      trigger: z.enum(["percent", "absolute", "atr_multiple"]),
      value: DecimalSchema,
    })
    .nullable()
    .optional(),
  takeProfit: z
    .object({
      trigger: z.enum(["percent", "absolute", "atr_multiple"]),
      value: DecimalSchema,
    })
    .nullable()
    .optional(),
  positionSizing: positionSizingSchema,
  riskFlags: z.array(z.enum(["halt_trading", "cooldown", "manual_review"])).default([]),
  maxConcurrentOrders: z.number().int().nonnegative().default(0),
});

export const engineConfigSchema = z.object({
  symbol: z.string(),
  baseAsset: z.string(),
  quoteAsset: z.string(),
  precision: z.number().int().nonnegative(),
  lotSize: DecimalSchema,
  indicators: indicatorConfigSchema,
  risk: riskConfigSchema,
  telemetry: z
    .object({
      enabled: z.boolean().default(false),
      destination: z.string().nullable().optional(),
    })
    .default({ enabled: false }),
});

export type EngineConfig = z.infer<typeof engineConfigSchema>;

export const candleSchema = z.object({
  ts: z.string(),
  open: DecimalSchema,
  high: DecimalSchema,
  low: DecimalSchema,
  close: DecimalSchema,
  volume: DecimalSchema,
});

export const quoteSchema = z.object({
  ts: z.string(),
  bid: DecimalSchema,
  ask: DecimalSchema,
  bidSize: DecimalSchema,
  askSize: DecimalSchema,
});

export const orderBookLevelSchema = z.object({
  price: DecimalSchema,
  qty: DecimalSchema,
});

export const orderBookSnapshotSchema = z.object({
  ts: z.string(),
  bids: z.array(orderBookLevelSchema),
  asks: z.array(orderBookLevelSchema),
});

export const marketDataBatchSchema = z.object({
  candles: z.array(candleSchema).default([]),
  quotes: z.array(quoteSchema).default([]),
  orderBook: orderBookSnapshotSchema.nullable().optional(),
});

export type MarketDataBatch = z.infer<typeof marketDataBatchSchema>;

export const orderRequestSchema = z.object({
  id: z.string(),
  side: z.enum(["buy", "sell"]),
  qty: DecimalSchema,
  price: DecimalSchema,
  tif: z.enum(["ioc", "fok", "gtc"]).default("gtc"),
  metadata: z.record(z.any()).default({}),
});

export type OrderRequest = z.infer<typeof orderRequestSchema>;

export interface OrderResponse {
  id: string;
  status: "accepted" | "rejected" | "filled" | "partial";
  filledQty: string;
  avgFillPrice: string;
  fees: string;
  message?: string;
}

export interface Balance {
  asset: string;
  free: string;
  locked: string;
}

export interface Position {
  symbol: string;
  qty: string;
  entryPrice: string;
  markPrice: string;
  unrealizedPnl: string;
}

export interface Signal {
  id: string;
  ts: string;
  type: "buy" | "sell" | "neutral";
  value: string;
  strength: string;
  metadata: Record<string, unknown>;
}

export interface BacktestSettings {
  initialEquity: string;
  feeBps: number;
  warmupCandles?: number;
  export?: {
    csvPath?: string;
    jsonPath?: string;
  } | null;
}

export const csvDataSchema = z.object({
  kind: z.literal("csv"),
  payload: z.object({
    path: z.string(),
    symbol: z.string(),
    hasHeaders: z.boolean(),
  }),
});

export const parquetDataSchema = z.object({
  kind: z.literal("parquet"),
  payload: z.object({
    path: z.string(),
    symbol: z.string(),
  }),
});

export const batchDataSchema = z.object({
  kind: z.literal("batch"),
  payload: z.object({ candles: z.array(candleSchema) }),
});

export const backtestSettingsSchema = z.object({
  initialEquity: DecimalSchema,
  feeBps: z.number().int().nonnegative(),
  warmupCandles: z.number().int().nonnegative().optional(),
  export: z
    .object({
      csvPath: z.string().optional(),
      jsonPath: z.string().optional(),
    })
    .nullable()
    .optional(),
});

export const backtestRequestSchema = z.object({
  config: engineConfigSchema,
  data: z.union([csvDataSchema, parquetDataSchema, batchDataSchema]),
  seed: z.number().int().nonnegative().optional(),
  settings: backtestSettingsSchema,
});

export type BacktestRequest = z.infer<typeof backtestRequestSchema>;

export interface BacktestTrade {
  id: string;
  ts: string;
  side: "buy" | "sell";
  qty: string;
  price: string;
  pnl: string;
}

export interface BacktestMetrics {
  totalReturn: string;
  annualizedReturn: string;
  sharpe: string;
  maxDrawdown: string;
  winRate: string;
}

export interface BacktestResult {
  metrics: BacktestMetrics;
  balances: Balance[];
  trades: BacktestTrade[];
  equityCurve: Array<{ ts: string; value: string }>;
}

export type NativeHandle = unknown;


