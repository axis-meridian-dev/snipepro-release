import 'package:flutter/material.dart';

class TradeScreen extends StatelessWidget {
  const TradeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.construction, size: 48, color: Colors.amber),
            const SizedBox(height: 16),
            const Text(
              "Trade panel coming soon",
              style: TextStyle(fontSize: 20, fontWeight: FontWeight.w600),
            ),
            const SizedBox(height: 12),
            const Text(
              "Wire transfers, swaps, and staking flows once the SDK is connected.",
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }
}
