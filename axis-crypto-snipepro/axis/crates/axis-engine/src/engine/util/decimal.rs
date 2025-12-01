use rust_decimal::Decimal;

const MAX_SQRT_ITERS: u8 = 24;

pub fn safe_div(numerator: Decimal, denominator: Decimal) -> Decimal {
    if denominator.is_zero() {
        Decimal::ZERO
    } else {
        numerator / denominator
    }
}

pub fn mean(series: &[Decimal]) -> Decimal {
    if series.is_empty() {
        return Decimal::ZERO;
    }
    let sum: Decimal = series.iter().copied().sum();
    safe_div(sum, Decimal::from(series.len() as u32))
}

pub fn variance(series: &[Decimal]) -> Decimal {
    if series.len() < 2 {
        return Decimal::ZERO;
    }
    let avg = mean(series);
    let mut accum = Decimal::ZERO;
    for value in series {
        let diff = *value - avg;
        accum += diff * diff;
    }
    safe_div(accum, Decimal::from((series.len() - 1) as u32))
}

pub fn std_dev(series: &[Decimal]) -> Decimal {
    sqrt_decimal(variance(series))
}

pub fn clamp(value: Decimal, min: Decimal, max: Decimal) -> Decimal {
    if value < min {
        min
    } else if value > max {
        max
    } else {
        value
    }
}

pub fn ema_multiplier(period: usize) -> Decimal {
    if period == 0 {
        return Decimal::ZERO;
    }
    Decimal::from(2) / (Decimal::from(period as u32) + Decimal::ONE)
}

pub fn percent(value: Decimal, percent_bps: Decimal) -> Decimal {
    safe_div(value * percent_bps, Decimal::from(10_000u32))
}

pub fn sqrt_decimal(value: Decimal) -> Decimal {
    if value <= Decimal::ZERO {
        return Decimal::ZERO;
    }
    let mut x = value;
    let mut last = Decimal::ZERO;
    let two = Decimal::from(2);
    for _ in 0..MAX_SQRT_ITERS {
        if x == last {
            break;
        }
        last = x;
        x = (x + safe_div(value, x)) / two;
    }
    x
}
