import "dart:convert";

import "bridge_generated.dart";
import "models.dart";

AxisEngineApi createAxisEngineApi() => AxisEngineApiImpl(createLib());

class EngineBridge {
  EngineBridge(this._api);

  final AxisEngineApi _api;

  Future<void> createEngine(Map<String, Object?> config) async {
    await _api.frbCreateEngine(jsonEncode(config));
  }

  Future<List<SignalDto>> updateMarketData(Map<String, Object?> batch) async {
    final payload = jsonEncode(batch);
    final result = await _api.frbUpdateMarketData(payload);
    return decodeSignals(result);
  }

  Future<List<Balance>> getBalances() async {
    final result = await _api.frbGetBalances();
    return decodeBalances(result);
  }

  Future<List<PositionDto>> getPositions() async {
    final result = await _api.frbGetPositions();
    return decodePositions(result);
  }

  Future<BacktestResultDto> runBacktest(Map<String, Object?> request) async {
    final payload = jsonEncode(request);
    final result = await _api.frbRunBacktest(payload);
    return decodeBacktest(result);
  }

  Future<void> placeOrder(Map<String, Object?> request) async {
    await _api.frbPlaceOrder(jsonEncode(request));
  }

  Future<void> reset() async {
    await _api.frbResetEngine();
  }
}

final engineBridge = EngineBridge(createAxisEngineApi());
