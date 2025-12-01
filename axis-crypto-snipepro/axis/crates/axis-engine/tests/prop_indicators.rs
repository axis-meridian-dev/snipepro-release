use axis_engine::engine::indicators::calculators;
use proptest::prelude::*;
use rust_decimal::prelude::FromPrimitive;
use rust_decimal::Decimal;
use rust_decimal_macros::dec;

fn decimals_from_f64(values: &[f64]) -> Vec<Decimal> {
    values
        .iter()
        .map(|v| Decimal::from_f64(*v).unwrap_or(Decimal::ZERO))
        .collect()
}

proptest! {
    #[test]
    fn rsi_output_stays_within_bounds(samples in prop::collection::vec(-10_000.0f64..10_000.0, 30..120)) {
        let series = decimals_from_f64(&samples);
        let rsi = calculators::rsi(&series, 14);
        for value in rsi {
            prop_assert!(value >= Decimal::ZERO && value <= dec!(100));
        }
    }

    #[test]
    fn macd_histogram_length_matches_input(samples in prop::collection::vec(-5_000.0f64..5_000.0, 40..100)) {
        let series = decimals_from_f64(&samples);
        let (macd_line, signal_line, histogram) = calculators::macd(&series, 12, 26, 9);
        prop_assert_eq!(macd_line.len(), series.len());
        prop_assert_eq!(signal_line.len(), series.len());
        prop_assert_eq!(histogram.len(), series.len());
    }

    #[test]
    fn vwap_last_value_stays_within_recent_range(samples in prop::collection::vec(-1_000.0f64..1_000.0, 20..80)) {
        let closes = decimals_from_f64(&samples);
        let candles = closes.iter().enumerate().map(|(idx, close)| {
            axis_engine::api::dto::Candle {
                ts: chrono::Utc::now() + chrono::Duration::minutes(idx as i64),
                open: *close,
                high: *close,
                low: *close,
                close: *close,
                volume: dec!(1),
            }
        }).collect::<Vec<_>>();

        let vwap = calculators::vwap(&candles, 10);
        if let Some(last_vwap) = vwap.last() {
            // VWAP is a volume-weighted average over the recent window,
            // so it should stay within the min/max of that window.
            let window_len = 10.min(closes.len());
            let window = &closes[closes.len() - window_len..];
            let min_close = window.iter().cloned().fold(Decimal::MAX, Decimal::min);
            let max_close = window.iter().cloned().fold(Decimal::MIN, Decimal::max);

            prop_assert!(*last_vwap >= min_close && *last_vwap <= max_close);
        }
    }
}
