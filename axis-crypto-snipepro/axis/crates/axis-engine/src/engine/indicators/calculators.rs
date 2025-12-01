use crate::api::dto::Candle;
use crate::engine::util::decimal::{ema_multiplier, safe_div};
use rust_decimal::Decimal;

pub fn sma(series: &[Decimal], period: usize) -> Vec<Decimal> {
    if period == 0 || series.is_empty() {
        return Vec::new();
    }
    let mut out = Vec::with_capacity(series.len());
    let mut sum = Decimal::ZERO;
    for (idx, value) in series.iter().enumerate() {
        sum += *value;
        if idx >= period {
            sum -= series[idx - period];
        }
        if idx + 1 >= period {
            out.push(safe_div(sum, Decimal::from(period as u32)));
        } else {
            out.push(Decimal::ZERO);
        }
    }
    out
}

pub fn ema(series: &[Decimal], period: usize) -> Vec<Decimal> {
    if period == 0 || series.is_empty() {
        return Vec::new();
    }
    let multiplier = ema_multiplier(period);
    let mut out = Vec::with_capacity(series.len());
    let mut ema_value = series[0];
    for price in series.iter() {
        ema_value = (*price - ema_value) * multiplier + ema_value;
        out.push(ema_value);
    }
    out
}

pub fn rsi(series: &[Decimal], period: usize) -> Vec<Decimal> {
    if period == 0 || series.len() < 2 {
        return vec![Decimal::ZERO; series.len()];
    }
    let mut gains = Decimal::ZERO;
    let mut losses = Decimal::ZERO;
    let mut out = vec![Decimal::ZERO; series.len()];
    for i in 1..series.len() {
        let change = series[i] - series[i - 1];
        if change > Decimal::ZERO {
            gains += change;
        } else {
            losses -= change;
        }
        if i >= period {
            let avg_gain = safe_div(gains, Decimal::from(period as u32));
            let avg_loss = safe_div(losses, Decimal::from(period as u32));
            let rs = if avg_loss.is_zero() {
                Decimal::from(100)
            } else {
                safe_div(avg_gain, avg_loss)
            };
            out[i] = Decimal::from(100) - safe_div(Decimal::from(100), Decimal::ONE + rs);
            let prev_change = series[i - period + 1] - series[i - period];
            if prev_change > Decimal::ZERO {
                gains -= prev_change;
            } else {
                losses += prev_change;
            }
        }
    }
    out
}

pub fn macd(
    series: &[Decimal],
    fast_period: usize,
    slow_period: usize,
    signal_period: usize,
) -> (Vec<Decimal>, Vec<Decimal>, Vec<Decimal>) {
    if series.is_empty() {
        return (Vec::new(), Vec::new(), Vec::new());
    }
    let fast = ema(series, fast_period);
    let slow = ema(series, slow_period);
    let mut macd_line = Vec::with_capacity(series.len());
    for idx in 0..series.len() {
        let fast_value = fast.get(idx).copied().unwrap_or(Decimal::ZERO);
        let slow_value = slow.get(idx).copied().unwrap_or(Decimal::ZERO);
        macd_line.push(fast_value - slow_value);
    }
    let signal_line = ema(&macd_line, signal_period);
    let mut histogram = Vec::with_capacity(series.len());
    for idx in 0..series.len() {
        let signal_value = signal_line.get(idx).copied().unwrap_or(Decimal::ZERO);
        histogram.push(macd_line[idx] - signal_value);
    }
    (macd_line, signal_line, histogram)
}

pub fn vwap(candles: &[Candle], window: usize) -> Vec<Decimal> {
    if window == 0 || candles.is_empty() {
        return Vec::new();
    }
    let mut out = Vec::with_capacity(candles.len());
    let mut cumulative_pv = Decimal::ZERO;
    let mut cumulative_volume = Decimal::ZERO;
    for (idx, candle) in candles.iter().enumerate() {
        let typical_price = (candle.high + candle.low + candle.close) / Decimal::from(3);
        let pv = typical_price * candle.volume;
        cumulative_pv += pv;
        cumulative_volume += candle.volume;
        if idx >= window {
            let drop_candle = &candles[idx - window];
            let drop_typical =
                (drop_candle.high + drop_candle.low + drop_candle.close) / Decimal::from(3);
            cumulative_pv -= drop_typical * drop_candle.volume;
            cumulative_volume -= drop_candle.volume;
        }
        out.push(safe_div(cumulative_pv, cumulative_volume));
    }
    out
}

pub fn atr(candles: &[Candle], period: usize) -> Vec<Decimal> {
    if period == 0 || candles.is_empty() {
        return Vec::new();
    }
    let mut trs = Vec::with_capacity(candles.len());
    for (idx, candle) in candles.iter().enumerate() {
        if idx == 0 {
            trs.push((candle.high - candle.low).abs());
            continue;
        }
        let prev_close = candles[idx - 1].close;
        let high_low = candle.high - candle.low;
        let high_close = (candle.high - prev_close).abs();
        let low_close = (candle.low - prev_close).abs();
        let tr = high_low.max(high_close).max(low_close);
        trs.push(tr);
    }
    ema(&trs, period)
}

pub fn momentum(series: &[Decimal], period: usize) -> Vec<Decimal> {
    if period == 0 || series.is_empty() {
        return Vec::new();
    }
    let mut out = Vec::with_capacity(series.len());
    for idx in 0..series.len() {
        if idx < period {
            out.push(Decimal::ZERO);
        } else {
            out.push(series[idx] - series[idx - period]);
        }
    }
    out
}

pub fn volume_ratio(candles: &[Candle], window: usize) -> Vec<Decimal> {
    if window == 0 || candles.is_empty() {
        return Vec::new();
    }
    let mut out = Vec::with_capacity(candles.len());
    let mut sum = Decimal::ZERO;
    for (idx, candle) in candles.iter().enumerate() {
        sum += candle.volume;
        if idx >= window {
            sum -= candles[idx - window].volume;
        }
        if idx + 1 >= window {
            let avg = safe_div(sum, Decimal::from(window as u32));
            out.push(if avg.is_zero() {
                Decimal::ZERO
            } else {
                candle.volume / avg
            });
        } else {
            out.push(Decimal::ONE);
        }
    }
    out
}
