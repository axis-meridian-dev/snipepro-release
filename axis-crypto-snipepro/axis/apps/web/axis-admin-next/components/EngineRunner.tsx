"use client";

import { useState } from "react";

const payload = {
  config: {
    symbol: "AXIS/USDC",
    baseAsset: "AXIS",
    quoteAsset: "USDC",
    precision: 6,
    lotSize: "0.001",
  },
  backtest: {
    config: {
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
    },
    data: {
      kind: "batch",
      payload: {
        candles: [
          {
            ts: "2024-01-01T00:00:00Z",
            open: "100",
            high: "101",
            low: "99.8",
            close: "100.8",
            volume: "1200",
          },
          {
            ts: "2024-01-01T00:01:00Z",
            open: "100.8",
            high: "102.2",
            low: "100.5",
            close: "102.1",
            volume: "950",
          },
        ],
      },
    },
    seed: 42,
    settings: {
      initialEquity: "10000",
      feeBps: 5,
      warmupCandles: 2,
      export: null,
    },
  },
};

export function EngineRunner() {
  const [result, setResult] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/engine/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        throw new Error(`Request failed: ${res.status}`);
      }
      const json = await res.json();
      setResult(JSON.stringify(json.result, null, 2));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card">
      <h1>Engine Backtest Runner</h1>
      <p>Dispatch a deterministic backtest using the shared Rust engine.</p>
      <div className="button-row">
        <button onClick={run} disabled={loading}>
          {loading ? "Running…" : "Run Backtest"}
        </button>
        <button className="secondary" onClick={() => setResult(null)}>
          Clear Output
        </button>
      </div>
      {error ? <p className="error">{error}</p> : null}
      {result ? <pre>{result}</pre> : <p className="muted">No backtest executed yet.</p>}
    </div>
  );
}
