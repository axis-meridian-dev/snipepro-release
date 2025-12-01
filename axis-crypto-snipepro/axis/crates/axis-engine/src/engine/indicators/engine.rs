use std::collections::VecDeque;

use indexmap::IndexMap;
use rust_decimal::Decimal;
use serde_json::json;

use crate::api::dto::{EngineConfig, MarketDataBatch, Signal, SignalType};
use crate::api::error::EngineError;
use crate::engine::util::{
    telemetry::{self, TelemetryLevel},
    time, uuid,
};

use super::calculators;

const MAX_HISTORY: usize = 10_000;

#[derive(Debug, Default)]
pub struct IndicatorEngine {
    candles: VecDeque<crate::api::dto::Candle>,
}

impl IndicatorEngine {
    pub fn new() -> Self {
        Self {
            candles: VecDeque::with_capacity(MAX_HISTORY.min(256)),
        }
    }

    pub fn process_batch(
        &mut self,
        cfg: &EngineConfig,
        feed: &MarketDataBatch,
    ) -> Result<Vec<Signal>, EngineError> {
        for candle in &feed.candles {
            self.push_candle(candle.clone());
        }

        if self.candles.is_empty() {
            return Ok(vec![]);
        }

        let candle_vec: Vec<_> = self.candles.iter().cloned().collect();
        let closes: Vec<Decimal> = candle_vec.iter().map(|c| c.close).collect();
        let mut meta = IndexMap::new();
        let latest_ts = self
            .candles
            .back()
            .map(|c| c.ts)
            .unwrap_or_else(time::now_ts);
        let last_close = closes.last().copied().unwrap_or(Decimal::ZERO);

        let sma_fast = cfg.indicators.sma_periods.get(0).copied().unwrap_or(1);
        let sma_slow = cfg
            .indicators
            .sma_periods
            .get(1)
            .copied()
            .unwrap_or(sma_fast);
        let sma_fast_series = calculators::sma(&closes, sma_fast);
        let sma_slow_series = calculators::sma(&closes, sma_slow);
        let latest_sma_fast = sma_fast_series.last().copied().unwrap_or(last_close);
        let latest_sma_slow = sma_slow_series.last().copied().unwrap_or(last_close);

        let rsi_series = calculators::rsi(&closes, cfg.indicators.rsi.period);
        let latest_rsi = rsi_series.last().copied().unwrap_or(Decimal::ZERO);

        let (macd_line, signal_line, histogram) = calculators::macd(
            &closes,
            cfg.indicators.macd.fast_period,
            cfg.indicators.macd.slow_period,
            cfg.indicators.macd.signal_period,
        );
        let latest_macd = macd_line.last().copied().unwrap_or(Decimal::ZERO);
        let latest_macd_signal = signal_line.last().copied().unwrap_or(Decimal::ZERO);
        let latest_macd_hist = histogram.last().copied().unwrap_or(Decimal::ZERO);

        let vwap_series = calculators::vwap(&candle_vec, cfg.indicators.vwap.window);
        let latest_vwap = vwap_series.last().copied().unwrap_or(last_close);

        let atr_series = calculators::atr(&candle_vec, cfg.indicators.atr.period);
        let latest_atr = atr_series.last().copied().unwrap_or(Decimal::ZERO);

        let momentum_series = calculators::momentum(&closes, cfg.indicators.momentum.period);
        let latest_momentum = momentum_series.last().copied().unwrap_or(Decimal::ZERO);

        let volume_series = calculators::volume_ratio(&candle_vec, cfg.indicators.volume.window);
        let latest_volume_ratio = volume_series.last().copied().unwrap_or(Decimal::ONE);

        meta.insert("smaFast".into(), json!(latest_sma_fast));
        meta.insert("smaSlow".into(), json!(latest_sma_slow));
        meta.insert("rsi".into(), json!(latest_rsi));
        meta.insert("macd".into(), json!(latest_macd));
        meta.insert("macdSignal".into(), json!(latest_macd_signal));
        meta.insert("macdHistogram".into(), json!(latest_macd_hist));
        meta.insert("vwap".into(), json!(latest_vwap));
        meta.insert("atr".into(), json!(latest_atr));
        meta.insert("momentum".into(), json!(latest_momentum));
        meta.insert("volumeRatio".into(), json!(latest_volume_ratio));

        let signal_type = if latest_sma_fast > latest_sma_slow
            && latest_rsi < cfg.indicators.rsi.overbought
        {
            SignalType::Buy
        } else if latest_sma_fast < latest_sma_slow && latest_rsi > cfg.indicators.rsi.oversold {
            SignalType::Sell
        } else {
            SignalType::Neutral
        };

        let strength = (latest_macd_hist.abs() + latest_momentum.abs()) / Decimal::from(2);

        let signal = Signal {
            id: uuid::new_uuid(),
            ts: latest_ts,
            r#type: signal_type,
            value: last_close,
            strength,
            metadata: meta,
        };

        telemetry::emit(
            "indicator_engine",
            TelemetryLevel::Debug,
            "signal_generated",
            &[
                ("type", json!(format!("{:?}", signal.r#type))),
                ("price", json!(signal.value)),
            ],
        );

        Ok(vec![signal])
    }

    fn push_candle(&mut self, candle: crate::api::dto::Candle) {
        if self.candles.len() == MAX_HISTORY {
            self.candles.pop_front();
        }
        self.candles.push_back(candle);
    }

    pub fn reset(&mut self) {
        self.candles.clear();
    }
}
