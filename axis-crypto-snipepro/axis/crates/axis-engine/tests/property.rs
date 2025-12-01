use axis_engine::engine::indicators::calculators;
use proptest::prelude::*;
use rust_decimal::prelude::FromPrimitive;
use rust_decimal::Decimal;

fn to_decimal_vec(input: Vec<f64>) -> Vec<Decimal> {
    input
        .into_iter()
        .map(|v| Decimal::from_f64(v).unwrap())
        .collect()
}

proptest! {
    #[test]
    fn sma_of_constant_series_remains_constant(value in 0.1f64..10.0, len in 5usize..25) {
        let series = vec![value; len];
        let decimals = to_decimal_vec(series);
        let sma = calculators::sma(&decimals, 3);
        for out in sma.into_iter().skip(2) {
            prop_assert!((out - Decimal::from_f64(value).unwrap()).abs() < Decimal::from_f64(1e-6).unwrap());
        }
    }
}
