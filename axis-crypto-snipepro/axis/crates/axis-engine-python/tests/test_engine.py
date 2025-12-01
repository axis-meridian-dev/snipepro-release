import json
from pathlib import Path
import subprocess

from axis_engine_python import EngineHandle, run_backtest

SAMPLE_CONFIG = {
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
        "volume": {"window": 20, "threshold": None},
    },
    "risk": {
        "maxSlippageBps": 50,
        "dailyLossCap": "500",
        "perTradeLossCap": "100",
        "maxPositionNotional": "5000",
        "maxPositionQty": "25",
        "stopLoss": None,
        "takeProfit": None,
        "positionSizing": {
            "mode": "fixed_notional",
            "notionalCap": "1000",
            "riskPerTrade": "0.02",
            "maxUnits": "10",
        },
        "riskFlags": [],
        "maxConcurrentOrders": 1,
    },
    "telemetry": {"enabled": False, "destination": None},
}

SAMPLE_BATCH = {
    "candles": [
        {
            "ts": "2024-01-01T00:00:00Z",
            "open": "100",
            "high": "101.2",
            "low": "99.7",
            "close": "100.8",
            "volume": "1200",
        },
        {
            "ts": "2024-01-01T00:01:00Z",
            "open": "100.8",
            "high": "102.4",
            "low": "100.5",
            "close": "102.1",
            "volume": "980",
        },
    ],
    "quotes": [],
    "orderBook": None,
}

SAMPLE_BACKTEST = {
    "config": SAMPLE_CONFIG,
    "data": {"kind": "batch", "payload": {"candles": SAMPLE_BATCH["candles"]}},
    "seed": 42,
    "settings": {
        "initialEquity": "10000",
        "feeBps": 5,
        "warmupCandles": 2,
        "export": None,
    },
}


def test_engine_roundtrip():
    handle = EngineHandle(json.dumps(SAMPLE_CONFIG))

    signals_json = handle.update_market_data(json.dumps(SAMPLE_BATCH))
    signals = json.loads(signals_json)
    assert isinstance(signals, list)

    balances = json.loads(handle.balances())
    assert isinstance(balances, list)

    order_json = json.dumps(
        {
            "clientOrderId": "00000000-0000-0000-0000-000000000001",
            "side": "buy",
            "orderType": "market",
            "qty": "1.0",
            "price": "102.5",
            "stopPrice": None,
            "slippageBps": None,
            "timeInForce": "gtc",
            "reduceOnly": False,
            "postOnly": False,
            "submittedTs": "2024-01-01T00:00:00Z",
            "metadata": {},
        }
    )
    order_response = json.loads(handle.place_order(order_json))
    assert order_response["status"] in {"accepted", "filled", "partially_filled", "rejected"}


def test_backtest_output_is_stable():
    result_json = run_backtest(json.dumps(SAMPLE_BACKTEST))
    result = json.loads(result_json)
    metrics = result["metrics"]
    assert set(metrics.keys()) >= {
        "totalReturn",
        "annualizedReturn",
        "sharpeRatio",
        "maxDrawdown",
        "winRate",
    }
    assert len(result["equity_curve"]) > 0


def test_backtest_parity_with_cli():
    """
    Run the same backtest via the Rust CLI and the Python binding
    and assert that key aggregates match.
    """
    here = Path(__file__).resolve()
    axis_root = here.parents[3]
    config_path = axis_root / "configs" / "basic.json"
    fixture_path = axis_root / "crates" / "axis-engine" / "tests" / "fixtures" / "sample_candles.csv"

    with config_path.open("r", encoding="utf-8") as f:
        config = json.load(f)

    # Rust CLI result
    cli_output = subprocess.check_output(
        [
            "cargo",
            "run",
            "-q",
            "-p",
            "axis-cli",
            "--",
            "backtest",
            "--config",
            str(config_path),
            "--data",
            str(fixture_path),
        ],
        cwd=axis_root,
    ).decode("utf-8")
    rust_result = json.loads(cli_output)

    # Python binding result
    request = {
        "config": config,
        "data": {
            "kind": "csv",
            "payload": {
                "path": str(fixture_path),
                "symbol": config["symbol"],
                "hasHeaders": True,
            },
        },
        "seed": 42,
        "settings": {
            "initialEquity": "10000",
            "feeBps": 5,
            "warmupCandles": 2,
            "export": None,
        },
    }
    py_result = json.loads(run_backtest(json.dumps(request)))

    assert py_result["metrics"]["totalReturn"] == rust_result["metrics"]["totalReturn"]
    assert len(py_result["equity_curve"]) == len(rust_result["equity_curve"])
    assert len(py_result["trades"]) == len(rust_result["trades"])
    assert len(py_result["balances"]) == len(rust_result["balances"])

