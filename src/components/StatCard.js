import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme, useThemedStyles } from '../providers/ThemeProvider';
import { useResponsive } from '../responsive';
import { fontSizes, fontWeights, spacing } from '../theme';

/**
 * Compact statistic card. `accent` selects which of the two greens the icon
 * uses: 'primary' or 'highlight' ('secondary' is accepted as a legacy alias).
 */
export function StatCard({ icon, label, value, accent = 'primary' }) {
  const { theme } = useTheme();
  const { colors, surfaces, textStyles } = theme;
  const styles = useThemedStyles(createStyles);
  const responsive = useResponsive();
  const isHighlight = accent === 'highlight' || accent === 'secondary';

  return (
    <View
      style={[
        surfaces.card,
        styles.card,
        {
          flexBasis: `${Math.floor(100 / responsive.statColumns)}%`,
          padding: responsive.cardPadding,
        },
      ]}
    >
      <View style={[styles.iconBadge, { backgroundColor: colors.surfaceInset }]}>
        <Ionicons
          name={icon}
          size={18}
          color={isHighlight ? colors.primaryHighlight : colors.primary}
        />
      </View>
      <Text style={[styles.value, { fontSize: responsive.font(fontSizes.xl) }]}>
        {value}
      </Text>
      <Text style={textStyles.caption}>{label}</Text>
    </View>
  );
}

const createStyles = ({ colors }) =>
  StyleSheet.create({
    card: {
      flexBasis: '45%',
      flexGrow: 1,
      gap: spacing.xs,
    },
    iconBadge: {
      width: 32,
      height: 32,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.xs,
    },
    value: {
      fontSize: fontSizes.xl,
      fontWeight: fontWeights.bold,
      color: colors.text,
    },
  });
