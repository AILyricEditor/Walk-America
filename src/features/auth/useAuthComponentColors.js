import { useMemo } from 'react';

import { useTheme } from '../../providers/ThemeProvider';

/**
 * Maps app theme colors onto the optional `colors` prop supported by the
 * shared auth inputs, so every auth screen renders consistently.
 */
export function useAuthComponentColors() {
  const { theme } = useTheme();
  const { colors } = theme;

  return useMemo(
    () => ({
      accent: colors.primary,
      foreground: colors.text,
      muted: colors.textMuted,
      border: colors.border,
      card: colors.surfaceInset,
      error: colors.error,
      success: colors.success,
    }),
    [colors],
  );
}
