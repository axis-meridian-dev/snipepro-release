import 'package:flutter/material.dart';

final axisTheme = ThemeData(
  colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF6366F1), brightness: Brightness.dark),
  useMaterial3: true,
  scaffoldBackgroundColor: const Color(0xFF070C18),
  cardTheme: CardTheme(
    color: const Color(0xFF111A2D),
    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
  ),
  textTheme: const TextTheme(
    bodyMedium: TextStyle(fontFamily: 'Inter'),
  ),
);
