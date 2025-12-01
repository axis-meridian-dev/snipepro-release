import {
  type BacktestRequestPayload,
  type CandleDto,
  type EngineConfig,
  type EngineOrderRequest,
  type MarketDataBatchPayload,
  type OrderFormState,
} from "./types";

export const sampleEngineConfig: EngineConfig = {
  symbol: "AXIS/USDC",
  baseAsset: "AXIS",
  quoteAsset: "USDC",
  precision: 6,
  lotSize: "0.001",
  indicators: {
    smaPeriods: [5, 12],
    emaPeriods: [12, 26],
    rsi: { period: 14, overbought: "70", oversold: "30" },
    macd: { fastPeriod: 12, slowPeriod: 26, signalPeriod: 9 },
    vwap: { window: 30 },
    atr: { period: 14 },
    momentum: { period: 10 },
    volume: { window: 20, threshold: null },
  },
  risk: {
    maxSlippageBps: 50,
    dailyLossCap: "500",
    perTradeLossCap: "100",
    maxPositionNotional: "5000",
    maxPositionQty: "25",
    stopLoss: null,
    takeProfit: null,
    positionSizing: {
      mode: "fixed_notional",
      notionalCap: "1000",
      riskPerTrade: "0.02",
      maxUnits: "10",
    },
    riskFlags: [],
    maxConcurrentOrders: 1,
  },
  telemetry: { enabled: false, destination: null },
};

const minutes = (value: number) => value * 60_000;

export function createSampleCandles(referenceTs = Date.now()): CandleDto[] {
  const points = [0, 1, 2];
  return points.map((index) => {
    const ts = new Date(referenceTs + minutes(index)).toISOString();
    const base = 100 + index * 1.25;
    return {
      ts,
      open: base.toFixed(2),
      high: (base + 1.2).toFixed(2),
      low: (base - 0.8).toFixed(2),
      close: (base + 0.65).toFixed(2),
      volume: (1200 - index * 90).toFixed(0),
    };
  });
}

export function createSampleMarketBatch(): MarketDataBatchPayload {
  const candles = createSampleCandles();
  return {
    source: { kind: "in_memory" },
    candles,
    quotes: [],
    orderbook: null,
  };
}

const randomId = () =>
  typeof globalThis !== "undefined" && typeof globalThis.crypto?.randomUUID === "function"
    ? globalThis.crypto.randomUUID()
    : `order-${Date.now()}-${Math.random().toString(16).slice(2)}`;

export function createSampleOrder(candles: CandleDto[] = createSampleCandles()): EngineOrderRequest {
  const latest = candles[candles.length - 1];
  return {
    clientOrderId: randomId(),
    side: "buy",
    orderType: "limit",
    qty: "1.5",
    price: latest.close,
    timeInForce: "gtc",
    slippageBps: 50,
    submittedTs: new Date().toISOString(),
    metadata: { source: "demo" },
  };
}

export function createSampleBacktestRequest(): BacktestRequestPayload {
  const candles = createSampleCandles();
  return {
    config: sampleEngineConfig,
    data: { kind: "batch", payload: { candles } },
    seed: 42,
    settings: {
      initialEquity: "10000",
      feeBps: "5",
      warmupCandles: 2,
      export: null,
    },
  };
}

const presetOrder = createSampleOrder();

export const defaultOrderFormState: OrderFormState = {
  side: presetOrder.side,
  orderType: presetOrder.orderType,
  timeInForce: presetOrder.timeInForce,
  qty: presetOrder.qty,
  price: presetOrder.price ?? "",
  stopPrice: presetOrder.stopPrice ?? "",
  slippageBps: String(presetOrder.slippageBps ?? 50),
  reduceOnly: Boolean(presetOrder.reduceOnly),
  postOnly: Boolean(presetOrder.postOnly),
};
