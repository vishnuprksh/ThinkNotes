import 'package:flutter/material.dart';
import '../theme.dart';

class BrainstormBoard extends StatelessWidget {
  const BrainstormBoard({super.key});

  @override
  Widget build(BuildContext context) {
    final colors = context.appColors;
    return Container(
      color: colors.brandSurface,
      child: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.dashboard_customize_outlined, size: 64, color: colors.brandGrey.withValues(alpha: 0.5)),
            const SizedBox(height: 16),
            Text('Brainstorm Board will be rendered here.', style: TextStyle(color: colors.brandGrey)),
          ],
        ),
      ),
    );
  }
}
