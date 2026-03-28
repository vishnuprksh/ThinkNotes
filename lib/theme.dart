import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

class AppTheme {
  // Static non-themed colors
  static const Color cream = Color(0xFFFFFFFF);
  static const Color sky = Color(0xFF0ea5e9);
  static const Color coral = Color(0xFFef4444);
  static const Color peach = Color(0xFFfbbf24);
  static const Color darkRed = Color(0xFF991b1b);

  static ThemeData get lightTheme {
    return ThemeData(
      brightness: Brightness.light,
      primaryColor: const Color(0xFF1a73e8),
      scaffoldBackgroundColor: const Color(0xFFf3f2ee),
      colorScheme: const ColorScheme.light(
        primary: Color(0xFF1a73e8),
        secondary: Color(0xFF0f172a),
        surface: Color(0xFFffffff),
        error: coral,
        onPrimary: Colors.white,
        onSecondary: Colors.white,
        onSurface: Color(0xFF1f2937),
        onError: Colors.white,
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: const Color(0xFF1a73e8),
          foregroundColor: Colors.white,
          elevation: 2,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(9999),
          ),
        ),
      ),
      textTheme: GoogleFonts.interTextTheme(
        ThemeData.light().textTheme,
      ).apply(
        bodyColor: const Color(0xFF1f2937),
        displayColor: const Color(0xFF1f2937),
      ),
      extensions: const [
        AppColorsLight(),
      ],
    );
  }

  static ThemeData get darkTheme {
    return ThemeData(
      brightness: Brightness.dark,
      primaryColor: const Color(0xFF818CF8),
      scaffoldBackgroundColor: const Color(0xFF111827),
      colorScheme: const ColorScheme.dark(
        primary: Color(0xFF818CF8),
        secondary: Color(0xFFA78BFA),
        surface: Color(0xFF1f2937),
        error: coral,
        onPrimary: Colors.white,
        onSecondary: Colors.white,
        onSurface: Color(0xFFf9fafb),
        onError: Colors.white,
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: const Color(0xFF818CF8),
          foregroundColor: Colors.white,
          elevation: 2,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(9999),
          ),
        ),
      ),
      textTheme: GoogleFonts.interTextTheme(
        ThemeData.dark().textTheme,
      ).apply(
        bodyColor: const Color(0xFFf9fafb),
        displayColor: const Color(0xFFf9fafb),
      ),
      extensions: const [
        AppColorsDark(),
      ],
    );
  }
}

class AppColorsLight extends ThemeExtension<AppColorsLight> {
  final Color zinc950 = const Color(0xFFf8f9fa);
  final Color zinc900 = const Color(0xFFf1f3f5);
  final Color zinc800 = const Color(0xFFe9ecef);
  final Color zinc700 = const Color(0xFFdee2e6);
  final Color textMuted = const Color(0xFF6b7280);
  final Color border = const Color(0xFFe5e7eb);
  final Color accent = const Color(0xFFe8f0fe);
  final Color highlight = const Color(0x4D0EA5E9); // rgba(14, 165, 233, 0.3)
  final Color selection = const Color(0x330EA5E9); // rgba(14, 165, 233, 0.2)

  const AppColorsLight();

  @override
  ThemeExtension<AppColorsLight> copyWith() => this;

  @override
  ThemeExtension<AppColorsLight> lerp(ThemeExtension<AppColorsLight>? other, double t) => this;
}

class AppColorsDark extends ThemeExtension<AppColorsDark> {
  final Color zinc950 = const Color(0xFF030712);
  final Color zinc900 = const Color(0xFF111827);
  final Color zinc800 = const Color(0xFF1f2937);
  final Color zinc700 = const Color(0xFF374151);
  final Color textMuted = const Color(0xFF9ca3af);
  final Color border = const Color(0xFF374151);
  final Color accent = const Color(0xFF34D399);
  final Color highlight = const Color(0x66818CF8); // rgba(129, 140, 248, 0.4)
  final Color selection = const Color(0x66818CF8); // rgba(129, 140, 248, 0.4)

  const AppColorsDark();

  @override
  ThemeExtension<AppColorsDark> copyWith() => this;

  @override
  ThemeExtension<AppColorsDark> lerp(ThemeExtension<AppColorsDark>? other, double t) => this;
}

extension AppThemeExtension on BuildContext {
  AppColorsLight get lightColors => Theme.of(this).extension<AppColorsLight>() ?? const AppColorsLight();
  AppColorsDark get darkColors => Theme.of(this).extension<AppColorsDark>() ?? const AppColorsDark();
  
  // Helper to get the correct generic color extension depending on brightness
  // Wait, ThemeExtension uses exact type, so it's easier to just have a single class with specific fields populated differently.
}

// Let's rewrite the ThemeExtension to be a single class AppColors
class AppColors extends ThemeExtension<AppColors> {
  final Color zinc950;
  final Color zinc900;
  final Color zinc800;
  final Color zinc700;
  final Color textMuted;
  final Color border;
  final Color accent;
  final Color highlight;
  final Color selection;
  final Color brandGrey;
  final Color brandTeal;
  final Color lightGrey;
  final Color brandBg;
  final Color brandSurface;
  final Color brandPrimary;

  const AppColors({
    required this.zinc950,
    required this.zinc900,
    required this.zinc800,
    required this.zinc700,
    required this.textMuted,
    required this.border,
    required this.accent,
    required this.highlight,
    required this.selection,
    required this.brandGrey,
    required this.brandTeal,
    required this.lightGrey,
    required this.brandBg,
    required this.brandSurface,
    required this.brandPrimary,
  });

  @override
  AppColors copyWith() {
    return this; // not implemented fully for brevity, it's immutable constant
  }

  @override
  AppColors lerp(ThemeExtension<AppColors>? other, double t) {
    if (other is! AppColors) return this;
    return AppColors(
      zinc950: Color.lerp(zinc950, other.zinc950, t)!,
      zinc900: Color.lerp(zinc900, other.zinc900, t)!,
      zinc800: Color.lerp(zinc800, other.zinc800, t)!,
      zinc700: Color.lerp(zinc700, other.zinc700, t)!,
      textMuted: Color.lerp(textMuted, other.textMuted, t)!,
      border: Color.lerp(border, other.border, t)!,
      accent: Color.lerp(accent, other.accent, t)!,
      highlight: Color.lerp(highlight, other.highlight, t)!,
      selection: Color.lerp(selection, other.selection, t)!,
      brandGrey: Color.lerp(brandGrey, other.brandGrey, t)!,
      brandTeal: Color.lerp(brandTeal, other.brandTeal, t)!,
      lightGrey: Color.lerp(lightGrey, other.lightGrey, t)!,
      brandBg: Color.lerp(brandBg, other.brandBg, t)!,
      brandSurface: Color.lerp(brandSurface, other.brandSurface, t)!,
      brandPrimary: Color.lerp(brandPrimary, other.brandPrimary, t)!,
    );
  }

  static const light = AppColors(
    zinc950: Color(0xFFf8f9fa),
    zinc900: Color(0xFFf1f3f5),
    zinc800: Color(0xFFe9ecef),
    zinc700: Color(0xFFdee2e6),
    textMuted: Color(0xFF6b7280),
    border: Color(0xFFe5e7eb),
    accent: Color(0xFFe8f0fe),
    highlight: Color(0x4D0EA5E9),
    selection: Color(0x330EA5E9),
    brandGrey: Color(0xFF6b7280),
    brandTeal: Color(0xFF0ea5e9),
    lightGrey: Color(0xFFe5e7eb),
    brandBg: Color(0xFFf3f2ee),
    brandSurface: Color(0xFFffffff),
    brandPrimary: Color(0xFF1a73e8),
  );

  static const dark = AppColors(
    zinc950: Color(0xFF030712),
    zinc900: Color(0xFF111827),
    zinc800: Color(0xFF1f2937),
    zinc700: Color(0xFF374151),
    textMuted: Color(0xFF9ca3af),
    border: Color(0xFF374151),
    accent: Color(0xFF34D399),
    highlight: Color(0x66818CF8),
    selection: Color(0x66818CF8),
    brandGrey: Color(0xFF9ca3af),
    brandTeal: Color(0xFF38bdf8),
    lightGrey: Color(0xFF374151),
    brandBg: Color(0xFF111827),
    brandSurface: Color(0xFF1f2937),
    brandPrimary: Color(0xFF818CF8),
  );
}

extension AppThemeExtensionCtx on BuildContext {
  AppColors get appColors => Theme.of(this).extension<AppColors>() ?? AppColors.light;
}
