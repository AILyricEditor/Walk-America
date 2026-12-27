import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '../providers/ThemeProvider';
import { spacing } from '../theme';

/** Small error message with the app's standard alert icon. */
export function ErrorText({ message, style }) {
  const { theme } = useTheme();
  const { colors, textStyles } = theme;
  if (!message) return null;
  return (
    <View style={[styles.row, style]}>
      <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" style={styles.icon}>
        <Circle cx={12} cy={12} r={9.5} stroke={colors.error} strokeWidth={1.8} />
        <Path d="M12 7.5v5.25" stroke={colors.error} strokeWidth={1.8} strokeLinecap="round" />
        <Circle cx={12} cy={16.3} r={1.1} fill={colors.error} />
      </Svg>
      <Text style={[textStyles.caption, styles.text, { color: colors.error }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  icon: {
    flexShrink: 0,
  },
  text: {
    flex: 1,
  },
});
