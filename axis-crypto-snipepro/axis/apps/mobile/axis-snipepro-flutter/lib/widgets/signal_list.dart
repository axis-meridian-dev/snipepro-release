import 'package:flutter/material.dart';

import '../models.dart';

class SignalList extends StatelessWidget {
  const SignalList({super.key, required this.signals});

  final List<SignalDto> signals;

  @override
  Widget build(BuildContext context) {
    if (signals.isEmpty) {
      return const Text("No signals emitted yet.");
    }
    return Column(
      children: signals
          .map(
            (signal) => ListTile(
              leading: _SignalPill(type: signal.type),
              title: Text(signal.id),
              subtitle: Text("Price ${signal.value.toStringAsFixed(2)} • Strength ${signal.strength.toStringAsFixed(2)}"),
            ),
          )
          .toList(),
    );
  }
}

class _SignalPill extends StatelessWidget {
  const _SignalPill({required this.type});

  final String type;

  @override
  Widget build(BuildContext context) {
    Color color;
    switch (type) {
      case 'buy':
        color = Colors.greenAccent;
        break;
      case 'sell':
        color = Colors.redAccent;
        break;
      default:
        color = Colors.blueGrey;
    }
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: color.withOpacity(0.2),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: color.withOpacity(0.4)),
      ),
      child: Text(type.toUpperCase(), style: TextStyle(color: color, fontSize: 12)),
    );
  }
}
