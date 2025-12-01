import 'package:flutter/material.dart';

import '../samples.dart';

class BotsScreen extends StatelessWidget {
  const BotsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final bots = sampleBotProfiles();
    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: bots.length,
      itemBuilder: (context, index) {
        final bot = bots[index];
        return Card(
          child: ListTile(
            title: Text(bot['name'] as String),
            subtitle: Text(bot['description'] as String),
            trailing: const Icon(Icons.chevron_right),
          ),
        );
      },
    );
  }
}
