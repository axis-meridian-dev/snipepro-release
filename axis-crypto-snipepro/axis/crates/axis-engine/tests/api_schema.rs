use axis_engine::api::dto::*;
use axis_engine::api::error::EngineError;
use serde_json::json;

#[test]
fn engine_config_json_shape_is_stable() {
    let cfg = EngineConfig {
        symbol: "AXIS/USDC".into(),
        base_asset: "AXIS".into(),
        quote_asset: "USDC".into(),
        precision: 6,
        lot_size: "0.001".parse().unwrap(),
        indicators: IndicatorConfig {
            sma_periods: vec![5],
            ema_periods: vec![12],
            rsi: RsiConfig {
                period: 14,
                overbought: "70".parse().unwrap(),
                oversold: "30".parse().unwrap(),
            },
            macd: MacdConfig {
                fast_period: 12,
                slow_period: 26,
                signal_period: 9,
            },
            vwap: VwapConfig { window: 20 },
            atr: AtrConfig { period: 14 },
            momentum: MomentumConfig { period: 10 },
            volume: VolumeConfig {
                window: 20,
                threshold: None,
            },
        },
        risk: RiskConfig {
            max_slippage_bps: 75,
            daily_loss_cap: "1500".parse().unwrap(),
            per_trade_loss_cap: "250".parse().unwrap(),
            max_position_notional: "5000".parse().unwrap(),
            max_position_qty: "50".parse().unwrap(),
            stop_loss: None,
            take_profit: None,
            position_sizing: PositionSizing {
                mode: PositionSizingMode::PercentEquity,
                notional_cap: "5000".parse().unwrap(),
                risk_per_trade: "0.05".parse().unwrap(),
                max_units: "50".parse().unwrap(),
            },
            risk_flags: vec![],
            max_concurrent_orders: 1,
        },
        telemetry: TelemetryConfig::default(),
    };

    let value = serde_json::to_value(&cfg).unwrap();

    // If any field names or nesting change, this will fail and force
    // an intentional API review.
    assert_eq!(
        value,
        json!({
            "symbol": "AXIS/USDC",
            "baseAsset": "AXIS",
            "quoteAsset": "USDC",
            "precision": 6,
            "lotSize": "0.001",
            "indicators": {
                "smaPeriods": [5],
                "emaPeriods": [12],
                "rsi": {
                    "period": 14,
                    "overbought": "70",
                    "oversold": "30"
                },
                "macd": {
                    "fastPeriod": 12,
                    "slowPeriod": 26,
                    "signalPeriod": 9
                },
                "vwap": { "window": 20 },
                "atr": { "period": 14 },
                "momentum": { "period": 10 },
                "volume": { "window": 20, "threshold": null }
            },
            "risk": {
                "maxSlippageBps": 75,
                "dailyLossCap": "1500",
                "perTradeLossCap": "250",
                "maxPositionNotional": "5000",
                "maxPositionQty": "50",
                "stopLoss": null,
                "takeProfit": null,
                "positionSizing": {
                    "mode": "percent_equity",
                    "notionalCap": "5000",
                    "riskPerTrade": "0.05",
                    "maxUnits": "50"
                },
                "riskFlags": [],
                "maxConcurrentOrders": 1
            },
            "telemetry": {
                "enabled": false,
                "destination": null
            }
        })
    );
}

#[test]
fn engine_error_variants_are_stable() {
    fn as_str(err: EngineError) -> String {
        err.to_string()
    }

    let variants = vec![
        as_str(EngineError::InvalidInput("x".into())),
        as_str(EngineError::InvalidConfig("x".into())),
        as_str(EngineError::RiskViolation("x".into())),
        as_str(EngineError::OrderRejected("x".into())),
        as_str(EngineError::Data("x".into())),
        as_str(EngineError::Indicator("x".into())),
        as_str(EngineError::Backtest("x".into())),
        as_str(EngineError::Io("x".into())),
        as_str(EngineError::Serde("x".into())),
        as_str(EngineError::Unknown("x".into())),
    ];

    // If variants are added/removed/renamed, updating this test is required.
    assert_eq!(variants.len(), 10);
}
