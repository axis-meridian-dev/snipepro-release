use chrono::{DateTime, Datelike, Duration, TimeZone, Utc};

pub fn now_ts() -> DateTime<Utc> {
    Utc::now()
}

pub fn from_millis(millis: i64) -> DateTime<Utc> {
    Utc.timestamp_millis_opt(millis)
        .single()
        .unwrap_or_else(Utc::now)
}

pub fn to_millis(ts: DateTime<Utc>) -> i64 {
    ts.timestamp_millis()
}

pub fn advance(ts: DateTime<Utc>, millis: i64) -> DateTime<Utc> {
    ts + Duration::milliseconds(millis)
}

pub fn start_of_day(ts: DateTime<Utc>) -> DateTime<Utc> {
    let date = ts.date_naive();
    Utc.with_ymd_and_hms(date.year(), date.month(), date.day(), 0, 0, 0)
        .single()
        .unwrap()
}
