import { BottomSheet } from '@/components/ui/bottom-sheet';

import { KitProvider } from '../lib/kit';
import { useTheme } from '../providers/ThemeProvider';
import { darkColors, lightColors, radii } from '../theme';

// Feed the app's own light/dark palettes into ExpoKit so every sheet follows
// the same persisted theme mode as the rest of the app.
function kitColors(colors) {
  return {
    background: colors.background,
    foreground: colors.text,
    card: colors.surface,
    cardForeground: colors.text,
    popover: colors.surface,
    muted: colors.surfaceInset,
    mutedForeground: colors.textMuted,
    border: colors.border,
    input: colors.border,
    primary: colors.primary,
    primaryForeground: colors.onPrimary,
    secondary: colors.surfaceInset,
    secondaryForeground: colors.text,
    accent: colors.primary,
    accentForeground: colors.onPrimary,
    success: colors.success,
    warning: colors.warning,
    danger: colors.error,
    dangerForeground: colors.onPrimary,
    ring: colors.primary,
    overlay: 'rgba(0, 0, 0, 0.42)',
  };
}

const KIT_COLORS = {
  light: kitColors(lightColors),
  dark: kitColors(darkColors),
};

/**
 * The ExpoKit BottomSheet themed with the app's palette and light/dark mode.
 * Accepts the same props as the ExpoKit component.
 */
export function AppBottomSheet(props) {
  const { theme } = useTheme();

  return (
    <KitProvider scheme={theme.mode} radius={radii.md} colors={KIT_COLORS}>
      <BottomSheet {...props} />
    </KitProvider>
  );
}
