const sampleEngineConfig = {
  "symbol": "AXIS/USDC",
  "baseAsset": "AXIS",
  "quoteAsset": "USDC",
  "precision": 6,
  "lotSize": "0.001",
  "indicators": {
    "smaPeriods": [5, 12],
    "emaPeriods": [12, 26],
    "rsi": {"period": 14, "overbought": "70", "oversold": "30"},
    "macd": {"fastPeriod": 12, "slowPeriod": 26, "signalPeriod": 9},
    "vwap": {"window": 30},
    "atr": {"period": 14},
    "momentum": {"period": 10},
    "volume": {"window": 20, "threshold": null}
  },
  "risk": {
    "maxSlippageBps": 50,
    "dailyLossCap": "500",
    "perTradeLossCap": "100",
    "maxPositionNotional": "5000",
    "maxPositionQty": "25",
    "stopLoss": null,
    "takeProfit": null,
    "positionSizing": {
      "mode": "fixed_notional",
      "notionalCap": "1000",
      "riskPerTrade": "0.02",
      "maxUnits": "10"
    },
    "riskFlags": [],
    "maxConcurrentOrders": 1
  },
  "telemetry": {"enabled": false, "destination": null}
};

List<Map<String, Object?>> sampleCandles() {
  final now = DateTime.now();
  return List.generate(3, (index) {
    final ts = now.add(Duration(minutes: index)).toIso8601String();
    final base = 100 + index * 1.25;
    return {
      "ts": ts,
      "open": base.toStringAsFixed(2),
      "high": (base + 1.1).toStringAsFixed(2),
      "low": (base - 0.8).toStringAsFixed(2),
      "close": (base + 0.75).toStringAsFixed(2),
      "volume": (1100 - index * 80).toStringAsFixed(0),
    };
  });
}

Map<String, Object?> sampleMarketBatch() => {
      "candles": sampleCandles(),
      "quotes": <Map<String, Object?>>[],
      "orderBook": null,
    };

Map<String, Object?> sampleOrder() {
  final candles = sampleCandles();
  final latest = candles.last;
  return {
    "id": "demo-order",
    "side": "buy",
    "qty": "1.5",
    "price": latest["close"] ?? "102",
    "tif": "gtc",
    "metadata": {"source": "demo"},
  };
}

Map<String, Object?> sampleBacktestRequest() => {
      "config": sampleEngineConfig,
      "data": {
        "kind": "batch",
        "payload": {"candles": sampleCandles()},
      },
      "seed": 42,
      "settings": {
        "initialEquity": "10000",
        "feeBps": 5,
        "warmupCandles": 2,
        "export": null,
      }
    };

List<Map<String, Object?>> sampleBotProfiles() => [
      {
        'name': 'Axis Momentum',
        'description': 'Trend-following bot powered by Axis engine signals.',
      },
      {
        'name': 'Axis Scalp',
        'description': 'Short-term scalp strategy with tight risk controls.',
      },
      {
        'name': 'Axis Vest',
        'description': 'Vesting-aware strategy balancing locked tokens.',
      },
    ];
