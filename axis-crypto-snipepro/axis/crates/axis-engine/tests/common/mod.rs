use axis_engine::api::dto::*;
use rust_decimal_macros::dec;

pub fn sample_config() -> EngineConfig {
    EngineConfig {
        symbol: "AXIS/USDC".into(),
        base_asset: "AXIS".into(),
        quote_asset: "USDC".into(),
        precision: 6,
        lot_size: dec!(0.001),
        indicators: IndicatorConfig {
            sma_periods: vec![5, 12],
            ema_periods: vec![12, 26],
            rsi: RsiConfig {
                period: 14,
                overbought: dec!(70),
                oversold: dec!(30),
            },
            macd: MacdConfig {
                fast_period: 12,
                slow_period: 26,
                signal_period: 9,
            },
            vwap: VwapConfig { window: 30 },
            atr: AtrConfig { period: 14 },
            momentum: MomentumConfig { period: 10 },
            volume: VolumeConfig {
                window: 20,
                threshold: None,
            },
        },
        risk: RiskConfig {
            max_slippage_bps: 50,
            daily_loss_cap: dec!(500),
            per_trade_loss_cap: dec!(100),
            max_position_notional: dec!(5000),
            max_position_qty: dec!(25),
            stop_loss: None,
            take_profit: None,
            position_sizing: PositionSizing {
                mode: PositionSizingMode::FixedNotional,
                notional_cap: dec!(1000),
                risk_per_trade: dec!(0.02),
                max_units: dec!(10),
            },
            risk_flags: vec![],
            max_concurrent_orders: 1,
        },
        telemetry: TelemetryConfig::default(),
    }
}

pub fn sample_backtest_request() -> BacktestRequest {
    BacktestRequest {
        config: sample_config(),
        data: MarketDataRequest::Csv {
            path: format!(
                "{}/tests/fixtures/sample_candles.csv",
                env!("CARGO_MANIFEST_DIR")
            ),
            symbol: "AXIS/USDC".into(),
            has_headers: true,
        },
        seed: Some(42),
        settings: BacktestSettings {
            initial_equity: dec!(10_000),
            fee_bps: dec!(5),
            warmup_candles: 2,
            export: None,
        },
    }
}
