import { useMemo } from 'react';

import { KitProvider } from '../lib/kit';
import { useTheme } from '../providers/ThemeProvider';
import { radii } from '../theme';
import { ProgressSteps as ExpoKitProgressSteps } from './ui/progress-steps';

/**
 * Progress steps built on the ExpoKit ProgressSteps. Feeds the app's own
 * palette and persisted light/dark mode into ExpoKit so the component follows
 * the same theme as the rest of the app.
 */
export default function ProgressSteps(props) {
  const { theme } = useTheme();
  const { colors } = theme;

  const kitColors = useMemo(
    () => ({
      [theme.mode]: {
        background: colors.surface,
        foreground: colors.text,
        mutedForeground: colors.textMuted,
        accent: colors.primary,
        danger: colors.error,
      },
    }),
    [theme.mode, colors],
  );

  return (
    <KitProvider scheme={theme.mode} radius={radii.md} colors={kitColors}>
      <ExpoKitProgressSteps {...props} />
    </KitProvider>
  );
}
