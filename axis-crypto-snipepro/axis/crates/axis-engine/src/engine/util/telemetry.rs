use serde_json::Value;

#[derive(Debug, Clone, Copy)]
#[allow(dead_code)]
pub enum TelemetryLevel {
    Trace,
    Debug,
    Info,
    Warn,
    Error,
}

#[allow(dead_code)]
pub fn emit(component: &str, level: TelemetryLevel, message: &str, fields: &[(&str, Value)]) {
    #[cfg(feature = "telemetry_json")]
    {
        use chrono::Utc;
        let ts = Utc::now();
        let mut payload = serde_json::Map::new();
        payload.insert("component".into(), Value::String(component.into()));
        payload.insert(
            "level".into(),
            Value::String(format!("{:?}", level).to_lowercase()),
        );
        payload.insert("ts".into(), Value::String(ts.to_rfc3339()));
        payload.insert("message".into(), Value::String(message.into()));
        for (k, v) in fields {
            payload.insert((*k).into(), v.clone());
        }
        let line = Value::Object(payload);
        if let Ok(serialized) = serde_json::to_string(&line) {
            println!("{}", serialized);
        }
    }
    #[cfg(not(feature = "telemetry_json"))]
    {
        let _ = (component, level, message, fields);
    }
}
