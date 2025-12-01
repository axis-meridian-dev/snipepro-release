use thiserror::Error;

#[derive(Debug, Error)]
pub enum EngineError {
    #[error("invalid input: {0}")]
    InvalidInput(String),
    #[error("configuration error: {0}")]
    InvalidConfig(String),
    #[error("risk violation: {0}")]
    RiskViolation(String),
    #[error("order rejected: {0}")]
    OrderRejected(String),
    #[error("data error: {0}")]
    Data(String),
    #[error("indicator error: {0}")]
    Indicator(String),
    #[error("backtest error: {0}")]
    Backtest(String),
    #[error("io error: {0}")]
    Io(String),
    #[error("serialization error: {0}")]
    Serde(String),
    #[error("unknown error: {0}")]
    Unknown(String),
}

impl EngineError {
    pub fn with_msg<T: Into<String>>(self, msg: T) -> Self {
        match self {
            Self::InvalidInput(_) => Self::InvalidInput(msg.into()),
            Self::InvalidConfig(_) => Self::InvalidConfig(msg.into()),
            Self::RiskViolation(_) => Self::RiskViolation(msg.into()),
            Self::OrderRejected(_) => Self::OrderRejected(msg.into()),
            Self::Data(_) => Self::Data(msg.into()),
            Self::Indicator(_) => Self::Indicator(msg.into()),
            Self::Backtest(_) => Self::Backtest(msg.into()),
            Self::Io(_) => Self::Io(msg.into()),
            Self::Serde(_) => Self::Serde(msg.into()),
            Self::Unknown(_) => Self::Unknown(msg.into()),
        }
    }
}
