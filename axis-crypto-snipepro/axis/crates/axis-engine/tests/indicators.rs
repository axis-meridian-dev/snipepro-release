use axis_engine::engine::indicators::calculators;
use rust_decimal::prelude::FromPrimitive;
use rust_decimal::Decimal;
use rust_decimal_macros::dec;

fn decimal_series(values: &[f64]) -> Vec<Decimal> {
    values
        .iter()
        .map(|v| Decimal::from_f64(*v).unwrap())
        .collect()
}

#[test]
fn sma_on_constant_series_matches_constant() {
    let series = decimal_series(&[100.0; 8]);
    let sma = calculators::sma(&series, 4);
    for value in sma.iter().skip(3) {
        assert_eq!(*value, dec!(100));
    }
}

#[test]
fn rsi_stays_within_bounds() {
    let series = decimal_series(&[100.0, 101.0, 102.5, 101.0, 100.5, 103.0, 104.0]);
    let rsi = calculators::rsi(&series, 3);
    for value in rsi {
        assert!(value >= Decimal::ZERO);
        assert!(value <= dec!(100));
    }
}

#[test]
fn macd_histogram_zero_when_fast_equals_slow() {
    let series = decimal_series(&[1.0, 1.0, 1.0, 1.0, 1.0, 1.0, 1.0]);
    let (_macd, signal, hist) = calculators::macd(&series, 3, 3, 3);
    for value in hist {
        assert_eq!(value, Decimal::ZERO);
    }
    for value in signal {
        assert!(value.is_zero());
    }
}
#[test]
fn sma_matches_expected_values_for_fixture() {
    use rust_decimal::prelude::ToPrimitive;
    let closes = decimal_series(&[
        104.0, 105.5, 106.0, 107.5, 108.0, 109.5, 110.0, 111.5, 112.0, 113.5,
    ]);
    let sma = calculators::sma(&closes, 3);
    let expected = [
        0.0,
        0.0,
        105.1666666667,
        106.3333333333,
        107.1666666667,
        108.3333333333,
        109.1666666667,
        110.3333333333,
        111.1666666667,
        112.3333333333,
    ];
    for (idx, (value, exp)) in sma.iter().zip(expected.iter()).enumerate() {
        if *exp == 0.0 {
            assert!(value.is_zero(), "index {idx} expected zero but was {value}");
        } else {
            let diff = value.to_f64().unwrap() - exp;
            assert!(diff.abs() < 1e-6, "index {idx} expected {exp} got {value}");
        }
    }
}
