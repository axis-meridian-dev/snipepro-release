import { describe, expect, test, beforeAll } from "vitest";
import path from "node:path";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { backtest, createEngine } from "../src";
import type { EngineConfig, MarketDataBatch } from "../src/types";

const axisRoot = path.resolve(__dirname, "../../../../../axis");
const configPath = path.resolve(axisRoot, "configs/basic.json");
const fixturePath = path.resolve(axisRoot, "crates/axis-engine/tests/fixtures/sample_candles.csv");

let config: EngineConfig;
let rustResult: any;
let nodeResult: any;

beforeAll(() => {
  const rawConfig = fs.readFileSync(configPath, "utf8");
  config = JSON.parse(rawConfig) as EngineConfig;

  // Rust CLI backtest
  const cliOutput = execFileSync(
    "cargo",
    [
      "run",
      "-q",
      "-p",
      "axis-cli",
      "--",
      "backtest",
      "--config",
      configPath,
      "--data",
      fixturePath,
    ],
    { cwd: axisRoot }
  ).toString("utf8");
  rustResult = JSON.parse(cliOutput);

  // Node/NAPI backtest
  nodeResult = backtest({
    config,
    data: {
      kind: "csv",
      payload: { path: fixturePath, symbol: config.symbol, hasHeaders: true },
    },
    seed: 42,
    settings: { initialEquity: "10000", feeBps: 5, warmupCandles: 2, export: null },
  });
});

describe("axis-engine-node parity", () => {
  test("matches total return", () => {
    expect(nodeResult.metrics.totalReturn).toBe(rustResult.metrics.totalReturn);
  });

  test("matches equity curve length", () => {
    expect(nodeResult.equityCurve).toHaveLength(rustResult.equityCurve.length);
  });

  test("matches trade count", () => {
    expect(nodeResult.trades).toHaveLength(rustResult.trades.length);
  });

  test("matches balance count", () => {
    expect(nodeResult.balances).toHaveLength(rustResult.balances.length);
  });

  test("matches position count", () => {
    expect(nodeResult.positions).toHaveLength(rustResult.positions.length);
  });
});

describe("axis-engine-node engine handle", () => {
  test("engine instance ingests market data without error", () => {
    const engine = createEngine(config);
    const feed: MarketDataBatch = {
      candles: [
        {
          ts: new Date().toISOString(),
          open: "100",
          high: "101.5",
          low: "99.5",
          close: "101",
          volume: "1200",
        },
      ],
      quotes: [],
      orderBook: null,
    };

    const signals = engine.updateMarketData(feed);
    expect(Array.isArray(signals)).toBe(true);
  });
});
