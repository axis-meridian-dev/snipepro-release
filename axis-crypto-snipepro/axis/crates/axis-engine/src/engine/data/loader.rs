use std::fs::File;
use std::path::Path;
use std::str::FromStr;

use csv::ReaderBuilder;
use parquet::data_type::Decimal as ParquetDecimal;
use parquet::file::reader::{FileReader, SerializedFileReader};
use parquet::record::{Field, RowAccessor};
use rust_decimal::prelude::*;
use rust_decimal::Decimal;

use crate::api::dto::{Candle, MarketDataRequest};
use crate::api::error::EngineError;
use crate::engine::util::time;

pub fn load_market_data(request: &MarketDataRequest) -> Result<Vec<Candle>, EngineError> {
    match request {
        MarketDataRequest::Csv {
            path, has_headers, ..
        } => load_csv(path, *has_headers),
        MarketDataRequest::Parquet { path, .. } => load_parquet(path),
        MarketDataRequest::Batch { candles } => Ok(candles.clone()),
    }
}

fn load_csv<P: AsRef<Path>>(path: P, has_headers: bool) -> Result<Vec<Candle>, EngineError> {
    let mut reader = ReaderBuilder::new()
        .has_headers(has_headers)
        .from_path(&path)
        .map_err(|err| EngineError::Data(err.to_string()))?;
    let mut candles = Vec::new();
    for row in reader.records() {
        let record = row.map_err(|err| EngineError::Data(err.to_string()))?;
        if record.len() < 6 {
            return Err(EngineError::Data(
                "csv row must contain at least 6 columns".into(),
            ));
        }
        let ts: i64 = record
            .get(0)
            .ok_or_else(|| EngineError::Data("missing timestamp column".into()))?
            .parse()
            .map_err(|err| EngineError::Data(format!("invalid timestamp: {err}")))?;
        let open = parse_decimal(record.get(1).unwrap())?;
        let high = parse_decimal(record.get(2).unwrap())?;
        let low = parse_decimal(record.get(3).unwrap())?;
        let close = parse_decimal(record.get(4).unwrap())?;
        let volume = parse_decimal(record.get(5).unwrap())?;
        candles.push(Candle {
            ts: time::from_millis(ts),
            open,
            high,
            low,
            close,
            volume,
        });
    }
    Ok(candles)
}

fn load_parquet<P: AsRef<Path>>(path: P) -> Result<Vec<Candle>, EngineError> {
    let file = File::open(&path)
        .map_err(|err| EngineError::Data(format!("failed to open parquet file: {err}")))?;
    let reader = SerializedFileReader::new(file)
        .map_err(|err| EngineError::Data(format!("invalid parquet file: {err}")))?;
    let mut iter = reader
        .get_row_iter(None)
        .map_err(|err| EngineError::Data(format!("failed to iterate parquet rows: {err}")))?;
    let mut candles = Vec::new();
    while let Some(row_result) = iter.next() {
        let row =
            row_result.map_err(|err| EngineError::Data(format!("invalid parquet row: {err}")))?;
        let ts = row
            .get_long(0)
            .map_err(|err| EngineError::Data(format!("invalid parquet ts: {err}")))?;
        let open = decimal_from_row(&row, 1)?;
        let high = decimal_from_row(&row, 2)?;
        let low = decimal_from_row(&row, 3)?;
        let close = decimal_from_row(&row, 4)?;
        let volume = decimal_from_row(&row, 5)?;
        candles.push(Candle {
            ts: time::from_millis(ts),
            open,
            high,
            low,
            close,
            volume,
        });
    }
    Ok(candles)
}

fn decimal_from_row(row: &parquet::record::Row, idx: usize) -> Result<Decimal, EngineError> {
    let field = row
        .get_column_iter()
        .nth(idx)
        .map(|(_, field)| field)
        .ok_or_else(|| EngineError::Data("missing parquet field".into()))?;

    match field {
        Field::Double(value) => Decimal::from_f64(*value)
            .ok_or_else(|| EngineError::Data("failed to convert float to decimal".into())),
        Field::Float(value) => Decimal::from_f32(*value)
            .ok_or_else(|| EngineError::Data("failed to convert float to decimal".into())),
        Field::Int(value) => Ok(Decimal::from(*value)),
        Field::Long(value) => Ok(Decimal::from(*value)),
        Field::UInt(value) => Ok(Decimal::from(*value)),
        Field::ULong(value) => Ok(Decimal::from(*value)),
        Field::Short(value) => Ok(Decimal::from(*value)),
        Field::UShort(value) => Ok(Decimal::from(*value)),
        Field::Byte(value) => Ok(Decimal::from(*value)),
        Field::UByte(value) => Ok(Decimal::from(*value)),
        Field::Decimal(value) => decimal_from_parquet_decimal(value),
        other => Err(EngineError::Data(format!(
            "unsupported parquet field: {other:?}"
        ))),
    }
}

fn parse_decimal(value: &str) -> Result<Decimal, EngineError> {
    Decimal::from_str(value).map_err(|err| EngineError::Data(format!("invalid decimal: {err}")))
}

fn decimal_from_parquet_decimal(value: &ParquetDecimal) -> Result<Decimal, EngineError> {
    let scale = value.scale();
    if scale < 0 {
        return Err(EngineError::Data(
            "parquet decimal scale must not be negative".into(),
        ));
    }

    if scale as u32 > Decimal::MAX_SCALE {
        return Err(EngineError::Data(format!(
            "parquet decimal scale {scale} exceeds supported maximum {}",
            Decimal::MAX_SCALE
        )));
    }

    let unscaled = match value {
        ParquetDecimal::Int32 { value, .. } => i32::from_be_bytes(*value) as i128,
        ParquetDecimal::Int64 { value, .. } => i64::from_be_bytes(*value) as i128,
        ParquetDecimal::Bytes { value, .. } => {
            let bytes = value.data();
            if bytes.len() > 16 {
                return Err(EngineError::Data(
                    "parquet decimal wider than 128 bits is not supported".into(),
                ));
            }
            let negative = bytes.first().is_some_and(|b| b & 0x80 != 0);
            let mut buffer = if negative { [0xFFu8; 16] } else { [0u8; 16] };
            let start = buffer.len() - bytes.len();
            buffer[start..].copy_from_slice(bytes);
            i128::from_be_bytes(buffer)
        }
    };

    Ok(Decimal::from_i128_with_scale(unscaled, scale as u32))
}
