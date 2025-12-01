use chrono::{DateTime, Utc};
use indexmap::IndexMap;
use rust_decimal::Decimal;

use crate::api::dto::{
    Balance, Candle, EngineConfig, Fill, MarketDataBatch, OrderRequest, OrderSide, Position, Signal,
};
use crate::engine::util::time;

#[derive(Debug, Default, Clone)]
struct BalanceRecord {
    free: Decimal,
    locked: Decimal,
}

#[derive(Debug, Default, Clone)]
struct PositionRecord {
    qty: Decimal,
    avg_entry_price: Decimal,
    marked_price: Decimal,
    unrealized_pnl: Decimal,
    realized_pnl: Decimal,
    last_updated: DateTime<Utc>,
}

#[derive(Debug)]
pub struct AccountState {
    base_asset: String,
    quote_asset: String,
    balances: IndexMap<String, BalanceRecord>,
    positions: IndexMap<String, PositionRecord>,
    last_candle: Option<Candle>,
    last_signals: Vec<Signal>,
}

impl AccountState {
    pub fn new(cfg: EngineConfig) -> Self {
        let mut balances = IndexMap::new();
        balances.insert(cfg.base_asset.clone(), BalanceRecord::default());
        balances.insert(cfg.quote_asset.clone(), BalanceRecord::default());
        Self {
            base_asset: cfg.base_asset,
            quote_asset: cfg.quote_asset,
            balances,
            positions: IndexMap::new(),
            last_candle: None,
            last_signals: Vec::new(),
        }
    }

    pub fn update_market_feed(&mut self, feed: &MarketDataBatch) {
        if let Some(last) = feed.candles.last() {
            self.last_candle = Some(last.clone());
            self.mark_positions(last.close, last.ts);
        }
    }

    pub fn ingest_signals(&mut self, signals: &[Signal]) {
        self.last_signals = signals.to_vec();
    }

    pub fn balances(&self) -> Vec<Balance> {
        self.balances
            .iter()
            .map(|(asset, record)| Balance {
                asset: asset.clone(),
                free: record.free,
                locked: record.locked,
                value: record.free + record.locked,
            })
            .collect()
    }

    pub fn positions(&self) -> Vec<Position> {
        self.positions
            .iter()
            .map(|(symbol, record)| Position {
                symbol: symbol.clone(),
                qty: record.qty,
                avg_entry_price: record.avg_entry_price,
                marked_price: record.marked_price,
                unrealized_pnl: record.unrealized_pnl,
                realized_pnl: record.realized_pnl,
                last_updated: record.last_updated,
            })
            .collect()
    }

    pub fn apply_fill(&mut self, req: &OrderRequest, fill: &Fill) {
        let cost = fill.price * fill.qty;
        let quote_asset = self.quote_asset.clone();
        let base_asset = self.base_asset.clone();
        match req.side {
            OrderSide::Buy => {
                self.decrease_balance(&quote_asset, cost);
                self.increase_balance(&base_asset, fill.qty);
                self.update_position(fill.qty, fill.price, fill.ts, true);
            }
            OrderSide::Sell => {
                self.decrease_balance(&base_asset, fill.qty);
                self.increase_balance(&quote_asset, cost);
                self.update_position(fill.qty, fill.price, fill.ts, false);
            }
        }
    }

    fn mark_positions(&mut self, mark_price: Decimal, ts: DateTime<Utc>) {
        if let Some(position) = self.positions.get_mut(&self.base_asset) {
            position.marked_price = mark_price;
            position.unrealized_pnl = (mark_price - position.avg_entry_price) * position.qty;
            position.last_updated = ts;
        }
    }

    fn update_position(&mut self, qty: Decimal, price: Decimal, ts: DateTime<Utc>, is_buy: bool) {
        let record = self
            .positions
            .entry(self.base_asset.clone())
            .or_insert_with(|| PositionRecord {
                avg_entry_price: price,
                last_updated: ts,
                ..Default::default()
            });
        if is_buy {
            let total_qty = record.qty + qty;
            if total_qty > Decimal::ZERO {
                record.avg_entry_price =
                    ((record.avg_entry_price * record.qty) + price * qty) / total_qty;
            }
            record.qty += qty;
        } else if qty >= record.qty {
            let realized = (price - record.avg_entry_price) * record.qty;
            record.realized_pnl += realized;
            record.qty = Decimal::ZERO;
            record.avg_entry_price = Decimal::ZERO;
            record.unrealized_pnl = Decimal::ZERO;
        } else {
            let realized = (price - record.avg_entry_price) * qty;
            record.realized_pnl += realized;
            record.qty -= qty;
        }
        record.marked_price = price;
        record.last_updated = ts;
    }

    fn increase_balance(&mut self, asset: &str, amount: Decimal) {
        let entry = self
            .balances
            .entry(asset.to_string())
            .or_insert_with(BalanceRecord::default);
        entry.free += amount;
    }

    fn decrease_balance(&mut self, asset: &str, amount: Decimal) {
        let entry = self
            .balances
            .entry(asset.to_string())
            .or_insert_with(BalanceRecord::default);
        entry.free -= amount;
    }

    pub fn last_price(&self) -> Decimal {
        self.last_candle
            .as_ref()
            .map(|c| c.close)
            .unwrap_or(Decimal::ONE)
    }

    pub fn last_timestamp(&self) -> DateTime<Utc> {
        self.last_candle
            .as_ref()
            .map(|c| c.ts)
            .unwrap_or_else(time::now_ts)
    }

    pub fn account_value(&self) -> Decimal {
        let quote_total = self
            .balances
            .get(&self.quote_asset)
            .map(|b| b.free + b.locked)
            .unwrap_or(Decimal::ZERO);
        let base_total = self
            .balances
            .get(&self.base_asset)
            .map(|b| b.free + b.locked)
            .unwrap_or(Decimal::ZERO);
        quote_total + base_total * self.last_price()
    }

    pub fn base_position_qty(&self) -> Decimal {
        self.positions
            .get(&self.base_asset)
            .map(|p| p.qty)
            .unwrap_or(Decimal::ZERO)
    }
}
