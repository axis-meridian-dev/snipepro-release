import 'package:flutter/material.dart';

import '../engine_bridge.dart';
import '../models.dart';
import '../samples.dart';
import '../widgets/metric_card.dart';
import '../widgets/signal_list.dart';

class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key});

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  final _bridge = engineBridge;
  bool _loading = false;
  List<Balance> _balances = const [];
  List<PositionDto> _positions = const [];
  List<SignalDto> _signals = const [];
  BacktestResultDto? _backtest;
  String? _error;

  @override
  void initState() {
    super.initState();
    _bootstrap();
  }

  Future<void> _bootstrap() async {
    setState(() => _loading = true);
    try {
      await _bridge.createEngine(sampleEngineConfig);
      await _refreshBalances();
    } catch (err) {
      setState(() => _error = err.toString());
    } finally {
      setState(() => _loading = false);
    }
  }

  Future<void> _refreshBalances() async {
    final balances = await _bridge.getBalances();
    final positions = await _bridge.getPositions();
    setState(() {
      _balances = balances;
      _positions = positions;
    });
  }

  Future<void> _pushMarketBatch() async {
    setState(() => _loading = true);
    try {
      final signals = await _bridge.updateMarketData(sampleMarketBatch());
      await _refreshBalances();
      setState(() => _signals = signals);
    } catch (err) {
      setState(() => _error = err.toString());
    } finally {
      setState(() => _loading = false);
    }
  }

  Future<void> _runBacktest() async {
    setState(() => _loading = true);
    try {
      final result = await _bridge.runBacktest(sampleBacktestRequest());
      setState(() => _backtest = result);
    } catch (err) {
      setState(() => _error = err.toString());
    } finally {
      setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final latestSignal = _signals.isNotEmpty ? _signals.last : null;

    return RefreshIndicator(
      onRefresh: _refreshBalances,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Wrap(
            spacing: 12,
            runSpacing: 12,
            children: [
              ElevatedButton.icon(
                onPressed: _pushMarketBatch,
                icon: const Icon(Icons.timeline),
                label: const Text("Push Market Batch"),
              ),
              ElevatedButton.icon(
                onPressed: _runBacktest,
                icon: const Icon(Icons.play_arrow),
                label: const Text("Run Backtest"),
              ),
            ],
          ),
          const SizedBox(height: 16),
          if (_error != null)
            Card(
              color: Colors.red.withOpacity(0.15),
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Text(_error!, style: const TextStyle(color: Colors.redAccent)),
              ),
            ),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text("Balances", style: TextStyle(fontSize: 18, fontWeight: FontWeight.w600)),
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 16,
                    runSpacing: 16,
                    children: _balances
                        .map(
                          (balance) => MetricCard(
                            label: balance.asset,
                            value: balance.free.toStringAsFixed(3),
                            hint: "Locked ${balance.locked.toStringAsFixed(3)}",
                          ),
                        )
                        .toList(),
                  ),
                  if (_balances.isEmpty)
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: 8),
                      child: Text("No balances yet. Push market data to populate state."),
                    ),
                ],
              ),
            ),
          ),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text("Latest Signal", style: TextStyle(fontSize: 18, fontWeight: FontWeight.w600)),
                  const SizedBox(height: 12),
                  latestSignal == null
                      ? const Text("No signals emitted yet.")
                      : SignalList(signals: _signals.take(10).toList()),
                ],
              ),
            ),
          ),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text("Backtest Metrics", style: TextStyle(fontSize: 18, fontWeight: FontWeight.w600)),
                  const SizedBox(height: 12),
                  if (_backtest == null)
                    const Text("Run a backtest to view metrics.")
                  else ...[
                    Wrap(
                      spacing: 16,
                      runSpacing: 16,
                      children: [
                        MetricCard(
                          label: "Total Return",
                          value: "${_backtest!.metrics.totalReturn.toStringAsFixed(2)}%",
                        ),
                        MetricCard(
                          label: "Annualized",
                          value: "${_backtest!.metrics.annualizedReturn.toStringAsFixed(2)}%",
                        ),
                        MetricCard(
                          label: "Sharpe",
                          value: _backtest!.metrics.sharpe.toStringAsFixed(2),
                        ),
                        MetricCard(
                          label: "Max DD",
                          value: "${_backtest!.metrics.maxDrawdown.toStringAsFixed(2)}%",
                        ),
                        MetricCard(
                          label: "Win Rate",
                          value: "${_backtest!.metrics.winRate.toStringAsFixed(2)}%",
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    Text(
                      const JsonEncoder.withIndent('  ').convert(
                        _backtest!.equityCurve
                            .take(8)
                            .map((point) => {
                                  "ts": point.timestamp,
                                  "value": point.value,
                                })
                            .toList(),
                      ),
                      style: const TextStyle(fontFamily: 'JetBrains Mono'),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
