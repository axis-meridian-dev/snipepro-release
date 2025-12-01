import "dart:convert";

double _toDouble(Object? value) {
  if (value == null) return 0;
  if (value is num) return value.toDouble();
  return double.tryParse(value.toString()) ?? 0;
}

int _toInt(Object? value) {
  if (value == null) return 0;
  if (value is int) return value;
  return int.tryParse(value.toString()) ?? 0;
}

class Balance {
  Balance({required this.asset, required this.free, required this.locked});

  factory Balance.fromJson(Map<String, Object?> json) => Balance(
        asset: json['asset'] as String? ?? '',
        free: _toDouble(json['free']),
        locked: _toDouble(json['locked']),
      );

  final String asset;
  final double free;
  final double locked;
}

class PositionDto {
  PositionDto({
    required this.symbol,
    required this.qty,
    required this.entryPrice,
    required this.markPrice,
    required this.unrealizedPnl,
  });

  factory PositionDto.fromJson(Map<String, Object?> json) => PositionDto(
        symbol: json['symbol'] as String? ?? '',
        qty: _toDouble(json['qty']),
        entryPrice: _toDouble(json['avgEntryPrice'] ?? json['entryPrice']),
        markPrice: _toDouble(json['markedPrice'] ?? json['markPrice']),
        unrealizedPnl: _toDouble(json['unrealizedPnl']),
      );

  final String symbol;
  final double qty;
  final double entryPrice;
  final double markPrice;
  final double unrealizedPnl;
}

class SignalDto {
  SignalDto({
    required this.id,
    required this.timestamp,
    required this.type,
    required this.value,
    required this.strength,
    required this.metadata,
  });

  factory SignalDto.fromJson(Map<String, Object?> json) => SignalDto(
        id: json['id'] as String? ?? '',
        timestamp: json['ts'] as String? ?? '',
        type: json['type'] as String? ?? 'neutral',
        value: _toDouble(json['value']),
        strength: _toDouble(json['strength']),
        metadata: json['metadata'] as Map<String, Object?>? ?? const {},
      );

  final String id;
  final String timestamp;
  final String type;
  final double value;
  final double strength;
  final Map<String, Object?> metadata;
}

class BacktestMetrics {
  BacktestMetrics({
    required this.totalReturn,
    required this.annualizedReturn,
    required this.sharpe,
    required this.maxDrawdown,
    required this.winRate,
  });

  factory BacktestMetrics.fromJson(Map<String, Object?> json) => BacktestMetrics(
        totalReturn: _toDouble(json['totalReturn']),
        annualizedReturn: _toDouble(json['annualizedReturn']),
        sharpe: _toDouble(json['sharpeRatio'] ?? json['sharpe']),
        maxDrawdown: _toDouble(json['maxDrawdown']),
        winRate: _toDouble(json['winRate']),
      );

  final double totalReturn;
  final double annualizedReturn;
  final double sharpe;
  final double maxDrawdown;
  final double winRate;
}

class BacktestTrade {
  BacktestTrade({
    required this.id,
    required this.timestamp,
    required this.side,
    required this.qty,
    required this.price,
    required this.pnl,
  });

  factory BacktestTrade.fromJson(Map<String, Object?> json) => BacktestTrade(
        id: json['tradeId'] as String? ?? json['id'] as String? ?? '',
        timestamp: json['ts'] as String? ?? '',
        side: json['side'] as String? ?? '',
        qty: _toDouble(json['qty']),
        price: _toDouble(json['price']),
        // The engine does not expose per-trade PnL directly; treat as 0 for now.
        pnl: _toDouble(json['pnl'] ?? 0),
      );

  final String id;
  final String timestamp;
  final String side;
  final double qty;
  final double price;
  final double pnl;
}

class EquityPoint {
  EquityPoint({required this.timestamp, required this.value});

  factory EquityPoint.fromJson(Map<String, Object?> json) => EquityPoint(
        timestamp: json['ts'] as String? ?? '',
        value: _toDouble(json['equity'] ?? json['value']),
      );

  final String timestamp;
  final double value;
}

class BacktestResultDto {
  BacktestResultDto({
    required this.metrics,
    required this.balances,
    required this.trades,
    required this.equityCurve,
  });

  factory BacktestResultDto.fromJson(Map<String, Object?> json) => BacktestResultDto(
        metrics: BacktestMetrics.fromJson(
          (json['metrics'] as Map<String, Object?>?) ?? const {},
        ),
        balances: ((json['balances'] as List?) ?? const [])
            .map((item) => Balance.fromJson((item as Map).cast()))
            .toList(),
        trades: ((json['trades'] as List?) ?? const [])
            .map((item) => BacktestTrade.fromJson((item as Map).cast()))
            .toList(),
        equityCurve: ((json['equityCurve'] as List?) ?? const [])
            .map((item) => EquityPoint.fromJson((item as Map).cast()))
            .toList(),
      );

  final BacktestMetrics metrics;
  final List<Balance> balances;
  final List<BacktestTrade> trades;
  final List<EquityPoint> equityCurve;
}

List<Balance> decodeBalances(String json) {
  final decoded = jsonDecode(json) as List<dynamic>;
  return decoded
      .map((item) => Balance.fromJson((item as Map).cast()))
      .toList();
}

List<PositionDto> decodePositions(String json) {
  final decoded = jsonDecode(json) as List<dynamic>;
  return decoded
      .map((item) => PositionDto.fromJson((item as Map).cast()))
      .toList();
}

List<SignalDto> decodeSignals(String json) {
  final decoded = jsonDecode(json) as List<dynamic>;
  return decoded
      .map((item) => SignalDto.fromJson((item as Map).cast()))
      .toList();
}

BacktestResultDto decodeBacktest(String json) {
  final decoded = jsonDecode(json) as Map<String, Object?>;
  return BacktestResultDto.fromJson(decoded);
}

