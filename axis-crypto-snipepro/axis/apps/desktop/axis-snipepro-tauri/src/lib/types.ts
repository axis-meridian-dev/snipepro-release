export type DecimalString = string;

export type OrderSide = "buy" | "sell";
export type OrderType = "market" | "limit" | "stop" | "stop_limit";
export type TimeInForce = "gtc" | "ioc" | "fok";
export type Liquidity = "maker" | "taker" | "unknown";
export type PositionSizingMode = "fixed_notional" | "percent_equity" | "kelly_fraction";
export type RiskFlag = "halt_trading" | "cooldown" | "manual_review";

export interface RsiConfig {
  period: number;
  overbought: DecimalString;
  oversold: DecimalString;
}

export interface MacdConfig {
  fastPeriod: number;
  slowPeriod: number;
  signalPeriod: number;
}

export interface IndicatorConfig {
  smaPeriods: number[];
  emaPeriods: number[];
  rsi: RsiConfig;
  macd: MacdConfig;
  vwap: { window: number };
  atr: { period: number };
  momentum: { period: number };
  volume: { window: number; threshold?: DecimalString | null };
}

export interface PositionSizingConfig {
  mode: PositionSizingMode;
  notionalCap: DecimalString;
  riskPerTrade: DecimalString;
  maxUnits: DecimalString;
}

export interface StopConfig {
  trigger: "percent" | "absolute" | "atr_multiple";
  value: DecimalString;
}

export interface RiskConfig {
  maxSlippageBps: number;
  dailyLossCap: DecimalString;
  perTradeLossCap: DecimalString;
  maxPositionNotional: DecimalString;
  maxPositionQty: DecimalString;
  stopLoss?: StopConfig | null;
  takeProfit?: StopConfig | null;
  positionSizing: PositionSizingConfig;
  riskFlags?: RiskFlag[];
  maxConcurrentOrders?: number;
}

export interface TelemetryConfig {
  enabled: boolean;
  destination?: string | null;
}

export interface EngineConfig {
  symbol: string;
  baseAsset: string;
  quoteAsset: string;
  precision: number;
  lotSize: DecimalString;
  indicators: IndicatorConfig;
  risk: RiskConfig;
  telemetry?: TelemetryConfig;
}

export interface CandleDto {
  ts: string;
  open: DecimalString;
  high: DecimalString;
  low: DecimalString;
  close: DecimalString;
  volume: DecimalString;
}

export interface QuoteDto {
  ts: string;
  bid: DecimalString;
  ask: DecimalString;
  bidSize: DecimalString;
  askSize: DecimalString;
}

export interface OrderBookLevelDto {
  price: DecimalString;
  qty: DecimalString;
}

export interface OrderBookSnapshotDto {
  ts: string;
  bids: OrderBookLevelDto[];
  asks: OrderBookLevelDto[];
}

export type MarketDataSource =
  | { kind: "realtime" }
  | { kind: "in_memory" }
  | { kind: "historical_csv"; payload: { path: string; symbol: string; hasHeaders: boolean } }
  | { kind: "historical_parquet"; payload: { path: string; symbol: string } };

export interface MarketDataBatchPayload {
  source: MarketDataSource;
  candles: CandleDto[];
  quotes?: QuoteDto[];
  orderbook?: OrderBookSnapshotDto | null;
}

export type MarketDataRequestPayload =
  | { kind: "csv"; payload: { path: string; symbol: string; hasHeaders: boolean } }
  | { kind: "parquet"; payload: { path: string; symbol: string } }
  | { kind: "batch"; payload: { candles: CandleDto[] } };

export interface EngineOrderRequest {
  clientOrderId: string;
  side: OrderSide;
  orderType: OrderType;
  qty: DecimalString;
  price?: DecimalString;
  stopPrice?: DecimalString;
  slippageBps?: number;
  timeInForce: TimeInForce;
  reduceOnly?: boolean;
  postOnly?: boolean;
  submittedTs: string;
  metadata?: Record<string, unknown>;
}

export interface OrderFillDto {
  ts: string;
  qty: DecimalString;
  price: DecimalString;
  fee: DecimalString;
  liquidity: Liquidity;
}

export interface OrderResponseDto {
  clientOrderId: string;
  status: "accepted" | "rejected" | "filled" | "partially_filled";
  filledQty: DecimalString;
  avgPrice: DecimalString;
  cost: DecimalString;
  fills: OrderFillDto[];
  createdTs: string;
  updatedTs: string;
  error?: string | null;
}

export interface BalanceDto {
  asset: string;
  free: DecimalString;
  locked: DecimalString;
  value: DecimalString;
}

export interface PositionDto {
  symbol: string;
  qty: DecimalString;
  avgEntryPrice: DecimalString;
  markedPrice: DecimalString;
  unrealizedPnl: DecimalString;
  realizedPnl: DecimalString;
  lastUpdated: string;
}

export type SignalType = "buy" | "sell" | "exit_long" | "exit_short" | "neutral" | "custom";

export interface SignalDto {
  id: string;
  ts: string;
  type: SignalType;
  value: DecimalString;
  strength: DecimalString;
  metadata: Record<string, unknown>;
}

export interface ResultExportOptions {
  path: string;
  format: "json" | "csv";
}

export interface BacktestSettings {
  initialEquity: DecimalString;
  feeBps: DecimalString;
  warmupCandles: number;
  export?: ResultExportOptions | null;
}

export interface BacktestRequestPayload {
  config: EngineConfig;
  data: MarketDataRequestPayload;
  seed?: number;
  settings: BacktestSettings;
}

export interface BacktestTradeDto {
  tradeId: string;
  orderId: string;
  ts: string;
  side: OrderSide;
  qty: DecimalString;
  price: DecimalString;
  fee: DecimalString;
  slippageBps?: DecimalString | null;
  metadata: Record<string, unknown>;
}

export interface BacktestMetricsDto {
  totalReturn: DecimalString;
  annualizedReturn: DecimalString;
  sharpe: DecimalString;
  maxDrawdown: DecimalString;
  winRate: DecimalString;
}

export interface EquityPointDto {
  ts: string;
  equity: DecimalString;
}

export interface BacktestResultDto {
  metrics: BacktestMetricsDto;
  balances: BalanceDto[];
  trades: BacktestTradeDto[];
  equityCurve: EquityPointDto[];
  signals: SignalDto[];
  logs: string[];
}

export interface OrderFormState {
  side: OrderSide;
  orderType: OrderType;
  timeInForce: TimeInForce;
  qty: string;
  price: string;
  stopPrice: string;
  slippageBps: string;
  reduceOnly: boolean;
  postOnly: boolean;
}

export interface BotConfig {
  id: string;
  pair: string;
  enabled: boolean;
  allocationUsd: DecimalString;
  rsiBuy: number;
  rsiSell: number;
  momentumThreshold: number;
  volThreshold: number;
}

export interface NetworkInfo {
  id: string;
  label: string;
  hasRpc: boolean;
}

// ============== Wallet & Web3 Types ==============

export interface WalletInfo {
  address: string;
  connected: boolean;
  chainId: number | null;
}

export interface ImportWalletRequest {
  privateKey: string;
  password: string;
  saveToKeyring: boolean;
}

export interface ChainConfig {
  chainId: number;
  rpcUrl: string;
  name: string;
}

export interface Web3BalanceInfo {
  address: string;
  balance: string;
  balanceEth: string;
  chainId: number;
}

export interface SendTransactionRequest {
  to: string;
  value: string;
  gasLimit?: string;
  gasPrice?: string;
  data?: string;
}

export interface TransactionResult {
  txHash: string;
  from: string;
  to: string;
  value: string;
  gasUsed?: string;
  status: string;
}

export interface GasEstimate {
  gasLimit: string;
  gasPrice: string;
  maxFee: string;
}
