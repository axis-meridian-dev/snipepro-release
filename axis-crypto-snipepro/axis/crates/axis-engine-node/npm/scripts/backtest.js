#!/usr/bin/env node

/* Simple CLI to run an engine backtest via the @axis/engine napi binding.
 *
 * Usage:
 *   node scripts/backtest.js <config.json> <candles.csv>
 */

const fs = require("node:fs");
const path = require("node:path");

// eslint-disable-next-line @typescript-eslint/no-var-requires
const axisEngine = require("../dist");

function main() {
  const [, , configPath, dataPath] = process.argv;
  if (!configPath || !dataPath) {
    console.error("Usage: backtest.js <config.json> <candles.csv>");
    process.exit(1);
  }

  const resolvedConfig = path.resolve(configPath);
  const resolvedData = path.resolve(dataPath);

  const config = JSON.parse(fs.readFileSync(resolvedConfig, "utf8"));

  if (typeof axisEngine.backtest !== "function") {
    console.error("Expected @axis/engine to export a `backtest` function");
    process.exit(1);
  }

  const result = axisEngine.backtest({
    config,
    data: {
      kind: "csv",
      payload: {
        path: resolvedData,
        symbol: config.symbol,
        hasHeaders: true,
      },
    },
    seed: 42,
    settings: {
      initialEquity: "10000",
      feeBps: 5,
      warmupCandles: 2,
      export: null,
    },
  });

  process.stdout.write(JSON.stringify(result));
}

main();

