use indexmap::IndexMap;
use rust_decimal::Decimal;
use serde_json::json;
use std::fs::File;

use crate::api::dto::{
    BacktestRequest, BacktestResult, BacktestSettings, Balance, EquityPoint, MarketDataBatch,
    MarketDataSource, OrderRequest, OrderSide, OrderStatus, OrderType, ResultExport,
    ResultExportFormat, SignalType, TimeInForce, TradeLogEntry,
};
use crate::api::error::EngineError;
use crate::engine::data::loader::load_market_data;
use crate::engine::util::{
    decimal,
    telemetry::{self, TelemetryLevel},
    time, uuid,
};
use crate::Engine;

pub struct Backtester {
    req: BacktestRequest,
}

impl Backtester {
    pub fn new(req: BacktestRequest) -> Self {
        Self { req }
    }

    pub fn run(&mut self) -> Result<BacktestResult, EngineError> {
        telemetry::emit(
            "backtester",
            TelemetryLevel::Info,
            "backtest_start",
            &[("symbol", json!(self.req.config.symbol.clone()))],
        );

        let candles = load_market_data(&self.req.data)?;
        if candles.is_empty() {
            return Err(EngineError::Backtest(
                "no candles loaded for backtest".into(),
            ));
        }

        let started_ts = candles.first().map(|c| c.ts).unwrap_or_else(time::now_ts);
        let finished_ts = candles.last().map(|c| c.ts).unwrap_or_else(time::now_ts);

        let mut engine = Engine::new(self.req.config.clone());
        let mut trades = Vec::new();
        let mut signals_out = Vec::new();
        let mut equity_curve = Vec::new();
        let mut logs = Vec::new();

        let mut quote_equity = self.req.settings.initial_equity;
        let mut base_qty = Decimal::ZERO;
        let fee_bps = self.req.settings.fee_bps;
        let mut processed = 0usize;

        for candle in candles.iter() {
            let batch = MarketDataBatch {
                source: MarketDataSource::InMemory,
                candles: vec![candle.clone()],
                quotes: vec![],
                orderbook: None,
            };
            let signals = engine.update_market_data(batch)?;
            processed += 1;

            if processed <= self.req.settings.warmup_candles {
                continue;
            }

            for signal in signals {
                match signal.r#type {
                    SignalType::Buy => {
                        let response =
                            engine.place_order(build_market_order(OrderSide::Buy, signal.ts))?;
                        if matches!(
                            response.status,
                            OrderStatus::Filled | OrderStatus::PartiallyFilled
                        ) {
                            for fill in response.fills.iter() {
                                base_qty += fill.qty;
                                let notional = fill.price * fill.qty;
                                let fee = decimal::percent(notional, fee_bps);
                                quote_equity -= notional + fee;
                                trades.push(TradeLogEntry {
                                    trade_id: uuid::new_uuid(),
                                    order_id: response.client_order_id,
                                    ts: fill.ts,
                                    side: OrderSide::Buy,
                                    qty: fill.qty,
                                    price: fill.price,
                                    fee,
                                    slippage_bps: None,
                                    metadata: IndexMap::new(),
                                });
                            }
                            logs.push(format!("buy signal filled at {}", response.avg_price));
                        } else {
                            logs.push(format!(
                                "buy signal rejected: {}",
                                response.error.clone().unwrap_or_else(|| "unknown".into())
                            ));
                        }
                    }
                    SignalType::Sell => {
                        if base_qty > Decimal::ZERO {
                            let response = engine
                                .place_order(build_market_order(OrderSide::Sell, signal.ts))?;
                            if matches!(
                                response.status,
                                OrderStatus::Filled | OrderStatus::PartiallyFilled
                            ) {
                                for fill in response.fills.iter() {
                                    base_qty -= fill.qty;
                                    let notional = fill.price * fill.qty;
                                    let fee = decimal::percent(notional, fee_bps);
                                    quote_equity += notional - fee;
                                    trades.push(TradeLogEntry {
                                        trade_id: uuid::new_uuid(),
                                        order_id: response.client_order_id,
                                        ts: fill.ts,
                                        side: OrderSide::Sell,
                                        qty: fill.qty,
                                        price: fill.price,
                                        fee,
                                        slippage_bps: None,
                                        metadata: IndexMap::new(),
                                    });
                                }
                                logs.push(format!("sell signal filled at {}", response.avg_price));
                            } else {
                                logs.push(format!(
                                    "sell signal rejected: {}",
                                    response.error.clone().unwrap_or_else(|| "unknown".into())
                                ));
                            }
                        }
                    }
                    _ => {}
                }
                signals_out.push(signal);
            }

            let equity = quote_equity + base_qty * candle.close;
            equity_curve.push(EquityPoint {
                ts: candle.ts,
                equity,
            });
        }

        let balances: Vec<Balance> = engine.balances();
        let metrics = compute_metrics(&equity_curve, &trades, &self.req.settings);

        let result = BacktestResult {
            started_ts,
            finished_ts,
            trades,
            positions: engine.positions(),
            balances,
            signals: signals_out,
            equity_curve,
            metrics,
            logs,
        };

        if let Some(export) = &self.req.settings.export {
            self.export_results(&result, export)?;
        }

        telemetry::emit(
            "backtester",
            TelemetryLevel::Info,
            "backtest_complete",
            &[("trades", json!(result.trades.len()))],
        );

        Ok(result)
    }

    fn export_results(
        &self,
        result: &BacktestResult,
        export: &ResultExport,
    ) -> Result<(), EngineError> {
        match export.format {
            ResultExportFormat::Json => {
                let file =
                    File::create(&export.path).map_err(|e| EngineError::Io(e.to_string()))?;
                serde_json::to_writer_pretty(file, result)
                    .map_err(|e| EngineError::Serde(e.to_string()))
            }
            ResultExportFormat::Csv => {
                let mut writer = csv::Writer::from_path(&export.path)
                    .map_err(|e| EngineError::Io(e.to_string()))?;
                writer
                    .write_record(["ts", "equity"])
                    .map_err(|e| EngineError::Io(e.to_string()))?;
                for point in &result.equity_curve {
                    writer
                        .write_record([point.ts.to_rfc3339(), point.equity.to_string()])
                        .map_err(|e| EngineError::Io(e.to_string()))?;
                }
                writer.flush().map_err(|e| EngineError::Io(e.to_string()))
            }
        }
    }
}

fn build_market_order(side: OrderSide, ts: chrono::DateTime<chrono::Utc>) -> OrderRequest {
    OrderRequest {
        client_order_id: uuid::new_uuid(),
        side,
        order_type: OrderType::Market,
        qty: Decimal::ONE,
        price: None,
        stop_price: None,
        slippage_bps: None,
        time_in_force: TimeInForce::Gtc,
        reduce_only: matches!(side, OrderSide::Sell),
        post_only: false,
        submitted_ts: ts,
        metadata: IndexMap::new(),
    }
}

fn compute_metrics(
    equity_curve: &[EquityPoint],
    trades: &[TradeLogEntry],
    settings: &BacktestSettings,
) -> crate::api::dto::BacktestMetrics {
    if equity_curve.is_empty() {
        return crate::api::dto::BacktestMetrics::default();
    }

    let initial = settings.initial_equity;
    let final_equity = equity_curve.last().map(|p| p.equity).unwrap_or(initial);
    let total_return = if initial.is_zero() {
        Decimal::ZERO
    } else {
        (final_equity - initial) / initial
    };

    let mut peak = initial;
    let mut max_drawdown = Decimal::ZERO;
    let mut returns = Vec::new();
    for window in equity_curve.windows(2) {
        let prev = window[0].equity;
        let next = window[1].equity;
        if prev > Decimal::ZERO {
            returns.push((next - prev) / prev);
        }
        if next > peak {
            peak = next;
        }
        if peak > Decimal::ZERO {
            let drawdown = (peak - next) / peak;
            if drawdown > max_drawdown {
                max_drawdown = drawdown;
            }
        }
    }

    let avg_return = if returns.is_empty() {
        Decimal::ZERO
    } else {
        decimal::mean(&returns)
    };
    let volatility = if returns.len() < 2 {
        Decimal::ZERO
    } else {
        decimal::std_dev(&returns)
    };
    let sharpe_ratio = if volatility.is_zero() {
        Decimal::ZERO
    } else {
        let scale = decimal::sqrt_decimal(Decimal::from(returns.len() as u32));
        (avg_return / volatility) * scale
    };

    let downside: Vec<Decimal> = returns
        .iter()
        .copied()
        .filter(|r| *r < Decimal::ZERO)
        .collect();
    let downside_dev = if downside.len() < 2 {
        Decimal::ZERO
    } else {
        decimal::std_dev(&downside)
    };
    let sortino_ratio = if downside_dev.is_zero() {
        Decimal::ZERO
    } else {
        let scale = decimal::sqrt_decimal(Decimal::from(returns.len() as u32));
        (avg_return / downside_dev) * scale
    };

    let closed_trades = trades.len() / 2;
    let mut gross_profit = Decimal::ZERO;
    let mut gross_loss = Decimal::ZERO;
    let mut wins = 0u32;
    for chunk in trades.chunks(2).take(closed_trades) {
        if let [buy, sell] = chunk {
            if buy.side == OrderSide::Buy && sell.side == OrderSide::Sell {
                let pnl = (sell.price - buy.price) * sell.qty - (buy.fee + sell.fee);
                if pnl >= Decimal::ZERO {
                    wins += 1;
                    gross_profit += pnl;
                } else {
                    gross_loss += pnl.abs();
                }
            }
        }
    }

    let win_rate = if closed_trades == 0 {
        Decimal::ZERO
    } else {
        Decimal::from(wins) / Decimal::from(closed_trades as u32)
    };
    let profit_factor = if gross_loss.is_zero() {
        Decimal::ONE
    } else {
        gross_profit / gross_loss
    };
    let avg_trade = if trades.is_empty() {
        Decimal::ZERO
    } else {
        (final_equity - initial) / Decimal::from(trades.len() as u32)
    };

    crate::api::dto::BacktestMetrics {
        total_return,
        annualized_return: total_return,
        sharpe_ratio,
        sortino_ratio,
        max_drawdown,
        win_rate,
        profit_factor,
        avg_trade,
        volatility,
    }
}
