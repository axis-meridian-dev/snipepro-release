use axis_engine::api::dto::*;
use axis_engine::engine::risk::RiskManager;
use axis_engine::engine::state::AccountState;
use chrono::Utc;
use indexmap::IndexMap;
use rust_decimal_macros::dec;
use uuid::Uuid;

fn config() -> EngineConfig {
    EngineConfig {
        symbol: "AXIS/USDC".into(),
        base_asset: "AXIS".into(),
        quote_asset: "USDC".into(),
        precision: 6,
        lot_size: dec!(0.001),
        indicators: IndicatorConfig {
            sma_periods: vec![3, 5],
            ema_periods: vec![3, 5],
            rsi: RsiConfig {
                period: 3,
                overbought: dec!(70),
                oversold: dec!(30),
            },
            macd: MacdConfig {
                fast_period: 3,
                slow_period: 5,
                signal_period: 3,
            },
            vwap: VwapConfig { window: 3 },
            atr: AtrConfig { period: 3 },
            momentum: MomentumConfig { period: 3 },
            volume: VolumeConfig {
                window: 3,
                threshold: None,
            },
        },
        risk: RiskConfig {
            max_slippage_bps: 50,
            daily_loss_cap: dec!(500),
            per_trade_loss_cap: dec!(100),
            max_position_notional: dec!(1000),
            max_position_qty: dec!(10),
            stop_loss: None,
            take_profit: None,
            position_sizing: PositionSizing {
                mode: PositionSizingMode::PercentEquity,
                notional_cap: dec!(1000),
                risk_per_trade: dec!(0.1),
                max_units: dec!(10),
            },
            risk_flags: vec![],
            max_concurrent_orders: 0,
        },
        telemetry: TelemetryConfig::default(),
    }
}

#[test]
fn risk_manager_limits_notional() {
    let cfg = config();
    let account = AccountState::new(cfg.clone());
    let risk = RiskManager::new(cfg.clone());
    let req = OrderRequest {
        client_order_id: Uuid::new_v4(),
        side: OrderSide::Buy,
        order_type: OrderType::Limit,
        qty: dec!(50),
        price: Some(dec!(50)),
        stop_price: None,
        slippage_bps: None,
        time_in_force: TimeInForce::Gtc,
        reduce_only: false,
        post_only: false,
        submitted_ts: Utc::now(),
        metadata: IndexMap::new(),
    };

    assert!(risk.check_order(&account, &req).is_err());
}

#[test]
fn risk_manager_halts_when_flagged() {
    let mut cfg = config();
    cfg.risk.risk_flags.push(RiskFlag::HaltTrading);
    let mut risk = RiskManager::new(cfg);
    let result = risk.validate(dec!(1000));
    assert!(result.is_err());
}
