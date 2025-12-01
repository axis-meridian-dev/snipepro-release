import 'package:flutter/material.dart';

class StakeScreen extends StatelessWidget {
  const StakeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: const [
        _InfoCard(
          title: 'Stake AXIS',
          description:
              'Stake and unstake tokens once the Anchor programs are wired. Rewards and penalties will render here.',
        ),
        SizedBox(height: 12),
        _InfoCard(
          title: 'Vesting Schedules',
          description:
              'Monitor vesting cliffs, claimable balances, and treasury TVL once the vesting program is deployed.',
        ),
      ],
    );
  }
}

class _InfoCard extends StatelessWidget {
  const _InfoCard({required this.title, required this.description});

  final String title;
  final String description;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(title, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w600)),
            const SizedBox(height: 12),
            Text(description),
          ],
        ),
      ),
    );
  }
}
