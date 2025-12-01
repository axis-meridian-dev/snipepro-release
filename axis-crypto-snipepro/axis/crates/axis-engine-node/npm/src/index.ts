import {
  EngineConfig,
  MarketDataBatch,
  OrderRequest,
  BacktestRequest,
  Balance,
  Position,
  Signal,
  BacktestResult,
  OrderResponse,
  NativeHandle,
  engineConfigSchema,
  marketDataBatchSchema,
  orderRequestSchema,
  backtestRequestSchema,
} from "./types";

interface NativeModule {
  createEngine(configJson: string): NativeHandle;
  updateMarketData(handle: NativeHandle, feedJson: string): string;
  placeOrder(handle: NativeHandle, reqJson: string): string;
  balances(handle: NativeHandle): string;
  positions(handle: NativeHandle): string;
  backtest(reqJson: string): string;
}

// eslint-disable-next-line @typescript-eslint/no-var-requires
const native: NativeModule = require("../index.node");

const stringify = (value: unknown) => JSON.stringify(value);

export class AxisEngine {
  private readonly handle: NativeHandle;

  constructor(config: EngineConfig) {
    const normalized = engineConfigSchema.parse(config);
    this.handle = native.createEngine(stringify(normalized));
  }

  updateMarketData(feed: MarketDataBatch): Signal[] {
    const normalized = marketDataBatchSchema.parse(feed);
    const result = native.updateMarketData(this.handle, stringify(normalized));
    return JSON.parse(result) as Signal[];
  }

  placeOrder(request: OrderRequest): OrderResponse {
    const normalized = orderRequestSchema.parse(request);
    const result = native.placeOrder(this.handle, stringify(normalized));
    return JSON.parse(result) as OrderResponse;
  }

  balances(): Balance[] {
    const result = native.balances(this.handle);
    return JSON.parse(result) as Balance[];
  }

  positions(): Position[] {
    const result = native.positions(this.handle);
    return JSON.parse(result) as Position[];
  }

  backtest(request: BacktestRequest): BacktestResult {
    const normalized = backtestRequestSchema.parse(request);
    const result = native.backtest(stringify(normalized));
    return JSON.parse(result) as BacktestResult;
  }
}

export function createEngine(config: EngineConfig): AxisEngine {
  return new AxisEngine(config);
}

export function backtest(request: BacktestRequest): BacktestResult {
  const normalized = backtestRequestSchema.parse(request);
  const result = native.backtest(stringify(normalized));
  return JSON.parse(result) as BacktestResult;
}

export type {
  EngineConfig,
  MarketDataBatch,
  OrderRequest,
  OrderResponse,
  BacktestRequest,
  Balance,
  Position,
  Signal,
  BacktestResult,
};
