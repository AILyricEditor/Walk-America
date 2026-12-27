import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../providers/ThemeProvider';
import { useResponsive } from '../responsive';
import { fontSizes, fontWeights, radii, spacing } from '../theme';

/** Small status pill. Tones only change text/dot color; the surface stays neutral. */
export function Badge({ label, tone = 'neutral', dot = false, style }) {
  const { theme } = useTheme();
  const { colors } = theme;
  const responsive = useResponsive();

  const TONE_COLORS = {
    neutral: { text: colors.textMuted, dot: colors.textMuted, background: colors.surfaceInset },
    primary: { text: colors.primary, dot: colors.primary, background: colors.surfaceInset },
    success: { text: colors.success, dot: colors.success, background: colors.surfaceInset },
    warning: { text: colors.warning, dot: colors.warning, background: colors.surfaceInset },
    error: {
      text: colors.destructiveText,
      dot: colors.destructiveText,
      background: colors.destructiveSurface,
    },
  };

  const toneColors = TONE_COLORS[tone] ?? TONE_COLORS.neutral;

  return (
    <View style={[styles.pill, { backgroundColor: toneColors.background }, style]}>
      {dot ? <View style={[styles.dot, { backgroundColor: toneColors.dot }]} /> : null}
      <Text
        style={[
          styles.label,
          { color: toneColors.text, fontSize: responsive.font(fontSizes.xs) },
        ]}
        numberOfLines={2}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radii.pill,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  label: {
    flexShrink: 1,
    fontWeight: fontWeights.medium,
  },
});
